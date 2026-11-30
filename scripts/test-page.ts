import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`CONSOLE: ${msg.text().slice(0, 200)}`);
  });
  page.on('pageerror', err => errors.push(`PAGE ERROR: ${err.message.slice(0, 200)}`));
  
  try {
    await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    
    const title = await page.title();
    const bodyText = await page.evaluate(() => document.body?.innerText?.slice(0, 500) || 'empty');
    console.log('Title:', title);
    console.log('Body text:', bodyText);
    console.log('Errors found:', errors.length);
    errors.slice(0, 5).forEach(e => console.log(' -', e));
  } catch (e: any) {
    console.log('Navigation error:', e.message);
  }
  
  await browser.close();
})();
