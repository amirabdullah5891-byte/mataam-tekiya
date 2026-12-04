/**
 * فحص حالة قاعدة البيانات: الحجم، عدد السجلات، النسخ الاحتياطي
 */
import { PrismaClient } from '@prisma/client'

const DATABASE_URL = "postgresql://neondb_owner:npg_7JRbxOcNowh8@ep-jolly-pine-bd9trp60-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })

  try {
    // 1. حجم قاعدة البيانات الإجمالي
    const dbSize = await prisma.$queryRaw`
      SELECT pg_size_pretty(pg_database_size('neondb')) as size,
             pg_database_size('neondb') as bytes
    `
    console.log('═'.repeat(60))
    console.log('📊 تقرير حالة قاعدة البيانات')
    console.log('═'.repeat(60))
    console.log(`\n💾 الحجم الإجمالي: ${(dbSize as any)[0].size}`)
    console.log(`   بالبايت: ${Number((dbSize as any)[0].bytes / 1024n / 1024n).toFixed(2)} MB`)

    // 2. عدد السجلات في كل جدول
    console.log('\n📋 عدد السجلات في كل جدول:')
    console.log('─'.repeat(50))

    const tables = [
      { name: 'User', model: prisma.user },
      { name: 'Customer', model: prisma.customer },
      { name: 'CustomerOrder', model: prisma.customerOrder },
      { name: 'CustomerOrderItem', model: prisma.customerOrderItem },
      { name: 'MenuItem', model: prisma.menuItem },
      { name: 'Invoice', model: prisma.invoice },
      { name: 'InvoiceItem', model: prisma.invoiceItem },
      { name: 'InventoryItem', model: prisma.inventoryItem },
      { name: 'Purchase', model: prisma.purchase },
      { name: 'Expense', model: prisma.expense },
      { name: 'Supplier', model: prisma.supplier },
      { name: 'Review', model: prisma.review },
      { name: 'Notification', model: prisma.notification },
      { name: 'WalletTransaction', model: prisma.walletTransaction },
      { name: 'LoyaltyPoint', model: prisma.loyaltyPoint },
      { name: 'Coupon', model: prisma.coupon },
      { name: 'Shift', model: prisma.shift },
      { name: 'AuditLog', model: prisma.auditLog },
      { name: 'Recipe', model: prisma.recipe },
      { name: 'Employee', model: prisma.employee },
      { name: 'PaymentVoucher', model: prisma.paymentVoucher },
      { name: 'PurchaseOrder', model: prisma.purchaseOrder },
      { name: 'InventoryOrder', model: prisma.inventoryOrder },
      { name: 'Asset', model: prisma.asset },
      { name: 'Account', model: prisma.account },
      { name: 'JournalEntry', model: prisma.journalEntry },
      { name: 'SystemSetting', model: prisma.systemSetting },
      { name: 'SmsLog', model: prisma.smsLog },
      { name: 'SystemAlert', model: prisma.systemAlert },
    ]

    let totalRecords = 0
    for (const table of tables) {
      try {
        const count = await table.model.count()
        totalRecords += count
        const bar = '█'.repeat(Math.min(count, 30))
        console.log(`  ${table.name.padEnd(25)} ${String(count).padStart(6)}  ${bar}`)
      } catch {
        console.log(`  ${table.name.padEnd(25)}   خطأ`)
      }
    }
    console.log('─'.repeat(50))
    console.log(`  ${'الإجمالي'.padEnd(25)} ${String(totalRecords).padStart(6)}`)

    // 3. حجم أكبر الجداول
    console.log('\n📦 حجم أكبر الجداول:')
    console.log('─'.repeat(50))
    const tableSizes = await prisma.$queryRaw`
      SELECT
        relname AS table_name,
        pg_size_pretty(pg_total_relation_size(relid)) AS size,
        n_live_tup AS rows
      FROM pg_stat_user_tables
      ORDER BY pg_total_relation_size(relid) DESC
      LIMIT 10
    `
    ;(tableSizes as any[]).forEach(t => {
      console.log(`  ${t.table_name.padEnd(25)} ${String(t.size).padStart(10)}  (${t.rows} صف)`)
    })

    // 4. معلومات الاتصال
    console.log('\n🔌 معلومات الاتصال:')
    console.log('─'.repeat(50))
    console.log(`  المزود: Neon PostgreSQL (Serverless)`)
    console.log(`  المنطقة: US East 2 (Ohio)`)
    console.log(`  نوع الاتصال: Pooler (مشاركة الاتصالات)`)
    console.log(`  SSL: مفعّل (sslmode=require)`)

    // 5. معلومات Vercel
    console.log('\n☁️ معلومات Vercel:')
    console.log('─'.repeat(50))
    console.log(`  الخطة: Hobby (مجاني)`)
    console.log(`  النطاق: mataam-tekiya.vercel.app`)
    console.log(`  Functions: Serverless (تتوسع تلقائياً)`)
    console.log(`  الحد الأقصى لمدة Function: 300 ثانية`)
    console.log(`  نقل البيانات: 100 GB/شهر`)

    // 6. تقدير الاستهلاك
    console.log('\n📊 تقدير الاستهلاك الشهري:')
    console.log('─'.repeat(50))
    const dbSizeMB = Number((dbSize as any)[0].bytes / 1024n / 1024n)
    console.log(`  حجم قاعدة البيانات: ${dbSizeMB.toFixed(2)} MB`)
    console.log(`  الحد المجاني (Neon): 512 MB (0.5 GB)`)
    console.log(`  النسبة المستخدمة: ${((dbSizeMB / 512) * 100).toFixed(1)}%`)
    console.log(`  المساحة المتبقية: ${(512 - dbSizeMB).toFixed(2)} MB`)
    console.log(`\n  💡 يمكن تخزين ~${Math.floor((512 - dbSizeMB) / (totalRecords / dbSizeMB))} سجل إضافي`)

    console.log('\n' + '═'.repeat(60))
    console.log('✅ انتهى التقرير')
    console.log('═'.repeat(60))

  } catch (error) {
    console.error('❌ خطأ:', error)
  } finally {
    await prisma.$disconnect()
  }
}

main()
