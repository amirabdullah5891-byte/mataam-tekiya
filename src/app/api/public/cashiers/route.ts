import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/cashiers - قائمة أكواد الكاشيرات النشطين (للزبون عند الطلب)
export async function GET(request: Request) {
  const identifier = getRateLimitIdentifier(request, 'cashiers')
  const limit = checkRateLimit(identifier, 30, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const cashiers = await db.user.findMany({
      where: {
        role: 'cashier',
        isActive: true,
        cashierCode: { not: null },
      },
      select: {
        id: true,
        name: true,
        cashierCode: true,
        jobTitle: true,
      },
      orderBy: { cashierCode: 'asc' },
    })

    return NextResponse.json({
      cashiers: cashiers.map(c => ({
        code: c.cashierCode,
        name: c.name,
        jobTitle: c.jobTitle,
      })),
    })
  } catch (error) {
    console.error('Cashiers API error:', error)
    return NextResponse.json({ error: 'فشل في جلب قائمة الكاشيرات' }, { status: 500 })
  }
}
