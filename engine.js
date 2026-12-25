'use strict';
/* Engine sound, synthesised cylinder by cylinder. Every firing sends a pressure pulse down its own exhaust pipe; pipes,
   collector and tail resonate like the real plumbing, so pitch and tone follow the engine layout, revs and throttle.
   The same file runs as an AudioWorklet, as a fallback on the page, and in Node for tests. */
(root => {
const even = (n, bank = i => i % 2, amp = () => 1) => Array.from({ length: n }, (_, i) => [i / n, amp(i), bank(i)]);
// ev: [place in the 720-degree cycle, strength, exhaust bank]; pipe/tail in seconds (there and back); form: [Hz, Q, gain]
const SPEC = {
  v10: { ev: even(10), idle: 1050, red: 8800, tau: .021, vary: .07, pipe: [.00205, .00222], g: .58, tail: .0034, tg: .34, lp: [1500, 7200], form: [[430, 1.1, 1.0], [1180, 1.5, 1.5], [2750, 1.7, 1.3]], drive: 1.7, rasp: .42, turb: .13, intake: [.42, 1350], whine: .028, pops: .20, vol: 1 },
  v12: { ev: even(12), idle: 950, red: 8900, tau: .022, vary: .045, pipe: [.0026, .0027], g: .52, tail: .0044, tg: .36, lp: [1300, 6200], form: [[330, 1.1, 1.2], [860, 1.5, 1.5], [2150, 1.6, 1.0]], drive: 1.4, rasp: .24, turb: .09, intake: [.34, 980], whine: .012, pops: .16, vol: 1 },
  f6: { ev: even(6, i => i % 2, i => i % 2 ? .95 : 1), idle: 980, red: 8800, tau: .026, vary: .08, pipe: [.0023, .00246], g: .60, tail: .0029, tg: .42, lp: [1500, 6600], form: [[390, 1.3, 1.5], [1450, 1.6, 1.4], [3300, 1.8, 1.1]], drive: 1.8, rasp: .46, turb: .15, intake: [.50, 720], whine: .02, pops: .22, vol: 1 },
  i6t: { ev: even(6, () => 0, i => 1 - (i % 3) * .05), idle: 900, red: 8100, tau: .035, vary: .07, pipe: [.0031, .0031], g: .56, tail: .0056, tg: .46, lp: [900, 4300], form: [[230, 1.2, 1.5], [690, 1.5, 1.6], [1750, 1.5, .8]], drive: 2.0, rasp: .26, turb: .18, intake: [.26, 560], turbo: [.050, 1.0], bov: 1, whine: .006, pops: .34, vol: 1 },
  rot: { ev: even(4, i => i % 2, i => i % 2 ? .86 : 1), idle: 1150, red: 9200, tau: .019, vary: .10, lumpy: .55, pipe: [.0019, .0021], g: .66, tail: .0036, tg: .40, lp: [1700, 6400], form: [[560, 1.5, 1.7], [1650, 1.6, 1.6], [3600, 1.7, .9]], drive: 2.6, rasp: .62, turb: .17, intake: [.30, 900], turbo: [.040, 1.12], bov: .8, whine: .008, pops: .46, vol: 1 },
  // unequal-length headers: one bank arrives late and weaker, which is where the burble comes from
  b4t: { ev: even(4, i => i >> 1 & 1, i => [1, .82, .62, .74][i]), late: [0, .0034], idle: 850, red: 7300, tau: .037, vary: .09, pipe: [.0030, .0047], g: .58, tail: .0062, tg: .48, lp: [850, 3900], form: [[165, 1.2, 1.5], [440, 1.4, 1.7], [1150, 1.4, .9]], lowCut: .50, drive: 2.2, rasp: .34, turb: .19, intake: [.24, 480], turbo: [.044, .92], bov: .9, whine: .008, pops: .36, vol: 1 },
  i4: { ev: even(4, () => 0, i => [1, .93, .97, .9][i]), idle: 1000, red: 8900, tau: .025, vary: .07, pipe: [.0024, .0024], g: .62, tail: .0041, tg: .40, lp: [1500, 6400], form: [[470, 1.4, 1.5], [1220, 1.7, 1.6], [2900, 1.6, .9]], drive: 1.9, rasp: .40, turb: .16, intake: [.85, 840], whine: .012, pops: .26, vol: 1 } };

class Voice {
  constructor(sr, name) { this.sr = sr; this.seed = 0x2545F491; this.set(name); }
  set(name) { const s = this.s = SPEC[name] || SPEC.v10, sr = this.sr; this.name = name; this.ph = 0; this.rpm = s.idle; this.ld = 0; this.ct = 1; this.spool = 0; this.whp = 0; this.gp = 0; this.bov = 0; this.bovT = 0; this.pop = 0; this.idx = 0; this.crk = 0; this.lv = .02; this.lf = 0; this.j1 = this.j2 = 0; this.cy = s.ev.map((_, i) => 1 + .055 * Math.sin(i * 2.399 + 1.3)); // no two cylinders are alike
    this.late = [0, 1].map(b => ({ q: new Float32Array(Math.ceil((s.late ? s.late[b] : 0) * sr) + 2), i: 0 }));
    this.b = [0, 1].map(b => ({ a: 0, c: 0, e: 0, buf: new Float32Array(Math.max(8, Math.round(s.pipe[b] * sr))), i: 0, lp: 0 })); this.t = { buf: new Float32Array(Math.round(s.tail * sr)), i: 0, lp: 0 };
    const bq = (f, q) => { const w = 2 * Math.PI * Math.min(f, sr * .42) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }; // band-pass, unity at the centre
    this.f = s.form.map(([f, q, g]) => ({ ...bq(f, q), g })); this.in = bq(s.intake[1], 1.6); this.in2 = bq(s.intake[1] * 2.35, 2.2); this.bv = bq(2600, 1.2); this.tw = bq(5200, .9);
    this.m1 = this.m2 = this.h1 = this.h2 = this.pm = this.side = this.dc = this.dx = this.hx = this.hy = this.ip = 0; }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x | 0; return (x | 0) / 2147483648; }
  // rpm and load are targets for this block; cut = 1 while the ignition is cut for a gear change
  render(L, R, n, rpmT, loadT, cut) { const s = this.s, sr = this.sr, bp = (f, x) => { const y = f.b * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; return f.y1 = y; }, kr = 1 - Math.exp(-1 / (.014 * sr)), kl = 1 - Math.exp(-1 / (.022 * sr)), kc = 1 - Math.exp(-1 / (.004 * sr)), ev = s.ev, ne = ev.length;
    if (s.bov && this.wasLoad > .6 && loadT < .3 && this.spool > .5) { this.bov = this.spool; this.bovT = 0; } this.wasLoad = loadT;
    const rn = Math.min(1.05, this.rpm / s.red), spT = loadT * Math.min(1, Math.max(0, (rn - .22) * 2.1)); this.spool += (spT - this.spool) * (1 - Math.exp(-n / sr / (spT > this.spool ? .42 : .16)));
    this.j1 += (this.rnd() - this.j1) * .06; this.j2 += (this.j1 - this.j2) * .10; const wob = 1 + this.j2 * (.018 + .10 * Math.max(0, .4 - rn)), tilt = 1 - Math.exp(-2 * Math.PI * 260 / sr), lvK = 1 - Math.exp(-1 / (.07 * sr)), want = (.13 + .13 * this.ld) * (.62 + .38 * Math.min(1, rn * 1.3));
    const cyc = 120 / this.rpm, tau = Math.min(.0011, Math.max(.00008, s.tau * cyc)) , ka = 1 - Math.exp(-1 / (tau * sr)), ke = Math.exp(-1 / (tau * 2.6 * sr)), pk = Math.E * tau * sr * .9, load = this.ld, fc = (s.lp[0] + (s.lp[1] - s.lp[0]) * (.12 + .88 * load) * (.35 + .65 * rn)), km = 1 - Math.exp(-2 * Math.PI * fc / sr), amp = (.30 + .70 * load) * (.62 + .38 * rn), popP = s.pops * (load < .25 && rn > .42 ? .11 * (rn - .30) : 0), lump = (s.lumpy || .10) * Math.max(0, 1 - rn * 2.6), khp = Math.exp(-2 * Math.PI * 46 / sr), khr = Math.exp(-2 * Math.PI * 1500 / sr);
    for (let j = 0; j < n; j++) { this.rpm += (rpmT - this.rpm) * kr; this.ld += (loadT - this.ld) * kl; this.ct += ((cut ? .04 : 1) - this.ct) * kc; const inc = this.rpm * wob / 120 / sr; this.ph += inc; let i0 = 0, i1 = 0, fr = 0;
      // firings due in this sample; the impulse is split between two samples so timing stays exact
      for (let guard = 0; guard < 3; guard++) { const at = ev[this.idx][0]; let d = this.ph - at; if (this.idx == 0 && this.ph < 1 && this.wrap) break; if (this.idx == 0 && this.wrap) { this.ph -= 1; d = this.ph - at; this.wrap = 0; } if (d < 0) break;
        fr = Math.min(1, d / inc); let A = ev[this.idx][1] * this.cy[this.idx] * (1 + this.rnd() * s.vary - lump * Math.max(0, this.rnd())) * this.ct; if (popP && Math.abs(this.rnd()) < popP) { A *= 2.6 + 2 * Math.abs(this.rnd()); this.crk = 1; } const B = ev[this.idx][2]; if (B) i1 += A; else i0 += A; this.ip += A; if (++this.idx >= ne) { this.idx = 0; this.wrap = 1; } }
      const no = this.rnd(); this.crk *= .9992; let out = 0, side = 0;
      for (let b = 0; b < 2; b++) { const B = this.b[b], T = this.late[b]; let x = b ? i1 : i0; if (T.q.length > 2) { const y = T.q[T.i]; T.q[T.i] = x; if (++T.i >= T.q.length) T.i = 0; x = y; }
        x *= pk; B.a += ((x * fr + (B.px || 0) * (1 - (B.pf || 0))) - B.a) * ka; B.px = x; B.pf = fr; B.c += (B.a - B.c) * ka; B.e = Math.max(B.e * ke, B.c); const v = B.c * (1 + no * s.turb * .5) + B.e * no * (s.turb * .22 + this.crk * .5); // jet noise rides on each pulse
        const r = B.buf[B.i]; B.lp += (r - B.lp) * .55; const y = v - s.g * B.lp; B.buf[B.i] = y; if (++B.i >= B.buf.length) B.i = 0; out += y; side += b ? -y : y; }
      { const T = this.t, r = T.buf[T.i]; T.lp += (r - T.lp) * .42; const y = out - s.tg * T.lp; T.buf[T.i] = y; if (++T.i >= T.buf.length) T.i = 0; out = y; }
      out *= amp; this.dc = khp * (this.dc + out - this.dx); this.dx = out; out = this.dc; this.m1 += (out - this.m1) * km; this.m2 += (this.m1 - this.m2) * km; let m = this.m2, y = m * .52; for (const f of this.f) y += bp(f, m) * f.g; y += (m - this.pm) * 2.2; this.pm = m;
      // rasp: the sharp edge a hard-working exhaust puts on top
      const z = Math.tanh(out * 3.2); this.hy = khr * (this.hy + z - this.hx); this.hx = z; y += this.hy * s.rasp * (.10 + .55 * load) * (.35 + .65 * rn);
      this.ip *= 1 - .9 * ka; y += (bp(this.in, this.ip * (.85 + .3 * no)) + bp(this.in2, this.ip * no) * .28) * s.intake[0] * (.05 + .95 * load * load) * .62;
      // keep the low thump but let the upper orders through (small speakers only play those), then even out resonant peaks
      this.lf += (y - this.lf) * tilt; y = (y - this.lf * (s.lowCut ?? .62)) * 1.5; this.lv += (y * y - this.lv) * lvK; const G = want / Math.sqrt(this.lv + 1e-5); y *= Math.pow(G, .82) * .62;
      y = Math.tanh(y * s.drive * 1.25) / (s.drive * .92);
      if (s.whine) { this.gp += this.rpm / 60 * 9.13 / sr; if (this.gp > 1) this.gp -= 1; y += Math.sin(6.28318 * this.gp) * s.whine * rn * (.3 + .7 * load); }
      if (s.turbo) { this.whp += (1500 + 6400 * this.spool) * s.turbo[1] / sr; if (this.whp > 1) this.whp -= 1; y += (Math.sin(6.28318 * this.whp) * .42 + bp(this.tw, no) * .8) * s.turbo[0] * this.spool * this.spool; if (this.bov > .02) { this.bovT += 1 / sr; const fl = .55 + .45 * Math.cos(6.28318 * (this.bovT * 27 - this.bovT * this.bovT * 22)); y += bp(this.bv, no) * this.bov * s.bov * .55 * fl; this.bov *= 1 - 5.2 / sr; } }
      this.o1 = (this.o1 || 0) + (y - (this.o1 || 0)) * .62; y = this.o1; this.side += (side * amp - this.side) * .2; const sd = Math.tanh(this.side * .5) * .09; y *= s.vol; L[j] = y + sd * s.vol; R[j] = y - sd * s.vol; } }
}
root.EngineVoice = Voice; root.EngineSpec = SPEC;
if (typeof registerProcessor == 'function') registerProcessor('engine', class extends AudioWorkletProcessor { static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 1000, minValue: 0, maxValue: 12000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'on', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' }]; }
  constructor(o) { super(); this.v = new Voice(sampleRate, o.processorOptions && o.processorOptions.name); this.port.onmessage = e => { if (e.data == 'end') this.dead = 1; else this.v.set(e.data); }; }
  process(_, out, p) { if (this.dead) return false; const o = out[0]; if (p.on[0] < .5) return true; this.v.render(o[0], o[1] || o[0], o[0].length, p.rpm[0], p.load[0], p.cut[0] > .5); return true; } });
if (typeof module == 'object' && module.exports) module.exports = { Voice, SPEC };
})(typeof window == 'object' ? window : globalThis);
