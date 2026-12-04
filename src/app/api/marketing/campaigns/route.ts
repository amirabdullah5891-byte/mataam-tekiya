import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'
import { sendSms, getSmsSettings } from '@/lib/sms'

// ============ أدوات مساعدة ============

// استبدال المتغيرات في نص الرسالة
// {name}, {phone}, {points}, {lastOrder}, {tier}
function fillTemplate(
  template: string,
  vars: {
    name?: string | null
    phone?: string | null
    points?: number | null
    lastOrder?: number | null
    tier?: string | null
  }
): string {
  return template
    .replace(/\{name\}/g, vars.name || 'زبوننا الكريم')
    .replace(/\{phone\}/g, vars.phone || '')
    .replace(/\{points\}/g, String(vars.points || 0))
    .replace(/\{lastOrder\}/g, String(vars.lastOrder || 0))
    .replace(/\{tier\}/g, vars.tier || 'عادي')
}

// جلب المستلمين حسب الفئة المستهدفة
async function getTargetRecipients(
  targetGroup: string,
  targetPhones?: string | null
): Promise<Array<{ phone: string; name: string | null; loyaltyPoints: number; totalSpent: number; customerTier: string }>> {
  if (targetGroup === 'specific') {
    if (!targetPhones) return []
    let phones: string[] = []
    try {
      phones = JSON.parse(targetPhones)
    } catch {
      phones = []
    }
    if (!Array.isArray(phones) || phones.length === 0) return []

    const customers = await db.customer.findMany({
      where: { phone: { in: phones } },
      select: { phone: true, name: true, loyaltyPoints: true, totalSpent: true, customerTier: true },
    })
    // إضافة الزبائن غير المسجلين (لهم رقم هاتف فقط)
    const found = new Set(customers.map(c => c.phone))
    const notFound = phones.filter(p => !found.has(p))
    return [
      ...customers,
      ...notFound.map(p => ({ phone: p, name: null, loyaltyPoints: 0, totalSpent: 0, customerTier: 'regular' })),
    ]
  }

  // فلترة حسب الفئة
  let where: any = { isActive: true }
  if (targetGroup === 'gold') {
    where.customerTier = 'gold'
  } else if (targetGroup === 'silver') {
    where.customerTier = 'silver'
  } else if (targetGroup === 'regular') {
    where.customerTier = { in: ['regular', null] }
  }
  // 'all' بدون فلترة إضافية

  const customers = await db.customer.findMany({
    where,
    select: { phone: true, name: true, loyaltyPoints: true, totalSpent: true, customerTier: true },
  })
  return customers
}

// GET /api/marketing/campaigns - عرض الحملات التسويقية
// الصلاحيات: GET للمدير والمشرف
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const campaigns = await db.marketingCampaign.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json({ campaigns, total: campaigns.length })
  } catch (error) {
    console.error('Marketing Campaigns GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/marketing/campaigns - إنشاء حملة جديدة + إرسالها (اختياري)
// body: { title, message, targetGroup, targetPhones?, send?: boolean, scheduledAt? }
// الصلاحيات: POST للمدير والمشرف
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { title, message, targetGroup, targetPhones, send = false, scheduledAt } = body

    if (!title || !message) {
      return NextResponse.json({ error: 'العنوان والرسالة مطلوبان' }, { status: 400 })
    }

    const group = targetGroup || 'all'
    if (!['all', 'gold', 'silver', 'regular', 'specific'].includes(group)) {
      return NextResponse.json({ error: 'الفئة المستهدفة غير صالحة' }, { status: 400 })
    }

    // إذا الفئة specific، تحقق من وجود أرقام
    let targetPhonesStr: string | null = null
    if (group === 'specific') {
      if (!targetPhones || !Array.isArray(targetPhones) || targetPhones.length === 0) {
        return NextResponse.json({ error: 'أرقام الهواتف مطلوبة للفئة المحددة' }, { status: 400 })
      }
      targetPhonesStr = JSON.stringify(targetPhones)
    }

    // إنشاء الحملة بحالة draft أو sending
    const initialStatus = send ? 'sending' : 'draft'

    const campaign = await db.marketingCampaign.create({
      data: {
        title: title.trim(),
        message: message.trim(),
        targetGroup: group,
        targetPhones: targetPhonesStr,
        status: initialStatus,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        createdById: user.id,
      },
    })

    // إذا لم يُطلب الإرسال، توقف هنا
    if (!send) {
      await logAudit({
        req,
        user,
        action: 'campaign_create',
        entityType: 'marketing_campaign',
        entityId: campaign.id,
        description: `إنشاء حملة تسويقية: ${title} (مسودة)`,
      })

      return NextResponse.json({
        success: true,
        campaign,
        sent: false,
      })
    }

    // ===== الإرسال الفعلي =====
    const recipients = await getTargetRecipients(group, targetPhonesStr)
    if (recipients.length === 0) {
      await db.marketingCampaign.update({
        where: { id: campaign.id },
        data: { status: 'failed', totalRecipients: 0 },
      })
      return NextResponse.json({
        success: false,
        error: 'لا يوجد مستلمون مطابقون للفئة المحددة',
        campaign,
      }, { status: 400 })
    }

    const settings = await getSmsSettings()

    let totalSent = 0
    let totalFailed = 0
    const failedNumbers: string[] = []

    // إرسال لكل مستلم (استبدال المتغيرات لكل زبون)
    for (const recipient of recipients) {
      const personalizedMessage = fillTemplate(message, {
        name: recipient.name,
        phone: recipient.phone,
        points: recipient.loyaltyPoints,
        lastOrder: recipient.totalSpent,
        tier: recipient.customerTier,
      })

      try {
        const result = await sendSms(recipient.phone, personalizedMessage, settings)

        // تسجيل في SmsLog
        await db.smsLog.create({
          data: {
            to: recipient.phone,
            message: personalizedMessage,
            type: 'marketing',
            reference: campaign.id,
            status: result.status,
            provider: result.provider,
            messageId: result.messageId || null,
            cost: result.cost ?? null,
            error: result.error || null,
            sentAt: result.success ? new Date() : null,
          },
        })

        if (result.success) {
          totalSent++
        } else {
          totalFailed++
          failedNumbers.push(recipient.phone)
        }
      } catch (err) {
        totalFailed++
        failedNumbers.push(recipient.phone)
      }
    }

    // تحديث حالة الحملة
    const finalStatus = totalSent > 0 ? 'sent' : 'failed'
    const updatedCampaign = await db.marketingCampaign.update({
      where: { id: campaign.id },
      data: {
        status: finalStatus,
        totalSent,
        totalFailed,
        totalRecipients: recipients.length,
        sentAt: new Date(),
      },
    })

    await logAudit({
      req,
      user,
      action: 'campaign_send',
      entityType: 'marketing_campaign',
      entityId: campaign.id,
      description: `إرسال حملة: ${title} - ${totalSent} ناجح / ${totalFailed} فاشل من ${recipients.length}`,
      metadata: {
        totalSent,
        totalFailed,
        totalRecipients: recipients.length,
        targetGroup: group,
      },
      status: totalFailed > 0 && totalSent === 0 ? 'failed' : 'success',
    })

    return NextResponse.json({
      success: true,
      campaign: updatedCampaign,
      sent: true,
      stats: {
        totalRecipients: recipients.length,
        totalSent,
        totalFailed,
        failedNumbers,
      },
    })
  } catch (error) {
    console.error('Marketing Campaigns POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/marketing/campaigns?id=xxx - حذف حملة
// الصلاحيات: DELETE للمدير فقط
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') {
    return forbiddenResponse()
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف الحملة مطلوب' }, { status: 400 })
    }

    const campaign = await db.marketingCampaign.findUnique({ where: { id } })
    if (!campaign) {
      return NextResponse.json({ error: 'الحملة غير موجودة' }, { status: 404 })
    }

    await db.marketingCampaign.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'campaign_delete',
      entityType: 'marketing_campaign',
      entityId: id,
      description: `حذف حملة: ${campaign.title}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Marketing Campaigns DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
