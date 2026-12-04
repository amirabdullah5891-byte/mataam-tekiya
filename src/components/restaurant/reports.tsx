'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  BarChart3, Download, Loader2, TrendingUp, Receipt, Coins,
  ShoppingBag, Calendar as CalendarIcon, Boxes, Truck, Wallet,
  AlertTriangle, Upload,
  Package, CheckCircle2, XCircle, RotateCcw, Clock, DollarSign, Eye,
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
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  formatCurrency, formatNumber, formatDate, paymentMethodLabel,
} from '@/lib/format'

type ReportData = {
  period: { from: string; to: string }
  summary: {
    totalSales: number
    totalTax: number
    totalDiscount: number
    totalPaid: number
    invoiceCount: number
    avgInvoice: number
    itemCount: number
  }
  dailyBreakdown: { date: string; total: number; count: number; items: number }[]
  categorySales: Record<string, number>
  topItems: { name: string; quantity: number; total: number }[]
  paymentBreakdown: Record<string, { count: number; total: number }>
}

const CATEGORY_COLORS = ['#d97706', '#16a34a', '#dc2626', '#ca8a04', '#9333ea', '#0891b2', '#db2777']

export default function Reports() {
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // افتراضي: آخر 30 يوماً
  const today = new Date()
  const thirtyDaysAgo = new Date(today)
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29)

  const [from, setFrom] = useState(formatISODate(thirtyDaysAgo))
  const [to, setTo] = useState(formatISODate(today))

  function formatISODate(d: Date): string {
    return d.toISOString().slice(0, 10)
  }

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/reports?from=${from}&to=${to}`)
      if (!res.ok) throw new Error()
      const json = await res.json()
      setData(json)
    } catch {
      setError('تعذر جلب التقرير')
    } finally {
      setLoading(false)
    }
  }, [from, to])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleQuickRange = (days: number) => {
    const end = new Date()
    const start = new Date()
    start.setDate(start.getDate() - (days - 1))
    setFrom(formatISODate(start))
    setTo(formatISODate(end))
  }

  const handleExportCSV = () => {
    if (!data) return
    const rows = [
      ['رقم الفاتورة', 'التاريخ', 'الزبون', 'الإجمالي', 'طريقة الدفع', 'الحالة'],
      ...data.invoices.map((inv: any) => [
        inv.invoiceNumber,
        formatDate(inv.createdAt),
        inv.customerName || '',
        inv.total,
        paymentMethodLabel(inv.paymentMethod),
        inv.status === 'completed' ? 'مكتملة' : 'ملغاة',
      ]),
    ]
    const csv = '\uFEFF' + rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `تقرير_المبيعات_${from}_إلى_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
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

  const { summary, dailyBreakdown, categorySales, topItems, paymentBreakdown } = data

  const categoryData = Object.entries(categorySales)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)

  const paymentData = Object.entries(paymentBreakdown).map(([method, info]) => ({
    name: paymentMethodLabel(method),
    value: info.total,
    count: info.count,
  }))

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">التقارير</h2>
          <p className="text-muted-foreground text-sm">
            تقرير المبيعات من {formatDate(from)} إلى {formatDate(to)}
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCSV} disabled={data.invoices.length === 0}>
          <Download className="ml-2 h-4 w-4" /> تصدير CSV
        </Button>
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
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(7)}>آخر أسبوع</Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(30)}>آخر شهر</Button>
              <Button size="sm" variant="outline" onClick={() => handleQuickRange(90)}>آخر 3 أشهر</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* بطاقات الملخص */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="إجمالي المبيعات"
          value={formatCurrency(summary.totalSales)}
          icon={<TrendingUp className="h-5 w-5" />}
          tone="primary"
        />
        <SummaryCard
          title="عدد الفواتير"
          value={formatNumber(summary.invoiceCount)}
          subtitle={`متوسط: ${formatCurrency(summary.avgInvoice)}`}
          icon={<Receipt className="h-5 w-5" />}
          tone="accent"
        />
        <SummaryCard
          title="عدد الأصناف المباعة"
          value={formatNumber(summary.itemCount)}
          icon={<ShoppingBag className="h-5 w-5" />}
          tone="secondary"
        />
        <SummaryCard
          title="الضرائب المحصلة"
          value={formatCurrency(summary.totalTax)}
          subtitle={`المدفوع: ${formatCurrency(summary.totalPaid)}`}
          icon={<Coins className="h-5 w-5" />}
          tone="muted"
        />
      </div>

      {/* الرسوم البيانية */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* مبيعات يومية */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">تطور المبيعات اليومية</CardTitle>
            <CardDescription>المبيعات وعدد الفواتير لكل يوم</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v) => {
                      const d = new Date(v)
                      return `${d.getDate()}/${d.getMonth() + 1}`
                    }}
                    fontSize={11}
                    className="text-muted-foreground"
                  />
                  <YAxis
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                    fontSize={11}
                    className="text-muted-foreground"
                  />
                  <Tooltip
                    formatter={(v: number) => [formatCurrency(v), 'المبيعات']}
                    labelFormatter={(label) => {
                      const d = new Date(label)
                      return d.toLocaleDateString('ar-SD')
                    }}
                    contentStyle={{ direction: 'rtl', borderRadius: '8px' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* المبيعات حسب الفئة */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">المبيعات حسب الفئة</CardTitle>
            <CardDescription>توزيع المبيعات على فئات الطعام</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryData.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-muted-foreground">
                لا توجد بيانات
              </div>
            ) : (
              <div className="h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      label={(entry: any) => `${(entry.percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {categoryData.map((_, i) => (
                        <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v)}
                      contentStyle={{ direction: 'rtl', borderRadius: '8px' }}
                    />
                    <Legend wrapperStyle={{ direction: 'rtl', fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* الجداول */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* الأطباق الأكثر مبيعاً */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">الأطباق الأكثر مبيعاً</CardTitle>
            <CardDescription>مرتبة حسب الإيرادات</CardDescription>
          </CardHeader>
          <CardContent>
            {topItems.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">لا توجد مبيعات</p>
            ) : (
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">#</TableHead>
                      <TableHead className="text-right">الطبق</TableHead>
                      <TableHead className="text-center">الكمية</TableHead>
                      <TableHead className="text-left">الإيراد</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topItems.map((item, i) => (
                      <TableRow key={item.name}>
                        <TableCell className="font-bold text-muted-foreground">{i + 1}</TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell className="text-center">{formatNumber(item.quantity)}</TableCell>
                        <TableCell className="text-left font-semibold text-primary">
                          {formatCurrency(item.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* ملخص يومي */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">الملخص اليومي</CardTitle>
            <CardDescription>تفصيل المبيعات لكل يوم</CardDescription>
          </CardHeader>
          <CardContent>
            {dailyBreakdown.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">لا توجد بيانات</p>
            ) : (
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">التاريخ</TableHead>
                      <TableHead className="text-center">الفواتير</TableHead>
                      <TableHead className="text-center">الأصناف</TableHead>
                      <TableHead className="text-left">المبيعات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...dailyBreakdown].reverse().map(d => (
                      <TableRow key={d.date}>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDate(d.date)}
                        </TableCell>
                        <TableCell className="text-center">{d.count}</TableCell>
                        <TableCell className="text-center">{d.items}</TableCell>
                        <TableCell className="text-left font-semibold text-primary">
                          {formatCurrency(d.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* طرق الدفع */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">توزيع طرق الدفع</CardTitle>
          <CardDescription>عدد الفواتير وقيمة المبيعات لكل طريقة دفع</CardDescription>
        </CardHeader>
        <CardContent>
          {paymentData.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">لا توجد بيانات</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {paymentData.map(p => (
                <div key={p.name} className="p-4 rounded-lg bg-muted/50 text-center">
                  <p className="text-sm text-muted-foreground mb-1">{p.name}</p>
                  <p className="text-xl font-bold text-primary">{formatCurrency(p.value)}</p>
                  <Badge variant="secondary" className="mt-2">{p.count} فاتورة</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* تبويبات التقارير الإضافية */}
      <Tabs defaultValue="sales" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="sales">المبيعات</TabsTrigger>
          <TabsTrigger value="orders">الطلبات</TabsTrigger>
          <TabsTrigger value="inventory">المخزون</TabsTrigger>
          <TabsTrigger value="suppliers">الموردون</TabsTrigger>
          <TabsTrigger value="expenses">المصروفات</TabsTrigger>
        </TabsList>
        <TabsContent value="sales">
          <Card>
            <CardContent className="p-4 text-center text-sm text-muted-foreground">
              تقارير المبيعات معروضة في الأعلى ↑
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="orders">
          <OrdersReport />
        </TabsContent>
        <TabsContent value="inventory">
          <InventoryReport />
        </TabsContent>
        <TabsContent value="suppliers">
          <SuppliersReport />
        </TabsContent>
        <TabsContent value="expenses">
          <ExpensesReport />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SummaryCard({
  title, value, icon, subtitle, tone,
}: {
  title: string
  value: string
  icon: React.ReactNode
  subtitle?: string
  tone: 'primary' | 'accent' | 'secondary' | 'muted'
}) {
  const toneClasses = {
    primary: 'bg-primary text-primary-foreground',
    accent: 'bg-accent text-accent-foreground',
    secondary: 'bg-secondary text-secondary-foreground',
    muted: 'bg-muted text-muted-foreground',
  }[tone]

  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1 min-w-0">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-xl md:text-2xl font-bold truncate">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${toneClasses}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ===== تقرير المخزون =====
function InventoryReport() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/reports/inventory')
      const json = await res.json()
      setData(json)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  if (!data) return <Card><CardContent className="py-8 text-center text-muted-foreground">فشل في تحميل التقرير</CardContent></Card>

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard title="إجمالي الأصناف" value={formatNumber(data.summary.totalItems)} icon={<Boxes className="h-5 w-5" />} tone="primary" />
        <SummaryCard title="قيمة المخزون" value={formatCurrency(data.summary.totalValue)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <SummaryCard title="أصناف منخفضة" value={formatNumber(data.summary.lowStockCount)} icon={<AlertTriangle className="h-5 w-5" />} tone="destructive" />
        <SummaryCard title="الفئات" value={formatNumber(data.summary.categories)} icon={<BarChart3 className="h-5 w-5" />} tone="muted" />
      </div>

      {data.lowStockItems.length > 0 && (
        <Card className="border-amber-300">
          <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> تنبيهات المخزون المنخفض</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {data.lowStockItems.map((item: any, i: number) => (
                <Badge key={i} variant="destructive">{item.name}: {item.quantity} {item.unit}</Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">قيمة المخزون حسب الفئة</CardTitle></CardHeader>
        <CardContent>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categoryStats}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="category" fontSize={11} />
                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} fontSize={11} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ direction: 'rtl', borderRadius: '8px' }} />
                <Bar dataKey="value" fill="#d97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">تفاصيل الأصناف</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الصنف</TableHead>
                  <TableHead className="text-right">الفئة</TableHead>
                  <TableHead className="text-center">الكمية</TableHead>
                  <TableHead className="text-center">التكلفة</TableHead>
                  <TableHead className="text-left">القيمة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item: any) => (
                  <TableRow key={item.id} className={item.isLowStock ? 'bg-amber-50' : ''}>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-sm">{item.category}</TableCell>
                    <TableCell className="text-center">{item.quantity} {item.unit}</TableCell>
                    <TableCell className="text-center">{formatCurrency(item.costPerUnit)}</TableCell>
                    <TableCell className="text-left font-semibold">{formatCurrency(item.totalValue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

// ===== تقرير الموردين =====
function SuppliersReport() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/reports/suppliers')
      const json = await res.json()
      setData(json)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  if (!data) return <Card><CardContent className="py-8 text-center text-muted-foreground">فشل في تحميل التقرير</CardContent></Card>

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard title="عدد الموردين" value={formatNumber(data.summary.totalSuppliers)} icon={<Truck className="h-5 w-5" />} tone="primary" />
        <SummaryCard title="إجمالي المستحقات" value={formatCurrency(data.summary.totalBalance)} icon={<Wallet className="h-5 w-5" />} tone="destructive" />
        <SummaryCard title="عدد المشتريات" value={formatNumber(data.summary.totalPurchases)} icon={<ShoppingBag className="h-5 w-5" />} tone="accent" />
        <SummaryCard title="قيمة المشتريات" value={formatCurrency(data.summary.totalPurchaseValue)} icon={<TrendingUp className="h-5 w-5" />} tone="muted" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">تفاصيل الموردين</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">المورد</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">الهاتف</TableHead>
                  <TableHead className="text-center">المشتريات</TableHead>
                  <TableHead className="text-left">القيمة</TableHead>
                  <TableHead className="text-left">المستحقات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.suppliers.map((sup: any) => (
                  <TableRow key={sup.id}>
                    <TableCell className="font-medium">{sup.name}</TableCell>
                    <TableCell className="hidden sm:table-cell font-mono text-sm" dir="ltr">{sup.phone || '—'}</TableCell>
                    <TableCell className="text-center">{sup.totalPurchases}</TableCell>
                    <TableCell className="text-left">{formatCurrency(sup.purchaseValue)}</TableCell>
                    <TableCell className="text-left">
                      {sup.balance > 0 ? (
                        <Badge variant="destructive">{formatCurrency(sup.balance)}</Badge>
                      ) : (
                        <Badge variant="secondary">مسدد</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

// ===== تقرير المصروفات =====
function ExpensesReport() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const today = new Date()
  const monthAgo = new Date(today)
  monthAgo.setMonth(monthAgo.getMonth() - 1)
  const [from, setFrom] = useState(monthAgo.toISOString().slice(0, 10))
  const [to, setTo] = useState(today.toISOString().slice(0, 10))

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/reports/expenses?from=${from}&to=${to}`)
      const json = await res.json()
      setData(json)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [from, to])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
  if (!data) return <Card><CardContent className="py-8 text-center text-muted-foreground">فشل في تحميل التقرير</CardContent></Card>

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
        <Button variant="outline" size="sm" onClick={fetchData}><Download className="h-4 w-4" /></Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard title="إجمالي المصروفات" value={formatCurrency(data.summary.total)} icon={<Wallet className="h-5 w-5" />} tone="destructive" />
        <SummaryCard title="عدد المصروفات" value={formatNumber(data.summary.count)} icon={<Receipt className="h-5 w-5" />} tone="accent" />
        <SummaryCard title="متوسط المصروف" value={formatCurrency(data.summary.avgExpense)} icon={<TrendingUp className="h-5 w-5" />} tone="muted" />
        <SummaryCard title="الفئات" value={formatNumber(data.summary.categories)} icon={<BarChart3 className="h-5 w-5" />} tone="primary" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">المصروفات حسب الفئة</CardTitle></CardHeader>
        <CardContent>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byCategory}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="category" fontSize={11} />
                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} fontSize={11} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ direction: 'rtl', borderRadius: '8px' }} />
                <Bar dataKey="total" fill="#dc2626" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">تفاصيل المصروفات</CardTitle></CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الفئة</TableHead>
                  <TableHead className="text-right hidden md:table-cell">الوصف</TableHead>
                  <TableHead className="text-right">التاريخ</TableHead>
                  <TableHead className="text-left">المبلغ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.expenses.map((e: any) => (
                  <TableRow key={e.id}>
                    <TableCell><Badge variant="outline">{e.category}</Badge></TableCell>
                    <TableCell className="hidden md:table-cell text-sm">{e.description || '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(e.date)}</TableCell>
                    <TableCell className="text-left font-semibold text-destructive">{formatCurrency(e.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}

// ============ تقرير الطلبات (مكتملة/ملغاة/مسترجعة) ============
function OrdersReport() {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<any>(null)
  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'all'>('today')
  const [viewOrder, setViewOrder] = useState<any>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/reports/orders?period=${period}`)
      const json = await res.json()
      setData(json)
    } catch {
      toast.error('فشل في جلب التقرير')
    } finally {
      setLoading(false)
    }
  }, [period])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!data) return null

  const { summary, financial, refundedOrders, cancelledOrders, cashierStats, dailyTrend } = data

  return (
    <div className="space-y-4">
      {/* أزرار الفترة */}
      <div className="flex gap-2">
        {(['today', 'week', 'month', 'all'] as const).map(p => (
          <Button
            key={p}
            size="sm"
            variant={period === p ? 'default' : 'outline'}
            onClick={() => setPeriod(p)}
          >
            {p === 'today' ? 'اليوم' : p === 'week' ? 'الأسبوع' : p === 'month' ? 'الشهر' : 'الكل'}
          </Button>
        ))}
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Package className="h-4 w-4 text-blue-500" />
              <p className="text-xs text-muted-foreground">إجمالي الطلبات</p>
            </div>
            <p className="text-2xl font-bold">{summary.totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              <p className="text-xs text-muted-foreground">مكتملة</p>
            </div>
            <p className="text-2xl font-bold text-green-600">{summary.completedOrders}</p>
            <p className="text-xs text-muted-foreground">{summary.completionRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <XCircle className="h-4 w-4 text-red-500" />
              <p className="text-xs text-muted-foreground">ملغاة</p>
            </div>
            <p className="text-2xl font-bold text-red-600">{summary.cancelledOrders}</p>
            <p className="text-xs text-muted-foreground">{summary.cancellationRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <RotateCcw className="h-4 w-4 text-orange-500" />
              <p className="text-xs text-muted-foreground">مسترجعة</p>
            </div>
            <p className="text-2xl font-bold text-orange-600">{summary.refundedOrders}</p>
            <p className="text-xs text-muted-foreground">{summary.refundRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-4 w-4 text-amber-500" />
              <p className="text-xs text-muted-foreground">قيد التنفيذ</p>
            </div>
            <p className="text-2xl font-bold text-amber-600">{summary.activeOrders + summary.pendingOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-4 w-4 text-emerald-500" />
              <p className="text-xs text-muted-foreground">صافي الإيراد</p>
            </div>
            <p className="text-lg font-bold text-emerald-600">{formatCurrency(financial.netRevenue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* الإحصائيات المالية */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">إجمالي الإيراد</p>
            <p className="text-lg font-bold text-green-600">{formatCurrency(financial.totalRevenue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">مبالغ مسترجعة</p>
            <p className="text-lg font-bold text-red-600">{formatCurrency(financial.totalRefunded)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">إكراميات</p>
            <p className="text-lg font-bold">{formatCurrency(financial.totalTips)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">متوسط قيمة الطلب</p>
            <p className="text-lg font-bold">{formatCurrency(financial.averageOrderValue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* اتجاه الطلبات اليومي */}
      {dailyTrend && dailyTrend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">📊 اتجاه الطلبات (آخر 7 أيام)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {dailyTrend.map((day: any, i: number) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <span className="w-16 text-muted-foreground">{day.day}</span>
                  <div className="flex-1 flex gap-2">
                    <Badge className="bg-green-500">✅ {day.completed}</Badge>
                    <Badge className="bg-red-500">❌ {day.cancelled}</Badge>
                    <Badge className="bg-orange-500">↩️ {day.refunded}</Badge>
                  </div>
                  <span className="font-bold text-emerald-600">{formatCurrency(day.revenue)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* إحصائيات الكاشيرات */}
      {cashierStats && cashierStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">👨‍💼 أداء الكاشيرات</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>كود الكاشير</TableHead>
                  <TableHead>عدد الطلبات</TableHead>
                  <TableHead>الإيراد</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cashierStats.map((c: any, i: number) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono font-bold">{c.cashierCode}</TableCell>
                    <TableCell>{c.orderCount}</TableCell>
                    <TableCell className="font-bold text-emerald-600">{formatCurrency(c.totalRevenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* الطلبات المسترجعة */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <RotateCcw className="h-5 w-5 text-orange-500" />
            الطلبات المسترجعة ({refundedOrders?.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {refundedOrders && refundedOrders.length > 0 ? (
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>رقم الطلب</TableHead>
                    <TableHead>الزبون</TableHead>
                    <TableHead>المبلغ</TableHead>
                    <TableHead>طريقة الدفع</TableHead>
                    <TableHead>المصدر</TableHead>
                    <TableHead>تاريخ الاسترجاع</TableHead>
                    <TableHead>الإجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {refundedOrders.map((order: any) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.orderNumber}</TableCell>
                      <TableCell>{order.customerName || 'زبون'}</TableCell>
                      <TableCell className="font-bold text-red-600">{formatCurrency(order.total)}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {order.paymentMethod === 'cash' ? 'نقد' : 'محفظة'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={order.orderSource === 'cashier' ? 'bg-purple-500' : 'bg-sky-500'}>
                          {order.orderSource === 'cashier' ? 'كاشير' : 'زبون'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(order.updatedAt)}
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => setViewOrder(order)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <p className="text-center text-muted-foreground py-8">لا توجد طلبات مسترجعة</p>
          )}
        </CardContent>
      </Card>

      {/* الطلبات الملغاة */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <XCircle className="h-5 w-5 text-red-500" />
            الطلبات الملغاة ({cancelledOrders?.length || 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {cancelledOrders && cancelledOrders.length > 0 ? (
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>رقم الطلب</TableHead>
                    <TableHead>الزبون</TableHead>
                    <TableHead>المبلغ</TableHead>
                    <TableHead>المصدر</TableHead>
                    <TableHead>تاريخ الإلغاء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cancelledOrders.map((order: any) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">{order.orderNumber}</TableCell>
                      <TableCell>{order.customerName || 'زبون'}</TableCell>
                      <TableCell className="font-bold text-red-600">{formatCurrency(order.total)}</TableCell>
                      <TableCell>
                        <Badge className={order.orderSource === 'cashier' ? 'bg-purple-500' : 'bg-sky-500'}>
                          {order.orderSource === 'cashier' ? 'كاشير' : 'زبون'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(order.updatedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <p className="text-center text-muted-foreground py-8">لا توجد طلبات ملغاة</p>
          )}
        </CardContent>
      </Card>

      {/* نافذة عرض تفاصيل الطلب المسترجع */}
      {viewOrder && (
        <Dialog open={!!viewOrder} onOpenChange={() => setViewOrder(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>تفاصيل الطلب {viewOrder.orderNumber}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="text-sm space-y-1">
                <p><strong>الزبون:</strong> {viewOrder.customerName || 'زبون'}</p>
                {viewOrder.customerPhone && <p><strong>الهاتف:</strong> {viewOrder.customerPhone}</p>}
                <p><strong>المبلغ:</strong> {formatCurrency(viewOrder.total)}</p>
                <p><strong>طريقة الدفع:</strong> {viewOrder.paymentMethod === 'cash' ? 'نقد' : 'محفظة'}</p>
                <p><strong>المصدر:</strong> {viewOrder.orderSource === 'cashier' ? 'كاشير' : 'زبون'}</p>
                {viewOrder.cashierCode && <p><strong>كود الكاشير:</strong> {viewOrder.cashierCode}</p>}
                <p><strong>تاريخ الإنشاء:</strong> {formatDateTime(viewOrder.createdAt)}</p>
                <p><strong>تاريخ الاسترجاع:</strong> {formatDateTime(viewOrder.updatedAt)}</p>
              </div>
              {viewOrder.notes && (
                <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg text-sm">
                  <p className="font-semibold text-orange-700 mb-1">ملاحظات الاسترجاع:</p>
                  <p className="text-orange-600">{viewOrder.notes}</p>
                </div>
              )}
              {viewOrder.items && viewOrder.items.length > 0 && (
                <div>
                  <p className="font-semibold text-sm mb-2">البنود:</p>
                  <div className="space-y-1 text-sm">
                    {viewOrder.items.map((item: any, i: number) => (
                      <div key={i} className="flex justify-between">
                        <span>{item.quantity}× {item.name}</span>
                        <span>{formatCurrency(item.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
