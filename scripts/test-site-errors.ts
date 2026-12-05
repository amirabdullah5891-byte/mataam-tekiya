import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
  });
  
  // فحص الصفحة الرئيسية
  console.log('=== 1. الصفحة الرئيسية ===');
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(8000);
  console.log(`  أخطاء page: ${errors.length}`);
  errors.forEach(e => console.log(`  - ${e}`));
  console.log(`  أخطاء console: ${consoleErrors.length}`);
  consoleErrors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  // فحص المنيو
  errors.length = 0;
  consoleErrors.length = 0;
  console.log('\n=== 2. صفحة المنيو ===');
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  console.log(`  أخطاء page: ${errors.length}`);
  errors.forEach(e => console.log(`  - ${e}`));
  console.log(`  أخطاء console: ${consoleErrors.length}`);
  consoleErrors.slice(0, 5).forEach(e => console.log(`  - ${e}`));
  
  // فحص الكشك
  errors.length = 0;
  consoleErrors.length = 0;
  console.log('\n=== 3. صفحة الكشك ===');
  await page.goto('https://mataam-tekiya.vercel.app/kiosk', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(5000);
  console.log(`  أخطاء page: ${errors.length}`);
  errors.forEach(e => console.log(`  - ${e}`));
  console.log(`  أخطاء console: ${consoleErrors.length}`);
  consoleErrors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  // فحص تسجيل دخول الكاشير
  errors.length = 0;
  consoleErrors.length = 0;
  console.log('\n=== 4. واجهة الكاشير ===');
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(8000);
  console.log(`  أخطاء page: ${errors.length}`);
  errors.forEach(e => console.log(`  - ${e}`));
  console.log(`  أخطاء console: ${consoleErrors.length}`);
  consoleErrors.slice(0, 5).forEach(e => console.log(`  - ${e}`));
  
  // فحص تطبيق الجوال
  errors.length = 0;
  consoleErrors.length = 0;
  console.log('\n=== 5. تطبيق الجوال ===');
  await page.goto('https://mataam-tekiya.vercel.app/mobile-app', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(5000);
  console.log(`  أخطاء page: ${errors.length}`);
  errors.forEach(e => console.log(`  - ${e}`));
  console.log(`  أخطاء console: ${consoleErrors.length}`);
  consoleErrors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  await browser.close();
  console.log('\n=== ✅ انتهى الفحص ===');
})();
