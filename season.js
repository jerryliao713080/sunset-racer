'use strict';
/* Seasons: the cups, their stops, points and results, and the world map that shows how far the season has come.
   Also hands the map to the story (G.worldMap). */
// where each circuit is on the map picture (1000 wide, cut from Spain eastward to the American west) and which country it is in
G.AT = { island: [514, 233, $t('台灣・離島')], banqiao: [513, 225, $t('台灣・新北')], taipei: [515, 224, $t('台灣・台北')], tokyo: [577, 184, $t('日本・東京')], akina: [574, 180, $t('日本・群馬')], wuling: [512.5, 228, $t('台灣・南投')], cross: [514.2, 227.2, $t('台灣・花蓮')], taroko: [515.2, 228.6, $t('台灣・花蓮')], qingshui: [516.3, 227.4, $t('台灣・花蓮')], sepang: [445.5, 303, $t('馬來西亞')], barcelona: [101, 160, $t('西班牙')], mugello: [133, 150, $t('義大利・托斯卡尼')], monza: [125.5, 143, $t('義大利・倫巴底')], paris: [101.4, 129, $t('法國')], spa: [114, 122, $t('比利時')], sf: [915.5, 175.5, $t('美國・加州')], canyon: [955, 180, $t('美國・亞利桑那')] };
G.shortName = t => t.name.replace(/.*(?:・| · )/, '');
G.trackArt = t => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${t.path}"/></svg>`;

/* The map. Pins are kept apart from each other and tied to their true place by a thin line, so three circuits in one city stay readable. */
G.worldMap = (el, X = {}) => {
  const NS = 'http://www.w3.org/2000/svg', H = 459, calmed = matchMedia('(prefers-reduced-motion: reduce)');
  el.innerHTML = $t`<svg class="wl" aria-hidden="true"><path/></svg><svg class="wr" aria-hidden="true"></svg><div class="wp"></div><button type="button" class="wz" hidden>看全圖</button>`;
  const land = el.children[0], over = el.children[1], pins = el.children[2], wz = el.children[3], path = land.firstChild; let list = [], v = null, from = null, to = null, t0 = 0, raf = 0, zoomed = 0, btn = [];
  G.load('map.js').then(() => path.setAttribute('d', G.MAPD)).catch(() => 0);
  const world = () => { const a = el.clientWidth / Math.max(1, el.clientHeight), w = Math.max(950, Math.min(1000, 420 * a)); return { x: 512, y: Math.max(200, Math.min(230, w / a / 2)), w }; };
  const near = i => { const p = list[i].at, q = list.filter(s => Math.hypot(s.at[0] - p[0], s.at[1] - p[1]) < 75).map(s => s.at), xs = q.map(p => p[0]), ys = q.map(p => p[1]), a = el.clientWidth / Math.max(1, el.clientHeight), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = Math.max(190, (x1 - x0) * 1.9, (y1 - y0) * 2.2 * a); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 4, w }; };
  const place = () => { const W = el.clientWidth, h = el.clientHeight; if (!W || !v) return; const k = W / v.w, D = Math.min(33, Math.max(25, W / 13)), P = list.map(s => [(s.at[0] - v.x) * k + W / 2, (s.at[1] - v.y) * k + h / 2]), Q = P.map((p, i) => [p[0] + Math.cos(i * 2.4) * 2, p[1] + Math.sin(i * 2.4) * 2]);
    land.setAttribute('viewBox', `${(v.x - v.w / 2) * 10} ${(v.y - h / k / 2) * 10} ${v.w * 10} ${h / k * 10}`);
    const inn = P.map(p => p[0] > -9 && p[0] < W + 9 && p[1] > -9 && p[1] < h + 9);
    for (let n = 0; n < 90; n++) { for (let i = 0; i < Q.length; i++) if (inn[i]) for (let j = 0; j < i; j++) if (inn[j]) { const dx = Q[i][0] - Q[j][0], dy = Q[i][1] - Q[j][1], d = Math.hypot(dx, dy) || .1; if (d < D) { const f = (D - d) / d / 2; Q[i][0] += dx * f; Q[i][1] += dy * f; Q[j][0] -= dx * f; Q[j][1] -= dy * f; } } for (let i = 0; i < Q.length; i++) if (inn[i]) { Q[i][0] += (P[i][0] - Q[i][0]) * .04; Q[i][1] += (P[i][1] - Q[i][1]) * .04; Q[i][0] = Math.max(16, Math.min(W - 16, Q[i][0])); Q[i][1] = Math.max(17, Math.min(h - 17, Q[i][1])); } }
    over.setAttribute('viewBox', `0 0 ${W} ${h}`); let s = '';
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), my = Math.max(12, (a[1] + b[1]) / 2 - Math.min(60, d * .2)); s += `<path class="${list[i].st == 'done' ? 'd' : list[i].st == 'now' ? 'n' : ''}" d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${((a[0] + b[0]) / 2).toFixed(1)} ${my.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}"/>`; }
    Q.forEach((q, i) => { btn[i].style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; if (inn[i] && Math.hypot(q[0] - P[i][0], q[1] - P[i][1]) > 7) s += `<path class="l" d="M${q[0].toFixed(1)} ${q[1].toFixed(1)}L${P[i][0].toFixed(1)} ${P[i][1].toFixed(1)}"/>`; s += `<circle cx="${P[i][0].toFixed(1)}" cy="${P[i][1].toFixed(1)}" r="2.6"/>`; }); over.innerHTML = s; };
  const fly = t => { if (!v || calmed.matches || !el.clientWidth) { v = t; to = null; return place(); } from = v; to = t; t0 = performance.now(); if (!raf) raf = requestAnimationFrame(step); };
  const step = now => { raf = 0; if (!to) return; const k = Math.min(1, (now - t0) / 650), e = k < .5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; const l = Math.exp(Math.log(from.w) + (Math.log(to.w) - Math.log(from.w)) * e), g = Math.abs(to.w - from.w) < 1 ? e : (from.w - l) / (from.w - to.w); v = { x: from.x + (to.x - from.x) * g, y: from.y + (to.y - from.y) * g, w: l }; place(); if (k < 1) raf = requestAnimationFrame(step); else to = null; };
  const API = { set(stops) { list = stops; pins.innerHTML = list.map((s, i) => $t`<button type="button" class="pin ${s.st}${s.r ? ' r' + Math.min(4, s.r) : ''}" aria-label="第 ${s.n || i + 1} 站 ${s.name}${s.r ? $t('，第 ') + s.r + $t(' 名') : s.st == 'now' ? $t('，下一站') : ''}"><b>${s.n || i + 1}</b></button>`).join(''); btn = [...pins.children]; btn.forEach((b, i) => b.onclick = () => { const again = b.getAttribute('aria-pressed') == 'true' && zoomed; X.pick?.(i); API.sel(i, !again); }); v = world(); to = null; zoomed = 0; wz.hidden = true; place(); },
    sel(i, zoom) { btn.forEach((b, k) => b.setAttribute('aria-pressed', k == i)); if (zoom == null) return; zoomed = zoom; wz.hidden = !zoom; fly(zoom ? near(i) : world()); },
    fit() { if (!list.length) return; to = null; const i = btn.findIndex(b => b.getAttribute('aria-pressed') == 'true'); v = zoomed && i >= 0 ? near(i) : world(); place(); } };
  wz.onclick = () => { zoomed = 0; wz.hidden = true; fly(world()); }; if (window.ResizeObserver) new ResizeObserver(() => API.fit()).observe(el); return API; };

/* The cups. A stop is a circuit, with its own weather or time of day after the colon. */
G.CUPS = [
  { id: 'world', n: $t('世界大賽'), s: $t('世界'), r: ['island', 'taipei:rain', 'sepang', 'barcelona', 'mugello', 'monza', 'spa:rain', 'paris:snow', 'tokyo', 'akina:night', 'sf', 'canyon', 'wuling', 'cross', 'taroko', 'qingshui', 'banqiao:night'] },
  { id: 'tw', n: $t('台灣盃'), s: $t('台灣'), r: ['island', 'banqiao', 'taipei', 'wuling', 'cross', 'taroko', 'qingshui'] }, { id: 'city', n: $t('世界城市盃'), s: $t('城市'), r: ['taipei', 'tokyo', 'paris', 'sf'] },
  { id: 'circ', n: $t('國際賽車場盃'), s: $t('賽車場'), r: ['monza', 'sepang', 'mugello', 'barcelona', 'spa'] }, { id: 'mix', n: $t('綜合盃'), s: $t('綜合'), r: ['island', 'monza', 'sepang', 'banqiao'] }];
G.PTS = [25, 18, 15, 12, 10, 8, 6, 4];
G.makeSeason = X => {
  const { S, $, cars, NC, keep, fmt } = X, C = G.CUPS, PTS = G.PTS; let sel = -1, map = null;
  const Q = () => C.find(q => q.id == S.cupId) || C[0], fresh = () => ({ r: 0, pts: new Array(NC).fill(0), wins: new Array(NC).fill(0), res: [], gain: null, ids: Q().r.slice(), log: [] });
  const cup = () => { const c = S.cup ||= fresh(); c.ids ||= Q().r.slice(); c.log ||= []; return c; }, stop = q => { const [id, m] = q.split(':'), t = G.TRACKS.find(t => t.id == id) || G.TRACKS[0]; return { id, wx: m == 'rain' || m == 'snow' ? m : 'dry', tod: m == 'night' ? 'night' : t.night2 ? 'day' : null, rt: t.rts ? 'down' : null, t: m == 'night' && t.night2 || t }; };
  const table = c => cars.map(q => q.i).sort((a, b) => c.pts[b] - c.pts[a] || c.wins[b] - c.wins[a] || a - b);
  const Z = { rounds: () => cup().ids, over: () => cup().r >= cup().ids.length, next: () => stop(cup().ids[cup().r]) };
  // called at the finish line
  Z.score = () => { const c = cup(), was = table(c), ord = cars.slice().sort((a, b) => (a.done || 1e6 - a.s) - (b.done || 1e6 - b.s)); c.gain = new Array(NC).fill(0); ord.forEach((q, k) => { c.gain[q.i] = PTS[k]; c.pts[q.i] += PTS[k]; if (!k) c.wins[q.i]++; }); c.res.push(S.rank); c.log[c.r] = { t: +S.t.toFixed(2), o: ord.map(q => q.i), car: S.car }; c.was = was; c.r++; };
  const who = i => cars[i].name, dot = i => `<i style="background:${X.col(i)}"></i>`;
  const info = () => { const c = cup(), i = Math.max(0, Math.min(c.ids.length - 1, sel)), s = stop(c.ids[i]), g = c.log[i], done = i < c.r, wx = { rain: $t('下雨'), snow: $t('下雪') }[s.wx], km = (s.t.km * s.t.laps).toFixed(1);
    $('stopi').innerHTML = $t`${G.trackArt(s.t)}<div><small>第 ${i + 1} 站・${G.AT[s.id][2]}</small><strong>${G.shortName(s.t)}</strong><p>${s.t.km} 公里${s.t.run ? $t('・') + s.t.run : $t` × ${s.t.laps} 圈`}${s.tod == 'night' ? $t('・夜晚') : ''}${wx ? $t('・') + wx : ''}</p></div>${done ? $t`<div class="rs r${Math.min(4, c.res[i])}"><span>第<b class="n">${c.res[i]}</b>名</span><small>+${PTS[c.res[i] - 1]} 分${g ? $t('・') + fmt(g.t) : ''}</small></div>` : `<div class="rs"><small>${i == c.r ? $t('下一站') : $t('還沒開始')}</small></div>`}${done && g ? `<p class="pod">${g.o.slice(0, 3).map((q, k) => `<span>${dot(q)}${k + 1}．${who(q)}</span>`).join('')}</p>` : ''}`;
    [...$('stops').children].forEach((b, k) => b.firstChild.setAttribute('aria-pressed', k == i)); };
  const pick = (i, zoom) => { sel = i; info(); map.sel(i, zoom); };
  Z.draw = () => { const c = cup(), N = c.ids.length, end = c.r >= N, ord = table(c), my = ord.indexOf(0) + 1, top = ord[0] ? c.pts[ord[0]] - c.pts[0] : c.pts[0] - c.pts[ord[1]]; for (const b of $('cups').children) b.setAttribute('aria-pressed', b.dataset.c == S.cupId);
    $('cupT').textContent = end ? (my == 1 ? $t('總冠軍！') : $t`總成績第 ${my} 名`) : Q().n;
    $('cupS').textContent = end ? (my == 1 ? $t`${N} 站拿下 ${c.pts[0]} 分，這座獎盃是你的。` : $t`冠軍是${who(ord[0])}，${c.pts[ord[0]]} 分。再來一季把獎盃搶回來。`) : c.r ? $t`跑完 ${c.r} 站，還有 ${N - c.r} 站。你${my == 1 ? $t`領先 ${top} 分` : $t`目前第 ${my}，落後 ${top} 分`}。` : $t`${N} 站各跑一場，第 1 到 8 名拿 ${PTS.join($t('、'))} 分，總分最高的人奪冠。進度會自動保存，可以分幾天跑完。`;
    map ||= G.worldMap($('wmap'), { pick: i => { sel = i; info(); } }); map.set(c.ids.map((q, i) => { const s = stop(q); return { at: G.AT[s.id], name: G.shortName(s.t), st: i < c.r ? 'done' : i == c.r ? 'now' : '', r: i < c.r ? c.res[i] : 0 }; }));
    $('stops').style.setProperty('--n', N); $('stops').classList.toggle('many', N > 6); $('stops').innerHTML = c.ids.map((q, i) => { const s = stop(q); return $t`<li class="${i < c.r ? 'done r' + Math.min(4, c.res[i]) : i == c.r ? 'now' : ''}"><button type="button" aria-label="第 ${i + 1} 站 ${G.shortName(s.t)}${i < c.r ? $t('，第 ') + c.res[i] + $t(' 名') : ''}"><small>${N > 6 ? i + 1 : G.shortName(s.t)}</small><b class="n">${i < c.r ? c.res[i] : i == c.r ? '▶' : '–'}</b></button></li>`; }).join(''); [...$('stops').children].forEach((li, i) => li.firstChild.onclick = () => pick(i, 1));
    const was = c.was && c.r ? c.was : ord; $('tbl').innerHTML = ord.map((i, k) => { const m = was.indexOf(i) - k; return `<li class="${i ? '' : 'me'}"><span class="n">${k + 1}</span>${dot(i)}<span>${who(i)}<em class="${m > 0 ? 'up' : m < 0 ? 'dn' : ''}">${m > 0 ? '▲' + m : m < 0 ? '▼' + -m : ''}</em></span><small class="n">${c.gain ? '+' + c.gain[i] : ''}</small><span class="n">${c.pts[i]}</span></li>`; }).join('');
    $('cupgo').firstChild.textContent = end ? $t('再來一季') : $t`第 ${c.r + 1} 站：${G.shortName(stop(c.ids[c.r]).t)}`; $('cupnew').hidden = !c.r || end; pick(end ? N - 1 : c.r); };
  Z.go = () => { if (Z.over()) { S.cup = fresh(); keep(); return Z.draw(); } const s = Z.next(); if (s.tod) S.tod = s.tod; if (s.rt) S.rt = s.rt; X.race(s.id, 1, 'race', s.wx); };
  Z.fit = () => map?.fit();
  // the first three of a finished season, if you are one of them, for the prize-giving
  Z.top = () => { const c = cup(), o = table(c), my = o.indexOf(0) + 1; return my > 3 ? null : { three: o.slice(0, 3).map(i => ({ n: who(i), col: i ? X.col(i) : X.suit(), me: !i })), title: my == 1 ? $t('總冠軍') : $t`總成績第 ${my} 名`, sub: $t`${Q().n}・${c.pts[0]} 分` }; };
  $('cups').innerHTML = C.map(q => $t`<button type="button" data-c="${q.id}">${q.s}<small>${q.r.length} 站</small></button>`).join(''); for (const b of $('cups').children) b.onclick = () => { S.cupId = b.dataset.c; keep(); Z.draw(); };
  $('cupb').onclick = () => { X.show('cup'); Z.draw(); }; $('cupgo').onclick = Z.go; let sure = 0; $('cupnew').onclick = () => { if (!sure) { $('cupnew').textContent = $t('再按一次，成績會清掉'); sure = setTimeout(() => { sure = 0; $('cupnew').textContent = $t('重新開始這一季'); }, 3200); return; } clearTimeout(sure); sure = 0; $('cupnew').textContent = $t('重新開始這一季'); S.cup = fresh(); keep(); Z.draw(); };
  return Z; };
