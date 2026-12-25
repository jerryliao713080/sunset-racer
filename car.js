'use strict';
/* Car bodies (designs in cars.js), sculpted as a signed-distance field, meshed with surface nets, painted per pixel in object space */
G.parts.push(() => {
const THREE = G.THREE, { ss, clamp, lerp } = G;
const cmat = (m, fn) => { m.defines = { ...m.defines, SNOWK: '0.' }; return G.mat(m, fn); }; // cars stay clear of snow
const curve = pts => { // smooth 1D profile through [z,value] points, baked to a table
  const z0 = pts[0][0], z1 = pts[pts.length - 1][0], M = 400, t = new Float32Array(M + 1), n = pts.length;
  const sl = pts.map((p, i) => i == 0 ? (pts[1][1] - p[1]) / (pts[1][0] - p[0]) : i == n - 1 ? (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]) : (pts[i + 1][1] - pts[i - 1][1]) / (pts[i + 1][0] - pts[i - 1][0]));
  for (let i = 0, k = 0; i <= M; i++) { const z = z0 + (z1 - z0) * i / M; while (k < n - 2 && z > pts[k + 1][0]) k++; const h = pts[k + 1][0] - pts[k][0], u = (z - pts[k][0]) / h, u2 = u * u, u3 = u2 * u; t[i] = (2 * u3 - 3 * u2 + 1) * pts[k][1] + (u3 - 2 * u2 + u) * h * sl[k] + (3 * u2 - 2 * u3) * pts[k + 1][1] + (u3 - u2) * h * sl[k + 1]; }
  return z => { const f = clamp((z - z0) / (z1 - z0), 0, 1) * M, i = Math.min(f | 0, M - 1); return t[i] + (t[i + 1] - t[i]) * (f - i); }; };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k), gs = (v, c, w) => { v = (v - c) / w; return Math.exp(-v * v); };
let shell = .06;
const field = m => { const TOP = curve(m.TOP), WID = curve(m.WID), BOT = curve(m.BOT), CAB = curve(m.CAB), W = m.W, cb = m.cab, [wa, wy, wk, wz, wl] = m.waist, [sa, sy, sk] = m.sh, F = m.ff, B = m.fr, n = m.nose, t = m.tail;
  return (x, y, z) => { const ax = Math.abs(x), w = WID(z), yn = (y - m.ym) / m.yh;
  let hw = w * (1 - (yn > 0 ? m.up : m.dn) * yn * yn) - wa * gs(y, wy, wk) * gs(z, wz, wl) + sa * gs(y, sy, sk) * ss(1.7, .9, z);
  const top = TOP(z) + F[0] * gs(z, F[1], F[2]) * ss(F[3], F[4], ax) + B[0] * gs(z, B[1], B[2]) * ss(B[3], B[4], ax) - m.dish * (.028 * gs(ax, .30, .20) * ss(.7, 1.2, z) + .02 * ss(-1.7, -2.2, z) * ss(.5, .0, ax));
  let d = smax(ax - hw, y - top, m.ke); d = smax(d, BOT(z) - y, .05);
  d = smax(d, z - (n[0] - n[1] * ax * ax - n[2] * (y - n[3]) * (y - n[3])), n[4]);
  d = smax(d, t[0] + t[1] * ax * ax + (y < t[2] ? (t[2] - y) * t[3] : (y - t[2]) * t[4]) - z, t[5]);
  const zc = z + (z > 0 ? cb.f : cb.r) * x * x, taper = cb.t1 * ss(-.15, -1.8, z) + cb.t2 * ss(.1, .9, z), cw = cb.b - taper - cb.s * Math.max(y - cb.y, -.05);
  let c = smax(ax - cw, y - CAB(zc) + cb.c * ax * ax, cb.k); c = Math.max(c, cb.lo - y, z - cb.z1, cb.z0 - z); d = smin(d, c, cb.j); if (m.add) d = m.add(d, ax, y, z, smin); if (m.cut) d = m.cut(d, ax, y, z, smax);
  for (const q of [W.zf, W.zr]) { const r = Math.hypot(z - q, y - W.y); if (r < .62) { d -= m.flare * gs(r, W.R + .035, .04) * ss(W.x - .145, W.x + .055, ax); d = smax(d, -Math.max(r - W.R - .03, W.x - .285 - ax, ax - hw + shell, y - top + shell * .9), .012); } }
  return d; }; };
const mesh = (car, cs) => { shell = Math.max(.06, cs * 1.5); const sdf = field(car), x0 = 0, y0 = .06, z0 = car.z[0], nx = Math.ceil(1.10 / cs) + 2, ny = Math.ceil((car.ymax - y0) / cs) + 1, nz = Math.ceil((car.z[1] - z0) / cs) + 1, F = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = sdf((i - 1) * cs, y0 + j * cs, z0 + k * cs);
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0, sx = 0, sy = 0, sz = 0, n = 0; const f = []; for (let c = 0; c < 8; c++) { const v = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; f.push(v); if (v < 0) m |= 1 << c; } if (m == 0 || m == 255) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const c = a | b, fa = f[a], fb = f[c]; if ((fa < 0) == (fb < 0)) continue; const t = fa / (fa - fb); sx += (a & 1) + (b == 1 ? t : 0); sy += (a >> 1 & 1) + (b == 2 ? t : 0); sz += (a >> 2) + (b == 4 ? t : 0); n++; }
    id[at(i, j, k)] = pos.length / 3; let px = (i - 1 + sx / n) * cs, py = y0 + (j + sy / n) * cs, pz = z0 + (k + sz / n) * cs;
    for (let q = 0; q < 2; q++) { const e = .004, d = sdf(px, py, pz), gx = sdf(px + e, py, pz) - d, gy = sdf(px, py + e, pz) - d, gz = sdf(px, py, pz + e) - d, l = (gx * gx + gy * gy + gz * gz) / (e * e) || 1, s = clamp(d / l, -cs * .5, cs * .5) / e; px -= gx * s; py -= gy * s; pz -= gz * s; }
    pos.push(px, py, pz); }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[at(i, j, k)] < 0;
    if (s != F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s != F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s != F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
  // normals + ambient occlusion straight from the field, then mirror x
  const n = pos.length / 3, P = [], NN = [], A = [], I = [];
  for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], e = .012; let a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    let ao = 1; for (const h of [.05, .12, .22]) ao -= clamp(h - sdf(x + a * h, y + b * h, z + c * h), 0, h) * 1.5; P.push(x, y, z); NN.push(a, b, c); A.push(clamp(ao, .12, 1)); }
  for (let i = 0; i < n; i++) { P.push(-P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); NN.push(-NN[i * 3], NN[i * 3 + 1], NN[i * 3 + 2]); A.push(A[i]); }
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (P[a * 3] < -cs * .6 || P[b * 3] < -cs * .6 || P[c * 3] < -cs * .6) continue; I.push(a, b, c, a + n, c + n, b + n); }
  return { P, NN, A, I, n: 2 * n }; };
// hard parts: id 1 = carbon, 2 = bright metal, 3 = caliper, 4 = red rubber
const extras = car => { const L = [], M = G.M, W = car.W, add = (g, id, m) => L.push({ g: g.index ? g.toNonIndexed() : g, id, m }); car.extra(add, M, car); for (const s of [-1, 1]) for (const z of [W.zf, W.zr]) add(G.box(.07, .20, .09), 3, M(s * (W.x - .045), W.y + .02, z - .185)); return L; };
const build = (car, cs) => { const m = mesh(car, cs), pos = m.P, nor = m.NN, d = []; for (let i = 0; i < m.n; i++) d.push(0, m.A[i]); const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const e of extras(car)) { const p = e.g.attributes.position, q = e.g.attributes.normal; nm.getNormalMatrix(e.m); const b = pos.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(e.m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); d.push(e.id, .9); m.I.push(b + i); } }
  return G.geo({ position: [pos, 3], normal: [nor, 3], aD: [d, 2] }, m.I); };

G.numTex = G.tex(1024, 512, (c, w, h) => { c.fillStyle = '#e9eae6'; c.fillRect(0, 0, w, h); G.CARS.forEach((k, i) => { const x = i % 4 * 256, y = (i >> 2) * 128; c.strokeStyle = '#20242a'; c.lineWidth = 5; c.strokeRect(x + 7, y + 7, 242, 114); c.fillStyle = '#14181d'; c.font = "800 66px 'Saira Condensed','Arial Narrow',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k.plate[0], x + 128, y + 70, 220); }); });
G.carU = { uNum: { value: G.numTex } };
const f3 = v => v < 0 ? `(${(+v).toFixed(4)})` : (+v).toFixed(4), v2 = a => `vec2(${f3(a[0])},${f3(a[1])})`;
const paintOf = car => { const pi = G.CARS.indexOf(car), WH = car.W, cb = car.cab, mat = cmat(new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .55, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1 }), s => { Object.assign(s.uniforms, G.carU);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aD;attribute vec4 aFx;varying vec2 vD;varying vec4 vFx;varying vec3 vO,vON,vVO;flat varying mat3 vMO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vFx=aFx;vO=position;vON=normal;{mat4 im=modelMatrix;\n#ifdef USE_INSTANCING\nim=im*instanceMatrix;\n#endif\nmat3 r3=mat3(im);vMO=r3;vVO=transpose(r3)*(cameraPosition-(im*vec4(position,1.)).xyz);}');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vD;varying vec4 vFx;varying vec3 vO,vON,vVO;flat varying mat3 vMO;uniform sampler2D uNum;uniform samplerCube uPr;uniform float uPK;float cR,cM,cC,bmp;vec3 cE;
    ${G.low ? 'vec3 cabin(vec3 o,vec3 d){return vec3(.004);}' : `
    float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
    vec2 cab(vec3 q){float k=${f3((car.ymax - .30) / 1.12)};q.y=(q.y-.30)/k;q.z-=${f3((cb.z0 + cb.z1) / 2 + .12)};vec3 s=q;s.x=abs(q.x)-.36;float a=s.y-.42;vec3 b=vec3(s.x,s.y,s.z+.26+a*.28);
      float d=min(bx(b-vec3(0.,.44,0.),vec3(.215,.30,.055),.05),bx(b-vec3(0.,.80,.0),vec3(.11,.075,.045),.04));d=min(d,bx(b-vec3(.17,.46,.06),vec3(.05,.24,.05),.04));d=min(d,bx(b-vec3(-.17,.46,.06),vec3(.05,.24,.05),.04));vec2 r=vec2(d,1.);
      float e=bx(q-vec3(0.,.37,.72),vec3(.76,.12,.20),.05);if(e<r.x)r=vec2(e,2.);e=q.y-.02;if(e<r.x)r=vec2(e,2.);
      vec3 w=q-vec3(.36,.46,.40);w.yz=mat2(.90,.43,-.43,.90)*w.yz;e=length(vec2(length(w.xy)-.165,w.z))-.016;if(e<r.x)r=vec2(e,3.);
      vec3 h=q-vec3(.36,.80,-.07);e=length(h*vec3(1.08,.96,.94))-.135;if(e<r.x)r=vec2(e,4.);e=bx(q-vec3(.36,.46,-.12),vec3(.19,.19,.11),.10);if(e<r.x)r=vec2(e,5.);
      e=min(length(vec2(abs(q.x)-.60,q.z+.52+(q.y-.4)*.35))-.020,length(vec2(q.y-.88,q.z+.68))-.020);if(e<r.x)r=vec2(e,6.);return r;}
    vec3 cabin(vec3 o,vec3 d){vec3 up=skyA(vec3(0.,1.,0.))*skyO(vFogW+cameraPosition);float t=.03,k=0.;vec3 q=o;vec2 r;for(int i=0;i<26;i++){q=o+d*t;r=cab(q);if(r.x<.006){k=r.y;break;}t+=max(r.x*.95,.012);if(t>2.6)break;}
      vec3 wd=normalize(vMO*d);
      if(k<.5){vec3 c=wd.y>-.08?(uPK>.5?textureLod(uPr,wd,2.5).rgb:skyL(normalize(vec3(wd.x,max(wd.y,.02),wd.z)),4.)*.6):up*.12;return min(c,vec3(2.5))*vec3(.40,.44,.43);}
      vec2 e=vec2(.01,0.);vec3 n=normalize(vec3(cab(q+e.xyy).x-r.x,cab(q+e.yxy).x-r.x,cab(q+e.yyx).x-r.x));vec3 a=k<1.5?mix(vec3(.030),vec3(.22,.012,.010),step(abs(abs(q.x)-.36),.10)):k<2.5?vec3(.022):k<3.5?vec3(.03):k<4.5?mix(vec3(.62,.62,.60),vec3(.01),step(.02,d.z>0.?-1.:q.z)*step(abs(n.y),.35)*step(.4,n.z)):k<5.5?vec3(.05,.07,.16):vec3(.30);
      float s=max(dot(n,transpose(vMO)*uSun),0.)*uDay*.8;return a*(up*(.30+.45*max(n.y,0.)+.15*max(-d.z*n.z,0.))+vec3(1.,.93,.82)*s*sunVis(vFogW+cameraPosition)+(1.-uDay)*vec3(.10,.09,.08))*.72;}`}
    float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
    float rb(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
    float poly(vec2 p,vec2 v[6]){float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=5;i<6;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s*=-1.;}return s*sqrt(d);}`)
  .replace('#include <map_fragment>', `
    vec3 p=vO;float ax=abs(p.x);if(vD.x<.5&&ax>${f3(WH.x - .105)}&&min(length(p.zy-${v2([WH.zf, WH.y])}),length(p.zy-${v2([WH.zr, WH.y])}))<${f3(WH.R)})discard;vec3 n=normalize(vON);float aw=max(max(length(dFdx(p)),length(dFdy(p))),.001);
    #define IN(d) (1.-smoothstep(-aw*.5,aw*.5,(d)))
    vec3 pc=diffuseColor.rgb;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
pc*=vColor;
#endif
cR=.33;cM=${car.solid ? '.0' : '.72'};cC=1.;cE=vec3(0.);bmp=0.;float isP=1.;float ao=vD.y;
    float fl=texture2D(uNoise,p.zy*3.+p.x*2.).a;{vec3 vo=normalize(vVO);float nv=max(dot(n,vo),0.);float mx=max(pc.r,max(pc.g,pc.b)),cs=smoothstep(.22,.65,(mx-min(pc.r,min(pc.g,pc.b)))/max(mx,.01));vec3 pd=pc*pc;pc=mix(pc*${car.solid?'.72':'.62'},mix(pd,pd*pd*.6,.35),cs);pc*=${car.solid ? '1.02' : '2.05'}*mix(.55,1.05,nv*nv)*(.95+.10*fl);float sk=fract(sin(dot(floor(p*620.),vec3(12.99,78.23,37.72)))*43758.5);pc*=1.+(sk-.5)*.55*smoothstep(.0022,.0008,aw)*${car.solid ? '.0' : '.72'}*1.8;}
    if(vD.x>.5){cC=0.;if(vD.x<1.5){diffuseColor.rgb=vec3(.018);cR=.42;cM=0.;cC=.12;}else if(vD.x<2.5){diffuseColor.rgb=vec3(.72,.70,.68);cR=.18;cM=1.;}else if(vD.x<3.5){diffuseColor.rgb=vec3(.75,.16,.02);cR=.4;cM=.1;}else{diffuseColor.rgb=vec3(.55,.02,.02);cR=.7;cM=0.;}}
    else{
      const float ZF=${f3(WH.zf)},ZR=${f3(WH.zr)};vec3 col=pc;vec2 zy=p.zy;float side=smoothstep(.42,.60,abs(n.x));
      // livery: twin stripes + lower flank fade + number
      float stripe=${car.stripe ? 'IN(abs(ax-.155)-.085)*step(.25,n.y+.15)' : '0.'};col=mix(col,vFx.w>.5?vec3(.02):vec3(.86,.85,.82),stripe*step(-1.95,p.z-step(.76,p.y))*vFx.z);${car.livery || ''}
      // glass
      float zc=p.z+(p.z>0.?${f3(cb.f)}:${f3(cb.r)})*p.x*p.x;float tp=${f3(cb.t1)}*smoothstep(-.15,-1.8,p.z)+${f3(cb.t2)}*smoothstep(.1,.9,p.z);float cw=${f3(cb.b)}-tp-${f3(cb.s)}*(p.y-${f3(cb.y)});
      float ws=max(max(${f3(car.ws[0])}-zc,zc-${f3(car.ws[1])}),max(ax-cw+${f3(car.ws[3])},${f3(car.ws[2])}-p.y));
      float rs=max(max(${f3(car.rs[0])}-zc,zc-${f3(car.rs[1])}),max(ax-cw+${f3(car.rs[3])}+.05*(-p.z-.6),${f3(car.rs[2])}-p.y));
      vec2 sg[6];${car.sg.map((q, i) => `sg[${i}]=${v2(q)};`).join('')}
      float sw=max(poly(zy,sg),.46-abs(n.x));float gl=min(ws,min(rs,sw));float g=IN(gl);float trim=IN(gl-.016);
      float pil=0.;${car.pil.map(q => `pil=max(pil,IN(abs(p.z-${f3(q[0])}+(p.y-.9)*${f3(q[1])})-${f3(q[2])})*IN(sw));`).join('')}
      col=mix(col,vec3(.012),trim);cR=mix(cR,.5,trim);cM=mix(cM,0.,trim);
      col=mix(col,vec3(.004),g);cM=mix(cM,0.,g);cR=mix(cR,.04,g);cC=mix(cC,1.,g);if(g*(1.-pil)>.01)cE+=cabin(p,normalize(-vVO))*g*(1.-pil);col=mix(col,vec3(.006),pil);
      float lv=${car.louver ? 1 : 0}.*IN(rs)*smoothstep(.5,.35,abs(fract(p.z*9.)-.5))*step(p.z,-.95);col=mix(col,vec3(.02),lv*.8);cC*=1.-lv*.8;cR=mix(cR,.6,lv*.8);
      // roof goes dark for a floating canopy
      float roof=${car.roofDark}.*IN(max(max(${f3(car.roofZ[0])}-zc,zc-${f3(car.roofZ[1])}),max(ax-cw+.05,1.0-p.y)));col=mix(col,vec3(.014),roof);cM=mix(cM,.1,roof);cR=mix(cR,.2,roof);
      // shut lines
      float ln=9.;${car.door.map(d => `ln=min(ln,min(seg(zy,${v2(d[0])},${v2(d[1])}),seg(zy,${v2(d[1])},${v2(d[2])})));`).join('')}ln=min(ln,seg(zy,${v2(car.door[0][2])},${v2(car.door[car.door.length - 1][2])}));ln=mix(9.,ln,step(.55,abs(n.x)));
      ${car.lines}
      float lm=(1.-smoothstep(.0020,.0020+aw,ln))*min(1.,.0052/aw+.25);col*=1.-.82*lm;cC*=1.-lm;bmp=smoothstep(.013,.002,ln)*-.0045;
      float hn=IN(max(abs(p.z-${f3(car.handle[0])})-.085,abs(p.y-${f3(car.handle[1])})-.012))*side;${car.handle2 ? `hn=max(hn,IN(max(abs(p.z-${f3(car.handle2[0])})-.085,abs(p.y-${f3(car.handle2[1])})-.012))*side);` : ''}col=mix(col,vec3(.03),hn);
      // hood vents
      float hv=${car.vent};col=mix(col,vec3(.012),hv*(.55+.45*step(.5,fract(p.z*26.))));cC*=1.-hv;
      // black lower body, openings, arches
      float lo=IN(p.y-${f3(car.sill)}-.05*smoothstep(-1.,-2.,p.z)*step(p.z,-1.8));float op=smoothstep(.72,.5,ao);
      float r1=length(zy-${v2([WH.zf, WH.y])}),r2=length(zy-${v2([WH.zr, WH.y])});float well=IN(min(r1,r2)-${(WH.R + .034).toFixed(4)})*step(n.y,.15)*max(step(ax,${f3(WH.x - .045)}),smoothstep(.75,.4,abs(n.x)));
      vec2 ac=p.z>0.?${v2([WH.zf, WH.y])}:${v2([WH.zr, WH.y])};vec2 ad=ac-zy;well=max(well,IN(length(ad)-${(WH.R + .075).toFixed(3)})*step(.25,dot(n.zy,ad)/max(length(ad),.001))*step(ax,${f3(WH.x + .145)}));
      well=max(well,IN(min(r1,r2)-${(WH.R + .050).toFixed(4)})*step(${f3(WH.x - .20)},ax));
      float bk=0.;${car.dark}float op2=bk;bk=max(bk,max(lo,well));float msh=.4+.6*step(.35,fract((p.x+p.y)*28.))*step(.35,fract((p.x-p.y)*28.));
      col=mix(col,vec3(.014)*mix(1.,msh*1.6,op2),bk);cR=mix(cR,.62,bk);cM=mix(cM,0.,bk);cC*=1.-bk;
      ${car.lamps}
      ${[1, 2].map(k => car.plate[k] ? `{vec2 q=vec2(${k == 1 ? 'p.x' : '-p.x'},p.y-${f3(car.plate[k])});if(abs(q.x)<.19&&abs(q.y)<.082&&n.z${k == 1 ? '<-' : '>'}.25&&abs(p.z)>1.5){vec3 t=texture2D(uNum,vec2((${pi % 4}.5-q.x/.38)/4.,(${3 - (pi >> 2)}.5+q.y/.164)/4.)).rgb;col=t*.8;cE=vec3(0.);cM=0.;cR=.5;cC=.2;}}` : '').join('')}
      col*=mix(.35,1.,ao);diffuseColor.rgb=col;}
    float gAO=ao;`)
  .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=cE;')
  .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.clearcoat=cC;material.clearcoatF0=vec3(${car.solid?'.13':'.12'});{vec3 wn=inverseTransformDirection(normal,viewMatrix),wv=normalize(vFogW);float fr=.20+.80*pow(1.-max(dot(-wv,wn),0.),4.);totalEmissiveRadiance+=lampR(vFogW+cameraPosition,reflect(wv,wn))*fr*max(cC,.15)*11.;}`)
  .replace('#include <normal_fragment_maps>', `{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);if(vD.x<.5){vec3 no=normalize(vON),uv=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,tg=normalize(cross(uv,normal)+vec3(1e-5));float ez=smoothstep(.80,.95,abs(no.z)),ex=smoothstep(.80,.95,abs(no.x)),kc=cC*step(cR,.36);float sg=sign(dot(tg,sx)*dFdx(vO.x)+dot(tg,sy)*dFdy(vO.x));normal=normalize(normal+kc*(uv*(ez*clamp((vO.y-.70)*1.15,-.35,.42)+ex*clamp((vO.y-.62)*.95,-.30,.40))+tg*sg*ez*vO.x*abs(vO.x)*.42));}vec2 dh=vec2(dFdx(bmp),dFdy(bmp))*gate;vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);vec3 g=sign(det)*(dh.x*r1+dh.y*r2);normal=normalize(max(abs(det),1e-9)*normal-g);}`.replace('*gate', '*smoothstep(.02,.004,max(length(dFdx(vO)),length(dFdy(vO))))'))
  // fake moving scenery in the reflections: dark tree line that streams past, plus occlusion of bounced light near the ground
  .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', `vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
      {vec3 wp=vFogW+cameraPosition;vec2 q=(wp.xz+reflectVec.xz*14.)/38.;float t=texture2D(uNoise,q).r*.30+texture2D(uNoise,q*3.7).g*.10-.055;float e=reflectVec.y;float k=smoothstep(t+.05,t-.02,e)*smoothstep(-.25,.0,e);envMapColor.rgb*=mix(1.,.30,k*(1.-roughness*.6)*(1.-uPK));if(uPK>.5)envMapColor.rgb=mix(textureLod(uPr,reflectVec,roughness*9.).rgb,envMapColor.rgb,smoothstep(.45,.75,roughness));}`))
  .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(.25,1.,gAO);clearcoatSpecularIndirect*=smoothstep(.25,.8,gAO);'); });
// envmap chunk must come after the noise uniforms exist
const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); const t = s.fragmentShader.replace('#include <fog_pars_fragment>', ''); s.fragmentShader = t.replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>'); }; mat.customProgramCacheKey = () => 'paint-' + car.id; return mat; };

// wheels: one tyre, five rim styles (0 twin five-spoke, 1 six-spoke, 2 fine mesh, 3 chunky eight-spoke, 4 wide five-spoke), tinted per car
const RW = .345, lathe = (p, n) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n); g.rotateZ(-Math.PI / 2); return g; };
const plate = (r, w, x, n) => { const g = G.cyl(r, r, w, n); g.rotateZ(-Math.PI / 2); g.translate(x, 0, 0); return g; };
const tire = () => { const w = .135; return [{ g: lathe([[.245, -w * .92], [.262, -w], [.315, -w * 1.02], [.336, -w * .90], [RW, -w * .70], [RW, w * .70], [.336, w * .90], [.315, w * 1.02], [.262, w], [.245, w * .92]], 40), c: [.018, .018, .02] }, { g: plate(.185, .024, -.015, 32), c: [.24, .23, .22] }, { g: plate(.225, .01, -.09, 24), c: [.01, .01, .01] }]; };
const rim = st => { const L = [], one = [1, 1, 1]; L.push({ g: lathe([[.246, -.125], [.250, .120], [.238, .128], [.226, .118], [.222, -.02], [.215, -.125]], 40), c: st == 3 ? [2.6, 2.5, 2.4] : [.92, .92, .92] });
  const spoke = (a, w0, w1, d, lean, r1 = .232) => { const sh = new THREE.Shape(); sh.moveTo(-w0, .03); sh.lineTo(-w1, r1); sh.lineTo(w1, r1); sh.lineTo(w0, .03); const sg = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 1 }); L.push({ g: sg, m: new THREE.Matrix4().makeRotationX(a).multiply(G.M(.072, 0, 0, 0, Math.PI / 2, 0)).multiply(G.M(0, 0, 0, .10, 0, lean)), c: one }); };
  const TAU = Math.PI * 2; if (st == 0) for (let i = 0; i < 5; i++) for (const o of [-.15, .15]) spoke(i / 5 * TAU + o, .017, .011, .022, o * -.5); else if (st == 1) for (let i = 0; i < 6; i++) spoke(i / 6 * TAU, .030, .019, .026, 0); else if (st == 2) for (let i = 0; i < 9; i++) for (const o of [-1, 1]) spoke(i / 9 * TAU + o * .10, .009, .006, .018, o * .22, .236); else if (st == 3) for (let i = 0; i < 8; i++) spoke(i / 8 * TAU, .024, .028, .030, 0, .222); else for (let i = 0; i < 5; i++) spoke(i / 5 * TAU, .034, .040, .030, 0);
  L.push({ g: plate(st == 3 ? .068 : .056, .05, .085, 20), c: [.8, .8, .8] }, { g: plate(.026, .05, .094, 16), c: st == 3 ? [2.5, 2.5, 2.5] : [1.3, 1.3, 1.3] }); return L; };
const wheelM = [cmat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMapIntensity: .8 })), cmat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .92, envMapIntensity: 1.2 }))];

// contact shadow + nitro flames
const blobM = cmat(new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv*2.-1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <fog_fragment>', 'vec2 q=abs(vB)*vec2(1.32,2.72);vec2 e=max(q-vec2(.70,1.95),0.);gl_FragColor=vec4(0.,0.,0.,.86*pow(1.-smoothstep(0.,.62,length(e)),1.6));'); });
const flameM = new THREE.ShaderMaterial({ uniforms: G.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float vL;varying vec3 vN,vP;void main(){vL=uv.y;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vP=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying float vL;varying vec3 vN,vP;uniform float uTime;void main(){float f=pow(abs(dot(normalize(vN),normalize(vP))),1.4);float a=pow(vL,1.5);vec3 c=mix(vec3(.15,.65,3.4),vec3(5.,8.,11.),a*f);c+=vec3(5.,1.6,.3)*smoothstep(.5,.15,vL)*.5;gl_FragColor=vec4(c*a*f*(.8+.2*sin(uTime*90.+vL*20.))*2.2,1.);}' });

// n cars; slot 0 is the player's (fine mesh, built on demand), slot i drives types[i-1]
G.makeCars = (n, types) => { const im = (g, m, c, parent = G.scene) => { const x = new THREE.InstancedMesh(g, m, c); x.frustumCulled = false; x.castShadow = true; x.receiveShadow = true; parent.add(x); return x; };
  const col = new THREE.Color(), mats = {}, matOf = t => mats[t.id] || (mats[t.id] = paintOf(t)), heroes = {}, group = new THREE.Group(); G.scene.add(group);
  const C = { spec: [null, ...types], tire: im(G.merge(tire()), wheelM[0], n * 4), rims: [0, 1, 2, 3, 4].map(k => im(G.merge(rim(k)), wheelM[1], n * 4)), blob: im(new THREE.PlaneGeometry(2.64, 5.44).rotateX(-Math.PI / 2), blobM, n), flame: im(G.cyl(.082, .012, .95, 14, true).rotateX(Math.PI / 2).translate(0, 0, -.48), flameM, 4), riv: [] };
  const lows = {}, low = t => lows[t.id] || (lows[t.id] = { g: build(t, .062), p: build(t, .14) }), proxM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // rivals: one draw per model, so several cars of a kind share it
  const kinds = [...new Set(types)].map(t => { const c = types.filter(x => x == t).length, g = low(t), fx = new THREE.InstancedBufferAttribute(new Float32Array(4 * c), 4); g.g.setAttribute('aFx', fx); const b = im(g.g, matOf(t), c), p = im(g.p, proxM, c); b.castShadow = false; return { t, b, p, fx, k: 0 }; });
  types.forEach((t, i) => { const q = kinds.find(k => k.t == t); C.riv[i] = [q, q.k++]; });
  C.blob.castShadow = C.blob.receiveShadow = C.flame.castShadow = false; C.blob.renderOrder = 1; C.flame.renderOrder = 20;
  const tint = (i, t) => { col.setRGB(...t.rimC); for (let k = 0; k < 4; k++) C.rims[t.rim].setColorAt(i * 4 + k, col); C.rims[t.rim].instanceColor.needsUpdate = true; }; C.rims.forEach(r => { for (let k = 0; k < n * 4; k++) r.setColorAt(k, col.set(1, 1, 1)); }); types.forEach((t, i) => tint(i + 1, t));
  C.heroHex = '#fff'; C.has = t => !!heroes[t.id];
  C.setCar = t => { let h = heroes[t.id]; if (!h) { const g = build(t, G.low ? .040 : .032), fx = new THREE.InstancedBufferAttribute(new Float32Array(4), 4); g.setAttribute('aFx', fx); h = heroes[t.id] = im(g, matOf(t), 1, group); h.fx = fx; } for (const k in heroes) heroes[k].visible = heroes[k] == h; if (C.hero) h.setMatrixAt(0, C.hero.instanceMatrix.array.length ? new THREE.Matrix4().fromArray(C.hero.instanceMatrix.array) : new THREE.Matrix4()); C.hero = h; C.spec[0] = t; tint(0, t); C.color(0, C.heroHex); C.tris = h.geometry.index.count / 3; };
  C.color = (i, hex) => { col.set(hex); if (!i) { C.heroHex = hex; if (!C.hero) return; } const [m, k] = i ? [C.riv[i - 1][0].b, C.riv[i - 1][1]] : [C.hero, 0]; m.setColorAt(k, col); m.instanceColor.needsUpdate = true; };
  C.fx = (i, brake, num, stripe, dark) => { const [a, k] = i ? [C.riv[i - 1][0].fx, C.riv[i - 1][1]] : [C.hero.fx, 0]; a.setXYZW(k, brake, num, stripe, dark); a.needsUpdate = true; };
  const m = new THREE.Matrix4(), w = new THREE.Matrix4(), w2 = new THREE.Matrix4(), z = new THREE.Matrix4().makeScale(0, 0, 0);
  // base: chassis frame on the road; roll/pitch/heave only move the body
  C.place = (i, base, roll, pitch, heave, steer, spin, boost, hide, ground = base) => { const t = C.spec[i], W = t.W, rs = W.r / RW; m.copy(base).multiply(G.M(0, heave, 0, pitch, 0, roll)); if (i) { const [q, k] = C.riv[i - 1]; q.b.setMatrixAt(k, hide ? z : m); q.p.setMatrixAt(k, w.copy(m).multiply(G.M(0, .02, 0, 0, 0, 0, .95))); } else C.hero.setMatrixAt(0, hide ? z : m); C.blob.setMatrixAt(i, hide ? z : w.copy(ground).multiply(G.M(0, .018, 0, 0, 0, 0, W.x / .845, 1, (t.z[1] - t.z[0]) / 4.9)));
    let k = i * 4; for (const f of [1, 0]) for (const s of [-1, 1]) { w.copy(base).multiply(G.M(s * W.x, W.y, f ? W.zf : W.zr, 0, (f ? steer : 0) + (s < 0 ? Math.PI : 0), 0)).multiply(G.M(0, 0, 0, spin * s, 0, 0, W.w, rs, rs)); if (hide) w.copy(z); C.tire.setMatrixAt(k, w); for (let r = 0; r < 5; r++) C.rims[r].setMatrixAt(k, r == t.rim ? w : z); k++; }
    if (!i) for (let q = 0; q < 4; q++) { const e = t.ex[q]; C.flame.setMatrixAt(q, e && boost > .01 ? w.copy(m).multiply(G.M(e[0], e[1], e[2], 0, 0, 0, t.ex.length < 3 ? 1.35 : 1, t.ex.length < 3 ? 1.35 : 1, boost * (.8 + Math.random() * .4))) : z); } };
  C.flush = () => { for (const x of [C.hero, C.tire, C.blob, C.flame, ...C.rims, ...kinds.flatMap(k => [k.b, k.p])]) x.instanceMatrix.needsUpdate = true; }; return C; };
});
