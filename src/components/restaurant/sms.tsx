'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, MessageSquare, Send, Search, X,
  CheckCircle2, XCircle, Clock, AlertCircle,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle,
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
import { formatCurrency, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type SmsLog = {
  id: string
  to: string
  message: string
  type: string
  reference: string | null
  status: string
  provider: string | null
  messageId: string | null
  cost: number | null
  error: string | null
  sentAt: string | null
  createdAt: string
}

const STATUS_INFO: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string; icon: React.ReactNode }> = {
  pending: { label: 'قيد الانتظار', variant: 'secondary', icon: <Clock className="h-3.5 w-3.5" /> },
  sent: { label: 'مُرسلة', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  delivered: { label: 'تم التسليم', variant: 'default', className: 'bg-emerald-700 hover:bg-emerald-700 text-white', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  failed: { label: 'فاشلة', variant: 'destructive', icon: <XCircle className="h-3.5 w-3.5" /> },
  simulated: { label: 'محاكاة', variant: 'outline', icon: <AlertCircle className="h-3.5 w-3.5" /> },
}

const TYPE_LABELS: Record<string, string> = {
  order_status: 'حالة الطلب',
  marketing: 'تسويقي',
  otp: 'تحقق',
  test: 'اختبار',
  general: 'عام',
  loyalty: 'ولاء',
  payment: 'دفع',
}

export default function SmsManagement({ user }: { user: AppUser }) {
  const [logs, setLogs] = useState<SmsLog[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterType, setFilterType] = useState('all')
  const [searchTo, setSearchTo] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewTarget, setViewTarget] = useState<SmsLog | null>(null)

  const canSend = user.role === 'admin' || user.role === 'manager' || user.role === 'cashier'
  const canViewAll = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/sms/send?limit=100')
      if (!res.ok) {
        if (res.status === 403) {
          setLogs([])
          return
        }
        throw new Error()
      }
      const json = await res.json()
      setLogs(json.smsLogs || [])
    } catch {
      toast.error('تعذر جلب سجل الرسائل')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = logs.filter(l => {
    if (filterStatus !== 'all' && l.status !== filterStatus) return false
    if (filterType !== 'all' && l.type !== filterType) return false
    if (searchTo && !l.to.includes(searchTo.trim())) return false
    return true
  })

  const totalCount = logs.length
  const sentCount = logs.filter(l => l.status === 'sent' || l.status === 'delivered').length
  const failedCount = logs.filter(l => l.status === 'failed').length
  const totalCost = logs.reduce((s, l) => s + (l.cost || 0), 0)

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">سجل رسائل SMS</h2>
          <p className="text-muted-foreground text-sm">
            {canSend ? 'إدارة وإرسال رسائل SMS للزبائن' : 'عرض سجل رسائل SMS'}
          </p>
        </div>
        {canSend && (
          <Button size="lg" onClick={() => setDialogOpen(true)}>
            <Send className="ml-2 h-5 w-5" /> إرسال رسالة
          </Button>
        )}
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <MessageSquare className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الرسائل</p>
            <p className="text-lg font-bold">{totalCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">المُرسلة</p>
            <p className="text-lg font-bold">{sentCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 text-destructive flex items-center justify-center mb-1">
              <XCircle className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">الفاشلة</p>
            <p className="text-lg font-bold">{failedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">التكلفة الإجمالية</p>
            <p className="text-sm font-bold">{formatCurrency(totalCost)}</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الرسائل */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              سجل الرسائل
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchTo}
                  onChange={(e) => setSearchTo(e.target.value)}
                  placeholder="بحث برقم الهاتف..."
                  className="pr-9 w-40 sm:w-48"
                  dir="ltr"
                />
              </div>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="الحالة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الحالات</SelectItem>
                  <SelectItem value="pending">قيد الانتظار</SelectItem>
                  <SelectItem value="sent">مُرسلة</SelectItem>
                  <SelectItem value="delivered">تم التسليم</SelectItem>
                  <SelectItem value="failed">فاشلة</SelectItem>
                  <SelectItem value="simulated">محاكاة</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="النوع" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الأنواع</SelectItem>
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(filterStatus !== 'all' || filterType !== 'all' || searchTo) && (
                <Button
                  variant="ghost" size="icon"
                  onClick={() => { setFilterStatus('all'); setFilterType('all'); setSearchTo('') }}
                  title="مسح الفلترة"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !canViewAll ? (
            <div className="py-12 text-center">
              <AlertCircle className="h-12 w-12 mx-auto mb-3 text-amber-500" />
              <p className="text-muted-foreground">
                يمكنك إرسال الرسائل ولكن عرض السجل الكامل للمدير فقط
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center">
              <MessageSquare className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                {filterStatus !== 'all' || filterType !== 'all' || searchTo
                  ? 'لا توجد رسائل مطابقة للفلترة'
                  : 'لا توجد رسائل بعد'}
              </p>
              {canSend && !searchTo && filterStatus === 'all' && filterType === 'all' && (
                <Button onClick={() => setDialogOpen(true)}>
                  <Send className="ml-2 h-4 w-4" /> أرسل أول رسالة
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">المستلم</TableHead>
                    <TableHead className="text-right">النص</TableHead>
                    <TableHead className="text-right hidden md:table-cell">النوع</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    <TableHead className="text-right hidden lg:table-cell">المزود</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">التكلفة</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(l => {
                    const status = STATUS_INFO[l.status] || { label: l.status, variant: 'secondary' as const, icon: null }
                    return (
                      <TableRow
                        key={l.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setViewTarget(l)}
                      >
                        <TableCell dir="ltr" className="text-right font-mono text-sm">
                          {l.to}
                        </TableCell>
                        <TableCell>
                          <p className="text-sm line-clamp-1 max-w-[250px]">{l.message}</p>
                          {l.error && (
                            <p className="text-xs text-destructive line-clamp-1 max-w-[250px] mt-0.5">
                              {l.error}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Badge variant="outline" className="text-xs">
                            {TYPE_LABELS[l.type] || l.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={status.variant} className={`gap-1 ${status.className || ''}`}>
                            {status.icon}
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-xs text-muted-foreground">
                          {l.provider || '—'}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-center text-sm">
                          {l.cost !== null ? formatCurrency(l.cost) : '—'}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-center text-xs text-muted-foreground whitespace-nowrap">
                          {formatDateTime(l.createdAt)}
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

      <SendSmsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchData}
      />

      <SmsDetailsDialog
        log={viewTarget}
        onOpenChange={(v) => !v && setViewTarget(null)}
      />
    </div>
  )
}

function SendSmsDialog({
  open, onOpenChange, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [to, setTo] = useState('')
  const [message, setMessage] = useState('')
  const [type, setType] = useState('general')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setTo('')
      setMessage('')
      setType('general')
    }
  }, [open])

  const charCount = message.length
  const maxChars = 160
  const segments = Math.ceil(charCount / maxChars) || 1

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!to.trim()) {
      toast.error('رقم الهاتف مطلوب')
      return
    }
    if (to.trim().length < 6) {
      toast.error('رقم الهاتف غير صالح')
      return
    }
    if (!message.trim()) {
      toast.error('نص الرسالة مطلوب')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: to.trim(),
          message: message.trim(),
          type,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إرسال الرسالة')
        return
      }
      toast.success(
        json.simulated
          ? 'تم تسجيل الرسالة في وضع المحاكاة'
          : 'تم إرسال الرسالة بنجاح'
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في إرسال الرسالة')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" />
            إرسال رسالة SMS
          </DialogTitle>
          <DialogDescription>
            أرسل رسالة نصية قصيرة لرقم محدد
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="to">رقم الهاتف *</Label>
            <Input
              id="to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="+249XXXXXXXXX"
              required
              dir="ltr"
              className="text-right font-mono"
            />
            <p className="text-xs text-muted-foreground">
              أدخل الرقم بصيغة دولية مع رمز البلد
            </p>
          </div>

          <div className="space-y-2">
            <Label>نوع الرسالة</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="اختر النوع" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">نص الرسالة *</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="اكتب نص الرسالة هنا..."
              rows={4}
              maxLength={500}
              required
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{charCount} حرف</span>
              <span>{segments} رسالة ({maxChars} حرف لكل رسالة)</span>
            </div>
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>
              إذا كان المزود "none" أو SMS معطّل، تُسجّل الرسالة في وضع المحاكاة بدون إرسال فعلي. اضبط الإعدادات من تبويب الإعدادات.
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="ml-2 h-4 w-4" />
              )}
              إرسال
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function SmsDetailsDialog({
  log, onOpenChange,
}: {
  log: SmsLog | null
  onOpenChange: (v: boolean) => void
}) {
  if (!log) return null

  const status = STATUS_INFO[log.status] || { label: log.status, variant: 'secondary' as const, icon: null }

  return (
    <Dialog open={!!log} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            تفاصيل الرسالة
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-lg border p-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">المستلم:</span>
              <span className="font-mono font-medium" dir="ltr">{log.to}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">النوع:</span>
              <span className="font-medium">{TYPE_LABELS[log.type] || log.type}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">الحالة:</span>
              <Badge variant={status.variant} className={`gap-1 ${status.className || ''}`}>
                {status.icon}
                {status.label}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">المزود:</span>
              <span className="font-medium">{log.provider || '—'}</span>
            </div>
            {log.cost !== null && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">التكلفة:</span>
                <span className="font-medium">{formatCurrency(log.cost)}</span>
              </div>
            )}
            {log.reference && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">المرجع:</span>
                <span className="font-medium">{log.reference}</span>
              </div>
            )}
            {log.messageId && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">معرف المزود:</span>
                <span className="font-mono text-xs">{log.messageId}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">الإنشاء:</span>
              <span className="font-medium text-xs">{formatDateTime(log.createdAt)}</span>
            </div>
            {log.sentAt && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">الإرسال:</span>
                <span className="font-medium text-xs">{formatDateTime(log.sentAt)}</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <span className="text-sm text-muted-foreground">نص الرسالة:</span>
            <div className="rounded-lg border bg-muted/30 p-3 text-sm whitespace-pre-wrap">
              {log.message}
            </div>
          </div>

          {log.error && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <div className="flex items-center gap-2 text-destructive font-medium mb-1">
                <XCircle className="h-4 w-4" />
                <span>رسالة الخطأ:</span>
              </div>
              <p className="text-xs text-destructive">{log.error}</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
