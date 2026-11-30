import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'
import { sendSms, getSmsSettings } from '@/lib/sms'

// الصلاحيات: للمدير فقط
function isAdmin(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager')
}

// POST /api/sms/test - اختبار إرسال رسالة لرقم محدد للتأكد من عمل الإعدادات
// الحقول: to (رقم الهاتف للاختبار)
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const body = await req.json().catch(() => ({}))
    const { to } = body

    if (!to) {
      return NextResponse.json(
        { error: 'رقم الهاتف (to) مطلوب للاختبار' },
        { status: 400 }
      )
    }

    const toPhone = String(to).trim()
    if (toPhone.length < 6) {
      return NextResponse.json({ error: 'رقم الهاتف غير صالح' }, { status: 400 })
    }

    // قراءة الإعدادات الحالية
    const settings = await getSmsSettings()

    // نص رسالة الاختبار
    const testMessage = `رسالة اختبار من ${settings.provider === 'none' ? 'نظام المحاكاة' : settings.provider} - مطعم التكية. الوقت: ${new Date().toISOString()}`

    // إرسال الرسالة
    const result = await sendSms(toPhone, testMessage, settings)

    // تسجيل في SmsLog
    const smsLog = await db.smsLog.create({
      data: {
        to: toPhone,
        message: testMessage,
        type: 'test',
        reference: 'SMS_TEST',
        status: result.status,
        provider: result.provider,
        messageId: result.messageId || null,
        cost: result.cost ?? null,
        error: result.error || null,
        sentAt: result.success ? new Date() : null,
      },
    })

    // تسجيل في سجل الأحداث
    await logAudit({
      req,
      user,
      action: 'sms_test',
      entityType: 'sms_log',
      entityId: smsLog.id,
      description: `اختبار SMS إلى ${toPhone} - المزود: ${settings.provider} - الحالة: ${result.status}`,
      metadata: {
        to: toPhone,
        provider: settings.provider,
        enabled: settings.enabled,
        status: result.status,
        simulated: result.status === 'simulated',
        error: result.error || null,
      },
      status: result.success ? 'success' : 'failed',
    })

    // إعداد تقرير الحالة
    const diagnostic = {
      provider: settings.provider,
      enabled: settings.enabled,
      hasApiKey: !!settings.apiKey,
      hasSenderId: !!settings.senderId,
      result: {
        success: result.success,
        status: result.status,
        simulated: result.status === 'simulated',
        error: result.error || null,
        messageId: result.messageId || null,
      },
      recommendations: [] as string[],
    }

    // توصيات بناءً على الإعدادات
    if (settings.provider === 'none') {
      diagnostic.recommendations.push(
        'المزود الحالي هو "none" (محاكاة). لتفعيل الإرسال الفعلي، اضبط sms_provider على twilio أو brqsms من الإعدادات.'
      )
    }
    if (!settings.enabled && settings.provider !== 'none') {
      diagnostic.recommendations.push(
        `المزود ${settings.provider} مضبوط لكن SMS غير مفعّل (sms_enabled=false). فعّله من الإعدادات.`
      )
    }
    if (settings.provider === 'twilio' && !settings.apiKey.includes(':')) {
      diagnostic.recommendations.push(
        'لـ Twilio، يجب أن يكون sms_api_key بصيغة "ACCOUNT_SID:AUTH_TOKEN".'
      )
    }
    if (settings.provider !== 'none' && !settings.senderId) {
      diagnostic.recommendations.push(
        'معرف المرسل (sms_sender_id) غير مضبوط. أضفه من الإعدادات.'
      )
    }
    if (settings.provider === 'none' && diagnostic.recommendations.length === 0) {
      diagnostic.recommendations.push(
        'النظام يعمل في وضع المحاكاة بشكل صحيح — الرسائل تُسجّل بدون إرسال فعلي.'
      )
    }

    return NextResponse.json({
      success: result.success,
      diagnostic,
      smsLog,
    })
  } catch (error) {
    console.error('SMS Test Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
