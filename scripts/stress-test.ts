/**
 * اختبار تحميل شامل لنظام مطعم التكية
 * - إنشاء 1000 طلب متزامن
 * - قياس زمن الاستجابة
 * - اختبار API endpoints تحت الضغط
 * - اختبار قاعدة البيانات
 */

const BASE_URL = 'https://mataam-tekiya.vercel.app'
const CONCURRENT_ORDERS = 100 // عدد الطلبات المتزامنة في كل دفعة
const TOTAL_BATCHES = 10 // عدد الدفعات (10 × 100 = 1000 طلب)

interface TestResult {
  totalRequests: number
  successCount: number
  failCount: number
  avgResponseTime: number
  minResponseTime: number
  maxResponseTime: number
  totalTime: number
  requestsPerSecond: number
  errors: string[]
}

async function fetchMenuItem(): Promise<{id: string, name: string, price: number} | null> {
  try {
    const res = await fetch(`${BASE_URL}/api/public/menu`)
    const json = await res.json()
    const items = json.items || []
    if (items.length === 0) return null
    return {
      id: items[0].id,
      name: items[0].name,
      price: items[0].discountedPrice || items[0].price,
    }
  } catch {
    return null
  }
}

async function placeOrder(item: {id: string, name: string, price: number}, orderNum: number): Promise<{success: boolean, time: number, error?: string}> {
  const start = Date.now()
  try {
    const res = await fetch(`${BASE_URL}/api/public/place-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: `زبون اختبار ${orderNum}`,
        customerPhone: `01000${String(orderNum).padStart(5, '0')}`,
        tableNumber: String((orderNum % 20) + 1),
        items: [{
          menuItemId: item.id,
          name: item.name,
          quantity: Math.floor(Math.random() * 3) + 1,
          price: item.price,
        }],
        paymentMethod: 'cash',
        orderType: 'dine_in',
        cashierCode: 'C002',
      }),
    })
    const json = await res.json()
    const time = Date.now() - start
    return {
      success: res.ok && json.success,
      time,
      error: !res.ok ? json.error : undefined,
    }
  } catch (e: any) {
    return {
      success: false,
      time: Date.now() - start,
      error: e.message,
    }
  }
}

async function testEndpoint(endpoint: string, method = 'GET', body?: any): Promise<{success: boolean, time: number, status: number}> {
  const start = Date.now()
  try {
    const opts: any = { method, headers: {} }
    if (body) {
      opts.headers['Content-Type'] = 'application/json'
      opts.body = JSON.stringify(body)
    }
    const res = await fetch(`${BASE_URL}${endpoint}`, opts)
    return {
      success: res.ok,
      time: Date.now() - start,
      status: res.status,
    }
  } catch (e: any) {
    return {
      success: false,
      time: Date.now() - start,
      status: 0,
    }
  }
}

async function runBatch(batchNum: number, item: {id: string, name: string, price: number}): Promise<TestResult> {
  const results: Array<{success: boolean, time: number, error?: string}> = []
  const start = Date.now()

  // إنشاء CONCURRENT_ORDERS طلب متزامن
  const promises: Promise<{success: boolean, time: number, error?: string}>[] = []
  for (let i = 0; i < CONCURRENT_ORDERS; i++) {
    const orderNum = (batchNum - 1) * CONCURRENT_ORDERS + i + 1
    promises.push(placeOrder(item, orderNum))
  }

  const batchResults = await Promise.all(promises)
  results.push(...batchResults)

  const totalTime = Date.now() - start
  const successCount = results.filter(r => r.success).length
  const failCount = results.filter(r => !r.success).length
  const times = results.map(r => r.time)
  const avgResponseTime = times.reduce((s, t) => s + t, 0) / times.length
  const minResponseTime = Math.min(...times)
  const maxResponseTime = Math.max(...times)
  const errors = results.filter(r => r.error).slice(0, 3).map(r => r.error!)

  return {
    totalRequests: results.length,
    successCount,
    failCount,
    avgResponseTime: Math.round(avgResponseTime),
    minResponseTime,
    maxResponseTime,
    totalTime,
    requestsPerSecond: Math.round((results.length / totalTime) * 1000),
    errors,
  }
}

async function main() {
  console.log('🚀 اختبار تحميل شامل لنظام مطعم التكية')
  console.log('═'.repeat(60))
  console.log(`📋 الهدف: ${TOTAL_BATCHES * CONCURRENT_ORDERS} طلب (${CONCURRENT_ORDERS} متزامن × ${TOTAL_BATCHES} دفعات)`)
  console.log(`🌐 الرابط: ${BASE_URL}`)
  console.log('═'.repeat(60))

  // 1. جلب طبق من المنيو
  console.log('\n📦 جلب بيانات المنيو...')
  const item = await fetchMenuItem()
  if (!item) {
    console.log('❌ فشل في جلب المنيو')
    return
  }
  console.log(`✅ الطبق: ${item.name} - ${item.price} ج.س`)

  // 2. اختبار API endpoints الأساسية
  console.log('\n🔍 اختبار API endpoints الأساسية...')
  const endpoints = [
    { name: 'الصفحة الرئيسية', path: '/', method: 'GET' },
    { name: 'صفحة المنيو', path: '/menu', method: 'GET' },
    { name: 'API المنيو', path: '/api/public/menu', method: 'GET' },
    { name: 'API الكاشيرات', path: '/api/public/cashiers', method: 'GET' },
    { name: 'API التوصيات', path: '/api/public/recommendations', method: 'GET' },
    { name: 'API التنظيف', path: '/api/public/cleanup-orders', method: 'GET' },
  ]

  for (const ep of endpoints) {
    const result = await testEndpoint(ep.path, ep.method)
    console.log(`  ${result.success ? '✅' : '❌'} ${ep.name}: HTTP ${result.status} - ${result.time}ms`)
  }

  // 3. اختبار تحميل الطلبات المتزامنة
  console.log('\n'.repeat(2))
  console.log('🔥 اختبار تحميل الطلبات المتزامنة')
  console.log('═'.repeat(60))

  const allResults: TestResult[] = []
  let totalSuccess = 0
  let totalFail = 0
  const overallStart = Date.now()

  for (let batch = 1; batch <= TOTAL_BATCHES; batch++) {
    console.log(`\n📦 الدفعة ${batch}/${TOTAL_BATCHES} (${CONCURRENT_ORDERS} طلب متزامن)...`)
    const result = await runBatch(batch, item)
    allResults.push(result)
    totalSuccess += result.successCount
    totalFail += result.failCount

    console.log(`  ✅ نجح: ${result.successCount} | ❌ فشل: ${result.failCount}`)
    console.log(`  ⏱️  المتوسط: ${result.avgResponseTime}ms | الأدنى: ${result.minResponseTime}ms | الأعلى: ${result.maxResponseTime}ms`)
    console.log(`  📊 الإنتاجية: ${result.requestsPerSecond} طلب/ثانية`)
    if (result.errors.length > 0) {
      console.log(`  ⚠️  أخطاء: ${result.errors[0]}`)
    }

    // انتظار قصير بين الدفعات
    if (batch < TOTAL_BATCHES) {
      await new Promise(r => setTimeout(r, 500))
    }
  }

  const overallTime = Date.now() - overallStart

  // 4. النتائج النهائية
  console.log('\n'.repeat(2))
  console.log('═'.repeat(60))
  console.log('📊 النتائج النهائية')
  console.log('═'.repeat(60))
  console.log(`📦 إجمالي الطلبات: ${TOTAL_BATCHES * CONCURRENT_ORDERS}`)
  console.log(`✅ نجح: ${totalSuccess}`)
  console.log(`❌ فشل: ${totalFail}`)
  console.log(`📈 نسبة النجاح: ${((totalSuccess / (TOTAL_BATCHES * CONCURRENT_ORDERS)) * 100).toFixed(1)}%`)
  console.log(`⏱️  الوقت الإجمالي: ${(overallTime / 1000).toFixed(1)} ثانية`)
  console.log(`📊 متوسط الإنتاجية: ${Math.round((TOTAL_BATCHES * CONCURRENT_ORDERS / overallTime) * 1000)} طلب/ثانية`)

  // إحصائيات زمن الاستجابة
  const allTimes = allResults.flatMap(r => [r.avgResponseTime])
  const avgOverall = Math.round(allTimes.reduce((s, t) => s + t, 0) / allTimes.length)
  const minOverall = Math.min(...allResults.map(r => r.minResponseTime))
  const maxOverall = Math.max(...allResults.map(r => r.maxResponseTime))

  console.log(`\n⏱️  زمن الاستجابة:`)
  console.log(`  المتوسط: ${avgOverall}ms`)
  console.log(`  الأدنى: ${minOverall}ms`)
  console.log(`  الأعلى: ${maxOverall}ms`)

  // 5. تقييم الأداء
  console.log('\n' + '═'.repeat(60))
  console.log('📝 تقييم الأداء')
  console.log('═'.repeat(60))

  const successRate = (totalSuccess / (TOTAL_BATCHES * CONCURRENT_ORDERS)) * 100
  const grade =
    successRate >= 95 ? 'ممتاز ✅' :
    successRate >= 80 ? 'جيد ✅' :
    successRate >= 60 ? 'مقبول ⚠️' :
    'ضعيف ❌'

  console.log(`التقييم العام: ${grade}`)
  console.log(`نسبة النجاح: ${successRate.toFixed(1)}%`)

  if (avgOverall < 500) {
    console.log(`زمن الاستجابة: ممتاز (أقل من 500ms) ✅`)
  } else if (avgOverall < 1000) {
    console.log(`زمن الاستجابة: جيد (أقل من ثانية) ✅`)
  } else if (avgOverall < 3000) {
    console.log(`زمن الاستجابة: بطيء (أكثر من ثانية) ⚠️`)
  } else {
    console.log(`زمن الاستجابة: بطيء جداً (أكثر من 3 ثوانٍ) ❌`)
  }

  if (maxOverall < 5000) {
    console.log(`أقصى زمن استجابة: مقبول (أقل من 5 ثوانٍ) ✅`)
  } else {
    console.log(`أقصى زمن استجابة: مرتفع (أكثر من 5 ثوانٍ) ⚠️`)
  }

  console.log('\n' + '═'.repeat(60))
  console.log('🏁 انتهى الاختبار')
  console.log('═'.repeat(60))
}

main().catch(console.error)
