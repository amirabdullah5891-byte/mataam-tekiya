'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Loader2, Star, Search, Phone, Crown, Award, Gem, User,
  TrendingUp, TrendingDown, Plus, Minus, Pencil, History,
  Users, Coins, Gift, Sparkles, Receipt,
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
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  RadioGroup, RadioGroupItem,
} from '@/components/ui/radio-group'
import { toast } from 'sonner'
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format'
import type { AppUser } from './app'

const POINT_VALUE = 10 // 10 ج.س لكل نقطة

type LoyaltyHistory = {
  id: string
  points: number
  type: string // earn, redeem, adjust
  balanceBefore: number
  balanceAfter: number
  description: string | null
  createdAt: string
  invoice: { invoiceNumber: string } | null
}

type CustomerDetails = {
  id: string
  name: string | null
  phone: string
  loyaltyPoints: number
  pointsValue: number
  tier: string
  totalSpent: number
  totalOrders: number
}

type TopCustomer = {
  id: string
  name: string | null
  phone: string
  loyaltyPoints: number
  totalSpent: number
  customerTier: string
}

type LoyaltyStats = {
  totalCustomers: number
  totalPointsIssued: number
  totalPointsRedeemed: number
  activePoints: number
}

const TIER_META: Record<string, {
  label: string
  icon: React.ReactNode
  badge: string
  ring: string
  text: string
}> = {
  platinum: {
    label: 'بلاتيني',
    icon: <Gem className="h-4 w-4" />,
    badge: 'bg-gradient-to-l from-slate-600 to-slate-400 text-white',
    ring: 'ring-slate-400',
    text: 'text-slate-600',
  },
  gold: {
    label: 'ذهبي',
    icon: <Crown className="h-4 w-4" />,
    badge: 'bg-gradient-to-l from-amber-600 to-yellow-400 text-white',
    ring: 'ring-amber-400',
    text: 'text-amber-600',
  },
  silver: {
    label: 'فضي',
    icon: <Award className="h-4 w-4" />,
    badge: 'bg-gradient-to-l from-gray-500 to-gray-300 text-white',
    ring: 'ring-gray-400',
    text: 'text-gray-600',
  },
  regular: {
    label: 'عادي',
    icon: <User className="h-4 w-4" />,
    badge: 'bg-muted text-foreground',
    ring: 'ring-border',
    text: 'text-muted-foreground',
  },
}

const typeMeta: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
  earn: { label: 'كسب', className: 'text-emerald-600 bg-emerald-500/10', icon: <Plus className="h-3 w-3" /> },
  redeem: { label: 'استبدال', className: 'text-destructive bg-red-500/10', icon: <Minus className="h-3 w-3" /> },
  adjust: { label: 'تسوية', className: 'text-amber-600 bg-amber-500/10', icon: <Pencil className="h-3 w-3" /> },
}

export default function Loyalty({ user }: { user: AppUser }) {
  const isManager = user.role === 'admin' || user.role === 'manager'

  const [stats, setStats] = useState<LoyaltyStats | null>(null)
  const [topCustomers, setTopCustomers] = useState<TopCustomer[]>([])
  const [loadingStats, setLoadingStats] = useState(true)

  const [phone, setPhone] = useState('')
  const [searching, setSearching] = useState(false)
  const [customer, setCustomer] = useState<CustomerDetails | null>(null)
  const [history, setHistory] = useState<LoyaltyHistory[]>([])
  const [loadingCustomer, setLoadingCustomer] = useState(false)

  const [adjustOpen, setAdjustOpen] = useState(false)

  const fetchStats = useCallback(async () => {
    if (!isManager) {
      setLoadingStats(false)
      return
    }
    setLoadingStats(true)
    try {
      const res = await apiFetch('/api/loyalty')
      if (!res.ok) {
        if (res.status === 403) return
        throw new Error()
      }
      const json = await res.json()
      setStats(json.stats || null)
      setTopCustomers(json.topCustomers || [])
    } catch {
      toast.error('تعذر جلب إحصائيات الولاء')
    } finally {
      setLoadingStats(false)
    }
  }, [isManager])

  useEffect(() => { fetchStats() }, [fetchStats])

  const searchCustomer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = phone.trim()
    if (!trimmed) {
      toast.error('أدخل رقم الهاتف')
      return
    }
    setSearching(true)
    setLoadingCustomer(true)
    try {
      const res = await apiFetch(`/api/loyalty?phone=${encodeURIComponent(trimmed)}`)
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'الزبون غير موجود')
        setCustomer(null)
        setHistory([])
        return
      }
      setCustomer(json.customer)
      setHistory(json.history || [])
    } catch {
      toast.error('تعذر البحث')
    } finally {
      setSearching(false)
      setLoadingCustomer(false)
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">نقاط الولاء</h2>
          <p className="text-muted-foreground text-sm">
            {isManager
              ? 'إدارة نظام نقاط الولاء - إحصائيات وبحث وتعديل النقاط'
              : 'البحث عن زبون وعرض رصيد نقاطه'}
          </p>
        </div>
        <Badge variant="outline" className="text-sm gap-1 py-1.5 px-3">
          <Sparkles className="h-4 w-4 text-primary" />
          كل نقطة = {formatCurrency(POINT_VALUE)}
        </Badge>
      </div>

      {/* الإحصائيات العامة - للمدير فقط */}
      {isManager && (
        <>
          {loadingStats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map(i => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <div className="h-20 flex items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : stats ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card>
                <CardContent className="p-4">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
                    <Users className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-muted-foreground">إجمالي الزبائن</p>
                  <p className="text-lg font-bold">{formatNumber(stats.totalCustomers)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-muted-foreground">النقاط المُصدَرة</p>
                  <p className="text-lg font-bold">{formatNumber(stats.totalPointsIssued)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="w-9 h-9 rounded-lg bg-red-500/10 text-destructive flex items-center justify-center mb-1">
                    <TrendingDown className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-muted-foreground">النقاط المُستبدَلة</p>
                  <p className="text-lg font-bold">{formatNumber(stats.totalPointsRedeemed)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
                    <Gift className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-muted-foreground">النقاط النشطة</p>
                  <p className="text-lg font-bold">{formatNumber(stats.activePoints)}</p>
                  <p className="text-xs text-muted-foreground">
                    ≈ {formatCurrency(stats.activePoints * POINT_VALUE)}
                  </p>
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* أعلى 10 زبائن */}
          {topCustomers.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Crown className="h-5 w-5 text-amber-500" />
                  أعلى 10 زبائن بالنقاط
                </CardTitle>
                <CardDescription>
                  الزبائن الأكثر نقاطاً في نظام الولاء
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="max-h-[400px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-center w-12">#</TableHead>
                        <TableHead className="text-right">الزبون</TableHead>
                        <TableHead className="text-right hidden sm:table-cell">الهاتف</TableHead>
                        <TableHead className="text-center">النقاط</TableHead>
                        <TableHead className="text-right hidden md:table-cell">إجمالي الإنفاق</TableHead>
                        <TableHead className="text-center">الفئة</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topCustomers.map((c, idx) => {
                        const tier = TIER_META[c.customerTier] || TIER_META.regular
                        const isTop3 = idx < 3
                        return (
                          <TableRow key={c.id}>
                            <TableCell className="text-center">
                              <span
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-bold text-sm ${
                                  isTop3
                                    ? 'bg-amber-500/15 text-amber-600'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </TableCell>
                            <TableCell className="font-medium text-sm">
                              <button
                                className="hover:text-primary transition-colors text-right"
                                onClick={() => { setPhone(c.phone); searchCustomer() }}
                              >
                                {c.name || c.phone}
                              </button>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell text-sm text-muted-foreground font-mono" dir="ltr">
                              {c.phone}
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="font-bold text-primary">{formatNumber(c.loyaltyPoints)}</span>
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                              {formatCurrency(c.totalSpent)}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge className={`${tier.badge} gap-1`}>
                                {tier.icon}
                                {tier.label}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* البحث عن زبون */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            البحث عن زبون
          </CardTitle>
          <CardDescription>
            ابحث عن زبون برقم الهاتف لعرض رصيد نقاطه وسجلها
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={searchCustomer} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Phone className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="رقم الهاتف (مثال: 0912345678)"
                className="pr-9 font-mono"
                dir="ltr"
              />
            </div>
            <Button type="submit" disabled={searching}>
              {searching ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              ) : (
                <Search className="ml-2 h-4 w-4" />
              )}
              بحث
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* تفاصيل الزبون */}
      {loadingCustomer ? (
        <Card>
          <CardContent className="py-12">
            <div className="flex justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </CardContent>
        </Card>
      ) : customer ? (
        <CustomerDetailsCard
          customer={customer}
          history={history}
          isManager={isManager}
          onAdjust={() => setAdjustOpen(true)}
          onRefresh={() => searchCustomer()}
        />
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Star className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
            <p className="text-muted-foreground">
              ابحث عن زبون لعرض تفاصيل نقاط الولاء
            </p>
          </CardContent>
        </Card>
      )}

      {/* تعديل النقاط - للمدير فقط */}
      {customer && isManager && (
        <AdjustPointsDialog
          open={adjustOpen}
          onOpenChange={setAdjustOpen}
          customer={customer}
          onSuccess={searchCustomer}
        />
      )}
    </div>
  )
}

function CustomerDetailsCard({
  customer, history, isManager, onAdjust, onRefresh,
}: {
  customer: CustomerDetails
  history: LoyaltyHistory[]
  isManager: boolean
  onAdjust: () => void
  onRefresh: () => void
}) {
  const tier = TIER_META[customer.tier] || TIER_META.regular
  return (
    <Card className={`ring-2 ${tier.ring} ring-offset-2 ring-offset-background`}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-14 h-14 rounded-2xl ${tier.badge} flex items-center justify-center text-2xl shadow-md`}>
              {tier.icon}
            </div>
            <div>
              <CardTitle className="text-xl flex items-center gap-2 flex-wrap">
                {customer.name || 'زبون غير مسجل'}
                <Badge className={`${tier.badge} gap-1`}>
                  {tier.icon}
                  {tier.label}
                </Badge>
              </CardTitle>
              <CardDescription className="font-mono" dir="ltr">
                {customer.phone}
              </CardDescription>
            </div>
          </div>
          {isManager && (
            <Button onClick={onAdjust}>
              <Pencil className="ml-2 h-4 w-4" /> تعديل النقاط
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* بطاقات الرصيد */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border bg-primary/5 p-4">
            <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
              <Star className="h-3 w-3" /> رصيد النقاط
            </p>
            <p className="text-2xl font-bold text-primary">{formatNumber(customer.loyaltyPoints)}</p>
          </div>
          <div className="rounded-lg border bg-emerald-500/5 p-4">
            <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
              <Coins className="h-3 w-3" /> قيمة النقاط
            </p>
            <p className="text-2xl font-bold text-emerald-600">{formatCurrency(customer.pointsValue)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> إجمالي الإنفاق
            </p>
            <p className="text-xl font-bold">{formatCurrency(customer.totalSpent)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
              <Receipt className="h-3 w-3" /> عدد الطلبات
            </p>
            <p className="text-xl font-bold">{formatNumber(customer.totalOrders)}</p>
          </div>
        </div>

        {/* سجل النقاط */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              سجل النقاط ({formatNumber(history.length)} حركة)
            </h3>
            <Button variant="ghost" size="sm" onClick={onRefresh}>
              <Search className="ml-2 h-3.5 w-3.5" /> تحديث
            </Button>
          </div>
          {history.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground border rounded-lg">
              لا يوجد سجل للنقاط بعد
            </div>
          ) : (
            <ScrollArea className="max-h-96 border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">النوع</TableHead>
                    <TableHead className="text-center">النقاط</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">الرصيد بعد</TableHead>
                    <TableHead className="text-right hidden md:table-cell">الوصف</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map(h => {
                    const meta = typeMeta[h.type] || typeMeta.adjust
                    const isPositive = h.points > 0
                    return (
                      <TableRow key={h.id}>
                        <TableCell>
                          <Badge variant="outline" className={`${meta.className} gap-1`}>
                            {meta.icon}
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center font-semibold">
                          <span className={isPositive ? 'text-emerald-600' : 'text-destructive'}>
                            {isPositive ? '+' : ''}{formatNumber(h.points)}
                          </span>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-center text-sm text-muted-foreground">
                          {formatNumber(h.balanceAfter)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-[200px] truncate">
                          {h.description || (h.invoice ? `فاتورة ${h.invoice.invoiceNumber}` : '—')}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(h.createdAt)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function AdjustPointsDialog({
  open, onOpenChange, customer, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  customer: CustomerDetails
  onSuccess: () => void
}) {
  const [mode, setMode] = useState<'add' | 'subtract'>('add')
  const [points, setPoints] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setMode('add')
      setPoints('')
      setDescription('')
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const pts = parseInt(points)
    if (isNaN(pts) || pts <= 0) {
      toast.error('أدخل عدد نقاط صحيح')
      return
    }
    const signedPoints = mode === 'add' ? pts : -pts

    if (mode === 'subtract' && pts > customer.loyaltyPoints) {
      toast.error('الرصيد غير كافٍ للخصم')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/loyalty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customer.id,
          points: signedPoints,
          type: 'adjust',
          description: description.trim() || (mode === 'add' ? 'إضافة نقاط يدوية' : 'خصم نقاط يدوي'),
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في تعديل النقاط')
        return
      }
      toast.success(
        mode === 'add'
          ? `تم إضافة ${pts} نقطة`
          : `تم خصم ${pts} نقطة`
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في تعديل النقاط')
    } finally {
      setSaving(false)
    }
  }

  const newBalance = mode === 'add'
    ? customer.loyaltyPoints + (parseInt(points) || 0)
    : customer.loyaltyPoints - (parseInt(points) || 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5 text-primary" />
            تعديل نقاط الزبون
          </DialogTitle>
          <DialogDescription>
            {customer.name || customer.phone} - الرصيد الحالي: {formatNumber(customer.loyaltyPoints)} نقطة
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <RadioGroup
            value={mode}
            onValueChange={(v) => setMode(v as 'add' | 'subtract')}
            className="grid grid-cols-2 gap-3"
          >
            <Label
              htmlFor="mode-add"
              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                mode === 'add' ? 'border-emerald-500 bg-emerald-500/5' : 'border-input'
              }`}
            >
              <RadioGroupItem value="add" id="mode-add" />
              <div className="flex items-center gap-1.5 font-medium text-sm">
                <Plus className="h-4 w-4 text-emerald-600" /> إضافة نقاط
              </div>
            </Label>
            <Label
              htmlFor="mode-subtract"
              className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                mode === 'subtract' ? 'border-red-500 bg-red-500/5' : 'border-input'
              }`}
            >
              <RadioGroupItem value="subtract" id="mode-subtract" />
              <div className="flex items-center gap-1.5 font-medium text-sm">
                <Minus className="h-4 w-4 text-destructive" /> خصم نقاط
              </div>
            </Label>
          </RadioGroup>

          <div className="space-y-2">
            <Label htmlFor="points">عدد النقاط *</Label>
            <Input
              id="points"
              type="number"
              min="1"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              placeholder="10"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="adjDescription">الوصف / السبب</Label>
            <Textarea
              id="adjDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={mode === 'add' ? 'مثال: نقاط ترضية لزبون' : 'مثال: نقاط مُستبدلة بالخطأ'}
              rows={2}
            />
          </div>

          {/* معاينة الرصيد */}
          <div className="rounded-lg border bg-muted/30 p-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">الرصيد بعد العملية:</span>
            <span className={`text-lg font-bold ${newBalance < 0 ? 'text-destructive' : 'text-primary'}`}>
              {formatNumber(newBalance)} نقطة
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              disabled={saving || newBalance < 0}
              variant={mode === 'add' ? 'default' : 'destructive'}
            >
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {mode === 'add' ? 'إضافة النقاط' : 'خصم النقاط'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
