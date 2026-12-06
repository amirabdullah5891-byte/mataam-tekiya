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
  
  // فتح السلة - ابحث عن زر يحتوي على "صنف" أو "items"
  const cartBtn = await page.$('button:has-text("صنف")');
  if (cartBtn) {
    await cartBtn.click();
    await page.waitForTimeout(2000);
    console.log('✅ فتح السلة');
    
    // البحث عن زر "متابعة الطلب"
    const continueBtn = await page.$('button:has-text("متابعة")');
    if (continueBtn) {
      await continueBtn.click();
      await page.waitForTimeout(2000);
      console.log('✅ فتح صفحة الدفع');
      
      // إدخال رقم هاتف
      const phoneInput = await page.$('input[type="tel"], input[placeholder*="0100"], input[placeholder*="هاتف"]');
      if (phoneInput) {
        await phoneInput.fill('0100099999');
        console.log('✅ أدخل رقم الهاتف');
      } else {
        // البحث عن أي input
        const inputs = await page.$$('input');
        for (const input of inputs) {
          const placeholder = await input.getAttribute('placeholder');
          const type = await input.getAttribute('type');
          if (placeholder && (placeholder.includes('0100') || placeholder.includes('هاتف') || type === 'tel')) {
            await input.fill('0100099999');
            console.log('✅ أدخل رقم الهاتف (بالبحث)');
            break;
          }
        }
      }
      await page.waitForTimeout(1500);
      
      // اختيار محفظة
      await page.evaluate(() => {
        const btns = document.querySelectorAll('button');
        for (const btn of btns) {
          const text = btn.textContent || '';
          if (text.includes('محفظة') || text.includes('Wallet')) {
            btn.click();
            return;
          }
        }
      });
      await page.waitForTimeout(2000);
      
      // فحص المحتوى
      const bodyText = await page.evaluate(() => document.body?.innerText || '');
      
      console.log('\n=== فحص عناصر المحفظة ===');
      console.log(`  حقل PIN: ${await page.$('#walletPin') ? '✅' : '❌'}`);
      console.log(`  إنشاء محفظة: ${bodyText.includes('إنشاء محفظة') ? '✅' : '❌'}`);
      console.log(`  لا توجد محفظة: ${bodyText.includes('لا توجد محفظة') ? '✅' : '❌'}`);
      console.log(`  محفظة نشطة: ${bodyText.includes('محفظة نشطة') ? '✅' : '❌'}`);
      console.log(`  رصيد المحفظة: ${bodyText.includes('رصيد') ? '✅' : '❌'}`);
      
      // فحص Dialog المحفظة
      const dialog = await page.$('[role="dialog"]');
      console.log(`\n  Dialog مفتوح: ${dialog ? '✅' : '❌'}`);
      
      // فحص أي عنصر يحتوي على "محفظة"
      const walletElements = await page.evaluate(() => {
        const all = document.querySelectorAll('*');
        const results: string[] = [];
        for (const el of all) {
          const text = el.textContent || '';
          if (text.includes('محفظة') && text.length < 100) {
            results.push(text.trim().slice(0, 80));
          }
        }
        return [...new Set(results)].slice(0, 10);
      });
      console.log(`\nعناصر تحتوي "محفظة":`);
      walletElements.forEach(w => console.log(`  - ${w}`));
    } else {
      console.log('❌ لم يجد زر متابعة');
    }
  } else {
    console.log('❌ لم يجد زر السلة');
  }
  
  await browser.close();
})();
