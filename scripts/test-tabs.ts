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
  
  // فحص القائمة الجانبية - البحث عن الروابط
  const sidebarItems = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('button, a'));
    return items
      .map(b => b.textContent?.trim() || '')
      .filter(t => t.length > 0 && t.length < 50)
      .slice(0, 40);
  });
  
  console.log('عناصر القائمة الجانبية:');
  sidebarItems.forEach(item => console.log(' -', item));
  
  // محاولة النقر على "الورديات"
  const shiftLink = await page.$('text=الورديات');
  if (shiftLink) {
    await shiftLink.click();
    await page.waitForTimeout(2000);
    const shiftText = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || '');
    console.log('\nصفحة الورديات:');
    console.log(shiftText);
  } else {
    console.log('\n⚠️ لم يجد رابط الورديات');
  }
  
  console.log('\nErrors:', errors.length);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
