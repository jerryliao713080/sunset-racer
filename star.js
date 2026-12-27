'use strict';
/* The star button. A star on GitHub can only be given by its owner, signed in there, so the button opens the project's page
   and the number beside it is GitHub's own count: read when the menu opens, and again when the player comes back. */
G.makeStar = () => {
const REPO = 'jerryliao713080/sunset-racer', KEY = 'sunset3d-star', all = [...document.querySelectorAll('.star')]; let n = -1, went = 0;
try { const q = JSON.parse(localStorage.getItem(KEY) || 'null'); if (q && Date.now() - q.t < 6e5) n = q.n; } catch (e) {}
const paint = thanks => { for (const a of all) { a.classList.toggle('on', !!thanks); a.lastElementChild.innerHTML = thanks ? $t('謝謝！') : n > 0 ? $t('<i>給星 </i>') + (n > 999 ? (n / 1000).toFixed(1) + 'k' : +n) : $t('給星'); a.setAttribute('aria-label', $t('喜歡這款遊戲，到 GitHub 給一顆星') + (n > 0 ? $t`，目前 ${n} 顆` : '')); } };
const read = async () => { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch('https://api.github.com/repos/' + REPO, { signal: c.signal, cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) return; const v = (await r.json()).stargazers_count; if (!(v >= 0)) return; n = v; try { localStorage.setItem(KEY, JSON.stringify({ n, t: Date.now() })); } catch (e) {} } catch (e) { /* offline, or a page that may not call out: the button still works, only without a number */ } finally { clearTimeout(t); } };
for (const a of all) { a.href = 'https://github.com/' + REPO; a.addEventListener('click', () => { went = Date.now(); }); }
// GitHub may take up to a minute to count a new star: look at once, and one more time after that
const back = async () => { if (!went || document.hidden || Date.now() - went < 400) return; went = 0; const was = n, look = async () => { await read(); const up = was >= 0 && n > was; paint(up); if (up) setTimeout(paint, 5000); return up; }; if (!await look()) setTimeout(look, 65000); };
document.addEventListener('visibilitychange', back); addEventListener('focus', back);
paint(); if (n < 0) read().then(() => paint());
};
