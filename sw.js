// ととのうログ PWA用 Service Worker（ネットワーク優先・自動アップデート対応）
const CACHE_NAME = 'totonou-log-pwa-v3';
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
// 執事（Cloudflare Worker）からの多機能 Web Push 受信
const WORKER_URL = 'https://totonou-push.gatumichi.workers.dev';

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let title = '📝 ととのうログ';
      let body = '新しいお知らせがあります。';
      let tag = 'totonou-general';

      try {
        const res = await fetch(`${WORKER_URL}/latest-push`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.title) title = data.title;
          if (data && data.body) body = data.body;
          if (data && data.tag) tag = data.tag;
        }
      } catch (_e) {
        // 通信失敗時のフォールバック
        title = '📝 ととのうログ（22時の振り返り）';
        body = '今日の気分とひとことがまだ記録されていません。保存すると通知が止まります。';
      }

      return self.registration.showNotification(title, {
        body,
        icon: './icon.svg',
        badge: './icon.svg',
        tag,
        renotify: true,
        requireInteraction: true,
        vibrate: [300, 150, 300],
        data: { url: './' },
      });
    })()
  );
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