'use strict';
/* Tokyo: the great hall of Zojo-ji. Outline and position from the map, shape modelled by hand from photographs */
{
const G = window.G;
(G.cityLM ??= {}).tokyo = E => {
const { THREE, M, box, cyl, rect, frameO, casters, glow, DAY } = E, K = G.lmKit(E), { at, beam, ball, tier, gable, bake } = K;
return {
// ---------- great hall: two roof tiers of dark tile, gilded ridge ends, dark timber and white plaster, wide stairs toward the gate ----------
32: (b, lo, base) => { const u = [.122, -.9925], F = frameO({ x: b.x, z: b.z, u }, base), P = [], e = DAY ? 0 : .20, wood = [.13, .085, .065], white = [.86, .84, .78], tile = [.20, .22, .235], rim = [.30, .32, .33], under = [.30, .24, .18], gold = [1, .70, .20], stone = [.56, .54, .50];
  casters.push([rect({ x: b.x, z: b.z, u }, 0, 0, 44, 38), 24]);
  P.push({ g: box(50, 4.2 + base - lo, 46), m: at(F, 0, 2.1 - (base - lo) / 2, 0), c: stone }, { g: box(52, .5, 48), m: at(F, 0, 4.3, 0), c: stone.map(v => v * 1.1) }); for (let i = 0; i < 14; i++) P.push({ g: box(20, 4.2 - i * .3, .75), m: at(F, 0, (4.2 - i * .3) / 2, 23.4 + i * .72), c: stone.map(v => v * (i % 2 ? 1.08 : .94)) }); for (const s of [-1, 1]) { P.push({ g: box(.9, 1.1, 10.6), m: at(F, s * 10.6, 3.2, 28.2, .39), c: stone }); beam(P, F, [0, 5.4, 23.2], [0, 1.4, 33], .12, [.6, .6, .6]); }
  // storeys: plaster between heavy posts, lattice doors along the front
  P.push({ g: box(38, 7.4, 32), m: at(F, 0, 8.2, 0), c: white, e }, { g: box(31, 5.4, 25), m: at(F, 0, 16.4, 0), c: white, e }, { g: box(37, 2, 31), m: at(F, 0, 12.6, 0), c: wood }, { g: box(30, 3, 23.6), m: at(F, 0, 20.4, 0), c: wood });
  for (let k = 0; k < 4; k++) { const Q = at(F, 0, 0, 0, 0, k * Math.PI / 2), w = k % 2 ? 32 : 38, d = k % 2 ? 19 : 16, w2 = w - 7, d2 = d - 3.5, n = k % 2 ? 6 : 7; for (let i = 0; i <= n; i++) { P.push({ g: box(.9, 7.6, .7), m: at(Q, (i / n - .5) * w, 8.2, d + .1), c: wood }, { g: box(.7, 5.4, .5), m: at(Q, (i / n - .5) * w2, 16.4, d2 + .1), c: wood }, { g: cyl(.42, .46, 7.6, 10), m: at(Q, (i / n - .5) * (w + 7), 8.2, d + 3.6), c: wood }); if (i < n) { const x = ((i + .5) / n - .5) * w, door = k == 0 && i > 0 && i < n - 1; P.push({ g: box(w / n - 1.2, door ? 5 : 3.2, .3), m: at(Q, x, door ? 7.1 : 6.2, d + .12), c: door ? DAY ? [.24, .17, .11] : [1, .66, .34] : wood, e: door && !DAY ? .85 : 0 }, { g: box(w2 / n - 1.3, 1.9, .3), m: at(Q, ((i + .5) / n - .5) * w2, 16.8, d2 + .1), c: DAY ? [.20, .16, .12] : [1, .70, .38], e: DAY ? 0 : .55 }); for (let q = -2; q <= 2; q++) P.push({ g: box(.12, door ? 5 : 3.2, .2), m: at(Q, x + q * (w / n - 1.2) / 5, door ? 7.1 : 6.2, d + .3), c: wood }); } } for (const [y, l, z, t] of [[4.9, w + 7.6, d + 3.6, .3], [11.4, w + 1, d + .2, .8], [8.9, w, d + .2, .4], [19, w2 + .8, d2 + .2, .6], [14.1, w2 + .8, d2 + .3, .5], [11.7, w + 7.6, d + 3.6, .6]]) P.push({ g: box(l, t, t), m: at(Q, 0, y, z), c: wood }); for (const y of [5.6, 6.1]) if (k) P.push({ g: box(w + 11, .14, .14), m: at(Q, 0, y, d + 5.6), c: wood }); if (k) for (let i = 0; i <= 12; i++) P.push({ g: box(.2, 1.5, .2), m: at(Q, (i / 12 - .5) * (w + 11), 5.3, d + 5.6), c: wood });
    // rafters and brackets under both eaves
    for (let i = 0; i <= 26; i++) { P.push({ g: box(.22, .22, 5.4), m: at(Q, (i / 26 - .5) * (w + 10), 12.1, d + 3.4, .06), c: [.42, .34, .24], e: e * .6 }, { g: box(.22, .22, 4.6), m: at(Q, (i / 26 - .5) * (w2 + 8), 19.7, d2 + 2.8, .06), c: [.42, .34, .24], e: e * .6 }); } }
  const R = { tile, under, rim, e: DAY ? 0 : .10 }; tier(P, F, { ...R, a: 26.5, b: 23.5, ia: 16, ib: 13, y0: 12.1, y1: 14.9, lift: 1.7, flare: 1.3 }); tier(P, F, { ...R, a: 23, b: 20, ia: 14.6, ib: 10.4, y0: 19.6, y1: 23.2, lift: 2, flare: 1.5 }); gable(P, F, { ...R, a: 14.8, b: 10.6, y0: 23.1, y1: 31.2, wall: white });
  P.push({ g: box(30.4, 1.7, 1.2), m: at(F, 0, 31.9, 0), c: tile, e: R.e }, { g: box(31, .4, 1.7), m: at(F, 0, 32.9, 0), c: rim, e: R.e }); for (const s of [-1, 1]) { P.push({ g: box(.9, 3, 1.4), m: at(F, s * 15, 33.2, 0), c: gold, e: DAY ? 0 : .5 }, { g: box(1.6, .9, 1.2), m: at(F, s * 14.4, 34.6, 0, 0, 0, s * .5), c: gold, e: DAY ? 0 : .5 }, { g: cyl(1.0, 1.0, .3, 14), m: at(F, s * 13.7, 27.6, 0, 0, 0, Math.PI / 2), c: gold, e: DAY ? 0 : .3 }); }
  // bronze lanterns beside the stairs
  for (const s of [-1, 1]) for (const z of [36, 44]) P.push({ g: cyl(.9, 1.1, .6, 6), m: at(F, s * 14, .3, z), c: stone }, { g: cyl(.24, .32, 2, 8), m: at(F, s * 14, 1.6, z), c: [.20, .26, .23] }, { g: cyl(.6, .5, .9, 6), m: at(F, s * 14, 3, z), c: DAY ? [.20, .26, .23] : [1, .72, .40], e: DAY ? 0 : 1.2 }, { g: cyl(.1, 1.1, .7, 6), m: at(F, s * 14, 3.8, z), c: [.20, .26, .23] });
  if (!DAY) glow.push([b.x + u[1] * -30, b.z + u[0] * 30, 30, new THREE.Color(1, .62, .30), .55]);
  bake(P, 1200); }
};
};
}
