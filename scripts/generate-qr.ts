/**
 * توليد QR Code لرابط المنيو الإلكتروني
 */
import QRCode from 'qrcode';
import { writeFileSync } from 'fs';
import { join } from 'path';

async function generateQR() {
  const menuUrl = 'https://mataam-tekiya.vercel.app/menu';
  const outputPath = join(process.cwd(), 'scripts/banner-assets/qrcode.png');

  await QRCode.toFile(outputPath, menuUrl, {
    width: 800,
    margin: 1,
    color: {
      dark: '#5D1A0D',  // أحمر داكن كالألوان
      light: '#FFF8DC', // كريمي
    },
    errorCorrectionLevel: 'H',
  });

  // توليد نسخة base64 للاستخدام في HTML
  const qrDataUrl = await QRCode.toDataURL(menuUrl, {
    width: 800,
    margin: 1,
    color: {
      dark: '#5D1A0D',
      light: '#FFF8DC',
    },
    errorCorrectionLevel: 'H',
  });

  console.log(`✅ تم حفظ QR Code في: ${outputPath}`);
  console.log(`🔗 يوجه إلى: ${menuUrl}`);
  console.log(`📊 حجم base64: ${qrDataUrl.length} حرف`);

  // حفظ base64 في ملف منفصل
  writeFileSync('scripts/banner-assets/qrcode-base64.txt', qrDataUrl);
  console.log('💾 تم حفظ base64 في qrcode-base64.txt');
}

generateQR().catch(console.error);
