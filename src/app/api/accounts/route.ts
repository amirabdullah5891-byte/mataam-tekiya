import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// الأدوار المسموح لها بالكتابة (مدير فقط)
function isAdmin(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager')
}

// أنواع الحسابات الصالحة
const VALID_TYPES = ['asset', 'liability', 'equity', 'revenue', 'expense']

// دليل الحسابات الافتراضي لمطعم التكية
const DEFAULT_CHART_OF_ACCOUNTS: Array<{
  code: string
  name: string
  type: string
  subtype: string | null
  parentCode: string | null
  description?: string
}> = [
  // الأصول
  { code: '1000', name: 'الأصول', type: 'asset', subtype: null, parentCode: null, description: 'كل الأصول' },
  { code: '1100', name: 'النقدية', type: 'asset', subtype: 'current_assets', parentCode: '1000' },
  { code: '1200', name: 'الذمم المدينة', type: 'asset', subtype: 'current_assets', parentCode: '1000' },
  { code: '1300', name: 'المخزون', type: 'asset', subtype: 'current_assets', parentCode: '1000' },
  { code: '1500', name: 'الأصول الثابتة', type: 'asset', subtype: 'fixed_assets', parentCode: '1000' },
  // الخصوم
  { code: '2000', name: 'الخصوم', type: 'liability', subtype: null, parentCode: null, description: 'كل الخصوم' },
  { code: '2100', name: 'الذمم الدائنة', type: 'liability', subtype: 'current_liabilities', parentCode: '2000' },
  { code: '2200', name: 'القروض', type: 'liability', subtype: 'long_term_liabilities', parentCode: '2000' },
  // حقوق الملكية
  { code: '3000', name: 'حقوق الملكية', type: 'equity', subtype: null, parentCode: null, description: 'حقوق الملكية' },
  { code: '3100', name: 'رأس المال', type: 'equity', subtype: 'capital', parentCode: '3000' },
  { code: '3200', name: 'الأرباح المحتجزة', type: 'equity', subtype: 'retained_earnings', parentCode: '3000' },
  // الإيرادات
  { code: '4000', name: 'الإيرادات', type: 'revenue', subtype: null, parentCode: null, description: 'كل الإيرادات' },
  { code: '4100', name: 'المبيعات', type: 'revenue', subtype: 'sales', parentCode: '4000' },
  { code: '4200', name: 'إيرادات أخرى', type: 'revenue', subtype: 'other_income', parentCode: '4000' },
  // المصروفات
  { code: '5000', name: 'المصروفات', type: 'expense', subtype: null, parentCode: null, description: 'كل المصروفات' },
  { code: '5100', name: 'الرواتب', type: 'expense', subtype: 'salaries', parentCode: '5000' },
  { code: '5200', name: 'الإيجار', type: 'expense', subtype: 'rent', parentCode: '5000' },
  { code: '5300', name: 'الكهرباء', type: 'expense', subtype: 'utilities', parentCode: '5000' },
  { code: '5400', name: 'المياه', type: 'expense', subtype: 'utilities', parentCode: '5000' },
  { code: '5500', name: 'المشتريات', type: 'expense', subtype: 'purchases', parentCode: '5000' },
  { code: '5600', name: 'مصروفات أخرى', type: 'expense', subtype: 'other_expenses', parentCode: '5000' },
]

// GET /api/accounts - شجرة الحسابات (يُرجع كل الحسابات مع parent/children)
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type')
  const flat = searchParams.get('flat') === 'true'

  const where: { type?: string } = {}
  if (type && type !== 'all') where.type = type

  try {
    const accounts = await db.account.findMany({
      where,
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
      orderBy: { code: 'asc' },
    })

    // في وضع flat نُرجع القائمة مباشرة
    if (flat) {
      return NextResponse.json({ accounts })
    }

    // بناء شجرة الحسابات
    const accountMap = new Map<string, any>()
    accounts.forEach((acc) => {
      accountMap.set(acc.id, { ...acc, children: [] })
    })

    const roots: any[] = []
    accountMap.forEach((acc) => {
      if (acc.parentId && accountMap.has(acc.parentId)) {
        accountMap.get(acc.parentId).children.push(acc)
      } else {
        roots.push(acc)
      }
    })

    return NextResponse.json({ accounts: roots, total: accounts.length })
  } catch (error) {
    console.error('Accounts GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/accounts - إنشاء حساب جديد أو زرع دليل الحسابات الافتراضي
// POST ?action=seed - إنشاء دليل الحسابات الافتراضي لمطعم
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action')

  try {
    // ===== زرع دليل الحسابات الافتراضي =====
    if (action === 'seed') {
      // التحقق من عدم وجود حسابات مسبقاً
      const existingCount = await db.account.count()
      if (existingCount > 0) {
        return NextResponse.json(
          { error: `يوجد ${existingCount} حساب مسبقاً. لا يمكن زرع دليل الحسابات الافتراضي.` },
          { status: 400 }
        )
      }

      // إنشاء الحسابات الأب أولاً ثم الأبناء
      const codeToIdMap = new Map<string, string>()
      const created: any[] = []

      // ترتيب: الأب أولاً
      const sorted = [...DEFAULT_CHART_OF_ACCOUNTS].sort((a, b) => {
        if (!a.parentCode && b.parentCode) return -1
        if (a.parentCode && !b.parentCode) return 1
        return a.code.localeCompare(b.code)
      })

      for (const acc of sorted) {
        const parentId = acc.parentCode ? codeToIdMap.get(acc.parentCode) || null : null
        const createdAcc = await db.account.create({
          data: {
            code: acc.code,
            name: acc.name,
            type: acc.type,
            subtype: acc.subtype,
            parentId,
            description: acc.description || null,
            balance: 0,
            isActive: true,
          },
        })
        codeToIdMap.set(acc.code, createdAcc.id)
        created.push(createdAcc)
      }

      await logAudit({
        req,
        user,
        action: 'accounts_seed',
        entityType: 'account',
        description: `زرع دليل الحسابات الافتراضي (${created.length} حساب)`,
        metadata: { count: created.length },
      })

      return NextResponse.json({
        success: true,
        message: `تم زرع ${created.length} حساب افتراضي بنجاح`,
        accounts: created,
      })
    }

    // ===== إنشاء حساب جديد =====
    const body = await req.json()
    const { code, name, type, subtype, parentId, description } = body

    if (!code || !name || !type) {
      return NextResponse.json(
        { error: 'البيانات الأساسية ناقصة (code, name, type)' },
        { status: 400 }
      )
    }

    if (!VALID_TYPES.includes(type)) {
      return NextResponse.json(
        { error: `نوع الحساب غير صالح. الأنواع المسموحة: ${VALID_TYPES.join(', ')}` },
        { status: 400 }
      )
    }

    // التحقق من عدم تكرار الكود
    const existing = await db.account.findUnique({ where: { code: String(code).trim() } })
    if (existing) {
      return NextResponse.json({ error: 'كود الحساب مستخدم بالفعل' }, { status: 400 })
    }

    // التحقق من الحساب الأب إن وُجد
    let parentAccount: { id: string; type: string; code: string; name: string } | null = null
    if (parentId) {
      parentAccount = await db.account.findUnique({
        where: { id: parentId },
        select: { id: true, type: true, code: true, name: true },
      })
      if (!parentAccount) {
        return NextResponse.json({ error: 'الحساب الأب غير موجود' }, { status: 400 })
      }
      // يجب أن يكون النوع متوافقاً مع الأب
      if (parentAccount.type !== type) {
        return NextResponse.json(
          { error: `نوع الحساب الفرعي يجب أن يكون ${parentAccount.type} (مثل الأب)` },
          { status: 400 }
        )
      }
    }

    const account = await db.account.create({
      data: {
        code: String(code).trim(),
        name: String(name).trim(),
        type,
        subtype: subtype || null,
        parentId: parentId || null,
        description: description?.trim() || null,
        balance: 0,
        isActive: true,
      },
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'account_create',
      entityType: 'account',
      entityId: account.id,
      description: `إنشاء حساب ${account.code} - ${account.name} (${type})`,
      metadata: { code: account.code, type, parentId: parentId || null },
    })

    return NextResponse.json({ success: true, account }, { status: 201 })
  } catch (error) {
    console.error('Accounts POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/accounts - تعديل حساب
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const body = await req.json()
    const { id, code, name, type, subtype, parentId, description, isActive, balance } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف الحساب مطلوب' }, { status: 400 })
    }

    const existing = await db.account.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'الحساب غير موجود' }, { status: 404 })
    }

    // إذا تم تغيير الكود، التحقق من عدم التكرار
    if (code && code !== existing.code) {
      const dup = await db.account.findUnique({ where: { code } })
      if (dup) {
        return NextResponse.json({ error: 'كود الحساب مستخدم بالفعل' }, { status: 400 })
      }
    }

    // إذا تم تغيير النوع، التحقق من عدم وجود أبناء بنوع مختلف
    if (type && type !== existing.type) {
      const children = await db.account.findMany({
        where: { parentId: id },
        select: { type: true },
      })
      if (children.length > 0) {
        return NextResponse.json(
          { error: 'لا يمكن تغيير نوع الحساب لأنه يحتوي على حسابات فرعية' },
          { status: 400 }
        )
      }
      if (!VALID_TYPES.includes(type)) {
        return NextResponse.json({ error: 'نوع الحساب غير صالح' }, { status: 400 })
      }
    }

    // التحقق من الأب الجديد
    if (parentId && parentId !== existing.parentId) {
      if (parentId === id) {
        return NextResponse.json(
          { error: 'لا يمكن أن يكون الحساب أب لنفسه' },
          { status: 400 }
        )
      }
      const parent = await db.account.findUnique({ where: { id: parentId } })
      if (!parent) {
        return NextResponse.json({ error: 'الحساب الأب غير موجود' }, { status: 400 })
      }
      // التحقق من عدم وجود دورة
      let current: string | null = parentId
      while (current) {
        if (current === id) {
          return NextResponse.json(
            { error: 'لا يمكن تعيين أب يسبب دورة في الشجرة' },
            { status: 400 }
          )
        }
        const p = await db.account.findUnique({
          where: { id: current },
          select: { parentId: true },
        })
        current = p?.parentId || null
      }
    }

    const updated = await db.account.update({
      where: { id },
      data: {
        code: code !== undefined ? String(code).trim() : undefined,
        name: name !== undefined ? String(name).trim() : undefined,
        type: type !== undefined ? type : undefined,
        subtype: subtype !== undefined ? subtype : undefined,
        parentId: parentId !== undefined ? parentId : undefined,
        description: description !== undefined ? description?.trim() || null : undefined,
        isActive: typeof isActive === 'boolean' ? isActive : undefined,
        balance: typeof balance === 'number' ? balance : undefined,
      },
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'account_update',
      entityType: 'account',
      entityId: id,
      description: `تعديل حساب ${updated.code} - ${updated.name}`,
    })

    return NextResponse.json({ success: true, account: updated })
  } catch (error) {
    console.error('Accounts PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/accounts?id=xxx - حذف حساب (إن لم يكن أب لآخرين)
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') return forbiddenResponse()

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف الحساب مطلوب' }, { status: 400 })
    }

    const existing = await db.account.findUnique({
      where: { id },
      include: {
        _count: { select: { children: true, lines: true } },
      },
    })
    if (!existing) {
      return NextResponse.json({ error: 'الحساب غير موجود' }, { status: 404 })
    }

    // لا يمكن حذف أب له أبناء
    if (existing._count.children > 0) {
      return NextResponse.json(
        { error: `لا يمكن حذف الحساب لأنه يحتوي على ${existing._count.children} حساب فرعي` },
        { status: 400 }
      )
    }

    // لا يمكن حذف حساب له قيود محاسبية
    if (existing._count.lines > 0) {
      return NextResponse.json(
        { error: `لا يمكن حذف الحساب لأنه مرتبط بـ ${existing._count.lines} قيد محاسبي` },
        { status: 400 }
      )
    }

    await db.account.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'account_delete',
      entityType: 'account',
      entityId: id,
      description: `حذف حساب ${existing.code} - ${existing.name}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Accounts DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
