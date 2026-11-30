import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'

// GET /api/alerts - عرض التنبيهات
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const unreadOnly = searchParams.get('unread') === 'true'

  try {
    const where: any = {
      OR: [
        { userId: user.id },
        { userId: null },
      ],
    }
    if (unreadOnly) where.isRead = false

    const alerts = await db.systemAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    // عد التنبيهات غير المقروءة
    const unreadCount = await db.systemAlert.count({
      where: {
        ...where,
        isRead: false,
      },
    })

    return NextResponse.json({ alerts, unreadCount })
  } catch (error) {
    console.error('Alerts GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/alerts - تعليم تنبيه كمقروء أو محلول
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  try {
    const body = await req.json()
    const { alertId, action } = body // action: 'read' | 'resolve'

    if (!alertId || !action) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const updateData: any = {}
    if (action === 'read') updateData.isRead = true
    if (action === 'resolve') {
      updateData.isResolved = true
      updateData.resolvedAt = new Date()
      updateData.isRead = true
    }

    const alert = await db.systemAlert.update({
      where: { id: alertId },
      data: updateData,
    })

    return NextResponse.json({ success: true, alert })
  } catch (error) {
    console.error('Alerts PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/alerts - إنشاء تنبيه (للنظام الداخلي)
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return NextResponse.json({ error: 'صلاحية غير كافية' }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { type, severity, title, message, entityType, entityId, userId } = body

    if (!type || !title || !message) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const alert = await db.systemAlert.create({
      data: {
        type,
        severity: severity || 'info',
        title,
        message,
        entityType,
        entityId,
        userId,
      },
    })

    return NextResponse.json({ success: true, alert })
  } catch (error) {
    console.error('Alerts POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
