import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// POST /api/public/wallet-verify - التحقق من PIN المحفظة
export async function POST(request: NextRequest) {
  const identifier = getRateLimitIdentifier(request, 'wallet-verify')
  const limit = checkRateLimit(identifier, 10, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const body = await request.json()
    const { phone, pin } = body

    if (!phone?.trim() || !pin) {
      return NextResponse.json({ error: 'رقم الهاتف وكلمة المرور مطلوبان' }, { status: 400 })
    }

    const customer = await db.customer.findUnique({
      where: { phone: phone.trim() },
      select: { id: true, phone: true, name: true, balance: true, walletPin: true, isActive: true },
    })

    if (!customer) {
      return NextResponse.json({ error: 'لا توجد محفظة بهذا الرقم' }, { status: 404 })
    }

    if (!customer.isActive) {
      return NextResponse.json({ error: 'المحفظة معطلة. تواصل مع الإدارة' }, { status: 403 })
    }

    if (!customer.walletPin) {
      return NextResponse.json({
        valid: true,
        requiresPinSetup: true,
        message: 'يجب تعيين كلمة مرور للمحفظة',
        balance: customer.balance,
      })
    }

    const valid = verifyPassword(pin, customer.walletPin)
    if (!valid) {
      return NextResponse.json({
        valid: false,
        error: 'كلمة مرور المحفظة غير صحيحة',
      }, { status: 403 })
    }

    return NextResponse.json({
      valid: true,
      customerId: customer.id,
      balance: customer.balance,
      name: customer.name,
    })
  } catch (error) {
    console.error('Wallet verify error:', error)
    return NextResponse.json({ error: 'فشل في التحقق' }, { status: 500 })
  }
}
