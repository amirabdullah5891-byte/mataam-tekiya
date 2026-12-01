import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { RESTAURANT_INFO } from '@/lib/restaurant'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/menu - القائمة العامة للزبائن (بدون مصادقة)
// مع Rate Limiting: 60 طلب/دقيقة لكل IP
export async function GET(request: Request) {
  // فحص Rate Limit
  const identifier = getRateLimitIdentifier(request, 'menu')
  const limit = checkRateLimit(identifier, 60, 60 * 1000) // 60 طلب/دقيقة
  if (!limit.allowed) {
    return rateLimitResponse(limit.resetTime)
  }

  try {
    const items = await db.menuItem.findMany({
      where: {
        isActive: true,
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        reviews: {
          where: { isHidden: false },
          select: { rating: true },
        },
        customizations: {
          where: { isActive: true },
          orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
        },
      },
    })

    // حساب متوسط التقييم لكل طبق + السعر بعد الخصم
    const itemsWithRating = items.map(item => {
      const totalReviews = item.reviews.length
      const avgRating = totalReviews > 0
        ? item.reviews.reduce((s, r) => s + r.rating, 0) / totalReviews
        : 0
      // السعر بعد الخصم
      const discountedPrice = item.discountPercent > 0
        ? Math.round(item.price * (1 - item.discountPercent / 100))
        : item.price
      return {
        id: item.id,
        name: item.name,
        nameEn: item.nameEn,
        nameFr: item.nameFr,
        category: item.category,
        price: item.price,
        discountedPrice,
        discountPercent: item.discountPercent,
        description: item.description,
        descriptionEn: item.descriptionEn,
        descriptionFr: item.descriptionFr,
        imageUrl: item.imageUrl,
        videoUrl: item.videoUrl,
        prepTime: item.prepTime,
        isAvailable: item.isAvailable,
        // الشارات الذكية
        isVegetarian: item.isVegetarian,
        isSpicy: item.isSpicy,
        isGlutenFree: item.isGlutenFree,
        isNew: item.isNew,
        isChefSpecial: item.isChefSpecial,
        isBestSeller: item.isBestSeller,
        // المعلومات الغذائية
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fat: item.fat,
        ingredients: item.ingredients,
        story: item.story,
        // التقييم
        avgRating: Math.round(avgRating * 10) / 10,
        totalReviews,
        // التخصيصات
        customizations: item.customizations,
      }
    })

    // تجميع حسب الفئة
    const grouped: Record<string, typeof itemsWithRating> = {}
    for (const item of itemsWithRating) {
      if (!grouped[item.category]) grouped[item.category] = []
      grouped[item.category].push(item)
    }

    return NextResponse.json({
      restaurant: RESTAURANT_INFO,
      items: itemsWithRating,
      grouped,
      categories: Object.keys(grouped),
    })
  } catch (error) {
    console.error('Error fetching public menu:', error)
    return NextResponse.json({ error: 'فشل في جلب القائمة' }, { status: 500 })
  }
}
