import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل دخول كاشير
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(4000);
  
  // الانتقال لتبويب الطلبات
  const ordersTab = await page.$('button:has-text("الطلبات")');
  if (ordersTab) {
    await ordersTab.click();
    await page.waitForTimeout(3000);
    
    const text = await page.evaluate(() => document.body?.innerText || '');
    
    console.log('=== محتوى تبويب الطلبات ===');
    console.log(text.slice(0, 800));
    
    // فحص وجود الطلبات
    const hasOrders = text.includes('ORD-') || text.includes('INV-');
    const hasViewButton = await page.$('button:has-text("محاسبة")') || await page.$('[aria-label*="عرض"]');
    const viewButtons = await page.$$('button svg[class*="h-4 w-4"]');
    
    console.log(`\n=== فحص الميزات ===`);
    console.log(`  ${hasOrders ? '✅' : '⚠️'} توجد طلبات`);
    console.log(`  ${viewButtons.length > 0 ? '✅' : '⚠️'} أزرار عرض ومحاسبة (${viewButtons.length})`);
    
    // اختبار فتح تفاصيل أول طلب
    const firstViewBtn = await page.$('button:has-text("محاسبة")');
    if (firstViewBtn) {
      await firstViewBtn.click();
      await page.waitForTimeout(2000);
      const dialogText = await page.evaluate(() => document.body?.innerText || '');
      const hasDialog = dialogText.includes('محاسبة الطلب') || dialogText.includes('المطلوب');
      console.log(`  ${hasDialog ? '✅' : '⚠️'} فتح Dialog المحاسبة`);
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
