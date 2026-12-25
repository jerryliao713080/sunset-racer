'use strict';
/* Circuit path, island terrain, road surface, sea and sky */
G.parts.push(() => {
const THREE = G.THREE, V3 = THREE.Vector3, { clamp, lerp, ss, fbm } = G;
// control points: x, z, road height. Driven in order; the sea is on the left, the hills on the right.
const CP = [[-330,-392,7],[-120,-424,7],[110,-418,8],[285,-360,13],[395,-245,23],[405,-105,31],[318,-15,35],[312,85,35],[405,170,30],[432,290,23],[352,392,17],[205,408,14],[70,352,13],[-60,372,15],[-190,440,20],[-340,420,28],[-432,315,33],[-415,195,33],[-318,120,29],[-322,20,24],[-425,-70,18],[-462,-205,11],[-428,-325,8]];
const HW = 7.5, T = G.T = { HW };
{ const curve = new THREE.CatmullRomCurve3(CP.map(p => new V3(p[0], p[2], p[1])), true, 'centripetal'), M = 6000, raw = [], len = [0], p = new V3();
  for (let i = 0; i <= M; i++) { curve.getPoint(i / M, p); raw.push([p.x, p.y, p.z]); if (i) len.push(len[i - 1] + Math.hypot(p.x - raw[i - 1][0], p.z - raw[i - 1][2])); }
  const L = len[M], N = Math.round(L / 2); T.len = L; T.n = N; T.ds = L / N;
  let X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), j = 0;
  for (let i = 0; i < N; i++) { const s = i * T.ds; while (len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j]); X[i] = lerp(raw[j][0], raw[j + 1][0], f); Y[i] = lerp(raw[j][1], raw[j + 1][1], f); Z[i] = lerp(raw[j][2], raw[j + 1][2], f); }
  const blur = (a, r, k) => { while (k--) { const b = a.slice(); let s = 0; for (let i = -r; i <= r; i++) s += b[(i + N) % N]; for (let i = 0; i < N; i++) { a[i] = s / (2 * r + 1); s += b[(i + r + 1) % N] - b[(i - r + N) % N]; } } return a; };
  blur(X, 4, 2); blur(Z, 4, 2); blur(Y, 14, 2);
  const TX = new Float32Array(N), TZ = new Float32Array(N), TY = new Float32Array(N), K = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N, dx = X[a] - X[b], dz = Z[a] - Z[b], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; TY[i] = (Y[a] - Y[b]) / l; }
  for (let i = 0; i < N; i++) { const a = (i + 1) % N, b = (i - 1 + N) % N; K[i] = ((TX[a] - TX[b]) * -TZ[i] + (TZ[a] - TZ[b]) * TX[i]) / (2 * T.ds); }
  blur(K, 5, 2); Object.assign(T, { X, Y, Z, TX, TY, TZ, K });
}
const N = T.n;
T.i = s => ((Math.floor(s / T.ds) % N) + N) % N;
T.k = s => T.K[T.i(s)];
T.bank = k => clamp(k * 7, -.085, .085);
// world position of (distance s, lateral offset o); also fills tangent / right / up
T.at = (s, o, pos, tan, right, up) => { const f0 = s / T.ds, a0 = Math.floor(f0), f = f0 - a0, a = ((a0 % N) + N) % N, b = (a + 1) % N, l = (A) => A[a] + (A[b] - A[a]) * f;
  let tx = l(T.TX), tz = l(T.TZ); const m = Math.hypot(tx, tz); tx /= m; tz /= m; const bk = T.bank(l(T.K)), ty = l(T.TY);
  pos.set(l(T.X) - tz * o, l(T.Y) - o * Math.tan(bk), l(T.Z) + tx * o);
  if (tan) { tan.set(tx, ty, tz).normalize(); right.set(-tz, -Math.tan(bk), tx).normalize(); up.crossVectors(right, tan).normalize(); } return pos; };
// matrix whose +z looks along the road and +x points to the driver's left
const _p = new V3(), _t = new V3(), _r = new V3(), _u = new V3(), _l = new V3();
T.frame = (s, o, dy = 0, yaw = 0, level) => { T.at(s, o, _p, _t, _r, _u); if (level) { _u.set(0, 1, 0); _t.y = 0; _t.normalize(); } _l.crossVectors(_u, _t).normalize(); const m = new THREE.Matrix4().makeBasis(_l, _u, _t).setPosition(_p.x + _u.x * dy, _p.y + _u.y * dy, _p.z + _u.z * dy); if (yaw) m.multiply(G.M(0, 0, 0, 0, yaw)); return m; };
T.near = (x, z) => { let bi = 0, bd = 1e12; for (let i = 0; i < N; i += 6) { const d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  let c = bi; for (let j = -6; j <= 6; j++) { const i = (bi + j + N) % N, d = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (d < bd) { bd = d; c = i; } }
  return { i: c, o: (x - T.X[c]) * -T.TZ[c] + (z - T.Z[c]) * T.TX[c], d: Math.sqrt(bd) }; };
const sOf = (x, z) => T.near(x, z).i * T.ds;
T.bridge = [sOf(335, 398), sOf(85, 356)];           // cable-stayed bridge over the bay
T.gallery = [sOf(392, -250), sOf(404, -118)];       // open cliff gallery
T.inR = (s, r, pad = 0) => s > r[0] - pad && s < r[1] + pad;
// crests that unload the springs (centre s, height, half-width) and an arched bridge deck, then slope + vertical curvature
{ const { Y, TY } = T, KV = T.KV = new Float32Array(N), L = T.len, [b0, b1] = T.bridge; for (const [c, a, w] of [[335, 2.7, 22], [628, 1.6, 24], [2215, 2.1, 23], [2965, 2.6, 22]]) for (let i = 0; i < N; i++) { let d = i * T.ds - c; d -= Math.round(d / L) * L; if (Math.abs(d) < w * 4) Y[i] += a * Math.exp(-d * d / (2 * w * w)); }
  for (let i = 0; i < N; i++) { const t = (i * T.ds - b0) / (b1 - b0); if (t > 0 && t < 1) Y[i] += 4.2 * Math.sin(Math.PI * t) ** 2; }
  for (let i = 0; i < N; i++) TY[i] = (Y[(i + 1) % N] - Y[(i - 1 + N) % N]) / (2 * T.ds); for (let i = 0; i < N; i++) { const a = (i + 3) % N, b = (i - 3 + N) % N; KV[i] = (TY[a] - TY[b]) / (6 * T.ds); } }

// ---------- terrain ----------
const SZ = G.SZ, GN = 384, CS = SZ / GN, H = new Float32Array((GN + 1) ** 2);
const height = (x, z) => { const q = T.near(x, z), i = q.i, ry = T.Y[i], s = i * T.ds, ad = q.d, inside = q.o > 0, bk = -clamp(q.o, -10, 10) * Math.tan(T.bank(T.K[i]));
  const n1 = fbm(x * .006 + 9, z * .006 + 4, 5), n2 = fbm(x * .03 + 3, z * .03, 3); let h;
  if (inside) { const r = ss(14, 150, ad), ridge = 1 - Math.abs(fbm(x * .0052 + 40, z * .0052 + 17, 5) * 2 - 1); const base = lerp(ry, 24, ss(10, 110, ad));
    h = base + r * (ridge ** 2.2 * 96 + n1 * 18 - 8) + ss(11, 30, ad) * (n2 * 9 - 2.5 + ss(.45, .7, n1) * 7); }
  else { const shore = 26 + 74 * ss(.36, .66, fbm(x * .0045 + 70, z * .0045 + 30, 3)); const f = ss(9, shore, ad);
    h = lerp(ry, 1.2, f) + ss(12, 30, ad) * (1 - f * .8) * (n2 * 8 - 3); h -= ss(shore * .85, shore + 70, ad) * 17;
    if (h > -3 && h < 3) h = h * .6; }
  const bw = ss(T.bridge[0] - 6, T.bridge[0] + 34, s) * (1 - ss(T.bridge[1] - 34, T.bridge[1] + 6, s)); if (bw > 0) h = lerp(h, -9 + n2 * 3 + (inside ? ss(70, 190, ad) * 60 : 0), bw * ss(0, 1, 1));
  const nb = 1 - ss(10.4, 17, ad); if (nb > 0 && bw < 1) h = lerp(h, Math.min(ry + bk - .75, ry + 9), nb * (1 - bw));
  return h; };
for (let j = 0, i = 0; j <= GN; j++) for (let k = 0; k <= GN; k++, i++) { const x = -SZ / 2 + k * CS, z = -SZ / 2 + j * CS; H[i] = Math.abs(x) > 700 || Math.abs(z) > 690 ? -16 : height(x, z); }
G.hAt = (x, z) => { const fx = clamp((x + SZ / 2) / CS, 0, GN - .001), fz = clamp((z + SZ / 2) / CS, 0, GN - .001), X = fx | 0, Z = fz | 0, a = fx - X, b = fz - Z, i = Z * (GN + 1) + X; return (H[i] * (1 - a) + H[i + 1] * a) * (1 - b) + (H[i + GN + 1] * (1 - a) + H[i + GN + 2] * a) * b; };
// height + "sun shadow height" map used by every material
{ const D = new Uint16Array(GN * GN * 4), hf = THREE.DataUtils.toHalfFloat, sx = G.sun.x, sy = G.sun.y, sz = G.sun.z, l = Math.hypot(sx, sz), te = sy / l;
  for (let j = 0, i = 0; j < GN; j++) for (let k = 0; k < GN; k++, i++) { const x = -SZ / 2 + (k + .5) * CS, z = -SZ / 2 + (j + .5) * CS; let m = -99; for (let t = 14; t < 420; t += 9 + t * .02) m = Math.max(m, G.hAt(x + sx / l * t, z + sz / l * t) - t * te);
    D[i * 4] = hf(G.hAt(x, z)); D[i * 4 + 1] = hf(m); D[i * 4 + 3] = hf(1); }
  const t = new THREE.DataTexture(D, GN, GN, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; G.U.uHT.value = t; }

// shared ground colouring (terrain + road shoulders)
const GROUND = `
vec3 nz(vec2 p){return texture2D(uNoise,p).rgb;}
vec4 ground(vec3 w,vec3 n){vec3 a=nz(w.xz/210.),b=nz(w.xz/37.),c=nz(w.xz/7.3);float up=n.y;
  float m=a.r*.6+b.r*.4;
  vec3 gr=mix(vec3(.105,.165,.030),vec3(.235,.250,.052),smoothstep(.3,.7,m));gr=mix(gr,vec3(.33,.27,.085),smoothstep(.55,.78,a.g*.5+b.g*.5)*.75);gr*=.62+.75*c.g;
  vec2 rk=abs(n.x)>abs(n.z)?w.zy:w.xy;vec3 r1=nz(rk*vec2(1.,2.2)/46.),r2=nz(rk*vec2(1.,1.7)/11.);float st=nz(vec2(w.x*.002+r1.r*.05,w.y/42.+r1.g*.12)).g;
  vec3 ro=mix(vec3(.30,.185,.115),vec3(.56,.41,.28),st*.55+r1.r*.45);ro*=.50+.85*r2.g;ro*=.94+.1*smoothstep(.0,.3,r2.b);
  vec3 sa=vec3(.66,.52,.34)*(.82+.3*c.g);sa=mix(sa,sa*.52,1.-smoothstep(.1,.9,w.y));
  float rockA=1.-smoothstep(.70,.84,up+(b.g-.5)*.22);float sand=1.-smoothstep(1.7,3.4,w.y+(b.r-.5)*2.);
  vec3 col=mix(gr,sa,sand);col=mix(col,ro,rockA);return vec4(col,rockA);}
`;
const tMat = G.mat(new THREE.MeshStandardMaterial({ roughness: .96, metalness: 0, envMapIntensity: 1 }), s => {
  s.fragmentShader = s.fragmentShader.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + GROUND + 'float gRock;')
    .replace('#include <map_fragment>', 'vec3 gW=vFogW+cameraPosition;vec3 gN=inverseTransformDirection(normalize(vNormal),viewMatrix);vec4 gc=ground(gW,gN);diffuseColor.rgb=gc.rgb;gRock=gc.a;')
    .replace('#include <normal_fragment_maps>', `{float far=1.-smoothstep(120.,420.,length(vFogW));vec2 q=abs(gN.x)>abs(gN.z)?gW.zy:gW.xy;q=mix(gW.xz*1.3,q,gRock);float e=.35;
      float h0=nz(q/19.).g+nz(q/5.).g*.35,hx=nz((q+vec2(e,0.))/19.).g+nz((q+vec2(e,0.))/5.).g*.35,hy=nz((q+vec2(0.,e))/19.).g+nz((q+vec2(0.,e))/5.).g*.35;
      vec3 t=normalize(cross(gN,vec3(.01,.02,1.))),bt=cross(gN,t);vec3 wn=normalize(gN+(t*(h0-hx)+bt*(h0-hy))*mix(1.4,3.4,gRock)*far);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`); });
{ const B = 48; for (let cj = 0; cj < GN / B; cj++) for (let ci = 0; ci < GN / B; ci++) { const pos = [], nor = [], idx = []; let mx = -99;
    for (let j = 0; j <= B; j++) for (let k = 0; k <= B; k++) { const X = ci * B + k, Z = cj * B + j, i = Z * (GN + 1) + X, h = H[i]; mx = Math.max(mx, h); pos.push(-SZ / 2 + X * CS, h, -SZ / 2 + Z * CS);
      const a = H[Z * (GN + 1) + Math.max(X - 1, 0)], b = H[Z * (GN + 1) + Math.min(X + 1, GN)], c = H[Math.max(Z - 1, 0) * (GN + 1) + X], d = H[Math.min(Z + 1, GN) * (GN + 1) + X], n = new V3(a - b, 2 * CS, c - d).normalize(); nor.push(n.x, n.y, n.z);
      if (j < B && k < B) { const o = j * (B + 1) + k; idx.push(o, o + B + 1, o + 1, o + 1, o + B + 1, o + B + 2); } }
    if (mx < -8) continue; const m = new THREE.Mesh(G.geo({ position: [pos, 3], normal: [nor, 3] }, idx), tMat); m.receiveShadow = true; G.scene.add(m); } }

// ---------- road ----------
const OFF = [-11.4, -8.9, -8.55, -8.1, -7.5, -2.6, 2.6, 7.5, 8.1, 8.55, 8.9, 11.4], DY = [-1.15, -.02, .0, .07, 0, 0, 0, 0, .07, 0, -.02, -1.15];
const rMat = G.mat(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: 1.2 }), s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aR;varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aR;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n' + GROUND + 'float rRough,rWet;vec3 gW,gN;')
    .replace('#include <map_fragment>', `gW=vFogW+cameraPosition;gN=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float o=vR.x,sd=vR.y,ao=abs(o),aa=fwidth(o)*.75+.002,as=fwidth(sd)*.75+.002;vec3 a=nz(gW.xz/61.),b=nz(gW.xz/9.),c=nz(gW.xz/1.7);
      float gn=texture2D(uNoise,gW.xz*.9).a;
      vec3 as1=vec3(.082,.080,.084)*(.70+.45*b.g+.35*c.g)+gn*.012;
      float line=exp(-pow((ao-2.1)/1.5,2.));as1*=1.-.28*line*(.6+.6*b.r);                       // rubbered-in lines
      float seam=smoothstep(.05,.0,abs(b.b-.02))*smoothstep(.55,.7,a.g);as1*=1.-.12*seam;
      rWet=smoothstep(.52,.70,a.r*.75+b.r*.33+.06*smoothstep(4.,7.,ao))*(1.-smoothstep(7.3,7.6,ao));
      rRough=mix(.74+.14*c.g,.07+.05*b.g,rWet);as1*=mix(1.,.42,rWet);
      float wear=smoothstep(.18,.42,c.g*.55+b.g*.45);
      float ln=(1.-smoothstep(.09,.09+aa,abs(ao-7.1)));ln=max(ln,(1.-smoothstep(.075,.075+aa,abs(ao-2.5)))*smoothstep(0.,as,4.-mod(sd,11.))*step(12.,sd));
      vec3 col=mix(as1,vec3(.80,.78,.73),ln*wear);rRough=mix(rRough,min(rRough,.55),ln);
      float ck=mod(floor((o+30.)/.94)+floor(sd/.94),2.);float st=step(1.,sd)*step(sd,4.76)*step(ao,7.);col=mix(col,mix(vec3(.03),vec3(.85),ck),st*(.8+.2*wear));
      float kb=smoothstep(7.5-aa,7.5+aa,ao)*(1.-smoothstep(8.55-aa,8.55+aa,ao));float kz=smoothstep(.0045,.0058,abs(vR.z));
      float kp=smoothstep(.5-as*.5,.5+as*.5,abs(fract(sd/4.)-.5)*2.);vec3 kc=mix(vec3(.62,.035,.03),vec3(.82,.80,.76),kp)*(.72+.35*b.g);
      vec3 cg=vec3(.30,.28,.25)*(.7+.5*b.g);col=mix(col,mix(cg,kc,kz),kb);rRough=mix(rRough,.55,kb);
      vec4 g=ground(gW,vec3(0.,1.,0.));vec3 dirt=mix(vec3(.24,.185,.125)*(.6+.8*c.g),g.rgb,smoothstep(8.9,9.9,ao+(b.g-.5)*1.4));float od=smoothstep(8.55-aa,8.55+aa,ao);col=mix(col,dirt,od);rRough=mix(rRough,.95,od);diffuseColor.rgb=col;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rRough;')
    .replace('#include <normal_fragment_maps>', `{float k=(1.-rWet)*(1.-smoothstep(15.,70.,length(vFogW)));float e=.012;vec2 q=gW.xz/1.15;float h0=nz(q).g;vec3 wn=normalize(gN+vec3(h0-nz(q+vec2(e,0.)).g,0.,h0-nz(q+vec2(0.,e)).g)*.55*k);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`); });
{ const C = 60, W = OFF.length, p = new V3(), t = new V3(), r = new V3(), u = new V3();
  for (let c = 0; c < N; c += C) { const pos = [], aR = [], idx = [], e = Math.min(N, c + C); for (let i = c; i <= e; i++) for (let j = 0; j < W; j++) { const s = i * T.ds; T.at(s, OFF[j], p, t, r, u); const br = T.inR(s, T.bridge, 2) ? 1 : 0; pos.push(p.x, p.y + (br && Math.abs(OFF[j]) > 8.6 ? 0 : DY[j]), p.z); aR.push(OFF[j], i == N ? T.len : s, T.K[i % N]);
      if (i < e && j < W - 1) { const o = (i - c) * W + j; idx.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); } }
    const g = G.geo({ position: [pos, 3], aR: [aR, 3] }, idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i <= e - c; i++) for (let j = 3; j <= 8; j++) { T.at((c + i) * T.ds, 0, p, t, r, u); n.setXYZ(i * W + j, u.x, u.y, u.z); }
    const m = new THREE.Mesh(g, rMat); m.receiveShadow = true; G.scene.add(m); } }

// ---------- sky ----------
{ const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({ uniforms: G.U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;${G.GLSL}void main(){vec3 d=normalize(vD);vec3 c=skyTex(vec3(d.x,max(d.y,.004),d.z));float s=dot(d,uSun);c=c*1.02+vec3(34.,24.,13.)*smoothstep(.99955,.99985,s);gl_FragColor=vec4(c,1.);}` }));
  dome.frustumCulled = false; dome.renderOrder = 5; G.scene.add(dome); G.dome = dome;
  // image-based light: same sky plus a warm ground bounce
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.ShaderMaterial({ uniforms: G.U, side: THREE.BackSide, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;${G.GLSL}void main(){vec3 d=normalize(vD);vec3 c=skyTex(d)+vec3(9.,6.,3.)*pow(max(dot(d,uSun),0.),220.);vec3 g=mix(vec3(.115,.10,.085),skyTex(vec3(d.x,.03,d.z))*.55,smoothstep(-.22,0.,d.y));gl_FragColor=vec4(mix(g,c,smoothstep(-.02,.03,d.y)),1.);}` })));
  const pm = new THREE.PMREMGenerator(G.renderer); G.scene.environment = pm.fromScene(es, 0, .1, 100).texture; }

// ---------- sea ----------
{ const m = new THREE.Mesh(new THREE.CircleGeometry(3800, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: G.U, fog: false,
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW;${G.GLSL}
    float wv(vec2 p){float t=uTime;return texture2D(uNoise,p/47.+vec2(t*.010,t*.006)).g*1.0+texture2D(uNoise,p/19.+vec2(-t*.018,t*.013)).g*.5+texture2D(uNoise,p/6.5+vec2(t*.03,-t*.036)).g*.17;}
    void main(){vec3 d=vW-cameraPosition;float L=length(d);vec3 v=d/L;vec2 p=vW.xz;
      vec2 hu=p/${SZ.toFixed(1)}+.5;float th=(hu.x>0.&&hu.x<1.&&hu.y>0.&&hu.y<1.)?texture2D(uHT,hu).r:-16.;float dep=max(-th,0.);
      float e=.5+L*.004;float h=wv(p);vec3 n=vec3(h-wv(p+vec2(e,0.)),0.,h-wv(p+vec2(0.,e)))/e;float fl=1./(1.+L*.0045);n=normalize(vec3(n.x*1.7*fl,1.,n.z*1.7*fl));
      vec3 r=reflect(v,n);r.y=abs(r.y)+.015;r=normalize(r);float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.);F=min(F,.72);
      float sv=sunVis(vW+vec3(0.,2.,0.));
      vec3 deep=vec3(.006,.060,.095),mid=vec3(.010,.20,.23),sh=vec3(.10,.47,.42);
      vec3 w=mix(sh,mid,smoothstep(0.,3.4,dep));w=mix(w,deep,smoothstep(2.5,13.,dep));w*=.55+.75*sv;w+=vec3(.02,.13,.11)*smoothstep(.85,1.25,h)*sv*fl;
      w=mix(vec3(.50,.42,.29)*(.35+.6*sv),w,smoothstep(.0,.55,dep));
      vec3 c=mix(w,skyTex(r),F);
      vec3 hv=normalize(uSun-v);float sp=pow(max(dot(n,hv),0.),mix(520.,90.,smoothstep(60.,900.,L)));c+=vec3(10.,6.2,2.9)*sp*sv*(.25+F*2.);
      float fn=texture2D(uNoise,p/13.+uTime*.012).g*.6+texture2D(uNoise,p/4.1-uTime*.02).g*.4;
      float ring=sin(dep*3.1+uTime*1.1+fn*5.)*.5+.5;float fo=smoothstep(2.6,.0,dep)*smoothstep(.45,.75,ring*.62+fn*.5);fo=max(fo,smoothstep(.42,.05,dep));fo*=smoothstep(.30,.55,fn+.12);
      fo=max(fo,smoothstep(1.17,1.3,h)*.35*fl);c=mix(c,vec3(1.05,.93,.82)*(.4+.75*sv),clamp(fo,0.,1.)*.9);
      gl_FragColor=vec4(fogMix(c,d),1.);}` }));
  m.position.y = 0; G.scene.add(m); G.sea = m; }
});
