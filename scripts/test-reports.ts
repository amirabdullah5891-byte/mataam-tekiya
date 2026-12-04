import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 200)));
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  // الذهاب للتقارير
  await page.click('button:has-text("التقارير")');
  await page.waitForTimeout(3000);
  
  // البحث عن تبويب "الطلبات"
  const ordersTab = await page.$('button:has-text("الطلبات")');
  if (ordersTab) {
    await ordersTab.click();
    await page.waitForTimeout(3000);
    
    const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 1000) || '');
    
    console.log('=== فحص تبويب تقارير الطلبات ===');
    const features = [
      { name: 'إجمالي الطلبات', text: 'إجمالي الطلبات' },
      { name: 'مكتملة', text: 'مكتملة' },
      { name: 'ملغاة', text: 'ملغاة' },
      { name: 'مسترجعة', text: 'مسترجعة' },
      { name: 'صافي الإيراد', text: 'صافي الإيراد' },
      { name: 'الطلبات المسترجعة', text: 'الطلبات المسترجعة' },
      { name: 'الطلبات الملغاة', text: 'الطلبات الملغاة' },
    ];
    features.forEach(f => {
      console.log(`  ${bodyText.includes(f.text) ? '✅' : '⚠️'} ${f.name}`);
    });
    
    // فحص أزرار الفترة
    const periodButtons = await page.$$('button:has-text("اليوم"), button:has-text("الأسبوع"), button:has-text("الشهر")');
    console.log(`\n  أزرار الفترة: ${periodButtons.length}`);
  } else {
    console.log('⚠️ تبويب الطلبات غير موجود');
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
