import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// POST /api/wallet/topup - شحن محفظة زبون
// محمي بقفل الصف (Row Locking) لمنع Race Condition
export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser(request)
    if (!user) return unauthorizedResponse()
    if (user.role === 'cashier') return forbiddenResponse('هذه الميزة للمشرف أو المدير')

    const body = await request.json()
    const { customerId, amount, description, walletPin } = body

    if (!customerId) {
      return NextResponse.json({ error: 'معرّف الزبون مطلوب' }, { status: 400 })
    }

    const topupAmount = Number(amount)
    if (!topupAmount || topupAmount <= 0) {
      return NextResponse.json({ error: 'المبلغ يجب أن يكون أكبر من صفر' }, { status: 400 })
    }

    // الحد الأقصى للشحن الواحد: 500,000 ج.س
    const MAX_TOPUP = 500000
    if (topupAmount > MAX_TOPUP) {
      return NextResponse.json({
        error: `الحد الأقصى للشحن الواحد هو ${MAX_TOPUP} ج.س`
      }, { status: 400 })
    }

    // استخدام $transaction مع قفل الصف لمنع Race Condition
    const result = await db.$transaction(async (tx) => {
      // قفل صف الزبون (SELECT ... FOR UPDATE)
      const customerRows = await tx.$queryRaw`
        SELECT * FROM "Customer" WHERE id = ${customerId} FOR UPDATE
      ` as any[]

      if (customerRows.length === 0) {
        throw new Error('الزبون غير موجود')
      }

      const customer = customerRows[0]
      const balanceBefore = Number(customer.balance)
      const balanceAfter = balanceBefore + topupAmount

      // الحد الأقصى للرصيد: 1,000,000 ج.س
      const MAX_BALANCE = 1000000
      if (balanceAfter > MAX_BALANCE) {
        throw new Error(`الحد الأقصى لرصيد المحفظة هو ${MAX_BALANCE} ج.س`)
      }

      // تحديث الرصيد
      const updatedCustomer = await tx.customer.update({
        where: { id: customerId },
        data: { balance: balanceAfter },
      })

      // تسجيل المعاملة
      const transaction = await tx.walletTransaction.create({
        data: {
          customerId,
          type: 'topup',
          amount: topupAmount,
          balanceBefore,
          balanceAfter,
          description: description?.trim() || `شحن محفظة بقيمة ${topupAmount} ج.س`,
          createdById: user.id,
        },
      })

      return { customer: updatedCustomer, transaction, balanceBefore, balanceAfter }
    })

    // تسجيل شحن المحفظة (عملية مالية حساسة)
    await logAudit({
      action: 'wallet_topup',
      entityType: 'customer',
      entityId: customerId,
      description: `شحن محفظة بمبلغ ${topupAmount} ج.س - الرصيد: ${result.balanceBefore} → ${result.balanceAfter}`,
      userId: user.id,
      metadata: {
        amount: topupAmount,
        customerId,
        balanceBefore: result.balanceBefore,
        balanceAfter: result.balanceAfter,
      },
    })

    return NextResponse.json(result, { status: 201 })
  } catch (error: any) {
    console.error('Wallet topup error:', error)
    return NextResponse.json({
      error: error.message || 'فشل في شحن المحفظة'
    }, { status: 500 })
  }
}
