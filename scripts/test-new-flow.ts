import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  
  // === 1. اختبار المنيو - هل يوجد حقل كود الكاشير؟ ===
  console.log('=== 1. اختبار المنيو - حقل كود الكاشير ===');
  const menuPage = await browser.newPage();
  const menuErrors: string[] = [];
  menuPage.on('pageerror', err => menuErrors.push(err.message.slice(0, 200)));
  
  await menuPage.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await menuPage.waitForTimeout(8000);
  
  // البحث عن حقل كود الكاشير
  const cashierField = await menuPage.$('#cashierCode');
  console.log(`  حقل كود الكاشير: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
  
  if (cashierField) {
    // فحص الخيارات
    const options = await menuPage.evaluate(() => {
      const select = document.getElementById('cashierCode') as HTMLSelectElement
      return Array.from(select.options).map(o => o.textContent?.trim() || '')
    })
    console.log(`  خيارات الكاشير: ${options.length > 1 ? '✅' : '⚠️'} (${options.join('، ')})`)
  }
  
  console.log(`  أخطاء: ${menuErrors.length}`)
  await menuPage.close()
  
  // === 2. اختبار واجهة الكاشير ===
  console.log('\n=== 2. اختبار واجهة الكاشير الجديدة ===')
  const cashierPage = await browser.newPage()
  const cashierErrors: string[] = []
  cashierPage.on('pageerror', err => cashierErrors.push(err.message.slice(0, 200)))
  
  await cashierPage.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 })
  await cashierPage.waitForTimeout(2000)
  await cashierPage.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1')
  await cashierPage.fill('input[type="password"]', 'test123')
  await cashierPage.click('button[type="submit"]')
  await cashierPage.waitForTimeout(5000)
  
  const cashierText = await cashierPage.evaluate(() => document.body?.innerText || '')
  
  // فحص الميزات الجديدة
  console.log(`  واجهة الكاشير: ${cashierText.includes('واجهة الكاشير') || cashierText.includes('كاشير') ? '✅' : '⚠️'}`)
  console.log(`  كود الكاشير معروض: ${cashierText.includes('C00') ? '✅' : '⚠️'}`)
  console.log(`  تبويب 'تنتظر الدفع': ${cashierText.includes('تنتظر الدفع') || cashierText.includes('الدفع') ? '✅' : '⚠️'}`)
  console.log(`  تبويب 'تتبع الطلبات': ${cashierText.includes('تتبع') ? '✅' : '⚠️'}`)
  
  // فحص عدم وجود المنيو (لم يعد للكاشير منيو)
  const hasMenu = cashierText.includes('المنيو') || cashierText.includes('السلة')
  console.log(`  لا يوجد منيو/سلة: ${!hasMenu ? '✅' : '⚠️ (موجود!)'}`)
  
  // فحص الأزرار
  const buttons = await cashierPage.evaluate(() => 
    Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '').filter(t => t).slice(0, 15)
  )
  console.log(`  أزرار: ${JSON.stringify(buttons.slice(0, 8))}`)
  
  console.log(`  أخطاء: ${cashierErrors.length}`)
  await cashierPage.close()
  
  await browser.close()
  console.log('\n=== ✅ تم الاختبار ===')
})()
