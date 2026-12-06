import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { logAudit } from '@/lib/audit'

// رسائل SMS حسب حالة الطلب
function getStatusMessage(status: string, orderNumber: string, total: number): string {
  switch (status) {
    case 'confirmed':
      return `${RESTAURANT_INFO.name}: تم تأكيد طلبك ${orderNumber}. جاري التحضير. شكراً لك!`
    case 'preparing':
      return `${RESTAURANT_INFO.name}: طلبك ${orderNumber} قيد التحضير الآن. سنخبرك عند جاهزيته.`
    case 'ready':
      return `${RESTAURANT_INFO.name}: طلبك ${orderNumber} جاهز للتسليم! يرجى الحضور لاستلامه.`
    case 'completed':
      return `${RESTAURANT_INFO.name}: تم تسليم طلبك ${orderNumber} بقيمة ${total} ج.س. نتمنى لكم وجبة شهية وننتظر عودتكم!`
    case 'cancelled':
      return `${RESTAURANT_INFO.name}: نعتذر، تم إلغاء طلبك ${orderNumber}. للاستفسار اتصل على ${RESTAURANT_INFO.phones[0]}`
    default:
      return `${RESTAURANT_INFO.name}: تحديث حالة طلبك ${orderNumber}: ${status}`
  }
}

// PUT /api/customer-orders/[id]/status - تحديث حالة الطلب + إرسال SMS تلقائي
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return unauthorizedResponse()

    const { id } = await params
    const body = await request.json()
    const { status, paymentStatus } = body

    const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled']
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'حالة غير صالحة' }, { status: 400 })
    }

    // التحقق من حالة الدفع إن وُجدت
    const validPaymentStatuses = ['pending', 'paid', 'failed']
    if (paymentStatus && !validPaymentStatuses.includes(paymentStatus)) {
      return NextResponse.json({ error: 'حالة دفع غير صالحة' }, { status: 400 })
    }

    const existing = await db.customerOrder.findUnique({
      where: { id },
      include: { customer: true, items: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
    }

    const data: {
      status: string
      paymentStatus?: string
      acceptedById?: string
      acceptedAt?: Date
      confirmedAt?: Date
      completedAt?: Date
    } = { status }

    // تحديث حالة الدفع إن أُرسلت (مثلاً عند استلام الكاشير للدفع)
    if (paymentStatus) {
      data.paymentStatus = paymentStatus
    }

    if (status === 'confirmed' && !existing.acceptedById) {
      data.acceptedById = user.id
      data.acceptedAt = new Date()
    }

    // عند التأكيد، نسجّل وقت التأكيد (يُستخدم كوقت للدفع عند استلام الكاشير)
    if (status === 'confirmed' && !existing.confirmedAt) {
      data.confirmedAt = new Date()
    }

    if (status === 'completed') {
      data.completedAt = new Date()
    }

    // معالجة الإلغاء مع استرجاع المحفظة
    // منع الاسترجاع المزدوج: التحقق من عدم وجود معاملة استرجاع سابقة
    if (status === 'cancelled' && existing.paymentMethod === 'wallet' && existing.customerId) {
      // فحص: هل تم استرجاع المبلغ بالفعل لهذا الطلب؟
      const existingRefund = await db.walletTransaction.findFirst({
        where: {
          customerId: existing.customerId,
          type: 'refund',
          reference: existing.orderNumber,
        },
        select: { id: true },
      })

      if (existingRefund) {
        return NextResponse.json({
          error: 'تم استرجاع المبلغ لهذا الطلب بالفعل'
        }, { status: 400 })
      }

      // استرجاع آمن بقفل الصف
      await db.$transaction(async (tx) => {
        // قفل صف الزبون
        const lockedRows = await tx.$queryRaw`
          SELECT balance FROM "Customer" WHERE id = ${existing.customerId} FOR UPDATE
        ` as any[]

        if (lockedRows.length === 0) {
          throw new Error('الزبون غير موجود')
        }

        const balanceBefore = Number(lockedRows[0].balance)
        const balanceAfter = balanceBefore + existing.total

        // حد أقصى للرصيد لمنع التضخيم
        const MAX_BALANCE = 1000000
        if (balanceAfter > MAX_BALANCE) {
          throw new Error(`الحد الأقصى لرصيد المحفظة هو ${MAX_BALANCE} ج.س`)
        }

        await tx.customer.update({
          where: { id: existing.customerId },
          data: { balance: balanceAfter },
        })

        await tx.walletTransaction.create({
          data: {
            customerId: existing.customerId,
            type: 'refund',
            amount: existing.total,
            balanceBefore,
            balanceAfter,
            description: `استرجاع طلب ملغى ${existing.orderNumber}`,
            reference: existing.orderNumber,
          },
        })

        const updated = await tx.customerOrder.update({
          where: { id },
          data,
          include: { items: true },
        })

        return updated
      })

      // إرسال إشعار SMS للزبون
      if (existing.customerPhone) {
        await db.notification.create({
          data: {
            customerPhone: existing.customerPhone,
            customerName: existing.customerName,
            message: getStatusMessage('cancelled', existing.orderNumber, existing.total),
            type: 'order_status',
            reference: existing.orderNumber,
            status: 'sent',
            sentAt: new Date(),
          },
        })
      }

      return NextResponse.json({
        success: true,
        message: `تم إلغاء الطلب واسترجاع ${existing.total} ج.س لمحفظة الزبون`,
      })
    }

    const updated = await db.customerOrder.update({
      where: { id },
      data,
      include: { items: true },
    })

    // ============ عند إكتمال الطلب: إنشاء فاتورة تلقائياً ليُحتسب في المبيعات ============
    if (status === 'completed' && existing.status !== 'completed') {
      // التحقق من عدم وجود فاتورة مرتبطة بالفعل
      const existingInvoice = await db.invoice.findFirst({
        where: {
          customerPhone: existing.customerPhone || undefined,
          notes: { contains: existing.orderNumber },
        },
      })

      if (!existingInvoice) {
        // توليد رقم فاتورة
        const today = new Date()
        const yyyy = today.getFullYear()
        const mm = String(today.getMonth() + 1).padStart(2, '0')
        const dd = String(today.getDate()).padStart(2, '0')
        const prefix = `INV-${yyyy}${mm}${dd}-`
        const startOfDay = new Date(today)
        startOfDay.setHours(0, 0, 0, 0)
        const endOfDay = new Date(today)
        endOfDay.setHours(23, 59, 59, 999)
        const todayCount = await db.invoice.count({
          where: { createdAt: { gte: startOfDay, lte: endOfDay } },
        })
        const invoiceNumber = `${prefix}${String(todayCount + 1).padStart(3, '0')}`

        // إنشاء الفاتورة من بنود الطلب
        const invoiceItemsData = existing.items.map(it => ({
          menuItemId: it.menuItemId,
          name: it.name,
          quantity: it.quantity,
          price: it.price,
          total: it.total,
        }))

        const subtotal = existing.subtotal
        const total = existing.total

        await db.invoice.create({
          data: {
            invoiceNumber,
            customerName: existing.customerName,
            customerPhone: existing.customerPhone,
            customerId: existing.customerId,
            tableNumber: existing.tableNumber,
            subtotal,
            taxRate: 0,
            taxAmount: 0,
            discount: 0,
            discountType: 'none',
            total,
            paidAmount: existing.paymentMethod === 'wallet' ? total : total,
            change: 0,
            paymentMethod: existing.paymentMethod,
            status: 'completed',
            notes: `فاتورة منشأة تلقائياً من طلب المنيو ${existing.orderNumber}`,
            shift: null,
            shiftId: null,
            cashierId: user.id,
            items: { create: invoiceItemsData },
          },
        })
      }
    }

    // إرسال إشعار SMS تلقائي للزبون عند تغير الحالة (لكل الحالات ما عدا pending)
    if (status !== 'pending' && existing.customerPhone) {
      try {
        await db.notification.create({
          data: {
            customerPhone: existing.customerPhone,
            customerName: existing.customerName,
            message: getStatusMessage(status, existing.orderNumber, existing.total),
            type: 'order_status',
            reference: existing.orderNumber,
            status: 'sent',
            sentAt: new Date(),
          },
        })
      } catch (e) {
        console.error('Failed to send notification:', e)
      }
    }

    // تسجيل تغيير حالة الطلب
    await logAudit({
      action: 'order_status_change',
      entityType: 'customer_order',
      entityId: id,
      description: `تغيير حالة الطلب ${existing.orderNumber} إلى ${status}${paymentStatus ? ` (دفع: ${paymentStatus})` : ''}`,
      userId: user.id,
      metadata: {
        orderNumber: existing.orderNumber,
        oldStatus: existing.status,
        newStatus: status,
        oldPaymentStatus: existing.paymentStatus,
        newPaymentStatus: paymentStatus || existing.paymentStatus,
        total: existing.total,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating order status:', error)
    return NextResponse.json({ error: 'فشل في تحديث حالة الطلب' }, { status: 500 })
  }
}
