/**
 * Service Worker - مطعم التكية
 * يتيح العمل بدون إنترنت + تخزين مؤقت + إشعارات Push
 */

const CACHE_NAME = 'tekiya-v3-2026'
const STATIC_CACHE = 'tekiya-static-v3'
const DYNAMIC_CACHE = 'tekiya-dynamic-v3'

// الملفات الأساسية للتخزين (تعمل بدون إنترنت)
const STATIC_FILES = [
  '/',
  '/menu',
  '/qrcode',
  '/kiosk',
  '/mobile-app',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon-32.png',
  '/favicon-16.png',
  '/restaurant-logo.png',
  '/menu-banner.png',
  '/offline.html',
]

// تثبيت Service Worker
self.addEventListener('install', (event) => {
  console.log('[SW] تثبيت Service Worker')
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('[SW] تخزين الملفات الأساسية')
      return cache.addAll(STATIC_FILES).catch(() => {})
    })
  )
  self.skipWaiting()
})

// تفعيل Service Worker
self.addEventListener('activate', (event) => {
  console.log('[SW] تفعيل Service Worker')
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
          .map((key) => caches.delete(key))
      )
    })
  )
  self.clients.claim()
})

// استراتيجية التخزين: Network First للـ API، Cache First للملفات الثابتة
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // تجاهل الطلبات غير GET
  if (request.method !== 'GET') return

  // استراتيجية Network First للـ API (البيانات الحديثة دائماً)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          // تخزين مؤقت للـ API الناجحة
          if (response.ok) {
            const clone = response.clone()
            caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(request, clone)
            })
          }
          return response
        })
        .catch(() => {
          // عند فشل الإنترنت، استخدم المخزن المؤقت
          return caches.match(request)
        })
    )
    return
  }

  // استراتيجية Cache First للملفات الثابتة (صور، CSS، JS)
  if (
    url.pathname.startsWith('/_next/') ||
    url.pathname.match(/\.(png|jpg|jpeg|svg|ico|woff|woff2|css|js)$/)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        return (
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const clone = response.clone()
              caches.open(DYNAMIC_CACHE).then((cache) => {
                cache.put(request, clone)
              })
            }
            return response
          })
        )
      })
    )
    return
  }

  // استراتيجية Stale While Revalidate للصفحات
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone()
            caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(request, clone)
            })
          }
          return response
        })
        .catch(() => {
          // عند فشل الإنترنت، اعرض صفحة offline
          return caches.match('/offline.html')
        })
      return cached || fetchPromise
    })
  )
})

// ============ إشعارات Push ============
self.addEventListener('push', (event) => {
  console.log('[SW] استلام إشعار Push')
  let data = { title: 'مطعم التكية', body: 'لديك إشعار جديد' }

  try {
    data = event.data ? event.data.json() : data
  } catch {
    try {
      data = { title: 'مطعم التكية', body: event.data?.text() || 'إشعار جديد' }
    } catch {}
  }

  const options = {
    body: data.body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'tekiya-notification',
    renotify: true,
    data: data.data || {},
    actions: data.actions || [
      { action: 'open', title: 'فتح' },
      { action: 'close', title: 'إغلاق' },
    ],
  }

  event.waitUntil(self.registration.showNotification(data.title, options))
})

// النقر على الإشعار
self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  if (event.action === 'close') return

  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      // فتح في نافذة موجودة أو نافذة جديدة
      for (const client of clientList) {
        if (client.url.includes('mataam-tekiya') && 'focus' in client) {
          return client.focus()
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(data.url || '/')
      }
    })
  )
})

// مزامنة في الخلفية (Background Sync)
self.addEventListener('sync', (event) => {
  console.log('[SW] مزامنة في الخلفية:', event.tag)
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncPendingOrders())
  }
})

async function syncPendingOrders() {
  // إرسال الطلبات المعلقة عند عودة الإنترنت
  const cache = await caches.open(DYNAMIC_CACHE)
  const keys = await cache.keys()
  // يمكن إضافة منطق إعادة إرسال الطلبات هنا
  console.log('[SW] تمت المزامنة')
}
