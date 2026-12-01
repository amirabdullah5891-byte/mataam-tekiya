import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// POST /api/public/ai-suggest - اقتراح أطباق بالذكاء الاصطناعي
// يعتمد على: المزاج، الطقس، الوقت، عدد الأشخاص، الميزانية
export async function POST(request: NextRequest) {
  const identifier = getRateLimitIdentifier(request, 'ai-suggest')
  const limit = checkRateLimit(identifier, 20, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const body = await request.json()
    const {
      mood, // hungry, light, celebratory, healthy, spicy
      peopleCount = 1,
      budget, // الميزانية القصوى
      weather, // hot, cold, rainy
      mealTime, // breakfast, lunch, dinner, snack
      excludeCategories = [],
    } = body

    // بناء شروط الاستعلام
    const where: any = {
      isActive: true,
      isAvailable: true,
    }

    if (budget && budget > 0) {
      where.price = { lte: budget }
    }

    if (excludeCategories.length > 0) {
      where.category = { notIn: excludeCategories }
    }

    // فلترة حسب المزاج
    if (mood === 'spicy') {
      where.isSpicy = true
    } else if (mood === 'healthy') {
      where.isVegetarian = true
    } else if (mood === 'celebratory') {
      where.isChefSpecial = true
    }

    // فلترة حسب وجبة اليوم
    if (mealTime === 'breakfast') {
      where.category = { in: ['فطور', 'خبز', 'مشروبات', 'حلويات'] }
    } else if (mealTime === 'lunch' || mealTime === 'dinner') {
      where.category = { in: ['أطباق رئيسية', 'مشويات', 'حساء', 'مشروبات'] }
    }

    // جلب الأطباق
    let items = await db.menuItem.findMany({
      where,
      include: {
        reviews: {
          where: { isHidden: false },
          select: { rating: true },
        },
      },
      take: 50,
    })

    // إذا لم نجد نتائج بالفلتر، نجلب كل الأطباق
    if (items.length === 0) {
      items = await db.menuItem.findMany({
        where: {
          isActive: true,
          isAvailable: true,
        },
        include: {
          reviews: {
            where: { isHidden: false },
            select: { rating: true },
          },
        },
        take: 50,
      })
    }

    // حساب نقاط لكل طبق (scoring)
    const scored = items.map(item => {
      let score = 0
      const avgRating = item.reviews.length > 0
        ? item.reviews.reduce((s, r) => s + r.rating, 0) / item.reviews.length
        : 0

      // نقاط للتقييم
      score += avgRating * 20

      // نقاط للأكثر مبيعاً
      if (item.isBestSeller) score += 30

      // نقاط لاختيار الشيف
      if (item.isChefSpecial) score += 25

      // نقاط للطبق الجديد
      if (item.isNew) score += 15

      // نقاط حسب المزاج
      if (mood === 'spicy' && item.isSpicy) score += 40
      if (mood === 'healthy' && item.isVegetarian) score += 40
      if (mood === 'celebratory' && item.isChefSpecial) score += 30
      if (mood === 'light' && item.calories && item.calories < 500) score += 20
      if (mood === 'hungry' && item.calories && item.calories > 700) score += 20

      // نقاط حسب الطقس
      if (weather === 'hot') {
        if (item.category === 'مشروبات') score += 30
        if (item.category === 'حلويات') score += 15
      }
      if (weather === 'cold' || weather === 'rainy') {
        if (item.category === 'حساء') score += 40
        if (item.isSpicy) score += 20
      }

      // نقاط للخصومات
      if (item.discountPercent > 0) score += item.discountPercent

      // نقاط لوجبة اليوم
      if (mealTime === 'breakfast' && item.category === 'فطور') score += 50
      if ((mealTime === 'lunch' || mealTime === 'dinner') &&
          ['أطباق رئيسية', 'مشويات'].includes(item.category)) score += 30

      // نقاط للسعر (أقل سعر = نقاط أعلى للميزانية)
      if (budget && budget > 0) {
        const priceRatio = 1 - (item.price / budget)
        score += priceRatio * 20
      }

      return {
        ...item,
        score,
        avgRating: Math.round(avgRating * 10) / 10,
        totalReviews: item.reviews.length,
      }
    })

    // ترتيب حسب النقاط
    scored.sort((a, b) => b.score - a.score)

    // اختيار أفضل الأطباق
    const recommendations = scored.slice(0, 6).map(item => {
      const discountedPrice = item.discountPercent > 0
        ? Math.round(item.price * (1 - item.discountPercent / 100))
        : item.price
      return {
        id: item.id,
        name: item.name,
        nameEn: item.nameEn,
        category: item.category,
        price: item.price,
        discountedPrice,
        discountPercent: item.discountPercent,
        description: item.description,
        imageUrl: item.imageUrl,
        videoUrl: item.videoUrl,
        prepTime: item.prepTime,
        isVegetarian: item.isVegetarian,
        isSpicy: item.isSpicy,
        isNew: item.isNew,
        isChefSpecial: item.isChefSpecial,
        isBestSeller: item.isBestSeller,
        calories: item.calories,
        avgRating: item.avgRating,
        totalReviews: item.totalReviews,
        matchScore: Math.round(item.score),
      }
    })

    // اقتراح باقة لل一群 اشخاص
    let bundle = null
    if (peopleCount > 1 && recommendations.length > 0) {
      const mainDish = recommendations.find(r =>
        ['أطباق رئيسية', 'مشويات'].includes(r.category)
      )
      const drink = recommendations.find(r => r.category === 'مشروبات')
      const dessert = recommendations.find(r => r.category === 'حلويات')

      if (mainDish) {
        bundle = {
          name: `باقة ${peopleCount} أشخاص`,
          items: [
            { ...mainDish, quantity: peopleCount },
            ...(drink ? [{ ...drink, quantity: peopleCount }] : []),
            ...(dessert ? [{ ...dessert, quantity: Math.ceil(peopleCount / 2) }] : []),
          ],
          totalPrice: (mainDish.discountedPrice || mainDish.price) * peopleCount +
            (drink ? (drink.discountedPrice || drink.price) * peopleCount : 0) +
            (dessert ? (dessert.discountedPrice || dessert.price) * Math.ceil(peopleCount / 2) : 0),
          savings: 0,
        }
        bundle.savings = bundle.items.reduce((s, i) =>
          s + ((i.price - (i.discountedPrice || i.price)) * i.quantity), 0
        )
      }
    }

    return NextResponse.json({
      recommendations,
      bundle,
      criteria: { mood, peopleCount, budget, weather, mealTime },
      message: getRecommendationMessage(mood, weather, mealTime),
    })
  } catch (error) {
    console.error('AI suggest error:', error)
    return NextResponse.json({ error: 'فشل في توليد الاقتراحات' }, { status: 500 })
  }
}

function getRecommendationMessage(mood: string, weather: string, mealTime: string): string {
  if (weather === 'hot') return 'يوم حار! ننصح بالمشروبات الباردة والأطباق الخفيفة 🥤'
  if (weather === 'rainy' || weather === 'cold') return 'يوم بارد! ننصح بالحساء الساخن والمشاوي 🍲'
  if (mood === 'celebratory') return 'مناسبة خاصة! اخترنا لك أطباق الشيف المميزة 🎉'
  if (mood === 'healthy') return 'خيارات صحية ولذيذة بانتظارك 🥗'
  if (mood === 'spicy') return 'لعشاق الحار! هذه أطباقنا الأكثر حراوة 🌶️'
  if (mealTime === 'breakfast') return 'صباح الخير! إليك أفضل أطباق الفطور 🌅'
  return 'اخترنا لك أفضل أطباقنا بناءً على ذوقك ⭐'
}
