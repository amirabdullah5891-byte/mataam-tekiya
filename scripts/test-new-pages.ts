import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل الدخول
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  
  const tabsToTest = ['بطاقات الأطباق', 'الموظفون', 'السندات المالية', 'أوامر الشراء', 'أوامر المخزون'];
  
  for (const tabName of tabsToTest) {
    const link = await page.$(`text=${tabName}`);
    if (link) {
      await link.click();
      await page.waitForTimeout(2000);
      const text = await page.evaluate(() => document.body?.innerText?.slice(0, 200) || '');
      console.log(`\n📄 ${tabName}:`);
      console.log(text.split('\n').slice(0, 3).join(' | '));
    } else {
      console.log(`\n⚠️ ${tabName}: لم يُجد الرابط`);
    }
  }
  
  console.log('\n\nTotal errors:', errors.length);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
