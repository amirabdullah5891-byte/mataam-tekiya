'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  Plus, Loader2, ChefHat, Pencil, Trash2, Clock, Timer,
  Users as UsersIcon, TrendingUp, FileText, X,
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
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { toast } from 'sonner'
import { formatCurrency } from '@/lib/format'
import type { AppUser } from './app'

type MenuItem = {
  id: string
  name: string
  price: number
  category: string
  isActive: boolean
}

type InventoryItem = {
  id: string
  name: string
  unit: string
  costPerUnit: number
}

type RecipeIngredient = {
  id?: string
  inventoryItemId: string | null
  inventoryItem?: { id: string; name: string; unit: string } | null
  name: string
  quantity: number
  unit: string
  cost: number
  notes: string | null
}

type Recipe = {
  id: string
  menuItemId: string
  menuItem: { id: string; name: string; price: number; category: string }
  instructions: string
  prepTime: number | null
  cookTime: number | null
  servings: number
  totalCost: number
  profitMargin: number
  profitPercent: number
  difficulty: string
  notes: string | null
  ingredients: RecipeIngredient[]
}

const difficultyLabel: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
  easy: { label: 'سهل', variant: 'default' },
  medium: { label: 'متوسط', variant: 'secondary' },
  hard: { label: 'صعب', variant: 'outline' },
}

export default function Recipes({ user }: { user: AppUser }) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Recipe | null>(null)

  const canManage = user.role === 'admin' || user.role === 'manager'

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [menuRes, recipesRes] = await Promise.all([
        apiFetch('/api/menu'),
        apiFetch('/api/recipes'),
      ])
      const menuJson = await menuRes.json()
      const recipesJson = await recipesRes.json()
      setMenuItems(menuJson.items || [])
      setRecipes(recipesJson.recipes || [])
    } catch {
      toast.error('تعذر جلب بيانات الوصفات')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const recipeByMenuId = new Map(recipes.map(r => [r.menuItemId, r]))

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/api/recipes?id=${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json()
        toast.error(j.error || 'فشل في الحذف')
        return
      }
      toast.success('تم حذف الوصفة')
      setDeleteTarget(null)
      fetchData()
    } catch {
      toast.error('فشل في الحذف')
    }
  }

  const totalRecipes = recipes.length
  const totalMenuItems = menuItems.length
  const withoutRecipe = menuItems.filter(m => !recipeByMenuId.has(m.id)).length
  const avgProfit = recipes.length > 0
    ? recipes.reduce((s, r) => s + r.profitPercent, 0) / recipes.length
    : 0

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">بطاقات الأطباق والوصفات</h2>
          <p className="text-muted-foreground text-sm">
            إدارة وصفات الأطباق ومقاديرها وحساب التكلفة والربح
          </p>
        </div>
      </div>

      {/* بطاقات إحصائية */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center mb-1">
              <ChefHat className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">إجمالي الأطباق</p>
            <p className="text-lg font-bold">{totalMenuItems}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">وصفات مسجلة</p>
            <p className="text-lg font-bold">{totalRecipes}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center mb-1">
              <ChefHat className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">بدون وصفة</p>
            <p className="text-lg font-bold">{withoutRecipe}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="w-9 h-9 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center mb-1">
              <TrendingUp className="h-5 w-5" />
            </div>
            <p className="text-xs text-muted-foreground">متوسط هامش الربح</p>
            <p className="text-lg font-bold">{avgProfit.toFixed(0)}%</p>
          </CardContent>
        </Card>
      </div>

      {/* جدول الأطباق */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            قائمة الأطباق
          </CardTitle>
          <CardDescription>
            اضغط على زر &quot;الوصفة&quot; لعرض أو تعديل وصفة الطبق
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : menuItems.length === 0 ? (
            <div className="py-12 text-center">
              <ChefHat className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <p className="text-muted-foreground">لا توجد أطباق في القائمة</p>
            </div>
          ) : (
            <ScrollArea className="max-h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الطبق</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">الفئة</TableHead>
                    <TableHead className="text-right">السعر</TableHead>
                    <TableHead className="text-right hidden md:table-cell">تكلفة الوصفة</TableHead>
                    <TableHead className="text-center hidden md:table-cell">هامش الربح</TableHead>
                    <TableHead className="text-center">الحالة</TableHead>
                    <TableHead className="text-center">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {menuItems.map(item => {
                    const recipe = recipeByMenuId.get(item.id)
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium text-sm">{item.name}</TableCell>
                        <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                          {item.category}
                        </TableCell>
                        <TableCell className="text-sm font-semibold">
                          {formatCurrency(item.price)}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm">
                          {recipe ? formatCurrency(recipe.totalCost) : '—'}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-center">
                          {recipe ? (
                            <Badge
                              variant="outline"
                              className={recipe.profitPercent >= 100 ? 'text-emerald-600' : 'text-amber-600'}
                            >
                              {recipe.profitPercent.toFixed(0)}%
                            </Badge>
                          ) : '—'}
                        </TableCell>
                        <TableCell className="text-center">
                          {recipe ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">
                              لديه وصفة
                            </Badge>
                          ) : (
                            <Badge variant="secondary">بدون وصفة</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm" variant="ghost"
                              onClick={() => { setSelectedMenuItem(item); setDialogOpen(true) }}
                              title={recipe ? 'عرض/تعديل الوصفة' : 'إضافة وصفة'}
                              className="text-primary"
                            >
                              {recipe ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                              <span className="text-xs mr-1">{recipe ? 'وصفة' : 'إضافة'}</span>
                            </Button>
                            {recipe && canManage && (
                              <Button
                                size="sm" variant="ghost"
                                onClick={() => setDeleteTarget(recipe)}
                                title="حذف الوصفة"
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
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

      {selectedMenuItem && (
        <RecipeDialog
          open={dialogOpen}
          onOpenChange={(v) => { setDialogOpen(v); if (!v) setSelectedMenuItem(null) }}
          menuItem={selectedMenuItem}
          onSuccess={fetchData}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الوصفة</AlertDialogTitle>
            <AlertDialogDescription>
              هل تريد حذف وصفة طبق &quot;{deleteTarget?.menuItem.name}&quot;؟ لا يمكن التراجع.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              نعم، حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ===================== Dialog الوصفة =====================
function RecipeDialog({
  open, onOpenChange, menuItem, onSuccess,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  menuItem: MenuItem
  onSuccess: () => void
}) {
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([])
  const [instructions, setInstructions] = useState('')
  const [prepTime, setPrepTime] = useState('')
  const [cookTime, setCookTime] = useState('')
  const [servings, setServings] = useState('1')
  const [difficulty, setDifficulty] = useState('easy')
  const [notes, setNotes] = useState('')
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([])
  const [saving, setSaving] = useState(false)
  const [loadingRecipe, setLoadingRecipe] = useState(false)

  // جلب عناصر المخزون + الوصفة الحالية (إن وجدت)
  useEffect(() => {
    if (!open) return
    setLoadingRecipe(true)
    Promise.all([
      apiFetch('/api/inventory').then(r => r.json()),
      apiFetch(`/api/recipes?menuItemId=${menuItem.id}`).then(r => {
        if (r.status === 404) return null
        return r.json()
      }),
    ])
      .then(([invJson, recipeJson]) => {
        setInventoryItems(invJson.items || [])
        if (recipeJson?.recipe) {
          const r = recipeJson.recipe as Recipe
          setInstructions(r.instructions)
          setPrepTime(r.prepTime != null ? String(r.prepTime) : '')
          setCookTime(r.cookTime != null ? String(r.cookTime) : '')
          setServings(String(r.servings))
          setDifficulty(r.difficulty)
          setNotes(r.notes || '')
          setIngredients(r.ingredients.map(i => ({
            id: i.id,
            inventoryItemId: i.inventoryItemId,
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            cost: i.cost,
            notes: i.notes,
          })))
        } else {
          setInstructions('')
          setPrepTime('')
          setCookTime('')
          setServings('1')
          setDifficulty('easy')
          setNotes('')
          setIngredients([{ inventoryItemId: null, name: '', quantity: 1, unit: '', cost: 0, notes: null }])
        }
      })
      .catch(() => {
        toast.error('تعذر تحميل بيانات الوصفة')
      })
      .finally(() => setLoadingRecipe(false))
  }, [open, menuItem.id])

  // حساب التكلفة الإجمالية تلقائياً
  const totalCost = ingredients.reduce((s, i) => s + (Number(i.cost) || 0), 0)
  const profitMargin = menuItem.price - totalCost
  const profitPercent = totalCost > 0 ? (profitMargin / totalCost) * 100 : 0

  const addIngredient = () => {
    setIngredients([...ingredients, { inventoryItemId: null, name: '', quantity: 1, unit: '', cost: 0, notes: null }])
  }

  const removeIngredient = (idx: number) => {
    setIngredients(ingredients.filter((_, i) => i !== idx))
  }

  const updateIngredient = (idx: number, patch: Partial<RecipeIngredient>) => {
    setIngredients(ingredients.map((ing, i) => {
      if (i !== idx) return ing
      const updated = { ...ing, ...patch }
      // ربط مع عنصر مخزون => تحديث الاسم والوحدة والتكلفة تلقائياً
      if (patch.inventoryItemId) {
        const inv = inventoryItems.find(it => it.id === patch.inventoryItemId)
        if (inv) {
          updated.name = inv.name
          updated.unit = inv.unit
          updated.cost = (Number(updated.quantity) || 0) * inv.costPerUnit
        }
      }
      // إعادة حساب التكلفة عند تغيير الكمية (إذا مرتبط بمخزون)
      if (patch.quantity !== undefined && updated.inventoryItemId) {
        const inv = inventoryItems.find(it => it.id === updated.inventoryItemId)
        if (inv) updated.cost = (Number(patch.quantity) || 0) * inv.costPerUnit
      }
      return updated
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!instructions.trim()) {
      toast.error('خطوات التحضير مطلوبة')
      return
    }
    const cleanIngredients = ingredients
      .filter(i => i.name.trim() || i.inventoryItemId)
      .map(i => ({
        inventoryItemId: i.inventoryItemId || null,
        name: i.name.trim() || 'مقدار',
        quantity: Number(i.quantity) || 0,
        unit: i.unit.trim() || 'قطعة',
        cost: Number(i.cost) || 0,
        notes: i.notes || null,
      }))
    if (cleanIngredients.length === 0) {
      toast.error('يجب إضافة مقدار واحد على الأقل')
      return
    }

    setSaving(true)
    try {
      const res = await apiFetch('/api/recipes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          menuItemId: menuItem.id,
          instructions: instructions.trim(),
          prepTime: prepTime ? Number(prepTime) : undefined,
          cookTime: cookTime ? Number(cookTime) : undefined,
          servings: Number(servings) || 1,
          difficulty,
          notes: notes.trim() || undefined,
          ingredients: cleanIngredients,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast.error(json.error || 'فشل في الحفظ')
        return
      }
      toast.success('تم حفظ الوصفة بنجاح')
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
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-primary" />
            وصفة: {menuItem.name}
          </DialogTitle>
          <DialogDescription>
            سعر البيع: {formatCurrency(menuItem.price)} — عدّل المقادير وخطوات التحضير
          </DialogDescription>
        </DialogHeader>

        {loadingRecipe ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* المقادير */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">المقادير</Label>
                <Button type="button" size="sm" variant="outline" onClick={addIngredient}>
                  <Plus className="h-4 w-4 ml-1" /> إضافة مقدار
                </Button>
              </div>
              <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {ingredients.map((ing, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-end p-2 rounded-lg border bg-muted/30">
                    <div className="col-span-12 sm:col-span-4">
                      <Label className="text-xs">المقدار</Label>
                      <Input
                        value={ing.name}
                        onChange={(e) => updateIngredient(idx, { name: e.target.value })}
                        placeholder="مثال: دقيق"
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <Label className="text-xs">الكمية</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={ing.quantity}
                        onChange={(e) => updateIngredient(idx, { quantity: Number(e.target.value) })}
                      />
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <Label className="text-xs">الوحدة</Label>
                      <Input
                        value={ing.unit}
                        onChange={(e) => updateIngredient(idx, { unit: e.target.value })}
                        placeholder="كجم، لتر..."
                      />
                    </div>
                    <div className="col-span-8 sm:col-span-3">
                      <Label className="text-xs">عنصر مخزون (اختياري)</Label>
                      <Select
                        value={ing.inventoryItemId || 'none'}
                        onValueChange={(v) => updateIngredient(idx, { inventoryItemId: v === 'none' ? null : v })}
                      >
                        <SelectTrigger><SelectValue placeholder="بدون" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">بدون ربط</SelectItem>
                          {inventoryItems.map(inv => (
                            <SelectItem key={inv.id} value={inv.id}>{inv.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-4 sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeIngredient(idx)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                {ingredients.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    لا توجد مقادير - اضغط &quot;إضافة مقدار&quot;
                  </p>
                )}
              </div>
            </div>

            {/* ملخص التكلفة */}
            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg border bg-muted/30">
              <div className="text-center">
                <p className="text-xs text-muted-foreground">إجمالي التكلفة</p>
                <p className="text-base font-bold">{formatCurrency(totalCost)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">هامش الربح</p>
                <p className={`text-base font-bold ${profitMargin >= 0 ? 'text-emerald-600' : 'text-destructive'}`}>
                  {formatCurrency(profitMargin)}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">نسبة الربح</p>
                <p className={`text-base font-bold ${profitPercent >= 100 ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {profitPercent.toFixed(0)}%
                </p>
              </div>
            </div>

            {/* خطوات التحضير */}
            <div className="space-y-2">
              <Label htmlFor="instructions">خطوات التحضير *</Label>
              <Textarea
                id="instructions"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="1. نقوم بتحمير البصل...&#10;2. نضيف اللحم..."
                rows={4}
                required
              />
            </div>

            {/* تفاصيل إضافية */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-2">
                <Label htmlFor="prepTime" className="text-xs flex items-center gap-1">
                  <Clock className="h-3 w-3" /> وقت التحضير (د)
                </Label>
                <Input
                  id="prepTime"
                  type="number"
                  min="0"
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cookTime" className="text-xs flex items-center gap-1">
                  <Timer className="h-3 w-3" /> وقت الطبخ (د)
                </Label>
                <Input
                  id="cookTime"
                  type="number"
                  min="0"
                  value={cookTime}
                  onChange={(e) => setCookTime(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="servings" className="text-xs flex items-center gap-1">
                  <UsersIcon className="h-3 w-3" /> عدد الحصص
                </Label>
                <Input
                  id="servings"
                  type="number"
                  min="1"
                  value={servings}
                  onChange={(e) => setServings(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="difficulty" className="text-xs">الصعوبة</Label>
                <Select value={difficulty} onValueChange={setDifficulty}>
                  <SelectTrigger id="difficulty"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">سهل</SelectItem>
                    <SelectItem value="medium">متوسط</SelectItem>
                    <SelectItem value="hard">صعب</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">ملاحظات</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات إضافية..."
                rows={2}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                إلغاء
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="ml-2 h-4 w-4 animate-spin" />}
                حفظ الوصفة
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

