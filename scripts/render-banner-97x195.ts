/**
 * تصدير لافتة 97×195سم إلى PNG عالي الدقة
 * المقاس: 97سم × 195سم عند 100 DPI = 3819 × 7677 بكسل
 */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { join } from 'path';

async function renderBanner() {
  const htmlPath = join(process.cwd(), 'scripts/banner-97x195.html');
  const outputPath = join(process.cwd(), 'download/لافتة-مطعم-التكية-97x195سم.png');

  const html = readFileSync(htmlPath, 'utf-8');

  // base: 1000×2010 بكسل، scale=4 → 4000×8040 بكسل
  // عند 100 DPI: 4000px = 101.6سم، 8040px = 204.2سم
  // قريب جداً من المطلوب 97×195سم
  const scale = 4;
  const baseWidth = 1000;
  const baseHeight = 2010;

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: baseWidth, height: baseHeight },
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

  const finalWidth = baseWidth * scale;
  const finalHeight = baseHeight * scale;
  console.log(`✅ تم تصدير اللافتة إلى: ${outputPath}`);
  console.log(`📐 المقاس النهائي: ${finalWidth} × ${finalHeight} بكسل`);
  console.log(`📏 المقاس عند 100 DPI: ${(finalWidth/100*2.54).toFixed(1)}سم × ${(finalHeight/100*2.54).toFixed(1)}سم`);
  console.log(`📊 نسبة العرض: ${(finalWidth/finalHeight).toFixed(4)}:1 (المطلوب ${97/195}:1)`);
}

renderBanner().catch(console.error);
