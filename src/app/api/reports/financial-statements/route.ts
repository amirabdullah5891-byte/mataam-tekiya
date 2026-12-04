import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'

// GET /api/reports/financial-statements - تكامل المحاسبة العامة
// - ميزان المراجعة (Trial Balance)
// - قائمة الدخل (Income Statement)
// - الميزانية العمومية (Balance Sheet)
//
// فلترة: ?from=xxx&to=xxx (افتراضي: بداية الشهر حتى اليوم)
// الصلاحيات: GET للمدير فقط
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') {
    return forbiddenResponse()
  }

  try {
    const { searchParams } = new URL(req.url)
    const fromStr = searchParams.get('from')
    const toStr = searchParams.get('to')

    // التواريخ الافتراضية: بداية الشهر حتى اليوم
    const now = new Date()
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const from = fromStr ? new Date(fromStr) : firstOfMonth
    const to = toStr ? new Date(toStr) : now
    // ضمان أن "to" يشمل اليوم كاملاً
    const toInclusive = new Date(to)
    toInclusive.setHours(23, 59, 59, 999)

    // ============ جلب كل الحسابات ============
    const accounts = await db.account.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
      include: {
        lines: {
          where: {
            entry: {
              date: { gte: from, lte: toInclusive },
              status: 'posted',
              isReversed: false,
            },
          },
          select: { debit: true, credit: true },
        },
      },
    })

    // ============ 1) ميزان المراجعة (Trial Balance) ============
    // لكل حساب: مدين (debit) أو دائن (credit) بناءً على نوع الحساب والرصيد
    // نحسب الرصيد الإجمالي للحساب = رصيد افتتاحي + حركة الفترة
    // الرصيد الافتتاحي = الرصيد الحالي - حركة الفترة
    const typeLabels: Record<string, string> = {
      asset: 'أصول',
      liability: 'خصوم',
      equity: 'حقوق ملكية',
      revenue: 'إيرادات',
      expense: 'مصروفات',
    }

    const trialBalance = accounts.map(acc => {
      const periodDebit = acc.lines.reduce((s, l) => s + (l.debit || 0), 0)
      const periodCredit = acc.lines.reduce((s, l) => s + (l.credit || 0), 0)

      // الرصيد الافتتاحي = الرصيد الحالي - صافي حركة الفترة
      // (افتراض: account.balance هو الرصيد التراكمي حتى الآن)
      const periodNet = periodDebit - periodCredit
      const openingBalance = Math.round((acc.balance - periodNet) * 100) / 100

      // الرصيد الختامي
      const closingBalance = Math.round(acc.balance * 100) / 100

      // طبيعة الحساب: الأصول والمصروفات مدينة بطبيعتها، الخصوم والإيرادات وحقوق الملكية دائنة
      const isDebitNature = acc.type === 'asset' || acc.type === 'expense'
      const debitBalance = isDebitNature ? Math.max(0, closingBalance) : 0
      const creditBalance = !isDebitNature ? Math.max(0, closingBalance) : 0

      return {
        id: acc.id,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        typeLabel: typeLabels[acc.type] || acc.type,
        subtype: acc.subtype,
        openingBalance,
        periodDebit: Math.round(periodDebit * 100) / 100,
        periodCredit: Math.round(periodCredit * 100) / 100,
        closingBalance,
        debitBalance: Math.round(debitBalance * 100) / 100,
        creditBalance: Math.round(creditBalance * 100) / 100,
      }
    })

    // مجاميع ميزان المراجعة
    const totalDebit = trialBalance.reduce((s, a) => s + a.debitBalance, 0)
    const totalCredit = trialBalance.reduce((s, a) => s + a.creditBalance, 0)
    const trialBalanced = Math.abs(totalDebit - totalCredit) < 0.01

    // تجميع حسب النوع
    const trialBalanceByType = Object.keys(typeLabels).map(type => {
      const items = trialBalance.filter(a => a.type === type)
      return {
        type,
        typeLabel: typeLabels[type],
        count: items.length,
        totalDebit: Math.round(items.reduce((s, a) => s + a.debitBalance, 0) * 100) / 100,
        totalCredit: Math.round(items.reduce((s, a) => s + a.creditBalance, 0) * 100) / 100,
        items,
      }
    })

    // ============ 2) قائمة الدخل (Income Statement) ============
    const revenueAccounts = trialBalance.filter(a => a.type === 'revenue')
    const expenseAccounts = trialBalance.filter(a => a.type === 'expense')

    const totalRevenue = Math.round(revenueAccounts.reduce((s, a) => s + a.creditBalance, 0) * 100) / 100
    const totalExpenses = Math.round(expenseAccounts.reduce((s, a) => s + a.debitBalance, 0) * 100) / 100
    const netProfit = Math.round((totalRevenue - totalExpenses) * 100) / 100
    const profitMargin = totalRevenue > 0
      ? Math.round((netProfit / totalRevenue) * 1000) / 10
      : 0

    const incomeStatement = {
      revenue: {
        total: totalRevenue,
        accounts: revenueAccounts.map(a => ({
          code: a.code,
          name: a.name,
          amount: a.creditBalance,
        })),
      },
      expenses: {
        total: totalExpenses,
        accounts: expenseAccounts.map(a => ({
          code: a.code,
          name: a.name,
          amount: a.debitBalance,
        })),
      },
      netProfit,
      profitMargin,
    }

    // ============ 3) الميزانية العمومية (Balance Sheet) ============
    const assetAccounts = trialBalance.filter(a => a.type === 'asset')
    const liabilityAccounts = trialBalance.filter(a => a.type === 'liability')
    const equityAccounts = trialBalance.filter(a => a.type === 'equity')

    const totalAssets = Math.round(assetAccounts.reduce((s, a) => s + a.debitBalance, 0) * 100) / 100
    const totalLiabilities = Math.round(liabilityAccounts.reduce((s, a) => s + a.creditBalance, 0) * 100) / 100
    const totalEquity = Math.round(equityAccounts.reduce((s, a) => s + a.creditBalance, 0) * 100) / 100
    // حقوق الملكية تشمل صافي الربح (لل period)
    const totalEquityWithProfit = Math.round((totalEquity + netProfit) * 100) / 100

    const totalLiabilitiesAndEquity = Math.round((totalLiabilities + totalEquityWithProfit) * 100) / 100

    // التحقق من المعادلة المحاسبية: الأصول = الخصوم + حقوق الملكية
    const balanced = Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01
    const balanceDifference = Math.round((totalAssets - totalLiabilitiesAndEquity) * 100) / 100

    const balanceSheet = {
      assets: {
        total: totalAssets,
        accounts: assetAccounts.map(a => ({
          code: a.code,
          name: a.name,
          subtype: a.subtype,
          amount: a.debitBalance,
        })),
      },
      liabilities: {
        total: totalLiabilities,
        accounts: liabilityAccounts.map(a => ({
          code: a.code,
          name: a.name,
          subtype: a.subtype,
          amount: a.creditBalance,
        })),
      },
      equity: {
        total: totalEquity,
        accounts: equityAccounts.map(a => ({
          code: a.code,
          name: a.name,
          amount: a.creditBalance,
        })),
      },
      retainedEarnings: netProfit, // صافي ربح الفترة
      totalEquity: totalEquityWithProfit,
      totalLiabilitiesAndEquity,
      balanced,
      balanceDifference,
    }

    return NextResponse.json({
      period: {
        from: from.toISOString(),
        to: toInclusive.toISOString(),
      },
      trialBalance: {
        accounts: trialBalance,
        byType: trialBalanceByType,
        totalDebit: Math.round(totalDebit * 100) / 100,
        totalCredit: Math.round(totalCredit * 100) / 100,
        balanced: trialBalanced,
        difference: Math.round((totalDebit - totalCredit) * 100) / 100,
      },
      incomeStatement,
      balanceSheet,
      summary: {
        totalAssets,
        totalLiabilities,
        totalEquity: totalEquityWithProfit,
        totalRevenue,
        totalExpenses,
        netProfit,
        profitMargin,
        balanced,
      },
    })
  } catch (error) {
    console.error('Financial Statements GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
