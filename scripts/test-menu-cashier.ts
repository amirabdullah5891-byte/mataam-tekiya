import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(8000);
  
  // فتح سلة الطلب (اضغط على زر السلة أو أضف طبق)
  // أولاً نضيف طبق للسلة
  const addButtons = await page.$$('button:has-text("إضافة")');
  if (addButtons.length > 0) {
    await addButtons[0].click();
    await page.waitForTimeout(1000);
  }
  
  // فتح السلة
  const cartButton = await page.$('button:has-text("السلة"), button[aria-label*="السلة"]');
  if (cartButton) {
    await cartButton.click();
    await page.waitForTimeout(2000);
  }
  
  // البحث عن حقل كود الكاشير
  const cashierField = await page.$('#cashierCode');
  console.log(`حقل كود الكاشير في السلة: ${cashierField ? '✅ موجود' : '⚠️ غير موجود'}`);
  
  if (cashierField) {
    const options = await page.evaluate(() => {
      const select = document.getElementById('cashierCode') as HTMLSelectElement
      return Array.from(select.options).map(o => o.textContent?.trim() || '')
    })
    console.log(`خيارات الكاشير: ${options.length} خيار`)
    options.forEach(o => console.log(`  - ${o}`))
  }
  
  await browser.close();
})();
