'use strict';
/* The apron behind the menu: the evening sky, damp tarmac, strings of lamps and the player's car. It is all the game loads when it opens;
   a track is only read when a race on it starts, and thrown away again when the next one comes. */
(() => {
const R0 = 600; // the cars stand on a very wide circle, so everything that asks the road for a place finds one
G.STAGE = { id: 'stage', stage: 1, kind: 'stage', scene: 'stage', name: '', sub: '', km: 0, laps: 3, files: ['tracks/sky-sunset.js'], sky: 'sunset', tex: ['mac'], trees: [], SZ: 1024, lim: 40, bank: [0, 0], hills: 0,
  data: { pts: Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return [Math.cos(a) * R0, Math.sin(a) * R0]; }) },
  sun: [-2.7, 13], light: ['#ffb27c', 4.6], fog: .00125, fogS: [1, .46, .18], amb0: [.20, .17, .15], amb1: [.40, .50, .72], disc: [30, 19, 9], bounce: 'vec3(.085,.070,.062)', clr: 0, exp: 1.22, sunK: .9, hb: -9,
  // low hills in the haze, so that the tarmac does not simply end
  skyline: 'if(d.y<.06){float a=atan(d.x,d.z);for(int i=0;i<2;i++){float k=float(i),n=texture2D(uNoise,vec2(a*(.55+k*.5)+k*.37,.31+k*.4)).r*.75+texture2D(uNoise,vec2(a*2.3+k,.7)).g*.25;float h=mix(.030,.020,k)*smoothstep(.25,.80,n)+.003;c=mix(mix(c,skyL(normalize(vec3(d.x,.05,d.z)),5.)*mix(vec3(.62,.56,.66),vec3(.40,.34,.42),k),.80),c,smoothstep(h-.0006,h+.0006,d.y));}}' };
const slotAt = i => ({ s: -7 - i * 7.5, x: i % 2 ? 3 : -3 });
G.stageScene = D => { const THREE = G.THREE, T = G.T, M = G.M, W = G.world; G.tiles = []; G.floaters = []; G.lawn = null; G.hAt = () => 0;
  // ---------- tarmac ----------
  const wet = `vec3 fW=vFogW+cameraPosition;vec3 fa=texture2D(uNoise,fW.xz/47.).rgb,fb=texture2D(uNoise,fW.xz/8.3).rgb,fc=texture2D(uNoise,fW.xz/1.9).rgb;float fP=smoothstep(.50,.62,fa.r*.72+fb.r*.30-.02),fD=smoothstep(.22,.55,fa.g*.5+fb.g*.5);vec3 tN=vec3(0.,0.,.6);float fK=0.;`,
    look = `{vec2 u=fW.xz/2.6;vec3 tc=LT(txC(1,u),txC2(1,u));tN=LT(tN,txN2(1,u));float fr=exp(-length(vFogW)*.02);diffuseColor.rgb=vec3(.060,.057,.056)*mix(vec3(1.),tc,fr)*(.80+.40*fb.g)*mix(1.,.52,max(fP,fD*.7));fK=smoothstep(.10,.03,abs(fb.b-.03))*smoothstep(.55,.7,fa.b);diffuseColor.rgb*=1.-.35*fK;}`;
  const mat = G.lite ? G.lambert({}, { fn: s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', wet + look).replace('#include <emissivemap_fragment>', '{vec3 v=normalize(vFogW);float g=pow(1.-max(-v.y,0.),5.);totalEmissiveRadiance+=skyA(vec3(v.x,.35,v.z))*(.03+.8*g*mix(.35,1.,max(fP,fD*.5)));}'); } })
    : G.mat(new THREE.MeshStandardMaterial({ metalness: 0 }), s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', wet + look).replace('#include <roughnessmap_fragment>', 'float fR=1.-fP;float roughnessFactor=mix(.05,mix(clamp(tN.z*.5+.34,.4,.95),.26,fD),fR);')
      .replace('#include <normal_fragment_maps>', `{float k=(.10+.90*(1.-fP))*(1.-smoothstep(12.,60.,length(vFogW)));vec3 wn=normalize(vec3(tN.x*.55*k+(fc.g-.5)*.012,1.,tN.y*.55*k+(fc.r-.5)*.012));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`)
      .replace('#include <fog_fragment>', `{float cv=max(-normalize(vFogW).y,0.),F=.02+.98*pow(1.-cv,5.);gl_FragColor.a=1.-clamp(F*mix(mix(.35,.8,fD),1.25,fP),0.,.92);}\n#include <fog_fragment>`); });
  mat.defines = { ...mat.defines, NOGAP: '', SNOWK: '0.' };
  const p = new THREE.Vector3(); T.at(12, 0, p); const floor = new THREE.Mesh(new THREE.CircleGeometry(1900, 72).rotateX(-Math.PI / 2), mat); floor.position.set(p.x, 0, p.z); floor.receiveShadow = true; floor.renderOrder = 4; W.add(floor);
  // ---------- painted grid ----------
  const q = [], box = (s, x, w, l) => q.push({ g: new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m: T.frame(s, x, .006), c: [.62, .60, .57] });
  for (let i = 0; i < 8; i++) { const { s, x } = slotAt(i); box(s + 2.75, x, 2.5, .13); for (const e of [-1, 1]) box(s + 2.35, x + e * 1.2, .13, .9); }
  box(3, 0, 13.4, .32); for (const e of [-1, 1]) for (let s = -66; s < 60; s += 3) box(s + 1.5, e * 7.6, .14, 3);
  const paint = G.lambert({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }, { fn: s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{vec3 w=vFogW+cameraPosition;float n=texture2D(uNoise,w.xz/2.1).g*.6+texture2D(uNoise,w.xz/.63).g*.4;if(n<.36)discard;diffuseColor.rgb*=.55+.6*n;}'); } });
  const lines = new THREE.Mesh(G.merge(q), paint); lines.receiveShadow = true; lines.renderOrder = 4.5; W.add(lines);
  // ---------- poles and strings of lamps ----------
  const pole = [], wire = [], bulbs = []; const top = 6.6, row = (x, a, b) => { for (let s = a; s <= b; s += 13) { pole.push({ g: G.cyl(.055, .075, top, 8), m: T.frame(s, x, top / 2, 0, 1), c: [.035, .033, .036] }, { g: G.cyl(.34, .40, .16, 14), m: T.frame(s, x, .08, 0, 1), c: [.05, .048, .05] }); if (s + 13 <= b) string([s, x], [s + 13, x]); } };
  const at = (s, x, y) => { const v = new THREE.Vector3(); T.at(s, x, v); v.y = y; return v; }, string = ([s0, x0], [s1, x1], sag = 1.15) => { const a = at(s0, x0, top - .06), b = at(s1, x1, top - .06), n = 18, P = []; for (let i = 0; i <= n; i++) { const t = i / n, v = a.clone().lerp(b, t); v.y -= sag * 4 * t * (1 - t); P.push(v); } wire.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n, .011, 4), c: [.02, .02, .022] }); for (let i = 1; i < n; i++) if (i % 2) bulbs.push(P[i]); };
  row(-12, -48, 30); row(12, -48, 30); for (const s of [-48, -22, 4]) string([s, -12], [s + 13, 12], 1.7);
  const pm = new THREE.Mesh(G.merge([...pole, ...wire].map(e => ({ m: new THREE.Matrix4(), ...e }))), G.lambert({ vertexColors: true })); pm.castShadow = true; W.add(pm);
  const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 9.4, 4.2), fog: false }), bulbs.length); bulbs.forEach((v, i) => lm.setMatrixAt(i, M(v.x, v.y - .07, v.z))); lm.computeBoundingSphere(); W.add(lm);
};
})();
