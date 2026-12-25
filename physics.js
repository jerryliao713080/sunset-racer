'use strict';
/* Vehicle dynamics. Units: metres, seconds, radians; forces are per kilogram (m/s2).
   x / w / yaw are positive to the driver's right. The road is a curved, banked, hilly ribbon (see track.js), so
   centrifugal effects are not scripted: the car only follows a bend if its tyres can supply the force. */
G.phys = {};
G.builds.push(D => {
const T = G.T, { clamp, lerp, ss } = G, g = 9.81;
const P = Object.assign(G.phys, { MU: 1.9, AERO: .00125, DRAG: .00114, POWER: 520, A: 1.30, B: 1.40, L: 2.70, HCG: .46, IZ: 1.85, K: 185, C: 15.5, DROOP: g / 185, LIM: D.lim }); P.MU *= D.grip || 1;
const lerpA = (A, s) => { const f = s / T.ds, i = Math.floor(f), n = T.n, a = ((i % n) + n) % n, t = f - i; return A[a] + (A[(a + 1) % n] - A[a]) * t; };
P.k = s => lerpA(T.K, s); P.kv = s => lerpA(T.KV, s); P.slope = s => lerpA(T.TY, s);

// ---------- how fast can each metre of road be taken? (used by rivals, brake assist and the corner sign) ----------
{ const n = T.n, C = P.CORNER = new Float32Array(n), V = P.PLAN = new Float32Array(n), MAX = 92;
  for (let i = 0; i < n; i++) { const k = Math.abs(T.K[i]), bk = Math.sin(T.bank(k)), den = k - P.MU * .90 * (P.AERO + Math.min(T.KV[i], 0) * Math.min(1, .2 + k * 90)); C[i] = Math.min(MAX, den > 1e-4 ? Math.sqrt((P.MU * .90 * g + g * bk) / den) : MAX); }
  V.set(C); for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, b = (a + 1) % n, v = V[b], dec = 11.5 + P.MU * .45 * P.AERO * v * v + P.DRAG * v * v + g * T.TY[a]; V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * dec * T.ds)); } }
P.plan = s => lerpA(P.PLAN, s);

P.reset = c => Object.assign(c, { u: 0, w: 0, r: 0, psi: 0, delta: 0, z: 0, vz: 0, N: g, lift: 0, air: 0, rp: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, ax: 0, ay: 0, gx: 0, gy: 0, beta: 0, sat: 0, hold: 0, drift: 0, land: 0, brSt: 0, stuck: 0, jolt: 0, hurt: 0 });

// ---------- springs, dampers and gravity: shared by every car ----------
P.body = (c, u, ax, ay, h) => { const kv = P.kv(c.s), aero = P.AERO * u * u;
  let N = g - P.K * c.z - P.C * c.vz; if (c.z < -.085) N += (-.085 - c.z) * 1500; if (c.z > P.DROOP || N < 0) N = 0; N = Math.min(N, 34);
  const was = c.air; c.N = N; c.vz += (N - g - aero - u * u * kv) * h; c.z = Math.max(c.z + c.vz * h, -.15); c.lift = Math.max(0, c.z - P.DROOP); c.air = c.lift > .012 ? c.air + h : 0;
  if (was > .10 && !c.air) c.land = Math.max(c.land, Math.min(1, -c.vz * .22 + was * .8));
  if (c.lift > 0) c.rp += (-u * kv - .10) * h; else c.rp *= Math.exp(-h * 13);
  const gnd = c.lift > 0 ? 0 : 1; // body leans OUT of the bend, dives on the brakes, squats on power
  c.rollV += ((-ay * .0052 * gnd - c.roll) * 130 - c.rollV * 10.5) * h; c.roll += c.rollV * h; c.pitchV += ((-ax * .0031 * gnd - c.pitch) * 110 - c.pitchV * 9.5) * h; c.pitch += c.pitchV * h; };

const tyre = (a, B) => Math.sin(1.5 * Math.atan(B * a)); // peaks near 9 degrees of slip, then lets go
/* in: { st: -1|0|1 steer, br: 0|1 brake, bo: 0|1 nitro, auto: cruise after the flag, assist: brake helper, draft } */
// how lively the wheel is: 0 calm, 1 normal, 2 sharp (chosen in the pause menu)
const SENS = [[.55, .42, 3.6, .35, .55, 1.04], [.80, .22, 7.5, .80, 1.0, 1.12], [1.0, .10, 11, 1.25, 1.35, 1.16]];
const PLAIN = { pw: 1, mu: 1, dr: 1, drag: 1, trac: 1, dirt: 1 };
P.step = (c, q, dt) => { const o = c.spec || PLAIN, oMu = o.mu || 1, oTr = o.trac || 1, oDrag = o.drag || 1, oDirt = o.dirt || 1, n = Math.max(2, Math.ceil(dt / .0042)), h = dt / n; c.hit = 0; const [s0, sT, sR, sK, sY, sG] = SENS[q.sens ?? 1];
  if (q.st) { if (q.st !== c.lastSt) c.hold = 0; c.hold = Math.min(1, c.hold + dt); c.lastSt = q.st; } else c.hold = Math.max(0, c.hold - dt * 4);
  // brake first, then turn = trail braking; already turning, then tap the brake = drift
  c.turnT = q.st ? (c.turnT || 0) + dt : 0; if (!q.br) c.brSt = q.st && c.turnT > .05 ? q.st : 0; if (q.br && q.st && q.st === c.brSt && c.u > 16 && !c.air) c.drift = q.st; if (!q.st || q.st !== c.drift || c.u < 13) c.drift = 0;
  for (let i = 0; i < n; i++) { const k = P.k(c.s), slope = P.slope(c.s), bank = Math.sin(T.bank(k)), u = c.u, uu = Math.max(u, 4.5), aero = P.AERO * u * u;
    P.body(c, u, c.ax, c.ay, h); const N = c.N, off = Math.abs(c.x) > 8.5, mu = P.MU * oMu * (q.auto ? 1 : sG) * (off ? 1 - .34 * oDirt : 1);
    const sh = clamp(c.ax * P.HCG / P.L, -N * .32, N * .32), Nf = Math.max(0, N * P.B / P.L - sh), Nr = Math.max(0, N * P.A / P.L + sh), Df = mu * Nf * 1.05 + 1e-6, Dr = mu * Nr * (c.drift ? .90 * (.5 + .5 * (o.dr || 1)) : 1.07) + 1e-6;
    // steering: the wheel is turned at a human rate, up to the angle where the front tyres peak
    const ayMax = P.MU * oMu * (g + aero), beta = Math.atan2(c.w, uu), af0 = Math.atan2(c.w + P.A * c.r, uu), cap = Math.min(.50, P.L * ayMax / (uu * uu) + .075);
    // The player's wheel only ever answers the player: no button, wheels straight. Nothing here looks at the road.
    // (q.auto is the cool-down lap after the flag, when nobody is driving.)
    const hs = ss(22, 60, uu); let tgt = 0; if (c.drift) tgt = clamp(af0 + c.drift * .115, -.62, .62); else if (q.st) { const f = lerp(s0 * lerp(1, .5, hs), 1, ss(0, sT * lerp(1, 2.4, hs), c.hold)); tgt = q.st * Math.min(.50, f * P.L * ayMax / (uu * uu) + .075 * f * f * f); } else if (q.auto) tgt = clamp(P.L * P.k(c.s + u * .10) - clamp(c.psi + beta, -.3, .3) * .46 * Math.min(1, 32 / uu) - clamp(c.x, -4, 4) * .004, -cap, cap);
    const rate = c.drift ? 5.5 * (o.dr || 1) : q.st ? .12 + cap * sR * lerp(1, .7, hs) : .25 + cap * 8; c.delta += clamp(tgt - c.delta, -rate * h, rate * h);
    const af = c.delta * u / uu - af0, ar = -Math.atan2(c.w - P.B * c.r, uu); let Ff = Df * tyre(af, 11), Fr = Dr * tyre(ar, 12);
    // pedals: automatic throttle, optional brake helper, ABS and traction control through the friction circle
    let thr = 1, bk = q.br && !c.drift ? 1 : q.br ? .16 : 0; if (q.auto) { thr = u < 27 ? .35 : 0; if (u > 30) bk = .4; } else if (q.assist && !c.drift) { const lim = P.plan(c.s + u * .12) * Math.sqrt(oMu); if (u > lim * 1.02) thr = 0; bk = Math.max(bk, clamp((u / lim - 1.05) * 6, 0, .72) * (1 - .5 * ss(.35, .9, Math.abs(c.ay) / ayMax))); } if (bk) thr = 0; 
    if (c.hurt > 0) { c.hurt -= h; thr *= .12; } c.jolt *= 1 - 3 * h;
    const drive = Math.min((13 + 4 * q.bo) * oTr, P.POWER * (o.pw || 1) * (1 + .60 * q.bo) / Math.max(u, 8)) * thr, room = Math.sqrt(Math.max((c.drift ? .22 : .03) * Dr * Dr, Dr * Dr - Fr * Fr * .92));
    let Xf = -bk * Df * .92, Xr = Math.min(drive, room) - bk * Dr * .86; if (u < .3 && bk) Xf = Xr = 0; Ff *= Math.sqrt(Math.max(.12, 1 - (Xf / Df) ** 2)); if (bk) Fr *= Math.sqrt(Math.max(.2, 1 - (bk * .86) ** 2));
    const cd = Math.cos(c.delta), sd = Math.sin(c.delta), ax = Xr + Xf * cd - Ff * sd - P.DRAG * oDrag * u * u * (q.draft ? .72 : 1) - (u > .2 ? .12 + (off && !c.air ? (1.4 + (4.1 + (Math.abs(c.x) - 8.5) * .5) * ss(8, 30, u)) * oDirt : 0) : 0) - g * slope, ayT = Ff * cd + Fr + Xf * sd, ay = ayT + (c.air ? 0 : g * bank);
    // stability control; while drifting it holds a slide angle instead of killing it
    const path = ay / uu; let M = (P.A * Ff * cd - P.B * Fr) / P.IZ; if (!c.air) { if (c.drift) M += clamp((beta + c.drift * (.40 + .04 * (o.dr || 1) ** 2)) * 30 - (c.r - path) * 6.5, -14, 14); else { const e = q.assist && bk ? 1.6 : 1;
      // turning in: the nose leads the path for a moment, so the car answers the button at once
      const lead = q.st && !q.auto ? q.st * ayMax / uu * sK * lerp(1, .38, hs) * (.35 + 1.5 * Math.exp(-c.hold / .16)) : 0; M += clamp(beta * lerp(11, 15, hs) * (q.st ? 1 - .45 * Math.min(1, sY) : 1) * e - (c.r - path - lead) * lerp(4.5, 6.5, hs) * e * (q.st ? sY : 1), -14 * e, 14 * e) * ss(5, 14, u); } }
    c.u = Math.max(0, u + (ax + c.w * c.r) * h); c.w += (ay - u * c.r) * h; c.r += M * h; if (u < 5) { const f = 1 - ss(1.5, 5, u); c.r = lerp(c.r, u * Math.tan(c.delta) / P.L, f); c.w *= 1 - f * .5; }
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), vs = (c.u * cp - c.w * sp) / (1 - k * c.x), vx = c.u * sp + c.w * cp; c.s += vs * h; c.x += vx * h; c.psi += (c.r - k * vs) * h; c.beta = beta; c.sat = Math.max(Math.abs(af), Math.abs(ar)) / .157;
    c.ax += (ax - c.ax) * Math.min(1, h * 22); c.ay += (ayT - c.ay) * Math.min(1, h * 22); c.brk = bk; c.thr = thr;
    // barrier: loses the speed that points into the wall, scrapes off some more
    const sd2 = Math.sign(c.x); if (Math.abs(c.x) > P.LIM) { c.x = sd2 * P.LIM; const vn = vx * sd2; if (vn > 0) { const e = .22, J = vn * (1 + e), va = vs * (1 - k * c.x), vt = Math.max(va * .4, va - J * (.24 + .28 * ss(28, 62, va))); c.psi *= .35; const a = Math.cos(c.psi), b = Math.sin(c.psi), y = -sd2 * vn * e; c.u = vt * a + y * b; c.w = y * a - vt * b; c.r = k * vt - sd2 * Math.min(.5, vn * .05); c.hit = Math.max(c.hit, vn); if (vn > 1) c.drift = 0; c.jolt += vn; if (c.jolt > 9) c.hurt = Math.min(1.5, Math.max(c.hurt, (c.jolt - 9) * .07)); } } }
  c.stuck = !q.auto && (c.u < 2.5 && !q.br || Math.abs(c.psi) > 1.7) ? c.stuck + dt : 0;
  const f = 1 - Math.exp(-dt * 9); c.gx += (c.ax / g - c.gx) * f; c.gy += (c.ay / g - c.gy) * f; c.v = Math.hypot(c.u, c.w); };
});
