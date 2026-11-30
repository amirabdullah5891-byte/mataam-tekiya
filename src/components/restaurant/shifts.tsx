'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, Clock, Wallet, Receipt, TrendingUp,
  CheckCircle2, AlertCircle, Play, Square, ChevronLeft,
  CalendarClock, Coins, FileText, User,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDateTime, formatTime } from '@/lib/format'
import type { AppUser } from './app'

type ShiftUser = {
  id: string
  name: string
  username: string
}

type Shift = {
  id: string
  shiftNumber: string
  userId: string
  user: ShiftUser
  startTime: string
  endTime: string | null
  openingCash: number
  closingCash: number | null
  expectedCash: number | null
  cashDifference: number | null
  totalSales: number
  totalInvoices: number
  totalRefunds: number
  totalDiscounts: number
  totalExpenses: number
  status: string // open, closed, reconciled
  notes: string | null
  closedAt: string | null
}

const statusMeta: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = {
  open: { label: 'مفتوحة', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white' },
  closed: { label: 'مغلقة', variant: 'secondary' },
  reconciled: { label: 'مسواة', variant: 'outline' },
}

function durationLabel(start: string, end: string | null): string {
  const s = new Date(start).getTime()
  const e = end ? new Date(end).getTime() : Date.now()
  const mins = Math.floor((e - s) / 60000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0) return `${h} س ${m} د`
  return `${m} د`
}

export default function Shifts({ user }: { user: AppUser }) {
  const [currentShift, setCurrentShift] = useState<Shift | null>(null)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [openDialog, setOpenDialog] = useState(false)
  const [closeDialog, setCloseDialog] = useState(false)
  const [manualDialog, setManualDialog] = useState(false)
  const [todaySales, setTodaySales] = useState(0)
  const [todayInvoices, setTodayInvoices] = useState(0)
  const [activeShiftsCount, setActiveShiftsCount] = useState(0)
  const [refreshTick, setRefreshTick] = useState(0)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [currentRes, listRes] = await Promise.all([
        apiFetch('/api/shifts?current=true'),
        apiFetch('/api/shifts'),
      ])
      const currentJson = await currentRes.json()
      const listJson = await listRes.json()
      setCurrentShift(currentJson.shift || null)
      const list = (listJson.shifts || []) as Shift[]
      setShifts(list.slice(0, 10))

      // إحصائيات اليوم
      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)
      const todayShifts = list.filter(s => new Date(s.startTime) >= todayStart)
      setTodaySales(todayShifts.reduce((sum, s) => sum + (s.totalSales || 0), 0))
      setTodayInvoices(todayShifts.reduce((sum, s) => sum + (s.totalInvoices || 0), 0))
      setActiveShiftsCount(list.filter(s => s.status === 'open').length)
    } catch {
      toast.error('تعذر جلب بيانات الورديات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  // تحديث مدة الوردية المفتوحة كل دقيقة
  useEffect(() => {
    const t = setInterval(() => setRefreshTick(x => x + 1), 60000)
    return () => clearInterval(t)
  }, [])

  // refreshTick يُستخدم لإجبار إعادة الرسم وتحديث مدة الوردية
  void refreshTick

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الورديات</h2>
          <p className="text-muted-foreground text-sm">
            إدارة ورديات الكاشير - فتح وإقفال الورديات ومتابعة النقدية
          </p>
        </div>
        {currentShift ? (
          <Button
            size="lg"
            variant="destructive"
            onClick={() => setCloseDialog(true)}
          >
            <Square className="ml-2 h-5 w-5" /> إقفال الوردية
          </Button>
        ) : (
          <Button size="lg" onClick={() => setOpenDialog(true)}>
            <Play className="ml-2 h-5 w-5" /> فتح وردية جديدة
          </Button>
        )}

        {/* زر تسجيل وردية يدوياً - للمدير فقط */}
        {(user.role === 'admin' || user.role === 'manager') && (
          <Button
            size="lg"
            variant="outline"
            onClick={() => setManualDialog(true)}
          >
            <Clock className="ml-2 h-5 w-5" /> تسجيل وردية يدوياً
          </Button>
        )}
      </div>

      {/* بطاقات الإحصائيات السريعة */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">مبيعات اليوم</p>
            <p className="text-lg font-bold">{formatCurrency(todaySales)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <Play className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">ورديات نشطة</p>
            <p className="text-lg font-bold">{activeShiftsCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Receipt className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">فواتير اليوم</p>
            <p className="text-lg font-bold">{todayInvoices}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="w-9 h-9 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center">
                <Clock className="h-5 w-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">حالتك الحالية</p>
            <p className="text-lg font-bold">
              {currentShift ? 'وردية مفتوحة' : 'لا وردية'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* بطاقة الوردية الحالية */}
      {currentShift && (
        <Card className="border-emerald-500/40 bg-emerald-500/5">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    الوردية الحالية
                    <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
                      <span className="relative flex h-2 w-2 ml-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                      </span>
                      مفتوحة
                    </Badge>
                  </CardTitle>
                  <CardDescription className="font-mono">
                    {currentShift.shiftNumber}
                  </CardDescription>
                </div>
              </div>
              <Button variant="destructive" onClick={() => setCloseDialog(true)}>
                <Square className="ml-2 h-4 w-4" /> إقفال الوردية
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <User className="h-3 w-3" /> المستخدم
                </p>
                <p className="font-semibold text-sm">{currentShift.user.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" /> وقت البداية
                </p>
                <p className="font-semibold text-sm">{formatDateTime(currentShift.startTime)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Clock className="h-3 w-3" /> المدة
                </p>
                <p className="font-semibold text-sm">{durationLabel(currentShift.startTime, null)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <Coins className="h-3 w-3" /> النقدية الافتتاحية
                </p>
                <p className="font-bold text-primary text-sm">{formatCurrency(currentShift.openingCash)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* جدول آخر الورديات */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            آخر 10 ورديات
          </CardTitle>
          <CardDescription>
            {user.role === 'admin' || user.role === 'manager'
              ? 'عرض كل ورديات المستخدمين'
              : 'عرض وردياتك السابقة'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : shifts.length === 0 ? (
            <div className="py-12 text-center">
              <Clock className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">لا توجد ورديات مسجلة بعد</p>
              {!currentShift && (
                <Button onClick={() => setOpenDialog(true)}>
                  <Play className="ml-2 h-4 w-4" /> ابدأ أول وردية
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم الوردية</TableHead>
                    {(user.role === 'admin' || user.role === 'manager') && (
                      <TableHead className="text-right hidden md:table-cell">المستخدم</TableHead>
                    )}
                    <TableHead className="text-right hidden sm:table-cell">البداية</TableHead>
                    <TableHead className="text-right hidden lg:table-cell">النهاية</TableHead>
                    <TableHead className="text-right">افتتاحية</TableHead>
                    <TableHead className="text-right hidden md:table-cell">ختامية</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">المبيعات</TableHead>
                    <TableHead className="text-center hidden md:table-cell">الفواتير</TableHead>
                    <TableHead className="text-center">الفرق</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shifts.map(shift => {
                    const diff = shift.cashDifference
                    const diffZero = diff !== null && Math.abs(diff) < 0.01
                    const diffNonZero = diff !== null && Math.abs(diff) >= 0.01
                    const meta = statusMeta[shift.status] || statusMeta.closed
                    return (
                      <TableRow key={shift.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {shift.shiftNumber}
                        </TableCell>
                        {(user.role === 'admin' || user.role === 'manager') && (
                          <TableCell className="hidden md:table-cell text-sm">
                            {shift.user.name}
                          </TableCell>
                        )}
                        <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                          {formatDateTime(shift.startTime)}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                          {shift.endTime ? formatTime(shift.endTime) : '—'}
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {formatCurrency(shift.openingCash)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm">
                          {shift.closingCash !== null ? formatCurrency(shift.closingCash) : '—'}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-sm font-semibold text-emerald-600">
                          {formatCurrency(shift.totalSales)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-center text-sm">
                          {shift.totalInvoices}
                        </TableCell>
                        <TableCell className="text-center">
                          {shift.status === 'open' ? (
                            <span className="text-muted-foreground text-sm">—</span>
                          ) : diff === null ? (
                            <span className="text-muted-foreground text-sm">—</span>
                          ) : diffZero ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                              <CheckCircle2 className="h-3 w-3" /> 0
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="gap-1">
                              <AlertCircle className="h-3 w-3" />
                              {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={meta.variant} className={meta.className}>
                            {meta.label}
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

      <OpenShiftDialog
        open={openDialog}
        onOpenChange={setOpenDialog}
        onSuccess={fetchData}
      />

      {currentShift && (
        <CloseShiftDialog
          open={closeDialog}
          onOpenChange={setCloseDialog}
          shift={currentShift}
          onSuccess={fetchData}
        />
      )}

      <ManualShiftDialog
        open={manualDialog}
        onOpenChange={setManualDialog}
        onSuccess={fetchData}
      />
    </div>
  )
}

function OpenShiftDialog({
  open, onOpenChange, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [openingCash, setOpeningCash] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setOpeningCash('')
      setNotes('')
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cash = parseFloat(openingCash)
    if (isNaN(cash) || cash < 0) {
      toast.error('أدخل قيمة نقدية صحيحة')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          openingCash: cash,
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في فتح الوردية')
        return
      }
      toast.success('تم فتح الوردية بنجاح')
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في فتح الوردية')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Play className="h-5 w-5 text-emerald-600" />
            فتح وردية جديدة
          </DialogTitle>
          <DialogDescription>
            أدخل النقدية الافتتاحية الموجودة في الصندوق
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="openingCash">النقدية الافتتاحية (ج.س) *</Label>
            <div className="relative">
              <Wallet className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="openingCash"
                type="number"
                step="0.01"
                min="0"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="0.00"
                className="pr-9 text-lg font-semibold"
                required
                autoFocus
              />
            </div>
            <p className="text-xs text-muted-foreground">
              هذا المبلغ سيكون أساس حساب النقدية المتوقعة عند الإقفال
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">ملاحظات (اختياري)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: وردية الصباح..."
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              <Play className="ml-2 h-4 w-4" />
              فتح الوردية
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function CloseShiftDialog({
  open, onOpenChange, shift, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  shift: Shift
  onSuccess: () => void
}) {
  const [closingCash, setClosingCash] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [preview, setPreview] = useState<{
    expectedCash: number
    difference: number
  } | null>(null)

  useEffect(() => {
    if (open) {
      setClosingCash('')
      setNotes('')
      setPreview(null)
    }
  }, [open])

  // معاينة الفرق عند إدخال النقدية الفعلية
  useEffect(() => {
    const actual = parseFloat(closingCash)
    if (!isNaN(actual) && shift.expectedCash !== null && shift.expectedCash !== undefined) {
      setPreview({
        expectedCash: shift.expectedCash,
        difference: actual - shift.expectedCash,
      })
    } else if (!isNaN(actual)) {
      // الوردية المفتوحة لا تحتوي على expectedCash بعد - نحسبه من المبيعات المتاحة
      const expected = shift.openingCash + (shift.totalSales || 0) - (shift.totalExpenses || 0)
      setPreview({
        expectedCash: expected,
        difference: actual - expected,
      })
    } else {
      setPreview(null)
    }
  }, [closingCash, shift])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cash = parseFloat(closingCash)
    if (isNaN(cash) || cash < 0) {
      toast.error('أدخل قيمة نقدية صحيحة')
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/shifts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shiftId: shift.id,
          closingCash: cash,
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إقفال الوردية')
        return
      }
      const diff = json.summary?.cashDifference ?? 0
      if (Math.abs(diff) < 0.01) {
        toast.success('تم إقفال الوردية - النقدية مطابقة')
      } else {
        toast.warning(`تم الإقفال - الفرق: ${diff > 0 ? '+' : ''}${formatCurrency(diff)}`)
      }
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في إقفال الوردية')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Square className="h-5 w-5 text-destructive" />
            إقفال الوردية {shift.shiftNumber}
          </DialogTitle>
          <DialogDescription>
            أدخل النقدية الفعلية الموجودة في الصندوق لإقفال الوردية
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ملخص الوردية */}
          <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
            <p className="text-sm font-semibold mb-2 flex items-center gap-2">
              <FileText className="h-4 w-4" /> ملخص الوردية
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">افتتاحية:</span>
                <span className="font-medium">{formatCurrency(shift.openingCash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">المبيعات:</span>
                <span className="font-medium text-emerald-600">{formatCurrency(shift.totalSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">الفواتير:</span>
                <span className="font-medium">{shift.totalInvoices}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">المصروفات:</span>
                <span className="font-medium text-destructive">{formatCurrency(shift.totalExpenses)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">الخصومات:</span>
                <span className="font-medium">{formatCurrency(shift.totalDiscounts)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">المتوقع:</span>
                <span className="font-bold text-primary">
                  {formatCurrency(
                    shift.expectedCash !== null && shift.expectedCash !== undefined
                      ? shift.expectedCash
                      : shift.openingCash + (shift.totalSales || 0) - (shift.totalExpenses || 0)
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="closingCash">النقدية الفعلية (ج.س) *</Label>
            <div className="relative">
              <Wallet className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="closingCash"
                type="number"
                step="0.01"
                min="0"
                value={closingCash}
                onChange={(e) => setClosingCash(e.target.value)}
                placeholder="0.00"
                className="pr-9 text-lg font-semibold"
                required
                autoFocus
              />
            </div>
          </div>

          {/* معاينة الفرق */}
          {preview && (
            <div
              className={`rounded-lg p-3 flex items-center justify-between ${
                Math.abs(preview.difference) < 0.01
                  ? 'bg-emerald-500/10 border border-emerald-500/30'
                  : 'bg-red-500/10 border border-red-500/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {Math.abs(preview.difference) < 0.01 ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-destructive" />
                )}
                <span className="text-sm font-medium">الفرق المتوقع</span>
              </div>
              <span
                className={`text-lg font-bold ${
                  Math.abs(preview.difference) < 0.01 ? 'text-emerald-600' : 'text-destructive'
                }`}
              >
                {preview.difference > 0 ? '+' : ''}
                {formatCurrency(preview.difference)}
              </span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="closeNotes">ملاحظات الإقفال (اختياري)</Label>
            <Textarea
              id="closeNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: كان هناك عجز بسيط..."
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" variant="destructive" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              <Square className="ml-2 h-4 w-4" />
              تأكيد الإقفال
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ============ Dialog تسجيل وردية يدوياً ============
function ManualShiftDialog({
  open, onOpenChange, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [users, setUsers] = useState<AppUser[]>([])
  const [userId, setUserId] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [openingCash, setOpeningCash] = useState('')
  const [closingCash, setClosingCash] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      apiFetch('/api/users')
        .then(r => r.json())
        .then(json => {
          setUsers(json.users || [])
          if (json.users?.[0]) setUserId(json.users[0].id)
        })
        .catch(() => {})

      const today = new Date()
      const startToday = new Date(today)
      startToday.setHours(8, 0, 0, 0)
      const endToday = new Date(today)
      endToday.setHours(16, 0, 0, 0)
      setStartTime(startToday.toISOString().slice(0, 16))
      setEndTime(endToday.toISOString().slice(0, 16))
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId || !startTime || !endTime) {
      toast.error('يرجى ملء جميع الحقول المطلوبة')
      return
    }
    setLoading(true)
    try {
      const res = await apiFetch('/api/shifts/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          openingCash,
          closingCash,
          notes,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل التسجيل')
        return
      }
      toast.success(`تم تسجيل الوردية ${json.shift.shiftNumber} بنجاح`)
      setOpeningCash('')
      setClosingCash('')
      setNotes('')
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('خطأ في الاتصال')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            تسجيل وردية يدوياً
          </DialogTitle>
          <DialogDescription>
            للورديات السابقة التي لم تُسجل (نسيان فتح/إقفال الوردية)
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label htmlFor="manual-user">المستخدم</Label>
            <Select value={userId} onValueChange={setUserId}>
              <SelectTrigger id="manual-user">
                <SelectValue placeholder="اختر المستخدم" />
              </SelectTrigger>
              <SelectContent>
                {users.map(u => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name} ({u.username}) - {u.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="manual-start">وقت البداية</Label>
              <Input
                id="manual-start"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="manual-end">وقت النهاية</Label>
              <Input
                id="manual-end"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="manual-open-cash">النقدية الافتتاحية (ج.س)</Label>
              <Input
                id="manual-open-cash"
                type="number"
                step="0.01"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <Label htmlFor="manual-close-cash">النقدية الختامية (ج.س)</Label>
              <Input
                id="manual-close-cash"
                type="number"
                step="0.01"
                value={closingCash}
                onChange={(e) => setClosingCash(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="manual-notes">ملاحظات</Label>
            <Input
              id="manual-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="سبب التسجيل اليدوي..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              حفظ الوردية
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
