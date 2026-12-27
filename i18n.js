'use strict';
/* Languages. The game is written in Traditional Chinese; every sentence on the screen goes through $t('...') or $t`...`, and lang/xx.js holds what it says in
   another language. Text without a translation stays Chinese. {0} {1} are the values in the sentence, in any order; {0|lap|laps} picks the word for one or for many.
   Tags are not part of a sentence: '<b>甲</b>乙' looks up 甲 and 乙. The language follows the device until the player picks one in the settings. */
{
  const NAMES = { 'zh-Hant': '繁體中文', 'zh-Hans': '简体中文', en: 'English', ja: '日本語', ko: '한국어' }, KEY = 'sunset3d-lang';
  const han = /[\u3400-\u9fff]/, WIDE = { '・': ' · ', '（': ' (', '）': ')', '：': ': ', '，': ', ', '、': ', ', '。': '. ', '　': '  ', '／': '/', '？': '?', '！': '!', '「': '“', '」': '”', '＋': ' +' };
  const ask = () => { for (const l of navigator.languages?.length ? navigator.languages : [navigator.language || '']) { const c = String(l).toLowerCase(); if (/^(zh|yue|nan|hak)\b/.test(c)) return !/hant/.test(c) && (c == 'zh' || /hans|-(cn|sg|my)\b/.test(c)) ? 'zh-Hans' : 'zh-Hant'; const k = c.split('-')[0]; if (k != 'zh' && NAMES[k]) return k; } return 'en'; };
  let set = ''; try { set = localStorage.getItem(KEY) || ''; } catch (e) {} set = NAMES[set] ? set : /[#&]lang=([\w-]+)/.exec(location.hash)?.[1] || ''; if (!NAMES[set]) set = '';
  const lang = set || ask(), thin = lang == 'en' || lang == 'ko', miss = new Set(); let D = null;
  const look = k => { const v = D[k]; if (v != null) return v; if (han.test(k)) { miss.add(k); return k; } return thin ? k.replace(/[・（）：，、。　／？！「」＋]/g, c => WIDE[c]) : k; };
  // a text with \1N\2 where the values go, cut at its tags; f(sentence with {0} {1}, back) gives what stands there instead
  const cut = (s, f) => { const one = t => { if (!/\S/.test(t.replace(/\x01\d+\x02/g, ''))) return t; const at = [], k = t.replace(/\x01(\d+)\x02/g, (_, n) => `{${at.push(n) - 1}}`), v = f(k); return v == null ? t : v.replace(/\{(\d)(\|[^}]*)?\}/g, (_, n, w) => `\x01${at[n] ?? 0}${w || ''}\x02`); };
    return s.split(/(<[^>]*>)/).map(p => p[0] == '<' ? p.replace(/((?:aria-label|alt|title|placeholder)=")([^"]*)/g, (_, a, b) => a + one(b)) : one(p)).join(''); };
  const mem = new WeakMap(), text = new Map(), join = q => q.reduce((a, b, i) => a + (i ? `\x01${i - 1}\x02` : '') + b, '');
  const $t = window.$t = (q, ...v) => {
    if (!Array.isArray(q)) { if (!D || typeof q != 'string') return q; let r = text.get(q); if (r == null) { r = cut(q, look); if (text.size < 4000) text.set(q, r); } return r; }
    if (!D) return q.reduce((a, b, i) => a + v[i - 1] + b);
    let c = mem.get(q); if (!c) mem.set(q, c = cut(join(q), look).split(/\x01(\d+)((?:\|[^\x02]*)?)\x02/)); let r = c[0]; for (let i = 1; i < c.length; i += 3) { const x = v[c[i]]; r += c[i + 1] ? c[i + 1].split('|')[+x == 1 ? 1 : 2] : x; r += c[i + 2]; } return r; };
  Object.assign($t, { lang, set, NAMES, miss, cut, join, auto: ask(), err: m => Object.assign(Error(m), { tell: 1 }),
    to: l => { let ok = 0; try { l ? localStorage.setItem(KEY, l) : localStorage.removeItem(KEY); ok = (localStorage.getItem(KEY) || '') == l; } catch (e) {} if (!ok) location.hash = l ? 'lang=' + l : ''; location.reload(); } });
  // lang/xx.js hands over its words here, before any other script runs; the words already on the page change at once
  const page = () => { const w = document.createTreeWalker(document.body, 4), L = []; while (w.nextNode()) if (!/^(SCRIPT|STYLE)$/.test(w.currentNode.parentNode.nodeName)) L.push(w.currentNode); for (const n of L) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(n.data); if (m[2] && /[^\x00-\x7f]/.test(m[2])) n.data = (n.data[0] == ' ' || !m[1] ? m[1] : '') + look(m[2]) + m[3]; } for (const e of document.querySelectorAll('[aria-label],[placeholder]')) for (const a of ['aria-label', 'placeholder']) { const v = e.getAttribute(a); if (v && han.test(v)) e.setAttribute(a, look(v)); } };
  $t.use = d => { D = d; if (window.document?.body) page(); };
  if (window.document?.body) { document.documentElement.lang = lang; if (lang != 'zh-Hant') document.write(`<script src="lang/${lang}.js${(/\?.*/.exec(document.currentScript?.src || '') || [''])[0]}"><\/script>`); }
}
