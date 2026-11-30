import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

const VALID_TYPES = ['salary', 'advance', 'bonus', 'overtime']

// GET /api/employees/[id]/payments - سجل مدفوعات موظف
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { id: employeeId } = await params

  try {
    const employee = await db.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true, employeeCode: true, position: true, isActive: true },
    })
    if (!employee) {
      return NextResponse.json({ error: 'الموظف غير موجود' }, { status: 404 })
    }

    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type')
    const limit = Number(searchParams.get('limit') || '100')

    const where: { employeeId: string; type?: string } = { employeeId }
    if (type && VALID_TYPES.includes(type)) where.type = type

    const payments = await db.employeePayment.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { paymentDate: 'desc' },
      take: limit,
    })

    // ملخص المدفوعات
    const summary = {
      total: payments.reduce((s, p) => s + p.amount, 0),
      salary: payments.filter((p) => p.type === 'salary').reduce((s, p) => s + p.amount, 0),
      advance: payments.filter((p) => p.type === 'advance').reduce((s, p) => s + p.amount, 0),
      bonus: payments.filter((p) => p.type === 'bonus').reduce((s, p) => s + p.amount, 0),
      overtime: payments.filter((p) => p.type === 'overtime').reduce((s, p) => s + p.amount, 0),
      count: payments.length,
    }

    return NextResponse.json({ employee, payments, summary })
  } catch (error) {
    console.error('Employee Payments GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/employees/[id]/payments - تسجيل دفعة جديدة (مدير فقط)
// Body: { type, amount, periodFrom?, periodTo?, paymentDate?, method?, reference?, notes? }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  const { id: employeeId } = await params

  try {
    const employee = await db.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true, employeeCode: true, position: true },
    })
    if (!employee) {
      return NextResponse.json({ error: 'الموظف غير موجود' }, { status: 404 })
    }

    const body = await req.json()
    const { type, amount, periodFrom, periodTo, paymentDate, method, reference, notes } = body

    if (!type || !VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: 'نوع الدفعة غير صالح (salary, advance, bonus, overtime)' },
        { status: 400 }
      )
    }
    const amountNum = Number(amount)
    if (!amountNum || isNaN(amountNum) || amountNum <= 0) {
      return NextResponse.json({ error: 'المبلغ يجب أن يكون أكبر من صفر' }, { status: 400 })
    }

    const payment = await db.employeePayment.create({
      data: {
        employeeId,
        type,
        amount: amountNum,
        periodFrom: periodFrom ? new Date(periodFrom) : null,
        periodTo: periodTo ? new Date(periodTo) : null,
        paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
        method: method || 'cash',
        reference: reference?.trim() || null,
        notes: notes?.trim() || null,
        createdById: user.id,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'employee_payment_create',
      entityType: 'employee_payment',
      entityId: payment.id,
      description: `تسجيل دفعة ${type} بقيمة ${amountNum} ج.س للموظف ${employee.name} (${employee.employeeCode})`,
      metadata: {
        employeeId,
        employeeName: employee.name,
        type,
        amount: amountNum,
        method: method || 'cash',
      },
    })

    return NextResponse.json({ success: true, payment }, { status: 201 })
  } catch (error) {
    console.error('Employee Payments POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
