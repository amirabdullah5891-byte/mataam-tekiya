import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

const VALID_TYPES = ['receipt', 'delivery', 'in', 'out']

// بادئة رقم الأمر حسب النوع
const TYPE_PREFIX: Record<string, string> = {
  receipt: 'GRN', // Goods Receipt Note (استلام من مورد)
  delivery: 'DDN', // Delivery Note (تسليم)
  in: 'IN', // إذن دخول
  out: 'OUT', // إذن خروج
}

// وصف عربي للنوع
const TYPE_LABEL: Record<string, string> = {
  receipt: 'استلام من مورد',
  delivery: 'تسليم',
  in: 'إذن دخول',
  out: 'إذن خروج',
}

// هل النوع يزيد المخزون؟ (receipt, in) أم ينقصه؟ (delivery, out)
function isIncrementType(type: string): boolean {
  return type === 'receipt' || type === 'in'
}

// توليد رقم أمر مخزون تسلسلي: {PREFIX}-YYYY-NNN
async function generateOrderNumber(type: string): Promise<string> {
  const prefix = TYPE_PREFIX[type]
  const year = new Date().getFullYear()
  const pattern = `${prefix}-${year}-`

  const orders = await db.inventoryOrder.findMany({
    where: { orderNumber: { startsWith: pattern } },
    select: { orderNumber: true },
  })

  let maxNum = 0
  for (const o of orders) {
    const match = o.orderNumber.match(new RegExp(`^${prefix}-${year}-(\\d+)$`))
    if (match) {
      const n = parseInt(match[1], 10)
      if (!isNaN(n) && n > maxNum) maxNum = n
    }
  }

  return `${pattern}${String(maxNum + 1).padStart(3, '0')}`
}

// GET /api/inventory-orders - قائمة أوامر المخزون
// Query: ?type=receipt|delivery|in|out&limit=100
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type')
  const limit = Number(searchParams.get('limit') || '100')

  try {
    const where: { type?: string } = {}
    if (type && VALID_TYPES.includes(type)) where.type = type

    const orders = await db.inventoryOrder.findMany({
      where,
      include: {
        items: {
          include: {
            inventoryItem: { select: { id: true, name: true, unit: true, costPerUnit: true } },
          },
        },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { date: 'desc' },
      take: limit,
    })

    const stats = {
      total: orders.length,
      receipt: orders.filter((o) => o.type === 'receipt').length,
      delivery: orders.filter((o) => o.type === 'delivery').length,
      in: orders.filter((o) => o.type === 'in').length,
      out: orders.filter((o) => o.type === 'out').length,
      totalValue: orders.reduce((s, o) => s + o.totalValue, 0),
    }

    return NextResponse.json({ orders, stats })
  } catch (error) {
    console.error('Inventory Orders GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/inventory-orders - إنشاء أمر مخزون وتحديث المخزون (مدير/كاشير)
// Body: { type, partyType?, partyId?, partyName?, reference?, purchaseOrderId?,
//         date?, notes?, items[] }
// item: { inventoryItemId, name, quantity, unit, unitCost?, notes? }
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  // POST للمدير/الكاشير (admin مضمّن أيضاً)
  if (user.role !== 'admin' && user.role !== 'manager' && user.role !== 'cashier') {
    return forbiddenResponse('هذه الميزة للمدير أو الكاشير فقط')
  }

  try {
    const body = await req.json()
    const {
      type,
      partyType,
      partyId,
      partyName,
      reference,
      purchaseOrderId,
      date,
      notes,
      items,
    } = body

    if (!type || !VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: 'نوع الأمر غير صالح (receipt, delivery, in, out)' },
        { status: 400 }
      )
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'يجب إضافة بند واحد على الأقل' }, { status: 400 })
    }

    // تجهيز البنود والتحقق من عناصر المخزون
    const inventoryItemIds = items
      .map((i: any) => i.inventoryItemId)
      .filter(Boolean) as string[]

    if (inventoryItemIds.length !== items.length) {
      return NextResponse.json(
        { error: 'كل بند يجب أن يكون مرتبطاً بعنصر مخزون' },
        { status: 400 }
      )
    }

    const inventoryItems = await db.inventoryItem.findMany({
      where: { id: { in: inventoryItemIds } },
      select: { id: true, name: true, unit: true, costPerUnit: true, quantity: true },
    })
    const inventoryMap = new Map(inventoryItems.map((i) => [i.id, i]))

    // التحقق من توفر الكمية للأوامر المنقصة (delivery, out)
    const increment = isIncrementType(type)
    if (!increment) {
      for (const it of items) {
        const inv = inventoryMap.get(it.inventoryItemId)
        if (!inv) {
          return NextResponse.json(
            { error: `عنصر المخزون غير موجود: ${it.inventoryItemId}` },
            { status: 404 }
          )
        }
        const qty = Math.max(0, Number(it.quantity) || 0)
        if (inv.quantity < qty) {
          return NextResponse.json(
            {
              error: `الكمية المطلوبة (${qty}) من "${inv.name}" أكبر من المخزون المتاح (${inv.quantity})`,
            },
            { status: 400 }
          )
        }
      }
    }

    // تجهيز بنود الأمر
    const itemsData = items.map((it: any) => {
      const inv = inventoryMap.get(it.inventoryItemId)
      const qty = Math.max(0, Number(it.quantity) || 0)
      const unitCost = it.unitCost != null ? Number(it.unitCost) : inv?.costPerUnit || 0
      return {
        inventoryItemId: it.inventoryItemId,
        name: String(it.name || inv?.name || '').trim(),
        quantity: qty,
        unit: String(it.unit || inv?.unit || '').trim(),
        unitCost,
        total: qty * unitCost,
        notes: it.notes?.trim() || null,
      }
    })

    const totalValue = itemsData.reduce((s, it) => s + it.total, 0)
    const orderNumber = await generateOrderNumber(type)
    const movementType = increment ? 'in' : 'out'
    const sign = increment ? 1 : -1

    // إنشاء الأمر + تحديث المخزون + حركات المخزون في معاملة واحدة
    const order = await db.$transaction(async (tx) => {
      const newOrder = await tx.inventoryOrder.create({
        data: {
          orderNumber,
          type,
          partyType: partyType || null,
          partyId: partyId || null,
          partyName: partyName || null,
          reference: reference?.trim() || null,
          purchaseOrderId: purchaseOrderId || null,
          date: date ? new Date(date) : new Date(),
          totalValue,
          notes: notes?.trim() || null,
          createdById: user.id,
          items: { create: itemsData },
        },
        include: { items: true },
      })

      // تحديث المخزون + تسجيل الحركة لكل بند
      for (const it of itemsData) {
        await tx.inventoryItem.update({
          where: { id: it.inventoryItemId },
          data: {
            quantity: { increment: sign * it.quantity },
            // تحديث التكلفة عند الاستلام فقط
            ...(increment && it.unitCost > 0 ? { costPerUnit: it.unitCost } : {}),
            updatedAt: new Date(),
          },
        })

        await tx.stockMovement.create({
          data: {
            inventoryItemId: it.inventoryItemId,
            type: movementType,
            quantity: it.quantity,
            reason: `${TYPE_LABEL[type]} - ${orderNumber}`,
            reference: orderNumber,
          },
        })
      }

      return newOrder
    })

    await logAudit({
      req,
      user,
      action: 'inventory_order_create',
      entityType: 'inventory_order',
      entityId: order.id,
      description: `إنشاء أمر مخزون ${orderNumber} (${TYPE_LABEL[type]}) بقيمة ${totalValue.toFixed(2)} ج.س - ${itemsData.length} بند`,
      metadata: {
        orderNumber,
        type,
        totalValue,
        itemsCount: itemsData.length,
        inventoryImpact: increment ? 'increase' : 'decrease',
      },
    })

    return NextResponse.json({ success: true, order }, { status: 201 })
  } catch (error) {
    console.error('Inventory Orders POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/inventory-orders?id=xxx - حذف أمر (مع عكس تأثيره على المخزون) (مدير فقط)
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
      return NextResponse.json({ error: 'معرف أمر المخزون مطلوب' }, { status: 400 })
    }

    const existing = await db.inventoryOrder.findUnique({
      where: { id },
      include: { items: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'أمر المخزون غير موجود' }, { status: 404 })
    }

    const increment = isIncrementType(existing.type)
    const sign = increment ? -1 : 1 // عكس التأثير الأصلي
    const reversalType = increment ? 'out' : 'in'

    // عكس تأثير المخزون + حذف الأمر في معاملة واحدة
    await db.$transaction(async (tx) => {
      for (const it of existing.items) {
        await tx.inventoryItem.update({
          where: { id: it.inventoryItemId },
          data: {
            quantity: { increment: sign * it.quantity },
            updatedAt: new Date(),
          },
        })

        await tx.stockMovement.create({
          data: {
            inventoryItemId: it.inventoryItemId,
            type: reversalType,
            quantity: it.quantity,
            reason: `عكس أمر مخزون محذوف ${existing.orderNumber}`,
            reference: existing.orderNumber,
          },
        })
      }

      await tx.inventoryOrder.delete({ where: { id } })
    })

    await logAudit({
      req,
      user,
      action: 'inventory_order_delete',
      entityType: 'inventory_order',
      entityId: id,
      description: `حذف أمر مخزون ${existing.orderNumber} (${TYPE_LABEL[existing.type]}) وعكس تأثيره على المخزون`,
      metadata: {
        orderNumber: existing.orderNumber,
        type: existing.type,
        reversedItems: existing.items.length,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Inventory Orders DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
