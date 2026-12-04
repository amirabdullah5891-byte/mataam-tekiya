import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'

// GET /api/reports/orders - تقارير الطلبات للمدير
// يحتوي على: الطلبات المكتملة، الملغاة، المسترجعة
export async function GET(request: NextRequest) {
  try {
    const user = await getSessionUser(request)
    if (!user) return unauthorizedResponse()
    if (user.role !== 'admin' && user.role !== 'manager' && user.role !== 'cashier') {
      return forbiddenResponse()
    }

    const { searchParams } = new URL(request.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    const period = searchParams.get('period') || 'today' // today, week, month, all

    // حساب النطاق الزمني
    let dateRange: { gte?: Date; lte?: Date } = {}
    const now = new Date()

    if (from && to) {
      dateRange = {
        gte: new Date(from),
        lte: new Date(to),
      }
    } else {
      switch (period) {
        case 'today': {
          const start = new Date(now)
          start.setHours(0, 0, 0, 0)
          const end = new Date(now)
          end.setHours(23, 59, 59, 999)
          dateRange = { gte: start, lte: end }
          break
        }
        case 'week': {
          const start = new Date(now)
          start.setDate(start.getDate() - 7)
          dateRange = { gte: start }
          break
        }
        case 'month': {
          const start = new Date(now)
          start.setMonth(start.getMonth() - 1)
          dateRange = { gte: start }
          break
        }
        case 'all':
        default:
          dateRange = {}
      }
    }

    const where = Object.keys(dateRange).length > 0
      ? { createdAt: dateRange }
      : {}

    // ============ الإحصائيات العامة ============
    const [
      totalOrders,
      completedOrders,
      cancelledOrders,
      refundedOrders,
      pendingOrders,
      activeOrders,
    ] = await Promise.all([
      db.customerOrder.count({ where }),
      db.customerOrder.count({ where: { ...where, status: 'completed' } }),
      db.customerOrder.count({ where: { ...where, status: 'cancelled' } }),
      db.customerOrder.count({ where: { ...where, status: 'refunded' } }),
      db.customerOrder.count({ where: { ...where, status: 'pending' } }),
      db.customerOrder.count({
        where: {
          ...where,
          status: { in: ['confirmed', 'preparing', 'ready'] },
        },
      }),
    ])

    // ============ الإحصائيات المالية ============
    const financialStats = await db.customerOrder.groupBy({
      by: ['status'],
      where,
      _sum: {
        total: true,
        subtotal: true,
        tip: true,
      },
      _count: true,
    })

    const totalRevenue = financialStats.find(s => s.status === 'completed')?._sum.total || 0
    const totalRefunded = financialStats.find(s => s.status === 'refunded')?._sum.total || 0
    const totalTips = financialStats.reduce((s, stat) => s + (stat._sum.tip || 0), 0)
    const netRevenue = totalRevenue - totalRefunded

    // ============ توزيع حسب طريقة الدفع ============
    const paymentMethodStats = await db.customerOrder.groupBy({
      by: ['paymentMethod'],
      where: { ...where, status: 'completed' },
      _sum: { total: true },
      _count: true,
    })

    // ============ توزيع حسب مصدر الطلب ============
    const orderSourceStats = await db.customerOrder.groupBy({
      by: ['orderSource'],
      where,
      _count: true,
    })

    // ============ الطلبات المسترجعة (تفاصيل) ============
    const refundedOrdersList = await db.customerOrder.findMany({
      where: { ...where, status: 'refunded' },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        total: true,
        paymentMethod: true,
        orderSource: true,
        cashierCode: true,
        createdAt: true,
        updatedAt: true,
        completedAt: true,
        notes: true,
        items: {
          select: {
            name: true,
            quantity: true,
            total: true,
          },
        },
      },
    })

    // ============ الطلبات الملغاة (تفاصيل) ============
    const cancelledOrdersList = await db.customerOrder.findMany({
      where: { ...where, status: 'cancelled' },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        total: true,
        paymentMethod: true,
        orderSource: true,
        cashierCode: true,
        createdAt: true,
        updatedAt: true,
        notes: true,
      },
    })

    // ============ إحصائيات الكاشيرات ============
    const cashierStats = await db.customerOrder.groupBy({
      by: ['cashierCode'],
      where: { ...where, status: { in: ['completed', 'refunded'] } },
      _sum: { total: true },
      _count: true,
    })

    // ============ اتجاه الطلبات اليومي (آخر 7 أيام) ============
    const sevenDaysAgo = new Date(now)
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const dailyTrend = await db.customerOrder.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
        status: { in: ['completed', 'cancelled', 'refunded'] },
      },
      select: {
        status: true,
        total: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    })

    // تجميع حسب اليوم
    const trendByDay: Record<string, { completed: number; cancelled: number; refunded: number; revenue: number }> = {}
    for (const order of dailyTrend) {
      const dayKey = new Date(order.createdAt).toLocaleDateString('ar-EG', { weekday: 'short', day: 'numeric' })
      if (!trendByDay[dayKey]) {
        trendByDay[dayKey] = { completed: 0, cancelled: 0, refunded: 0, revenue: 0 }
      }
      if (order.status === 'completed') {
        trendByDay[dayKey].completed++
        trendByDay[dayKey].revenue += order.total
      } else if (order.status === 'cancelled') {
        trendByDay[dayKey].cancelled++
      } else if (order.status === 'refunded') {
        trendByDay[dayKey].refunded++
        trendByDay[dayKey].revenue -= order.total
      }
    }

    return NextResponse.json({
      period,
      summary: {
        totalOrders,
        completedOrders,
        cancelledOrders,
        refundedOrders,
        pendingOrders,
        activeOrders,
        completionRate: totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0,
        cancellationRate: totalOrders > 0 ? Math.round((cancelledOrders / totalOrders) * 100) : 0,
        refundRate: totalOrders > 0 ? Math.round((refundedOrders / totalOrders) * 100) : 0,
      },
      financial: {
        totalRevenue,
        totalRefunded,
        netRevenue,
        totalTips,
        averageOrderValue: completedOrders > 0 ? Math.round(totalRevenue / completedOrders) : 0,
      },
      paymentMethods: paymentMethodStats.map(p => ({
        method: p.paymentMethod,
        count: p._count,
        total: p._sum.total || 0,
      })),
      orderSources: orderSourceStats.map(s => ({
        source: s.orderSource,
        count: s._count,
      })),
      cashierStats: cashierStats.map(c => ({
        cashierCode: c.cashierCode || 'عام',
        orderCount: c._count,
        totalRevenue: c._sum.total || 0,
      })),
      refundedOrders: refundedOrdersList,
      cancelledOrders: cancelledOrdersList,
      dailyTrend: Object.entries(trendByDay).map(([day, stats]) => ({
        day,
        ...stats,
      })),
    })
  } catch (error) {
    console.error('Orders report error:', error)
    return NextResponse.json({ error: 'فشل في جلب التقرير' }, { status: 500 })
  }
}
