'use strict';
/* A real mountain road in autumn: cedars and maples, a car park with a shop at the top and one at the bottom.
   The same tarmac is run down, up, or both ways. Walls, rails, mirrors and signs come from road-hill.js. */
window.G.scenes.akina = (D, K) => {
const G = window.G, NT = !!D.night, f1 = G.T.road / 5057.9, X = G.hillRoad(D, K, { title: '秋 名 山', bg: NT ? ['#101a3c', '#7a1f3c'] : ['#7a1f1a', '#d8742a'], boards: (sg, pins) => { const R = G.T.road, five = pins.filter(q => q.a > 3000 * f1 && q.a < 3650 * f1);
  if (five.length) { sg(five[0].a - 110, 1, '五連髮夾彎', '減速慢行'); sg(five[five.length - 1].b + 90, -1, '五連髮夾彎', '減速慢行'); } sg(190 * f1, 1, '秋名山', '下坡 4.7 公里'); sg(4690 * f1, -1, '秋名山', '上坡 4.7 公里'); sg(2050 * f1, 1, '秋名山', '海拔 980 公尺'); } });
const { Q, THREE, T, M, OUT, R, bs, u, E0, PADS, btm, top, shop, lamps, parked, roofM, far, lights } = X, { ss, fbm } = G, { r, rr, Col, pick, p, put, den } = K;
shop(top, '秋名峠茶屋', [.62, .16, .10]); shop(btm, '山麓休息站', [.12, .34, .30]); lamps(); K.crowd(); parked();

// ---------- the forest ----------
{ const CED = ['#3f5a2c', '#48652f', '#36502a', '#557038'], MAP = ['#c8441c', '#d8691f', '#e09a2a', '#b8321a', '#c9832a', '#a9a53a', '#8f9a3c', '#e0b23a'], pad = (x, z, d) => PADS.some(q => Math.hypot(x - q.x, z - q.z) < q.r + d);
  const tree = (x, z, big, far) => { const gr = fbm(x * .008 + 40, z * .008 + 7, 3), ce = r() < ss(.42, .60, gr) * .95 + .10; if (ce) put('fir', x, z, rr(1.5, 2.5) * big, Col(pick(CED)), .4, far); else put('round', x, z, rr(1.15, 2.05) * big, Col(pick(MAP), .16), .4, far); };
  for (let i = 0; i < 6400 * den; i++) { const s = bs(r() * R), off = (r() < .5 ? -1 : 1) * u(11.0 + Math.pow(r(), 1.25) * 56); T.at(s, off, p); const d = T.near(p.x, p.z).d; if (d < 10.8 || !Q.free(p.x, p.z, 10) || pad(p.x, p.z, 3) || Math.abs(p.x) > OUT - 20 || Math.abs(p.z) > OUT - 20) continue; tree(p.x, p.z, d < 14 ? .8 : 1, d > 19 ? 1 : 0); if (r() < .30 && d < 26) put('bush', p.x + rr(-3, 3), p.z + rr(-3, 3), rr(.7, 1.6), Col(pick(r() < .6 ? MAP : CED), .16), 0, d > 15 ? 1 : 0); }
  for (let i = 0, k = 0; i < 9000 && k < 4200 * den; i++) { const x = rr(-1, 1) * (OUT - 24), z = rr(-1, 1) * (OUT - 24), d = T.near(x, z).d; if (d < 50 || d > 420 && r() < .6 || pad(x, z, 6)) continue; k++; tree(x, z, 1.32, 1); }
  for (let i = 0; i < 900 * den; i++) { const s = bs(r() * R), sd = r() < .5 ? -1 : 1; T.at(s, sd * u(rr(9.4, 12)), p); if (T.near(p.x, p.z).d < 9.2 || pad(p.x, p.z, 1)) continue; put('bush', p.x, p.z, rr(.5, 1.1), Col(pick(r() < .5 ? MAP : CED), .16)); } K.plant();
  K.grass(E0 - .5, (s, o) => { T.at(s, o, p); return pad(p.x, p.z, 1) || r() < .25; }, ['#7d7a38', '#93803a', '#a98a44', '#6b7a35'], 6, .6); }
// deeper in, the crowns close into a roof: one lumpy surface a few metres above the slope, with single trees standing out of it
{ const n = Math.round(1700 / (G.low ? 15 : 10.5)), P = [], C = [], I = [], cs = 1700 / n, c = new THREE.Color(), hh = new Float32Array((n + 1) ** 2), CE = ['#26371c', '#2d4020', '#33481f'], MA = ['#8a3414', '#9a4c18', '#a06a1c', '#6d6a26', '#7c2612', '#8c5a1e'];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n - .5) * 1700 + (j % 2) * cs * .5 * (i < n ? 1 : 0), z = (j / n - .5) * 1700, d = T.near(x, z).d, pd = Math.min(...T.pads.map(q => Math.hypot(x - q.x, z - q.z) - q.r)), e = Math.max(Math.abs(x), Math.abs(z)), k = ss(30, 46, d) * ss(12, 28, pd) * (1 - ss(800, 846, e)); hh[j * (n + 1) + i] = k; P.push(x, G.hAt(x, z) - 3 + k * (8.5 + 6.5 * r()), z); const gr = fbm(x * .008 + 40, z * .008 + 7, 3); c.copy(Col(pick(r() < ss(.42, .60, gr) * .95 + .10 ? CE : MA), .16)).multiplyScalar(NT ? .8 : 1.25); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, q = [o, o + 1, o + n + 1, o + n + 2]; if (q.every(a => hh[a] <= 0)) continue; j % 2 ? I.push(o, o + n + 1, o + n + 2, o, o + n + 2, o + 1) : I.push(o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2); }
  const g = G.geo({ position: [P, 3], color: [C, 3] }, I); g.computeVertexNormals(); const m = new THREE.Mesh(g, roofM); m.receiveShadow = true; G.world.add(m); }
// leaves blown into the gutters and along the wall
{ const g = new THREE.PlaneGeometry(.13, .10); g.rotateX(-Math.PI / 2); const li = []; for (let i = 0; i < (G.low ? 5000 : 11000); i++) { const s = bs(r() * R), sd = r() < .5 ? -1 : 1, o = sd * (r() < .75 ? rr(7.3, 8.9) : Math.sqrt(r()) * 7.3), f = T.frame(s, o, .035 - (Math.abs(o) > 7.6 && Math.abs(o) < 8.5 ? .05 : 0), r() * 6.28); li.push({ m: f.multiply(M(0, 0, 0, rr(-.25, .25), 0, rr(-.25, .25), rr(.7, 1.6))), c: Col(pick(['#c8541c', '#d87f26', '#a83a18', '#c9982e', '#7a4a22']), .2) }); } G.scatter(g, G.lambert({ side: THREE.DoubleSide }, {}), li, { cell: 60, far: 60, cast: false }); }

far(['#5a4a22', '#7a4a1e', '#34452a']); lights(); Q.finish(); };
