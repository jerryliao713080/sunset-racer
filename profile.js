'use strict';
/* The driver: a name, a number, a helmet colour, a plate and one line of trash talk, plus the board of times on this phone (yours and those of friends whose link you opened).
   Everything stays in this browser. Only a challenge link carries the name, number, colour and line, and only because the player sends it. */
G.makeProfile = ({ S, $, show, keep, C, cars, fmt, onMusic }) => {
const COL = ['#ff5a1f', '#e3261f', '#ffc21a', '#35b34a', '#18b5c4', '#2f6df0', '#8a4dff', '#f06aa8', '#f4f1ea', '#23262d'], P = {}, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clean = (v, n) => [...String(v ?? '').replace(/[<>&"'`\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '')].slice(0, n).join('').trim();
P.clean = clean;
P.fix = p => { p = p && typeof p == 'object' ? p : {}; return { nick: clean(p.nick, 10), num: clamp(p.num | 0, 0, 99), col: clamp(p.col | 0, 0, COL.length - 1), say: clean(p.say, 16), plate: String(p.plate ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 8) }; };
S.pf = P.fix(S.pf || { nick: S.nick, num: 1 + Math.floor(Math.random() * 98), col: 0 }); S.log = Object.assign({ n: 0, km: 0 }, S.log); if (!S.fr || typeof S.fr != 'object') S.fr = {};
P.helmet = (p, s = 44) => { const c = COL[p.col] || COL[0], ink = p.col == 2 || p.col == 8 ? '#14202e' : '#fff'; return `<svg viewBox="0 0 48 48" width="${s}" height="${s}" aria-hidden="true"><path d="M6 27C6 14.500 14 6 25 6c11 0 18 8 18 18.500V37c0 2.800-1.800 4.500-4.500 4.500H15c-4.500 0-9-3.500-9-9z" fill="${c}" stroke="#fff" stroke-width="2"/><path d="M27 17.500h16.400c.6 2.200.8 4.600.6 8.500H30.500c-3 0-5-1.700-5-4.300 0-2.500.5-4.200 1.500-4.200z" fill="#101820" stroke="#fff" stroke-width="1.600"/><path d="M31 20.200h8" stroke="#7fd4ff" stroke-width="2" stroke-linecap="round"/><text x="19" y="37" text-anchor="middle" font-family="'Saira Condensed',Arial,sans-serif" font-weight="800" font-size="13" fill="${ink}">${p.num}</text></svg>`; };
P.COL = COL; P.name = () => S.pf.nick || $t('你');
P.apply = () => { S.nick = S.pf.nick; cars[0].name = P.name(); C.plate(S.pf.plate); $('profb').innerHTML = P.helmet(S.pf, 30) + '<span></span>'; $('profb').lastChild.textContent = S.pf.nick || $t('車手檔案'); };

// ---------- the board ----------
const keyOf = (rec, wx) => G.wxKey(rec, wx);
// a friend's run, read from the link they sent: one row per friend and track, their best time
P.meet = c => { const k = keyOf(c.rec, c.wx), L = S.fr[k] ||= [], who = c.nick + '#' + c.num, o = L.find(q => q.nick + '#' + q.num == who), row = { nick: c.nick, num: c.num, col: c.col, say: c.say, car: c.car, t: c.t }; if (!o) L.push(row); else if (c.t <= o.t) Object.assign(o, row); L.sort((a, b) => a.t - b.t); L.length = Math.min(L.length, 12); keep(); };
P.fixFr = f => { const o = {}; if (f && typeof f == 'object') for (const k of Object.keys(f).slice(0, 60)) if (/^[a-z0-9-]+(:[a-z]+)?$/.test(k) && Array.isArray(f[k])) o[k] = f[k].filter(r => r && r.t > 20 && r.t < 1800 && G.CARS.some(c => c.id == r.car)).slice(0, 12).map(r => ({ ...P.fix(r), t: +r.t, car: r.car })); return o; };
S.fr = P.fixFr(S.fr);
let tr = null, wx = 'dry'; const TT = () => G.allTracks(), label = t => t.name + (t.run ? $t('・') + t.run : '') + (t.rec ? t.night ? $t('（夜晚）') : $t('（白天）') : '');
const board = () => { const k = keyOf(tr, wx), mine = S.mb['tt|' + k], L = (S.fr[k] || []).map(r => ({ ...r })); if (mine != null) L.push({ ...S.pf, t: mine, car: S.mbc?.['tt|' + k] || S.car, me: 1 }); L.sort((a, b) => a.t - b.t); const top = L[0]?.t;
  $('pfL').innerHTML = L.map((r, i) => `<li class="${r.me ? 'me' : ''}"><b class="n">${i + 1}</b>${P.helmet(r, 38)}<div><strong></strong><small></small></div><span><b class="n">${fmt(r.t)}</b><small class="n">${i ? '+' + (r.t - top).toFixed(2) : ''}</small></span></li>`).join(''); [...$('pfL').children].forEach((li, i) => { const r = L[i]; li.querySelector('strong').textContent = r.nick || (r.me ? $t('你') : $t('朋友')); li.querySelector('div small').textContent = G.carById(r.car).name + (r.say ? $t`　「${r.say}」` : ''); });
  $('pfN').hidden = L.some(r => r.me) && L.length > 1; $('pfN').textContent = !L.length ? $t('這條賽道還沒有成績。選「計時」玩法跑一場，成績就會上榜。') : L.length == 1 && L[0].me ? $t('跑完「計時」後按「找朋友比」，把連結傳出去。朋友回傳他的連結，你打開後他就會出現在這裡。') : $t('你還沒跑過這條賽道的「計時」。'); };
const stats = () => { const d = [[$t('比賽'), S.log.n, $t('場')], [$t('冠軍'), S.st.wins, $t('次')], [$t('里程'), S.log.km < 100 ? S.log.km.toFixed(1) : Math.round(S.log.km), $t('公里')], [$t('黑名單'), S.bl, $t('／10 人')]]; $('pfS').innerHTML = d.map(([a, b, c]) => `<div><small>${a}</small><b class="n">${b}</b><small>${c}</small></div>`).join(''); };
const face = () => { $('pfH').innerHTML = P.helmet(S.pf, 84); for (const b of $('pfC').children) b.setAttribute('aria-pressed', +b.dataset.c == S.pf.col); };
$('pfC').innerHTML = COL.map((c, i) => $t`<button type="button" data-c="${i}" style="background:${c}" aria-label="安全帽顏色 ${i + 1}"></button>`).join('');
$('pfC').onclick = e => { const b = e.target.closest('button'); if (b) { S.pf.col = +b.dataset.c; face(); save(); } };
const save = () => { keep(); P.apply(); };
const typing = (id, f) => { const e = $(id); e.addEventListener('input', ev => { if (ev.isComposing) return; f(e, 0); face(); save(); }); e.addEventListener('compositionend', () => { f(e, 0); face(); save(); }); e.addEventListener('change', () => { f(e, 1); face(); save(); }); };
typing('pfn', (e, d) => { S.pf.nick = clean(e.value, 10); if (d) e.value = S.pf.nick; }); typing('pfs', (e, d) => { S.pf.say = clean(e.value, 16); if (d) e.value = S.pf.say; });
typing('pfu', (e, d) => { const v = e.value.replace(/\D/g, '').slice(0, 2); if (v != e.value) e.value = v; S.pf.num = +v || 0; if (d) e.value = S.pf.num; }); typing('pfp', e => { const v = P.fix({ plate: e.value }).plate; if (v != e.value) e.value = v; S.pf.plate = v; });
$('pft').onchange = e => { tr = e.target.value; board(); }; $('pfw').onclick = e => { const b = e.target.closest('button'); if (!b) return; wx = b.dataset.w; for (const q of $('pfw').children) q.setAttribute('aria-pressed', q == b); board(); };
P.open = (from = 'menu', rec) => { P.from = from; { const t = G.trackById(S.track); tr = rec || tr || t.rec || t.id; } $('pft').innerHTML = TT().map(t => `<option value="${t.rec || t.id}">${label(t)}</option>`).join(''); $('pft').value = tr; for (const q of $('pfw').children) q.setAttribute('aria-pressed', q.dataset.w == wx); $('pfn').value = S.pf.nick; $('pfu').value = S.pf.num; $('pfs').value = S.pf.say; $('pfp').value = S.pf.plate; face(); stats(); board(); show('prof'); };
$('profb').onclick = () => P.open(); $('pfx').onclick = $('pfok').onclick = () => { document.activeElement?.blur?.(); if (P.from == 'shr') G.modes.relink(); show(P.from); };
P.ran = km => { S.log.n++; S.log.km += km; };
return P; };
