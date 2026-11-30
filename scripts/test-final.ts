import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 250)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل الدخول
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  
  // فحص القائمة الجانبية
  const sidebarText = await page.evaluate(() => document.body?.innerText || '');
  console.log('=== القائمة الجانبية تحتوي على: ===');
  ['الأصول الثابتة', 'الحسابات المالية', 'القيود المحاسبية', 'سجل SMS', 'الإعدادات'].forEach(item => {
    console.log(`  ${sidebarText.includes(item) ? '✅' : '❌'} ${item}`);
  });
  
  // اختبار كل صفحة جديدة
  const newTabs = ['الأصول الثابتة', 'الحسابات المالية', 'القيود المحاسبية', 'سجل SMS', 'الإعدادات'];
  for (const tab of newTabs) {
    errors.length = 0;
    const link = await page.$(`text=${tab}`);
    if (link) {
      await link.click();
      await page.waitForTimeout(2000);
      const text = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || '');
      const hasContent = text.length > 100;
      console.log(`\n📄 ${tab}: ${hasContent ? '✅ يعمل' : '⚠️ فارغ'}`);
      if (errors.length > 0) console.log(`   ⚠️ أخطاء: ${errors[0]}`);
    } else {
      console.log(`\n❌ ${tab}: غير موجود في القائمة`);
    }
  }
  
  await browser.close();
})();
