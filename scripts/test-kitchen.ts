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
  
  // تسجيل دخول kitchen1
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'kitchen1');
  await page.fill('input[type="password"]', 'kitchen123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 1500) || '');
  
  console.log('=== محتوى صفحة غرفة المناولة ===');
  console.log(bodyText.slice(0, 800));
  
  // فحص الميزات
  console.log('\n=== فحص ميزات غرفة المناولة ===');
  const features = [
    { name: 'عنوان غرفة المناولة', text: 'غرفة المناولة' },
    { name: 'عمود بانتظار التأكيد', text: 'بانتظار التأكيد' },
    { name: 'عمود تم التأكيد', text: 'تم التأكيد' },
    { name: 'عمود قيد التحضير', text: 'قيد التحضير' },
    { name: 'عمود جاهز', text: 'جاهز' },
    { name: 'طلبات', text: 'طلب' },
  ];
  features.forEach(f => {
    console.log(`  ${bodyText.includes(f.text) ? '✅' : '⚠️'} ${f.name}`);
  });
  
  // فحص عدم وجود ميزات الكاشير/المدير
  console.log('\n=== فحص عدم ظهور ميزات أخرى ===');
  const hiddenFeatures = ['واجهة الكاشير', 'المخزون', 'التقارير', 'المستخدمون', 'الإعدادات', 'سلة', 'محاسبة'];
  hiddenFeatures.forEach(f => {
    console.log(`  ${bodyText.includes(f) ? '⚠️ ظهر' : '✅ مخفي'} ${f}`);
  });
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
