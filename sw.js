/* Guarda una copia de la app para abrirla sin internet. Tus datos no pasan por aquí. */
const COPIA = 'mi2027-v8';
const ARCHIVOS = [
  './', 'manifest.json', 'css/estilos.css',
  ...['datos', 'led', 'ui', 'animacion', 'medallas', 'habitos', 'listas', 'perfil', 'semana', 'ano', 'universidad', 'calificaciones', 'plan', 'repaso', 'carrera', 'calendario', 'tudia', 'tarjetas', 'respaldo', 'notas', 'metas',
    'energia', 'actividad', 'foco', 'hoy', 'rapido', 'menu', 'app', 'instalar'].map((n) => `js/${n}.js`),
  'iconos/icono-32.png', 'iconos/icono-180.png', 'iconos/icono-192.png', 'iconos/icono-512.png', 'iconos/icono-completo-512.png',
];
const ESPERA = 3000; // si la red tarda más, se usa la copia

self.addEventListener('install', (ev) => {
  ev.waitUntil((async () => {
    const copia = await caches.open(COPIA);
    await copia.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil((async () => {
    for (const nombre of await caches.keys()) {
      if (nombre.startsWith('mi2027-') && nombre !== COPIA) await caches.delete(nombre);
    }
    await self.clients.claim();
  })());
});

const inicio = new URL('./', self.location).href;
const conocidos = new Set(ARCHIVOS.map((a) => new URL(a, self.location).href));

// Primero la versión más nueva; sin conexión, la copia guardada.
self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  if (url.href === `${inicio}index.html`) url.href = inicio;
  if (!conocidos.has(url.href)) return;

  const red = (async () => {
    const respuesta = await fetch(url.href, { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
    const copia = await caches.open(COPIA);
    await copia.put(url.href, respuesta.clone());
    return respuesta;
  })();
  ev.waitUntil(red.catch(() => {}));
  ev.respondWith((async () => {
    const guardada = await caches.match(url.href, { cacheName: COPIA });
    if (!guardada) return red;
    const tarde = new Promise((listo) => setTimeout(listo, ESPERA, guardada));
    return Promise.race([red.catch(() => guardada), tarde]);
  })());
});

// Al tocar el aviso del temporizador, vuelve a la app.
self.addEventListener('notificationclick', (ev) => {
  ev.notification.close();
  ev.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const abierta = ventanas.find((v) => v.url.startsWith(inicio));
    await (abierta ? abierta.focus() : self.clients.openWindow(inicio));
  })());
});
