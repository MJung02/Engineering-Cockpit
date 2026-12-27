/* Engineering Cockpit – Service Worker: Programm auch ohne Netz starten, Mitteilungen (Web-Push) anzeigen.
   Daten (letzter Stand, ungesendete Änderungen) hält sync.js selbst in IndexedDB; hier liegt nur das Programm.
   Netz zuerst: mit Netz immer der neue Stand, ohne Netz der zuletzt geladene. API-Aufrufe gehen nie durch den Cache. */
var VERSION = '2026-12-27_1709', CACHE = 'ec-app-' + VERSION;
var SHELL = ['./', 'dc-runtime.js', 'app.js', 'sync.js', 'boot.js', 'favicon.png', 'manifest.json', 'icon-192.png', 'apple-touch-icon.png'];
var MERKEN = /\/(index\.html|dc-runtime\.js|app\.js|sync\.js|boot\.js|favicon\.png|manifest\.json|icon-[a-z0-9-]+\.png|apple-touch-icon\.png)?$/;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* fehlt eine Datei, geht der Rest trotzdem */ }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('ec-app-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || /^\/(api|oauth|mcp|\.well-known)\b/.test(u.pathname)) return;
  var seite = r.mode === 'navigate', merken = seite ? /\/(index\.html)?$/.test(u.pathname) : MERKEN.test(u.pathname);
  e.respondWith(fetch(r).then(function (res) {
    if (merken && res.ok && res.type === 'basic') { var cp = res.clone(); caches.open(CACHE).then(function (c) { return c.put(seite ? './' : r, cp); }); }
    return res;
  }).catch(function () {
    return caches.match(seite ? './' : r, { ignoreSearch: true, cacheName: CACHE }).then(function (m) {
      return m || caches.match(r, { ignoreSearch: true }).then(function (m2) { return m2 || (seite ? caches.match('./') : null); });
    }).then(function (m) { return m || new Response('Ohne Netz nicht verfügbar.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); });
  }));
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titel: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titel || 'Engineering Cockpit', {
    body: d.text || '', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'de', tag: d.tag || undefined, data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var ziel = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (var i = 0; i < l.length; i++) { if (l[i].url.indexOf(self.registration.scope) === 0 && 'focus' in l[i]) return l[i].focus(); }
    return self.clients.openWindow ? self.clients.openWindow(ziel) : null;
  }));
});
