/**
 * إعطاء أكواد للكاشيرات الموجودين بدون أكواد
 */
import { PrismaClient } from '@prisma/client'

const DATABASE_URL = "postgresql://neondb_owner:npg_7JRbxOcNowh8@ep-jolly-pine-bd9trp60-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })

  try {
    const cashiers = await prisma.user.findMany({
      where: { role: 'cashier', cashierCode: null },
      orderBy: { createdAt: 'asc' },
    })

    console.log(`Found ${cashiers.length} cashiers without codes`)

    // إيجاد آخر كود مستخدم
    const allCashiers = await prisma.user.findMany({
      where: { role: 'cashier', cashierCode: { not: null } },
      orderBy: { cashierCode: 'desc' },
      select: { cashierCode: true },
    })

    let nextNum = 1
    if (allCashiers.length > 0 && allCashiers[0].cashierCode) {
      const match = allCashiers[0].cashierCode.match(/C(\d+)/)
      if (match) nextNum = parseInt(match[1]) + 1
    }

    for (const cashier of cashiers) {
      const code = `C${String(nextNum).padStart(3, '0')}`
      await prisma.user.update({
        where: { id: cashier.id },
        data: { cashierCode: code },
      })
      console.log(`✅ ${cashier.name} (${cashier.username}) → ${code}`)
      nextNum++
    }

    console.log('\n✅ تم إعطاء الأكواد لكل الكاشيرات')
  } catch (error) {
    console.error('❌ خطأ:', error)
  } finally {
    await prisma.$disconnect()
  }
}

main()
