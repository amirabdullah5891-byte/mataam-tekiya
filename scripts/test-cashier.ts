import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 200)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  
  // تسجيل الدخول كـ cashier1
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  const title = await page.title();
  const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 1000) || '');
  
  console.log('Title:', title);
  console.log('\nمحتوى صفحة الكاشير:');
  console.log(bodyText.slice(0, 500));
  
  // فحص الميزات
  console.log('\n=== فحص ميزات الكاشير ===');
  const features = [
    { name: 'واجهة الكاشier', text: 'واجهة الكاشير' },
    { name: 'تبويب طلب جديد', text: 'طلب جديد' },
    { name: 'تبويب الطلبات', text: 'الطلبات' },
    { name: 'المنيو', text: 'مشويات' },
    { name: 'السلة', text: 'السلة' },
    { name: 'بيانات الزبون', text: 'الزبون' },
  ];
  features.forEach(f => {
    console.log(`  ${bodyText.includes(f.text) ? '✅' : '⚠️'} ${f.name}`);
  });
  
  // فحص عدم وجود ميزات المدير
  console.log('\n=== فحص عدم ظهور ميزات المدير ===');
  const adminFeatures = ['المخزون', 'التقارير', 'المستخدمون', 'الإعدادات', 'سجل الأحداث', 'الأصول'];
  adminFeatures.forEach(f => {
    console.log(`  ${bodyText.includes(f) ? '⚠️ ظهر (مشكلة!)' : '✅ مخفي'} ${f}`);
  });
  
  // فحص الأزرار
  const buttons = await page.evaluate(() => 
    Array.from(document.querySelectorAll('button')).map(b => b.textContent?.trim() || '').filter(t => t).slice(0, 15)
  );
  console.log('\nأزرار:', buttons);
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
