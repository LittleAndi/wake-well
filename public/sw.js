// Keeps a copy of the app, so that it opens when the home lab can't be reached. The log itself is in
// localStorage and is not touched here.
//
// The page is always asked for first, and the copy is used when there is no answer. That way a new
// version shows on the next visit.
const CACHE = 'wake-well';
const PATIENCE = 3000;
const EXTRA = ['/manifest.json', '/icon.svg', '/icon-192.png', '/icon-180.png'];

const assetsIn = (text) => [...new Set(text.match(/\/assets\/[\w.-]+/g) ?? [])];

/** Saves a version whole: the page last, and only if everything it needs is there. */
async function keep(page) {
  const cache = await caches.open(CACHE);
  const html = await page.clone().text();
  const files = assetsIn(html);
  if (!files.length) return; // not the app, such as a sign-in page on a public network
  const load = async (path) => {
    const saved = await cache.match(path);
    if (saved) return saved;
    const response = await fetch(path);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    await cache.put(path, response.clone());
    return response;
  };
  for (const css of files.filter((f) => f.endsWith('.css'))) files.push(...assetsIn(await (await load(css)).clone().text()));
  await Promise.all(files.map(load));
  await Promise.all(EXTRA.map(async (path) => {
    const response = await fetch(path);
    if (response.ok) await cache.put(path, response);
  }));
  await cache.put('/', page);
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/assets/') && !files.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(fetch('/', { cache: 'no-cache' }).then(keep).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function openPage(event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match('/');
  const fresh = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(keep(response.clone()).catch(() => {}));
    return response;
  });
  if (!saved) return fresh;
  const late = new Promise((resolve) => setTimeout(() => resolve(saved), PATIENCE));
  // An error page from a proxy is worse than the saved app
  return Promise.race([fresh.then((r) => (r.ok ? r : saved), () => saved), late]);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(openPage(event));
  else if (url.pathname.startsWith('/assets/') || EXTRA.includes(url.pathname))
    event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request)));
});
