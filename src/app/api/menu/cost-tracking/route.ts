import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'

// GET /api/menu/cost-tracking - تتبع تكلفة كل طبق لحظياً
// لكل طبق: تكلفة فعلية بناءً على آخر أسعار شراء المكونات من المخزون
// مقارنة التكلفة بسعر البيع، هامش الربح ونسبته، تنبيهات
//
// الصلاحيات: GET للجميع (المستخدمين المسجلين)
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  try {
    // جلب كل الأطباق النشطة مع وصفتها ومقاديرها وعناصر المخزون المرتبطة
    const menuItems = await db.menuItem.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        recipe: {
          include: {
            ingredients: {
              include: {
                inventoryItem: true,
              },
            },
          },
        },
      },
    })

    // جلب عناصر المخزون النشطة (costPerUnit يمثل آخر سعر شراء محدّث)
    const inventoryItems = await db.inventoryItem.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        costPerUnit: true,
        unit: true,
        updatedAt: true,
      },
    })

    const inventoryMap = new Map(inventoryItems.map(i => [i.id, i]))

    // قوائم التنبيهات
    const lowMarginItems: any[] = []
    const costChangedItems: any[] = []
    const noRecipeItems: any[] = []
    const losingItems: any[] = []

    const items = menuItems.map(item => {
      const price = item.price
      // حساب التكلفة الفعلية من الوصفة إذا وُجدت
      let totalCost = item.cost || 0
      let costSource: 'recipe' | 'menu_item_cost' = 'menu_item_cost'
      let ingredientsBreakdown: any[] = []
      let recipeCostStored = 0
      let hasCostChanged = false

      if (item.recipe && item.recipe.ingredients.length > 0) {
        costSource = 'recipe'
        totalCost = 0
        recipeCostStored = item.recipe.totalCost || 0

        for (const ing of item.recipe.ingredients) {
          // استخدام سعر المخزون المرتبط إن وُجد، وإلا استخدام تكلفة المقدار المسجلة
          const inv = ing.inventoryItemId ? inventoryMap.get(ing.inventoryItemId) : null
          const unitCost = inv ? inv.costPerUnit : ing.cost
          const lineCost = (ing.quantity || 0) * (unitCost || 0)
          totalCost += lineCost

          // مقارنة تكلفة المقدار المسجلة بسعر المخزون الحالي (لتنبيه التغير)
          if (inv && Math.abs(ing.cost - unitCost) > 0.001) {
            hasCostChanged = true
          }

          ingredientsBreakdown.push({
            id: ing.id,
            name: ing.name,
            quantity: ing.quantity,
            unit: ing.unit,
            unitCost,
            lineCost: Math.round(lineCost * 100) / 100,
            inventoryItemId: ing.inventoryItemId,
            inventoryAvailable: !!inv,
          })
        }
      } else {
        // لا توجد وصفة - استخدم حقل cost في الـ MenuItem
        noRecipeItems.push({
          id: item.id,
          name: item.name,
          category: item.category,
          cost: item.cost,
        })
      }

      totalCost = Math.round(totalCost * 100) / 100
      const profitMargin = Math.round((price - totalCost) * 100) / 100
      const profitPercent = price > 0
        ? Math.round((profitMargin / price) * 1000) / 10
        : 0

      // نسبة التكلفة من السعر
      const costPercent = price > 0
        ? Math.round((totalCost / price) * 1000) / 10
        : 0

      // تحديد مستوى التنبيه
      let alertLevel: 'none' | 'low_margin' | 'losing' | 'no_recipe' = 'none'
      if (costSource === 'menu_item_cost' && !item.recipe) {
        alertLevel = 'no_recipe'
      } else if (profitMargin < 0) {
        alertLevel = 'losing'
        losingItems.push({
          id: item.id,
          name: item.name,
          category: item.category,
          price,
          totalCost,
          loss: Math.abs(profitMargin),
        })
      } else if (profitPercent < 30) {
        alertLevel = 'low_margin'
        lowMarginItems.push({
          id: item.id,
          name: item.name,
          category: item.category,
          price,
          totalCost,
          profitMargin,
          profitPercent,
        })
      }

      if (hasCostChanged) {
        costChangedItems.push({
          id: item.id,
          name: item.name,
          category: item.category,
          storedCost: recipeCostStored,
          actualCost: totalCost,
          difference: Math.round((totalCost - recipeCostStored) * 100) / 100,
        })
      }

      return {
        id: item.id,
        name: item.name,
        nameEn: item.nameEn,
        category: item.category,
        price,
        cost: totalCost,
        costSource,
        costPercent,
        profitMargin,
        profitPercent,
        alertLevel,
        hasRecipe: !!item.recipe,
        hasCostChanged,
        ingredientsCount: ingredientsBreakdown.length,
        ingredients: ingredientsBreakdown,
        // السعر بعد الخصم (إن وجد)
        discountedPrice: item.discountPercent > 0
          ? Math.round(price * (1 - item.discountPercent / 100) * 100) / 100
          : null,
        discountPercent: item.discountPercent,
      }
    })

    // إحصائيات ملخصة
    const totalItems = items.length
    const itemsWithRecipe = items.filter(i => i.hasRecipe).length
    const avgProfitPercent = totalItems > 0
      ? Math.round((items.reduce((s, i) => s + i.profitPercent, 0) / totalItems) * 10) / 10
      : 0
    const avgCostPercent = totalItems > 0
      ? Math.round((items.reduce((s, i) => s + i.costPercent, 0) / totalItems) * 10) / 10
      : 0

    return NextResponse.json({
      items,
      summary: {
        totalItems,
        itemsWithRecipe,
        itemsWithoutRecipe: noRecipeItems.length,
        lowMarginCount: lowMarginItems.length,
        losingCount: losingItems.length,
        costChangedCount: costChangedItems.length,
        avgProfitPercent,
        avgCostPercent,
      },
      alerts: {
        lowMargin: lowMarginItems,
        losing: losingItems,
        costChanged: costChangedItems,
        noRecipe: noRecipeItems,
      },
    })
  } catch (error) {
    console.error('Cost Tracking GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
