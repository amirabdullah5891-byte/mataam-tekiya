import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(8000);
  
  // إضافة طبق للسلة
  const addButtons = await page.$$('button:has-text("إضافة")');
  console.log(`أزرار إضافة: ${addButtons.length}`);
  
  if (addButtons.length > 0) {
    await addButtons[0].click();
    await page.waitForTimeout(1000);
    
    // فتح السلة
    const cartButton = await page.$('button:has-text("السلة")');
    if (cartButton) {
      await cartButton.click();
      await page.waitForTimeout(2000);
    }
    
    // البحث عن حقل كود الكاشير
    const cashierField = await page.$('#cashierCode');
    console.log(`حقل كود الكاشير: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
    
    if (cashierField) {
      // اختيار كود الكاشير
      await page.selectOption('#cashierCode', { index: 1 });
      await page.waitForTimeout(500);
      const selectedValue = await page.$eval('#cashierCode', (el: any) => el.value);
      console.log(`تم اختيار: ${selectedValue || 'لا شيء'}`);
    }
    
    // فحص زر الإرسال
    const submitButton = await page.$('button:has-text("إرسال الطلب")');
    if (submitButton) {
      const isDisabled = await submitButton.getAttribute('disabled');
      console.log(`زر الإرسال: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
