import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(8000);
  
  // التمرير لأسفل لتفعيل الميزات الكسولة
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2000);
  
  // البحث في كل النص
  const fullText = await page.evaluate(() => document.body?.innerText || '');
  
  console.log('=== فحص شامل ===');
  const features = [
    'ننصح', 'توصيات', 'اقتراح', 'تتبع', 'عضوية', 'ولاء',
    'English', 'Français', 'إكرامية', 'مزاج', 'ميزانية',
    'الشيف', 'الأكثر', 'جديد', 'تقييم', 'AI', 'السلة'
  ];
  features.forEach(f => {
    console.log(`  ${fullText.includes(f) ? '✅' : '⚠️'} ${f}`);
  });
  
  // البحث عن عناصر بـ aria-label
  const ariaLabels = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[aria-label]'))
      .map(e => e.getAttribute('aria-label'))
      .filter(Boolean)
      .slice(0, 15);
  });
  console.log('\naria-labels:', ariaLabels);
  
  // فحص الـ buttons التي تحتوي على أيقونات
  const iconButtons = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button svg'))
      .map(svg => svg.parentElement?.getAttribute('aria-label') || svg.getAttribute('class')?.slice(0, 50))
      .filter(Boolean)
      .slice(0, 10);
  });
  console.log('\nأزرار بأيقونات:', iconButtons);
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
