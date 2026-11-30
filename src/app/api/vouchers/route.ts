import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// توليد رقم سند تسلسلي حسب النوع والسنة
// receipt => RV-YYYY-NNN , payment => PV-YYYY-NNN
async function generateVoucherNumber(type: string): Promise<string> {
  const prefix = type === 'receipt' ? 'RV' : 'PV'
  const year = new Date().getFullYear()
  const pattern = `${prefix}-${year}-`

  const vouchers = await db.paymentVoucher.findMany({
    where: { voucherNumber: { startsWith: pattern } },
    select: { voucherNumber: true },
  })

  let maxNum = 0
  for (const v of vouchers) {
    const match = v.voucherNumber.match(new RegExp(`^${prefix}-${year}-(\\d+)$`))
    if (match) {
      const n = parseInt(match[1], 10)
      if (!isNaN(n) && n > maxNum) maxNum = n
    }
  }

  const next = maxNum + 1
  return `${pattern}${String(next).padStart(3, '0')}`
}

// GET /api/vouchers - قائمة السندات
// Query: ?type=receipt|payment&partyType=customer&from=xxx&to=xxx&limit=100
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type')
  const partyType = searchParams.get('partyType')
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const limit = Number(searchParams.get('limit') || '100')

  try {
    const where: {
      type?: string
      partyType?: string
      date?: { gte?: Date; lte?: Date }
    } = {}

    if (type && (type === 'receipt' || type === 'payment')) where.type = type
    if (partyType) where.partyType = partyType
    if (from || to) {
      const range: { gte?: Date; lte?: Date } = {}
      if (from) {
        const f = new Date(from)
        f.setHours(0, 0, 0, 0)
        range.gte = f
      }
      if (to) {
        const t = new Date(to)
        t.setHours(23, 59, 59, 999)
        range.lte = t
      }
      where.date = range
    }

    const vouchers = await db.paymentVoucher.findMany({
      where,
      include: {
        user: { select: { id: true, name: true } },
        invoice: { select: { id: true, invoiceNumber: true } },
      },
      orderBy: { date: 'desc' },
      take: limit,
    })

    // ملخص مالي
    const summary = {
      total: vouchers.length,
      receiptsTotal: vouchers
        .filter((v) => v.type === 'receipt')
        .reduce((s, v) => s + v.amount, 0),
      paymentsTotal: vouchers
        .filter((v) => v.type === 'payment')
        .reduce((s, v) => s + v.amount, 0),
    }

    return NextResponse.json({ vouchers, summary })
  } catch (error) {
    console.error('Vouchers GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/vouchers - إنشاء سند (مدير فقط)
// Body: { type, partyType, partyId?, partyName, partyPhone?, amount, method?, reference?,
//         category?, description?, invoiceId?, shiftId?, date? }
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const {
      type,
      partyType,
      partyId,
      partyName,
      partyPhone,
      amount,
      method,
      reference,
      category,
      description,
      invoiceId,
      shiftId,
      date,
    } = body

    if (!type || (type !== 'receipt' && type !== 'payment')) {
      return NextResponse.json(
        { error: 'نوع السند غير صالح (receipt أو payment)' },
        { status: 400 }
      )
    }
    if (!partyType || !partyName) {
      return NextResponse.json(
        { error: 'نوع الطرف واسم الطرف مطلوبان' },
        { status: 400 }
      )
    }
    const amountNum = Number(amount)
    if (!amountNum || isNaN(amountNum) || amountNum <= 0) {
      return NextResponse.json({ error: 'المبلغ يجب أن يكون أكبر من صفر' }, { status: 400 })
    }

    const voucherNumber = await generateVoucherNumber(type)

    const voucher = await db.paymentVoucher.create({
      data: {
        voucherNumber,
        type,
        partyType,
        partyId: partyId || null,
        partyName: String(partyName).trim(),
        partyPhone: partyPhone?.trim() || null,
        amount: amountNum,
        method: method || 'cash',
        reference: reference?.trim() || null,
        category: category || null,
        description: description?.trim() || null,
        invoiceId: invoiceId || null,
        shiftId: shiftId || null,
        userId: user.id,
        date: date ? new Date(date) : new Date(),
      },
      include: {
        user: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'voucher_create',
      entityType: 'voucher',
      entityId: voucher.id,
      description: `إنشاء سند ${type === 'receipt' ? 'قبض' : 'صرف'} ${voucherNumber} بقيمة ${amountNum} ج.س - ${partyName}`,
      metadata: {
        voucherNumber,
        type,
        partyType,
        partyName,
        amount: amountNum,
        method: method || 'cash',
      },
    })

    return NextResponse.json({ success: true, voucher }, { status: 201 })
  } catch (error) {
    console.error('Vouchers POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/vouchers - تعديل سند (مدير فقط)
// Body: { id, ...fields }
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { id, amount, date, invoiceId, shiftId, partyId, ...rest } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف السند مطلوب' }, { status: 400 })
    }

    const existing = await db.paymentVoucher.findUnique({
      where: { id },
      select: { id: true, voucherNumber: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'السند غير موجود' }, { status: 404 })
    }

    const data: Record<string, unknown> = { ...rest }
    if (amount !== undefined) {
      const amountNum = Number(amount)
      if (!amountNum || amountNum <= 0) {
        return NextResponse.json({ error: 'المبلغ يجب أن يكون أكبر من صفر' }, { status: 400 })
      }
      data.amount = amountNum
    }
    if (date !== undefined) {
      data.date = date ? new Date(date) : new Date()
    }
    if (invoiceId !== undefined) data.invoiceId = invoiceId || null
    if (shiftId !== undefined) data.shiftId = shiftId || null
    if (partyId !== undefined) data.partyId = partyId || null
    // تنظيف الحقول النصية الفارغة
    for (const key of ['partyPhone', 'reference', 'category', 'description']) {
      if (data[key] === '') data[key] = null
    }

    const voucher = await db.paymentVoucher.update({
      where: { id },
      data,
      include: {
        user: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'voucher_update',
      entityType: 'voucher',
      entityId: id,
      description: `تعديل سند ${existing.voucherNumber}`,
      metadata: { updatedFields: Object.keys(data) },
    })

    return NextResponse.json({ success: true, voucher })
  } catch (error) {
    console.error('Vouchers PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/vouchers?id=xxx - حذف سند (مدير فقط)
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
      return NextResponse.json({ error: 'معرف السند مطلوب' }, { status: 400 })
    }

    const existing = await db.paymentVoucher.findUnique({
      where: { id },
      select: { id: true, voucherNumber: true, type: true, amount: true, partyName: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'السند غير موجود' }, { status: 404 })
    }

    await db.paymentVoucher.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'voucher_delete',
      entityType: 'voucher',
      entityId: id,
      description: `حذف سند ${existing.voucherNumber} (${existing.type === 'receipt' ? 'قبض' : 'صرف'}) بقيمة ${existing.amount} ج.س - ${existing.partyName}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Vouchers DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
