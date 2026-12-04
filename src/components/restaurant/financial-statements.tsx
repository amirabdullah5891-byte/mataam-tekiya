'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Loader2, RefreshCw, FileText, TrendingUp, Wallet, Scale,
  Calendar as CalendarIcon, CheckCircle2, AlertCircle, ArrowDown, ArrowUp,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { formatCurrency } from '@/lib/format'
import type { AppUser } from './app'

type FinancialData = {
  period: { from: string; to: string }
  trialBalance: {
    accounts: any[]
    byType: Array<{
      type: string
      typeLabel: string
      count: number
      totalDebit: number
      totalCredit: number
      items: any[]
    }>
    totalDebit: number
    totalCredit: number
    balanced: boolean
    difference: number
  }
  incomeStatement: {
    revenue: { total: number; accounts: any[] }
    expenses: { total: number; accounts: any[] }
    netProfit: number
    profitMargin: number
  }
  balanceSheet: {
    assets: { total: number; accounts: any[] }
    liabilities: { total: number; accounts: any[] }
    equity: { total: number; accounts: any[] }
    retainedEarnings: number
    totalEquity: number
    totalLiabilitiesAndEquity: number
    balanced: boolean
    balanceDifference: number
  }
  summary: {
    totalAssets: number
    totalLiabilities: number
    totalEquity: number
    totalRevenue: number
    totalExpenses: number
    netProfit: number
    profitMargin: number
    balanced: boolean
  }
}

function formatISODate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export default function FinancialStatements({ user }: { user: AppUser }) {
  const [data, setData] = useState<FinancialData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // افتراضي: بداية الشهر حتى اليوم
  const today = new Date()
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)
  const [from, setFrom] = useState(formatISODate(firstOfMonth))
  const [to, setTo] = useState(formatISODate(today))

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/reports/financial-statements?from=${from}&to=${to}`)
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json.error || 'فشل جلب البيانات')
      }
      const json = await res.json()
      setData(json)
    } catch (e: any) {
      setError(e.message || 'تعذر جلب القوائم المالية')
    } finally {
      setLoading(false)
    }
  }, [from, to])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleQuickRange = (months: number) => {
    const end = new Date()
    const start = new Date()
    start.setMonth(start.getMonth() - (months - 1))
    start.setDate(1)
    setFrom(formatISODate(start))
    setTo(formatISODate(end))
  }

  if (loading && !data) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="py-10 text-center">
          <p className="text-destructive mb-4">{error || 'لا توجد بيانات'}</p>
          <Button onClick={fetchData}>إعادة المحاولة</Button>
        </CardContent>
      </Card>
    )
  }

  const { trialBalance, incomeStatement, balanceSheet, summary } = data

  return (
    <div className="space-y-6 animate-slide-up">
      {/* رأس الصفحة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Scale className="h-6 w-6 text-primary" />
            القوائم المالية
          </h2>
          <p className="text-muted-foreground text-sm">
            ميزان المراجعة • قائمة الدخل • الميزانية العمومية
          </p>
        </div>
      </div>

      {/* اختيار الفترة */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1">
                <CalendarIcon className="h-3 w-3" /> من تاريخ
              </Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1">
                <CalendarIcon className="h-3 w-3" /> إلى تاريخ
              </Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(1)}>هذا الشهر</Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(3)}>آخر 3 أشهر</Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(6)}>آخر 6 أشهر</Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(12)}>آخر سنة</Button>
            </div>
            <Button size="sm" onClick={fetchData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ml-1 ${loading ? 'animate-spin' : ''}`} />
              تحديث
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* بطاقات الملخص */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">إجمالي الإيرادات</p>
                <p className="text-xl font-bold text-emerald-600">{formatCurrency(summary.totalRevenue)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <ArrowUp className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">إجمالي المصروفات</p>
                <p className="text-xl font-bold text-destructive">{formatCurrency(summary.totalExpenses)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                <ArrowDown className="h-5 w-5 text-destructive" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className={summary.netProfit >= 0 ? 'border-emerald-500/30' : 'border-destructive/50'}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">صافي الربح</p>
                <p className={`text-xl font-bold ${summary.netProfit >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                  {formatCurrency(summary.netProfit)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              هامش الربح: {summary.profitMargin}%
            </p>
          </CardContent>
        </Card>

        <Card className={summary.balanced ? 'border-emerald-500/30' : 'border-amber-500/50'}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">المعادلة المحاسبية</p>
                <p className="text-sm font-bold">
                  {summary.balanced ? (
                    <span className="text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" /> متوازنة
                    </span>
                  ) : (
                    <span className="text-amber-600 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" /> غير متوازنة
                    </span>
                  )}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Scale className="h-5 w-5 text-primary" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              الأصول = {formatCurrency(summary.totalAssets)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* تبويبات القوائم */}
      <Tabs defaultValue="trial" className="space-y-4">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="trial">
            <Scale className="h-4 w-4 ml-1" />
            ميزان المراجعة
          </TabsTrigger>
          <TabsTrigger value="income">
            <TrendingUp className="h-4 w-4 ml-1" />
            قائمة الدخل
          </TabsTrigger>
          <TabsTrigger value="balance">
            <Wallet className="h-4 w-4 ml-1" />
            الميزانية العمومية
          </TabsTrigger>
        </TabsList>

        {/* 1. ميزان المراجعة */}
        <TabsContent value="trial" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>ميزان المراجعة</CardTitle>
                  <CardDescription>
                    مجموع المدين: {formatCurrency(trialBalance.totalDebit)} •
                    مجموع الدائن: {formatCurrency(trialBalance.totalCredit)}
                  </CardDescription>
                </div>
                {trialBalance.balanced ? (
                  <Badge className="bg-emerald-600 text-white">
                    <CheckCircle2 className="h-3.5 w-3.5 ml-1" />
                    متوازن
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <AlertCircle className="h-3.5 w-3.5 ml-1" />
                    فرق: {formatCurrency(trialBalance.difference)}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[500px]">
                <Table>
                  <TableHeader className="sticky top-0 bg-card z-10">
                    <TableRow>
                      <TableHead>الكود</TableHead>
                      <TableHead>الحساب</TableHead>
                      <TableHead>النوع</TableHead>
                      <TableHead className="text-center">رصيد افتتاحي</TableHead>
                      <TableHead className="text-center">حركة مدين</TableHead>
                      <TableHead className="text-center">حركة دائن</TableHead>
                      <TableHead className="text-center">رصيد ختامي</TableHead>
                      <TableHead className="text-center">طبيعة الرصيد</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trialBalance.accounts.map(acc => (
                      <TableRow key={acc.id}>
                        <TableCell className="font-mono text-xs">{acc.code}</TableCell>
                        <TableCell className="font-medium">{acc.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{acc.typeLabel}</Badge>
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {formatCurrency(acc.openingBalance)}
                        </TableCell>
                        <TableCell className="text-center">
                          {acc.periodDebit > 0 ? formatCurrency(acc.periodDebit) : '-'}
                        </TableCell>
                        <TableCell className="text-center">
                          {acc.periodCredit > 0 ? formatCurrency(acc.periodCredit) : '-'}
                        </TableCell>
                        <TableCell className="text-center font-bold">
                          {formatCurrency(acc.closingBalance)}
                        </TableCell>
                        <TableCell className="text-center">
                          {acc.debitBalance > 0 ? (
                            <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500">
                              مدين
                            </Badge>
                          ) : acc.creditBalance > 0 ? (
                            <Badge variant="outline" className="text-xs text-amber-600 border-amber-500">
                              دائن
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {/* صف المجاميع */}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell colSpan={4}>الإجمالي</TableCell>
                      <TableCell className="text-center text-emerald-600">
                        {formatCurrency(trialBalance.totalDebit)}
                      </TableCell>
                      <TableCell className="text-center text-amber-600">
                        {formatCurrency(trialBalance.totalCredit)}
                      </TableCell>
                      <TableCell colSpan={2}></TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. قائمة الدخل */}
        <TabsContent value="income" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>قائمة الدخل</CardTitle>
              <CardDescription>
                من {new Date(data.period.from).toLocaleDateString('ar-SD')} إلى {new Date(data.period.to).toLocaleDateString('ar-SD')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* الإيرادات */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-emerald-700 flex items-center gap-2">
                    <ArrowUp className="h-4 w-4" />
                    الإيرادات
                  </h4>
                  <Badge className="bg-emerald-600 text-white">
                    {formatCurrency(incomeStatement.revenue.total)}
                  </Badge>
                </div>
                {incomeStatement.revenue.accounts.length > 0 ? (
                  <Table>
                    <TableBody>
                      {incomeStatement.revenue.accounts.map((acc, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{acc.code}</TableCell>
                          <TableCell>{acc.name}</TableCell>
                          <TableCell className="text-center text-emerald-600 font-medium">
                            {formatCurrency(acc.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground p-3">لا توجد حسابات إيرادات</p>
                )}
              </div>

              {/* المصروفات */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-destructive flex items-center gap-2">
                    <ArrowDown className="h-4 w-4" />
                    المصروفات
                  </h4>
                  <Badge variant="destructive">
                    {formatCurrency(incomeStatement.expenses.total)}
                  </Badge>
                </div>
                {incomeStatement.expenses.accounts.length > 0 ? (
                  <Table>
                    <TableBody>
                      {incomeStatement.expenses.accounts.map((acc, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{acc.code}</TableCell>
                          <TableCell>{acc.name}</TableCell>
                          <TableCell className="text-center text-destructive font-medium">
                            {formatCurrency(acc.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground p-3">لا توجد حسابات مصروفات</p>
                )}
              </div>

              {/* صافي الربح */}
              <div className={`p-4 rounded-lg border-2 ${incomeStatement.netProfit >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-destructive/5 border-destructive/30'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">صافي الربح</p>
                    <p className="text-xs text-muted-foreground">
                      = الإيرادات ({formatCurrency(incomeStatement.revenue.total)}) − المصروفات ({formatCurrency(incomeStatement.expenses.total)})
                    </p>
                  </div>
                  <p className={`text-3xl font-bold ${incomeStatement.netProfit >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                    {formatCurrency(incomeStatement.netProfit)}
                  </p>
                </div>
                <div className="mt-2 text-sm">
                  <span className="text-muted-foreground">هامش الربح: </span>
                  <span className={`font-bold ${incomeStatement.profitMargin >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                    {incomeStatement.profitMargin}%
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. الميزانية العمومية */}
        <TabsContent value="balance" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>الميزانية العمومية</CardTitle>
                  <CardDescription>كما في {new Date(data.period.to).toLocaleDateString('ar-SD')}</CardDescription>
                </div>
                {balanceSheet.balanced ? (
                  <Badge className="bg-emerald-600 text-white">
                    <CheckCircle2 className="h-3.5 w-3.5 ml-1" />
                    متوازنة
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <AlertCircle className="h-3.5 w-3.5 ml-1" />
                    فرق: {formatCurrency(balanceSheet.balanceDifference)}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* الأصول */}
                <div>
                  <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-primary">
                    <h4 className="font-bold text-primary">الأصول</h4>
                    <span className="font-bold text-primary">{formatCurrency(balanceSheet.assets.total)}</span>
                  </div>
                  <Table>
                    <TableBody>
                      {balanceSheet.assets.accounts.length > 0 ? (
                        balanceSheet.assets.accounts.map((acc, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-mono text-xs text-muted-foreground">{acc.code}</TableCell>
                            <TableCell className="py-2">{acc.name}</TableCell>
                            <TableCell className="text-center py-2 font-medium">
                              {formatCurrency(acc.amount)}
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-4">
                            لا توجد أصول مسجلة
                          </TableCell>
                        </TableRow>
                      )}
                      <TableRow className="bg-primary/5 font-bold">
                        <TableCell colSpan={2}>إجمالي الأصول</TableCell>
                        <TableCell className="text-center text-primary">
                          {formatCurrency(balanceSheet.assets.total)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* الخصوم وحقوق الملكية */}
                <div>
                  <div className="flex items-center justify-between mb-2 pb-2 border-b-2 border-amber-600">
                    <h4 className="font-bold text-amber-700">الخصوم وحقوق الملكية</h4>
                    <span className="font-bold text-amber-700">
                      {formatCurrency(balanceSheet.totalLiabilitiesAndEquity)}
                    </span>
                  </div>
                  <Table>
                    <TableBody>
                      {/* الخصوم */}
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={3} className="font-semibold text-amber-700">
                          الخصوم ({formatCurrency(balanceSheet.liabilities.total)})
                        </TableCell>
                      </TableRow>
                      {balanceSheet.liabilities.accounts.map((acc, i) => (
                        <TableRow key={`l-${i}`}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{acc.code}</TableCell>
                          <TableCell className="py-2 pl-6">{acc.name}</TableCell>
                          <TableCell className="text-center py-2">
                            {formatCurrency(acc.amount)}
                          </TableCell>
                        </TableRow>
                      ))}

                      {/* حقوق الملكية */}
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={3} className="font-semibold text-amber-700">
                          حقوق الملكية ({formatCurrency(balanceSheet.totalEquity)})
                        </TableCell>
                      </TableRow>
                      {balanceSheet.equity.accounts.map((acc, i) => (
                        <TableRow key={`e-${i}`}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{acc.code}</TableCell>
                          <TableCell className="py-2 pl-6">{acc.name}</TableCell>
                          <TableCell className="text-center py-2">
                            {formatCurrency(acc.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {/* صافي ربح الفترة */}
                      <TableRow>
                        <TableCell></TableCell>
                        <TableCell className="py-2 pl-6 italic">صافي ربح الفترة</TableCell>
                        <TableCell className="text-center py-2 font-medium text-emerald-600">
                          {formatCurrency(balanceSheet.retainedEarnings)}
                        </TableCell>
                      </TableRow>

                      {/* إجمالي الخصوم وحقوق الملكية */}
                      <TableRow className="bg-amber-50 font-bold">
                        <TableCell colSpan={2}>إجمالي الخصوم وحقوق الملكية</TableCell>
                        <TableCell className="text-center text-amber-700">
                          {formatCurrency(balanceSheet.totalLiabilitiesAndEquity)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* التحقق من المعادلة */}
              <div className={`mt-6 p-4 rounded-lg ${balanceSheet.balanced ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'}`}>
                <div className="flex items-center gap-3">
                  {balanceSheet.balanced ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-6 w-6 text-amber-600" />
                  )}
                  <div className="flex-1">
                    <p className="font-semibold">
                      {balanceSheet.balanced ? 'المعادلة المحاسبية متوازنة' : 'المعادلة المحاسبية غير متوازنة'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      الأصول ({formatCurrency(summary.totalAssets)}) = الخصوم ({formatCurrency(summary.totalLiabilities)}) + حقوق الملكية ({formatCurrency(summary.totalEquity)})
                      {!balanceSheet.balanced && (
                        <span className="text-amber-700 font-medium"> • الفرق: {formatCurrency(balanceSheet.balanceDifference)}</span>
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
