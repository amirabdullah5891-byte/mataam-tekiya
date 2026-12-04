/**
 * سكريبت النسخ الاحتياطي التلقائي - يصدر JSON بكل البيانات
 * يمكن تشغيله يدوياً أو عبر cron job
 */
import { PrismaClient } from '@prisma/client'
import { writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'

const DATABASE_URL = "postgresql://neondb_owner:npg_7JRbxOcNowh8@ep-jolly-pine-bd9trp60-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })

  try {
    console.log('📦 بدء النسخ الاحتياطي...')

    const backup: any = {
      _meta: {
        timestamp: new Date().toISOString(),
        database: 'neondb',
        version: '3.0.0',
        restaurant: 'مطعم التكية - أبو أمنة الشعبي',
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
      'systemSetting', 'smsLog', 'systemAlert', 'session',
    ]

    for (const model of models) {
      try {
        const data = await (prisma as any)[model].findMany()
        backup[model] = data
        console.log(`  ✅ ${model}: ${data.length} سجل`)
      } catch {
        console.log(`  ⚠️ ${model}: تخطي`)
      }
    }

    // حفظ النسخة
    const backupDir = join(process.cwd(), 'backups')
    mkdirSync(backupDir, { recursive: true })

    const dateStr = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `backup-${dateStr}.json`
    const filepath = join(backupDir, filename)

    writeFileSync(filepath, JSON.stringify(backup, null, 2))

    const sizeKB = (JSON.stringify(backup).length / 1024).toFixed(1)
    console.log(`\n✅ تم حفظ النسخة: ${filename}`)
    console.log(`   الحجم: ${sizeKB} KB`)
    console.log(`   المسار: ${filepath}`)

    // نسخ للمجلد العام أيضاً
    const downloadPath = join(process.cwd(), 'download', filename)
    writeFileSync(downloadPath, JSON.stringify(backup, null, 2))
    console.log(`   نسخة في: download/${filename}`)

    return { success: true, filename, sizeKB, records: Object.keys(backup).length - 1 }
  } catch (error) {
    console.error('❌ خطأ:', error)
    return { success: false, error: String(error) }
  } finally {
    await prisma.$disconnect()
  }
}

main()
