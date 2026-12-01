import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  // الانتقال لتبويب الطلبات
  const ordersTab = await page.$('button:has-text("الطلبات")');
  if (ordersTab) {
    await ordersTab.click();
    await page.waitForTimeout(3000);
    
    // فحص وجود أزرار الفاتورة (Receipt)
    const receiptButtons = await page.$$('button[title="استخراج فاتورة"]');
    const receiptIcons = await page.$$('button svg.lucide-receipt');
    
    console.log(`أزرار استخراج فاتورة: ${receiptButtons.length}`);
    console.log(`أيقونات Receipt: ${receiptIcons.length}`);
    
    // فحص عدم وجود أزرار تحضير/جاهز
    const allButtons = await page.evaluate(() => 
      Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '').filter(t => t)
    );
    const hasPreparing = allButtons.some(b => b.includes('بدء التحضير'));
    const hasReady = allButtons.some(b => b.includes('جاهز') && !b.includes('جاهز للتقديم'));
    console.log(`يحتوي أزرار تحضير: ${hasPreparing ? 'نعم (مشكلة)' : 'لا ✅'}`);
    console.log(`يحتوي أزرار جاهز: ${hasReady ? 'نعم (مشكلة)' : 'لا ✅'}`);
    
    // فحص وجود زر محاسبة
    const payButtons = await page.$$('button:has-text("محاسبة")');
    console.log(`أزرار محاسبة: ${payButtons.length}`);
  }
  
  await browser.close();
})();
