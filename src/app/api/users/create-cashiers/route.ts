import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { hashPassword } from '@/lib/password'
import { logAudit } from '@/lib/audit'

// POST /api/users/create-cashiers - إنشاء عدة حسابات كاشير دفعة واحدة
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') {
    return forbiddenResponse()
  }

  try {
    const body = await req.json()
    const { count, password, namePrefix, startFrom } = body

    const cashiersCount = parseInt(count) || 0
    if (cashiersCount < 1 || cashiersCount > 20) {
      return NextResponse.json({
        error: 'عدد الكاشيرات يجب أن يكون بين 1 و 20'
      }, { status: 400 })
    }

    const defaultPassword = password || 'cashier123'
    if (defaultPassword.length < 6) {
      return NextResponse.json({
        error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'
      }, { status: 400 })
    }

    const prefix = namePrefix || 'كاشير'
    const startNum = parseInt(startFrom) || 1
    const hashedPassword = hashPassword(defaultPassword)

    const created = []
    const errors = []

    for (let i = 0; i < cashiersCount; i++) {
      const num = startNum + i
      const username = `cashier${num}`
      const name = `${prefix} ${num}`

      try {
        const existing = await db.user.findUnique({ where: { username } })
        if (existing) {
          errors.push(`المستخدم ${username} موجود بالفعل`)
          continue
        }

        const newUser = await db.user.create({
          data: {
            username,
            password: hashedPassword,
            name,
            role: 'cashier',
            jobTitle: 'كاشير',
            isActive: true,
          },
        })

        created.push({
          id: newUser.id,
          username: newUser.username,
          name: newUser.name,
          role: newUser.role,
          jobTitle: newUser.jobTitle,
        })
      } catch (e) {
        errors.push(`فشل إنشاء ${username}`)
      }
    }

    await logAudit({
      req,
      user,
      action: 'cashiers_bulk_create',
      entityType: 'user',
      description: `إنشاء ${created.length} حساب كاشير بكلمة مرور موحدة`,
    })

    return NextResponse.json({
      success: true,
      created,
      errors,
      count: created.length,
      defaultPassword,
    })
  } catch (error) {
    console.error('Create cashiers error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
