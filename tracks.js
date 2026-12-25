'use strict';
/* Track list. Each entry holds what the menu shows plus the look, grip and scenery of one course.
   The heavy files (road, buildings, sky) are only downloaded when that track is chosen. */
{
const G = window.G, Q = (document.currentScript.src.split('?')[1] || ''), got = {};
G.load = f => got[f] ??= new Promise((ok, no) => { const e = document.createElement('script'); e.src = f + (Q ? '?' + Q : ''); e.onload = ok; e.onerror = () => { delete got[f]; e.remove(); no(Error('賽道下載失敗，請檢查網路後再試一次。')); }; document.head.append(e); });
const DASH = 'ln=max(ln,(1.-smoothstep(.075,.075+aa,abs(ao-2.5)))*smoothstep(0.,as,4.-mod(sd,11.))*step(12.,sd));';
const RED = 'vec3 kc=mix(vec3(.62,.035,.03),vec3(.82,.80,.76),kp);';

G.TRACKS = [
  { id: 'island', name: '海島落日', sub: '環島公路', km: 3.2, laps: 3, lv: 1, note: '懸崖、斜張橋、海邊小鎮', path: 'M19 11L23 10L28 9L34 8L40 8L45 7L51 7L57 8L62 8L67 9L71 10L76 12L79 14L83 16L86 19L88 22L90 25L91 29L92 32L92 36L91 39L89 41L87 44L84 46L83 48L82 50L81 53L81 55L82 58L84 60L86 62L89 64L91 66L92 69L94 72L94 75L94 78L93 80L91 83L89 86L86 88L83 89L79 89L75 90L71 89L68 88L65 86L61 85L58 84L55 84L52 84L49 85L45 86L42 87L39 89L36 91L33 92L29 93L25 92L21 92L18 90L15 88L12 86L10 83L9 80L8 77L9 74L9 71L11 68L13 66L16 65L18 63L20 61L21 59L21 56L21 54L20 51L18 49L15 47L12 45L10 42L8 39L7 36L6 32L6 29L6 26L7 23L8 20L9 17L11 15L13 13L16 12Z',
    files: ['tracks/island.js', 'tracks/scene-island.js', 'tracks/sky-sunset.js'], sky: 'sunset', scene: 'island', kind: 'island', SZ: 1536, lim: 8.9, bank: [7, .085], hills: 0,
    crests: [[335, 2.7, 22], [628, 1.6, 24], [2215, 2.1, 23], [2965, 2.6, 22]],
    sun: [Math.atan2(.80, -.60), 19], light: ['#ffc793', 5.2], skyK: 4, fog: .00068, fogS: [1, .5, .2], amb0: [.20, .17, .15], amb1: [.40, .50, .72], disc: [34, 24, 13], bounce: 'vec3(.115,.10,.085)', exp: 1.24, sunK: 1, riv: 0,
    road: { wet: ['.52', '.70', '1.'], lanes: DASH, kerb: RED, dirt: 'vec3(.24,.185,.125)' }, tint: ['#ff8a3d', '#0b4a50'] },

  { id: 'monza', name: '義大利・蒙札', sub: '皇家公園高速賽道', km: 5.8, laps: 2, lv: 2, note: '長直線、減速彎、老環道拱橋', path: 'M26 62L28 44L28 37L29 37L30 37L30 36L29 32L29 31L29 30L29 29L29 24L29 23L30 22L30 21L30 20L31 19L31 18L32 18L33 17L34 16L35 15L36 14L37 14L39 13L40 13L42 13L43 12L50 12L58 11L59 11L59 10L60 9L62 9L63 9L71 6L72 6L73 6L73 7L74 7L74 8L75 8L75 9L75 12L76 18L76 19L75 19L75 20L70 22L66 25L63 26L62 27L61 28L60 28L59 29L55 33L52 35L45 41L42 44L41 45L41 46L41 47L41 48L41 49L41 50L40 50L40 51L39 51L39 52L38 52L38 53L38 56L37 60L34 90L34 91L34 92L33 92L33 93L32 94L31 94L30 94L29 94L28 93L27 92L26 92L26 91L26 90L25 90L25 89L25 88L25 87L24 86L24 85L24 84L24 81L24 79L24 77L25 74L26 66Z',
    files: ['tracks/monza.js', 'tracks/scene-park.js', 'tracks/sky-day.js'], sky: 'day', scene: 'monza', kind: 'park', SZ: 2560, lim: 15.5, bank: [5, .055], hills: 5, rim: 22, minR: 19, pit: [-330, 300, 1, 18, 30], crests: [[1650, .9, 30], [3420, 1.2, 30]],
    sun: [Math.atan2(-.85, -.35), 36], light: ['#fff0d6', 5.0], skyK: 4.4, fog: .00042, fogS: [.55, .46, .32], amb0: [.17, .19, .12], amb1: [.42, .54, .76], disc: [40, 36, 28], bounce: 'vec3(.10,.115,.06)', exp: 1.16, sunK: .55, riv: .004,
    grass: ['vec3(.085,.165,.028)', 'vec3(.165,.245,.045)', 'vec3(.27,.27,.075)'], gravel: 'vec3(.56,.50,.41)',
    road: { wet: ['2.', '3.', '0.'], lanes: '', kerb: 'float k3=fract(sd/9.)*3.;vec3 kc=k3<1.?vec3(.60,.03,.03):k3<2.?vec3(.82,.81,.78):vec3(.03,.28,.09);', dirt: 'vec3(.12,.15,.06)' }, tint: ['#7fb8ea', '#2c5a24'] },

  { id: 'sepang', name: '馬來西亞・雪邦', sub: '熱帶雨後午後', km: 5.5, laps: 2, lv: 3, note: '寬彎、雙直線、傘形看台', path: 'M53 51L32 53L9 55L8 55L7 54L6 54L6 53L6 52L6 50L7 50L8 49L10 50L12 50L13 50L14 50L14 49L14 48L13 46L12 44L11 43L10 41L10 40L10 38L10 34L11 32L12 30L13 28L15 27L17 25L19 25L29 21L37 18L42 16L45 15L47 14L48 15L48 16L50 24L51 28L52 33L53 35L54 36L56 38L57 38L59 39L61 39L63 39L65 38L66 37L69 34L70 33L72 32L74 32L76 33L77 33L79 34L94 52L94 53L91 59L90 60L89 60L75 61L62 62L55 63L54 64L54 65L55 66L60 69L61 70L62 72L62 73L62 76L62 78L61 80L60 82L58 85L57 86L56 86L55 86L54 85L38 72L37 72L36 71L34 72L28 75L27 75L25 76L23 76L20 75L18 74L17 73L15 71L15 69L14 68L15 67L17 66L80 54L81 54L82 52L82 51L80 50L78 49Z',
    files: ['tracks/sepang.js', 'tracks/scene-park.js', 'tracks/sky-tropic.js'], sky: 'tropic', scene: 'sepang', kind: 'park', SZ: 1728, lim: 15.5, bank: [5, .06], hills: 9, rim: 34, minR: 19, pit: [-60, 330, 1, 18, 25], crests: [[2380, .9, 28], [4480, 1.0, 30]],
    sun: [Math.atan2(-.93, .37), 24], light: ['#ffdcA4', 4.8], skyK: 4.1, fog: .00072, fogS: [.8, .55, .25], amb0: [.17, .18, .12], amb1: [.40, .52, .62], disc: [38, 30, 17], bounce: 'vec3(.10,.105,.06)', exp: 1.20, sunK: .9, riv: -.012,
    grass: ['vec3(.050,.155,.024)', 'vec3(.115,.240,.035)', 'vec3(.21,.26,.055)'], gravel: 'vec3(.50,.37,.26)',
    road: { wet: ['.44', '.62', '1.'], lanes: '', kerb: 'vec3 kc=mix(vec3(.72,.50,.02),vec3(.02,.09,.32),kp);', dirt: 'vec3(.13,.15,.06)' }, tint: ['#f0c069', '#0d5a48'] },

  { id: 'banqiao', name: '板橋夜賽', sub: '新北街道賽', km: 4.8, laps: 2, lv: 4, note: '縣民大道、文化路、府中、新站路', path: 'M68 43L69 42L71 41L72 40L74 39L75 38L77 37L78 36L80 35L81 33L82 32L84 31L85 30L86 28L85 27L84 25L83 24L82 22L81 21L80 19L79 18L78 16L77 15L76 13L75 11L74 10L73 8L72 7L71 6L69 7L69 9L68 10L67 12L66 13L65 15L64 16L63 18L62 19L61 21L60 22L59 24L58 25L56 27L55 28L54 30L53 31L52 33L51 34L50 36L49 37L48 39L47 40L46 42L45 43L43 44L42 46L41 47L40 49L39 50L38 52L37 53L36 55L35 56L34 58L33 59L32 61L31 62L30 64L29 65L27 67L26 68L25 69L24 71L23 72L21 73L20 75L20 77L20 78L19 80L18 82L17 83L16 85L15 86L15 88L14 90L16 91L17 92L19 93L20 94L22 94L24 94L26 93L27 93L28 91L29 90L30 88L31 87L32 85L33 84L34 82L36 81L37 79L38 78L39 76L40 75L42 75L43 74L45 73L47 72L48 71L50 71L52 70L53 69L55 68L57 67L58 66L60 66L61 65L63 64L64 63L64 61L63 59L62 58L61 56L61 55L60 53L59 51L60 50L61 49L62 47L64 46L65 45L67 44Z',
    files: ['tracks/banqiao.js', 'tracks/scene-city.js', 'tracks/sky-night.js'], sky: 'night', scene: 'banqiao', kind: 'city', night: 1, SZ: 2048, lim: 8.9, bank: [2.2, .03], hills: 0, grip: .95,
    crests: [[640, 1.0, 26], [1660, 1.15, 27], [2360, 1.0, 26], [3700, 1.1, 26]], field: (x, z) => (G.fbm(x * .0036 + 3, z * .0036 + 9, 2) - .5) * 9,
    sun: [Math.atan2(.55, -.83), 33], light: ['#9db6ff', .30], skyK: .40, fog: .00115, fogS: [0, 0, 0], amb0: [.050, .040, .042], amb1: [.030, .040, .080], disc: [.5, .5, .42], bounce: 'vec3(.035,.026,.022)', exp: 1.42, sunK: 0, riv: .045,
    text: '牛肉麵珍珠奶茶早餐店藥局眼鏡書局麵包坊鍋貼水餃豆花理髮廳小吃熱炒火便當咖啡花店五金行鐘錶當鋪診所牙醫補習班機車行洗衣旅社水果冰滷味臭豆腐雞排停車場板橋夜賽縣民大道二段生路文化一南門街館前西中山新站橋車站市政府宮慈惠',
    road: { wet: ['.40', '.64', '1.'],
      // city markings: double yellow centre line, dashed lanes, zebra crossings, stop lines, waiting boxes for scooters, yellow box junctions
      lanes: `float cc=vR.w;vec3 yl=vec3(.78,.50,.04);float op=smoothstep(20.,21.,cc);float dy=(1.-smoothstep(.06,.06+aa,abs(ao-.13)))*op;ln*=op;ln=max(ln,(1.-smoothstep(.065,.065+aa,abs(ao-3.7)))*step(mod(sd,10.),4.)*op);
        ln=max(ln,step(10.6,cc)*step(cc,14.)*step(.45,fract(o/.92))*step(ao,7.2));ln=max(ln,step(15.,cc)*step(cc,15.4)*step(ao,7.));ln=max(ln,(step(18.8,cc)*step(cc,19.)+step(15.,cc)*step(cc,19.)*step(abs(ao-3.7),.08))*step(ao,7.));
        float bx=step(cc,8.6)*step(ao,7.2)*(1.-smoothstep(.07,.07+aa*1.4,min(abs(fract((o+sd)/2.6)-.5),abs(fract((o-sd)/2.6)-.5))*2.6));dy=max(dy,bx*.8);as1=mix(as1,yl,dy*wear);rRough=mix(rRough,.5,dy);`,
      kerb: RED, dirt: 'vec3(.3)' },
    skyline: 'if(d.y<.09&&d.y>-.02){float az=atan(d.x,d.z)*34.;float id=floor(az),h=fract(sin(id*91.7)*4375.);float top=.010+.034*h*h+.012*fract(sin(floor(az*.31)*17.)*911.);if(d.y<top){vec2 w=vec2(fract(az)*7.,d.y*900.);float on=step(.60,fract(sin(dot(floor(w)+id*7.,vec2(12.9,78.2)))*43758.));c=mix(c,vec3(.018,.016,.030),.85)+on*vec3(.85,.60,.32)*.30*step(.2,fract(w.x))*step(.35,fract(w.y));}}', tint: ['#5b3b8c', '#0c1030'] },
];
// the same Banqiao streets on a clear morning
{ const i = G.TRACKS.findIndex(t => t.id == 'banqiao'), N = G.TRACKS[i]; G.TRACKS.splice(i, 0, { ...N, id: 'banqiao-day', dataId: 'banqiao', name: '板橋白天', title: '板橋街道賽', sub: '新北街道賽・晴天', lv: 3, note: '板橋車站、市政府、慈惠宮、老街屋',
    files: ['tracks/banqiao.js', 'tracks/scene-city.js', 'tracks/sky-day.js'], sky: 'day', night: 0, grip: 1, em: .14,
    sun: [Math.atan2(.62, .55), 43], light: ['#fff0da', 5.0], skyK: 4.2, fog: .00062, fogS: [.50, .44, .34], amb0: [.20, .19, .17], amb1: [.50, .56, .66], disc: [40, 36, 28], bounce: 'vec3(.16,.15,.135)', exp: 1.10, sunK: .5,
    road: { ...N.road, wet: ['2.', '3.', '0.'] }, text: N.text + '白天賽',
    skyline: 'if(d.y<.09&&d.y>-.02){float az=atan(d.x,d.z)*34.;float id=floor(az),h=fract(sin(id*91.7)*4375.);float top=.010+.034*h*h+.012*fract(sin(floor(az*.31)*17.)*911.);if(d.y<top){vec2 w=vec2(fract(az)*7.,d.y*900.);c=mix(c,mix(vec3(.40,.44,.50),vec3(.52,.53,.54),h)*(.92+.08*step(.35,fract(w.y))),.55);}}', tint: ['#ffb36b', '#3f78a8'] }); }
G.trackById = id => G.TRACKS.find(t => t.id == id) || G.TRACKS[0];

// swap the world for another track
G.setTrack = async (id, say = () => 0) => { const D = G.trackById(id), THREE = G.THREE; if (G.D == D) return D;
  await say('下載賽道', 12); await Promise.all(D.files.map(G.load)); D.data = window.TRACKS[D.dataId || D.id];
  const im = new Image(); im.src = window.SKY[D.sky]; await im.decode(); const t = new THREE.Texture(im); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  if (D.text) await Promise.race([document.fonts.load("900 80px 'Noto Sans TC'", D.text).catch(() => 0), new Promise(r => setTimeout(r, 2500))]);
  if (G.D) G.clear(); G.D = null; G.U.uSky.value?.dispose(); G.U.uSky.value = t; G.setLook(D); G.post.exp = D.exp; G.post.sunK = D.sunK;
  const names = ['鋪設路面', '布置場景', '校正避震']; for (let i = 0; i < G.builds.length; i++) { await say(names[i], 26 + i * 22); G.builds[i](D); }
  G.D = D; await say('暖車中', 90); return D; };
}
