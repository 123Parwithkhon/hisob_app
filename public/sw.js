const BASE = "/hisob_app";
const CACHE = "hisob-v6";
const DIGEST = "hisob-digest";
const PRECACHE = [`${BASE}/`, `${BASE}/login/`, `${BASE}/register/`, `${BASE}/cabinet/`];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        // кэш напоминаний переживает обновления версии
        Promise.all(keys.filter((k) => k !== CACHE && k !== DIGEST).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(`${BASE}/_next/static/`)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: req.mode === "navigate" }).then(
          (hit) =>
            hit ||
            (req.mode === "navigate"
              ? caches.match(`${BASE}/cabinet/`).then((p) => p || caches.match(`${BASE}/`))
              : undefined)
        )
      )
  );
});

// Напоминания, пока приложение закрыто (Chrome на Android, установленное приложение)
async function readJson(url) {
  const cache = await caches.open(DIGEST);
  const hit = await cache.match(url);
  return hit ? hit.json() : null;
}

async function remind() {
  const digest = await readJson(`${BASE}/__digest`);
  if (!digest) return;
  const today = new Date().toLocaleDateString("sv-SE");
  const state = await readJson(`${BASE}/__state`);
  const seen = state && state.date === today ? state.keys : [];
  const fresh = digest.items.filter((i) => i.date <= today && !seen.includes(i.key));
  if (fresh.length === 0) return;

  const names = fresh
    .slice(0, 4)
    .map((i) => (i.date < today ? `просрочено: ${i.title}` : i.title))
    .join(", ");
  const more = fresh.length > 4 ? ` и ещё ${fresh.length - 4}` : "";
  await self.registration.showNotification("Хисоб: нужно сделать", {
    body: `${names}${more}`,
    tag: "hisob-reminders",
    icon: `${BASE}/icons/icon-192.png`,
    data: { url: `${BASE}/cabinet/` },
  });
  const cache = await caches.open(DIGEST);
  await cache.put(
    `${BASE}/__state`,
    new Response(JSON.stringify({ date: today, keys: [...seen, ...fresh.map((i) => i.key)] }))
  );
}

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "hisob-reminders") event.waitUntil(remind());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || `${BASE}/cabinet/`;
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      return clients.openWindow(target);
    })
  );
});