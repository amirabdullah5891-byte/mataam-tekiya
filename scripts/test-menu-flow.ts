import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق
  const addButtons = await page.$$('button:has-text("إضافة")');
  if (addButtons.length > 0) {
    await addButtons[0].click();
    await page.waitForTimeout(1500);
  }
  
  // فتح السلة - زر ShoppingCart
  const cartBtn = await page.$('button:has-text("صنف"), button:has-text("items")');
  if (cartBtn) {
    await cartBtn.click();
    await page.waitForTimeout(2000);
    
    // البحث عن زر "متابعة الطلب" أو "إتمام الطلب"
    const checkoutBtn = await page.$('button:has-text("متابعة"), button:has-text("إتمام"), button:has-text("checkout"), button:has-text("طلب")');
    if (checkoutBtn) {
      await checkoutBtn.click();
      await page.waitForTimeout(2000);
      
      // البحث عن حقل كود الكاشير
      const cashierField = await page.$('#cashierCode');
      console.log(`حقل كود الكاشير: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
      
      if (cashierField) {
        // اختيار كود الكاشير
        await page.selectOption('#cashierCode', { index: 1 });
        const selectedValue = await page.$eval('#cashierCode', (el: any) => el.value);
        console.log(`تم اختيار كود: ${selectedValue}`);
      }
      
      // فحص زر الإرسال
      const submitBtn = await page.$('button:has-text("إرسال الطلب")');
      if (submitBtn) {
        const isDisabled = await submitBtn.getAttribute('disabled');
        console.log(`زر الإرسال: ${isDisabled ? '⚠️ معطل' : '✅ مفعّل'}`);
      }
    } else {
      console.log('⚠️ زر متابعة الطلب غير موجود');
    }
  } else {
    console.log('⚠️ زر السلة غير موجود');
  }
  
  await browser.close();
})();
