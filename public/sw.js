const CACHE_NAME = 'garba-cafe-v6';
const IMAGE_CACHE_NAME = 'garba-cafe-images-v1';
const MAX_CACHED_IMAGES = 80;
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/manifest-admin.webmanifest',
  '/pwa-192.png',
  '/pwa-512.png',
  '/pwa-maskable-512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== IMAGE_CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// High-Priority Closed-App Web Push Notifications & Launcher App Badge
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: '🔔 Garba Cafe Alert',
      body: event.data ? event.data.text() : 'New update received',
    };
  }

  const title = payload.title || '🔔 Garba Cafe Alert';
  const body = payload.body || 'New order received';
  const targetUrl = payload.targetUrl || '/admin?tab=orders';
  const unreadCount = Number(payload.unreadCount || 0);

  const badgePromise =
    typeof self.navigator?.setAppBadge === 'function'
      ? unreadCount > 0
        ? self.navigator.setAppBadge(unreadCount).catch(() => {})
        : self.navigator.clearAppBadge?.().catch(() => {})
      : Promise.resolve();

  const notifyPromise = self.registration.showNotification(title, {
    body,
    icon: '/pwa-192.png',
    badge: '/pwa-192.png',
    vibrate: [400, 150, 400, 150, 500],
    tag: 'garba-order-alert',
    renotify: true,
    requireInteraction: true,
    data: { url: targetUrl },
  });

  event.waitUntil(Promise.all([badgePromise, notifyPromise]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/admin?tab=orders';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes('/admin') && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never cache /api/admin/*, /api/orders/*, /api/feedback/*, /api/health, or any API except GET /api/menu
  if (url.pathname.startsWith('/api/') && url.pathname !== '/api/menu') {
    return;
  }

  const isFoodImageHost =
    url.hostname === 'images.unsplash.com' ||
    url.hostname === 'res.cloudinary.com';

  // Cache-First (with 80-item cap) for external food images
  if (isFoodImageHost) {
    event.respondWith(
      caches.open(IMAGE_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;

        const networkResponse = await fetch(request);
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          const clone = networkResponse.clone();
          cache.put(request, clone).then(async () => {
            const keys = await cache.keys();
            if (keys.length > MAX_CACHED_IMAGES) {
              const overflow = keys.length - MAX_CACHED_IMAGES;
              for (let i = 0; i < overflow; i += 1) {
                await cache.delete(keys[i]);
              }
            }
          });
        }
        return networkResponse;
      })
    );
    return;
  }

  const isMenuApi = url.pathname === '/api/menu';
  const isSameOrigin = url.origin === self.location.origin;

  if (!isMenuApi && !isSameOrigin) return;

  const isHtmlRequest =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html') ||
    url.pathname === '/' ||
    url.pathname === '/index.html';

  // Strictly Network-First (no-store) for ALL HTML & navigation requests
  if (isHtmlRequest) {
    event.respondWith(
      fetch(request.url, { cache: 'no-store', credentials: 'same-origin' })
        .then((networkResponse) => {
          const contentType = networkResponse.headers.get('content-type') || '';
          if (networkResponse.ok && contentType.includes('text/html')) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          return (
            (await caches.match(request)) ||
            (await caches.match('/')) ||
            (await caches.match('/index.html')) ||
            new Response('Offline', { status: 503, statusText: 'Offline' })
          );
        })
    );
    return;
  }

  const isAssetRequest = url.pathname.startsWith('/assets/');

  // Network-first with MIME-type guard for /assets/*, /api/menu, and other same-origin files
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        const contentType = networkResponse.headers.get('content-type') || '';

        // Never cache or serve an HTML SPA fallback under a hashed .css / .js asset URL
        if (isAssetRequest && contentType.includes('text/html')) {
          return new Response('', { status: 404, statusText: 'Asset Not Found' });
        }

        if (
          networkResponse &&
          networkResponse.ok &&
          (!isAssetRequest || !contentType.includes('text/html'))
        ) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }

        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response(JSON.stringify({ message: 'Offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      })
  );
});
