'use strict';
/* Original coupe, sculpted as a signed-distance field, meshed with surface nets, painted per pixel in object space */
G.parts.push(() => {
const THREE = G.THREE, { ss, clamp, lerp } = G;
const curve = pts => { // smooth 1D profile through [z,value] points, baked to a table
  const z0 = pts[0][0], z1 = pts[pts.length - 1][0], M = 400, t = new Float32Array(M + 1), n = pts.length;
  const sl = pts.map((p, i) => i == 0 ? (pts[1][1] - p[1]) / (pts[1][0] - p[0]) : i == n - 1 ? (p[1] - pts[i - 1][1]) / (p[0] - pts[i - 1][0]) : (pts[i + 1][1] - pts[i - 1][1]) / (pts[i + 1][0] - pts[i - 1][0]));
  for (let i = 0, k = 0; i <= M; i++) { const z = z0 + (z1 - z0) * i / M; while (k < n - 2 && z > pts[k + 1][0]) k++; const h = pts[k + 1][0] - pts[k][0], u = (z - pts[k][0]) / h, u2 = u * u, u3 = u2 * u; t[i] = (2 * u3 - 3 * u2 + 1) * pts[k][1] + (u3 - 2 * u2 + u) * h * sl[k] + (3 * u2 - 2 * u3) * pts[k + 1][1] + (u3 - u2) * h * sl[k + 1]; }
  return z => { const f = clamp((z - z0) / (z1 - z0), 0, 1) * M, i = Math.min(f | 0, M - 1); return t[i] + (t[i + 1] - t[i]) * (f - i); }; };
const TOP = curve([[-2.35, .88], [-2.15, .905], [-1.8, .90], [-1.3, .885], [-.6, .84], [.2, .805], [.85, .775], [1.35, .71], [1.85, .60], [2.2, .485], [2.4, .40]]);
const WID = curve([[-2.35, .86], [-2.0, .945], [-1.45, .995], [-1.0, .975], [-.4, .915], [.3, .90], [.9, .935], [1.4, .965], [1.8, .93], [2.1, .82], [2.4, .60]]);
const BOT = curve([[-2.35, .36], [-2.05, .27], [-1.75, .15], [-1.2, .13], [1.6, .13], [2.0, .15], [2.4, .20]]);
const CAB = curve([[-2.3, .80], [-1.95, .885], [-1.5, .975], [-1.0, 1.085], [-.55, 1.155], [-.15, 1.18], [.15, 1.155], [.45, 1.06], [.75, .915], [1.0, .785], [1.3, .62]]);
const WH = { zf: 1.36, zr: -1.34, y: .345, r: .345, R: .405, x: .845 };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k), gs = (v, c, w) => { v = (v - c) / w; return Math.exp(-v * v); };
let shell = .06;
const sdf = (x, y, z) => { const ax = Math.abs(x), w = WID(z), yn = (y - .54) / .40;
  let hw = w * (1 - (yn > 0 ? .13 : .09) * yn * yn) - .075 * gs(y, .40, .12) * gs(z, -.02, .82) + .022 * gs(y, .665, .045) * ss(1.7, .9, z);
  const top = TOP(z) + .115 * gs(z, 1.38, .50) * ss(.30, .74, ax) + .085 * gs(z, -1.35, .62) * ss(.42, .80, ax) - .028 * gs(ax, .30, .20) * ss(.7, 1.2, z) - .02 * ss(-1.7, -2.2, z) * ss(.5, .0, ax);
  let d = smax(ax - hw, y - top, .13); d = smax(d, BOT(z) - y, .05);
  d = smax(d, z - (2.33 - .30 * ax * ax - .16 * (y - .33) * (y - .33) * 4), .09);
  const tail = -2.16 + .13 * ax * ax + (y < .60 ? (.60 - y) * .30 : (y - .60) * -.20); d = smax(d, tail - z, .035);
  // greenhouse
  const zc = z + (z > 0 ? .30 : .12) * x * x, taper = .19 * ss(-.15, -1.8, z) + .05 * ss(.1, .9, z), cw = .80 - taper - .52 * (y - .80);
  let c = smax(ax - cw, y - CAB(zc) + .07 * ax * ax, .10); c = Math.max(c, .55 - y, z - 1.12, -1.92 - z); d = smin(d, c, .05);
  // side intake behind the door, brake-duct, nose openings, tail recess, diffuser
  const ik = Math.max(Math.abs((z + .86) + (y - .55) * .75) - .15, Math.abs(y - .56 - (z + .86) * .12) - .105, .80 - ax); d = smax(d, -ik, .035);
  const n1 = Math.max(Math.abs(y - .285) - .075 + .05 * ax, ax - .50, 2.05 - z), n2 = Math.max(Math.abs(y - .30 - (ax - .7) * .25) - .095, Math.abs(ax - .73) - .13, 1.80 - z); d = smax(d, -Math.min(n1, n2), .03);
  const tr = Math.max(Math.abs(y - .675 - .02 * ax) - .062, ax - .86, z + 2.10 - .13 * ax * ax); d = smax(d, -tr, .036);
  const df = Math.max(y - .43 + ax * .06, ax - .66, z + 1.96); d = smax(d, -df, .03);
  for (const q of [WH.zf, WH.zr]) { const r = Math.hypot(z - q, y - WH.y); if (r < .62) { d -= .020 * gs(r, WH.R + .035, .04) * ss(.70, .90, ax); d = smax(d, -Math.max(r - WH.R - .03, .56 - ax, ax - hw + shell, y - top + shell * .9), .012); } }
  return d; };
const mesh = cs => { shell = Math.max(.06, cs * 1.5); const x0 = 0, y0 = .06, z0 = -2.42, nx = Math.ceil(1.10 / cs) + 2, ny = Math.ceil(1.22 / cs) + 1, nz = Math.ceil(4.9 / cs) + 1, F = new Float32Array(nx * ny * nz), at = (i, j, k) => (k * ny + j) * nx + i;
  const step = cs * 4; // coarse skip: evaluate far cells roughly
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
// hard parts: id 1 = carbon, 2 = bright metal, 3 = caliper
const extras = () => { const L = [], M = G.M, add = (g, id, m) => L.push({ g: g.index ? g.toNonIndexed() : g, id, m });
  const foil = new THREE.Shape(); foil.moveTo(-.15, 0); foil.quadraticCurveTo(-.05, .035, .13, .012); foil.lineTo(.135, 0); foil.quadraticCurveTo(0, -.018, -.15, 0);
  const wg = new THREE.ExtrudeGeometry(foil, { depth: 1.62, bevelEnabled: false, curveSegments: 8 }); wg.translate(0, 0, -.81); wg.rotateY(-Math.PI / 2); add(wg, 1, M(0, 1.09, -2.03, -.10));
  for (const s of [-1, 1]) { add(G.box(.014, .10, .30), 1, M(s * .815, 1.08, -2.03, -.06)); add(G.box(.018, .22, .12), 1, M(s * .46, .98, -1.98, .28));
    const mir = new THREE.SphereGeometry(1, 14, 10); add(mir, 0, M(s * .985, .935, .50, 0, s * -.12, 0, .115, .062, .085)); add(G.box(.16, .018, .05), 1, M(s * .86, .895, .50, 0, 0, s * .25));
    add(G.box(.05, .035, 1.95), 1, M(s * .885, .125, .02)); add(G.box(.42, .018, .30), 1, M(s * .60, .125, 2.06, 0, s * .30));
    for (const q of [.17, .42]) add(G.box(.014, .13, .34), 1, M(s * q, .27, -1.97, -.22));
    for (const q of [.10, .235]) { add(G.cyl(.052, .052, .16, 20, true), 2, M(s * q, .485, -2.13, Math.PI / 2)); add(new THREE.CircleGeometry(.050, 20), 1, M(s * q, .485, -2.14, 0, Math.PI)); add(new THREE.TorusGeometry(.052, .007, 8, 20), 2, M(s * q, .485, -2.21)); }
    for (const z of [WH.zf, WH.zr]) add(G.box(.07, .20, .09), 3, M(s * .80, WH.y + .02, z - .185)); }
  add(G.box(1.0, .018, .26), 1, M(0, .125, 2.18)); return L; };
const build = (cs, wing) => { const m = mesh(cs), pos = m.P, nor = m.NN, d = []; for (let i = 0; i < m.n; i++) d.push(0, m.A[i]); const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const e of extras()) { const p = e.g.attributes.position, q = e.g.attributes.normal; nm.getNormalMatrix(e.m); const b = pos.length / 3; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(e.m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); d.push(e.id, .9); m.I.push(b + i); } }
  return G.geo({ position: [pos, 3], normal: [nor, 3], aD: [d, 2] }, m.I); };

G.numTex = G.tex(1024, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = "italic 900 112px 'Saira Condensed','Arial Narrow',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; ['08', '21', '33', '17', '05', '46', '62', '90'].forEach((s, i) => c.fillText(s, 64 + i * 128, 70)); });
G.carU = { uNum: { value: G.numTex } };
const paint = G.mat(new THREE.MeshPhysicalMaterial({ roughness: .34, metalness: .55, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.25 }), s => { Object.assign(s.uniforms, G.carU);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aD;attribute vec4 aFx;varying vec2 vD;varying vec4 vFx;varying vec3 vO,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aD;vFx=aFx;vO=position;vON=normal;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vD;varying vec4 vFx;varying vec3 vO,vON;uniform sampler2D uNum;float cR,cM,cC;vec3 cE;
    float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
    float poly(vec2 p,vec2 v[6]){float d=dot(p-v[0],p-v[0]),s=1.;for(int i=0,j=5;i<6;j=i,i++){vec2 e=v[j]-v[i],w=p-v[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s*=-1.;}return s*sqrt(d);}`)
  .replace('#include <map_fragment>', `
    vec3 p=vO;float ax=abs(p.x);if(vD.x<.5&&ax>.74&&min(length(p.zy-vec2(${WH.zf},${WH.y})),length(p.zy-vec2(${WH.zr},${WH.y})))<${WH.R.toFixed(3)})discard;vec3 n=normalize(vON);float aw=max(max(length(dFdx(p)),length(dFdy(p))),.001);
    #define IN(d) (1.-smoothstep(-aw*.5,aw*.5,(d)))
    vec3 pc=diffuseColor.rgb;
#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)
pc*=vColor;
#endif
cR=.34;cM=.55;cC=1.;cE=vec3(0.);float ao=vD.y;
    float fl=texture2D(uNoise,p.zy*3.+p.x*2.).a;pc*=.90+.2*fl;
    if(vD.x>.5){cC=0.;if(vD.x<1.5){diffuseColor.rgb=vec3(.018);cR=.42;cM=0.;cC=.12;}else if(vD.x<2.5){diffuseColor.rgb=vec3(.72,.70,.68);cR=.18;cM=1.;}else{diffuseColor.rgb=vec3(.75,.16,.02);cR=.4;cM=.1;}}
    else{
      vec3 col=pc;vec2 zy=p.zy;float side=smoothstep(.42,.60,abs(n.x));
      // livery: twin stripes + lower flank fade + number
      float stripe=IN(abs(ax-.155)-.085)*step(.25,n.y+.15);col=mix(col,vFx.w>.5?vec3(.02):vec3(.86,.85,.82),stripe*step(-1.95,p.z-step(.76,p.y))*vFx.z);
      vec2 nu=(vec2(p.x>0.?-(p.z-.02):(p.z-.02),p.y-.555))/vec2(.62,.34);float nm=0.;if(abs(nu.x)<.5&&abs(nu.y)<.5&&side>.1){nm=smoothstep(.35,.6,texture2D(uNum,vec2((nu.x+.5+floor(vFx.w+.5)*0.+floor(vFx.y+.5))/8.,nu.y+.5)).r);col=mix(col,vec3(.9,.89,.86),nm*side);}
      // glass
      float zc=p.z+(p.z>0.?.30:.12)*p.x*p.x;float tp=.19*smoothstep(-.15,-1.8,p.z)+.05*smoothstep(.1,.9,p.z);float cw=.80-tp-.52*(p.y-.80);
      float ws=max(max(.17-zc,zc-.93),max(ax-cw+.052,.806-p.y));
      float rs=max(max(-1.72-zc,zc+.56),max(ax-cw+.10+.05*(-p.z-.6),.86-p.y));
      vec2 sg[6];sg[0]=vec2(.80,.868);sg[1]=vec2(.28,1.085);sg[2]=vec2(-.12,1.125);sg[3]=vec2(-.62,1.075);sg[4]=vec2(-1.26,.93);sg[5]=vec2(-.98,.872);
      float sw=max(poly(zy,sg),.46-abs(n.x));float gl=min(ws,min(rs,sw));float g=IN(gl);float trim=IN(gl-.016);
      float pil=IN(abs(p.z+.52+(p.y-.9)*.35)-.022)*IN(sw);
      col=mix(col,vec3(.012),trim);cR=mix(cR,.5,trim);cM=mix(cM,0.,trim);
      col=mix(col,vec3(.010,.013,.016),g);cR=mix(cR,.04,g);cC=mix(cC,1.,g);col=mix(col,vec3(.006),pil);
      float lv=IN(rs)*smoothstep(.5,.35,abs(fract(p.z*9.)-.5))*step(p.z,-.95);col=mix(col,vec3(.02),lv*.8);cC*=1.-lv*.8;cR=mix(cR,.6,lv*.8);
      // roof goes dark for a floating canopy
      float roof=IN(max(max(-zc-.56,zc-.17),max(ax-cw+.05,1.0-p.y)));col=mix(col,vec3(.014),roof);cM=mix(cM,.1,roof);cR=mix(cR,.2,roof);
      // shut lines
      float ln=min(min(seg(zy,vec2(.66,.80),vec2(.74,.52)),seg(zy,vec2(.74,.52),vec2(.60,.22))),min(seg(zy,vec2(-.60,.84),vec2(-.62,.55)),seg(zy,vec2(-.62,.55),vec2(-.44,.22))));ln=min(ln,seg(zy,vec2(.60,.22),vec2(-.44,.22)));ln=mix(9.,ln,step(.55,abs(n.x)));
      if(n.y>.5&&p.z>.9){ln=min(ln,abs(ax-.70+.10*(p.z-1.)));ln=min(ln,max(abs(p.z-2.03+.35*p.x*p.x),ax-.62));}
      if(n.y>.4&&p.z<-1.74&&p.z>-2.1)ln=min(ln,max(abs(p.z+1.80-.06*p.x*p.x),ax-.70));
      float lm=1.-smoothstep(.0035,.0035+aw,ln);col*=1.-.88*lm;cC*=1.-lm;
      vec2 hd=vec2(p.z-.27,p.y-.735);float hn=IN(max(abs(p.z+.36)-.085,abs(p.y-.735)-.012))*side;col=mix(col,vec3(.03),hn);
      // hood vents
      float hv=IN(max(abs(p.z-1.22-ax*.25)-.10,abs(ax-.43)-.11))*step(.5,n.y);col=mix(col,vec3(.012),hv*(.55+.45*step(.5,fract(p.z*26.))));cC*=1.-hv;
      // black lower body, openings, arches
      float lo=IN(p.y-.205-.05*smoothstep(-1.,-2.,p.z)*step(p.z,-1.8));float op=smoothstep(.72,.5,ao);
      float r1=length(zy-vec2(${WH.zf},${WH.y})),r2=length(zy-vec2(${WH.zr},${WH.y}));float well=IN(min(r1,r2)-${(WH.R + .034).toFixed(4)})*step(n.y,.15)*max(step(ax,.80),smoothstep(.75,.4,abs(n.x)));
      vec2 ac=p.z>0.?vec2(${WH.zf},${WH.y}):vec2(${WH.zr},${WH.y});vec2 ad=ac-zy;well=max(well,IN(length(ad)-${(WH.R + .075).toFixed(3)})*step(.25,dot(n.zy,ad)/max(length(ad),.001))*step(ax,.99));
      float ik=IN(max(max(abs((p.z+.86)+(p.y-.55)*.75)-.182,abs(p.y-.56-(p.z+.86)*.12)-.134),.5-ax));
      float ns=IN(min(max(max(abs(p.y-.285)-.100+.05*ax,ax-.527),2.0-p.z),max(max(abs(p.y-.30-(ax-.7)*.25)-.120,abs(ax-.73)-.155),1.7-p.z)));
      float df=max(IN(max(max(p.y-.455+ax*.05,ax-.735),p.z+1.70)),IN(max(max(abs(p.y-.485)-.062,ax-.345),p.z+1.8)));
      float bk=max(max(lo,well),max(max(ik,ns),df));float msh=.4+.6*step(.35,fract((p.x+p.y)*28.))*step(.35,fract((p.x-p.y)*28.));
      col=mix(col,vec3(.014)*mix(1.,msh*1.6,max(ns,ik)),bk);cR=mix(cR,.62,bk);cM=mix(cM,0.,bk);cC*=1.-bk;
      // head lights
      vec2 hq=vec2(ax,p.z);vec2 hg[6];hg[0]=vec2(.46,2.03);hg[1]=vec2(.66,1.93);hg[2]=vec2(.865,1.70);hg[3]=vec2(.90,1.46);hg[4]=vec2(.82,1.60);hg[5]=vec2(.60,1.84);
      float hs=step(.52,p.y)*step(.12,n.y);float hl=poly(hq,hg);float h=IN(hl)*hs;col=mix(col,vec3(.012),IN(hl-.012)*hs);cC=mix(cC,1.,h);cR=mix(cR,.1,h);
      float dr=IN(min(seg(hq,hg[0]+vec2(.03,-.012),hg[1]-vec2(.006,.018)),seg(hq,hg[1]-vec2(.006,.018),hg[2]-vec2(.018,.010)))-.0075)*h;dr=max(dr,IN(seg(hq,hg[2]-vec2(.018,.010),hg[3]-vec2(.012,.0))-.0065)*h);
      float pr=IN(min(length((hq-vec2(.655,1.845))),min(length(hq-vec2(.735,1.765)),length(hq-vec2(.805,1.675))))-.024)*h;cE+=vec3(1.,.96,.90)*(dr*3.2+pr*5.);
      // tail
      float tp2=IN(max(max(abs(p.y-.675-.02*ax)-.080,ax-.875),p.z+1.85))*step(n.z,-.0+.35);col=mix(col,vec3(.010),tp2);cR=mix(cR,.12,tp2);cC=mix(cC,1.,tp2);cM=mix(cM,0.,tp2);
      float yy=p.y-.675-.02*ax;float bar=IN(max(abs(yy-.004)-.0085,ax-.845));float cl=IN(max(max(abs(abs(yy-.004)-.030)-.0085,.42-ax),ax-.845));float cap=IN(max(max(abs(ax-.835)-.010,abs(yy-.004)-.038),0.));
      float tl=max(bar,max(cl,cap))*tp2;cE+=vec3(1.,.035,.02)*tl*(3.2+11.*vFx.x);cE+=vec3(1.,.03,.02)*tp2*(.05+.35*vFx.x);
      col*=mix(.35,1.,ao);diffuseColor.rgb=col;}
    float gAO=ao;`)
  .replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance=cE;')
  .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.clearcoat=cC;{vec3 wn=inverseTransformDirection(normal,viewMatrix),wv=normalize(vFogW);float fr=.20+.80*pow(1.-max(dot(-wv,wn),0.),4.);totalEmissiveRadiance+=lampR(vFogW+cameraPosition,reflect(wv,wn))*fr*max(cC,.15)*11.;}`)
  // fake moving scenery in the reflections: dark tree line that streams past, plus occlusion of bounced light near the ground
  .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );', `vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
      {vec3 wp=vFogW+cameraPosition;vec2 q=(wp.xz+reflectVec.xz*14.)/38.;float t=texture2D(uNoise,q).r*.30+texture2D(uNoise,q*3.7).g*.10-.055;float e=reflectVec.y;float k=smoothstep(t+.05,t-.02,e)*smoothstep(-.25,.0,e);envMapColor.rgb*=mix(1.,.30,k*(1.-roughness*.6));}`))
  .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(.25,1.,gAO);clearcoatSpecularIndirect*=smoothstep(.25,.8,gAO);'); });
// envmap chunk must come after the noise uniforms exist
{ const f = paint.onBeforeCompile; paint.onBeforeCompile = s => { f(s); let t = s.fragmentShader; const i = t.indexOf('#include <fog_pars_fragment>'); t = t.replace('#include <fog_pars_fragment>', ''); s.fragmentShader = t.replace('#include <common>', '#include <common>\n#include <fog_pars_fragment>'); }; }

// wheels
const tire = () => { const p = []; const r = WH.r, w = .135; [[.245, -w * .92], [.262, -w], [.315, -w * 1.02], [.336, -w * .90], [r, -w * .70], [r, w * .70], [.336, w * .90], [.315, w * 1.02], [.262, w], [.245, w * .92]].forEach(q => p.push(new THREE.Vector2(q[0], q[1]))); const g = new THREE.LatheGeometry(p, 40); g.rotateZ(-Math.PI / 2); return { g, c: [.018, .018, .02] }; };
const rim = () => { const L = [], b = [[.246, -.125], [.250, .120], [.238, .128], [.226, .118], [.222, -.02], [.215, -.125]].map(q => new THREE.Vector2(q[0], q[1])), lg = new THREE.LatheGeometry(b, 40); lg.rotateZ(-Math.PI / 2); L.push({ g: lg, c: [.50, .49, .48] });
  const sh = new THREE.Shape(); sh.moveTo(-.017, .03); sh.lineTo(-.011, .232); sh.lineTo(.011, .232); sh.lineTo(.017, .03); const sg = new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelSize: .004, bevelThickness: .006, bevelSegments: 1 });
  for (let i = 0; i < 5; i++) for (const o of [-.15, .15]) { const a = i / 5 * Math.PI * 2 + o, m = new THREE.Matrix4().makeRotationX(a).multiply(G.M(.072, 0, 0, 0, Math.PI / 2, 0)).multiply(G.M(0, 0, 0, .10, 0, o * -.5)); L.push({ g: sg, m, c: [.55, .54, .53] }); }
  const hub = G.cyl(.045, .058, .05, 20); hub.rotateZ(-Math.PI / 2); L.push({ g: hub, m: G.M(.085), c: [.4, .4, .4] }); const cap = G.cyl(.026, .026, .05, 16); cap.rotateZ(-Math.PI / 2); L.push({ g: cap, m: G.M(.094), c: [.8, .35, .05] });
  const disc = G.cyl(.185, .185, .024, 32); disc.rotateZ(-Math.PI / 2); L.push({ g: disc, m: G.M(-.015), c: [.30, .29, .28] }); const back = G.cyl(.225, .225, .01, 24); back.rotateZ(-Math.PI / 2); L.push({ g: back, m: G.M(-.09), c: [.01, .01, .01] }); return L; };
const wheelG = [G.merge([tire()]), G.merge(rim())], wheelM = [G.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMapIntensity: .8 })), G.mat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .92, envMapIntensity: 1.2 }))];

// contact shadow + nitro flames
const blobM = G.mat(new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv*2.-1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <fog_fragment>', 'vec2 q=abs(vB)*vec2(1.32,2.72);vec2 e=max(q-vec2(.70,1.95),0.);gl_FragColor=vec4(0.,0.,0.,.86*pow(1.-smoothstep(0.,.62,length(e)),1.6));'); });
const flameM = new THREE.ShaderMaterial({ uniforms: G.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying float vL;varying vec3 vN,vP;void main(){vL=uv.y;vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vP=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying float vL;varying vec3 vN,vP;uniform float uTime;void main(){float f=pow(abs(dot(normalize(vN),normalize(vP))),1.4);float a=pow(vL,1.5);vec3 c=mix(vec3(.15,.65,3.4),vec3(5.,8.,11.),a*f);c+=vec3(5.,1.6,.3)*smoothstep(.5,.15,vL)*.5;gl_FragColor=vec4(c*a*f*(.8+.2*sin(uTime*90.+vL*20.))*2.2,1.);}' });

G.makeCars = n => { const hi = build(G.low ? .038 : .031), lo = build(.06), px = build(.13), im = (g, m, c) => { const x = new THREE.InstancedMesh(g, m, c); x.frustumCulled = false; x.castShadow = true; x.receiveShadow = true; G.scene.add(x); return x; };
  const fxH = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), fxL = new THREE.InstancedBufferAttribute(new Float32Array(4 * (n - 1)), 4); hi.setAttribute('aFx', fxH); lo.setAttribute('aFx', fxL);
  const C = { hero: im(hi, paint, 1), riv: im(lo, paint, n - 1), prox: im(px, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), n - 1), tire: im(wheelG[0], wheelM[0], n * 4), rim: im(wheelG[1], wheelM[1], n * 4), blob: im(new THREE.PlaneGeometry(2.64, 5.44).rotateX(-Math.PI / 2), blobM, n), flame: im(G.cyl(.082, .012, .95, 14, true).rotateX(Math.PI / 2).translate(0, 0, -.48), flameM, 4), fxH, fxL, tris: [hi.index.count / 3, lo.index.count / 3] };
  C.riv.castShadow = false; C.blob.castShadow = C.blob.receiveShadow = C.flame.castShadow = false; C.blob.renderOrder = 1; C.flame.renderOrder = 20; const col = new THREE.Color();
  C.color = (i, hex) => { col.set(hex); i ? C.riv.setColorAt(i - 1, col) : C.hero.setColorAt(0, col); const m = i ? C.riv : C.hero; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
  C.fx = (i, brake, num, stripe, dark) => { const a = i ? fxL : fxH; a.setXYZW(i ? i - 1 : 0, brake, num, stripe, dark); a.needsUpdate = true; };
  const m = new THREE.Matrix4(), w = new THREE.Matrix4(), z = new THREE.Matrix4().makeScale(0, 0, 0);
  // base: chassis frame on the road; roll/pitch/heave only move the body
  C.place = (i, base, roll, pitch, heave, steer, spin, boost, hide, ground = base) => { m.copy(base).multiply(G.M(0, heave, 0, pitch, 0, roll)); (i ? C.riv : C.hero).setMatrixAt(i ? i - 1 : 0, hide ? z : m); if (i) C.prox.setMatrixAt(i - 1, w.copy(m).multiply(G.M(0, .02, 0, 0, 0, 0, .95))); C.blob.setMatrixAt(i, hide ? z : w.copy(ground).multiply(G.M(0, .018, 0)));
    let k = i * 4; for (const f of [1, 0]) for (const s of [-1, 1]) { w.copy(base).multiply(G.M(s * WH.x, WH.y, f ? WH.zf : WH.zr, 0, (f ? steer : 0) + (s < 0 ? Math.PI : 0), 0)).multiply(G.M(0, 0, 0, spin * s)); if (hide) w.copy(z); C.tire.setMatrixAt(k, w); C.rim.setMatrixAt(k++, w); }
    if (!i) [-.235, -.10, .10, .235].forEach((x, q) => C.flame.setMatrixAt(q, boost > .01 ? w.copy(m).multiply(G.M(x, .485, -2.2, 0, 0, 0, 1, 1, boost * (.8 + Math.random() * .4))) : z)); };
  C.flush = () => { for (const k of ['hero', 'riv', 'prox', 'tire', 'rim', 'blob', 'flame']) C[k].instanceMatrix.needsUpdate = true; }; return C; };
});
