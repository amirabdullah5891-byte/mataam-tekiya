import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// توليد رقم طلب شحن تسلسلي: TR-YYYYMMDD-XXX
async function generateRequestNumber(): Promise<string> {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')
  const prefix = `TR-${yyyy}${mm}${dd}-`

  // نافذة اليوم لإحصاء الطلبات في نفس اليوم
  const startOfDay = new Date(today)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(today)
  endOfDay.setHours(23, 59, 59, 999)

  const todayCount = await db.walletTopupRequest.count({
    where: { createdAt: { gte: startOfDay, lte: endOfDay } },
  })

  return `${prefix}${String(todayCount + 1).padStart(3, '0')}`
}

// POST /api/public/wallet-topup-request
// الزبون يطلب شحن محفظته - لا يتطلب مصادقة
export async function POST(request: NextRequest) {
  // Rate limiting: 10 طلبات/ساعة لكل IP (منع إغراق النظام)
  const identifier = getRateLimitIdentifier(request, 'wallet-topup-req')
  const limit = checkRateLimit(identifier, 10, 60 * 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const body = await request.json()
    const {
      phone,
      method,
      amount,
      bankTxnLast4,
      bankReceiptUrl,
    } = body

    // التحقق من الرقم
    if (!phone?.trim()) {
      return NextResponse.json({ error: 'رقم الهاتف مطلوب' }, { status: 400 })
    }
    const cleanPhone = phone.trim()

    // التحقق من طريقة الشحن
    if (method !== 'bank_transfer' && method !== 'cash') {
      return NextResponse.json({
        error: 'طريقة الشحن يجب أن تكون bank_transfer أو cash'
      }, { status: 400 })
    }

    // التحقق من المبلغ
    const topupAmount = Number(amount)
    if (!topupAmount || topupAmount <= 0) {
      return NextResponse.json({ error: 'المبلغ يجب أن يكون أكبر من صفر' }, { status: 400 })
    }

    // الحد الأقصى للشحن الواحد: 500,000 ج.س
    const MAX_TOPUP = 500000
    if (topupAmount > MAX_TOPUP) {
      return NextResponse.json({
        error: `الحد الأقصى للشحن الواحد هو ${MAX_TOPUP} ج.س`
      }, { status: 400 })
    }

    // التحقق من بيانات التحويل البنكي
    if (method === 'bank_transfer') {
      if (!bankTxnLast4 || !/^\d{4}$/.test(String(bankTxnLast4))) {
        return NextResponse.json({
          error: 'آخر 4 أرقام من رقم عملية التحويل مطلوبة (4 أرقام فقط)'
        }, { status: 400 })
      }
    }

    // البحث عن الزبون
    const customer = await db.customer.findUnique({
      where: { phone: cleanPhone },
      select: { id: true, phone: true, name: true, isActive: true },
    })

    if (!customer) {
      return NextResponse.json({
        error: 'لا توجد محفظة بهذا الرقم. يرجى إنشاء محفظة أولاً'
      }, { status: 404 })
    }

    if (!customer.isActive) {
      return NextResponse.json({
        error: 'المحفظة معطلة. تواصل مع الإدارة'
      }, { status: 403 })
    }

    // منع إغراق النظام بطلبات معلقة متعددة لنفس الزبون (5 طلبات كحد أقصى)
    const pendingCount = await db.walletTopupRequest.count({
      where: { customerId: customer.id, status: 'pending' },
    })
    if (pendingCount >= 5) {
      return NextResponse.json({
        error: 'لديك 5 طلبات شحن معلقة بالفعل. يرجى الانتظار حتى تتم مراجعتها'
      }, { status: 400 })
    }

    // توليد رقم الطلب
    const requestNumber = await generateRequestNumber()

    // معلومات بنك الخرطوم الافتراضية (مرجعية)
    const BANK_ACCOUNT = '1234567890123456'

    // إنشاء طلب الشحن
    const topupRequest = await db.walletTopupRequest.create({
      data: {
        requestNumber,
        customerId: customer.id,
        method,
        amount: topupAmount,
        bankTxnLast4: method === 'bank_transfer' ? String(bankTxnLast4) : null,
        bankReceiptUrl: method === 'bank_transfer' && bankReceiptUrl ? String(bankReceiptUrl) : null,
        bankAccount: method === 'bank_transfer' ? BANK_ACCOUNT : null,
        status: 'pending',
      },
      include: {
        customer: {
          select: { id: true, phone: true, name: true, balance: true },
        },
      },
    })

    return NextResponse.json({
      success: true,
      message: 'تم إرسال طلب الشحن بنجاح. سيتم شحن محفظتك بعد مراجعة المحاسب',
      request: {
        id: topupRequest.id,
        requestNumber: topupRequest.requestNumber,
        method: topupRequest.method,
        amount: topupRequest.amount,
        status: topupRequest.status,
        createdAt: topupRequest.createdAt,
      },
    }, { status: 201 })
  } catch (error) {
    console.error('Wallet topup request error:', error)
    return NextResponse.json({
      error: 'فشل في إرسال طلب الشحن'
    }, { status: 500 })
  }
}

// GET /api/public/wallet-topup-request?phone=xxx
// الزبون يتابع حالة طلبات الشحن الخاصة به - لا يتطلب مصادقة
export async function GET(request: NextRequest) {
  // Rate limiting: 30 طلب/دقيقة
  const identifier = getRateLimitIdentifier(request, 'wallet-topup-list')
  const limit = checkRateLimit(identifier, 30, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const { searchParams } = new URL(request.url)
    const phone = searchParams.get('phone')?.trim()

    if (!phone) {
      return NextResponse.json({ error: 'رقم الهاتف مطلوب' }, { status: 400 })
    }

    // البحث عن الزبون
    const customer = await db.customer.findUnique({
      where: { phone },
      select: { id: true },
    })

    if (!customer) {
      return NextResponse.json({ requests: [], message: 'لا توجد محفظة بهذا الرقم' })
    }

    // جلب طلبات الشحن للزبون
    const requests = await db.walletTopupRequest.findMany({
      where: { customerId: customer.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        requestNumber: true,
        method: true,
        amount: true,
        bankTxnLast4: true,
        status: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
        reviewedBy: { select: { name: true } },
      },
    })

    return NextResponse.json({ requests })
  } catch (error) {
    console.error('Wallet topup list error:', error)
    return NextResponse.json({ error: 'فشل في جلب الطلبات' }, { status: 500 })
  }
}
