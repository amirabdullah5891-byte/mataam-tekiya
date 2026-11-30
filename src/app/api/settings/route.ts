import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// الأدوار المسموح لها بالكتابة (مدير فقط)
function isAdmin(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager')
}

// الإعدادات الافتراضية المقترحة للنظام
const DEFAULT_SETTINGS: Array<{
  key: string
  value: string
  category: string
  description: string
}> = [
  { key: 'usd_to_ssp_rate', value: '600', category: 'currency', description: 'سعر صرف الدولار مقابل الجنيه السوداني' },
  { key: 'currency_code', value: 'SSP', category: 'currency', description: 'رمز العملة' },
  { key: 'currency_symbol', value: 'ج.س', category: 'currency', description: 'رمز العملة للعرض' },
  { key: 'sms_provider', value: 'none', category: 'sms', description: 'مزود SMS (twilio, brqsms, none)' },
  { key: 'sms_api_key', value: '', category: 'sms', description: 'مفتاح API لمزود SMS' },
  { key: 'sms_sender_id', value: '', category: 'sms', description: 'معرف المرسل' },
  { key: 'sms_enabled', value: 'false', category: 'sms', description: 'تفعيل SMS (true/false)' },
  { key: 'restaurant_name', value: 'مطعم التكية', category: 'general', description: 'اسم المطعم' },
]

// GET /api/settings - كل الإعدادات أو إعداد محدد (?key=currency_rate)
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const key = searchParams.get('key')
  const category = searchParams.get('category')

  try {
    // إعداد محدد
    if (key) {
      const setting = await db.systemSetting.findUnique({ where: { key } })
      if (!setting) {
        return NextResponse.json({ error: 'الإعداد غير موجود' }, { status: 404 })
      }
      return NextResponse.json({ setting })
    }

    // كل الإعدادات أو فلترة حسب الفئة
    const where: { category?: string } = {}
    if (category && category !== 'all') where.category = category

    const settings = await db.systemSetting.findMany({
      where,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    })

    return NextResponse.json({ settings, total: settings.length })
  } catch (error) {
    console.error('Settings GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/settings - تحديث إعداد أو إنشائه (key, value, category, description)
// POST ?action=seed - زرع الإعدادات الافتراضية
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action')

  try {
    // ===== زرع الإعدادات الافتراضية =====
    if (action === 'seed') {
      const existingKeys = await db.systemSetting.findMany({
        select: { key: true },
      })
      const existingSet = new Set(existingKeys.map((s) => s.key))
      const toCreate = DEFAULT_SETTINGS.filter((s) => !existingSet.has(s.key))

      if (toCreate.length === 0) {
        return NextResponse.json({
          success: true,
          message: 'جميع الإعدادات الافتراضية موجودة مسبقاً',
          created: 0,
        })
      }

      await db.systemSetting.createMany({
        data: toCreate.map((s) => ({
          key: s.key,
          value: s.value,
          category: s.category,
          description: s.description,
          updatedById: user.id,
        })),
      })

      await logAudit({
        req,
        user,
        action: 'settings_seed',
        entityType: 'system_setting',
        description: `زرع ${toCreate.length} إعداد افتراضي`,
        metadata: { count: toCreate.length, keys: toCreate.map((s) => s.key) },
      })

      return NextResponse.json({
        success: true,
        message: `تم زرع ${toCreate.length} إعداد افتراضي`,
        created: toCreate.length,
      })
    }

    // ===== تحديث/إنشاء إعداد =====
    const body = await req.json()
    const { key, value, category, description } = body

    if (!key || value === undefined) {
      return NextResponse.json(
        { error: 'المفتاح والقيمة مطلوبان' },
        { status: 400 }
      )
    }

    const existing = await db.systemSetting.findUnique({ where: { key } })

    let setting
    if (existing) {
      // تحديث
      setting = await db.systemSetting.update({
        where: { key },
        data: {
          value: String(value),
          category: category || existing.category,
          description: description !== undefined ? description : existing.description,
          updatedById: user.id,
        },
      })

      await logAudit({
        req,
        user,
        action: 'settings_update',
        entityType: 'system_setting',
        entityId: setting.id,
        description: `تحديث إعداد ${key}: ${existing.value} → ${value}`,
        metadata: {
          key,
          oldValue: existing.value,
          newValue: String(value),
        },
      })
    } else {
      // إنشاء جديد
      if (!category) {
        return NextResponse.json(
          { error: 'الفئة (category) مطلوبة عند إنشاء إعداد جديد' },
          { status: 400 }
        )
      }
      setting = await db.systemSetting.create({
        data: {
          key: String(key).trim(),
          value: String(value),
          category,
          description: description?.trim() || null,
          updatedById: user.id,
        },
      })

      await logAudit({
        req,
        user,
        action: 'settings_create',
        entityType: 'system_setting',
        entityId: setting.id,
        description: `إنشاء إعداد ${key} = ${value}`,
        metadata: { key, value: String(value), category },
      })
    }

    return NextResponse.json({ success: true, setting })
  } catch (error) {
    console.error('Settings POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
