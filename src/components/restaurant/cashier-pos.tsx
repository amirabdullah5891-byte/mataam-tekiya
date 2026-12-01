'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  ShoppingCart, Search, Plus, Minus, X, Loader2, Utensils,
  CheckCircle2, Wallet, Receipt, User, Phone, Package,
  Clock, ChefHat, Bell, RefreshCw, Eye, Trash2,
  TrendingUp, DollarSign,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api-client'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { getDishImage, getCategoryIcon } from '@/lib/dish-images'
import type { AppUser } from './app'

type MenuItem = {
  id: string
  name: string
  category: string
  price: number
  discountedPrice?: number
  description: string | null
  imageUrl: string | null
  videoUrl?: string | null
  prepTime: number | null
  isAvailable: boolean
  isSpicy?: boolean
  isVegetarian?: boolean
  isNew?: boolean
  isChefSpecial?: boolean
  isBestSeller?: boolean
  discountPercent?: number
  avgRating: number
  totalReviews: number
  customizations?: any[]
}

type CartItem = {
  menuItemId: string
  name: string
  price: number
  quantity: number
  notes?: string
  customizations?: any
  customizationsPrice?: number
  total: number
}

type CustomerOrder = {
  id: string
  orderNumber: string
  customerName: string | null
  customerPhone: string | null
  tableNumber: string | null
  status: string
  total: number
  subtotal: number
  tip: number
  paymentMethod: string
  paymentStatus: string
  orderType: string
  itemCount: number
  address: string | null
  waiterName: string | null
  createdAt: string
  updatedAt: string
  confirmedAt: string | null
  preparingAt: string | null
  readyAt: string | null
  completedAt: string | null
  items: Array<{
    id: string
    name: string
    quantity: number
    price: number
    total: number
    notes: string | null
  }>
}

const STATUS_FLOW = [
  { id: 'pending', label: 'بانتظار التأكيد', icon: <Clock className="h-4 w-4" />, color: 'bg-amber-500' },
  { id: 'confirmed', label: 'تم التأكيد', icon: <CheckCircle2 className="h-4 w-4" />, color: 'bg-blue-500' },
  { id: 'preparing', label: 'قيد التحضير', icon: <ChefHat className="h-4 w-4" />, color: 'bg-purple-500' },
  { id: 'ready', label: 'جاهز', icon: <Package className="h-4 w-4" />, color: 'bg-emerald-500' },
  { id: 'completed', label: 'مكتمل', icon: <CheckCircle2 className="h-4 w-4" />, color: 'bg-green-600' },
  { id: 'cancelled', label: 'ملغى', icon: <X className="h-4 w-4" />, color: 'bg-red-500' },
]

function statusBadge(status: string) {
  const s = STATUS_FLOW.find(x => x.id === status)
  if (!s) return <Badge variant="secondary">{status}</Badge>
  return (
    <Badge className={`${s.color} text-white`}>
      {s.icon} {s.label}
    </Badge>
  )
}

export default function CashierPOS({ user }: { user: AppUser }) {
  const [tab, setTab] = useState<'pos' | 'orders'>('pos')
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(true)

  // بيانات الزبون
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [tableNumber, setTableNumber] = useState('')
  const [orderType, setOrderType] = useState<'dine_in' | 'takeaway'>('dine_in')
  const [address, setAddress] = useState('')

  // الطلبات
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [viewOrder, setViewOrder] = useState<CustomerOrder | null>(null)
  const [payOrder, setPayOrder] = useState<CustomerOrder | null>(null)

  // السلة
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'wallet'>('cash')
  const [tipPercent, setTipPercent] = useState(0)
  const [customTip, setCustomTip] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // بطاقة الطبق
  const [dishDetails, setDishDetails] = useState<MenuItem | null>(null)
  const [customizeItem, setCustomizeItem] = useState<MenuItem | null>(null)
  const [customizations, setCustomizations] = useState<Record<string, any>>({})
  const [itemNotes, setItemNotes] = useState('')

  const fetchMenu = useCallback(async () => {
    try {
      const res = await fetch('/api/public/menu')
      const json = await res.json()
      setMenuItems(json.items || [])
      setCategories(json.categories || [])
    } catch {
      toast.error('تعذر جلب المنيو')
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true)
    try {
      // جلب آخر 30 طلب (كل الطلبات، ليس فقط للكاشير الحالي)
      const res = await apiFetch('/api/customer-orders?status=all&limit=30')
      const json = await res.json()
      setOrders(json.orders || [])
    } catch {
      toast.error('تعذر جلب الطلبات')
    } finally {
      setOrdersLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMenu()
    fetchOrders()
    const interval = setInterval(fetchOrders, 15000)
    return () => clearInterval(interval)
  }, [fetchMenu, fetchOrders])

  // فلترة الأطباق
  const filteredItems = menuItems.filter(item => {
    if (!item.isAvailable) return false
    if (activeCategory !== 'all' && item.category !== activeCategory) return false
    if (searchQuery && !item.name.includes(searchQuery)) return false
    return true
  })

  // إضافة للسلة
  const addToCart = (item: MenuItem, customizationsData?: any, customPrice = 0, notes?: string) => {
    const existing = cart.find(c =>
      c.menuItemId === item.id &&
      JSON.stringify(c.customizations) === JSON.stringify(customizationsData)
    )
    if (existing) {
      setCart(cart.map(c =>
        c.menuItemId === item.id &&
        JSON.stringify(c.customizations) === JSON.stringify(customizationsData)
          ? { ...c, quantity: c.quantity + 1, total: (c.quantity + 1) * c.total / c.quantity }
          : c
      ))
    } else {
      const basePrice = item.discountedPrice || item.price
      const unitPrice = basePrice + customPrice
      setCart([...cart, {
        menuItemId: item.id,
        name: item.name,
        price: basePrice,
        quantity: 1,
        customizations: customizationsData,
        customizationsPrice: customPrice,
        notes: notes || '',
        total: unitPrice,
      }])
    }
    toast.success(`تمت إضافة ${item.name} للسلة`)
    setCustomizeItem(null)
    setCustomizations({})
    setItemNotes('')
  }

  // تعديل الكمية
  const updateQuantity = (index: number, delta: number) => {
    setCart(cart.map((item, i) => {
      if (i !== index) return item
      const newQty = Math.max(1, item.quantity + delta)
      const unitPrice = item.price + (item.customizationsPrice || 0)
      return { ...item, quantity: newQty, total: unitPrice * newQty }
    }))
  }

  const removeFromCart = (index: number) => {
    setCart(cart.filter((_, i) => i !== index))
  }

  // حساب الإجماليات
  const subtotal = cart.reduce((s, it) => s + it.total, 0)
  const tipAmount = customTip ? parseFloat(customTip) : (subtotal * tipPercent / 100)
  const total = subtotal + tipAmount

  // إرسال الطلب
  const submitOrder = async () => {
    if (cart.length === 0) {
      toast.error('السلة فارغة')
      return
    }
    if (orderType === 'takeaway' && !customerPhone.trim()) {
      toast.error('رقم الهاتف مطلوب للطلبات السفرية')
      return
    }
    if (orderType === 'takeaway' && !address.trim()) {
      toast.error('العنوان مطلوب للطلبات السفرية')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/public/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          tableNumber: tableNumber.trim() || undefined,
          items: cart.map(c => ({
            menuItemId: c.menuItemId,
            name: c.name,
            quantity: c.quantity,
            price: c.price,
            customizations: c.customizations,
            customizationsPrice: c.customizationsPrice,
            notes: c.notes,
          })),
          paymentMethod,
          orderType,
          address: address.trim() || undefined,
          waiterName: user.name,
          tip: tipAmount,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل إرسال الطلب')
        return
      }
      toast.success(`تم إنشاء الطلب ${json.order.orderNumber} بنجاح`)

      // إذا الدفع بالمحفظة، يتم تلقائياً
      if (paymentMethod === 'wallet') {
        toast.success(`تم خصم ${total} ج.س من محفظة الزبون`)
      }

      // إعادة تعيين
      setCart([])
      setCustomerName('')
      setCustomerPhone('')
      setTableNumber('')
      setAddress('')
      setTipPercent(0)
      setCustomTip('')
      setCheckoutOpen(false)
      fetchOrders()
    } catch {
      toast.error('خطأ في الاتصال')
    } finally {
      setSubmitting(false)
    }
  }

  // تحديث حالة الطلب
  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await apiFetch(`/api/customer-orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل تحديث الحالة')
        return
      }
      toast.success('تم تحديث حالة الطلب')
      fetchOrders()
      if (viewOrder?.id === orderId) {
        setViewOrder({ ...viewOrder, status: newStatus })
      }
    } catch {
      toast.error('خطأ في الاتصال')
    }
  }

  // محاسبة الطلب (دفع نقد أو محفظة)
  const processPayment = async () => {
    if (!payOrder) return

    try {
      // محاسبة الطلب: تحديث الحالة + paymentStatus
      const res = await apiFetch(`/api/customer-orders/${payOrder.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'completed',
          paymentStatus: 'paid',
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشلت المحاسبة')
        return
      }

      // تشغيل نغمة استلام الدفع
      try {
        const { playSound } = await import('@/lib/sounds')
        playSound('payment_received')
      } catch {}

      toast.success(`✅ تمت محاسبة الطلب ${payOrder.orderNumber} بنجاح`)
      setPayOrder(null)
      fetchOrders()
    } catch {
      toast.error('خطأ في الاتصال')
    }
  }

  // استخراج فاتورة للطلب (الكاشير فقط)
  const printInvoice = async (order: CustomerOrder) => {
    try {
      // محاولة إيجاد فاتورة مرتبطة بالطلب
      const res = await apiFetch(`/api/invoices?limit=100&search=${order.orderNumber}`)
      const json = await res.json()
      let invoice = json.invoices?.find((inv: any) =>
        inv.notes?.includes(order.orderNumber)
      )

      // إذا لم توجد فاتورة، أنشئ واحدة من الطلب
      if (!invoice) {
        const createRes = await apiFetch('/api/invoices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            tableNumber: order.tableNumber,
            items: order.items.map(it => ({
              menuItemId: null,
              name: it.name,
              quantity: it.quantity,
              price: it.price,
            })),
            taxRate: 0,
            discount: 0,
            paidAmount: order.total,
            paymentMethod: order.paymentMethod,
            notes: `فاتورة من طلب ${order.orderNumber}`,
            shift: user.name,
          }),
        })
        const createJson = await createRes.json()
        if (createRes.ok && createJson.invoiceNumber) {
          invoice = createJson
        } else {
          toast.error(createJson.error || 'فشل إنشاء الفاتورة')
          return
        }
      }

      // فتح صفحة طباعة الفاتورة
      window.open(`/api/invoices/${invoice.id}/print`, '_blank')
      toast.success(`🖨️ تم استخراج الفاتورة ${invoice.invoiceNumber}`)
    } catch (e) {
      toast.error('فشل استخراج الفاتورة')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0)

  return (
    <div className="space-y-4 animate-slide-up">
      {/* رأس الصفحة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Utensils className="h-6 w-6 text-primary" />
            واجهة الكاشير
          </h2>
          <p className="text-muted-foreground text-sm">
            مرحباً {user.name} - إنشاء الطلبات ومحاسبة الزبائن
          </p>
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
          <TabsList>
            <TabsTrigger value="pos">
              <ShoppingCart className="h-4 w-4 ml-1" /> طلب جديد
            </TabsTrigger>
            <TabsTrigger value="orders">
              <Bell className="h-4 w-4 ml-1" /> الطلبات ({orders.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* === تبويب الطلبات الجديدة === */}
      {tab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* العمود الأيمن: المنيو */}
          <div className="lg:col-span-2 space-y-4">
            {/* البحث والفلترة */}
            <Card>
              <CardContent className="p-3">
                <div className="flex gap-2 mb-2">
                  <Input
                    placeholder="ابحث عن طبق..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1"
                  />
                </div>
                <div className="flex gap-1 overflow-x-auto pb-1">
                  <Button
                    size="sm"
                    variant={activeCategory === 'all' ? 'default' : 'outline'}
                    onClick={() => setActiveCategory('all')}
                  >
                    🍽️ الكل
                  </Button>
                  {categories.map(cat => (
                    <Button
                      key={cat}
                      size="sm"
                      variant={activeCategory === cat ? 'default' : 'outline'}
                      onClick={() => setActiveCategory(cat)}
                    >
                      {getCategoryIcon(cat)} {cat}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* شبكة الأطباق */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {filteredItems.map(item => (
                <Card
                  key={item.id}
                  className="cursor-pointer hover:shadow-lg transition-shadow overflow-hidden"
                  onClick={() => setDishDetails(item)}
                >
                  <div className="aspect-square bg-muted relative">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">
                        {getDishImage(item.category)}
                      </div>
                    )}
                    {item.discountPercent && item.discountPercent > 0 && (
                      <Badge className="absolute top-1 right-1 bg-red-600 text-white">
                        -{item.discountPercent}%
                      </Badge>
                    )}
                    {item.isBestSeller && (
                      <Badge className="absolute top-1 left-1 bg-orange-500 text-white text-[10px]">
                        🔥 مبيعاً
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-2">
                    <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {item.description || '—'}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-bold text-primary text-sm">
                        {formatCurrency(item.discountedPrice || item.price)}
                      </span>
                      <Button
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (item.customizations && item.customizations.length > 0) {
                            setCustomizeItem(item)
                          } else {
                            addToCart(item)
                          }
                        }}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* العمود الأيسر: السلة */}
          <Card className="lg:sticky lg:top-4 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" /> السلة
                </span>
                {cartCount > 0 && (
                  <Badge className="bg-primary text-primary-foreground">{cartCount}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {cart.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  السلة فارغة - اضغط على طبق لإضافته
                </p>
              ) : (
                <>
                  <ScrollArea className="max-h-[300px]">
                    <div className="space-y-2">
                      {cart.map((item, i) => (
                        <div key={i} className="border rounded-lg p-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              <p className="font-semibold text-sm">{item.name}</p>
                              {item.customizations && Object.keys(item.customizations).length > 0 && (
                                <p className="text-[10px] text-muted-foreground">
                                  {Object.values(item.customizations).flat().map((c: any) => c.name).join('، ')}
                                </p>
                              )}
                              {item.notes && (
                                <p className="text-[10px] text-amber-600">📝 {item.notes}</p>
                              )}
                            </div>
                            <button onClick={() => removeFromCart(i)}>
                              <X className="h-4 w-4 text-red-500" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <div className="flex items-center gap-1">
                              <Button size="sm" variant="outline" onClick={() => updateQuantity(i, -1)}>
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="font-bold w-6 text-center">{item.quantity}</span>
                              <Button size="sm" variant="outline" onClick={() => updateQuantity(i, 1)}>
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                            <span className="font-bold text-sm">{formatCurrency(item.total)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  {/* بيانات الزبون */}
                  <div className="space-y-2 border-t pt-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs">اسم الزبون</Label>
                        <Input
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="اختياري"
                          className="h-8 text-sm"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">الهاتف</Label>
                        <Input
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="للمحفظة"
                          className="h-8 text-sm"
                          dir="ltr"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs">نوع الطلب</Label>
                        <Select value={orderType} onValueChange={(v) => setOrderType(v as any)}>
                          <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="dine_in">🍽️ داخل المحل</SelectItem>
                            <SelectItem value="takeaway">🛍️ سفري</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">{orderType === 'dine_in' ? 'رقم الطاولة' : 'العنوان'}</Label>
                        <Input
                          value={orderType === 'dine_in' ? tableNumber : address}
                          onChange={(e) => orderType === 'dine_in' ? setTableNumber(e.target.value) : setAddress(e.target.value)}
                          placeholder={orderType === 'dine_in' ? 'مثال: 5' : 'العنوان الكامل'}
                          className="h-8 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* الإجمالي */}
                  <div className="border-t pt-2 space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المجموع الفرعي:</span>
                      <span className="font-semibold">{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-base">
                      <span>الإجمالي:</span>
                      <span className="text-primary">{formatCurrency(total)}</span>
                    </div>
                  </div>

                  <Button className="w-full" size="lg" onClick={() => setCheckoutOpen(true)}>
                    <Receipt className="h-4 w-4 ml-1" /> إتمام الطلب
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* === تبويب الطلبات === */}
      {tab === 'orders' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">آخر الطلبات ({orders.length})</h3>
            <Button variant="outline" size="sm" onClick={fetchOrders} disabled={ordersLoading}>
              {ordersLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              تحديث
            </Button>
          </div>

          <div className="grid gap-2">
            {orders.map(order => (
              <Card key={order.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono font-bold text-sm">{order.orderNumber}</span>
                        {statusBadge(order.status)}
                        {order.paymentStatus === 'paid' && (
                          <Badge className="bg-green-600 text-white text-[10px]">مدفوع</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>
                          {order.customerName || 'زبون'} • {order.customerPhone || '—'}
                          {order.tableNumber && ` • طاولة ${order.tableNumber}`}
                          {order.orderType === 'takeaway' && ' 🛍️ سفري'}
                        </p>
                        <p>{formatDateTime(order.createdAt)} • {order.itemCount} طبق</p>
                      </div>
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-lg text-primary">{formatCurrency(order.total)}</p>
                      <p className="text-[10px] text-muted-foreground">{order.paymentMethod === 'cash' ? 'نقد' : 'محفظة'}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => setViewOrder(order)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      {/* زر استخراج الفاتورة - للكاشير فقط */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => printInvoice(order)}
                        title="استخراج فاتورة"
                      >
                        <Receipt className="h-4 w-4" />
                      </Button>
                      {order.status !== 'completed' && order.status !== 'cancelled' && (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => setPayOrder(order)}
                        >
                          <DollarSign className="h-4 w-4 ml-1" /> محاسبة
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* === Dialog تفاصيل الطبق === */}
      {dishDetails && (
        <Dialog open={!!dishDetails} onOpenChange={() => setDishDetails(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{dishDetails.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              {dishDetails.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={dishDetails.imageUrl} alt={dishDetails.name} className="w-full h-48 object-cover rounded-lg" />
              )}
              <p className="text-sm text-muted-foreground">{dishDetails.description}</p>
              {dishDetails.prepTime && (
                <p className="text-xs">⏱️ وقت التحضير: {dishDetails.prepTime} دقيقة</p>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {dishDetails.isSpicy && <Badge className="bg-red-500">🌶️ حار</Badge>}
                {dishDetails.isVegetarian && <Badge className="bg-green-500">🌱 نباتي</Badge>}
                {dishDetails.isChefSpecial && <Badge className="bg-purple-500">👨‍🍳 اختيار الشيف</Badge>}
                {dishDetails.isBestSeller && <Badge className="bg-orange-500">🔥 الأكثر مبيعاً</Badge>}
                {dishDetails.totalReviews > 0 && (
                  <Badge variant="secondary">⭐ {dishDetails.avgRating} ({dishDetails.totalReviews})</Badge>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-2xl font-bold text-primary">
                  {formatCurrency(dishDetails.discountedPrice || dishDetails.price)}
                </span>
                <Button
                  size="lg"
                  onClick={() => {
                    if (dishDetails.customizations && dishDetails.customizations.length > 0) {
                      setCustomizeItem(dishDetails)
                    } else {
                      addToCart(dishDetails)
                    }
                    setDishDetails(null)
                  }}
                >
                  <Plus className="h-5 w-5 ml-1" /> أضف للسلة
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* === Dialog التخصيصات === */}
      {customizeItem && (
        <Dialog open={!!customizeItem} onOpenChange={() => setCustomizeItem(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>تخصيص: {customizeItem.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {['addon', 'size', 'spice_level', 'option'].map(type => {
                const items = (customizeItem.customizations || []).filter(c => c.type === type)
                if (items.length === 0) return null
                const labels: Record<string, string> = {
                  addon: '➕ إضافات',
                  size: '📏 الحجم',
                  spice_level: '🌶️ مستوى الحراوة',
                  option: '⚙️ خيارات',
                }
                return (
                  <div key={type}>
                    <Label className="font-semibold">{labels[type]}</Label>
                    <div className="space-y-1 mt-1">
                      {items.map(c => (
                        <label key={c.id} className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-accent">
                          <div className="flex items-center gap-2">
                            <input
                              type={type === 'addon' ? 'checkbox' : 'radio'}
                              name={`custom-${type}`}
                              checked={type === 'addon'
                                ? (customizations[type] || []).some((x: any) => x.id === c.id)
                                : customizations[type]?.id === c.id}
                              onChange={(e) => {
                                if (type === 'addon') {
                                  const current = customizations[type] || []
                                  if (e.target.checked) {
                                    setCustomizations({...customizations, [type]: [...current, c]})
                                  } else {
                                    setCustomizations({...customizations, [type]: current.filter((x: any) => x.id !== c.id)})
                                  }
                                } else {
                                  setCustomizations({...customizations, [type]: c})
                                }
                              }}
                            />
                            <span className="text-sm">{c.name}</span>
                          </div>
                          {c.price > 0 && <span className="text-xs text-primary font-bold">+{formatCurrency(c.price)}</span>}
                        </label>
                      ))}
                    </div>
                  </div>
                )
              })}
              <div>
                <Label className="font-semibold">📝 ملاحظات</Label>
                <Textarea
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  placeholder="مثال: بدون بصل، حار جداً"
                  className="mt-1"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCustomizeItem(null)}>إلغاء</Button>
              <Button
                onClick={() => {
                  const customPrice = Object.values(customizations).flat().reduce((s: number, c: any) => s + (c.price || 0), 0)
                  addToCart(customizeItem, customizations, customPrice, itemNotes)
                }}
              >
                أضف للسلة
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* === Dialog إتمام الطلب === */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>إتمام الطلب</DialogTitle>
            <DialogDescription>تأكيد الطلب وطريقة الدفع</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {/* الإكرامية */}
            <div>
              <Label className="font-semibold">إكرامية (اختياري)</Label>
              <div className="flex gap-1 mt-1">
                {[0, 5, 10, 15].map(p => (
                  <Button
                    key={p}
                    size="sm"
                    variant={tipPercent === p && !customTip ? 'default' : 'outline'}
                    onClick={() => { setTipPercent(p); setCustomTip('') }}
                  >
                    {p}%
                  </Button>
                ))}
                <Input
                  type="number"
                  placeholder="مخصص"
                  value={customTip}
                  onChange={(e) => { setCustomTip(e.target.value); setTipPercent(0) }}
                  className="h-8 w-24 text-sm"
                />
              </div>
            </div>

            {/* طريقة الدفع */}
            <div>
              <Label className="font-semibold">طريقة الدفع</Label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <Button
                  variant={paymentMethod === 'cash' ? 'default' : 'outline'}
                  onClick={() => setPaymentMethod('cash')}
                >
                  💵 نقد
                </Button>
                <Button
                  variant={paymentMethod === 'wallet' ? 'default' : 'outline'}
                  onClick={() => setPaymentMethod('wallet')}
                  disabled={!customerPhone}
                >
                  👛 محفظة
                </Button>
              </div>
              {paymentMethod === 'wallet' && !customerPhone && (
                <p className="text-xs text-amber-600 mt-1">أدخل رقم هاتف الزبون لاستخدام المحفظة</p>
              )}
            </div>

            {/* ملخص الطلب */}
            <div className="border rounded-lg p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span>المجموع الفرعي:</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {tipAmount > 0 && (
                <div className="flex justify-between">
                  <span>الإكرامية:</span>
                  <span>{formatCurrency(tipAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base border-t pt-1">
                <span>الإجمالي:</span>
                <span className="text-primary">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckoutOpen(false)}>إلغاء</Button>
            <Button onClick={submitOrder} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4 ml-1" />}
              تأكيد الطلب
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === Dialog عرض الطلب === */}
      {viewOrder && (
        <Dialog open={!!viewOrder} onOpenChange={() => setViewOrder(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>الطلب {viewOrder.orderNumber}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                {statusBadge(viewOrder.status)}
                {viewOrder.paymentStatus === 'paid' && <Badge className="bg-green-600 text-white">مدفوع</Badge>}
              </div>
              <div className="text-sm space-y-1">
                <p><User className="inline h-4 w-4" /> {viewOrder.customerName || 'زبون'}</p>
                {viewOrder.customerPhone && <p><Phone className="inline h-4 w-4" /> {viewOrder.customerPhone}</p>}
                {viewOrder.tableNumber && <p>🍽️ طاولة {viewOrder.tableNumber}</p>}
                {viewOrder.orderType === 'takeaway' && <p>🛍️ سفري - {viewOrder.address}</p>}
                <p><Clock className="inline h-4 w-4" /> {formatDateTime(viewOrder.createdAt)}</p>
              </div>

              {/* تتبع الحالة */}
              <div className="border rounded-lg p-3">
                <p className="text-sm font-semibold mb-2">📊 تتبع الطلب:</p>
                <div className="space-y-1">
                  {STATUS_FLOW.filter(s => s.id !== 'cancelled').map((s, idx) => {
                    const orderStatusIdx = STATUS_FLOW.findIndex(x => x.id === viewOrder.status)
                    const done = idx <= orderStatusIdx
                    return (
                      <div key={s.id} className="flex items-center gap-2 text-xs">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center ${done ? s.color : 'bg-muted'} text-white`}>
                          {done ? <CheckCircle2 className="h-3 w-3" /> : idx + 1}
                        </div>
                        <span className={done ? 'font-semibold' : 'text-muted-foreground'}>{s.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* البنود */}
              <div className="border rounded-lg p-3">
                <p className="text-sm font-semibold mb-2">📋 البنود:</p>
                <div className="space-y-1">
                  {viewOrder.items.map((it, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span>{it.quantity}× {it.name}</span>
                      <span>{formatCurrency(it.total)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t mt-2 pt-2 flex justify-between font-bold">
                  <span>الإجمالي:</span>
                  <span className="text-primary">{formatCurrency(viewOrder.total)}</span>
                </div>
              </div>

              {/* أزرار الكاشير: تأكيد الاستلام + محاسبة فقط */}
              {viewOrder.status !== 'completed' && viewOrder.status !== 'cancelled' && (
                <div className="space-y-2">
                  <div className="flex gap-2 flex-wrap">
                    {/* الكاشير يؤكد الاستلام فقط (pending → confirmed) */}
                    {viewOrder.status === 'pending' && (
                      <Button
                        size="sm"
                        className="bg-blue-500 hover:bg-blue-600"
                        onClick={() => updateOrderStatus(viewOrder.id, 'confirmed')}
                      >
                        <CheckCircle2 className="h-4 w-4 ml-1" /> تأكيد استلام الطلب
                      </Button>
                    )}

                    {/* المحاسبة - يستطيع المحاسبة في أي مرحلة */}
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700"
                      onClick={() => {
                        setViewOrder(null)
                        setPayOrder(viewOrder)
                      }}
                    >
                      <DollarSign className="h-4 w-4 ml-1" /> محاسبة الزبون
                    </Button>

                    {/* زر إلغاء - فقط للطلبات pending */}
                    {viewOrder.status === 'pending' && (
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => updateOrderStatus(viewOrder.id, 'cancelled')}
                      >
                        <X className="h-4 w-4 ml-1" /> إلغاء الطلب
                      </Button>
                    )}
                  </div>

                  {/* توضيح صلاحيات الكاشير */}
                  <div className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                    ℹ️ صلاحيات الكاشير: تأكيد الاستلام + المحاسبة فقط.
                    {viewOrder.status === 'confirmed' && ' الطلب في غرفة المناولة (قيد التحضير).'}
                    {viewOrder.status === 'preparing' && ' الطلب قيد التحضير في المطبخ.'}
                    {viewOrder.status === 'ready' && ' الطلب جاهز للتقديم! يمكن محاسبته الآن.'}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* === Dialog محاسبة الطلب === */}
      {payOrder && (
        <Dialog open={!!payOrder} onOpenChange={() => setPayOrder(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>محاسبة الطلب {payOrder.orderNumber}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="border rounded-lg p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>الزبون:</span>
                  <span>{payOrder.customerName || 'زبون'}</span>
                </div>
                {payOrder.customerPhone && (
                  <div className="flex justify-between">
                    <span>الهاتف:</span>
                    <span dir="ltr">{payOrder.customerPhone}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-lg border-t pt-1">
                  <span>المطلوب:</span>
                  <span className="text-primary">{formatCurrency(payOrder.total)}</span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                عند التأكيد، سيتم إكمال الطلب وتسجيل الدفع. إذا كان الدفع بالمحفظة، سيتم خصم المبلغ تلقائياً.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPayOrder(null)}>إلغاء</Button>
              <Button onClick={processPayment}>
                <DollarSign className="h-4 w-4 ml-1" /> تأكيد المحاسبة
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
