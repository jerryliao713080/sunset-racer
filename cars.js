'use strict';
/* The garage: who each car is and how it drives. The models themselves are in cars/ (their authors and licences are in README).
   This is a fan-made game: no maker's badge or logo is drawn, model names belong to their owners and only say which car is meant.
   W: wheel layout, z: body length, ex: exhaust tips, seat: cabin offset; metres, z forward. */
{
const G = window.G;
G.CARS = [
  { id: 'r34', name: 'Skyline GT-R R34', mk: 'Nissan', cls: 'JDM', eng: $t('RB26 直列六缸雙渦輪・四驅'), note: $t('人稱「戰神」，中段加速兇、彎中穩'), hp: [280, 6800], nm: [392, 4400], kg: 1560, wb: 2.665, dw: 'AWD', ng: 6, red: 8000, t100: 4.9, top: 268, mu: 1.0, lag: 0.22, dr: 1, snd: 'rb26', col: '#1547b8', plate: 'GTR-0034', turbo: 1,
    W: { x: 0.709, xf: 0.709, xr: 0.709, zf: 1.376, zr: -1.284, r: 0.324, rf: 0.324 }, z: [-2.3, 2.3], seat: 0.12, ex: [[0.42, 0.28, -1.94]] },
  { id: 'r35', name: 'GT-R R35', mk: 'Nissan', cls: 'JDM', eng: $t('VR38 V6 雙渦輪・四驅'), note: $t('「東瀛戰神」接班人，寬體改裝，起步與出彎最猛'), hp: [480, 6400], nm: [588, 4200], kg: 1740, wb: 2.78, dw: 'AWD', ng: 6, red: 7200, t100: 3.6, top: 292, mu: 1.03, lag: 0.12, qs: .05, dr: .92, snd: 'vr38', col: '#a3a8ae', plate: 'GTR-0035', turbo: 1,
    W: { x: 0.811, xf: 0.781, xr: 0.811, zf: 1.407, zr: -1.34, r: 0.352, rf: 0.351 }, z: [-2.39, 2.39], seat: 0.18, ex: [[0.63, 0.34, -2.24], [-0.63, 0.34, -2.24]] },
  { id: 'a80', name: 'Supra A80', mk: 'Toyota', cls: 'JDM', eng: $t('2JZ 直列六缸單渦輪・後驅'), note: $t('人稱「牛魔王」，馬力大、尾速快，出彎要控油'), hp: [280, 5600], nm: [431, 3600], kg: 1510, wb: 2.55, dw: 'RWD', ng: 6, red: 7300, t100: 5.0, top: 276, mu: 0.985, lag: 0.34, dr: 1.06, snd: 'jz', col: '#ea5a00', plate: 'JZA-0080', turbo: 1,
    W: { x: 0.746, xf: 0.746, xr: 0.746, zf: 1.303, zr: -1.241, r: 0.332, rf: 0.332 }, z: [-2.26, 2.26], seat: 0.3, ex: [[0.5, 0.27, -1.97]] },
  { id: 'fd', name: 'RX-7 FD3S', mk: 'Mazda', cls: 'JDM', eng: $t('13B 雙轉子雙渦輪・後驅'), note: $t('轉速拉得最高，車身輕、甩尾靈活'), hp: [280, 6500], nm: [314, 5000], kg: 1280, wb: 2.425, dw: 'RWD', ng: 5, red: 8900, t100: 5.3, top: 262, mu: 1.02, lag: 0.2, dr: 1.12, snd: 'rot', col: '#f5b800', plate: 'FDS-0013', turbo: 1,
    W: { x: 0.731, xf: 0.731, xr: 0.731, zf: 1.305, zr: -1.14, r: 0.327, rf: 0.327 }, z: [-2.15, 2.15], seat: 0.2, ex: [[-0.52, 0.29, -1.94]] },
  { id: 'evo', name: 'Lancer Evolution IX', mk: 'Mitsubishi', cls: 'JDM', eng: $t('4G63 直列四缸渦輪・四驅'), note: $t('大家叫它「EVO 九代」，彎道最快，收油會放炮'), hp: [280, 6500], nm: [400, 3000], kg: 1410, wb: 2.625, dw: 'AWD', ng: 6, red: 7700, t100: 5.0, top: 255, mu: 1.035, lag: 0.18, dr: .98, dirt: .60, snd: 'g63', col: '#c4121a', plate: 'EVO-0009', turbo: 1,
    W: { x: 0.735, xf: 0.735, xr: 0.735, zf: 1.34, zr: -1.299, r: 0.31, rf: 0.31 }, z: [-2.245, 2.245], seat: 0.18, ex: [[-0.45, 0.27, -1.84]] },
  { id: 'gc8', name: 'Impreza WRX STI', mk: 'Subaru', cls: 'JDM', eng: $t('EJ 水平對臥四缸渦輪・四驅'), note: $t('人稱「硬皮鯊」，五門掀背款，拉力血統，路外也能跑'), hp: [280, 6500], nm: [353, 4000], kg: 1270, wb: 2.52, dw: 'AWD', ng: 5, red: 7600, t100: 5.2, top: 252, mu: 1.005, lag: 0.24, dr: 1.05, dirt: .55, snd: 'ej', col: '#0a2f9e', plate: 'WRX-0555', turbo: 1,
    W: { x: 0.77, xf: 0.77, xr: 0.77, zf: 1.222, zr: -1.382, r: 0.33, rf: 0.33 }, z: [-2.207, 2.207], seat: 0.42, ex: [[0.56, 0.34, -1.77], [0.44, 0.34, -1.82], [-0.44, 0.34, -1.82], [-0.56, 0.34, -1.77]] },
  { id: 'ek9', name: 'Civic Type R EK9', mk: 'Honda', cls: 'JDM', eng: $t('B16B 直列四缸 VTEC・前驅'), note: $t('喜美 K8 經典款，VTEC 一開聲音就變，過彎靈巧'), hp: [185, 8200], nm: [160, 7500], kg: 1050, wb: 2.62, dw: 'FWD', ng: 5, red: 8700, t100: 6.7, top: 240, mu: 1.045, lag: 0, vt: 5800, dr: .88, snd: 'b16', col: '#f3f1ea', plate: 'EKN-0009',
    W: { x: 0.754, xf: 0.72, xr: 0.754, zf: 1.223, zr: -1.409, r: 0.308, rf: 0.308 }, z: [-2.09, 2.09], seat: 0.35, ex: [[-0.39, 0.24, -2.0]] },
  { id: 'ae86', name: 'AE86 Trueno', mk: 'Toyota', cls: 'JDM', eng: $t('4A-GE 直列四缸 16 氣門・後驅'), note: $t('「八六」豆腐車，輕、窄、好甩，山路之王'), hp: [130, 6600], nm: [149, 5200], kg: 940, wb: 2.4, dw: 'RWD', ng: 5, red: 8100, t100: 8.5, top: 230, mu: 1.02, lag: 0, dr: 1.18, snd: 'age', col: '#f0eee6', plate: 'AEH-0086',
    W: { x: 0.702, xf: 0.702, xr: 0.702, zf: 1.257, zr: -1.144, r: 0.295, rf: 0.295 }, z: [-2.103, 2.103], seat: 0.25, ex: [[0.45, 0.32, -1.97]] },
  { id: 'e30', name: 'M3 E30', mk: 'BMW', cls: $t('德系'), eng: $t('S14 直列四缸自然進氣・後驅'), note: $t('初代 M3，房車賽傳奇，前後平衡，好上手'), hp: [200, 6750], nm: [240, 4750], kg: 1200, wb: 2.565, dw: 'RWD', ng: 5, red: 7800, t100: 6.7, top: 245, mu: 1.03, lag: 0, dr: 1.10, snd: 's14', col: '#c21a1e', plate: 'BMW-0030',
    W: { x: 0.708, xf: 0.695, xr: 0.708, zf: 1.406, zr: -1.18, r: 0.31, rf: 0.31 }, z: [-2.172, 2.172], seat: 0.18, ex: [[0.47, 0.22, -2.09], [0.39, 0.22, -2.09]] },
  { id: 'p930', name: '911 Turbo 930', mk: 'Porsche', cls: $t('跑車'), eng: $t('水平對臥六缸單渦輪・後置後驅'), note: $t('鯨尾老 911，出彎牽引力強，收油容易甩尾'), hp: [300, 5500], nm: [412, 4000], kg: 1300, wb: 2.272, dw: 'RR', ng: 4, red: 7400, t100: 5.2, top: 265, mu: 0.985, lag: 0.42, dr: 1.06, snd: 'f6t', col: '#27a9d8', plate: 'PTB-0930', turbo: 1,
    W: { x: 0.776, xf: 0.757, xr: 0.776, zf: 1.227, zr: -1.044, r: 0.314, rf: 0.314 }, z: [-2.145, 2.145], seat: 0.22, ex: [[0.5, 0.29, -2.06], [0.6, 0.26, -1.9]] },
  { id: 'gallardo', name: 'Gallardo LP560', mk: 'Lamborghini', cls: $t('跑車'), eng: $t('V10 自然進氣・中置四驅'), note: $t('人稱「小牛」，高轉尖嘯，彎中最黏'), hp: [560, 8000], nm: [540, 6500], kg: 1410, wb: 2.56, dw: 'AWD', ng: 6, red: 8600, t100: 3.7, top: 308, mu: 1.045, lag: 0, qs: .09, dr: .92, snd: 'v10', col: '#4fb81c', plate: 'LBO-0560',
    W: { x: 0.808, xf: 0.803, xr: 0.808, zf: 1.106, zr: -1.438, r: 0.32, rf: 0.315 }, z: [-2.172, 2.172], seat: 0.35, ex: [[0.67, 0.34, -2.09], [0.55, 0.34, -2.09], [-0.55, 0.34, -2.07], [-0.67, 0.34, -2.03]] },
  { id: 'veneno', name: 'Veneno', mk: 'Lamborghini', cls: $t('跑車'), eng: $t('V12 自然進氣・中置四驅'), note: $t('用「大牛」底子打造的限量車，極速最高、聲音最霸氣'), hp: [750, 8400], nm: [690, 5500], kg: 1450, wb: 2.7, dw: 'AWD', ng: 7, red: 8700, t100: 2.8, top: 322, mu: 1.05, lag: 0, qs: .05, dr: .96, snd: 'v12', col: '#8d9399', plate: 'LBV-0700',
    W: { x: 0.85, xf: 0.85, xr: 0.85, zf: 1.222, zr: -1.458, r: 0.355, rf: 0.331 }, z: [-2.51, 2.51], seat: -0.02, ex: [[0.05, 0.42, -2.28], [-0.05, 0.42, -2.28]] },
];
/* How each car goes, worked out from its data sheet (PS and Nm with their revs, kilos, wheelbase, driven wheels; rounded factory figures).
   A real 0-100 of 3 to 9 seconds would feel asleep next to a sideways bus, so the spread is kept but squeezed: every car gets the same
   treatment, and the first gear pull and the drag are solved so that the numbers on the select screen are what the car really does. */
const { clamp, lerp, ss } = G, TR = { AWD: 1.16, RR: 1.08, RWD: 1, FWD: .94 }, GAM = .24;
const tq = (c, r) => { const [hp, rp] = c.hp, [nm, rt] = c.nm, tp = Math.min(1, hp * 7023.5 / rp / nm), lo = c.lag ? .42 : .56, r0 = c.red * .15; let t = r <= rt ? 1 - (1 - lo) * Math.pow(clamp((rt - r) / (rt - r0), 0, 1), 1.8) : r <= rp ? 1 - (1 - tp) * Math.pow((r - rt) / (rp - rt), 1.6) : tp * (1 - .45 * Math.pow((r - rp) / (c.red - rp + 400), 2)); if (c.vt && r < c.vt) t *= .84; return 1 - (1 - t) * .55; };
const gearAt = (p, u) => { let g = 0; while (g < p.tops.length - 1 && u > p.tops[g] * .975) g++; return g; };
// engine pull in m/s2 at road speed u in gear g
G.pull = (p, u, g = gearAt(p, u)) => p.cap * Math.pow(p.tops[0] / p.tops[g], GAM) * tq(p.c, clamp(u / p.tops[g], .18, 1.02) * p.c.red);
const sprint = (p, v1) => { let u = 0, t = 0; const h = .01; while (u < v1 && t < 40) { u += Math.max(0, Math.min(G.pull(p, u), p.room) - p.drag * u * u - .12) * h; t += h; } return t; };
G.perf = c => { if (c.perf) return c.perf; const top = c.top / 3.6, n = c.ng, t0 = lerp(16.5, 20, clamp((c.top - 230) / 92, 0, 1)) * (n < 5 ? 1.25 : 1), tN = top * 1.03, p = { c, top, mu: c.mu, trac: TR[c.dw], room: .60 * 1.9 * 9.81 * TR[c.dw], lag: c.lag || 0, qs: c.qs || .13, rmin: c.wb * 3.2, resp: Math.pow(c.kg / 1350, .4), kg: c.kg, tops: Array.from({ length: n }, (_, i) => t0 * Math.pow(tN / t0, Math.pow(i / (n - 1), .9))), cap: 10, drag: .0012 };
  const want = 1.35 + .225 * c.t100; let a = 4, b = 15.6; for (let i = 0; i < 16; i++) { p.cap = (a + b) / 2; p.drag = 0; p.drag = (G.pull(p, top) - .12) / (top * top); sprint(p, 27.78) > want ? a = p.cap : b = p.cap; } p.s100 = sprint(p, 27.78); p.s200 = sprint(p, 55.56); return c.perf = p; };
/* How close ordinary driving gets to the best possible lap, car against car, in per cent more time than the R34 needs on a dry road: dry, rain, snow.
   Two kinds of simulated driver took every car round the circuits. Rivals are paced with it, so that no car is a lost cause and none a sure win. */
const HARD = { r34: [0, 4.5, -1.5], r35: [0.4, 2.2, -3.7], a80: [1.2, 2.8, -3.4], fd: [0.9, 0.8, -4.7], evo: [-0.1, 3.5, -1.6], gc8: [0, 3.7, -1.9], ek9: [1.7, 0.9, -5.4], ae86: [0.1, 3.7, -0.3], e30: [0.4, 3.8, -2.1], p930: [0.6, 3.2, -3.2], gallardo: [0.3, 1.7, -4.5], veneno: [0, 1.4, -4.4] };
G.tuneUp = (p, a, b = a) => a || b ? { ...p, cap: p.cap * (1 + .018 * a), drag: p.drag * (1 - .005 * a), mu: p.mu * (1 + .010 * b) } : p; // engine and tyre upgrade levels (0 to 6)
G.hard = (p, wx) => Math.exp((HARD[p.c.id] || HARD.r34)[wx == 'rain' ? 1 : wx == 'snow' ? 2 : 0] / 100);
// the same car, brought most of the way to another car's pace (rivals drive in the player's class)
G.perfNear = (c, to, k) => { const a = G.perf(c), b = to; return { ...a, cap: lerp(a.cap, b.cap, k) * 1, drag: lerp(a.drag, b.drag, k), mu: lerp(a.mu, b.mu, k), tops: b.tops, c: b.c, top: lerp(a.top, b.top, k) }; };
G.CARS.forEach(c => { const p = G.perf(c); c.st = [clamp(Math.round((c.top - 222) / 22) + 1, 1, 5), clamp(Math.round((3.4 - p.s100) / .27 + .6), 1, 5), clamp(Math.round((c.mu - .985) / .0165) + 1, 1, 5) - (c.kg > 1500 && c.mu < 1.02 ? 0 : 0), clamp(Math.round((c.dr - .88) / .07) + 1, 1, 5)]; });
/* Types for a fair race: every car starts from the same data sheet, and each type gives something up for what it is good at.
   t gearing and top speed, c engine pull, tr launch traction, mu grip, rs time to turn the wheel, rm turning circle,
   sc speed lost in bends, ng nitro refill, nk nitro burn. BOP (balance of performance) is a last trim of the engine, in thousandths,
   for each road and weather, worked out by letting the same drivers race every type until they all needed the same time. */
G.TUNES = [
  { id: 'even', n: $t('均衡'), up: $t('沒有弱點，什麼路都好開'), dn: $t('也沒有特別強的地方'), x: {} },
  { id: 'launch', n: $t('起步'), up: $t('起步和出彎衝得快'), dn: $t('極速比較低'), x: { t: .93, c: 1.07, tr: 1.08 } },
  { id: 'top', n: $t('極速'), up: $t('直線尾速最高'), dn: $t('起步慢，出彎要等'), x: { t: 1.07, c: .93, tr: .91 } },
  { id: 'grip', n: $t('抓地'), up: $t('彎道黏，煞車短'), dn: $t('轉向慢，過彎掉速多'), x: { mu: 1.04, rs: 1.15, rm: 1.08, sc: 1.6, c: .97 } },
  { id: 'agile', n: $t('靈活'), up: $t('轉向快、迴轉小，過彎少掉速'), dn: $t('抓地少，進彎要早點減速'), x: { mu: .965, rs: .80, rm: .85, sc: .40, c: 1.03 } },
  { id: 'nitro', n: $t('氮氣'), up: $t('氮氣回得快一倍，噴得更久'), dn: $t('沒噴的時候引擎比較弱'), x: { ng: 2, nk: .86, c: .96 } },
];
const BOP = {
  'akina:down': [5, 33, -52, 88, -46, 5, 33, -88, 127, -46, 55, 33, -64, 233, -5],
  'akina:up': [-4, 21, -56, 58, -62, -4, 21, -84, 90, -25, -4, 21, -56, 137, -30],
  banqiao: [70, -38, -10, 9, -23, 70, -38, -34, 29, -23, 131, -67, -30, 39, -30],
  barcelona: [56, -12, -34, 74, 5, 56, -12, -74, 175, 30, 105, -31, -44, 157, -8],
  canyon: [130, -82, 0, -4, -49, 139, -82, -25, 36, -8, 154, -108, -18, 15, -27],
  'cross:down': [40, -5, -68, 76, -20, 33, -5, -106, 125, -48, 78, -5, -53, 106, -20],
  'cross:up': [50, -4, -46, 70, -9, 21, 8, -84, 130, -9, 50, -16, -46, 90, -9],
  island: [117, -81, -8, 18, -33, 114, -78, -58, 67, -48, 180, -96, -24, 48, -48],
  monza: [95, -46, -7, 8, -30, 82, -41, -27, 32, -29, 120, -64, -20, 38, -29],
  mugello: [63, -5, -31, 91, -18, 33, -5, -58, 108, -37, 85, -22, -43, 121, -9],
  paris: [74, -41, -22, 18, -1, 74, -35, -49, 55, -20, 103, -50, -22, 38, -29],
  qingshui: [111, -67, -20, 18, -52, 111, -67, -41, 52, -58, 157, -88, -29, 48, -32],
  sepang: [43, -9, -57, 41, -47, 43, 9, -76, 109, -34, 43, -9, -57, 131, -42],
  sf: [115, -76, -13, 2, -31, 115, -68, -34, 43, -31, 146, -92, -28, 32, -31],
  spa: [94, -27, -17, 42, -59, 62, -27, -61, 55, -59, 94, -48, -30, 61, -12],
  taipei: [42, -7, -13, 10, -40, 42, -15, -37, 38, 4, 81, -28, -20, 40, 13],
  'taroko:down': [45, -27, -42, 64, -21, 45, -19, -81, 117, -21, 56, -27, -42, 94, -33],
  'taroko:up': [42, -21, -40, 57, -18, 33, -10, -81, 99, -24, 59, -21, -40, 76, -18],
  tokyo: [48, -9, -32, 36, 0, 48, -9, -52, 72, 0, 74, -35, -42, 66, -39],
  'wuling:down': [13, 30, -106, 201, -33, 13, 30, -129, 277, -33, 61, 17, -85, 151, -33],
  'wuling:up': [0, 27, -87, 126, -18, 0, 27, -98, 145, -18, 9, -2, -75, 156, -18],
  'akina:rt': [0, 27, -54, 73, -54, 0, 27, -86, 108, -36, 26, 27, -60, 185, -18],
  'wuling:rt': [6, 28, -96, 164, -26, 6, 28, -114, 211, -26, 35, 8, -80, 154, -26],
  'cross:rt': [45, -4, -57, 73, -14, 27, 2, -95, 128, -28, 64, -10, -50, 98, -14],
  'taroko:rt': [44, -24, -41, 60, -20, 39, -14, -81, 108, -22, 58, -24, -41, 85, -26],
};
G.tuneById = id => G.TUNES.find(t => t.id == id) || G.TUNES[0];
G.tuned = (p, id, road, wx) => { const T = G.tuneById(id), x = { t: 1, c: 1, tr: 1, mu: 1, rs: 1, rm: 1, sc: 1, ng: 1, nk: 1, ...T.x }, i = G.TUNES.indexOf(T); if (!i) return p; if (wx == 'snow') { x.tr = (1 + x.tr) / 2; x.mu = (1 + x.mu) / 2; } // on snow there is little grip to trade, so half the difference
  const k = 1 + ((BOP[road] || [])[{ dry: 0, rain: 1, snow: 2 }[wx || 'dry'] * 5 + i - 1] || 0) / 1000, q = { ...p, top: p.top * x.t, tops: p.tops.map(v => v * x.t), cap: p.cap * x.c, trac: p.trac * x.tr, room: p.room * x.tr * x.mu, mu: p.mu * x.mu, resp: p.resp * x.rs, rmin: p.rmin * x.rm, scr: x.sc, ng: x.ng, nk: x.nk };
  q.drag = (G.pull(q, q.top) - .12) / (q.top * q.top); q.cap *= k; return q; };
const WAS = { lieyang: 'gallardo', canglang: 'veneno', haiyan: 'p930', yecha: 'r34', xuanren: 'fd', xuesun: 'gc8', shanmao: 'ae86', e46: 'e30', gt3: 'p930', huracan: 'gallardo', aventador: 'veneno' }; // ids in older saves
G.carById = id => G.CARS.find(c => c.id == (WAS[id] || id)) || G.CARS[0];
}
