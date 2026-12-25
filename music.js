'use strict';
/* Radio: one song for the menus, a shuffled playlist for the races. Streams with a plain <audio> element, so a phone never holds a whole song in memory.
   Loudness goes through a gain node because iPhones ignore audio.volume. Songs by Kevin MacLeod (incompetech.com), CC BY; see README. */
G.makeMusic = ({ S, onSong }) => {
  const SONGS = { rollin: 'Rollin at 5', clubdiver: 'Club Diver', rocket: 'Rocket', cabello: 'Electro Cabello', latin: 'Latin Industries', ouroboros: 'Ouroboros', mta: 'MTA', pinball: 'Pinball Spring 160', moves: 'Show Your Moves', volatile: 'Volatile Reaction' };
  const FIRST = { banqiao: ['moves', 'clubdiver'], taipei: ['clubdiver'], tokyo: ['pinball'], paris: ['ouroboros'], sf: ['latin'], monza: ['rocket'], sepang: ['latin'], mugello: ['cabello'], barcelona: ['latin'], spa: ['volatile'], island: ['cabello'] };
  const LV = [0, .20, .38, .62], RACE = Object.keys(SONGS).filter(k => k != 'rollin'); let el = null, c = null, g = null, cur = null, want = 'rollin', queue = [], away = false, tm = 0, tries = 0;
  const level = () => S.mute ? 0 : LV[S.mus ?? 2] * (S.mode == 'pause' ? .45 : S.mode == 'menu' ? .85 : S.mode == 'tour' ? .8 : 1);
  const fade = (v, t = .25) => { if (!g) return; if (c) g.gain.setTargetAtTime(v, c.currentTime, t); else el.volume = Math.min(1, v); };
  const play = () => { if (!el || away || !level()) return; if (c && c.state != 'running') c.resume().catch(() => 0); const p = el.play(); if (p) p.catch(() => 0); };
  const load = k => { cur = want = k; el.loop = k == 'rollin'; el.src = 'music/' + k + '.mp3'; play(); fade(level(), .35); if (k != 'rollin' && level()) onSong(SONGS[k]); };
  const swap = k => { want = k; if (!el) return; if (k == cur) { play(); fade(level()); return; } clearTimeout(tm); if (cur && !el.paused) { fade(0, .12); tm = setTimeout(() => load(want), 420); } else load(k); };
  const next = () => { if (!queue.length) queue = RACE.filter(k => k != cur).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(v => v[1]); return queue.shift(); };
  // browsers allow sound only after a touch: the first one anywhere starts the radio
  const wake = () => { if (!el) { el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); el.addEventListener('ended', () => load(next())); el.addEventListener('playing', () => { tries = 0; }); el.addEventListener('error', () => { if (el.src && tries++ < 3) setTimeout(() => load(want == 'rollin' ? want : next()), 1500 * tries); });
      try { c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); g = c.createGain(); g.gain.value = 0; c.createMediaElementSource(el).connect(g); g.connect(c.destination); } catch (e) { c = null; g = { gain: {} }; }
      load(want); } else if (el.paused || c && c.state != 'running') play(); };
  for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, { passive: true, capture: true });
  return { menu: () => swap('rollin'), race: (id, night) => { const f = FIRST[id] || ['rocket'], k = f[night ? f.length - 1 : 0]; if (cur && cur != 'rollin' && want == cur) { fade(level()); play(); return; } queue = queue.filter(q => q != k); swap(k); },
    skip: () => { wake(); swap(next()); }, sync: () => { if (!el) return; const v = level(); if (v) play(); else if (S.mute || !S.mus) setTimeout(() => { if (!level()) el.pause(); }, 500); fade(v); }, hide: on => { away = on; if (!el) return; if (on) el.pause(); else play(); },
    get state() { return { cur, want, title: SONGS[want], paused: el ? el.paused : true, t: el ? el.currentTime : 0, err: el && el.error && el.error.code, ctx: c && c.state, gain: g && g.gain.value }; } }; };
