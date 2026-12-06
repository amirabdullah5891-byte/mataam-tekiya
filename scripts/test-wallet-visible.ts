import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 200)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق للسلة
  const cards = await page.$$('[class*="aspect-video"]');
  console.log(`بطاقات الأطباق: ${cards.length}`);
  
  if (cards.length > 0) {
    // النقر على زر الإضافة
    await page.evaluate(() => {
      const cards = document.querySelectorAll('[class*="aspect-video"]');
      if (cards.length > 0) {
        const card = cards[0].closest('[class*="card"]') || cards[0].parentElement;
        const btn = card?.querySelector('button');
        btn?.click();
      }
    });
    await page.waitForTimeout(2000);
    
    // فتح السلة - البحث عن أي زر يحتوي على "صنف" أو سلة
    const allButtons = await page.evaluate(() => 
      Array.from(document.querySelectorAll('button')).map(b => ({
        text: b.textContent?.trim().slice(0, 30) || '',
        ariaLabel: b.getAttribute('aria-label') || ''
      })).filter(b => b.text || b.ariaLabel)
    );
    console.log('\nكل الأزرار:');
    allButtons.forEach((b, i) => console.log(`  [${i}] "${b.text}" (${b.ariaLabel})`));
    
    // البحث عن زر السلة
    const cartBtn = await page.$('button:has-text("صنف"), button:has-text("سلة")');
    if (cartBtn) {
      await cartBtn.click();
      await page.waitForTimeout(2000);
      console.log('\n✅ فتح السلة');
      
      // البحث عن زر متابعة/إتمام
      const checkoutBtn = await page.$('button:has-text("متابعة"), button:has-text("إتمام"), button:has-text("إرسال"), button:has-text("checkout")');
      if (checkoutBtn) {
        await checkoutBtn.click();
        await page.waitForTimeout(2000);
        console.log('✅ فتح صفحة الدفع');
        
        // إدخال رقم هاتف
        await page.evaluate(() => {
          const inputs = document.querySelectorAll('input');
          for (const input of inputs) {
            if (input.placeholder?.includes('0100') || input.type === 'tel' || input.placeholder?.includes('هاتف')) {
              input.value = '0100099999';
              input.dispatchEvent(new Event('input', { bubbles: true }));
              break;
            }
          }
        });
        await page.waitForTimeout(1000);
        
        // اختيار محفظة
        await page.evaluate(() => {
          const btns = document.querySelectorAll('button');
          for (const btn of btns) {
            if (btn.textContent?.includes('محفظة') || btn.textContent?.includes('Wallet')) {
              btn.click();
              break;
            }
          }
        });
        await page.waitForTimeout(2000);
        
        // فحص المحتوى بعد اختيار محفظة
        const bodyText = await page.evaluate(() => document.body?.innerText || '');
        console.log('\n=== المحتوى بعد اختيار محفظة ===');
        console.log(bodyText.slice(-500));
        
        // فحص عناصر المحفظة
        const hasPin = await page.$('#walletPin');
        const hasCreateWallet = bodyText.includes('إنشاء محفظة') || bodyText.includes('Create wallet');
        const hasWalletSection = bodyText.includes('محفظة') || bodyText.includes('Wallet');
        const hasRedBox = bodyText.includes('لا توجد محفظة') || bodyText.includes('No wallet');
        
        console.log(`\n=== فحص عناصر المحفظة ===`);
        console.log(`  حقل PIN: ${hasPin ? '✅' : '❌ غير موجود'}`);
        console.log(`  زر إنشاء محفظة: ${hasCreateWallet ? '✅' : '❌'}`);
        console.log(`  قسم المحفظة: ${hasWalletSection ? '✅' : '❌'}`);
        console.log(`  رسالة لا توجد محفظة: ${hasRedBox ? '✅' : '❌'}`);
      } else {
        console.log('❌ لم يجد زر متابعة/إتمام');
      }
    } else {
      console.log('❌ لم يجد زر السلة');
    }
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(`  - ${e}`));
  
  await browser.close();
})();
