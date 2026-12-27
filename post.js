'use strict';
/* HDR target -> ambient occlusion + screen-space reflections -> bloom -> light shafts -> AgX film curve -> temporal upscaling.
   The scene is drawn small, each time nudged by a fraction of a pixel; the last pass gathers those frames into a larger, smooth picture. */
G.parts.push(() => {
const THREE = G.THREE, R = G.renderer, HF = THREE.HalfFloatType;
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(G.geo({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3], uv: [[0, 0, 2, 0, 0, 2], 2] })); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad);
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', V2 = () => ({ value: new THREE.Vector2() });
const sh = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false, toneMapped: false });
const v = x => ({ value: x }), rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
const P = G.post = { exp: 1.24, sunK: 1, blur: 0, flash: 0, fade: 0, focus: 0, ao: 1, ssr: 1, sat: 1.32, con: 1.46, tint: [1, 1, 1], aoK: 1 };
const mkScene = () => { const t = rt({ depthBuffer: true }); t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; return t; };
const scene = mkScene(), LV = 6, dn = [], up = []; for (let i = 0; i < LV; i++) { dn.push(rt()); up.push(rt()); } const ray = rt(), near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, ao0 = rt(near), ao1 = rt(near), ssr = rt(), ssr1 = rt(), ldr = rt({ type: THREE.UnsignedByteType, ...near }), ten = { type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2' }, hist = [rt(ten), rt(ten)], FR = v(0);
// view-space position from depth
const DEP = `uniform sampler2D d;uniform vec2 pj,nf;float lz(vec2 u){return nf.x*nf.y/(nf.y-texture2D(d,u).r*(nf.y-nf.x));}vec3 vp(vec2 u){vec2 fs=vec2(textureSize(d,0));u=(floor(u*fs)+.5)/fs;float z=lz(u);return vec3((u*2.-1.)*pj*z,-z);}
  uniform float fr;float ign(vec2 p){p+=5.588238*fr;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
const depU = () => ({ d: v(null), pj: V2(), nf: v(new THREE.Vector2(.3, 5000)), px: V2(), fr: FR });
// horizon-based occlusion with the cosine-weighted slice integral
const aom = sh({ ...depU(), rad: v(1) }, DEP + `uniform vec2 px;uniform float rad;
  void main(){float z0=lz(vUv);if(z0>190.){gl_FragColor=vec4(1.,z0,0.,1.);return;}vec3 p=vp(vUv),V=normalize(-p);
    vec3 r=vp(vUv+vec2(px.x,0.))-p,l=p-vp(vUv-vec2(px.x,0.)),t=vp(vUv+vec2(0.,px.y))-p,b=p-vp(vUv-vec2(0.,px.y));vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;vec3 N=normalize(cross(dx,dy));
    float R=2.6*rad,pr=min(R/(z0*pj.y*2.),.22);float n1=ign(gl_FragCoord.xy),n2=ign(gl_FragCoord.yx+17.3);float ao=0.;
    {float ph=n1*3.1415927;vec2 om=vec2(cos(ph),sin(ph));vec3 dv=vec3(om,0.),od=dv-dot(dv,V)*V,ax=normalize(cross(dv,V)),pn=N-ax*dot(N,ax);float pl=max(length(pn),1e-4),cn=clamp(dot(pn,V)/pl,0.,1.),n=sign(dot(od,pn))*acos(cn);
      vec2 so=om*pr*vec2(pj.y/pj.x,1.);
      for(int k=0;k<2;k++){float sg=k==0?-1.:1.,hc=cos(n+sg*1.5707963),lo=hc;for(int j=0;j<5;j++){float t=(float(j)+n2)/5.;t=t*t+.012;vec2 u=vUv+so*sg*t;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;vec3 e=vp(u)-p;float ln=length(e);float w=clamp(1.6-ln*1.6/R,0.,1.);hc=max(hc,mix(lo,dot(e/ln,V),w));}
        float h=n+clamp(sg*acos(clamp(hc,-1.,1.))-n,-1.5707963,1.5707963);ao+=pl*.25*(cn+2.*h*sin(n)-cos(2.*h-n));}}
    ao=clamp(ao,0.,1.);gl_FragColor=vec4(mix(ao,1.,max(smoothstep(80.,170.,z0),1.-smoothstep(1.2,3.5,pr/px.y))),z0,0.,1.);}`);
const aob = sh({ t: v(null), px: V2() }, `uniform sampler2D t;uniform vec2 px;void main(){vec2 c=texture2D(t,vUv).rg;float a=0.,w=0.;for(int i=-2;i<2;i++)for(int j=-2;j<2;j++){vec2 q=texture2D(t,vUv+(vec2(float(i),float(j))+.5)*px).rg;float k=exp(-abs(q.g-c.g)/(c.g*.02+.02));a+=q.r*k;w+=k;}gl_FragColor=vec4(w>.01?a/w:c.r,c.g,0.,1.);}`);
// reflections on wet or smooth ground; the scene's alpha channel says how strong (1 = none)
const ssm = sh({ ...depU(), t: v(null), up: v(new THREE.Vector3()) }, DEP + `uniform sampler2D t;uniform vec2 px;uniform vec3 up;
  void main(){float k=1.-texture2D(t,vUv).a;if(k<.012){gl_FragColor=vec4(0.);return;}vec3 p=vp(vUv),V=normalize(p);float g=2.5;vec3 dx=vp(vUv+vec2(px.x*g,0.))-vp(vUv-vec2(px.x*g,0.)),dy=vp(vUv+vec2(0.,px.y*g))-vp(vUv-vec2(0.,px.y*g));vec3 nd=normalize(cross(dx,dy));if(p.z>-70.&&dot(nd,up)<.75){gl_FragColor=vec4(0.);return;}vec3 N=dot(nd,up)>.93?normalize(mix(nd,up,.4)):up;
    float n=ign(gl_FragCoord.xy);N=normalize(N+(vec3(ign(gl_FragCoord.yx+3.7),n,ign(gl_FragCoord.xy+11.1))-.5)*.022);vec3 r=reflect(V,N);if(r.z>.35){gl_FragColor=vec4(0.);return;}
    float st=.10+.010*-p.z,l=st*(.3+n);vec2 u=vUv;float hit=0.;vec3 q;float pl=0.;for(int i=0;i<30;i++){q=p+r*l;if(q.z>-.3)break;u=(q.xy/pj/-q.z)*.5+.5;if(u.x<0.||u.x>1.||u.y>1.||u.y<0.)break;float z=lz(u),df=-q.z-z;if(df>0.&&df<st*2.6+.35){hit=1.;break;}pl=l;l+=st;st*=1.17;}
    if(hit>.5){float a=pl,b=l;for(int i=0;i<5;i++){float m=(a+b)*.5;q=p+r*m;u=(q.xy/pj/-q.z)*.5+.5;if(-q.z>lz(u))b=m;else a=m;}vec2 e=smoothstep(vec2(0.),vec2(.10,.06),u)*smoothstep(vec2(0.),vec2(.10,.10),1.-u);float f=e.x*e.y*k*(1.-smoothstep(60.,130.,l));gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(14.))*f,f);}else gl_FragColor=vec4(0.);}`);
const ssb = sh({ t: v(null), px: V2() }, `uniform sampler2D t;uniform vec2 px;void main(){vec4 c=vec4(0.);float w=0.;for(int i=-3;i<=3;i++)for(int j=-1;j<=1;j++){float k=exp(-float(i*i)*.14-float(j*j)*.6);c+=texture2D(t,vUv+vec2(float(j)*1.1,float(i)*1.5)*px)*k;w+=k;}gl_FragColor=c/w;}`);
const down = sh({ t: v(null), px: V2(), first: v(0) }, `uniform sampler2D t;uniform vec2 px;uniform float first;
  vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.));if(first>.5){float l=max(c.r,max(c.g,c.b));c/=1.+l*.10;}return c;}
  void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625;if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.6,2.4,l)*.9+.1;}gl_FragColor=vec4(c,1.);}`);
const upm = sh({ t: v(null), b: v(null), px: V2(), k: v(1) }, `uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j));c+=texture2D(t,vUv+o*px*1.2).rgb*(i==0?2.:1.)*(j==0?2.:1.);}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.);}`);
const raym = sh({ t: v(null), s: V2(), k: v(0) }, `uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec3 c=vec3(0.);vec2 d=(s-vUv)/20.*.85,u=vUv;float w=1.,a=0.;if(k>.001)for(int i=0;i<20;i++){u+=d;vec2 q=step(vec2(0.),u)*step(u,vec2(1.));vec3 e=texture2D(t,u).rgb;c+=max(min(e,vec3(5.))-.55,0.)*w*q.x*q.y;a+=w;w*=.93;}gl_FragColor=vec4(c/max(a,1.)*k,1.);}`);
const comp = sh({ t: v(null), b: v(null), r: v(null), a: v(null), sr: v(null), ...depU(), blur: v(0), flash: v(0), fade: v(0), sun: v(new THREE.Vector3()), asp: v(1), cx: v(new THREE.Vector2(.5, .55)), ex: v(1.24), use: V2(), look: v(new THREE.Vector4()), tint: v(new THREE.Vector3(1, 1, 1)) }, DEP + `uniform sampler2D t,b,r,a,sr;uniform vec2 cx,use,px;uniform float blur,flash,fade,asp,ex;uniform vec3 sun,tint;uniform vec4 look;
  vec3 agx(vec3 c){const mat3 A=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956),Z=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187),I=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859),O=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);
    c=I*(A*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
    c=pow(max(c*tint,0.),vec3(look.y));float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*look.x;c=O*c;c=pow(max(c,0.),vec3(2.2));return clamp(Z*c,0.,1.);}
  float aoAt(vec2 u){float z=lz(u);vec2 q=u/px-.5,f=fract(q);vec2 o=(floor(q)+.5)*px;float s=0.,w=0.;for(int i=0;i<4;i++){vec2 k=vec2(float(i&1),float(i>>1));vec2 e=texture2D(a,o+k*px).rg;float g=mix(1.-f.x,f.x,k.x)*mix(1.-f.y,f.y,k.y)*exp(-abs(e.g-z)/(z*.03+.03))+1e-5;s+=e.r*g;w+=g;}return s/w;}
  vec3 px1(vec2 u){vec3 c=min(texture2D(t,u).rgb,vec3(60.));if(use.y>.5){vec4 s=texture2D(sr,u);c=c*(1.-s.a)+s.rgb;}return c;}
  void main(){vec2 e=vUv-cx;vec2 as=vec2(min(asp,1.),min(1./asp,1.));float r2=dot(e*as,e*as);
    vec3 c;float bl=blur*smoothstep(.02,.32,r2);if(bl>.001){c=vec3(0.);float j=ign(gl_FragCoord.xy);for(int i=0;i<7;i++){c+=min(px1(vUv-e*bl*(float(i)+j)/7.),vec3(14.));}c/=7.;}else c=px1(vUv);
    if(use.x>.0){float o=aoAt(vUv);o=mix(1.,o,use.x);vec3 al=clamp(c*.9,0.,.7);vec3 m=max(vec3(o),((o*(2.0404*al-.3324)+(-4.7951*al+.6417))*o+(2.7552*al+.6903))*o);c*=mix(m,vec3(1.),smoothstep(2.,8.,max(c.r,max(c.g,c.b))));}
    c=mix(c,texture2D(b,vUv).rgb*.19,look.z);c+=texture2D(r,vUv).rgb;
    if(sun.z>0.){vec2 s=(sun.xy-.5);vec2 u=(vUv-.5);float g=0.;for(int i=0;i<4;i++){float k=-.35-float(i)*.42;vec2 q=(u-s*k)*vec2(asp,1.);float ra=.035+.03*float(i);g+=smoothstep(ra,ra*.72,length(q))*(.4+float(i)*.12);}c+=vec3(.95,.62,.35)*g*.020*sun.z;}
    c*=ex*(1.-smoothstep(.10,.70,r2)*.36);c=agx(c);c=mix(c,vec3(1.,.97,.9),flash);c*=1.-fade;
    c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`);
// Gather the jittered frames. c: this frame (small), h: the picture so far (large), d: depth. Still things keep adding detail; what moved is
// looked up where it was a frame ago (cars by their own motion), and anything that no longer fits its surroundings is let go.
const NM = 6, taa = sh({ c: v(null), h: v(null), d: v(null), is: V2(), os: V2(), jt: V2(), pj: V2(), nf: v(new THREE.Vector2(.3, 5000)), rst: v(1), px: V2(), vp2: v(new THREE.Matrix4()), ma: v(Array.from({ length: NM }, () => new THREE.Matrix4())), mb: v(Array.from({ length: NM }, () => new THREE.Matrix4())), hx: v(Array.from({ length: NM }, () => new THREE.Vector4())), mn: v(0), k2: v(new THREE.Vector4(2.4, 1.7, .7, 4)), k3: v(new THREE.Vector4(1.5, 1.1, .11, .22)) }, `
  uniform sampler2D c,h;uniform highp sampler2D d;uniform vec2 is,os,jt,pj,nf;uniform float rst;uniform vec4 k2;uniform vec4 k3;uniform mat4 vp2,ma[${NM}],mb[${NM}];uniform vec4 hx[${NM}];uniform int mn;
  vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 cy(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
  vec3 hs(vec2 u){vec2 p=u*os,q=floor(p-.5)+.5,f=p-q,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;vec2 a=(q-1.)/os,b=(q+o)/os,e=(q+2.)/os;
    vec4 r=vec4(texture2D(h,vec2(b.x,a.y)).rgb,1.)*(w.x*w0.y)+vec4(texture2D(h,vec2(a.x,b.y)).rgb,1.)*(w0.x*w.y)+vec4(texture2D(h,b).rgb,1.)*(w.x*w.y)+vec4(texture2D(h,vec2(e.x,b.y)).rgb,1.)*(w3.x*w.y)+vec4(texture2D(h,vec2(b.x,e.y)).rgb,1.)*(w.x*w3.y);return r.rgb/r.a;}
  void main(){vec2 p=vUv*is,k0=floor(p+jt),lim=is-1.,kc=k0;float zc=texelFetch(d,ivec2(clamp(k0,vec2(0.),lim)),0).r;
    for(int i=0;i<4;i++){vec2 k=clamp(k0+vec2(i&1,i>>1)*2.-1.,vec2(0.),lim);float z=texelFetch(d,ivec2(k),0).r;if(z<zc){zc=z;kc=k;}}
    float z=nf.x*nf.y/(nf.y-zc*(nf.y-nf.x));vec2 uc=(kc+.5-jt)/is;vec4 vp=vec4((uc*2.-1.)*pj*z,-z,1.);vec4 q=vp2*vp;
    if(z<140.)for(int i=0;i<${NM};i++){if(i>=mn)break;vec3 l=(ma[i]*vp).xyz;if(abs(l.x)<hx[i].x&&abs(l.z-hx[i].w)<hx[i].z&&l.y>.035&&l.y<hx[i].y){q=mb[i]*vp;break;}}
    vec2 vel=uc-(q.xy/q.w*.5+.5),u=vUv-vel;float mv=clamp(length(vel*is)*.10,0.,1.);bool nw=rst>.5||q.w<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.;
    // this frame, read at the finished picture's pixel: sharp where the picture stands still, softer where it rushes by. All weights change smoothly, so the small grid never shows
    float kk=nw?1.1:mix(k2.x,k2.y,mv);vec3 sm=vec3(0.),m1=sm,m2=sm;float sw=0.,mw=0.,cf=0.;
    for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 k=clamp(k0+vec2(float(i),float(j)),vec2(0.),lim),o=k0+vec2(float(i),float(j))+.5-jt-p;vec3 s=yc(texelFetch(c,ivec2(k),0).rgb);float e=dot(o,o),g=exp(-e*kk),b=exp(-e*.75);sm+=s*g;sw+=g;cf=max(cf,exp(-e*2.));m1+=s*b;m2+=s*s*b;mw+=b;}
    vec3 cur=sm/sw;if(nw){gl_FragColor=vec4(cy(cur),.34);return;}
    m1/=mw;vec3 ex=sqrt(max(m2/mw-m1*m1,0.))*mix(k3.x,k3.y,mv)+.004,H=yc(hs(u)),dv=(H-m1)/ex;float df=abs(H.x-m1.x);float t=max(abs(dv.x),max(abs(dv.y),abs(dv.z)));if(t>1.)H=m1+(H-m1)/t;
    float al=mix(k3.z,k3.w,mv)*mix(k2.z,1.,clamp(cf*1.4,0.,1.)),a=texture2D(h,u).a;if(t>k2.w&&df>.16)a=min(a,.67);al=max(al,a<.5?.5:a<.83?.33:0.);gl_FragColor=vec4(cy(mix(H,cur,al)),min(1.,a+.34));}`);
// a touch of sharpening limited by the neighbours, then film grain
const fx = sh({ t: v(null), px: V2(), tm: v(0), k: v(.5) }, `uniform sampler2D t;uniform vec2 px;uniform float tm,k;
  void main(){vec3 c=texture2D(t,vUv).rgb,n=texture2D(t,vUv+vec2(0.,px.y)).rgb,s=texture2D(t,vUv-vec2(0.,px.y)).rgb,e=texture2D(t,vUv+vec2(px.x,0.)).rgb,w=texture2D(t,vUv-vec2(px.x,0.)).rgb;
    vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w))),a=sqrt(clamp(min(lo,1.-hi)/max(hi,.004),0.,1.));vec3 g=a*mix(-.125,-.2,k);c=clamp((c+(n+s+e+w)*g)/(1.+4.*g),lo,hi);
    c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(39.3,11.1)))*4358.5)-.5)/115.;gl_FragColor=vec4(c,1.);}`);
const pass = (m, target) => { quad.material = m; R.setRenderTarget(target); R.render(qs, cam); };
let W = 4, H = 4, OW = 4, OH = 4, flip = 0, fresh = 1, n = 0; const HAL = Array.from({ length: 24 }, (_, i) => { const r = b => { let f = 1, o = 0, q = i + 1; while (q) { f /= b; o += f * (q % b); q = q / b | 0; } return o - .5; }; return [r(2), r(3)]; });
// w, h: size of the drawn scene; ow, oh: size of the finished picture
P.resize = (w, h, ow, oh) => { w = Math.max(64, Math.round(w)); h = Math.max(64, Math.round(h)); ow = Math.max(w, Math.round(ow)); oh = Math.max(h, Math.round(oh)); if (ow != OW || oh != OH) { OW = ow; OH = oh; for (const t of hist) t.setSize(OW, OH); fresh = 1; }
  W = w; H = h; scene.setSize(W, H); ldr.setSize(W, H); let a = W, b = H; for (let i = 0; i < LV; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); dn[i].setSize(a, b); up[i].setSize(a, b); } ray.setSize(dn[1].width, dn[1].height); const k = P.ao ? 1 : 0, q = P.ssr ? 1 : 0; for (const t of [ao0, ao1]) t.setSize(k ? W >> 1 : 4, k ? H >> 1 : 4); for (const t of [ssr, ssr1]) t.setSize(q ? W >> 1 : 4, q ? H >> 1 : 4); };
P.size = () => [W, H, OW, OH]; P.flip = () => flip; P.cut = () => { fresh = 1; };
// Hand every shader to the graphics chip in one go, so that it can work on several at a time and the page stays alive meanwhile; done(share) reports how far it is.
// Programs are kept when their track is thrown away: the next track uses most of them again.
const qs2 = new THREE.Scene(), all = [aom, aob, ssm, ssb, down, upm, raym, comp, taa]; for (const m of all) qs2.add(new THREE.Mesh(quad.geometry, m)); const fxS = new THREE.Scene(); fxS.add(new THREE.Mesh(quad.geometry, fx));
P.send = () => { const t = R.getRenderTarget(); try { R.setRenderTarget(null); R.compile(fxS, cam); R.setRenderTarget(scene); R.compile(qs2, cam); R.compile(G.scene, G.cam); } finally { R.setRenderTarget(t); } for (const p of R.info.programs) if (!p.kept) { p.kept = 1; p.usedTimes++; } };
P.compile = async done => { P.send(); const t0 = performance.now(), ps = [...R.info.programs]; let n = 0; for (;;) { n = ps.reduce((s, p) => s + (p.isReady() ? 1 : 0), 0); if (n >= ps.length || performance.now() - t0 > 20000) break; done && done(n / ps.length); await new Promise(r => setTimeout(r, 30)); } };
// draw every object of a new track once, very small, so nothing has to be sent to the graphics chip in the middle of a race
P.warm = () => { const cu = [], c = G.cam, m0 = c.layers.mask; G.scene.traverse(o => { if (o.isMesh || o.isPoints) { cu.push(o, o.visible, o.frustumCulled); o.visible = true; o.frustumCulled = false; } }); scene.viewport.set(0, 0, 8, 8); c.layers.enableAll(); R.setRenderTarget(scene); R.clear(); try { R.render(G.scene, c); } finally { c.layers.mask = m0; scene.viewport.set(0, 0, W, H); R.setRenderTarget(null); for (let i = 0; i < cu.length; i += 3) { cu[i].visible = cu[i + 1]; cu[i].frustumCulled = cu[i + 2]; } fresh = 1; } };
const m4 = () => new THREE.Matrix4(), pvp = m4(), pp = new THREE.Vector3(), pd = new THREE.Vector3(), cp = new THREE.Vector3(), inv = m4();
const sp = new THREE.Vector3(), cd = new THREE.Vector3(), upv = new THREE.Vector3(), setD = (m, w, h) => { const u = m.uniforms, c = G.cam, t = Math.tan(c.fov * Math.PI / 360) / c.zoom; u.d.value = scene.depthTexture; u.pj.value.set(t * c.aspect, t); u.nf.value.set(c.near, c.far); u.px.value.set(1 / w, 1 / h); };
P.render = () => { const c = G.cam, U = comp.uniforms, J = HAL[n++ % 24], pe = c.projectionMatrix.elements, e8 = pe[8], e9 = pe[9], jx = J[0], jy = J[1]; FR.value = n % 32;
  pe[8] -= 2 * jx / W; pe[9] -= 2 * jy / H; R.setRenderTarget(scene); R.clear(); R.render(G.scene, c); pe[8] = e8; pe[9] = e9;
  const doR = P.ssr && G.D && G.D.refl !== 0;
  if (P.ao) { setD(aom, ao0.width, ao0.height); aom.uniforms.rad.value = P.rad || 1; pass(aom, ao0); aob.uniforms.t.value = ao0.texture; aob.uniforms.px.value.set(1 / ao0.width, 1 / ao0.height); pass(aob, ao1); }
  if (doR) { setD(ssm, W, H); ssm.uniforms.t.value = scene.texture; ssm.uniforms.up.value.copy(upv.set(0, 1, 0)).transformDirection(c.matrixWorldInverse); pass(ssm, ssr); ssb.uniforms.t.value = ssr.texture; ssb.uniforms.px.value.set(1 / ssr.width, 1 / ssr.height); pass(ssb, ssr1); }
  down.uniforms.first.value = 1; let src = scene.texture, w = W, h = H; for (let i = 0; i < LV; i++) { down.uniforms.t.value = src; down.uniforms.px.value.set(1 / w, 1 / h); pass(down, dn[i]); down.uniforms.first.value = 0; src = dn[i].texture; w = dn[i].width; h = dn[i].height; }
  let last = dn[LV - 1]; for (let i = LV - 2; i >= 0; i--) { upm.uniforms.t.value = last.texture; upm.uniforms.b.value = dn[i].texture; upm.uniforms.px.value.set(1 / last.width, 1 / last.height); upm.uniforms.k.value = 1; pass(upm, up[i]); last = up[i]; }
  c.getWorldDirection(cd); const f = cd.dot(G.sun); sp.copy(G.sun).multiplyScalar(1000).add(c.position).project(c); const vis = f > 0 ? G.ss(.2, .75, f) * P.sunK : 0; raym.uniforms.t.value = dn[1].texture; raym.uniforms.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5); raym.uniforms.k.value = P.rays === false ? 0 : vis * .10 * (1 - G.ss(.7, 1.5, Math.max(Math.abs(sp.x), Math.abs(sp.y)))); pass(raym, ray);
  setD(comp, W >> 1, H >> 1); U.t.value = scene.texture; U.b.value = last.texture; U.r.value = ray.texture; U.a.value = ao1.texture; U.sr.value = ssr1.texture; U.use.value.set(P.ao ? P.aoK : 0, doR ? 1 : 0); U.look.value.set(P.sat, P.con, G.D && G.D.night ? .10 : .032, 0); U.tint.value.set(...P.tint); U.blur.value = P.blur; U.flash.value = P.flash; U.ex.value = P.exp; U.fade.value = P.fade; U.asp.value = W / H; U.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5, Math.abs(sp.x) < 1.1 && Math.abs(sp.y) < 1.1 ? vis : 0); pass(comp, ldr);
  // where was each pixel a frame ago? A cut of the camera starts the picture afresh
  { const A = taa.uniforms, src = hist[flip], dst = hist[flip ^= 1]; c.getWorldPosition(cp); c.getWorldDirection(cd); if (cp.distanceToSquared(pp) > 200 || cd.dot(pd) < .86) fresh = 1; pp.copy(cp); pd.copy(cd);
    setD(taa, W, H); A.c.value = ldr.texture; A.h.value = src.texture; A.is.value.set(W, H); A.os.value.set(OW, OH); A.jt.value.set(jx, jy); A.rst.value = fresh; A.vp2.value.multiplyMatrices(pvp, c.matrixWorld); let k = 0;
    if (G.cars) for (const q of G.cars) { if (q.off || !q.mm) { q.pmm = null; continue; } if (q.pmm && k < NM && q.mm.elements[12] && (q.i == 0 || cp.distanceToSquared(pd.setFromMatrixPosition(q.mm)) < 12000)) { inv.copy(q.mm).invert(); A.ma.value[k].multiplyMatrices(inv, c.matrixWorld); A.mb.value[k].multiplyMatrices(pvp, q.pmm).multiply(A.ma.value[k]); const z = q.spec.z; A.hx.value[k++].set(1.12, 1.75, (z[1] - z[0]) / 2 + .14, (z[1] + z[0]) / 2); } (q.pmm || (q.pmm = new THREE.Matrix4())).copy(q.mm); }
    pd.copy(cd); A.mn.value = k; pvp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); fresh = 0; pass(taa, dst); fx.uniforms.t.value = dst.texture; }
  fx.uniforms.px.value.set(1 / OW, 1 / OH); fx.uniforms.k.value = G.clamp((OW / W - 1) * 1.2, .1, 1); fx.uniforms.tm.value = (G.U.uTime.value * 60 | 0) % 97; pass(fx, null); };
});
