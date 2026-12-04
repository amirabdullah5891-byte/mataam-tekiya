import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  // عد البطاقات عدة مرات للتأكد من الثبات
  console.log('=== اختبار ثبات المنيو ===\n');
  
  for (let i = 1; i <= 4; i++) {
    const dishCount = await page.evaluate(() => 
      document.querySelectorAll('[class*="aspect-video"]').length
    );
    const cartText = await page.evaluate(() => document.body?.innerText || '');
    const hasMenu = cartText.includes('مشويات') || cartText.includes('أطباق');
    console.log(`الفحص ${i} (${i*3}ث): ${dishCount} طبق | المنيو ${hasMenu ? '✅ ثابت' : '⚠️ مختفي'}`);
    await page.waitForTimeout(3000);
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
