'use strict';
/* Engine sound. Each engine type is a set of recordings at steady revs (see snd/ and README for their author), cut into loops
   that start at the same crank angle. One crank-angle clock reads the two nearest recordings, so revs glide without beating;
   throttle, induction, turbo and exhaust pops are layered on top, tuned per car.
   The same file runs as an AudioWorklet, as a fallback on the page, and in Node for tests. */
(root => {
// set: recording family; k: order ratio (a V10 fires 5 times a turn, the V12 recordings 6); eq: [Hz, Q, gain]
const SPEC = {
  rb26: { set: 'i6', idle: 950, red: 8000, tops: [18, 30, 43, 56, 70, 85], eq: [[190, .9, .5], [760, 1.3, .9], [2300, 1.4, 1.5]], drive: 1.5, air: .10, turbo: [.030, 1.05], bov: 1, flut: 26, pops: .30 },
  jz: { set: 'i6', idle: 850, red: 7300, tops: [19, 32, 45, 58, 72, 86], eq: [[140, .8, 1.0], [430, 1.1, .9], [1500, 1.3, .6]], drive: 1.7, air: .08, turbo: [.046, .84], bov: 1.1, flut: 19, pops: .36 },
  s54: { set: 'i6', idle: 900, red: 8200, tops: [18, 29, 42, 55, 69, 84], eq: [[320, 1.0, .5], [980, 1.4, 1.3], [2900, 1.5, 1.9]], drive: 1.3, air: .16, pops: .22 },
  vr38: { set: 'i6', idle: 800, red: 7200, tops: [17, 28, 40, 53, 67, 83], eq: [[120, .8, 1.1], [300, 1.0, .9], [1150, 1.2, .8]], drive: 1.9, air: .12, turbo: [.040, 1.2], bov: .7, flut: 31, pops: .28 },
  b16: { set: 'i4', idle: 900, red: 8700, tops: [17, 29, 43, 58, 80], eq: [[260, 1.0, .4], [880, 1.4, 1.0], [2500, 1.5, 1.4]], drive: 1.3, air: .20, vtec: 5700, pops: .22 },
  g63: { set: 'i4', idle: 900, red: 7700, tops: [16, 27, 40, 54, 69, 85], eq: [[170, .9, 1.0], [520, 1.2, 1.1], [1700, 1.3, .7]], drive: 1.9, air: .10, turbo: [.040, 1.0], bov: 1, flut: 24, pops: .60 },
  age: { set: 'i4', idle: 950, red: 8100, tops: [16, 27, 39, 53, 76], eq: [[330, 1.1, .7], [1150, 1.5, 1.3], [3000, 1.6, 1.3]], drive: 1.4, air: .24, pops: .26 },
  s14: { set: 'i4', idle: 900, red: 7800, tops: [17, 29, 42, 56, 78], eq: [[230, 1.0, .8], [720, 1.3, 1.2], [2200, 1.5, 1.2]], drive: 1.5, air: .22, pops: .30 },
  ej: { set: 'b4', idle: 800, red: 7600, tops: [16, 27, 40, 54, 70, 85], eq: [[130, .8, .8], [380, 1.1, .8], [1300, 1.2, .8]], drive: 1.5, air: .09, turbo: [.034, .92], bov: .9, flut: 22, pops: .40 },
  rot: { set: 'i4', idle: 1100, red: 8900, tops: [18, 31, 47, 64, 85], eq: [[480, 1.3, 1.1], [1500, 1.4, 1.6], [3500, 1.6, 1.3]], drive: 3.2, air: .16, lump: 1, turbo: [.032, 1.15], bov: .8, flut: 28, pops: .62 },
  v10: { set: 'v12', k: 5 / 6, idle: 950, red: 8600, tops: [17, 28, 40, 53, 67, 84], eq: [[230, .9, .7], [820, 1.2, .9], [2400, 1.4, 1.4]], drive: 1.6, air: .14, pops: .34 },
  v12: { set: 'v12', idle: 900, red: 8700, tops: [19, 31, 44, 58, 72, 87], eq: [[180, .8, .9], [600, 1.1, .7], [1900, 1.3, 1.0]], drive: 1.4, air: .12, pops: .30 },
  f6t: { set: 'f6', idle: 900, red: 7400, tops: [17, 30, 45, 62, 84], eq: [[150, .9, 1.0], [620, 1.2, 1.1], [2000, 1.4, .8]], drive: 1.7, air: .10, turbo: [.042, .88], bov: .8, flut: 20, pops: .42 },
  f6: { set: 'f6', idle: 950, red: 9200, tops: [17, 28, 40, 53, 67, 84], eq: [[260, 1.0, .7], [1250, 1.4, 1.1], [3300, 1.6, 1.7]], drive: 1.4, air: .20, pops: .24 } };
const tables = {}; // name -> [{rpm, n (samples per crank cycle), len, d}]
const unpack = (name, s) => { if (tables[name]) return tables[name]; const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = (i > 127 ? i - 256 : i) / 127; LUT[i] = Math.sign(v) * (Math.pow(256, Math.abs(v)) - 1) / 255 * s.pk; } const b = s.d, T = []; let o = 0; for (const [rpm, n, c] of s.t) { const len = n * c, d = new Float32Array(len + 3); for (let i = 0; i < len; i++) d[i + 1] = LUT[b[o++] & 255]; d[0] = d[len]; d[len + 1] = d[1]; d[len + 2] = d[2]; T.push({ rpm, n, c, len, d }); } return tables[name] = T; };

class Voice {
  constructor(sr, name) { this.sr = sr; this.seed = 0x2545F491; this.set(name); }
  set(name) { const s = this.s = SPEC[name] || SPEC.v10, sr = this.sr; this.name = name; this.ph = Math.abs(this.rnd2 || 0); this.rpm = s.idle; this.ld = 0; this.ct = 1; this.spool = 0; this.wh = this.wh2 = 0; this.bov = 0; this.bovT = 0; this.pop = 0; this.popL = 0; this.l1 = this.l2 = this.a1 = this.a2 = this.hx = this.hy = this.dx = this.dc = 0; this.vt = 0; this.dr = 0; this.env = 0;
    const bq = (f, q) => { const w = 2 * Math.PI * Math.min(f, sr * .42) / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }; // band-pass, unity at the centre
    this.f = s.eq.map(([f, q, g]) => ({ ...bq(f, q), g })); this.in = bq(s.vtec ? 1050 : 820, .8); this.bv = bq(2500, 1.1); this.tw = bq(5200, .9); this.pp = bq(330, .8); this.pq = bq(1400, .7); }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x | 0; return (x | 0) / 2147483648; }
  // rpm and load are targets for this block; cut = 1 while the ignition is cut for a gear change
  render(L, R, n, rpmT, loadT, cut) { const s = this.s, sr = this.sr, T = tables[s.set]; if (!T) { L.fill(0); R.fill(0); return; } const bp = (f, x) => { const y = f.b * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; return f.y1 = y; };
    const kr = 1 - Math.exp(-1 / (.016 * sr)), kl = 1 - Math.exp(-1 / (.030 * sr)), kc = 1 - Math.exp(-1 / (.005 * sr)), K = s.k || 1;
    if (s.bov && this.was > .6 && loadT < .3 && this.spool > .45) { this.bov = this.spool; this.bovT = 0; } if (this.was > .6 && loadT < .3 && this.rpm > s.red * .55) this.popL = .9; this.was = loadT;
    const rn = Math.min(1.05, this.rpm / s.red), spT = loadT * Math.min(1, Math.max(0, (rn - .24) * 2.2)); this.spool += (spT - this.spool) * (1 - Math.exp(-n / sr / (spT > this.spool ? .45 : .17))); this.popL = Math.max(0, this.popL - n / sr);
    const vt = s.vtec ? Math.min(1, Math.max(0, (this.rpm - s.vtec) / 350)) * this.ld : 0; this.vt += (vt - this.vt) * .2;
    // steady revs still wander a little, more so at idle
    this.dr += (this.rnd() - this.dr) * .02; const wob = 1 + this.dr * (.010 + .05 * Math.max(0, .35 - rn));
    // the two recordings around these revs; blend only near the middle so each keeps its own character
    const tr = this.rpm * K; let i = 0; while (i < T.length - 2 && tr > T[i + 1].rpm) i++; const A = T[i], B = T[i + 1]; let w = Math.min(1, Math.max(0, ((tr - A.rpm) / (B.rpm - A.rpm) - .2) / .6)); w = w * w * (3 - 2 * w); const nm = 1 / Math.pow(w * w + (1 - w) * (1 - w), .22), wa = (1 - w) * nm, wb = w * nm;
    const ld = this.ld, fc = 700 + (900 + 8200 * rn) * (.10 + .90 * ld), km = 1 - Math.exp(-2 * Math.PI * Math.min(fc, sr * .3) / sr), vol = (.40 + .60 * ld) * (.62 + .38 * Math.min(1, rn * 1.15)), dr = s.drive * (.55 + .75 * ld) * (1 + .35 * this.vt), eqk = .25 + .75 * ld, kh = Math.exp(-2 * Math.PI * 34 / sr), popP = s.pops * (this.popL > 0 && ld < .4 ? 1 : 0) * 26 / sr, lump = (s.lump ? .85 : .25) * Math.max(0, 1 - rn * 3.2);
    for (let j = 0; j < n; j++) { this.rpm += (rpmT - this.rpm) * kr; this.ld += (loadT - this.ld) * kl; this.ct += ((cut ? .10 : 1) - this.ct) * kc; const inc = this.rpm * wob * K / 120 / sr; this.ph += inc; if (this.ph > 1e6) this.ph -= 1e6; let x = 0;
      if (wa > .001) { const t = A, p = (this.ph % t.c) * t.n, q = p | 0, f = p - q, d = t.d, y0 = d[q], y1 = d[q + 1], y2 = d[q + 2] || 0, y3 = d[q + 3] || 0; x += wa * (y1 + .5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)))); }
      if (wb > .001) { const t = B, p = (this.ph % t.c) * t.n, q = p | 0, f = p - q, d = t.d, y0 = d[q], y1 = d[q + 1], y2 = d[q + 2] || 0, y3 = d[q + 3] || 0; x += wb * (y1 + .5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)))); }
      if (lump) x *= 1 - lump * (.5 + .5 * Math.sin(this.ph * 6.28318 / (s.lump ? 1.5 : 2)));
      const no = this.rnd(); this.env += (Math.abs(x) - this.env) * .02;
      let y = x; for (const f of this.f) y += bp(f, x) * f.g * eqk; y *= this.ct; // tuned exhaust
      y = Math.tanh(y * dr * 2.6) / (1.15 + .55 * dr); this.l1 += (y - this.l1) * km; this.l2 += (this.l1 - this.l2) * km; y = this.l1 * .35 + this.l2 * .65;
      y += bp(this.in, no * this.env * 4 + x * .7) * s.air * ld * (1 + 1.3 * this.vt) * (.4 + .6 * rn); // intake roar
      y *= vol;
      // unburnt fuel lighting up in the pipe when the throttle shuts
      if (popP && Math.abs(this.rnd()) < popP) this.pop = Math.max(this.pop, .5 + .5 * Math.abs(this.rnd())); if (this.pop > .003) { const q = no * this.pop; y += (bp(this.pp, q) * 2.2 + bp(this.pq, q) * .9) * .55; this.pop *= 1 - 95 / sr; }
      let sd = 0; if (s.turbo) { this.wh += (1900 + 6200 * this.spool) * s.turbo[1] / sr; if (this.wh > 1) this.wh -= 1; const hs = bp(this.tw, no); y += (Math.sin(6.28318 * this.wh) * .30 + hs * 1.1) * s.turbo[0] * this.spool * this.spool; sd = hs * s.turbo[0] * this.spool * .5; if (this.bov > .02) { this.bovT += 1 / sr; const fl = .45 + .55 * Math.cos(6.28318 * (this.bovT * s.flut - this.bovT * this.bovT * s.flut * .8)); y += bp(this.bv, no) * this.bov * s.bov * .42 * fl; this.bov *= 1 - 5.5 / sr; } }
      this.dc = kh * (this.dc + y - this.dx); this.dx = y; y = this.dc * 1.25; L[j] = y + sd; R[j] = y - sd; } }
}
root.EngineVoice = Voice; root.EngineSpec = SPEC; root.EngineUnpack = unpack;
if (typeof registerProcessor == 'function') registerProcessor('engine', class extends AudioWorkletProcessor { static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 1000, minValue: 0, maxValue: 12000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'cut', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }, { name: 'on', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' }]; }
  constructor(o) { super(); this.v = new Voice(sampleRate, o.processorOptions && o.processorOptions.name); this.port.onmessage = e => { const m = e.data; if (m == 'end') this.dead = 1; else if (m.set) unpack(m.set, m.s); else this.v.set(m); }; }
  process(_, out, p) { if (this.dead) return false; const o = out[0]; if (p.on[0] < .5) return true; this.v.render(o[0], o[1] || o[0], o[0].length, p.rpm[0], p.load[0], p.cut[0] > .5); return true; } });
if (typeof module == 'object' && module.exports) module.exports = { Voice, SPEC, unpack };
})(typeof window == 'object' ? window : globalThis);
