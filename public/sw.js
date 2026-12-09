/* HABITPRO — Service Worker
 * Estratégia:
 *  - Ficheiros estáticos com hash (/_next/static) e ícones: cache primeiro.
 *  - Páginas: sempre da rede. Páginas privadas NUNCA são guardadas em cache (protege dados pessoais).
 *  - Sem rede numa navegação: redirecciona para /offline, que lê a cópia mínima guardada em IndexedDB.
 *  - API: apenas rede (a fila offline é gerida pela aplicação em IndexedDB).
 */
const VERSION = "v1";
const STATIC_CACHE = `habitpro-static-${VERSION}`;
const SHELL_CACHE = `habitpro-shell-${VERSION}`;
const SHELL = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon.svg"];
const MAX_STATIC_ENTRIES = 250;

async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  const statics = await caches.open(STATIC_CACHE);
  for (const url of SHELL) {
    const res = await fetch(url, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) throw new Error(`Falha ao preparar ${url}`);
    await shell.put(url, res.clone());
    if (url === "/offline") {
      // Guardar também os ficheiros JS/CSS de que a página offline precisa.
      const html = await res.text();
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
      await Promise.all(assets.map((a) => statics.add(a).catch(() => undefined)));
    }
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("habitpro-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES))) await cache.delete(k);
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, res.clone());
    trim(STATIC_CACHE);
  }
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        if (url.pathname === "/offline") {
          const cached = await caches.match("/offline", { cacheName: SHELL_CACHE });
          if (cached) return cached;
        }
        return Response.redirect("/offline", 302);
      }),
    );
  }
  // Restantes pedidos (API, RSC): comportamento normal da rede.
});

// Abrir a aplicação ao tocar numa notificação.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/painel";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ("focus" in w) {
          w.navigate(target);
          return w.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
