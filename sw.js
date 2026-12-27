/* Keeps what has been downloaded on the device, so the next start only asks the network for the page itself, and the game opens without a connection too.
   Addresses with a mark (?v= version, ?h= content) never change their content: the kept copy is used at once. Pictures without a mark are shown from the
   kept copy and refreshed behind the scenes. Music is left to the browser. */
const BOX = 'sunset-1', PAGE = 'page', MARK = /^\?(v|h)=/, PIC = /\.(webp|png|js|webmanifest)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('sunset-') && k != BOX) await caches.delete(k); await self.clients.claim(); })()));
const good = r => r && r.ok && r.status == 200 && r.type == 'basic';
// keep one copy per file: the ones with an older mark go
const put = async (url, r) => { try { const c = await caches.open(BOX); for (const k of await c.keys(url, { ignoreSearch: true })) if (k.url != url) await c.delete(k); await c.put(url, r); } catch (e) {} };
const kept = async (e, url) => { const h = await caches.match(url); if (h) return h; const r = await fetch(e.request); if (good(r)) e.waitUntil(put(url, r.clone())); return r; };
const behind = async (e, url) => { const h = await caches.match(url), n = fetch(e.request).then(async r => { if (good(r)) await put(url, r.clone()); return r; }); if (!h) return n; e.waitUntil(n.catch(() => 0)); return h; };
// the page: always the newest one, the kept one when the network does not answer
const page = async e => { const c = await caches.open(BOX), n = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (good(r)) e.waitUntil(c.put(PAGE, r.clone())); return r; }); n.catch(() => 0); try { return await Promise.race([n, new Promise((_, no) => setTimeout(no, 6000))]); } catch (x) { return await c.match(PAGE) || n; } };
self.addEventListener('fetch', e => { const q = e.request, u = new URL(q.url); if (q.method != 'GET' || u.origin != location.origin || q.headers.has('range')) return;
  const here = new URL('./', location.href).pathname; if (q.mode == 'navigate') { if (u.pathname == here || u.pathname == here + 'index.html') e.respondWith(page(e)); return; } if (u.pathname.endsWith('/sw.js')) return;
  if (MARK.test(u.search)) e.respondWith(kept(e, u.href)); else if (!u.search && PIC.test(u.pathname)) e.respondWith(behind(e, u.href)); });
// the first visit has loaded everything before this script was there: take those files over from the browser's own cache
self.addEventListener('message', e => { const L = Array.isArray(e.data && e.data.keep) ? e.data.keep : []; e.waitUntil((async () => { const c = await caches.open(BOX); if (!await c.match(PAGE)) try { const r = await fetch('./'); if (good(r)) await c.put(PAGE, r); } catch (x) {} for (const url of L.slice(0, 400)) { const u = new URL(url); if (u.origin != location.origin || !(MARK.test(u.search) || !u.search && PIC.test(u.pathname)) || await c.match(url)) continue; try { const r = await fetch(url); if (good(r)) await put(url, r); } catch (x) {} } })()); });
