import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// توليد كود موظف تسلسلي (EMP-001, EMP-002, ...)
async function generateEmployeeCode(): Promise<string> {
  const employees = await db.employee.findMany({
    where: { employeeCode: { startsWith: 'EMP-' } },
    select: { employeeCode: true },
  })

  let maxNum = 0
  for (const e of employees) {
    const match = e.employeeCode.match(/^EMP-(\d+)$/)
    if (match) {
      const n = parseInt(match[1], 10)
      if (!isNaN(n) && n > maxNum) maxNum = n
    }
  }

  const next = maxNum + 1
  return `EMP-${String(next).padStart(3, '0')}`
}

// GET /api/employees - قائمة الموظفين
// Query params: ?isActive=true&position=شيف&department=المطبخ
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const isActive = searchParams.get('isActive')
  const position = searchParams.get('position')
  const department = searchParams.get('department')

  try {
    const where: {
      isActive?: boolean
      position?: string
      department?: string
    } = {}

    if (isActive === 'true') where.isActive = true
    else if (isActive === 'false') where.isActive = false
    if (position && position !== 'all') where.position = position
    if (department && department !== 'all') where.department = department

    const employees = await db.employee.findMany({
      where,
      include: {
        _count: { select: { payments: true } },
        user: { select: { id: true, username: true } },
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    })

    // إحصائيات سريعة
    const stats = {
      total: employees.length,
      active: employees.filter((e) => e.isActive).length,
      inactive: employees.filter((e) => !e.isActive).length,
    }

    return NextResponse.json({ employees, stats })
  } catch (error) {
    console.error('Employees GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/employees - إنشاء موظف جديد (مدير فقط)
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const {
      name,
      phone,
      nationalId,
      position,
      department,
      employmentType,
      dailyWage,
      monthlySalary,
      hourlyRate,
      workStart,
      workEnd,
      workDays,
      weeklyOff,
      hireDate,
      notes,
      userId,
    } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'اسم الموظف مطلوب' }, { status: 400 })
    }
    if (!position || !position.trim()) {
      return NextResponse.json({ error: 'الوظيفة مطلوبة' }, { status: 400 })
    }

    const employeeCode = await generateEmployeeCode()

    const employee = await db.employee.create({
      data: {
        employeeCode,
        name: name.trim(),
        phone: phone?.trim() || null,
        nationalId: nationalId?.trim() || null,
        position: position.trim(),
        department: department?.trim() || null,
        employmentType: employmentType || 'daily',
        dailyWage: Number(dailyWage) || 0,
        monthlySalary: Number(monthlySalary) || 0,
        hourlyRate: Number(hourlyRate) || 0,
        workStart: workStart || null,
        workEnd: workEnd || null,
        workDays: workDays || null,
        weeklyOff: weeklyOff || null,
        hireDate: hireDate ? new Date(hireDate) : new Date(),
        notes: notes?.trim() || null,
        userId: userId || null,
      },
      include: {
        user: { select: { id: true, username: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'employee_create',
      entityType: 'employee',
      entityId: employee.id,
      description: `إضافة موظف ${employee.name} (${employeeCode}) - ${position}`,
      metadata: { employeeCode, position, department: department || null },
    })

    return NextResponse.json({ success: true, employee }, { status: 201 })
  } catch (error) {
    console.error('Employees POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/employees - تعديل موظف (مدير فقط)
// Body: { id, ...fields }
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { id, hireDate, endDate, ...rest } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف الموظف مطلوب' }, { status: 400 })
    }

    const existing = await db.employee.findUnique({
      where: { id },
      select: { id: true, name: true, employeeCode: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'الموظف غير موجود' }, { status: 404 })
    }

    // تحويل الحقول الرقمية والتاريخية
    const data: Record<string, unknown> = { ...rest }
    if (hireDate !== undefined) {
      data.hireDate = hireDate ? new Date(hireDate) : new Date()
    }
    if (endDate !== undefined) {
      data.endDate = endDate ? new Date(endDate) : null
    }
    for (const key of ['dailyWage', 'monthlySalary', 'hourlyRate']) {
      if (data[key] !== undefined) {
        data[key] = Number(data[key]) || 0
      }
    }
    // حقول نصية قد تكون فارغة
    for (const key of ['phone', 'nationalId', 'department', 'workStart', 'workEnd', 'workDays', 'weeklyOff', 'notes', 'userId']) {
      if (data[key] === '') data[key] = null
    }

    const employee = await db.employee.update({
      where: { id },
      data,
      include: {
        user: { select: { id: true, username: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'employee_update',
      entityType: 'employee',
      entityId: id,
      description: `تعديل بيانات موظف ${existing.name} (${existing.employeeCode})`,
      metadata: { updatedFields: Object.keys(data) },
    })

    return NextResponse.json({ success: true, employee })
  } catch (error) {
    console.error('Employees PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/employees?id=xxx - حذف موظف (soft delete: isActive=false) (مدير فقط)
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
      return NextResponse.json({ error: 'معرف الموظف مطلوب' }, { status: 400 })
    }

    const existing = await db.employee.findUnique({
      where: { id },
      select: { id: true, name: true, employeeCode: true, isActive: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'الموظف غير موجود' }, { status: 404 })
    }

    // soft delete: تعطيل الموظف وتسجيل تاريخ انتهاء العمل
    const employee = await db.employee.update({
      where: { id },
      data: {
        isActive: false,
        endDate: new Date(),
      },
    })

    await logAudit({
      req,
      user,
      action: 'employee_deactivate',
      entityType: 'employee',
      entityId: id,
      description: `إنهاء خدمة موظف ${existing.name} (${existing.employeeCode})`,
      metadata: { previousIsActive: existing.isActive },
    })

    return NextResponse.json({ success: true, employee })
  } catch (error) {
    console.error('Employees DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
