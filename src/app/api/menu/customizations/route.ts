import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/menu/customizations?menuItemId=xxx - جلب تخصيصات طبق
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const menuItemId = searchParams.get('menuItemId')

    if (!menuItemId) {
      return NextResponse.json({ error: 'معرف الطبق مطلوب' }, { status: 400 })
    }

    const customizations = await db.menuItemCustomization.findMany({
      where: { menuItemId, isActive: true },
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
    })

    // تجميع حسب النوع
    const grouped: Record<string, typeof customizations> = {}
    for (const c of customizations) {
      if (!grouped[c.type]) grouped[c.type] = []
      grouped[c.type].push(c)
    }

    return NextResponse.json({ customizations, grouped })
  } catch (error) {
    console.error('Customizations GET error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/menu/customizations - إضافة تخصيص لطبق
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') return forbiddenResponse()

  try {
    const body = await req.json()
    const {
      menuItemId,
      type, // addon, size, spice_level, option
      name,
      nameEn,
      price = 0,
      isRequired = false,
      sortOrder = 0,
    } = body

    if (!menuItemId || !type || !name) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const validTypes = ['addon', 'size', 'spice_level', 'option']
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: 'نوع تخصيص غير صالح' }, { status: 400 })
    }

    const customization = await db.menuItemCustomization.create({
      data: {
        menuItemId,
        type,
        name,
        nameEn,
        price: parseFloat(price),
        isRequired,
        sortOrder: parseInt(sortOrder),
      },
    })

    await logAudit({
      req,
      user,
      action: 'customization_create',
      entityType: 'menu_item',
      entityId: menuItemId,
      description: `إضافة تخصيص ${name} للطبق`,
    })

    return NextResponse.json({ success: true, customization })
  } catch (error) {
    console.error('Customizations POST error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/menu/customizations?id=xxx - حذف تخصيص
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') return forbiddenResponse()

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف التخصيص مطلوب' }, { status: 400 })
    }

    await db.menuItemCustomization.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'customization_delete',
      entityType: 'menu_item',
      entityId: id,
      description: 'حذف تخصيص',
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Customizations DELETE error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
