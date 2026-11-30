'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Loader2, Settings as SettingsIcon, Coins, MessageSquare, Store,
  Save, Sprout, Send, AlertCircle, CheckCircle2,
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
import { Switch } from '@/components/ui/switch'
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import type { AppUser } from './app'

type Setting = {
  id: string
  key: string
  value: string
  category: string
  description: string | null
}

export default function SettingsPage({ user }: { user: AppUser }) {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)

  // قيم الأقسام
  const [currency, setCurrency] = useState({ code: '', symbol: '', rate: '' })
  const [sms, setSms] = useState({ provider: 'none', apiKey: '', senderId: '', enabled: false })
  const [general, setGeneral] = useState({ restaurantName: '' })

  const [savingCurrency, setSavingCurrency] = useState(false)
  const [savingSms, setSavingSms] = useState(false)
  const [savingGeneral, setSavingGeneral] = useState(false)

  const [testDialogOpen, setTestDialogOpen] = useState(false)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/settings')
      if (!res.ok) throw new Error()
      const json = await res.json()
      const map: Record<string, string> = {}
      for (const s of (json.settings || []) as Setting[]) {
        map[s.key] = s.value
      }
      setSettings(map)
      setCurrency({
        code: map.currency_code || 'SSP',
        symbol: map.currency_symbol || 'ج.س',
        rate: map.usd_to_ssp_rate || '600',
      })
      setSms({
        provider: map.sms_provider || 'none',
        apiKey: map.sms_api_key || '',
        senderId: map.sms_sender_id || '',
        enabled: map.sms_enabled === 'true',
      })
      setGeneral({
        restaurantName: map.restaurant_name || 'مطعم التكية',
      })
    } catch {
      toast.error('تعذر جلب الإعدادات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const saveSetting = async (key: string, value: string, category: string, description?: string) => {
    const res = await apiFetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value, category, description }),
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || 'فشل')
  }

  const handleSaveCurrency = async () => {
    setSavingCurrency(true)
    try {
      await saveSetting('currency_code', currency.code, 'currency', 'رمز العملة')
      await saveSetting('currency_symbol', currency.symbol, 'currency', 'رمز العملة للعرض')
      await saveSetting('usd_to_ssp_rate', currency.rate, 'currency', 'سعر صرف الدولار مقابل الجنيه السوداني')
      toast.success('تم حفظ إعدادات العملة')
      fetchData()
    } catch (e: any) {
      toast.error(e.message || 'فشل في الحفظ')
    } finally {
      setSavingCurrency(false)
    }
  }

  const handleSaveSms = async () => {
    setSavingSms(true)
    try {
      await saveSetting('sms_provider', sms.provider, 'sms', 'مزود SMS (twilio, brqsms, none)')
      await saveSetting('sms_api_key', sms.apiKey, 'sms', 'مفتاح API لمزود SMS')
      await saveSetting('sms_sender_id', sms.senderId, 'sms', 'معرف المرسل')
      await saveSetting('sms_enabled', String(sms.enabled), 'sms', 'تفعيل SMS (true/false)')
      toast.success('تم حفظ إعدادات SMS')
      fetchData()
    } catch (e: any) {
      toast.error(e.message || 'فشل في الحفظ')
    } finally {
      setSavingSms(false)
    }
  }

  const handleSaveGeneral = async () => {
    setSavingGeneral(true)
    try {
      await saveSetting('restaurant_name', general.restaurantName, 'general', 'اسم المطعم')
      toast.success('تم حفظ الإعدادات العامة')
      fetchData()
    } catch (e: any) {
      toast.error(e.message || 'فشل في الحفظ')
    } finally {
      setSavingGeneral(false)
    }
  }

  const handleSeed = async () => {
    setSeeding(true)
    try {
      const res = await apiFetch('/api/settings?action=seed', { method: 'POST' })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في زرع الإعدادات الافتراضية')
        return
      }
      toast.success(json.message || 'تم زرع الإعدادات الافتراضية')
      fetchData()
    } catch {
      toast.error('فشل في زرع الإعدادات الافتراضية')
    } finally {
      setSeeding(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!canManage) {
    return (
      <div className="space-y-6 animate-slide-up">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الإعدادات</h2>
          <p className="text-muted-foreground text-sm">عرض إعدادات النظام</p>
        </div>
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-3 text-amber-500" />
            <p className="text-muted-foreground">
              ليس لديك صلاحية لإدارة الإعدادات. يمكنك الاطلاع فقط.
            </p>
          </CardContent>
        </Card>

        {/* عرض الإعدادات للقراءة فقط */}
        <Tabs defaultValue="general">
          <TabsList className="grid grid-cols-3 w-full max-w-md">
            <TabsTrigger value="general">عام</TabsTrigger>
            <TabsTrigger value="currency">العملة</TabsTrigger>
            <TabsTrigger value="sms">SMS</TabsTrigger>
          </TabsList>
          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Store className="h-5 w-5 text-primary" /> عام
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ReadField label="اسم المطعم" value={general.restaurantName} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="currency">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Coins className="h-5 w-5 text-primary" /> العملة
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ReadField label="رمز العملة" value={currency.code} />
                <ReadField label="رمز العرض" value={currency.symbol} />
                <ReadField label="سعر صرف الدولار" value={`${currency.rate} ج.س`} />
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="sms">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-primary" /> SMS
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <ReadField label="المزود" value={sms.provider === 'none' ? 'محاكاة (none)' : sms.provider} />
                <ReadField label="معرف المرسل" value={sms.senderId || '—'} />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">الحالة</span>
                  <Badge variant={sms.enabled ? 'default' : 'secondary'}
                    className={sms.enabled ? 'bg-emerald-600 hover:bg-emerald-600 text-white' : ''}>
                    {sms.enabled ? 'مفعّل' : 'معطّل'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الإعدادات</h2>
          <p className="text-muted-foreground text-sm">إدارة إعدادات النظام — العملة، SMS، والإعدادات العامة</p>
        </div>
        <Button variant="outline" onClick={handleSeed} disabled={seeding}>
          {seeding ? <Loader2 className="ml-2 h-4 w-4 animate-spin" /> : <Sprout className="ml-2 h-4 w-4" />}
          استعادة الإعدادات الافتراضية
        </Button>
      </div>

      <Tabs defaultValue="general">
        <TabsList className="grid grid-cols-3 w-full max-w-md">
          <TabsTrigger value="general">
            <Store className="h-4 w-4 ml-1.5" />
            <span className="hidden sm:inline">عام</span>
          </TabsTrigger>
          <TabsTrigger value="currency">
            <Coins className="h-4 w-4 ml-1.5" />
            <span className="hidden sm:inline">العملة</span>
          </TabsTrigger>
          <TabsTrigger value="sms">
            <MessageSquare className="h-4 w-4 ml-1.5" />
            <span className="hidden sm:inline">SMS</span>
          </TabsTrigger>
        </TabsList>

        {/* قسم الإعدادات العامة */}
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Store className="h-5 w-5 text-primary" />
                الإعدادات العامة
              </CardTitle>
              <CardDescription>معلومات المطعم الأساسية</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="restaurantName">اسم المطعم</Label>
                <Input
                  id="restaurantName"
                  value={general.restaurantName}
                  onChange={(e) => setGeneral({ ...general, restaurantName: e.target.value })}
                  placeholder="مطعم التكية"
                />
                <p className="text-xs text-muted-foreground">
                  يظهر في الفواتير والتقارير والواجهات
                </p>
              </div>

              <Button onClick={handleSaveGeneral} disabled={savingGeneral}>
                {savingGeneral ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="ml-2 h-4 w-4" />
                )}
                حفظ الإعدادات
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* قسم العملة */}
        <TabsContent value="currency">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Coins className="h-5 w-5 text-primary" />
                إعدادات العملة
              </CardTitle>
              <CardDescription>إعدادات العملة وسعر الصرف</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="currencyCode">رمز العملة</Label>
                  <Input
                    id="currencyCode"
                    value={currency.code}
                    onChange={(e) => setCurrency({ ...currency, code: e.target.value.toUpperCase() })}
                    placeholder="SSP"
                    className="font-mono uppercase"
                  />
                  <p className="text-xs text-muted-foreground">
                    الرمز الدولي للعملة (ISO 4217)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currencySymbol">رمز العرض</Label>
                  <Input
                    id="currencySymbol"
                    value={currency.symbol}
                    onChange={(e) => setCurrency({ ...currency, symbol: e.target.value })}
                    placeholder="ج.س"
                  />
                  <p className="text-xs text-muted-foreground">
                    الرمز المعروض بجانب المبالغ
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rate">سعر صرف الدولار مقابل الجنيه السوداني</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  min="0"
                  value={currency.rate}
                  onChange={(e) => setCurrency({ ...currency, rate: e.target.value })}
                  placeholder="600"
                />
                <p className="text-xs text-muted-foreground">
                  1 دولار = ? ج.س — يُستخدم لتحويل المبالغ بين العملتين
                </p>
              </div>

              <Button onClick={handleSaveCurrency} disabled={savingCurrency}>
                {savingCurrency ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="ml-2 h-4 w-4" />
                )}
                حفظ الإعدادات
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* قسم SMS */}
        <TabsContent value="sms">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    إعدادات SMS
                  </CardTitle>
                  <CardDescription>إعدادات مزود خدمة الرسائل القصيرة</CardDescription>
                </div>
                <Button variant="outline" onClick={() => setTestDialogOpen(true)}>
                  <Send className="ml-2 h-4 w-4" />
                  اختبار SMS
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* تفعيل SMS */}
              <div className="flex items-center justify-between p-3 rounded-lg border">
                <div>
                  <Label htmlFor="smsEnabled" className="font-medium">تفعيل خدمة SMS</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    عند التعطيل، تعمل الرسائل في وضع المحاكاة (تُسجّل بدون إرسال فعلي)
                  </p>
                </div>
                <Switch
                  id="smsEnabled"
                  checked={sms.enabled}
                  onCheckedChange={(v) => setSms({ ...sms, enabled: v })}
                />
              </div>

              <div className="space-y-2">
                <Label>مزود الخدمة</Label>
                <Select
                  value={sms.provider}
                  onValueChange={(v) => setSms({ ...sms, provider: v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="اختر المزود" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">none (محاكاة فقط)</SelectItem>
                    <SelectItem value="twilio">Twilio</SelectItem>
                    <SelectItem value="brqsms">BRQ SMS</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  اختر "none" لاستخدام المحاكاة، أو مزوداً فعلياً للإرسال الحقيقي
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="smsApiKey">مفتاح API</Label>
                <Input
                  id="smsApiKey"
                  value={sms.apiKey}
                  onChange={(e) => setSms({ ...sms, apiKey: e.target.value })}
                  placeholder={sms.provider === 'twilio' ? 'ACCOUNT_SID:AUTH_TOKEN' : 'مفتاح API'}
                  type="password"
                />
                <p className="text-xs text-muted-foreground">
                  {sms.provider === 'twilio'
                    ? 'لـ Twilio: بصيغة "ACCOUNT_SID:AUTH_TOKEN"'
                    : 'مفتاح API من مزود الخدمة'}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="senderId">معرف المرسل</Label>
                <Input
                  id="senderId"
                  value={sms.senderId}
                  onChange={(e) => setSms({ ...sms, senderId: e.target.value })}
                  placeholder="مطعم التكية"
                />
                <p className="text-xs text-muted-foreground">
                  الاسم الذي يظهر للزبون كمرسل للرسالة
                </p>
              </div>

              <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 text-sm">
                {sms.enabled && sms.provider !== 'none' ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>الإرسال مفعّل عبر {sms.provider}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <span>
                      {sms.provider === 'none'
                        ? 'يعمل النظام في وضع المحاكاة — الرسائل تُسجّل بدون إرسال'
                        : 'المزود مضبوط لكن الإرسال معطّل — فعّل التبديل أعلاه'}
                    </span>
                  </>
                )}
              </div>

              <Button onClick={handleSaveSms} disabled={savingSms}>
                {savingSms ? (
                  <Loader2 className="ml-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="ml-2 h-4 w-4" />
                )}
                حفظ الإعدادات
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <TestSmsDialog open={testDialogOpen} onOpenChange={setTestDialogOpen} />
    </div>
  )
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-2 border-b last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  )
}

function TestSmsDialog({
  open, onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [to, setTo] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<any>(null)

  useEffect(() => {
    if (open) {
      setTo('')
      setResult(null)
    }
  }, [open])

  const handleTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!to.trim()) {
      toast.error('رقم الهاتف مطلوب')
      return
    }
    setSending(true)
    setResult(null)
    try {
      const res = await apiFetch('/api/sms/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: to.trim() }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في إرسال رسالة الاختبار')
        return
      }
      setResult(json)
      toast.success(
        json.diagnostic?.result?.simulated
          ? 'تم الإرسال في وضع المحاكاة'
          : 'تم إرسال رسالة الاختبار بنجاح'
      )
    } catch {
      toast.error('فشل في إرسال رسالة الاختبار')
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" />
            اختبار إرسال SMS
          </DialogTitle>
          <DialogDescription>
            أرسل رسالة اختبار للتأكد من عمل إعدادات SMS
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleTest} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="testTo">رقم الهاتف *</Label>
            <Input
              id="testTo"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="+249XXXXXXXXX"
              required
              dir="ltr"
              className="text-right"
            />
            <p className="text-xs text-muted-foreground">
              أدخل الرقم بصيغة دولية مع رمز البلد
            </p>
          </div>

          {result && (
            <div className="rounded-lg border p-3 space-y-2 text-sm">
              <div className="flex items-center gap-2 pb-2 border-b">
                {result.success ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-destructive" />
                )}
                <span className="font-medium">
                  {result.success ? 'تم الإرسال بنجاح' : 'فشل الإرسال'}
                </span>
              </div>
              {result.diagnostic && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">المزود:</span>
                    <span className="font-medium">{result.diagnostic.provider}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">مفعّل:</span>
                    <span className="font-medium">{result.diagnostic.enabled ? 'نعم' : 'لا'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">الحالة:</span>
                    <span className="font-medium">{result.diagnostic.result?.status}</span>
                  </div>
                  {result.diagnostic.result?.error && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">الخطأ:</span>
                      <span className="font-medium text-destructive text-left max-w-[200px]">
                        {result.diagnostic.result.error}
                      </span>
                    </div>
                  )}
                  {result.diagnostic.recommendations?.length > 0 && (
                    <div className="pt-2 border-t space-y-1">
                      <p className="font-medium text-xs">توصيات:</p>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {result.diagnostic.recommendations.map((r: string, i: number) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إغلاق
            </Button>
            <Button type="submit" disabled={sending}>
              {sending ? (
                <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="ml-2 h-4 w-4" />
              )}
              إرسال رسالة الاختبار
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
