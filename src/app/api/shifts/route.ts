import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/shifts - عرض الورديات
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') // open, closed
  const userId = searchParams.get('userId')
  const current = searchParams.get('current') === 'true'

  try {
    // الوردية الحالية للمستخدم
    if (current) {
      const openShift = await db.shift.findFirst({
        where: {
          userId: user.id,
          status: 'open',
        },
        orderBy: { startTime: 'desc' },
        include: {
          user: { select: { id: true, name: true, username: true } },
        },
      })

      return NextResponse.json({ shift: openShift })
    }

    // فلترة الورديات
    const where: any = {}
    if (status) where.status = status
    if (userId) where.userId = userId

    const shifts = await db.shift.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
      orderBy: { startTime: 'desc' },
      take: 50,
    })

    return NextResponse.json({ shifts })
  } catch (error) {
    console.error('Shifts GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/shifts - فتح وردية جديدة
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  try {
    const body = await req.json()
    const { openingCash, notes } = body

    // التحقق من عدم وجود وردية مفتوحة
    const openShift = await db.shift.findFirst({
      where: { userId: user.id, status: 'open' },
    })

    if (openShift) {
      return NextResponse.json({
        error: 'لديك وردية مفتوحة بالفعل',
        shift: openShift,
      }, { status: 400 })
    }

    // توليد رقم الوردية
    const year = new Date().getFullYear()
    const yearShiftsCount = await db.shift.count({
      where: {
        startTime: {
          gte: new Date(`${year}-01-01`),
          lt: new Date(`${year + 1}-01-01`),
        },
      },
    })
    const shiftNumber = `${year}-${String(yearShiftsCount + 1).padStart(4, '0')}`

    const shift = await db.shift.create({
      data: {
        shiftNumber,
        userId: user.id,
        openingCash: parseFloat(openingCash) || 0,
        notes,
        status: 'open',
      },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'shift_open',
      entityType: 'shift',
      entityId: shift.id,
      description: `فتح وردية ${shiftNumber} بنقدية افتتاحية ${openingCash} ج.س`,
    })

    return NextResponse.json({ success: true, shift })
  } catch (error) {
    console.error('Shifts POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/shifts - إقفال وردية
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  try {
    const body = await req.json()
    const { shiftId, closingCash, notes } = body

    if (!shiftId) {
      return NextResponse.json({ error: 'معرف الوردية مطلوب' }, { status: 400 })
    }

    const shift = await db.shift.findUnique({ where: { id: shiftId } })

    if (!shift) {
      return NextResponse.json({ error: 'الوردية غير موجودة' }, { status: 404 })
    }

    if (shift.status !== 'open') {
      return NextResponse.json({ error: 'الوردية مغلقة بالفعل' }, { status: 400 })
    }

    // التحقق من الصلاحية (المستخدم نفسه أو مدير)
    if (shift.userId !== user.id && user.role !== 'admin' && user.role !== 'manager') {
      return forbiddenResponse()
    }

    // حساب المبيعات والنقدية المتوقعة
    const [invoices, expenses] = await Promise.all([
      db.invoice.findMany({
        where: {
          shiftId: shift.id,
          status: 'completed',
        },
        select: { total: true, paymentMethod: true, discount: true },
      }),
      db.expense.findMany({
        where: {
          date: { gte: shift.startTime },
          createdById: user.id,
        },
        select: { amount: true },
      }),
    ])

    const totalSales = invoices.reduce((sum, inv) => sum + inv.total, 0)
    const totalInvoices = invoices.length
    const totalDiscounts = invoices.reduce((sum, inv) => sum + (inv.discount || 0), 0)
    const cashSales = invoices
      .filter(i => i.paymentMethod === 'cash')
      .reduce((sum, inv) => sum + inv.total, 0)
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)

    const expectedCash = shift.openingCash + cashSales - totalExpenses
    const actualClosingCash = parseFloat(closingCash) || 0
    const cashDifference = actualClosingCash - expectedCash

    const updatedShift = await db.shift.update({
      where: { id: shiftId },
      data: {
        endTime: new Date(),
        closingCash: actualClosingCash,
        expectedCash,
        cashDifference,
        totalSales,
        totalInvoices,
        totalDiscounts,
        totalExpenses,
        status: 'closed',
        closedAt: new Date(),
        notes: notes || shift.notes,
      },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'shift_close',
      entityType: 'shift',
      entityId: shiftId,
      description: `إقفال وردية ${shift.shiftNumber} - مبيعات: ${totalSales} ج.س، فرق النقدية: ${cashDifference} ج.س`,
    })

    return NextResponse.json({
      success: true,
      shift: updatedShift,
      summary: {
        totalSales,
        totalInvoices,
        totalDiscounts,
        totalExpenses,
        expectedCash,
        actualClosingCash,
        cashDifference,
      },
    })
  } catch (error) {
    console.error('Shifts PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
