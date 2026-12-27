'use strict';
/* Course path, terrain, road surface, sky and sea. Rebuilt from data (D = entry in tracks.js, D.data = tracks/<id>.js) for every track */
G.T = {};
// ---------- sky ----------
G.makeSky = D => { const THREE = G.THREE, dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({ uniforms: G.U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;${G.GLSL}void main(){vec3 d=normalize(vD);vec3 c=skyTex(vec3(d.x,max(d.y,.004),d.z));float s=dot(d,uSun);c=c*1.02+uDisc*smoothstep(.99955,.99985,s);${D.skyline || ''}gl_FragColor=vec4(c,1.);}` }));
  dome.frustumCulled = false; dome.renderOrder = 5; G.world.add(dome);
  // image-based light: same sky plus a warm ground bounce
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({ uniforms: G.U, side: THREE.BackSide, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;${G.GLSL}void main(){vec3 d=normalize(vD);vec3 c=skyTex(d)+uDisc*.27*pow(max(dot(d,uSun),0.),220.);vec3 g=mix(${D.bounce},skyTex(vec3(d.x,.03,d.z))*.55,smoothstep(-.22,0.,d.y));gl_FragColor=vec4(mix(g,c,smoothstep(-.02,.03,d.y)),1.);}` })));
  const pm = new THREE.PMREMGenerator(G.renderer), rt = pm.fromScene(es, 0, .1, 100); G.scene.environment = G.keep(rt).texture; pm.dispose(); es.children[0].geometry.dispose(); es.children[0].material.dispose(); };
G.builds.push(D => {
const THREE = G.THREE, V3 = THREE.Vector3, { clamp, lerp, ss, fbm } = G;
const HW = 7.5, T = G.T, DT = D.data, kind = D.kind, dem = DT.dem && G.i16(DT.dem), DN = 64, demAt = (x, z) => { const u = clamp((x / D.SZ + .5) * DN - .5, 0, DN - 1.001), v = clamp((z / D.SZ + .5) * DN - .5, 0, DN - 1.001), X = u | 0, Z = v | 0, a = u - X, b = v - Z, i = Z * DN + X; return ((dem[i] * (1 - a) + dem[i + 1] * a) * (1 - b) + (dem[i + DN] * (1 - a) + dem[i + DN + 1] * a) * b) / 20; }, field = dem ? demAt : D.field || (() => 0), LIM = D.lim, W = D.wd || 1, EDGE = (kind == 'park' ? LIM + 2.4 : kind == 'city' ? 14 : 11.4) * W; // W: a narrow road squeezes every sideways measure; offsets handed to T.at are in road units
for (const k in T) delete T[k]; Object.assign(T, { HW, W, EDGE: EDGE / W });
{ const curve = new THREE.CatmullRomCurve3(DT.pts.map(p => new V3(p[0], p[2] || 0, p[1])), true, 'centripetal'), M = Math.max(6000, DT.pts.length * 24), raw = [], len = [0], p = new V3();
  for (let i = 0; i <= M; i++) { curve.getPoint(i / M, p); raw.push([p.x, p.y, p.z]); if (i) len.push(len[i - 1] + Math.hypot(p.x - raw[i - 1][0], p.z - raw[i - 1][2])); }
  let L = len[M], N = Math.round(L / 2); T.len = L; T.n = N; T.ds = L / N;
  let X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), j = 0;
  for (let i = 0; i < N; i++) { const s = i * T.ds; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j]); X[i] = lerp(raw[j][0], raw[j + 1][0], f); Y[i] = lerp(raw[j][1], raw[j + 1][1], f); Z[i] = lerp(raw[j][2], raw[j + 1][2], f); }
  const blur = (a, r, k) => { while (k--) { const b = a.slice(); let s = 0; for (let i = -r; i <= r; i++) s += b[(i + N) % N]; for (let i = 0; i < N; i++) { a[i] = s / (2 * r + 1); s += b[(i + r + 1) % N] - b[(i - r + N) % N]; } } return a; };
  blur(X, 4, 2); blur(Z, 4, 2);
  if (DT.ys) { const q = DT.ys, m = q.length; for (let i = 0; i < N; i++) { const f = i / N * m, a = Math.floor(f); Y[i] = lerp(q[a % m], q[(a + 1) % m], f - a); } } else if (kind == 'city') for (let i = 0; i < N; i++) Y[i] = field(X[i], Z[i]);
  // open up corners that are tighter than a racing car can turn
  if (D.minR) for (let it = 0; it < 160; it++) { let bad = 0; const w = new Float32Array(N); for (let i = 0; i < N; i++) { const a = (i + 3) % N, b = (i - 3 + N) % N, x1 = X[i] - X[b], z1 = Z[i] - Z[b], x2 = X[a] - X[i], z2 = Z[a] - Z[i], k = Math.abs(x1 * z2 - z1 * x2) / (Math.hypot(x1, z1) * Math.hypot(x2, z2) * 3 * T.ds); if (k > 1 / D.minR) { bad = 1; for (let j = -8; j <= 8; j++) w[(i + j + N) % N] = Math.max(w[(i + j + N) % N], 1 - Math.abs(j) / 9); } } if (!bad) break;
    const x0 = X.slice(), z0 = Z.slice(); for (let i = 0; i < N; i++) if (w[i]) { const a = (i + 2) % N, b = (i - 2 + N) % N; X[i] = lerp(x0[i], (x0[a] + x0[b]) / 2, w[i] * .8); Z[i] = lerp(z0[i], (z0[a] + z0[b]) / 2, w[i] * .8); } }
  if (D.minR) { const c = [0]; for (let i = 0; i < N; i++) c.push(c[i] + Math.hypot(X[(i + 1) % N] - X[i], Z[(i + 1) % N] - Z[i])); const n0 = N; L = c[n0]; N = Math.round(L / 2); T.len = L; T.n = N; T.ds = L / N; const A = [X, Y, Z].map(() => new Float32Array(N)); for (let i = 0, j = 0; i < N; i++) { const s = i * T.ds; while (c[j + 1] < s) j++; const f = (s - c[j]) / (c[j + 1] - c[j]), b = (j + 1) % n0; [X, Y, Z].forEach((q, k) => A[k][i] = lerp(q[j], q[b], f)); } [X, Y, Z] = A; }
  blur(Y, 14, 2);
  // a mountain road is there-and-back: down one half, round a car park, and up again over the very same tarmac (DT.tot: its measured length).
  // Which end is s = 0 depends on the way it is run. bs(m): course position of road metre m from the summit; mir(s): the same spot on the other half.
  if (DT.tot) { const f = L / DT.tot, R = DT.road * f, Bl = DT.loopB * f, top = DT.a * f, bot = R - DT.b * f, E = 2 * R + Bl, i0 = Math.round((D.rt == 'up' ? E - bot : top) / T.ds), off = i0 * T.ds; for (const A of [X, Y, Z]) { const b = A.slice(); for (let i = 0; i < N; i++) A[i] = b[(i + i0) % N]; }
    Object.assign(T, { road: R, bs: m => m * f - off, goal: D.rt == 'rt' ? E - top - off : bot - top, half: [-i0, Math.round(R / T.ds) - i0], lots: [[R - off, R + Bl - off], [E - off, L - off]], lines: [top - off, bot - off], mir: (s, by) => { const m = E - 2 * off - s; return m + Math.round((by - m) / L) * L; } }); }
  // a real circuit (DT.loop): road metres run once round, starting wherever the data begins (inside a tunnel, so that nothing beside the road has to be closed up); s = 0 is DT.start
  if (DT.loop) { const f = L / DT.len, i0 = Math.round(DT.start * f / T.ds), off = i0 * T.ds; for (const A of [X, Y, Z]) { const b = A.slice(); for (let i = 0; i < N; i++) A[i] = b[(i + i0) % N]; } Object.assign(T, { road: DT.len, bs: m => m * f - off, lots: [], mir: (s, by) => s + Math.round((by - s) / L) * L }); }
  const TX = new Float32Array(N), TZ = new Float32Array(N), TY = new Float32Array(N), K = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N, dx = X[a] - X[b], dz = Z[a] - Z[b], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; TY[i] = (Y[a] - Y[b]) / l; }
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; K[i] = ((TX[a] - TX[b]) * -TZ[i] + (TZ[a] - TZ[b]) * TX[i]) / (2 * T.ds); }
  blur(K, 5, 2); Object.assign(T, { X, Y, Z, TX, TY, TZ, K, KB: K });
  if (T.lots) { const B = T.KB = K.slice(); for (const [a, b] of T.lots) for (let i = 0; i < N; i++) { let d = i * T.ds - (a + b) / 2; d -= Math.round(d / L) * L; B[i] *= ss((b - a) / 2 - 6, (b - a) / 2 + 26, Math.abs(d)); } } // the car parks are flat
}
const N = T.n, NS = N > 2000 ? 10 : 6;
T.i = s => ((Math.floor(s / T.ds) % N) + N) % N;
T.k = s => T.K[T.i(s)];
T.bank = k => clamp(k * D.bank[0], -D.bank[1], D.bank[1]);
// world position of (distance s, lateral offset o); also fills tangent / right / up
T.at = (s, o, pos, tan, right, up) => { o *= W; const f0 = s / T.ds, a0 = Math.floor(f0), f = f0 - a0, a = ((a0 % N) + N) % N, b = (a + 1) % N, l = (A) => A[a] + (A[b] - A[a]) * f;
  let tx = l(T.TX), tz = l(T.TZ); const m = Math.hypot(tx, tz); tx /= m; tz /= m; const bk = T.bank(l(T.KB)), ty = l(T.TY);
  pos.set(l(T.X) - tz * o, l(T.Y) - o * Math.tan(bk), l(T.Z) + tx * o);
  if (tan) { tan.set(tx, ty, tz).normalize(); right.set(-tz, -Math.tan(bk), tx).normalize(); up.crossVectors(right, tan).normalize(); } return pos; };
// matrix whose +z looks along the road and +x points to the driver's left
const _p = new V3(), _t = new V3(), _r = new V3(), _u = new V3(), _l = new V3();
T.frame = (s, o, dy = 0, yaw = 0, level) => { T.at(s, o, _p, _t, _r, _u); if (level) { _u.set(0, 1, 0); _t.y = 0; _t.normalize(); } _l.crossVectors(_u, _t).normalize(); const m = new THREE.Matrix4().makeBasis(_l, _u, _t).setPosition(_p.x + _u.x * dy, _p.y + _u.y * dy, _p.z + _u.z * dy); if (yaw) m.multiply(G.M(0, 0, 0, 0, yaw)); return m; };
const IX = T.lots && T.lots.length ? Int32Array.from({ length: Math.ceil((T.lots[0][1] - T.lots[1][0] + T.len) / T.ds / NS) }, (_, q) => ((Math.round((T.lots[1][0] - T.len) / T.ds) + q * NS) % N + N) % N) : Int32Array.from({ length: Math.ceil(N / NS) }, (_, q) => q * NS); // one half and both turning places are enough
const GC = 48, GW = Math.ceil(G.SZ / GC), GX = new Array(GW * GW), nearList = (x, z) => { const a = Math.floor((x + G.SZ / 2) / GC), b = Math.floor((z + G.SZ / 2) / GC); if (a < 0 || b < 0 || a >= GW || b >= GW) return IX; const k = b * GW + a; if (GX[k]) return GX[k];
  const cx = (a + .5) * GC - G.SZ / 2, cz = (b + .5) * GC - G.SZ / 2, D = Float32Array.from(IX, i => Math.hypot(T.X[i] - cx, T.Z[i] - cz)); let m = 1e9; for (const v of D) m = Math.min(m, v); return GX[k] = IX.filter((_, q) => D[q] <= m + GC * 1.4143 + 26); }; // 26 m more, so that cut() below finds the second nearest leg in the same list
T.near = (x, z) => { let bi = 0, bd = 1e12; for (const i of nearList(x, z)) { const d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  let c = bi; for (let j = -NS; j <= NS; j++) { const i = (bi + j + N) % N, d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < bd) { bd = d; c = i; } }
  return { i: c, o: (x - T.X[c]) * -T.TZ[c] + (z - T.Z[c]) * T.TX[c], d: Math.sqrt(bd) }; };
const sOf = T.sOf = (x, z) => T.near(x, z).i * T.ds, none = [-1e9, -1e9];
T.bridge = DT.bridge ? [sOf(...DT.bridge[0]), sOf(...DT.bridge[1])] : none;           // cable-stayed bridge over the bay
T.gallery = DT.gallery ? [sOf(...DT.gallery[0]), sOf(...DT.gallery[1])] : none;       // open cliff gallery
T.inR = (s, r, pad = 0) => s > r[0] - pad && s < r[1] + pad;
// crests that unload the springs (centre s, height, half-width) and an arched bridge deck, then slope + vertical curvature
{ const { Y, TY } = T, KV = T.KV = new Float32Array(N), L = T.len, [b0, b1] = T.bridge; for (const [c, a, w] of D.crests || []) for (let i = 0; i < N; i++) { let d = i * T.ds - c; d -= Math.round(d / L) * L; if (Math.abs(d) < w * 4) Y[i] += a * Math.exp(-d * d / (2 * w * w)); }
  // launch ramps: [lip s, [distance from the lip, height] ...]. The road is one unbroken surface; whoever is fast enough leaves it
  T.jumps = (D.jumps || []).map(q => q[0]); if (D.jumps) { const A = new Float32Array(N); for (const [c, q] of D.jumps) for (let i = 0; i < N; i++) { let d = i * T.ds - c; d -= Math.round(d / L) * L; for (let j = 0; j < q.length - 1; j++) if (d >= q[j][0] && d < q[j + 1][0]) A[i] += lerp(q[j][1], q[j + 1][1], (d - q[j][0]) / (q[j + 1][0] - q[j][0])); }
    for (let k = 0; k < 2; k++) { const b = A.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -2; j <= 2; j++) s += b[(i + j + N) % N]; A[i] = s / 5; } } for (let i = 0; i < N; i++) Y[i] += A[i]; }
  for (let i = 0; i < N; i++) { const t = (i * T.ds - b0) / (b1 - b0); if (t > 0 && t < 1) Y[i] += 4.2 * Math.sin(Math.PI * t) ** 2; }
  for (let i = 0; i < N; i++) TY[i] = (Y[(i + 1) % N] - Y[(i - 1 + N) % N]) / (2 * T.ds); for (let i = 0; i < N; i++) { const a = (i + 3) % N, b = (i - 3 + N) % N; KV[i] = (TY[a] - TY[b]) / (6 * T.ds); }
  T.KC = KV; if (T.jumps.length) { T.KC = KV.slice(); for (const j of T.jumps) for (let i = 0; i < N; i++) { let d = i * T.ds - j; d -= Math.round(d / L) * L; if (d > -70 && d < 150) T.KC[i] = 0; } } } // what drivers slow down for: nobody lifts for a ramp

// ---------- what lies on the road ----------
// D.alp: a pass with snow on top, melt water below it and dry road further down, told apart by height. Weather chosen by the player comes on top.
{ const a = D.alp; if (a && D.wx != 'snow') { T.SN = Float32Array.from(T.Y, y => .92 * ss(a[0], a[1], y)); T.WT = Float32Array.from(T.Y, (y, i) => (1 - T.SN[i]) * (D.wx ? 1 : ss(a[2], a[3], y))); } T.sfc = s => { if (!T.SN) return D.wx || ''; const i = T.i(s); return T.SN[i] > .45 ? 'snow' : T.WT[i] > .45 ? 'rain' : ''; };
  // how much slower the course is than a dry one for the drivers in the other cars
  const m = A => A.reduce((p, q) => p + q, 0) / N; T.wk = T.SN ? m(T.SN) * .035 + m(T.WT) * .065 : D.wx == 'rain' ? .065 : D.wx == 'snow' ? .035 : 0;
  // real height above the sea, for the read-out: every 50 m of road, the same on both halves
  if (DT.alt) { const q = DT.alt, A = new Float32Array(N); for (let m = 0; m <= T.road; m += T.ds / 2) { const u = Math.min(m / (DT.altd || 50), q.length - 1.001), k = u | 0, a = lerp(q[k], q[k + 1], u - k), s = T.bs(m); A[T.i(s)] = A[T.i(T.mir(s, 0))] = a; } for (let k = 0, v = q[0]; k < N * 2; k++) { if (A[k % N]) v = A[k % N]; else if (k >= N) A[k % N] = v; } T.alt = s => A[T.i(s)]; } }
// DT.tn: tunnels, DT.br: bridges, DT.gz: the gorge, all given by road metre. rm(s): road metre of a course position, on either half; tun(s): how deep inside a tunnel (negative: metres to the next mouth)
if (D.gorge) { const A = new Float32Array(N).fill(-1), S = Float32Array.from(DT.pts ? { length: N } : [], () => 1), U = T.TU = new Float32Array(N); for (let m = 0; m <= T.road; m += T.ds / 2) { const s = T.bs(m), a = T.i(s), b = T.i(T.mir(s, 0)); A[a] = m; A[b] = m; } for (const [k, [a, b]] of T.lots.entries()) for (let s = a; s <= b; s += T.ds) if (A[T.i(s)] < 0) A[T.i(s)] = k ? 0 : T.road; for (let k = 0, v = 0; k < N * 2; k++) { if (A[k % N] >= 0) v = A[k % N]; else A[k % N] = v; }
  T.rm = s => A[T.i(s)]; T.RM = A; T.inTn = m => { let d = -999; for (const [a, b] of DT.tn) { d = Math.max(d, Math.min(m - a, b - m)); if (DT.loop && b > T.road) d = Math.max(d, Math.min(m + T.road - a, b - m - T.road)); } return d; }; T.brAt = (m, pad = 0) => DT.br.find(([a, b]) => m > a - pad && m < b + pad); for (let i = 0; i < N; i++) U[i] = T.inTn(A[i]); T.tun = s => U[T.i(s)];
  const v = G.i16(DT.gz), n = v.length / 5, K = [.1, .1, .1, .01, .1]; T.gz = (m, k) => { const f = clamp(m / DT.gd, 0, n - 1.001), a = f | 0; return lerp(v[a * 5 + k], v[a * 5 + 5 + k], f - a) * K[k]; }; T.gm0 = DT.sec.find(q => q[0] == D.gorge)[1]; T.secAt = m => { let q = DT.sec[0]; for (const e of DT.sec) if (m > e[1] - 60) q = e; return q; };
  if (T.SN) for (let i = 0; i < N; i++) { const w = 1 - ss(0, 14, U[i]); T.SN[i] *= w; T.WT[i] *= w; } }

if (D.stage) return G.makeSky(D); // the apron behind the menu has a place for every car, but no landscape

// ---------- terrain ----------
const SZ = G.SZ, GN = D.gn || 384, CS = SZ / GN, H = new Float32Array((GN + 1) ** 2);
const island = (x, z) => { const q = T.near(x, z), i = q.i, ry = T.Y[i], s = i * T.ds, ad = q.d, inside = q.o > 0, bk = -clamp(q.o, -10, 10) * Math.tan(T.bank(T.K[i]));
  const n1 = fbm(x * .006 + 9, z * .006 + 4, 5), n2 = fbm(x * .03 + 3, z * .03, 3); let h;
  if (inside) { const r = ss(14, 150, ad), ridge = 1 - Math.abs(fbm(x * .0052 + 40, z * .0052 + 17, 5) * 2 - 1); const base = lerp(ry, 24, ss(10, 110, ad));
    h = base + r * (ridge ** 2.2 * 96 + n1 * 18 - 8) + ss(11, 30, ad) * (n2 * 9 - 2.5 + ss(.45, .7, n1) * 7); }
  else { const shore = 26 + 74 * ss(.36, .66, fbm(x * .0045 + 70, z * .0045 + 30, 3)); const f = ss(9, shore, ad);
    h = lerp(ry, 1.2, f) + ss(12, 30, ad) * (1 - f * .8) * (n2 * 8 - 3); h -= ss(shore * .85, shore + 70, ad) * 17;
    if (h > -3 && h < 3) h = h * .6; }
  const bw = ss(T.bridge[0] - 6, T.bridge[0] + 34, s) * (1 - ss(T.bridge[1] - 34, T.bridge[1] + 6, s)); if (bw > 0) h = lerp(h, -9 + n2 * 3 + (inside ? ss(70, 190, ad) * 60 : 0), bw * ss(0, 1, 1));
  const nb = 1 - ss(10.4, 17, ad); if (nb > 0 && bw < 1) h = lerp(h, Math.min(ry + bk - .75, ry + 9), nb * (1 - bw));
  return h; };
// open country: heights spread smoothly from the road into the land around it
let land = null; if (kind == 'park') { const n = DT.land ? DT.ln : 96, cs = SZ / n, A = DT.land ? Float32Array.from(G.i16(DT.land), v => v / 20) : new Float32Array((n + 1) ** 2); if (!DT.land) for (let j = 0, i = 0; j <= n; j++) for (let k = 0; k <= n; k++, i++) { const x = -SZ / 2 + k * cs, z = -SZ / 2 + j * cs; let a = 0, b = 0; for (let q = 0; q < N; q += 14) { const d = (T.X[q] - x) ** 2 + (T.Z[q] - z) ** 2 + 160, w = 1 / (d * d); a += w * T.Y[q]; b += w; } A[i] = a / b; }
  land = (x, z) => { const fx = clamp((x + SZ / 2) / cs, 0, n - .001), fz = clamp((z + SZ / 2) / cs, 0, n - .001), X = fx | 0, Z = fz | 0, a = fx - X, b = fz - Z, i = Z * (n + 1) + X; return (A[i] * (1 - a) + A[i + 1] * a) * (1 - b) + (A[i + n + 1] * (1 - a) + A[i + n + 2] * a) * b; }; }
const park = (x, z) => { const q = T.near(x, z), d = q.d, ry = T.Y[q.i], bk = -clamp(q.o, -EDGE, EDGE) * Math.tan(T.bank(T.K[q.i])), n = fbm(x * .009 + 5, z * .009 + 8, 4) - .5, far = ss(330, 1000, d); return lerp(ry + bk - .75, land(x, z) + ss(EDGE, 60, d) * n * D.hills + far * (D.rim || 0) * (.6 + n), ss(EDGE - 1, EDGE + 11, d)); };
// a mountainside from the survey, with the road cut into it and level ground where it turns round
T.pads = (T.lots || []).map(([a, b]) => { let x = 0, z = 0, n = 0; for (let s = a + (b - a) * .28; s < a + (b - a) * .72; s += 2) { const i = T.i(s); x += T.X[i]; z += T.Z[i]; n++; } return { x: x / n, z: z / n, y: T.Y[T.i((a + b) / 2)], r: 34 }; });
// level ground given by its outline (car parks beside the road, a rock standing over them): d = metres outside it
T.yards = (D.yards || []).map(({ p: q, dy = 0, b = 8 }) => { const n = q.length, xs = q.map(v => v[0]), zs = q.map(v => v[1]), x0 = Math.min(...xs) - b, x1 = Math.max(...xs) + b, z0 = Math.min(...zs) - b, z1 = Math.max(...zs) + b, y = T.Y[T.near(xs.reduce((a, v) => a + v, 0) / n, zs.reduce((a, v) => a + v, 0) / n).i] + dy;
  return { y, b, hi: dy > 1, d: (x, z) => { if (x < x0 || x > x1 || z < z0 || z > z1) return 1e9; let m = 1e9, c = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, az] = q[i], [bx, bz] = q[j], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); m = Math.min(m, (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2); if (az > z != bz > z && x < dx * (z - az) / dz + ax) c = !c; } return c ? -Math.sqrt(m) : Math.sqrt(m); } }; });
const inLot = i => T.lots.some(([a, b]) => { let d = i * T.ds - (a + b) / 2; d -= Math.round(d / T.len) * T.len; return Math.abs(d) < (b - a) / 2; });
// the survey is coarse: put back the cut bank above the road and the drop below it, fading out half-way to the next leg of a hairpin
const CR = D.hill && Float32Array.from({ length: N }, (_, i) => { const e = (o) => land(T.X[i] - T.TZ[i] * o, T.Z[i] + T.TX[i] * o); return clamp((e(26) - e(-26)) / 52, -.42, .42); }); if (CR) { const b = CR.slice(); for (let i = 0; i < N; i++) { let s = 0; for (let j = -12; j <= 12; j++) s += b[(i + j + N) % N]; CR[i] = s / 25; } }
const cut = (x, z, q) => { if (q.d > 78 || q.d < EDGE + .4) return 0; let e = 1e9; for (const i of nearList(x, z)) { let j = Math.abs(i - q.i); j = Math.min(j, N - j); if (j > 34 && j < N - 34) e = Math.min(e, (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2); } const w = ss(0, 11, (Math.sqrt(e) - q.d) / 2); return Math.sign(q.o) * CR[q.i] * 25 * w * ss(EDGE + .4, EDGE + 7, q.d) * (1 - ss(26, 78, q.d)); };
const hill = D.hill && ((x, z) => { const q = T.near(x, z), d = q.d, ry = T.Y[q.i], bk = -clamp(q.o, -EDGE, EDGE) * Math.tan(T.bank(T.KB[q.i])), n = fbm(x * .016 + 5, z * .016 + 8, 4) - .5, m = fbm(x * .06 + 15, z * .06 + 3, 3) - .5; let h = lerp(ry + bk - (inLot(q.i) ? .04 : .75), land(x, z) + ss(EDGE + 6, 70, d) * n * D.hills + ss(EDGE + 3, 34, d) * m * 3, ss(EDGE - 1, EDGE + 10, d)) + (inLot(q.i) ? 0 : cut(x, z, q)); for (const p of T.pads) { const w = 1 - ss(p.r, p.r + 14, Math.hypot(x - p.x, z - p.z)); if (w > 0) h = lerp(h, p.y - .04, w); }
  for (const p of T.yards) { const e = p.d(x, z); if (e < p.b) h = lerp(h, p.y, (1 - ss(0, p.b, e)) * (p.hi ? ss(9.5, 14, d) : 1)); }
  // a pond: level ground around it, a basin inside; the road and the car parks come first
  for (const p of D.ponds || []) { const l = Math.hypot(x - p.x, z - p.z); if (l > p.r + p.b + 34) continue; const a = Math.atan2(z - p.z, x - p.x), r = p.r * (1 + .13 * Math.sin(2 * a + 1) + .07 * Math.sin(3 * a)), w = (1 - ss(r + p.b, r + p.b + 34, l)) * ss(EDGE + 3, EDGE + 16, d) * Math.min(1, ...T.pads.map(q => ss(q.r + 1, q.r + 15, Math.hypot(x - q.x, z - q.z)))); h = lerp(h, p.y + lerp(-3.2, .55, ss(r - 9, r + 1.5, l)), w); } return h; });
// a marble gorge: the river cuts down through the mountain, the road is a ledge half-way up its wall, and between the open stretches it runs in tunnels
const pass = D.gorge && (() => { const C = 48, nW = Math.ceil(SZ / C), cells = new Map(), RVW = 120; for (const R of DT.riv) for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], x0 = Math.floor((Math.min(a[0], b[0]) - RVW + SZ / 2) / C), x1 = Math.floor((Math.max(a[0], b[0]) + RVW + SZ / 2) / C), z0 = Math.floor((Math.min(a[1], b[1]) - RVW + SZ / 2) / C), z1 = Math.floor((Math.max(a[1], b[1]) + RVW + SZ / 2) / C); for (let z = Math.max(0, z0); z <= Math.min(nW - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(nW - 1, x1); x++) { const k = z * nW + x; (cells.get(k) || cells.set(k, []).get(k)).push([a, b]); } }
  // distance to the water's edge and its level
  if (DT.coast) { // the river is the ocean: signed distance to the waterline (+ on land), worked out on a grid
    const S = DT.shore, m = S.length, Q = 16, B = 8, n = Math.ceil(SZ / Q / B) * B, A = new Float32Array((n + 1) ** 2), NX = S.map((_, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (let J = 0; J < n / B; J++) for (let I = 0; I < n / B; I++) { const cx = (I + .5) * B * Q - SZ / 2, cz = (J + .5) * B * Q - SZ / 2, D2 = S.map(p => Math.hypot(p[0] - cx, p[1] - cz)), md = Math.min(...D2) + B * Q * 1.42 + 20, li = []; for (let i = 0; i < m - 1; i++) if (D2[i] < md || D2[i + 1] < md) li.push(i);
      for (let j = J * B; j <= J * B + B; j++) for (let i = I * B; i <= I * B + B; i++) { const x = i * Q - SZ / 2, z = j * Q - SZ / 2; let bd = 1e18, sg = 1; for (const k of li) { const a = S[k], b = S[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez; if (d < bd) { bd = d; sg = ex * lerp(NX[k][0], NX[k + 1][0], t) + ez * lerp(NX[k][1], NX[k + 1][1], t); } } A[j * (n + 1) + i] = Math.sign(sg) * Math.sqrt(bd); } }
    const get = (x, z) => { const fx = clamp((x + SZ / 2) / Q, 0, n - .001), fz = clamp((z + SZ / 2) / Q, 0, n - .001), X = fx | 0, Z = fz | 0, a = fx - X, b = fz - Z, i = Z * (n + 1) + X; return (A[i] * (1 - a) + A[i + 1] * a) * (1 - b) + (A[i + n + 1] * (1 - a) + A[i + n + 2] * a) * b; }, sg = Math.sign(get(T.X[0], T.Z[0])); T.river = (x, z) => ({ d: get(x, z) * sg, y: 0 }); }
  else T.river = (x, z) => { const L = cells.get(Math.floor((z + SZ / 2) / C) * nW + Math.floor((x + SZ / 2) / C)); let bd = 1e9, by = 0; if (L) for (const [a, b] of L) { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - lerp(a[3], b[3], t); if (d < bd) { bd = d; by = lerp(a[2], b[2], t); } } return { d: bd, y: by }; };
  // steep rock starts a little further out: the coarse ground must not cut into the road, the visible face stands in front of it
  T.gsh = m => 3.0 + 1.8 * ss(1.9, 3.1, T.gz(m, 3)); const shelf = m => { let w = 0; for (const [a, b, k] of D.shelf || []) w = Math.max(w, k * Math.min(ss(a, a + 14, m), 1 - ss(b - 14, b, m))); return w; }; // level ground beside the road where a village stands
  // a wall in steps: sheer faces with ledges where trees hold on
  const climb = (t, st, q, e) => { if (t <= 0) return 0; const h = t * st, f = (h + e) / q, i = Math.floor(f), k = q * (i + ss(.02, .74, f - i)) - e; return Math.max(0, lerp(h, k, .75 * ss(0, 12, h))); };
  return (x, z) => { const q = T.near(x, z), d = q.d, ry = T.Y[q.i], m = T.RM[q.i], U = T.TU[q.i], lot = inLot(q.i), bk = -clamp(q.o, -EDGE, EDGE) * Math.tan(T.bank(T.KB[q.i])), L0 = land(x, z), fk = DT.coast ? ss(1.5, 11, Math.abs(land(x + 14, z) - land(x - 14, z)) + Math.abs(land(x, z + 14) - land(x, z - 14))) : 1, n = (fbm(x * .016 + 5, z * .016 + 8, 4) - .5) * fk, e = (fbm(x * .06 + 15, z * .06 + 3, 3) - .5) * fk, top = L0 + ss(EDGE + 6, 70, d) * n * D.hills + ss(EDGE + 3, 34, d) * e * 3; let h;
    const go = m > T.gm0 - 130, rv = go ? T.river(x, z) : null, st = go ? T.gz(m, 3) || 2 : 0, w = go ? fbm(x * .034 + 60, z * .034 + 9, 3) - .5 : 0, bw = DT.coast ? 11 + 26 * ss(.35, .68, fbm(x * .0036 + 7, z * .0036 + 2, 3)) : 0, B = DT.coast ? (rv.d < 0 ? .1 - .9 * (1 - Math.exp(rv.d / 14)) + rv.d * .014 : rv.d < 420 ? Math.min(rv.d, bw) * .13 + climb(rv.d - bw + w * 8 * ss(0, 14, rv.d - bw) + n * 13 * ss(8, 40, rv.d - bw), Math.max(1.1, st * .86), 22 + 10 * n, 9 + 20 * w) : 1e9) : rv && rv.d < 400 ? rv.y - 2.2 + ss(-3, 1.5, rv.d) * 2.6 + climb(rv.d - 1.5 + w * 9 * ss(2, 14, rv.d) + n * 12 * ss(12, 40, rv.d), st, 24 + 10 * n, 9 + 20 * w) : 1e9;
    if (U > 0) { h = Math.min(top, B); h = Math.max(h, ry + 10.5 + Math.min(U, 34) * .9 - Math.max(0, d - 9.5) * 1.5); }
    else if (go) { const br = !lot && T.brAt(m); if (br) { h = Math.min(top, B); if (D.leafy) { const e = Math.min(m - br[0], br[1] - m), A = ry + climb(d - EDGE - 1.2 - T.gsh(m) + w * 5 * ss(EDGE + 1, EDGE + 12, d) + n * 10 * ss(EDGE + 8, 44, d), st, 27 + 8 * n, 6 + 24 * w); h = Math.min(h, A + 90 * ss(2, 30, e)); } if (d < EDGE + 5) h = Math.min(h, ry - 4.2); } else { const A = ry + climb(d - EDGE - 1.2 - T.gsh(m) - shelf(m) + w * 5 * ss(EDGE + 1, EDGE + 12, d) + n * 10 * ss(EDGE + 8, 44, d), st, 27 + 8 * n, 6 + 24 * w); h = Math.min(top, A, B); const ro = T.gz(m, 0); if (ro * q.o > 0 && Math.abs(q.o) * W < Math.abs(ro) + 2) h = Math.min(h, ry - .7 - ss(EDGE + 1, EDGE + 9, d) * (2.5 + 3 * w)); const nb = 1 - ss(EDGE - .4, EDGE + .9, d); if (nb > 0) h = lerp(h, ry + bk - (lot ? .04 : .75), nb); } }
    else h = lerp(ry + bk - (lot ? .04 : .75), top, ss(EDGE - 1, EDGE + 10, d)) + (lot ? 0 : cut(x, z, q));
    for (const p of T.pads) { const w = 1 - ss(p.r, p.r + 14, Math.hypot(x - p.x, z - p.z)); if (w > 0) h = lerp(h, p.y - .04, w); } return h; }; })();
// red-rock desert: flat sand, mesas with stepped cliffs, walls close to the road (D.slots) and dry ravines under the big jumps (D.ravines)
const canyon = D.desert && (() => { const SL = D.slots || [], RV = (D.ravines || []).map(([s, w, dp]) => { const p = new V3(), t = new V3(), r = new V3(), u = new V3(); T.at(s, 0, p, t, r, u); return { x: p.x, z: p.z, tx: T.TX[T.i(s)], tz: T.TZ[T.i(s)], w, dp, y: T.Y[T.i(s)] }; });
  const step = t => { const n = 4, f = t * n, i = Math.floor(f); return clamp((i + ss(.0, .34, f - i)) / n, 0, 1); };
  return (x, z) => { const q = T.near(x, z), d = q.d, i = q.i, ry = T.Y[i], s = i * T.ds, bk = -clamp(q.o, -EDGE, EDGE) * Math.tan(T.bank(T.K[i])), n = fbm(x * .009 + 5, z * .009 + 8, 4) - .5, m = fbm(x * .0036 + 31, z * .0036 + 12, 4), e = fbm(x * .022 + 3, z * .022 + 7, 3) - .5;
    let h = land(x, z) + ss(EDGE, 70, d) * (n * D.hills + e * 2.4);
    const mk = ss(.535, .60, m + e * .05) * ss(58, 96, d + e * 26); h += step(mk) * (30 + 46 * fbm(x * .002 + 60, z * .002 + 9, 2));
    let sl = 0; for (const [a, b, sd, near, H] of SL) { if (sd && sd != Math.sign(q.o)) continue; const w = ss(a, a + 70, s) * (1 - ss(b - 70, b, s)); if (w > 0) sl = Math.max(sl, w * H * step(ss(near, near + 34, d + e * 15 + n * 10)) * (.8 + .5 * fbm(x * .013 + 80, z * .013 + 2, 2))); } h += sl;
    h += ss(340, 900, d) * (D.rim || 0) * step(ss(.42, .58, m + n * .12));
    for (const r of RV) { const dx = x - r.x, dz = z - r.z, la = dx * -r.tz + dz * r.tx, al = dx * r.tx + dz * r.tz + Math.sin(la * .021) * 16 * ss(20, 80, Math.abs(la)) + e * 22, a = Math.abs(al), w = r.w * (1 + .5 * ss(20, 200, Math.abs(la))), v = 1 - step(ss(w * .42, w * 1.15, a)); if (v > 0) h = lerp(h, Math.min(h, r.y - r.dp), v * (1 - ss(330, 470, Math.abs(la)))); }
    return lerp(ry + bk - .75, h, ss(EDGE - 1, EDGE + 11, d)); }; })();
// harbour or river next to the streets: a mask tells water from land
T.wet = null; if (DT.water) { const n = 1536, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d', { willReadFrequently: true }), q = G.i16(DT.water), u = v => (v / SZ + .5) * n; c.fillStyle = '#f00'; for (let i = 0; i < q.length;) { const m = q[i++]; c.beginPath(); for (let k = 0; k < m; k++, i += 2) c.lineTo(u(q[i] / 10), u(q[i + 1] / 10)); c.fill(); } const d = c.getImageData(0, 0, n, n).data; T.wet = (x, z) => { const X = u(x) | 0, Z = u(z) | 0; return X >= 0 && Z >= 0 && X < n && Z < n && d[(Z * n + X) * 4] > 127; }; }
const city = (x, z) => { const q = T.near(x, z); if (T.wet && q.d > 14.5 && T.wet(x, z)) return DT.lev - 6; return lerp(T.Y[q.i] - .45, field(x, z), ss(11, 19, q.d)); };
const height = canyon || pass || hill || (kind == 'park' ? park : kind == 'city' ? city : island), OUT = SZ / 2 - 68;
// a large survey: full detail within reach of the road, every fourth point beyond it with straight lines between
const BIG = GN > 600, FAR = 150; if (BIG) { const S = 4, m = GN / S, W1 = GN + 1, nd = new Float32Array((m + 1) ** 2); for (let j = 0, q = 0; j <= m; j++) for (let k = 0; k <= m; k++, q++) { const x = -SZ / 2 + k * S * CS, z = -SZ / 2 + j * S * CS; H[j * S * W1 + k * S] = height(x, z); nd[q] = T.near(x, z).d; }
  for (let j = 0; j < m; j++) for (let k = 0; k < m; k++) { const q = j * (m + 1) + k, far = Math.min(nd[q], nd[q + 1], nd[q + m + 1], nd[q + m + 2]) > FAR, o = j * S * W1 + k * S, a = H[o], b = H[o + S], c = H[o + S * W1], d = H[o + S * W1 + S], J = j == m - 1 ? S : S - 1, K = k == m - 1 ? S : S - 1; for (let v = 0; v <= J; v++) for (let u = 0; u <= K; u++) { if (!(u % S) && !(v % S)) continue; const e = u / S, f = v / S; H[o + v * W1 + u] = far ? (a * (1 - e) + b * e) * (1 - f) + (c * (1 - e) + d * e) * f : height(-SZ / 2 + (k * S + u) * CS, -SZ / 2 + (j * S + v) * CS); } } }
else for (let j = 0, i = 0; j <= GN; j++) for (let k = 0; k <= GN; k++, i++) { const x = -SZ / 2 + k * CS, z = -SZ / 2 + j * CS; H[i] = kind == 'island' && (Math.abs(x) > 700 || Math.abs(z) > 690) ? -16 : height(x, z); }
G.hAt = (x, z) => { const fx = clamp((x + SZ / 2) / CS, 0, GN - .001), fz = clamp((z + SZ / 2) / CS, 0, GN - .001), X = fx | 0, Z = fz | 0, a = fx - X, b = fz - Z, i = Z * (GN + 1) + X; return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + GN + 1] * (1 - a) + H[i + GN + 2] * a) * b; };
// height + "sun shadow height" map used by every material
{ const D = new Uint16Array(GN * GN * 4), hf = THREE.DataUtils.toHalfFloat, sx = G.sun.x, sy = G.sun.y, sz = G.sun.z, l = Math.hypot(sx, sz), te = sy / l, HB = G.U.uHB.value, shade = (x, z) => { let m = -999; for (let t = 14; t < 420; t += 9 + t * .02) m = Math.max(m, G.hAt(x + sx / l * t, z + sz / l * t) - t * te); return m; };
  // a large map works this out at every second point and draws straight lines between
  const HG = GN / 2, MS = BIG && new Float32Array(HG * HG).fill(-999); if (BIG && !D.night) for (let j = 0; j < HG; j++) for (let k = 0; k < HG; k++) MS[j * HG + k] = shade(-SZ / 2 + (2 * k + .5) * CS, -SZ / 2 + (2 * j + .5) * CS);
  for (let j = 0, i = 0; j < GN; j++) for (let k = 0; k < GN; k++, i++) { const x = -SZ / 2 + (k + .5) * CS, z = -SZ / 2 + (j + .5) * CS; let m = -999; if (BIG) { const a = j / 2, b = k / 2, J = a | 0, K = b | 0, u = Math.min(K + 1, HG - 1), v = Math.min(J + 1, HG - 1), e = b - K, f = a - J; m = (MS[J * HG + K] * (1 - e) + MS[J * HG + u] * e) * (1 - f) + (MS[v * HG + K] * (1 - e) + MS[v * HG + u] * e) * f; } else if (!D.night) m = shade(x, z);
    D[i * 4] = hf(G.hAt(x, z) - HB); D[i * 4 + 1] = hf(m - HB); D[i * 4 + 3] = hf(1); }
  const t = new THREE.DataTexture(D, GN, GN, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; G.U.uHT.value = G.keep(t); }

// shared ground colouring (terrain + road shoulders)
const GR = D.grass || ['vec3(0.)', 'vec3(0.)', 'vec3(0.)'];
G.GRASSC = `vec3 grassN(vec3 a,vec3 b,vec3 c){${kind == 'island' ? `vec3 g=mix(vec3(.080,.128,.026),vec3(.150,.172,.042),smoothstep(.3,.7,a.r*.6+b.r*.4));g=mix(g,vec3(.205,.180,.066),smoothstep(.55,.78,a.g*.5+b.g*.5)*.75);` : `vec3 g=mix(${GR[0]},${GR[1]},smoothstep(.3,.7,a.r*.6+b.r*.4));g=mix(g,${GR[2]},smoothstep(.52,.76,a.g*.5+b.g*.5)*.7)*.60;`}g=mix(vec3(dot(g,vec3(.3,.6,.1))),g,.80)*(.72+.5*c.g);return g;}
vec3 grassC(vec2 p){return grassN(nz(p/${kind == 'island' ? '210.' : '190.'}),nz(p/${kind == 'island' ? '37.' : '31.'}),nz(p/${kind == 'island' ? '7.3' : '6.1'}));}`;
const NZ = `
vec3 nz(vec2 p){return texture2D(uNoise,p).rgb;}
${G.GRASSC}
float hs(vec2 p){return fract(sin(dot(p,vec2(41.31,17.77)))*4375.85);}
vec3 gNr;                                    // tangent-space normal + roughness of the last ground() call
vec3 des(vec3 c,float k){return mix(vec3(dot(c,vec3(.3,.6,.1))),c,k);}`;
const LT = D.litter || ['vec3(.165,.085,.030)', 'vec3(.255,.150,.045)', 'vec3(.300,.095,.030)']; // what lies between the grass of a wooded hill
const GROUNDS = { island: NZ + `
vec4 ground(vec3 w,vec3 n){vec3 a=ng(w,1./210.),b=ng(w,1./37.),c=ng(w,1./7.3);float up=n.y;vec3 tc,tn;
  float rockA=1.-smoothstep(.70,.84,up+(b.g-.5)*.22);float sand=1.-smoothstep(1.7,3.4,w.y+(b.r-.5)*2.);
  if(rockA>gZ){bool sx=abs(n.x)>abs(n.z);vec2 rk=sx?w.zy:w.xy,ra=(sx?gX.zy:gX.xy),rb=(sx?gY.zy:gY.xy);vec2 k1=vec2(1.,2.2)/46.,k2=vec2(1.,1.7)/11.;vec3 r1=textureGrad(uNoise,rk*k1,ra*k1,rb*k1).rgb,r2=textureGrad(uNoise,rk*k2,ra*k2,rb*k2).rgb;float st=textureLod(uNoise,vec2(w.x*.002+r1.r*.05,w.y/42.+r1.g*.12),1.).g;
    vec3 ro=mix(vec3(.30,.185,.115),vec3(.56,.41,.28),st*.55+r1.r*.45);ro=des(ro,.80)*(.72+.45*r2.g);vec2 ru=rk/7.5;ra/=7.5;rb/=7.5;txG(6,ru,ra,rb,tc,tn);vec3 t2,n2;txG(6,rv2(ru)*.41,rt2(ra)*.41,rt2(rb)*.41,t2,n2);ro*=mix(tc,t2,.45)*1.05;tn.xy+=n2.xy*.8;gNr=tn;return vec4(ro,1.);}
  if(sand>gZ){tx1(13,w,1./2.2,tc,tn);vec3 sa=vec3(.62,.51,.36)*(.82+.3*c.g)*tc;sa=mix(sa,sa*.52,1.-smoothstep(.1,.9,w.y));gNr=tn;return vec4(sa,0.);}
  tx1(4,w,1./2.6,tc,tn);gNr=tn;return vec4(grassN(a,b,c)*tc,0.);}
`,
// mown grass, meadow and gravel traps (uRM.r = gravel, uRM.g = paddock asphalt)
park: NZ + `
vec4 ground(vec3 w,vec3 n){vec3 a=ng(w,1./190.),b=ng(w,1./31.),c=ng(w,1./6.1);vec3 tc,tn;vec2 rm=textureLod(uRM,w.xz/uSZ+.5,0.).rg;float gv=smoothstep(.40,.56,rm.r+(b.g-.5)*.12),ap=smoothstep(.4,.6,rm.g);
  if(gv>gZ){tx1(5,w,1./1.7,tc,tn);float rake=smoothstep(.3,.7,abs(fract((w.x+w.z)*.55)-.5)*2.);gNr=tn;return vec4(des(${D.gravel || 'vec3(0.)'},.8)*(.86+.24*c.g)*tc*(.88+.14*rake),0.);}
  if(ap>gZ){tx1(0,w,1./1.9,tc,tn);gNr=tn;return vec4(vec3(.115,.112,.112)*(.85+.2*b.g+.1*c.g)*tc,0.);}
  vec3 gr=grassN(a,b,c);float so=smoothstep(.56,.70,b.r*.55+a.b*.2+c.g*.35);
  if(so*.8>gZ){tx1(7,w,1./2.9,tc,tn);gNr=tn;return vec4(mix(gr,vec3(.15,.115,.07),.5)*tc,0.);}
  tx1(4,w,1./2.4,tc,tn);gNr=tn;return vec4(gr*tc*1.05,0.);}
`,
// layered red sandstone, blown sand and stony flats
canyon: NZ + `
vec4 ground(vec3 w,vec3 n){vec3 a=ng(w,1./190.),b=ng(w,1./31.),c=ng(w,1./6.1);float up=n.y;vec3 tc,tn;
  float rockA=1.-smoothstep(.74,.88,up+(b.g-.5)*.16);
  if(rockA>gZ){bool sx=abs(n.x)*mix(.62,1.62,fract(gZ*7.31))>abs(n.z);vec2 rk=sx?w.zy:w.xy,ra=(sx?gX.zy:gX.xy),rb=(sx?gY.zy:gY.xy);vec2 k1=vec2(1.,2.2)/46.,k2=vec2(1.,1.7)/11.,k3=vec2(1./9.,1./95.);vec3 r1=textureGrad(uNoise,rk*k1,ra*k1,rb*k1).rgb,r2=textureGrad(uNoise,rk*k2,ra*k2,rb*k2).rgb,r3=textureGrad(uNoise,rk*k3,ra*k3,rb*k3).rgb;
    float y=w.y+(a.r-.5)*14.+(b.g-.5)*4.,s1=textureLod(uNoise,vec2(.17,y/64.),3.).g,s2=textureLod(uNoise,vec2(.61,y/38.),4.5).r;
    vec3 ro=mix(vec3(.270,.092,.045),vec3(.510,.225,.105),smoothstep(.28,.70,s1*.65+r1.r*.35));ro=mix(ro,vec3(.60,.40,.25),smoothstep(.60,.74,s2)*.55);ro*=mix(1.,.62,smoothstep(.60,.80,1.-s2));
    ro*=1.-.42*smoothstep(.50,.72,r3.g)*smoothstep(.75,.35,up);ro*=.74+.50*r2.g;
    vec2 ru=rk/8.5;ra/=8.5;rb/=8.5;txG(6,ru,ra,rb,tc,tn);vec3 t2,n2;txG(6,rv2(ru)*.37,rt2(ra)*.37,rt2(rb)*.37,t2,n2);ro*=mix(tc,t2,.5)*1.08;tn.xy+=n2.xy*.9;gNr=tn;
    return vec4(ro,1.);}
  float st=smoothstep(.50,.66,b.r*.5+a.b*.3+c.g*.3);vec3 bs=mix(vec3(.520,.285,.150),vec3(.400,.190,.095),smoothstep(.35,.65,a.r*.6+b.g*.4))*(.80+.36*c.g);
  if(st*.9>gZ){tx1(7,w,1./3.1,tc,tn);gNr=tn;return vec4(bs*vec3(.74,.72,.70)*tc,0.);}
  tx1(13,w,1./2.3,tc,tn);gNr=tn;return vec4(bs*tc,0.);}
`,
// woodland floor: fallen leaves over earth and moss, bare rock and soil where it is too steep, tarmac car parks (uRM.g)
hill: NZ + (D.gorge ? `
float gVeg=0.;
// grey and white marble in folded bands, washed by rain, rusty where water seeps out, green on the ledges
vec3 marble(vec3 w,vec2 rk,vec2 ra,vec2 rb,vec3 a,vec3 r2,float up){vec2 k1=vec2(1./64.,1./47.),k3=vec2(1./6.5,1./96.),k4=vec2(1./23.,1./150.);vec3 r1=textureGrad(uNoise,rk*k1,ra*k1,rb*k1).rgb,r3=textureGrad(uNoise,rk*k3,ra*k3,rb*k3).rgb,r4=textureGrad(uNoise,rk*k4,ra*k4,rb*k4).rgb;
  float y=w.y+(a.r-.5)*46.+(r1.r-.5)*34.+rk.x*.30+(r2.r-.5)*3.,s1=textureLod(uNoise,vec2(.17,y/58.),2.).g,s2=textureLod(uNoise,vec2(.61,y/17.),2.).r,s3=textureLod(uNoise,vec2(.33,y/6.2),1.).b;
  vec3 m=mix(vec3(.150,.154,.158),vec3(.420,.412,.395),smoothstep(.34,.66,s1*.55+s2*.30+s3*.15));m=mix(m,vec3(.60,.59,.56),smoothstep(.60,.73,s2*.7+s3*.3)*.7);m*=.70+.55*r2.g;
  float st=smoothstep(.52,.74,r3.g)*smoothstep(.62,.30,up);m=mix(m,vec3(.090,.084,.074),st*.62);m=mix(m,m*vec3(1.22,.86,.52),smoothstep(.55,.72,r4.r)*.75);m=mix(m,vec3(.085,.105,.045)*(.6+.8*r2.b),smoothstep(.16,.42,up+(r2.g-.5)*.5)*.75);return m;}` : '') + `
vec4 ground(vec3 w,vec3 n){vec3 a=ng(w,1./190.),b=ng(w,1./31.),c=ng(w,1./6.1);float up=n.y;vec3 tc,tn;float ap=smoothstep(.4,.6,textureLod(uRM,w.xz/uSZ+.5,0.).g);
  if(ap>gZ){tx1(0,w,1./1.9,tc,tn);vec3 mc=txC(1,w.xz/11.);gNr=tn;return vec4(vec3(.092,.091,.092)*(.80+.4*b.g)*tc*mix(vec3(1.),mc,.7)*(1.-.30*smoothstep(.55,.72,c.g*.5+b.r*.5)),0.);}
  ${DT.coast ? `if(up>.62&&w.y<3.9+(b.r-.5)*3.+(c.g-.5)*1.4){tx1(5,w,1./2.6,tc,tn);gNr=tn;vec3 sb=mix(vec3(.165,.168,.165),vec3(.265,.262,.250),smoothstep(.3,.7,b.g*.6+c.r*.4))*tc;return vec4(sb*mix(.42,1.,smoothstep(.15,1.1,w.y+(b.b-.5)*.8)),0.);}` : ''}
  ${D.gorge ? `float rv=textureLod(uRM,w.xz/uSZ+.5,0.).r;rv=max(rv,.72*smoothstep(240.,440.,length(w-cameraPosition))*smoothstep(.82,.70,up));if(rv>.38){ // leaves close over the marble, thinner where the wall says so
    bool fl=up>mix(.62,.80,gZ),lx=abs(n.x)*mix(.62,1.62,fract(gZ*7.31))>abs(n.z);vec2 rk=fl?w.xz:lx?w.zy:w.xy,ra=fl?gX.xz:lx?gX.zy:gX.xy,rb=fl?gY.xz:lx?gY.zy:gY.xy;
    vec3 q1=textureGrad(uNoise,rk/97.,ra/97.,rb/97.).rgb,q2=textureGrad(uNoise,rk/13.,ra/13.,rb/13.).rgb,q3=textureGrad(uNoise,rk/3.3,ra/3.3,rb/3.3).rgb;float vv=gVeg>0.?gVeg:mix(.88,.36,smoothstep(.80,.95,rv)),nv=clamp((q1.g*.64+q2.r*.25+q3.g*.11-.5)*2.7+.5,0.,1.);${DT.coast ? 'vv-=.42*smoothstep(.78,.56,up)*smoothstep(150.,60.,w.y)+.75*smoothstep(30.,7.,w.y+(q1.r-.5)*26.)*smoothstep(.84,.62,up);' : ''}
    if(smoothstep(-.015,.035,vv+up*.24+smoothstep(.45,.72,up)*.7-nv)*smoothstep(.38,.60,rv)>gZ){float cl=smoothstep(46.,10.,length(w-cameraPosition)),k5=.5;if(cl>.01){vec3 q4=textureGrad(uNoise,rk/.83,ra/.83,rb/.83).rgb;k5=mix(.5,q4.r,cl);q3.rg=mix(q3.rg,q3.rg*.5+q4.gb*.5,cl);}vec3 lf=mix(vec3(.020,.036,.009),vec3(.098,.140,.031),smoothstep(.30,.68,q2.b*.40+q3.r*.44+k5*.16));lf*=mix(1.,.55+.9*smoothstep(.34,.60,k5),cl);${D.leafy ? `{float L=length(w-cameraPosition),g=smoothstep(34.,95.,L)*smoothstep(1100.,420.,L)*smoothstep(.40,.62,up);if(g>.01){vec2 q=(w.xz+(q2.rg-.5)*6.)/7.4;q.x+=.5*mod(floor(q.y),2.);float h=fract(sin(dot(floor(q),vec2(12.989,78.233)))*43758.545);vec2 e=fract(q)-.5+vec2(h,fract(h*91.7))*.56-.28;float cr=1.-smoothstep(.10,.62,length(e-uSun.xz*.15));lf*=mix(1.,(.34+1.18*cr)*mix(.68,1.40,fract(h*37.3)),g);}lf*=mix(1.,.62+.76*a.g,smoothstep(60.,400.,L));}` : ''}gNr=vec3((q3.rg-.5)*2.4+(q2.gb-.5)*1.4,1.);return vec4(lf*mix(.74,1.28,q1.b),1.);}}` : ''}
  float rockA=1.-smoothstep(.66,.80,up+(b.g-.5)*.22);
  if(rockA>gZ){bool sx=abs(n.x)*mix(.62,1.62,fract(gZ*7.31))>abs(n.z);vec2 rk=sx?w.zy:w.xy,ra=(sx?gX.zy:gX.xy),rb=(sx?gY.zy:gY.xy);vec2 k2=vec2(1.,1.7)/11.;vec3 r2=textureGrad(uNoise,rk*k2,ra*k2,rb*k2).rgb;
    vec3 ro=mix(vec3(.115,.082,.056),vec3(.235,.205,.172),smoothstep(.35,.68,r2.r*.6+b.b*.4))*(.70+.55*r2.g);${D.gorge ? `ro=mix(ro,marble(w,rk,ra,rb,a,r2,up),smoothstep(.35,.65,textureLod(uRM,w.xz/uSZ+.5,0.).r));` : ''}vec2 ru=rk/6.;ra/=6.;rb/=6.;txG(6,ru,ra,rb,tc,tn);gNr=tn;return vec4(ro*tc*1.1,1.);}
  vec3 le=mix(${LT[0]},${LT[1]},smoothstep(.30,.70,b.r*.5+c.g*.5));le=mix(le,${LT[2]},smoothstep(.58,.76,a.g*.5+c.r*.5)*.7);
  vec3 gr=grassN(a,b,c);${D.mead ? `float md=1.-smoothstep(${(D.mead - 12).toFixed(1)},${(D.mead + 26).toFixed(1)},w.y+(a.r-.5)*40.);` : ''}float g0=smoothstep(.44,.60,b.b*.5+a.r*.2+c.b*.3${D.mead ? '+md*.36' : ''});${D.mead ? 'gr=mix(gr,mix(' + (D.meadC || ['vec3(.105,.190,.030)', 'vec3(.200,.270,.052)']) + ',smoothstep(.3,.7,b.r*.6+a.b*.4))*(.80+.4*c.g),md);' : ''}vec3 co=mix(le*(.62+.60*c.b),gr,g0*${D.mead ? 'mix(.75,.97,md)' : '.75'});
  if(g0>gZ)tx1(4,w,1./2.4,tc,tn);else tx1(7,w,1./2.1,tc,tn);gNr=tn;return vec4(des(co,.92)*tc,0.);}
`,
// pavement tiles, the real side streets (uRM.r), lawns (uRM.g) and arcades
city: NZ + `
vec4 ground(vec3 w,vec3 n){vec3 b=ng(w,1./23.),c=ng(w,1./3.1),tc,tn;vec2 rm=textureLod(uRM,w.xz/uSZ+.5,0.).rg;float st=smoothstep(.35,.65,rm.r),pk=smoothstep(.35,.65,rm.g);
  if(st>gZ){tx1(0,w,1./1.9,tc,tn);vec3 mc=textureGrad(uTA,vec3(w.xz/13.,uLi[1]),gX.xz/13.,gY.xz/13.).rgb;vec3 as1=${D.night ? 'vec3(.080,.080,.086)' : 'vec3(.130,.129,.128)'}*(.85+.3*b.g)*tc*mix(vec3(1.),4.*mc*mc,.7);as1*=1.-.35*smoothstep(.55,.72,c.g*.5+b.g*.5);gNr=tn;return vec4(as1,1.);}
  if(pk>gZ){tx1(4,w,1./2.4,tc,tn);gNr=tn;return vec4(des(mix(vec3(.10,.17,.035),vec3(.20,.25,.06),b.r),.72)*(.75+.4*c.g)*tc,0.);}
  float far=smoothstep(60.,22.,length(w-cameraPosition));txG(3,w.xz/2.3,gX.xz/2.3,gY.xz/2.3,tc,tn);
  vec3 pv=mix(${D.night ? 'vec3(.27,.255,.24),vec3(.30,.215,.175)' : 'vec3(.35,.34,.325),vec3(.38,.315,.27)'},smoothstep(.42,.60,ng(w,1./150.).r))*(.80+.32*b.g)*tc;
  float sl=hs(floor(w.xz/1.84));pv*=.90+.20*sl;pv=mix(pv,vec3(dot(pv,vec3(.33)))*(sl<.05?1.18:.74),step(sl,.10)*far);pv*=1.-.42*smoothstep(.56,.76,ng(w,1./5.3).g*.55+c.g*.45);
  vec2 gq=w.xz/.9;float gu=hs(floor(gq)+3.);pv*=1.-.45*(1.-smoothstep(.03,.05,length(fract(gq)-vec2(.2+.6*gu,.2+.6*hs(floor(gq))))))*step(gu,.35)*far;gNr=tn;return vec4(pv,0.);}
` }, GROUND = GROUNDS[D.desert ? 'canyon' : D.hill ? 'hill' : kind], rocky = kind == 'island' || D.desert || D.hill;
const NG = [];
{ const n = kind == 'city' ? (G.low ? 1024 : 2048) : BIG ? 1536 : 1024, u = v => (v / SZ + .5) * n; if (kind != 'island') G.U.uRM.value = G.keep(G.tex(n, n, c => { c.fillStyle = '#000'; c.fillRect(0, 0, n, n); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#f00';
    if (kind == 'city') { if (DT.park) { const q = G.i16(DT.park); c.fillStyle = '#0f0'; for (let i = 0; i < q.length;) { const m = q[i++]; c.beginPath(); for (let k = 0; k < m; k++, i += 2) c.lineTo(u(q[i] / 10), u(q[i + 1] / 10)); c.fill(); } } for (const [a, b, d, e, col] of D.yard || []) { c.fillStyle = col || '#f00'; c.fillRect(u(a), u(d), (b - a) / SZ * n, (e - d) / SZ * n); } const q = G.i16(DT.st); for (let i = 0; i < q.length;) { const w = q[i++] / 10, m = q[i++]; c.lineWidth = Math.max(1, w * 2 / SZ * n); c.beginPath(); for (let k = 0; k < m; k++, i += 2) c.lineTo(u(q[i] / 10), u(q[i + 1] / 10)); c.stroke(); } }
    else { c.fillStyle = '#f00'; const p = new V3(); if (D.gorge) { if (D.leafy) { c.fillStyle = '#b80000'; c.fillRect(0, 0, n, n); } c.lineWidth = 640 / SZ * n; for (const [a, b, q] of [[T.gm0 - 60, T.road, '#c60000'], ...(D.bare || []).map(([a, b]) => [a, b, '#ff0000'])]) { c.strokeStyle = q; c.beginPath(); for (let m = a; m <= b; m += 20) { T.at(T.bs(m), 0, p); c.lineTo(u(p.x), u(p.z)); } c.stroke(); } for (const [w, L] of DT.open || []) { c.strokeStyle = '#000'; c.lineWidth = w / SZ * n; c.beginPath(); for (const [x, z] of L) c.lineTo(u(x), u(z)); c.stroke(); } c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#00f'; c.lineCap = 'butt'; c.lineWidth = 30 / SZ * n; for (const [a, b] of DT.tn) { c.beginPath(); for (let m = a; m < b + 4; m += 4) { T.at(T.bs(Math.min(m, b)), 0, p); c.lineTo(u(p.x), u(p.z)); } c.stroke(); } c.globalCompositeOperation = 'source-over'; c.lineCap = 'round'; c.strokeStyle = '#f00'; } if (T.lots) { c.fillStyle = c.strokeStyle = '#0f0'; c.lineWidth = 17 / SZ * n; T.lots.forEach(([a, b], k) => { c.beginPath(); for (let s = a; s <= b; s += 2) { T.at(s, 0, p); c.lineTo(u(p.x), u(p.z)); } c.fill(); c.stroke(); const q = T.pads[k]; c.beginPath(); c.arc(u(q.x), u(q.z), (q.r - 2) / SZ * n, 0, 7); c.fill(); }); c.fillStyle = '#f00'; } for (const [a, b, sd, o0, o1] of [D.pit, D.pav].filter(q => q)) { c.fillStyle = '#0f0'; for (let s = a; s < b; s += 2) for (let o = o0; o < o1; o += 1.5) { T.at(((s % T.len) + T.len) % T.len, sd * o, p); c.beginPath(); c.arc(u(p.x), u(p.z), 1.9 / SZ * n, 0, 7); c.fill(); } c.fillStyle = '#f00'; } for (let i = 0; i < N; i += 2) { const k = T.K[i]; if (Math.abs(k) < .010) continue; for (let b = -4; b <= 26; b += 6) { const s = (i + b) * T.ds, sd = k > 0 ? -1 : 1; NG[T.i(s)] = sd; for (let o = 13.5; o < LIM + 1; o += 2.2) { T.at(s, sd * o, p); if (T.near(p.x, p.z).d < 12.4) continue; c.beginPath(); c.arc(u(p.x), u(p.z), 2.1 / SZ * n, 0, 7); c.fill(); } } } } }, { colorSpace: THREE.NoColorSpace, minFilter: THREE.LinearFilter, generateMipmaps: false, flipY: false })); }
T.gravel = NG;
// matt and without surface relief at the lowest quality: the road and the ground fill most of the picture
const rough = (p, fn) => G.lite ? G.lambert({}, { fn }) : G.mat(new THREE.MeshStandardMaterial(p), fn);
const tMat = rough({ roughness: .96, metalness: 0, envMapIntensity: 1 }, s => {
  if (D.gorge) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aV;varying float vV;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvV=aV;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vV;'); }
  s.fragmentShader = '#define NOUG\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gNr.z*.6+.42,.4,1.);');
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + GROUND + 'float gRock;')
    .replace('#include <map_fragment>', 'vec3 gW=vFogW+cameraPosition;vec3 gN=inverseTransformDirection(normalize(vNormal),viewMatrix);gI(gW);' + (D.gorge ? 'gVeg=vV;' : '') + 'vec4 gc=ground(gW,gN);diffuseColor.rgb=gc.rgb;gRock=' + (rocky ? 'gc.a' : '0.') + ';')
    .replace('#include <normal_fragment_maps>', `{float far=1.-smoothstep(90.,260.,length(vFogW));vec3 ta=vec3(1.,0.,0.),tb=vec3(0.,0.,1.);if(gRock>.01){ta=mix(ta,abs(gN.x)>abs(gN.z)?vec3(0.,0.,1.):vec3(1.,0.,0.),gRock);tb=mix(tb,vec3(0.,1.,0.),gRock);}
      vec3 wn=normalize(gN+(ta*gNr.x+tb*gNr.y)*mix(${kind == 'city' ? '.8' : '1.1'},1.5,gRock)*far);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`); });
const HOLE = new Set(); if (D.gorge) { T.mouths = []; const p = new V3(), t = new V3(), r = new V3(), u = new V3(); for (const [a, b] of DT.tn) for (const [m, e] of [[a, 1], [b, -1]]) { const s = T.bs(m); T.at(s, 0, p, t, r, u); T.mouths.push({ m, e, s }); const tx = t.x * e, tz = t.z * e, X0 = Math.round((p.x + SZ / 2) / CS), Z0 = Math.round((p.z + SZ / 2) / CS); for (let j = -5; j <= 5; j++) for (let k = -5; k <= 5; k++) { const x = (X0 + k + .5) * CS - SZ / 2 - p.x, z = (Z0 + j + .5) * CS - SZ / 2 - p.z, al = x * tx + z * tz, la = Math.abs(x * -tz + z * tx); if (al > -5.4 && al < 9 && la < LIM * W + 2.9) HOLE.add((Z0 + j) * GN + X0 + k); } } }
tMat.defines = { ...tMat.defines, NOGAP: '' }; T.groundM = tMat; { const B = 48; G.tiles = []; for (let cj = 0; cj < GN / B; cj++) for (let ci = 0; ci < GN / B; ci++) { const pos = [], nor = [], idx = []; let mx = -99;
    for (let j = 0; j <= B; j++) for (let k = 0; k <= B; k++) { const X = ci * B + k, Z = cj * B + j, i = Z * (GN + 1) + X, h = H[i]; mx = Math.max(mx, h); pos.push(-SZ / 2 + X * CS, h, -SZ / 2 + Z * CS);
      const a = H[Z * (GN + 1) + Math.max(X - 1, 0)], b = H[Z * (GN + 1) + Math.min(X + 1, GN)], c = H[Math.max(Z - 1, 0) * (GN + 1) + X], d = H[Math.min(Z + 1, GN) * (GN + 1) + X], n = new V3(a - b, 2 * CS, c - d).normalize(); nor.push(n.x, n.y, n.z);
    }
    if (mx < (D.hill && !DT.coast ? -170 : -8)) continue;
    const away = BIG && T.near(-SZ / 2 + (ci + .5) * B * CS, -SZ / 2 + (cj + .5) * B * CS).d > 420; // no car and no camera ever comes close to this one: the coarse tile will do
    if (!away) for (let j = 0; j < B; j++) for (let k = 0; k < B; k++) { if (HOLE.size && HOLE.has((cj * B + j) * GN + ci * B + k)) continue; const o = j * (B + 1) + k; idx.push(o, o + B + 1, o + 1, o + 1, o + B + 1, o + B + 2); }
    // the same tile with a sixteenth of the triangles for when it is far off: it sits on the lowest point nearby, so it can never rise above the road, and has a hem against gaps
    const st = 4, C = B / st, p2 = [], n2 = [], i2 = [], low = (x, z) => { let h = 1e9; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) h = Math.min(h, H[clamp(cj * B + z + j, 0, GN) * (GN + 1) + clamp(ci * B + x + k, 0, GN)]); return h; };
    const put = (x, z, dy) => { const p = (z * (B + 1) + x) * 3; p2.push(pos[p], low(x, z) - dy, pos[p + 2]); n2.push(nor[p], nor[p + 1], nor[p + 2]); return p2.length / 3 - 1; };
    for (let j = 0; j <= C; j++) for (let k = 0; k <= C; k++) { put(k * st, j * st, 0); if (j < C && k < C) { const o = j * (C + 1) + k; i2.push(o, o + C + 1, o + 1, o + 1, o + C + 1, o + C + 2); } }
    for (const [x0, z0, dx, dz] of [[0, 0, 0, 1], [C, C, 0, -1], [C, 0, -1, 0], [0, C, 1, 0]]) for (let q = 0, pv = -1; q <= C; q++) { const x = x0 + dx * q, z = z0 + dz * q, t = z * (C + 1) + x, d = put(x * st, z * st, 6); if (pv >= 0) i2.push(t - dz * (C + 1) - dx, pv, t, t, pv, d); pv = d; }
    const add = (g) => { const m = new THREE.Mesh(g, tMat); m.receiveShadow = true; m.renderOrder = 4; g.computeBoundingSphere(); G.world.add(m); return m; }, a = !away && add(G.geo({ position: [pos, 3], normal: [nor, 3] }, idx)), f = add(G.geo({ position: [p2, 3], normal: [n2, 3] }, i2)); if (a) { f.visible = false; G.tiles.push([a, f, a.geometry.boundingSphere]); } } }

// ---------- road ----------
const wide = kind != 'island', EN = EDGE / W, e1 = wide ? EN - 1.6 : 0, gt = D.gut ? -.07 : .07, OFF = [-EN, ...(wide ? [-e1] : []), -8.9, -8.55, -8.1, -7.5, -2.6, 2.6, 7.5, 8.1, 8.55, 8.9, ...(wide ? [e1] : []), EN], ey = kind == 'island' ? -1.15 : kind == 'city' ? -.02 : -.55, DY = [ey, ...(wide ? [-.02] : []), -.02, .0, gt, 0, 0, 0, 0, gt, 0, -.02, ...(wide ? [-.02] : []), ey], J0 = wide ? 4 : 3, RD = D.road, wet = RD.wet;
const rMat = rough({ roughness: .8, metalness: 0, envMapIntensity: 1.2 }, s => {
  s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.a=1.-rRfl*exp(-length(vFogW)*uFog);');
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aR;varying vec4 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vR;').replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + GROUND + 'float rRough,rWet,rPv,rSn,rRfl,sG;vec3 gW,gN;')
    .replace('#include <map_fragment>', `gW=vFogW+cameraPosition;gN=inverseTransformDirection(normalize(vNormal),viewMatrix);
      sG=snowAt(gW,20.);float o=vR.x,sd=vR.y,ao=abs(o),aa=fwidth(o)*.75+.002,as=fwidth(sd)*.75+.002;vec3 a=nz(gW.xz/61.),b=nz(gW.xz/9.),c=LT(b.brg,nz(gW.xz/1.7));
            vec2 ru=vec2(o,sd);vec3 d0,n0;gI(gW);tx1(0,gW,1./1.55,d0,n0);vec3 mc=LT(vec3(1.),txC(1,ru/${kind == 'city' ? '9.' : '13.'}));float grime=LT(.5,nz(vec2(o*.16,sd*.006)).g);vec3 as1=${kind == 'city' && !D.night ? 'vec3(.122,.120,.117)' : kind == 'park' ? 'vec3(.088,.087,.088)' : 'vec3(.078,.077,.079)'}*(.78+.44*b.g)*(.84+.32*grime)*mix(vec3(1.),d0,.85)*mix(vec3(1.),mc,.75);
      float line=exp(-pow((ao-2.1)/1.1,2.)),stk=nz(vec2(o*.55,sd*.0035)).g;as1*=1.-(.16+.34*smoothstep(.42,.62,stk))*line*(.6+.6*b.r);                       // rubbered-in lines
      float seam=smoothstep(.05,.0,abs(b.b-.02))*smoothstep(.55,.7,a.g);as1*=1.-.12*seam;
      float mhM=0.,gut=0.;${kind == 'city' && !G.lite ? `{float ns=1.-smoothstep(.12,.55,as);vec2 pc=vec2((o+8.)/3.7,sd/23.),pi=floor(pc),pf=fract(pc);float h1=hs(pi),h3=hs(pi+17.3),h4=hs(pi+41.7);
        vec2 p0=vec2(.05+.35*h1,.05+.4*h3),p1=min(p0+vec2(.22+.45*h3,.10+.42*h4),vec2(.97)),pw=vec2(aa/3.7,as/23.)+.002;vec2 e0=smoothstep(p0-pw,p0+pw,pf)*(1.-smoothstep(p1-pw,p1+pw,pf));float pa=e0.x*e0.y*step(h4,.52)*step(ao,7.2);
        vec2 ed=min(pf-p0,p1-pf)*vec2(3.7,23.);float rim=pa*(1.-smoothstep(.03,.07+as*.5,min(ed.x,ed.y)));as1=mix(as1,as1*(h1<.62?vec3(.50,.50,.52):vec3(1.34,1.32,1.27))*(.92+.16*c.g),pa*.85);as1*=1.-.55*rim;
        vec2 wp=gW.xz+(b.rg-.5)*1.6;float ck1=1.-smoothstep(.016,.070,nz(wp/8.).b),ck2=1.-smoothstep(.012,.045,nz(wp/21.).b);float cm=smoothstep(.49,.60,nz(gW.xz/43.).g*.7+b.r*.3);as1*=1.-(.70*ck1*cm+.60*ck2*smoothstep(.36,.52,a.b*.4+b.g*.6))*ns*(1.-pa*.8);
        vec2 mc2=vec2((o+7.)/4.7,sd/31.),mi=floor(mc2);float m1=hs(mi+5.1),m2=hs(mi+71.);vec2 md=(fract(mc2)-vec2(.25+.5*m1,.15+.7*m2))*vec2(4.7,31.);float mr=length(md),mo=step(m2,.62)*step(ao,6.9);float sq=(1.-smoothstep(.62,.66+as,max(abs(md.x),abs(md.y))))*mo;as1=mix(as1,as1*.66,sq*step(m1,.6)*.8);
        mhM=(1.-smoothstep(.36,.385+as,mr))*mo;float pt=step(.5,fract((md.x+md.y)*7.))*step(.5,fract((md.x-md.y)*7.));vec3 iron=vec3(.105,.098,.090)*(.72+.5*mix(.25,pt,ns))*(.8+.4*c.g);as1=mix(as1,iron,mhM);as1*=1.-.62*mo*(1.-smoothstep(.02,.045+as,abs(mr-.375)));
        float oil=exp(-pow((ao-4.75)/.62,2.))+exp(-pow((ao-.9)/.5,2.))*.5;as1*=1.-.30*oil*smoothstep(.50,.72,c.g*.5+nz(vec2(o*.3,sd*.021)).g*.6);
        gut=(1.-smoothstep(.15,.95,abs(ao-7.55)))*(.35+.65*smoothstep(.35,.7,nz(vec2(ao*.12,sd*.045)).g));as1=mix(as1,vec3(.066,.060,.052)*(.8+.5*c.g),gut*.50);}` : ''}
      rWet=smoothstep(${wet[0]},${wet[1]},a.r*.75+b.r*.33+.06*smoothstep(4.,7.,ao))*(1.-smoothstep(7.3,7.6,ao))*${wet[2]}${D.alp ? '*meltAt(gW)*(1.-.85*sG)' : ''};${D.alp ? 'as1*=mix(1.,.66,meltAt(gW)*(1.-.5*sG));' : ''}
      rRough=mix(clamp(n0.z*.55+.36-.16*line,.42,1.),.05+.05*b.g,rWet);gNr=n0;as1*=mix(1.,.42,rWet);
      float wear=${kind == 'city' ? 'mix(.30,1.,smoothstep(.27,.52,c.g*.5+b.g*.5))*(1.-.38*line*smoothstep(.40,.62,stk))*(1.-.35*gut)*(1.-mhM)' : 'smoothstep(.18,.42,c.g*.55+b.g*.45)'};
      float ln=(1.-smoothstep(.09,.09+aa,abs(ao-7.1)));${RD.lanes}
      vec3 col=mix(as1,${RD.edge ? RD.edge(T) : 'vec3(.80,.78,.73)'},ln*wear);rRough=mix(rRough,min(rRough,.55),ln);
      float ck=mod(floor((o+30.)/.94)+floor(sd/.94),2.);float st=${T.lines ? `max(step(abs(sd-(${(T.lines[0] + (D.rt == 'up' ? 0 : 2.88)).toFixed(2)})),1.88),step(abs(sd-(${(T.lines[1] - (D.rt == 'up' ? 2.88 : 0)).toFixed(2)})),1.88))` : 'step(1.,sd)*step(sd,4.76)'}*step(ao,7.);col=mix(col,mix(vec3(.03),vec3(.85),ck),st*(.8+.2*wear));
      float kb=smoothstep(7.5-aa,7.5+aa,ao)*(1.-smoothstep(8.55-aa,8.55+aa,ao));float kz=smoothstep(.0045,.0058,abs(vR.z));
      float kp=smoothstep(.5-as*.5,.5+as*.5,abs(fract(sd/4.)-.5)*2.);${RD.tw ? 'vec3 kc=vec3(0.);kz=0.;' : RD.kerb}kc*=.72+.35*b.g;
      vec2 kx=dFdx(ru)/2.1,ky=dFdy(ru)/2.1;vec3 cg=vec3(.30,.285,.265)*(.75+.4*b.g);if(kb>0.){vec3 q=textureGrad(uTA,vec3(ru/2.1,uLi[2]),kx,ky).rgb;cg*=4.*q*q;}${RD.tw ? `{float yk=step(.62,fract(sin(floor(sd/73.)*12.9898)*43758.5453));vec3 pn=mix(vec3(.62,.05,.035),vec3(.80,.55,.05),yk);cg=mix(as1*1.12,vec3(.44,.43,.41)*(.7+.5*b.g),smoothstep(8.18-aa,8.18+aa,ao));cg=mix(cg,pn,(1.-smoothstep(.07,.07+aa,abs(ao-7.72)))*wear*.92);}` : ''}col=mix(col,mix(cg,kc,kz),kb);rRough=mix(rRough,.55,kb);
      gNr.xy*=1.-kb*.7;float od=smoothstep(8.55-aa,8.55+aa,ao);if(od>.001){vec3 rNr=gNr;vec4 g=ground(gW,vec3(0.,1.,0.));gNr=mix(rNr,gNr,od);vec3 dirt=${kind == 'city' ? 'g.rgb*step(8.9,ao)+vec3(.30,.29,.28)*(.7+.5*b.g)*step(ao,8.9)' : 'mix(' + RD.dirt + '*(.6+.8*c.g),g.rgb,smoothstep(8.9,9.9,ao+(b.g-.5)*1.4))'};col=mix(col,dirt,od);rRough=mix(rRough,${kind == 'city' ? '.62' : '.95'},od);}rPv=od;diffuseColor.rgb=col;rSn=max(smoothstep(5.2,7.6,ao+(b.g-.5)*2.6)*.96,(.50+.55*(c.g*.6+b.g*.4))*(1.-.80*exp(-pow((ao-2.1)/.95,2.)))-.16);rRough=mix(rRough,max(rRough,.55),sG*clamp(rSn,0.,1.));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rRough;')
    .replace('#include <normal_fragment_maps>', `{float k=(1.-rWet*.96)*(1.-smoothstep(25.,110.,length(vFogW)));vec3 wn=normalize(gN+vec3(gNr.x,0.,gNr.y)*k);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);float cv=max(dot(-normalize(vFogW),gN),0.),F=.02+.98*pow(1.-cv,5.);rRfl=clamp(max(F*rWet*1.15,.42*F*smoothstep(.9,.45,rRough)*(1.-rPv)),0.,.92)*(1.-sG*.8);
#ifdef LOWQ
        {vec3 v=normalize(vFogW);float g=pow(1.-cv,5.);totalEmissiveRadiance+=skyA(vec3(v.x,.35,v.z))*skyO(gW)*mix(.020+.16*g,.04+.85*g,rWet)*(1.-sG)*(1.-rPv*.6);}
#endif
        }`)
    // wet city street: lamps and signs smear into long vertical reflections
    .replace('#include <emissivemap_fragment>', D.night ? `{vec3 v=normalize(vFogW);float rp=(nz(gW.xz/2.9).g-.5)+(nz(gW.xz/.7).g-.5)*.6;vec3 r=normalize(reflect(v,normalize(gN+vec3(rp*.045,0.,(nz(gW.zx/2.3).g-.5)*.045))));vec3 e=vec3(0.);float w=0.;for(int i=0;i<6;i++){float k=.42+float(i)*.27;float q=1.-abs(float(i)-2.2)*.22;vec3 rr=vec3(r.x,max(r.y,.03)*k,r.z);float t=8.6/rr.y;if(t<140.){vec3 c=texture2D(uLS,(gW.xz+rr.xz*t)/uSZ+.5).rgb;e+=c*c*q*(1.-t/140.);}w+=q;}
      float F=.045+.80*pow(1.-max(dot(-v,gN),0.),4.);totalEmissiveRadiance+=e/w*F*(.16+1.25*rWet)*(1.-rPv*.72)*15.;}` : ''); }); rMat.defines = { ...rMat.defines, SNOWK: 'rSn', NOGAP: '' };
{ const C = 60, W = OFF.length, p = new V3(), t = new V3(), r = new V3(), u = new V3();
  const [ia, ib] = T.half || [0, N]; for (let c = ia; c < ib; c += C) { const pos = [], aR = [], idx = [], e = Math.min(ib, c + C); for (let i = c; i <= e; i++) for (let j = 0; j < W; j++) { const s = i * T.ds; T.at(s, OFF[j], p, t, r, u); const br = T.inR(s, T.bridge, 2) ? 1 : 0, cr = DT.cross ? DT.cross.reduce((m, q) => { let d = s - q[0]; d -= Math.round(d / T.len) * T.len; return Math.abs(d) < Math.abs(m[0]) ? [d, q[1]] : m; }, [99, 0]) : [99, 0]; pos.push(p.x, p.y + (br && Math.abs(OFF[j]) > 8.6 ? 0 : DY[j]), p.z); aR.push(OFF[j], i == N ? T.len : s, T.K[(i % N + N) % N], clamp(Math.abs(cr[0]) - cr[1] + 9, 0, 40));
      if (i < e && j < W - 1) { const o = (i - c) * W + j; idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); } }
    const g = G.geo({ position: [pos, 3], aR: [aR, 4] }, idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= e - c; i++) for (let j = J0; j <= J0 + 5; j++) { T.at((c + i) * T.ds, 0, p, t, r, u); n.setXYZ(i * W + j, u.x, u.y, u.z); }
    const m = new THREE.Mesh(g, rMat); m.receiveShadow = true; m.renderOrder = 3; G.world.add(m); } }

G.makeSky(D);

// ---------- sea ----------
const SEA = kind == 'island' || DT.coast, LEV = SEA ? 0 : DT.lev; if (LEV != null) { const m = new THREE.Mesh((D.seaR ? new THREE.CircleGeometry(D.seaR, 64) : new THREE.PlaneGeometry(SZ - 4, SZ - 4)).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: G.U, fog: false,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW;${G.GLSL}
    float wv(vec2 p){float t=uTime;return texture2D(uNoise,p/47.+vec2(t*.010,t*.006)).g*1.0+texture2D(uNoise,p/19.+vec2(-t*.018,t*.013)).g*.5+texture2D(uNoise,p/6.5+vec2(t*.03,-t*.036)).g*.17;}
    void main(){vec3 d=vW-cameraPosition;float L=length(d);vec3 v=d/L;vec2 p=vW.xz;
      vec2 hu=p/${SZ.toFixed(1)}+.5;float th=(hu.x>0.&&hu.x<1.&&hu.y>0.&&hu.y<1.)?texture2D(uHT,hu).r+uHB:-16.;float dep=max(${LEV.toFixed(2)}-th,${SEA ? '0.' : '3.6'});${DT.coast ? 'dep*=.70+.75*texture2D(uNoise,p/640.+uTime*.0006).g*smoothstep(.5,3.,dep)+.15;' : ''}
      float e=.5+L*.004;float h=wv(p);vec3 n=vec3(h-wv(p+vec2(e,0.)),0.,h-wv(p+vec2(0.,e)))/e;float fl=1./(1.+L*.0045);n=normalize(vec3(n.x*1.7*fl,1.,n.z*1.7*fl));
      vec3 r=reflect(v,n);r.y=abs(r.y)+.015;r=normalize(r);float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.);F=min(F,${kind == 'island' ? '.72' : DT.coast ? '.50' : '.42'});
      float sv=sunVis(vW+vec3(0.,2.,0.));
      vec3 deep=${D.sea ? D.sea[0] : 'vec3(.006,.060,.095)'},mid=${D.sea ? D.sea[1] : 'vec3(.010,.20,.23)'},sh=${D.sea && D.sea[2] || 'vec3(.10,.47,.42)'};
      vec3 w=mix(sh,mid,smoothstep(0.,3.4,dep));w=mix(w,deep,smoothstep(2.5,13.,dep));w*=.55+.75*sv;w+=vec3(.02,.13,.11)*smoothstep(.85,1.25,h)*sv*fl;
      w=mix(${DT.coast ? 'vec3(.30,.31,.30)' : 'vec3(.50,.42,.29)'}*(.35+.6*sv),w,smoothstep(.0,.55,dep));
      vec3 c=mix(w,skyTex(r),F);
      vec3 hv=normalize(uSun-v);float sp=pow(max(dot(n,hv),0.),mix(520.,90.,smoothstep(60.,900.,L)));c+=${DT.coast ? 'vec3(7.,6.6,5.8)' : 'vec3(10.,6.2,2.9)'}*sp*sv*(.25+F*2.)${D.night ? '*.06' : ''};
      float fn=texture2D(uNoise,p/13.+uTime*.012).g*.6+texture2D(uNoise,p/4.1-uTime*.02).g*.4;
      float ring=sin(dep*3.1+uTime*1.1+fn*5.)*.5+.5;float fo=smoothstep(2.6,.0,dep)*smoothstep(.45,.75,ring*.62+fn*.5);fo=max(fo,smoothstep(.42,.05,dep));fo*=smoothstep(.30,.55,fn+.12);
      fo=max(fo,smoothstep(1.17,1.3,h)*.35*fl);c=mix(c,${DT.coast ? 'vec3(1.,1.02,1.04)' : 'vec3(1.05,.93,.82)'}*(.4+.75*sv)${DT.coast && D.night ? '*.34' : ''},clamp(fo,0.,1.)*.9);
      gl_FragColor=vec4(fogMix(c,d),1.);}` }));
  m.position.y = LEV; G.world.add(m); G.sea = m; }
});
