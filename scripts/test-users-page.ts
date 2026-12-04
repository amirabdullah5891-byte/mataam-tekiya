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
  
  // تسجيل دخول admin
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  // الذهاب لصفحة المستخدمين
  const usersLink = await page.$('button:has-text("المستخدمون")');
  if (usersLink) {
    await usersLink.click();
    await page.waitForTimeout(5000);
    
    const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || '');
    console.log('محتوى صفحة المستخدمين:');
    console.log(bodyText.slice(0, 300));
    console.log(`\nأخطاء: ${errors.length}`);
    errors.slice(0, 5).forEach(e => console.log(' -', e));
  } else {
    console.log('⚠️ لم يجد رابط المستخدمين');
  }
  
  await browser.close();
})();
