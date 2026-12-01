import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/order-tracking?phone=xxx - تتبع طلبات الزبون
export async function GET(request: Request) {
  const identifier = getRateLimitIdentifier(request, 'tracking')
  const limit = checkRateLimit(identifier, 30, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const { searchParams } = new URL(request.url)
    const phone = searchParams.get('phone')
    const orderNumber = searchParams.get('orderNumber')

    // تتبع طلب محدد برقمه
    if (orderNumber) {
      const order = await db.customerOrder.findFirst({
        where: { orderNumber },
        include: {
          items: true,
        },
      })

      if (!order) {
        return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
      }

      // حساب مراحل التتبع
      const timeline = [
        { status: 'pending', label: 'تم استلام الطلب', time: order.createdAt, done: true },
        { status: 'confirmed', label: 'تم تأكيد الطلب', time: order.confirmedAt, done: !!order.confirmedAt },
        { status: 'preparing', label: 'قيد التحضير', time: order.preparingAt, done: !!order.preparingAt },
        { status: 'ready', label: 'جاهز للاستلام', time: order.readyAt, done: !!order.readyAt },
        { status: 'completed', label: 'تم التسليم', time: order.completedAt, done: !!order.completedAt },
      ]

      // إذا كان ملغى
      if (order.status === 'cancelled') {
        return NextResponse.json({
          order,
          timeline: [
            { status: 'pending', label: 'تم استلام الطلب', time: order.createdAt, done: true },
            { status: 'cancelled', label: 'تم الإلغاء', time: order.updatedAt, done: true },
          ],
          isCancelled: true,
        })
      }

      return NextResponse.json({
        order: {
          orderNumber: order.orderNumber,
          status: order.status,
          total: order.total,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          orderType: order.orderType,
          itemCount: order.itemCount,
          createdAt: order.createdAt,
          estimatedTime: order.preparingAt
            ? 15 // دقيقة افتراضية
            : null,
        },
        items: order.items.map(it => ({
          name: it.name,
          quantity: it.quantity,
          price: it.price,
          total: it.total,
        })),
        timeline,
        currentStatus: timeline.find(t => !t.done)?.status || order.status,
      })
    }

    // تتبع كل طلبات الزبون
    if (!phone) {
      return NextResponse.json({ error: 'رقم الهاتف مطلوب' }, { status: 400 })
    }

    const orders = await db.customerOrder.findMany({
      where: { customerPhone: phone },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        orderNumber: true,
        status: true,
        total: true,
        paymentMethod: true,
        paymentStatus: true,
        orderType: true,
        itemCount: true,
        createdAt: true,
        completedAt: true,
        items: {
          select: { name: true, quantity: true, total: true },
        },
      },
    })

    return NextResponse.json({ orders })
  } catch (error) {
    console.error('Order tracking error:', error)
    return NextResponse.json({ error: 'فشل في جلب التتبع' }, { status: 500 })
  }
}
