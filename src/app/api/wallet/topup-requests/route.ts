import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse, forbiddenResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'

// GET /api/wallet/topup-requests
// جلب طلبات الشحن (فلترة ?status=pending&method=bank_transfer)
// للمدير والمشرف فقط
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse('هذه الميزة للمشرف أو المدير فقط')
  }

  try {
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status') // pending, approved, rejected, all
    const method = searchParams.get('method') // bank_transfer, cash, all
    const limit = Number(searchParams.get('limit') || '100')

    const where: {
      status?: string
      method?: string
    } = {}
    if (status && status !== 'all') where.status = status
    if (method && method !== 'all') where.method = method

    const requests = await db.walletTopupRequest.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            phone: true,
            name: true,
            balance: true,
            isActive: true,
          },
        },
        reviewedBy: {
          select: { id: true, name: true, jobTitle: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 500),
    })

    // إحصائيات سريعة
    const stats = {
      total: requests.length,
      pending: requests.filter((r) => r.status === 'pending').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
      totalAmount: requests
        .filter((r) => r.status === 'approved')
        .reduce((s, r) => s + r.amount, 0),
    }

    return NextResponse.json({ requests, stats })
  } catch (error) {
    console.error('Topup requests GET error:', error)
    return NextResponse.json({ error: 'خطأ في الخادم' }, { status: 500 })
  }
}

// PATCH /api/wallet/topup-requests
// موافقة/رفض طلب شحن محفظة
export async function PATCH(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()
  if (user.role !== 'admin' && user.role !== 'manager') {
    return forbiddenResponse('هذه الميزة للمشرف أو المدير فقط')
  }

  try {
    const body = await req.json()
    const { id, action, rejectionReason } = body

    if (!id) {
      return NextResponse.json({ error: 'معرّف الطلب مطلوب' }, { status: 400 })
    }

    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json({
        error: 'الإجراء يجب أن يكون approve أو reject'
      }, { status: 400 })
    }

    // التحقق من وجود الطلب وأنه معلق
    const topupRequest = await db.walletTopupRequest.findUnique({
      where: { id },
      include: {
        customer: {
          select: { id: true, phone: true, name: true, balance: true, isActive: true },
        },
      },
    })

    if (!topupRequest) {
      return NextResponse.json({ error: 'الطلب غير موجود' }, { status: 404 })
    }

    if (topupRequest.status !== 'pending') {
      return NextResponse.json({
        error: `تمت مراجعة الطلب بالفعل (الحالة: ${topupRequest.status})`
      }, { status: 400 })
    }

    // ============ الرفض ============
    if (action === 'reject') {
      const reason = rejectionReason?.trim() || 'لم يُذكر السبب'

      const updated = await db.walletTopupRequest.update({
        where: { id },
        data: {
          status: 'rejected',
          reviewedById: user.id,
          reviewedAt: new Date(),
          rejectionReason: reason,
        },
      })

      await logAudit({
        req,
        user,
        action: 'wallet_topup',
        entityType: 'customer',
        entityId: topupRequest.customerId,
        description: `رفض طلب شحن ${topupRequest.requestNumber} للزبون ${topupRequest.customer.phone} - المبلغ: ${topupRequest.amount} ج.س - السبب: ${reason}`,
        metadata: {
          requestId: id,
          requestNumber: topupRequest.requestNumber,
          customerId: topupRequest.customerId,
          amount: topupRequest.amount,
          method: topupRequest.method,
          action: 'reject',
          reason,
        },
      })

      return NextResponse.json({
        success: true,
        message: 'تم رفض الطلب',
        request: updated,
      })
    }

    // ============ الموافقة (شحن المحفظة) ============
    // استخدام $transaction مع قفل الصف لمنع Race Condition
    const result = await db.$transaction(async (tx) => {
      // قفل صف الطلب للتحقق من حالته داخل المعاملة
      const requestRows = await tx.$queryRaw`
        SELECT * FROM "WalletTopupRequest" WHERE id = ${id} FOR UPDATE
      ` as any[]

      if (requestRows.length === 0) {
        throw new Error('الطلب غير موجود')
      }

      const lockedRequest = requestRows[0]
      if (lockedRequest.status !== 'pending') {
        throw new Error(`تمت مراجعة الطلب بالفعل (الحالة: ${lockedRequest.status})`)
      }

      // قفل صف الزبون (SELECT ... FOR UPDATE)
      const customerRows = await tx.$queryRaw`
        SELECT * FROM "Customer" WHERE id = ${topupRequest.customerId} FOR UPDATE
      ` as any[]

      if (customerRows.length === 0) {
        throw new Error('الزبون غير موجود')
      }

      const customer = customerRows[0]
      if (!customer.isActive) {
        throw new Error('المحفظة معطلة - لا يمكن الشحن')
      }

      const balanceBefore = Number(customer.balance)
      const topupAmount = Number(lockedRequest.amount)
      const balanceAfter = balanceBefore + topupAmount

      // الحد الأقصى للرصيد: 1,000,000 ج.س
      const MAX_BALANCE = 1000000
      if (balanceAfter > MAX_BALANCE) {
        throw new Error(`الحد الأقصى لرصيد المحفظة هو ${MAX_BALANCE} ج.س`)
      }

      // تحديث رصيد الزبون
      const updatedCustomer = await tx.customer.update({
        where: { id: topupRequest.customerId },
        data: { balance: balanceAfter },
      })

      // تسجيل معاملة المحفظة (type='topup')
      const transaction = await tx.walletTransaction.create({
        data: {
          customerId: topupRequest.customerId,
          type: 'topup',
          amount: topupAmount,
          balanceBefore,
          balanceAfter,
          description: `شحن محفظة عبر ${topupRequest.method === 'bank_transfer' ? 'تحويل بنكي' : 'نقداً'} - طلب رقم ${topupRequest.requestNumber}`,
          reference: topupRequest.requestNumber,
          createdById: user.id,
        },
      })

      // تحديث حالة طلب الشحن إلى approved
      const updatedRequest = await tx.walletTopupRequest.update({
        where: { id },
        data: {
          status: 'approved',
          reviewedById: user.id,
          reviewedAt: new Date(),
        },
      })

      return {
        customer: updatedCustomer,
        transaction,
        request: updatedRequest,
        balanceBefore,
        balanceAfter,
        topupAmount,
      }
    })

    // تسجيل في سجل الأحداث (عملية مالية حساسة)
    await logAudit({
      req,
      user,
      action: 'wallet_topup',
      entityType: 'customer',
      entityId: topupRequest.customerId,
      description: `موافقة على طلب شحن ${topupRequest.requestNumber} للزبون ${topupRequest.customer.phone} - المبلغ: ${result.topupAmount} ج.س - الرصيد: ${result.balanceBefore} → ${result.balanceAfter}`,
      metadata: {
        requestId: id,
        requestNumber: topupRequest.requestNumber,
        customerId: topupRequest.customerId,
        amount: result.topupAmount,
        method: topupRequest.method,
        action: 'approve',
        balanceBefore: result.balanceBefore,
        balanceAfter: result.balanceAfter,
        transactionId: result.transaction.id,
      },
    })

    return NextResponse.json({
      success: true,
      message: `تم شحن المحفظة بنجاح. الرصيد الجديد: ${result.balanceAfter} ج.س`,
      request: result.request,
      transaction: result.transaction,
      newBalance: result.balanceAfter,
    })
  } catch (error: any) {
    console.error('Topup request PATCH error:', error)
    return NextResponse.json({
      error: error.message || 'فشل في مراجعة الطلب'
    }, { status: 500 })
  }
}
