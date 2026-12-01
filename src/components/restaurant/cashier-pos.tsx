'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  Loader2, Wallet, RefreshCw, Eye, CheckCircle2, Clock, ChefHat, Package,
  X, AlertCircle, Volume2, VolumeX, TrendingUp, Receipt,
  User, Calendar, Bell,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card, CardContent,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@/components/ui/tabs'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api-client'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { playSound, playRingtone, enableSound } from '@/lib/sounds'
import type { AppUser } from './app'

type CustomerOrderItem = {
  id: string
  name: string
  quantity: number
  price: number
  total: number
  notes: string | null
  customizations?: string | null
  customizationsPrice?: number
}

type CustomerOrder = {
  id: string
  orderNumber: string
  customerName: string | null
  customerPhone: string | null
  tableNumber: string | null
  status: string
  paymentStatus: string
  paymentMethod: string
  total: number
  subtotal: number
  tip: number
  orderType: string
  itemCount: number
  address: string | null
  waiterName: string | null
  cashierCode: string | null
  acceptedById?: string | null
  createdAt: string
  updatedAt: string
  acceptedAt: string | null
  confirmedAt: string | null
  preparingAt: string | null
  readyAt: string | null
  completedAt: string | null
  items: CustomerOrderItem[]
}

// إعداد الحالات والتنسيقات
const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: 'بانتظار الدفع', color: 'bg-amber-500', icon: <Clock className="h-3 w-3" /> },
  confirmed: { label: 'بانتظار التأكيد', color: 'bg-blue-500', icon: <CheckCircle2 className="h-3 w-3" /> },
  preparing: { label: 'قيد التحضير', color: 'bg-purple-500', icon: <ChefHat className="h-3 w-3" /> },
  ready: { label: 'جاهز', color: 'bg-emerald-500', icon: <Package className="h-3 w-3" /> },
  completed: { label: 'مكتمل', color: 'bg-green-600', icon: <CheckCircle2 className="h-3 w-3" /> },
  cancelled: { label: 'ملغى', color: 'bg-red-500', icon: <X className="h-3 w-3" /> },
}

const PAYMENT_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending: { label: 'بانتظار الدفع', color: 'bg-amber-500' },
  paid: { label: 'مدفوع', color: 'bg-emerald-500' },
  failed: { label: 'فشل الدفع', color: 'bg-red-500' },
}

// مراحل التتبع الخمسة
const TRACKING_STEPS = [
  { id: 'received', label: 'تم استلام الطلب', icon: <CheckCircle2 className="h-4 w-4" /> },
  { id: 'paid', label: 'تم الدفع', icon: <Wallet className="h-4 w-4" /> },
  { id: 'preparing', label: 'قيد التحضير', icon: <ChefHat className="h-4 w-4" /> },
  { id: 'ready', label: 'جاهز للتقديم', icon: <Package className="h-4 w-4" /> },
  { id: 'completed', label: 'تم الإكمال', icon: <CheckCircle2 className="h-4 w-4" /> },
]

// تحديد المرحلة الحالية بناءً على الحالة والدفع
// 1 = استلام، 2 = دفع، 3 = تحضير، 4 = جاهز، 5 = مكتمل، -1 = ملغى
function getCurrentStep(order: CustomerOrder): number {
  if (order.status === 'cancelled') return -1
  if (order.status === 'completed') return 5
  if (order.status === 'ready') return 4
  if (order.status === 'preparing') return 3
  if (order.paymentStatus === 'paid') return 2
  return 1
}

// التحقق إن كان التاريخ اليوم
function isToday(dateString: string | null): boolean {
  if (!dateString) return false
  const d = new Date(dateString)
  const today = new Date()
  return d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
}

export default function CashierPOS({ user }: { user: AppUser }) {
  const cashierCode = user.cashierCode || null

  const [tab, setTab] = useState<'pending' | 'tracking' | 'today'>('pending')
  const [filter, setFilter] = useState<'mine' | 'all'>('mine')
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [viewOrder, setViewOrder] = useState<CustomerOrder | null>(null)
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null)
  const [lastOrderIds, setLastOrderIds] = useState<Set<string>>(new Set())
  const [newOrdersBadge, setNewOrdersBadge] = useState(0)
  const prevCashierCode = useRef<string | null>(cashierCode)

  const fetchOrders = useCallback(async () => {
    setRefreshing(true)
    try {
      const res = await apiFetch('/api/customer-orders?status=all&limit=50')
      const json = await res.json()
      const newOrders: CustomerOrder[] = json.orders || []

      // كشف الطلبات الجديدة المخصصة لهذا الكاشير (status=pending وcashierCode يطابق)
      if (cashierCode && soundEnabled && lastOrderIds.size > 0) {
        const newForMe = newOrders.filter(o =>
          o.status === 'pending' &&
          o.cashierCode === cashierCode &&
          !lastOrderIds.has(o.id)
        )
        if (newForMe.length > 0) {
          playRingtone(3, 400)
          toast.info(`طلب جديد لك! (${newForMe.length})`, { duration: 5000 })
          setNewOrdersBadge(prev => prev + newForMe.length)
        }
      }

      setLastOrderIds(new Set(newOrders.map(o => o.id)))
      setOrders(newOrders)
    } catch {
      toast.error('تعذر جلب الطلبات')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [cashierCode, soundEnabled, lastOrderIds])

  useEffect(() => {
    fetchOrders()
    // تحديث تلقائي كل 10 ثوانٍ
    const interval = setInterval(fetchOrders, 10000)
    return () => clearInterval(interval)
  }, [fetchOrders])

  // تفعيل الصوت عند أول تفاعل (سياسة المتصفحات)
  useEffect(() => {
    const handleFirstInteraction = () => {
      enableSound()
      playSound('success')
    }
    window.addEventListener('click', handleFirstInteraction, { once: true })
    window.addEventListener('keydown', handleFirstInteraction, { once: true })
    return () => {
      window.removeEventListener('click', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  // منع تغيير الكود أثناء العرض (لإعادة تشغيل الكشف)
  useEffect(() => {
    prevCashierCode.current = cashierCode
  }, [cashierCode])

  const toggleSound = () => {
    const newEnabled = !soundEnabled
    setSoundEnabled(newEnabled)
    if (newEnabled) {
      enableSound()
      playSound('success')
      toast.success('تم تفعيل التنبيهات الصوتية')
    } else {
      toast.info('تم كتم التنبيهات الصوتية')
    }
  }

  // استلام الدفع - يحدّث paymentStatus=paid وstatus=confirmed
  const handleReceivePayment = async (order: CustomerOrder) => {
    setPayingOrderId(order.id)
    try {
      const res = await apiFetch(`/api/customer-orders/${order.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'confirmed',
          paymentStatus: 'paid',
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل استلام الدفع')
        playSound('error')
        return
      }

      // نغمة استلام الدفع
      playSound('payment_received')
      toast.success(`تم استلام دفع ${order.orderNumber} - ${formatCurrency(order.total)}`)

      // تحديث محلي
      const now = new Date().toISOString()
      setOrders(prev => prev.map(o =>
        o.id === order.id
          ? {
              ...o,
              status: 'confirmed',
              paymentStatus: 'paid',
              confirmedAt: o.confirmedAt || now,
              acceptedAt: o.acceptedAt || now,
            }
          : o
      ))
    } catch {
      toast.error('خطأ في الاتصال')
      playSound('error')
    } finally {
      setPayingOrderId(null)
    }
  }

  // فلترة الطلبات حسب التبويب
  // تبويب "تنتظر الدفع": status=pending فقط
  const pendingOrders = orders.filter(o => {
    if (o.status !== 'pending') return false
    if (filter === 'mine') {
      // طلباتي = cashierCode يطابق كودي، أو طلبات عامة بدون كود
      return o.cashierCode === cashierCode || !o.cashierCode
    }
    return true
  })

  // تبويب "تتبع الطلبات": كل الطلبات (مع الفلترة)
  const trackingOrders = orders.filter(o => {
    if (filter === 'mine') {
      return o.cashierCode === cashierCode || !o.cashierCode
    }
    return true
  })

  // تبويب "الطلبات المدفوعة اليوم"
  // الطلبات المدفوعة اليوم التي وصلت لهذا الكاشير (cashierCode يطابق أو عامة)
  const todayPaidOrders = orders.filter(o => {
    if (o.paymentStatus !== 'paid') return false
    // استخدام confirmedAt كوقت للدفع، أو fallback لـ acceptedAt أو updatedAt
    const paymentTime = o.confirmedAt || o.acceptedAt || o.updatedAt
    if (!isToday(paymentTime)) return false
    if (filter === 'mine') {
      return o.cashierCode === cashierCode || !o.cashierCode
    }
    return true
  })

  const todayTotal = todayPaidOrders.reduce((sum, o) => sum + o.total, 0)

  // ============ حالة عدم وجود كود كاشير ============
  if (!cashierCode) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center">
            <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">لا يوجد كود كاشير</h2>
            <p className="text-muted-foreground text-sm">
              لا يوجد كود كاشير مرتبط بحسابك. تواصل مع المدير لتفعيل الكود.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* رأس الكاشير - معلومات + كود الكاشير */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0">
                <Wallet className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-lg leading-tight">{user.name}</p>
                <div className="flex items-center gap-2 flex-wrap mt-1">
                  <Badge className="bg-primary text-primary-foreground">
                    كود الكاشير: {cashierCode}
                  </Badge>
                  <Badge variant="outline">{user.jobTitle || 'كاشير'}</Badge>
                </div>
              </div>
            </div>
            <div className="flex gap-2 items-center flex-wrap">
              {newOrdersBadge > 0 && (
                <Badge
                  className="bg-red-600 text-white animate-pulse cursor-pointer"
                  onClick={() => setNewOrdersBadge(0)}
                >
                  <Bell className="h-3 w-3 ml-1" />
                  {newOrdersBadge} طلب جديد
                </Badge>
              )}
              <Button
                variant={soundEnabled ? 'default' : 'outline'}
                size="sm"
                onClick={toggleSound}
              >
                {soundEnabled ? <Volume2 className="h-4 w-4 ml-1" /> : <VolumeX className="h-4 w-4 ml-1" />}
                <span className="hidden sm:inline">{soundEnabled ? 'الصوت مفعّل' : 'الصوت مغلق'}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={fetchOrders} disabled={refreshing}>
                {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* التبويبات */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="grid grid-cols-3 w-full max-w-2xl h-auto">
          <TabsTrigger value="pending" className="flex flex-col sm:flex-row items-center gap-1 py-2">
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              تنتظر الدفع
            </span>
            <Badge variant="secondary" className="text-xs">{pendingOrders.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="tracking" className="flex flex-col sm:flex-row items-center gap-1 py-2">
            <span className="flex items-center gap-1">
              <Package className="h-4 w-4" />
              تتبع الطلبات
            </span>
          </TabsTrigger>
          <TabsTrigger value="today" className="flex flex-col sm:flex-row items-center gap-1 py-2">
            <span className="flex items-center gap-1">
              <TrendingUp className="h-4 w-4" />
              مدفوعات اليوم
            </span>
            <Badge variant="secondary" className="text-xs">{todayPaidOrders.length}</Badge>
          </TabsTrigger>
        </TabsList>

        {/* ============ تبويب 1: الطلبات تنتظر الدفع ============ */}
        <TabsContent value="pending" className="space-y-3">
          <FilterBar filter={filter} setFilter={setFilter} count={pendingOrders.length} />

          {pendingOrders.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-12 w-12" />}
              title="لا توجد طلبات تنتظر الدفع"
              subtitle="ستظهر الطلبات الجديدة من الزبائن هنا تلقائياً"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {pendingOrders.map(order => (
                <PendingOrderCard
                  key={order.id}
                  order={order}
                  cashierCode={cashierCode}
                  onView={() => setViewOrder(order)}
                  onPay={() => handleReceivePayment(order)}
                  paying={payingOrderId === order.id}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ============ تبويب 2: تتبع الطلبات ============ */}
        <TabsContent value="tracking" className="space-y-3">
          <FilterBar filter={filter} setFilter={setFilter} count={trackingOrders.length} />

          {trackingOrders.length === 0 ? (
            <EmptyState
              icon={<Package className="h-12 w-12" />}
              title="لا توجد طلبات لعرضها"
              subtitle="ستظهر الطلبات النشطة هنا لمتابعة حالتها"
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {trackingOrders.map(order => (
                <TrackingOrderCard
                  key={order.id}
                  order={order}
                  onView={() => setViewOrder(order)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ============ تبويب 3: الطلبات المدفوعة اليوم ============ */}
        <TabsContent value="today" className="space-y-3">
          <FilterBar filter={filter} setFilter={setFilter} count={todayPaidOrders.length} />

          {/* بطاقة الإحصائيات */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Card className="bg-primary text-primary-foreground">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
                  <Wallet className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs opacity-90">إجمالي المبلغ المحصّل اليوم</p>
                  <p className="text-2xl font-bold">{formatCurrency(todayTotal)}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center flex-shrink-0">
                  <Receipt className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">عدد الطلبات المدفوعة</p>
                  <p className="text-2xl font-bold">{todayPaidOrders.length}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {todayPaidOrders.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-12 w-12" />}
              title="لا توجد مدفوعات اليوم"
              subtitle="ستظهر الطلبات التي تستلم دفعها اليوم هنا"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {todayPaidOrders.map(order => (
                <PaidOrderCard
                  key={order.id}
                  order={order}
                  onView={() => setViewOrder(order)}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* نافذة عرض التفاصيل */}
      <Dialog open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصيل الطلب {viewOrder?.orderNumber}</DialogTitle>
            <DialogDescription>معلومات الطلب الكاملة</DialogDescription>
          </DialogHeader>
          {viewOrder && <OrderDetails order={viewOrder} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewOrder(null)}>إغلاق</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============ شريط الفلترة ============
function FilterBar({ filter, setFilter, count }: {
  filter: 'mine' | 'all'
  setFilter: (f: 'mine' | 'all') => void
  count: number
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant={filter === 'mine' ? 'default' : 'outline'}
          onClick={() => setFilter('mine')}
        >
          طلباتي
        </Button>
        <Button
          size="sm"
          variant={filter === 'all' ? 'default' : 'outline'}
          onClick={() => setFilter('all')}
        >
          كل الطلبات
        </Button>
      </div>
      <span className="text-xs text-muted-foreground">
        {count} طلب
      </span>
    </div>
  )
}

// ============ حالة فارغة ============
function EmptyState({ icon, title, subtitle }: {
  icon: React.ReactNode
  title: string
  subtitle: string
}) {
  return (
    <Card>
      <CardContent className="p-8 text-center text-muted-foreground">
        <div className="flex justify-center mb-3 opacity-50">{icon}</div>
        <p className="font-medium">{title}</p>
        <p className="text-xs mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  )
}

// ============ بطاقة طلب بانتظار الدفع ============
function PendingOrderCard({ order, cashierCode, onView, onPay, paying }: {
  order: CustomerOrder
  cashierCode: string
  onView: () => void
  onPay: () => void
  paying: boolean
}) {
  const isForMe = order.cashierCode === cashierCode
  const isGeneral = !order.cashierCode

  return (
    <Card className={`overflow-hidden ${
      isForMe ? 'border-primary border-2' : isGeneral ? 'border-amber-300 border-2' : ''
    }`}>
      <CardContent className="p-4 space-y-3">
        {/* رأس البطاقة */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono font-bold text-sm truncate">{order.orderNumber}</p>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(order.createdAt)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {isForMe && (
              <Badge className="bg-primary text-primary-foreground text-xs">لي</Badge>
            )}
            {isGeneral && (
              <Badge variant="secondary" className="text-xs">عام</Badge>
            )}
            {!isForMe && !isGeneral && order.cashierCode && (
              <Badge variant="outline" className="text-xs">للكاشير {order.cashierCode}</Badge>
            )}
          </div>
        </div>

        {/* معلومات الزبون */}
        <div className="text-sm space-y-1">
          <p className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <span className="truncate">{order.customerName || 'زبون'}</span>
          </p>
          {order.tableNumber && (
            <p className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              طاولة {order.tableNumber}
            </p>
          )}
          {order.orderType === 'takeaway' && (
            <Badge variant="outline" className="text-xs">سفري</Badge>
          )}
        </div>

        {/* بنود الطلب */}
        <div className="border-t pt-2 space-y-1 max-h-32 overflow-y-auto">
          {order.items.map((item, i) => (
            <div key={i} className="flex items-start gap-2 text-sm">
              <span className="font-bold text-primary flex-shrink-0">{item.quantity}×</span>
              <div className="flex-1 min-w-0">
                <p className="truncate">{item.name}</p>
                {item.notes && (
                  <p className="text-xs text-amber-600 truncate">ملاحظة: {item.notes}</p>
                )}
              </div>
              <span className="text-muted-foreground text-xs flex-shrink-0">
                {formatCurrency(item.total)}
              </span>
            </div>
          ))}
        </div>

        {/* الإجمالي */}
        <div className="border-t pt-2 flex justify-between items-center">
          <span className="text-sm text-muted-foreground">الإجمالي</span>
          <span className="font-bold text-lg">{formatCurrency(order.total)}</span>
        </div>

        {/* الأزرار */}
        <div className="flex gap-2">
          <Button
            className="flex-1 bg-emerald-500 hover:bg-emerald-600"
            onClick={onPay}
            disabled={paying}
          >
            {paying ? (
              <>
                <Loader2 className="h-4 w-4 ml-1 animate-spin" /> جارٍ...
              </>
            ) : (
              <>
                <Wallet className="h-4 w-4 ml-1" /> استلام الدفع
              </>
            )}
          </Button>
          <Button variant="outline" size="icon" onClick={onView} aria-label="عرض التفاصيل">
            <Eye className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ============ بطاقة تتبع الطلب ============
function TrackingOrderCard({ order, onView }: {
  order: CustomerOrder
  onView: () => void
}) {
  const currentStep = getCurrentStep(order)
  const isCancelled = order.status === 'cancelled'
  const isPaid = order.paymentStatus === 'paid'

  return (
    <Card className={isCancelled ? 'opacity-60' : ''}>
      <CardContent className="p-4 space-y-3">
        {/* رأس البطاقة */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono font-bold text-sm">{order.orderNumber}</p>
            <p className="text-xs text-muted-foreground truncate">
              {order.customerName || 'زبون'}
              {order.tableNumber && ` • طاولة ${order.tableNumber}`}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {STATUS_CONFIG[order.status] && (
              <Badge className={`${STATUS_CONFIG[order.status].color} text-white text-xs`}>
                {STATUS_CONFIG[order.status].icon}
                {STATUS_CONFIG[order.status].label}
              </Badge>
            )}
            {PAYMENT_STATUS_CONFIG[order.paymentStatus] && (
              <Badge variant="outline" className="text-xs">
                {PAYMENT_STATUS_CONFIG[order.paymentStatus].label}
              </Badge>
            )}
          </div>
        </div>

        {/* شريط التتبع */}
        {!isCancelled ? (
          <div className="border-t pt-3">
            <div className="flex items-start">
              {TRACKING_STEPS.map((step, idx) => {
                const stepNum = idx + 1
                const isDone = currentStep >= stepNum
                const isCurrent = currentStep === stepNum
                return (
                  <div key={step.id} className="flex-1 flex flex-col items-center relative">
                    {/* خط الوصل */}
                    {idx > 0 && (
                      <div
                        className={`absolute right-1/2 top-2 w-full h-0.5 -translate-y-1/2 ${
                          currentStep >= stepNum ? 'bg-emerald-500' : 'bg-muted'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {/* الدائرة */}
                    <div
                      className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                        isDone
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : isCurrent
                          ? 'bg-amber-500 border-amber-500 text-white animate-pulse'
                          : 'bg-background border-muted text-muted-foreground'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <span className="text-[10px] font-bold">{stepNum}</span>
                      )}
                    </div>
                    {/* التسمية */}
                    <p
                      className={`text-[10px] text-center mt-1 leading-tight ${
                        isDone ? 'font-semibold' : 'text-muted-foreground'
                      }`}
                    >
                      {/* عرض "بانتظار الدفع" للمرحلة 2 إذا لم يُدفع */}
                      {stepNum === 2 && !isPaid && !isDone
                        ? 'بانتظار الدفع'
                        : step.label}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="border-t pt-3 text-center">
            <Badge className="bg-red-500 text-white">
              <X className="h-3 w-3 ml-1" /> تم إلغاء الطلب
            </Badge>
          </div>
        )}

        {/* معلومات سفلية */}
        <div className="border-t pt-2 flex justify-between items-center text-xs">
          <span className="text-muted-foreground">{formatDateTime(order.createdAt)}</span>
          <span className="font-bold">{formatCurrency(order.total)}</span>
        </div>

        <Button variant="outline" size="sm" className="w-full" onClick={onView}>
          <Eye className="h-4 w-4 ml-1" /> عرض التفاصيل
        </Button>
      </CardContent>
    </Card>
  )
}

// ============ بطاقة طلب مدفوع اليوم ============
function PaidOrderCard({ order, onView }: {
  order: CustomerOrder
  onView: () => void
}) {
  const paymentTime = order.confirmedAt || order.acceptedAt || order.updatedAt
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-mono font-bold text-sm truncate">{order.orderNumber}</p>
            <p className="text-xs text-muted-foreground truncate">
              {order.customerName || 'زبون'}
              {order.tableNumber && ` • طاولة ${order.tableNumber}`}
            </p>
          </div>
          <Badge className="bg-emerald-500 text-white text-xs flex-shrink-0">
            <CheckCircle2 className="h-3 w-3 ml-1" /> مدفوع
          </Badge>
        </div>

        <div className="border-t pt-2 flex justify-between items-center">
          <div>
            <p className="text-xs text-muted-foreground">المبلغ</p>
            <p className="font-bold text-emerald-600">{formatCurrency(order.total)}</p>
          </div>
          <div className="text-left">
            <p className="text-xs text-muted-foreground">وقت الدفع</p>
            <p className="text-xs">{formatDateTime(paymentTime)}</p>
          </div>
        </div>

        <Button variant="outline" size="sm" className="w-full" onClick={onView}>
          <Eye className="h-4 w-4 ml-1" /> عرض التفاصيل
        </Button>
      </CardContent>
    </Card>
  )
}

// ============ تفاصيل الطلب (في نافذة منبثقة) ============
function OrderDetails({ order }: { order: CustomerOrder }) {
  return (
    <div className="space-y-4">
      {/* المعلومات الأساسية */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-muted-foreground text-xs">رقم الطلب</p>
          <p className="font-bold font-mono">{order.orderNumber}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">الحالة</p>
          {STATUS_CONFIG[order.status] && (
            <Badge className={`${STATUS_CONFIG[order.status].color} text-white`}>
              {STATUS_CONFIG[order.status].icon}
              {STATUS_CONFIG[order.status].label}
            </Badge>
          )}
        </div>
        <div>
          <p className="text-muted-foreground text-xs">الزبون</p>
          <p>{order.customerName || '-'}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">الهاتف</p>
          <p dir="ltr" className="text-right">{order.customerPhone || '-'}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">الطاولة</p>
          <p>{order.tableNumber || '-'}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">نوع الطلب</p>
          <p>{order.orderType === 'takeaway' ? 'سفري' : 'داخل المحل'}</p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">طريقة الدفع</p>
          <p>
            {order.paymentMethod === 'cash' ? 'نقداً'
              : order.paymentMethod === 'wallet' ? 'محفظة'
              : order.paymentMethod === 'card' ? 'بطاقة'
              : order.paymentMethod === 'transfer' ? 'تحويل'
              : order.paymentMethod}
          </p>
        </div>
        <div>
          <p className="text-muted-foreground text-xs">حالة الدفع</p>
          {PAYMENT_STATUS_CONFIG[order.paymentStatus] && (
            <Badge className={`${PAYMENT_STATUS_CONFIG[order.paymentStatus].color} text-white`}>
              {PAYMENT_STATUS_CONFIG[order.paymentStatus].label}
            </Badge>
          )}
        </div>
        {order.cashierCode && (
          <div>
            <p className="text-muted-foreground text-xs">كود الكاشير</p>
            <p className="font-mono">{order.cashierCode}</p>
          </div>
        )}
        <div>
          <p className="text-muted-foreground text-xs">تاريخ الطلب</p>
          <p>{formatDateTime(order.createdAt)}</p>
        </div>
      </div>

      {/* البنود */}
      <div className="border-t pt-3">
        <p className="font-bold mb-2">البنود ({order.items.length})</p>
        <div className="space-y-2 max-h-60 overflow-y-auto">
          {order.items.map((item, i) => (
            <div key={i} className="flex items-start justify-between gap-2 text-sm border-b pb-2">
              <div className="flex-1 min-w-0">
                <p>
                  <span className="font-bold text-primary">{item.quantity}×</span>{' '}
                  {item.name}
                </p>
                {item.notes && (
                  <p className="text-xs text-amber-600">ملاحظة: {item.notes}</p>
                )}
                {item.customizations && (
                  <p className="text-xs text-muted-foreground">
                    {(() => {
                      try {
                        const cs = JSON.parse(item.customizations)
                        const vals = Object.values(cs).flat() as Array<{ name?: string }>
                        return vals.map(c => c.name).filter(Boolean).join('، ')
                      } catch {
                        return null
                      }
                    })()}
                  </p>
                )}
              </div>
              <span className="font-medium flex-shrink-0">{formatCurrency(item.total)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* الإجمالي */}
      <div className="border-t pt-3 space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">المجموع الفرعي</span>
          <span>{formatCurrency(order.subtotal)}</span>
        </div>
        {order.tip > 0 && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">الإكرامية</span>
            <span>{formatCurrency(order.tip)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-lg">
          <span>الإجمالي</span>
          <span>{formatCurrency(order.total)}</span>
        </div>
      </div>
    </div>
  )
}
