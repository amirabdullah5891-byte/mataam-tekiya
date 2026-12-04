import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// ============ تحليل المشاعر البسيط ============
// قاموس كلمات إيجابية وسلبية بدون مكتبات خارجية
const POSITIVE_WORDS = [
  'ممتاز', 'رائع', 'لذيذ', 'جميل', 'طيب', 'أحسن', 'احسن', 'جد', 'جدا', 'عظيم', 'مفيد',
  'زااين', 'فوق', 'تمام', 'مرتب', 'نظيف', 'احتراف', 'سريع', 'منظم', 'مميز', 'ودود',
  'كرم', ' سخاء', 'مبهر', 'مدهش', 'راقي', 'فخم', 'دافئ', 'لطيف', 'حلو', 'ممتازه', 'ممتازة',
]

const NEGATIVE_WORDS = [
  'سيء', 'سئ', 'سيئ', 'رديء', 'بطيء', 'بارد', 'مالح', 'حامض', 'غير', 'ما', 'لا', 'مش',
  'زر', 'مكسور', 'متسخ', 'وسخ', 'قذر', 'سيئه', 'سيئة', 'بطيئة', 'بطيئه', 'غالي', 'غاليات',
  'تأخر', 'متأخر', 'نكد', 'محبط', 'كارثة', 'فاشل', 'فشل', 'يأس', 'خام', 'ني', 'نيء', 'نيء',
  'مستحيل', 'كريه', 'مرفوض', 'زفت', 'تافه',
]

// تحليل المشاعر بناءً على نص التعليق
// النتيجة: -1 (سلبي جداً) إلى 1 (إيجابي جداً)
function analyzeSentiment(text: string): { score: number; label: string } {
  if (!text || text.trim().length === 0) {
    return { score: 0, label: 'neutral' }
  }

  const normalized = text.toLowerCase().trim()
  // تطبيع الهمزات والياءات
  const clean = normalized
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْ]/g, '')

  let positiveCount = 0
  let negativeCount = 0

  for (const word of POSITIVE_WORDS) {
    const w = word.replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    // مطابقة الكلمة ككلمة كاملة (مع حدود)
    const regex = new RegExp(`(^|\\s|\\.|،|!|\\?)${escapeRegex(w)}(\\s|\\.|،|!|\\?|$)`, 'g')
    const matches = clean.match(regex)
    if (matches) positiveCount += matches.length
  }

  for (const word of NEGATIVE_WORDS) {
    const w = word.replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    const regex = new RegExp(`(^|\\s|\\.|،|!|\\?)${escapeRegex(w)}(\\s|\\.|،|!|\\?|$)`, 'g')
    const matches = clean.match(regex)
    if (matches) negativeCount += matches.length
  }

  // حساب النتيجة: موجب - سالب، ثم تطبيع بين -1 و 1
  const total = positiveCount + negativeCount
  let score = 0
  if (total > 0) {
    score = (positiveCount - negativeCount) / total
  }

  // تصنيف النتيجة
  let label: string
  if (score > 0.2) label = 'positive'
  else if (score < -0.2) label = 'negative'
  else label = 'neutral'

  return { score: Math.round(score * 100) / 100, label }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// GET /api/reviews/with-responses - جلب التقييمات مع ردود المطبخ
// فلترة: ?menuItemId=xxx&sentiment=positive&responded=true
// الصلاحيات: GET للمستخدمين المسجلين (غير الكاشير)
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role === 'cashier') return forbiddenResponse()

  const { searchParams } = new URL(req.url)
  const menuItemId = searchParams.get('menuItemId')
  const sentiment = searchParams.get('sentiment')
  const responded = searchParams.get('responded') // true/false
  const limit = Math.min(Number(searchParams.get('limit') || '100'), 500)

  try {
    const where: any = {}
    if (menuItemId) where.menuItemId = menuItemId
    if (sentiment && ['positive', 'negative', 'neutral'].includes(sentiment)) {
      where.sentimentLabel = sentiment
    }
    if (responded === 'true') {
      where.staffResponse = { not: null }
    } else if (responded === 'false') {
      where.staffResponse = null
    }

    const reviews = await db.review.findMany({
      where,
      include: {
        menuItem: { select: { id: true, name: true, category: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    // تحليل التقييمات التي لا تحمل تحليل مشاعر بعد
    const reviewsWithSentiment = reviews.map(r => {
      let sentimentScore = r.sentimentScore
      let sentimentLabel = r.sentimentLabel
      // إذا لم يكن موجوداً، احسبه الآن
      if (sentimentScore === null && r.comment) {
        const result = analyzeSentiment(r.comment)
        sentimentScore = result.score
        sentimentLabel = result.label
      }
      // تحويل images من JSON string إلى array
      let images: string[] = []
      if (r.images) {
        try {
          images = JSON.parse(r.images)
        } catch {
          images = []
        }
      }
      return {
        ...r,
        sentimentScore,
        sentimentLabel,
        images,
      }
    })

    // إحصائيات المشاعر
    const sentimentStats = {
      positive: reviewsWithSentiment.filter(r => r.sentimentLabel === 'positive').length,
      neutral: reviewsWithSentiment.filter(r => r.sentimentLabel === 'neutral').length,
      negative: reviewsWithSentiment.filter(r => r.sentimentLabel === 'negative').length,
      responded: reviewsWithSentiment.filter(r => !!r.staffResponse).length,
      pendingResponse: reviewsWithSentiment.filter(r => !r.staffResponse).length,
      avgScore: reviewsWithSentiment.length > 0
        ? Math.round((reviewsWithSentiment.reduce((s, r) => s + (r.sentimentScore || 0), 0) / reviewsWithSentiment.length) * 100) / 100
        : 0,
    }

    return NextResponse.json({
      reviews: reviewsWithSentiment,
      stats: sentimentStats,
      total: reviewsWithSentiment.length,
    })
  } catch (error) {
    console.error('Reviews with responses GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/reviews/with-responses - إضافة رد من المطبخ على تقييم + تحليل المشاعر
// body:
//   { reviewId, action: 'respond', response: '...' } - إضافة رد
//   { reviewId, action: 'analyze' } - تحليل مشاعر فقط
//   { text: '...', action: 'analyze_text' } - تحليل نص فقط بدون حفظ
// الصلاحيات: POST للمدير والمشرف وغرفة المناولة
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role === 'cashier') return forbiddenResponse()

  try {
    const body = await req.json()
    const { reviewId, action, response, text } = body

    // ===== تحليل نص فقط (بدون حفظ) =====
    if (action === 'analyze_text' && text) {
      const result = analyzeSentiment(text)
      return NextResponse.json({
        success: true,
        analyzed: true,
        sentimentScore: result.score,
        sentimentLabel: result.label,
        text,
      })
    }

    if (!reviewId) {
      return NextResponse.json({ error: 'معرف التقييم مطلوب' }, { status: 400 })
    }

    // ===== تحليل مشاعر تقييم موجود =====
    if (action === 'analyze') {
      const existing = await db.review.findUnique({ where: { id: reviewId } })
      if (!existing) {
        return NextResponse.json({ error: 'التقييم غير موجود' }, { status: 404 })
      }
      const result = analyzeSentiment(existing.comment || '')
      const updated = await db.review.update({
        where: { id: reviewId },
        data: {
          sentimentScore: result.score,
          sentimentLabel: result.label,
        },
      })

      await logAudit({
        req,
        user,
        action: 'review_analyze',
        entityType: 'review',
        entityId: reviewId,
        description: `تحليل مشاعر تقييم - النتيجة: ${result.label} (${result.score})`,
        metadata: { score: result.score, label: result.label },
      })

      return NextResponse.json({
        success: true,
        review: updated,
        sentimentScore: result.score,
        sentimentLabel: result.label,
      })
    }

    // ===== إضافة رد من المطبخ =====
    if (action === 'respond') {
      if (!response || response.trim().length === 0) {
        return NextResponse.json({ error: 'نص الرد مطلوب' }, { status: 400 })
      }

      const existing = await db.review.findUnique({ where: { id: reviewId } })
      if (!existing) {
        return NextResponse.json({ error: 'التقييم غير موجود' }, { status: 404 })
      }

      // أثناء الرد، نحلل المشاعر تلقائياً إن لم تكن موجودة
      let sentimentScore = existing.sentimentScore
      let sentimentLabel = existing.sentimentLabel
      if (sentimentScore === null && existing.comment) {
        const result = analyzeSentiment(existing.comment)
        sentimentScore = result.score
        sentimentLabel = result.label
      }

      const updated = await db.review.update({
        where: { id: reviewId },
        data: {
          staffResponse: response.trim(),
          staffResponseById: user.id,
          staffRespondedAt: new Date(),
          sentimentScore,
          sentimentLabel,
        },
      })

      await logAudit({
        req,
        user,
        action: 'review_respond',
        entityType: 'review',
        entityId: reviewId,
        description: `رد على تقييم ${existing.menuItemId ? 'للطبق' : ''} - المشاعر: ${sentimentLabel || 'محايد'}`,
        metadata: { response: response.trim().slice(0, 200) },
      })

      return NextResponse.json({
        success: true,
        review: updated,
      })
    }

    return NextResponse.json({ error: 'إجراء غير صالح' }, { status: 400 })
  } catch (error) {
    console.error('Reviews with responses POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
