import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 200));
  });
  page.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل الدخول
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 1000) || 'empty');
  console.log('بعد تسجيل الدخول:');
  console.log(bodyText);
  console.log('\nErrors:', errors.length);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
