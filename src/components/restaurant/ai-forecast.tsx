'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Bot, Loader2, RefreshCw, TrendingUp, Clock, Users, Package,
  Calendar, Sparkles, Activity, AlertCircle, ShoppingBag,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell,
} from 'recharts'
import { formatCurrency, formatNumber } from '@/lib/format'
import type { AppUser } from './app'

type ForecastData = {
  period: { from: string; to: string; days: number }
  summary: {
    totalOrders: number
    avgDailyOrders: number
    totalRevenue: number
    avgDailyRevenue: number
    avgOrderValue: number
    uniqueMenuItemsOrdered: number
  }
  weeklyForecast: Array<{
    day: string
    dayIndex: number
    totalOrders: number
    avgOrders: number
    avgRevenue: number
    totalRevenue: number
  }>
  nextWeekForecast: Array<{
    date: string
    day: string
    predictedOrders: number
    predictedRevenue: number
    confidence: string
  }>
  peakHours: Array<{
    hour: number
    hourLabel: string
    count: number
    avgRevenue: number
    totalRevenue: number
  }>
  purchaseSuggestions: Array<{
    inventoryItemId: string
    name: string
    unit: string
    totalConsumed: number
    dailyAvg: number
    suggestedPurchase: number
    currentStock: number
    stockStatus: 'ok' | 'low' | 'critical'
  }>
  staffSchedule: Array<{
    day: string
    dayIndex: number
    expectedOrders: number
    recommendedStaff: number
    shiftStart: number
    shiftEnd: number
    note: string
  }>
  methodology: {
    algorithm: string
    description: string
    purchaseFormula: string
    staffFormula: string
  }
}

const CONFIDENCE_COLORS: Record<string, string> = {
  high: '#16a34a',
  medium: '#ca8a04',
  low: '#dc2626',
}

const STOCK_STATUS = {
  critical: { label: 'حرج', variant: 'destructive' as const, color: '#dc2626' },
  low: { label: 'منخفض', variant: 'secondary' as const, color: '#ca8a04' },
  ok: { label: 'جيد', variant: 'outline' as const, color: '#16a34a' },
}

export default function AiForecast({ user }: { user: AppUser }) {
  const [data, setData] = useState<ForecastData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch('/api/reports/ai-forecast')
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json.error || 'فشل جلب البيانات')
      }
      const json = await res.json()
      setData(json)
    } catch (e: any) {
      setError(e.message || 'تعذر جلب بيانات التنبؤ')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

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

  const { summary, weeklyForecast, nextWeekForecast, peakHours, purchaseSuggestions, staffSchedule } = data

  // بيانات للرسم البياني
  const weeklyChartData = weeklyForecast.map(d => ({
    name: d.day,
    orders: d.avgOrders,
    revenue: d.avgRevenue,
  }))

  const hourChartData = peakHours.map(h => ({
    name: h.hourLabel,
    طلبات: h.count,
  }))

  return (
    <div className="space-y-6 animate-slide-up">
      {/* رأس الصفحة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Bot className="h-6 w-6 text-primary" />
            التنبؤ بالطلب بالذكاء الاصطناعي
          </h2>
          <p className="text-muted-foreground text-sm">
            تحليل الطلبات التاريخية (آخر 30 يوم) وتوقع الأسبوع القادم
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث
        </Button>
      </div>

      {/* منهجية التحليل */}
      <Card className="bg-primary/5 border-primary/30">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <p className="font-medium text-primary mb-1">منهجية التنبؤ</p>
              <p className="text-muted-foreground">{data.methodology.description}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-2 text-xs">
                <div>
                  <span className="text-muted-foreground">الخوارزمية:</span>{' '}
                  <span className="font-mono">{data.methodology.algorithm}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">الشراء:</span>{' '}
                  <span className="font-mono">{data.methodology.purchaseFormula}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">الموظفين:</span>{' '}
                  <span className="font-mono">{data.methodology.staffFormula}</span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* بطاقات الملخص */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">إجمالي الطلبات (30 يوم)</p>
                <p className="text-2xl font-bold">{formatNumber(summary.totalOrders)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <ShoppingBag className="h-5 w-5 text-primary" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              متوسط {summary.avgDailyOrders} طلب/يوم
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">إجمالي الإيرادات</p>
                <p className="text-2xl font-bold">{formatCurrency(summary.totalRevenue)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatCurrency(summary.avgDailyRevenue)}/يوم
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">متوسط قيمة الطلب</p>
                <p className="text-2xl font-bold">{formatCurrency(summary.avgOrderValue)}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Activity className="h-5 w-5 text-amber-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.uniqueMenuItemsOrdered} طبق مختلف
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">ساعات الذروة</p>
                <p className="text-2xl font-bold">{peakHours.length}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-purple-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {peakHours[0] ? `الأعلى: ${peakHours[0].hourLabel}` : 'لا توجد بيانات'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* توقع الأسبوع القادم */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            توقع الأسبوع القادم (7 أيام)
          </CardTitle>
          <CardDescription>تنبؤ بعدد الطلبات والإيرادات لكل يوم مع مستوى الثقة</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
            {nextWeekForecast.map((day, i) => (
              <div
                key={i}
                className="p-3 rounded-lg border bg-card hover:shadow-sm transition-shadow"
              >
                <p className="text-xs text-muted-foreground">{day.day}</p>
                <p className="text-xs text-muted-foreground mb-2">
                  {new Date(day.date).toLocaleDateString('ar-SD', { day: 'numeric', month: 'short' })}
                </p>
                <p className="text-xl font-bold text-primary">{day.predictedOrders}</p>
                <p className="text-xs text-muted-foreground">طلب متوقع</p>
                <p className="text-xs font-medium mt-1">{formatCurrency(day.predictedRevenue)}</p>
                <Badge
                  variant="outline"
                  className="mt-2 text-xs"
                  style={{
                    color: CONFIDENCE_COLORS[day.confidence],
                    borderColor: CONFIDENCE_COLORS[day.confidence],
                  }}
                >
                  {day.confidence === 'high' ? 'ثقة عالية' : day.confidence === 'medium' ? 'ثقة متوسطة' : 'ثقة منخفضة'}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* رسم بياني للأسبوع */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">متوسط الطلبات اليومية حسب يوم الأسبوع</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: any) => [value, 'متوسط الطلبات']}
                    contentStyle={{ direction: 'rtl', fontSize: '12px' }}
                  />
                  <Bar dataKey="orders" fill="#d97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">ساعات الذروة - أعلى 5 ساعات طلباً</CardTitle>
          </CardHeader>
          <CardContent>
            {hourChartData.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourChartData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 12 }} width={60} />
                    <Tooltip
                      formatter={(value: any) => [value, 'عدد الطلبات']}
                      contentStyle={{ direction: 'rtl', fontSize: '12px' }}
                    />
                    <Bar dataKey="طلبات" fill="#9333ea" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-muted-foreground">
                <AlertCircle className="h-6 w-6 ml-2" />
                لا توجد بيانات كافية
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* اقتراح كميات الشراء */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            اقتراح كميات الشراء للمخزون
          </CardTitle>
          <CardDescription>
            بناءً على متوسط الاستهلاك اليومي × 7 أيام + 20% احتياطي
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {purchaseSuggestions.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              لا توجد بيانات كافية لاقتراح كميات الشراء
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>المكون</TableHead>
                    <TableHead className="text-center">المخزون الحالي</TableHead>
                    <TableHead className="text-center">استهلاك 30 يوم</TableHead>
                    <TableHead className="text-center">متوسط يومي</TableHead>
                    <TableHead className="text-center">الكمية المقترحة</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchaseSuggestions.map(item => {
                    const status = STOCK_STATUS[item.stockStatus]
                    return (
                      <TableRow key={item.inventoryItemId}>
                        <TableCell>
                          <div className="font-medium">{item.name}</div>
                          <div className="text-xs text-muted-foreground">الوحدة: {item.unit}</div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-medium">
                            {formatNumber(item.currentStock)} {item.unit}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {formatNumber(item.totalConsumed)} {item.unit}
                        </TableCell>
                        <TableCell className="text-center">
                          {formatNumber(item.dailyAvg)} {item.unit}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge className="bg-primary text-primary-foreground text-sm">
                            {formatNumber(item.suggestedPurchase)} {item.unit}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={status.variant} style={{ color: status.color }}>
                            {status.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* اقتراح جدول الموظفين */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            اقتراح جدول الموظفين
          </CardTitle>
          <CardDescription>بناءً على أيام الذروة وساعاتها المتوقعة</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {staffSchedule.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              لا توجد بيانات كافية لاقتراح جدول الموظفين
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>اليوم</TableHead>
                  <TableHead className="text-center">طلبات متوقعة</TableHead>
                  <TableHead className="text-center">عدد الموظفين الموصى به</TableHead>
                  <TableHead className="text-center">فترة الوردية</TableHead>
                  <TableHead>ملاحظات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffSchedule.map((s, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{s.day}</TableCell>
                    <TableCell className="text-center">
                      <span className="text-primary font-bold">{s.expectedOrders}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge className="bg-emerald-600 text-white">
                        {s.recommendedStaff} موظف
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-mono text-sm">
                      {String(s.shiftStart).padStart(2, '0')}:00 - {String(s.shiftEnd).padStart(2, '0')}:00
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{s.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
