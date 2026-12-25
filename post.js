'use strict';
/* HDR render target -> bloom chain -> light shafts -> filmic composite */
G.parts.push(() => {
const THREE = G.THREE, R = G.renderer, HF = THREE.HalfFloatType;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(G.geo({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3], uv: [[0, 0, 2, 0, 0, 2], 2] })); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad);
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false, toneMapped: false });
const v = x => ({ value: x }), rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
const P = G.post = { exp: 1.24, sunK: 1, on: true, scale: 1, samples: 4, blur: 0, flash: 0, fade: 0, focus: 0 };
let scene = rt({ depthBuffer: true, samples: P.samples }); const LV = 5, dn = [], up = []; for (let i = 0; i < LV; i++) { dn.push(rt()); up.push(rt()); } const ray = rt(); 
const down = sh({ t: v(null), px: v(new THREE.Vector2()), first: v(0) }, `uniform sampler2D t;uniform vec2 px;uniform float first;
  vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.95,2.6,l);c/=1.+l*.06;}return c;}
  void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(c,1.);}`);
const upm = sh({ t: v(null), b: v(null), px: v(new THREE.Vector2()), k: v(1) }, `uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j));c+=texture2D(t,vUv+o*px*1.2).rgb*(i==0?2.:1.)*(j==0?2.:1.);}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.);}`);
const raym = sh({ t: v(null), s: v(new THREE.Vector2()), k: v(0) }, `uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec3 c=vec3(0.);vec2 d=(s-vUv)/20.*.85,u=vUv;float w=1.,a=0.;if(k>.001)for(int i=0;i<20;i++){u+=d;vec2 q=step(vec2(0.),u)*step(u,vec2(1.));c+=min(texture2D(t,u).rgb,vec3(5.))*w*q.x*q.y;a+=w;w*=.93;}gl_FragColor=vec4(c/max(a,1.)*k,1.);}`);
const comp = sh({ t: v(null), b: v(null), r: v(null), res: v(new THREE.Vector2()), blur: v(0), flash: v(0), fade: v(0), sun: v(new THREE.Vector3()), asp: v(1), cx: v(new THREE.Vector2(.5, .55)), tm: v(0), ex: v(1.24) }, `uniform sampler2D t,b,r;uniform vec2 res,cx;uniform float blur,flash,fade,asp,tm,ex;uniform vec3 sun;
  vec3 aces(vec3 c){const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=I*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(O*c,0.,1.);}
  void main(){vec2 d=vUv-cx;float r2=dot(d*vec2(min(asp,1.),min(1./asp,1.)),d*vec2(min(asp,1.),min(1./asp,1.)));
    vec3 c;float bl=blur*smoothstep(.02,.32,r2);if(bl>.001){c=vec3(0.);float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*.8;for(int i=0;i<8;i++){vec3 q=texture2D(t,vUv-d*bl*(float(i)+j)/8.).rgb;c+=min(q,vec3(12.));}c/=8.;}else c=texture2D(t,vUv).rgb;
    c+=texture2D(b,vUv).rgb*.085;c+=texture2D(r,vUv).rgb;
    if(sun.z>0.){vec2 s=(sun.xy-.5);vec2 u=(vUv-.5);float g=0.;for(int i=0;i<4;i++){float k=-.35-float(i)*.42;vec2 q=(u-s*k)*vec2(asp,1.);float ra=.035+.03*float(i);g+=smoothstep(ra,ra*.72,length(q))*(.4+float(i)*.12);}c+=vec3(.95,.55,.25)*g*.045*sun.z;}
    c*=ex;c=aces(c);
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.16);c=mix(c,c*c*(3.-2.*c),.22);c*=mix(vec3(.985,1.,1.03),vec3(1.025,1.,.965),smoothstep(.1,.7,l));
    c*=1.-smoothstep(.10,.62,r2)*.34;c=mix(c,vec3(1.,.97,.9),flash);c*=1.-fade;
    c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(39.3,11.1)))*4358.5)-.5)/160.;gl_FragColor=vec4(c,1.);}`);
const pass = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, cam); };
let W = 4, H = 4;
P.resize = (w, h) => { W = Math.max(64, Math.round(w)); H = Math.max(64, Math.round(h)); if (scene.samples !== P.samples) { scene.dispose(); scene = rt({ depthBuffer: true, samples: P.samples }); } scene.setSize(W, H); let a = W, b = H; for (let i = 0; i < LV; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); dn[i].setSize(a, b); up[i].setSize(a, b); } ray.setSize(dn[1].width, dn[1].height); };
P.compile = () => { R.setRenderTarget(scene); R.compile(G.scene, G.cam); R.setRenderTarget(null); };
const sp = new THREE.Vector3(), cd = new THREE.Vector3();
P.render = () => { const c = G.cam; R.setRenderTarget(scene); R.clear(); R.render(G.scene, c);
  down.uniforms.first.value = 1; let src = scene.texture, w = W, h = H; for (let i = 0; i < LV; i++) { down.uniforms.t.value = src; down.uniforms.px.value.set(1 / w, 1 / h); pass(down, dn[i]); down.uniforms.first.value = 0; src = dn[i].texture; w = dn[i].width; h = dn[i].height; }
  let last = dn[LV - 1]; for (let i = LV - 2; i >= 0; i--) { upm.uniforms.t.value = last.texture; upm.uniforms.b.value = dn[i].texture; upm.uniforms.px.value.set(1 / last.width, 1 / last.height); upm.uniforms.k.value = 1.15; pass(upm, up[i]); last = up[i]; }
  c.getWorldDirection(cd); const f = cd.dot(G.sun); sp.copy(G.sun).multiplyScalar(1000).add(c.position).project(c); const vis = f > 0 ? G.ss(.2, .75, f) * P.sunK : 0; raym.uniforms.t.value = dn[1].texture; raym.uniforms.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5); raym.uniforms.k.value = P.rays === false ? 0 : vis * .085 * (1 - G.ss(.7, 1.5, Math.max(Math.abs(sp.x), Math.abs(sp.y)))); pass(raym, ray);
  const u = comp.uniforms; u.t.value = scene.texture; u.b.value = last.texture; u.r.value = ray.texture; u.blur.value = P.blur; u.flash.value = P.flash; u.ex.value = P.exp; u.fade.value = P.fade; u.asp.value = W / H; u.tm.value = (G.U.uTime.value * 60 | 0) % 97; u.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5, Math.abs(sp.x) < 1.1 && Math.abs(sp.y) < 1.1 ? vis : 0); pass(comp, null); };
});
