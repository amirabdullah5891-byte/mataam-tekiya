'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from 'react'
import {
  Loader2, Wallet, RefreshCw, Eye, CheckCircle2, Clock, ChefHat, Package,
  X, AlertCircle, Volume2, VolumeX, TrendingUp, Receipt,
  User, Calendar, Bell, ShoppingCart, Search, Plus, Minus, Trash2,
  Send, Utensils, Flame, ShoppingBag, Hash, Phone, MapPin,
  Coins, ArrowLeft, Printer, BadgeCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api-client'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { playSound, playRingtone, enableSound } from '@/lib/sounds'
import { getDishImage } from '@/lib/dish-images'
import type { AppUser } from './app'

// ============================================================
//                    الأنواع (Types)
// ============================================================

type Customization = {
  id: string
  type: string // addon | size | spice_level | option
  name: string
  price: number
  isRequired: boolean
  sortOrder: number
  isActive: boolean
}

type MenuItem = {
  id: string
  name: string
  category: string
  price: number
  discountedPrice?: number
  description: string | null
  imageUrl: string | null
  isAvailable: boolean
  isVegetarian?: boolean
  isSpicy?: boolean
  isNew?: boolean
  isChefSpecial?: boolean
  isBestSeller?: boolean
  customizations?: Customization[]
}

type CartItem = {
  menuItemId: string
  name: string
  price: number
  quantity: number
  customizations?: { id: string; name: string; price: number; type: string }[]
  customizationsPrice?: number
  notes?: string
}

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
  orderSource?: string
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

// ============================================================
//                إعداد الحالات والتنسيقات
// ============================================================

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

// ============================================================
//                المكوّن الرئيسي
// ============================================================

export default function CashierPOS({ user }: { user: AppUser }) {
  const cashierCode = user.cashierCode || null

  const [tab, setTab] = useState<'pos' | 'pending' | 'tracking' | 'today'>('pos')
  const [filter, setFilter] = useState<'mine' | 'all'>('mine')
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const soundRef = useRef(true) // مرجع للوصول للقيمة في useCallback بدون تبعيات
  const [viewOrder, setViewOrder] = useState<CustomerOrder | null>(null)
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null)
  const [generatingInvoiceFor, setGeneratingInvoiceFor] = useState<string | null>(null)
  const [lastOrderIds, setLastOrderIds] = useState<Set<string>>(new Set())
  const lastOrderIdsRef = useRef<Set<string>>(new Set()) // مرجع للوصول للقيمة في useCallback بدون تبعيات
  const [newOrdersBadge, setNewOrdersBadge] = useState(0)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [menuLoading, setMenuLoading] = useState(true)
  const [menuSearch, setMenuSearch] = useState('')
  const [menuCategory, setMenuCategory] = useState<string>('all')
  const [cart, setCart] = useState<CartItem[]>([])
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null)
  const [customizeOpen, setCustomizeOpen] = useState(false)
  // بيانات الزبون
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway'>('dine_in')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer' | 'wallet'>('cash')
  const [orderNotes, setOrderNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const prevCashierCode = useRef<string | null>(cashierCode)

  // ============ جلب المنيو العام ============
  const fetchMenu = useCallback(async () => {
    setMenuLoading(true)
    try {
      const res = await fetch('/api/public/menu')
      const json = await res.json()
      const items: MenuItem[] = json.items || []
      setMenuItems(items)
    } catch {
      toast.error('تعذر جلب المنيو')
    } finally {
      setMenuLoading(false)
    }
  }, [])

  // ============ جلب الطلبات ============
  const fetchOrders = useCallback(async () => {
    setRefreshing(true)
    try {
      const res = await apiFetch('/api/customer-orders?status=all&limit=100')
      const json = await res.json()
      const newOrders: CustomerOrder[] = json.orders || []

      // كشف الطلبات الجديدة من الزبائن (status=pending و orderSource='customer')
      // استخدام refs بدلاً من state لتجنب إعادة التحميل
      if (soundRef.current && lastOrderIdsRef.current.size > 0) {
        const newFromCustomers = newOrders.filter(o =>
          o.status === 'pending' &&
          (o.orderSource === 'customer' || !o.orderSource) &&
          !lastOrderIdsRef.current.has(o.id)
        )
        if (newFromCustomers.length > 0) {
          playRingtone(3, 400)
          toast.info(`طلب جديد من زبون! (${newFromCustomers.length})`, { duration: 5000 })
          setNewOrdersBadge(prev => prev + newFromCustomers.length)
        }
      }

      lastOrderIdsRef.current = new Set(newOrders.map(o => o.id))
      setOrders(newOrders)
    } catch {
      // تجاهل أخطاء التحديث التلقائي
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, []) // لا توجد تبعيات - لن تتغير

  // تحميل أولي + تحديث تلقائي
  useEffect(() => {
    fetchMenu()
    fetchOrders()
    // تحديث تلقائي كل 10 ثوانٍ (بدون إعادة تحميل المنيو)
    const interval = setInterval(fetchOrders, 10000)
    return () => clearInterval(interval)
  }, []) // فارغة - تعمل مرة واحدة فقط

  // تفعيل الصوت عند أول تفاعل (سياسة المتصفحات)
  useEffect(() => {
    const handleFirstInteraction = () => {
      enableSound()
    }
    window.addEventListener('click', handleFirstInteraction, { once: true })
    window.addEventListener('keydown', handleFirstInteraction, { once: true })
    return () => {
      window.removeEventListener('click', handleFirstInteraction)
      window.removeEventListener('keydown', handleFirstInteraction)
    }
  }, [])

  useEffect(() => {
    prevCashierCode.current = cashierCode
  }, [cashierCode])

  const toggleSound = () => {
    const newEnabled = !soundEnabled
    setSoundEnabled(newEnabled)
    soundRef.current = newEnabled // تحديث المرجع
    if (newEnabled) {
      enableSound()
      playSound('success')
      toast.success('تم تفعيل التنبيهات الصوتية')
    } else {
      toast.info('تم كتم التنبيهات الصوتية')
    }
  }

  // ============ استلام الدفع ============
  const handleReceivePayment = async (order: CustomerOrder) => {
    setPayingOrderId(order.id)
    try {
      // 1. استلام الدفع (تحديث حالة الطلب)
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

      playSound('payment_received')
      toast.success(`تم استلام دفع ${order.orderNumber} - ${formatCurrency(order.total)}`)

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

      // 2. استخراج فاتورة تلقائياً بعد الدفع
      try {
        const invRes = await apiFetch(`/api/customer-orders/${order.id}/invoice`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        })
        const invJson = await invRes.json()
        if (invRes.ok && invJson.invoice?.id) {
          toast.success(`تم استخراج الفاتورة ${invJson.invoice.invoiceNumber}`)
          // فتح نافذة طباعة الفاتورة
          window.open(`/api/invoices/${invJson.invoice.id}/print`, '_blank')
        }
      } catch {
        toast.error('تم الدفع لكن فشل استخراج الفاتورة')
      }
    } catch {
      toast.error('خطأ في الاتصال')
      playSound('error')
    } finally {
      setPayingOrderId(null)
    }
  }

  // ============ استخراج الفاتورة ============
  const handlePrintInvoice = async (order: CustomerOrder) => {
    setGeneratingInvoiceFor(order.id)
    try {
      const res = await apiFetch(`/api/customer-orders/${order.id}/invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في استخراج الفاتورة')
        playSound('error')
        return
      }

      playSound('success')
      toast.success(json.message || `تم استخراج فاتورة ${json.invoice?.invoiceNumber || ''}`)

      // فتح نافذة طباعة الفاتورة
      if (json.invoice?.id) {
        window.open(`/api/invoices/${json.invoice.id}/print`, '_blank')
      }
    } catch {
      toast.error('خطأ في الاتصال')
      playSound('error')
    } finally {
      setGeneratingInvoiceFor(null)
    }
  }

  // ============ فلترة الطلبات ============
  // طلبات الزبون (من المنيو) تصدر فقط للكاشير الذي اختاره الزبون
  // طلبات الكاشier (من POS) يراها الكاشير الذي أنشأها
  const mineOrAll = (o: CustomerOrder) => {
    if (filter === 'mine') {
      // الطلب مخصص لي إذا: cashierCode يطابق كودي
      // أو الطلب من كاشير (orderSource=cashier) وأنشأته أنا (waiterName يطابق اسمي)
      return o.cashierCode === cashierCode ||
             (o.orderSource === 'cashier' && o.waiterName === user.name)
    }
    return true // فلتر "الكل" - يعرض كل الطلبات
  }

  const pendingOrders = orders.filter(o => {
    if (o.status !== 'pending') return false
    return mineOrAll(o)
  })

  const trackingOrders = orders.filter(o => mineOrAll(o))

  const todayPaidOrders = orders.filter(o => {
    if (o.paymentStatus !== 'paid') return false
    const paymentTime = o.confirmedAt || o.acceptedAt || o.updatedAt
    if (!isToday(paymentTime)) return false
    return mineOrAll(o)
  })

  const todayTotal = todayPaidOrders.reduce((sum, o) => sum + o.total, 0)
  const avgOrder = todayPaidOrders.length > 0 ? todayTotal / todayPaidOrders.length : 0

  // ============ السلة ============
  const cartCount = cart.reduce((s, it) => s + it.quantity, 0)
  const cartSubtotal = cart.reduce(
    (s, it) => s + (it.price + (it.customizationsPrice || 0)) * it.quantity,
    0
  )
  const cartTotal = cartSubtotal

  const handleAddClick = (item: MenuItem) => {
    if (!item.isAvailable) {
      toast.error('هذا الصنف غير متاح حالياً')
      return
    }
    if (item.customizations && item.customizations.length > 0) {
      setCustomizeItem(item)
      setCustomizeOpen(true)
    } else {
      addSimpleItem(item)
    }
  }

  const addSimpleItem = (item: MenuItem) => {
    const effectivePrice = item.discountedPrice ?? item.price
    setCart(prev => {
      const existing = prev.find(c => c.menuItemId === item.id && !c.customizations?.length)
      if (existing) {
        return prev.map(c =>
          c.menuItemId === item.id && !c.customizations?.length
            ? { ...c, quantity: c.quantity + 1 }
            : c
        )
      }
      return [...prev, {
        menuItemId: item.id,
        name: item.name,
        price: effectivePrice,
        quantity: 1,
      }]
    })
    playSound('success')
    toast.success(`أضيف: ${item.name}`)
  }

  const addCustomizedItem = (
    item: MenuItem,
    selectedCustomizations: Customization[],
    customNotes: string
  ) => {
    const effectivePrice = item.discountedPrice ?? item.price
    const customizationsPrice = selectedCustomizations.reduce((s, c) => s + c.price, 0)
    const newCartItem: CartItem = {
      menuItemId: item.id,
      name: item.name,
      price: effectivePrice,
      quantity: 1,
      customizations: selectedCustomizations.map(c => ({
        id: c.id,
        name: c.name,
        price: c.price,
        type: c.type,
      })),
      customizationsPrice,
      notes: customNotes.trim() || undefined,
    }
    setCart(prev => [...prev, newCartItem])
    playSound('success')
    toast.success(`أضيف: ${item.name}`)
    setCustomizeOpen(false)
    setCustomizeItem(null)
  }

  const updateQty = (index: number, delta: number) => {
    setCart(prev =>
      prev
        .map((c, i) => i === index ? { ...c, quantity: Math.max(0, c.quantity + delta) } : c)
        .filter(c => c.quantity > 0)
    )
  }

  const removeFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index))
  }

  const clearCart = () => {
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setTableNumber('')
    setOrderNotes('')
    setOrderType('dine_in')
    setPaymentMethod('cash')
  }

  // ============ إرسال الطلب من POS ============
  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      toast.error('السلة فارغة')
      playSound('error')
      return
    }
    if (orderType === 'takeaway' && !customerPhone.trim()) {
      toast.error('رقم الهاتف مطلوب للطلبات السفرية')
      playSound('error')
      return
    }

    setSubmitting(true)
    try {
      const res = await apiFetch('/api/public/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          tableNumber: tableNumber.trim(),
          items: cart,
          paymentMethod,
          notes: orderNotes.trim(),
          orderType,
          waiterName: user.name,
          orderSource: 'cashier', // الطلب من الكاشير
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.error || 'فشل في إرسال الطلب')
      }

      playSound('success')
      toast.success(`تم إنشاء الطلب ${json.order?.orderNumber} بنجاح`)

      // تنظيف السلة
      clearCart()

      // الانتقال لتبويب الطلبات تنتظر الدفع لرؤية الطلب الجديد
      setTab('pending')

      // تحديث القائمة
      fetchOrders()
    } catch (e: any) {
      toast.error(e.message || 'فشل في إرسال الطلب')
      playSound('error')
    } finally {
      setSubmitting(false)
    }
  }

  // ============ فلترة المنيو ============
  const categories = useMemo(() => {
    const set = new Set<string>()
    menuItems.forEach(m => set.add(m.category))
    return ['all', ...Array.from(set)]
  }, [menuItems])

  const filteredMenu = useMemo(() => {
    let items = menuItems
    if (menuCategory !== 'all') {
      items = items.filter(m => m.category === menuCategory)
    }
    if (menuSearch.trim()) {
      const q = menuSearch.trim().toLowerCase()
      items = items.filter(m =>
        m.name.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
      )
    }
    return items
  }, [menuItems, menuCategory, menuSearch])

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

  if (loading && orders.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* ============ رأس الكاشير ============ */}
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
                    <Hash className="h-3 w-3 ml-1" />
                    {cashierCode}
                  </Badge>
                  <Badge variant="outline">
                    {user.jobTitle || 'كاشير'}
                  </Badge>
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

      {/* ============ التبويبات ============ */}
      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="grid grid-cols-2 lg:grid-cols-4 w-full h-auto">
          <TabsTrigger value="pos" className="flex flex-col sm:flex-row items-center gap-1 py-2">
            <span className="flex items-center gap-1">
              <ShoppingCart className="h-4 w-4" />
              إنشاء طلب
            </span>
            {cartCount > 0 && (
              <Badge variant="secondary" className="text-xs">{cartCount}</Badge>
            )}
          </TabsTrigger>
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

        {/* ============ تبويب 1: إنشاء طلب (POS) ============ */}
        <TabsContent value="pos" className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* المنيو */}
            <div className="lg:col-span-2 space-y-3">
              {/* البحث والفلترة */}
              <Card>
                <CardContent className="p-3 space-y-2">
                  <div className="relative">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="ابحث عن طبق..."
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      className="pr-9"
                    />
                  </div>
                  <div className="flex gap-1 flex-wrap">
                    {categories.map(cat => (
                      <Button
                        key={cat}
                        size="sm"
                        variant={menuCategory === cat ? 'default' : 'outline'}
                        onClick={() => setMenuCategory(cat)}
                      >
                        {cat === 'all' ? 'الكل' : cat}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* قائمة الأصناف */}
              {menuLoading ? (
                <div className="flex items-center justify-center min-h-[300px]">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredMenu.length === 0 ? (
                <EmptyState
                  icon={<Utensils className="h-12 w-12" />}
                  title="لا توجد أصناف"
                  subtitle="جرب تغيير البحث أو الفلترة"
                />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-[70vh] overflow-y-auto p-1">
                  {filteredMenu.map(item => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      onAdd={() => handleAddClick(item)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* السلة + بيانات الزبون */}
            <div className="space-y-3">
              <Card>
                <CardHeader className="p-4 pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <ShoppingBag className="h-5 w-5" />
                      السلة
                      {cartCount > 0 && (
                        <Badge variant="secondary">{cartCount}</Badge>
                      )}
                    </CardTitle>
                    {cart.length > 0 && (
                      <Button size="sm" variant="ghost" onClick={clearCart}>
                        <Trash2 className="h-4 w-4 ml-1" />
                        تفريغ
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-3">
                  {cart.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      <ShoppingBag className="h-10 w-10 mx-auto mb-2 opacity-40" />
                      <p>السلة فارغة</p>
                      <p className="text-xs mt-1">اختر الأصناف من المنيو</p>
                    </div>
                  ) : (
                    <>
                      <ScrollArea className="max-h-72">
                        <div className="space-y-2">
                          {cart.map((c, i) => (
                            <CartItemRow
                              key={i}
                              item={c}
                              onInc={() => updateQty(i, 1)}
                              onDec={() => updateQty(i, -1)}
                              onRemove={() => removeFromCart(i)}
                            />
                          ))}
                        </div>
                      </ScrollArea>

                      <div className="border-t pt-2 flex justify-between items-center font-bold text-base">
                        <span>الإجمالي</span>
                        <span className="text-primary">{formatCurrency(cartTotal)}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* بيانات الزبون */}
              <Card>
                <CardHeader className="p-4 pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <User className="h-5 w-5" />
                    بيانات الزبون
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 space-y-2">
                  <div>
                    <Label htmlFor="customer-name" className="text-xs">الاسم</Label>
                    <Input
                      id="customer-name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="اسم الزبون"
                    />
                  </div>
                  <div>
                    <Label htmlFor="customer-phone" className="text-xs">الهاتف</Label>
                    <Input
                      id="customer-phone"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="رقم الهاتف"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <Label htmlFor="table-number" className="text-xs">رقم الطاولة</Label>
                    <Input
                      id="table-number"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="مثال: 5"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">نوع الطلب</Label>
                    <Select
                      value={orderType}
                      onValueChange={(v: 'dine_in' | 'takeaway') => setOrderType(v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dine_in">داخل المحل</SelectItem>
                        <SelectItem value="takeaway">سفري</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs">طريقة الدفع</Label>
                    <Select
                      value={paymentMethod}
                      onValueChange={(v: 'cash' | 'card' | 'transfer' | 'wallet') => setPaymentMethod(v)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">نقداً</SelectItem>
                        <SelectItem value="card">بطاقة</SelectItem>
                        <SelectItem value="transfer">تحويل</SelectItem>
                        <SelectItem value="wallet">محفظة</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="order-notes" className="text-xs">ملاحظات</Label>
                    <Textarea
                      id="order-notes"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="ملاحظات الطلب..."
                      rows={2}
                    />
                  </div>

                  <Button
                    className="w-full"
                    size="lg"
                    disabled={cart.length === 0 || submitting}
                    onClick={handleSubmitOrder}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 ml-2 animate-spin" /> جارٍ الإرسال...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 ml-2" /> إرسال الطلب
                      </>
                    )}
                  </Button>
                  <p className="text-[11px] text-muted-foreground text-center">
                    سيُنشأ الطلب بحالة "بانتظار الدفع" ومصدر "كاشير"
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* ============ تبويب 2: الطلبات تنتظر الدفع ============ */}
        <TabsContent value="pending" className="space-y-3">
          <FilterBar filter={filter} setFilter={setFilter} count={pendingOrders.length} />

          {pendingOrders.length > 0 && (
            <div className="bg-amber-50 border-2 border-amber-300 p-3 rounded-lg flex items-center gap-3 animate-pulse">
              <AlertCircle className="h-6 w-6 text-amber-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-amber-700">
                  ⚠️ الرجاء محاسبة الطلبات ({pendingOrders.length})
                </p>
                <p className="text-xs text-amber-600">
                  الطلبات غير المؤكدة تُحذف تلقائياً بعد 10 دقائق
                </p>
              </div>
            </div>
          )}

          {pendingOrders.length === 0 ? (
            <EmptyState
              icon={<Clock className="h-12 w-12" />}
              title="لا توجد طلبات تنتظر الدفع"
              subtitle="ستظهر الطلبات الجديدة من الزبائن والكاشير هنا تلقائياً"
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
                  onInvoice={() => handlePrintInvoice(order)}
                  paying={payingOrderId === order.id}
                  generatingInvoice={generatingInvoiceFor === order.id}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ============ تبويب 3: تتبع الطلبات ============ */}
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
                  onInvoice={() => handlePrintInvoice(order)}
                  generatingInvoice={generatingInvoiceFor === order.id}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* ============ تبويب 4: مدفوعات اليوم ============ */}
        <TabsContent value="today" className="space-y-3">
          <FilterBar filter={filter} setFilter={setFilter} count={todayPaidOrders.length} />

          {/* بطاقة الإحصائيات */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Card className="bg-primary text-primary-foreground">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
                  <Wallet className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs opacity-90">إجمالي المبلغ المحصّل اليوم</p>
                  <p className="text-xl font-bold">{formatCurrency(todayTotal)}</p>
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
                  <p className="text-xl font-bold">{todayPaidOrders.length}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center flex-shrink-0">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">متوسط قيمة الطلب</p>
                  <p className="text-xl font-bold">{formatCurrency(avgOrder)}</p>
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
                  onInvoice={() => handlePrintInvoice(order)}
                  generatingInvoice={generatingInvoiceFor === order.id}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ============ نافذة التخصيص ============ */}
      {customizeItem && (
        <CustomizeDialog
          key={`customize-${customizeItem.id}`}
          item={customizeItem}
          open={customizeOpen}
          onOpenChange={setCustomizeOpen}
          onConfirm={addCustomizedItem}
        />
      )}

      {/* ============ نافذة عرض التفاصيل ============ */}
      <Dialog open={!!viewOrder} onOpenChange={(open) => !open && setViewOrder(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصيل الطلب {viewOrder?.orderNumber}</DialogTitle>
            <DialogDescription>معلومات الطلب الكاملة</DialogDescription>
          </DialogHeader>
          {viewOrder && (
            <>
              <OrderDetails order={viewOrder} />
              {viewOrder.status === 'pending' && (
                <DialogFooter className="gap-2">
                  <Button
                    variant="outline"
                    onClick={() => handlePrintInvoice(viewOrder)}
                    disabled={generatingInvoiceFor === viewOrder.id}
                  >
                    {generatingInvoiceFor === viewOrder.id ? (
                      <Loader2 className="h-4 w-4 ml-1 animate-spin" />
                    ) : (
                      <Printer className="h-4 w-4 ml-1" />
                    )}
                    فاتورة
                  </Button>
                  <Button
                    className="bg-emerald-500 hover:bg-emerald-600"
                    onClick={() => handleReceivePayment(viewOrder)}
                    disabled={payingOrderId === viewOrder.id}
                  >
                    {payingOrderId === viewOrder.id ? (
                      <Loader2 className="h-4 w-4 ml-1 animate-spin" />
                    ) : (
                      <Wallet className="h-4 w-4 ml-1" />
                    )}
                    استلام الدفع
                  </Button>
                </DialogFooter>
              )}
              {viewOrder.status !== 'pending' && (
                <DialogFooter>
                  <Button
                    variant="outline"
                    onClick={() => handlePrintInvoice(viewOrder)}
                    disabled={generatingInvoiceFor === viewOrder.id}
                  >
                    {generatingInvoiceFor === viewOrder.id ? (
                      <Loader2 className="h-4 w-4 ml-1 animate-spin" />
                    ) : (
                      <Printer className="h-4 w-4 ml-1" />
                    )}
                    استخراج فاتورة
                  </Button>
                  <Button variant="outline" onClick={() => setViewOrder(null)}>
                    <X className="h-4 w-4 ml-1" /> إغلاق
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============================================================
//                بطاقة صنف من المنيو
// ============================================================

function MenuItemCard({ item, onAdd }: {
  item: MenuItem
  onAdd: () => void
}) {
  const effectivePrice = item.discountedPrice ?? item.price
  const hasDiscount = item.discountedPrice && item.discountedPrice < item.price

  return (
    <Card className={`overflow-hidden ${!item.isAvailable ? 'opacity-50' : ''}`}>
      <CardContent className="p-0">
        <div className="aspect-video bg-muted overflow-hidden relative">
          <img
            src={getDishImage(item.imageUrl, item.category)}
            alt={item.name}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <div className="absolute top-1 right-1 flex flex-col gap-1">
            {hasDiscount && (
              <Badge className="bg-red-600 text-white text-[10px]">خصم</Badge>
            )}
            {item.isBestSeller && (
              <Badge className="bg-amber-500 text-white text-[10px]">الأكثر مبيعاً</Badge>
            )}
            {item.isChefSpecial && (
              <Badge className="bg-purple-500 text-white text-[10px]">خاص الشيف</Badge>
            )}
            {item.isNew && (
              <Badge className="bg-emerald-500 text-white text-[10px]">جديد</Badge>
            )}
          </div>
        </div>
        <div className="p-3 space-y-2">
          <div>
            <p className="font-bold text-sm leading-tight line-clamp-2">{item.name}</p>
            <p className="text-[11px] text-muted-foreground line-clamp-1">{item.category}</p>
          </div>
          <div className="flex items-center justify-between gap-1">
            <div className="min-w-0">
              {hasDiscount && (
                <p className="text-[10px] text-muted-foreground line-through">
                  {formatCurrency(item.price)}
                </p>
              )}
              <p className="font-bold text-primary text-sm">{formatCurrency(effectivePrice)}</p>
            </div>
            <Button
              size="sm"
              onClick={onAdd}
              disabled={!item.isAvailable}
              className="flex-shrink-0"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {item.customizations && item.customizations.length > 0 && (
            <p className="text-[10px] text-amber-600 flex items-center gap-1">
              <Utensils className="h-3 w-3" />
              متاح تخصيص ({item.customizations.length})
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
//                صف عنصر السلة
// ============================================================

function CartItemRow({ item, onInc, onDec, onRemove }: {
  item: CartItem
  onInc: () => void
  onDec: () => void
  onRemove: () => void
}) {
  const unitPrice = item.price + (item.customizationsPrice || 0)
  return (
    <div className="border rounded-lg p-2 space-y-1">
      <div className="flex items-start justify-between gap-1">
        <p className="font-medium text-sm leading-tight flex-1 min-w-0">{item.name}</p>
        <Button size="icon" variant="ghost" className="h-6 w-6 flex-shrink-0" onClick={onRemove}>
          <X className="h-3 w-3" />
        </Button>
      </div>
      {item.customizations && item.customizations.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {item.customizations.map(c => (
            <Badge key={c.id} variant="secondary" className="text-[10px]">
              {c.name}
              {c.price > 0 && ` +${formatCurrency(c.price)}`}
            </Badge>
          ))}
        </div>
      )}
      {item.notes && (
        <p className="text-[11px] text-amber-600">ملاحظة: {item.notes}</p>
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={onDec}>
            <Minus className="h-3 w-3" />
          </Button>
          <span className="font-bold text-sm w-6 text-center">{item.quantity}</span>
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={onInc}>
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <span className="font-bold text-sm text-primary">
          {formatCurrency(unitPrice * item.quantity)}
        </span>
      </div>
    </div>
  )
}

// ============================================================
//                نافذة التخصيص
// ============================================================

function CustomizeDialog({ item, open, onOpenChange, onConfirm }: {
  item: MenuItem
  open: boolean
  onOpenChange: (o: boolean) => void
  onConfirm: (item: MenuItem, selected: Customization[], notes: string) => void
}) {
  const [selectedAddons, setSelectedAddons] = useState<Set<string>>(new Set())
  const [selectedSizes, setSelectedSizes] = useState<string | null>(null)
  const [selectedSpice, setSelectedSpice] = useState<string | null>(null)
  const [selectedOptions, setSelectedOptions] = useState<string | null>(null)
  const [customNotes, setCustomNotes] = useState('')

  const customizations = item.customizations || []
  const addons = customizations.filter(c => c.type === 'addon')
  const sizes = customizations.filter(c => c.type === 'size')
  const spiceLevels = customizations.filter(c => c.type === 'spice_level')
  const options = customizations.filter(c => c.type === 'option')

  const basePrice = item.discountedPrice ?? item.price
  const addonsPrice = addons
    .filter(a => selectedAddons.has(a.id))
    .reduce((s, a) => s + a.price, 0)
  const sizePrice = sizes.find(s => s.id === selectedSizes)?.price || 0
  const spicePrice = spiceLevels.find(s => s.id === selectedSpice)?.price || 0
  const optionsPrice = options.find(o => o.id === selectedOptions)?.price || 0
  const finalPrice = basePrice + addonsPrice + sizePrice + spicePrice + optionsPrice

  const selectedAll: Customization[] = []
  addons.filter(a => selectedAddons.has(a.id)).forEach(a => selectedAll.push(a))
  if (selectedSizes) {
    const sz = sizes.find(s => s.id === selectedSizes)
    if (sz) selectedAll.push(sz)
  }
  if (selectedSpice) {
    const sp = spiceLevels.find(s => s.id === selectedSpice)
    if (sp) selectedAll.push(sp)
  }
  if (selectedOptions) {
    const opt = options.find(o => o.id === selectedOptions)
    if (opt) selectedAll.push(opt)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Utensils className="h-5 w-5" />
            {item.name}
          </DialogTitle>
          <DialogDescription>خصص طلبك ثم أضفه للسلة</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* الإضافات (multi-select) */}
          {addons.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium flex items-center gap-1">
                <Plus className="h-4 w-4" /> الإضافات
              </Label>
              <div className="space-y-1.5">
                {addons.map(a => (
                  <label key={a.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <Checkbox
                      checked={selectedAddons.has(a.id)}
                      onCheckedChange={(v) => {
                        setSelectedAddons(prev => {
                          const next = new Set(prev)
                          if (v) next.add(a.id)
                          else next.delete(a.id)
                          return next
                        })
                      }}
                    />
                    <span className="flex-1 text-sm">{a.name}</span>
                    {a.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(a.price)}</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* الحجم (radio) */}
          {sizes.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium">الحجم</Label>
              <RadioGroup value={selectedSizes || undefined} onValueChange={setSelectedSizes}>
                {sizes.map(s => (
                  <label key={s.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <RadioGroupItem value={s.id} id={`size-${s.id}`} />
                    <span className="flex-1 text-sm">{s.name}</span>
                    {s.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(s.price)}</span>
                    )}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {/* مستوى الحراوة (radio) */}
          {spiceLevels.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium flex items-center gap-1">
                <Flame className="h-4 w-4" /> مستوى الحراوة
              </Label>
              <RadioGroup value={selectedSpice || undefined} onValueChange={setSelectedSpice}>
                {spiceLevels.map(s => (
                  <label key={s.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <RadioGroupItem value={s.id} id={`spice-${s.id}`} />
                    <span className="flex-1 text-sm">{s.name}</span>
                    {s.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(s.price)}</span>
                    )}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {/* خيارات (radio) */}
          {options.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium">خيارات</Label>
              <RadioGroup value={selectedOptions || undefined} onValueChange={setSelectedOptions}>
                {options.map(o => (
                  <label key={o.id} className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 cursor-pointer">
                    <RadioGroupItem value={o.id} id={`opt-${o.id}`} />
                    <span className="flex-1 text-sm">{o.name}</span>
                    {o.price > 0 && (
                      <span className="text-xs text-primary font-medium">+{formatCurrency(o.price)}</span>
                    )}
                  </label>
                ))}
              </RadioGroup>
            </div>
          )}

          {/* ملاحظات */}
          <div className="space-y-2">
            <Label htmlFor="custom-notes">ملاحظات</Label>
            <Textarea
              id="custom-notes"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="مثال: بدون بصل، حار..."
              rows={2}
            />
          </div>

          {/* السعر النهائي */}
          <div className="p-3 rounded-lg bg-muted space-y-1">
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>السعر الأساسي</span>
              <span>{formatCurrency(basePrice)}</span>
            </div>
            {(addonsPrice + sizePrice + spicePrice + optionsPrice) > 0 && (
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>الإضافات</span>
                <span>+{formatCurrency(addonsPrice + sizePrice + spicePrice + optionsPrice)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-1 border-t">
              <span>السعر النهائي</span>
              <span className="text-primary">{formatCurrency(finalPrice)}</span>
            </div>
          </div>

          <Button
            onClick={() => onConfirm(item, selectedAll, customNotes)}
            className="w-full"
            size="lg"
            disabled={sizes.some(s => s.isRequired) && !selectedSizes}
          >
            <ShoppingCart className="h-4 w-4 ml-2" />
            أضف للسلة - {formatCurrency(finalPrice)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================
//                شريط الفلترة
// ============================================================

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
      <span className="text-xs text-muted-foreground">{count} طلب</span>
    </div>
  )
}

// ============================================================
//                حالة فارغة
// ============================================================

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

// ============================================================
//                شارة مصدر الطلب
// ============================================================

function OrderSourceBadge({ order }: { order: CustomerOrder }) {
  const isCashier = order.orderSource === 'cashier'
  return (
    <Badge
      className={isCashier
        ? 'bg-purple-500 text-white text-xs'
        : 'bg-sky-500 text-white text-xs'
      }
      title={isCashier ? 'طلب من الكاشير' : 'طلب من الزبون'}
    >
      {isCashier ? (
        <>
          <BadgeCheck className="h-3 w-3 ml-1" />
          كاشير
        </>
      ) : (
        <>
          <User className="h-3 w-3 ml-1" />
          زبون
        </>
      )}
    </Badge>
  )
}

// ============================================================
//                بطاقة طلب بانتظار الدفع
// ============================================================

function PendingOrderCard({ order, cashierCode, onView, onPay, onInvoice, paying, generatingInvoice }: {
  order: CustomerOrder
  cashierCode: string
  onView: () => void
  onPay: () => void
  onInvoice: () => void
  paying: boolean
  generatingInvoice: boolean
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
            <OrderSourceBadge order={order} />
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
            disabled={paying || generatingInvoice}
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
          <Button
            variant="outline"
            size="icon"
            onClick={onInvoice}
            disabled={paying || generatingInvoice}
            title="استخراج فاتورة"
            aria-label="استخراج فاتورة"
          >
            {generatingInvoice ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Printer className="h-4 w-4" />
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

// ============================================================
//                بطاقة تتبع الطلب
// ============================================================

function TrackingOrderCard({ order, onView, onInvoice, generatingInvoice }: {
  order: CustomerOrder
  onView: () => void
  onInvoice: () => void
  generatingInvoice: boolean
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
            <OrderSourceBadge order={order} />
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

        {/* الأزرار */}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onView}>
            <Eye className="h-4 w-4 ml-1" /> عرض
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={onInvoice}
            disabled={generatingInvoice}
          >
            {generatingInvoice ? (
              <Loader2 className="h-4 w-4 ml-1 animate-spin" />
            ) : (
              <Printer className="h-4 w-4 ml-1" />
            )}
            فاتورة
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
//                بطاقة طلب مدفوع اليوم
// ============================================================

function PaidOrderCard({ order, onView, onInvoice, generatingInvoice }: {
  order: CustomerOrder
  onView: () => void
  onInvoice: () => void
  generatingInvoice: boolean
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
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <OrderSourceBadge order={order} />
            <Badge className="bg-emerald-500 text-white text-xs">
              <CheckCircle2 className="h-3 w-3 ml-1" /> مدفوع
            </Badge>
          </div>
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

        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={onView}>
            <Eye className="h-4 w-4 ml-1" /> عرض
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={onInvoice}
            disabled={generatingInvoice}
          >
            {generatingInvoice ? (
              <Loader2 className="h-4 w-4 ml-1 animate-spin" />
            ) : (
              <Printer className="h-4 w-4 ml-1" />
            )}
            فاتورة
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
//                تفاصيل الطلب (في نافذة منبثقة)
// ============================================================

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
          <p className="text-muted-foreground text-xs">مصدر الطلب</p>
          <OrderSourceBadge order={order} />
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
          <p className="text-muted-foreground text-xs">حالة الدفع</p>
          {PAYMENT_STATUS_CONFIG[order.paymentStatus] && (
            <Badge className={`${PAYMENT_STATUS_CONFIG[order.paymentStatus].color} text-white`}>
              {PAYMENT_STATUS_CONFIG[order.paymentStatus].label}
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
