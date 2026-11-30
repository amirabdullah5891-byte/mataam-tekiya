import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/recipes - قائمة الوصفات
// Query params:
//   ?menuItemId=xxx  => وصفة طبق محدد مع مقاديره
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const menuItemId = searchParams.get('menuItemId')

  try {
    // وصفة طبق محدد
    if (menuItemId) {
      const recipe = await db.recipe.findUnique({
        where: { menuItemId },
        include: {
          menuItem: { select: { id: true, name: true, price: true, category: true } },
          ingredients: {
            include: {
              inventoryItem: { select: { id: true, name: true, unit: true, costPerUnit: true } },
            },
            orderBy: { name: 'asc' },
          },
          createdBy: { select: { id: true, name: true } },
        },
      })

      if (!recipe) {
        return NextResponse.json({ error: 'لا توجد وصفة لهذا الطبق' }, { status: 404 })
      }

      return NextResponse.json({ recipe })
    }

    // كل الوصفات مع المقادير والحسابات
    const recipes = await db.recipe.findMany({
      include: {
        menuItem: { select: { id: true, name: true, price: true, category: true } },
        ingredients: {
          include: {
            inventoryItem: { select: { id: true, name: true, unit: true } },
          },
        },
        _count: { select: { ingredients: true } },
      },
      orderBy: { updatedAt: 'desc' },
    })

    return NextResponse.json({ recipes })
  } catch (error) {
    console.error('Recipes GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/recipes - إنشاء/تحديث وصفة لطبق (مدير فقط)
// Body: { menuItemId, instructions, prepTime?, cookTime?, servings?, difficulty?, notes?, ingredients[] }
// ingredient: { inventoryItemId?, name, quantity, unit, cost?, notes? }
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const {
      menuItemId,
      instructions,
      prepTime,
      cookTime,
      servings,
      difficulty,
      notes,
      ingredients,
    } = body

    if (!menuItemId) {
      return NextResponse.json({ error: 'معرف الطبق مطلوب' }, { status: 400 })
    }
    if (!instructions || !instructions.trim()) {
      return NextResponse.json({ error: 'خطوات الوصفة مطلوبة' }, { status: 400 })
    }
    if (!Array.isArray(ingredients) || ingredients.length === 0) {
      return NextResponse.json({ error: 'يجب إضافة مقدار واحد على الأقل' }, { status: 400 })
    }

    // التحقق من وجود الطبق وجلب السعر
    const menuItem = await db.menuItem.findUnique({
      where: { id: menuItemId },
      select: { id: true, name: true, price: true },
    })
    if (!menuItem) {
      return NextResponse.json({ error: 'الطبق غير موجود' }, { status: 404 })
    }

    // تجهيز المقادير وحساب التكلفة
    // جلب عناصر المخزون المرتبطة (لحساب التكلفة تلقائياً إن لم تُمرر صراحةً)
    const inventoryItemIds = ingredients
      .map((i: any) => i.inventoryItemId)
      .filter(Boolean) as string[]

    const inventoryItems = inventoryItemIds.length
      ? await db.inventoryItem.findMany({
          where: { id: { in: inventoryItemIds } },
          select: { id: true, costPerUnit: true, unit: true },
        })
      : []

    const inventoryMap = new Map(inventoryItems.map((i) => [i.id, i]))

    const ingredientsData = ingredients.map((ing: any) => {
      const quantity = Math.max(0, Number(ing.quantity) || 0)
      let cost = Number(ing.cost)
      if ((!cost || isNaN(cost)) && ing.inventoryItemId) {
        const inv = inventoryMap.get(ing.inventoryItemId)
        cost = inv ? quantity * inv.costPerUnit : 0
      }
      cost = isNaN(cost) ? 0 : cost

      return {
        inventoryItemId: ing.inventoryItemId || null,
        name: String(ing.name || '').trim(),
        quantity,
        unit: String(ing.unit || '').trim(),
        cost,
        notes: ing.notes?.trim() || null,
      }
    })

    // حساب الإجماليات
    const totalCost = ingredientsData.reduce((s, i) => s + i.cost, 0)
    const profitMargin = menuItem.price - totalCost
    const profitPercent = totalCost > 0 ? (profitMargin / totalCost) * 100 : 0

    const recipeData = {
      instructions: instructions.trim(),
      prepTime: prepTime != null ? Number(prepTime) : null,
      cookTime: cookTime != null ? Number(cookTime) : null,
      servings: Number(servings) || 1,
      difficulty: difficulty || 'easy',
      notes: notes?.trim() || null,
      totalCost,
      profitMargin,
      profitPercent,
      createdById: user.id,
    }

    // upsert: إنشاء أو تحديث الوصفة مع استبدال المقادير
    const existing = await db.recipe.findUnique({
      where: { menuItemId },
      select: { id: true },
    })
    const isUpdate = !!existing

    const recipe = await db.recipe.upsert({
      where: { menuItemId },
      create: {
        menuItemId,
        ...recipeData,
        ingredients: { create: ingredientsData },
      },
      update: {
        ...recipeData,
        ingredients: {
          deleteMany: {},
          create: ingredientsData,
        },
      },
      include: {
        ingredients: {
          include: {
            inventoryItem: { select: { id: true, name: true, unit: true } },
          },
        },
      },
    })

    await logAudit({
      req,
      user,
      action: isUpdate ? 'recipe_update' : 'recipe_create',
      entityType: 'recipe',
      entityId: recipe.id,
      description: `${isUpdate ? 'تحديث' : 'إنشاء'} وصفة ${menuItem.name} - تكلفة ${totalCost.toFixed(2)} ج.س`,
      metadata: {
        menuItemId,
        menuItemName: menuItem.name,
        totalCost,
        profitMargin,
        profitPercent,
        ingredientsCount: ingredientsData.length,
      },
    })

    return NextResponse.json({ success: true, recipe })
  } catch (error) {
    console.error('Recipes POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/recipes?id=xxx - حذف وصفة (مدير فقط)
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف الوصفة مطلوب' }, { status: 400 })
    }

    const recipe = await db.recipe.findUnique({
      where: { id },
      select: { id: true, menuItem: { select: { name: true } } },
    })
    if (!recipe) {
      return NextResponse.json({ error: 'الوصفة غير موجودة' }, { status: 404 })
    }

    await db.recipe.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'recipe_delete',
      entityType: 'recipe',
      entityId: id,
      description: `حذف وصفة ${recipe.menuItem.name}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Recipes DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
