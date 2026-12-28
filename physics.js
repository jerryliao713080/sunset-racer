'use strict';
/* Vehicle dynamics. Units: metres, seconds, radians; forces are per kilogram (m/s2).
   x / w / yaw are positive to the driver's right. The road is a curved, banked, hilly ribbon (see track.js), so
   centrifugal effects are not scripted: the car only follows a bend if its tyres can supply the force. */
G.phys = {};
G.builds.push(D => {
const T = G.T, W = T.W, V = new G.THREE.Vector3(), { clamp, lerp, ss } = G, g = 9.81;
const P = Object.assign(G.phys, { MU: 1.9, AERO: .00125, DRAG: .00114, POWER: 520, A: 1.30, B: 1.40, L: 2.70, HCG: .46, K: 620, C: 40, DROOP: g / 620, LIM: D.lim }); P.MU *= D.grip || 1;
const lerpA = (A, s) => { const f = s / T.ds, i = Math.floor(f), n = T.n, a = ((i % n) + n) % n, t = f - i; return A[a] + (A[(a + 1) % n] - A[a]) * t; };
P.k = s => lerpA(T.K, s); P.kv = s => lerpA(T.KV, s); P.slope = s => lerpA(T.TY, s);

// ---------- grip ----------
// Rubber gives less the faster it runs over the road, much less when it has to push water away, and next to nothing on top of a puddle.
// gf(u): share of the dry grip at road speed u. puddle(s, x): 0..1, read from the same picture the road is painted with.
const WX = D.wx || 'dry', GS = { dry: [1, .93, 38, 92], rain: [.90, .69, 16, 74], snow: [.72, .60, 14, 70] }, gz = (q, u) => lerp(q[0], q[1], ss(q[2], q[3], u)), GF = GS[WX], SN = T.SN, WT = T.WT;
// on a pass the answer also depends on where: snow, melt water and dry road each have their share at course position s
P.gf = SN ? (u, s) => { const i = T.i(s), a = SN[i], b = WT[i]; return (1 - a - b) * gz(GS.dry, u) + a * gz(GS.snow, u) + b * gz(GS.rain, u); } : u => gz(GF, u);
{ const w = D.road && D.road.wet, w0 = w ? +w[0] : 9, w1 = w ? +w[1] : 10, q = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  P.puddle = (s, x) => { const wt = WT ? WT[T.i(s)] : WX == 'rain' ? 1 : 0; if (wt < .05) return 0; const ao = Math.abs(x); if (ao > 7.5) return 0; T.at(s, x, V); const v = G.nz(V.x / 61, V.z / 61, 0) * .75 + G.nz(V.x / 9, V.z / 9, 0) * .33 + .06 * ss(4, 7, ao); return wt * ss(.82, 1, ss(w0, w1, v)); }; }

// ---------- how fast can each metre of road be taken? (used by rivals, brake assist and the corner sign) ----------
{ const n = T.n, C = P.CORNER = new Float32Array(n), V = P.PLAN = new Float32Array(n), MAX = 92;
  for (let i = 0; i < n; i++) { const k = Math.abs(T.K[i]), bk = Math.sin(T.bank(k)); let v = 42; for (let q = 0; q < 4; q++) { const mu = P.MU * .90 * P.gf(v, i * T.ds), den = k - mu * (P.AERO + Math.min(T.KC[i], 0) * Math.min(1, .2 + k * 90)); v = (v + Math.min(MAX, den > 1e-4 ? Math.sqrt((mu * g + g * bk) / den) : MAX)) / 2; } C[i] = v; }
  V.set(C); for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, b = (a + 1) % n, v = V[b], dec = 11.5 * Math.min(1, P.MU / 1.9) * P.gf(v, a * T.ds) + P.MU * P.gf(v, a * T.ds) * .45 * P.AERO * v * v + P.DRAG * v * v + g * T.TY[a]; V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * dec * T.ds)); } }
P.plan = s => lerpA(P.PLAN, s);
// Rivals have no tyre model, so they get a ceiling: the pace their own grip allows on the line they drive (close to the middle,
// curvature smoothed over only a few metres), slowing in time for what comes next. Above it they would corner on rails.
{ const n = T.n, C = P.RC = new Float32Array(n), V = P.RV = new Float32Array(n), W = Math.max(1, Math.round(5 / T.ds));
  for (let i = 0; i < n; i++) { let k = 0; for (let j = -W; j <= W; j++) k += Math.abs(T.K[(i + j + n) % n]); k /= 2 * W + 1; const bk = Math.sin(T.bank(k)), U = v => { const mu = P.MU * P.gf(v, i * T.ds), den = k - mu * (P.AERO + Math.min(T.KC[i], 0) * Math.min(1, .2 + k * 90)); return (v + Math.min(92, den > 1e-4 ? Math.sqrt((mu * g + g * bk) / den) : 92)) / 2; }; C[i] = U(U(U(U(U(42))))); }
  V.set(C); for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, v = V[(a + 1) % n]; V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * (12.5 * Math.min(1, P.MU / 1.9) * P.gf(v, a * T.ds) + P.DRAG * v * v + g * T.TY[a]) * T.ds)); } }
P.cap = (s, mu) => lerpA(P.RV, s) * Math.sqrt(mu || 1);
// The brake helper has its own table: the pace the player's car can really carry, taking the bend a little wide-tight-wide
// (curvature averaged over the few metres a driver uses to open it up), and the point where it has to start slowing for it.
{ const n = T.n, C = P.HC = new Float32Array(n), V = P.HV = new Float32Array(n), W = Math.round(13 / T.ds), gr = Math.min(1, P.MU / 1.9); P.HD = (u, s) => 12.5 * gr * P.gf(u, s);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = -W; j <= W; j++) k += Math.abs(T.K[(i + j + n) % n]); k /= 2 * W + 1; const bk = Math.sin(T.bank(k)), U = v => { const mu = P.MU * 1.04 * P.gf(v, i * T.ds), den = k - mu * (P.AERO + Math.min(T.KC[i], 0) * Math.min(1, .2 + k * 90)); return (v + Math.min(92, den > 1e-4 ? Math.sqrt((mu * g + g * bk) / den) : 92)) / 2; }; C[i] = U(U(U(U(U(42))))); }
  V.set(C); for (let i = 2 * n - 1; i >= 0; i--) { const a = i % n, v = V[(a + 1) % n]; V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * (P.HD(v, a * T.ds) + P.DRAG * v * v + g * T.TY[a]) * T.ds)); } }
// where the bend is about to open up it already answers with the pace of the way out, so the car is let go before the exit, not after it
P.help = (s, u, c) => Math.max(lerpA(P.HV, s + u * .05), lerpA(P.HV, s + u * .34)) * (P.hx || 1.04) * Math.sqrt(c && c.pf ? c.pf.mu : 1);

P.reset = c => Object.assign(c, { u: 0, w: 0, r: 0, psi: 0, delta: 0, z: 0, vz: 0, N: g, lift: 0, air: 0, rp: 0, str: 0, turnT: 0, wall: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0, ax: 0, ay: 0, gx: 0, gy: 0, beta: 0, sat: 0, drift: 0, da: 0, land: 0, gear: 0, sh: 0, up: 0, tb: 0, rpm: .2, wet: 0, grip: 1, brSt: 0, stuck: 0, jolt: 0, hurt: 0, ds: 0, dl: 0, brOk: 0, hb: 0, fl: 0, fs: 0, piv: 0 });

// ---------- springs, dampers and gravity: shared by every car ----------
P.body = (c, u, ax, ay, h) => { const kv = P.kv(c.s), aero = P.AERO * u * u * (c.air > .05 ? .25 : 1); // the wings only bite with the road close under the floor
  let N = g - P.K * c.z - P.C * c.vz; if (c.z < -.05) N += (-.05 - c.z) * 1500; if (c.z > P.DROOP || N < 0) N = 0; N = Math.min(N, 34);
  const was = c.air; c.N = N; c.vz += (N - g - aero - u * u * kv) * h; c.z = Math.max(c.z + c.vz * h, -.15); c.lift = Math.max(0, c.z - P.DROOP); c.air = c.lift > .012 ? c.air + h : 0;
  if (c.z <= -.15 && c.vz < 0) c.vz *= Math.max(0, 1 - 26 * h); // on the bump stops the springs have no more to give
  if (was > .10 && !c.air) c.land = Math.max(c.land, Math.min(1, -c.vz * .22 + was * .8));
  if (c.lift > 0) c.rp += (-u * kv - .10) * h; else c.rp *= Math.exp(-h * 13);
  const gnd = c.lift > 0 ? 0 : 1; // body leans OUT of the bend, dives on the brakes, squats on power
  // race-car springs: a degree or so of lean, over in a blink, and no second swing. It is only for show: nothing below steers by it.
  c.rollV += ((-ay * .0011 * gnd - c.roll) * 1000 - c.rollV * 58) * h; c.roll += c.rollV * h; c.pitchV += ((-ax * .0010 * gnd - c.pitch) * 1000 - c.pitchV * 58) * h; c.pitch += c.pitchV * h; };

// the same flight for cars that otherwise just follow the road (traffic, police, ghosts): o.lz height over the road, o.lp nose
P.fly = (o, v, dt) => { const kv = P.kv(o.s), a = -g - v * v * kv; if (!o.lz && a <= 0) { o.lv = 0; o.lp = (o.lp || 0) * Math.exp(-dt * 10); return 0; } o.lv = (o.lv || 0) + a * dt; o.lz = Math.max(0, (o.lz || 0) + o.lv * dt); if (o.lz) o.lp = (o.lp || 0) - v * kv * dt; else o.lv = 0; return o.lz; };

/* Cornering. The idea every arcade racer of the "point the nose and go" school shares:
   1. the button moves the wheel along a short ramp in, and an even shorter ramp out, so letting go ends the turn at once;
   2. the wheel asks for a share of the grip there is, never more, so full lock is always the tightest line the car can hold;
   3. the tyres cancel any sideways slip straight away, up to the grip limit. Past it (too fast, wet, light over a crest) the car runs wide;
   4. sliding on purpose is a state of its own, entered with the brake in mid-turn. The car then follows its nose: the button into the
      bend swings the tail further out and pulls the line tighter, the other one opens the line up, nothing at all lets both settle,
      and more brake digs in deeper. The slide is over when the nose is back in line, not at the touch of a button.
   5. the hairpin turn of a rally car: at hairpin speed the brake, held together with the arrow, is a handbrake. The tail keeps coming
      round, to 65 degrees or so, while the car still travels round the bend; off the brake, the engine pulls it out nose first.
      A flick the other way just before (the pendulum) starts it at a higher speed and brings the tail round faster.
   Nothing in here looks at which way the road goes. (q.auto is the cool-down lap after the flag, when nobody is driving.)
   in: { st: -1|0|1 steer, br: 0|1 brake, bo: 0|1 nitro, auto, assist: brake helper, draft, sens: 0 calm, 1 normal, 2 sharp } */
const SENS = [[.28, .12, 1.35, 1.06], [.15, .08, 1.12, 1.10], [.09, .055, 1.0, 1.13]]; // seconds to full lock, seconds back to straight, curve, grip
const DEEP = .46, PIV = 1.13; // the angle a held slide settles at (26 degrees), and where the handbrake takes it (65)
P.step = (c, q, dt) => { const o = c.eq || c.spec, p = c.pf || G.perf(o), oDirt = o.dirt || 1, dr = o.dr || 1, pud = P.puddle(c.s, c.x), n = Math.max(q.h ? 1 : 2, Math.ceil(dt / (q.h || .0042) - 1e-6)), h = dt / n; c.hit = 0; const [tIn, tOut, cv, sG] = SENS[q.sens ?? 1];
  // Steering and a touch of the brake, in either order, starts a slide; only a brake that was already well down before the turn is
  // ordinary braking into a bend. The brake may then be let go. Taps on either arrow place the car while it slides; the other arrow
  // with the brake swings it over into a slide to that side.
  c.turnT = q.st ? (c.turnT || 0) + dt : 0; c.brSt = q.br ? (c.brSt || 0) + dt : 0; c.ped = q.br ? 1 : 0; // foot on the brake: the lamps follow the pedal, also in a slide
  c.fl = Math.max(0, c.fl - dt); if (q.st && c.fs && c.fs !== q.st && c.fl > 0) c.fk = .9; if (q.st) { c.fs = q.st; c.fl = .4; } c.fk = Math.max(0, (c.fk || 0) - dt); // flicked: the other arrow was held a moment ago
  if (q.br && q.st && (c.brSt < .32 || c.brOk === q.st) && Math.hypot(c.u, c.w) > 8.5 && !c.air) { if (!c.drift) { c.da = clamp(-c.beta, -.3, .3); c.ds = .8; } else if (c.drift !== q.st) c.ds = -c.ds; c.drift = q.st; c.dl = .22; c.brOk = q.st; } if (!q.br) c.brOk = 0;
  if (c.drift) { c.dl -= dt; if (Math.hypot(c.u, c.w) < 6 || c.dl <= 0 && q.st !== c.drift && c.da * c.drift < .05 && -c.beta * c.drift < .05) c.drift = 0; }
  c.wet += (pud - c.wet) * Math.min(1, dt * 14);
  for (let i = 0; i < n; i++) { const k = P.k(c.s), slope = P.slope(c.s), gb = c.air ? 0 : g * Math.sin(T.bank(k)), u = c.u, uu = Math.max(u, c.drift ? 1.5 : 4.5), v = Math.hypot(u, c.w), aero = P.AERO * u * u;
    P.body(c, u, c.ax, c.ay, h); const N = c.N, off = Math.abs(c.x) > 8.5, gf = P.gf(u, c.s) * (1 - .34 * c.wet * ss(17, 48, u)), gut = c.gut = D.gut && !c.air && Math.abs(c.x) > 6.3 && Math.abs(c.x) < 7.9 && k * c.x > .05 && u > 12 ? 1 : 0, mu = P.MU * p.mu * (q.auto ? 1 : sG) * (off ? 1 - .34 * oDirt : gf) * (1 + .11 * gut), Gx = mu * N + 1e-6, beta = Math.atan2(c.w, uu);
    // pedals: the player's own foot (q.gas, 0 to 1) or automatic throttle, optional brake helper
    let thr = q.gas ?? 1, bk = q.br && !c.drift ? 1 : q.br ? .16 : 0;
    if (c.drift) { const d = c.drift, I = q.st * d, a = c.da * d, deep = (DEEP + .07 * (dr - 1)) * ss(6.5, 15, v), fk = c.fk > 0 ? 1 : 0; c.hb += clamp((q.br && I > 0 ? 1 - ss(20 + 6 * fk, 28 + 7 * fk, v) : 0) - c.hb, -h / .5, h / .12); c.piv = Math.max(c.hb, ss(.62, .85, Math.abs(beta))); // I: 1 into the bend, 0 hands off, -1 out of it
      c.da = d * (a + clamp((I > 0 ? (q.br ? lerp(deep + .13, PIV + .07 * fk, c.hb) : deep) : I < 0 ? -.12 : q.br ? a : 0) - a, -h * ((I < 0 ? 1.35 : .75) + .9 * c.piv), h * (a < 0 ? 3 : 1.5 + (1.3 + .5 * fk) * c.hb)));
      c.ds += clamp((I > 0 ? .84 + .26 * clamp(a / DEEP, 0, 1.2) : I < 0 ? -.34 : .22 * clamp(a / DEEP, 0, 1)) - c.ds, -h / .13, h / .10); } else c.piv = 0; if (q.auto) { const tg = Math.min(27, P.plan(c.s) * .9); thr = u < tg ? .35 : 0; if (u > tg + 3) bk = clamp((u - tg) * .1, .4, .9); } else if (q.assist && !c.drift) { // helper: only what the bend needs, and off the brake the moment the speed fits. 1 = light, 2 = careful
      const x = u / (P.help(c.s, u, c) * (q.assist === 2 ? .91 : 1)); thr *= 1 - ss(.985, 1.01, x); bk = Math.max(bk, clamp((x - .995) / .03, 0, 1.25) * P.HD(u, c.s) / (Gx * .90)); } else if (q.assist && c.drift) { const x = u / (P.help(c.s, u, c) * 1.03); thr *= 1 - ss(1, 1.08, x); bk = Math.max(bk, clamp((x - 1.02) / .12, 0, .42)); } // sliding too fast for the bend: a little less, never a stab
    bk = Math.min(bk, 1.15); // light over a crest there is nothing to brake with
    if (bk > .02) thr *= c.drift ? .5 : 0;
    if (c.hurt > 0) { c.hurt -= h; thr *= .12; } c.jolt *= 1 - 3 * h;
    const Gs = Gx * Math.sqrt(1 - (.78 * bk) ** 2); // braking takes its share of the grip
    // the wheel
    let f; if (q.auto) { const want = u * P.k(c.s + u * .10) - clamp(c.psi + beta, -.3, .3) * 1.6 - clamp(c.x, -4, 4) * .012; f = c.str = clamp(want * uu / Gs, -1, 1); }
    else { const back = c.str * q.st < 0 || !q.st, rate = h / ((back ? tOut : tIn * lerp(1, 1.25, ss(35, 65, u))) * p.resp), to = back ? 0 : q.st; c.str += clamp(to - c.str, -rate, rate); f = Math.sign(c.str) * Math.pow(Math.abs(c.str), cv); }
    // sideways: what the tyres would need to do, cut to what they can
    let aLat, path, M; if (c.drift) { aLat = c.air ? 0 : clamp(c.drift * Gs * (.94 + .06 * dr) * c.ds, -Gs * 1.12, Gs * 1.12); path = lerp((aLat + gb) / uu, (aLat + gb * Math.cos(beta)) / Math.max(v, 3), c.piv); M = path + clamp((beta + c.da) * 6.5, -2.8 - c.piv, 2.8 + c.piv); }
    else { const ask = f * Math.min(Gs * .97 + Math.max(0, gb * Math.sign(f)), u * uu / p.rmin), nose = -f * .035 * ss(8, 25, u); aLat = c.air ? f * 3.2 : clamp((nose * uu - c.w) / .04 + c.r * u - gb, -Gs, Gs); path = (aLat + gb) / uu; M = ask / uu + (c.wall > 0 ? clamp((beta - nose) * 5, -.22, .22) : (beta - nose) * 5); }
    // the nose: goes where the wheel points it, at once; in the air it swings towards the way the car is flying (never towards the road)
    c.r += c.air ? (beta * 2.4 - c.r) * Math.min(1, h * 4) : (M - c.r) * Math.min(1, h / (c.drift ? .07 : .03));
    // engine: the pull comes from the torque curve in this gear; a gap while it changes up; a turbo takes a moment to breathe again
    { const tp = p.tops, last = tp.length - 1; if (c.gear > last) c.gear = last; if (c.sh > 0) c.sh -= h; else if (c.gear < last && u > tp[c.gear] * .985 && thr > .2) { c.gear++; c.sh = p.qs; c.up = 1; } else if (c.gear > 0 && u < tp[c.gear - 1] * (thr > .3 ? .80 : .70)) { c.gear--; c.sh = .06; c.up = 0; } c.tb += ((thr > .4 ? 1 : .15) - c.tb) * Math.min(1, h * (thr > .4 ? 2.6 : 5)); c.rpm = lerp(u, v, c.piv) / tp[c.gear]; }
    const pull = (c.sh > 0 && c.up ? .12 : 1) * G.pull(p, u, c.gear) * (1 - p.lag * (1 - c.tb) * (1 - Math.min(1, q.bo))) * (1 + .58 * q.bo), drive = pull * thr, room = Gx * .60 * p.trac * Math.sqrt(Math.max(c.drift ? .20 : .05, 1 - (aLat / Gx) ** 2));
    const Xb = u < .3 ? 0 : bk * Gx * .90, scrub = (u > 3 ? Math.abs(aLat) * (c.drift ? .16 : .045 * (p.scr || 1)) : 0) + (c.wall > 0 && u > .5 ? 11 * ss(.04, .35, c.psi * Math.sign(c.x)) : 0);
    // a held slide keeps most of its pace: the engine pulls the car round instead of letting the angle eat the speed
    const hold = c.drift && !c.air ? Math.abs(aLat * Math.sin(beta)) * .74 * (q.gas == null ? 1 : .35 + .65 * q.gas) : 0;
    // far round, the tyres are pushing the whole car round the bend, whichever way it points: the same grip, square to the way it travels
    // instead of square to its nose. On the handbrake it slows, down to a walk round the inside; off it, the engine takes over.
    let fx = Math.min(drive, room) + hold - Xb - scrub; if (c.piv > 0 && !c.air) { const cb = Math.cos(beta), sb = Math.sin(beta), L = q.br ? -6.5 * ss(8, 13, v) : Math.min(drive, room) * .9 - 1.5; fx = lerp(fx, L * cb - aLat * sb, c.piv); aLat = lerp(aLat, aLat * cb + L * sb, c.piv); }
    const eb = q.gas == null || c.air || c.drift || u < 1 ? 0 : (1 - q.gas) * (.4 + 1.5 * Math.min(1, c.rpm)); // off the throttle the engine holds the car back, more at high revs
    const ax = fx - eb - p.drag * u * u * (q.draft || c.air ? .72 : 1) - 3.2 * c.wet * ss(12, 45, u) - (u > .2 ? .12 + (off && !c.air ? (1.4 + (4.1 + (Math.abs(c.x) - 8.5) * .5) * ss(8, 30, u)) * oDirt : 0) : 0) - (c.air ? 0 : g * slope);
    c.u = Math.max(0, u + (ax + c.w * c.r) * h); c.w += (aLat + gb - u * c.r) * h; if (v < 4) c.w *= 1 - .3 * (1 - v / 4);
    const cp = Math.cos(c.psi), sp = Math.sin(c.psi), vs = (c.u * cp - c.w * sp) / (1 - k * c.x * W), vx = c.u * sp + c.w * cp; c.s += vs * h; c.x += vx * h / W; c.psi += (c.r - k * vs) * h; if (Math.abs(c.psi) > Math.PI) c.psi -= Math.sign(c.psi) * 2 * Math.PI; c.beta = beta;
    // for the eyes and ears: front wheel angle, how hard the tyres work (1 = all they have)
    c.delta = c.drift ? clamp(q.st ? q.st * .52 : -c.da * .85, -.6, .6) : f * lerp(.42, .13, ss(6, 50, u)); c.sat = c.drift ? 1.6 : Math.abs(aLat) / Gx * .98 + Math.abs(beta) * 2.2;
    c.ax += (ax - c.ax) * Math.min(1, h * 22); c.ay += (aLat - c.ay) * Math.min(1, h * 30); c.brk = bk; c.thr = thr; c.grip = off ? 1 - .34 * oDirt : gf;
    // barrier: a wall, not a rail. It takes the speed that points into it and grinds off more, the steeper the worse. It may nudge
    // the nose off itself a little, never round a bend: to follow the road along a wall you still have to steer.
    // A car at an angle meets it with a corner, not with its middle, so its middle has to stay further in.
    c.wall = Math.max(0, (c.wall || 0) - h); const sd = Math.sign(c.x), lim = P.LIM - Math.max(0, Math.abs(sp) * 2.1 + Math.abs(cp) * .9 - .95) / W; if (Math.abs(c.x) > lim) { c.x = sd * lim; const vn = vx * sd; if (vn > 0) { const va = vs * (1 - k * c.x * W), inc = Math.atan2(vn, Math.abs(va) + 1), J = vn * 1.22, vt = Math.max(va * .22, va - J * (.24 + .28 * ss(28, 62, va)) * lerp(1, 2, ss(.16, .60, inc))), a = Math.cos(c.psi), b = Math.sin(c.psi), y = -sd * Math.min(vn * .22, 1.5);
      c.u = Math.max(0, vt * a + y * b); c.w = y * a - vt * b; c.wall = .12; c.hit = Math.max(c.hit, vn); if (vn > (c.drift && c.psi * sd < 0 ? 5 : 1)) { c.drift = 0; c.r -= sd * Math.min(.5, vn * .04); } /* the tail may brush along it in a slide */ c.jolt += vn; if (c.jolt > 9) c.hurt = Math.min(1.5, Math.max(c.hurt, (c.jolt - 9) * .07)); }
      if (c.psi * sd > 0) c.r = sd * Math.min(c.r * sd, q.st * sd < 0 ? -1.1 : -.22); } }
  c.stuck = !q.auto && (Math.hypot(c.u, c.w) < 2.5 && !q.br && (q.gas ?? 1) > .5 || Math.abs(c.psi) > 1.7) ? c.stuck + dt : 0;
  const f = 1 - Math.exp(-dt * 9); c.gx += (c.ax / g - c.gx) * f; c.gy += (c.ay / g - c.gy) * f; c.v = Math.hypot(c.u, c.w); };

/* ---------- the rivals' driver ----------
   A rival is a car like the player's: P.step moves it, from the same buttons. Nothing here says "drift in a hairpin" or "nitro on a
   straight". The driver imagines the next few seconds with the very same physics, for several ways of driving them (how fast in, which
   line, gripping or sliding, from when, nitro or not), and does what gets it furthest without leaving the road. A bend that can be
   taken flat is taken flat; one that is quicker sideways is taken sideways.
   Skill (o.f, 1 = the best) is how good that imagination is: how many ways it tries, how often, and how wrong it is about the grip.
   A poor driver believes in grip that is not there and runs wide; the best one is right, and makes no such mistakes. */
const Z = {}, U = { st: 0, br: 0, gas: 1, bo: 0, assist: 0, draft: 0, sens: 1, h: .025 }, EDGE = Math.min(8.2, P.LIM - 1.3), rnd = (a, b) => a + Math.random() * (b - a);
// one way of driving, turned into buttons. l: { m pace against the plain table, a line now, b line later, t when to change over, sl when to start sliding (99 never), n nitro }
const hands = (c, l, t, dt, out) => { const v = Math.max(c.v, 6), mu = c.pf.mu || 1, slide = t >= l.sl && t < l.sl + 6, tx = c.lx ?? (t < l.t ? l.a : l.b);
  const vl = v * Math.sin(c.psi + c.beta), k = P.k(c.s + v * (c.drift ? .22 : .28)), need = v * v * k / Math.max(.6, 1 - k * c.x * W) + 1.7 * (tx - c.x) * W - 3.0 * vl, G1 = P.MU * mu * 1.1 * P.gf(v, c.s) * (g + P.AERO * v * v);
  let vt = Math.min(lerpA(P.RV, c.s + v * .10) * Math.sqrt(mu) * l.m, c.hold || 1e9, c === Z ? 1e9 : c.tail || 1e9); if (c.done) vt = Math.min(vt, 34);
  let st, br = 0, d = need / G1;
  if (c.drift) { const D = c.drift, w = d * D; st = w > .42 ? D : w < -.02 ? -D : 0; if (slide && t < l.sl + .12) { br = 1; st = Math.sign(k) || D; } else if (c.v > vt * 1.25 && st === D) br = 1; }
  else { d = clamp(d, -1.3, 1.3); c.acc = clamp((c.acc || 0) + (Math.sign(d) * Math.pow(Math.abs(d), 1 / 1.12) - (c.str || 0)) * dt / .05, -1, 1); st = d > .9 ? 1 : d < -.9 ? -1 : c.acc > .3 ? 1 : c.acc < -.3 ? -1 : 0;
    if (slide && t < l.sl + .2) { br = 1; st = Math.sign(k) || st; }
    else if (c.v > vt + (c.br0 ? .3 : 1.5)) { br = 1; if ((c.brSt || 0) < .33) st = 0; } } // a brake that is already well down does not start a slide
  c.br0 = br; out.st = st; out.br = br; out.gas = br && !c.drift ? 0 : c.drift ? (c.v > vt * 1.12 ? .3 : 1) : clamp((vt - c.v) * .5 + .6, 0, 1); if (l.g < out.gas) out.gas = l.g; return out; }; // l.g: a timid right foot
// how a way of driving would turn out by the moment te: metres gained, what the speed is worth by then, less the trouble met on the way
const KEYS = ['s', 'x', 'v', 'nos', 'hold', 'done', 'acc', 'br0', 'gut', 'fk'], PF = {}, ST = Object.keys(P.reset({}));
const look = (c, l, H, mk, t0) => { for (const k of KEYS) Z[k] = c[k]; for (const k of ST) Z[k] = c[k]; Z.spec = c.spec; Z.eq = c.eq; Z.lx = c.lx; const p0 = c.pf; Z.pf = PF; if (PF.of !== p0 || PF.mk !== mk) { Object.assign(PF, p0); PF.of = p0; PF.mk = mk; PF.mu = p0.mu * mk; }
  const dt = .05; const nb = c.nb, nn = nb ? c.nn : 0; for (let i = 0; i < nn; i++) { const o = nb[i]; o.qs = o.s; o.qr = Math.min(1.1, o.v / lerpA(P.RV, o.s)); } let bad = 0, slid = 0, bt = l.q ? .95 : c.bt || 0, nos = c.nos;
  for (let t = 0; t < H; t += dt) { hands(Z, l, t + t0, dt, U); const b2 = bt > 0; if (b2) bt -= dt; const bo = l.n && nos > 0 ? 1 : 0; if (bo) nos -= dt * .30 * (p0.nk || 1); else nos = Math.min(1, nos + dt * .03); if (Z.drift) { nos = Math.min(1, nos + dt * .26); slid += dt; } U.bo = b2 ? 2 + bo * .4 : bo; U.draft = 0;
    // the cars around: each is expected to keep its line and its share of the pace. Running into one costs, sitting in its slipstream pays
    for (let i = 0; i < nn; i++) { const o = nb[i]; o.qs += (o.k ? o.v : Math.min(o.v + 7 * t, lerpA(P.RV, o.qs) * o.qr)) * dt; const d = o.qs - Z.s, e = Math.abs(o.x - Z.x) - o.w; if (!o.k && d > 5 && d < 26 && e < -.4) U.draft = 1; if (Math.abs(d) < o.h + (o.k ? Math.abs(Z.v - o.v) * dt * .5 : 0) && e < .4) bad += o.k ? e < 0 ? 5 + Math.abs(Z.v - o.v) * .5 : 1 : dt * (e < 0 ? 34 : 12); }
    P.step(Z, U, dt); if (Z.hit > .8) bad += 6 + Z.hit * 3; const o = Math.abs(Z.x) - EDGE; if (o > -.6) bad += dt * (o > 0 ? 30 : 10) * (1 + Math.max(0, o)); if (Math.abs(Z.psi) > 1.25) bad += dt * 60; if (bad > 90) break; } P.bad = bad;
  const cap = lerpA(P.RV, Z.s) * Math.sqrt(PF.mu) * 1.12; // more than what comes next allows is worth less than nothing
  return Z.s + Math.min(Z.v, cap) * 1.1 - Math.max(0, Z.v - cap) * 2.5 - Math.abs(Z.beta) * 5 - bad + nos * (9) - slid * (5); }; // sideways only when it clearly pays
/* Thinking is spread out: a few glances a second for each car (o.rate), one at a time. Everything tried in one round of thought is judged
   at the same moment te, so a new idea can be compared with the plan at any time, and is acted on at once when it is better. */
P.pilot = (c, dt, o) => { const sk = clamp((o.f - .45) / .55, 0, 1); let l = c.pl || (c.pl = { m: .95, a: 0, b: 0, t: 1, sl: 99, n: 0, q: 0 });
  c.pt = (c.pt || 0) + dt; c.te = (c.te || 0) - dt; c.pn = Math.min(1, (c.pn ?? Math.random()) + dt * o.rate * lerp(.55, 1, sk) * (c.woe > 2 || c.nn ? 1.5 : lerpA(P.RV, c.s + c.v * .8) > c.v * 1.2 && lerpA(P.RV, c.s + c.v * 1.8) > c.v * 1.2 && !c.drift ? .35 : 1)); /* hardly a thought on an open road, all of it when it looks like trouble */ c.et = (c.et || 0) - dt;
  if (c.et < 0) { c.et = rnd(2, 5); l.g = lerp(.72, 1, Math.min(1, sk * 1.15)); c.mk = 1 + (1 - sk) * rnd(-.10, .02) + (Math.random() < o.err ? rnd(.12, .30) : 0); } // what it believes about the grip, for the next bend or two
  if (c.pn >= 1 && !c.done) { c.pn--; const H = lerp(1.9, 2.9, sk), mk = c.mk, top = lerp(.74, 1.3, sk), n = c.pi = (c.pi || 0) + 1; l.n = c.burn ? 1 : 0; l.q = 0;
    if (c.te < H - (o.span || .3) || c.lx !== c.lo) { c.te = H; c.lo = c.lx; c.bv = look(c, l, H, mk, c.pt) + .3; c.woe = P.bad; }
    else { const q = { ...l }; q.t -= c.pt; if (q.sl < 99) q.sl -= c.pt; const can = o.nos && !c.burn && c.nos > .3 && c.v > 9, cq = c.bq >= 1 && !(c.bt > 0) && c.v > 7; let cost = 0, i = n % 5;
      if (c.woe > 2 && n % 2) { if (n % 4 == 1) Object.assign(q, { m: clamp(l.m * rnd(.6, .95), .5, top), a: clamp(c.x, -3, 3) * rnd(0, 1), b: 0, t: 1, sl: 99 }); else Object.assign(q, { sl: rnd(0, .3), m: l.m * rnd(.8, 1) }); } // in trouble: slow down, or throw it sideways
      else if (i == 3 && can) { q.n = 1; cost = c.nos * lerp(14, 3, ss(.6, 1, c.nos)); } // the fuller the bottle, the less there is to wait for
      else if (i == 4 && cq) { q.q = 1; cost = c.bq > 1.7 ? 3 : 7; }
      else if (i == 0) { q.sl = q.sl < 99 ? 99 : rnd(0, 1); q.m = clamp(l.m + rnd(-.05, .12), .7, top); }
      else if (i == 1 || i == 3) { q.a = clamp(l.a + rnd(-2.5, 2.5), 1 - EDGE, EDGE - 1); q.b = clamp(l.b + rnd(-3, 3), 1 - EDGE, EDGE - 1); q.t = rnd(.3, 1.8); }
      else { q.m = clamp(l.m + rnd(-.12, .10), .7, top); if (q.sl < 99) q.sl += rnd(-.2, .2); else if (Math.random() < .3) q.sl = rnd(0, .8); }
      const w = look(c, q, c.te, mk, 0) - cost; if (w > c.bv) { c.bv = w; c.woe = P.bad; if (q.q) { c.bq -= 1; c.bt = .95; } if (q.n) c.burn = 1; q.q = 0; l = c.pl = q; c.pt = 0; } } }
  if (c.burn && (c.nos <= 0 || c.done)) c.burn = 0;
  const q = hands(c, l, c.pt, dt, {}); q.bo = 0; q.assist = 0; return q; };
});
