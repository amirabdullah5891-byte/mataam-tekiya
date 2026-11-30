// نظام إرسال SMS - يدعم Twilio و BrqSMS والمحاكاة
// يُستخدم في /api/sms/send و /api/sms/test
import { db } from './db'

export type SmsSettings = {
  provider: string // none, twilio, brqsms
  enabled: boolean
  apiKey: string
  senderId: string
  // إعدادات Twilio الإضافية (تُخزن في sms_api_key بصيغة SID:TOKEN)
  twilioAccountSid?: string
  twilioAuthToken?: string
}

// قراءة إعدادات SMS من جدول SystemSetting
export async function getSmsSettings(): Promise<SmsSettings> {
  const keys = ['sms_provider', 'sms_enabled', 'sms_api_key', 'sms_sender_id']
  const settings = await db.systemSetting.findMany({
    where: { key: { in: keys } },
  })

  const map = new Map(settings.map((s) => [s.key, s.value]))

  const provider = map.get('sms_provider') || 'none'
  const enabledStr = map.get('sms_enabled') || 'false'
  const enabled = enabledStr === 'true' || enabledStr === '1'
  const apiKey = map.get('sms_api_key') || ''
  const senderId = map.get('sms_sender_id') || ''

  let twilioAccountSid: string | undefined
  let twilioAuthToken: string | undefined

  // لمزود Twilio، نتوقع أن يكون apiKey بصيغة "SID:TOKEN"
  if (provider === 'twilio' && apiKey.includes(':')) {
    const [sid, token] = apiKey.split(':')
    twilioAccountSid = sid
    twilioAuthToken = token
  }

  return {
    provider,
    enabled,
    apiKey,
    senderId,
    twilioAccountSid,
    twilioAuthToken,
  }
}

export type SmsSendResult = {
  success: boolean
  status: string // pending, sent, failed, simulated, delivered
  provider: string
  messageId?: string
  cost?: number
  error?: string
}

// إرسال SMS عبر Twilio REST API
async function sendViaTwilio(
  to: string,
  message: string,
  settings: SmsSettings
): Promise<SmsSendResult> {
  try {
    if (!settings.twilioAccountSid || !settings.twilioAuthToken) {
      return {
        success: false,
        status: 'failed',
        provider: 'twilio',
        error: 'إعدادات Twilio غير مكتملة (api_key يجب أن تكون بصيغة SID:TOKEN)',
      }
    }
    if (!settings.senderId) {
      return {
        success: false,
        status: 'failed',
        provider: 'twilio',
        error: 'معرف المرسل (sms_sender_id) مطلوب لـ Twilio',
      }
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${settings.twilioAccountSid}/Messages.json`
    const auth = Buffer.from(
      `${settings.twilioAccountSid}:${settings.twilioAuthToken}`
    ).toString('base64')

    const body = new URLSearchParams({
      From: settings.senderId,
      To: to,
      Body: message,
    })

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    })

    const data = await res.json()

    if (!res.ok) {
      return {
        success: false,
        status: 'failed',
        provider: 'twilio',
        error: data?.message || `HTTP ${res.status}`,
      }
    }

    return {
      success: true,
      status: 'sent',
      provider: 'twilio',
      messageId: data?.sid,
      cost: data?.price ? parseFloat(data.price) : undefined,
    }
  } catch (err: any) {
    return {
      success: false,
      status: 'failed',
      provider: 'twilio',
      error: err?.message || 'خطأ غير معروف',
    }
  }
}

// إرسال SMS عبر BrqSMS API
async function sendViaBrqSms(
  to: string,
  message: string,
  settings: SmsSettings
): Promise<SmsSendResult> {
  try {
    if (!settings.apiKey) {
      return {
        success: false,
        status: 'failed',
        provider: 'brqsms',
        error: 'مفتاح API (sms_api_key) مطلوب لـ BrqSMS',
      }
    }

    // BrqSMS API - الـ endpoint والحقول قابلة للتعديل حسب التوثيق الرسمي
    const res = await fetch('https://brqsms.com/api/sms/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        sender: settings.senderId || 'TEKIYA',
        to,
        message,
      }),
    })

    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      return {
        success: false,
        status: 'failed',
        provider: 'brqsms',
        error: data?.message || data?.error || `HTTP ${res.status}`,
      }
    }

    return {
      success: true,
      status: 'sent',
      provider: 'brqsms',
      messageId: data?.id || data?.messageId,
      cost: data?.cost ? parseFloat(data.cost) : undefined,
    }
  } catch (err: any) {
    return {
      success: false,
      status: 'failed',
      provider: 'brqsms',
      error: err?.message || 'خطأ غير معروف',
    }
  }
}

// المحاكاة - لا يُرسل رسالة فعلية بل يُرجع نجاحاً
function simulateSend(provider: string): SmsSendResult {
  return {
    success: true,
    status: 'simulated',
    provider,
    messageId: `SIM-${Date.now()}`,
    cost: 0,
  }
}

// الدالة الرئيسية لإرسال SMS
// - إن لم يكن SMS مفعّل (sms_enabled=false) أو المزود "none": محاكاة فقط
// - إن كان مفعّل بمزود حقيقي: استدعاء المزود المناسب
export async function sendSms(
  to: string,
  message: string,
  settings?: SmsSettings
): Promise<SmsSendResult> {
  const smsSettings = settings || (await getSmsSettings())

  // حالة المحاكاة: SMS غير مفعّل أو المزود "none"
  if (!smsSettings.enabled || smsSettings.provider === 'none') {
    return simulateSend(smsSettings.provider || 'none')
  }

  // استدعاء المزود المناسب
  switch (smsSettings.provider) {
    case 'twilio':
      return sendViaTwilio(to, message, smsSettings)
    case 'brqsms':
      return sendViaBrqSms(to, message, smsSettings)
    default:
      // مزود غير معروف -> محاكاة
      return simulateSend(smsSettings.provider)
  }
}
