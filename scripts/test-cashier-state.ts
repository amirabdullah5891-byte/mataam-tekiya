import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // حقن script لفحص state
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  await page.click('button:has-text("إنشاء طلب")');
  await page.waitForTimeout(5000);
  
  // فحص الـ HTML الخام للمنيو
  const menuHtml = await page.evaluate(() => {
    // البحث عن النص "لا توجد أصناف"
    const allText = document.body?.innerText || '';
    if (allText.includes('لا توجد أصناف')) return 'EMPTY_STATE';
    if (allText.includes('Loader') || allText.includes('جاري')) return 'LOADING';
    
    // البحث عن عنصر يحتوي على اسم طبق
    const firstItem = document.querySelector('[class*="line-clamp"]')?.textContent;
    return firstItem || 'NO_ITEMS_FOUND';
  });
  console.log(`حالة المنيو: ${menuHtml}`);
  
  // فحص كل العناصر داخل main
  const mainContent = await page.evaluate(() => {
    const main = document.querySelector('main') || document.body;
    // البحث عن أي div يحتوي على aspect-video (نمط بطاقة الطبق)
    const aspectVideos = main.querySelectorAll('[class*="aspect-video"]');
    const lineClamps = main.querySelectorAll('[class*="line-clamp"]');
    return {
      aspectVideos: aspectVideos.length,
      lineClamps: lineClamps.length,
      firstLineClamp: lineClamps[0]?.textContent || null,
    };
  });
  console.log(`aspect-video: ${mainContent.aspectVideos}`);
  console.log(`line-clamp: ${mainContent.lineClamps}`);
  console.log(`أول line-clamp: ${mainContent.firstLineClamp}`);
  
  await browser.close();
})();
