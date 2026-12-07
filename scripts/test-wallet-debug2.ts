import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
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
  
  // إدخال رقم جديد
  await page.fill('input[placeholder="0123456789"]', '0100077777');
  await page.waitForTimeout(2000);
  
  // اختيار محفظة
  const walletBtn = await page.$('button:has-text("محفظة")');
  if (walletBtn) {
    await walletBtn.click();
    await page.waitForTimeout(3000);
    
    // فحص ما يظهر بعد اختيار محفظة
    const bodyText = await page.evaluate(() => document.body?.innerText || '');
    console.log('بعد اختيار محفظة:');
    console.log(`  لا توجد محفظة: ${bodyText.includes('لا توجد محفظة') ? '✅' : '❌'}`);
    console.log(`  محفظة نشطة: ${bodyText.includes('محفظة نشطة') ? '✅' : '❌'}`);
    console.log(`  إنشاء محفظة: ${bodyText.includes('إنشاء محفظة') ? '✅' : '❌'}`);
    
    // النقر على إنشاء محفظة
    const createBtn = await page.$('button:has-text("إنشاء محفظة")');
    if (createBtn) {
      console.log('\nالنقر على زر إنشاء محفظة...');
      
      // مراقبة التغييرات
      await createBtn.click();
      await page.waitForTimeout(3000);
      
      // فحص كل Dialogs
      const allElements = await page.evaluate(() => {
        const dialogs = document.querySelectorAll('[role="dialog"], [data-state="open"]');
        const results: any[] = [];
        dialogs.forEach(d => {
          results.push({
            role: d.getAttribute('role'),
            state: d.getAttribute('data-state'),
            text: d.textContent?.slice(0, 80) || '',
            classes: d.className?.slice(0, 50) || '',
          });
        });
        return results;
      });
      
      console.log(`عناصر Dialog/state=open: ${allElements.length}`);
      allElements.forEach((e, i) => {
        console.log(`  [${i}] role=${e.role} state=${e.state} text="${e.text}"`);
      });
    }
  }
  
  await browser.close();
})();
