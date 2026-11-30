'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, Users, Pencil, Power, Wallet,
  BadgeCheck, BadgeX, Clock, FileText,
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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format'
import type { AppUser } from './app'

type Employee = {
  id: string
  employeeCode: string
  name: string
  phone: string | null
  nationalId: string | null
  position: string
  department: string | null
  employmentType: string
  dailyWage: number
  monthlySalary: number
  hourlyRate: number
  workStart: string | null
  workEnd: string | null
  workDays: string | null
  weeklyOff: string | null
  hireDate: string
  endDate: string | null
  isActive: boolean
  notes: string | null
  _count?: { payments: number }
}

type Payment = {
  id: string
  type: string
  amount: number
  periodFrom: string | null
  periodTo: string | null
  paymentDate: string
  method: string
  reference: string | null
  notes: string | null
  createdBy?: { id: string; name: string } | null
}

const employmentTypeLabel: Record<string, string> = {
  daily: 'يومي',
  monthly: 'شهري',
  hourly: 'بالساعة',
}

const paymentTypeLabel: Record<string, string> = {
  salary: 'راتب',
  advance: 'سلفة',
  bonus: 'مكافأة',
  overtime: 'عمل إضافي',
}

const paymentMethodLabel: Record<string, string> = {
  cash: 'نقداً',
  bank: 'تحويل بنكي',
  wallet: 'محفظة',
}

export default function Employees({ user }: { user: AppUser }) {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 })
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [paymentsTarget, setPaymentsTarget] = useState<Employee | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/employees')
      const json = await res.json()
      setEmployees(json.employees || [])
      setStats(json.stats || { total: 0, active: 0, inactive: 0 })
    } catch {
      toast.error('تعذر جلب الموظفين')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const toggleActive = async (e: Employee) => {
    try {
      if (e.isActive) {
        // تعطيل = DELETE
        const res = await apiFetch(`/api/employees?id=${e.id}`, { method: 'DELETE' })
        if (!res.ok) {
          const j = await res.json()
          toast.error(j.error || 'فشل في تعطيل الموظف')
          return
        }
        toast.success('تم تعطيل الموظف')
      } else {
        // تفعيل = PATCH
        const res = await apiFetch('/api/employees', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: e.id, isActive: true, endDate: null }),
        })
        if (!res.ok) {
          const j = await res.json()
          toast.error(j.error || 'فشل في تفعيل الموظف')
          return
        }
        toast.success('تم تفعيل الموظف')
      }
      fetchData()
    } catch {
      toast.error('فشل في تحديث الحالة')
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">الموظفون</h2>
          <p className="text-muted-foreground text-sm">
            إدارة بطاقات الموظفين والرواتب والمدفوعات
          </p>
        </div>
        {canManage && (
          <Button size="lg" onClick={() => { setEditing(null); setDialogOpen(true) }}>
            <Plus className="ml-2 h-5 w-5" /> إضافة موظف
          </Button>
        )}
      </div>

      {/* بطاقات إحصائية */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الموظفين</p>
            <p className="text-lg font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <BadgeCheck className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">نشطون</p>
            <p className="text-lg font-bold">{stats.active}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <BadgeX className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">معطلون</p>
            <p className="text-lg font-bold">{stats.inactive}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center mb-1">
              <Wallet className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">مدفوعات اليوم</p>
            <p className="text-lg font-bold">
              {employees.filter(e => e._count?.payments).length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الموظفين */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            قائمة الموظفين
          </CardTitle>
          <CardDescription>{employees.length} موظف</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : employees.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground mb-4">لا توجد موظفون مسجلون بعد</p>
              {canManage && (
                <Button onClick={() => { setEditing(null); setDialogOpen(true) }}>
                  <Plus className="ml-2 h-4 w-4" /> أضف أول موظف
                </Button>
              )}
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الكود</TableHead>
                    <TableHead className="text-right">الاسم</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">الهاتف</TableHead>
                    <TableHead className="text-right hidden md:table-cell">الوظيفة</TableHead>
                    <TableHead className="text-right">نوع الأجر</TableHead>
                    <TableHead className="text-right hidden md:table-cell">الأجر</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    <TableHead className="text-center">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map(emp => {
                    const wage = emp.employmentType === 'daily'
                      ? emp.dailyWage
                      : emp.employmentType === 'monthly'
                        ? emp.monthlySalary
                        : emp.hourlyRate
                    return (
                      <TableRow key={emp.id} className={!emp.isActive ? 'opacity-60' : ''}>
                        <TableCell className="font-mono text-xs">{emp.employeeCode}</TableCell>
                        <TableCell className="font-medium text-sm">{emp.name}</TableCell>
                        <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                          {emp.phone || '—'}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm">
                          <div>{emp.position}</div>
                          {emp.department && (
                            <div className="text-xs text-muted-foreground">{emp.department}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {employmentTypeLabel[emp.employmentType] || emp.employmentType}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm font-medium">
                          {formatCurrency(wage)}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant={emp.isActive ? 'default' : 'secondary'}
                            className={emp.isActive ? 'bg-emerald-600 hover:bg-emerald-600 text-white' : ''}
                          >
                            {emp.isActive ? 'نشط' : 'معطل'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => setPaymentsTarget(emp)}
                              title="سجل المدفوعات"
                              className="text-primary"
                            >
                              <Wallet className="h-4 w-4" />
                            </Button>
                            {canManage && (
                              <>
                                <Button
                                  size="sm" variant="ghost"
                                  onClick={() => { setEditing(emp); setDialogOpen(true) }}
                                  title="تعديل"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm" variant="ghost"
                                  onClick={() => toggleActive(emp)}
                                  title={emp.isActive ? 'تعطيل' : 'تفعيل'}
                                  className={emp.isActive ? 'text-amber-600' : 'text-emerald-600'}
                                >
                                  <Power className="h-4 w-4" />
                                </Button>
                              </>
                            )}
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

      <EmployeeDialog
        open={dialogOpen}
        onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditing(null) }}
        editTarget={editing}
        onSuccess={fetchData}
      />

      {paymentsTarget && (
        <PaymentsDialog
          employee={paymentsTarget}
          open={!!paymentsTarget}
          onOpenChange={(v) => { if (!v) setPaymentsTarget(null) }}
        />
      )}
    </div>
  )
}

// ===================== Dialog إضافة/تعديل موظف =====================
function EmployeeDialog({
  open, onOpenChange, editTarget, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  editTarget: Employee | null
  onSuccess: () => void
}) {
  const isEdit = !!editTarget
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [nationalId, setNationalId] = useState('')
  const [position, setPosition] = useState('')
  const [department, setDepartment] = useState('')
  const [employmentType, setEmploymentType] = useState('daily')
  const [dailyWage, setDailyWage] = useState('')
  const [monthlySalary, setMonthlySalary] = useState('')
  const [hourlyRate, setHourlyRate] = useState('')
  const [workStart, setWorkStart] = useState('')
  const [workEnd, setWorkEnd] = useState('')
  const [workDays, setWorkDays] = useState('')
  const [weeklyOff, setWeeklyOff] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      if (editTarget) {
        setName(editTarget.name)
        setPhone(editTarget.phone || '')
        setNationalId(editTarget.nationalId || '')
        setPosition(editTarget.position)
        setDepartment(editTarget.department || '')
        setEmploymentType(editTarget.employmentType)
        setDailyWage(editTarget.dailyWage ? String(editTarget.dailyWage) : '')
        setMonthlySalary(editTarget.monthlySalary ? String(editTarget.monthlySalary) : '')
        setHourlyRate(editTarget.hourlyRate ? String(editTarget.hourlyRate) : '')
        setWorkStart(editTarget.workStart || '')
        setWorkEnd(editTarget.workEnd || '')
        setWorkDays(editTarget.workDays || '')
        setWeeklyOff(editTarget.weeklyOff || '')
        setNotes(editTarget.notes || '')
      } else {
        setName(''); setPhone(''); setNationalId(''); setPosition('')
        setDepartment(''); setEmploymentType('daily')
        setDailyWage(''); setMonthlySalary(''); setHourlyRate('')
        setWorkStart(''); setWorkEnd(''); setWorkDays(''); setWeeklyOff('')
        setNotes('')
      }
    }
  }, [open, editTarget])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !position.trim()) {
      toast.error('الاسم والوظيفة مطلوبان')
      return
    }

    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        name: name.trim(),
        phone: phone.trim() || null,
        nationalId: nationalId.trim() || null,
        position: position.trim(),
        department: department.trim() || null,
        employmentType,
        dailyWage: dailyWage ? Number(dailyWage) : 0,
        monthlySalary: monthlySalary ? Number(monthlySalary) : 0,
        hourlyRate: hourlyRate ? Number(hourlyRate) : 0,
        workStart: workStart || null,
        workEnd: workEnd || null,
        workDays: workDays || null,
        weeklyOff: weeklyOff || null,
        notes: notes.trim() || null,
      }

      let res: Response
      if (isEdit) {
        res = await apiFetch('/api/employees', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editTarget!.id, ...body }),
        })
      } else {
        res = await apiFetch('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      }
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في الحفظ')
        return
      }
      toast.success(isEdit ? 'تم تعديل بيانات الموظف' : 'تم إضافة الموظف')
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('فشل في الحفظ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            {isEdit ? `تعديل: ${editTarget?.name}` : 'إضافة موظف جديد'}
          </DialogTitle>
          <DialogDescription>
            املأ بيانات الموظف الشخصية والوظيفية
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="emp-name">الاسم *</Label>
              <Input id="emp-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-phone">الهاتف</Label>
              <Input id="emp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-national">رقم الهوية</Label>
              <Input id="emp-national" value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-position">الوظيفة *</Label>
              <Input id="emp-position" value={position} onChange={(e) => setPosition(e.target.value)} placeholder="شيف، كاشير، ويتر..." required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-department">القسم</Label>
              <Input id="emp-department" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="المطبخ، الصالة..." />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-type">نوع الأجر</Label>
              <Select value={employmentType} onValueChange={setEmploymentType}>
                <SelectTrigger id="emp-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">يومي</SelectItem>
                  <SelectItem value="monthly">شهري</SelectItem>
                  <SelectItem value="hourly">بالساعة</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="emp-daily">الأجر اليومي (ج.س)</Label>
              <Input id="emp-daily" type="number" step="0.01" min="0" value={dailyWage} onChange={(e) => setDailyWage(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-monthly">الراتب الشهري (ج.س)</Label>
              <Input id="emp-monthly" type="number" step="0.01" min="0" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-hourly">الأجر بالساعة (ج.س)</Label>
              <Input id="emp-hourly" type="number" step="0.01" min="0" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} placeholder="0" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="emp-start" className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> بداية العمل
              </Label>
              <Input id="emp-start" value={workStart} onChange={(e) => setWorkStart(e.target.value)} placeholder="08:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-end" className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> نهاية العمل
              </Label>
              <Input id="emp-end" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} placeholder="16:00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-days">أيام العمل</Label>
              <Input id="emp-days" value={workDays} onChange={(e) => setWorkDays(e.target.value)} placeholder="السبت-الخميس" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emp-off">الإجازة الأسبوعية</Label>
              <Input id="emp-off" value={weeklyOff} onChange={(e) => setWeeklyOff(e.target.value)} placeholder="الجمعة" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="emp-notes">ملاحظات</Label>
            <Textarea id="emp-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إلغاء</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'حفظ التعديلات' : 'إضافة الموظف'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ===================== Dialog المدفوعات =====================
function PaymentsDialog({
  employee, open, onOpenChange,
}: {
  employee: Employee
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  const [payments, setPayments] = useState<Payment[]>([])
  const [summary, setSummary] = useState({ total: 0, salary: 0, advance: 0, bonus: 0, overtime: 0, count: 0 })
  const [loading, setLoading] = useState(true)

  // حقول الدفعة الجديدة
  const [type, setType] = useState('salary')
  const [amount, setAmount] = useState('')
  const [periodFrom, setPeriodFrom] = useState('')
  const [periodTo, setPeriodTo] = useState('')
  const [method, setMethod] = useState('cash')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchPayments = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/employees/${employee.id}/payments`)
      const json = await res.json()
      setPayments(json.payments || [])
      setSummary(json.summary || { total: 0, salary: 0, advance: 0, bonus: 0, overtime: 0, count: 0 })
    } catch {
      toast.error('تعذر جلب المدفوعات')
    } finally {
      setLoading(false)
    }
  }, [employee.id])

  useEffect(() => {
    if (open) {
      fetchPayments()
      setType('salary'); setAmount(''); setPeriodFrom(''); setPeriodTo('')
      setMethod('cash'); setNotes('')
    }
  }, [open, fetchPayments])

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    const amt = Number(amount)
    if (!amt || amt <= 0) {
      toast.error('المبلغ يجب أن يكون أكبر من صفر')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch(`/api/employees/${employee.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          amount: amt,
          periodFrom: periodFrom || undefined,
          periodTo: periodTo || undefined,
          method,
          notes: notes.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في تسجيل الدفعة')
        return
      }
      toast.success('تم تسجيل الدفعة')
      setAmount(''); setNotes('')
      fetchPayments()
    } catch {
      toast.error('فشل في التسجيل')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-primary" />
            مدفوعات: {employee.name}
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono">{employee.employeeCode}</span> — {employee.position}
          </DialogDescription>
        </DialogHeader>

        {/* ملخص المدفوعات */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-lg bg-muted/30">
          <div>
            <p className="text-xs text-muted-foreground">إجمالي المدفوع</p>
            <p className="font-bold text-base">{formatCurrency(summary.total)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">رواتب</p>
            <p className="font-semibold text-sm">{formatCurrency(summary.salary)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">سلف</p>
            <p className="font-semibold text-sm">{formatCurrency(summary.advance)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">عدد الدفعات</p>
            <p className="font-semibold text-sm">{summary.count}</p>
          </div>
        </div>

        {/* سجل المدفوعات */}
        <div className="space-y-2">
          <h4 className="text-sm font-semibold flex items-center gap-1">
            <FileText className="h-4 w-4" /> سجل المدفوعات
          </h4>
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-6 text-sm text-muted-foreground">
              لا توجد مدفوعات مسجلة
            </div>
          ) : (
            <ScrollArea className="max-h-[300px] border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right text-xs">النوع</TableHead>
                    <TableHead className="text-right text-xs">المبلغ</TableHead>
                    <TableHead className="text-right text-xs hidden sm:table-cell">التاريخ</TableHead>
                    <TableHead className="text-right text-xs hidden md:table-cell">الطريقة</TableHead>
                    <TableHead className="text-right text-xs hidden md:table-cell">ملاحظات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map(p => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {paymentTypeLabel[p.type] || p.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-sm">
                        {formatCurrency(p.amount)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                        {formatDate(p.paymentDate)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs">
                        {paymentMethodLabel[p.method] || p.method}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground max-w-[180px] truncate">
                        {p.notes || '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </div>

        {/* إضافة دفعة جديدة */}
        <form onSubmit={handleAddPayment} className="space-y-3 p-3 rounded-lg border bg-muted/20">
          <h4 className="text-sm font-semibold flex items-center gap-1">
            <Plus className="h-4 w-4" /> إضافة دفعة جديدة
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">النوع</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="salary">راتب</SelectItem>
                  <SelectItem value="advance">سلفة</SelectItem>
                  <SelectItem value="bonus">مكافأة</SelectItem>
                  <SelectItem value="overtime">عمل إضافي</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">المبلغ (ج.س) *</Label>
              <Input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">من تاريخ</Label>
              <Input type="date" value={periodFrom} onChange={(e) => setPeriodFrom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">إلى تاريخ</Label>
              <Input type="date" value={periodTo} onChange={(e) => setPeriodTo(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs">طريقة الدفع</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">نقداً</SelectItem>
                  <SelectItem value="bank">تحويل بنكي</SelectItem>
                  <SelectItem value="wallet">محفظة</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">ملاحظات</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="مرجع أو تفاصيل..." />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
              تسجيل الدفعة
            </Button>
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>إغلاق</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
