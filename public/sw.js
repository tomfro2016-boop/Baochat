// Service worker của Baochat: mở nhanh hơn và hiện trang ngoại tuyến khi mất mạng.
const VERSION = 'bc-v3';
// Các trang được lưu để mở khi ngoại tuyến (nội dung dữ liệu vẫn lấy từ bộ nhớ trên thiết bị, không nằm trong HTML)
const OFFLINE_PAGES = ['/life'];
const PRECACHE = ['/offline.html', '/games.js', '/logo.png', '/icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Trò chơi ngoại tuyến: dùng bản đã lưu ngay, đồng thời làm mới nền
  if (url.pathname === '/games.js') {
    e.respondWith(
      caches.open(VERSION).then((c) =>
        c.match(req).then((hit) => {
          const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || net;
        }),
      ),
    );
    return;
  }

  // Tệp tĩnh có băm tên: ưu tiên bộ nhớ đệm
  if (url.pathname.startsWith('/_next/static/') || /\.(png|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Trang: luôn lấy từ mạng; mất mạng thì hiện trang ngoại tuyến
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && OFFLINE_PAGES.includes(url.pathname)) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => (OFFLINE_PAGES.includes(url.pathname) ? caches.match(url.pathname) : null).then((hit) => hit || caches.match('/offline.html'))),
    );
  }
});
