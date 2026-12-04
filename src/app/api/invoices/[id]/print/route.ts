import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, unauthorizedResponse } from '@/lib/session'
import { RESTAURANT_INFO } from '@/lib/restaurant'

function formatCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('ar-SD', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount || 0)
  return `${formatted} ج.س`
}

function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('ar-SD', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function paymentMethodLabel(method: string): string {
  switch (method) {
    case 'cash': return 'نقداً'
    case 'card': return 'بطاقة'
    case 'transfer': return 'تحويل'
    case 'wallet': return 'محفظة'
    case 'credit': return 'آجل'
    default: return method
  }
}

// GET /api/invoices/[id]/print
// صفحة طباعة حرارية (80mm) للفاتورة - تُفتح في نافذة منفصلة وتطبع تلقائياً
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // الفاتورة للطباعة - يمكن الوصول بدون مصادقة (لأن window.open لا يرسل headers)
    // لكن نتحقق من أن المعرف صالح
    const { id } = await params

    const invoice = await db.invoice.findUnique({
      where: { id },
      include: { items: true },
    })

    if (!invoice) {
      return new NextResponse('الفاتورة غير موجودة', { status: 404 })
    }

    const itemsHtml = invoice.items.map(item => `
      <tr>
        <td class="name">${escapeHtml(item.name)}</td>
        <td class="qty">${item.quantity}</td>
        <td class="price">${formatCurrency(item.price)}</td>
        <td class="total">${formatCurrency(item.total)}</td>
      </tr>
    `).join('')

    const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>فاتورة ${escapeHtml(invoice.invoiceNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Cairo', 'Tahoma', 'Segoe UI', sans-serif;
      width: 76mm;
      margin: 0 auto;
      padding: 2mm;
      font-size: 11px;
      color: #000;
      background: #fff;
    }
    .header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 4mm; margin-bottom: 3mm; }
    .header .name { font-size: 16px; font-weight: bold; }
    .header .sub { font-size: 12px; font-weight: bold; margin-top: 1mm; }
    .header .addr { font-size: 10px; margin-top: 1mm; }
    .header .phones { font-size: 11px; font-weight: bold; margin-top: 1mm; }
    .info { margin-bottom: 3mm; font-size: 11px; }
    .info div { display: flex; justify-content: space-between; padding: 0.5mm 0; }
    .info .label { color: #555; }
    table { width: 100%; border-collapse: collapse; margin: 2mm 0; }
    thead th {
      text-align: right;
      font-size: 10px;
      border-bottom: 1px dashed #000;
      padding: 1mm 0;
      font-weight: bold;
    }
    tbody td {
      font-size: 10px;
      padding: 1mm 0;
      border-bottom: 1px dotted #ccc;
    }
    td.name { width: 45%; }
    td.qty { width: 12%; text-align: center; }
    td.price { width: 20%; text-align: center; }
    td.total { width: 23%; text-align: left; font-weight: bold; }
    .totals { margin-top: 2mm; }
    .totals div { display: flex; justify-content: space-between; padding: 0.8mm 0; font-size: 11px; }
    .totals .grand {
      border-top: 1px dashed #000;
      margin-top: 1mm;
      padding-top: 1.5mm;
      font-size: 14px;
      font-weight: bold;
    }
    .footer { text-align: center; margin-top: 4mm; padding-top: 2mm; border-top: 1px dashed #000; font-size: 10px; }
    .footer .thanks { font-weight: bold; margin-bottom: 1mm; }
    .actions { text-align: center; margin-top: 4mm; }
    .actions button {
      font-family: inherit;
      font-size: 12px;
      padding: 2mm 4mm;
      margin: 0 1mm;
      cursor: pointer;
      border: 1px solid #000;
      background: #fff;
      border-radius: 2mm;
    }
    .actions button.primary { background: #000; color: #fff; }
    @media print {
      body { width: 76mm; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="name">${RESTAURANT_INFO.name}</div>
    <div class="sub">${RESTAURANT_INFO.subtitle}</div>
    <div class="addr">${RESTAURANT_INFO.address}</div>
    <div class="phones">ت: ${RESTAURANT_INFO.phones.join(' - ')}</div>
  </div>
  <div class="info">
    <div><span class="label">رقم الفاتورة:</span><span>${escapeHtml(invoice.invoiceNumber)}</span></div>
    <div><span class="label">التاريخ:</span><span>${formatDateTime(invoice.createdAt)}</span></div>
    ${invoice.customerName ? `<div><span class="label">الزبون:</span><span>${escapeHtml(invoice.customerName)}</span></div>` : ''}
    ${invoice.customerPhone ? `<div><span class="label">الهاتف:</span><span dir="ltr">${escapeHtml(invoice.customerPhone)}</span></div>` : ''}
    ${invoice.tableNumber ? `<div><span class="label">الطاولة:</span><span>${escapeHtml(invoice.tableNumber)}</span></div>` : ''}
    <div><span class="label">الدفع:</span><span>${paymentMethodLabel(invoice.paymentMethod)}</span></div>
  </div>
  <table>
    <thead>
      <tr>
        <th class="name">الصنف</th>
        <th class="qty">كمية</th>
        <th class="price">سعر</th>
        <th class="total">إجمالي</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>المجموع الفرعي:</span><span>${formatCurrency(invoice.subtotal)}</span></div>
    ${invoice.taxAmount > 0 ? `<div><span>ضريبة (${invoice.taxRate}%):</span><span>${formatCurrency(invoice.taxAmount)}</span></div>` : ''}
    ${invoice.discount > 0 ? `<div><span>خصم:</span><span>- ${formatCurrency(invoice.discount)}</span></div>` : ''}
    <div class="grand"><span>الإجمالي:</span><span>${formatCurrency(invoice.total)}</span></div>
    <div><span>المدفوع:</span><span>${formatCurrency(invoice.paidAmount)}</span></div>
    ${invoice.change > 0 ? `<div><span>الباقي:</span><span>${formatCurrency(invoice.change)}</span></div>` : ''}
  </div>
  ${invoice.notes ? `<div style="margin-top:2mm;font-size:10px;"><b>ملاحظات:</b> ${escapeHtml(invoice.notes)}</div>` : ''}
  <div class="footer">
    <div class="thanks">شكراً لزيارتكم</div>
    <div>ننتظر عودتكم</div>
    <div style="margin-top:1mm;">${RESTAURANT_INFO.name}</div>
  </div>
  <div class="actions">
    <button class="primary" onclick="window.print()">طباعة</button>
    <button onclick="window.close()">إغلاق</button>
  </div>
  <script>
    // محاولة الطباعة التلقائية بعد تحميل الصفحة
    window.addEventListener('load', function() {
      setTimeout(function() {
        try { window.print(); } catch (e) {}
      }, 400);
    });
  </script>
</body>
</html>`

    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    })
  } catch (error: any) {
    console.error('Error printing invoice:', error)
    return new NextResponse(error.message || 'فشل في طباعة الفاتورة', { status: 500 })
  }
}

// تحويل أحرف HTML الخطرة
function escapeHtml(text: string | null | undefined): string {
  if (!text) return ''
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}
