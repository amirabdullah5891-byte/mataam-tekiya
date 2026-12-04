import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'

// GET /api/reports/ai-forecast - AI التنبؤ بالطلب
// تحليل الطلبات التاريخية (آخر 30 يوم):
// - توقع عدد الطلبات لكل يوم في الأسبوع القادم
// - توقع ساعات الذروة
// - اقتراح كميات الشراء للمخزون
// - اقتراح جدول الموظفين
//
// الصلاحيات: GET للمدير والمشرف فقط
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    // جلب كل الطلبات المكتملة في آخر 30 يوم
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const orders = await db.customerOrder.findMany({
      where: {
        createdAt: { gte: thirtyDaysAgo },
        status: { in: ['completed', 'ready', 'preparing', 'confirmed'] },
      },
      select: {
        id: true,
        createdAt: true,
        total: true,
        itemCount: true,
        items: {
          select: {
            menuItemId: true,
            name: true,
            quantity: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    })

    // ============ 1) تجميع حسب يوم الأسبوع ============
    // الأيام بالعربية - الأحد = 0
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    const dayCount: number[] = new Array(7).fill(0)
    const dayTotal: number[] = new Array(7).fill(0)
    // عدد مرات ظهور كل يوم في الفترة (لقسمة المتوسط)
    const dayOccurrences: Set<string>[] = new Array(7).fill(0).map(() => new Set())

    // ============ 2) تجميع حسب ساعة اليوم ============
    const hourCount: number[] = new Array(24).fill(0)
    const hourTotal: number[] = new Array(24).fill(0)

    // ============ 3) استهلاك المكونات عبر الطلبات ============
    const menuItemConsumption: Record<string, { name: string; quantity: number }> = {}

    for (const order of orders) {
      const date = new Date(order.createdAt)
      const day = date.getDay() // 0 = الأحد
      const hour = date.getHours()
      const dateKey = date.toISOString().slice(0, 10) // YYYY-MM-DD

      dayCount[day]++
      dayTotal[day] += order.total || 0
      dayOccurrences[day].add(dateKey)

      hourCount[hour]++
      hourTotal[hour] += order.total || 0

      // تجميع استهلاك الأطباق
      for (const item of order.items) {
        if (!item.menuItemId) continue
        if (!menuItemConsumption[item.menuItemId]) {
          menuItemConsumption[item.menuItemId] = { name: item.name, quantity: 0 }
        }
        menuItemConsumption[item.menuItemId].quantity += item.quantity
      }
    }

    // متوسط الطلبات اليومي لكل يوم أسبوعي
    const weeklyForecast = dayNames.map((name, i) => {
      const occurrences = dayOccurrences[i].size || 1
      const avgOrders = Math.round((dayCount[i] / occurrences) * 10) / 10
      const avgRevenue = Math.round((dayTotal[i] / occurrences) * 10) / 10
      return {
        day: name,
        dayIndex: i,
        totalOrders: dayCount[i],
        avgOrders,
        avgRevenue,
        totalRevenue: Math.round(dayTotal[i] * 100) / 100,
      }
    })

    // ============ توقع الأسبوع القادم (7 أيام) ============
    const today = new Date()
    const nextWeekForecast: any[] = []
    for (let i = 0; i < 7; i++) {
      const date = new Date(today)
      date.setDate(date.getDate() + i)
      const dayIdx = date.getDay()
      const forecast = weeklyForecast[dayIdx]
      // إضافة عامل نمو بسيط 5% للاتجاه الصعودي
      const growthFactor = 1.05
      nextWeekForecast.push({
        date: date.toISOString().slice(0, 10),
        day: dayNames[dayIdx],
        predictedOrders: Math.round((forecast.avgOrders * growthFactor) || 0),
        predictedRevenue: Math.round((forecast.avgRevenue * growthFactor) * 100) / 100,
        confidence: dayCount[dayIdx] > 10 ? 'high' : dayCount[dayIdx] > 3 ? 'medium' : 'low',
      })
    }

    // ============ ساعات الذروة ============
    const peakHours = hourCount
      .map((count, hour) => ({
        hour,
        hourLabel: `${String(hour).padStart(2, '0')}:00`,
        count,
        avgRevenue: count > 0 ? Math.round(hourTotal[hour] / count * 100) / 100 : 0,
        totalRevenue: Math.round(hourTotal[hour] * 100) / 100,
      }))
      .filter(h => h.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5) // أعلى 5 ساعات

    // ============ اقتراح كميات الشراء للمخزون ============
    // اجلب الوصفات والمقادير المرتبطة بالأطباق المُستهلكة
    const menuItemIds = Object.keys(menuItemConsumption)
    const recipes = await db.recipe.findMany({
      where: { menuItemId: { in: menuItemIds } },
      include: {
        ingredients: {
          include: {
            inventoryItem: true,
          },
        },
      },
    })
    const recipeMap = new Map(recipes.map(r => [r.menuItemId, r]))

    // استهلاك كل مكون من المخزون خلال آخر 30 يوم
    const inventoryConsumption: Record<string, {
      inventoryItemId: string
      name: string
      unit: string
      totalConsumed: number
      dailyAvg: number
      suggestedPurchase: number
      currentStock: number
      stockStatus: 'ok' | 'low' | 'critical'
    }> = {}

    const daysCount = 30
    for (const [menuItemId, consumption] of Object.entries(menuItemConsumption)) {
      const recipe = recipeMap.get(menuItemId)
      if (!recipe) continue
      for (const ing of recipe.ingredients) {
        if (!ing.inventoryItemId) continue
        const consumed = (ing.quantity || 0) * consumption.quantity
        if (!inventoryConsumption[ing.inventoryItemId]) {
          inventoryConsumption[ing.inventoryItemId] = {
            inventoryItemId: ing.inventoryItemId,
            name: ing.inventoryItem?.name || ing.name,
            unit: ing.inventoryItem?.unit || ing.unit,
            totalConsumed: 0,
            dailyAvg: 0,
            suggestedPurchase: 0,
            currentStock: ing.inventoryItem?.quantity || 0,
            stockStatus: 'ok',
          }
        }
        inventoryConsumption[ing.inventoryItemId].totalConsumed += consumed
      }
    }

    // اقتراح الكمية: متوسط يومي × 7 أيام + 20% احتياطي
    const purchaseSuggestions = Object.values(inventoryConsumption).map(item => {
      item.totalConsumed = Math.round(item.totalConsumed * 100) / 100
      item.dailyAvg = Math.round((item.totalConsumed / daysCount) * 100) / 100
      item.suggestedPurchase = Math.ceil(item.dailyAvg * 7 * 1.2 * 100) / 100

      // حالة المخزون
      if (item.currentStock <= item.dailyAvg * 2) {
        item.stockStatus = 'critical'
      } else if (item.currentStock <= item.dailyAvg * 5) {
        item.stockStatus = 'low'
      }
      return item
    }).sort((a, b) => {
      const order = { critical: 0, low: 1, ok: 2 }
      return order[a.stockStatus] - order[b.stockStatus]
    })

    // ============ اقتراح جدول الموظفين ============
    // بناءً على ساعات الذروة + أيام الذروة
    const busiestDays = weeklyForecast
      .filter(d => d.avgOrders > 0)
      .sort((a, b) => b.avgOrders - a.avgOrders)
      .slice(0, 3)

    const staffSchedule = busiestDays.map(day => {
      const peakHour = peakHours[0]?.hour || 12
      return {
        day: day.day,
        dayIndex: day.dayIndex,
        expectedOrders: day.avgOrders,
        recommendedStaff: Math.max(2, Math.ceil(day.avgOrders / 15)), // 15 طلب لكل موظف
        shiftStart: Math.max(8, peakHour - 2),
        shiftEnd: Math.min(23, peakHour + 4),
        note: peakHours.length > 0
          ? `ذروة متوقعة الساعة ${peakHours[0].hourLabel}`
          : 'لا توجد بيانات ذروة',
      }
    })

    // ============ ملخص الإحصائيات ============
    const totalOrders30 = orders.length
    const avgDailyOrders = Math.round((totalOrders30 / 30) * 10) / 10
    const totalRevenue30 = orders.reduce((s, o) => s + (o.total || 0), 0)
    const avgDailyRevenue = Math.round((totalRevenue30 / 30) * 100) / 100
    const avgOrderValue = totalOrders30 > 0
      ? Math.round((totalRevenue30 / totalOrders30) * 100) / 100
      : 0

    return NextResponse.json({
      period: {
        from: thirtyDaysAgo.toISOString(),
        to: new Date().toISOString(),
        days: 30,
      },
      summary: {
        totalOrders: totalOrders30,
        avgDailyOrders,
        totalRevenue: Math.round(totalRevenue30 * 100) / 100,
        avgDailyRevenue,
        avgOrderValue,
        uniqueMenuItemsOrdered: Object.keys(menuItemConsumption).length,
      },
      weeklyForecast, // متوسط آخر 30 يوم لكل يوم أسبوعي
      nextWeekForecast, // توقع الأسبوع القادم (7 أيام)
      peakHours, // أعلى 5 ساعات طلباً
      purchaseSuggestions, // اقتراح كميات الشراء للمخزون
      staffSchedule, // اقتراح جدول الموظفين
      methodology: {
        algorithm: 'simple_moving_average_with_growth',
        description: 'متوسط الطلبات اليومية لكل يوم أسبوعي خلال آخر 30 يوم + عامل نمو 5%',
        purchaseFormula: 'متوسط الاستهلاك اليومي × 7 أيام × 1.2 (احتياطي 20%)',
        staffFormula: 'حد أقصى 15 طلب لكل موظف',
      },
    })
  } catch (error) {
    console.error('AI Forecast GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
