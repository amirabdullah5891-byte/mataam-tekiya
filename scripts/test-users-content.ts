import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'admin');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  // الذهاب لصفحة المستخدمين
  await page.click('button:has-text("المستخدمون")');
  await page.waitForTimeout(5000);
  
  // البحث عن عناوين المستخدمين
  const userNames = await page.evaluate(() => {
    const text = document.body?.innerText || ''
    const names = ['admin', 'cashier1', 'kitchen1', 'ahmed', 'خليفة']
    return names.filter(n => text.includes(n))
  })
  console.log(`المستخدمون المعروضون: ${userNames.join(', ')}`)
  
  // فحص عنوان الصفحة
  const hasTitle = await page.evaluate(() => 
    document.body?.innerText?.includes('المستخدمون') || false
  )
  console.log(`عنوان 'المستخدمون': ${hasTitle ? '✅' : '⚠️'}`)
  
  // فحص بطاقات الأدوار
  const hasRoles = await page.evaluate(() => {
    const text = document.body?.innerText || ''
    return ['مدير', 'مشرف', 'كاشير', 'غرفة المناولة'].some(r => text.includes(r))
  })
  console.log(`بطاقات الأدوار: ${hasRoles ? '✅' : '⚠️'}`)
  
  await browser.close();
})();
