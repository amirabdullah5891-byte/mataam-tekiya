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
  
  // النقر على أول زر إضافة (داخل بطاقة طبق)
  // البحث عن زر Plus داخل بطافة ذات aspect-video
  const addBtn = await page.evaluate(() => {
    const cards = document.querySelectorAll('[class*="aspect-video"]');
    if (cards.length === 0) return null;
    const card = cards[0].closest('[class*="card"]') || cards[0].parentElement;
    const btn = card?.querySelector('button');
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  });
  console.log(`تم النقر على زر الإضافة: ${addBtn ? '✅' : '⚠️'}`);
  await page.waitForTimeout(2000);
  
  // فحص السلة
  const cartText = await page.evaluate(() => document.body?.innerText || '');
  const cartHasItems = !cartText.includes('السلة فارغة');
  console.log(`السلة تحتوي على بند: ${cartHasItems ? '✅' : '⚠️'}`);
  
  if (cartHasItems) {
    // فحص زر الإرسال
    const sendBtn = await page.$('button:has-text("إرسال الطلب")');
    const isDisabled = await sendBtn?.getAttribute('disabled');
    console.log(`زر إرسال الطلب: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
    
    // محاولة الإرسال
    if (!isDisabled) {
      await sendBtn?.click();
      await page.waitForTimeout(3000);
      
      const afterSubmit = await page.evaluate(() => document.body?.innerText || '');
      const hasSuccess = afterSubmit.includes('تم') || afterSubmit.includes('نجاح') || afterSubmit.includes('ORD');
      console.log(`تم إرسال الطلب: ${hasSuccess ? '✅' : '⚠️'}`);
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
