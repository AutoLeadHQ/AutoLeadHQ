// Keeps the estimate maker working without signal. Newest version when there is signal, the kept copy when there is none or it takes over 3 seconds.
// If we take the page down (404), the kept copy goes too.
// It only sees requests made by pages under /estimate-maker/, and it only answers for the files below.
const NAME = 'estimate-maker-2', FILES = ['/estimate-maker/', '/estimate-maker/es/', '/estimate-maker/follow-up/', '/estimate-maker/follow-up/app.js', '/estimate-maker/app.css', '/estimate-maker/pdf.js', '/estimate-maker/app.js', '/fonts/barlow-400.woff2', '/fonts/barlow-700.woff2'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('estimate-maker-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), kept = await c.match(u.pathname);
    const net = fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(c.put(u.pathname, copy)); } else if (r.status === 404) e.waitUntil(c.delete(u.pathname)); return r; });
    if (!kept) return net;
    net.catch(() => {});
    return Promise.race([net.then((r) => (r.status < 500 ? r : kept), () => kept), new Promise((ok) => setTimeout(ok, 3000, kept))]);
  })());
});
