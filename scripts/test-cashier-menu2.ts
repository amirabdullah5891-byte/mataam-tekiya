import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  // اعتراض network requests
  const apiResponses: any[] = [];
  page.on('response', async (response) => {
    const url = response.url();
    if (url.includes('/api/public/menu')) {
      const status = response.status();
      try {
        const body = await response.json();
        apiResponses.push({ url, status, itemCount: body.items?.length || 0 });
      } catch {
        apiResponses.push({ url, status, error: 'parse error' });
      }
    }
  });
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(8000);
  
  console.log('=== API Responses ===');
  apiResponses.forEach(r => {
    console.log(`  ${r.url}: ${r.status} | items: ${r.itemCount}`);
  });
  
  // فحص DOM بشكل أعمق
  const html = await page.evaluate(() => {
    // البحث عن أي عنصر يحتوي على "لا توجد أصناف"
    const emptyState = document.body?.innerText?.includes('لا توجد أصناف');
    // البحث عن cards
    const cards = document.querySelectorAll('[class*="card"], [class*="Card"]').length;
    // البحث عن grid
    const grids = document.querySelectorAll('[class*="grid"]').length;
    return { emptyState, cards, grids };
  });
  console.log('\n=== DOM Analysis ===');
  console.log(`  Empty state visible: ${html.emptyState}`);
  console.log(`  Cards: ${html.cards}`);
  console.log(`  Grids: ${html.grids}`);
  
  await browser.close();
})();
