'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, PackageCheck, Eye, Trash2,
  ArrowDownToLine, ArrowUpFromLine, Truck, Package, X,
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
import { formatCurrency, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type InventoryItem = {
  id: string
  name: string
  unit: string
  costPerUnit: number
  quantity: number
}

type InventoryOrderItem = {
  id: string
  inventoryItemId: string
  inventoryItem?: { id: string; name: string; unit: string; costPerUnit: number } | null
  name: string
  quantity: number
  unit: string
  unitCost: number
  total: number
  notes: string | null
}

type InventoryOrder = {
  id: string
  orderNumber: string
  type: string // receipt | delivery | in | out
  partyType: string | null
  partyName: string | null
  reference: string | null
  date: string
  totalValue: number
  notes: string | null
  items: InventoryOrderItem[]
  createdBy?: { id: string; name: string } | null
}

type TypeFilter = 'all' | 'receipt' | 'delivery' | 'in' | 'out'

const typeMeta: Record<string, {
  label: string
  prefix: string
  variant: 'default' | 'secondary' | 'outline'
  className?: string
  icon: React.ReactNode
}> = {
  receipt: { label: 'استلام من مورد', prefix: 'GRN', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white', icon: <Truck className="h-3.5 w-3.5" /> },
  delivery: { label: 'تسليم', prefix: 'DDN', variant: 'outline', icon: <Package className="h-3.5 w-3.5" /> },
  in: { label: 'إذن دخول', prefix: 'IN', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white', icon: <ArrowDownToLine className="h-3.5 w-3.5" /> },
  out: { label: 'إذن خروج', prefix: 'OUT', variant: 'secondary', icon: <ArrowUpFromLine className="h-3.5 w-3.5" /> },
}

const partyTypeLabel: Record<string, string> = {
  supplier: 'مورد',
  customer: 'زبون',
  employee: 'موظف',
  department: 'قسم',
  kitchen: 'المطبخ',
  other: 'آخر',
}

export default function InventoryOrders({ user }: { user: AppUser }) {
  const [orders, setOrders] = useState<InventoryOrder[]>([])
  const [stats, setStats] = useState({ total: 0, receipt: 0, delivery: 0, in: 0, out: 0, totalValue: 0 })
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogType, setDialogType] = useState<'receipt' | 'delivery' | 'in' | 'out'>('receipt')
  const [viewTarget, setViewTarget] = useState<InventoryOrder | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<InventoryOrder | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager' || user.role === 'cashier'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (typeFilter !== 'all') params.set('type', typeFilter)
      params.set('limit', '200')

      const res = await apiFetch(`/api/inventory-orders?${params.toString()}`)
      const json = await res.json()
      setOrders(json.orders || [])
      setStats(json.stats || { total: 0, receipt: 0, delivery: 0, in: 0, out: 0, totalValue: 0 })
    } catch {
      toast.error('تعذر جلب أوامر المخزون')
    } finally {
      setLoading(false)
    }
  }, [typeFilter])

  useEffect(() => { fetchData() }, [fetchData])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/inventory-orders?id=${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json()
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف الأمر وعكس تأثيره على المخزون')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  const openNewDialog = (type: 'receipt' | 'delivery' | 'in' | 'out') => {
    setDialogType(type)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">أوامر المخزون</h2>
          <p className="text-muted-foreground text-sm">
            إدارة أوامر الاستلام والتسليم والإذنات الدخول والخروج
          </p>
        </div>
      </div>

      {/* بطاقات الإحصائيات كأزرار */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => canManage && openNewDialog('receipt')}
          disabled={!canManage}
          className="text-right disabled:opacity-70"
        >
          <Card className="hover:border-emerald-600/50 transition-colors h-full">
            <CardContent className="p-4">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
                <Truck className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">استلام من مورد (GRN)</p>
              <p className="text-lg font-bold">{stats.receipt}</p>
              {canManage && <p className="text-xs text-emerald-600">+ جديد</p>}
            </CardContent>
          </Card>
        </button>
        <button
          onClick={() => canManage && openNewDialog('delivery')}
          disabled={!canManage}
          className="text-right disabled:opacity-70"
        >
          <Card className="hover:border-primary/50 transition-colors h-full">
            <CardContent className="p-4">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
                <Package className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">تسليم (DDN)</p>
              <p className="text-lg font-bold">{stats.delivery}</p>
              {canManage && <p className="text-xs text-primary">+ جديد</p>}
            </CardContent>
          </Card>
        </button>
        <button
          onClick={() => canManage && openNewDialog('in')}
          disabled={!canManage}
          className="text-right disabled:opacity-70"
        >
          <Card className="hover:border-emerald-600/50 transition-colors h-full">
            <CardContent className="p-4">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
                <ArrowDownToLine className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">إذن دخول (IN)</p>
              <p className="text-lg font-bold">{stats.in}</p>
              {canManage && <p className="text-xs text-emerald-600">+ جديد</p>}
            </CardContent>
          </Card>
        </button>
        <button
          onClick={() => canManage && openNewDialog('out')}
          disabled={!canManage}
          className="text-right disabled:opacity-70"
        >
          <Card className="hover:border-amber-600/50 transition-colors h-full">
            <CardContent className="p-4">
              <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
                <ArrowUpFromLine className="h-5 w-5" />
              </div>
              <p className="text-xs text-muted-foreground">إذن خروج (OUT)</p>
              <p className="text-lg font-bold">{stats.out}</p>
              {canManage && <p className="text-xs text-amber-600">+ جديد</p>}
            </CardContent>
          </Card>
        </button>
      </div>

      {/* جدول الأوامر */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <PackageCheck className="h-5 w-5 text-primary" />
              قائمة أوامر المخزون
            </CardTitle>
            <Tabs value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
              <TabsList className="h-9 overflow-x-auto">
                <TabsTrigger value="all" className="text-xs">الكل</TabsTrigger>
                <TabsTrigger value="receipt" className="text-xs">استلام</TabsTrigger>
                <TabsTrigger value="delivery" className="text-xs">تسليم</TabsTrigger>
                <TabsTrigger value="in" className="text-xs">إذن دخول</TabsTrigger>
                <TabsTrigger value="out" className="text-xs">إذن خروج</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center">
              <PackageCheck className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground">لا توجد أوامر مخزون</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم الأمر</TableHead>
                    <TableHead className="text-right">النوع</TableHead>
                    <TableHead className="text-right">الطرف</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">التاريخ</TableHead>
                    <TableHead className="text-right hidden md:table-cell">عدد البنود</TableHead>
                    <TableHead className="text-right">القيمة</TableHead>
                    <TableHead className="text-center">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map(o => {
                    const meta = typeMeta[o.type] || typeMeta.in
                    return (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {o.orderNumber}
                        </TableCell>
                        <TableCell>
                          <Badge variant={meta.variant} className={meta.className}>
                            <span className="flex items-center gap-1">
                              {meta.icon}
                              {meta.label}
                            </span>
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {o.partyName ? (
                            <div>
                              <div className="font-medium">{o.partyName}</div>
                              {o.partyType && (
                                <div className="text-xs text-muted-foreground">
                                  {partyTypeLabel[o.partyType] || o.partyType}
                                </div>
                              )}
                            </div>
                          ) : '—'}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                          {formatDateTime(o.date)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-center">
                          {o.items?.length || 0}
                        </TableCell>
                        <TableCell className="text-sm font-semibold">
                          {formatCurrency(o.totalValue)}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => setViewTarget(o)}
                              title="عرض"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {(user.role === 'admin' || user.role === 'manager') && (
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => setDeleteTarget(o)}
                                title="حذف"
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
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

      <InventoryOrderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        type={dialogType}
        onSuccess={fetchData}
      />

      <ViewOrderDialog
        order={viewTarget}
        open={!!viewTarget}
        onOpenChange={(v) => !v && setViewTarget(null)}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف أمر المخزون</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف أمر المخزون <code className="font-mono font-bold">{deleteTarget?.orderNumber}</code>؟
              سيتم عكس تأثيره على المخزون (إضافة/خصم الكميات). لا يمكن التراجع.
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

// ===================== Dialog إنشاء أمر مخزون =====================
function InventoryOrderDialog({
  open, onOpenChange, type, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  type: 'receipt' | 'delivery' | 'in' | 'out'
  onSuccess: () => void
}) {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [partyType, setPartyType] = useState('supplier')
  const [partyName, setPartyName] = useState('')
  const [notes, setNotes] = useState('')
  const [items, setItems] = useState<Array<{
    inventoryItemId: string
    name: string
    quantity: string
    unit: string
    unitCost: string
  }>>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      apiFetch('/api/inventory')
        .then(r => r.json())
        .then(json => {
          setInventoryItems(json.items || [])
        })
        .catch(() => {
          toast.error('تعذر تحميل المخزون')
        })

      // ضبط نوع الطرف الافتراضي حسب نوع الأمر
      if (type === 'receipt') setPartyType('supplier')
      else if (type === 'delivery') setPartyType('customer')
      else setPartyType('department')

      setPartyName('')
      setNotes('')
      setItems([{ inventoryItemId: '', name: '', quantity: '1', unit: '', unitCost: '0' }])
    }
  }, [open, type])

  const meta = typeMeta[type]
  const total = items.reduce((s, it) => s + ((Number(it.quantity) || 0) * (Number(it.unitCost) || 0)), 0)

  const addItem = () => {
    setItems([...items, { inventoryItemId: '', name: '', quantity: '1', unit: '', unitCost: '0' }])
  }

  const removeItem = (idx: number) => {
    setItems(items.filter((_, i) => i !== idx))
  }

  const updateItem = (idx: number, patch: Partial<typeof items[number]>) => {
    setItems(items.map((it, i) => {
      if (i !== idx) return it
      const updated = { ...it, ...patch }
      if (patch.inventoryItemId !== undefined && patch.inventoryItemId) {
        const inv = inventoryItems.find(x => x.id === patch.inventoryItemId)
        if (inv) {
          updated.name = inv.name
          updated.unit = inv.unit
          updated.unitCost = String(inv.costPerUnit)
        }
      }
      return updated
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanItems = items
      .filter(it => it.inventoryItemId)
      .map(it => {
        const inv = inventoryItems.find(x => x.id === it.inventoryItemId)
        return {
          inventoryItemId: it.inventoryItemId,
          name: it.name.trim() || inv?.name || 'بند',
          quantity: Number(it.quantity) || 0,
          unit: it.unit.trim() || inv?.unit || 'قطعة',
          unitCost: Number(it.unitCost) || 0,
        }
      })
    if (cleanItems.length === 0) {
      toast.error('يجب إضافة بند مرتبط بعنصر مخزون واحد على الأقل')
      return
    }
    if (cleanItems.some(it => it.quantity <= 0)) {
      toast.error('الكميات يجب أن تكون أكبر من صفر')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/inventory-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          partyType,
          partyName: partyName.trim() || undefined,
          notes: notes.trim() || undefined,
          items: cleanItems,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إنشاء الأمر')
        return
      }
      toast.success(`تم إنشاء أمر ${meta.label} ${json.order?.orderNumber || ''}`)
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
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-primary" />
            {meta.label} ({meta.prefix})
          </DialogTitle>
          <DialogDescription>
            {type === 'receipt' || type === 'in'
              ? 'هذا الأمر سيزيد كميات المخزون'
              : 'هذا الأمر سينقص كميات المخزون'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="partyType">نوع الطرف</Label>
              <Select value={partyType} onValueChange={setPartyType}>
                <SelectTrigger id="partyType"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="supplier">مورد</SelectItem>
                  <SelectItem value="customer">زبون</SelectItem>
                  <SelectItem value="employee">موظف</SelectItem>
                  <SelectItem value="department">قسم</SelectItem>
                  <SelectItem value="kitchen">المطبخ</SelectItem>
                  <SelectItem value="other">آخر</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="partyName">اسم الطرف</Label>
              <Input id="partyName" value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="اختياري" />
            </div>
          </div>

          {/* البنود */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">البنود *</Label>
              <Button type="button" size="sm" variant="outline" onClick={addItem}>
                <Plus className="h-4 w-4 ml-1" /> إضافة بند
              </Button>
            </div>
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg border bg-muted/30">
                  <div className="col-span-12 sm:col-span-4">
                    <Label className="text-xs">عنصر المخزون *</Label>
                    <Select
                      value={it.inventoryItemId || 'none'}
                      onValueChange={(v) => updateItem(idx, { inventoryItemId: v === 'none' ? '' : v })}
                    >
                      <SelectTrigger><SelectValue placeholder="اختر العنصر" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">— اختر —</SelectItem>
                        {inventoryItems.map(inv => (
                          <SelectItem key={inv.id} value={inv.id}>
                            {inv.name} ({inv.quantity} {inv.unit})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <Label className="text-xs">الاسم</Label>
                    <Input value={it.name} onChange={(e) => updateItem(idx, { name: e.target.value })} />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Label className="text-xs">الكمية</Label>
                    <Input type="number" step="0.01" min="0" value={it.quantity} onChange={(e) => updateItem(idx, { quantity: e.target.value })} />
                  </div>
                  <div className="col-span-4 sm:col-span-1">
                    <Label className="text-xs">الوحدة</Label>
                    <Input value={it.unit} onChange={(e) => updateItem(idx, { unit: e.target.value })} />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <Label className="text-xs">التكلفة</Label>
                    <Input type="number" step="0.01" min="0" value={it.unitCost} onChange={(e) => updateItem(idx, { unitCost: e.target.value })} />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <Button
                      type="button" size="icon" variant="ghost"
                      className="text-destructive hover:text-destructive"
                      onClick={() => removeItem(idx)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
            <span className="text-sm font-semibold">القيمة الإجمالية</span>
            <span className="text-lg font-bold">{formatCurrency(total)}</span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="io-notes">ملاحظات</Label>
            <Textarea id="io-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إلغاء</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              حفظ الأمر
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ===================== Dialog عرض أمر المخزون =====================
function ViewOrderDialog({
  order, open, onOpenChange,
}: {
  order: InventoryOrder | null
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  if (!order) return null
  const meta = typeMeta[order.type] || typeMeta.in

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-primary" />
            أمر مخزون: <code className="font-mono">{order.orderNumber}</code>
          </DialogTitle>
          <DialogDescription>
            {meta.label} — {formatDateTime(order.date)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/30 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">النوع</p>
              <Badge variant={meta.variant} className={meta.className}>
                <span className="flex items-center gap-1">{meta.icon}{meta.label}</span>
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">الطرف</p>
              <p className="font-medium">{order.partyName || '—'}</p>
              {order.partyType && (
                <p className="text-xs text-muted-foreground">{partyTypeLabel[order.partyType] || order.partyType}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-muted-foreground">القيمة الإجمالية</p>
              <p className="font-bold">{formatCurrency(order.totalValue)}</p>
            </div>
            {order.reference && (
              <div>
                <p className="text-xs text-muted-foreground">المرجع</p>
                <p className="font-mono text-sm">{order.reference}</p>
              </div>
            )}
            {order.createdBy && (
              <div>
                <p className="text-xs text-muted-foreground">أنشأه</p>
                <p className="text-sm">{order.createdBy.name}</p>
              </div>
            )}
          </div>

          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right text-xs">البند</TableHead>
                  <TableHead className="text-right text-xs">الكمية</TableHead>
                  <TableHead className="text-right text-xs">التكلفة</TableHead>
                  <TableHead className="text-right text-xs">الإجمالي</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map(it => (
                  <TableRow key={it.id}>
                    <TableCell className="text-sm">{it.name}</TableCell>
                    <TableCell className="text-sm">{it.quantity} {it.unit}</TableCell>
                    <TableCell className="text-sm">{formatCurrency(it.unitCost)}</TableCell>
                    <TableCell className="text-sm font-semibold">{formatCurrency(it.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {order.notes && (
            <div className="p-3 rounded-lg border bg-muted/30">
              <p className="text-xs text-muted-foreground mb-1">ملاحظات</p>
              <p className="text-sm">{order.notes}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>إغلاق</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
