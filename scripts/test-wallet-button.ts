import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 300)}`);
  });
  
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
  
  // أضف للسلة
  const addCart = await page.$('button:has-text("أضف للسلة")');
  if (addCart) { await addCart.click(); await page.waitForTimeout(1500); }
  
  // فتح السلة
  const cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
  if (cartBtn) { await cartBtn.click(); await page.waitForTimeout(2000); }
  
  // متابعة
  const cont = await page.$('button:has-text("متابعة")');
  if (cont) { await cont.click(); await page.waitForTimeout(2000); }
  
  // إدخال رقم هاتف جديد (بدون محفظة)
  await page.fill('input[placeholder="0123456789"]', '0100055555');
  await page.waitForTimeout(1500);
  
  // اختيار محفظة
  await page.click('button:has-text("محفظة")');
  await page.waitForTimeout(2000);
  
  console.log('=== قبل النقر على زر إنشاء محفظة ===');
  const beforeDialogs = await page.$$('[role="dialog"]');
  console.log(`Dialogs مفتوحة: ${beforeDialogs.length}`);
  
  // النقر على زر إنشاء محفظة
  const createBtn = await page.$('button:has-text("إنشاء محفظة")');
  if (createBtn) {
    console.log('✅ زر إنشاء محفظة موجود');
    await createBtn.click();
    await page.waitForTimeout(2000);
    
    const afterDialogs = await page.$$('[role="dialog"]');
    console.log(`Dialogs بعد النقر: ${afterDialogs.length}`);
    
    if (afterDialogs.length > 0) {
      const dialogText = await page.evaluate(() => {
        const dialogs = document.querySelectorAll('[role="dialog"]');
        return dialogs[dialogs.length - 1]?.textContent?.slice(0, 200) || '';
      });
      console.log(`نص Dialog: ${dialogText.slice(0, 100)}`);
      console.log('✅ Dialog إنشاء المحفظة فُتح!');
    } else {
      console.log('❌ Dialog لم يُفتح!');
    }
  } else {
    console.log('❌ زر إنشاء محفظة غير موجود');
    
    // فحص إذا كان رقم الهاتف له محفظة بالفعل
    const bodyText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`محفظة نشطة: ${bodyText.includes('محفظة نشطة')}`);
    console.log(`لا توجد محفظة: ${bodyText.includes('لا توجد محفظة')}`);
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  await browser.close();
})();
