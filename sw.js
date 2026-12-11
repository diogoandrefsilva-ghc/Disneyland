// Cache da PWA + notificações push.
//
// REGRA: se mexeres em app.js, style.css ou index.html, SOBE o CACHE_NAME e,
// no mesmo commit, o APP_BUILD do app.js e o data-build do <body>.
const CACHE_NAME = 'disneyland-v26';
// Os mosaicos do mapa (OpenStreetMap) que já se viram: numa cache à parte,
// que passa de versão para versão, para o mapa abrir sem rede no parque.
const CACHE_MAPA = 'disneyland-mapa';
const MAX_MOSAICOS = 800;
// As fotos das atrações (Wikimedia Commons) que já se viram: também à parte.
const CACHE_FOTOS = 'disneyland-fotos';
const MAX_FOTOS = 400;
const ESSENCIAL = ['./', 'index.html', 'app.js', 'descricoes.js', 'style.css', 'manifest.json',
  'apple-touch-icon.png', 'icone-claro.png', 'icone-badge.png',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => Promise.all(ESSENCIAL.map((u) =>
    fetch(new Request(u, { cache: 'reload' }))
      .then((r) => (r && r.status === 200 ? c.put(u, r) : null))
      .catch(() => null)
  ))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.map((k) => (k !== CACHE_NAME && k !== CACHE_MAPA && k !== CACHE_FOTOS ? caches.delete(k) : null)))));
  self.clients.claim();
});

const OFFLINE_HTML = '<!doctype html><html lang="pt"><head><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Disneyland</title>'
  + '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;'
  + 'background:#1d2b5c;color:#fff;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}'
  + 'button{background:#d9b45a;color:#1d2b5c;border:0;border-radius:999px;padding:12px 24px;font:inherit;font-weight:700}</style>'
  + '</head><body><div><h1>Sem ligação</h1><p>Abre a app uma vez com rede para ela ficar guardada no telemóvel.</p>'
  + '<button onclick="location.reload()">Tentar outra vez</button></div></body></html>';

function daCache(req) {
  return caches.match(req)
    .then((r) => r || caches.match(req, { ignoreSearch: true }))
    .then((r) => {
      if (r || req.mode !== 'navigate') return r;
      return caches.match(new URL('./', self.registration.scope).href, { ignoreSearch: true })
        .then((x) => x || caches.match('index.html', { ignoreSearch: true }));
    });
}
function semResposta(req) {
  if (req.mode === 'navigate') return new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  return new Response('', { status: 503, statusText: 'Offline' });
}

// Cache-first: um mosaico não muda de um dia para o outro (e a política do
// OpenStreetMap pede isso mesmo); uma foto também não. Cada cache não cresce
// para lá do seu máximo (vão-se as mais antigas).
const _guardados = {};
function aParte(req, nome, max) {
  return caches.open(nome).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res && res.ok) {
      c.put(req, res.clone());
      _guardados[nome] = (_guardados[nome] || 0) + 1;
      if (_guardados[nome] % 50 === 0) {
        c.keys().then((ks) => Promise.all(ks.slice(0, Math.max(0, ks.length - max)).map((k) => c.delete(k))));
      }
    }
    return res;
  }))).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.hostname === 'tile.openstreetmap.org') { e.respondWith(aParte(e.request, CACHE_MAPA, MAX_MOSAICOS)); return; }
  if (url.hostname === 'upload.wikimedia.org') { e.respondWith(aParte(e.request, CACHE_FOTOS, MAX_FOTOS)); return; }
  if (url.origin !== self.location.origin) return;   // Supabase, themeparks, meteo, Commons: sempre pela rede
  // Network-first para o HTML, o JS e o CSS (andam sempre juntos) — menos o
  // que está em vendor/, que não muda: esse vai ao cache-first lá de baixo.
  if (!url.pathname.includes('/vendor/') && (url.pathname.endsWith('/') || /\.(html|js|css)$/.test(url.pathname))) {
    e.respondWith(
      fetch(e.request.url, { cache: 'no-store' })
        .then((res) => {
          if (res && res.status === 200) { const c = res.clone(); caches.open(CACHE_NAME).then((x) => x.put(e.request, c)); }
          return res;
        })
        .catch(() => daCache(e.request))
        .then((r) => r || semResposta(e.request))
    );
    return;
  }
  // Cache-first para o resto (ícones, manifest, vendor/).
  e.respondWith(daCache(e.request).then((cached) => cached || fetch(e.request).then((res) => {
    if (res && res.status === 200) { const c = res.clone(); caches.open(CACHE_NAME).then((x) => x.put(e.request, c)); }
    return res;
  })).catch(() => semResposta(e.request)));
});

// ── NOTIFICAÇÕES PUSH ─────────────────────────────────────────────────────
// O texto vem da Edge Function `disney-vigia`; o `url` diz onde o toque leva.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || 'Disneyland', {
    body: d.body || '',
    icon: new URL('apple-touch-icon.png', base).href,
    badge: new URL('icone-badge.png', base).href,
    tag: d.tag || undefined,
    data: { url: d.url || base },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  const semHash = (u) => u.split('#')[0];
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    const w = ws.find((x) => semHash(x.url) === semHash(url));
    if (w) { w.postMessage({ tipo: 'push-abrir', url }); return w.focus(); }
    return self.clients.openWindow(url);
  }));
});
