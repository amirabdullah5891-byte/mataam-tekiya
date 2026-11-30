import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// POST /api/shifts/manual - تسجيل وردية يدوياً (للمدير)
// يستخدم عندما ينسى الكاشير فتح/إغلاق الوردية
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const {
      userId,
      startTime,
      endTime,
      openingCash,
      closingCash,
      notes,
    } = body

    if (!userId || !startTime || !endTime) {
      return NextResponse.json({
        error: 'المستخدم ووقت البداية والنهاية مطلوبون'
      }, { status: 400 })
    }

    const start = new Date(startTime)
    const end = new Date(endTime)

    if (end <= start) {
      return NextResponse.json({
        error: 'وقت النهاية يجب أن يكون بعد وقت البداية'
      }, { status: 400 })
    }

    // توليد رقم الوردية
    const year = start.getFullYear()
    const yearShiftsCount = await db.shift.count({
      where: {
        startTime: {
          gte: new Date(`${year}-01-01`),
          lt: new Date(`${year + 1}-01-01`),
        },
      },
    })
    const shiftNumber = `${year}-${String(yearShiftsCount + 1).padStart(4, '0')}`

    // حساب المبيعات في الفترة
    const [invoices, expenses] = await Promise.all([
      db.invoice.findMany({
        where: {
          cashierId: userId,
          createdAt: { gte: start, lte: end },
          status: 'completed',
        },
        select: { total: true, paymentMethod: true, discount: true },
      }),
      db.expense.findMany({
        where: {
          createdById: userId,
          date: { gte: start, lte: end },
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

    const opCash = parseFloat(openingCash) || 0
    const clCash = parseFloat(closingCash) || 0
    const expectedCash = opCash + cashSales - totalExpenses
    const cashDifference = clCash - expectedCash

    const shift = await db.shift.create({
      data: {
        shiftNumber,
        userId,
        startTime: start,
        endTime: end,
        openingCash: opCash,
        closingCash: clCash,
        expectedCash,
        cashDifference,
        totalSales,
        totalInvoices,
        totalDiscounts,
        totalExpenses,
        status: 'closed',
        closedAt: new Date(),
        notes: notes || 'تسجيل يدوي للوردية',
      },
      include: {
        user: { select: { id: true, name: true, username: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'shift_manual_create',
      entityType: 'shift',
      entityId: shift.id,
      description: `تسجيل وردية يدوياً ${shiftNumber} للمستخدم ${shift.user.name}`,
    })

    return NextResponse.json({
      success: true,
      shift,
      summary: {
        duration: (end.getTime() - start.getTime()) / (1000 * 60 * 60),
        totalSales,
        totalInvoices,
        totalDiscounts,
        totalExpenses,
        expectedCash,
        actualClosingCash: clCash,
        cashDifference,
      },
    })
  } catch (error) {
    console.error('Manual Shift Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
