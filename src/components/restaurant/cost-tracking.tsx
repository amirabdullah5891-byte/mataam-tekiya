'use client'
import { apiFetch } from '@/lib/api-client'

import { useEffect, useState, useCallback } from 'react'
import {
  TrendingUp, TrendingDown, AlertTriangle, Loader2, RefreshCw,
  Coins, Percent, ChefHat, Package, Search, ArrowDownRight, ArrowUpRight,
  Wallet,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { toast } from 'sonner'
import { formatCurrency } from '@/lib/format'
import type { AppUser } from './app'

type Ingredient = {
  id: string
  name: string
  quantity: number
  unit: string
  unitCost: number
  lineCost: number
  inventoryItemId: string | null
  inventoryAvailable: boolean
}

type CostItem = {
  id: string
  name: string
  nameEn: string | null
  category: string
  price: number
  cost: number
  costSource: 'recipe' | 'menu_item_cost'
  costPercent: number
  profitMargin: number
  profitPercent: number
  alertLevel: 'none' | 'low_margin' | 'losing' | 'no_recipe'
  hasRecipe: boolean
  hasCostChanged: boolean
  ingredientsCount: number
  ingredients: Ingredient[]
  discountedPrice: number | null
  discountPercent: number
}

type CostData = {
  items: CostItem[]
  summary: {
    totalItems: number
    itemsWithRecipe: number
    itemsWithoutRecipe: number
    lowMarginCount: number
    losingCount: number
    costChangedCount: number
    avgProfitPercent: number
    avgCostPercent: number
  }
  alerts: {
    lowMargin: any[]
    losing: any[]
    costChanged: any[]
    noRecipe: any[]
  }
}

export default function CostTracking({ user }: { user: AppUser }) {
  const [data, setData] = useState<CostData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'alerts' | 'low_margin' | 'losing' | 'no_recipe' | 'cost_changed'>('all')
  const [selectedItem, setSelectedItem] = useState<CostItem | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch('/api/menu/cost-tracking')
      if (!res.ok) throw new Error()
      const json = await res.json()
      setData(json)
    } catch {
      setError('تعذر جلب بيانات تتبع التكلفة')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const filteredItems = (data?.items || []).filter(item => {
    // فلترة نصية
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      if (!item.name.toLowerCase().includes(q) && !(item.nameEn || '').toLowerCase().includes(q)) {
        return false
      }
    }
    // فلترة التنبيهات
    if (filter === 'alerts') {
      return item.alertLevel !== 'none'
    }
    if (filter === 'low_margin') return item.alertLevel === 'low_margin'
    if (filter === 'losing') return item.alertLevel === 'losing'
    if (filter === 'no_recipe') return item.alertLevel === 'no_recipe'
    if (filter === 'cost_changed') return item.hasCostChanged
    return true
  })

  if (loading && !data) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="py-10 text-center">
          <p className="text-destructive mb-4">{error || 'لا توجد بيانات'}</p>
          <Button onClick={fetchData}>إعادة المحاولة</Button>
        </CardContent>
      </Card>
    )
  }

  const { summary, alerts } = data

  return (
    <div className="space-y-6 animate-slide-up">
      {/* رأس الصفحة */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">تتبع تكلفة الأطباق</h2>
          <p className="text-muted-foreground text-sm">
            حساب التكلفة الفعلية لكل طبق بناءً على آخر أسعار شراء المكونات
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} disabled={loading}>
          <RefreshCw className={`ml-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          تحديث
        </Button>
      </div>

      {/* بطاقات الإحصائيات */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">إجمالي الأطباق</p>
                <p className="text-2xl font-bold">{summary.totalItems}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <ChefHat className="h-5 w-5 text-primary" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.itemsWithRecipe} بوحدة قياس • {summary.itemsWithoutRecipe} بدون وصفة
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">متوسط نسبة الربح</p>
                <p className="text-2xl font-bold text-emerald-600">{summary.avgProfitPercent}%</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              متوسط التكلفة: {summary.avgCostPercent}%
            </p>
          </CardContent>
        </Card>

        <Card className={summary.lowMarginCount > 0 ? 'border-amber-500/50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">أطباق هامشها منخفض</p>
                <p className="text-2xl font-bold text-amber-600">{summary.lowMarginCount}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">هامش ربح أقل من 30%</p>
          </CardContent>
        </Card>

        <Card className={summary.losingCount > 0 ? 'border-destructive/50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">أطباق خاسرة</p>
                <p className="text-2xl font-bold text-destructive">{summary.losingCount}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                <TrendingDown className="h-5 w-5 text-destructive" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">التكلفة أكبر من السعر</p>
          </CardContent>
        </Card>
      </div>

      {/* تنبيهات تغير التكلفة */}
      {alerts.costChanged.length > 0 && (
        <Card className="border-amber-500/40 bg-amber-50/50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-amber-900">
                  تغيرت تكلفة {alerts.costChanged.length} طبق منذ آخر تحديث للوصفة
                </p>
                <p className="text-sm text-amber-700 mt-1">
                  أسعار المكونات في المخزون تغيرت عن المسجلة في الوصفات. يُنصح بمراجعة الأسعار.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {alerts.costChanged.slice(0, 5).map((item: any) => (
                    <Badge key={item.id} variant="outline" className="bg-white">
                      {item.name}
                      <span className={item.difference > 0 ? 'text-destructive mr-1' : 'text-emerald-600 mr-1'}>
                        {item.difference > 0 ? '+' : ''}{formatCurrency(item.difference)}
                      </span>
                    </Badge>
                  ))}
                  {alerts.costChanged.length > 5 && (
                    <Badge variant="outline" className="bg-white">
                      +{alerts.costChanged.length - 5} أخرى
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* أدوات الفلترة */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-48">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="ابحث عن طبق..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-9"
              />
            </div>
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="all">الكل ({data.items.length})</TabsTrigger>
              <TabsTrigger value="alerts">
                <AlertTriangle className="h-3.5 w-3.5 ml-1" />
                تنبيهات ({summary.lowMarginCount + summary.losingCount + summary.itemsWithoutRecipe})
              </TabsTrigger>
              <TabsTrigger value="low_margin">هامش منخفض ({summary.lowMarginCount})</TabsTrigger>
              <TabsTrigger value="losing">خاسرة ({summary.losingCount})</TabsTrigger>
              <TabsTrigger value="no_recipe">بدون وصفة ({summary.itemsWithoutRecipe})</TabsTrigger>
              <TabsTrigger value="cost_changed">تغيرت التكلفة ({summary.costChangedCount})</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardContent>
      </Card>

      {/* جدول الأطباق */}
      <Card>
        <CardHeader>
          <CardTitle>تفاصيل التكلفة لكل طبق</CardTitle>
          <CardDescription>اضغط على الطبق لعرض تفاصيل المكونات</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[600px]">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead>الطبق</TableHead>
                  <TableHead>الفئة</TableHead>
                  <TableHead className="text-center">السعر</TableHead>
                  <TableHead className="text-center">التكلفة</TableHead>
                  <TableHead className="text-center">هامش الربح</TableHead>
                  <TableHead className="text-center">نسبة الربح</TableHead>
                  <TableHead className="text-center">الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      لا توجد أطباق مطابقة
                    </TableCell>
                  </TableRow>
                )}
                {filteredItems.map(item => (
                  <TableRow
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="cursor-pointer hover:bg-muted/50"
                  >
                    <TableCell>
                      <div className="font-medium">{item.name}</div>
                      {item.nameEn && (
                        <div className="text-xs text-muted-foreground">{item.nameEn}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{item.category}</Badge>
                    </TableCell>
                    <TableCell className="text-center font-medium">
                      {formatCurrency(item.price)}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={item.cost > item.price ? 'text-destructive font-medium' : ''}>
                        {formatCurrency(item.cost)}
                      </span>
                      <div className="text-xs text-muted-foreground">{item.costPercent}%</div>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={item.profitMargin < 0 ? 'text-destructive font-bold' : 'text-emerald-600 font-medium'}>
                        {formatCurrency(item.profitMargin)}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center gap-2 justify-center">
                        <div className="w-16">
                          <Progress
                            value={Math.max(0, Math.min(100, item.profitPercent))}
                            className="h-2"
                          />
                        </div>
                        <span className={`text-xs font-medium ${
                          item.profitPercent < 0 ? 'text-destructive'
                          : item.profitPercent < 30 ? 'text-amber-600'
                          : 'text-emerald-600'
                        }`}>
                          {item.profitPercent}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {item.alertLevel === 'losing' && (
                        <Badge variant="destructive">خسارة</Badge>
                      )}
                      {item.alertLevel === 'low_margin' && (
                        <Badge className="bg-amber-500 hover:bg-amber-500 text-white">هامش منخفض</Badge>
                      )}
                      {item.alertLevel === 'no_recipe' && (
                        <Badge variant="secondary">بدون وصفة</Badge>
                      )}
                      {item.alertLevel === 'none' && (
                        <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">سليم</Badge>
                      )}
                      {item.hasCostChanged && (
                        <Badge variant="outline" className="ml-1 text-amber-600 border-amber-500">
                          تغيرت
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* نافذة تفاصيل الطبق */}
      <Dialog open={!!selectedItem} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{selectedItem?.name}</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <ScrollArea className="flex-1 -mx-6 px-6">
              <div className="space-y-4">
                {/* ملخص مالي */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">سعر البيع</p>
                    <p className="text-lg font-bold">{formatCurrency(selectedItem.price)}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">التكلفة الفعلية</p>
                    <p className="text-lg font-bold">{formatCurrency(selectedItem.cost)}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">هامش الربح</p>
                    <p className={`text-lg font-bold ${selectedItem.profitMargin < 0 ? 'text-destructive' : 'text-emerald-600'}`}>
                      {formatCurrency(selectedItem.profitMargin)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">نسبة الربح</p>
                    <p className={`text-lg font-bold ${
                      selectedItem.profitPercent < 0 ? 'text-destructive'
                      : selectedItem.profitPercent < 30 ? 'text-amber-600'
                      : 'text-emerald-600'
                    }`}>
                      {selectedItem.profitPercent}%
                    </p>
                  </div>
                </div>

                {/* مصدر التكلفة */}
                <div className="flex items-center gap-2 text-sm">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">مصدر التكلفة:</span>
                  <Badge variant="outline">
                    {selectedItem.costSource === 'recipe' ? 'من الوصفة' : 'من حقل التكلفة'}
                  </Badge>
                  {selectedItem.hasCostChanged && (
                    <Badge variant="outline" className="text-amber-600 border-amber-500">
                      تغيرت الأسعار
                    </Badge>
                  )}
                </div>

                {/* خصم إن وجد */}
                {selectedItem.discountPercent > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <p className="text-sm text-amber-900">
                      <Percent className="inline h-4 w-4 ml-1" />
                      هذا الطبق عليه خصم {selectedItem.discountPercent}%
                      {' '}— السعر بعد الخصم: {formatCurrency(selectedItem.discountedPrice || 0)}
                      {' '}— هامش بعد الخصم: {formatCurrency((selectedItem.discountedPrice || 0) - selectedItem.cost)}
                    </p>
                  </div>
                )}

                {/* تفاصيل المكونات */}
                {selectedItem.ingredients.length > 0 ? (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <ChefHat className="h-4 w-4" />
                      المكونات ({selectedItem.ingredients.length})
                    </h4>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>المكون</TableHead>
                          <TableHead className="text-center">الكمية</TableHead>
                          <TableHead className="text-center">سعر الوحدة</TableHead>
                          <TableHead className="text-center">التكلفة</TableHead>
                          <TableHead className="text-center">المخزون</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedItem.ingredients.map(ing => (
                          <TableRow key={ing.id}>
                            <TableCell className="font-medium">{ing.name}</TableCell>
                            <TableCell className="text-center">
                              {ing.quantity} {ing.unit}
                            </TableCell>
                            <TableCell className="text-center">
                              {formatCurrency(ing.unitCost)}
                            </TableCell>
                            <TableCell className="text-center font-medium">
                              {formatCurrency(ing.lineCost)}
                            </TableCell>
                            <TableCell className="text-center">
                              {ing.inventoryAvailable ? (
                                <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white text-xs">مرتبط</Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs">غير مرتبط</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
                    <p className="text-sm text-amber-900 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      لا توجد وصفة لهذا الطبق. التكلفة المستخدمة من حقل التكلفة اليدوي.
                      {' '}يُنصح بإنشاء وصفة لتحديد التكلفة بدقة.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
