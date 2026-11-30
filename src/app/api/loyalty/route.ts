import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/loyalty - عرض نقاط الزبون و病史ها
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const customerId = searchParams.get('customerId')
  const phone = searchParams.get('phone')

  try {
    // إذا طُلب زبون محدد
    if (customerId || phone) {
      const customer = customerId
        ? await db.customer.findUnique({
            where: { id: customerId },
            include: {
              loyaltyHistory: {
                orderBy: { createdAt: 'desc' },
                take: 50,
                include: { invoice: { select: { invoiceNumber: true } } },
              },
            },
          })
        : await db.customer.findUnique({
            where: { phone: phone! },
            include: {
              loyaltyHistory: {
                orderBy: { createdAt: 'desc' },
                take: 50,
                include: { invoice: { select: { invoiceNumber: true } } },
              },
            },
          })

      if (!customer) {
        return NextResponse.json({ error: 'الزبون غير موجود' }, { status: 404 })
      }

      // حساب فئة الزبون بناءً على الإنفاق
      const tier = getCustomerTier(customer.totalSpent)
      const pointsValue = customer.loyaltyPoints * 10 // كل نقطة = 10 ج.س خصم

      return NextResponse.json({
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
          loyaltyPoints: customer.loyaltyPoints,
          pointsValue,
          tier,
          totalSpent: customer.totalSpent,
          totalOrders: customer.totalOrders,
        },
        history: customer.loyaltyHistory,
      })
    }

    // عرض إحصائيات عامة لنظام الولاء (للمدير)
    if (user.role !== 'admin' && user.role !== 'manager') {
      return forbiddenResponse()
    }

    const [totalCustomers, totalPointsIssued, totalPointsRedeemed, topCustomers] = await Promise.all([
      db.customer.count(),
      db.loyaltyPoint.aggregate({ where: { type: 'earn' }, _sum: { points: true } }),
      db.loyaltyPoint.aggregate({ where: { type: 'redeem' }, _sum: { points: true } }),
      db.customer.findMany({
        orderBy: { loyaltyPoints: 'desc' },
        take: 10,
        select: { id: true, name: true, phone: true, loyaltyPoints: true, totalSpent: true, customerTier: true },
      }),
    ])

    return NextResponse.json({
      stats: {
        totalCustomers,
        totalPointsIssued: totalPointsIssued._sum.points || 0,
        totalPointsRedeemed: Math.abs(totalPointsRedeemed._sum.points || 0),
        activePoints: (totalPointsIssued._sum.points || 0) + (totalPointsRedeemed._sum.points || 0),
      },
      topCustomers,
    })
  } catch (error) {
    console.error('Loyalty API Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// حساب فئة الزبون بناءً على الإنفاق الكلي
function getCustomerTier(totalSpent: number): string {
  if (totalSpent >= 500000) return 'platinum'   // 500,000+ ج.س
  if (totalSpent >= 200000) return 'gold'       // 200,000+ ج.س
  if (totalSpent >= 50000) return 'silver'      // 50,000+ ج.س
  return 'regular'
}

// POST /api/loyalty - تعديل نقاط زبون يدوياً (مدير فقط)
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { customerId, points, type, description } = body

    if (!customerId || !points || !type) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const customer = await db.customer.findUnique({ where: { id: customerId } })
    if (!customer) {
      return NextResponse.json({ error: 'الزبون غير موجود' }, { status: 404 })
    }

    const balanceBefore = customer.loyaltyPoints
    const balanceAfter = balanceBefore + points

    if (balanceAfter < 0) {
      return NextResponse.json({ error: 'الرصيد غير كافٍ' }, { status: 400 })
    }

    // إنشاء حركة النقاط
    const loyaltyRecord = await db.loyaltyPoint.create({
      data: {
        customerId,
        points,
        type,
        balanceBefore,
        balanceAfter,
        description: description || 'تعديل يدوي',
        createdById: user.id,
      },
    })

    // تحديث رصيد الزبون
    await db.customer.update({
      where: { id: customerId },
      data: { loyaltyPoints: balanceAfter },
    })

    await logAudit({
      req,
      user,
      action: 'loyalty_adjust',
      entityType: 'customer',
      entityId: customerId,
      description: `تعديل نقاط الولاء بـ ${points} نقطة (${type})`,
    })

    return NextResponse.json({
      success: true,
      record: loyaltyRecord,
      newBalance: balanceAfter,
    })
  } catch (error) {
    console.error('Loyalty POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
