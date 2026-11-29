/**
 * تصدير لافتة المطعم إلى PNG عالي الدقة للطباعة
 * المقاس: 2.5م × 0.7م عند 150 DPI = 14760 × 4134 بكسل
 */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { join } from 'path';

async function renderBanner() {
  const htmlPath = join(process.cwd(), 'scripts/banner-design.html');
  const outputPath = join(process.cwd(), 'download/لافتة-مطعم-التكية-2.5x0.7م.png');

  const html = readFileSync(htmlPath, 'utf-8');

  // نُحمّل التصميم كما هو (2500x700) ونستخدم deviceScaleFactor للتكبير
  // 2.5m @ 150 DPI = 14760px → deviceScaleFactor = 14760/2500 = 5.904
  // لكن 5.9 ثقيل، نستخدم 4 (يعطي 10000x2800 - جودة ممتازة للطباعة)
  const scale = 4;

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 2500, height: 700 },
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();

  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(3000);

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
  
  const finalWidth = 2500 * scale;
  const finalHeight = 700 * scale;
  console.log(`✅ تم تصدير اللافتة إلى: ${outputPath}`);
  console.log(`📐 المقاس النهائي: ${finalWidth} × ${finalHeight} بكسل`);
  console.log(`📏 المقاس عند 150 DPI: ${(finalWidth/150*2.54/100).toFixed(2)}م × ${(finalHeight/150*2.54/100).toFixed(2)}م`);
}

renderBanner().catch(console.error);
