import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(8000);
  
  // التأكد من تبويب إنشاء طلب
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  // فحص كل الأزرار
  const allButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).map(b => ({
      text: b.textContent?.trim().slice(0, 50) || '',
      html: b.innerHTML.slice(0, 100),
      disabled: b.disabled
    }))
  });
  
  console.log('كل الأزرار:');
  allButtons.forEach((b, i) => {
    console.log(`  [${i}] text="${b.text}" disabled=${b.disabled} html="${b.html.slice(0, 60)}"`);
  });
  
  // فحص وجود كلمة "مشويات" أو أسماء أطباق
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  const hasDishes = ['مشويات', 'حلويات', 'خبز', 'حساء'].some(d => bodyText.includes(d));
  console.log(`\nأسماء الفئات موجودة: ${hasDishes ? '✅' : '⚠️'}`);
  
  // فحص وجود صور (img)
  const imgCount = await page.evaluate(() => document.querySelectorAll('img').length);
  console.log(`عدد الصور: ${imgCount}`);
  
  await browser.close();
})();
