import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق + سلة + متابعة
  await page.evaluate(() => {
    const cards = document.querySelectorAll('[class*="aspect-video"]');
    if (cards.length > 0) (cards[0].closest('[class*="card"]') || cards[0].parentElement)?.querySelector('button')?.click();
  });
  await page.waitForTimeout(2000);
  
  let addCart = await page.$('button:has-text("أضف للسلة")');
  if (addCart) { await addCart.click(); await page.waitForTimeout(1500); }
  
  let cartBtn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
  if (cartBtn) { await cartBtn.click(); await page.waitForTimeout(2000); }
  
  let cont = await page.$('button:has-text("متابعة")');
  if (cont) { await cont.click(); await page.waitForTimeout(2000); }
  
  await page.fill('input[placeholder="0123456789"]', '0100077777');
  await page.waitForTimeout(2000);
  await page.click('button:has-text("محفظة")');
  await page.waitForTimeout(3000);
  
  // النقر على إنشاء محفظة
  await page.click('button:has-text("إنشاء محفظة")');
  await page.waitForTimeout(3000);
  
  // فحص بـ data-state
  const openCount = await page.$$('[data-state="open"]').length;
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  
  console.log(`data-state=open: ${openCount}`);
  console.log(`'إنشاء محفظة جديدة' في النص: ${bodyText.includes('إنشاء محفظة جديدة')}`);
  console.log(`'بصمة' في النص: ${bodyText.includes('بصمة')}`);
  console.log(`'PIN' في النص: ${bodyText.includes('PIN')}`);
  
  if (bodyText.includes('إنشاء محفظة جديدة') || bodyText.includes('بصمة')) {
    console.log('\n✅✅✅ Dialog إنشاء المحفظة يعمل!');
  } else if (openCount > 0) {
    console.log('\n⚠️ Dialog مفتوح لكن المحتوى مختلف');
  } else {
    console.log('\n❌ Dialog لم يفتح');
  }
  
  await browser.close();
})();
