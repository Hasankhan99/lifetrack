// Offline support + reminder notifications.
const CACHE = 'lifetrack-v3';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

// Serve from the network, fall back to cache when offline. Never cache the API.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.includes('/api/')) return;
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

// A push from the LifeTrack server means "you have a reminder": fetch its text and show it.
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let messages = [];
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('./api/due', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({endpoint: sub && sub.endpoint})});
      messages = (await r.json()).messages || [];
    } catch (err) {}
    if (!messages.length) messages = [{title:'LifeTrack', body:'Time for one of your habits.', tag:'lifetrack'}];
    await Promise.all(messages.map(m => self.registration.showNotification(m.title, {
      body: m.body, tag: m.tag, icon: './icon-192.png', badge: './icon-192.png', renotify: true, data: {url: './index.html#habits'}
    })));
  })());
});

// Tapping a notification opens (or focuses) the app on the Habits page.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './index.html#habits';
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(cs => {
    const c = cs[0];
    if (c) return c.focus().then(w => w && 'navigate' in w ? w.navigate(url).catch(() => w) : w);
    return self.clients.openWindow(url);
  }));
});
