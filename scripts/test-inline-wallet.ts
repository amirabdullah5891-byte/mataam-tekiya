import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  // إضافة طبق
  await page.evaluate(() => {
    const cards = document.querySelectorAll('[class*="aspect-video"]');
    if (cards.length > 0) (cards[0].closest('[class*="card"]') || cards[0].parentElement)?.querySelector('button')?.click();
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
  await page.waitForTimeout(2000);
  
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  console.log('=== بعد النقر على إنشاء محفظة ===');
  console.log(`  'إنشاء محفظة جديدة': ${bodyText.includes('إنشاء محفظة جديدة') ? '✅' : '❌'}`);
  console.log(`  'بصمة': ${bodyText.includes('بصمة') ? '✅' : '❌'}`);
  console.log(`  'PIN': ${bodyText.includes('PIN') ? '✅' : '❌'}`);
  console.log(`  'الاسم': ${bodyText.includes('الاسم') ? '✅' : '❌'}`);
  
  if (bodyText.includes('بصمة') || bodyText.includes('PIN')) {
    console.log('\n✅✅✅ نموذج إنشاء المحفظة يظهر!');
  } else {
    console.log('\n❌ النموذج لم يظهر');
  }
  
  await browser.close();
})();
