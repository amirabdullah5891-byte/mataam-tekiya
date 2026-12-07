import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق
  await page.evaluate(() => {
    const cards = document.querySelectorAll('[class*="aspect-video"]');
    if (cards.length > 0) {
      const card = cards[0].closest('[class*="card"]') || cards[0].parentElement;
      card?.querySelector('button')?.click();
    }
  });
  await page.waitForTimeout(2000);
  
  const addCart = await page.$('button:has-text("أضف للسلة")');
  if (addCart) { await addCart.click(); await page.waitForTimeout(1500); }
  
  const cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
  if (cartBtn) { await cartBtn.click(); await page.waitForTimeout(2000); }
  
  const cont = await page.$('button:has-text("متابعة")');
  if (cont) { await cont.click(); await page.waitForTimeout(2000); }
  
  // رقم جديد بدون محفظة
  await page.fill('input[placeholder="0123456789"]', '0100077777');
  await page.waitForTimeout(1500);
  
  // اختيار محفظة
  await page.click('button:has-text("محفظة")');
  await page.waitForTimeout(2000);
  
  // النقر على إنشاء محفظة
  const createBtn = await page.$('button:has-text("إنشاء محفظة")');
  if (createBtn) {
    console.log('✅ زر إنشاء محفظة موجود');
    await createBtn.click();
    await page.waitForTimeout(2000);
    
    // فحص إذا فُتح Dialog المحفظة (وليس صفحة الدفع)
    const dialogs = await page.$$('[role="dialog"]');
    const lastDialogText = await page.evaluate(() => {
      const d = document.querySelectorAll('[role="dialog"]');
      const last = d[d.length - 1];
      return last?.textContent?.slice(0, 100) || '';
    });
    
    console.log(`عدد Dialogs: ${dialogs.length}`);
    console.log(`نص آخر Dialog: ${lastDialogText}`);
    
    if (lastDialogText.includes('إنشاء محفظة') || lastDialogText.includes('Create Wallet')) {
      console.log('✅ Dialog إنشاء المحفظة فُتح بشكل صحيح!');
      
      // فحص وجود خيار البصمة
      const hasBiometric = lastDialogText.includes('بصمة') || lastDialogText.includes('Biometric');
      console.log(`خيار البصمة: ${hasBiometric ? '✅ موجود' : '⚠️ غير موجود'}`);
    } else {
      console.log('❌ Dialog خاطئ أو لم يُفتح');
    }
  } else {
    console.log('❌ زر إنشاء محفظة غير موجود');
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  await browser.close();
})();
