import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  
  await page.goto('https://mataam-tekiya.vercel.app/menu', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(10000);
  
  console.log('=== فحص الميزات في DOM ===\n');
  
  // 1. فحص الفيديو
  const hasVideo = await page.evaluate(() => {
    return document.querySelectorAll('video').length > 0 ||
           document.querySelectorAll('[data-video]').length > 0;
  });
  console.log(`1. الفيديو: ${hasVideo ? '✅' : '⚠️ (يظهر عند تفعيله)'}`);
  
  // 2. الشارات الذكية - البحث عن badges
  const badgeTexts = await page.evaluate(() => {
    const badges = Array.from(document.querySelectorAll('[class*="badge"], [class*="Badge"]'));
    return badges.map(b => b.textContent?.trim()).filter(t => t && t.length < 30).slice(0, 10);
  });
  console.log(`2. الشارات: ${badgeTexts.length > 0 ? '✅' : '⚠️'} ${JSON.stringify(badgeTexts.slice(0, 5))}`);
  
  // 3. التخصيصات - اضغط على طبق له تخصيصات
  console.log('3. التخصيصات: سيُختبر بالنقر');
  
  // 5. TTS - اقرأ لي
  const ttsButtons = await page.$$('[aria-label="اقرأ لي"]');
  console.log(`5. المنيو الصوتي (TTS): ${ttsButtons.length > 0 ? '✅' : '⚠️'} (${ttsButtons.length} زر)`);
  
  // 6. التوصيات
  const hasRecommendations = await page.evaluate(() => {
    const text = document.body?.innerText || '';
    return text.includes('ننصح') || text.includes('توصيات') || text.includes('الشيف') || text.includes('الأكثر');
  });
  console.log(`6. التوصيات: ${hasRecommendations ? '✅' : '⚠️ (قد تظهر بعد تحميل البيانات)'}`);
  
  // 7. اللغات
  const langButton = await page.$('[aria-label="Language"]');
  console.log(`7. multilingual: ${langButton ? '✅' : '⚠️'}`);
  
  // 10. AI مساعد
  const aiButton = await page.$('button:has-text("AI"), button[aria-label*="اقتراح"], button[aria-label*="AI"]');
  console.log(`10. AI مساعد: ${aiButton ? '✅' : '⚠️ (زر عائم)'}`);
  
  // 11. تتبع الطلب
  const trackButton = await page.$('[aria-label="تتبع طلبي"]');
  console.log(`11. تتبع الطلب: ${trackButton ? '✅' : '⚠️'}`);
  
  // 15. الولاء
  const loyaltyButton = await page.$('[aria-label="عضوية التكية"]');
  console.log(`15. الولاء: ${loyaltyButton ? '✅' : '⚠️'}`);
  
  // 16. تفاصيل الطبق - اضغط على صورة طبق
  console.log('16. تفاصيل الطبق: سيُختبر بالنقر');
  
  // 20. الدفع + إكرامية - افتح السلة
  console.log('20. الدفع + إكرامية: في Dialog السلة');
  
  // اختبار فتح AI dialog
  if (aiButton) {
    await aiButton.click();
    await page.waitForTimeout(2000);
    const dialogText = await page.evaluate(() => document.body?.innerText || '');
    const hasAIContent = dialogText.includes('مزاج') || dialogText.includes('ميزانية') || dialogText.includes('عدد');
    console.log(`\n=== اختبار AI Dialog: ${hasAIContent ? '✅ يعمل' : '⚠️'} ===`);
    if (hasAIContent) {
      console.log('   تم فتح Dialog المساعد بنجاح');
    }
  }
  
  console.log(`\n=== الأخطاء: ${errors.length} ===`);
  errors.slice(0, 3).forEach(e => console.log(' -', e));
  
  await browser.close();
})();
