import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  
  // === 1. اختبار طباعة الفاتورة بدون مصادقة ===
  console.log('=== 1. اختبار طباعة الفاتورة ===');
  const page = await browser.newPage();
  
  // محاولة فتح صفحة طباعة فاتورة مباشرة (بدون token)
  const response = await page.goto('https://mataam-tekiya.vercel.app/api/invoices/cmx93pxdu0004ld082gvj8w3o/print', { waitUntil: 'networkidle', timeout: 15000 });
  const status = response?.status();
  const title = await page.title();
  console.log(`  HTTP ${status}`);
  console.log(`  العنوان: ${title}`);
  console.log(`  ${status === 200 ? '✅ تعمل بدون مصادقة' : '⚠️ مشكلة'}`);
  await page.close();
  
  // === 2. اختبار واجهة الكاشير ===
  console.log('\n=== 2. اختبار واجهة الكاشير ===');
  const cashierPage = await browser.newPage();
  const errors: string[] = [];
  cashierPage.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await cashierPage.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await cashierPage.waitForTimeout(2000);
  await cashierPage.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await cashierPage.fill('input[type="password"]', 'test123');
  await cashierPage.click('button[type="submit"]');
  await cashierPage.waitForTimeout(5000);
  
  // تبويب تنتظر الدفع
  await cashierPage.click('button:has-text("تنتظر الدفع")');
  await cashierPage.waitForTimeout(3000);
  
  const pendingText = await cashierPage.evaluate(() => document.body?.innerText || '');
  console.log(`  رسالة المحاسبة: ${pendingText.includes('محاسبة') ? '✅' : '⚠️'}`);
  console.log(`  فلترة طلباتي: ${pendingText.includes('طلباتي') ? '✅' : '⚠️'}`);
  
  // فحص ثبات المنيو
  await cashierPage.click('button:has-text("إنشاء طلب")');
  await cashierPage.waitForTimeout(5000);
  const dishes1 = await cashierPage.evaluate(() => document.querySelectorAll('[class*="aspect-video"]').length);
  await cashierPage.waitForTimeout(5000);
  const dishes2 = await cashierPage.evaluate(() => document.querySelectorAll('[class*="aspect-video"]').length);
  console.log(`  ثبات المنيو: ${dishes1 === dishes2 ? '✅ ثابت' : '⚠️ يرتجف'} (${dishes1}→${dishes2})`);
  
  console.log(`\n  أخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  await cashierPage.close();
  
  // === 3. اختبار المنيو العام ===
  console.log('\n=== 3. اختبار المنيو العام ===');
  const menuPage = await browser.newPage();
  await menuPage.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await menuPage.waitForTimeout(8000);
  
  const menuText = await menuPage.evaluate(() => document.body?.innerText || '');
  console.log(`  المنيو يعمل: ${menuText.includes('مشويات') || menuText.includes('أطباق') ? '✅' : '⚠️'}`);
  
  // فحص حقل كود الكاشير
  // محاولة فتح السلة
  const addBtns = await menuPage.$$('button:has-text("إضافة")');
  if (addBtns.length > 0) {
    await addBtns[0].click();
    await menuPage.waitForTimeout(1500);
    
    // فتح السلة
    const cartBtn = await menuPage.$('button:has-text("صنع")') || await menuPage.$('button:has-text("items")') || await menuPage.$('button:has-text("صنف")');
    if (cartBtn) {
      await cartBtn.click();
      await menuPage.waitForTimeout(2000);
      
      // فتح checkout
      const checkoutBtn = await menuPage.$('button:has-text("متابعة"), button:has-text("إتمام"), button:has-text("checkout")');
      if (checkoutBtn) {
        await checkoutBtn.click();
        await menuPage.waitForTimeout(2000);
        
        const cashierField = await menuPage.$('#cashierCode');
        console.log(`  حقل كود الكاشير: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
      }
    }
  }
  
  await menuPage.close();
  
  await browser.close();
  console.log('\n=== ✅ تم الاختبار ===');
})();
