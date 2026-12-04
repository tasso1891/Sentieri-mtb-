/* Sentieri MTB – lavoratore offline.
   - pagine e dati dell'app: prima la rete (così gli aggiornamenti arrivano subito), senza rete la copia salvata
   - riquadri delle mappe: prima la copia salvata, altrimenti la rete (e li salva)
   - librerie e font: prima la copia salvata */
const APP = 'mtb-app-v2', TILES = 'mtb-tiles', LIBS = 'mtb-libs-v1';
const TILE_HOSTS = /(^|\.)tile\.opentopomap\.org$|tile-cyclosm\.openstreetmap\.fr$|server\.arcgisonline\.com$|^tile\.openstreetmap\.org$|^data\.geopf\.fr$|^geomap\.reteunitaria\.piemonte\.it$|^tile\.waymarkedtrails\.org$/;
const LIB_HOSTS = /^unpkg\.com$|^fonts\.googleapis\.com$|^fonts\.gstatic\.com$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(['./', './index.html'])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function cacheFirst(cacheName, req) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
  return r;
}
async function networkFirst(req) {
  const c = await caches.open(APP);
  try {
    /* no-cache: chiede sempre a GitHub se il file è cambiato (salta i 10 minuti di memoria del browser) */
    const r = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    if (r.ok) c.put(req, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    if (req.mode === 'navigate') { const idx = await c.match('./index.html') || await c.match('./'); if (idx) return idx; }
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (TILE_HOSTS.test(u.hostname)) return e.respondWith(cacheFirst(TILES, req));
  if (LIB_HOSTS.test(u.hostname)) return e.respondWith(cacheFirst(LIBS, req));
  if (u.origin === self.location.origin) return e.respondWith(networkFirst(req));
});
