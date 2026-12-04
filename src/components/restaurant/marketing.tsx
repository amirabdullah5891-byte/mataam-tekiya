'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Megaphone, Loader2, RefreshCw, Plus, Trash2, Send, FileText,
  Users, CheckCircle2, XCircle, AlertTriangle, MessageSquare,
  Sparkles, Copy, Eye,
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
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type Campaign = {
  id: string
  title: string
  message: string
  targetGroup: string
  targetPhones: string | null
  status: string
  totalSent: number
  totalFailed: number
  totalRecipients: number
  scheduledAt: string | null
  sentAt: string | null
  createdAt: string
  createdBy?: { id: string; name: string } | null
}

type Template = {
  id: string
  name: string
  category: string
  message: string
  variables: string[]
  isActive: boolean
  createdAt: string
  createdBy?: { id: string; name: string } | null
}

const TARGET_GROUPS = [
  { value: 'all', label: 'كل الزبائن' },
  { value: 'gold', label: 'الفئة الذهبية' },
  { value: 'silver', label: 'الفئة الفضية' },
  { value: 'regular', label: 'الزبائن العاديون' },
  { value: 'specific', label: 'أرقام محددة' },
]

const CATEGORY_LABELS: Record<string, string> = {
  promotion: 'عرض ترويجي',
  greeting: 'تهنئة',
  survey: 'استبيان',
  reminder: 'تذكير',
  other: 'أخرى',
}

const STATUS_BADGES: Record<string, { label: string; variant: any; className?: string }> = {
  draft: { label: 'مسودة', variant: 'secondary' },
  sending: { label: 'جاري الإرسال', variant: 'default', className: 'bg-amber-500 hover:bg-amber-500 text-white' },
  sent: { label: 'مُرسلة', variant: 'default', className: 'bg-emerald-600 hover:bg-emerald-600 text-white' },
  failed: { label: 'فاشلة', variant: 'destructive' },
}

export default function Marketing({ user }: { user: AppUser }) {
  const [tab, setTab] = useState<'campaigns' | 'templates'>('campaigns')

  // ===== Campaigns state =====
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loadingCampaigns, setLoadingCampaigns] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteCampaign, setDeleteCampaign] = useState<Campaign | null>(null)
  const [sending, setSending] = useState(false)

  // نموذج إنشاء حملة
  const [form, setForm] = useState({
    title: '',
    message: '',
    targetGroup: 'all',
    targetPhones: '',
    sendNow: false,
  })

  // ===== Templates state =====
  const [templates, setTemplates] = useState<Template[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [templateForm, setTemplateForm] = useState({
    name: '',
    message: '',
    category: 'promotion',
  })
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null)

  const fetchCampaigns = useCallback(async () => {
    setLoadingCampaigns(true)
    try {
      const res = await apiFetch('/api/marketing/campaigns')
      if (!res.ok) throw new Error()
      const json = await res.json()
      setCampaigns(json.campaigns)
    } catch {
      toast.error('فشل جلب الحملات')
    } finally {
      setLoadingCampaigns(false)
    }
  }, [])

  const fetchTemplates = useCallback(async () => {
    setLoadingTemplates(true)
    try {
      const res = await apiFetch('/api/marketing/templates')
      if (!res.ok) throw new Error()
      const json = await res.json()
      setTemplates(json.templates)
    } catch {
      toast.error('فشل جلب القوالب')
    } finally {
      setLoadingTemplates(false)
    }
  }, [])

  useEffect(() => {
    fetchCampaigns()
    fetchTemplates()
  }, [fetchCampaigns, fetchTemplates])

  // ===== إنشاء/إرسال حملة =====
  const handleCreateCampaign = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      toast.error('العنوان والرسالة مطلوبان')
      return
    }
    if (form.targetGroup === 'specific' && !form.targetPhones.trim()) {
      toast.error('أرقام الهواتف مطلوبة للفئة المحددة')
      return
    }

    setSending(true)
    try {
      const payload: any = {
        title: form.title,
        message: form.message,
        targetGroup: form.targetGroup,
        send: form.sendNow,
      }
      if (form.targetGroup === 'specific') {
        payload.targetPhones = form.targetPhones
          .split(/[\n,،\s]+/)
          .map(s => s.trim())
          .filter(s => s.length > 0)
      }

      const res = await apiFetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()

      if (!res.ok) {
        throw new Error(json.error || 'فشل إنشاء الحملة')
      }

      if (form.sendNow) {
        toast.success(`تم إرسال الحملة: ${json.stats.totalSent} ناجح / ${json.stats.totalFailed} فاشل`)
      } else {
        toast.success('تم إنشاء الحملة كمسودة')
      }

      setForm({ title: '', message: '', targetGroup: 'all', targetPhones: '', sendNow: false })
      setCreateOpen(false)
      fetchCampaigns()
    } catch (e: any) {
      toast.error(e.message || 'فشل إنشاء الحملة')
    } finally {
      setSending(false)
    }
  }

  // ===== حذف حملة =====
  const handleDeleteCampaign = async () => {
    if (!deleteCampaign) return
    try {
      const res = await apiFetch(`/api/marketing/campaigns?id=${deleteCampaign.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast.success('تم حذف الحملة')
      setDeleteCampaign(null)
      fetchCampaigns()
    } catch {
      toast.error('فشل حذف الحملة')
    }
  }

  // ===== إنشاء قالب =====
  const handleCreateTemplate = async () => {
    if (!templateForm.name.trim() || !templateForm.message.trim()) {
      toast.error('الاسم والنص مطلوبان')
      return
    }
    try {
      const res = await apiFetch('/api/marketing/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templateForm),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'فشل إنشاء القالب')
      toast.success('تم إنشاء القالب')
      setTemplateForm({ name: '', message: '', category: 'promotion' })
      setTemplateOpen(false)
      fetchTemplates()
    } catch (e: any) {
      toast.error(e.message || 'فشل إنشاء القالب')
    }
  }

  // ===== استخدام قالب =====
  const applyTemplate = (template: Template) => {
    setForm({
      ...form,
      title: template.name,
      message: template.message,
    })
    setTab('campaigns')
    setCreateOpen(true)
    setPreviewTemplate(null)
    toast.info('تم تحميل القالب في نموذج الحملة')
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* رأس الصفحة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-primary" />
            التسويق عبر SMS / WhatsApp
          </h2>
          <p className="text-muted-foreground text-sm">
            إنشاء وإدارة الحملات التسويقية للزبائن
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="campaigns">
            <Send className="h-4 w-4 ml-1" />
            الحملات ({campaigns.length})
          </TabsTrigger>
          <TabsTrigger value="templates">
            <FileText className="h-4 w-4 ml-1" />
            القوالب ({templates.length})
          </TabsTrigger>
        </TabsList>

        {/* ============ تبويب الحملات ============ */}
        <TabsContent value="campaigns" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 ml-1" />
              حملة جديدة
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>الحملات التسويقية</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingCampaigns ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : campaigns.length === 0 ? (
                <div className="p-10 text-center text-muted-foreground">
                  <Megaphone className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p>لا توجد حملات بعد. ابدأ بإنشاء حملة جديدة.</p>
                </div>
              ) : (
                <ScrollArea className="h-[500px]">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card z-10">
                      <TableRow>
                        <TableHead>العنوان</TableHead>
                        <TableHead>الفئة</TableHead>
                        <TableHead className="text-center">الحالة</TableHead>
                        <TableHead className="text-center">المُرسل</TableHead>
                        <TableHead className="text-center">الفاشل</TableHead>
                        <TableHead className="text-center">الإجمالي</TableHead>
                        <TableHead>التاريخ</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {campaigns.map(c => {
                        const status = STATUS_BADGES[c.status] || STATUS_BADGES.draft
                        const group = TARGET_GROUPS.find(g => g.value === c.targetGroup)
                        return (
                          <TableRow key={c.id}>
                            <TableCell>
                              <div className="font-medium">{c.title}</div>
                              <div className="text-xs text-muted-foreground line-clamp-1 max-w-xs">
                                {c.message}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                <Users className="h-3 w-3 ml-1" />
                                {group?.label || c.targetGroup}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={status.variant} className={status.className}>
                                {status.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="text-emerald-600 font-medium">
                                {c.totalSent}
                              </span>
                            </TableCell>
                            <TableCell className="text-center">
                              <span className={c.totalFailed > 0 ? 'text-destructive font-medium' : 'text-muted-foreground'}>
                                {c.totalFailed}
                              </span>
                            </TableCell>
                            <TableCell className="text-center font-medium">
                              {c.totalRecipients}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {c.sentAt ? formatDateTime(c.sentAt) : formatDateTime(c.createdAt)}
                            </TableCell>
                            <TableCell>
                              {user.role === 'admin' && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => setDeleteCampaign(c)}
                                  className="text-destructive hover:text-destructive h-8 w-8"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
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

        {/* ============ تبويب القوالب ============ */}
        <TabsContent value="templates" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setTemplateOpen(true)}>
              <Plus className="h-4 w-4 ml-1" />
              قالب جديد
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {loadingTemplates ? (
              <Card className="col-span-full">
                <CardContent className="flex justify-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </CardContent>
              </Card>
            ) : templates.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="p-10 text-center text-muted-foreground">
                  <FileText className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p>لا توجد قوالب بعد</p>
                </CardContent>
              </Card>
            ) : (
              templates.map(t => (
                <Card key={t.id} className="flex flex-col">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base truncate">{t.name}</CardTitle>
                        <Badge variant="outline" className="mt-1 text-xs">
                          {CATEGORY_LABELS[t.category] || t.category}
                        </Badge>
                      </div>
                      {!t.isActive && (
                        <Badge variant="secondary" className="text-xs">معطّل</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 flex flex-col">
                    <p className="text-sm text-muted-foreground line-clamp-3 flex-1">
                      {t.message}
                    </p>
                    {t.variables.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {t.variables.map(v => (
                          <Badge key={v} variant="outline" className="text-xs font-mono">
                            {`{${v}}`}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 mt-3 pt-3 border-t">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => setPreviewTemplate(t)}
                      >
                        <Eye className="h-3.5 w-3.5 ml-1" />
                        عرض
                      </Button>
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => applyTemplate(t)}
                      >
                        <Send className="h-3.5 w-3.5 ml-1" />
                        استخدام
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* ============ نافذة إنشاء حملة ============ */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>إنشاء حملة تسويقية</DialogTitle>
            <DialogDescription>
              أدخل تفاصيل الحملة واختر الفئة المستهدفة. يمكنك إرسالها فوراً أو حفظها كمسودة.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>عنوان الحملة *</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: عرض رمضان 2025"
              />
            </div>

            <div className="space-y-2">
              <Label>نص الرسالة *</Label>
              <Textarea
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="اكتب نص الرسالة هنا. يمكنك استخدام متغيرات: {name}, {phone}, {points}, {lastOrder}, {tier}"
                rows={5}
              />
              <p className="text-xs text-muted-foreground">
                الطول: {form.message.length} حرف
              </p>
            </div>

            <div className="space-y-2">
              <Label>الفئة المستهدفة</Label>
              <Select
                value={form.targetGroup}
                onValueChange={(v) => setForm({ ...form, targetGroup: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_GROUPS.map(g => (
                    <SelectItem key={g.value} value={g.value}>
                      {g.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.targetGroup === 'specific' && (
              <div className="space-y-2">
                <Label>أرقام الهواتف (افصل بينها بفاصلة أو سطر جديد)</Label>
                <Textarea
                  value={form.targetPhones}
                  onChange={(e) => setForm({ ...form, targetPhones: e.target.value })}
                  placeholder="0912345678, 0923456789"
                  rows={3}
                />
              </div>
            )}

            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
              <input
                type="checkbox"
                id="sendNow"
                checked={form.sendNow}
                onChange={(e) => setForm({ ...form, sendNow: e.target.checked })}
                className="w-4 h-4"
              />
              <Label htmlFor="sendNow" className="cursor-pointer text-sm font-normal">
                إرسال الحملة فوراً (بدلاً من حفظها كمسودة)
              </Label>
            </div>

            {form.sendNow && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-amber-800">
                  سيتم إرسال الرسالة لكل الزبائن المطابقين للفئة. قد يستغرق الإرسال بعض الوقت.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              إلغاء
            </Button>
            <Button onClick={handleCreateCampaign} disabled={sending}>
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 ml-1 animate-spin" />
                  جاري الإرسال...
                </>
              ) : form.sendNow ? (
                <>
                  <Send className="h-4 w-4 ml-1" />
                  إنشاء وإرسال
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 ml-1" />
                  حفظ كمسودة
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ نافذة إنشاء قالب ============ */}
      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>إنشاء قالب رسالة</DialogTitle>
            <DialogDescription>
              القوالب تُسهّل إنشاء حملات متشابهة. يمكنك استخدام متغيرات تُستبدل تلقائياً.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>اسم القالب *</Label>
              <Input
                value={templateForm.name}
                onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                placeholder="مثال: عرض نهاية الأسبوع"
              />
            </div>

            <div className="space-y-2">
              <Label>الفئة</Label>
              <Select
                value={templateForm.category}
                onValueChange={(v) => setTemplateForm({ ...templateForm, category: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>نص القالب *</Label>
              <Textarea
                value={templateForm.message}
                onChange={(e) => setTemplateForm({ ...templateForm, message: e.target.value })}
                placeholder="اكتب نص القالب. المتغيرات المدعومة:"
                rows={5}
              />
              <div className="flex flex-wrap gap-1">
                {['{name}', '{phone}', '{points}', '{lastOrder}', '{tier}'].map(v => (
                  <Badge key={v} variant="outline" className="text-xs font-mono">
                    {v}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateOpen(false)}>إلغاء</Button>
            <Button onClick={handleCreateTemplate}>
              <Plus className="h-4 w-4 ml-1" />
              إنشاء القالب
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ نافذة عرض القالب ============ */}
      <Dialog open={!!previewTemplate} onOpenChange={(open) => !open && setPreviewTemplate(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {previewTemplate?.name}
            </DialogTitle>
          </DialogHeader>
          {previewTemplate && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="outline">
                  {CATEGORY_LABELS[previewTemplate.category] || previewTemplate.category}
                </Badge>
                {previewTemplate.isActive ? (
                  <Badge className="bg-emerald-600 text-white">نشط</Badge>
                ) : (
                  <Badge variant="secondary">معطّل</Badge>
                )}
              </div>

              <div className="p-4 rounded-lg bg-muted/50 border">
                <p className="text-sm whitespace-pre-wrap">{previewTemplate.message}</p>
              </div>

              {previewTemplate.variables.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">المتغيرات المدعومة:</p>
                  <div className="flex flex-wrap gap-1">
                    {previewTemplate.variables.map(v => (
                      <Badge key={v} variant="outline" className="font-mono text-xs">
                        {`{${v}}`}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    navigator.clipboard.writeText(previewTemplate.message)
                    toast.success('تم نسخ النص')
                  }}
                >
                  <Copy className="h-4 w-4 ml-1" />
                  نسخ
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => applyTemplate(previewTemplate)}
                >
                  <Send className="h-4 w-4 ml-1" />
                  استخدام في حملة
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ============ تأكيد حذف الحملة ============ */}
      <AlertDialog open={!!deleteCampaign} onOpenChange={(open) => !open && setDeleteCampaign(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف الحملة</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف الحملة "{deleteCampaign?.title}"؟ لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCampaign}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <Trash2 className="h-4 w-4 ml-1" />
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
