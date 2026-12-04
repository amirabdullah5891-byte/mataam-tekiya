'use client'

import { useEffect, useState, useCallback, useMemo } from 'react'
import {
  Plus, Minus, ShoppingCart, X, CheckCircle2, Loader2, Utensils,
  Search, ArrowLeft, ArrowRight, Clock, MapPin, ChefHat,
  ShoppingCart as CartIcon, RefreshCw, Store,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Card, CardContent,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { getDishImage, getCategoryIcon } from '@/lib/dish-images'
import { formatCurrency } from '@/lib/format'

type MenuItem = {
  id: string
  name: string
  category: string
  price: number
  discountedPrice: number
  description: string | null
  imageUrl: string | null
  prepTime: number | null
  isAvailable: boolean
  isVegetarian: boolean
  isSpicy: boolean
  isNew: boolean
  isBestSeller: boolean
  isChefSpecial: boolean
  avgRating: number
  totalReviews: number
}

type CartItem = {
  menuItem: MenuItem
  quantity: number
  notes?: string
}

type OrderType = 'dine_in' | 'takeaway'

export default function KioskPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeCategory, setActiveCategory] = useState<string>('الكل')
  const [search, setSearch] = useState('')

  const [cart, setCart] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)

  // نموذج الطلب
  const [orderType, setOrderType] = useState<OrderType>('dine_in')
  const [tableNumber, setTableNumber] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [orderNotes, setOrderNotes] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [orderConfirmation, setOrderConfirmation] = useState<{ orderNumber: string; total: number; itemCount: number } | null>(null)

  // ===== جلب المنيو =====
  const fetchMenu = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/public/menu')
      if (!res.ok) throw new Error()
      const json = await res.json()
      setMenuItems(json.items || [])
      setCategories(['الكل', ...(json.categories || [])])
    } catch {
      setError('تعذر جلب القائمة. تأكد من الاتصال.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMenu()
  }, [fetchMenu])

  // ===== فلترة الأصناف =====
  const filteredItems = useMemo(() => {
    let items = menuItems.filter(i => i.isAvailable)
    if (activeCategory !== 'الكل') {
      items = items.filter(i => i.category === activeCategory)
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      items = items.filter(i => i.name.toLowerCase().includes(q))
    }
    return items
  }, [menuItems, activeCategory, search])

  // تجميع حسب الفئة (لعرض الأقسام)
  const groupedItems = useMemo(() => {
    if (activeCategory !== 'الكل') {
      return { [activeCategory]: filteredItems }
    }
    const grouped: Record<string, MenuItem[]> = {}
    for (const item of filteredItems) {
      if (!grouped[item.category]) grouped[item.category] = []
      grouped[item.category].push(item)
    }
    return grouped
  }, [filteredItems, activeCategory])

  // ===== إدارة السلة =====
  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(c => c.menuItem.id === item.id)
      if (existing) {
        return prev.map(c =>
          c.menuItem.id === item.id
            ? { ...c, quantity: c.quantity + 1 }
            : c
        )
      }
      return [...prev, { menuItem: item, quantity: 1 }]
    })
    toast.success(`${item.name} أُضيف للسلة`, { duration: 1500 })
  }

  const updateQuantity = (itemId: string, delta: number) => {
    setCart(prev => {
      return prev
        .map(c => {
          if (c.menuItem.id === itemId) {
            const newQty = c.quantity + delta
            return newQty <= 0 ? null : { ...c, quantity: newQty }
          }
          return c
        })
        .filter(Boolean) as CartItem[]
    })
  }

  const removeFromCart = (itemId: string) => {
    setCart(prev => prev.filter(c => c.menuItem.id !== itemId))
  }

  const clearCart = () => setCart([])

  const cartTotal = cart.reduce((s, c) => s + (c.menuItem.discountedPrice || c.menuItem.price) * c.quantity, 0)
  const cartCount = cart.reduce((s, c) => s + c.quantity, 0)

  // ===== إرسال الطلب =====
  const handleSubmitOrder = async () => {
    if (cart.length === 0) {
      toast.error('السلة فارغة')
      return
    }
    if (orderType === 'dine_in' && !tableNumber.trim()) {
      toast.error('يرجى إدخال رقم الطاولة')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        customerName: customerName.trim() || null,
        customerPhone: customerPhone.trim() || null,
        tableNumber: orderType === 'dine_in' ? tableNumber.trim() : null,
        orderType,
        items: cart.map(c => ({
          menuItemId: c.menuItem.id,
          name: c.menuItem.name,
          quantity: c.quantity,
          price: c.menuItem.discountedPrice || c.menuItem.price,
          notes: c.notes || null,
        })),
        notes: orderNotes.trim() || null,
        paymentMethod: 'cash',
        // الكشك لا يتطلب كود كاشير - الطلب يُخصص تلقائياً لأقرب كاشير متاح
        orderSource: 'customer',
      }

      const res = await fetch('/api/public/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.error || 'فشل إرسال الطلب')
      }

      // نجاح
      setOrderConfirmation({
        orderNumber: json.order.orderNumber,
        total: json.order.total,
        itemCount: json.order.itemCount,
      })
      clearCart()
      setCartOpen(false)
      setTableNumber('')
      setCustomerName('')
      setCustomerPhone('')
      setOrderNotes('')
      toast.success('تم استلام طلبك بنجاح!')
    } catch (e: any) {
      toast.error(e.message || 'فشل إرسال الطلب')
    } finally {
      setSubmitting(false)
    }
  }

  const startNewOrder = () => {
    setOrderConfirmation(null)
    setActiveCategory('الكل')
    setSearch('')
  }

  // ===== عرض التحميل =====
  if (loading) {
    return (
      <div className="min-h-screen bg-amber-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-lg text-muted-foreground">جاري تحميل القائمة...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-amber-50 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <p className="text-destructive mb-4 text-lg">{error}</p>
            <Button size="lg" onClick={fetchMenu} className="h-14 text-base">
              <RefreshCw className="h-5 w-5 ml-2" />
              إعادة المحاولة
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex flex-col">
      {/* رأس كشك الطلب */}
      <header className="bg-white shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-md">
              <Utensils className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">{RESTAURANT_INFO.name}</h1>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Store className="h-3 w-3" />
                كشك الطلب الذاتي
              </p>
            </div>
          </div>

          {/* البحث */}
          <div className="flex-1 max-w-md relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="ابحث عن طبق..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-10 h-12 text-base"
            />
          </div>

          {/* زر السلة */}
          <Button
            onClick={() => setCartOpen(true)}
            className="h-14 px-6 text-base relative"
            size="lg"
          >
            <ShoppingCart className="h-6 w-6 ml-2" />
            السلة
            {cartCount > 0 && (
              <Badge className="absolute -top-2 -left-2 bg-destructive text-destructive-foreground text-sm min-w-7 h-7 flex items-center justify-center rounded-full">
                {cartCount}
              </Badge>
            )}
          </Button>
        </div>

        {/* شريط الفئات */}
        <div className="border-t bg-amber-50/50">
          <ScrollArea className="w-full">
            <div className="flex gap-2 p-3 max-w-7xl mx-auto">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-5 h-11 rounded-xl font-medium text-sm whitespace-nowrap transition-all ${
                    activeCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-md'
                      : 'bg-white text-foreground hover:bg-amber-100'
                  }`}
                >
                  {cat === 'الكل' ? '🍽️ الكل' : `${getCategoryIcon(cat)} ${cat}`}
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>
      </header>

      {/* المحتوى الرئيسي - قائمة الأطباق */}
      <main className="flex-1 overflow-y-auto p-4 max-w-7xl mx-auto w-full">
        {Object.keys(groupedItems).length === 0 ? (
          <div className="text-center py-20">
            <p className="text-lg text-muted-foreground">لا توجد أصناف مطابقة</p>
          </div>
        ) : (
          <div className="space-y-8 pb-32">
            {Object.entries(groupedItems).map(([category, items]) => (
              <section key={category}>
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2 sticky top-0 bg-gradient-to-br from-amber-50 to-orange-50 py-2 z-10">
                  <span className="text-2xl">{getCategoryIcon(category)}</span>
                  {category}
                  <span className="text-sm font-normal text-muted-foreground">
                    ({items.length} طبق)
                  </span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {items.map(item => {
                    const cartQty = cart.find(c => c.menuItem.id === item.id)?.quantity || 0
                    const displayPrice = item.discountedPrice || item.price
                    return (
                      <Card
                        key={item.id}
                        className={`overflow-hidden hover:shadow-lg transition-all ${
                          !item.isAvailable ? 'opacity-50' : ''
                        }`}
                      >
                          {/* صورة الطبق */}
                          <div className="relative h-40 bg-muted overflow-hidden">
                          <img
                            src={getDishImage(item.imageUrl, item.category)}
                            alt={item.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              ;(e.target as HTMLImageElement).style.display = 'none'
                            }}
                          />
                          {/* الشارات */}
                          <div className="absolute top-2 right-2 flex flex-col gap-1">
                            {item.isNew && (
                              <Badge className="bg-emerald-600 text-white text-xs">جديد</Badge>
                            )}
                            {item.isBestSeller && (
                              <Badge className="bg-amber-500 text-white text-xs">الأكثر مبيعاً</Badge>
                            )}
                            {item.isChefSpecial && (
                              <Badge className="bg-purple-600 text-white text-xs">اختيار الشيف</Badge>
                            )}
                          </div>
                          {item.discountedPrice < item.price && (
                            <div className="absolute top-2 left-2">
                              <Badge className="bg-destructive text-white text-xs">
                                خصم {Math.round((1 - item.discountedPrice / item.price) * 100)}%
                              </Badge>
                            </div>
                          )}
                          {!item.isAvailable && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <span className="text-white font-bold">غير متاح</span>
                            </div>
                          )}
                        </div>

                        <CardContent className="p-4">
                          <h3 className="font-bold text-lg leading-tight mb-1">{item.name}</h3>
                          {item.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                              {item.description}
                            </p>
                          )}

                          {/* معلومات إضافية */}
                          <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground">
                            {item.prepTime && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {item.prepTime} د
                              </span>
                            )}
                            {item.isSpicy && (
                              <span className="text-red-600 font-medium">🌶️ حار</span>
                            )}
                            {item.isVegetarian && (
                              <span className="text-emerald-600 font-medium">🥬 نباتي</span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xl font-bold text-primary">
                                {formatCurrency(displayPrice)}
                              </p>
                              {item.discountedPrice < item.price && (
                                <p className="text-xs text-muted-foreground line-through">
                                  {formatCurrency(item.price)}
                                </p>
                              )}
                            </div>

                            {cartQty > 0 ? (
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => updateQuantity(item.id, -1)}
                                  className="h-12 w-12 p-0"
                                >
                                  <Minus className="h-5 w-5" />
                                </Button>
                                <span className="text-xl font-bold w-8 text-center">{cartQty}</span>
                                <Button
                                  size="sm"
                                  onClick={() => addToCart(item)}
                                  className="h-12 w-12 p-0"
                                >
                                  <Plus className="h-5 w-5" />
                                </Button>
                              </div>
                            ) : (
                              <Button
                                onClick={() => addToCart(item)}
                                disabled={!item.isAvailable}
                                className="h-14 px-6 text-base"
                                size="lg"
                              >
                                <Plus className="h-5 w-5 ml-1" />
                                إضافة
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* ===== شريط السلة السفلي (للجوال) ===== */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-0 left-0 right-0 z-20 p-4 bg-white border-t shadow-lg">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">
                {cartCount} طبق • {cart.length} نوع
              </p>
              <p className="text-2xl font-bold text-primary">{formatCurrency(cartTotal)}</p>
            </div>
            <Button
              size="lg"
              onClick={() => setCartOpen(true)}
              className="h-14 px-8 text-base"
            >
              عرض السلة وإرسال الطلب
              <ArrowLeft className="h-5 w-5 ml-2" />
            </Button>
          </div>
        </div>
      )}

      {/* ===== نافذة السلة وإتمام الطلب ===== */}
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <CartIcon className="h-6 w-6" />
              سلة الطلب ({cartCount} طبق)
            </DialogTitle>
            <DialogDescription>
              راجع طلبك وأدخل بيانات التسليم
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-4">
              {/* عناصر السلة */}
              {cart.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-40" />
                  <p>السلة فارغة</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {cart.map(c => (
                    <div
                      key={c.menuItem.id}
                      className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{c.menuItem.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(c.menuItem.discountedPrice || c.menuItem.price)} × {c.quantity}
                          {' = '}
                          <span className="font-medium text-primary">
                            {formatCurrency((c.menuItem.discountedPrice || c.menuItem.price) * c.quantity)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateQuantity(c.menuItem.id, -1)}
                          className="h-10 w-10 p-0"
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="text-lg font-bold w-8 text-center">{c.quantity}</span>
                        <Button
                          size="sm"
                          onClick={() => addToCart(c.menuItem)}
                          className="h-10 w-10 p-0"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeFromCart(c.menuItem.id)}
                          className="h-10 w-10 p-0 text-destructive hover:text-destructive"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* نوع الطلب */}
              {cart.length > 0 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-base font-medium">نوع الطلب</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setOrderType('dine_in')}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                          orderType === 'dine_in'
                            ? 'border-primary bg-primary/5'
                            : 'border-muted hover:border-primary/30'
                        }`}
                      >
                        <Utensils className="h-7 w-7 text-primary" />
                        <span className="font-medium">داخل المطعم</span>
                      </button>
                      <button
                        onClick={() => setOrderType('takeaway')}
                        className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${
                          orderType === 'takeaway'
                            ? 'border-primary bg-primary/5'
                            : 'border-muted hover:border-primary/30'
                        }`}
                      >
                        <Store className="h-7 w-7 text-primary" />
                        <span className="font-medium">سفري</span>
                      </button>
                    </div>
                  </div>

                  {/* رقم الطاولة (للطلبات داخل المطعم) */}
                  {orderType === 'dine_in' && (
                    <div className="space-y-2">
                      <Label className="text-base font-medium">رقم الطاولة *</Label>
                      <Input
                        type="number"
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="مثال: 5"
                        className="h-14 text-lg text-center"
                      />
                    </div>
                  )}

                  {/* بيانات الزبون (اختياري) */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-sm">الاسم (اختياري)</Label>
                      <Input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="اسمك"
                        className="h-12"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm">الهاتف (اختياري)</Label>
                      <Input
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="09xxxxxxxx"
                        className="h-12"
                      />
                    </div>
                  </div>

                  {/* ملاحظات */}
                  <div className="space-y-2">
                    <Label className="text-sm">ملاحظات على الطلب (اختياري)</Label>
                    <Textarea
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="مثال: بدون بصل، حار..."
                      rows={2}
                    />
                  </div>
                </>
              )}
            </div>
          </ScrollArea>

          {/* الإجمالي وزر الإرسال */}
          {cart.length > 0 && (
            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between text-2xl font-bold">
                <span>الإجمالي</span>
                <span className="text-primary">{formatCurrency(cartTotal)}</span>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={clearCart}
                  className="h-14"
                  disabled={submitting}
                >
                  <X className="h-5 w-5 ml-1" />
                  إفراغ
                </Button>
                <Button
                  onClick={handleSubmitOrder}
                  className="flex-1 h-14 text-lg"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 ml-2 animate-spin" />
                      جاري الإرسال...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-5 w-5 ml-2" />
                      تأكيد وإرسال الطلب
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ===== شاشة تأكيد الطلب ===== */}
      <Dialog open={!!orderConfirmation} onOpenChange={() => {}}>
        <DialogContent className="max-w-md text-center">
          <div className="py-6">
            <div className="w-24 h-24 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-14 w-14 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold mb-2">تم استلام طلبك بنجاح!</h2>
            <p className="text-muted-foreground mb-6">
              سيتم تحضير طلبك قريباً. الرجاء الانتظار حتى يصلك الطلب.
            </p>

            <div className="bg-muted/50 rounded-xl p-4 space-y-2 mb-6">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">رقم الطلب:</span>
                <span className="font-bold font-mono text-lg text-primary">
                  {orderConfirmation?.orderNumber}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">عدد الأطباق:</span>
                <span className="font-bold">{orderConfirmation?.itemCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">الإجمالي:</span>
                <span className="font-bold text-primary text-lg">
                  {formatCurrency(orderConfirmation?.total || 0)}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 mb-6 text-sm text-amber-800">
              <p className="flex items-center justify-center gap-2">
                <ChefHat className="h-4 w-4" />
                الرجاء الانتظار حتى يقوم الكاشير بتأكيد طلبك
              </p>
            </div>

            <Button
              onClick={startNewOrder}
              size="lg"
              className="w-full h-14 text-base"
            >
              <Plus className="h-5 w-5 ml-2" />
              طلب جديد
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
