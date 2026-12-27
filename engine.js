'use strict';
/* Engine sound, made from recordings of real cars (authors and licences: snd/LICENSE.txt). Each recording family is a set of short
   loops at steady revs, one row on the throttle and one off it, all starting at the same crank angle with the same phases.
   One crank-angle clock reads the loops nearest to the revs, so the pitch glides and the beats never clash; what is not on the
   recordings (turbo, blow-off valve, pops, intake) is laid on top, quietly.
   The same file runs as an AudioWorklet, as a fallback on the page, and in Node for tests. */
(root => {
// set: recording family; k: beats against the recording (a V12 fires 6 times a turn, the V10 recordings 5);
// f: size of the pipes (above 1 deeper, below 1 brighter, the revs stay the same); eq: [Hz, Q, how much to add]; lv: loudness on the throttle, off it and at idle, set so that every car is as loud as the next
const SPEC = {
  rb26: { set: 'i6', f: 1, lv: [0.81, 0.89, 1.69], idle: 950, red: 8000, tops: [18, 30, 43, 56, 70, 85], eq: [[210, .9, .25], [2100, 1.0, .45]], drive: .9, air: .10, turbo: [.05, 1.0], bov: 1, flut: 24, pops: .30 },
  jz: { set: 'i6', f: 1.14, lv: [1.00, 0.94, 1.71], idle: 850, red: 7300, tops: [19, 32, 45, 58, 72, 86], eq: [[150, .8, .55], [430, 1.0, .35]], drive: 1.1, air: .08, turbo: [.07, .82], bov: 1.1, flut: 18, pops: .36 },
  vr38: { set: 'v6', f: 1.06, lv: [1.06, 0.98, 1.03], idle: 800, red: 7200, tops: [17, 28, 40, 53, 67, 83], eq: [[130, .8, .45], [1150, 1.1, .3]], drive: 1.1, air: .10, turbo: [.06, 1.12], bov: .7, flut: 28, pops: .28 },
  b16: { set: 'b4n', f: .84, lv: [0.61, 0.69, 1.09], idle: 900, red: 8700, tops: [17, 29, 43, 58, 80], eq: [[900, 1.2, .35], [2700, 1.2, .5]], drive: .8, air: .18, vtec: 5700, pops: .22 },
  g63: { set: 'b4s', f: .96, lv: [1.28, 1.19, 1.07], idle: 900, red: 7700, tops: [16, 27, 40, 54, 69, 85], eq: [[560, 1.1, .4], [1800, .9, .5]], drive: 1.2, air: .10, turbo: [.07, .96], bov: 1, flut: 22, pops: .60 },
  age: { set: 'b4n', f: 1.05, lv: [0.78, 0.65, 1.02], idle: 950, red: 8100, tops: [16, 27, 39, 53, 76], eq: [[1200, 1.3, .55], [3000, 1.3, .35]], drive: .9, air: .22, pops: .26 },
  s14: { set: 'b4n', f: 1.08, lv: [0.85, 0.69, 1.05], idle: 900, red: 7800, tops: [17, 29, 42, 56, 78], eq: [[240, 1.0, .3], [760, 1.2, .5]], drive: 1, air: .18, pops: .30 },
  ej: { set: 'bx', f: 1.12, lv: [1.17, 1.06, 2.33], idle: 800, red: 7600, tops: [16, 27, 40, 54, 70, 85], eq: [[380, 1.0, .3], [950, .8, .55], [2300, 1, .45]], drive: 1, air: .08, turbo: [.05, .9], bov: .9, flut: 20, pops: .40 },
  rot: { set: 'b4s', f: .86, lv: [1.15, 1.13, 1.26], idle: 1100, red: 8900, tops: [18, 31, 47, 64, 85], eq: [[480, 1.2, .35], [1500, 1.2, .55]], drive: 2.2, air: .14, lump: 1, turbo: [.05, 1.08], bov: .8, flut: 25, pops: .62 },
  v10: { set: 'v10', f: 1, lv: [0.86, 0.75, 1.20], idle: 950, red: 8600, tops: [17, 28, 40, 53, 67, 84], eq: [[330, .9, .25], [1300, .9, .3], [2900, .9, .6]], drive: .9, air: .10, pops: .34 },
  v12: { set: 'v10', k: 1.2, f: .97, lv: [0.75, 0.65, 1.06], idle: 900, red: 8700, tops: [19, 31, 44, 58, 72, 87], eq: [[640, 1.0, .3], [2300, .9, .5]], drive: .8, air: .09, pops: .30 },
  f6t: { set: 'i6', f: .88, lv: [0.89, 0.99, 1.60], idle: 900, red: 7400, tops: [17, 30, 45, 62, 84], eq: [[190, .9, -.25], [640, 1.0, .7], [1700, 1.2, .3]], drive: 1.1, air: .12, turbo: [.06, .86], bov: .7, flut: 18, pops: .42 } };
const tables = {}; // name -> { on, off }: [{ rpm, n (samples in one engine cycle), c (cycles), d }]
const unpack = (name, s) => { if (tables[name]) return tables[name]; const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = (i > 127 ? i - 256 : i) / 127; LUT[i] = Math.sign(v) * (Math.pow(256, Math.abs(v)) - 1) / 255 * s.pk; } const b = s.d, T = []; let o = 0; for (const [rpm, n, c] of s.t) { const len = n * c, d = new Float32Array(len + 3); for (let i = 0; i < len; i++) d[i + 1] = LUT[b[o++] & 255]; d[0] = d[len]; d[len + 1] = d[1]; d[len + 2] = d[2]; T.push({ rpm, n, c, d }); } return tables[name] = { on: T.slice(0, s.on), off: T.slice(s.on) }; };
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// one loop at crank angle p, in cycles
const read = (t, p) => { const c = t.c, u = (p - c * Math.floor(p / c)) * t.n, q = u | 0, f = u - q, d = t.d, y0 = d[q], y1 = d[q + 1], y2 = d[q + 2], y3 = q + 3 < d.length ? d[q + 3] : y2; return y1 + .5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0))); };
// the two loops around these revs and how far we are from one to the other
const pick = (T, r, o) => { let i = 0; while (i < T.length - 2 && r > T[i + 1].rpm) i++; const A = T[i], B = T[i + 1]; o.a = A; o.b = B; o.w = step(.12, .88, Math.log(r / A.rpm) / Math.log(B.rpm / A.rpm)); return o; };

class Voice {
  constructor(sr, name) { this.sr = sr; this.seed = 0x2545F491; this.pa = {}; this.pb = {}; this.set(name); }
  set(name) { const s = this.s = SPEC[name] || SPEC.v10, sr = this.sr; this.name = name; this.ph = 0; this.o0 = 0; this.o1 = 0; this.jx = 0; this.jn = 9; this.rpm = s.idle; this.ld = 0; this.ct = 1; this.spool = 0; this.wh = 0; this.bov = 0; this.bovT = 0; this.pop = 0; this.popL = 0; this.l1 = this.l2 = this.dx = this.dc = 0; this.vt = 0; this.dr = 0; this.env = 0; this.mx = 0; this.was = 0; this.bs = 0;
    const bq = (f, q) => { const w = 2 * Math.PI * Math.min(f, sr * .42) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }; // band-pass, unity at the centre
    this.f = s.eq.map(([f, q, g]) => ({ ...bq(f, q), g })); this.in = bq(s.vtec ? 1050 : 820, .8); this.bv = bq(2100, .9); this.tw = bq(3400, 2.2); this.pp = bq(300, .8); this.pq = bq(1300, .7); }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x | 0; return (x | 0) / 2147483648; }
  // rpm and load are targets for this block; cut = 1 while the ignition is cut for a gear change
  render(L, R, n, rpmT, loadT, cut) { const s = this.s, sr = this.sr, T = tables[s.set]; if (!T) { L.fill(0); R.fill(0); return; } const bp = (f, x) => { const y = f.b * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; return f.y1 = y; };
    const kr = 1 - Math.exp(-1 / (.016 * sr)), kl = 1 - Math.exp(-1 / (.035 * sr)), kc = 1 - Math.exp(-1 / (.007 * sr)), K = s.k || 1;
    if (s.bov && this.was > .6 && loadT < .3 && this.spool > .45) { this.bov = this.spool; this.bovT = 0; } if (this.was > .6 && loadT < .3 && this.rpm > s.red * .55) this.popL = .9; this.was = loadT;
    const rn = Math.min(1.05, this.rpm / s.red), spT = loadT * Math.min(1, Math.max(0, (rn - .24) * 2.2)); this.spool += (spT - this.spool) * (1 - Math.exp(-n / sr / (spT > this.spool ? .45 : .17))); this.popL = Math.max(0, this.popL - n / sr);
    const vt = s.vtec ? Math.min(1, Math.max(0, (this.rpm - s.vtec) / 350)) * this.ld : 0; this.vt += (vt - this.vt) * .2;
    this.dr += (this.rnd() - this.dr) * .02; const wob = 1 + this.dr * (.006 + .04 * Math.max(0, .3 - rn)); // steady revs still wander a little, more so at idle
    const tr = this.rpm * K * s.f, On = T.on, Of = T.off, A = pick(On, tr, this.pa), B = pick(Of, tr, this.pb), ld = this.ld;
    // each row where it was recorded: no full throttle far below its first loop, no closed throttle far above its last
    let m = Math.max(ld * step(On[0].rpm * .55, On[0].rpm * .95, tr), .75 * step(Of[Of.length - 1].rpm * 1.05, Of[Of.length - 1].rpm * 1.35, tr)); const m0 = this.mx, dm = (m - m0) / n; this.mx = m;
    const na = 1 / Math.pow(A.w * A.w + (1 - A.w) * (1 - A.w), .14), a0 = (1 - A.w) * na, a1 = A.w * na, nb = 1 / Math.pow(B.w * B.w + (1 - B.w) * (1 - B.w), .18), b0 = (1 - B.w) * nb, b1 = B.w * nb, useA = m > .002 || m0 > .002, useB = m < .998 || m0 < .998;
    const mix = p => (useA ? ((a0 > .002 ? a0 * read(A.a, p) : 0) + (a1 > .002 ? a1 * read(A.b, p) : 0)) * wa : 0) + (useB ? ((b0 > .002 ? b0 * read(B.a, p) : 0) + (b1 > .002 ? b1 * read(B.b, p) : 0)) * wb : 0); let wa = 0, wb = 0;
    const fc = 1500 + 2600 * rn + (3200 + 5200 * rn) * ld, km = 1 - Math.exp(-2 * Math.PI * Math.min(fc, sr * .3) / sr), lv = s.lv || [1, 1, 1], vol = (ld * lv[0] + (1 - ld) * .36 * (lv[2] + (lv[1] - lv[2]) * step(.13, .34, rn))) * (.60 + .40 * Math.min(1, rn * 1.1)) * (1 + .15 * this.vt), kb = 1 - Math.exp(-2 * Math.PI * 120 / sr), dr = s.drive * (.26 + .20 * ld) * (1 + .25 * this.vt), dn = .40 / Math.tanh(dr * 1.35), eqk = .4 + .6 * ld, kh = Math.exp(-2 * Math.PI * 34 / sr), popP = s.pops * (this.popL > 0 && ld < .4 ? 1 : 0) * 22 / sr, lump = s.lump ? .8 * Math.max(0, 1 - rn * 3.2) : 0;
    for (let j = 0; j < n; j++) { this.rpm += (rpmT - this.rpm) * kr; this.ld += (loadT - this.ld) * kl; this.ct += ((cut ? .30 : 1) - this.ct) * kc; const inc = this.rpm * wob * K / 120 / sr; this.ph += inc; if (this.ph > 1e5) this.ph -= 1e5; m = m0 + dm * j; wa = Math.sqrt(m); wb = Math.sqrt(1 - m);
      // now and then go on from another place in the loops, a whole number of cycles away, so that no pattern can be heard to repeat
      if (this.jx > 0) { this.jx -= inc; if (this.jx <= 0) { this.o0 = this.o1; this.jx = 0; this.jn = 5 + 9 * Math.abs(this.rnd()); } } else if ((this.jn -= inc) < 0) { this.o1 = Math.abs(this.rnd() * 97) | 0; this.jx = 1; }
      let x = mix(this.ph + this.o0); if (this.jx > 0) { const u = this.jx, z = mix(this.ph + this.o1); x = (x * u + z * (1 - u)) * (1 + .5 * u * (1 - u)); }
      if (lump) x *= 1 - lump * (.5 + .5 * Math.sin(this.ph * 6.28318 / 1.5));
      const no = this.rnd(); this.env += (Math.abs(x) - this.env) * .02;
      let y = x; for (const f of this.f) y += bp(f, x) * f.g * eqk; if (this.vt > .01) y += bp(this.in, x) * .35 * this.vt; y *= this.ct;
      y = Math.tanh(y * dr) * dn; this.l1 += (y - this.l1) * km; this.l2 += (this.l1 - this.l2) * km; y = this.l1 * .5 + this.l2 * .5; this.bs += (y - this.bs) * kb; y -= .4 * this.bs; // less of what a phone cannot play
      if (!s.vtec) y += bp(this.in, no * this.env) * s.air * .5 * ld * (.3 + .7 * rn); // intake
      y *= vol;
      // unburnt fuel lighting up in the pipe when the throttle shuts
      if (popP && Math.abs(this.rnd()) < popP) this.pop = Math.max(this.pop, .4 + .5 * Math.abs(this.rnd())); if (this.pop > .003) { const q = no * this.pop; y += (bp(this.pp, q) * 2.2 + bp(this.pq, q) * .8) * .5; this.pop *= 1 - 95 / sr; }
      let sd = 0; if (s.turbo) { const sp = this.spool; this.wh += (1500 + 3300 * sp) * s.turbo[1] / sr; if (this.wh > 1) this.wh -= 1; const hs = bp(this.tw, no); y += (Math.sin(6.28318 * this.wh) * .07 + hs * .9) * s.turbo[0] * sp * sp; sd = hs * s.turbo[0] * sp * .4; if (this.bov > .02) { this.bovT += 1 / sr; const fl = .55 + .45 * Math.cos(6.28318 * (this.bovT * s.flut - this.bovT * this.bovT * s.flut * .8)); y += bp(this.bv, no) * this.bov * s.bov * .26 * fl * Math.min(1, this.bovT * 60); this.bov *= 1 - 6.5 / sr; } }
      this.dc = kh * (this.dc + y - this.dx); this.dx = y; y = this.dc * 1.25; L[j] = y + sd; R[j] = y - sd; } }
}
root.EngineVoice = Voice; root.EngineSpec = SPEC; root.EngineUnpack = unpack;
if (typeof registerProcessor == 'function') registerProcessor('engine', class extends AudioWorkletProcessor { static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 1000, minValue: 0, maxValue: 12000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'on', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' }]; }
  constructor(o) { super(); this.v = new Voice(sampleRate, o.processorOptions && o.processorOptions.name); this.port.onmessage = e => { const m = e.data; if (m == 'end') this.dead = 1; else if (m.set) unpack(m.set, m.s); else this.v.set(m); }; }
  process(_, out, p) { if (this.dead) return false; const o = out[0]; if (p.on[0] < .5) return true; this.v.render(o[0], o[1] || o[0], o[0].length, p.rpm[0], p.load[0], p.cut[0] > .5); return true; } });
if (typeof module == 'object' && module.exports) module.exports = { Voice, SPEC, unpack };
})(typeof window == 'object' ? window : globalThis);
