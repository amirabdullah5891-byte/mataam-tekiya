import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/backup - تنزيل نسخة احتياطية كاملة (JSON)
export async function GET(request: NextRequest) {
  const user = await getSessionUser(request)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') return forbiddenResponse('النسخ الاحتياطي للمدير فقط')

  try {
    const backup: any = {
      _meta: {
        timestamp: new Date().toISOString(),
        database: 'neondb',
        version: '3.0.0',
        restaurant: 'مطعم التكية - أبو أمنة الشعبي',
        exportedBy: user.name,
      },
    }

    // نسخ كل الجداول
    const models = [
      'user', 'customer', 'customerOrder', 'customerOrderItem',
      'menuItem', 'menuItemCustomization', 'invoice', 'invoiceItem',
      'inventoryItem', 'stockMovement', 'purchase', 'purchaseItem',
      'expense', 'supplier', 'review', 'notification',
      'walletTransaction', 'loyaltyPoint', 'coupon', 'couponRedemption',
      'shift', 'auditLog', 'recipe', 'recipeIngredient',
      'employee', 'employeePayment', 'paymentVoucher',
      'purchaseOrder', 'purchaseOrderItem',
      'inventoryOrder', 'inventoryOrderItem',
      'asset', 'assetDepreciation', 'account', 'journalEntry', 'journalEntryLine',
      'systemSetting', 'smsLog', 'systemAlert',
    ]

    let totalRecords = 0
    for (const model of models) {
      try {
        const data = await (db as any)[model].findMany()
        backup[model] = data
        totalRecords += data.length
      } catch {}
    }

    backup._meta.totalRecords = totalRecords
    backup._meta.tableCount = models.length

    await logAudit({
      request,
      user,
      action: 'backup_download',
      entityType: 'system',
      description: `تنزيل نسخة احتياطية (${totalRecords} سجل، ${models.length} جدول)`,
    })

    const json = JSON.stringify(backup, null, 2)
    const dateStr = new Date().toISOString().split('T')[0]

    return new NextResponse(json, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="backup-tekiya-${dateStr}.json"`,
      },
    })
  } catch (error) {
    console.error('Backup error:', error)
    return NextResponse.json({ error: 'فشل في إنشاء النسخة الاحتياطية' }, { status: 500 })
  }
}
