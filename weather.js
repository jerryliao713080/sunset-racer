'use strict';
/* Weather: turns any track into a rainy or snowy version (light, haze, grip, puddles, snow cover) and draws the falling drops and flakes */
{
const G = window.G, made = G.wxMade = {};
G.WX = [['dry', $t('原本')], ['rain', $t('下雨')], ['snow', $t('下雪')]];
G.wxKey = (id, w) => id + (w && w != 'dry' ? ':' + w : '');
G.weather = (D, w) => { if (!w || w == 'dry') return D; const k = G.wxKey(D.rec || D.id, w); if (made[k]) return made[k]; const N = D.night, R = w == 'rain', mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  return made[k] = { ...D, wx: w, key: k, ...(N ? {} : { sky: 'grey', files: [...D.files.filter(f => !f.includes('/sky-')), 'tracks/sky-grey.js'], bounce: R ? 'vec3(.060,.064,.068)' : 'vec3(.36,.39,.43)' }), skyG: N ? (R ? .9 : 1.5) : R ? .60 : .95, grey: N ? .30 : 0, snowy: R ? 0 : 1, em: N ? D.em : Math.max(D.em ?? 1, .5),
    light: [N ? D.light[0] : R ? '#cfd8e4' : '#e3ebf6', N ? D.light[1] * .6 : R ? .55 : 1.5], fog: Math.max(D.fog * (R ? 1.9 : 2.3), R ? .00125 : .0015), fogS: [0, 0, 0], disc: [0, 0, 0],
    amb0: N ? D.amb0 : mix(D.amb0, R ? [.13, .14, .15] : [.34, .37, .42], .8), amb1: N ? mix(D.amb1, [.05, .06, .10], R ? .2 : .6) : R ? [.27, .31, .36] : [.52, .58, .68], exp: D.exp * (N ? 1 : R ? 1.32 : 1.02), sunK: 0,
    road: { ...D.road, wet: R ? ['.30', '.62', '1.'] : ['.62', '.80', '.55'] } }; };

G.parts.push(() => { const THREE = G.THREE, n = G.low ? 700 : 1500, r = G.rng(91), g = new THREE.InstancedBufferGeometry(), o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = r();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const U = { uC: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uK: { value: new THREE.Vector4() }, uT: { value: 0 } }, off = [0, 0, 0], dir = new THREE.Vector3();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aO;uniform vec3 uC,uOff,uR;uniform vec4 uK;uniform float uT;varying vec3 vP;const vec3 B=vec3(34.,18.,34.);
      void main(){vec3 q=aO.xyz*B+uOff;if(uK.x>.5)q+=vec3(sin(uT*1.3+aO.w*40.),0.,cos(uT*1.1+aO.w*60.))*.5;vec3 p=mod(q-uC,B)-B*.5;vec3 a=(viewMatrix*vec4(uC+p,1.)).xyz;float z=max(-a.z,.1);
        vec3 b=(viewMatrix*vec4(uR*uK.y,0.)).xyz;float wd=uK.z*(.6+.8*aO.w)+z*.0007;if(length(b)<wd)b=vec3(0.,wd,0.);vec3 sd=normalize(cross(b,a)+vec3(1e-5))*wd;vec3 v=a+sd*position.x+b*position.y*(uK.x>.5?1.:.5+.5*aO.w);
        vP=vec3(position.xy,smoothstep(.8,3.,z)*smoothstep(17.,11.,length(p)));gl_Position=projectionMatrix*vec4(v,1.);}`,
    fragmentShader: `varying vec3 vP;uniform vec4 uK;uniform float uT;uniform vec3 uCol;void main(){float a=uK.x>.5?smoothstep(1.,.35,length(vP.xy)):(1.-abs(vP.x))*smoothstep(1.,.2,abs(vP.y));gl_FragColor=vec4(uCol,a*vP.z*uK.w);}` }));
  U.uCol = { value: new THREE.Color() }; m.frustumCulled = false; m.renderOrder = 9; m.visible = false; G.scene.add(m);
  G.fall = (dt, v) => { const D = G.D; let w = D && D.wx, K = 1; if (D && D.alp && !w) { K = .62 * G.ss(D.alp[0] - 10, D.alp[1] + 40, G.cam.position.y); w = K > .03 ? 'snow' : ''; } if (w && G.T.tun) { const c = G.cam.position; if (G.T.tun(G.T.near(c.x, c.z).i * G.T.ds) > 2) w = ''; } m.visible = !!w; if (!w) return; // a pass has its own flurries near the top
    const R = w == 'rain', c = G.cam, fall = R ? [1.6, -21, 1.1] : [1.1, -2.1, .8], q = (G.lv >= 5 ? .3 : G.lv >= 3 ? .5 : 1) * (K < 1 ? .6 : 1); g.instanceCount = n * q | 0; for (let i = 0; i < 3; i++) off[i] += fall[i] * dt; U.uOff.value.set((off[0] % 34 + 34) % 34, (off[1] % 18 + 18) % 18, (off[2] % 34 + 34) % 34);
    c.getWorldDirection(dir); U.uC.value.copy(c.position).addScaledVector(dir, 11); U.uR.value.set(fall[0] - dir.x * v, fall[1], fall[2] - dir.z * v); U.uK.value.set(R ? 0 : 1, R ? .013 : .0035, R ? .007 : .030, R ? (D.night ? .36 : .50) : .85 * K); U.uT.value = G.U.uTime.value; const k = D.night ? .42 : R ? .95 : 1.25; U.uCol.value.setRGB(k * .92, k * .97, k * 1.04); }; });
}
