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
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  // البحث عن البطاقات بـ class يحتوي على "overflow-hidden" (نمط MenuItemCard)
  const dishCards = await page.$$('.grid > .overflow-hidden, .grid > [class*="overflow-hidden"]');
  console.log(`بطاقات الأطباق: ${dishCards.length}`);
  
  // أو البحث عن img داخل grid
  const dishImgs = await page.$$('.grid img');
  console.log(`صور الأطباق: ${dishImgs.length}`);
  
  if (dishImgs.length > 0) {
    // النقر على زر Plus بجانب الصورة
    const dishCard = await dishImgs[0].evaluateHandle(el => el.closest('[class*="card"]'));
    const addBtn = await dishCard.evaluateHandle((el: any) => el.querySelector('button'));
    if (addBtn) {
      await addBtn.click();
      await page.waitForTimeout(2000);
      
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      const cartHasItems = !bodyText.includes('السلة فارغة');
      console.log(`السلة تحتوي على بند: ${cartHasItems ? '✅' : '⚠️'}`);
      
      if (cartHasItems) {
        const sendBtn = await page.$('button:has-text("إرسال الطلب")');
        const isDisabled = await sendBtn?.getAttribute('disabled');
        console.log(`زر إرسال الطلب: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
      }
    }
  }
  
  await browser.close();
})();
