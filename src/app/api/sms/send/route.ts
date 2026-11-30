import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'
import { sendSms, getSmsSettings } from '@/lib/sms'

// الصلاحيات: POST للمدير/الكاشير، GET للجميع
function canSendSms(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager' || user.role === 'cashier')
}

// GET /api/sms/send?id=xxx - حالة رسالة محددة
// GET /api/sms/send?to=xxx - سجل رسائل لرقم محدد
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  const to = searchParams.get('to')
  const limit = Number(searchParams.get('limit') || '50')

  try {
    // رسالة محددة
    if (id) {
      const log = await db.smsLog.findUnique({ where: { id } })
      if (!log) {
        return NextResponse.json({ error: 'الرسالة غير موجودة' }, { status: 404 })
      }
      return NextResponse.json({ smsLog: log })
    }

    // سجل رسائل لرقم محدد
    if (to) {
      const logs = await db.smsLog.findMany({
        where: { to },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })
      return NextResponse.json({ smsLogs: logs, total: logs.length })
    }

    // كل الرسائل (للمدير فقط)
    if (user.role !== 'admin' && user.role !== 'manager') {
      return forbiddenResponse()
    }

    const logs = await db.smsLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    })

    return NextResponse.json({ smsLogs: logs, total: logs.length })
  } catch (error) {
    console.error('SMS GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/sms/send - إرسال رسالة SMS
// الحقول: to, message, type, reference
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!canSendSms(user)) return forbiddenResponse()

  try {
    const body = await req.json()
    const { to, message, type = 'general', reference } = body

    // التحقق من البيانات الأساسية
    if (!to || !message) {
      return NextResponse.json(
        { error: 'رقم الهاتف (to) ونص الرسالة (message) مطلوبان' },
        { status: 400 }
      )
    }

    const toPhone = String(to).trim()
    const messageText = String(message).trim()

    if (toPhone.length < 6) {
      return NextResponse.json({ error: 'رقم الهاتف غير صالح' }, { status: 400 })
    }
    if (messageText.length === 0) {
      return NextResponse.json({ error: 'نص الرسالة فارغ' }, { status: 400 })
    }

    // قراءة الإعدادات
    const settings = await getSmsSettings()

    // إرسال الرسالة (المحاكاة تلقائية إن لم يكن مفعّلاً)
    const result = await sendSms(toPhone, messageText, settings)

    // تسجيل النتيجة في SmsLog
    const smsLog = await db.smsLog.create({
      data: {
        to: toPhone,
        message: messageText,
        type: String(type),
        reference: reference?.trim() || null,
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
      action: 'sms_send',
      entityType: 'sms_log',
      entityId: smsLog.id,
      description: `إرسال SMS إلى ${toPhone} (${result.status}) - ${result.provider}`,
      metadata: {
        to: toPhone,
        type,
        status: result.status,
        provider: result.provider,
        simulated: result.status === 'simulated',
        error: result.error || null,
      },
      status: result.success ? 'success' : 'failed',
    })

    // النتيجة النهائية
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'فشل إرسال الرسالة',
          smsLog,
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      simulated: result.status === 'simulated',
      status: result.status,
      provider: result.provider,
      messageId: result.messageId,
      smsLog,
    })
  } catch (error) {
    console.error('SMS POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
