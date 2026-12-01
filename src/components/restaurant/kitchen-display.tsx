'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  Loader2, Clock, ChefHat, Package, CheckCircle2, Bell,
  RefreshCw, X, AlertCircle, Utensils, Volume2, VolumeX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card, CardContent,
} from '@/components/ui/card'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api-client'
import { formatDateTime } from '@/lib/format'
import { playSound, playRingtone, enableSound } from '@/lib/sounds'
import type { AppUser } from './app'

type OrderItem = {
  id: string
  name: string
  quantity: number
  price: number
  total: number
  notes: string | null
  customizations?: string | null
}

type KitchenOrder = {
  id: string
  orderNumber: string
  customerName: string | null
  customerPhone: string | null
  tableNumber: string | null
  orderType: string
  status: string
  itemCount: number
  createdAt: string
  confirmedAt: string | null
  preparingAt: string | null
  readyAt: string | null
  items: OrderItem[]
}

const STATUS_CONFIG = {
  pending: { label: 'بانتظار التأكيد', color: 'bg-amber-500', icon: <Clock className="h-4 w-4" /> },
  confirmed: { label: 'تم التأكيد', color: 'bg-blue-500', icon: <CheckCircle2 className="h-4 w-4" /> },
  preparing: { label: 'قيد التحضير', color: 'bg-purple-500', icon: <ChefHat className="h-4 w-4" /> },
  ready: { label: 'جاهز للتقديم', color: 'bg-emerald-500', icon: <Package className="h-4 w-4" /> },
  completed: { label: 'تم التقديم', color: 'bg-green-600', icon: <CheckCircle2 className="h-4 w-4" /> },
  cancelled: { label: 'ملغى', color: 'bg-red-500', icon: <X className="h-4 w-4" /> },
}

// حساب الوقت المنقضي من تاريخ إنشاء الطلب
function timeAgo(dateString: string): string {
  const diff = Date.now() - new Date(dateString).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'الآن'
  if (mins < 60) return `${mins} دقيقة`
  const hours = Math.floor(mins / 60)
  return `${hours} س ${mins % 60} د`
}

// تحديد لون البطاقة حسب الوقت المنقضي
function getTimeColor(createdAt: string): string {
  const mins = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000)
  if (mins >= 20) return 'border-red-500 border-2 animate-pulse' // طارئ
  if (mins >= 10) return 'border-orange-500 border-2' // تحذير
  return 'border-border'
}

export default function KitchenDisplay({ user }: { user: AppUser }) {
  const [orders, setOrders] = useState<KitchenOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'active' | 'all'>('active')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [lastOrderCount, setLastOrderCount] = useState(0)
  const [lastOrderIds, setLastOrderIds] = useState<Set<string>>(new Set())
  const [refreshing, setRefreshing] = useState(false)
  const [newOrdersBadge, setNewOrdersBadge] = useState(0)
  const prevSoundRef = useRef(true)

  const fetchOrders = useCallback(async () => {
    setRefreshing(true)
    try {
      // جلب الطلبات النشطة فقط (pending, confirmed, preparing, ready)
      const statusParam = filter === 'active' ? 'active' : 'all'
      const res = await apiFetch(`/api/customer-orders?status=${statusParam}&limit=50`)
      const json = await res.json()
      const newOrders = json.orders || []

      // كشف الطلبات الجديدة (التي لم تكن موجودة من قبل)
      const currentIds = new Set(newOrders.map((o: KitchenOrder) => o.id))
      const newPendingOrders = newOrders.filter((o: KitchenOrder) =>
        o.status === 'pending' && !lastOrderIds.has(o.id)
      )

      // تنبيه صوتي للطلبات الجديدة (الحالة pending فقط)
      if (soundEnabled && newPendingOrders.length > 0 && lastOrderIds.size > 0) {
        // تشغيل رنين متكرر للطلب الجديد
        playRingtone(3, 400)
        toast.info(`🔔 طلب جديد! (${newPendingOrders.length})`, {
          duration: 5000,
        })
        setNewOrdersBadge(prev => prev + newPendingOrders.length)
      }

      // تنبيه للطلبات التي انتقلت لحالة "جاهز" (للمطعم)
      const readyOrders = newOrders.filter((o: KitchenOrder) =>
        o.status === 'ready' && lastOrderIds.has(o.id)
      )
      // لا نحتاج لتنبيه هنا لأن المناول هو من يضعه جاهز

      setLastOrderIds(currentIds)
      setLastOrderCount(newOrders.length)
      setOrders(newOrders)
    } catch {
      toast.error('تعذر جلب الطلبات')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [filter, soundEnabled, lastOrderIds])

  useEffect(() => {
    fetchOrders()
    // تحديث كل 10 ثوانٍ
    const interval = setInterval(fetchOrders, 10000)
    return () => clearInterval(interval)
  }, [fetchOrders])

  // تفعيل الصوت عند أول تفاعل (سياسة المتصفحات)
  useEffect(() => {
    const handleFirstInteraction = () => {
      enableSound()
      // تشغيل صوت تأكيد تفعيل الصوت
      playSound('success')
    }
    window.addEventListener('click', handleFirstInteraction, { once: true })
    window.addEventListener('keydown', handleFirstInteraction, { once: true })
    return () => {
      window.removeEventListener('click', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  // إعادة تعيين شارة الطلبات الجديدة عند النقر عليها
  const handleNewOrdersBadgeClick = () => {
    setNewOrdersBadge(0)
  }

  const toggleSound = () => {
    const newEnabled = !soundEnabled
    setSoundEnabled(newEnabled)
    if (newEnabled) {
      enableSound()
      playSound('success')
      toast.success('🔊 تم تفعيل التنبيهات الصوتية')
    } else {
      toast.info('🔇 تم كتم التنبيهات الصوتية')
    }
  }

  const updateStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await apiFetch(`/api/customer-orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل تحديث الحالة')
        playSound('error')
        return
      }

      // تشغيل أصوات حسب الحالة الجديدة
      if (newStatus === 'confirmed') {
        playSound('order_confirmed')
      } else if (newStatus === 'preparing') {
        playSound('order_preparing')
      } else if (newStatus === 'ready') {
        playSound('order_ready')
      } else if (newStatus === 'completed') {
        playSound('order_completed')
      } else if (newStatus === 'cancelled') {
        playSound('order_cancelled')
      }

      toast.success(`تم تحديث الطلب إلى: ${STATUS_CONFIG[newStatus as keyof typeof STATUS_CONFIG]?.label}`)

      // تحديث القائمة محلياً
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
    } catch {
      toast.error('خطأ في الاتصال')
      playSound('error')
    }
  }

  // تجميع الطلبات حسب الحالة
  const ordersByStatus = {
    pending: orders.filter(o => o.status === 'pending'),
    confirmed: orders.filter(o => o.status === 'confirmed'),
    preparing: orders.filter(o => o.status === 'preparing'),
    ready: orders.filter(o => o.status === 'ready'),
  }

  const columns = [
    { key: 'pending', title: 'بانتظار التأكيد', color: 'bg-amber-500', orders: ordersByStatus.pending },
    { key: 'confirmed', title: 'تم التأكيد', color: 'bg-blue-500', orders: ordersByStatus.confirmed },
    { key: 'preparing', title: 'قيد التحضير', color: 'bg-purple-500', orders: ordersByStatus.preparing },
    { key: 'ready', title: 'جاهز للتقديم', color: 'bg-emerald-500', orders: ordersByStatus.ready },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 lg:p-6">
      {/* الرأس */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Utensils className="h-6 w-6 text-primary" />
            غرفة المناولة - {user.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            عرض طلبات الزبائن - {orders.length} طلب نشط
          </p>
        </div>
        <div className="flex gap-2 items-center">
          <Button
            variant={soundEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={toggleSound}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 ml-1" /> : <VolumeX className="h-4 w-4 ml-1" />}
            {soundEnabled ? 'الصوت مفعّل' : 'الصوت مغلق'}
            {newOrdersBadge > 0 && (
              <Badge className="ml-2 bg-red-600 text-white animate-pulse" onClick={handleNewOrdersBadgeClick}>
                {newOrdersBadge} جديد
              </Badge>
            )}
          </Button>
          <Button
            variant={filter === 'active' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('active')}
          >
            النشطة فقط
          </Button>
          <Button
            variant={filter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            الكل
          </Button>
          <Button variant="outline" size="sm" onClick={fetchOrders} disabled={refreshing}>
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* الأعمدة */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {columns.map(column => (
          <div key={column.key} className="space-y-3">
            {/* عنوان العمود */}
            <div className={`${column.color} text-white p-3 rounded-lg sticky top-0 z-10`}>
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm">{column.title}</h2>
                <Badge className="bg-white/20 text-white border-0">
                  {column.orders.length}
                </Badge>
              </div>
            </div>

            {/* بطاقات الطلبات */}
            <div className="space-y-2">
              {column.orders.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm border-2 border-dashed rounded-lg">
                  لا توجد طلبات
                </div>
              ) : (
                column.orders.map(order => (
                  <Card
                    key={order.id}
                    className={`overflow-hidden ${getTimeColor(order.createdAt)}`}
                  >
                    <CardContent className="p-3">
                      {/* رأس البطاقة */}
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-mono font-bold text-sm">{order.orderNumber}</p>
                          <p className="text-xs text-muted-foreground">
                            {order.customerName || 'زبون'}
                            {order.tableNumber && ` • طاولة ${order.tableNumber}`}
                            {order.orderType === 'takeaway' && ' 🛍️ سفري'}
                          </p>
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-bold text-primary">
                            ⏱️ {timeAgo(order.createdAt)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {order.itemCount} طبق
                          </p>
                        </div>
                      </div>

                      {/* البنود */}
                      <div className="space-y-1 mb-2 border-t pt-2">
                        {order.items.map((item, i) => (
                          <div key={i} className="text-sm">
                            <div className="flex items-start gap-2">
                              <span className="font-bold text-primary flex-shrink-0">
                                {item.quantity}×
                              </span>
                              <div className="flex-1">
                                <p className="font-semibold">{item.name}</p>
                                {item.notes && (
                                  <p className="text-xs text-amber-600">📝 {item.notes}</p>
                                )}
                                {item.customizations && (
                                  <p className="text-xs text-muted-foreground">
                                    {(() => {
                                      try {
                                        const cs = JSON.parse(item.customizations)
                                        return Object.values(cs).flat().map((c: any) => c.name).join('، ')
                                      } catch { return null }
                                    })()}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* أزرار الإجراءات */}
                      <div className="flex gap-1 pt-2 border-t">
                        {order.status === 'pending' && (
                          <Button
                            size="sm"
                            className="flex-1 bg-blue-500 hover:bg-blue-600"
                            onClick={() => updateStatus(order.id, 'confirmed')}
                          >
                            <CheckCircle2 className="h-4 w-4 ml-1" /> تأكيد
                          </Button>
                        )}
                        {order.status === 'confirmed' && (
                          <Button
                            size="sm"
                            className="flex-1 bg-purple-500 hover:bg-purple-600"
                            onClick={() => updateStatus(order.id, 'preparing')}
                          >
                            <ChefHat className="h-4 w-4 ml-1" /> بدء التحضير
                          </Button>
                        )}
                        {order.status === 'preparing' && (
                          <Button
                            size="sm"
                            className="flex-1 bg-emerald-500 hover:bg-emerald-600"
                            onClick={() => updateStatus(order.id, 'ready')}
                          >
                            <Package className="h-4 w-4 ml-1" /> جاهز
                          </Button>
                        )}
                        {order.status === 'ready' && (
                          <Button
                            size="sm"
                            className="flex-1 bg-green-600 hover:bg-green-700"
                            onClick={() => updateStatus(order.id, 'completed')}
                          >
                            <CheckCircle2 className="h-4 w-4 ml-1" /> تم التقديم
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => updateStatus(order.id, 'cancelled')}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* تنبيه الطلبات المتأخرة */}
      {orders.filter(o => {
        const mins = Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000)
        return mins >= 20 && o.status !== 'completed' && o.status !== 'cancelled'
      }).length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-pulse">
          <AlertCircle className="h-5 w-5" />
          <span className="font-bold">
            {orders.filter(o => Math.floor((Date.now() - new Date(o.createdAt).getTime()) / 60000) >= 20).length} طلب متأخر!
          </span>
        </div>
      )}
    </div>
  )
}
