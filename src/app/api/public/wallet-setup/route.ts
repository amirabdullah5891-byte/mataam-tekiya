import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, verifyPassword } from '@/lib/password'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// POST /api/public/wallet-setup - إنشاء محفظة جديدة أو تعيين PIN
// لا يتطلب مصادقة (الزبون يدخل رقمه + PIN)
export async function POST(request: NextRequest) {
  // Rate limiting: 5 محاولات/دقيقة
  const identifier = getRateLimitIdentifier(request, 'wallet-setup')
  const limit = checkRateLimit(identifier, 5, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const body = await request.json()
    const { phone, name, pin, action } = body
    // action: 'create' (إنشاء محفظة جديدة), 'set_pin' (تعيين PIN)

    if (!phone?.trim()) {
      return NextResponse.json({ error: 'رقم الهاتف مطلوب' }, { status: 400 })
    }

    if (!pin || pin.length < 4) {
      return NextResponse.json({ error: 'كلمة المرور يجب أن تكون 4 أرقام على الأقل' }, { status: 400 })
    }

    const cleanPhone = phone.trim()

    // البحث عن زبون موجود
    let customer = await db.customer.findUnique({
      where: { phone: cleanPhone },
      select: { id: true, phone: true, name: true, balance: true, walletPin: true, isActive: true },
    })

    if (action === 'create') {
      // إنشاء محفظة جديدة
      if (customer) {
        return NextResponse.json({
          error: 'يوجد محفظة بهذا الرقم بالفعل. استخدم "تعيين كلمة مرور"'
        }, { status: 400 })
      }

      // إنشاء الزبون + PIN
      const hashedPin = hashPassword(pin)
      customer = await db.customer.create({
        data: {
          phone: cleanPhone,
          name: name?.trim() || null,
          balance: 0,
          walletPin: hashedPin,
          isActive: true,
        },
        select: { id: true, phone: true, name: true, balance: true },
      })

      return NextResponse.json({
        success: true,
        message: 'تم إنشاء المحفظة بنجاح',
        customer: {
          phone: customer.phone,
          name: customer.name,
          balance: customer.balance,
        },
      }, { status: 201 })
    }

    if (action === 'set_pin') {
      // تعيين/تغيير PIN لمحفظة موجودة
      if (!customer) {
        return NextResponse.json({ error: 'لا توجد محفظة بهذا الرقم' }, { status: 404 })
      }

      // إذا كان لديه PIN سابق، تحقق منه
      if (customer.walletPin) {
        const { oldPin } = body
        if (!oldPin) {
          return NextResponse.json({
            error: 'كلمة المرور الحالية مطلوبة لتغييرها',
            requiresOldPin: true,
          }, { status: 400 })
        }
        const valid = verifyPassword(oldPin, customer.walletPin)
        if (!valid) {
          return NextResponse.json({ error: 'كلمة المرور الحالية غير صحيحة' }, { status: 403 })
        }
      }

      const hashedPin = hashPassword(pin)
      await db.customer.update({
        where: { id: customer.id },
        data: { walletPin: hashedPin },
      })

      return NextResponse.json({
        success: true,
        message: 'تم تعيين كلمة مرور المحفظة بنجاح',
      })
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 })
  } catch (error) {
    console.error('Wallet setup error:', error)
    return NextResponse.json({ error: 'فشل في إعداد المحفظة' }, { status: 500 })
  }
}
