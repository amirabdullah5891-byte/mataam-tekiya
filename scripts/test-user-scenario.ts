import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // مسح cache
  const context = browser.newContext({ bypassCSP: true });
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(12000);
  
  // إضافة طبق
  await page.evaluate(() => {
    const cards = document.querySelectorAll('[class*="aspect-video"]');
    if (cards.length > 0) (cards[0].closest('[class*="card"]') || cards[0].parentElement)?.querySelector('button')?.click();
  });
  await page.waitForTimeout(3000);
  
  // أضف للسلة
  let btn = await page.$('button:has-text("أضف للسلة")');
  if (btn) { await btn.click(); await page.waitForTimeout(2000); }
  
  // السلة
  btn = await page.$('button:has-text("صنع"), button:has-text("صنف")');
  if (!btn) btn = await page.$('button:has-text("items")');
  if (btn) { await btn.click(); await page.waitForTimeout(2000); }
  
  // متابعة
  btn = await page.$('button:has-text("متابعة")');
  if (btn) { await btn.click(); await page.waitForTimeout(2000); }
  
  // رقم الهاتف من صورة المستخدم
  await page.fill('input[placeholder="0123456789"]', '0915029888');
  await page.waitForTimeout(2000);
  
  // اختيار محفظة
  btn = await page.$('button:has-text("محفظة")');
  if (btn) { await btn.click(); await page.waitForTimeout(3000); }
  
  // screenshot قبل النقر
  await page.screenshot({ path: '/tmp/before-create.png' });
  
  // النقر على إنشاء محفظة
  btn = await page.$('button:has-text("إنشاء محفظة")');
  if (btn) {
    console.log('✅ زر إنشاء محفظة موجود');
    await btn.click();
    await page.waitForTimeout(3000);
    
    // screenshot بعد النقر
    await page.screenshot({ path: '/tmp/after-create.png' });
    
    const bodyText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`بصمة: ${bodyText.includes('بصمة') ? '✅' : '❌'}`);
    console.log(`PIN: ${bodyText.includes('PIN') ? '✅' : '❌'}`);
    console.log(`الاسم: ${bodyText.includes('الاسم') ? '✅' : '❌'}`);
  } else {
    console.log('❌ زر إنشاء محفظة غير موجود');
    const bodyText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`محفظة نشطة: ${bodyText.includes('محفظة نشطة')}`);
    console.log(`لا توجد محفظة: ${bodyText.includes('لا توجد محفظة')}`);
  }
  
  await browser.close();
})();
