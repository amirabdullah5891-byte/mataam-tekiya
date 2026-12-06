/**
 * اختبار المحفظة الرقمية - 100 زبون متزامن
 * 1. إنشاء 100 زبون
 * 2. شحن محفظة كل زبون
 * 3. 100 عملية شراء متزامنة بالمحفظة
 * 4. التحقق من الأرصدة النهائية
 */
import { PrismaClient } from '@prisma/client'

const DATABASE_URL = "postgresql://neondb_owner:npg_7JRbxOcNowh8@ep-jolly-pine-bd9trp60-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"
const BASE_URL = 'https://mataam-tekiya.vercel.app'
const CONCURRENT = 100

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })

  try {
    console.log('🚀 اختبار المحفظة الرقمية - 100 زبون متزامن')
    console.log('═'.repeat(60))

    // جلب طبق من المنيو
    const res = await fetch(`${BASE_URL}/api/public/menu`)
    const menuJson = await res.json()
    const menuItem = menuJson.items?.[0]
    if (!menuItem) {
      console.log('❌ لا توجد أطباق')
      return
    }
    console.log(`📋 الطبق: ${menuItem.name} - ${menuItem.price} ج.س`)

    // ============ 1. إنشاء 100 زبون ============
    console.log('\n📦 إنشاء 100 زبون...')
    const customers: any[] = []
    for (let i = 0; i < CONCURRENT; i++) {
      const phone = `01000${String(10000 + i).padStart(5, '0')}`
      const customer = await prisma.customer.upsert({
        where: { phone },
        update: { balance: 100000 }, // شحن 100,000 ج.س
        create: {
          phone,
          name: `زبون اختبار ${i + 1}`,
          balance: 100000,
        },
      })
      customers.push(customer)
    }
    console.log(`✅ تم إنشاء/شحن ${customers.length} زبون (رصيد كل: 100,000 ج.س)`)
    console.log(`   إجمالي الأرصدة قبل الشراء: ${customers.length * 100000} ج.س`)

    // ============ 2. 100 عملية شراء متزامنة ============
    console.log(`\n🔥 بدء ${CONCURRENT} عملية شراء متزامنة بالمحفظة...`)
    const startTime = Date.now()

    const promises = customers.map((customer, i) =>
      fetch(`${BASE_URL}/api/public/place-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customer.name,
          customerPhone: customer.phone,
          items: [{
            menuItemId: menuItem.id,
            name: menuItem.name,
            quantity: 1,
            price: menuItem.discountedPrice || menuItem.price,
          }],
          paymentMethod: 'wallet',
          orderType: 'dine_in',
          cashierCode: 'C002',
        }),
      }).then(async (res) => {
        const json = await res.json()
        return {
          index: i,
          success: res.ok && json.success,
          error: !res.ok ? json.error : null,
          time: Date.now() - startTime,
          phone: customer.phone,
        }
      }).catch((e) => ({
        index: i,
        success: false,
        error: e.message,
        time: Date.now() - startTime,
        phone: customer.phone,
      }))
    )

    const results = await Promise.all(promises)
    const totalTime = Date.now() - startTime

    // ============ 3. تحليل النتائج ============
    const successCount = results.filter(r => r.success).length
    const failCount = results.filter(r => !r.success).length
    const errors = results.filter(r => !r.success).map(r => r.error).slice(0, 5)

    console.log('\n' + '═'.repeat(60))
    console.log('📊 النتائج')
    console.log('═'.repeat(60))
    console.log(`✅ نجح: ${successCount}`)
    console.log(`❌ فشل: ${failCount}`)
    console.log(`📈 نسبة النجاح: ${((successCount / CONCURRENT) * 100).toFixed(1)}%`)
    console.log(`⏱️  الوقت: ${(totalTime / 1000).toFixed(1)} ثانية`)
    console.log(`📊 الإنتاجية: ${Math.round((CONCURRENT / totalTime) * 1000)} طلب/ثانية`)

    if (errors.length > 0) {
      console.log(`\n⚠️  أخطاء:`)
      errors.forEach(e => console.log(`  - ${e}`))
    }

    // ============ 4. التحقق من الأرصدة ============
    console.log('\n💰 التحقق من الأرصدة النهائية...')
    let totalBalance = 0
    let negativeBalances = 0
    let correctBalances = 0
    const orderPrice = menuItem.discountedPrice || menuItem.price

    for (const customer of customers) {
      const updated = await prisma.customer.findUnique({
        where: { id: customer.id },
        select: { balance: true },
      })
      const balance = Number(updated?.balance || 0)
      totalBalance += balance

      if (balance < 0) {
        negativeBalances++
        console.log(`  ❌ رصيد سالب: ${customer.phone} → ${balance} ج.س`)
      }

      // الرصيد المتوقع = 100000 - سعر الطبق (إذا نجح الشراء)
      const expectedBalance = 100000 - orderPrice
      if (balance === expectedBalance) {
        correctBalances++
      }
    }

    console.log(`\n  💰 إجمالي الأرصدة النهائية: ${totalBalance} ج.س`)
    console.log(`  📉 أرصدة سالبة: ${negativeBalances} (خطير!)`)
    console.log(`  ✅ أرصدة صحيحة: ${correctBalances}/${successCount}`)
    console.log(`  💡 المتوقع: كل زبون = ${100000 - orderPrice} ج.س`)

    // ============ 5. فحص المعاملات ============
    const walletTransactions = await prisma.walletTransaction.count({
      where: {
        customerId: { in: customers.map(c => c.id) },
        type: 'payment',
      },
    })
    console.log(`\n📋 معاملات الخصم: ${walletTransactions}`)
    console.log(`   المتوقع: ${successCount} معاملة`)

    // ============ 6. فحص الاسترجاع المزدوج ============
    const refunds = await prisma.walletTransaction.groupBy({
      by: ['reference'],
      where: {
        type: 'refund',
        customerId: { in: customers.map(c => c.id) },
      },
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
    })
    console.log(`  🔍 استرجاعات مزدوجة: ${refunds.length} (يجب أن تكون 0)`)

    // ============ التقييم ============
    console.log('\n' + '═'.repeat(60))
    console.log('📝 التقييم')
    console.log('═'.repeat(60))

    const grade =
      successCount === CONCURRENT && negativeBalances === 0 && refunds.length === 0
        ? 'ممتاز ✅✅✅'
        : successCount >= 95 && negativeBalances === 0
        ? 'جيد جداً ✅'
        : successCount >= 80
        ? 'مقبول ⚠️'
        : 'ضعيف ❌'

    console.log(`التقييم: ${grade}`)
    console.log(`الأمان: ${negativeBalances === 0 ? '✅ لا توجد أرصدة سالبة' : '❌ يوجد أرصدة سالبة!'}`)
    console.log(`الاسترجاع المزدوج: ${refunds.length === 0 ? '✅ محمي' : '❌ موجود!'}`)

    // تنظيف
    console.log('\n🧹 تنظيف بيانات الاختبار...')
    await prisma.walletTransaction.deleteMany({
      where: { customerId: { in: customers.map(c => c.id) } },
    })
    await prisma.customerOrder.deleteMany({
      where: { customerPhone: { in: customers.map(c => c.phone) } },
    })
    await prisma.customer.deleteMany({
      where: { id: { in: customers.map(c => c.id) } },
    })
    console.log('✅ تم التنظيف')

    console.log('\n' + '═'.repeat(60))
    console.log('🏁 انتهى الاختبار')
    console.log('═'.repeat(60))
  } catch (error) {
    console.error('❌ خطأ:', error)
  } finally {
    await prisma.$disconnect()
  }
}

main()
