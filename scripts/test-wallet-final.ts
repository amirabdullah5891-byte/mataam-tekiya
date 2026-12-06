import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // البحث عن كل أزرار الإضافة
  const addButtons = await page.$$('button:has(svg.lucide-plus)');
  console.log(`أزرار Plus: ${addButtons.length}`);
  
  // محاولة النقر على أول زر plus داخل بطاقة
  if (addButtons.length > 0) {
    await addButtons[0].click();
    await page.waitForTimeout(2000);
    
    // فحص إذا فُتح Dialog تخصيص
    const dialog = await page.$('[role="dialog"]');
    if (dialog) {
      console.log('✅ فُتح Dialog (تخصيص أو تفاصيل)');
      // البحث عن زر "أضف للسلة" داخل الـ Dialog
      const addToCartBtn = await page.$('button:has-text("أضف للسلة")');
      if (addToCartBtn) {
        await addToCartBtn.click();
        await page.waitForTimeout(1500);
        console.log('✅ تمت الإضافة للسلة');
      } else {
        // إغلاق Dialog ومحاولة طبق آخر
        await page.keyboard.press('Escape');
        await page.waitForTimeout(1000);
        
        // النقر على زر plus ثانٍ
        if (addButtons.length > 1) {
          await addButtons[1].click();
          await page.waitForTimeout(2000);
          const addBtn2 = await page.$('button:has-text("أضف للسلة")');
          if (addBtn2) {
            await addBtn2.click();
            await page.waitForTimeout(1500);
            console.log('✅ تمت الإضافة للسلة (الطبق الثاني)');
          }
        }
      }
    }
    
    // فحص إذا ظهر زر السلة
    await page.waitForTimeout(1000);
    const cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
    if (cartBtn) {
      console.log('✅ زر السلة ظاهر');
      await cartBtn.click();
      await page.waitForTimeout(2000);
      
      // زر متابعة
      const continueBtn = await page.$('button:has-text("متابعة")');
      if (continueBtn) {
        await continueBtn.click();
        await page.waitForTimeout(2000);
        console.log('✅ فتح صفحة الدفع');
        
        // إدخال رقم هاتف - البحث عن أي input
        const allInputs = await page.$$('input');
        console.log(`عدد inputs: ${allInputs.length}`);
        for (let i = 0; i < allInputs.length; i++) {
          const placeholder = await allInputs[i].getAttribute('placeholder') || '';
          const type = await allInputs[i].getAttribute('type') || '';
          console.log(`  input[${i}]: type=${type} placeholder="${placeholder}"`);
          if (placeholder.includes('0100') || placeholder.includes('هاتف') || type === 'tel') {
            await allInputs[i].fill('0100099999');
            console.log(`  ✅ أدخل رقم الهاتف`);
            break;
          }
        }
        await page.waitForTimeout(1500);
        
        // اختيار محفظة
        const walletBtn = await page.$('button:has-text("محفظة")');
        if (walletBtn) {
          await walletBtn.click();
          await page.waitForTimeout(2000);
          console.log('✅ اختار محفظة');
          
          // فحص المحفظة
          const bodyText = await page.evaluate(() => document.body?.innerText || '');
          console.log(`\n=== فحص المحفظة ===`);
          console.log(`  PIN: ${await page.$('#walletPin') ? '✅' : '❌'}`);
          console.log(`  إنشاء محفظة: ${bodyText.includes('إنشاء محفظة') ? '✅' : '❌'}`);
          console.log(`  لا توجد محفظة: ${bodyText.includes('لا توجد محفظة') ? '✅' : '❌'}`);
          console.log(`  رصيد: ${bodyText.includes('رصيد') ? '✅' : '❌'}`);
        } else {
          console.log('❌ لم يجد زر محفظة');
        }
      } else {
        console.log('❌ لم يجد زر متابعة');
      }
    } else {
      console.log('❌ زر السلة لم يظهر');
    }
  }
  
  await browser.close();
})();
