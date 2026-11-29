/**
 * تصدير لافتة المطعم إلى PNG عالي الدقة للطباعة
 * المقاس الجديد: 1م × 0.75م (نسبة 4:3)
 */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { join } from 'path';

async function renderBanner() {
  const htmlPath = join(process.cwd(), 'scripts/banner-design.html');
  const outputPath = join(process.cwd(), 'download/لافتة-مطعم-التكية-1x0.75م.png');

  const html = readFileSync(htmlPath, 'utf-8');

  // المقاس الجديد: 1م × 0.75م
  // HTML base: 2000×1500 بكسل
  // deviceScaleFactor = 4 → 8000×6000 بكسل نهائي
  // عند 200 DPI: 1m = 7874px, 0.75m = 5905px (مناسب جداً للطباعة)
  const scale = 4;
  const baseWidth = 2000;
  const baseHeight = 1500;

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: baseWidth, height: baseHeight },
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();

  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(3000);

  // تنفيذ الـ script لإضافة الصور
  await page.evaluate(() => {
    return new Promise(resolve => setTimeout(resolve, 1000));
  });

  const banner = await page.$('#banner');
  if (!banner) {
    throw new Error('عنصر #banner غير موجود');
  }

  await banner.screenshot({
    path: outputPath,
    type: 'png',
    omitBackground: false,
  });

  await browser.close();

  const finalWidth = baseWidth * scale;
  const finalHeight = baseHeight * scale;
  console.log(`✅ تم تصدير اللافتة إلى: ${outputPath}`);
  console.log(`📐 المقاس النهائي: ${finalWidth} × ${finalHeight} بكسل`);
  console.log(`📏 المقاس عند 200 DPI: ${(finalWidth/200*2.54/100).toFixed(2)}م × ${(finalHeight/200*2.54/100).toFixed(2)}م`);
  console.log(`📊 نسبة العرض: ${(finalWidth/finalHeight).toFixed(2)}:1 (المطلوب 1.33:1)`);
}

renderBanner().catch(console.error);
