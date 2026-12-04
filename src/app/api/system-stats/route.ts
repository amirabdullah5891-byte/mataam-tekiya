import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'

// GET /api/system-stats - إحصائيات النظام (الحجم، السجلات، الحدود)
export async function GET(request: NextRequest) {
  const user = await getSessionUser(request)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') return forbiddenResponse()

  try {
    // حجم قاعدة البيانات
    const dbSizeResult = await db.$queryRaw`
      SELECT pg_size_pretty(pg_database_size('neondb')) as size,
             pg_database_size('neondb') as bytes
    `
    const dbSizeBytes = Number((dbSizeResult as any)[0].bytes)
    const dbSizeMB = dbSizeBytes / (1024 * 1024)

    // عدد السجلات في كل جدول
    const tableCounts: any[] = []
    const models = [
      { name: 'المستخدمون', key: 'user' },
      { name: 'الزبائن', key: 'customer' },
      { name: 'الطلبات', key: 'customerOrder' },
      { name: 'بنود الطلبات', key: 'customerOrderItem' },
      { name: 'الأطباق', key: 'menuItem' },
      { name: 'الفواتير', key: 'invoice' },
      { name: 'المخزون', key: 'inventoryItem' },
      { name: 'المشتريات', key: 'purchase' },
      { name: 'المصروفات', key: 'expense' },
      { name: 'الموردون', key: 'supplier' },
      { name: 'التقييمات', key: 'review' },
      { name: 'الإشعارات', key: 'notification' },
      { name: 'معاملات المحفظة', key: 'walletTransaction' },
      { name: 'نقاط الولاء', key: 'loyaltyPoint' },
      { name: 'الكوبونات', key: 'coupon' },
      { name: 'الورديات', key: 'shift' },
      { name: 'سجل الأحداث', key: 'auditLog' },
      { name: 'الموظفون', key: 'employee' },
      { name: 'السندات', key: 'paymentVoucher' },
      { name: 'الأصول', key: 'asset' },
      { name: 'الحسابات', key: 'account' },
      { name: 'القيود', key: 'journalEntry' },
      { name: 'الإعدادات', key: 'systemSetting' },
    ]

    let totalRecords = 0
    for (const model of models) {
      try {
        const count = await (db as any)[model.key].count()
        tableCounts.push({ name: model.name, count })
        totalRecords += count
      } catch {
        tableCounts.push({ name: model.name, count: 0 })
      }
    }

    // معلومات الحدود
    const NEON_FREE_LIMIT_MB = 512 // 0.5 GB
    const VERCEL_TRANSFER_LIMIT_GB = 100
    const VERCEL_FUNCTION_LIMIT_SEC = 300

    return NextResponse.json({
      database: {
        provider: 'Neon PostgreSQL (Serverless)',
        region: 'US East 2 (Ohio)',
        size: (dbSizeResult as any)[0].size,
        sizeMB: dbSizeMB.toFixed(2),
        totalRecords,
        tables: tableCounts,
        limits: {
          freePlanStorage: '512 MB (0.5 GB)',
          usedPercent: ((dbSizeMB / NEON_FREE_LIMIT_MB) * 100).toFixed(1) + '%',
          remaining: (NEON_FREE_LIMIT_MB - dbSizeMB).toFixed(2) + ' MB',
          estimatedRecordsRemaining: totalRecords > 0
            ? Math.floor((NEON_FREE_LIMIT_MB - dbSizeMB) / (dbSizeMB / totalRecords))
            : 'غير محدد',
        },
        backup: {
          neonPITR: '7 أيام (Launch) / 7 أيام (Free)',
          type: 'Point-in-Time Recovery (PITR)',
          autoBackup: true,
          note: 'Neon يحتفظ بنسخ تلقائية. يمكن التنزيل اليدوي عبر /api/backup',
        },
      },
      vercel: {
        plan: 'Hobby (مجاني)',
        domain: 'mataam-tekiya.vercel.app',
        limits: {
          functionDuration: `${VERCEL_FUNCTION_LIMIT_SEC} ثانية (5 دقائق)`,
          monthlyTransfer: `${VERCEL_TRANSFER_LIMIT_GB} GB`,
          functionInvocations: '1,000,000/شهر',
          cpuHours: '4 ساعات CPU/شهر',
        },
      },
      lastBackup: new Date().toISOString(),
    })
  } catch (error) {
    console.error('System stats error:', error)
    return NextResponse.json({ error: 'فشل في جلب الإحصائيات' }, { status: 500 })
  }
}
