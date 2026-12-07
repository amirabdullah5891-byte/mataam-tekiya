import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(12000);
  
  // screenshot before
  await page.screenshot({ path: '/tmp/01-menu.png' });
  
  // النقر على أول زر plus
  const plusBtn = await page.$('button:has(svg.lucide-plus)');
  if (plusBtn) {
    await plusBtn.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: '/tmp/02-dish.png' });
    
    // البحث عن زر "أضف للسلة"
    const addBtn = await page.$('button:has-text("أضف للسلة")');
    if (addBtn) {
      await addBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: '/tmp/03-cart.png' });
    }
    
    // البحث عن زر السلة
    const cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
    if (cartBtn) {
      await cartBtn.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: '/tmp/04-cart-open.png' });
      
      // متابعة
      const cont = await page.$('button:has-text("متابعة")');
      if (cont) {
        await cont.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: '/tmp/05-checkout.png' });
        
        // إدخال رقم
        const phoneInput = await page.$('input[placeholder="0123456789"]');
        if (phoneInput) {
          await phoneInput.fill('0100077777');
          await page.waitForTimeout(2000);
        }
        
        // محفظة
        await page.click('button:has-text("محفظة")');
        await page.waitForTimeout(3000);
        await page.screenshot({ path: '/tmp/06-wallet.png' });
        
        // إنشاء محفظة
        await page.click('button:has-text("إنشاء محفظة")');
        await page.waitForTimeout(3000);
        await page.screenshot({ path: '/tmp/07-create-wallet.png' });
        
        const bodyText = await page.evaluate(() => document.body?.innerText || '');
        console.log('بصمة:', bodyText.includes('بصمة'));
        console.log('إنشاء محفظة جديدة:', bodyText.includes('إنشاء محفظة جديدة'));
        console.log('PIN:', bodyText.includes('PIN'));
      }
    }
  }
  
  await browser.close();
})();
