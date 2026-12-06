import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(8000);
  
  // إضافة طبق
  const addBtns = await page.$$('button:has-text("إضافة")');
  if (addBtns.length > 0) {
    await addBtns[0].click();
    await page.waitForTimeout(1500);
  }
  
  // فتح السلة
  const cartBtn = await page.$('button:has-text("صنف")');
  if (cartBtn) {
    await cartBtn.click();
    await page.waitForTimeout(2000);
    
    // متابعة للطلب
    const checkoutBtn = await page.$('button:has-text("متابعة"), button:has-text("إتمام")');
    if (checkoutBtn) {
      await checkoutBtn.click();
      await page.waitForTimeout(2000);
      
      // إدخال رقم هاتف
      const phoneInput = await page.$('input[placeholder*="0100"], input[type="tel"]');
      if (phoneInput) {
        await phoneInput.fill('0100099999');
        await page.waitForTimeout(1000);
      }
      
      // اختيار محفظة
      const walletBtn = await page.$('button:has-text("محفظة"), button:has-text("Wallet")');
      if (walletBtn) {
        await walletBtn.click();
        await page.waitForTimeout(2000);
        
        // فحص ظهور حقل PIN أو زر إنشاء محفظة
        const bodyText = await page.evaluate(() => document.body?.innerText || '');
        const hasPinField = await page.$('#walletPin');
        const hasCreateWallet = bodyText.includes('إنشاء محفظة') || bodyText.includes('Create wallet');
        const hasBalance = bodyText.includes('رصيد') || bodyText.includes('Balance');
        
        console.log('=== فحص واجهة المحفظة ===');
        console.log(`  حقل PIN: ${hasPinField ? '✅ موجود' : '⚠️ غير موجود'}`);
        console.log(`  زر إنشاء محفظة: ${hasCreateWallet ? '✅ موجود' : '⚠️ غير موجود'}`);
        console.log(`  عرض الرصيد: ${hasBalance ? '✅' : '⚠️'}`);
      }
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  await browser.close();
})();
