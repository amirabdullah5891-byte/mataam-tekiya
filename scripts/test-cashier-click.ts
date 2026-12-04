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
  
  // تبويب إنشاء طلب
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  // النقر على أول card (طبق)
  const cards = await page.$$('.grid > div');
  console.log(`عدد البطاقات في الشبكة: ${cards.length}`);
  
  if (cards.length > 0) {
    // البحث عن زر داخل البطاقة
    const firstCardBtn = await cards[0].$('button');
    if (firstCardBtn) {
      const btnText = await firstCardBtn.textContent();
      console.log(`الزر الأول: "${btnText?.trim()}"`);
      
      await firstCardBtn.click();
      await page.waitForTimeout(2000);
      
      // فحص السلة
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      const cartHasItems = !bodyText.includes('السلة فارغة');
      console.log(`السلة تحتوي على بند: ${cartHasItems ? '✅' : '⚠️'}`);
      
      if (cartHasItems) {
        // فحص زر الإرسال
        const sendBtn = await page.$('button:has-text("إرسال الطلب")');
        const isDisabled = await sendBtn?.getAttribute('disabled');
        console.log(`زر إرسال الطلب: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
      }
    }
  }
  
  await browser.close();
})();
