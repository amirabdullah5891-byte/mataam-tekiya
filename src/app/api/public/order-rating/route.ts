import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// POST /api/public/order-rating - تقييم طلب مكتمل
export async function POST(request: NextRequest) {
  const identifier = getRateLimitIdentifier(request, 'rating')
  const limit = checkRateLimit(identifier, 10, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const body = await request.json()
    const { orderNumber, rating, feedback, customerPhone } = body

    if (!orderNumber || !rating || rating < 1 || rating > 5) {
      return NextResponse.json({
        error: 'البيانات غير صالحة. التقييم يجب أن يكون من 1 إلى 5'
      }, { status: 400 })
    }

    const order = await db.customerOrder.findFirst({
      where: {
        orderNumber,
        ...(customerPhone ? { customerPhone } : {}),
      },
    })

    if (!order) {
      return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
    }

    if (order.status !== 'completed') {
      return NextResponse.json({
        error: 'يمكن تقييم الطلب فقط بعد إكتماله'
      }, { status: 400 })
    }

    if (order.orderRating) {
      return NextResponse.json({
        error: 'تم تقييم هذا الطلب بالفعل'
      }, { status: 400 })
    }

    const updated = await db.customerOrder.update({
      where: { id: order.id },
      data: {
        orderRating: parseInt(rating),
        orderFeedback: feedback?.trim() || null,
      },
    })

    return NextResponse.json({
      success: true,
      message: 'شكراً لتقييمك!',
      order: updated,
    })
  } catch (error) {
    console.error('Order rating error:', error)
    return NextResponse.json({ error: 'فشل في إرسال التقييم' }, { status: 500 })
  }
}
