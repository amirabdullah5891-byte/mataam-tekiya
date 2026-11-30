'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, Boxes, TrendingDown, Wallet, Pencil, Trash2,
  AlertTriangle, CalendarClock, MapPin, User, Search,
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDate } from '@/lib/format'
import type { AppUser } from './app'

type Asset = {
  id: string
  assetCode: string
  name: string
  category: string
  description: string | null
  purchaseCost: number
  currentValue: number
  salvageValue: number
  depreciationMethod: string
  usefulYears: number
  annualDepreciation: number
  accumulatedDepreciation: number
  purchaseDate: string
  location: string | null
  assignedTo: string | null
  status: string
  notes: string | null
  createdBy: { id: string; name: string } | null
  _count?: { depreciationHistory: number }
}

const CATEGORY_LABELS: Record<string, string> = {
  equipment: 'معدات',
  furniture: 'أثاث',
  vehicle: 'مركبة',
  property: 'عقار',
  electronics: 'إلكترونيات',
  other: 'أخرى',
}

const STATUS_LABELS: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = {
  active: { label: 'نشط', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white' },
  maintenance: { label: 'صيانة', variant: 'secondary', className: 'bg-amber-500 hover:bg-amber-500 text-white' },
  disposed: { label: 'متخلص منه', variant: 'destructive' },
  sold: { label: 'مباع', variant: 'outline' },
}

export default function Assets({ user }: { user: AppUser }) {
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Asset | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Asset | null>(null)
  const [depreciateTarget, setDepreciateTarget] = useState<Asset | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterCategory !== 'all') params.set('category', filterCategory)
      if (filterStatus !== 'all') params.set('status', filterStatus)
      const res = await apiFetch(`/api/assets?${params.toString()}`)
      if (!res.ok) {
        if (res.status === 403) {
          setAssets([])
          return
        }
        throw new Error()
      }
      const json = await res.json()
      setAssets(json.assets || [])
    } catch {
      toast.error('تعذر جلب الأصول')
    } finally {
      setLoading(false)
    }
  }, [filterCategory, filterStatus])

  useEffect(() => { fetchData() }, [fetchData])

  const filtered = assets.filter(a => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      a.name.toLowerCase().includes(q) ||
      a.assetCode.toLowerCase().includes(q) ||
      (a.location || '').toLowerCase().includes(q) ||
      (a.assignedTo || '').toLowerCase().includes(q)
    )
  })

  const totalCost = assets.reduce((s, a) => s + a.purchaseCost, 0)
  const totalCurrent = assets.reduce((s, a) => s + a.currentValue, 0)
  const totalDepreciation = assets.reduce((s, a) => s + a.accumulatedDepreciation, 0)

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/assets?id=${deleteTarget.id}`, { method: 'DELETE' })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف الأصل')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الأصول الثابتة</h2>
          <p className="text-muted-foreground text-sm">
            {canManage ? 'إدارة الأصول الثابتة والإهلاك السنوي' : 'عرض الأصول الثابتة'}
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
            <Plus className="ml-2 h-5 w-5" /> إضافة أصل
          </Button>
        )}
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <Boxes className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الأصول</p>
            <p className="text-lg font-bold">{assets.length}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              بتكلفة {formatCurrency(totalCost)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <Wallet className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">القيمة الحالية</p>
            <p className="text-lg font-bold">{formatCurrency(totalCurrent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <TrendingDown className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الإهلاك المتراكم</p>
            <p className="text-lg font-bold">{formatCurrency(totalDepreciation)}</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الأصول */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Boxes className="h-5 w-5 text-primary" />
              قائمة الأصول
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث..."
                  className="pr-9 w-40 sm:w-56"
                />
              </div>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="الفئة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الفئات</SelectItem>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="الحالة" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الحالات</SelectItem>
                  <SelectItem value="active">نشط</SelectItem>
                  <SelectItem value="maintenance">صيانة</SelectItem>
                  <SelectItem value="disposed">متخلص منه</SelectItem>
                  <SelectItem value="sold">مباع</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center">
              <Boxes className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                {search || filterCategory !== 'all' || filterStatus !== 'all'
                  ? 'لا توجد أصول مطابقة'
                  : 'لا توجد أصول بعد'}
              </p>
              {canManage && !search && filterCategory === 'all' && filterStatus === 'all' && (
                <Button onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
                  <Plus className="ml-2 h-4 w-4" /> أضف أول أصل
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الكود</TableHead>
                    <TableHead className="text-right">الاسم</TableHead>
                    <TableHead className="text-right hidden md:table-cell">الفئة</TableHead>
                    <TableHead className="text-right">تكلفة الشراء</TableHead>
                    <TableHead className="text-right">القيمة الحالية</TableHead>
                    <TableHead className="text-right hidden lg:table-cell">الإهلاك المتراكم</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">الشراء</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    {canManage && <TableHead className="text-center">إجراءات</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(a => {
                    const status = STATUS_LABELS[a.status] || { label: a.status, variant: 'secondary' as const }
                    return (
                      <TableRow key={a.id}>
                        <TableCell>
                          <code className="font-mono text-xs font-bold bg-muted px-2 py-1 rounded">
                            {a.assetCode}
                          </code>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">{a.name}</div>
                          {a.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1 max-w-[200px]">
                              {a.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                            {a.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" /> {a.location}
                              </span>
                            )}
                            {a.assignedTo && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" /> {a.assignedTo}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <Badge variant="outline" className="text-xs">
                            {CATEGORY_LABELS[a.category] || a.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm font-medium">
                          {formatCurrency(a.purchaseCost)}
                        </TableCell>
                        <TableCell className="text-sm font-medium text-emerald-600">
                          {formatCurrency(a.currentValue)}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm text-amber-600">
                          {formatCurrency(a.accumulatedDepreciation)}
                          {a.annualDepreciation > 0 && (
                            <p className="text-xs text-muted-foreground">
                              سنوي: {formatCurrency(a.annualDepreciation)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-center text-xs text-muted-foreground">
                          {formatDate(a.purchaseDate)}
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
                                onClick={() => setDepreciateTarget(a)}
                                title="تسجيل إهلاك سنوي"
                                className="text-amber-600"
                                disabled={a.status !== 'active' || a.currentValue <= a.salvageValue}
                              >
                                <CalendarClock className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => { setEditTarget(a); setDialogOpen(true) }}
                                title="تعديل"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              {user.role === 'admin' && (
                                <Button
                                  size="sm" variant="ghost"
                                  onClick={() => setDeleteTarget(a)}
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

      <AssetDialog
        open={dialogOpen}
        onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditTarget(null) }}
        onSuccess={fetchData}
        editTarget={editTarget}
      />

      <DepreciateDialog
        asset={depreciateTarget}
        onOpenChange={(v) => !v && setDepreciateTarget(null)}
        onSuccess={fetchData}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الأصل</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف الأصل <code className="font-mono font-bold">{deleteTarget?.assetCode}</code> - {deleteTarget?.name}؟
              سيتم حذف كل سجلات الإهلاك المرتبطة به. لا يمكن التراجع.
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

function AssetDialog({
  open, onOpenChange, onSuccess, editTarget,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
  editTarget: Asset | null
}) {
  const isEdit = !!editTarget
  const [name, setName] = useState('')
  const [category, setCategory] = useState('equipment')
  const [description, setDescription] = useState('')
  const [purchaseCost, setPurchaseCost] = useState('')
  const [salvageValue, setSalvageValue] = useState('')
  const [usefulYears, setUsefulYears] = useState('')
  const [purchaseDate, setPurchaseDate] = useState('')
  const [location, setLocation] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      if (editTarget) {
        setName(editTarget.name)
        setCategory(editTarget.category)
        setDescription(editTarget.description || '')
        setPurchaseCost(String(editTarget.purchaseCost))
        setSalvageValue(String(editTarget.salvageValue))
        setUsefulYears(String(editTarget.usefulYears))
        setPurchaseDate(editTarget.purchaseDate.slice(0, 10))
        setLocation(editTarget.location || '')
        setAssignedTo(editTarget.assignedTo || '')
        setNotes(editTarget.notes || '')
      } else {
        setName('')
        setCategory('equipment')
        setDescription('')
        setPurchaseCost('')
        setSalvageValue('0')
        setUsefulYears('')
        setPurchaseDate(new Date().toISOString().slice(0, 10))
        setLocation('')
        setAssignedTo('')
        setNotes('')
      }
    }
  }, [open, editTarget])

  // حساب الإهلاك السنوي تلقائياً
  const cost = parseFloat(purchaseCost) || 0
  const salvage = parseFloat(salvageValue) || 0
  const years = parseInt(usefulYears) || 0
  const annualDep = years > 0 ? (cost - salvage) / years : 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.error('اسم الأصل مطلوب')
      return
    }
    if (!purchaseCost || cost <= 0) {
      toast.error('تكلفة الشراء يجب أن تكون أكبر من صفر')
      return
    }
    if (!years || years <= 0) {
      toast.error('العمر الإنتاجي يجب أن يكون أكبر من صفر')
      return
    }
    if (salvage > cost) {
      toast.error('القيمة المتبقية لا يمكن أن تتجاوز تكلفة الشراء')
      return
    }
    if (!purchaseDate) {
      toast.error('تاريخ الشراء مطلوب')
      return
    }

    setSaving(true)
    try {
      const body = {
        name: name.trim(),
        category,
        description: description.trim() || undefined,
        purchaseCost: cost,
        salvageValue: salvage,
        usefulYears: years,
        purchaseDate,
        location: location.trim() || undefined,
        assignedTo: assignedTo.trim() || undefined,
        notes: notes.trim() || undefined,
      }

      let res: Response
      if (isEdit) {
        res = await apiFetch('/api/assets', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editTarget.id, ...body }),
        })
      } else {
        res = await apiFetch('/api/assets', {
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
      toast.success(isEdit ? 'تم تعديل الأصل' : 'تم إنشاء الأصل')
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
            <Boxes className="h-5 w-5 text-primary" />
            {isEdit ? 'تعديل الأصل' : 'إضافة أصل جديد'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `تعديل الأصل ${editTarget?.assetCode} - ${editTarget?.name}`
              : 'أضف أصلاً ثابتاً جديداً مع حساب الإهلاك السنوي تلقائياً'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* الاسم + الفئة */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">اسم الأصل *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: ثلاجة عرض الأطعمة"
                required
              />
            </div>
            <div className="space-y-2">
              <Label>الفئة *</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="اختر الفئة" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* الوصف */}
          <div className="space-y-2">
            <Label htmlFor="description">الوصف</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر للأصل ومواصفاته"
              rows={2}
            />
          </div>

          {/* تكلفة الشراء + القيمة المتبقية */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="purchaseCost">تكلفة الشراء (ج.س) *</Label>
              <Input
                id="purchaseCost"
                type="number"
                step="0.01"
                min="0"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="50000"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salvageValue">القيمة المتبقية (ج.س)</Label>
              <Input
                id="salvageValue"
                type="number"
                step="0.01"
                min="0"
                value={salvageValue}
                onChange={(e) => setSalvageValue(e.target.value)}
                placeholder="0"
              />
              <p className="text-xs text-muted-foreground">
                القيمة المتوقعة في نهاية العمر الإنتاجي
              </p>
            </div>
          </div>

          {/* العمر الإنتاجي + تاريخ الشراء */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="usefulYears">العمر الإنتاجي (سنوات) *</Label>
              <Input
                id="usefulYears"
                type="number"
                min="1"
                value={usefulYears}
                onChange={(e) => setUsefulYears(e.target.value)}
                placeholder="5"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchaseDate">تاريخ الشراء *</Label>
              <Input
                id="purchaseDate"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* الإهلاك السنوي المحسوب */}
          {annualDep > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="flex items-center gap-2 text-sm">
                <TrendingDown className="h-4 w-4 text-amber-600" />
                <span className="font-medium">الإهلاك السنوي المحسوب:</span>
                <span className="font-bold text-amber-600">
                  {formatCurrency(annualDep)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                = (التكلفة - القيمة المتبقية) ÷ العمر الإنتاجي
              </p>
            </div>
          )}

          {/* الموقع + المسؤول */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="location">الموقع</Label>
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="مثال: المطبخ - الرف العلوي"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="assignedTo">المسؤول عن الأصل</Label>
              <Input
                id="assignedTo"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder="اسم الموظف المسؤول"
              />
            </div>
          </div>

          {/* ملاحظات */}
          <div className="space-y-2">
            <Label htmlFor="notes">ملاحظات</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات إضافية"
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'حفظ التعديلات' : 'إضافة الأصل'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DepreciateDialog({
  asset, onOpenChange, onSuccess,
}: {
  asset: Asset | null
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [year, setYear] = useState(new Date().getFullYear().toString())
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (asset) {
      setYear(new Date().getFullYear().toString())
      setAmount(String(asset.annualDepreciation))
      setNotes('')
    }
  }, [asset])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!asset) return
    if (!year || parseInt(year) <= 0) {
      toast.error('السنة غير صالحة')
      return
    }
    if (!amount || parseFloat(amount) <= 0) {
      toast.error('مبلغ الإهلاك يجب أن يكون أكبر من صفر')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/assets?action=depreciate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: asset.id,
          action: 'depreciate',
          year: parseInt(year),
          amount: parseFloat(amount),
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في تسجيل الإهلاك')
        return
      }
      toast.success(`تم تسجيل إهلاك سنة ${year}`)
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في تسجيل الإهلاك')
    } finally {
      setSaving(false)
    }
  }

  if (!asset) return null

  return (
    <Dialog open={!!asset} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-amber-600" />
            تسجيل إهلاك سنوي
          </DialogTitle>
          <DialogDescription>
            <code className="font-mono font-bold">{asset.assetCode}</code> - {asset.name}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* معلومات الأصل */}
          <div className="rounded-lg border bg-muted/30 p-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">تكلفة الشراء:</span>
              <span className="font-medium">{formatCurrency(asset.purchaseCost)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">القيمة الحالية:</span>
              <span className="font-medium text-emerald-600">{formatCurrency(asset.currentValue)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">الإهلاك المتراكم:</span>
              <span className="font-medium text-amber-600">{formatCurrency(asset.accumulatedDepreciation)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">القيمة المتبقية:</span>
              <span className="font-medium">{formatCurrency(asset.salvageValue)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="year">السنة المالية *</Label>
              <Input
                id="year"
                type="number"
                min="2000"
                max="2100"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">مبلغ الإهلاك (ج.س) *</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="depNotes">ملاحظات</Label>
            <Textarea
              id="depNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ملاحظات اختيارية"
              rows={2}
            />
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>
              سيتم خصم مبلغ الإهلاك من القيمة الحالية وإضافته للإهلاك المتراكم. لا يمكن تسجيل إهلاك لنفس السنة مرتين.
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              تسجيل الإهلاك
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
