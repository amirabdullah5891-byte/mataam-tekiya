'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, Receipt, Trash2, Search, RotateCcw, X,
  CheckCircle2, AlertCircle, Eye,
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
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type JournalLine = {
  id: string
  accountId: string
  account: { id: string; code: string; name: string; type: string }
  debit: number
  credit: number
  description: string | null
}

type JournalEntry = {
  id: string
  entryNumber: string
  date: string
  description: string
  reference: string | null
  totalDebit: number
  totalCredit: number
  status: string
  isReversed: boolean
  createdBy: { id: string; name: string } | null
  lines: JournalLine[]
}

type FlatAccount = {
  id: string
  code: string
  name: string
  type: string
}

export default function Journal({ user }: { user: AppUser }) {
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [accounts, setAccounts] = useState<FlatAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')
  const [filterAccountId, setFilterAccountId] = useState('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewTarget, setViewTarget] = useState<JournalEntry | null>(null)
  const [reverseTarget, setReverseTarget] = useState<JournalEntry | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filterFrom) params.set('from', filterFrom)
      if (filterTo) params.set('to', filterTo)
      if (filterAccountId && filterAccountId !== 'all') params.set('accountId', filterAccountId)
      const res = await apiFetch(`/api/journal?${params.toString()}`)
      if (!res.ok) {
        if (res.status === 403) {
          setEntries([])
          return
        }
        throw new Error()
      }
      const json = await res.json()
      setEntries(json.entries || [])
    } catch {
      toast.error('تعذر جلب القيود')
    } finally {
      setLoading(false)
    }
  }, [filterFrom, filterTo, filterAccountId])

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await apiFetch('/api/accounts?flat=true')
      if (res.ok) {
        const json = await res.json()
        setAccounts(json.accounts || [])
      }
    } catch {
      // تجاهل
    }
  }, [])

  useEffect(() => {
    fetchData()
    fetchAccounts()
  }, [fetchData, fetchAccounts])

  const totalDebit = entries.reduce((s, e) => s + e.totalDebit, 0)
  const totalCredit = entries.reduce((s, e) => s + e.totalCredit, 0)
  const postedCount = entries.filter(e => e.status === 'posted' && !e.isReversed).length
  const reversedCount = entries.filter(e => e.isReversed).length

  const handleReverse = async () => {
    if (!reverseTarget) return
    try {
      const res = await apiFetch(`/api/journal?action=reverse&id=${reverseTarget.id}`, { method: 'PATCH' })
      const j = await res.json()
      if (!res.ok) {
        toast.error(j.error || 'فشل في عكس القيد')
        return
      }
      toast.success('تم عكس القيد بنجاح')
      setReverseTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في عكس القيد')
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">القيود المحاسبية</h2>
          <p className="text-muted-foreground text-sm">
            {canManage ? 'إنشاء وإدارة القيود المحاسبية المزدوجة' : 'عرض القيود المحاسبية'}
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => setDialogOpen(true)}>
            <Plus className="ml-2 h-5 w-5" /> قيد جديد
          </Button>
        )}
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <Receipt className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي القيود</p>
            <p className="text-lg font-bold">{entries.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">قيود مرحّلة</p>
            <p className="text-lg font-bold">{postedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 text-destructive flex items-center justify-center mb-1">
              <RotateCcw className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">قيود معكوسة</p>
            <p className="text-lg font-bold">{reversedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي المدين</p>
            <p className="text-sm font-bold">{formatCurrency(totalDebit)}</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول القيود */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" />
              قائمة القيود
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                value={filterFrom}
                onChange={(e) => setFilterFrom(e.target.value)}
                className="w-36"
                placeholder="من تاريخ"
              />
              <Input
                type="date"
                value={filterTo}
                onChange={(e) => setFilterTo(e.target.value)}
                className="w-36"
                placeholder="إلى تاريخ"
              />
              <Select value={filterAccountId} onValueChange={setFilterAccountId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="كل الحسابات" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الحسابات</SelectItem>
                  {accounts.map(a => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.code} - {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(filterFrom || filterTo || filterAccountId !== 'all') && (
                <Button
                  variant="ghost" size="icon"
                  onClick={() => { setFilterFrom(''); setFilterTo(''); setFilterAccountId('all') }}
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
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <Receipt className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">
                {filterFrom || filterTo || filterAccountId !== 'all'
                  ? 'لا توجد قيود مطابقة للفلترة'
                  : 'لا توجد قيود بعد'}
              </p>
              {canManage && !filterFrom && !filterTo && filterAccountId === 'all' && (
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="ml-2 h-4 w-4" /> أنشئ أول قيد
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم القيد</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">التاريخ</TableHead>
                    <TableHead className="text-right">الوصف</TableHead>
                    <TableHead className="text-right hidden md:table-cell">المرجع</TableHead>
                    <TableHead className="text-center">المدين</TableHead>
                    <TableHead className="text-center">الدائن</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    <TableHead className="text-center">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map(e => (
                    <TableRow key={e.id} className={e.isReversed ? 'opacity-60' : ''}>
                      <TableCell>
                        <code className="font-mono text-xs font-bold bg-muted px-2 py-1 rounded">
                          {e.entryNumber}
                        </code>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                        {formatDate(e.date)}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium line-clamp-1 max-w-[200px]">
                          {e.description}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {e.lines.length} بنود
                          {e.createdBy && ` • ${e.createdBy.name}`}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                        {e.reference || '—'}
                      </TableCell>
                      <TableCell className="text-center text-sm font-medium text-emerald-600">
                        {formatCurrency(e.totalDebit)}
                      </TableCell>
                      <TableCell className="text-center text-sm font-medium text-red-600">
                        {formatCurrency(e.totalCredit)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={e.isReversed ? 'destructive' : 'default'}
                          className={
                            !e.isReversed
                              ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                              : ''
                          }
                        >
                          {e.isReversed ? 'معكوس' : 'مرحّل'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm" variant="ghost"
                            onClick={() => setViewTarget(e)}
                            title="عرض التفاصيل"
                            className="h-8 w-8 p-0"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {canManage && !e.isReversed && (
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => setReverseTarget(e)}
                              title="عكس القيد"
                              className="h-8 w-8 p-0 text-amber-600"
                            >
                              <RotateCcw className="h-4 w-4" />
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
        </CardContent>
      </Card>

      <JournalEntryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSuccess={fetchData}
        accounts={accounts}
      />

      <EntryDetailsDialog
        entry={viewTarget}
        onOpenChange={(v) => !v && setViewTarget(null)}
      />

      <AlertDialog open={!!reverseTarget} onOpenChange={(o) => !o && setReverseTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>عكس القيد</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد عكس القيد <code className="font-mono font-bold">{reverseTarget?.entryNumber}</code>؟
              سيتم عكس تأثير البنود على أرصدة الحسابات. لا يمكن التراجع عن هذه العملية.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReverse}
              className="bg-amber-600 text-white hover:bg-amber-700"
            >
              نعم، عكس القيد
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type DraftLine = {
  accountId: string
  debit: string
  credit: string
  description: string
}

function JournalEntryDialog({
  open, onOpenChange, onSuccess, accounts,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
  accounts: FlatAccount[]
}) {
  const [description, setDescription] = useState('')
  const [reference, setReference] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [lines, setLines] = useState<DraftLine[]>([
    { accountId: '', debit: '', credit: '', description: '' },
    { accountId: '', debit: '', credit: '', description: '' },
  ])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setDescription('')
      setReference('')
      setDate(new Date().toISOString().slice(0, 10))
      setLines([
        { accountId: '', debit: '', credit: '', description: '' },
        { accountId: '', debit: '', credit: '', description: '' },
      ])
    }
  }, [open])

  const totalDebit = lines.reduce((s, l) => s + (parseFloat(l.debit) || 0), 0)
  const totalCredit = lines.reduce((s, l) => s + (parseFloat(l.credit) || 0), 0)
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.001 && totalDebit > 0

  const addLine = () => {
    setLines([...lines, { accountId: '', debit: '', credit: '', description: '' }])
  }

  const removeLine = (index: number) => {
    if (lines.length <= 2) {
      toast.error('القيد يجب أن يحتوي على بندين على الأقل')
      return
    }
    setLines(lines.filter((_, i) => i !== index))
  }

  const updateLine = (index: number, field: keyof DraftLine, value: string) => {
    setLines(lines.map((l, i) => i === index ? { ...l, [field]: value } : l))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!description.trim()) {
      toast.error('الوصف مطلوب')
      return
    }
    if (lines.length < 2) {
      toast.error('القيد يجب أن يحتوي على بندين على الأقل')
      return
    }

    // التحقق من البنود
    const validLines: any[] = []
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]
      if (!l.accountId) {
        toast.error(`البند ${i + 1}: اختر الحساب`)
        return
      }
      const debit = parseFloat(l.debit) || 0
      const credit = parseFloat(l.credit) || 0
      if (debit < 0 || credit < 0) {
        toast.error(`البند ${i + 1}: القيم لا يمكن أن تكون سالبة`)
        return
      }
      if (debit > 0 && credit > 0) {
        toast.error(`البند ${i + 1}: لا يمكن أن يكون مديناً ودائناً معاً`)
        return
      }
      if (debit === 0 && credit === 0) {
        toast.error(`البند ${i + 1}: أدخل قيمة مدين أو دائن`)
        return
      }
      validLines.push({
        accountId: l.accountId,
        debit,
        credit,
        description: l.description.trim() || undefined,
      })
    }

    if (!isBalanced) {
      toast.error(`القيد غير متوازن: المدين ${formatCurrency(totalDebit)} ≠ الدائن ${formatCurrency(totalCredit)}`)
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/journal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: description.trim(),
          reference: reference.trim() || undefined,
          date,
          lines: validLines,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في حفظ القيد')
        return
      }
      toast.success('تم إنشاء القيد بنجاح')
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في حفظ القيد')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            قيد محاسبي جديد
          </DialogTitle>
          <DialogDescription>
            أنشئ قيداً محاسبياً مزدوجاً — يجب أن يتساوى مجموع المدين مع مجموع الدائن
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* البيانات الأساسية */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">الوصف *</Label>
              <Input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="مثال: إثبات شراء بضاعة نقداً"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">التاريخ *</Label>
              <Input
                id="date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="reference">المرجع</Label>
              <Input
                id="reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="رقم الفاتورة / السند (اختياري)"
              />
            </div>
          </div>

          {/* بنود القيد */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>بنود القيد *</Label>
              <Button type="button" variant="outline" size="sm" onClick={addLine}>
                <Plus className="ml-2 h-4 w-4" /> إضافة سطر
              </Button>
            </div>
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right w-[40%]">الحساب</TableHead>
                    <TableHead className="text-center">مدين</TableHead>
                    <TableHead className="text-center">دائن</TableHead>
                    <TableHead className="text-right hidden md:table-cell">البيان</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((line, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Select
                          value={line.accountId}
                          onValueChange={(v) => updateLine(i, 'accountId', v)}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="اختر الحساب" />
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map(a => (
                              <SelectItem key={a.id} value={a.id}>
                                {a.code} - {a.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.debit}
                          onChange={(e) => updateLine(i, 'debit', e.target.value)}
                          placeholder="0"
                          className="text-center w-24"
                          disabled={!!parseFloat(line.credit)}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={line.credit}
                          onChange={(e) => updateLine(i, 'credit', e.target.value)}
                          placeholder="0"
                          className="text-center w-24"
                          disabled={!!parseFloat(line.debit)}
                        />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Input
                          value={line.description}
                          onChange={(e) => updateLine(i, 'description', e.target.value)}
                          placeholder="بيان اختياري"
                          className="text-sm"
                        />
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLine(i)}
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          title="حذف السطر"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* المجاميع والتوازن */}
          <div className="rounded-lg border p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">عدد البنود:</span>
              <span className="font-medium">{lines.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">إجمالي المدين:</span>
              <span className="font-bold text-emerald-600">{formatCurrency(totalDebit)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">إجمالي الدائن:</span>
              <span className="font-bold text-red-600">{formatCurrency(totalCredit)}</span>
            </div>
            <div className="flex justify-between text-sm pt-2 border-t">
              <span className="text-muted-foreground">الفرق:</span>
              <span className={`font-bold ${isBalanced ? 'text-emerald-600' : 'text-destructive'}`}>
                {formatCurrency(Math.abs(totalDebit - totalCredit))}
              </span>
            </div>
            <div className={`flex items-center gap-2 p-2 rounded-md text-sm ${
              isBalanced
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                : 'bg-red-500/10 text-destructive'
            }`}>
              {isBalanced ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>القيد متوازن — جاهز للحفظ</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4" />
                  <span>القيد غير متوازن — يجب أن يتساوى المدين مع الدائن</span>
                </>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving || !isBalanced}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              حفظ القيد
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EntryDetailsDialog({
  entry, onOpenChange,
}: {
  entry: JournalEntry | null
  onOpenChange: (v: boolean) => void
}) {
  if (!entry) return null

  return (
    <Dialog open={!!entry} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            تفاصيل القيد
          </DialogTitle>
          <DialogDescription>
            <code className="font-mono font-bold">{entry.entryNumber}</code>
            <span className="mx-2">•</span>
            {formatDateTime(entry.date)}
            <span className="mx-2">•</span>
            {entry.isReversed ? (
              <Badge variant="destructive">معكوس</Badge>
            ) : (
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">مرحّل</Badge>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-lg border p-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">الوصف:</span>
              <span className="font-medium text-left">{entry.description}</span>
            </div>
            {entry.reference && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">المرجع:</span>
                <span className="font-medium">{entry.reference}</span>
              </div>
            )}
            {entry.createdBy && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">أنشأه:</span>
                <span className="font-medium">{entry.createdBy.name}</span>
              </div>
            )}
          </div>

          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">الحساب</TableHead>
                  <TableHead className="text-right hidden md:table-cell">البيان</TableHead>
                  <TableHead className="text-center">مدين</TableHead>
                  <TableHead className="text-center">دائن</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entry.lines.map(l => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <code className="font-mono text-xs font-bold bg-muted px-1.5 py-0.5 rounded">
                          {l.account.code}
                        </code>
                        <span className="text-sm font-medium">{l.account.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {l.description || '—'}
                    </TableCell>
                    <TableCell className="text-center text-sm font-medium text-emerald-600">
                      {l.debit ? formatCurrency(l.debit) : '—'}
                    </TableCell>
                    <TableCell className="text-center text-sm font-medium text-red-600">
                      {l.credit ? formatCurrency(l.credit) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="bg-muted/50 font-bold">
                  <TableCell colSpan={2}>الإجمالي</TableCell>
                  <TableCell className="text-center text-emerald-600">
                    {formatCurrency(entry.totalDebit)}
                  </TableCell>
                  <TableCell className="text-center text-red-600">
                    {formatCurrency(entry.totalCredit)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
