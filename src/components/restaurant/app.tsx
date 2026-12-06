'use client'

import { useState } from 'react'
import {
  LayoutDashboard, Receipt, ShoppingCart, Boxes, Wallet,
  Truck, BarChart3, Users, Utensils, LogOut, Menu, ChevronLeft, Bell, QrCode, Star, Shield,
  Clock, Ticket, Award, ChefHat, FileText, ClipboardList, PackageCheck,
  MessageSquare, Settings, Coins, Bot, Scale, Megaphone, Smartphone,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Sheet, SheetContent, SheetTrigger,
} from '@/components/ui/sheet'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { toast } from 'sonner'
import { apiFetch, clearSessionToken } from '@/lib/api-client'

import Dashboard from './dashboard'
import Invoices from './invoices'
import Purchases from './purchases'
import Inventory from './inventory'
import Expenses from './expenses'
import Suppliers from './suppliers'
import Reports from './reports'
import UsersManagement from './users'
import CustomerOrders from './customer-orders'
import CustomersManagement from './customers'
import ReviewsManagement from './reviews'
import AuditLogView from './audit-log'
import Shifts from './shifts'
import Coupons from './coupons'
import Loyalty from './loyalty'
import Recipes from './recipes'
import Employees from './employees'
import Vouchers from './vouchers'
import PurchaseOrders from './purchase-orders'
import InventoryOrders from './inventory-orders'
import Assets from './assets'
import Accounts from './accounts'
import Journal from './journal'
import SettingsPage from './settings'
import SmsManagement from './sms'
import CashierPOS from './cashier-pos'
import KitchenDisplay from './kitchen-display'
import InstallPWAButton from './install-pwa'
import CostTracking from './cost-tracking'
import AiForecast from './ai-forecast'
import FinancialStatements from './financial-statements'
import Marketing from './marketing'
import WalletManagement from './wallet-management'

export type AppUser = {
  id: string
  username: string
  name: string
  role: string
  jobTitle: string | null
  cashierCode: string | null
  permissions: Record<string, boolean>
  lastLogin: string | null
}

type Tab =
  | 'dashboard'
  | 'invoices'
  | 'purchases'
  | 'inventory'
  | 'expenses'
  | 'suppliers'
  | 'reports'
  | 'users'
  | 'customerOrders'
  | 'customers'
  | 'reviews'
  | 'audit'
  | 'shifts'
  | 'coupons'
  | 'loyalty'
  | 'recipes'
  | 'employees'
  | 'vouchers'
  | 'purchaseOrders'
  | 'inventoryOrders'
  | 'assets'
  | 'accounts'
  | 'journal'
  | 'settings'
  | 'sms'
  | 'costTracking'
  | 'aiForecast'
  | 'financialStatements'
  | 'marketing'
  | 'walletManagement'

const NAV_SECTIONS: {
  title: string
  items: {
    id: Tab
    label: string
    icon: React.ReactNode
    adminOnly?: boolean
  }[]
}[] = [
  {
    title: 'العمليات اليومية',
    items: [
      { id: 'dashboard', label: 'لوحة المعلومات', icon: <LayoutDashboard className="h-5 w-5" /> },
      { id: 'customerOrders', label: 'طلبات الزبائن', icon: <Bell className="h-5 w-5" /> },
      { id: 'invoices', label: 'الفواتير', icon: <Receipt className="h-5 w-5" /> },
      { id: 'purchases', label: 'المشتريات', icon: <ShoppingCart className="h-5 w-5" /> },
    ],
  },
  {
    title: 'الإدارة',
    items: [
      { id: 'customers', label: 'المحافظ الرقمية', icon: <Wallet className="h-5 w-5" /> },
      { id: 'shifts', label: 'الورديات', icon: <Clock className="h-5 w-5" /> },
      { id: 'coupons', label: 'الكوبونات', icon: <Ticket className="h-5 w-5" /> },
      { id: 'loyalty', label: 'نقاط الولاء', icon: <Award className="h-5 w-5" /> },
      { id: 'inventory', label: 'المخزون', icon: <Boxes className="h-5 w-5" /> },
      { id: 'suppliers', label: 'الموردون', icon: <Truck className="h-5 w-5" /> },
      { id: 'reviews', label: 'تقييمات الأطباق', icon: <Star className="h-5 w-5" /> },
      { id: 'marketing', label: 'الحملات التسويقية', icon: <Megaphone className="h-5 w-5" /> },
    ],
  },
  {
    title: 'الحسابات المالية',
    items: [
      { id: 'expenses', label: 'المصروفات', icon: <Wallet className="h-5 w-5" /> },
      { id: 'walletManagement', label: 'إدارة المحفظة', icon: <Wallet className="h-5 w-5" /> },
      { id: 'vouchers', label: 'السندات المالية', icon: <FileText className="h-5 w-5" /> },
      { id: 'purchaseOrders', label: 'أوامر الشراء', icon: <ClipboardList className="h-5 w-5" /> },
      { id: 'inventoryOrders', label: 'أوامر المخزون', icon: <PackageCheck className="h-5 w-5" /> },
      { id: 'assets', label: 'الأصول الثابتة', icon: <Boxes className="h-5 w-5" /> },
      { id: 'accounts', label: 'دليل الحسابات', icon: <FileText className="h-5 w-5" /> },
      { id: 'journal', label: 'القيود المحاسبية', icon: <Receipt className="h-5 w-5" /> },
      { id: 'financialStatements', label: 'القوائم المالية', icon: <Scale className="h-5 w-5" />, adminOnly: true },
    ],
  },
  {
    title: 'الموارد البشرية',
    items: [
      { id: 'employees', label: 'الموظفون', icon: <Users className="h-5 w-5" /> },
      { id: 'recipes', label: 'بطاقات الأطباق', icon: <ChefHat className="h-5 w-5" /> },
      { id: 'costTracking', label: 'تتبع التكلفة', icon: <Coins className="h-5 w-5" /> },
    ],
  },
  {
    title: 'النظام',
    items: [
      { id: 'reports', label: 'التقارير', icon: <BarChart3 className="h-5 w-5" /> },
      { id: 'aiForecast', label: 'التنبؤ بالذكاء الاصطناعي', icon: <Bot className="h-5 w-5" /> },
      { id: 'sms', label: 'سجل SMS', icon: <MessageSquare className="h-5 w-5" /> },
      { id: 'audit', label: 'سجل الأحداث', icon: <Shield className="h-5 w-5" /> },
      { id: 'users', label: 'المستخدمون', icon: <Users className="h-5 w-5" />, adminOnly: true },
      { id: 'settings', label: 'الإعدادات', icon: <Settings className="h-5 w-5" />, adminOnly: true },
    ],
  },
]

const roleLabel: Record<string, string> = {
  admin: 'مدير',
  manager: 'مشرف',
  cashier: 'كاشير',
  kitchen: 'غرفة المناولة',
}

type SidebarContentProps = {
  user: AppUser
  tab: Tab
  onSelectTab: (tab: Tab) => void
  onSignOut: () => void
}

function SidebarContent({ user, tab, onSelectTab, onSignOut }: SidebarContentProps) {
  return (
    <div className="flex flex-col h-full">
      {/* رأس الشريط */}
      <div className="p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-md flex-shrink-0">
            <Utensils className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-tight truncate">{RESTAURANT_INFO.name}</h1>
            <p className="text-xs text-primary font-medium leading-tight truncate">
              {RESTAURANT_INFO.subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* روابط التنقل */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* روابط واجهة الزبون */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
            واجهة الزبون
          </p>
          <div className="space-y-1">
            <a
              href="/menu"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-right text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Utensils className="h-5 w-5" />
              <span className="flex-1">عرض المنيو</span>
            </a>
            <a
              href="/kiosk"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-right text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="flex-1">كشك الطلب الذاتي</span>
            </a>
            <a
              href="/mobile-app"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-right text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Smartphone className="h-5 w-5" />
              <span className="flex-1">تطبيق الجوال</span>
            </a>
            <a
              href="/qrcode"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-right text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <QrCode className="h-5 w-5" />
              <span className="flex-1">طباعة QR Code</span>
            </a>
          </div>
        </div>

        {NAV_SECTIONS.map(section => {
          const visibleItems = section.items.filter(item => {
            // adminOnly: فقط للمدير
            if (item.adminOnly && user.role !== 'admin') return false
            // فحص الصلاحيات
            if (user.permissions && user.permissions[item.id] === false) return false
            return true
          })
          if (visibleItems.length === 0) return null
          return (
            <div key={section.title}>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
                {section.title}
              </p>
              <div className="space-y-1">
                {visibleItems.map(item => (
                  <button
                    key={item.id}
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-right ${
                      tab === item.id
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    }`}
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {tab === item.id && <ChevronLeft className="h-4 w-4" />}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </nav>

      {/* بطاقة المستخدم */}
      <div className="p-3 border-t">
        <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
          <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
            {user.name.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user.name}</p>
            <div className="flex items-center gap-1 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {user.jobTitle || roleLabel[user.role] || user.role}
              </Badge>
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onSignOut}
          className="w-full mt-2 text-destructive hover:text-destructive"
        >
          <LogOut className="ml-2 h-4 w-4" />
          تسجيل الخروج
        </Button>
      </div>
    </div>
  )
}

export default function AppClient({ user }: { user: AppUser }) {
  const [tab, setTab] = useState<Tab>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // تجاهل
    }
    clearSessionToken()
    toast.success('تم تسجيل الخروج')
    setTimeout(() => {
      window.location.href = '/'
    }, 300)
  }

  const handleSelectTab = (newTab: Tab) => {
    setTab(newTab)
    setMobileOpen(false)
  }

  const sidebarProps: SidebarContentProps = {
    user,
    tab,
    onSelectTab: handleSelectTab,
    onSignOut: handleSignOut,
  }

  // ============ وضع الكاشير: واجهة مخصصة فقط ============
  // الكاشير يستلم الدفع ويتابع الطلبات (لا يُنشئ طلبات)
  if (user.role === 'cashier') {
    return (
      <div className="min-h-screen bg-background">
        {/* رأس علوي بسيط */}
        <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur-md">
          <div className="flex items-center justify-between p-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                {user.name.charAt(0)}
              </div>
              <div>
                <p className="text-sm font-bold leading-tight">{RESTAURANT_INFO.name}</p>
                <p className="text-xs text-muted-foreground">
                  {user.name} • كاشير
                  {user.cashierCode && (
                    <span className="font-mono text-primary font-bold"> ({user.cashierCode})</span>
                  )}
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 ml-1" /> خروج
            </Button>
          </div>
        </header>

        <main className="p-4 lg:p-6">
          <div className="max-w-7xl mx-auto">
            <CashierPOS user={user} />
          </div>
        </main>
        <InstallPWAButton />
      </div>
    )
  }

  // ============ وضع غرفة المناولة: شاشة عرض الطلبات فقط ============
  // المستخدم بدور kitchen يرى فقط شاشة عرض طلبات الزبائن (Kitchen Display)
  if (user.role === 'kitchen') {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur-md">
          <div className="flex items-center justify-between p-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-purple-600 text-white flex items-center justify-center">
                <Utensils className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold leading-tight">{RESTAURANT_INFO.name}</p>
                <p className="text-xs text-muted-foreground">{user.name} • غرفة المناولة</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 ml-1" /> خروج
            </Button>
          </div>
        </header>
        <KitchenDisplay user={user} />
        <InstallPWAButton />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex bg-background">
      {/* الشريط الجانبي - سطح المكتب */}
      <aside className="hidden lg:flex w-72 flex-col border-l bg-card sticky top-0 h-screen flex-shrink-0">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* الشريط الجانبي - الجوال */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="right" className="w-72 p-0">
          <SidebarContent {...sidebarProps} />
        </SheetContent>
      </Sheet>

      {/* المحتوى الرئيسي */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* رأس علوي للجوال */}
        <header className="lg:hidden sticky top-0 z-30 border-b bg-card/90 backdrop-blur-md">
          <div className="flex items-center justify-between p-3">
            <Button variant="outline" size="icon" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <div className="text-center">
              <p className="text-sm font-bold leading-tight">{RESTAURANT_INFO.name}</p>
              <p className="text-xs text-primary">{RESTAURANT_INFO.subtitle}</p>
            </div>
            <div className="w-10" />
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-4 lg:p-6">
          <div className="max-w-7xl mx-auto">
            {tab === 'dashboard' && <Dashboard user={user} />}
            {tab === 'customerOrders' && <CustomerOrders user={user} />}
            {tab === 'invoices' && <Invoices user={user} />}
            {tab === 'purchases' && <Purchases user={user} />}
            {tab === 'customers' && <CustomersManagement user={user} />}
            {tab === 'shifts' && <Shifts user={user} />}
            {tab === 'coupons' && <Coupons user={user} />}
            {tab === 'loyalty' && <Loyalty user={user} />}
            {tab === 'inventory' && <Inventory user={user} />}
            {tab === 'expenses' && <Expenses user={user} />}
            {tab === 'walletManagement' && (user.role === 'admin' || user.role === 'manager') && <WalletManagement user={user} />}
            {tab === 'suppliers' && <Suppliers user={user} />}
            {tab === 'reviews' && <ReviewsManagement user={user} />}
            {tab === 'recipes' && <Recipes user={user} />}
            {tab === 'employees' && <Employees user={user} />}
            {tab === 'vouchers' && <Vouchers user={user} />}
            {tab === 'purchaseOrders' && <PurchaseOrders user={user} />}
            {tab === 'inventoryOrders' && <InventoryOrders user={user} />}
            {tab === 'assets' && <Assets user={user} />}
            {tab === 'accounts' && <Accounts user={user} />}
            {tab === 'journal' && <Journal user={user} />}
            {tab === 'sms' && <SmsManagement user={user} />}
            {tab === 'costTracking' && <CostTracking user={user} />}
            {tab === 'aiForecast' && (user.role === 'admin' || user.role === 'manager') && <AiForecast user={user} />}
            {tab === 'financialStatements' && user.role === 'admin' && <FinancialStatements user={user} />}
            {tab === 'marketing' && (user.role === 'admin' || user.role === 'manager') && <Marketing user={user} />}
            {tab === 'settings' && user.role === 'admin' && <SettingsPage user={user} />}
            {tab === 'reports' && <Reports />}
            {tab === 'audit' && user.role !== 'cashier' && <AuditLogView user={user} />}
            {tab === 'users' && user.role === 'admin' && <UsersManagement currentUser={user} />}
          </div>
        </main>
      </div>
      <InstallPWAButton />
    </div>
  )
}
