import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 300)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  
  const title = await page.title();
  console.log('Title:', title);
  
  const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 800) || '');
  console.log('\nمحتوى الصفحة:');
  console.log(bodyText.slice(0, 500));
  
  // فحص وجود الميزات
  console.log('\n=== فحص الميزات ===');
  const features = [
    { name: 'لافتة المنيو', text: 'مطعم التكية' },
    { name: 'قسم التوصيات', text: 'ننصح' },
    { name: 'اللغات', text: 'عربي' },
    { name: 'تتبع الطلب', text: 'تتبع' },
    { name: 'الولاء', text: 'عضوية' },
    { name: 'AI مساعد', text: 'اقتراح' },
  ];
  
  for (const f of features) {
    const found = bodyText.includes(f.text);
    console.log(`  ${found ? '✅' : '⚠️'} ${f.name}: ${found ? 'موجود' : 'غير موجود'}`);
  }
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
