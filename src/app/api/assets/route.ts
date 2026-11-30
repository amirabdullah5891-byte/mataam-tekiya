import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// الأدوار المسموح لها بالكتابة (مدير فقط)
function isAdmin(user: { role: string } | null): boolean {
  return !!user && (user.role === 'admin' || user.role === 'manager')
}

// توليد كود الأصل التالي على شكل AST-001
async function generateAssetCode(): Promise<string> {
  const lastAsset = await db.asset.findFirst({
    orderBy: { assetCode: 'desc' },
    select: { assetCode: true },
  })

  let nextNumber = 1
  if (lastAsset?.assetCode) {
    const match = lastAsset.assetCode.match(/AST-(\d+)/i)
    if (match) {
      nextNumber = parseInt(match[1], 10) + 1
    }
  }
  return `AST-${String(nextNumber).padStart(3, '0')}`
}

// GET /api/assets - قائمة الأصول الثابتة
// فلترة: ?category=equipment&status=active
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  const { searchParams } = new URL(req.url)
  const category = searchParams.get('category')
  const status = searchParams.get('status')

  const where: { category?: string; status?: string } = {}
  if (category && category !== 'all') where.category = category
  if (status && status !== 'all') where.status = status

  try {
    const assets = await db.asset.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { depreciationHistory: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ assets })
  } catch (error) {
    console.error('Assets GET Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// POST /api/assets - إنشاء أصل جديد (مدير فقط)
// حساب تلقائي: annualDepreciation = (purchaseCost - salvageValue) / usefulYears
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const body = await req.json()
    const {
      name,
      category,
      description,
      purchaseCost,
      currentValue,
      salvageValue = 0,
      depreciationMethod = 'straight_line',
      usefulYears,
      purchaseDate,
      location,
      assignedTo,
      notes,
    } = body

    // التحقق من البيانات الأساسية
    if (!name || !category || purchaseCost === undefined || !usefulYears || !purchaseDate) {
      return NextResponse.json(
        { error: 'البيانات الأساسية ناقصة (name, category, purchaseCost, usefulYears, purchaseDate)' },
        { status: 400 }
      )
    }

    const cost = Number(purchaseCost)
    const salvage = Number(salvageValue) || 0
    const years = parseInt(usefulYears, 10)

    if (isNaN(cost) || cost < 0) {
      return NextResponse.json({ error: 'تكلفة الشراء غير صالحة' }, { status: 400 })
    }
    if (isNaN(years) || years <= 0) {
      return NextResponse.json({ error: 'العمر الإنتاجي يجب أن يكون أكبر من صفر' }, { status: 400 })
    }
    if (salvage > cost) {
      return NextResponse.json({ error: 'القيمة المتبقية لا يمكن أن تتجاوز تكلفة الشراء' }, { status: 400 })
    }

    // حساب الإهلاك السنوي
    const annualDepreciation = (cost - salvage) / years
    const initialCurrentValue = currentValue !== undefined ? Number(currentValue) : cost

    // توليد كود الأصل
    const assetCode = await generateAssetCode()

    const asset = await db.asset.create({
      data: {
        assetCode,
        name: String(name).trim(),
        category,
        description: description?.trim() || null,
        purchaseCost: cost,
        currentValue: initialCurrentValue,
        salvageValue: salvage,
        depreciationMethod,
        usefulYears: years,
        annualDepreciation,
        accumulatedDepreciation: 0,
        purchaseDate: new Date(purchaseDate),
        location: location?.trim() || null,
        assignedTo: assignedTo?.trim() || null,
        notes: notes?.trim() || null,
        status: 'active',
        createdById: user.id,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'asset_create',
      entityType: 'asset',
      entityId: asset.id,
      description: `إنشاء أصل ${asset.assetCode} - ${asset.name} بتكلفة ${cost}`,
      metadata: {
        assetCode,
        category,
        purchaseCost: cost,
        annualDepreciation,
      },
    })

    return NextResponse.json({ success: true, asset }, { status: 201 })
  } catch (error) {
    console.error('Assets POST Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/assets - تعديل أصل أو تسجيل إهلاك سنوي
// إذا action=depreciate: ينشئ AssetDepreciation ويحدّث accumulatedDepreciation و currentValue
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (!isAdmin(user)) return forbiddenResponse()

  try {
    const body = await req.json()
    const { id, action, year, amount, notes, ...updateData } = body

    if (!id) {
      return NextResponse.json({ error: 'معرف الأصل مطلوب' }, { status: 400 })
    }

    const existing = await db.asset.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'الأصل غير موجود' }, { status: 404 })
    }

    // ===== تسجيل إهلاك سنوي =====
    if (action === 'depreciate') {
      const depreciationYear = year ? parseInt(year, 10) : new Date().getFullYear()
      const depreciationAmount =
        amount !== undefined ? Number(amount) : existing.annualDepreciation

      if (isNaN(depreciationAmount) || depreciationAmount <= 0) {
        return NextResponse.json({ error: 'مبلغ الإهلاك غير صالح' }, { status: 400 })
      }

      // التحقق من عدم تسجيل إهلاك لنفس السنة مرتين
      const existingDep = await db.assetDepreciation.findFirst({
        where: { assetId: id, year: depreciationYear },
      })
      if (existingDep) {
        return NextResponse.json(
          { error: `تم تسجيل إهلاك لهذا الأصل في سنة ${depreciationYear} مسبقاً` },
          { status: 400 }
        )
      }

      // التأكد ألا الإهلاك يخفض القيمة الدفترية تحت القيمة المتبقية
      const newAccumulated = existing.accumulatedDepreciation + depreciationAmount
      const newBookValue = existing.purchaseCost - newAccumulated
      if (newBookValue < existing.salvageValue) {
        return NextResponse.json(
          { error: 'الإهلاك سيخفض القيمة الدفترية تحت القيمة المتبقية' },
          { status: 400 }
        )
      }

      // تنفيذ العملية في معاملة واحدة
      const [, updatedAsset] = await db.$transaction([
        db.assetDepreciation.create({
          data: {
            assetId: id,
            year: depreciationYear,
            amount: depreciationAmount,
            bookValue: newBookValue,
            notes: notes?.trim() || null,
          },
        }),
        db.asset.update({
          where: { id },
          data: {
            accumulatedDepreciation: newAccumulated,
            currentValue: newBookValue,
          },
          include: {
            createdBy: { select: { id: true, name: true } },
            depreciationHistory: { orderBy: { year: 'asc' } },
          },
        }),
      ])

      await logAudit({
        req,
        user,
        action: 'asset_depreciate',
        entityType: 'asset',
        entityId: id,
        description: `تسجيل إهلاك سنة ${depreciationYear} للأصل ${existing.assetCode} بقيمة ${depreciationAmount}`,
        metadata: {
          year: depreciationYear,
          amount: depreciationAmount,
          bookValue: newBookValue,
        },
      })

      return NextResponse.json({ success: true, asset: updatedAsset })
    }

    // ===== تعديل بسيط =====
    // تنظيف الحقول غير القابلة للتعديل المباشر
    delete updateData.assetCode
    delete updateData.annualDepreciation
    delete updateData.accumulatedDepreciation

    // إعادة حساب الإهلاك السنوي عند تغيير الحقول المؤثرة
    if (
      updateData.purchaseCost !== undefined ||
      updateData.salvageValue !== undefined ||
      updateData.usefulYears !== undefined
    ) {
      const cost = Number(updateData.purchaseCost ?? existing.purchaseCost)
      const salvage = Number(updateData.salvageValue ?? existing.salvageValue)
      const years = parseInt(updateData.usefulYears ?? existing.usefulYears, 10)
      if (years > 0) {
        updateData.annualDepreciation = (cost - salvage) / years
      }
    }

    // تحويل التواريخ
    if (updateData.purchaseDate) {
      updateData.purchaseDate = new Date(updateData.purchaseDate)
    }
    if (updateData.disposalDate) {
      updateData.disposalDate = new Date(updateData.disposalDate)
    }

    const updated = await db.asset.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      req,
      user,
      action: 'asset_update',
      entityType: 'asset',
      entityId: id,
      description: `تعديل الأصل ${existing.assetCode} - ${existing.name}`,
    })

    return NextResponse.json({ success: true, asset: updated })
  } catch (error) {
    console.error('Assets PATCH Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// DELETE /api/assets?id=xxx - حذف أصل (مدير فقط)
export async function DELETE(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin') return forbiddenResponse()

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'معرف الأصل مطلوب' }, { status: 400 })
    }

    const existing = await db.asset.findUnique({
      where: { id },
      select: { id: true, assetCode: true, name: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'الأصل غير موجود' }, { status: 404 })
    }

    await db.asset.delete({ where: { id } })

    await logAudit({
      req,
      user,
      action: 'asset_delete',
      entityType: 'asset',
      entityId: id,
      description: `حذف الأصل ${existing.assetCode} - ${existing.name}`,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Assets DELETE Error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}
