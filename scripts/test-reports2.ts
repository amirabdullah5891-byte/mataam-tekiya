import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  await page.click('button:has-text("التقارير")');
  await page.waitForTimeout(3000);
  
  await page.click('button:has-text("الطلبات")');
  await page.waitForTimeout(8000); // انتظار أطول
  
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  
  const features = ['إجمالي الطلبات', 'مكتملة', 'ملغاة', 'مسترجعة', 'صافي الإيراد', 'الطلبات المسترجعة', 'الطلبات الملغاة', 'أداء الكاشيرات', 'اتجاه الطلبات'];
  console.log('=== فحص تبويب تقارير الطلبات ===');
  features.forEach(f => {
    console.log(`  ${bodyText.includes(f) ? '✅' : '⚠️'} ${f}`);
  });
  
  await browser.close();
})();
