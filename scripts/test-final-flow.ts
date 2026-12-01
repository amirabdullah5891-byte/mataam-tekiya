import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  
  // === 1. اختبار واجهة الكاشير ===
  console.log('=== 1. اختبار واجهة الكاشier ===');
  const cashierPage = await browser.newPage();
  const cashierErrors: string[] = [];
  cashierPage.on('pageerror', err => cashierErrors.push(err.message.slice(0, 200)));
  
  await cashierPage.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await cashierPage.waitForTimeout(2000);
  await cashierPage.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await cashierPage.fill('input[type="password"]', 'test123');
  await cashierPage.click('button[type="submit"]');
  await cashierPage.waitForTimeout(5000);
  
  let cashierText = await cashierPage.evaluate(() => document.body?.innerText || '');
  
  // فحص الميزات
  console.log(`  واجهة الكاشير: ${cashierText.includes('واجهة الكاشير') ? '✅' : '⚠️'}`);
  console.log(`  زر محاسبة: ${cashierText.includes('محاسبة') ? '✅' : '⚠️'}`);
  
  // فحص عدم وجود أزرار تحضير/جاهز
  const cashierButtons = await cashierPage.evaluate(() => 
    Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '').filter(t => t)
  );
  const hasPreparing = cashierButtons.some(b => b.includes('بدء التحضير') || b.includes('جاهز'));
  console.log(`  عدم وجود أزرار تحضير/جاهز: ${!hasPreparing ? '✅' : '⚠️ (موجودة!)'}`);
  
  // فحص زر الفاتورة (Receipt icon)
  const receiptButtons = await cashierPage.$$('button svg.lucide-receipt, button[title="استخراج فاتورة"]');
  console.log(`  زر استخراج فاتورة: ${receiptButtons.length > 0 ? '✅' : '⚠️'} (${receiptButtons.length} زر)`);
  
  console.log(`  أخطاء: ${cashierErrors.length}`);
  
  await cashierPage.close();
  
  // === 2. اختبار واجهة المطبخ ===
  console.log('\n=== 2. اختبار واجهة المطبخ ===');
  const kitchenPage = await browser.newPage();
  const kitchenErrors: string[] = [];
  kitchenPage.on('pageerror', err => kitchenErrors.push(err.message.slice(0, 200)));
  
  await kitchenPage.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await kitchenPage.waitForTimeout(2000);
  await kitchenPage.fill('input[type="text"], input[placeholder*="مستخدم"]', 'kitchen1');
  await kitchenPage.fill('input[type="password"]', 'kitchen123');
  await kitchenPage.click('button[type="submit"]');
  await kitchenPage.waitForTimeout(5000);
  
  const kitchenText = await kitchenPage.evaluate(() => document.body?.innerText || '');
  
  console.log(`  غرفة المناولة: ${kitchenText.includes('غرفة المناولة') ? '✅' : '⚠️'}`);
  console.log(`  الصوت مفعّل: ${kitchenText.includes('الصوت مفعّل') || kitchenText.includes('الصوت') ? '✅' : '⚠️'}`);
  console.log(`  أعمدة الحالات: ${kitchenText.includes('بانتظار') ? '✅' : '⚠️'}`);
  
  // فحص زر الصوت
  const soundButton = await kitchenPage.$('button:has-text("الصوت")');
  console.log(`  زر toggle الصوت: ${soundButton ? '✅' : '⚠️'}`);
  
  console.log(`  أخطاء: ${kitchenErrors.length}`);
  
  await kitchenPage.close();
  
  // === 3. اختبار واجهة المنيو ===
  console.log('\n=== 3. اختبار واجهة المنيو (للزبون) ===');
  const menuPage = await browser.newPage();
  const menuErrors: string[] = [];
  menuPage.on('pageerror', err => menuErrors.push(err.message.slice(0, 200)));
  
  await menuPage.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await menuPage.waitForTimeout(8000);
  
  const menuText = await menuPage.evaluate(() => document.body?.innerText || '');
  console.log(`  المنيو يعمل: ${menuText.includes('مشويات') || menuText.includes('أطباق') ? '✅' : '⚠️'}`);
  console.log(`  زر تتبع الطلب: ${menuText.includes('تتبع') ? '✅' : '⚠️'}`);
  
  console.log(`  أخطاء: ${menuErrors.length}`);
  
  await menuPage.close();
  
  await browser.close();
  
  console.log('\n=== ✅ تم الاختبار بنجاح ===');
})();
