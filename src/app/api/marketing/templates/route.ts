import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// استخراج أسماء المتغيرات من نص القالب
// المتغيرات المدعومة: {name}, {phone}, {points}, {lastOrder}, {tier}
function extractVariables(template: string): string[] {
  const matches = template.match(/\{(\w+)\}/g) || []
  // إزالة الأقواس وإزالة التكرار
  return Array.from(new Set(matches.map(m => m.slice(1, -1))))
}

// قوالب افتراضية تُنشأ عند أول استدعاء
const DEFAULT_TEMPLATES = [
  {
    name: 'عرض خاص',
    category: 'promotion',
    message: 'عزيزي {name}، نقدم لك عرضاً خاصاً هذا الأسبوع! خصم 15% على جميع الطلبات. نقاطك الحالية: {points}. مطعم التكية',
  },
  {
    name: 'تهنئة عيد',
    category: 'greeting',
    message: '{name}، كل عام وأنتم بخير! بمناسبة العيد، ندعوك لتجربة أطباقنا المميزة. نقاطك: {points}. مطعم التكية',
  },
  {
    name: 'استبيان رضا',
    category: 'survey',
    message: 'مرحباً {name}، نسعد بتقييمك لخدماتنا. كيف كانت تجربتك الأخيرة معنا؟ رد بكلمة (ممتاز/جيد/سيء). مطعم التكية',
  },
  {
    name: 'تذكير بمحفظتك',
    category: 'reminder',
    message: 'مرحباً {name}، رصيد محفظتك في مطعم التكية. نقاطك: {points}. إجمالي إنفاقك: {lastOrder} ج.س. شكراً لولائك!',
  },
  {
    name: 'ترقية للفئة الذهبية',
    category: 'promotion',
    message: 'مبرك {name}! تم ترقيتك للفئة الذهبية. استمتع بمزايا حصرية وخصومات إضافية. مطعم التكية',
  },
  {
    name: 'طبق جديد',
    category: 'promotion',
    message: '{name}، جرب طبقنا الجديد! اطلبه الآن واستمتع بتجربة طعام فريدة. نقاطك: {points}. مطعم التكية',
  },
]

// إنشاء القوالب الافتراضية إذا لم تكن موجودة
async function ensureDefaultTemplates() {
  const count = await db.marketingTemplate.count()
  if (count > 0) return

  await db.marketingTemplate.createMany({
    data: DEFAULT_TEMPLATES.map(t => ({
      ...t,
      variables: JSON.stringify(extractVariables(t.message)),
    })),
  })
}

// GET /api/marketing/templates - عرض قوالب الرسائل
// فلترة: ?category=xxx&active=true
// الصلاحيات: GET للمدير والمشرف
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    // ضمان وجود القوالب الافتراضية
    await ensureDefaultTemplates()

    const { searchParams } = new URL(req.url)
    const category = searchParams.get('category')
    const activeOnly = searchParams.get('active') === 'true'

    const where: any = {}
    if (category) where.category = category
    if (activeOnly) where.isActive = true

    const templates = await db.marketingTemplate.findMany({
      where,
      orderBy: { category: 'asc' },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    })

    // تحويل variables من JSON string إلى array
    const templatesParsed = templates.map(t => {
      let variables: string[] = []
      if (t.variables) {
        try { variables = JSON.parse(t.variables) } catch { variables = [] }
      }
      return { ...t, variables }
    })

    // إحصائيات
    const allTemplates = await db.marketingTemplate.findMany()
    const stats = {
      total: allTemplates.length,
      active: allTemplates.filter(t => t.isActive).length,
      byCategory: DEFAULT_TEMPLATES.reduce((acc, t) => {
        const cat = t.category
        acc[cat] = allTemplates.filter(x => x.category === cat).length
        return acc
      }, {} as Record<string, number>),
    }

    return NextResponse.json({
      templates: templatesParsed,
      total: templatesParsed.length,
      stats,
      availableVariables: ['name', 'phone', 'points', 'lastOrder', 'tier'],
    })
  } catch (error) {
    console.error('Marketing Templates GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/marketing/templates - إنشاء قالب جديد
// body: { name, message, category, isActive? }
// الصلاحيات: POST للمدير والمشرف
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { name, message, category = 'promotion', isActive = true } = body

    if (!name || !message) {
      return NextResponse.json({ error: 'الاسم والنص مطلوبان' }, { status: 400 })
    }

    const validCategories = ['promotion', 'greeting', 'survey', 'reminder', 'other']
    if (!validCategories.includes(category)) {
      return NextResponse.json({ error: 'الفئة غير صالحة' }, { status: 400 })
    }

    const variables = JSON.stringify(extractVariables(message))

    const template = await db.marketingTemplate.create({
      data: {
        name: name.trim(),
        message: message.trim(),
        category,
        variables,
        isActive: Boolean(isActive),
        createdById: user.id,
      },
    })

    await logAudit({
      req,
      user,
      action: 'marketing_template_create',
      entityType: 'marketing_template',
      entityId: template.id,
      description: `إنشاء قالب تسويقي: ${name} (${category})`,
    })

    return NextResponse.json({
      success: true,
      template: {
        ...template,
        variables: extractVariables(message),
      },
    })
  } catch (error) {
    console.error('Marketing Templates POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/marketing/templates - تعديل قالب
// body: { id, name?, message?, category?, isActive? }
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { id, name, message, category, isActive } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف القالب مطلوب' }, { status: 400 })
    }

    const existing = await db.marketingTemplate.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'القالب غير موجود' }, { status: 404 })
    }

    const updateData: any = {}
    if (name) updateData.name = name.trim()
    if (message) {
      updateData.message = message.trim()
      updateData.variables = JSON.stringify(extractVariables(message))
    }
    if (category) {
      const validCategories = ['promotion', 'greeting', 'survey', 'reminder', 'other']
      if (!validCategories.includes(category)) {
        return NextResponse.json({ error: 'الفئة غير صالحة' }, { status: 400 })
      }
      updateData.category = category
    }
    if (typeof isActive === 'boolean') updateData.isActive = isActive

    const updated = await db.marketingTemplate.update({
      where: { id },
      data: updateData,
    })

    await logAudit({
      req,
      user,
      action: 'marketing_template_update',
      entityType: 'marketing_template',
      entityId: id,
      description: `تعديل قالب تسويقي: ${updated.name}`,
    })

    return NextResponse.json({ success: true, template: updated })
  } catch (error) {
    console.error('Marketing Templates PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
