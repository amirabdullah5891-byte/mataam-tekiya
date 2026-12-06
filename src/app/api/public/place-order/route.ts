import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'
import { getSessionUser } from '@/lib/session'
import { verifyPassword } from '@/lib/password'

// توليد رقم طلب تسلسلي ORD-YYYYMMDD-XXX
// آلية محصنة ضد التعارض: طابع زمني + رقم عشوائي
async function generateOrderNumber(): Promise<string> {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')
  const prefix = `ORD-${yyyy}${mm}${dd}-`

  // استخدام طابع زمني + رقم عشوائي لضمان التفرد التام
  const timestamp = Date.now().toString().slice(-6)
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
  return `${prefix}${timestamp}${random}`
}

// POST /api/public/place-order - زبون يرسل طلباً جديداً (بدون مصادقة)
// مع Rate Limiting: 10 طلبات/دقيقة لكل IP (لمنع الإساءة)
export async function POST(request: NextRequest) {
  // فحص Rate Limit - 100 طلب/دقيقة لكل IP (مرفوع للسماح بالطلبات المتزامنة)
  const identifier = getRateLimitIdentifier(request, 'order')
  const limit = checkRateLimit(identifier, 100, 60 * 1000)
  if (!limit.allowed) {
    return rateLimitResponse(limit.resetTime)
  }

  try {
    const body = await request.json()

    const {
      customerName,
      customerPhone,
      tableNumber,
      items,
      paymentMethod = 'cash',
      notes,
      orderType = 'dine_in', // dine_in (داخل المحل), takeaway (سفري)
      waiterName, // اسم الويتر/الكاشير
      address, // عنوان التوصيل للسفري
      cashierCode, // كود الكاشير المسؤول عن الطلب (يدخله الزبون)
      walletPin, // كلمة مرور المحفظة (للدفع بالمحفظة)
      orderSource: requestedSource, // 'cashier' إذا أُنشئ الطلب من POS الكاشير
    } = body

    // التحقق من مصدر الطلب:
    // - 'cashier' يتطلب جلسة كاشير مسجّلة
    // - الافتراضي 'customer' للزبائن
    let orderSource: 'customer' | 'cashier' = 'customer'
    let cashierUser = null

    if (requestedSource === 'cashier') {
      // التحقق من جلسة الكاشير
      const sessionUser = await getSessionUser(request)
      if (!sessionUser || sessionUser.role !== 'cashier' || !sessionUser.cashierCode) {
        return NextResponse.json(
          { error: 'يجب تسجيل الدخول ككاشير لإنشاء طلب من POS' },
          { status: 403 }
        )
      }
      cashierUser = await db.user.findFirst({
        where: {
          cashierCode: sessionUser.cashierCode,
          role: 'cashier',
          isActive: true,
        },
        select: { id: true, name: true, cashierCode: true },
      })
      if (!cashierUser) {
        return NextResponse.json(
          { error: 'حساب الكاشير غير نشط' },
          { status: 403 }
        )
      }
      orderSource = 'cashier'
    } else if (cashierCode) {
      // طلب زبون مع تحديد كود الكاشير
      cashierUser = await db.user.findFirst({
        where: {
          cashierCode: cashierCode.trim().toUpperCase(),
          role: 'cashier',
          isActive: true,
        },
        select: { id: true, name: true, cashierCode: true },
      })
      if (!cashierUser) {
        return NextResponse.json(
          { error: 'كود الكاشير غير صحيح أو غير نشط' },
          { status: 400 }
        )
      }
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'الطلب يجب أن يحتوي على بند واحد على الأقل' },
        { status: 400 }
      )
    }

    // التحقق من البيانات المطلوبة حسب نوع الطلب
    if (orderType === 'takeaway') {
      if (!customerPhone?.trim()) {
        return NextResponse.json(
          { error: 'رقم الهاتف مطلوب للطلبات السفرية' },
          { status: 400 }
        )
      }
      if (!address?.trim()) {
        return NextResponse.json(
          { error: 'العنوان مطلوب للطلبات السفرية' },
          { status: 400 }
        )
      }
    }

    // التحقق من أن العناصر موجودة في القائمة
    const menuItemIds = items.map((it: any) => it.menuItemId).filter(Boolean)
    const menuItems = await db.menuItem.findMany({
      where: { id: { in: menuItemIds }, isActive: true, isAvailable: true },
    })

    const menuItemMap = new Map(menuItems.map(m => [m.id, m]))

    const orderItemsData = items.map((it: {
      menuItemId?: string
      name: string
      quantity: number
      price: number
      notes?: string
      customizations?: any
      customizationsPrice?: number
    }) => {
      const menuItem = it.menuItemId ? menuItemMap.get(it.menuItemId) : null
      if (it.menuItemId && !menuItem) {
        throw new Error(`الصنف "${it.name}" غير متاح حالياً`)
      }
      const qty = Math.max(1, Number(it.quantity) || 1)
      const basePrice = Number(it.price) || 0
      const customizationsPrice = Number(it.customizationsPrice) || 0
      const unitPrice = basePrice + customizationsPrice
      return {
        menuItemId: menuItem?.id || null,
        name: it.name,
        quantity: qty,
        price: basePrice,
        customizations: it.customizations ? JSON.stringify(it.customizations) : null,
        customizationsPrice,
        total: qty * unitPrice,
        notes: it.notes?.trim() || null,
      }
    })

    const subtotal = orderItemsData.reduce((s, it) => s + it.total, 0)
    const tip = Number(body.tip) || 0
    const total = subtotal + tip
    // حساب عدد الأطباق الإجمالي
    const itemCount = orderItemsData.reduce((s, it) => s + it.quantity, 0)

    // البحث عن زبون مسجل برقم الهاتف (إن وُجد)
    let customer: { id: string; balance: number } | null = null
    if (customerPhone) {
      customer = await db.customer.findUnique({
        where: { phone: customerPhone.trim() },
        select: { id: true, balance: true },
      })

      // إذا اختار الدفع من المحفظة، تحقق من الرصيد + PIN
      if (paymentMethod === 'wallet') {
        if (!customer) {
          return NextResponse.json(
            { error: 'لا توجد محفظة مرتبطة بهذا الرقم. يرجى إنشاء محفظة أولاً' },
            { status: 400 }
          )
        }

        // التحقق من PIN
        if (!walletPin) {
          return NextResponse.json(
            { error: 'كلمة مرور المحفظة مطلوبة', requiresPin: true },
            { status: 400 }
          )
        }

        // جلب PIN المشفر
        const customerWithPin = await db.customer.findUnique({
          where: { phone: customerPhone.trim() },
          select: { walletPin: true, balance: true, isActive: true },
        })

        if (!customerWithPin?.isActive) {
          return NextResponse.json(
            { error: 'المحفظة معطلة. تواصل مع الإدارة' },
            { status: 403 }
          )
        }

        // إذا لا يوجد PIN، اطلب تعيينه
        if (!customerWithPin.walletPin) {
          return NextResponse.json(
            { error: 'يجب تعيين كلمة مرور للمحفظة أولاً', requiresPinSetup: true },
            { status: 400 }
          )
        }

        // التحقق من صحة PIN
        const pinValid = verifyPassword(walletPin, customerWithPin.walletPin)
        if (!pinValid) {
          return NextResponse.json(
            { error: 'كلمة مرور المحفظة غير صحيحة' },
            { status: 403 }
          )
        }

        // التحقق المبدئي من الرصيد
        if (customerWithPin.balance < total) {
          return NextResponse.json(
            {
              error: `رصيد المحفظة غير كافٍ. الرصيد: ${customerWithPin.balance} ج.س، المطلوب: ${total} ج.س`,
              balance: customerWithPin.balance,
              total,
            },
            { status: 400 }
          )
        }

        // تحديث الرصيد المحلي للتحقق النهائي داخل المعاملة
        customer.balance = customerWithPin.balance
      }
    }

    const orderNumber = await generateOrderNumber()

    // إنشاء الطلب + خصم المحفظة إن لزم
    // استخدام قفل الصف (FOR UPDATE) لمنع Race Condition
    const order = await db.$transaction(async (tx) => {
      // إذا الدفع بالمحفظة، اقفل صف الزبون أولاً
      let walletBalanceBefore = 0
      let walletBalanceAfter = 0

      if (paymentMethod === 'wallet' && customer) {
        // قفل صف الزبون (SELECT FOR UPDATE)
        const lockedCustomer = await tx.$queryRaw`
          SELECT balance FROM "Customer" WHERE id = ${customer.id} FOR UPDATE
        ` as any[]

        if (lockedCustomer.length === 0) {
          throw new Error('الزبون غير موجود')
        }

        walletBalanceBefore = Number(lockedCustomer[0].balance)

        // التحقق النهائي من الرصيد داخل المعاملة المقفلة
        if (walletBalanceBefore < total) {
          throw new Error(`رصيد المحفظة غير كافٍ. الرصيد الحالي: ${walletBalanceBefore} ج.س، المطلوب: ${total} ج.س`)
        }

        walletBalanceAfter = walletBalanceBefore - total

        // منع الرصيد السالب (حماية مزدوجة)
        if (walletBalanceAfter < 0) {
          throw new Error('لا يمكن خصم المبلغ - الرصيد غير كافٍ')
        }

        // خصم المبلغ
        await tx.customer.update({
          where: { id: customer.id },
          data: { balance: walletBalanceAfter },
        })

        // تسجيل معاملة الخصم
        await tx.walletTransaction.create({
          data: {
            customerId: customer.id,
            type: 'payment',
            amount: -total,
            balanceBefore: walletBalanceBefore,
            balanceAfter: walletBalanceAfter,
            description: `دفع طلب ${orderNumber}`,
            reference: orderNumber,
          },
        })
      }

      // إنشاء الطلب
      const newOrder = await tx.customerOrder.create({
        data: {
          orderNumber,
          customerId: customer?.id || null,
          customerName: customerName?.trim() || null,
          customerPhone: customerPhone?.trim() || null,
          tableNumber: tableNumber?.trim() || null,
          subtotal,
          tip,
          total,
          paymentMethod,
          paymentStatus: paymentMethod === 'wallet' ? 'paid' : 'pending',
          status: 'pending',
          notes: notes?.trim() || null,
          orderType,
          waiterName: waiterName?.trim() || null,
          address: address?.trim() || null,
          itemCount,
          cashierCode: cashierUser?.cashierCode || null,
          orderSource,
          items: { create: orderItemsData },
        },
        include: { items: true },
      })

      return newOrder
    })

    return NextResponse.json({
      success: true,
      order,
      message: paymentMethod === 'wallet'
        ? `تم إنشاء الطلب ${orderNumber} وخصم ${total} ج.س من محفظتك`
        : `تم استلام طلبك ${orderNumber}. سيتم تأكيد الطلب قريباً`,
    }, { status: 201 })
  } catch (error: any) {
    console.error('Error placing order:', error)
    return NextResponse.json(
      { error: error.message || 'فشل في إنشاء الطلب' },
      { status: 500 }
    )
  }
}
