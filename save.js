'use strict';
/* Saved progress. One record in this browser holds everything. The game may be open twice (an old tab, a second window), so before writing it looks
   whether another page has written in the meantime and takes over what that page has added: an old tab never puts progress back.
   A browser keeps its own record: another browser, the browser inside a chat app or the version on the home screen starts empty. The progress link
   carries the record over. */
G.makeSave = ({ S, $, state, okCup, NC }) => {
const KEY = 'sunset3d', BAK = 'sunset3d-sy', LINK = 'https://jerryliao713080.github.io/sunset-racer/#p=', V = {}, own = Object.prototype.hasOwnProperty, js = JSON.stringify, num = v => typeof v == 'number' && isFinite(v);
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const PART = ['cups', 'bests', 'mb', 'mbc', 'zs', 'st', 'log', 'fr'], low = (part, k) => part == 'bests' || part == 'mb' && k.startsWith('tt|');
let wr = null, base = {}, X = null; V.lost = 0; // lost: this browser refuses to store anything
// how far on a story record is: its own count, or for one written by an older version what its chapter says
const age = V.age = y => !y || typeof y != 'object' ? -1 : num(y.k) ? y.k : (y.c | 0) * 8 + (y.e | 0);
const snap = () => { base = {}; for (const p of PART) base[p] = JSON.parse(js(S[p] || {})); };
// the first look, before anything else runs: the main record, and the story from its own copy if that is further on
V.first = () => { const d = get(KEY), b = get(BAK); if (d) wr = d.wr ?? null; if (age(b) > age(d && d.sy)) return { ...(d || {}), sy: b }; return d; };
V.ready = x => { X = x; snap(); }; // the story and the cups exist now
// what another page has written since: changed there and not here, take it; changed in both, keep the better one
const merge = d => { for (const p of PART) { const th = d[p], me = S[p] ||= {}, was = base[p] || {}; if (!th || typeof th != 'object') continue;
    for (const k of Object.keys(th)) { const t = th[k], m = own.call(me, k) ? me[k] : undefined, a = js(t), b = js(m); if (a === b || a === js(was[k])) continue; if (p == 'cups' && !okCup(k, t)) continue; if (b === js(was[k])) me[k] = t; else if (num(t) && num(m)) me[k] = low(p, k) ? Math.min(t, m) : Math.max(t, m); } }
  if ((d.bl | 0) > (S.bl | 0)) S.bl = d.bl | 0; if (age(d.sy) > age(S.sy)) X ? X.story.take(d.sy) : S.sy = d.sy; };
V.keep = () => { const d = get(KEY); if (d && X && (d.wr ?? null) !== wr) merge(d); const o = state(); o.wr = wr = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try { localStorage.setItem(KEY, js(o)); V.lost = 0; } catch (e) { V.lost = 1; } try { if (S.sy) localStorage.setItem(BAK, js(S.sy)); } catch (e) {} if (X) snap(); };
// coming back to a page that was left open: show what the other one has done
V.pull = () => { if (!X || S.mode != 'menu' || !X.story.idle()) return; const d = get(KEY); if (!d || (d.wr ?? null) === wr) return; merge(d); wr = d.wr ?? null; snap(); X.fresh(); };
addEventListener('storage', e => { if (e.key == KEY) V.pull(); }); addEventListener('focus', V.pull); addEventListener('pageshow', V.pull); document.addEventListener('visibilitychange', () => { if (!document.hidden) V.pull(); });
// ask the browser not to clear the record when space runs short (Firefox would show a question, so not there)
let asked = 0; V.hold = () => { if (asked || /Firefox/.test(navigator.userAgent)) return; asked = 1; try { navigator.storage?.persist?.().catch(() => 0); } catch (e) {} };

// ---------- the progress link ----------
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode.apply(null, u.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
const pack = async () => { const o = { v: 1, sy: { ...JSON.parse(js(S.sy)), own: null }, cups: S.cups, bests: S.bests, mb: S.mb, mbc: S.mbc, zs: S.zs, st: S.st, log: S.log, bl: S.bl, pf: S.pf }, u = new TextEncoder().encode(js(o)); if (window.CompressionStream) try { return 'z' + b64(await pipe(u, new CompressionStream('deflate'))); } catch (e) {} return 'j' + b64(u); };
// what comes out of a link was written by anybody: only numbers and plain short words get through
const WORD = /^[\w:|.\-]{0,48}$/, tidy = (v, d = 0) => num(v) ? v : typeof v == 'boolean' ? +v : typeof v == 'string' ? WORD.test(v) ? v : null : v === null || d > 6 || typeof v != 'object' ? null : Array.isArray(v) ? v.slice(0, 64).map(q => tidy(q, d + 1)) : Object.fromEntries(Object.keys(v).slice(0, 200).filter(k => k && WORD.test(k) && k != '__proto__').map(k => [k, tidy(v[k], d + 1)]));
const unpack = async t => { const m = /(?:^|[#&]p=)([zj][\w-]{20,60000})/.exec(String(t || '').replace(/\s+/g, '')); if (!m) return null; try { let u = un64(m[1].slice(1)); if (m[1][0] == 'z') u = await pipe(u, new DecompressionStream('deflate')); if (u.length > 4e5) return null; const o = JSON.parse(new TextDecoder().decode(u)); if (!o || o.v != 1) return null; const pf = o.pf, r = tidy({ ...o, pf: 0 }); r.pf = X.prof.fix(pf); r.sy = X.story.fix(r.sy); r.cups = Object.fromEntries(Object.entries(r.cups || {}).filter(([k, c]) => okCup(k, c))); return r; } catch (e) { return null; } };
const tell = d => { const c = d.cups && d.cups.world, a = [X.story.label(d.sy) || $t('故事還沒開始')]; if (c && c.r) a.push($t`世界大賽 ${c.r}／${(c.ids || []).length} 站`); if (d.bl) a.push($t`黑名單贏過 ${d.bl | 0} 人`); const n = Object.keys(d.bests || {}).length + Object.keys(d.mb || {}).length; if (n) a.push($t`${n} 項最佳成績`); return a.join($t('・')); };
const put = d => { X.story.take({ ...d.sy, k: Math.max(d.sy.k | 0, S.sy.k | 0) + 1 }); for (const k in d.cups) S.cups[k] = d.cups[k]; for (const p of ['bests', 'mb', 'st', 'log']) for (const k in d[p] || {}) if (num(d[p][k])) { const m = S[p][k], t = d[p][k]; S[p][k] = m == null ? t : low(p, k) ? Math.min(m, t) : Math.max(m, t); } S.mbc = { ...d.mbc, ...S.mbc }; for (const k in d.zs || {}) if (S.zs[k] == null) S.zs[k] = d.zs[k]; S.bl = Math.max(S.bl | 0, d.bl | 0); if (!S.pf.nick && d.pf.nick) S.pf = d.pf; V.keep(); X.fresh(); };
let back = 'menu', got = null, code = '';
const face = m => { $('mvO').hidden = m != 'out'; $('mvI').hidden = m != 'in'; $('mvA').hidden = m != 'ask'; $('mvT').textContent = m == 'out' ? $t('把進度帶走') : m == 'in' ? $t('貼上進度') : $t('換成這份進度？'); };
V.open = async from => { back = from; got = null; code = ''; face('out'); $('mvM').textContent = $t('進度只存在現在這個瀏覽器。換手機、從聊天軟體裡打開，或加到主畫面之後，都會是空的。把這個連結傳給自己，在那邊打開或貼上，就能接著玩。'); $('mvL').value = ''; $('mvgo').disabled = true; X.show('mov'); code = LINK + await pack(); $('mvL').value = code; $('mvgo').disabled = false; };
V.paste = from => { back = from; got = null; face('in'); $('mvN').textContent = $t('在原本玩的地方，到「車手檔案」按「把進度帶走」複製連結，再貼到這裡。'); $('mvP').value = ''; X.show('mov'); };
const ask = d => { got = d; face('ask'); $('mvD').innerHTML = $t('<dt>帶來的</dt><dd></dd><dt>這裡的</dt><dd></dd>'); const q = $('mvD').querySelectorAll('dd'); q[0].textContent = tell(d); q[1].textContent = tell(S); X.show('mov'); };
V.check = () => { const h = location.hash; if (!/[#&]p=/.test(h)) return false; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} back = 'menu'; unpack(h).then(d => { if (d) return ask(d); V.paste('menu'); $('mvN').textContent = $t('這個進度連結不完整，可能是複製時少了一段。請重新複製，再貼一次。'); }); return true; };
$('mvgo').onclick = async () => { try { await navigator.clipboard.writeText(code); } catch (e) { $('mvL').focus(); $('mvL').select(); let ok = 0; try { ok = document.execCommand('copy'); } catch (_) {} if (!ok) { $('mvM').textContent = $t('這個瀏覽器不能自動複製，請長按下面的連結來複製。'); return; } } $('mvM').textContent = $t('複製好了。傳給自己，在另一個地方打開，或在那邊的「貼上進度」貼上。'); };
$('mvin').onclick = () => V.paste(back); $('mvrd').onclick = async () => { const d = await unpack($('mvP').value); if (d) ask(d); else $('mvN').textContent = $t('讀不出來。請確認整條連結都有複製到，再貼一次。'); };
$('mvok').onclick = () => { if (got) { X.story.leave(); put(got); } got = null; X.show('menu'); }; for (const b of document.querySelectorAll('#mov .mx')) b.onclick = () => { got = null; document.activeElement?.blur?.(); X.show(back); };
V.pack = pack; V.unpack = unpack; return V; };
