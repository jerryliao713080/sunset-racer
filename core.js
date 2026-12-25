'use strict';
/* Shared helpers, global shader patches, textures and geometry tools. Everything hangs off window.G */
window.G = { parts: [], builds: [], anim: [], trash: [] };
(() => {
const G = window.G;
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.lerp = (a, b, t) => a + (b - a) * t;
G.ss = (a, b, v) => { const t = G.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
G.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// value noise + fbm (JS side, for terrain)
const P = new Float32Array(65536); { const r = G.rng(11); for (let i = 0; i < 65536; i++) P[i] = r(); }
G.n2 = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let fx = x - X, fy = y - Y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => P[((a & 255) << 8) | (b & 255)]; const a = h(X, Y), b = h(X + 1, Y), c = h(X, Y + 1), d = h(X + 1, Y + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
G.fbm = (x, y, o = 5) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * G.n2(x, y); n += a; a *= .5; const t = x * 1.62 + y * 1.18 + 7.1; y = y * 1.62 - x * 1.18 + 3.7; x = t; } return s / n; };

G.init = THREE => {
  G.THREE = THREE;
  const v3 = (a, b, c) => new THREE.Vector3(a, b, c), blk = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blk.needsUpdate = true;
  G.sun = v3(0, 1, 0); G.world = new THREE.Group(); G.scene.add(G.world); G.blk = blk;
  G.U = { uTime: { value: 0 }, uSun: { value: G.sun }, uSunAz: { value: 0 }, uHT: { value: blk }, uNoise: { value: null }, uSky: { value: null }, uSZ: { value: 1536 }, uSkyK: { value: 4 }, uFog: { value: .00068 }, uFogS: { value: v3(1, .5, .2) }, uAmb0: { value: v3(.2, .17, .15) }, uAmb1: { value: v3(.4, .5, .72) },
    uDisc: { value: v3(34, 24, 13) }, uDay: { value: 1 }, uBS: { value: 0 }, uEm: { value: 1 }, uGrey: { value: 0 }, uSnow: { value: 0 }, uLM: { value: blk }, uLS: { value: blk }, uRM: { value: blk }, uHead: { value: new THREE.Vector4() }, uHeadD: { value: v3(0, 0, 1) } };
  // look of one track: sun, sky exposure, haze, ambient light
  G.setLook = D => { const U = G.U, el = D.sun[1] * Math.PI / 180; G.sunAz = D.sun[0]; G.sun.set(Math.sin(G.sunAz) * Math.cos(el), Math.sin(el), Math.cos(G.sunAz) * Math.cos(el)); G.SZ = D.SZ; U.uSunAz.value = G.sunAz; U.uSZ.value = D.SZ; U.uSkyK.value = D.skyK; U.uFog.value = D.fog; U.uFogS.value.set(...D.fogS); U.uAmb0.value.set(...D.amb0); U.uAmb1.value.set(...D.amb1); U.uDisc.value.set(...D.disc); U.uDay.value = D.night ? 0 : 1; U.uBS.value = 0; U.uEm.value = D.em ?? 1; U.uGrey.value = D.grey || 0; U.uSnow.value = D.snowy || 0; U.uLM.value = U.uLS.value = U.uRM.value = blk; G.light.color.set(D.light[0]); G.light.intensity = D.light[1]; G.light.castShadow = !D.night; };
  // throw away everything that belongs to the current track
  G.clear = () => { const seen = new Set(), drop = o => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } }; G.world.traverse(o => { if (o.geometry) drop(o.geometry); for (const m of [o.material].flat()) if (m) { if (m.map) drop(m.map); if (m.emissiveMap) drop(m.emissiveMap); drop(m); } if (o.isInstancedMesh) drop(o); }); G.world.clear(); G.trash.splice(0).forEach(drop); G.lod.length = 0; G.anim.length = 0; };

  const C = THREE.ShaderChunk;
  G.GLSL = `
  uniform float uTime,uSunAz,uSZ,uSkyK,uFog,uDay,uBS,uEm,uGrey,uSnow;uniform vec3 uSun,uFogS,uAmb0,uAmb1,uDisc,uHeadD;uniform vec4 uHead;uniform sampler2D uHT,uNoise,uSky,uLM,uLS,uRM;
  vec3 skyL(vec3 d,float lod){float e=asin(clamp(d.y,0.,1.));vec2 u=vec2((atan(d.x,d.z)-uSunAz)/6.2831853+.5,sqrt(e/1.5707963));
    vec3 c=textureLod(uSky,vec2(u.x,clamp(u.y,.004,.996)),lod).rgb;if(uGrey>0.){float l=dot(c,vec3(.45,.35,.2));c=mix(c,vec3(.74,.785,.83)*(.60+.36*l)*(1.08-.22*u.y),uGrey);}return pow(c,vec3(2.2))*uSkyK;}
  vec3 skyTex(vec3 d){return skyL(d,0.);}
  float sunVis(vec3 w){vec2 u=w.xz/uSZ+.5;float s=texture2D(uHT,u).g;float v=smoothstep(-4.,4.,w.y-s+1.);if(max(abs(u.x-.5),abs(u.y-.5))>.499)v=1.;else
    
    // city by day: baked height of every building's shadow (uLS.r), softened with four taps
    if(uBS>.5){float y=w.y-texture2D(uHT,u).r+.3,k=1.0/2048.,q=0.;q+=smoothstep(-2.6,.3,y-texture2D(uLS,u+vec2(k,k*.4)).r*230.);q+=smoothstep(-2.6,.3,y-texture2D(uLS,u+vec2(-k*.4,k)).r*230.);q+=smoothstep(-2.6,.3,y-texture2D(uLS,u-vec2(k,k*.4)).r*230.);q+=smoothstep(-2.6,.3,y-texture2D(uLS,u-vec2(-k*.4,k)).r*230.);v*=q*.25;}
    float cl=texture2D(uNoise,w.xz/1500.+uTime*.0025).r;return v*mix(.62,1.,smoothstep(.36,.46,cl));}
  // how much sky a point between buildings can see
  vec3 skyO(vec3 w){if(uBS<.5)return vec3(1.);vec2 u=w.xz/uSZ+.5;float k=min(1.,texture2D(uLS,u).g*2.3)*exp(-max(w.y-texture2D(uHT,u).r,0.)/26.);if(max(abs(u.x-.5),abs(u.y-.5))>.499)k=.4;return 1.32-k*vec3(.34,.62,.98);}
  vec3 fogMix(vec3 c,vec3 w){float d=length(w);vec3 v=w/max(d,.001);float f=1.-exp(-pow(d*uFog,1.35));
    float s=max(dot(v,uSun),0.);vec3 fc=skyL(vec3(v.x,.035,v.z),5.5)*.92+uFogS*pow(s,10.)*.35;return mix(c,fc,f);}
  // night: street light and shop light from a baked map, plus the player's headlamps
  vec3 lampL(vec3 w,vec3 n){if(uDay>.5)return vec3(0.);vec2 u=w.xz/uSZ+.5;vec3 c=texture2D(uLM,u).rgb;c*=c*8.5;float h=max(w.y-texture2D(uHT,u).r-.6,0.);c*=exp(-h*.115)*(.40+.60*clamp(n.y*.7+.4,0.,1.));
    vec3 d=w-uHead.xyz;float l=max(length(d),.6);d/=l;float k=dot(d,uHeadD);c+=uHead.w*vec3(1.,.95,.84)*(smoothstep(.900,.997,k)+.30*smoothstep(.70,.95,k))*(max(dot(n,-d),0.)*1.6+.10)*46./(l+7.)*smoothstep(75.,20.,l);return c;}
  // what a glossy surface sees when its reflection reaches lamp height
  vec3 lampR(vec3 w,vec3 r){if(uDay>.5||r.y<.05)return vec3(0.);float t=(8.6-(w.y-texture2D(uHT,w.xz/uSZ+.5).r))/r.y;if(t<0.||t>85.)return vec3(0.);vec3 c=texture2D(uLS,(w.xz+r.xz*t)/uSZ+.5).rgb;return c*c*(1.-t/85.);}
  `;
  C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\nvFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vFogW;\n${G.GLSL}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb=fogMix(gl_FragColor.rgb,vFogW);\n#endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\ndirectLight.color*=sunVis(vFogW+cameraPosition);\n#endif')
    .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );\n#ifdef USE_FOG\nirradiance+=lampL(vFogW+cameraPosition,inverseTransformDirection(normal,viewMatrix));\n#endif');

  C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'vec3 ib0=getIBLIrradiance( geometryNormal );\n#ifdef USE_FOG\nib0*=skyO(vFogW+cameraPosition);\n#endif\niblIrradiance += ib0;').replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 ib1=getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n#ifdef USE_FOG\nib1*=min(vec3(1.),skyO(vFogW+cameraPosition));\n#endif\nradiance += ib1;');

  // fresh snow settles on whatever faces the sky (SNOWK: how much a material takes)
  for (const k of ['lights_lambert_fragment', 'lights_physical_fragment']) C[k] = `#ifdef USE_FOG
  #ifndef SNOWK
  #define SNOWK 1.
  #endif
  if(uSnow>0.){vec3 sN=inverseTransformDirection(normal,viewMatrix),sW=vFogW+cameraPosition;float sn=texture2D(uNoise,sW.xz/23.).g*.6+texture2D(uNoise,sW.xz/3.7).g*.4;float sk=clamp((SNOWK)*uSnow*smoothstep(.30,.72,sN.y+(sn-.5)*.5),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.84+.3*sn),sk);}
  #endif
` + C[k];

  let key = 0;
  // every material goes through here so it receives the shared uniforms
  G.mat = (m, fn) => { const k = 'g' + (key++); m.onBeforeCompile = s => { Object.assign(s.uniforms, G.U); fn && fn(s); }; m.customProgramCacheKey = () => k; return m; };
  // Lambert with a cheap sky ambient, back-light glow and optional wind
  G.lambert = (p, o = {}) => G.mat(new THREE.MeshLambertMaterial(p), s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', C.lights_fragment_begin.replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
      `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
       vec3 wN=inverseTransformDirection(normal,viewMatrix);
       irradiance+=3.14159*mix(uAmb0,uAmb1,wN.y*.5+.5)*${(o.amb || 1).toFixed(2)}*skyO(vFogW+cameraPosition);`));
    if (o.glow) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {vec3 V=normalize(-vFogW);float b=pow(max(dot(-V,uSun),0.),3.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.6,1.1,.45)*uDay*b*${o.glow.toFixed(2)}*sunVis(vFogW+cameraPosition);}`);
    if (o.soft) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    if (o.wind) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      {vec3 ip=vec3(0.);\n#ifdef USE_INSTANCING\nip=instanceMatrix[3].xyz;\n#endif
      float w=${o.wind.toFixed(3)}*max(position.y-.05,0.);transformed.x+=sin(uTime*1.7+ip.x*.21+position.z*.6)*w;transformed.z+=cos(uTime*1.3+ip.z*.19+position.x*.7)*w*.7;}`);
    if (o.emit) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float emit;varying float vEm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEm=emit;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEm;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vEm*uEm;'); }
    o.fn && o.fn(s);
  });

  // ---------- noise texture: R fbm, G finer fbm, B cells, A grain ----------
  { const N = 512, r = G.rng(5), d = new Uint8Array(N * N * 4), oct = (cells, oc) => { const out = new Float32Array(N * N); let amp = .5, tot = 0;
      for (let o = 0; o < oc; o++, cells *= 2, amp *= .55) { const g = new Float32Array(cells * cells).map(r); tot += amp;
        for (let y = 0; y < N; y++) { const fy = y / N * cells, Y = fy | 0; let ty = fy - Y; ty = ty * ty * (3 - 2 * ty); const y0 = Y * cells, y1 = ((Y + 1) % cells) * cells;
          for (let x = 0; x < N; x++) { const fx = x / N * cells, X = fx | 0; let tx = fx - X; tx = tx * tx * (3 - 2 * tx); const X1 = (X + 1) % cells;
            out[y * N + x] += amp * ((g[y0 + X] * (1 - tx) + g[y0 + X1] * tx) * (1 - ty) + (g[y1 + X] * (1 - tx) + g[y1 + X1] * tx) * ty); } } }
      for (let i = 0; i < N * N; i++) out[i] /= tot; return out; };
    const a = oct(4, 6), b = oct(16, 5), cells = 22, pt = Array.from({ length: cells * cells }, () => [r(), r()]);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const fx = x / N * cells, fy = y / N * cells, X = fx | 0, Y = fy | 0; let m = 9, m2 = 9;
      for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = pt[((Y + j + cells) % cells) * cells + (X + k + cells) % cells], dx = X + k + q[0] - fx, dy = Y + j + q[1] - fy, e = dx * dx + dy * dy; if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; }
      d[i * 4] = 255 * G.clamp((a[i] - .5) * 1.5 + .5, 0, 1); d[i * 4 + 1] = 255 * G.clamp((b[i] - .5) * 1.7 + .5, 0, 1); d[i * 4 + 2] = 255 * G.clamp(Math.sqrt(m2) - Math.sqrt(m), 0, 1); d[i * 4 + 3] = 255 * r(); }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; G.U.uNoise.value = t; }

  // ---------- geometry tools ----------
  const V = THREE.Vector3;
  // merge [{g,c:[r,g,b]|fn(p,n),m:Matrix4,e:emit}] into one non-indexed geometry with position/normal/color/emit(/uv)
  G.merge = (list, uv) => { const pos = [], nor = [], col = [], em = [], uvs = [], v = new V(), n = new V(), nm = new THREE.Matrix3(), c = new THREE.Color();
    for (const it of list) { const g = it.g.index ? it.g.toNonIndexed() : it.g, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, m = it.m || new THREE.Matrix4(); nm.getNormalMatrix(m);
      if (typeof it.c === 'string') { c.set(it.c); it.c = [c.r, c.g, c.b]; }
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
        const k = typeof it.c === 'function' ? it.c(v, n) : it.c || [1, 1, 1]; col.push(k[0], k[1], k[2]); em.push(it.e || 0); if (uv) uvs.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); } }
    return G.geo({ position: [pos, 3], normal: [nor, 3], color: [col, 3], emit: [em, 1], ...(uv ? { uv: [uvs, 2] } : {}) }); };
  G.geo = (a, idx) => { const g = new THREE.BufferGeometry(); for (const k in a) g.setAttribute(k, new THREE.Float32BufferAttribute(a[k][0], a[k][1])); if (idx) g.setIndex(idx); return g; };
  G.M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(sx, sy, sz));
  G.box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  G.cyl = (a, b, h, s = 10, open) => new THREE.CylinderGeometry(a, b, h, s, 1, !!open);
  G.tex = (w, h, draw, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; Object.assign(t, o); return t; };
  G.keep = t => (G.trash.push(t), t);
  G.i16 = b => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Int16Array(a.buffer); };
  // merge many small pieces [{g,m,c,e}] into one mesh per map cell
  G.bake = (list, mat, cell = 220, uv, cast = true, far = 0) => { const cells = new Map(); for (const it of list) { const e = it.m.elements, k = Math.floor(e[12] / cell) * 1000 + Math.floor(e[14] / cell); (cells.get(k) || cells.set(k, []).get(k)).push(it); } for (const L of cells.values()) { const m = new THREE.Mesh(G.merge(L, uv), mat); m.castShadow = cast; m.receiveShadow = true; m.geometry.computeBoundingSphere(); G.world.add(m); if (far) { m.boundingSphere = m.geometry.boundingSphere; m.userData.far = far; G.lod.push(m); } } };
  // instanced mesh from a list of matrices; split into map cells so the camera can cull them
  G.scatter = (geo, mat, list, o = {}) => { const cells = new Map(), cs = o.cell || 190;
    for (const it of list) { const e = it.m.elements, k = o.cell === 0 ? 0 : Math.floor(e[12] / cs) * 1000 + Math.floor(e[14] / cs); (cells.get(k) || cells.set(k, []).get(k)).push(it); }
    const out = []; for (const L of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.c) im.setColorAt(i, it.c); }); im.castShadow = o.cast !== false; im.receiveShadow = o.recv !== false; im.computeBoundingSphere(); im.userData.far = o.far || 0; G.world.add(im); out.push(im); if (o.far) G.lod.push(im); } return out; };
  G.lod = [];
};
G.font = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
})();
