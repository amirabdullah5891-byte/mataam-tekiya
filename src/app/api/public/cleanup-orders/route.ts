import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

// GET /api/public/cleanup-orders - حذف الطلبات غير المؤكدة بعد 10 دقائق
// يمكن استدعاؤه من cron job أو من الواجهة بشكل دوري
export async function GET() {
  try {
    // الطلبات التي مضى عليها أكثر من 10 دقائق ولم تُؤكد (status = pending)
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)

    const expiredOrders = await db.customerOrder.findMany({
      where: {
        status: 'pending',
        createdAt: { lt: tenMinutesAgo },
      },
      select: {
        id: true,
        orderNumber: true,
        customerPhone: true,
        createdAt: true,
      },
    })

    // حذف الطلبات منتهية الصلاحية
    if (expiredOrders.length > 0) {
      for (const order of expiredOrders) {
        const fullOrder = await db.customerOrder.findUnique({
          where: { id: order.id },
          include: { items: true, customer: true },
        })

        if (fullOrder && fullOrder.paymentMethod === 'wallet' && fullOrder.customerId) {
          // منع الاسترجاع المزدوج
          const existingRefund = await db.walletTransaction.findFirst({
            where: {
              customerId: fullOrder.customerId,
              type: 'refund',
              reference: fullOrder.orderNumber,
            },
            select: { id: true },
          })

          if (!existingRefund) {
            // استرجاع آمن بقفل الصف
            await db.$transaction(async (tx) => {
              const lockedRows = await tx.$queryRaw`
                SELECT balance FROM "Customer" WHERE id = ${fullOrder.customerId} FOR UPDATE
              ` as any[]

              if (lockedRows.length === 0) return

              const balanceBefore = Number(lockedRows[0].balance)
              const balanceAfter = balanceBefore + fullOrder.total

              // حد أقصى للرصيد
              if (balanceAfter > 1000000) return

              await tx.customer.update({
                where: { id: fullOrder.customerId },
                data: { balance: balanceAfter },
              })

              await tx.walletTransaction.create({
                data: {
                  customerId: fullOrder.customerId,
                  type: 'refund',
                  amount: fullOrder.total,
                  balanceBefore,
                  balanceAfter,
                  description: `استرجاع طلب ملغى تلقائياً ${fullOrder.orderNumber}`,
                  reference: fullOrder.orderNumber,
                },
              })
            })
          }
        }

        await db.customerOrder.delete({
          where: { id: order.id },
        })
      }
    }

    return NextResponse.json({
      success: true,
      deletedCount: expiredOrders.length,
      deletedOrders: expiredOrders.map(o => o.orderNumber),
    })
  } catch (error) {
    console.error('Cleanup error:', error)
    return NextResponse.json({ error: 'فشل في التنظيف' }, { status: 500 })
  }
}
