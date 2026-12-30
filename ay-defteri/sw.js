/* Ay Defteri – servis işçisi: çevrimdışı çalışma + günlük bildirim */
importScripts('core.js');
const ONBELLEK = 'aydefteri-1';
const DOSYA = ['./', 'index.html', 'core.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(ONBELLEK).then(c => c.addAll(DOSYA)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  // aynı github.io adresindeki başka uygulamaların önbelleğine dokunma
  .then(l => Promise.all(l.filter(k => k.startsWith('aydefteri-') && k !== ONBELLEK).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(ONBELLEK).then(c => c.put(e.request, k))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
// iOS her push için görünür bildirim ister; hata olsa bile mutlaka bir bildirim gösterilir.
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = { bas: 'Ay Defteri', met: 'Bugünkü notun hazır.' };
  try { const st = await Depo.al('state'); if (st) m = Core.mesaj(st, Core.bugun()); } catch (_) {}
  await self.registration.showNotification(m.bas, { body: m.met, icon: 'icon-180.png', tag: 'gunluk' });
  try { await Depo.koy('sonPush', Date.now()); } catch (_) {}
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
