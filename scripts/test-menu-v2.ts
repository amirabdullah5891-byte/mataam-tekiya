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
  await page.waitForTimeout(8000);
  
  // فحص الأزرار والعناصر بدلاً من النص
  const elements = await page.evaluate(() => {
    const result: any = {};
    // فحص وجود أزرار بنصوص مختلفة
    const allButtons = Array.from(document.querySelectorAll('button'));
    result.totalButtons = allButtons.length;
    result.buttonTexts = allButtons.map(b => b.textContent?.trim() || '').filter(t => t).slice(0, 20);
    
    // فحص وجود صور/فيديو
    result.videos = document.querySelectorAll('video').length;
    result.images = document.querySelectorAll('img').length;
    
    // فحص وجود dialogs
    result.dialogs = document.querySelectorAll('[role="dialog"]').length;
    
    // فحص نص كامل
    result.bodyText = document.body?.innerText?.slice(0, 2000) || '';
    
    return result;
  });
  
  console.log('=== معلومات الصفحة ===');
  console.log('أزرار:', elements.totalButtons);
  console.log('فيديو:', elements.videos);
  console.log('صور:', elements.images);
  console.log('Dialogs:', elements.dialogs);
  console.log('\nنصوص الأزرار:');
  elements.buttonTexts.forEach((t: string) => console.log(' -', t));
  
  // البحث في النص الكامل
  console.log('\n=== البحث في النص الكامل ===');
  const fullText = elements.bodyText;
  const features = [
    'ننصح', 'توصيات', 'AI', 'اقتراح', 'تتبع', 'طلب', 'عضوية', 'ولاء',
    'عربي', 'English', 'Français', 'لغة', 'إكرامية', 'مزاج', 'ميزانية'
  ];
  features.forEach(f => {
    console.log(`  ${fullText.includes(f) ? '✅' : '⚠️'} ${f}`);
  });
  
  console.log(`\nأخطاء: ${errors.length}`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
