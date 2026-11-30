import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/coupons - عرض الكوبونات
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const code = searchParams.get('code')
  const activeOnly = searchParams.get('active') === 'true'

  try {
    // التحقق من كوبون محدد (للاستخدام في الفواتير)
    if (code) {
      const coupon = await db.coupon.findUnique({
        where: { code: code.toUpperCase() },
        include: { redemptions: true },
      })

      if (!coupon) {
        return NextResponse.json({ error: 'الكوبون غير موجود' }, { status: 404 })
      }

      // التحقق من الصلاحية
      const now = new Date()
      const isValid = coupon.isActive &&
        (!coupon.validUntil || coupon.validUntil > now) &&
        (!coupon.usageLimit || coupon.usedCount < coupon.usageLimit)

      return NextResponse.json({
        coupon: {
          id: coupon.id,
          code: coupon.code,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          maxDiscount: coupon.maxDiscount,
          minOrder: coupon.minOrder,
          isValid,
          usedCount: coupon.usedCount,
          usageLimit: coupon.usageLimit,
        },
      })
    }

    // عرض كل الكوبونات (للمدير)
    if (user.role !== 'admin' && user.role !== 'manager') {
      return forbiddenResponse()
    }

    const where = activeOnly ? { isActive: true } : {}
    const coupons = await db.coupon.findMany({
      where,
      include: {
        _count: { select: { redemptions: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ coupons })
  } catch (error) {
    console.error('Coupons GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/coupons - إنشاء كوبون جديد (مدير فقط)
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const {
      code,
      description,
      discountType,
      discountValue,
      maxDiscount,
      minOrder,
      usageLimit,
      perCustomerLimit,
      validUntil,
    } = body

    if (!code || !discountType || !discountValue) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    if (discountType !== 'percentage' && discountType !== 'fixed') {
      return NextResponse.json({ error: 'نوع خصم غير صالح' }, { status: 400 })
    }

    // التحقق من عدم تكرار الكود
    const existing = await db.coupon.findUnique({ where: { code: code.toUpperCase() } })
    if (existing) {
      return NextResponse.json({ error: 'كود الكوبون مستخدم بالفعل' }, { status: 400 })
    }

    const coupon = await db.coupon.create({
      data: {
        code: code.toUpperCase(),
        description,
        discountType,
        discountValue: parseFloat(discountValue),
        maxDiscount: maxDiscount ? parseFloat(maxDiscount) : null,
        minOrder: minOrder ? parseFloat(minOrder) : null,
        usageLimit: usageLimit ? parseInt(usageLimit) : null,
        perCustomerLimit: perCustomerLimit ? parseInt(perCustomerLimit) : null,
        validUntil: validUntil ? new Date(validUntil) : null,
        createdById: user.id,
      },
    })

    await logAudit({
      req,
      user,
      action: 'coupon_create',
      entityType: 'coupon',
      entityId: coupon.id,
      description: `إنشاء كوبون ${coupon.code} بخصم ${discountValue}${discountType === 'percentage' ? '%' : ' ج.س'}`,
    })

    return NextResponse.json({ success: true, coupon })
  } catch (error) {
    console.error('Coupons POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/coupons - تعديل كوبون
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { id, isActive, ...updateData } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف الكوبون مطلوب' }, { status: 400 })
    }

    const coupon = await db.coupon.update({
      where: { id },
      data: {
        ...updateData,
        isActive: typeof isActive === 'boolean' ? isActive : undefined,
      },
    })

    await logAudit({
      req,
      user,
      action: 'coupon_update',
      entityType: 'coupon',
      entityId: id,
      description: `تعديل كوبون ${coupon.code}`,
    })

    return NextResponse.json({ success: true, coupon })
  } catch (error) {
    console.error('Coupons PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/coupons - حذف كوبون
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') {
    return forbiddenResponse()
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف الكوبون مطلوب' }, { status: 400 })
    }

    const coupon = await db.coupon.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'coupon_delete',
      entityType: 'coupon',
      entityId: id,
      description: `حذف كوبون ${coupon.code}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Coupons DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
