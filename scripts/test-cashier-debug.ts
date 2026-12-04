import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  const errors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', err => errors.push(err.message.slice(0, 300)));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
  });
  
  await page.goto('https://mataam-tekiya.vercel.app', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.fill('input[type="text"], input[placeholder*="مستخدم"]', 'cashier1');
  await page.fill('input[type="password"]', 'test123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(8000);
  
  const bodyText = await page.evaluate(() => document.body?.innerText || '');
  console.log('=== محتوى صفحة الكاشير (أول 800 حرف) ===');
  console.log(bodyText.slice(0, 800));
  
  // فحص التبويبات
  console.log('\n=== التبويبات ===');
  const tabs = ['إنشاء طلب', 'تنتظر الدفع', 'تتبع', 'مدفوعات'];
  tabs.forEach(t => {
    console.log(`  ${bodyText.includes(t) ? '✅' : '⚠️'} ${t}`);
  });
  
  // فحص كل زر
  const buttons = await page.evaluate(() => 
    Array.from(document.querySelectorAll('button')).map(b => ({
      text: b.textContent?.trim() || '',
      disabled: b.disabled,
      ariaLabel: b.getAttribute('aria-label') || ''
    })).filter(b => b.text || b.ariaLabel).slice(0, 30)
  );
  console.log('\n=== الأزرار ===');
  buttons.forEach((b, i) => {
    if (b.disabled) console.log(`  ⚠️ [معطل] ${b.text || b.ariaLabel}`);
  });
  
  // اختبار تبويب "إنشاء طلب"
  console.log('\n=== اختبار تبويب إنشاء طلب ===');
  const posTab = await page.$('button:has-text("إنشاء طلب")');
  if (posTab) {
    await posTab.click();
    await page.waitForTimeout(3000);
    
    const posText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`  المنيو يظهر: ${posText.includes('مشويات') || posText.includes('أطباق') ? '✅' : '⚠️'}`);
    console.log(`  السلة تظهر: ${posText.includes('السلة') || posText.includes('سلة') ? '✅' : '⚠️'}`);
    
    // محاولة إضافة طبق
    const addBtns = await page.$$('button:has-text("إضافة")');
    console.log(`  أزرار إضافة: ${addBtns.length}`);
    
    if (addBtns.length > 0) {
      await addBtns[0].click();
      await page.waitForTimeout(1500);
      
      // فحص السلة بعد الإضافة
      const cartText = await page.evaluate(() => document.body?.innerText || '');
      const hasCartItem = cartText.includes('1×') || cartText.includes('السلة') && !cartText.includes('السلة فارغة');
      console.log(`  تم الإضافة للسلة: ${hasCartItem ? '✅' : '⚠️'}`);
      
      // فحص زر إتمام الطلب
      const checkoutBtn = await page.$('button:has-text("إتمام"), button:has-text("إرسال"), button:has-text("تأكيد")');
      console.log(`  زر إتمام الطلب: ${checkoutBtn ? '✅' : '⚠️'}`);
    }
  }
  
  // اختبار تبويب "تنتظر الدفع"
  console.log('\n=== اختبار تبويب تنتظر الدفع ===');
  const pendingTab = await page.$('button:has-text("تنتظر الدفع")');
  if (pendingTab) {
    await pendingTab.click();
    await page.waitForTimeout(3000);
    
    const pendingText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`  المحتوى يظهر: ${pendingText.length > 100 ? '✅' : '⚠️'}`);
    
    // فحص وجود رسالة المحاسبة
    const hasPayMessage = pendingText.includes('محاسبة') || pendingText.includes('الرجاء');
    console.log(`  رسالة المحاسبة: ${hasPayMessage ? '✅' : '⚠️'}`);
  }
  
  // اختبار تبويب "تتبع"
  console.log('\n=== اختبار تبويب تتبع الطلبات ===');
  const trackTab = await page.$('button:has-text("تتبع")');
  if (trackTab) {
    await trackTab.click();
    await page.waitForTimeout(3000);
    
    const trackText = await page.evaluate(() => document.body?.innerText || '');
    console.log(`  المحتوى يظهر: ${trackText.length > 100 ? '✅' : '⚠️'}`);
  }
  
  console.log(`\n=== الأخطاء ===`);
  console.log(`page errors: ${errors.length}`);
  errors.slice(0, 5).forEach(e => console.log('  -', e));
  console.log(`console errors: ${consoleErrors.length}`);
  consoleErrors.slice(0, 5).forEach(e => console.log('  -', e));
  
  await browser.close();
})();
