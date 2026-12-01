import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { checkRateLimit, rateLimitResponse, getRateLimitIdentifier } from '@/lib/rate-limit'

// GET /api/public/recommendations - توصيات الأطباق للزبون
// يعتمد على: الطلبات السابقة، الأكثر مبيعاً، تقييمات الزبائن
export async function GET(request: Request) {
  const identifier = getRateLimitIdentifier(request, 'recommendations')
  const limit = checkRateLimit(identifier, 30, 60 * 1000)
  if (!limit.allowed) return rateLimitResponse(limit.resetTime)

  try {
    const { searchParams } = new URL(request.url)
    const customerPhone = searchParams.get('phone')

    // 1. إذا كان الزبون مسجلاً، نوصي بناءً على طلباته السابقة
    let personalizedItems: any[] = []
    if (customerPhone) {
      const customer = await db.customer.findUnique({
        where: { phone: customerPhone },
        include: {
          orders: {
            where: { status: 'completed' },
            include: { items: { select: { menuItemId: true, name: true } } },
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      })

      if (customer && customer.orders.length > 0) {
        // استخراج معرفات الأطباق المطلوبة سابقاً
        const orderedItemIds = new Set<string>()
        const orderedCategories: Record<string, number> = {}

        customer.orders.forEach(order => {
          order.items.forEach(item => {
            if (item.menuItemId) {
              orderedItemIds.add(item.menuItemId)
              // تحليل الفئات المفضلة
            }
          })
        })

        // اقتراح أطباق مشابهة من نفس الفئات
        if (orderedItemIds.size > 0) {
          const orderedItems = await db.menuItem.findMany({
            where: { id: { in: Array.from(orderedItemIds) } },
            select: { category: true },
          })
          orderedItems.forEach(item => {
            orderedCategories[item.category] = (orderedCategories[item.category] || 0) + 1
          })

          const favoriteCategories = Object.keys(orderedCategories)
            .sort((a, b) => orderedCategories[b] - orderedCategories[a])
            .slice(0, 3)

          if (favoriteCategories.length > 0) {
            personalizedItems = await db.menuItem.findMany({
              where: {
                isActive: true,
                isAvailable: true,
                category: { in: favoriteCategories },
                id: { notIn: Array.from(orderedItemIds) }, // استثناء ما طلبه بالفعل
              },
              take: 5,
              orderBy: { price: 'asc' },
              include: {
                reviews: {
                  where: { isHidden: false },
                  select: { rating: true },
                },
              },
            })
          }
        }
      }
    }

    // 2. الأكثر مبيعاً (Best Sellers) - بناءً على عدد مرات الطلب
    const bestSellers = await db.customerOrderItem.groupBy({
      by: ['menuItemId'],
      _count: { menuItemId: true },
      where: {
        order: { status: 'completed' },
        menuItem: { isActive: true, isAvailable: true },
      },
      orderBy: { _count: { menuItemId: 'desc' } },
      take: 6,
    })

    const bestSellerIds = bestSellers.map(b => b.menuItemId).filter(Boolean) as string[]
    const bestSellerItems = bestSellerIds.length > 0
      ? await db.menuItem.findMany({
          where: { id: { in: bestSellerIds } },
          include: {
            reviews: {
              where: { isHidden: false },
              select: { rating: true },
            },
          },
        })
      : []

    // 3. الأعلى تقييماً
    const topRated = await db.menuItem.findMany({
      where: {
        isActive: true,
        isAvailable: true,
        isBestSeller: false,
      },
      include: {
        reviews: {
          where: { isHidden: false },
          select: { rating: true },
        },
      },
      take: 20,
    })

    const topRatedWithScore = topRated.map(item => {
      const avg = item.reviews.length > 0
        ? item.reviews.reduce((s, r) => s + r.rating, 0) / item.reviews.length
        : 0
      return { ...item, avgRating: avg, reviewCount: item.reviews.length }
    }).filter(item => item.reviewCount >= 1)
      .sort((a, b) => b.avgRating - a.avgRating)
      .slice(0, 6)

    // 4. اختيارات الشيف
    const chefSpecials = await db.menuItem.findMany({
      where: {
        isActive: true,
        isAvailable: true,
        isChefSpecial: true,
      },
      take: 4,
      include: {
        reviews: {
          where: { isHidden: false },
          select: { rating: true },
        },
      },
    })

    // 5. أطباق جديدة
    const newDishes = await db.menuItem.findMany({
      where: {
        isActive: true,
        isAvailable: true,
        isNew: true,
      },
      take: 4,
      orderBy: { createdAt: 'desc' },
      include: {
        reviews: {
          where: { isHidden: false },
          select: { rating: true },
        },
      },
    })

    // دالة مساعدة لتنسيق البيانات
    const formatItem = (item: any) => {
      const avgRating = item.reviews.length > 0
        ? item.reviews.reduce((s: number, r: any) => s + r.rating, 0) / item.reviews.length
        : 0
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
        avgRating: Math.round(avgRating * 10) / 10,
        totalReviews: item.reviews.length,
      }
    }

    return NextResponse.json({
      personalized: personalizedItems.map(formatItem),
      bestSellers: bestSellerItems.map(formatItem),
      topRated: topRatedWithScore.map(item => formatItem(item)),
      chefSpecials: chefSpecials.map(formatItem),
      newDishes: newDishes.map(formatItem),
    })
  } catch (error) {
    console.error('Recommendations error:', error)
    return NextResponse.json({ error: 'فشل في جلب التوصيات' }, { status: 500 })
  }
}
