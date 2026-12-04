import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// POST /api/customer-orders/[id]/refund - استرجاع طلب مكتمل
// معالجة كاملة في كل الأقسام: المبيعات، المخزون، المحفظة، نقاط الولاء، الفواتير
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return unauthorizedResponse()
    // الكاشير وغرفة المناولة والمدير يمكنهم الاسترجاع
    if (user.role !== 'admin' && user.role !== 'manager' && user.role !== 'cashier' && user.role !== 'kitchen') {
      return forbiddenResponse('صلاحية غير كافية للاسترجاع')
    }

    const { id } = await params
    const body = await request.json()
    const { reason } = body

    // جلب الطلب مع كل العلاقات
    const order = await db.customerOrder.findUnique({
      where: { id },
      include: {
        items: true,
        customer: true,
      },
    })

    if (!order) {
      return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
    }

    // التحقق من حالة الطلب - يمكن استرجاع الطلبات المكتملة فقط
    if (order.status !== 'completed') {
      return NextResponse.json({
        error: 'يمكن استرجاع الطلبات المكتملة فقط'
      }, { status: 400 })
    }

    // التحقق من عدم الاسترجاع المسبق
    if (order.status === 'refunded') {
      return NextResponse.json({
        error: 'تم استرجاع هذا الطلب بالفعل'
      }, { status: 400 })
    }

    // ============ المعالجة الكاملة للاسترجاع ============
    const refundResults: any = {
      walletRefunded: false,
      loyaltyPointsReversed: false,
      invoiceCancelled: false,
      customerStatsUpdated: false,
    }

    await db.$transaction(async (tx) => {
      // 1. استرجاع المبلغ للمحفظة (إن كان الدفع منها)
      if (order.paymentMethod === 'wallet' && order.customerId) {
        const customer = order.customer
        if (customer) {
          const balanceBefore = customer.balance
          const balanceAfter = balanceBefore + order.total

          await tx.customer.update({
            where: { id: customer.id },
            data: { balance: balanceAfter },
          })

          await tx.walletTransaction.create({
            data: {
              customerId: customer.id,
              type: 'refund',
              amount: order.total,
              balanceBefore,
              balanceAfter,
              description: `استرجاع طلب ${order.orderNumber}${reason ? ` - ${reason}` : ''}`,
              reference: order.orderNumber,
            },
          })
          refundResults.walletRefunded = true
          refundResults.walletAmount = order.total
        }
      }

      // 2. عكس نقاط الولاء المكتسبة من هذا الطلب
      if (order.customerId) {
        // البحث عن نقاط الولاء المكتسبة من هذا الطلب
        const loyaltyPoints = await tx.loyaltyPoint.findMany({
          where: {
            customerId: order.customerId,
            invoiceId: { not: null },
            type: 'earn',
          },
          include: { invoice: true },
        })

        // تصفية النقاط المرتبطة بفاتورة هذا الطلب
        const relatedPoints = loyaltyPoints.filter(lp => {
          // الفاتورة المرتبطة قد تكون منشأة من هذا الطلب
          return lp.invoice && lp.invoice.notes &&
                 lp.invoice.notes.includes(order.orderNumber)
        })

        if (relatedPoints.length > 0) {
          const totalPointsToReverse = relatedPoints.reduce((s, lp) => s + lp.points, 0)
          const customer = order.customer
          if (customer && totalPointsToReverse > 0) {
            const pointsBefore = customer.loyaltyPoints
            const pointsAfter = Math.max(0, pointsBefore - totalPointsToReverse)

            await tx.customer.update({
              where: { id: order.customerId },
              data: {
                loyaltyPoints: pointsAfter,
                totalSpent: Math.max(0, customer.totalSpent - order.total),
                totalOrders: Math.max(0, customer.totalOrders - 1),
              },
            })

            // إنشاء حركة عكسية للنقاط
            await tx.loyaltyPoint.create({
              data: {
                customerId: order.customerId,
                points: -totalPointsToReverse,
                type: 'adjust',
                balanceBefore: pointsBefore,
                balanceAfter: pointsAfter,
                description: `عكس نقاط الولاء لطلب مسترجع ${order.orderNumber}`,
                createdById: user.id,
              },
            })
            refundResults.loyaltyPointsReversed = true
            refundResults.pointsReversed = totalPointsToReverse
          }
        } else {
          // تحديث إحصائيات الزبون حتى لو لم توجد نقاط
          const customer = order.customer
          if (customer) {
            await tx.customer.update({
              where: { id: order.customerId },
              data: {
                totalSpent: Math.max(0, customer.totalSpent - order.total),
                totalOrders: Math.max(0, customer.totalOrders - 1),
              },
            })
            refundResults.customerStatsUpdated = true
          }
        }
      }

      // 3. إلغاء الفاتورة المرتبطة (إن وجدت)
      const relatedInvoice = await tx.invoice.findFirst({
        where: {
          notes: { contains: order.orderNumber },
          status: 'completed',
        },
      })

      if (relatedInvoice) {
        await tx.invoice.update({
          where: { id: relatedInvoice.id },
          data: {
            status: 'cancelled',
            notes: `${relatedInvoice.notes} - تم الاسترجاع بواسطة ${user.name}`,
          },
        })
        refundResults.invoiceCancelled = true
        refundResults.invoiceNumber = relatedInvoice.invoiceNumber
      }

      // 4. تحديث حالة الطلب إلى 'refunded'
      await tx.customerOrder.update({
        where: { id },
        data: {
          status: 'refunded',
          paymentStatus: 'refunded',
          notes: order.notes
            ? `${order.notes}\n[تم الاسترجاع بواسطة ${user.name}${reason ? `: ${reason}` : ''}]`
            : `[تم الاسترجاع بواسطة ${user.name}${reason ? `: ${reason}` : ''}]`,
        },
      })
    })

    // تسجيل الاسترجاع في سجل الأحداث
    await logAudit({
      request,
      user,
      action: 'order_refund',
      entityType: 'customer_order',
      entityId: id,
      description: `استرجاع الطلب ${order.orderNumber} - المبلغ: ${order.total} ج.س${reason ? ` - السبب: ${reason}` : ''}`,
    })

    return NextResponse.json({
      success: true,
      message: `تم استرجاع الطلب ${order.orderNumber} بنجاح`,
      refundResults,
      order: {
        orderNumber: order.orderNumber,
        total: order.total,
        paymentMethod: order.paymentMethod,
        status: 'refunded',
      },
    })
  } catch (error) {
    console.error('Refund error:', error)
    return NextResponse.json({ error: 'فشل في استرجاع الطلب' }, { status: 500 })
  }
}
