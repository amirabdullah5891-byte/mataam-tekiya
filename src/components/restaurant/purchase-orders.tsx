'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, ClipboardList, Eye, Trash2, CheckCircle2,
  Truck, CalendarClock, X, Package, FileText,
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
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type Supplier = {
  id: string
  name: string
  phone: string | null
}

type InventoryItem = {
  id: string
  name: string
  unit: string
  costPerUnit: number
}

type PurchaseOrderItem = {
  id: string
  inventoryItemId: string | null
  name: string
  quantity: number
  unit: string | null
  unitCost: number
  total: number
  receivedQuantity: number
}

type PurchaseOrder = {
  id: string
  orderNumber: string
  supplierId: string
  supplier: { id: string; name: string; phone: string | null }
  status: string
  orderDate: string
  expectedDate: string | null
  receivedDate: string | null
  subtotal: number
  total: number
  notes: string | null
  items: PurchaseOrderItem[]
  purchase?: { id: string; purchaseNumber: string } | null
}

type StatusFilter = 'all' | 'draft' | 'sent' | 'received' | 'cancelled'

const statusMeta: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline'; className?: string }> = {
  draft: { label: 'مسودة', variant: 'secondary' },
  sent: { label: 'مرسلة', variant: 'outline' },
  received: { label: 'مستلمة', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white' },
  cancelled: { label: 'ملغاة', variant: 'destructive' },
}

export default function PurchaseOrders({ user }: { user: AppUser }) {
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [stats, setStats] = useState({ total: 0, draft: 0, sent: 0, received: 0, cancelled: 0, totalValue: 0 })
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [viewTarget, setViewTarget] = useState<PurchaseOrder | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrder | null>(null)
  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter !== 'all') params.set('status', statusFilter)
      params.set('limit', '100')

      const res = await apiFetch(`/api/purchase-orders?${params.toString()}`)
      const json = await res.json()
      setOrders(json.orders || [])
      setStats(json.stats || { total: 0, draft: 0, sent: 0, received: 0, cancelled: 0, totalValue: 0 })
    } catch {
      toast.error('تعذر جلب أوامر الشراء')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => { fetchData() }, [fetchData])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/purchase-orders?id=${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json()
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف أمر الشراء')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  const handleReceive = async () => {
    if (!receiveTarget) return
    try {
      const res = await apiFetch('/api/purchase-orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: receiveTarget.id, status: 'received' }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في تحويل الأمر')
        return
      }
      toast.success(`تم استلام الأمر وتحويله لفاتورة شراء ${json.purchase?.purchaseNumber || ''}`)
      setReceiveTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في العملية')
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">أوامر الشراء</h2>
          <p className="text-muted-foreground text-sm">
            إنشاء ومتابعة أوامر الشراء من الموردين قبل استلام البضاعة
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => setDialogOpen(true)}>
            <Plus className="ml-2 h-5 w-5" /> أمر شراء جديد
          </Button>
        )}
      </div>

      {/* إحصائيات */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <ClipboardList className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الأوامر</p>
            <p className="text-lg font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">مسودات</p>
            <p className="text-lg font-bold">{stats.draft}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">مستلمة</p>
            <p className="text-lg font-bold">{stats.received}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center mb-1">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">قيمة الأوامر</p>
            <p className="text-lg font-bold">{formatCurrency(stats.totalValue)}</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الأوامر */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              قائمة أوامر الشراء
            </CardTitle>
            <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <TabsList className="h-9 overflow-x-auto">
                <TabsTrigger value="all" className="text-xs">الكل</TabsTrigger>
                <TabsTrigger value="draft" className="text-xs">مسودة</TabsTrigger>
                <TabsTrigger value="sent" className="text-xs">مرسلة</TabsTrigger>
                <TabsTrigger value="received" className="text-xs">مستلمة</TabsTrigger>
                <TabsTrigger value="cancelled" className="text-xs">ملغاة</TabsTrigger>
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
              <ClipboardList className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">لا توجد أوامر شراء</p>
              {canManage && (
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="ml-2 h-4 w-4" /> أنشئ أول أمر شراء
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">رقم الأمر</TableHead>
                    <TableHead className="text-right">المورد</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">التاريخ</TableHead>
                    <TableHead className="text-right">الإجمالي</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    <TableHead className="text-center">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map(o => {
                    const meta = statusMeta[o.status] || statusMeta.draft
                    const canReceive = canManage && (o.status === 'draft' || o.status === 'sent')
                    return (
                      <TableRow key={o.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {o.orderNumber}
                          {o.purchase && (
                            <Badge variant="outline" className="text-[10px] ml-1 text-emerald-600">
                              {o.purchase.purchaseNumber}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          <div className="flex items-center gap-1.5">
                            <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="font-medium">{o.supplier?.name || '—'}</span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                          {formatDate(o.orderDate)}
                          {o.expectedDate && (
                            <div className="text-xs flex items-center gap-1">
                              <CalendarClock className="h-3 w-3" />
                              متوقع: {formatDate(o.expectedDate)}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm font-semibold">
                          {formatCurrency(o.total)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={meta.variant} className={meta.className}>
                            {meta.label}
                          </Badge>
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
                            {canReceive && (
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => setReceiveTarget(o)}
                                title="تحويل لمستلم"
                                className="text-emerald-600"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                            )}
                            {canManage && o.status === 'draft' && (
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

      <PurchaseOrderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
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
            <AlertDialogTitle>حذف أمر الشراء</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف أمر الشراء <code className="font-mono font-bold">{deleteTarget?.orderNumber}</code>؟
              يمكن فقط حذف الأوامر في حالة المسودة.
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

      <AlertDialog open={!!receiveTarget} onOpenChange={(o) => !o && setReceiveTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>استلام الأمر</AlertDialogTitle>
            <AlertDialogDescription>
              عند تأكيد الاستلام سيتم تحويل أمر الشراء <code className="font-mono font-bold">{receiveTarget?.orderNumber}</code> إلى
              فاتورة شراء تلقائياً وتحديث كميات المخزون وأرصدة المورد. لا يمكن التراجع.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReceive}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4 ml-1" />
              تأكيد الاستلام
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================== Dialog إنشاء أمر شراء =====================
function PurchaseOrderDialog({
  open, onOpenChange, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onSuccess: () => void
}) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [supplierId, setSupplierId] = useState('')
  const [expectedDate, setExpectedDate] = useState('')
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
      Promise.all([
        apiFetch('/api/suppliers').then(r => r.json()),
        apiFetch('/api/inventory').then(r => r.json()),
      ])
        .then(([supJson, invJson]) => {
          setSuppliers(supJson.suppliers || [])
          setInventoryItems(invJson.items || [])
        })
        .catch(() => {
          toast.error('تعذر تحميل الموردين أو المخزون')
        })

      setSupplierId('')
      setExpectedDate('')
      setNotes('')
      setItems([{ inventoryItemId: '', name: '', quantity: '1', unit: '', unitCost: '0' }])
    }
  }, [open])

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
    if (!supplierId) {
      toast.error('يجب اختيار مورد')
      return
    }
    const cleanItems = items
      .filter(it => it.name.trim() || it.inventoryItemId)
      .map(it => ({
        inventoryItemId: it.inventoryItemId || undefined,
        name: it.name.trim() || 'بند',
        quantity: Number(it.quantity) || 0,
        unit: it.unit.trim() || undefined,
        unitCost: Number(it.unitCost) || 0,
      }))
    if (cleanItems.length === 0) {
      toast.error('يجب إضافة بند واحد على الأقل')
      return
    }
    if (cleanItems.some(it => it.quantity <= 0)) {
      toast.error('الكميات يجب أن تكون أكبر من صفر')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/purchase-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId,
          expectedDate: expectedDate || undefined,
          notes: notes.trim() || undefined,
          items: cleanItems,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إنشاء الأمر')
        return
      }
      toast.success(`تم إنشاء أمر الشراء ${json.order?.orderNumber || ''}`)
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
            <ClipboardList className="h-5 w-5 text-primary" />
            أمر شراء جديد
          </DialogTitle>
          <DialogDescription>
            حدد المورد والبنود المطلوب شراؤها
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="supplier">المورد *</Label>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger id="supplier"><SelectValue placeholder="اختر المورد" /></SelectTrigger>
                <SelectContent>
                  {suppliers.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="expectedDate">تاريخ الاستلام المتوقع</Label>
              <Input id="expectedDate" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-base font-semibold">البنود</Label>
              <Button type="button" size="sm" variant="outline" onClick={addItem}>
                <Plus className="h-4 w-4 ml-1" /> إضافة بند
              </Button>
            </div>
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg border bg-muted/30">
                  <div className="col-span-12 sm:col-span-4">
                    <Label className="text-xs">عنصر المخزون</Label>
                    <Select
                      value={it.inventoryItemId || 'none'}
                      onValueChange={(v) => updateItem(idx, { inventoryItemId: v === 'none' ? '' : v })}
                    >
                      <SelectTrigger><SelectValue placeholder="بدون" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">بدون ربط</SelectItem>
                        {inventoryItems.map(inv => (
                          <SelectItem key={inv.id} value={inv.id}>{inv.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <Label className="text-xs">الاسم</Label>
                    <Input value={it.name} onChange={(e) => updateItem(idx, { name: e.target.value })} placeholder="اسم البند" />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Label className="text-xs">الكمية</Label>
                    <Input type="number" step="0.01" min="0" value={it.quantity} onChange={(e) => updateItem(idx, { quantity: e.target.value })} />
                  </div>
                  <div className="col-span-4 sm:col-span-1">
                    <Label className="text-xs">الوحدة</Label>
                    <Input value={it.unit} onChange={(e) => updateItem(idx, { unit: e.target.value })} placeholder="كجم" />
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
            <span className="text-sm font-semibold">الإجمالي</span>
            <span className="text-lg font-bold">{formatCurrency(total)}</span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="po-notes">ملاحظات</Label>
            <Textarea id="po-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إلغاء</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              حفظ أمر الشراء
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ===================== Dialog عرض أمر شراء =====================
function ViewOrderDialog({
  order, open, onOpenChange,
}: {
  order: PurchaseOrder | null
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  if (!order) return null
  const meta = statusMeta[order.status] || statusMeta.draft

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />
            أمر شراء: <code className="font-mono">{order.orderNumber}</code>
          </DialogTitle>
          <DialogDescription>
            {order.supplier?.name} — {formatDateTime(order.orderDate)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-muted/30 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">المورد</p>
              <p className="font-medium">{order.supplier?.name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">الحالة</p>
              <Badge variant={meta.variant} className={meta.className}>{meta.label}</Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">تاريخ الأمر</p>
              <p className="font-medium">{formatDate(order.orderDate)}</p>
            </div>
            {order.expectedDate && (
              <div>
                <p className="text-xs text-muted-foreground">الاستلام المتوقع</p>
                <p className="font-medium">{formatDate(order.expectedDate)}</p>
              </div>
            )}
            {order.receivedDate && (
              <div>
                <p className="text-xs text-muted-foreground">تاريخ الاستلام</p>
                <p className="font-medium">{formatDate(order.receivedDate)}</p>
              </div>
            )}
            {order.purchase && (
              <div>
                <p className="text-xs text-muted-foreground">فاتورة الشراء</p>
                <p className="font-mono text-emerald-600 font-semibold">{order.purchase.purchaseNumber}</p>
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
                    <TableCell className="text-sm">{it.quantity} {it.unit || ''}</TableCell>
                    <TableCell className="text-sm">{formatCurrency(it.unitCost)}</TableCell>
                    <TableCell className="text-sm font-semibold">{formatCurrency(it.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5">
            <span className="font-semibold">الإجمالي الكلي</span>
            <span className="text-lg font-bold">{formatCurrency(order.total)}</span>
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
