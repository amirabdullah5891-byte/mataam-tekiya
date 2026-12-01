import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 300)}`);
  });
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(15000); // انتظار أطول
  
  const elements = await page.evaluate(() => {
    const result: any = {};
    result.totalButtons = document.querySelectorAll('button').length;
    result.videos = document.querySelectorAll('video').length;
    result.images = document.querySelectorAll('img').length;
    result.bodyText = document.body?.innerText || '';
    return result;
  });
  
  console.log('أزرار:', elements.totalButtons);
  console.log('فيديو:', elements.videos);
  console.log('صور:', elements.images);
  
  const fullText = elements.bodyText;
  console.log('\n=== فحص الميزات (نص كامل) ===');
  const features = [
    'ننصح', 'توصيات', 'AI', 'اقتراح', 'تتبع', 'عضوية', 'ولاء',
    'English', 'Français', 'إكرامية', 'مزاج', 'ميزانية', 'الشيف', 'الأكثر'
  ];
  features.forEach(f => {
    console.log(`  ${fullText.includes(f) ? '✅' : '⚠️'} ${f}`);
  });
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 5).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
