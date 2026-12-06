'use client'

import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Loader2, Wallet, Search, Phone, User, Eye, X, Check, Ban,
  RefreshCw, Plus, History, TrendingUp, TrendingDown, Coins,
  ClipboardList, Banknote, Building2, Receipt, ImageOff,
  Clock, AlertCircle, CheckCircle2, XCircle,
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
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from '@/components/ui/tabs'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

// ============ الأنواع (Types) ============

type TopupRequest = {
  id: string
  requestNumber: string
  customerId: string
  method: string // bank_transfer, cash
  amount: number
  bankReceiptUrl: string | null
  bankTxnLast4: string | null
  bankAccount: string | null
  status: string // pending, approved, rejected
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
  customer: {
    id: string
    phone: string
    name: string | null
    balance: number
    isActive: boolean
  }
  reviewedBy: { id: string; name: string; jobTitle: string | null } | null
}

type WalletCustomer = {
  id: string
  phone: string
  name: string | null
  balance: number
  isActive: boolean
  createdAt: string
  _count?: { walletTransactions: number; orders: number }
}

type WalletTransaction = {
  id: string
  type: string
  amount: number
  balanceBefore: number
  balanceAfter: number
  description: string | null
  reference: string | null
  createdBy: { name: string } | null
  createdAt: string
}

type WalletStats = {
  totalRequests: number
  pending: number
  approved: number
  rejected: number
  totalAmount: number
}

// ============ دوال مساعدة ============

function statusMeta(status: string): {
  label: string
  variant: 'default' | 'secondary' | 'destructive' | 'outline'
  className?: string
  icon: React.ReactNode
} {
  switch (status) {
    case 'pending':
      return {
        label: 'معلق',
        variant: 'secondary',
        className: 'bg-amber-100 text-amber-700 border-amber-300',
        icon: <Clock className="h-3 w-3" />,
      }
    case 'approved':
      return {
        label: 'موافق عليه',
        variant: 'default',
        className: 'bg-emerald-600 hover:bg-emerald-600 text-white',
        icon: <CheckCircle2 className="h-3 w-3" />,
      }
    case 'rejected':
      return {
        label: 'مرفوض',
        variant: 'destructive',
        icon: <XCircle className="h-3 w-3" />,
      }
    default:
      return { label: status, variant: 'outline', icon: null }
  }
}

function methodMeta(method: string): { label: string; icon: React.ReactNode } {
  switch (method) {
    case 'bank_transfer':
      return { label: 'تحويل بنكي', icon: <Building2 className="h-3.5 w-3.5" /> }
    case 'cash':
      return { label: 'نقدي', icon: <Banknote className="h-3.5 w-3.5" /> }
    default:
      return { label: method, icon: <Wallet className="h-3.5 w-3.5" /> }
  }
}

// ============ المكوّن الرئيسي ============

export default function WalletManagement({ user }: { user: AppUser }) {
  const isManager = user.role === 'admin' || user.role === 'manager'

  // --- طلبات الشحن المعلقة (تبويب 1) ---
  const [pendingRequests, setPendingRequests] = useState<TopupRequest[]>([])
  const [pendingLoading, setPendingLoading] = useState(true)
  const [rejectTarget, setRejectTarget] = useState<TopupRequest | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null) // id of request being processed
  const [receiptViewer, setReceiptViewer] = useState<TopupRequest | null>(null)

  // --- سجل الشحنات (تبويب 2) ---
  const [allRequests, setAllRequests] = useState<TopupRequest[]>([])
  const [allLoading, setAllLoading] = useState(true)
  const [historyFilter, setHistoryFilter] = useState<'all' | 'approved' | 'rejected' | 'pending'>('all')

  // --- المحافظ الرقمية (تبويب 3) ---
  const [customers, setCustomers] = useState<WalletCustomer[]>([])
  const [customersLoading, setCustomersLoading] = useState(true)
  const [customersSearch, setCustomersSearch] = useState('')
  const [topupCustomer, setTopupCustomer] = useState<WalletCustomer | null>(null)
  const [topupAmount, setTopupAmount] = useState('')
  const [topupDescription, setTopupDescription] = useState('')
  const [topupSubmitting, setTopupSubmitting] = useState(false)
  const [historyCustomer, setHistoryCustomer] = useState<WalletCustomer | null>(null)
  const [historyTransactions, setHistoryTransactions] = useState<WalletTransaction[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  // --- الإحصائيات (تبويب 4) ---
  const [stats, setStats] = useState({
    activeWallets: 0,
    totalBalance: 0,
    pendingTopups: 0,
    todayTopups: 0,
    todayRefunds: 0,
  })
  const [statsLoading, setStatsLoading] = useState(true)

  // ============ جلب البيانات ============

  const fetchPending = useCallback(async () => {
    setPendingLoading(true)
    try {
      const res = await apiFetch('/api/wallet/topup-requests?status=pending')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setPendingRequests(json.requests || [])
    } catch (e: any) {
      toast.error(e.message || 'تعذر جلب الطلبات المعلقة')
    } finally {
      setPendingLoading(false)
    }
  }, [])

  const fetchAll = useCallback(async () => {
    setAllLoading(true)
    try {
      const res = await apiFetch('/api/wallet/topup-requests?status=all')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setAllRequests(json.requests || [])
    } catch (e: any) {
      toast.error(e.message || 'تعذر جلب سجل الشحنات')
    } finally {
      setAllLoading(false)
    }
  }, [])

  const fetchCustomers = useCallback(async () => {
    setCustomersLoading(true)
    try {
      const url = `/api/customers${customersSearch ? `?search=${encodeURIComponent(customersSearch)}` : ''}`
      const res = await apiFetch(url)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setCustomers(json.customers || [])
    } catch (e: any) {
      toast.error(e.message || 'تعذر جلب المحافظ')
    } finally {
      setCustomersLoading(false)
    }
  }, [customersSearch])

  const fetchStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      // جلب إحصائيات المحافظ
      const customersRes = await apiFetch('/api/customers')
      const customersJson = await customersRes.json()
      const allCustomers: WalletCustomer[] = customersJson.customers || []

      // جلب إحصائيات الطلبات
      const reqRes = await apiFetch('/api/wallet/topup-requests?status=all&limit=500')
      const reqJson = await reqRes.json()
      const allRequestsList: TopupRequest[] = reqJson.requests || []

      // حساب إحصائيات اليوم
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const todayRequests = allRequestsList.filter(
        (r) => new Date(r.createdAt) >= today
      )

      setStats({
        activeWallets: allCustomers.filter((c) => c.isActive).length,
        totalBalance: allCustomers.reduce((s, c) => s + (c.balance || 0), 0),
        pendingTopups: allRequestsList.filter((r) => r.status === 'pending').length,
        todayTopups: todayRequests.filter((r) => r.status === 'approved').reduce(
          (s, r) => s + r.amount, 0
        ),
        todayRefunds: 0, // سيُحسب من معاملات الاسترجاع لو توفّرت
      })
    } catch (e: any) {
      // تجاهل - الإحصائيات لا تمنع التطبيق
    } finally {
      setStatsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isManager) {
      fetchPending()
      fetchAll()
      fetchCustomers()
      fetchStats()
    }
  }, [isManager, fetchPending, fetchAll, fetchCustomers, fetchStats])

  // ============ إجراءات الموافقة/الرفض ============

  const handleApprove = async (request: TopupRequest) => {
    setActionLoading(request.id)
    try {
      const res = await apiFetch('/api/wallet/topup-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: request.id, action: 'approve' }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success(`تم شحن المحفظة بنجاح. الرصيد الجديد: ${formatCurrency(json.newBalance)}`)

      // تحديث القوائم
      setPendingRequests((prev) => prev.filter((r) => r.id !== request.id))
      setAllRequests((prev) =>
        prev.map((r) =>
          r.id === request.id
            ? {
                ...r,
                status: 'approved',
                reviewedAt: new Date().toISOString(),
                reviewedBy: { id: user.id, name: user.name, jobTitle: user.jobTitle },
              }
            : r
        )
      )
      fetchCustomers()
      fetchStats()
    } catch (e: any) {
      toast.error(e.message || 'فشل في الموافقة على الطلب')
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async () => {
    if (!rejectTarget) return
    if (!rejectionReason.trim()) {
      toast.error('يرجى إدخال سبب الرفض')
      return
    }
    setActionLoading(rejectTarget.id)
    try {
      const res = await apiFetch('/api/wallet/topup-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: rejectTarget.id,
          action: 'reject',
          rejectionReason: rejectionReason.trim(),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success('تم رفض الطلب')

      setPendingRequests((prev) => prev.filter((r) => r.id !== rejectTarget.id))
      setAllRequests((prev) =>
        prev.map((r) =>
          r.id === rejectTarget.id
            ? {
                ...r,
                status: 'rejected',
                rejectionReason: rejectionReason.trim(),
                reviewedAt: new Date().toISOString(),
                reviewedBy: { id: user.id, name: user.name, jobTitle: user.jobTitle },
              }
            : r
        )
      )
      setRejectTarget(null)
      setRejectionReason('')
      fetchStats()
    } catch (e: any) {
      toast.error(e.message || 'فشل في رفض الطلب')
    } finally {
      setActionLoading(null)
    }
  }

  // ============ شحن مباشر ============

  const openTopup = (c: WalletCustomer) => {
    setTopupCustomer(c)
    setTopupAmount('')
    setTopupDescription('')
  }

  const submitTopup = async () => {
    if (!topupCustomer) return
    if (!topupAmount || Number(topupAmount) <= 0) {
      toast.error('أدخل مبلغاً صحيحاً')
      return
    }
    setTopupSubmitting(true)
    try {
      const res = await apiFetch('/api/wallet/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: topupCustomer.id,
          amount: Number(topupAmount),
          description: topupDescription.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      toast.success(`تم شحن ${formatCurrency(Number(topupAmount))} لمحفظة ${topupCustomer.phone}`)
      setTopupCustomer(null)
      fetchCustomers()
      fetchStats()
    } catch (e: any) {
      toast.error(e.message || 'فشل في الشحن')
    } finally {
      setTopupSubmitting(false)
    }
  }

  // ============ سجل معاملات زبون ============

  const openHistory = async (c: WalletCustomer) => {
    setHistoryCustomer(c)
    setHistoryLoading(true)
    setHistoryTransactions([])
    try {
      const res = await apiFetch(`/api/customers/${c.id}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setHistoryTransactions(json.customer?.walletTransactions || [])
    } catch (e: any) {
      toast.error(e.message || 'تعذر جلب السجل')
    } finally {
      setHistoryLoading(false)
    }
  }

  // ============ فلترة سجل الشحنات ============

  const filteredHistory = allRequests.filter((r) => {
    if (historyFilter === 'all') return true
    return r.status === historyFilter
  })

  if (!isManager) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Wallet className="h-12 w-12 text-muted-foreground mb-3" />
        <p className="text-muted-foreground">
          هذه الصفحة للمشرف أو المدير فقط
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* ============ رأس الصفحة ============ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-primary" />
            إدارة المحفظة
          </h2>
          <p className="text-muted-foreground text-sm">
            مراجعة طلبات شحن المحفظة وإدارة محافظ الزبائن والإحصائيات
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            fetchPending()
            fetchAll()
            fetchCustomers()
            fetchStats()
          }}
        >
          <RefreshCw className="ml-2 h-4 w-4" />
          تحديث
        </Button>
      </div>

      {/* ============ التبويبات ============ */}
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="w-full justify-start flex-wrap h-auto">
          <TabsTrigger value="pending" className="gap-1.5">
            <Clock className="h-4 w-4" />
            طلبات الشحن المعلقة
            {pendingRequests.length > 0 && (
              <Badge variant="destructive" className="mr-1 px-1.5">
                {pendingRequests.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <History className="h-4 w-4" />
            سجل الشحنات
          </TabsTrigger>
          <TabsTrigger value="wallets" className="gap-1.5">
            <Wallet className="h-4 w-4" />
            المحافظ الرقمية
          </TabsTrigger>
          <TabsTrigger value="stats" className="gap-1.5">
            <TrendingUp className="h-4 w-4" />
            إحصائيات
          </TabsTrigger>
        </TabsList>

        {/* ============ تبويب 1: الطلبات المعلقة ============ */}
        <TabsContent value="pending" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-amber-600" />
                طلبات الشحن المعلقة ({pendingRequests.length})
              </CardTitle>
              <CardDescription>
                طلبات شحن المحفظة من الزبائن بانتظار المراجعة
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {pendingLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : pendingRequests.length === 0 ? (
                <div className="py-12 text-center">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-emerald-500" />
                  <p className="text-muted-foreground">
                    لا توجد طلبات شحن معلقة حالياً
                  </p>
                </div>
              ) : (
                <ScrollArea className="max-h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">رقم الطلب</TableHead>
                        <TableHead className="text-right">الزبون</TableHead>
                        <TableHead className="text-right">المبلغ</TableHead>
                        <TableHead className="text-right">الطريقة</TableHead>
                        <TableHead className="text-right hidden md:table-cell">آخر 4 أرقام</TableHead>
                        <TableHead className="text-right hidden md:table-cell">التاريخ</TableHead>
                        <TableHead className="text-center">إجراءات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingRequests.map((r) => {
                        const m = methodMeta(r.method)
                        return (
                          <TableRow key={r.id} className="hover:bg-muted/50">
                            <TableCell className="font-mono text-xs">
                              {r.requestNumber}
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium">
                                  {r.customer.name || 'بدون اسم'}
                                </p>
                                <p className="text-xs text-muted-foreground font-mono" dir="ltr">
                                  {r.customer.phone}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="font-bold text-primary">
                              {formatCurrency(r.amount)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="gap-1">
                                {m.icon}
                                {m.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              {r.method === 'bank_transfer' && r.bankTxnLast4 ? (
                                <span className="font-mono text-sm bg-muted px-2 py-0.5 rounded">
                                  ****{r.bankTxnLast4}
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-xs">-</span>
                              )}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                              {formatDateTime(r.createdAt)}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-center gap-1.5">
                                {r.method === 'bank_transfer' && r.bankReceiptUrl && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 w-8 p-0"
                                    onClick={() => setReceiptViewer(r)}
                                    title="عرض الإشعار"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="h-8 gap-1 bg-emerald-600 hover:bg-emerald-700"
                                  onClick={() => handleApprove(r)}
                                  disabled={actionLoading === r.id}
                                >
                                  {actionLoading === r.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Check className="h-4 w-4" />
                                  )}
                                  موافقة
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-8 gap-1"
                                  onClick={() => {
                                    setRejectTarget(r)
                                    setRejectionReason('')
                                  }}
                                  disabled={actionLoading === r.id}
                                >
                                  <Ban className="h-4 w-4" />
                                  رفض
                                </Button>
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
        </TabsContent>

        {/* ============ تبويب 2: سجل الشحنات ============ */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" />
                    سجل الشحنات
                  </CardTitle>
                  <CardDescription>
                    كل طلبات الشحن (معلقة، موافق عليها، مرفوضة)
                  </CardDescription>
                </div>
                <Select
                  value={historyFilter}
                  onValueChange={(v) => setHistoryFilter(v as any)}
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="كل الحالات" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    <SelectItem value="pending">معلقة</SelectItem>
                    <SelectItem value="approved">موافق عليها</SelectItem>
                    <SelectItem value="rejected">مرفوضة</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {allLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="py-12 text-center">
                  <History className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-muted-foreground">لا توجد سجلات</p>
                </div>
              ) : (
                <ScrollArea className="max-h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">رقم الطلب</TableHead>
                        <TableHead className="text-right">الزبون</TableHead>
                        <TableHead className="text-right">المبلغ</TableHead>
                        <TableHead className="text-right">الطريقة</TableHead>
                        <TableHead className="text-right">الحالة</TableHead>
                        <TableHead className="text-right hidden md:table-cell">المحاسب</TableHead>
                        <TableHead className="text-right hidden md:table-cell">التاريخ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredHistory.map((r) => {
                        const s = statusMeta(r.status)
                        const m = methodMeta(r.method)
                        return (
                          <TableRow key={r.id} className="hover:bg-muted/50">
                            <TableCell className="font-mono text-xs">
                              {r.requestNumber}
                            </TableCell>
                            <TableCell>
                              <div>
                                <p className="font-medium text-sm">
                                  {r.customer.name || 'بدون اسم'}
                                </p>
                                <p className="text-xs text-muted-foreground font-mono" dir="ltr">
                                  {r.customer.phone}
                                </p>
                              </div>
                            </TableCell>
                            <TableCell className="font-bold">
                              {formatCurrency(r.amount)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="gap-1">
                                {m.icon}
                                {m.label}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col gap-1">
                                <Badge variant={s.variant} className={`gap-1 w-fit ${s.className || ''}`}>
                                  {s.icon}
                                  {s.label}
                                </Badge>
                                {r.status === 'rejected' && r.rejectionReason && (
                                  <span className="text-xs text-destructive" title={r.rejectionReason}>
                                    {r.rejectionReason.length > 30
                                      ? r.rejectionReason.substring(0, 30) + '...'
                                      : r.rejectionReason}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-sm">
                              {r.reviewedBy?.name || '-'}
                            </TableCell>
                            <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                              {r.reviewedAt ? formatDateTime(r.reviewedAt) : formatDateTime(r.createdAt)}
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
        </TabsContent>

        {/* ============ تبويب 3: المحافظ الرقمية ============ */}
        <TabsContent value="wallets" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" />
                المحافظ الرقمية
              </CardTitle>
              <CardDescription>
                كل الزبائن الذين لديهم محافظ رقمية
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="ابحث برقم الهاتف أو الاسم..."
                  value={customersSearch}
                  onChange={(e) => setCustomersSearch(e.target.value)}
                  className="pr-9"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fetchCustomers()
                  }}
                />
              </div>

              {customersLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : customers.length === 0 ? (
                <div className="py-12 text-center">
                  <Wallet className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                  <p className="text-muted-foreground">لا يوجد زبائن</p>
                </div>
              ) : (
                <ScrollArea className="max-h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">الزبون</TableHead>
                        <TableHead className="text-right">الهاتف</TableHead>
                        <TableHead className="text-right">الرصيد</TableHead>
                        <TableHead className="text-right hidden md:table-cell">المعاملات</TableHead>
                        <TableHead className="text-center">إجراءات</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {customers.map((c) => (
                        <TableRow key={c.id} className={!c.isActive ? 'opacity-60' : 'hover:bg-muted/50'}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                <User className="h-4 w-4 text-primary" />
                              </div>
                              <span className="font-medium">
                                {c.name || 'بدون اسم'}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm" dir="ltr">
                            {c.phone}
                          </TableCell>
                          <TableCell className="font-bold text-primary">
                            {formatCurrency(c.balance || 0)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-sm">
                            {c._count?.walletTransactions || 0} معاملة
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                size="sm"
                                variant="default"
                                className="h-8 gap-1"
                                onClick={() => openTopup(c)}
                              >
                                <Plus className="h-4 w-4" />
                                شحن مباشر
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1"
                                onClick={() => openHistory(c)}
                              >
                                <History className="h-4 w-4" />
                                السجل
                              </Button>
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
        </TabsContent>

        {/* ============ تبويب 4: الإحصائيات ============ */}
        <TabsContent value="stats" className="space-y-4">
          {statsLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Card className="border-emerald-200 bg-emerald-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <Wallet className="h-4 w-4 text-emerald-600" />
                    المحافظ النشطة
                  </CardDescription>
                  <CardTitle className="text-3xl text-emerald-700">
                    {stats.activeWallets}
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-amber-200 bg-amber-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <Coins className="h-4 w-4 text-amber-600" />
                    إجمالي الأرصدة
                  </CardDescription>
                  <CardTitle className="text-2xl text-amber-700">
                    {formatCurrency(stats.totalBalance)}
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-orange-200 bg-orange-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-orange-600" />
                    طلبات الشحن المعلقة
                  </CardDescription>
                  <CardTitle className="text-3xl text-orange-700">
                    {stats.pendingTopups}
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-sky-200 bg-sky-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <TrendingUp className="h-4 w-4 text-sky-600" />
                    إجمالي الشحنات اليوم
                  </CardDescription>
                  <CardTitle className="text-2xl text-sky-700">
                    {formatCurrency(stats.todayTopups)}
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-rose-200 bg-rose-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-rose-600" />
                    إجمالي الاسترجاعات
                  </CardDescription>
                  <CardTitle className="text-2xl text-rose-700">
                    {formatCurrency(stats.todayRefunds)}
                  </CardTitle>
                </CardHeader>
              </Card>

              <Card className="border-violet-200 bg-violet-50/50">
                <CardHeader className="pb-3">
                  <CardDescription className="flex items-center gap-1.5">
                    <ClipboardList className="h-4 w-4 text-violet-600" />
                    ملخص المراجعات
                  </CardDescription>
                  <CardTitle className="text-base text-violet-700 leading-relaxed">
                    {allRequests.filter(r => r.status === 'approved').length} موافق عليها
                    <br />
                    <span className="text-rose-600">
                      {allRequests.filter(r => r.status === 'rejected').length} مرفوضة
                    </span>
                  </CardTitle>
                </CardHeader>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ============ Dialog رفض الطلب ============ */}
      <Dialog open={!!rejectTarget} onOpenChange={(o) => !o && setRejectTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Ban className="h-5 w-5" />
              رفض طلب الشحن
            </DialogTitle>
            <DialogDescription>
              {rejectTarget && (
                <>
                  طلب رقم <span className="font-mono font-bold">{rejectTarget.requestNumber}</span>
                  {' '}من <span className="font-bold">{rejectTarget.customer.name || rejectTarget.customer.phone}</span>
                  {' '}بمبلغ <span className="font-bold">{formatCurrency(rejectTarget.amount)}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rejectionReason">سبب الرفض</Label>
            <Textarea
              id="rejectionReason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="مثال: الإشعار غير واضح، المبلغ غير مطابق، رقم العملية خاطئ..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              سيتم إرسال سبب الرفض للزبون لمعرفة سبب عدم شحن المحفظة
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              إلغاء
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={!!actionLoading}
            >
              {actionLoading ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
              تأكيد الرفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ Dialog عرض الإشعار ============ */}
      <Dialog open={!!receiptViewer} onOpenChange={(o) => !o && setReceiptViewer(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              إشعار التحويل البنكي
            </DialogTitle>
            <DialogDescription>
              {receiptViewer && (
                <>
                  طلب <span className="font-mono">{receiptViewer.requestNumber}</span>
                  {' - '}
                  {receiptViewer.customer.name || receiptViewer.customer.phone}
                  {' - '}
                  {formatCurrency(receiptViewer.amount)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {receiptViewer?.bankReceiptUrl ? (
            <div className="flex justify-center bg-muted rounded-lg p-2">
              <img
                src={receiptViewer.bankReceiptUrl}
                alt="إشعار التحويل"
                className="max-h-[60vh] object-contain rounded"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <ImageOff className="h-12 w-12 mb-3" />
              <p>لا توجد صورة إشعار مرفقة</p>
            </div>
          )}
          {receiptViewer?.bankTxnLast4 && (
            <div className="bg-muted/50 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm">آخر 4 أرقام من رقم العملية:</span>
              <span className="font-mono font-bold text-lg bg-background px-3 py-1 rounded">
                ****{receiptViewer.bankTxnLast4}
              </span>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReceiptViewer(null)}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ Dialog شحن مباشر ============ */}
      <Dialog open={!!topupCustomer} onOpenChange={(o) => !o && setTopupCustomer(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-emerald-600" />
              شحن محفظة مباشر
            </DialogTitle>
            <DialogDescription>
              {topupCustomer && (
                <>
                  شحن مباشر لمحفظة <span className="font-bold">{topupCustomer.name || topupCustomer.phone}</span>
                  {' - '}الرصيد الحالي: <span className="font-bold">{formatCurrency(topupCustomer.balance || 0)}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="topupAmount">المبلغ (ج.س)</Label>
              <Input
                id="topupAmount"
                type="number"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="0"
                dir="ltr"
                className="text-right"
              />
            </div>
            <div>
              <Label htmlFor="topupDescription">الوصف (اختياري)</Label>
              <Textarea
                id="topupDescription"
                value={topupDescription}
                onChange={(e) => setTopupDescription(e.target.value)}
                placeholder="مثال: شحن نقدي من المحاسب"
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTopupCustomer(null)}>
              إلغاء
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={submitTopup}
              disabled={topupSubmitting}
            >
              {topupSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin ml-2" />
              ) : (
                <Check className="h-4 w-4 ml-2" />
              )}
              شحن المحفظة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ Dialog سجل المعاملات ============ */}
      <Dialog open={!!historyCustomer} onOpenChange={(o) => !o && setHistoryCustomer(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              سجل معاملات المحفظة
            </DialogTitle>
            <DialogDescription>
              {historyCustomer && (
                <>
                  {historyCustomer.name || 'بدون اسم'}
                  {' - '}
                  <span className="font-mono" dir="ltr">{historyCustomer.phone}</span>
                  {' - '}الرصيد: <span className="font-bold">{formatCurrency(historyCustomer.balance || 0)}</span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : historyTransactions.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              لا توجد معاملات
            </div>
          ) : (
            <ScrollArea className="max-h-[60vh]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">النوع</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right hidden md:table-cell">قبل</TableHead>
                    <TableHead className="text-right hidden md:table-cell">بعد</TableHead>
                    <TableHead className="text-right">الوصف</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historyTransactions.map((t) => {
                    const isPositive = t.amount > 0
                    const typeLabel =
                      t.type === 'topup' ? 'شحن' :
                      t.type === 'payment' ? 'دفع' :
                      t.type === 'refund' ? 'استرجاع' :
                      t.type === 'adjustment' ? 'تسوية' : t.type

                    return (
                      <TableRow key={t.id}>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              t.type === 'topup' ? 'text-emerald-700 bg-emerald-50' :
                              t.type === 'payment' ? 'text-rose-700 bg-rose-50' :
                              t.type === 'refund' ? 'text-amber-700 bg-amber-50' :
                              'text-muted-foreground'
                            }
                          >
                            {typeLabel}
                          </Badge>
                        </TableCell>
                        <TableCell className={`font-bold ${isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {isPositive ? '+' : ''}{formatCurrency(Math.abs(t.amount))}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                          {formatCurrency(t.balanceBefore)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                          {formatCurrency(t.balanceAfter)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {t.description || '-'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDateTime(t.createdAt)}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryCustomer(null)}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
