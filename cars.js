'use strict';
/* The garage: who each car is and how it drives. The models themselves are in cars/ (their authors and licences are in README).
   This is a fan-made game: no maker's badge or logo is drawn, model names belong to their owners and only say which car is meant.
   W: wheel layout, z: body length, ex: exhaust tips, seat: cabin offset; metres, z forward. */
{
const G = window.G;
G.CARS = [
  { id: 'r34', name: 'Skyline GT-R R34', mk: 'Nissan', cls: 'JDM', eng: 'RB26 直列六缸雙渦輪・四驅', note: '人稱「戰神」，中段加速兇、彎中穩', st: [4, 5, 4, 3], pw: 1.06, mu: 1.0, dr: 1, trac: 1.10, snd: 'rb26', col: '#1547b8', plate: 'GTR-0034', turbo: 1,
    W: { x: 0.709, xf: 0.709, xr: 0.709, zf: 1.376, zr: -1.284, r: 0.324, rf: 0.324 }, z: [-2.3, 2.3], seat: 0.12, ex: [[0.42, 0.28, -1.94]] },
  { id: 'r35', name: 'GT-R R35', mk: 'Nissan', cls: 'JDM', eng: 'VR38 V6 雙渦輪・四驅', note: '「東瀛戰神」接班人，寬體改裝，起步與出彎最猛', st: [5, 5, 4, 2], pw: 1.08, mu: 1.01, dr: .92, trac: 1.14, snd: 'vr38', col: '#a3a8ae', plate: 'GTR-0035', turbo: 1,
    W: { x: 0.811, xf: 0.781, xr: 0.811, zf: 1.407, zr: -1.34, r: 0.352, rf: 0.351 }, z: [-2.39, 2.39], seat: 0.18, ex: [[0.63, 0.34, -2.24], [-0.63, 0.34, -2.24]] },
  { id: 'a80', name: 'Supra A80', mk: 'Toyota', cls: 'JDM', eng: '2JZ 直列六缸單渦輪・後驅', note: '人稱「牛魔王」，馬力大、尾速快，出彎要控油', st: [5, 4, 3, 4], pw: 1.09, mu: .985, dr: 1.06, snd: 'jz', col: '#ea5a00', plate: 'JZA-0080', turbo: 1,
    W: { x: 0.746, xf: 0.746, xr: 0.746, zf: 1.303, zr: -1.241, r: 0.332, rf: 0.332 }, z: [-2.26, 2.26], seat: 0.3, ex: [[0.5, 0.27, -1.97]] },
  { id: 'fd', name: 'RX-7 FD3S', mk: 'Mazda', cls: 'JDM', eng: '13B 雙轉子雙渦輪・後驅', note: '轉速拉得最高，車身輕、甩尾靈活', st: [4, 4, 4, 5], pw: 1.02, mu: .995, dr: 1.12, snd: 'rot', col: '#f5b800', plate: 'FDS-0013', turbo: 1,
    W: { x: 0.731, xf: 0.731, xr: 0.731, zf: 1.305, zr: -1.14, r: 0.327, rf: 0.327 }, z: [-2.15, 2.15], seat: 0.2, ex: [[-0.52, 0.29, -1.94]] },
  { id: 'evo', name: 'Lancer Evolution IX', mk: 'Mitsubishi', cls: 'JDM', eng: '4G63 直列四缸渦輪・四驅', note: '大家叫它「EVO 九代」，彎道最快，收油會放炮', st: [3, 5, 5, 3], pw: 1.0, mu: 1.022, dr: .98, trac: 1.14, dirt: .60, snd: 'g63', col: '#c4121a', plate: 'EVO-0009', turbo: 1,
    W: { x: 0.735, xf: 0.735, xr: 0.735, zf: 1.34, zr: -1.299, r: 0.31, rf: 0.31 }, z: [-2.245, 2.245], seat: 0.18, ex: [[-0.45, 0.27, -1.84]] },
  { id: 'gc8', name: 'Impreza WRX STI', mk: 'Subaru', cls: 'JDM', eng: 'EJ 水平對臥四缸渦輪・四驅', note: '人稱「硬皮鯊」，五門掀背款，拉力血統，路外也能跑', st: [3, 5, 4, 4], pw: 1.0, mu: 1.0, dr: 1.05, trac: 1.15, dirt: .55, snd: 'ej', col: '#0a2f9e', plate: 'WRX-0555', turbo: 1,
    W: { x: 0.77, xf: 0.77, xr: 0.77, zf: 1.222, zr: -1.382, r: 0.33, rf: 0.33 }, z: [-2.207, 2.207], seat: 0.42, ex: [[0.56, 0.34, -1.77], [0.44, 0.34, -1.82], [-0.44, 0.34, -1.82], [-0.56, 0.34, -1.77]] },
  { id: 'ek9', name: 'Civic Type R EK9', mk: 'Honda', cls: 'JDM', eng: 'B16B 直列四缸 VTEC・前驅', note: '喜美 K8 經典款，VTEC 一開聲音就變，過彎靈巧', st: [2, 3, 5, 2], pw: .95, mu: 1.04, dr: .88, drag: .94, snd: 'b16', col: '#f3f1ea', plate: 'EKN-0009',
    W: { x: 0.754, xf: 0.72, xr: 0.754, zf: 1.223, zr: -1.409, r: 0.308, rf: 0.308 }, z: [-2.09, 2.09], seat: 0.35, ex: [[-0.39, 0.24, -2.0]] },
  { id: 'ae86', name: 'AE86 Trueno', mk: 'Toyota', cls: 'JDM', eng: '4A-GE 直列四缸 16 氣門・後驅', note: '「八六」豆腐車，輕、窄、好甩，山路之王', st: [2, 3, 4, 5], pw: .93, mu: 1.03, dr: 1.18, drag: .93, snd: 'age', col: '#f0eee6', plate: 'AEH-0086',
    W: { x: 0.702, xf: 0.702, xr: 0.702, zf: 1.257, zr: -1.144, r: 0.295, rf: 0.295 }, z: [-2.103, 2.103], seat: 0.25, ex: [[0.45, 0.32, -1.97]] },
  { id: 'e30', name: 'M3 E30', mk: 'BMW', cls: '德系', eng: 'S14 直列四缸自然進氣・後驅', note: '初代 M3，房車賽傳奇，前後平衡，好上手', st: [3, 4, 5, 4], pw: 1.0, mu: 1.025, dr: 1.10, snd: 's14', col: '#c21a1e', plate: 'BMW-0030',
    W: { x: 0.708, xf: 0.695, xr: 0.708, zf: 1.406, zr: -1.18, r: 0.31, rf: 0.31 }, z: [-2.172, 2.172], seat: 0.18, ex: [[0.47, 0.22, -2.09], [0.39, 0.22, -2.09]] },
  { id: 'p930', name: '911 Turbo 930', mk: 'Porsche', cls: '跑車', eng: '水平對臥六缸單渦輪・後置後驅', note: '鯨尾老 911，出彎牽引力強，收油容易甩尾', st: [4, 5, 3, 4], pw: 1.04, mu: 1.0, dr: 1.06, trac: 1.12, snd: 'f6t', col: '#27a9d8', plate: 'PTB-0930', turbo: 1,
    W: { x: 0.776, xf: 0.757, xr: 0.776, zf: 1.227, zr: -1.044, r: 0.314, rf: 0.314 }, z: [-2.145, 2.145], seat: 0.22, ex: [[0.5, 0.29, -2.06], [0.6, 0.26, -1.9]] },
  { id: 'gallardo', name: 'Gallardo LP560', mk: 'Lamborghini', cls: '跑車', eng: 'V10 自然進氣・中置四驅', note: '人稱「小牛」，高轉尖嘯，彎中最黏', st: [4, 4, 5, 2], pw: 1.02, mu: 1.03, dr: .92, snd: 'v10', col: '#4fb81c', plate: 'LBO-0560',
    W: { x: 0.808, xf: 0.803, xr: 0.808, zf: 1.106, zr: -1.438, r: 0.32, rf: 0.315 }, z: [-2.172, 2.172], seat: 0.35, ex: [[0.67, 0.34, -2.09], [0.55, 0.34, -2.09], [-0.55, 0.34, -2.07], [-0.67, 0.34, -2.03]] },
  { id: 'veneno', name: 'Veneno', mk: 'Lamborghini', cls: '跑車', eng: 'V12 自然進氣・中置四驅', note: '用「大牛」底子打造的限量車，極速最高、聲音最霸氣', st: [5, 5, 3, 2], pw: 1.085, mu: .99, dr: .96, trac: 1.06, drag: .95, snd: 'v12', col: '#8d9399', plate: 'LBV-0700',
    W: { x: 0.85, xf: 0.85, xr: 0.85, zf: 1.222, zr: -1.458, r: 0.355, rf: 0.331 }, z: [-2.51, 2.51], seat: -0.02, ex: [[0.05, 0.42, -2.28], [-0.05, 0.42, -2.28]] },
];
const WAS = { lieyang: 'gallardo', canglang: 'veneno', haiyan: 'p930', yecha: 'r34', xuanren: 'fd', xuesun: 'gc8', shanmao: 'ae86', e46: 'e30', gt3: 'p930', huracan: 'gallardo', aventador: 'veneno' }; // ids in older saves
G.carById = id => G.CARS.find(c => c.id == (WAS[id] || id)) || G.CARS[0];
}
