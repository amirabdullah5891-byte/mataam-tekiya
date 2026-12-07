import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'
import { logAudit } from '@/lib/audit'
import { promises as fs } from 'fs'
import path from 'path'

// POST /api/wallet/upload-receipt
// رفع صورة إشعار التحويل البنكي - للمستخدمين المسجلين فقط
export async function POST(req: NextRequest) {
  const user = await getSessionUser(req)
  if (!user) return unauthorizedResponse()

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'لم يتم إرسال ملف' }, { status: 400 })
    }

    // التحقق من نوع الملف (صورة فقط)
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({
        error: 'نوع الملف غير مدعوم. الأنواع المسموحة: JPEG, PNG, WebP, GIF'
      }, { status: 400 })
    }

    // التحقق من حجم الملف (10 MB كحد أقصى)
    const MAX_SIZE = 10 * 1024 * 1024
    if (file.size > MAX_SIZE) {
      return NextResponse.json({
        error: 'حجم الملف يتجاوز 10 ميجابايت'
      }, { status: 400 })
    }

    // التأكد من وجود مجلد receipts
    const receiptsDir = path.join(process.cwd(), 'public', 'receipts')
    try {
      await fs.access(receiptsDir)
    } catch {
      await fs.mkdir(receiptsDir, { recursive: true })
    }

    // توليد اسم فريد للملف
    const ext = path.extname(file.name) || `.${file.type.split('/')[1]}`
    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 10)
    const filename = `receipt-${timestamp}-${randomStr}${ext}`
    const filepath = path.join(receiptsDir, filename)

    // كتابة الملف
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await fs.writeFile(filepath, buffer)

    // URL الصورة (relative path)
    const imageUrl = `/receipts/${filename}`

    // تسجيل في سجل الأحداث
    await logAudit({
      req,
      user,
      action: 'wallet_topup',
      entityType: 'customer',
      description: `رفع صورة إشعار تحويل بنكي: ${filename} (${file.size} bytes)`,
      metadata: {
        action: 'upload_receipt',
        filename,
        originalName: file.name,
        size: file.size,
        type: file.type,
        imageUrl,
      },
    })

    return NextResponse.json({
      success: true,
      url: imageUrl,
      filename,
      size: file.size,
    }, { status: 201 })
  } catch (error) {
    console.error('Receipt upload error:', error)
    return NextResponse.json({
      error: 'فشل في رفع الصورة'
    }, { status: 500 })
  }
}
