'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, FileText, Pencil, Trash2, ChevronDown, ChevronLeft,
  Sprout, Wallet, TrendingUp, TrendingDown, Search, Eye,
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
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { toast } from 'sonner'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type Account = {
  id: string
  code: string
  name: string
  type: string
  subtype: string | null
  balance: number
  parentId: string | null
  parent: { id: string; code: string; name: string } | null
  isActive: boolean
  description: string | null
  children?: Account[]
}

type FlatAccount = {
  id: string
  code: string
  name: string
  type: string
  subtype: string | null
  balance: number
  parentId: string | null
  parent: { id: string; code: string; name: string } | null
  isActive: boolean
  description: string | null
}

const TYPE_LABELS: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  asset: { label: 'أصول', color: 'text-emerald-600 bg-emerald-500/10', icon: <TrendingUp className="h-4 w-4" /> },
  liability: { label: 'خصوم', color: 'text-red-600 bg-red-500/10', icon: <TrendingDown className="h-4 w-4" /> },
  equity: { label: 'حقوق ملكية', color: 'text-primary bg-primary/10', icon: <Wallet className="h-4 w-4" /> },
  revenue: { label: 'إيرادات', color: 'text-emerald-600 bg-emerald-500/10', icon: <TrendingUp className="h-4 w-4" /> },
  expense: { label: 'مصروفات', color: 'text-amber-600 bg-amber-500/10', icon: <TrendingDown className="h-4 w-4" /> },
}

const SUBTYPE_OPTIONS: Record<string, { value: string; label: string }[]> = {
  asset: [
    { value: 'current_assets', label: 'أصول متداولة' },
    { value: 'fixed_assets', label: 'أصول ثابتة' },
    { value: 'other_assets', label: 'أصول أخرى' },
  ],
  liability: [
    { value: 'current_liabilities', label: 'خصوم متداولة' },
    { value: 'long_term_liabilities', label: 'خصوم طويلة الأجل' },
  ],
  equity: [
    { value: 'capital', label: 'رأس المال' },
    { value: 'retained_earnings', label: 'أرباح محتجزة' },
  ],
  revenue: [
    { value: 'sales', label: 'مبيعات' },
    { value: 'other_income', label: 'إيرادات أخرى' },
  ],
  expense: [
    { value: 'salaries', label: 'رواتب' },
    { value: 'rent', label: 'إيجار' },
    { value: 'utilities', label: 'مرافق' },
    { value: 'purchases', label: 'مشتريات' },
    { value: 'other_expenses', label: 'مصروفات أخرى' },
  ],
}

export default function Accounts({ user }: { user: AppUser }) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [flatAccounts, setFlatAccounts] = useState<FlatAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<FlatAccount | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<FlatAccount | null>(null)
  const [entriesTarget, setEntriesTarget] = useState<FlatAccount | null>(null)
  const [seeding, setSeeding] = useState(false)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/accounts')
      if (!res.ok) {
        if (res.status === 403) {
          setAccounts([])
          return
        }
        throw new Error()
      }
      const json = await res.json()
      setAccounts(json.accounts || [])
    } catch {
      toast.error('تعذر جلب الحسابات')
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchFlat = useCallback(async () => {
    try {
      const res = await apiFetch('/api/accounts?flat=true')
      if (res.ok) {
        const json = await res.json()
        setFlatAccounts(json.accounts || [])
      }
    } catch {
      // تجاهل
    }
  }, [])

  useEffect(() => {
    fetchData()
    fetchFlat()
  }, [fetchData, fetchFlat])

  const handleSeed = async () => {
    setSeeding(true)
    try {
      const res = await apiFetch('/api/accounts?action=seed', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في زرع دليل الحسابات')
        return
      }
      toast.success(json.message || 'تم زرع دليل الحسابات')
      fetchData()
      fetchFlat()
    } catch {
      toast.error('فشل في زرع دليل الحسابات')
    } finally {
      setSeeding(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/accounts?id=${deleteTarget.id}`, { method: 'DELETE' })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف الحساب')
      setDeleteTarget(null)
      fetchData()
      fetchFlat()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الحسابات المالية</h2>
          <p className="text-muted-foreground text-sm">
            {canManage ? 'إدارة دليل الحسابات والشجرة المحاسبية' : 'عرض دليل الحسابات'}
          </p>
        </div>
        <div className="flex gap-2">
          {canManage && accounts.length === 0 && (
            <Button variant="outline" onClick={handleSeed} disabled={seeding}>
              {seeding ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Sprout className="ml-2 h-4 w-4" />}
              زرع دليل الحسابات الافتراضي
            </Button>
          )}
          {canManage && (
            <Button onClick={() => { setEditTarget(null); setDialogOpen(true) }}>
              <Plus className="ml-2 h-4 w-4" /> إضافة حساب
            </Button>
          )}
        </div>
      </div>

      {/* العرض الشجري */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              شجرة الحسابات
            </CardTitle>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالكود أو الاسم..."
                className="pr-9 w-56"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-2">لا توجد حسابات بعد</p>
              {canManage && (
                <p className="text-xs text-muted-foreground mb-4">
                  ابدأ بزرع دليل الحسابات الافتراضي أو أضف حسابات يدوياً
                </p>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <div className="p-3 space-y-1">
                {accounts
                  .filter(a => matchesSearch(a, search))
                  .map(account => (
                    <AccountNode
                      key={account.id}
                      account={account}
                      search={search}
                      canManage={canManage}
                      isAdmin={user.role === 'admin'}
                      onEdit={(a) => { setEditTarget(a); setDialogOpen(true) }}
                      onDelete={(a) => setDeleteTarget(a)}
                      onShowEntries={(a) => setEntriesTarget(a)}
                    />
                  ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <AccountDialog
        open={dialogOpen}
        onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditTarget(null) }}
        onSuccess={() => { fetchData(); fetchFlat() }}
        editTarget={editTarget}
        flatAccounts={flatAccounts}
      />

      <EntriesDialog
        account={entriesTarget}
        onOpenChange={(v) => !v && setEntriesTarget(null)}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الحساب</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف الحساب <code className="font-mono font-bold">{deleteTarget?.code}</code> - {deleteTarget?.name}؟
              لا يمكن حذف الحسابات التي لها حسابات فرعية أو قيود محاسبية.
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

function matchesSearch(account: Account, search: string): boolean {
  if (!search) return true
  const q = search.toLowerCase()
  const selfMatch =
    account.code.toLowerCase().includes(q) ||
    account.name.toLowerCase().includes(q)
  if (selfMatch) return true
  // أبناء
  if (account.children) {
    return account.children.some(c => matchesSearch(c, search))
  }
  return false
}

function AccountNode({
  account, search, canManage, isAdmin, onEdit, onDelete, onShowEntries, depth = 0,
}: {
  account: Account
  search: string
  canManage: boolean
  isAdmin: boolean
  onEdit: (a: FlatAccount) => void
  onDelete: (a: FlatAccount) => void
  onShowEntries: (a: FlatAccount) => void
  depth?: number
}) {
  const [expanded, setExpanded] = useState(true)
  const hasChildren = account.children && account.children.length > 0
  const typeInfo = TYPE_LABELS[account.type] || { label: account.type, color: 'text-muted-foreground bg-muted', icon: <FileText className="h-4 w-4" /> }

  const toFlat = (a: Account): FlatAccount => ({
    id: a.id, code: a.code, name: a.name, type: a.type, subtype: a.subtype,
    balance: a.balance, parentId: a.parentId, parent: a.parent,
    isActive: a.isActive, description: a.description,
  })

  return (
    <div>
      <div
        className="flex items-center gap-2 py-2 px-2 rounded-lg hover:bg-muted/50 transition-colors group"
        style={{ paddingRight: `${depth * 20 + 8}px` }}
      >
        {hasChildren ? (
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-muted-foreground hover:text-foreground flex-shrink-0"
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        ) : (
          <div className="w-4 flex-shrink-0" />
        )}
        <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${typeInfo.color}`}>
          {typeInfo.icon}
        </div>
        <code className="font-mono text-xs font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded flex-shrink-0">
          {account.code}
        </code>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-sm truncate">{account.name}</span>
            {!account.isActive && (
              <Badge variant="secondary" className="text-xs">معطّل</Badge>
            )}
            {account.subtype && (
              <Badge variant="outline" className="text-xs">
                {SUBTYPE_OPTIONS[account.type]?.find(s => s.value === account.subtype)?.label || account.subtype}
              </Badge>
            )}
          </div>
          {account.description && (
            <p className="text-xs text-muted-foreground line-clamp-1">{account.description}</p>
          )}
        </div>
        <div className="text-left flex-shrink-0">
          <p className="text-sm font-semibold">
            {formatCurrency(account.balance)}
          </p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="sm" variant="ghost"
            onClick={() => onShowEntries(toFlat(account))}
            title="عرض القيود"
            className="h-8 w-8 p-0"
          >
            <Eye className="h-4 w-4" />
          </Button>
          {canManage && (
            <Button
              size="sm" variant="ghost"
              onClick={() => onEdit(toFlat(account))}
              title="تعديل"
              className="h-8 w-8 p-0"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          {isAdmin && (
            <Button
              size="sm" variant="ghost"
              onClick={() => onDelete(toFlat(account))}
              title="حذف"
              className="h-8 w-8 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      {hasChildren && expanded && (
        <div>
          {account.children!.filter(c => matchesSearch(c, search)).map(child => (
            <AccountNode
              key={child.id}
              account={child}
              search={search}
              canManage={canManage}
              isAdmin={isAdmin}
              onEdit={onEdit}
              onDelete={onDelete}
              onShowEntries={onShowEntries}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function AccountDialog({
  open, onOpenChange, onSuccess, editTarget, flatAccounts,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
  editTarget: FlatAccount | null
  flatAccounts: FlatAccount[]
}) {
  const isEdit = !!editTarget
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [type, setType] = useState('asset')
  const [subtype, setSubtype] = useState('')
  const [parentId, setParentId] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      if (editTarget) {
        setCode(editTarget.code)
        setName(editTarget.name)
        setType(editTarget.type)
        setSubtype(editTarget.subtype || '')
        setParentId(editTarget.parentId || '')
        setDescription(editTarget.description || '')
      } else {
        setCode('')
        setName('')
        setType('asset')
        setSubtype('')
        setParentId('')
        setDescription('')
      }
    }
  }, [open, editTarget])

  // فلترة الحسابات الأب الممكنة (نفس النوع، وليس الحساب نفسه)
  const possibleParents = flatAccounts.filter(a => {
    if (a.type !== type) return false
    if (editTarget && a.id === editTarget.id) return false
    return true
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) {
      toast.error('كود الحساب مطلوب')
      return
    }
    if (!name.trim()) {
      toast.error('اسم الحساب مطلوب')
      return
    }

    setSaving(true)
    try {
      const body = {
        code: code.trim(),
        name: name.trim(),
        type,
        subtype: subtype || undefined,
        parentId: parentId || undefined,
        description: description.trim() || undefined,
      }

      let res: Response
      if (isEdit) {
        res = await apiFetch('/api/accounts', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editTarget.id, ...body }),
        })
      } else {
        res = await apiFetch('/api/accounts', {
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
      toast.success(isEdit ? 'تم تعديل الحساب' : 'تم إنشاء الحساب')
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
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {isEdit ? 'تعديل الحساب' : 'إضافة حساب جديد'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? `تعديل الحساب ${editTarget?.code} - ${editTarget?.name}`
              : 'أضف حساباً جديداً لدليل الحسابات'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* الكود + الاسم */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code">كود الحساب *</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="1000"
                className="font-mono"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">اسم الحساب *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="النقدية"
                required
              />
            </div>
          </div>

          {/* النوع + النوع الفرعي */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>النوع *</Label>
              <Select
                value={type}
                onValueChange={(v) => { setType(v); setSubtype('') }}
                disabled={isEdit}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="اختر النوع" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {isEdit && (
                <p className="text-xs text-muted-foreground">لا يمكن تغيير النوع بعد الإنشاء</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>النوع الفرعي</Label>
              <Select value={subtype} onValueChange={setSubtype}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="بدون" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">بدون</SelectItem>
                  {(SUBTYPE_OPTIONS[type] || []).map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* الحساب الأب */}
          <div className="space-y-2">
            <Label>الحساب الأب</Label>
            <Select value={parentId} onValueChange={setParentId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="حساب رئيسي (بدون أب)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">حساب رئيسي (بدون أب)</SelectItem>
                {possibleParents.map(a => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.code} - {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              يجب أن يكون النوع مطابقاً لنوع الأب
            </p>
          </div>

          {/* الوصف */}
          <div className="space-y-2">
            <Label htmlFor="description">الوصف</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="وصف مختصر للحساب"
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'حفظ التعديلات' : 'إنشاء الحساب'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EntriesDialog({
  account, onOpenChange,
}: {
  account: FlatAccount | null
  onOpenChange: (v: boolean) => void
}) {
  const [entries, setEntries] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const accountId = account?.id

  const fetchEntries = useCallback(async (id: string) => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/journal?accountId=${id}&limit=20`)
      if (res.ok) {
        const json = await res.json()
        setEntries(json.entries || [])
      } else {
        setEntries([])
      }
    } catch {
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (accountId) {
      fetchEntries(accountId)
    }
  }, [accountId, fetchEntries])

  if (!account) return null

  return (
    <Dialog open={!!account} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            قيود الحساب
          </DialogTitle>
          <DialogDescription>
            <code className="font-mono font-bold">{account.code}</code> - {account.name}
            <span className="mx-2">•</span>
            الرصيد الحالي: <span className="font-bold">{formatCurrency(account.balance)}</span>
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : entries.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <FileText className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">لا توجد قيود محاسبية لهذا الحساب</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[60vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">رقم القيد</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">التاريخ</TableHead>
                  <TableHead className="text-right">الوصف</TableHead>
                  <TableHead className="text-center">مدين</TableHead>
                  <TableHead className="text-center">دائن</TableHead>
                  <TableHead className="text-center">الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((e: any) => {
                  const line = (e.lines || []).find((l: any) => l.accountId === account.id)
                  return (
                    <TableRow key={e.id}>
                      <TableCell>
                        <code className="font-mono text-xs font-bold bg-muted px-1.5 py-0.5 rounded">
                          {e.entryNumber}
                        </code>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                        {formatDate(e.date)}
                      </TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate">
                        {e.description}
                      </TableCell>
                      <TableCell className="text-center text-sm font-medium text-emerald-600">
                        {line?.debit ? formatCurrency(line.debit) : '—'}
                      </TableCell>
                      <TableCell className="text-center text-sm font-medium text-red-600">
                        {line?.credit ? formatCurrency(line.credit) : '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={e.status === 'posted' ? 'default' : 'secondary'}
                          className={
                            e.status === 'posted'
                              ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                              : e.status === 'reversed'
                                ? 'bg-red-600 hover:bg-red-600 text-white'
                                : ''
                          }
                        >
                          {e.status === 'posted' ? 'مرحّل' : e.status === 'reversed' ? 'معكوس' : e.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  )
}
