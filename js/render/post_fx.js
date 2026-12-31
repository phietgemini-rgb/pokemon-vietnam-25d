/* V10 • Hậu kỳ HDR: bóng khe, sương theo độ cao, tia nắng, quầng sáng hai tầng, ACES và phối màu theo buổi, theo vùng.
   Bộ đệm chỉ cấp phát lại khi kích thước khung nhìn đổi. */
window.post10=function(r){
 'use strict';
 const T=THREE, gl2=r.capabilities.isWebGL2;
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1), stage=new T.Scene();
 const half=T.HalfFloatType, opt={type:half,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
 const main=new (gl2?T.WebGLMultisampleRenderTarget:T.WebGLRenderTarget)(4,4,{type:half,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 main.samples=4;
 main.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
 const make=()=>{const t=new T.WebGLRenderTarget(4,4,opt);t.texture.generateMipmaps=false;return t};
 const ao=make(),a1=make(),a2=make(),b1=make(),b2=make();
 const V2=T.Vector2,V3=T.Vector3,C=T.Color;
 const u={
  source:{value:main.texture},depth:{value:main.depthTexture},tex:{value:null},aoTex:{value:ao.texture},near1:{value:a1.texture},wide1:{value:b1.texture},
  px:{value:new V2()},dir:{value:new V2()},clip:{value:new V2(.5,600)},invP:{value:new T.Matrix4()},camW:{value:new T.Matrix4()},
  time:{value:0},exposure:{value:.8},aoOn:{value:1},aoR:{value:.6},
  fogC:{value:new C()},fog:{value:new T.Vector4(0,0,0,0)},
  sunP:{value:new V2(.1,1.1)},sunC:{value:new C()},shaft:{value:.2},
  zenith:{value:new C()},horizon:{value:new C()},night:{value:0},cloud:{value:.4},
  lift:{value:new V3()},gain:{value:new V3(1,1,1)},look:{value:new T.Vector4(1.1,1.08,.2,.05)},bloom:{value:new V2(.5,.35)},aspect:{value:1.6}
 };
 const noise=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){return vn(p)*.53+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.13+vn(p*8.3)*.07;}`;
 const depthFn=`uniform sampler2D depth;uniform vec2 clip;uniform mat4 invP;
 vec3 viewAt(vec2 p){vec4 c=invP*vec4(p*2.-1.,texture2D(depth,p).x*2.-1.,1.);return c.xyz/c.w;}`;
 function pass(head,body){return new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'precision highp float;varying vec2 v;uniform vec2 px;'+head+'void main(){'+body+'}'})}
 const aoPass=pass(depthFn+'uniform float aoR,aspect;'+noise,`
  float d0=texture2D(depth,v).x;
  if(d0>.99999){gl_FragColor=vec4(1.);return;}
  vec3 p=viewAt(v);
  vec3 dx=viewAt(v+vec2(px.x*2.,0.))-p,dx2=p-viewAt(v-vec2(px.x*2.,0.));
  vec3 dy=viewAt(v+vec2(0.,px.y*2.))-p,dy2=p-viewAt(v-vec2(0.,px.y*2.));
  dx=abs(dx.z)<abs(dx2.z)?dx:dx2;dy=abs(dy.z)<abs(dy2.z)?dy:dy2;
  vec3 n=normalize(cross(dx,dy));
  float rad=clamp(aoR/-p.z*.9,.002,.09),rot=h21(gl_FragCoord.xy)*6.283,occ=0.;
  for(int i=0;i<10;i++){
   float f=(float(i)+.5)/10.,a=rot+float(i)*2.399;
   vec2 o=vec2(cos(a)/aspect,sin(a))*rad*sqrt(f);
   vec3 q=viewAt(v+o)-p;float l=length(q);
   occ+=max(0.,dot(n,q)/max(l,.0001)-.12)*smoothstep(aoR*2.,aoR*.25,l);
  }
  gl_FragColor=vec4(vec3(1.-clamp(occ*.21,0.,.78)),1.);`);
 const bright=pass('uniform sampler2D source;uniform float exposure;',`
  vec3 s=vec3(0.);
  for(int i=0;i<4;i++){
   vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);
   vec3 c=min(texture2D(source,v+o*px*1.5).rgb,vec3(18.))*exposure;
   float l=max(max(c.r,c.g),c.b),k=clamp(l-.92,0.,1.6);
   s+=c*(k*k/3.2+max(0.,l-2.52))/max(l,.001)/(1.+l*.12);
  }
  gl_FragColor=vec4(s*.25,1.);`);
 const blur=pass('uniform sampler2D tex;uniform vec2 dir;',`
  vec3 c=texture2D(tex,v).rgb*.227;
  c+=(texture2D(tex,v+dir*1.385).rgb+texture2D(tex,v-dir*1.385).rgb)*.316;
  c+=(texture2D(tex,v+dir*3.231).rgb+texture2D(tex,v-dir*3.231).rgb)*.0703;
  gl_FragColor=vec4(c,1.);`);
 const combine=pass(depthFn+noise+`uniform sampler2D source,aoTex,near1,wide1;uniform mat4 camW;uniform float time,exposure,aoOn,shaft,night,cloud,aspect;
  uniform vec3 fogC,sunC,zenith,horizon,lift,gain;uniform vec4 fog,look;uniform vec2 sunP,bloom;
  vec3 aces(vec3 c){c*=1./.6;
   c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;
   c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
   return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
  vec3 skyAt(vec3 d,vec2 s){
   float h=clamp(max(d.y*1.35+.13,(s.y-.62)*1.5),0.,1.);
   vec3 c=mix(horizon,zenith,pow(h,.55));
   vec2 q=d.xz/max(.09,d.y+.17);
   float m=smoothstep(.46,.86,fb(q*.72+vec2(time*.011,0.)+fb(q*1.7)*.35))*smoothstep(-.02,.2,d.y);
   vec3 lit=mix(horizon*1.18+sunC*.24,vec3(.12,.16,.3),night*.86);
   c=mix(c,lit,m*cloud);
   vec2 e=(s-sunP)*vec2(aspect,1.);float r2=dot(e,e);
   c+=sunC*(exp(-r2*9.)*.36+exp(-r2*340.)*2.4*(1.-night*.6));
   vec2 g=floor(d.xz/max(.12,d.y+.3)*70.);float st=h21(g);
   c+=night*step(.9925,st)*(.45+.55*sin(time*2.+st*900.))*smoothstep(.02,.35,d.y)*(1.-m)*vec3(.8,.9,1.1);
   return c;}`,`
  vec4 s=texture2D(source,v);float a=clamp(s.a,0.,1.);
  vec4 blurN=texture2D(source,v+vec2(px.x,0.))+texture2D(source,v-vec2(px.x,0.))+texture2D(source,v+vec2(0.,px.y))+texture2D(source,v-vec2(0.,px.y));
  vec3 lo=blurN.rgb*.25;
  s.rgb=max(vec3(0.),s.rgb+clamp((s.rgb-lo)*look.w,vec3(-.12),vec3(.12)));
  float z=texture2D(depth,v).x;
  vec3 vp=viewAt(v);vec4 w=camW*vec4(vp,1.);
  vec3 eye=(camW*vec4(0.,0.,0.,1.)).xyz,ray=normalize(w.xyz-eye);
  vec3 col=s.rgb;
  if(z<.99999){
   float o=0.;
   for(int i=0;i<4;i++)o+=texture2D(aoTex,v+vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px*1.6).r;
   o=mix(1.,o*.25,aoOn*smoothstep(3.2,.5,max(max(col.r,col.g),col.b)));
   col*=mix(vec3(o*.92+.04,o*.96+.03,o)+vec3(.0),vec3(o),.35);
   float dist=length(vp),wis=mix(.72+.56*fb(w.xz*.085+w.y*.31+vec2(time*.035,time*.012)),1.,smoothstep(26.,44.,dist));
   float low=exp(-max(0.,w.y-fog.z)*fog.w)*wis;
   float f=fog.x*low*smoothstep(10.,48.,dist)+fog.y*smoothstep(16.,80.,dist);
   col=mix(col,fogC,clamp(f,0.,.8));
  }
  if(a<.999)col+=skyAt(ray,v)*(1.-a);
  vec2 e=(v-sunP)*vec2(aspect,1.);float ang=atan(e.x,-e.y),len=length(e);
  float beams=vn(vec2(ang*6.+time*.03,2.))*.68+vn(vec2(ang*13.-time*.04,9.))*.32;
  beams=smoothstep(.36,1.,beams)*smoothstep(1.55,.1,len)*smoothstep(4.,26.,length(vp));
  col+=sunC*beams*shaft;
  col*=exposure;
  col+=texture2D(near1,v).rgb*bloom.x+texture2D(wide1,v).rgb*bloom.y;
  col=aces(col);
  col=pow(col,vec3(1./2.2));
  float l=dot(col,vec3(.2126,.7152,.0722));
  col=mix(vec3(l),col,look.y);
  col=col*gain+lift*(1.-col);
  col=clamp(col,0.,1.);
  vec3 sc=col*col*(3.-2.*col);
  col=mix(col,sc,look.x);
  vec2 k=v-.5;col*=1.-look.z*smoothstep(.12,.62,dot(k,k)*1.5);
  col+=(h21(gl_FragCoord.xy+fract(time))-.5)/255.;
  gl_FragColor=vec4(col,1.);`);
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),combine);quad.frustumCulled=false;stage.add(quad);
 let W=0,H=0,allocations=0,scale=1;
 function fit(w,h){
  if(w===W&&h===H)return;
  W=w;H=h;allocations++;
  main.setSize(w,h);
  ao.setSize(w>>1||1,h>>1||1);
  [a1,a2].forEach(t=>t.setSize(w>>2||1,h>>2||1));[b1,b2].forEach(t=>t.setSize(w>>4||1,h>>4||1));
  u.px.value.set(1/w,1/h);u.aspect.value=w/h;
 }
 function draw(mat,to){quad.material=mat;r.setRenderTarget(to);r.render(stage,cam)}
 function soften(from,a,b,k){
  const t=a.texture.image,w=a.width,h=a.height;
  u.tex.value=from;u.dir.value.set(k/w,0);draw(blur,b);
  u.tex.value=b.texture;u.dir.value.set(0,k/h);draw(blur,a);
 }
 const lin=h=>new C(h).convertSRGBToLinear(),P=new V3();
 // Bốn buổi: chân trời, đỉnh trời, nắng, sương, bù tối, nhân sáng, tia nắng.
 const DAY=[
  {z:0x3f8fd6,h:0xe9f1e4,s:0xffe2ae,f:0xcfe6ea,lift:[.004,.008,.022],gain:[1.022,1.0,.985],sh:.17,sun:[.13,1.03],cl:.55},
  {z:0x2f86dc,h:0xd4edf6,s:0xffe9bd,f:0xe9ead2,lift:[.006,.006,.012],gain:[1.03,1.008,.955],sh:.1,sun:[.2,1.16],cl:.62},
  {z:0x3d3f96,h:0xffa25c,s:0xff9a4c,f:0xf0a27c,lift:[.010,.003,.030],gain:[1.05,.985,.95],sh:.13,sun:[.09,.96],cl:.62},
  {z:0x091237,h:0x2f4c86,s:0x8fb4ff,f:0x32508a,lift:[.0,.008,.036],gain:[.95,.99,1.06],sh:.07,sun:[.82,1.06],cl:.42}
 ].map(d=>({...d,z:lin(d.z),h:lin(d.h),s:lin(d.s),f:lin(d.f)}));
 // Sáu nhóm địa hình: sương thấp, sương xa, độ bão hòa, tương phản, ánh phủ.
 const LAND={
  vinh:[.2,.12,1.13,.46,[.985,1.005,1.025]],bien:[.12,.12,1.17,.48,[1.0,1.004,1.012]],song:[.27,.17,1.12,.46,[1.015,1.008,.975]],
  bac_thang:[.3,.18,1.11,.45,[.985,1.01,1.0]],cao_nguyen:[.23,.17,1.1,.48,[1.025,1.0,.965]],pho:[.1,.1,1.12,.48,[1.012,1.0,.99]]
 };
 const landOf=b=>/bay|cave/.test(b)?'vinh':/coastal/.test(b)?'bien':/mekong/.test(b)?'song':/terraced|pagoda/.test(b)?'bac_thang':/basalt/.test(b)?'cao_nguyen':'pho';
 return {
  get allocations(){return allocations},get size(){return [W,H]},
  get scale(){return scale},set scale(k){scale=k},
  render(S){
   fit(Math.max(4,Math.round(r.domElement.width*scale)),Math.max(4,Math.round(r.domElement.height*scale)));
   const map=S.mode==='VIETNAM_MAP_25D',bs=S.bs,D=DAY[map?1:S.tod]||DAY[1];
   const L=LAND[landOf(bs?.biome||S.ow?.biome||S.lastProv?.biome||'')],c=S.camera;
   u.time.value=S.time%600;u.exposure.value=r.toneMappingExposure;
   u.invP.value.copy(c.projectionMatrixInverse);u.camW.value.copy(c.matrixWorld);u.clip.value.set(c.near,c.far);
   u.aoR.value=map?.5:.85;u.aoOn.value=map?.6:1;
   u.zenith.value.copy(D.z);u.horizon.value.copy(D.h);u.sunC.value.copy(D.s);u.fogC.value.copy(D.f);
   const wet=/rain|mist|snow/.test(S.ow?.weatherKind||'')?1.45:1,arena=bs?.sanctum||bs?.stadium;
   u.fog.value.set(map?0:(bs?.25:1)*L[0]*wet,map?0:(arena?.3:1)*L[1]*(bs?.2:1),bs?-.4:.1,bs?.6:.42);u.fog.value.x*=S.tod===2?.6:1;u.fog.value.y*=S.tod===2?.6:1;
   u.night.value=S.tod===3&&!map?1:0;u.cloud.value=D.cl;
   u.sunP.value.set(...D.sun);u.shaft.value=map||bs?0:D.sh*.62;
   u.lift.value.set(...D.lift);u.gain.value.set(...D.gain.map((g,i)=>g*L[4][i]));
   u.look.value.set(L[3],L[2],map?.16:.3,.34);
   u.bloom.value.set(S.tod===3?.62:.5,S.tod===3?.5:.34);
   try{
    r.setRenderTarget(main);r.render(S.scene,c);
    draw(aoPass,ao);
    draw(bright,a2);soften(a2.texture,a1,a2,1);
    soften(a1.texture,b1,b2,1);soften(b1.texture,b1,b2,2.1);
    draw(combine,null);
   }finally{r.setRenderTarget(null)}
  },
  dispose(){main.depthTexture.dispose();[main,ao,a1,a2,b1,b2].forEach(t=>t.dispose());[aoPass,bright,blur,combine].forEach(m=>m.dispose());quad.geometry.dispose()}
 };
};
