'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, Ticket, Percent, Coins, RefreshCw,
  Pencil, Trash2, Power, Copy, Check, AlertTriangle,
  CalendarClock, Users, TrendingUp, Ban,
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Tabs, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDate } from '@/lib/format'
import type { AppUser } from './app'

type Coupon = {
  id: string
  code: string
  description: string | null
  discountType: string // percentage, fixed
  discountValue: number
  maxDiscount: number | null
  minOrder: number | null
  usageLimit: number | null
  usedCount: number
  perCustomerLimit: number | null
  validFrom: string
  validUntil: string | null
  isActive: boolean
  createdAt: string
  _count?: { redemptions: number }
}

type FilterKey = 'all' | 'active' | 'expired' | 'exhausted'

function couponStatus(c: Coupon): { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string } {
  const now = new Date()
  if (!c.isActive) return { label: 'معطّل', variant: 'secondary' }
  if (c.validUntil && new Date(c.validUntil) < now) {
    return { label: 'منتهي', variant: 'destructive' }
  }
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit) {
    return { label: 'مستنفد', variant: 'destructive' }
  }
  return { label: 'نشط', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white' }
}

function matchesFilter(c: Coupon, f: FilterKey): boolean {
  const status = couponStatus(c)
  if (f === 'all') return true
  if (f === 'active') return status.label === 'نشط'
  if (f === 'expired') return status.label === 'منتهي'
  if (f === 'exhausted') return status.label === 'مستنفد'
  return true
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export default function Coupons({ user }: { user: AppUser }) {
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterKey>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Coupon | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/coupons')
      if (!res.ok) {
        if (res.status === 403) {
          setCoupons([])
          return
        }
        throw new Error()
      }
      const json = await res.json()
      setCoupons(json.coupons || [])
    } catch {
      toast.error('تعذر جلب الكوبونات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = coupons.filter(c => matchesFilter(c, filter))

  const toggleActive = async (c: Coupon) => {
    try {
      const res = await apiFetch('/api/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: c.id, isActive: !c.isActive }),
      })
      if (!res.ok) throw new Error()
      toast.success(c.isActive ? 'تم تعطيل الكوبون' : 'تم تفعيل الكوبون')
      fetchData()
    } catch {
      toast.error('فشل في تحديث الحالة')
    }
  }

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      toast.success('تم نسخ الكود')
      setTimeout(() => setCopiedCode(null), 1500)
    } catch {
      toast.error('تعذر النسخ')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/coupons?id=${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json()
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف الكوبون')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  // إحصائيات سريعة
  const activeCount = coupons.filter(c => couponStatus(c).label === 'نشط').length
  const expiredCount = coupons.filter(c => couponStatus(c).label === 'منتهي').length
  const exhaustedCount = coupons.filter(c => couponStatus(c).label === 'مستنفد').length
  const totalRedemptions = coupons.reduce((s, c) => s + (c.usedCount || 0), 0)

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الكوبونات</h2>
          <p className="text-muted-foreground text-sm">
            {canManage
              ? 'إدارة كوبونات الخصم - إنشاء وتعديل وحذف'
              : 'عرض كوبونات الخصم المتاحة'}
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
            <Plus className="ml-2 h-5 w-5" /> كوبون جديد
          </Button>
        )}
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <Ticket className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">كوبونات نشطة</p>
            <p className="text-lg font-bold">{activeCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <TrendingUp className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الاستخدامات</p>
            <p className="text-lg font-bold">{totalRedemptions}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 text-destructive flex items-center justify-center mb-1">
              <CalendarClock className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">منتهية الصلاحية</p>
            <p className="text-lg font-bold">{expiredCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <Ban className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">مستنفدة</p>
            <p className="text-lg font-bold">{exhaustedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الكوبونات */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Ticket className="h-5 w-5 text-primary" />
              قائمة الكوبونات
            </CardTitle>
            <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
              <TabsList className="h-9 overflow-x-auto">
                <TabsTrigger value="all" className="text-xs">الكل</TabsTrigger>
                <TabsTrigger value="active" className="text-xs">النشطة</TabsTrigger>
                <TabsTrigger value="expired" className="text-xs">المنتهية</TabsTrigger>
                <TabsTrigger value="exhausted" className="text-xs">المستنفدة</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !canManage ? (
            <div className="py-12 text-center">
              <AlertTriangle className="h-12 w-12 mx-auto mb-3 text-amber-500" />
              <p className="text-muted-foreground">
                ليس لديك صلاحية لعرض الكوبونات
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Ticket className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                {filter === 'all' ? 'لا توجد كوبونات بعد' : 'لا توجد كوبونات في هذه الفئة'}
              </p>
              {filter === 'all' && (
                <Button onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
                  <Plus className="ml-2 h-4 w-4" /> أنشئ أول كوبون
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الكود</TableHead>
                    <TableHead className="text-right hidden md:table-cell">الوصف</TableHead>
                    <TableHead className="text-right">الخصم</TableHead>
                    <TableHead className="text-center">الاستخدامات</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">الانتهاء</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    {canManage && <TableHead className="text-center">إجراءات</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(c => {
                    const status = couponStatus(c)
                    const usagePct = c.usageLimit
                      ? Math.min(100, (c.usedCount / c.usageLimit) * 100)
                      : 0
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-sm font-bold bg-muted px-2 py-1 rounded">
                              {c.code}
                            </code>
                            <button
                              onClick={() => copyCode(c.code)}
                              className="text-muted-foreground hover:text-primary transition-colors"
                              title="نسخ الكود"
                            >
                              {copiedCode === c.code ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell max-w-[200px] truncate text-sm text-muted-foreground">
                          {c.description || '—'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {c.discountType === 'percentage' ? (
                              <Percent className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <Coins className="h-3.5 w-3.5 text-primary" />
                            )}
                            <span className="font-semibold text-sm">
                              {c.discountType === 'percentage'
                                ? `${c.discountValue}%`
                                : formatCurrency(c.discountValue)}
                            </span>
                          </div>
                          {c.maxDiscount && c.discountType === 'percentage' && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              حد أقصى: {formatCurrency(c.maxDiscount)}
                            </p>
                          )}
                          {c.minOrder && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              أدنى طلب: {formatCurrency(c.minOrder)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className="text-sm font-semibold">
                              {c.usedCount}
                              {c.usageLimit !== null && (
                                <span className="text-muted-foreground font-normal"> / {c.usageLimit}</span>
                              )}
                            </span>
                            {c.usageLimit !== null && usagePct > 0 && (
                              <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${usagePct >= 100 ? 'bg-destructive' : 'bg-primary'}`}
                                  style={{ width: `${usagePct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-center text-sm text-muted-foreground">
                          {c.validUntil ? formatDate(c.validUntil) : '—'}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={status.variant} className={status.className}>
                            {status.label}
                          </Badge>
                        </TableCell>
                        {canManage && (
                          <TableCell>
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => { setEditTarget(c); setDialogOpen(true) }}
                                title="تعديل"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => toggleActive(c)}
                                title={c.isActive ? 'تعطيل' : 'تفعيل'}
                                className={c.isActive ? 'text-amber-600' : 'text-emerald-600'}
                              >
                                <Power className="h-4 w-4" />
                              </Button>
                              {user.role === 'admin' && (
                                <Button
                                  size="sm" variant="ghost"
                                  onClick={() => setDeleteTarget(c)}
                                  title="حذف"
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <CouponDialog
        open={dialogOpen}
        onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditTarget(null) }}
        onSuccess={fetchData}
        editTarget={editTarget}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الكوبون</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف الكوبون <code className="font-mono font-bold">{deleteTarget?.code}</code>؟
              سيتم حذف كل سجلات الاستخدام المرتبطة به. لا يمكن التراجع.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              نعم، حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function CouponDialog({
  open, onOpenChange, onSuccess, editTarget,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
  editTarget: Coupon | null
}) {
  const isEdit = !!editTarget
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage')
  const [discountValue, setDiscountValue] = useState('')
  const [maxDiscount, setMaxDiscount] = useState('')
  const [minOrder, setMinOrder] = useState('')
  const [usageLimit, setUsageLimit] = useState('')
  const [perCustomerLimit, setPerCustomerLimit] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      if (editTarget) {
        setCode(editTarget.code)
        setDescription(editTarget.description || '')
        setDiscountType(editTarget.discountType as 'percentage' | 'fixed')
        setDiscountValue(String(editTarget.discountValue))
        setMaxDiscount(editTarget.maxDiscount ? String(editTarget.maxDiscount) : '')
        setMinOrder(editTarget.minOrder ? String(editTarget.minOrder) : '')
        setUsageLimit(editTarget.usageLimit !== null ? String(editTarget.usageLimit) : '')
        setPerCustomerLimit(editTarget.perCustomerLimit !== null ? String(editTarget.perCustomerLimit) : '')
        setValidUntil(editTarget.validUntil ? editTarget.validUntil.slice(0, 10) : '')
      } else {
        setCode(generateCode())
        setDescription('')
        setDiscountType('percentage')
        setDiscountValue('')
        setMaxDiscount('')
        setMinOrder('')
        setUsageLimit('')
        setPerCustomerLimit('')
        setValidUntil('')
      }
    }
  }, [open, editTarget])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      toast.error('كود الكوبون مطلوب')
      return
    }
    if (!discountValue || parseFloat(discountValue) <= 0) {
      toast.error('قيمة الخصم يجب أن تكون أكبر من صفر')
      return
    }
    if (discountType === 'percentage' && parseFloat(discountValue) > 100) {
      toast.error('النسبة المئوية يجب ألا تتجاوز 100%')
      return
    }

    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        code: code.trim().toUpperCase(),
        description: description.trim() || undefined,
        discountType,
        discountValue: parseFloat(discountValue),
        maxDiscount: maxDiscount ? parseFloat(maxDiscount) : undefined,
        minOrder: minOrder ? parseFloat(minOrder) : undefined,
        usageLimit: usageLimit ? parseInt(usageLimit) : undefined,
        perCustomerLimit: perCustomerLimit ? parseInt(perCustomerLimit) : undefined,
        validUntil: validUntil ? new Date(validUntil + 'T23:59:59').toISOString() : undefined,
      }

      let res: Response
      if (isEdit) {
        res = await apiFetch('/api/coupons', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editTarget.id, ...body }),
        })
      } else {
        res = await apiFetch('/api/coupons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      }
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في الحفظ')
        return
      }
      toast.success(isEdit ? 'تم تعديل الكوبون' : 'تم إنشاء الكوبون')
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في الحفظ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-primary" />
            {isEdit ? 'تعديل الكوبون' : 'إنشاء كوبون جديد'}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? `تعديل الكوبون ${editTarget?.code}` : 'أنشئ كوبون خصم جديد للاستخدام في الفواتير'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* كود الكوبون */}
          <div className="space-y-2">
            <Label htmlFor="code">كود الكوبون *</Label>
            <div className="flex gap-2">
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="SUMMER20"
                className="font-mono font-semibold uppercase"
                required
                disabled={isEdit}
              />
              {!isEdit && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setCode(generateCode())}
                  title="توليد كود عشوائي"
                >
                  <RefreshCw className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              حروف لاتينية وأرقام فقط - سيتم تحويله لأحرف كبيرة
            </p>
          </div>

          {/* الوصف */}
          <div className="space-y-2">
            <Label htmlFor="description">الوصف</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: خصم الصيف 20% على كل الأطباق"
              rows={2}
            />
          </div>

          {/* نوع الخصم */}
          <div className="space-y-2">
            <Label>نوع الخصم *</Label>
            <RadioGroup
              value={discountType}
              onValueChange={(v) => setDiscountType(v as 'percentage' | 'fixed')}
              className="grid grid-cols-2 gap-3"
            >
              <Label
                htmlFor="type-percentage"
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  discountType === 'percentage' ? 'border-primary bg-primary/5' : 'border-input'
                }`}
              >
                <RadioGroupItem value="percentage" id="type-percentage" className="mt-0.5" />
                <div>
                  <div className="flex items-center gap-1.5 font-medium text-sm">
                    <Percent className="h-4 w-4 text-primary" /> نسبة مئوية
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    خصم بنسبة % من إجمالي الفاتورة
                  </p>
                </div>
              </Label>
              <Label
                htmlFor="type-fixed"
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  discountType === 'fixed' ? 'border-primary bg-primary/5' : 'border-input'
                }`}
              >
                <RadioGroupItem value="fixed" id="type-fixed" className="mt-0.5" />
                <div>
                  <div className="flex items-center gap-1.5 font-medium text-sm">
                    <Coins className="h-4 w-4 text-primary" /> مبلغ ثابت
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    خصم بمبلغ ثابت بالجنيه
                  </p>
                </div>
              </Label>
            </RadioGroup>
          </div>

          {/* قيمة الخصم + أقصى خصم */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="discountValue">
                قيمة الخصم {discountType === 'percentage' ? '(%)' : '(ج.س)'} *
              </Label>
              <Input
                id="discountValue"
                type="number"
                step="0.01"
                min="0"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percentage' ? '20' : '5000'}
                required
              />
            </div>
            {discountType === 'percentage' && (
              <div className="space-y-2">
                <Label htmlFor="maxDiscount">أقصى خصم (ج.س)</Label>
                <Input
                  id="maxDiscount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  placeholder="10000"
                />
                <p className="text-xs text-muted-foreground">
                  الحد الأقصى لقيمة الخصم (اتركه فارغاً = بلا حد)
                </p>
              </div>
            )}
          </div>

          {/* الحد الأدنى للطلب + حد الاستخدام لكل زبون */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="minOrder">الحد الأدنى للطلب (ج.س)</Label>
              <Input
                id="minOrder"
                type="number"
                step="0.01"
                min="0"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="perCustomerLimit">حد الاستخدام لكل زبون</Label>
              <Input
                id="perCustomerLimit"
                type="number"
                min="0"
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                placeholder="1"
              />
              <p className="text-xs text-muted-foreground">
                عدد المرات القصوى لكل زبون (فارغ = بلا حد)
              </p>
            </div>
          </div>

          {/* عدد الاستخدام الإجمالي + تاريخ الانتهاء */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="usageLimit">عدد الاستخدام الإجمالي</Label>
              <Input
                id="usageLimit"
                type="number"
                min="0"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="100"
              />
              <p className="text-xs text-muted-foreground">
                إجمالي المرات المسموحة (فارغ = بلا حد)
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="validUntil">تاريخ انتهاء الصلاحية</Label>
              <Input
                id="validUntil"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                يبقى الكوبون صالحاً حتى هذا التاريخ
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'حفظ التعديلات' : 'إنشاء الكوبون'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
