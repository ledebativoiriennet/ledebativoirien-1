self.addEventListener('push', function(event) {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      data: {
        url: data.url
      },
      actions: [
        { action: 'open', title: 'Lire l\'article' },
        { action: 'close', title: 'Fermer' }
      ]
    };

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  if (event.action === 'close') return;

  const urlToOpen = event.notification.data.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// === Cache hors connexion ===
// Changer ce numéro vide l'ancien cache chez tous les lecteurs.
const CACHE_NAME = 'ldi-pwa-cache-v2';
const OFFLINE_FALLBACK = '/';
// Pages gardées pour la lecture sans réseau. « Hors-Ligne » ne contient aucune donnée du serveur.
const OFFLINE_PAGES = [OFFLINE_FALLBACK, '/mon-compte/hors-ligne'];
// Pages propres à un compte : jamais gardées sur l'appareil, qui peut être partagé.
const PRIVATE_PATHS = ['/admin', '/mon-compte', '/dashboard', '/login', '/register', '/reset-password', '/marketplace/success'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_FALLBACK, '/manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME && n.startsWith('ldi-pwa-')).map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

async function store(request, response) {
  if (response.ok && response.type === 'basic') {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/image')) return;
  const isOfflinePage = OFFLINE_PAGES.includes(url.pathname) && !url.search;
  if (!isOfflinePage && PRIVATE_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(p + '/'))) return;

  // Pages : toujours la version du réseau, l'actualité doit être fraîche. Hors connexion, seul
  // l'accueil est proposé ; les articles gardés par le lecteur sont dans « Hors-Ligne ».
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => (isOfflinePage ? store(request, response) : response))
        .catch(async () => (await caches.match(request)) || (await caches.match(OFFLINE_FALLBACK)) || Response.error())
    );
    return;
  }

  // Fichiers versionnés par Next : ils ne changent jamais, le cache suffit.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((r) => store(request, r))));
  }
});
