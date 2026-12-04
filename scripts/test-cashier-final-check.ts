import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 300)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  // فحص كل التبويبات
  console.log('=== فحص شامل ===\n');
  
  // 1. تبويب إنشاء طلب
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  let text = await page.evaluate(() => document.body?.innerText || '');
  console.log('1. تبويب إنشاء طلب:');
  console.log(`   ✅ المنيو: ${text.includes('مشويات') ? 'يظهر' : '⚠️'}`);
  console.log(`   ✅ السلة: ${text.includes('السلة') ? 'تظهر' : '⚠️'}`);
  console.log(`   ✅ بيانات الزبون: ${text.includes('بيانات الزبون') || text.includes('الاسم') ? 'تظهر' : '⚠️'}`);
  console.log(`   ✅ زر إرسال الطلب: ${text.includes('إرسال الطلب') ? 'موجود' : '⚠️'}`);
  
  // 2. تبويب تنتظر الدفع
  await page.click('button:has-text("تنتظر الدفع")');
  await page.waitForTimeout(3000);
  text = await page.evaluate(() => document.body?.innerText || '');
  console.log('\n2. تبويب تنتظر الدفع:');
  console.log(`   ✅ رسالة المحاسبة: ${text.includes('محاسبة') ? 'تظهر' : '⚠️'}`);
  console.log(`   ✅ فلترة: ${text.includes('طلباتي') || text.includes('الكل') ? 'تظهر' : '⚠️'}`);
  
  // 3. تبويب تتبع
  await page.click('button:has-text("تتبع")');
  await page.waitForTimeout(3000);
  text = await page.evaluate(() => document.body?.innerText || '');
  console.log('\n3. تبويب تتبع الطلبات:');
  console.log(`   ✅ المحتوى: ${text.length > 200 ? 'يظهر' : '⚠️'}`);
  
  // 4. تبويب مدفوعات
  await page.click('button:has-text("مدفوعات")');
  await page.waitForTimeout(3000);
  text = await page.evaluate(() => document.body?.innerText || '');
  console.log('\n4. تبويب مدفوعات اليوم:');
  console.log(`   ✅ المحتوى: ${text.length > 200 ? 'يظهر' : '⚠️'}`);
  
  // 5. كود الكاشير
  text = await page.evaluate(() => document.body?.innerText || '');
  console.log(`\n5. كود الكاشير: ${text.includes('C00') ? '✅ معروض' : '⚠️'}`);
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 5).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
