import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// توليد رقم فاتورة تسلسلي بصيغة INV-YYYYMMDD-XXX
async function generateInvoiceNumber(): Promise<string> {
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

  const seq = String(todayCount + 1).padStart(3, '0')
  return `${prefix}${seq}`
}

// POST /api/customer-orders/[id]/invoice
// استخراج فاتورة من طلب زبون:
// 1) البحث عن فاتورة موجودة مرتبطة بالطلب (notes يحوي orderNumber)
// 2) إنشاء فاتورة جديدة من بنود الطلب إن لم توجد
// 3) إرجاع معرف الفاتورة لاستخدامه في الطباعة
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser(request)
    if (!user) return unauthorizedResponse()

    const { id } = await params

    const order = await db.customerOrder.findUnique({
      where: { id },
      include: { items: true },
    })

    if (!order) {
      return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
    }

    // 1) البحث عن فاتورة موجودة مرتبطة بالطلب
    const existingInvoice = await db.invoice.findFirst({
      where: {
        notes: { contains: order.orderNumber },
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    })

    if (existingInvoice) {
      // تسجيل حدث استخراج فاتورة موجودة
      await logAudit({
        action: 'invoice_create',
        entityType: 'invoice',
        entityId: existingInvoice.id,
        description: `استخراج فاتورة موجودة ${existingInvoice.invoiceNumber} من الطلب ${order.orderNumber}`,
        userId: user.id,
        metadata: {
          orderNumber: order.orderNumber,
          orderId: order.id,
          invoiceNumber: existingInvoice.invoiceNumber,
          invoiceId: existingInvoice.id,
          reused: true,
        },
      })

      return NextResponse.json({
        success: true,
        invoice: existingInvoice,
        reused: true,
        message: `تم العثور على فاتورة مرتبطة ${existingInvoice.invoiceNumber}`,
      })
    }

    // 2) إنشاء فاتورة جديدة من بنود الطلب
    const invoiceNumber = await generateInvoiceNumber()

    const invoiceItemsData = order.items.map(it => ({
      menuItemId: it.menuItemId,
      name: it.name,
      quantity: it.quantity,
      price: it.price + (it.customizationsPrice || 0),
      total: it.total,
    }))

    const subtotal = order.subtotal
    const total = order.total

    const invoice = await db.invoice.create({
      data: {
        invoiceNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerId: order.customerId,
        tableNumber: order.tableNumber,
        subtotal,
        taxRate: 0,
        taxAmount: 0,
        discount: 0,
        discountType: 'none',
        total,
        paidAmount: order.paymentStatus === 'paid' ? total : 0,
        change: 0,
        paymentMethod: order.paymentMethod,
        status: order.paymentStatus === 'paid' ? 'completed' : 'completed',
        notes: `فاتورة منشأة من طلب ${order.orderNumber}`,
        shift: null,
        shiftId: null,
        cashierId: user.id,
        items: { create: invoiceItemsData },
      },
      include: { items: true },
    })

    // تسجيل إنشاء الفاتورة
    await logAudit({
      action: 'invoice_create',
      entityType: 'invoice',
      entityId: invoice.id,
      description: `فاتورة ${invoiceNumber} منشأة من طلب ${order.orderNumber} بقيمة ${total} ج.س`,
      userId: user.id,
      metadata: {
        orderNumber: order.orderNumber,
        orderId: order.id,
        invoiceNumber,
        invoiceId: invoice.id,
        total,
        reused: false,
      },
    })

    return NextResponse.json({
      success: true,
      invoice,
      reused: false,
      message: `تم إنشاء فاتورة ${invoiceNumber} بنجاح`,
    }, { status: 201 })
  } catch (error: any) {
    console.error('Error generating invoice from order:', error)
    return NextResponse.json(
      { error: error.message || 'فشل في استخراج الفاتورة' },
      { status: 500 }
    )
  }
}
