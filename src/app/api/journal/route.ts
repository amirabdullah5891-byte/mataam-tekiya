import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// الأدوار المسموح لها بالكتابة (مدير فقط)
function isAdmin(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager')
}

// توليد رقم القيد التالي على شكل JE-YYYY-NNN
async function generateEntryNumber(): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = `JE-${year}-`

  // البحث عن آخر قيد لنفس السنة
  const lastEntry = await db.journalEntry.findFirst({
    where: { entryNumber: { startsWith: prefix } },
    orderBy: { entryNumber: 'desc' },
    select: { entryNumber: true },
  })

  let nextNumber = 1
  if (lastEntry?.entryNumber) {
    const match = lastEntry.entryNumber.match(/JE-\d{4}-(\d+)/i)
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1
    }
  }

  return `${prefix}${String(nextNumber).padStart(3, '0')}`
}

// GET /api/journal - قائمة القيود المحاسبية
// فلترة: ?from=xxx&to=xxx&accountId=xxx
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const accountId = searchParams.get('accountId')
  const status = searchParams.get('status')
  const limit = Number(searchParams.get('limit') || '100')

  try {
    // إذا طلب قيود حساب محدد، نحتاج لضم JournalEntryLine
    if (accountId) {
      const lines = await db.journalEntryLine.findMany({
        where: { accountId },
        include: {
          entry: {
            include: {
              createdBy: { select: { id: true, name: true } },
              lines: {
                include: {
                  account: { select: { id: true, code: true, name: true, type: true } },
                },
              },
            },
          },
        },
        orderBy: { entry: { date: 'desc' } },
        take: limit,
      })

      const entries = lines.map((l) => l.entry)
      return NextResponse.json({ entries, total: entries.length })
    }

    const where: {
      date?: { gte?: Date; lte?: Date }
      status?: string
    } = {}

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

    if (status && status !== 'all') where.status = status

    const entries = await db.journalEntry.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, type: true } },
          },
        },
      },
      orderBy: { date: 'desc' },
      take: limit,
    })

    const totalDebit = entries.reduce((s, e) => s + e.totalDebit, 0)
    const totalCredit = entries.reduce((s, e) => s + e.totalCredit, 0)

    return NextResponse.json({ entries, total: entries.length, totalDebit, totalCredit })
  } catch (error) {
    console.error('Journal GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/journal - إنشاء قيد محاسبي مزدوج
// lines[]: {accountId, debit, credit, description}
// التحقق من: مجموع المدين = مجموع الدائن
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const body = await req.json()
    const { description, reference, date, lines } = body

    if (!description || !Array.isArray(lines) || lines.length < 2) {
      return NextResponse.json(
        { error: 'الوصف وبنود القيد (على الأقل بندين) مطلوبة' },
        { status: 400 }
      )
    }

    // التحقق من البنود وحساب المجاميع
    let totalDebit = 0
    let totalCredit = 0
    const validatedLines: Array<{
      accountId: string
      debit: number
      credit: number
      description: string | null
    }> = []

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const debit = Number(line.debit) || 0
      const credit = Number(line.credit) || 0

      if (!line.accountId) {
        return NextResponse.json(
          { error: `البند ${i + 1}: معرف الحساب مطلوب` },
          { status: 400 }
        )
      }
      if (debit < 0 || credit < 0) {
        return NextResponse.json(
          { error: `البند ${i + 1}: لا يمكن أن تكون القيم سالبة` },
          { status: 400 }
        )
      }
      if (debit > 0 && credit > 0) {
        return NextResponse.json(
          { error: `البند ${i + 1}: لا يمكن أن يكون البند مديناً ودائناً في نفس الوقت` },
          { status: 400 }
        )
      }
      if (debit === 0 && credit === 0) {
        return NextResponse.json(
          { error: `البند ${i + 1}: يجب أن يكون البند مديناً أو دائناً` },
          { status: 400 }
        )
      }

      totalDebit += debit
      totalCredit += credit
      validatedLines.push({
        accountId: String(line.accountId),
        debit,
        credit,
        description: line.description?.trim() || null,
      })
    }

    // التحقق من توازن القيد
    const epsilon = 0.001
    if (Math.abs(totalDebit - totalCredit) > epsilon) {
      return NextResponse.json(
        {
          error: `القيد غير متوازن: مجموع المدين ${totalDebit} ≠ مجموع الدائن ${totalCredit}`,
        },
        { status: 400 }
      )
    }

    // التحقق من وجود جميع الحسابات
    const accountIds = [...new Set(validatedLines.map((l) => l.accountId))]
    const accounts = await db.account.findMany({
      where: { id: { in: accountIds } },
      select: { id: true, type: true, isActive: true },
    })

    if (accounts.length !== accountIds.length) {
      return NextResponse.json(
        { error: 'واحد أو أكثر من الحسابات غير موجود' },
        { status: 400 }
      )
    }
    const inactiveAccount = accounts.find((a) => !a.isActive)
    if (inactiveAccount) {
      return NextResponse.json(
        { error: 'واحد أو أكثر من الحسابات غير نشط' },
        { status: 400 }
      )
    }

    // توليد رقم القيد
    const entryNumber = await generateEntryNumber()
    const entryDate = date ? new Date(date) : new Date()

    // تنفيذ العملية كاملة في معاملة (إنشاء القيد + البنود + تحديث الأرصدة)
    const created = await db.$transaction(async (tx) => {
      // إنشاء القيد
      const entry = await tx.journalEntry.create({
        data: {
          entryNumber,
          date: entryDate,
          description: String(description).trim(),
          reference: reference?.trim() || null,
          totalDebit,
          totalCredit,
          status: 'posted',
          isReversed: false,
          createdById: user.id,
        },
      })

      // إنشاء البنود
      for (const line of validatedLines) {
        await tx.journalEntryLine.create({
          data: {
            entryId: entry.id,
            accountId: line.accountId,
            debit: line.debit,
            credit: line.credit,
            description: line.description,
          },
        })
      }

      // تحديث أرصدة الحسابات
      // للأصول والمصروفات: المدين يزيد، الدائن ينقص
      // للخصوم وحقوق الملكية والإيرادات: الدائن يزيد، المدين ينقص
      for (const line of validatedLines) {
        const account = accounts.find((a) => a.id === line.accountId)!
        const isDebitNormal = account.type === 'asset' || account.type === 'expense'
        const delta = isDebitNormal
          ? line.debit - line.credit
          : line.credit - line.debit

        if (delta !== 0) {
          await tx.account.update({
            where: { id: line.accountId },
            data: { balance: { increment: delta } },
          })
        }
      }

      return entry
    })

    // جلب القيد مع البنود للإرجاع
    const entryWithLines = await db.journalEntry.findUnique({
      where: { id: created.id },
      include: {
        createdBy: { select: { id: true, name: true } },
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, type: true } },
          },
        },
      },
    })

    await logAudit({
      req,
      user,
      action: 'journal_entry_create',
      entityType: 'journal_entry',
      entityId: created.id,
      description: `إنشاء قيد ${entryNumber} بقيمة ${totalDebit} (${validatedLines.length} بنود)`,
      metadata: {
        entryNumber,
        totalDebit,
        totalCredit,
        linesCount: validatedLines.length,
        reference: reference?.trim() || null,
      },
    })

    return NextResponse.json({ success: true, entry: entryWithLines }, { status: 201 })
  } catch (error) {
    console.error('Journal POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/journal?action=reverse&id=xxx - إلغاء/عكس قيد (يحدّث الأرصدة عكسياً)
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const { searchParams } = new URL(req.url)
    const action = searchParams.get('action')
    const id = searchParams.get('id')

    if (action !== 'reverse') {
      return NextResponse.json(
        { error: 'الإجراء غير مدعوم. استخدم ?action=reverse&id=xxx' },
        { status: 400 }
      )
    }

    if (!id) {
      return NextResponse.json({ error: 'معرف القيد مطلوب' }, { status: 400 })
    }

    const entry = await db.journalEntry.findUnique({
      where: { id },
      include: {
        lines: {
          include: {
            account: { select: { id: true, type: true } },
          },
        },
      },
    })

    if (!entry) {
      return NextResponse.json({ error: 'القيد غير موجود' }, { status: 404 })
    }

    if (entry.isReversed) {
      return NextResponse.json(
        { error: 'القيد معكوس مسبقاً' },
        { status: 400 }
      )
    }

    // عكس القيد: عكس تأثير البنود على الأرصدة
    await db.$transaction(async (tx) => {
      // تحديث الأرصدة عكسياً
      for (const line of entry.lines) {
        const isDebitNormal =
          line.account.type === 'asset' || line.account.type === 'expense'
        // عكس الدلتا الأصلية
        const reversedDelta = isDebitNormal
          ? line.credit - line.debit // عكس (debit - credit)
          : line.debit - line.credit // عكس (credit - debit)

        if (reversedDelta !== 0) {
          await tx.account.update({
            where: { id: line.accountId },
            data: { balance: { increment: reversedDelta } },
          })
        }
      }

      // تحديث حالة القيد
      await tx.journalEntry.update({
        where: { id },
        data: {
          isReversed: true,
          status: 'reversed',
        },
      })
    })

    const updated = await db.journalEntry.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true } },
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, type: true } },
          },
        },
      },
    })

    await logAudit({
      req,
      user,
      action: 'journal_entry_reverse',
      entityType: 'journal_entry',
      entityId: id,
      description: `عكس قيد ${entry.entryNumber} بقيمة ${entry.totalDebit}`,
      metadata: {
        entryNumber: entry.entryNumber,
        totalDebit: entry.totalDebit,
      },
    })

    return NextResponse.json({ success: true, entry: updated })
  } catch (error) {
    console.error('Journal PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
