import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  
  console.log('=== فحص تبويبات الكاشير ===');
  const tabs = ['إنشاء طلب', 'تنتظر الدفع', 'تتبع', 'مدفوعات'];
  tabs.forEach(t => {
    console.log(`  ${bodyText.includes(t) ? '✅' : '⚠️'} ${t}`);
  });
  
  console.log(`\n  كود الكاشير معروض: ${bodyText.includes('C00') ? '✅' : '⚠️'}`);
  
  // فحص الأزرار
  const buttons = await page.evaluate(() => 
    Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '').filter(t => t).slice(0, 15)
  );
  console.log(`\nأزرار: ${JSON.stringify(buttons.slice(0, 10))}`);
  
  // فحص المنيو (تبويب 1)
  console.log(`\n=== فحص تبويب 'إنشاء طلب' ===`);
  const hasMenu = bodyText.includes('مشويات') || bodyText.includes('أطباق') || bodyText.includes('حلويات');
  console.log(`  المنيو يظهر: ${hasMenu ? '✅' : '⚠️'}`);
  const hasCart = bodyText.includes('السلة') || bodyText.includes('سلة');
  console.log(`  السلة موجودة: ${hasCart ? '✅' : '⚠️'}`);
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
