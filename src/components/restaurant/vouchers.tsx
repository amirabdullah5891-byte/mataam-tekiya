'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, FileText, TrendingUp, TrendingDown, Wallet,
  Eye, Trash2, Search, X,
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
import {
  Tabs, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDateTime, paymentMethodLabel } from '@/lib/format'
import type { AppUser } from './app'

type Voucher = {
  id: string
  voucherNumber: string
  type: string // receipt | payment
  partyType: string
  partyId: string | null
  partyName: string
  partyPhone: string | null
  amount: number
  method: string
  reference: string | null
  category: string | null
  description: string | null
  date: string
  user?: { id: string; name: string } | null
  invoice?: { id: string; invoiceNumber: string } | null
}

type FilterTab = 'all' | 'receipt' | 'payment'

const partyTypeLabel: Record<string, string> = {
  customer: 'زبون',
  supplier: 'مورد',
  employee: 'موظف',
  other: 'آخر',
}

const categoryLabel: Record<string, string> = {
  salary: 'راتب',
  rent: 'إيجار',
  utility: 'مرافق',
  purchase: 'شراء',
  sale: 'بيع',
  refund: 'استرجاع',
  other: 'أخرى',
}

export default function Vouchers({ user }: { user: AppUser }) {
  const [vouchers, setVouchers] = useState<Voucher[]>([])
  const [summary, setSummary] = useState({ total: 0, receiptsTotal: 0, paymentsTotal: 0 })
  const [loading, setLoading] = useState(true)
  const [filterTab, setFilterTab] = useState<FilterTab>('all')
  const [partyTypeFilter, setPartyTypeFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewTarget, setViewTarget] = useState<Voucher | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Voucher | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterTab !== 'all') params.set('type', filterTab)
      if (partyTypeFilter !== 'all') params.set('partyType', partyTypeFilter)
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)
      params.set('limit', '200')

      const res = await apiFetch(`/api/vouchers?${params.toString()}`)
      const json = await res.json()
      setVouchers(json.vouchers || [])
      setSummary(json.summary || { total: 0, receiptsTotal: 0, paymentsTotal: 0 })
    } catch {
      toast.error('تعذر جلب السندات')
    } finally {
      setLoading(false)
    }
  }, [filterTab, partyTypeFilter, fromDate, toDate])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = vouchers.filter(v => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      v.voucherNumber.toLowerCase().includes(q) ||
      v.partyName.toLowerCase().includes(q) ||
      (v.partyPhone || '').includes(q)
    )
  })

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/vouchers?id=${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json()
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف السند')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  const balance = summary.receiptsTotal - summary.paymentsTotal

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">السندات المالية</h2>
          <p className="text-muted-foreground text-sm">
            سندات القبض والصرف - إدارة الحركات المالية اليدوية
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => setDialogOpen(true)}>
            <Plus className="ml-2 h-5 w-5" /> سند جديد
          </Button>
        )}
      </div>

      {/* إحصائيات */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <TrendingUp className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي القبض</p>
            <p className="text-lg font-bold text-emerald-600">{formatCurrency(summary.receiptsTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 text-destructive flex items-center justify-center mb-1">
              <TrendingDown className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الصرف</p>
            <p className="text-lg font-bold text-destructive">{formatCurrency(summary.paymentsTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <Wallet className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">الرصيد (قبض - صرف)</p>
            <p className={`text-lg font-bold ${balance >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
              {formatCurrency(balance)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* فلترة */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            قائمة السندات
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={filterTab} onValueChange={(v) => setFilterTab(v as FilterTab)}>
              <TabsList className="h-9">
                <TabsTrigger value="all" className="text-xs">الكل</TabsTrigger>
                <TabsTrigger value="receipt" className="text-xs">سندات القبض</TabsTrigger>
                <TabsTrigger value="payment" className="text-xs">سندات الصرف</TabsTrigger>
              </TabsList>
            </Tabs>

            <Select value={partyTypeFilter} onValueChange={setPartyTypeFilter}>
              <SelectTrigger className="w-[140px] h-9"><SelectValue placeholder="الطرف" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الأطراف</SelectItem>
                <SelectItem value="customer">زبون</SelectItem>
                <SelectItem value="supplier">مورد</SelectItem>
                <SelectItem value="employee">موظف</SelectItem>
                <SelectItem value="other">آخر</SelectItem>
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-[150px] h-9"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-[150px] h-9"
            />

            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث برقم السند أو الاسم..."
                className="pr-9 h-9"
              />
            </div>

            {(fromDate || toDate || partyTypeFilter !== 'all' || search) && (
              <Button
                variant="ghost" size="sm"
                onClick={() => { setFromDate(''); setToDate(''); setPartyTypeFilter('all'); setSearch('') }}
              >
                <X className="h-4 w-4 ml-1" /> إلغاء الفلترة
              </Button>
            )}
          </div>

          <div className="border rounded-lg">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center">
                <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                <p className="text-muted-foreground">لا توجد سندات مطابقة</p>
              </div>
            ) : (
              <ScrollArea className="max-h-[600px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-right">رقم السند</TableHead>
                      <TableHead className="text-right">النوع</TableHead>
                      <TableHead className="text-right">الطرف</TableHead>
                      <TableHead className="text-right">المبلغ</TableHead>
                      <TableHead className="text-right hidden sm:table-cell">الطريقة</TableHead>
                      <TableHead className="text-right hidden md:table-cell">التاريخ</TableHead>
                      <TableHead className="text-center">إجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(v => (
                      <TableRow key={v.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {v.voucherNumber}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={v.type === 'receipt'
                              ? 'text-emerald-600 border-emerald-600/30'
                              : 'text-destructive border-destructive/30'}
                          >
                            {v.type === 'receipt' ? 'قبض' : 'صرف'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          <div className="font-medium">{v.partyName}</div>
                          <div className="text-xs text-muted-foreground">
                            {partyTypeLabel[v.partyType] || v.partyType}
                          </div>
                        </TableCell>
                        <TableCell className={`font-semibold text-sm ${v.type === 'receipt' ? 'text-emerald-600' : 'text-destructive'}`}>
                          {v.type === 'receipt' ? '+' : '-'}{formatCurrency(v.amount)}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-xs">
                          {paymentMethodLabel(v.method) || v.method}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                          {formatDateTime(v.date)}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => setViewTarget(v)}
                              title="عرض"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {canManage && (
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => setDeleteTarget(v)}
                                title="حذف"
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </div>
        </CardContent>
      </Card>

      <VoucherDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchData}
      />

      <ViewVoucherDialog
        voucher={viewTarget}
        open={!!viewTarget}
        onOpenChange={(v) => !v && setViewTarget(null)}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف السند</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف السند <code className="font-mono font-bold">{deleteTarget?.voucherNumber}</code>؟
              لا يمكن التراجع.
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

// ===================== Dialog إنشاء سند =====================
function VoucherDialog({
  open, onOpenChange, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [type, setType] = useState<'receipt' | 'payment'>('receipt')
  const [partyType, setPartyType] = useState('customer')
  const [partyName, setPartyName] = useState('')
  const [partyPhone, setPartyPhone] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setType('receipt')
      setPartyType('customer')
      setPartyName(''); setPartyPhone('')
      setAmount(''); setMethod('cash')
      setCategory(''); setDescription('')
    }
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!partyName.trim()) {
      toast.error('اسم الطرف مطلوب')
      return
    }
    const amt = Number(amount)
    if (!amt || amt <= 0) {
      toast.error('المبلغ يجب أن يكون أكبر من صفر')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          partyType,
          partyName: partyName.trim(),
          partyPhone: partyPhone.trim() || undefined,
          amount: amt,
          method,
          category: category || undefined,
          description: description.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إنشاء السند')
        return
      }
      toast.success('تم إنشاء السند بنجاح')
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
      <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            إنشاء سند مالي
          </DialogTitle>
          <DialogDescription>
            سند قبض (دخول نقد) أو سند صرف (خروج نقد)
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* نوع السند */}
          <div className="space-y-2">
            <Label>نوع السند *</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('receipt')}
                className={`p-3 rounded-lg border text-right transition-colors ${
                  type === 'receipt' ? 'border-emerald-600 bg-emerald-500/5' : 'border-input'
                }`}
              >
                <TrendingUp className="h-5 w-5 text-emerald-600 mb-1" />
                <p className="font-semibold text-sm">سند قبض</p>
                <p className="text-xs text-muted-foreground">دخول نقدية</p>
              </button>
              <button
                type="button"
                onClick={() => setType('payment')}
                className={`p-3 rounded-lg border text-right transition-colors ${
                  type === 'payment' ? 'border-destructive bg-red-500/5' : 'border-input'
                }`}
              >
                <TrendingDown className="h-5 w-5 text-destructive mb-1" />
                <p className="font-semibold text-sm">سند صرف</p>
                <p className="text-xs text-muted-foreground">خروج نقدية</p>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="partyType">نوع الطرف *</Label>
              <Select value={partyType} onValueChange={setPartyType}>
                <SelectTrigger id="partyType"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="customer">زبون</SelectItem>
                  <SelectItem value="supplier">مورد</SelectItem>
                  <SelectItem value="employee">موظف</SelectItem>
                  <SelectItem value="other">آخر</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="partyName">اسم الطرف *</Label>
              <Input id="partyName" value={partyName} onChange={(e) => setPartyName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="partyPhone">هاتف الطرف</Label>
              <Input id="partyPhone" value={partyPhone} onChange={(e) => setPartyPhone(e.target.value)} placeholder="09xx..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">المبلغ (ج.س) *</Label>
              <Input id="amount" type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="method">طريقة الدفع</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger id="method"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">نقداً</SelectItem>
                  <SelectItem value="bank">تحويل بنكي</SelectItem>
                  <SelectItem value="wallet">محفظة</SelectItem>
                  <SelectItem value="cheque">شيك</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">التصنيف</Label>
              <Select value={category || 'none'} onValueChange={(v) => setCategory(v === 'none' ? '' : v)}>
                <SelectTrigger id="category"><SelectValue placeholder="بدون" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون تصنيف</SelectItem>
                  <SelectItem value="salary">راتب</SelectItem>
                  <SelectItem value="rent">إيجار</SelectItem>
                  <SelectItem value="utility">مرافق</SelectItem>
                  <SelectItem value="purchase">شراء</SelectItem>
                  <SelectItem value="sale">بيع</SelectItem>
                  <SelectItem value="refund">استرجاع</SelectItem>
                  <SelectItem value="other">أخرى</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">الوصف/البيان</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="تفاصيل السند..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إلغاء</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              حفظ السند
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ===================== Dialog عرض السند =====================
function ViewVoucherDialog({
  voucher, open, onOpenChange,
}: {
  voucher: Voucher | null
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  if (!voucher) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            تفاصيل السند
          </DialogTitle>
          <DialogDescription>
            <code className="font-mono font-semibold">{voucher.voucherNumber}</code>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-muted/30">
            <div>
              <p className="text-xs text-muted-foreground">النوع</p>
              <Badge
                variant="outline"
                className={voucher.type === 'receipt'
                  ? 'text-emerald-600 border-emerald-600/30'
                  : 'text-destructive border-destructive/30'}
              >
                {voucher.type === 'receipt' ? 'قبض' : 'صرف'}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">المبلغ</p>
              <p className={`text-lg font-bold ${voucher.type === 'receipt' ? 'text-emerald-600' : 'text-destructive'}`}>
                {formatCurrency(voucher.amount)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">الطرف</p>
              <p className="font-medium text-sm">{voucher.partyName}</p>
              <p className="text-xs text-muted-foreground">{partyTypeLabel[voucher.partyType] || voucher.partyType}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">الهاتف</p>
              <p className="text-sm">{voucher.partyPhone || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">طريقة الدفع</p>
              <p className="text-sm">{paymentMethodLabel(voucher.method) || voucher.method}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">التصنيف</p>
              <p className="text-sm">{voucher.category ? (categoryLabel[voucher.category] || voucher.category) : '—'}</p>
            </div>
            <div className="col-span-2">
              <p className="text-xs text-muted-foreground">التاريخ</p>
              <p className="text-sm">{formatDateTime(voucher.date)}</p>
            </div>
            {voucher.description && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">الوصف</p>
                <p className="text-sm">{voucher.description}</p>
              </div>
            )}
            {voucher.reference && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">المرجع</p>
                <p className="text-sm font-mono">{voucher.reference}</p>
              </div>
            )}
            {voucher.user && (
              <div className="col-span-2">
                <p className="text-xs text-muted-foreground">المستخدم</p>
                <p className="text-sm">{voucher.user.name}</p>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>إغلاق</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
