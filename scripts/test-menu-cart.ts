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
  
  // البحث عن زر فتح السلة (قد يكون بأيقونة أو نص)
  const cartBtn = await page.$('button[aria-label*="السلة"], button:has-text("السلة"), button:has-text("سلة")');
  if (cartBtn) {
    await cartBtn.click();
    await page.waitForTimeout(3000);
    
    // البحث عن حقل كود الكاشير داخل Dialog
    const cashierField = await page.$('#cashierCode');
    console.log(`حقل كود الكاشير: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
    
    // فحص محتوى Dialog
    const dialogText = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]')
      return dialog?.textContent?.slice(0, 500) || 'لا يوجد dialog'
    })
    console.log(`نص Dialog: ${dialogText.slice(0, 200)}`)
  } else {
    console.log('⚠️ زر السلة غير موجود');
    // محاولة فتح الـ dialog بطريقة أخرى
    const allButtons = await page.evaluate(() => 
      Array.from(document.querySelectorAll('button')).map(b => ({
        text: b.textContent?.trim() || '',
        ariaLabel: b.getAttribute('aria-label') || ''
      })).filter(b => b.text || b.ariaLabel).slice(0, 20)
    )
    console.log('كل الأزرار:', JSON.stringify(allButtons.slice(0, 10)))
  }
  
  await browser.close();
})();
