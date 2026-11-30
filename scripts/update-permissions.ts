/**
 * تحديث صلاحيات كل المستخدمين الموجودين لإضافة الصلاحيات الجديدة
 * يعمل على قاعدة البيانات مباشرة
 */
import { PrismaClient } from '@prisma/client'
import { getDefaultPermissions } from '../src/lib/permissions'

const DATABASE_URL = "postgresql://neondb_owner:npg_7JRbxOcNowh8@ep-jolly-pine-bd9trp60-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"

async function main() {
  const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } })

  try {
    console.log('📋 جلب كل المستخدمين...')
    const users = await prisma.user.findMany({
      select: { id: true, username: true, name: true, role: true, permissions: true }
    })

    console.log(`✅ وُجد ${users.length} مستخدم`)
    console.log('')

    for (const user of users) {
      console.log(`معالجة: ${user.name} (${user.username}) - ${user.role}`)

      // الصلاحيات الافتراضية للدور
      const defaultPerms = getDefaultPermissions(user.role)

      // دمج الصلاحيات الموجودة مع الافتراضية الجديدة
      let existingPerms: any = {}
      if (user.permissions) {
        try {
          existingPerms = JSON.parse(user.permissions)
        } catch {
          existingPerms = {}
        }
      }

      // للـ admin: كل الصلاحيات true
      // للبقية: استخدم القيمة الموجودة إن وُجدت، وإلا الافتراضي
      const mergedPerms: any = {}
      for (const key of Object.keys(defaultPerms) as string[]) {
        if (user.role === 'admin') {
          mergedPerms[key] = true
        } else if (key in existingPerms) {
          mergedPerms[key] = existingPerms[key]
        } else {
          mergedPerms[key] = defaultPerms[key as keyof typeof defaultPerms]
        }
      }

      // إضافة الصلاحيات الجديدة إن لم تكن موجودة
      const newKeys = ['recipes', 'employees', 'vouchers', 'purchaseOrders', 'inventoryOrders']
      for (const k of newKeys) {
        if (!(k in mergedPerms)) {
          mergedPerms[k] = user.role === 'admin' ? true : (user.role === 'manager')
        }
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { permissions: JSON.stringify(mergedPerms) }
      })

      const enabledCount = Object.values(mergedPerms).filter(Boolean).length
      console.log(`  ✓ تم تحديث ${enabledCount}/${Object.keys(mergedPerms).length} صلاحية مفعّلة`)
    }

    console.log('')
    console.log('✅ تم تحديث صلاحيات كل المستخدمين بنجاح!')
  } catch (error) {
    console.error('❌ خطأ:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
