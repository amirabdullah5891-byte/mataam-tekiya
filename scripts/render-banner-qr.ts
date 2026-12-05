/**
 * تصدير لافتة 97×195سم مع QR codes إلى PNG
 */
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import { join } from 'path';

async function renderBanner() {
  const htmlPath = join(process.cwd(), 'scripts/banner-97x195-qr.html');
  const outputPath = join(process.cwd(), 'download/لافتة-مطعم-التكية-97x195سم-QR.png');

  const html = readFileSync(htmlPath, 'utf-8');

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
  if (!banner) throw new Error('عنصر #banner غير موجود');

  await banner.screenshot({ path: outputPath, type: 'png', omitBackground: false });

  await browser.close();

  console.log(`✅ تم تصدير اللافتة إلى: ${outputPath}`);
  console.log(`📐 المقاس: ${baseWidth * scale} × ${baseHeight * scale} بكسل`);
}
renderBanner().catch(console.error);
