// HandwerkerPilot Service Worker – Offline-Betrieb. Speichert nur die App-Dateien, keine Nutzerdaten.
const CACHE = 'handwerkerpilot-1.0.52';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('handwerkerpilot-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/version.json')) return;
  // Nur die App selbst; andere Seiten unter derselben Adresse (z. B. /website/) laufen am Service Worker vorbei.
  const scope = new URL(self.registration.scope).pathname;
  if (u.pathname.startsWith(scope + 'website/')) return;
  if (r.mode === 'navigate') {
    if (u.pathname !== scope && u.pathname !== scope + 'index.html') return;
    // Online: immer die neueste Version laden (und für offline merken). Offline: gespeicherte Version.
    e.respondWith(fetch(r.url, { cache: 'no-store', credentials: 'same-origin' }).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); }
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r)));
});
// Push-Benachrichtigungen (allgemeiner Text vom Server, keine Auftragsinhalte)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { /* leere Meldung */ }
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.forEach(c => c.postMessage({ pushed: 1 }))).catch(() => {}).then(() => self.registration.showNotification(d.title || 'HandwerkerPilot', { body: d.body || '', tag: d.tag || 'app', renotify: true, icon: './icon-192.png', badge: './icon-192.png', data: { url: typeof d.url === 'string' && /^#\/[\w/-]*$/.test(d.url) ? d.url : '#/' } })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = (e.notification.data && e.notification.data.url) || '#/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow(new URL('./' + go, self.registration.scope).href);
  }));
});
