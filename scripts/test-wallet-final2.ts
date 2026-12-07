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
  
  await page.fill('input[placeholder="0123456789"]', '0100077777');
  await page.waitForTimeout(2000);
  
  await page.click('button:has-text("محفظة")');
  await page.waitForTimeout(3000);
  
  // النقر على إنشاء محفظة
  await page.click('button:has-text("إنشاء محفظة")');
  await page.waitForTimeout(2000); // انتظار الـ 300ms + rendering
  
  // فحص كل عناصر data-state=open
  const openElements = await page.$$('[data-state="open"]');
  console.log(`عناصر data-state=open: ${openElements.length}`);
  
  // فحص أي عنصر يحتوي على "إنشاء محفظة جديدة" كعنوان
  const walletDialogTitle = await page.evaluate(() => {
    const all = document.querySelectorAll('*');
    for (const el of all) {
      if (el.getAttribute('role') === 'dialog' || el.getAttribute('data-state') === 'open') {
        const text = el.textContent || '';
        if (text.includes('إنشاء محفظة جديدة') || text.includes('Create Wallet')) {
          return true;
        }
      }
    }
    return false;
  });
  console.log(`Dialog المحفظة موجود: ${walletDialogTitle ? '✅' : '❌'}`);
  
  // فحص أكثر تفصيلاً
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  console.log(`النص يحتوي 'إنشاء محفظة جديدة': ${bodyText.includes('إنشاء محفظة جديدة')}`);
  console.log(`النص يحتوي 'بصمة': ${bodyText.includes('بصمة')}`);
  console.log(`النص يحتوي 'PIN': ${bodyText.includes('PIN')}`);
  
  await browser.close();
})();
