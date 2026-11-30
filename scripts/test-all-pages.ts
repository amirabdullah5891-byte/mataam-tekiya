import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 250)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 250)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل الدخول
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  
  const tabsToTest = [
    'الورديات', 'الكوبونات', 'نقاط الولاء',
    'بطاقات الأطباق', 'الموظفون', 'السندات المالية',
    'أوامر الشراء', 'أوامر المخزون'
  ];
  
  for (const tabName of tabsToTest) {
    errors.length = 0;
    const link = await page.$(`text=${tabName}`);
    if (link) {
      await link.click();
      await page.waitForTimeout(2000);
      const text = await page.evaluate(() => document.body?.innerText?.slice(0, 300) || '');
      const hasError = text.includes('Error') || text.includes('خطأ') || text.length < 50;
      console.log(`\n📄 ${tabName}: ${hasError ? '⚠️ مشكلة' : '✅ يعمل'}`);
      if (text.length > 0) console.log(`   النص: ${text.slice(0, 100).replace(/\n/g, ' | ')}`);
      if (errors.length > 0) console.log(`   أخطاء: ${errors[0]}`);
    } else {
      console.log(`\n❌ ${tabName}: لم يُجد الرابط`);
    }
  }
  
  await browser.close();
})();
