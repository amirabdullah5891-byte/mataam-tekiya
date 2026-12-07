import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق
  const addBtns = await page.$$('button:has(svg.lucide-plus)');
  if (addBtns.length > 0) {
    await addBtns[0].click();
    await page.waitForTimeout(2000);
    
    const addCart = await page.$('button:has-text("أضف للسلة")');
    if (addCart) await addCart.click();
    await page.waitForTimeout(1500);
  }
  
  // فتح السلة
  const cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
  if (cartBtn) {
    await cartBtn.click();
    await page.waitForTimeout(2000);
    
    const cont = await page.$('button:has-text("متابعة")');
    if (cont) {
      await cont.click();
      await page.waitForTimeout(2000);
      
      // إدخال رقم هاتف (placeholder = "0123456789")
      await page.fill('input[placeholder="0123456789"]', '0100099999');
      console.log('✅ أدخل رقم الهاتف: 0100099999');
      await page.waitForTimeout(1500);
      
      // اختيار محفظة
      await page.click('button:has-text("محفظة")');
      await page.waitForTimeout(2000);
      
      // الآن المحفظة يجب أن تُفحص برقم 0100099999
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      console.log('\n=== بعد إدخال هاتف واختيار محفظة ===');
      console.log(`  PIN: ${await page.$('#walletPin') ? '✅' : '❌'}`);
      console.log(`  محفظة نشطة: ${bodyText.includes('محفظة نشطة') ? '✅' : '❌'}`);
      console.log(`  إنشاء محفظة: ${bodyText.includes('إنشاء محفظة') ? '✅' : '❌'}`);
      console.log(`  لا توجد محفظة: ${bodyText.includes('لا توجد محفظة') ? '✅' : '❌'}`);
      
      if (bodyText.includes('محفظة نشطة')) {
        console.log('\n✅ المحفظة موجودة! حقل PIN يجب أن يظهر');
      } else if (bodyText.includes('لا توجد محفظة') || bodyText.includes('إنشاء محفظة')) {
        console.log('\n✅ المحفظة غير موجودة - زر إنشاء محفظة يظهر');
        console.log('   (هذا صحيح - الزبون ينشئ محفظة أولاً)');
      }
    }
  }
  
  await browser.close();
})();
