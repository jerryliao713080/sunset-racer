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
  G.U = { uShK: { value: 0 }, uTime: { value: 0 }, uSun: { value: G.sun }, uSunAz: { value: 0 }, uHT: { value: blk }, uNoise: { value: null }, uSky: { value: null }, uSZ: { value: 1536 }, uSkyK: { value: 4 }, uFog: { value: .00068 }, uFogS: { value: v3(1, .5, .2) }, uAmb0: { value: v3(.2, .17, .15) }, uAmb1: { value: v3(.4, .5, .72) },
    uDisc: { value: v3(34, 24, 13) }, uDay: { value: 1 }, uBS: { value: 0 }, uEm: { value: 1 }, uGrey: { value: 0 }, uGap: { value: new THREE.Vector4() }, uGapD: { value: new THREE.Vector3() }, uClr: { value: 0 }, uSnow: { value: 0 }, uHB: { value: 0 }, uUG: { value: 0 }, uTNL: { value: v3(0, 0, 0) }, uCut: { value: 0 }, uGA: { value: v3(1, 1, 1) }, uSL: { value: new THREE.Vector4() }, uLM: { value: blk }, uLS: { value: blk }, uRM: { value: blk }, uHead: { value: new THREE.Vector4() }, uHeadD: { value: v3(0, 0, 1) },
    uSH: { value: Array.from({ length: 9 }, () => v3(0, 0, 0)) }, uBn: { value: v3(0, 0, 0) }, uSunR: { value: new THREE.Vector2(1, 0) }, uFS: { value: null }, uFM: { value: new THREE.Matrix4() }, uFQ: { value: new THREE.Vector4(0, 0, 0, 0) }, uNS: { value: new THREE.Vector4() }, uLX: { value: v3(1, 0, 0) }, uLY: { value: v3(0, 0, 1) },
    uTA: { value: null }, uTN: { value: null }, uLi: { value: new Float32Array(15) }, uTD: { value: 62 }, uPr: { value: null }, uPK: { value: 0 } };
  // look of one track: sun, sky exposure, haze, ambient light
  G.setLook = D => { const U = G.U, el = D.sun[1] * Math.PI / 180; G.sunAz = D.sun[0]; G.sun.set(Math.sin(G.sunAz) * Math.cos(el), Math.sin(el), Math.cos(G.sunAz) * Math.cos(el)); G.SZ = D.SZ; U.uShK.value = D.night ? 0 : G.ss(1.4, 3.8, D.light[1]); U.uSunAz.value = G.sunAz; U.uSZ.value = D.SZ; const SK = window.SKY[D.sky], sg = D.skyG || 1, amb = D.night || D.grey ? 1 : .80; U.uSkyK.value = SK.k * sg; SK.sh.forEach((c, i) => U.uSH.value[i].set(...c).multiplyScalar(sg * amb)); U.uBn.value.set(...D.bounce.match(/[\d.]+/g).slice(1).map(Number)); U.uSunR.value.set(Math.cos(G.sunAz), Math.sin(G.sunAz)); U.uFQ.value.set(0, 0, 0, 0); U.uFog.value = D.fog; U.uFogS.value.set(...D.fogS); U.uAmb0.value.set(...D.amb0); U.uAmb1.value.set(...D.amb1); U.uDisc.value.set(...D.disc); U.uDay.value = D.night ? 0 : 1; U.uBS.value = 0; U.uUG.value = D.under || 0; U.uTNL.value.set(1, .63, .29).multiplyScalar(D.under || 0); U.uGA.value.set(...(D.gorgeA || [1, 1, 1])); U.uEm.value = D.em ?? 1; U.uGrey.value = D.grey || 0; U.uClr.value = D.night || D.wx ? 0 : D.clr ?? 1; U.uSnow.value = D.snowy || 0; U.uHB.value = D.hb || 0; { const a = D.alp || [0, 0, 0, 0]; U.uSL.value.set(a[0], a[1], D.wx ? -9e3 : a[2], D.wx ? -8e3 : a[3]); } U.uLM.value = U.uLS.value = U.uRM.value = blk; G.light.color.set(D.light[0]); G.light.intensity = D.light[1] * (D.night || D.grey ? 1 : 1.32); G.light.castShadow = !D.night && !G.lite; };
  // throw away everything that belongs to the current track
  G.clear = () => { const seen = new Set(), drop = o => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } }; G.world.traverse(o => { if (o.geometry) drop(o.geometry); for (const m of [o.material].flat()) if (m) { if (m.map) drop(m.map); if (m.emissiveMap) drop(m.emissiveMap); drop(m); } if (o.isInstancedMesh) drop(o); }); G.world.clear(); G.trash.splice(0).forEach(drop); G.lawn = null; G.pend = null; G.lod.length = 0; G.anim.length = 0; };

  const C = THREE.ShaderChunk; C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -.6 )'); // the frames are gathered into a larger picture, so pictures may be read a little sharper
  G.GLSL = `
  uniform float uShK,uTime,uSunAz,uSZ,uSkyK,uFog,uDay,uBS,uEm,uGrey,uSnow,uClr,uHB,uUG,uCut;uniform vec3 uGA,uTNL;uniform vec4 uSL;uniform vec3 uSun,uFogS,uAmb0,uAmb1,uDisc,uHeadD;uniform vec4 uHead,uFQ,uNS;uniform sampler2D uHT,uNoise,uSky,uLM,uLS,uRM;uniform vec3 uSH[9],uBn,uLX,uLY;uniform vec2 uSunR;uniform mat4 uFM;uniform highp sampler2DShadow uFS;uniform highp sampler2DArray uTA,uTN;uniform float uLi[15];
  // light arriving from the whole photographed sky for a surface facing n, plus what the ground throws back
  vec3 skyA(vec3 w){vec3 n=vec3(w.x*uSunR.x-w.z*uSunR.y,w.y,w.z*uSunR.x+w.x*uSunR.y);return max(uSH[0]*.282095+(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)*.488603+(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)*1.092548+uSH[6]*.315392*(3.*n.z*n.z-1.)+uSH[8]*.546274*(n.x*n.x-n.y*n.y),vec3(0.))+uBn*(.5-.5*n.y);}
  // scanned materials: colour detail around 1, tangent normal + roughness
  vec3 txC(int l,vec2 u){vec3 e=texture(uTA,vec3(u,uLi[l]),-.5).rgb;return 4.*e*e;}
  vec3 txN(int l,vec2 u){vec3 e=texture(uTN,vec3(u,uLi[l]),-.4).rgb;return vec3(e.xy*2.-1.,e.z);}
  // two copies at different angle and scale, mixed by noise: no visible repeats
  vec2 rv2(vec2 u){return vec2(u.x*.8-u.y*.6,u.x*.6+u.y*.8)*.73+.37;}
  float mixT(vec2 u){return smoothstep(.40,.60,texture2D(uNoise,u*.071).r);}
  vec3 txC2(int l,vec2 u){return mix(txC(l,u),txC(l,rv2(u)),mixT(u));}
  vec3 txN2(int l,vec2 u){vec3 a=txN(l,u),b=txN(l,rv2(u));b.xy=vec2(b.x*.8+b.y*.6,-b.x*.6+b.y*.8);return mix(a,b,mixT(u));}
  // Cheap layered ground: each pixel reads ONE material and one of its two rotations, picked with per-frame noise; the temporal pass blends the picks.
  // Gradients are taken once up front so that the reads may sit inside branches.
  vec3 gX,gY;float gZ;
#ifdef LOWQ
  #define LT(a,b) a
#else
  #define LT(a,b) b
#endif
  void gI(vec3 w){gX=dFdx(w)*.72;gY=dFdy(w)*.72;gZ=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uTime*41.7);}
  vec3 ng(vec3 w,float k){return LT(texture2D(uNoise,w.xz*k).rgb,textureGrad(uNoise,w.xz*k,gX.xz*k*1.39,gY.xz*k*1.39).rgb);}
  void txG(int l,vec2 u,vec2 a,vec2 b,out vec3 c,out vec3 n){vec3 e=textureGrad(uTA,vec3(u,uLi[l]),a,b).rgb;c=4.*e*e;
#ifdef LOWQ
  n=vec3(0.,0.,.8);
#else
  e=textureGrad(uTN,vec3(u,uLi[l]),a,b).rgb;n=vec3(e.xy*2.-1.,e.z);
#endif
  }
  vec2 rt2(vec2 u){return vec2(u.x*.8-u.y*.6,u.x*.6+u.y*.8)*.73;}
  void tx1(int l,vec3 w,float k,out vec3 c,out vec3 n){vec2 u=w.xz*k,a=gX.xz*k,b=gY.xz*k;
#ifndef LOWQ
  if(gZ<smoothstep(.45,.55,ng(w,k*.071).r)){txG(l,rv2(u),rt2(a),rt2(b),c,n);n.xy=vec2(n.x*.8+n.y*.6,-n.x*.6+n.y*.8);}else
#endif
  txG(l,u,a,b,c,n);}
  // shadows of the whole track from one map drawn when it loads; the sharp map near the car takes over close by
  float farS(vec3 w){if(uFQ.w<.5)return 1.;vec3 p=(uFM*vec4(w,1.)).xyz*.5+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.)return 1.;p.z-=uFQ.y;float t=uFQ.x;
#ifdef LOWQ
  return texture(uFS,p);
#endif
  return .25*(texture(uFS,p+vec3(t,t*.4,0.))+texture(uFS,p+vec3(-t*.4,t,0.))+texture(uFS,p+vec3(-t,-t*.4,0.))+texture(uFS,p+vec3(t*.4,-t,0.)));}
  float nearW(vec3 w){vec2 a=abs(vec2(dot(w,uLX),dot(w,uLY))-uNS.xy)/max(uNS.z,1.);return uNS.w*(1.-smoothstep(.78,.94,max(a.x,a.y)));}
  vec3 skyL(vec3 d,float lod){float e=asin(clamp(d.y,0.,1.));vec2 u=vec2((atan(d.x,d.z)-uSunAz)/6.2831853+.5,sqrt(e/1.5707963));
    vec3 c=textureLod(uSky,vec2(u.x,clamp(u.y,.004,.996)),lod).rgb;if(uGrey>0.){float l=dot(c,vec3(.45,.35,.2));c=mix(c,vec3(.74,.785,.83)*(.60+.36*l)*(1.08-.22*u.y),uGrey);}c=pow(c,vec3(2.2))*uSkyK;
    // clear air: the blue between the clouds gets deeper, and the white band above the horizon turns blue
    if(uClr>0.){float l=dot(c,vec3(.2126,.7152,.0722)),m=clamp((c.b-c.r)/max(c.b,.001)*1.5,0.,1.)*uClr;c=max(mix(vec3(l),c,1.+.45*m),0.)*mix(vec3(1.),vec3(.60,.80,.98),m);
      l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,l*vec3(.60,.92,1.42),uClr*.62*exp(-e*7.)*(1.-smoothstep(2.2,5.,l)));}return c;}
  vec3 skyTex(vec3 d){return skyL(d,0.);}
  // inside the mountain (uUG: how bright the tunnel lamps are): 1 where much more rock lies over a point than a car is high
  float ugd(vec3 w){\n#ifdef NOUG\nreturn 0.;\n#endif\nif(uUG<=0.)return 0.;vec2 u=w.xz/uSZ+.5;return max(abs(u.x-.5),abs(u.y-.5))>.499?0.:smoothstep(.3,.7,textureLod(uRM,u,0.).b)*smoothstep(8.,17.,textureLod(uHT,u,0.).r+uHB-w.y);}
  // the light a gorge sends back: less of the sky, more of the opposite wall
  vec3 gIb(vec3 c,vec3 w){if(uUG<=0.)return c;float k=1.-smoothstep(215.,300.,w.y);return mix(c,mix(c,dot(c,vec3(.25,.45,.30))*mix(vec3(1.03,1.,.97),vec3(1.10,1.,.87),k),mix(.5,.82,k))*mix(1.35,1.,k),uDay);}
  vec3 skyR(vec3 w){return uUG>0.?mix(vec3(1.),vec3(.92,.74,.58),uDay*(1.-smoothstep(215.,300.,w.y))):vec3(1.);}
  // high mountains: how much snow lies at a point (uSL.xy: from no snow to full snow, by height) and how much melt water runs below it (uSL.zw)
  float snowAt(vec3 w,float a){if(uSL.y<=0.)return uSnow;float n=texture2D(uNoise,w.xz/150.).r*.62+texture2D(uNoise,w.xz/19.).g*.38;return max(uSnow,smoothstep(uSL.x,uSL.y,w.y+(n-.5)*a))*(1.-ugd(w));}
  float meltAt(vec3 w){return uSL.y<=0.?1.:smoothstep(uSL.z,uSL.w,w.y)*(1.-ugd(w));}
  float gSV=1.;vec3 gAmb=vec3(1.); // shade also loses the bright sky around the sun
  float sunVis(vec3 w){vec2 u=w.xz/uSZ+.5;float s=texture2D(uHT,u).g+uHB;float v=smoothstep(-4.,4.,w.y-s+1.);if(max(abs(u.x-.5),abs(u.y-.5))>.499)v=1.;else
{float nw=nearW(w);if(nw<.999)v*=mix(farS(w),1.,nw);}
    float cl=texture2D(uNoise,w.xz/1500.+uTime*.0025).r;return v*mix(.72,1.,smoothstep(.36,.46,cl));}
  // how much sky a point between buildings can see
  vec3 skyO(vec3 w){if(uBS<.5)return (uUG>0.?mix(vec3(1.),uGA*(1.+.9*(1.-gSV)*uDay),1.-smoothstep(215.,300.,w.y)):vec3(1.))*(1.-.955*ugd(w));vec2 u=w.xz/uSZ+.5;float k=min(1.,texture2D(uLS,u).g*2.3)*exp(-max(w.y-uHB-texture2D(uHT,u).r,0.)/26.);if(max(abs(u.x-.5),abs(u.y-.5))>.499)k=.4;return 1.10-k*vec3(.52,.60,.70);}
  vec3 fogMix(vec3 c,vec3 w){float d=length(w);vec3 v=w/max(d,.001);float f=1.-exp(-pow(d*uFog,1.35));
#ifdef LOWQ
  f=(f-.02)/.98;if(f<=0.)return c;
#endif
    float s=max(dot(v,uSun),0.);vec3 fc=skyL(vec3(v.x,.035,v.z),5.5)*.92+uFogS*pow(s,10.)*.35;return mix(c,fc,f);}
  // night: street light and shop light from a baked map, plus the player's headlamps
  vec3 lampL(vec3 w,vec3 n){vec3 ul=vec3(0.);if(uUG>0.){float g=ugd(w);if(g>0.)ul=g*uTNL*(.62+.38*n.y)*(.75+.5*texture2D(uNoise,w.xz/37.).g);}if(uDay>.5)return ul;vec2 u=w.xz/uSZ+.5;vec3 c=texture2D(uLM,u).rgb;c*=c*8.5;float h=max(w.y-uHB-texture2D(uHT,u).r-.6,0.);c*=exp(-h*.115)*(.40+.60*clamp(n.y*.7+.4,0.,1.));
    vec3 d=w-uHead.xyz;float l=max(length(d),.6);d/=l;float k=dot(d,uHeadD);c+=uHead.w*vec3(1.,.95,.84)*(smoothstep(.900,.997,k)+.30*smoothstep(.70,.95,k))*(max(dot(n,-d),0.)*1.6+.10+.34*step(1.5,uHead.w)*max(n.y,0.))*46./(l+7.)*smoothstep(75.,20.,l);return c+ul;}
  // what a glossy surface sees when its reflection reaches lamp height
  vec3 lampR(vec3 w,vec3 r){if(uDay>.5||r.y<.05)return vec3(0.);float t=(8.6-(w.y-uHB-texture2D(uHT,w.xz/uSZ+.5).r))/r.y;if(t<0.||t>85.)return vec3(0.);vec3 c=texture2D(uLS,(w.xz+r.xz*t)/uSZ+.5).rgb;return c*c*(1.-t/85.);}
  `;
  C.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogW;\n#ifndef NOGAP\nuniform vec4 uGap;uniform vec3 uGapD;\n#endif\n#endif`;
  // where a car has gone through the barrier (uGap: place and how far, uGapD: road direction and side) the rail and its posts are bent out and down
  C.fog_vertex = `#ifdef USE_FOG\nvFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
#ifndef NOGAP
  if(uGap.w>0.){vec3 q=vFogW+cameraPosition-uGap.xyz;vec2 o=vec2(-uGapD.y,uGapD.x)*uGapD.z;float al=abs(dot(q.xz,uGapD.xy)),ac=dot(q.xz,o);
  if(al<7.&&abs(ac)<1.1&&q.y>-.2&&q.y<1.5){float h=clamp((q.y+.1)*1.3,0.,1.),k=uGap.w*h*(1.-smoothstep(1.6,6.6,al));vec3 d=vec3(o.x*1.15*k,-.45*k*q.y,o.y*1.15*k);vFogW+=d;mvPosition.xyz+=(viewMatrix*vec4(d,0.)).xyz;gl_Position=projectionMatrix*mvPosition;}}
#endif\n#endif`;
  // the lowest quality compiles its own, shorter versions (LOWQ)
  G.setLite = on => { C.fog_pars_fragment = `#ifdef USE_FOG\n${on ? '#define LOWQ\n' : ''}varying vec3 vFogW;\n${G.GLSL}\n#endif`; G.scene.traverse(o => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; }); }; G.setLite(G.lite);
  C.fog_fragment = `#ifdef USE_FOG\ngl_FragColor.rgb=fogMix(gl_FragColor.rgb,vFogW);\n#endif`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\n{float sv0=sunVis(vFogW+cameraPosition);directLight.color*=sv0;gSV=sv0;}\n#endif')
    .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;', 'float sh0 = receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\ndirectLight.color *= sh0;\n#ifdef USE_FOG\ngSV=min(gSV,sh0);\n{float ny=inverseTransformDirection(normal,viewMatrix).y,q=uDay*uShK*(.25+.75*smoothstep(0.,.6,ny));gAmb=mix(vec3(1.),mix(vec3(.50,.56,.68),vec3(1.),gSV),q);}\n#endif')
    .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );\n#ifdef USE_FOG\nirradiance+=lampL(vFogW+cameraPosition,inverseTransformDirection(normal,viewMatrix));\n#endif');

  C.lights_fragment_maps = '#if defined( RE_IndirectDiffuse ) && defined( USE_FOG )\nirradiance*=gAmb;\n#endif\n' + C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'vec3 ib0=getIBLIrradiance( geometryNormal );\n#ifdef USE_FOG\nib0=gIb(ib0*skyO(vFogW+cameraPosition)*gAmb,vFogW+cameraPosition);\n#endif\niblIrradiance += ib0;').replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'vec3 ib1=getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n#ifdef USE_FOG\nib1*=min(vec3(1.),skyO(vFogW+cameraPosition))*skyR(vFogW+cameraPosition)*mix(vec3(1.),gAmb,.5);\n#endif\nradiance += ib1;');

  // fresh snow settles on whatever faces the sky (SNOWK: how much a material takes)
  for (const k of ['lights_lambert_fragment', 'lights_physical_fragment']) C[k] = `#ifdef USE_FOG
  #ifndef SNOWK
  #define SNOWK 1.
  #endif
  {vec3 sW=vFogW+cameraPosition;float sA=snowAt(sW,46.);if(sA>.003){vec3 sN=inverseTransformDirection(normal,viewMatrix);float sn=texture2D(uNoise,sW.xz/23.).g*.6+texture2D(uNoise,sW.xz/3.7).g*.4;float sk=clamp((SNOWK)*sA*smoothstep(.30,.72,sN.y+(sn-.5)*.5),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.82,.88)*(.84+.3*sn),sk);}}
  #endif
` + C[k];

  // Materials that end up with the same shader text share one program. The text is worked out on a trial copy, before three.js expands its #includes.
  const LIB = { MeshLambertMaterial: 'lambert', MeshStandardMaterial: 'physical', MeshPhysicalMaterial: 'physical', MeshBasicMaterial: 'basic', MeshPhongMaterial: 'phong', MeshDepthMaterial: 'depth', PointsMaterial: 'points', LineBasicMaterial: 'basic' }, texts = new Map(); let key = 0;
  const srcKey = m => { const l = THREE.ShaderLib[LIB[m.type]]; if (!l && !m.isShaderMaterial) return 'g' + (key++); const s = { uniforms: { ...(m.uniforms || l.uniforms) }, vertexShader: m.isShaderMaterial ? m.vertexShader : l.vertexShader, fragmentShader: m.isShaderMaterial ? m.fragmentShader : l.fragmentShader, defines: {} }; m.onBeforeCompile(s, G.renderer); const t = s.vertexShader + '\n//\n' + s.fragmentShader; if (!texts.has(t)) texts.set(t, 's' + texts.size); return texts.get(t); };
  // every material goes through here so it receives the shared uniforms
  G.mat = (m, fn) => { let k; m.onBeforeCompile = s => { Object.assign(s.uniforms, G.U); fn && fn(s); }; m.customProgramCacheKey = () => (k ??= srcKey(m)) + (G.lite ? 'L' : ''); return m; };
  // Lambert with a cheap sky ambient, back-light glow and optional wind
  G.lambert = (p, o = {}) => G.mat(new THREE.MeshLambertMaterial(p), s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', C.lights_fragment_begin.replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
      `vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
       vec3 wN=inverseTransformDirection(normal,viewMatrix);
       irradiance+=gIb(3.14159*skyA(wN)*${(o.amb || 1).toFixed(2)}*skyO(vFogW+cameraPosition)${o.ao ? '*' + o.ao : ''},vFogW+cameraPosition);`));
    if (o.cut) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif(length(vFogW)<uCut)discard;'); // foliage between the camera and a car that has left the road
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
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; G.U.uNoise.value = t;
    // the same picture for the driving side: what the road shader paints as a puddle is where the car aquaplanes
    G.nz = (u, v, ch) => { u = (u - Math.floor(u)) * N - .5; v = (v - Math.floor(v)) * N - .5; const x = Math.floor(u), y = Math.floor(v), a = u - x, b = v - y, q = (i, j) => d[(((y + j) & (N - 1)) * N + ((x + i) & (N - 1))) * 4 + ch]; return ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255; }; }

  // ---------- geometry tools ----------
  const V = THREE.Vector3;
  // merge [{g,c:[r,g,b]|fn(p,n),m:Matrix4,e:emit}] into one non-indexed geometry with position/normal/color/emit(/uv)
  G.merge = (list, uv) => { const pos = [], nor = [], col = [], em = [], uvs = [], v = new V(), n = new V(), nm = new THREE.Matrix3(), c = new THREE.Color();
    for (const it of list) { const g = it.g.index ? it.g.toNonIndexed() : it.g, p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv, m = it.m || new THREE.Matrix4(); nm.getNormalMatrix(m); const mir = m.determinant() < 0; // a mirrored matrix turns the faces inside out: wind them the other way
      if (typeof it.c === 'string') { c.set(it.c); it.c = [c.r, c.g, c.b]; }
      for (let i0 = 0; i0 < p.count; i0++) { const i = mir ? i0 - i0 % 3 + 2 - i0 % 3 : i0; v.fromBufferAttribute(p, i).applyMatrix4(m); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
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
  G.bake = (list, mat, cell = 220, uv, cast = true, far = 0) => { const cells = new Map(); const isl = G.T && G.T.mark && G.D && G.D.kind == 'island'; for (const it of list) { const e = it.m.elements, k = Math.floor(e[12] / cell) * 1000 + Math.floor(e[14] / cell); if (isl) { const b = it.g.boundingBox || (it.g.computeBoundingBox(), it.g.boundingBox); if (b.max.y - b.min.y > 2 && b.max.x - b.min.x > 2 && b.max.z - b.min.z > 2) G.T.mark(e[12], e[14]); } (cells.get(k) || cells.set(k, []).get(k)).push(it); } for (const L of cells.values()) { const m = new THREE.Mesh(G.merge(L, uv), mat); m.castShadow = cast; m.receiveShadow = true; m.geometry.computeBoundingSphere(); G.world.add(m); if (far) { m.boundingSphere = m.geometry.boundingSphere; m.userData.far = far; G.lod.push(m); } } };
  // instanced mesh from a list of matrices; split into map cells so the camera can cull them
  G.scatter = (geo, mat, list, o = {}) => { const cells = new Map(), cs = o.cell || 190;
    for (const it of list) { const e = it.m.elements, k = o.cell === 0 ? 0 : Math.floor(e[12] / cs) * 1000 + Math.floor(e[14] / cs); (cells.get(k) || cells.set(k, []).get(k)).push(it); }
    const out = []; for (const L of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.c) im.setColorAt(i, it.c); }); im.castShadow = o.cast !== false; im.receiveShadow = o.recv !== false; im.computeBoundingSphere(); im.userData.far = o.far || 0; G.world.add(im); out.push(im); if (o.far) G.lod.push(im); } return out; };
  G.lod = [];
};
// scanned materials used by a track, stacked into two texture arrays (layer 0 stays neutral)
G.TEXN = ['asph', 'mac', 'conc', 'pave', 'grass', 'grav', 'rock', 'soil', 'plas', 'tile', 'ston', 'bric', 'corr', 'sand', 'bark'];
G.LAY = Object.fromEntries(G.TEXN.map((n, i) => [n, i]));
// The half-size pictures (tex/s) are fetched first; G.sharpen puts the full ones in later. The graphics chip does the stacking: no pixel passes through the script.
const pic = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
let stk = null; const stack = async (names, full, step) => { const THREE = G.THREE, R = G.renderer, n = names.length + 1, dir = full ? 'tex/' : 'tex/s/'; await Promise.all(names.map(k => G.load(dir + k + '.js'))); const src = names.map(k => window[full ? 'TEXP' : 'TEXS'][k]), S = Math.min(Math.max(...src.map(q => q.s)), G.low ? 512 : 1024);
  if (!stk) { const m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, c: { value: new THREE.Vector4() }, m: { value: 0 }, h: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `uniform sampler2D t;uniform vec4 c;uniform float m,h;varying vec2 vUv;
    void main(){if(m<.5)gl_FragColor=c;else if(m<1.5)gl_FragColor=vec4(texture2D(t,vUv).rgb,1.);else{float y=clamp(vUv.y,h,1.-h)/3.;gl_FragColor=vec4(texture2D(t,vec2(vUv.x,y)).r,texture2D(t,vec2(vUv.x,y+1./3.)).r,texture2D(t,vec2(vUv.x,y+2./3.)).r,1.);}}`, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(G.geo({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3], uv: [[0, 0, 2, 0, 0, 2], 2] }), m); q.frustumCulled = false; stk = { u: m.uniforms, s: new THREE.Scene(), c: new THREE.Camera() }; stk.s.add(q); }
  const mk = () => { const a = new THREE.WebGLArrayRenderTarget(S, S, n, { depthBuffer: false }), t = a.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return a; }, A = mk(), B = mk(), u = stk.u, L = new Float32Array(15);
  const put = (a, k, im, m, s) => { let t = null; if (im) { t = new THREE.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; } u.t.value = t; u.m.value = m; u.h.value = .5 / s; const o = R.getRenderTarget(); a.texture.generateMipmaps = k == n - 1; R.setRenderTarget(a, k); R.render(stk.s, stk.c); R.setRenderTarget(o); t && t.dispose(); };
  u.c.value.set(128 / 255, 128 / 255, 128 / 255, 128 / 255); put(A, 0, null, 0, 1); u.c.value.set(128 / 255, 128 / 255, 200 / 255, 1); put(B, 0, null, 0, 1);
  const go = async k => { const q = src[k], [a, b] = await Promise.all([pic(q.c), pic(q.n)]); if (step && !await step()) return false; L[G.LAY[names[k]]] = k + 1; put(A, k + 1, a, 1, q.s); if (step && !await step()) return false; put(B, k + 1, b, 2, q.s); return true; };
  const drop = () => { A.dispose(); B.dispose(); return null; }; if (step) { for (let k = 0; k < n - 1; k++) if (!await go(k)) return drop(); } else { const im = await Promise.all(src.map(q => Promise.all([pic(q.c), pic(q.n)]))); im.forEach(([a, b], k) => { L[G.LAY[names[k]]] = k + 1; put(A, k + 1, a, 1, src[k].s); put(B, k + 1, b, 2, src[k].s); }); }
  return { A, B, L, full }; };
const wear = (t, key) => { const U = G.U, o = G.texs; U.uTA.value = t.A.texture; U.uTN.value = t.B.texture; U.uLi.value = t.L; G.texs = t; G.texKey = key; if (o) { o.A.dispose(); o.B.dispose(); } };
G.setTex = async names => { const key = names.join(); if (G.texKey == key) return; const t = await stack(names, 0); G.texN = names; wear(t, key); };
// free(): resolves when there is time for a small piece of work, false once the track has changed
G.sharpen = async free => { if (G.low || !G.texs || G.texs.full) return; const key = G.texKey, N = G.texN, t = await stack(N, 1, () => free(() => G.texKey == key)).finally(() => { for (const k of N) { if (window.TEXP) delete window.TEXP[k]; G.unload(`tex/${k}.js`); } }); if (!t) return; if (G.texKey == key) wear(t, key); else { t.A.dispose(); t.B.dispose(); } };
// one shadow map for the whole track, drawn once: buildings and trees shade the ground right up to the horizon
G.bakeFar = D => { const THREE = G.THREE, R = G.renderer, U = G.U, l = G.light, T = G.T; if (!G.far0) { const F = G.far0 = new THREE.WebGLRenderTarget(4, 4); F.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedShortType); F.depthTexture.compareFunction = THREE.LessEqualCompare; R.initRenderTarget(F); R.setRenderTarget(F); R.clear(); R.setRenderTarget(null); } U.uFS.value = G.far0.depthTexture; G.far?.dispose(); G.far = null; U.uFQ.value.set(0, 0, 0, 0); if (D.night || D.stage) return; const V = THREE.Vector3, s = l.shadow, cs = s.camera, lx = U.uLX.value.crossVectors(new V(0, 1, 0), G.sun).normalize(), ly = U.uLY.value.crossVectors(G.sun, lx).normalize(); let b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; const p = new V();
  for (let i = 0; i < T.n; i += 6) for (const [dx, dz] of [[-90, -90], [90, -90], [-90, 90], [90, 90]]) for (const h of [0, 45]) { p.set(T.X[i] + dx, T.Y[i] + h, T.Z[i] + dz); const a = p.dot(lx), c = p.dot(ly), e = p.dot(G.sun); b = [Math.min(b[0], a), Math.max(b[1], a), Math.min(b[2], c), Math.max(b[3], c), Math.min(b[4], e), Math.max(b[5], e)]; }
  const N = Math.min(G.low ? 2048 : 4096, R.capabilities.maxTextureSize), sv = [cs.left, cs.right, cs.top, cs.bottom, cs.near, cs.far, s.mapSize.x, s.map, s.bias, s.normalBias], ex = (b[1] - b[0]) / 2, ey = (b[3] - b[2]) / 2, H = 420, dep = b[5] - b[4] + H + 60;
  l.target.position.set(0, 0, 0).addScaledVector(lx, (b[0] + b[1]) / 2).addScaledVector(ly, (b[2] + b[3]) / 2).addScaledVector(G.sun, b[4] - 30); l.position.copy(l.target.position).addScaledVector(G.sun, dep); l.updateMatrixWorld(); l.target.updateMatrixWorld();
  cs.left = -ex; cs.right = ex; cs.top = ey; cs.bottom = -ey; cs.near = 1; cs.far = dep; cs.updateProjectionMatrix(); s.mapSize.set(N, N); s.map = null; const vis = G.lod.map(m => m.visible), was = l.castShadow; G.lod.forEach(m => m.visible = true); l.castShadow = true; const hid = G.scene.children.filter(o => o !== G.world && !o.isLight && o !== l.target && o.visible); hid.forEach(o => o.visible = false);
  const tiny = new THREE.WebGLRenderTarget(4, 4), cm = new THREE.PerspectiveCamera(1, 1, .1, .2); cm.position.set(0, 9000, 0); cm.lookAt(0, 9999, 1); cm.layers.enable(1); cm.updateMatrixWorld(); R.setRenderTarget(tiny); R.render(G.scene, cm); U.uFM.value.multiplyMatrices(cs.projectionMatrix, cs.matrixWorldInverse);
  const F = G.far = new THREE.WebGLRenderTarget(N, N, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, generateMipmaps: false }); F.depthTexture = new THREE.DepthTexture(N, N, THREE.UnsignedShortType); F.depthTexture.compareFunction = THREE.LessEqualCompare; F.depthTexture.minFilter = F.depthTexture.magFilter = THREE.LinearFilter;
  const q = new THREE.Mesh(G.geo({ position: [[-1, -1, 0, 3, -1, 0, -1, 3, 0], 3], uv: [[0, 0, 2, 0, 0, 2], 2] }), new THREE.ShaderMaterial({ uniforms: { t: { value: s.map.texture } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;uniform sampler2D t;\n#include <packing>\nvoid main(){gl_FragDepth=unpackRGBAToDepth(texture2D(t,vUv));gl_FragColor=vec4(1.);}', depthFunc: THREE.AlwaysDepth })); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q); R.setRenderTarget(F); R.render(sc, new THREE.Camera()); R.setRenderTarget(null);
  s.map.dispose(); q.geometry.dispose(); q.material.dispose(); tiny.dispose(); [cs.left, cs.right, cs.top, cs.bottom, cs.near, cs.far] = sv; s.mapSize.set(sv[6], sv[6]); s.map = sv[7]; cs.updateProjectionMatrix(); G.lod.forEach((m, i) => m.visible = vis[i]); hid.forEach(o => o.visible = true); l.castShadow = was; U.uFS.value = F.depthTexture; U.uFQ.value.set(1.1 / N, .9 / dep, Math.max(ex, ey) * 2 / N, 1); };
// ---------- live surroundings for paint and glass: one face of a small cube map per frame, drawn from the player's car ----------
// the scenery never moves: work out where everything is once, not three times a frame. Things that do move (balloons) are in G.floaters
G.still = () => { const w = G.world; delete w.updateMatrixWorld; w.updateMatrixWorld(true); const fl = new Set(G.floaters); w.traverse(o => { if (!fl.has(o)) o.matrixAutoUpdate = false; }); w.updateMatrixWorld = () => { for (const f of G.floaters) f.updateMatrixWorld(); }; };
const hid = [];
G.probe = (pos, on, all, every = 2) => { const THREE = G.THREE, R = G.renderer, U = G.U; if (!on) { U.uPK.value = 0; return; } let q = G.prb; if (!q) { const rt = new THREE.WebGLCubeRenderTarget(G.low ? 64 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); q = G.prb = { rt, cc: new THREE.CubeCamera(.4, 5200, rt), f: 0, n: 0 }; q.cc.coordinateSystem = R.coordinateSystem; q.cc.updateCoordinateSystem(); }
  if (q.D != G.D) { q.D = G.D; q.n = 0; } if (q.n >= 6 && !all && ++q.w % every) return; q.w |= 0; q.cc.position.copy(pos); q.cc.updateMatrixWorld(); const au = R.shadowMap.autoUpdate, td = U.uTD.value, sp = U.uPr.value, k = q.n < 6 || all ? 6 : 1; R.shadowMap.autoUpdate = false; U.uTD.value = 8; U.uPK.value = 0; U.uPr.value = null; hid.length = 0; if (q.n >= 6 && !all) for (const m of G.lod) if (m.visible && (m.userData.d > 95 || m.userData.tree)) { m.visible = false; hid.push(m); }
  for (let i = 0; i < k; i++) { q.rt.texture.generateMipmaps = i == k - 1; R.setRenderTarget(q.rt, q.f); R.clear(); R.render(G.scene, q.cc.children[q.f]); q.f = (q.f + 1) % 6; q.n++; } R.setRenderTarget(null); for (const m of hid) m.visible = true; R.shadowMap.autoUpdate = au; U.uTD.value = td; U.uPr.value = q.rt.texture; U.uPK.value = 1; };
G.font = "'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
})();
