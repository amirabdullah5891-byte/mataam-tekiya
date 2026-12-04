'use client'

import { useEffect, useState } from 'react'
import {
  Utensils, Bell, Wallet, Award, ShoppingBag, Download, Smartphone,
  QrCode, TrendingUp, Clock, CheckCircle2, Loader2, MapPin, Phone,
  Star,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { formatCurrency, formatDateTime } from '@/lib/format'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type CustomerData = {
  phone: string
  name: string | null
  balance: number
  loyaltyPoints: number
  totalSpent: number
  totalOrders: number
  tier: string
}

type OrderHistory = {
  orderNumber: string
  total: number
  status: string
  itemCount: number
  orderType: string
  createdAt: string
  completedAt: string | null
}

const TIER_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  regular: { label: 'عادي', color: 'bg-gray-500', icon: '🥉' },
  silver: { label: 'فضي', color: 'bg-gray-400', icon: '🥈' },
  gold: { label: 'ذهبي', color: 'bg-amber-500', icon: '🥇' },
  platinum: { label: 'بلاتيني', color: 'bg-purple-500', icon: '💎' },
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'قيد الانتظار', color: 'bg-amber-500' },
  confirmed: { label: 'مؤكد', color: 'bg-blue-500' },
  preparing: { label: 'قيد التحضير', color: 'bg-purple-500' },
  ready: { label: 'جاهز', color: 'bg-emerald-500' },
  completed: { label: 'مكتمل', color: 'bg-emerald-600' },
  cancelled: { label: 'ملغى', color: 'bg-destructive' },
}

export default function MobileAppPage() {
  const [phone, setPhone] = useState('')
  const [customer, setCustomer] = useState<CustomerData | null>(null)
  const [orders, setOrders] = useState<OrderHistory[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // PWA install state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>('default')

  useEffect(() => {
    // فحص وضع standalone
    if (typeof window !== 'undefined') {
      const standalone = window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true
      setIsStandalone(standalone)

      // دعم الإشعارات
      if ('Notification' in window) {
        setNotificationPermission(Notification.permission)
      } else {
        setNotificationPermission('unsupported')
      }

      // الاستماع لحدث التثبيت
      const handler = (e: Event) => {
        e.preventDefault()
        setDeferredPrompt(e as BeforeInstallPromptEvent)
        setCanInstall(true)
      }
      window.addEventListener('beforeinstallprompt', handler)
      return () => window.removeEventListener('beforeinstallprompt', handler)
    }
  }, [])

  // ===== جلب بيانات الزبون =====
  const fetchCustomerData = async () => {
    if (!phone.trim() || phone.trim().length < 6) {
      toast.error('أدخل رقم هاتف صحيح')
      return
    }
    setLoading(true)
    setError(null)
    try {
      // 1) جلب بيانات الزبون والمحفظة من endpoint الولاء العام
      const loyaltyRes = await fetch(`/api/public/loyalty?phone=${encodeURIComponent(phone.trim())}`)
      const loyaltyJson = await loyaltyRes.json()
      if (!loyaltyRes.ok) {
        throw new Error(loyaltyJson.error || 'تعذر جلب البيانات')
      }
      if (!loyaltyJson.customer) {
        setError(loyaltyJson.message || 'لا يوجد حساب مرتبط بهذا الرقم')
        setCustomer(null)
        setOrders([])
        return
      }
      const c = loyaltyJson.customer
      setCustomer({
        phone: phone.trim(),
        name: c.name,
        balance: c.balance || 0,
        loyaltyPoints: c.loyaltyPoints || 0,
        totalSpent: c.totalSpent || 0,
        totalOrders: c.totalOrders || 0,
        tier: c.tier || 'regular',
      })

      // 2) جلب سجل الطلبات من endpoint تتبع الطلبات
      try {
        const ordersRes = await fetch(`/api/public/order-tracking?phone=${encodeURIComponent(phone.trim())}`)
        if (ordersRes.ok) {
          const ordersJson = await ordersRes.json()
          setOrders(ordersJson.orders || [])
        } else {
          setOrders([])
        }
      } catch {
        setOrders([])
      }
    } catch (e: any) {
      setError(e.message || 'تعذر جلب البيانات')
      setCustomer(null)
      setOrders([])
    } finally {
      setLoading(false)
    }
  }

  // ===== تثبيت التطبيق =====
  const handleInstall = async () => {
    if (!deferredPrompt) {
      toast.info('لتثبيت التطبيق: استخدم خيار "إضافة إلى الشاشة الرئيسية" من قائمة المتصفح')
      return
    }
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') {
      toast.success('تم تثبيت التطبيق')
    }
    setDeferredPrompt(null)
    setCanInstall(false)
  }

  // ===== طلب إذن الإشعارات =====
  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      toast.error('المتصفح لا يدعم الإشعارات')
      return
    }
    const permission = await Notification.requestPermission()
    setNotificationPermission(permission)
    if (permission === 'granted') {
      // إرسال إشعار تجريبي
      new Notification('مطعم التكية', {
        body: 'تم تفعيل الإشعارات بنجاح! ستصلنا تنبيهات الطلبات والعروض',
        icon: '/icon-192.png',
      })
      toast.success('تم تفعيل الإشعارات')
    } else {
      toast.error('لم يتم منح إذن الإشعارات')
    }
  }

  const tier = customer ? TIER_LABELS[customer.tier] || TIER_LABELS.regular : null

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50">
      {/* الرأس */}
      <header className="bg-white shadow-sm sticky top-0 z-30">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h1 className="text-base font-bold leading-tight">{RESTAURANT_INFO.name}</h1>
            <p className="text-xs text-muted-foreground">تطبيق الزبون</p>
          </div>
          {isStandalone && (
            <Badge className="bg-emerald-600 text-white">
              <CheckCircle2 className="h-3 w-3 ml-1" />
              مثبت
            </Badge>
          )}
        </div>
      </header>

      <main className="max-w-md mx-auto p-4 space-y-4 pb-20">
        {/* ===== قسم التثبيت ===== */}
        {!isStandalone && (
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center flex-shrink-0">
                  <Download className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold">ثبّت التطبيق على جهازك</p>
                  <p className="text-xs text-muted-foreground mb-3">
                    للوصول السريع والعمل بدون متصفح
                  </p>
                  <Button
                    onClick={handleInstall}
                    size="sm"
                    className="w-full"
                    disabled={!canInstall}
                  >
                    <Download className="h-4 w-4 ml-1" />
                    {canInstall ? 'تثبيت التطبيق' : 'استخدم قائمة المتصفح للتثبيت'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== قسم الإشعارات ===== */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center flex-shrink-0">
                <Bell className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">تفعيل الإشعارات</p>
                <p className="text-xs text-muted-foreground mb-3">
                  تنبيهات حالة الطلبات والعروض التسويقية
                </p>
                {notificationPermission === 'granted' ? (
                  <Badge className="bg-emerald-600 text-white">
                    <CheckCircle2 className="h-3 w-3 ml-1" />
                    مفعّلة
                  </Badge>
                ) : notificationPermission === 'unsupported' ? (
                  <p className="text-xs text-muted-foreground">المتصفح لا يدعم الإشعارات</p>
                ) : (
                  <Button
                    onClick={handleEnableNotifications}
                    size="sm"
                    variant="outline"
                    className="w-full"
                  >
                    <Bell className="h-4 w-4 ml-1" />
                    تفعيل الإشعارات
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ===== روابط سريعة ===== */}
        <div className="grid grid-cols-2 gap-3">
          <a
            href="/menu"
            className="block p-4 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-2">
              <Utensils className="h-6 w-6" />
            </div>
            <p className="font-medium text-sm">عرض المنيو</p>
            <p className="text-xs text-muted-foreground">تصفح الأطباق</p>
          </a>

          <a
            href="/kiosk"
            className="block p-4 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center mx-auto mb-2">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="font-medium text-sm">كشك الطلب</p>
            <p className="text-xs text-muted-foreground">اطلب بنفسك</p>
          </a>

          <a
            href="/qrcode"
            className="block p-4 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-purple-500 text-white flex items-center justify-center mx-auto mb-2">
              <QrCode className="h-6 w-6" />
            </div>
            <p className="font-medium text-sm">QR Code</p>
            <p className="text-xs text-muted-foreground">امسح واطلب</p>
          </a>

          <a
            href="https://wa.me/2499129826066"
            target="_blank"
            rel="noopener noreferrer"
            className="block p-4 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow text-center"
          >
            <div className="w-12 h-12 rounded-xl bg-green-500 text-white flex items-center justify-center mx-auto mb-2">
              <Phone className="h-6 w-6" />
            </div>
            <p className="font-medium text-sm">تواصل معنا</p>
            <p className="text-xs text-muted-foreground">واتساب</p>
          </a>
        </div>

        {/* ===== قسم المحفظة والنقاط ===== */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">محفظتي ونقاطي</CardTitle>
            <CardDescription>أدخل رقم هاتفك لعرض رصيدك وسجل طلباتك</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xxxxxxxx"
                onKeyDown={(e) => e.key === 'Enter' && fetchCustomerData()}
              />
              <Button onClick={fetchCustomerData} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'عرض'}
              </Button>
            </div>

            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}

            {customer && tier && (
              <div className="space-y-3 animate-slide-up">
                {/* بطاقة المحفظة */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-primary to-amber-600 text-white shadow-md">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm opacity-90">رصيد المحفظة</span>
                    <Badge className="bg-white/20 text-white border-0">
                      {tier.icon} {tier.label}
                    </Badge>
                  </div>
                  <p className="text-3xl font-bold mb-1">{formatCurrency(customer.balance)}</p>
                  <p className="text-xs opacity-80">
                    {customer.name ? `مرحباً ${customer.name}` : 'مرحباً بك'}
                  </p>
                </div>

                {/* النقاط والإحصائيات */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-lg bg-amber-50 text-center">
                    <Award className="h-5 w-5 text-amber-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-amber-600">{customer.loyaltyPoints}</p>
                    <p className="text-xs text-muted-foreground">نقطة ولاء</p>
                  </div>
                  <div className="p-3 rounded-lg bg-purple-50 text-center">
                    <ShoppingBag className="h-5 w-5 text-purple-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-purple-600">{customer.totalOrders}</p>
                    <p className="text-xs text-muted-foreground">طلب</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 text-center">
                    <TrendingUp className="h-5 w-5 text-emerald-600 mx-auto mb-1" />
                    <p className="text-lg font-bold text-emerald-600">{formatCurrency(customer.totalSpent).replace(' ج.س', '')}</p>
                    <p className="text-xs text-muted-foreground">إجمالي الإنفاق</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ===== سجل الطلبات ===== */}
        {customer && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4" />
                سجل الطلبات ({orders.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {orders.length === 0 ? (
                <div className="p-6 text-center text-muted-foreground text-sm">
                  لا توجد طلبات سابقة
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="divide-y">
                    {orders.map(order => {
                      const status = STATUS_LABELS[order.status] || STATUS_LABELS.pending
                      return (
                        <div key={order.orderNumber} className="p-3 hover:bg-muted/30">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <div>
                              <p className="font-medium font-mono text-sm">{order.orderNumber}</p>
                              <p className="text-xs text-muted-foreground">
                                {formatDateTime(order.createdAt)}
                              </p>
                            </div>
                            <Badge className={`${status.color} text-white text-xs`}>
                              {status.label}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">
                              {order.itemCount} طبق • {order.orderType === 'dine_in' ? 'داخل المطعم' : 'سفري'}
                            </span>
                            <span className="font-bold text-primary">
                              {formatCurrency(order.total)}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        )}

        {/* ===== معلومات المطعم ===== */}
        <Card>
          <CardContent className="p-4 space-y-2 text-sm">
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <span className="text-muted-foreground">{RESTAURANT_INFO.address}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-primary flex-shrink-0" />
              <span className="text-muted-foreground" dir="ltr">
                {RESTAURANT_INFO.phones.join(' - ')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-primary flex-shrink-0" />
              <span className="text-muted-foreground">{RESTAURANT_INFO.subtitle}</span>
            </div>
          </CardContent>
        </Card>

        {/* ===== تذييل ===== */}
        <p className="text-center text-xs text-muted-foreground pt-4">
          مطعم التكية - الإصدار {RESTAURANT_INFO.version}
          <br />
          جميع الحقوق محفوظة © {new Date().getFullYear()}
        </p>
      </main>
    </div>
  )
}
