import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// توليد رقم أمر شراء تسلسلي: PO-YYYY-NNN
async function generateOrderNumber(): Promise<string> {
  const year = new Date().getFullYear()
  const pattern = `PO-${year}-`

  const orders = await db.purchaseOrder.findMany({
    where: { orderNumber: { startsWith: pattern } },
    select: { orderNumber: true },
  })

  let maxNum = 0
  for (const o of orders) {
    const match = o.orderNumber.match(new RegExp(`^PO-${year}-(\\d+)$`))
    if (match) {
      const n = parseInt(match[1], 10)
      if (!isNaN(n) && n > maxNum) maxNum = n
    }
  }

  return `${pattern}${String(maxNum + 1).padStart(3, '0')}`
}

// توليد رقم فاتورة شراء تسلسلي: PUR-YYYYMMDD-NNN
async function generatePurchaseNumber(): Promise<string> {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')
  const prefix = `PUR-${yyyy}${mm}${dd}-`

  const startOfDay = new Date(today)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(today)
  endOfDay.setHours(23, 59, 59, 999)

  const todayCount = await db.purchase.count({
    where: { createdAt: { gte: startOfDay, lte: endOfDay } },
  })

  return `${prefix}${String(todayCount + 1).padStart(3, '0')}`
}

// GET /api/purchase-orders - قائمة أوامر الشراء
// Query: ?status=draft|sent|received&supplierId=xxx&limit=50
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')
  const supplierId = searchParams.get('supplierId')
  const limit = Number(searchParams.get('limit') || '50')

  try {
    const where: {
      status?: string
      supplierId?: string
    } = {}
    if (status && status !== 'all') where.status = status
    if (supplierId) where.supplierId = supplierId

    const orders = await db.purchaseOrder.findMany({
      where,
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
        items: true,
        createdBy: { select: { id: true, name: true } },
        purchase: { select: { id: true, purchaseNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    const stats = {
      total: orders.length,
      draft: orders.filter((o) => o.status === 'draft').length,
      sent: orders.filter((o) => o.status === 'sent').length,
      received: orders.filter((o) => o.status === 'received').length,
      cancelled: orders.filter((o) => o.status === 'cancelled').length,
      totalValue: orders.reduce((s, o) => s + o.total, 0),
    }

    return NextResponse.json({ orders, stats })
  } catch (error) {
    console.error('Purchase Orders GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/purchase-orders - إنشاء أمر شراء (مدير فقط)
// Body: { supplierId, expectedDate?, notes?, status?, items[] }
// item: { inventoryItemId?, name, quantity, unit?, unitCost }
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { supplierId, expectedDate, notes, status, items } = body

    if (!supplierId) {
      return NextResponse.json({ error: 'يجب اختيار مورد' }, { status: 400 })
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'يجب إضافة بند واحد على الأقل' }, { status: 400 })
    }

    const supplier = await db.supplier.findUnique({ where: { id: supplierId } })
    if (!supplier) {
      return NextResponse.json({ error: 'المورد غير موجود' }, { status: 404 })
    }

    // تجهيز البنود وحساب الإجماليات
    const itemsData = items.map((it: any) => {
      const qty = Math.max(0, Number(it.quantity) || 0)
      const unitCost = Math.max(0, Number(it.unitCost) || 0)
      return {
        inventoryItemId: it.inventoryItemId || null,
        name: String(it.name || '').trim(),
        quantity: qty,
        unit: it.unit || null,
        unitCost,
        total: qty * unitCost,
      }
    })

    const subtotal = itemsData.reduce((s, it) => s + it.total, 0)
    const total = subtotal

    const orderNumber = await generateOrderNumber()

    const order = await db.purchaseOrder.create({
      data: {
        orderNumber,
        supplierId,
        status: status || 'draft',
        expectedDate: expectedDate ? new Date(expectedDate) : null,
        subtotal,
        total,
        notes: notes?.trim() || null,
        createdById: user.id,
        items: { create: itemsData },
      },
      include: {
        items: true,
        supplier: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'purchase_order_create',
      entityType: 'purchase_order',
      entityId: order.id,
      description: `إنشاء أمر شراء ${orderNumber} من ${supplier.name} بقيمة ${total.toFixed(2)} ج.س`,
      metadata: {
        orderNumber,
        supplierId,
        supplierName: supplier.name,
        total,
        itemsCount: itemsData.length,
      },
    })

    return NextResponse.json({ success: true, order }, { status: 201 })
  } catch (error) {
    console.error('Purchase Orders POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/purchase-orders - تعديل حالة الأمر أو تحويله لـ received (مدير فقط)
// Body: { id, status?, notes?, expectedDate?, items? }
// عند تحويل الحالة إلى received: يُنشأ Purchase تلقائياً ويُحدّث المخزون
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { id, status, notes, expectedDate, items } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف أمر الشراء مطلوب' }, { status: 400 })
    }

    const existing = await db.purchaseOrder.findUnique({
      where: { id },
      include: { items: true, supplier: true, purchase: { select: { id: true, purchaseNumber: true } } },
    })
    if (!existing) {
      return NextResponse.json({ error: 'أمر الشراء غير موجود' }, { status: 404 })
    }

    // ===== التحويل إلى received: إنشاء Purchase + تحديث المخزون =====
    if (status === 'received' && existing.status !== 'received') {
      // منع التحويل إذا أنشأنا فاتورة شراء بالفعل
      if (existing.purchase) {
        return NextResponse.json(
          { error: 'تم استلام هذا الأمر بالفعل وأنشئ له فاتورة شراء' },
          { status: 400 }
        )
      }

      const purchaseNumber = await generatePurchaseNumber()

      const result = await db.$transaction(async (tx) => {
        // إنشاء فاتورة الشراء من بنود أمر الشراء
        const purchaseItemsData = existing.items.map((it) => ({
          inventoryItemId: it.inventoryItemId,
          name: it.name,
          quantity: it.quantity,
          unit: it.unit,
          unitCost: it.unitCost,
          total: it.quantity * it.unitCost,
        }))

        const purchase = await tx.purchase.create({
          data: {
            purchaseNumber,
            supplierId: existing.supplierId,
            subtotal: existing.subtotal,
            total: existing.total,
            paidAmount: 0,
            status: 'pending',
            notes: `من أمر شراء ${existing.orderNumber}`,
            createdById: user.id,
            purchaseOrderId: existing.id,
            items: { create: purchaseItemsData },
          },
        })

        // تحديث المخزون لكل بند مرتبط بعنصر مخزون
        for (const it of purchaseItemsData) {
          if (it.inventoryItemId) {
            await tx.inventoryItem.update({
              where: { id: it.inventoryItemId },
              data: {
                quantity: { increment: it.quantity },
                costPerUnit: it.unitCost,
                updatedAt: new Date(),
              },
            })

            await tx.stockMovement.create({
              data: {
                inventoryItemId: it.inventoryItemId,
                type: 'in',
                quantity: it.quantity,
                reason: `استلام من أمر شراء ${existing.orderNumber}`,
                reference: purchaseNumber,
              },
            })
          }
        }

        // تحديث رصيد المورد (المبلغ مستحق)
        await tx.supplier.update({
          where: { id: existing.supplierId },
          data: { balance: { increment: existing.total } },
        })

        // تحديث حالة أمر الشراء + الكميات المستلمة
        await tx.purchaseOrder.update({
          where: { id },
          data: {
            status: 'received',
            receivedDate: new Date(),
          },
        })

        for (const it of existing.items) {
          await tx.purchaseOrderItem.update({
            where: { id: it.id },
            data: { receivedQuantity: it.quantity },
          })
        }

        return purchase
      })

      await logAudit({
        req,
        user,
        action: 'purchase_order_update',
        entityType: 'purchase_order',
        entityId: id,
        description: `استلام أمر شراء ${existing.orderNumber} - إنشاء فاتورة شراء ${purchaseNumber} وتحديث المخزون`,
        metadata: {
          orderNumber: existing.orderNumber,
          newStatus: 'received',
          purchaseId: result.id,
          purchaseNumber,
          total: existing.total,
        },
      })

      return NextResponse.json({
        success: true,
        order: await db.purchaseOrder.findUnique({
          where: { id },
          include: {
            items: true,
            supplier: { select: { id: true, name: true } },
            purchase: { select: { id: true, purchaseNumber: true } },
          },
        }),
        purchase: result,
      })
    }

    // ===== تعديل عام (الحالة/الملاحظات/البنود) =====
    // تحديث البنود مسموح فقط في حالة draft
    if (items && existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'لا يمكن تعديل بنود أمر شراء غير مسودة' },
        { status: 400 }
      )
    }

    const data: Record<string, unknown> = {}
    if (status !== undefined) data.status = status
    if (notes !== undefined) data.notes = notes?.trim() || null
    if (expectedDate !== undefined) {
      data.expectedDate = expectedDate ? new Date(expectedDate) : null
    }

    let updatedOrder
    if (items && existing.status === 'draft') {
      const itemsData = items.map((it: any) => {
        const qty = Math.max(0, Number(it.quantity) || 0)
        const unitCost = Math.max(0, Number(it.unitCost) || 0)
        return {
          inventoryItemId: it.inventoryItemId || null,
          name: String(it.name || '').trim(),
          quantity: qty,
          unit: it.unit || null,
          unitCost,
          total: qty * unitCost,
        }
      })
      const subtotal = itemsData.reduce((s: number, it: any) => s + it.total, 0)
      data.subtotal = subtotal
      data.total = subtotal

      updatedOrder = await db.purchaseOrder.update({
        where: { id },
        data: {
          ...data,
          items: {
            deleteMany: {},
            create: itemsData,
          },
        },
        include: {
          items: true,
          supplier: { select: { id: true, name: true } },
        },
      })
    } else {
      updatedOrder = await db.purchaseOrder.update({
        where: { id },
        data,
        include: {
          items: true,
          supplier: { select: { id: true, name: true } },
        },
      })
    }

    await logAudit({
      req,
      user,
      action: 'purchase_order_update',
      entityType: 'purchase_order',
      entityId: id,
      description: `تعديل أمر شراء ${existing.orderNumber}`,
      metadata: { updatedFields: Object.keys(data) },
    })

    return NextResponse.json({ success: true, order: updatedOrder })
  } catch (error) {
    console.error('Purchase Orders PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/purchase-orders?id=xxx - حذف أمر شراء (فقط إذا كان draft) (مدير فقط)
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف أمر الشراء مطلوب' }, { status: 400 })
    }

    const existing = await db.purchaseOrder.findUnique({
      where: { id },
      select: { id: true, orderNumber: true, status: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'أمر الشراء غير موجود' }, { status: 404 })
    }

    if (existing.status !== 'draft') {
      return NextResponse.json(
        { error: 'لا يمكن حذف أمر شراء إلا في حالة المسودة' },
        { status: 400 }
      )
    }

    await db.purchaseOrder.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'purchase_order_delete',
      entityType: 'purchase_order',
      entityId: id,
      description: `حذف أمر شراء ${existing.orderNumber}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Purchase Orders DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
