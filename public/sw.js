// Service worker Kamera Lebay: hanya menyimpan model AI & mesin wasm (berkas besar yang jarang berubah).
// Halaman & kode aplikasi selalu diambil baru dari server supaya pembaruan langsung terasa.
const CACHE = 'kamera-lebay-aset-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((kunci) => Promise.all(kunci.filter((k) => k.startsWith('kamera-lebay-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // ort-wasm-*.wasm (mesin AI Nyata) bernama hash dari Vite, jadi aman disimpan selamanya.
  if (!/\/(models|mediapipe)\/|\/ort-wasm-[^/]+\.wasm$/.test(url.pathname)) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const ada = await cache.match(e.request);
      if (ada) return ada;
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    }),
  );
});
