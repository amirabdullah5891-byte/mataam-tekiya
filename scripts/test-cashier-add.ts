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
  
  // التأكد من أننا في تبويب "إنشاء طلب"
  const posTab = await page.$('button:has-text("إنشاء طلب")');
  if (posTab) {
    await posTab.click();
    await page.waitForTimeout(3000);
  }
  
  // البحث عن أزرار Plus (إضافة)
  const plusButtons = await page.$$('button:has(svg.lucide-plus)');
  console.log(`أزرار الإضافة (Plus): ${plusButtons.length}`);
  
  if (plusButtons.length > 0) {
    // النقر على أول زر
    await plusButtons[0].click();
    await page.waitForTimeout(2000);
    
    // فحص السلة
    const bodyText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`السلة تحتوي على بند: ${!bodyText.includes('السلة فارغة') ? '✅' : '⚠️'}`);
    
    // فحص إذا فُتح dialog التخصيص
    const hasDialog = await page.$('[role="dialog"]');
    console.log(`Dialog التخصيص مفتوح: ${hasDialog ? '✅' : 'لا (طبق بسيط)'}`);
    
    // فحص عدد البنود في السلة
    const cartBadge = await page.$('button:has-text("السلة") + * , [class*="badge"]');
    const cartText = await page.evaluate(() => {
      const text = document.body?.innerText || '';
      const match = text.match(/السلة\s*(\d+)/);
      return match ? match[1] : '0';
    });
    console.log(`عدد البنود في السلة: ${cartText}`);
    
    // محاولة إرسال الطلب
    const sendBtn = await page.$('button:has-text("إرسال الطلب")');
    if (sendBtn) {
      const isDisabled = await sendBtn.getAttribute('disabled');
      console.log(`زر إرسال الطلب: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
