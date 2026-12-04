import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/order-timer?orderNumber=xxx - حساب الوقت المتبقي قبل حذف الطلب
// الطلبات غير المؤكدة تُحذف بعد 10 دقائق
const ORDER_TIMEOUT_MINUTES = 10

export async function GET(request: Request) {
  const identifier = getRateLimitIdentifier(request, 'timer')
  const limit = checkRateLimit(identifier, 60, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const { searchParams } = new URL(request.url)
    const orderNumber = searchParams.get('orderNumber')

    if (!orderNumber) {
      return NextResponse.json({ error: 'رقم الطلب مطلوب' }, { status: 400 })
    }

    const order = await db.customerOrder.findFirst({
      where: { orderNumber },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        createdAt: true,
        paymentStatus: true,
      },
    })

    if (!order) {
      return NextResponse.json({
        exists: false,
        message: 'الطلب غير موجود - قد يكون تم سحبه تلقائياً',
        deleted: true,
      })
    }

    // إذا الطلب مؤكد، لا يوجد مؤقت
    if (order.status !== 'pending') {
      return NextResponse.json({
        exists: true,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        timeRemaining: 0,
        isConfirmed: true,
        message: 'تم تأكيد طلبك - شكراً لك!',
      })
    }

    // حساب الوقت المتبقي
    const createdAt = new Date(order.createdAt)
    const expiryTime = new Date(createdAt.getTime() + ORDER_TIMEOUT_MINUTES * 60 * 1000)
    const now = new Date()
    const timeRemainingMs = expiryTime.getTime() - now.getTime()
    const timeRemainingSeconds = Math.max(0, Math.floor(timeRemainingMs / 1000))
    const timeRemainingMinutes = Math.floor(timeRemainingSeconds / 60)
    const remainingSeconds = timeRemainingSeconds % 60

    return NextResponse.json({
      exists: true,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      isConfirmed: false,
      timeRemaining: timeRemainingSeconds,
      timeRemainingFormatted: `${timeRemainingMinutes}:${String(remainingSeconds).padStart(2, '0')}`,
      expiryTime: expiryTime.toISOString(),
      message: timeRemainingSeconds > 0
        ? `سيتم سحب الطلب خلال ${timeRemainingMinutes} دقيقة و ${remainingSeconds} ثانية إذا لم يتم تأكيده`
        : 'الطلب منتهي الصلاحية - سيتم سحبه',
    })
  } catch (error) {
    console.error('Order timer error:', error)
    return NextResponse.json({ error: 'فشل في جلب المؤقت' }, { status: 500 })
  }
}
