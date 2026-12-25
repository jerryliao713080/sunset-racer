'use strict';
/* Cars: ready-made models (cars/*.js, credits in README) unpacked, shaded by one car-paint material and placed as instances */
G.parts.push(() => {
const THREE = G.THREE, cmat = (m, fn) => { m.defines = { ...m.defines, SNOWK: '0.' }; return G.mat(m, fn); }; // cars stay clear of snow
const raw = {}, ready = {}; G.carData = (id, meta, b64, img) => { raw[id] = { meta, b64, img }; };

// ---------- unpack ----------
const PW = 256, PH = 116, plateArt = (c, x, y, text) => { c.fillStyle = '#eceded'; c.fillRect(x, y, PW, PH); c.strokeStyle = '#30353b'; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 5, y + 5, PW - 10, PH - 10, 10); c.stroke(); c.fillStyle = '#15181c'; c.font = "800 74px 'Saira Condensed','Arial Narrow',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x + PW / 2, y + PH / 2 + 5, PW - 34); };
const atlas = async (d, text) => { const [w, h] = d.meta.at || [PW, 0], cv = document.createElement('canvas'); cv.width = w; cv.height = h + PH; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, w, h + PH); if (d.img) { const im = new Image(); im.src = d.img; await im.decode(); c.drawImage(im, 0, 0, w, h); } plateArt(c, 0, h, text);
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { t, w, h: h + PH, y: h, plate: v => { plateArt(c, 0, h, v || text); t.needsUpdate = true; } }; };
const PLATE = 8, unz = v => (v >> 1) ^ -(v & 1), s16 = v => v & 65535;
const unpack = (d, at) => { const s = atob(d.b64), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); let o = 0; const T = d.meta.t, tab = T.map(t => [...t.c.map(v => Math.round(Math.sqrt(Math.min(v, 1)) * 255)), t.k + (t.t ? 16 : 0), Math.round(t.r * 255), Math.round(t.m * 255), Math.round((t.cc || 0) * 255)]);
  return d.meta.p.map((h, pi) => { if (!h) return null; const n = h.n, body = pi == 0 && d.meta.pl, ex = body ? d.meta.pl.length : 0, N = n + ex * 4, P = new Float32Array(N * 3), R = new Int16Array(N * 4), C = new Uint8Array(N * 4), D = new Uint8Array(N * 4), U = new Float32Array(N * 2), cols = h.uv ? 7 : 5, q = [];
    for (let c = 0; c < cols; c++) { const a = new Uint16Array(n); let p = 0; for (let i = 0; i < n; i++) { p = s16(p + unz(b[o + i] << 8 | b[o + n + i])); a[i] = p; } o += 2 * n; q.push(a); }
    const m = b.subarray(o, o + n), ao = b.subarray(o + n, o + 2 * n); for (let i = 1; i < n; i++) { m[i] += m[i - 1]; ao[i] += ao[i - 1]; } o += 2 * n;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = h.lo[k] + q[k][i] / 65535 * (h.hi[k] - h.lo[k]); let x = q[3][i] / 32767.5 - 1, y = q[4][i] / 32767.5 - 1; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; } const l = 32767 / (Math.hypot(x, y, z) || 1); R[i * 4] = x * l; R[i * 4 + 1] = y * l; R[i * 4 + 2] = z * l;
      const t = tab[m[i]]; C[i * 4] = t[0]; C[i * 4 + 1] = t[1]; C[i * 4 + 2] = t[2]; C[i * 4 + 3] = t[3]; D[i * 4] = t[4]; D[i * 4 + 1] = t[5]; D[i * 4 + 2] = t[6]; D[i * 4 + 3] = ao[i]; if (h.uv) { U[i * 2] = q[5][i] / 65535; U[i * 2 + 1] = q[6][i] / 65535 * at.y / at.h; } }
    const I = new Uint32Array(h.i + ex * 6), nx = h.i; let next = 0; for (let i = 0; i < nx; i++) { const v = unz(b[o + i] | b[o + nx + i] << 8 | b[o + 2 * nx + i] << 16), j = next - v; I[i] = j; if (j >= next) next = j + 1; } o += 3 * nx;
    for (let e = 0; e < ex; e++) { const [sd, y, zt, zb, sz = 1] = d.meta.pl[e], v = n + e * 4, hh = .078 * sz, l = 32767 / Math.hypot(hh * 2, zt - zb); [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([a, u], k) => { const w = v + k; P.set([a * sd * .19 * sz, y + u * hh, u > 0 ? zt : zb], w * 3); R.set([0, (zb - zt) * sd * l, hh * 2 * sd * l, 0], w * 4); C.set([255, 255, 255, PLATE + 16], w * 4); D.set([110, 0, 60, 235], w * 4); U.set([(a < 0 ? 0 : PW) / at.w, (at.y + (u > 0 ? 0 : PH)) / at.h], w * 2); }); I.set([v, v + 2, v + 1, v, v + 3, v + 2], nx + e * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aD', new THREE.BufferAttribute(D, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g; }); };
// key: 'r34' (detailed) or 'r34-lo' (rivals)
G.carLoad = key => ready[key] ??= (async () => { await G.load(`cars/${key}.js`); const d = raw[key], id = key.replace('-lo', ''), spec = G.CARS.find(c => c.id == id); await Promise.race([document.fonts?.load("800 74px 'Saira Condensed'"), new Promise(r => setTimeout(r, 1500))]).catch(() => 0); const at = await atlas(d, spec.plate), g = unpack(d, at), u = { uAtl: { value: at.t }, uCab: { value: new THREE.Vector4((d.meta.ymax - .30) / 1.12, (d.meta.glz[0] + d.meta.glz[1]) / 2 + spec.seat, d.meta.glz[1], 0) } }; delete raw[key]; return { plate: at.plate, meta: d.meta, g, mat: paint(u, 0), lens: key == id ? paint(u, 1) : null }; })().catch(e => { delete ready[key]; throw e; });

// ---------- material ----------
// part classes: 0 paint, 1 fixed colour, 2 head-lamp, 3 tail-lamp, 4 window, 5 clear lens, 6 red lens, 8 plate
const paint = (own, lens) => { const mat = cmat(new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .55, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1, ...(lens ? { transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}) }), s => { Object.assign(s.uniforms, own);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC,aD,aFx;varying vec4 vC,vD,vFx;varying vec2 vA;varying vec3 vO,vON,vVO;flat varying mat3 vMO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC;vD=aD;vA=uv;vFx=aFx;vO=position;vON=normal;{mat4 im=modelMatrix;\n#ifdef USE_INSTANCING\nim=im*instanceMatrix;\n#endif\nmat3 r3=mat3(im);vMO=r3;vVO=transpose(r3)*(cameraPosition-(im*vec4(position,1.)).xyz);}');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec4 vC,vD,vFx;varying vec2 vA;varying vec3 vO,vON,vVO;flat varying mat3 vMO;uniform sampler2D uAtl;uniform vec4 uCab;uniform samplerCube uPr;uniform float uPK;float cR,cM,cC;vec3 cE;
    ${G.low || lens ? 'vec3 cabin(vec3 o,vec3 d){return vec3(.004);}' : `
    float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
    vec2 cab(vec3 q){q.y=(q.y-.30)/uCab.x;q.z-=uCab.y;vec3 s=q;s.x=abs(q.x)-.36;float a=s.y-.42;vec3 b=vec3(s.x,s.y,s.z+.26+a*.28);
      float d=min(bx(b-vec3(0.,.44,0.),vec3(.215,.30,.055),.05),bx(b-vec3(0.,.80,.0),vec3(.11,.075,.045),.04));d=min(d,bx(b-vec3(.17,.46,.06),vec3(.05,.24,.05),.04));d=min(d,bx(b-vec3(-.17,.46,.06),vec3(.05,.24,.05),.04));vec2 r=vec2(d,1.);
      float e=bx(q-vec3(0.,.37,.72),vec3(.76,.12,.20),.05);if(e<r.x)r=vec2(e,2.);e=q.y-.02;if(e<r.x)r=vec2(e,2.);
      vec3 w=q-vec3(.36,.46,.40);w.yz=mat2(.90,.43,-.43,.90)*w.yz;e=length(vec2(length(w.xy)-.165,w.z))-.016;if(e<r.x)r=vec2(e,3.);
      vec3 h=q-vec3(.36,.80,-.07);e=length(h*vec3(1.08,.96,.94))-.135;if(e<r.x)r=vec2(e,4.);e=bx(q-vec3(.36,.46,-.12),vec3(.19,.19,.11),.10);if(e<r.x)r=vec2(e,5.);
      e=min(length(vec2(abs(q.x)-.60,q.z+.52+(q.y-.4)*.35))-.020,length(vec2(q.y-.88,q.z+.68))-.020);if(e<r.x)r=vec2(e,6.);return r;}
    vec3 cabin(vec3 o,vec3 d){vec3 up=skyA(vec3(0.,1.,0.))*skyO(vFogW+cameraPosition);float t=.03,k=0.;vec3 q=o;vec2 r;for(int i=0;i<26;i++){q=o+d*t;r=cab(q);if(r.x<.006){k=r.y;break;}t+=max(r.x*.95*min(uCab.x,1.),.012);if(t>2.6)break;}
      vec3 wd=normalize(vMO*d);
      if(k<.5){vec3 c=wd.y>-.08?(uPK>.5?textureLod(uPr,wd,2.5).rgb:skyL(normalize(vec3(wd.x,max(wd.y,.02),wd.z)),4.)*.6):up*.12;return min(c,vec3(2.5))*vec3(.34,.38,.37);}
      vec2 e=vec2(.01,0.);vec3 n=normalize(vec3(cab(q+e.xyy).x-r.x,cab(q+e.yxy).x-r.x,cab(q+e.yyx).x-r.x));vec3 a=k<1.5?mix(vec3(.030),vec3(.22,.012,.010),step(abs(abs(q.x)-.36),.10)):k<2.5?vec3(.022):k<3.5?vec3(.03):k<4.5?vec3(.62,.62,.60):k<5.5?vec3(.05,.07,.16):vec3(.30);
      float s=max(dot(n,transpose(vMO)*uSun),0.)*uDay*.8;return a*(up*(.30+.45*max(n.y,0.)+.15*max(-d.z*n.z,0.))+vec3(1.,.93,.82)*s*sunVis(vFogW+cameraPosition)+(1.-uDay)*vec3(.10,.09,.08))*.72;}`}`)
  .replace('#include <map_fragment>', `
    int k=int(floor(vC.a*255.+.5));bool tx=k>=16;if(tx)k-=16;vec3 p=vO,n=normalize(vON),q=texture2D(uAtl,vA).rgb,b=vC.rgb*vC.rgb*(tx?q:vec3(1.));float ao=vD.w,aw=max(max(length(dFdx(p)),length(dFdy(p))),.001),night=max(1.-uDay,uGrey*.55);
    cR=max(vD.x,.04);cM=vD.y;cC=vD.z;cE=vec3(0.);vec3 col=b;float alpha=1.;
    if(k==0){vec3 pc=diffuseColor.rgb;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
pc*=vColor;
#endif
      // metallic paint: colour travels with the view angle, fine flakes up close; white stays solid, dark trim comes from the texture
      float fl=texture2D(uNoise,p.zy*3.+p.x*2.).a,nv=max(dot(n,normalize(vVO)),0.),mx=max(pc.r,max(pc.g,pc.b)),cs=smoothstep(.22,.65,(mx-min(pc.r,min(pc.g,pc.b)))/max(mx,.01));vec3 pd=pc*pc;float wh=smoothstep(.55,.80,mx)*(1.-cs);pc=mix(pc*.62,mix(pc*.70,pd,.40),cs);pc=mix(pc*1.9,pc*1.32,wh);pc*=mix(.55,1.05,nv*nv)*(.95+.10*fl);
      float sk=fract(sin(dot(floor(p*620.),vec3(12.99,78.23,37.72)))*43758.5);pc*=1.+(sk-.5)*.95*(1.-wh)*smoothstep(.0022,.0008,aw);
      float g=tx?q.r:1.,bl=smoothstep(.10,.02,g);col=mix(pc*min(g*1.05,1.),vec3(.010),bl);cR=mix(.33,.45,bl);cM=mix(mix(.72,.08,wh),0.,bl);cC=mix(1.,.15,bl);}
    else if(k==2){col=b*.6;cC=1.;cR=.1;cM=0.;cE=b*vec3(1.,.96,.90)*mix(.25,5.,night)*max(n.z,0.);}
    else if(k==3||k==6){vec3 c=k==6?vec3(.42,.006,.005):b;float red=smoothstep(.20,.55,(c.r-max(c.g,c.b))/max(c.r,.02));col=c*.75;cC=1.;cR=min(cR,.25);cM=min(cM,.4);if(p.z>0.){col=mix(col,vec3(.62,.17,.01),red);red=0.;}cE=max(c.r,.12)*vec3(1.,.012,.006)*red*(.05+.40*night+1.8*vFx.x);}
    else if(k==4){col=vec3(.004);cR=.04;cM=0.;cC=1.;cE=cabin(p,normalize(-vVO));}
    else if(k==5){col=vec3(.42);cR=.14;cM=.75;cC=1.;cE=vec3(1.,.96,.90)*night*3.*smoothstep(.15,.7,n.z)*step(0.,p.z);}
    else if(k==8){col=q*.8;cR=.5;}
    #ifdef LENS
    {float nv=abs(dot(n,normalize(vVO)));if(k==6){alpha=.50+.32*vFx.x;col=p.z>0.?vec3(.50,.12,.008):vec3(.20,.003,.003);cE*=1.2;}else{alpha=mix(.70,.07,smoothstep(0.,.55,nv));col=vec3(.012);cM=0.;float f=night*smoothstep(.15,.7,n.z)*step(0.,p.z);cE=vec3(1.,.96,.90)*f*(.55+1.5*smoothstep(.45,.9,texture2D(uNoise,p.xy*2.3).r));alpha=max(alpha,f*.26);}cR=.05;}
    #endif
    diffuseColor.rgb=col*mix(.45,1.,ao);float gAO=ao;`)
  .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=cE;')
  .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.clearcoat=cC;material.clearcoatF0=vec3(k==0?.075:.05);{vec3 wn=inverseTransformDirection(normal,viewMatrix),wv=normalize(vFogW);float fr=.20+.80*pow(1.-max(dot(-wv,wn),0.),4.);totalEmissiveRadiance+=lampR(vFogW+cameraPosition,reflect(wv,wn))*fr*max(cC,.15)*11.;}`)
  // fake moving scenery in the reflections: dark tree line that streams past, plus occlusion of bounced light near the ground
  .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', `vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
      {vec3 wp=vFogW+cameraPosition;vec2 q=(wp.xz+reflectVec.xz*14.)/38.;float t=texture2D(uNoise,q).r*.30+texture2D(uNoise,q*3.7).g*.10-.055;float e=reflectVec.y;float k=smoothstep(t+.05,t-.02,e)*smoothstep(-.25,.0,e);envMapColor.rgb*=mix(1.,.30,k*(1.-roughness*.6)*(1.-uPK));if(uPK>.5)envMapColor.rgb=mix(textureLod(uPr,reflectVec,roughness*9.).rgb,envMapColor.rgb,smoothstep(.45,.75,roughness));}`))
  .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(.12,1.,gAO);clearcoatSpecularIndirect*=smoothstep(.10,.75,gAO);')
  .replace('#include <opaque_fragment>', lens ? 'gl_FragColor=vec4(outgoingLight,alpha);' : '#include <opaque_fragment>'); });
// envmap chunk must come after the noise uniforms exist
if (lens) mat.defines.LENS = ''; const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); const t = s.fragmentShader.replace('#include <fog_pars_fragment>', ''); s.fragmentShader = t.replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>'); }; mat.customProgramCacheKey = () => 'car' + lens; return mat; };

// contact shadow + nitro flames
const blobM = cmat(new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv*2.-1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <fog_fragment>', 'vec2 q=abs(vB)*vec2(1.32,2.72);vec2 e=max(q-vec2(.70,1.95),0.);gl_FragColor=vec4(0.,0.,0.,.86*pow(1.-smoothstep(0.,.62,length(e)),1.6));'); });
const flameM = new THREE.ShaderMaterial({ uniforms: G.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float vL;varying vec3 vN,vP;void main(){vL=uv.y;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vP=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying float vL;varying vec3 vN,vP;uniform float uTime;void main(){float f=pow(abs(dot(normalize(vN),normalize(vP))),1.4);float a=pow(vL,1.5);vec3 c=mix(vec3(.15,.65,3.4),vec3(5.,8.,11.),a*f);c+=vec3(5.,1.6,.3)*smoothstep(.5,.15,vL)*.5;gl_FragColor=vec4(c*a*f*(.8+.2*sin(uTime*90.+vL*20.))*2.2,1.);}' });

// n cars; slot 0 is the player's (detailed model, fetched when chosen), slot i drives types[i-1]
G.makeCars = async (n, types) => { const uniq = [...new Set(types)], got = await Promise.all(uniq.map(t => G.carLoad(t.id + '-lo')));
  const im = (g, m, c, parent = G.scene) => { const x = new THREE.InstancedMesh(g, m, c); x.frustumCulled = false; x.castShadow = true; x.receiveShadow = true; parent.add(x); return x; }, white = new THREE.Color(1, 1, 1), whiten = x => { for (let k = 0; k < x.count; k++) x.setColorAt(k, white); return x; };
  const z = new THREE.Matrix4().makeScale(0, 0, 0), col = new THREE.Color(), heroes = {}, group = new THREE.Group(), proxM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); G.scene.add(group);
  const C = { spec: [null, ...types], blob: im(new THREE.PlaneGeometry(2.64, 5.44).rotateX(-Math.PI / 2), blobM, n), flame: im(G.cyl(.082, .012, .95, 14, true).rotateX(Math.PI / 2).translate(0, 0, -.48), flameM, 4), riv: [] };
  // rivals: one draw per model, so several cars of a kind share it
  const kinds = uniq.map((t, i) => { const c = types.filter(x => x == t).length, d = got[i], fx = new THREE.InstancedBufferAttribute(new Float32Array(4 * c), 4); d.g[0].setAttribute('aFx', fx); const b = im(d.g[0], d.mat, c), w = whiten(im(d.g[1], d.mat, c * 4)), p = im(d.g[2], proxM, c); b.castShadow = false; return { t, b, w, p, fx, k: 0 }; });
  types.forEach((t, i) => { const q = kinds.find(k => k.t == t); C.riv[i] = [q, q.k++]; });
  C.blob.castShadow = C.blob.receiveShadow = C.flame.castShadow = false; C.blob.renderOrder = 1; C.flame.renderOrder = 20;
  C.heroHex = '#fff'; C.has = t => !!heroes[t.id]; let want = null;
  let own = ''; C.plate = v => { own = v || ''; for (const k in heroes) heroes[k].plate(own); };
  C.setCar = async t => { want = t; let h = heroes[t.id]; if (!h) { const d = await G.carLoad(t.id); h = heroes[t.id]; if (!h) { const fx = new THREE.InstancedBufferAttribute(new Float32Array(4), 4); d.g[0].setAttribute('aFx', fx); const b = im(d.g[0], d.mat, 1, group), w = whiten(im(d.g[1], d.mat, 4, group)); h = heroes[t.id] = { b, w, l: null, fx, all: [b, w], plate: d.plate }; d.plate(own); if (d.g[2]) { d.g[2].setAttribute('aFx', fx); h.l = whiten(im(d.g[2], d.lens, 1, group)); h.l.castShadow = false; h.l.renderOrder = 6; h.all.push(h.l); } h.all.forEach(x => x.visible = false); } }
    if (want != t) return false; // another car was picked meanwhile
    for (const k in heroes) for (const x of heroes[k].all) x.visible = heroes[k] == h; C.hero = h; C.spec[0] = t; C.color(0, C.heroHex); C.tris = h.all.reduce((s, x) => s + x.geometry.index.count / 3 * x.count, 0); return true; };
  // a single extra rival of any kind (blacklist drivers); hide() empties a slot until it is placed again
  const extra = {}; C.rival = async t => extra[t.id] ||= await (async () => { const d = await G.carLoad(t.id + '-lo'), g = d.g[0]; if (!g.attributes.aFx) g.setAttribute('aFx', new THREE.InstancedBufferAttribute(new Float32Array(4), 4)); const b = im(g, d.mat, 1), w = whiten(im(d.g[1], d.mat, 4)), p = im(d.g[2], proxM, 1); b.castShadow = false; const q = { t, b, w, p, fx: g.attributes.aFx, k: 1 }; kinds.push(q); q.b.setMatrixAt(0, z); return [q, 0]; })();
  C.hide = i => { const [q, k] = C.riv[i - 1]; q.b.setMatrixAt(k, z); q.p.setMatrixAt(k, z); for (let j = 0; j < 4; j++) q.w.setMatrixAt(k * 4 + j, z); C.blob.setMatrixAt(i, z); };
  C.color = (i, hex) => { col.set(hex); if (!i) { C.heroHex = hex; if (!C.hero) return; } const [m, k] = i ? [C.riv[i - 1][0].b, C.riv[i - 1][1]] : [C.hero.b, 0]; m.setColorAt(k, col); m.instanceColor.needsUpdate = true; };
  C.fx = (i, brake) => { const [a, k] = i ? [C.riv[i - 1][0].fx, C.riv[i - 1][1]] : [C.hero.fx, 0]; a.setXYZW(k, brake, 0, 0, 0); a.needsUpdate = true; };
  const m = new THREE.Matrix4(), w = new THREE.Matrix4();
  // base: chassis frame on the road; roll/pitch/heave only move the body
  C.place = (i, base, roll, pitch, heave, steer, spin, boost, hide, ground = base) => { const t = C.spec[i], W = t.W, H = C.hero; m.copy(base).multiply(G.M(0, heave, 0, pitch, 0, roll)); let wm = H.w, wk = 0; if (i) { const [q, k] = C.riv[i - 1]; q.b.setMatrixAt(k, hide ? z : m); q.p.setMatrixAt(k, w.copy(m).multiply(G.M(0, .02, 0, 0, 0, 0, .97))); wm = q.w; wk = k * 4; } else { H.b.setMatrixAt(0, hide ? z : m); H.l?.setMatrixAt(0, hide ? z : m); }
    C.blob.setMatrixAt(i, hide ? z : w.copy(ground).multiply(G.M(0, .018, 0, 0, 0, 0, (W.xr + .13) / .975, 1, (t.z[1] - t.z[0]) / 4.75)));
    for (const f of [1, 0]) for (const s of [-1, 1]) { const rs = f ? W.rf / W.r : 1; w.copy(base).multiply(G.M(s * (f ? W.xf : W.xr), f ? W.rf : W.r, f ? W.zf : W.zr, 0, (f ? steer : 0) + (s < 0 ? Math.PI : 0), 0)).multiply(G.M(0, 0, 0, spin * s, 0, 0, 1, rs, rs)); wm.setMatrixAt(wk++, hide ? z : w); }
    if (!i) for (let q = 0; q < 4; q++) { const e = t.ex[q]; C.flame.setMatrixAt(q, e && boost > .01 ? w.copy(m).multiply(G.M(e[0], e[1], e[2], 0, 0, 0, t.ex.length < 3 ? 1.35 : 1, t.ex.length < 3 ? 1.35 : 1, boost * (.8 + Math.random() * .4))) : z); } };
  C.flush = () => { for (const x of [...C.hero.all, C.blob, C.flame, ...kinds.flatMap(k => [k.b, k.w, k.p])]) x.instanceMatrix.needsUpdate = true; }; return C; };
});
