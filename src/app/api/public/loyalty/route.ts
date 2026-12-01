import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/loyalty?phone=xxx
// يعطي الزبون معلوماته في نظام الولاء: الفئة، النقاط، المكافآت المتاحة، شريط التقدم
// لا يتطلب مصادقة (يعتمد على رقم الهاتف فقط)
export async function GET(request: NextRequest) {
  const identifier = getRateLimitIdentifier(request, 'loyalty-public')
  const limit = checkRateLimit(identifier, 30, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const { searchParams } = new URL(request.url)
    const phone = searchParams.get('phone')

    if (!phone || phone.trim().length < 6) {
      return NextResponse.json(
        { error: 'رقم الهاتف غير صالح' },
        { status: 400 }
      )
    }

    const customer = await db.customer.findUnique({
      where: { phone: phone.trim() },
      select: {
        id: true,
        name: true,
        phone: true,
        loyaltyPoints: true,
        totalSpent: true,
        totalOrders: true,
        customerTier: true,
        balance: true,
        createdAt: true,
      },
    })

    if (!customer) {
      return NextResponse.json({
        customer: null,
        message: 'لا يوجد حساب مرتبط برقم الهاتف هذا. أنشئ طلبك الأول للانضمام لبرنامج الولاء!',
      })
    }

    // حساب فئة الزبون بناءً على الإنفاق الكلي
    const tier = getCustomerTier(customer.totalSpent)
    const pointsValue = customer.loyaltyPoints * 10 // كل نقطة = 10 ج.س خصم

    // حدود الفئات
    const TIER_THRESHOLDS = {
      regular: { min: 0, max: 50000, next: 'silver', label: 'عادي' },
      silver: { min: 50000, max: 200000, next: 'gold', label: 'فضي' },
      gold: { min: 200000, max: 500000, next: 'platinum', label: 'ذهبي' },
      platinum: { min: 500000, max: Infinity, next: null, label: 'بلاتيني' },
    }

    const tierInfo = TIER_THRESHOLDS[tier as keyof typeof TIER_THRESHOLDS]
    const progressToNext = tierInfo.next
      ? Math.min(
          100,
          Math.round(
            ((customer.totalSpent - tierInfo.min) /
              (tierInfo.max - tierInfo.min)) *
              100
          )
        )
      : 100
    const remainingToNext = tierInfo.next ? Math.max(0, tierInfo.max - customer.totalSpent) : 0

    // المكافآت المتاحة حسب النقاط
    const rewards = getAvailableRewards(customer.loyaltyPoints)

    return NextResponse.json({
      customer: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        loyaltyPoints: customer.loyaltyPoints,
        pointsValue,
        tier,
        tierLabel: tierInfo.label,
        nextTier: tierInfo.next,
        nextTierLabel: tierInfo.next
          ? TIER_THRESHOLDS[tierInfo.next as keyof typeof TIER_THRESHOLDS].label
          : null,
        totalSpent: customer.totalSpent,
        totalOrders: customer.totalOrders,
        balance: customer.balance,
        progressToNext,
        remainingToNext,
        memberSince: customer.createdAt,
      },
      rewards,
    })
  } catch (error) {
    console.error('Public loyalty API error:', error)
    return NextResponse.json({ error: 'فشل في جلب بيانات الولاء' }, { status: 500 })
  }
}

function getCustomerTier(totalSpent: number): string {
  if (totalSpent >= 500000) return 'platinum'
  if (totalSpent >= 200000) return 'gold'
  if (totalSpent >= 50000) return 'silver'
  return 'regular'
}

function getAvailableRewards(points: number) {
  const allRewards = [
    { id: 'r1', name: 'خصم 100 ج.س على طلبك القادم', pointsCost: 10, value: 100, icon: '💰' },
    { id: 'r2', name: 'مشروب مجاني', pointsCost: 25, value: 30, icon: '🥤' },
    { id: 'r3', name: 'خصم 250 ج.س', pointsCost: 30, value: 250, icon: '🎁' },
    { id: 'r4', name: 'حلوى مجانية', pointsCost: 40, value: 50, icon: '🍰' },
    { id: 'r5', name: 'خصم 500 ج.س', pointsCost: 60, value: 500, icon: '🏆' },
    { id: 'r6', name: 'وجبة كاملة مجانية', pointsCost: 120, value: 800, icon: '⭐' },
  ]
  return allRewards.map(r => ({ ...r, available: points >= r.pointsCost }))
}
