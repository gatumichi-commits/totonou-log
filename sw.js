// ととのうログ PWA用 Service Worker（ネットワーク優先・自動アップデート対応）
const CACHE_NAME = 'totonou-log-pwa-v2';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // ネットワーク優先：オンライン時は常にGitHub上の最新版を取得し、キャッシュも更新する
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
// 22時リマインド Web Push 受信
self.addEventListener('push', (event) => {
  const title = '📝 ととのうログ（22時の振り返り）';
  const options = {
    body: '今日の気分とひとことがまだ記録されていません。保存すると通知が止まります。',
    icon: './icon.svg',
    badge: './icon.svg',
    tag: 'totonou-22-reminder',
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 150, 300],
    data: { url: './' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// 通知タップで「ととのうログ」を開く
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});