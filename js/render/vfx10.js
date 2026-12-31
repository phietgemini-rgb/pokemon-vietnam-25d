/* V10 • Hiệu ứng riêng cho 18 hệ. Hạt, dải sáng, mảnh khối và dấu đất dùng chung hình học.
   Mỗi bộ hiệu ứng được trả về kho sau khi diễn xong nên bộ nhớ không tăng theo số trận. */
window.VFX10=(()=>{
'use strict';
const T=THREE,free=[],V=T.Vector3;let made=0;
const KIND=['normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'];
// ba màu; độ đục; số dải; nhịp bay; mảnh khối; cường độ sáng
const LOOK={
 normal:[0xffffff,0xffcf6b,0x8a9cb0,.6,2,0,1.35],fire:[0xffe27a,0xff5a08,0xa81200,.72,3,0,1.75],water:[0xdff8ff,0x1486ff,0x0634b8,.78,3,0,1.25],
 electric:[0xffffe0,0xffd400,0x2f7dff,.62,4,0,2.1],grass:[0xd8ff70,0x35b81e,0x0c5a20,.95,2,0,1.05],ice:[0xffffff,0x58d4ff,0x1c6ee0,.72,2,1,1.3],
 fighting:[0xfff0b0,0xff6a18,0xb81c08,.7,3,0,1.55],poison:[0xf3a0ff,0x9a1ee6,0x44087a,.85,2,0,1.2],ground:[0xf0c67a,0xa8682c,0x54301a,.96,0,2,1.0],
 flying:[0xffffff,0x7ccbff,0x3c7ce0,.7,4,0,1.3],psychic:[0xffd0fa,0xff2cc4,0x7a1ef0,.72,3,0,1.5],bug:[0xf0ff50,0x88c000,0x3c6a0a,.86,3,0,1.2],
 rock:[0xe8d4ae,0xa0825c,0x5a4632,1,0,2,1.05],ghost:[0xe0b8ff,0x6a28e0,0x1c0850,.82,3,0,1.3],dragon:[0xb0f6ff,0x3448ff,0xffb01c,.7,4,0,1.7],
 dark:[0xb060ff,0x3c1268,0x0a0414,.95,3,0,1.25],steel:[0xffffff,0x90b4d4,0x486684,.8,3,1,1.45],fairy:[0xffffff,0xff62cc,0xffc93a,.72,3,0,1.4]
};
const COMMON=`uniform float k,kind,power,seed,time,solid,gain;uniform vec3 c0,c1,c2,from,to;
float hs(float n){return fract(sin(n*127.1+seed*13.7)*43758.5453);}
#define IS(a) (abs(kind-float(a))<.5)\n`;
const TAIL=`\n#include <tonemapping_fragment>\n#include <encodings_fragment>\ngl_FragColor.rgb*=gl_FragColor.a;gl_FragColor.a*=solid;}`;
const N2=`float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n`;
const mark=o=>{o.userData={shared:true};return o};
// Hạt: tấm vuông nhân bản, quỹ đạo tính hoàn toàn trên GPU.
const COUNT=150,quad=new T.PlaneGeometry(1,1),dots=mark(new T.InstancedBufferGeometry());
dots.index=quad.index;dots.setAttribute('position',quad.attributes.position);dots.setAttribute('uv',quad.attributes.uv);
dots.setAttribute('sid',new T.InstancedBufferAttribute(Float32Array.from({length:COUNT},(_,i)=>i),1));dots.instanceCount=COUNT;
// Dải sáng: bốn dải, mỗi dải 48 đoạn.
const strip=mark(new T.BufferGeometry());{
 const p=[],ix=[];for(let r=0;r<4;r++)for(let i=0;i<=48;i++){p.push(i/48,-1,r,i/48,1,r);if(i<48){const a=(r*49+i)*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}}
 strip.setAttribute('position',new T.Float32BufferAttribute(p,3));strip.setIndex(ix)}
const disc=mark(new T.PlaneGeometry(2,2));disc.rotateX(-Math.PI/2);
const rock=new T.IcosahedronGeometry(.5,0),shards=mark(new T.InstancedBufferGeometry());
for(const a of ['position','normal'])shards.setAttribute(a,rock.attributes[a]);
shards.setAttribute('sid',new T.InstancedBufferAttribute(Float32Array.from({length:22},(_,i)=>i),1));shards.instanceCount=22;
const SRC={
dots:[COMMON+`attribute float sid;varying vec2 v;varying float life,s1;
 void main(){v=uv;float a=hs(sid),b=hs(sid+31.),c=hs(sid+77.),d=hs(sid+151.);s1=a;
 vec3 dir=to-from,sidev=normalize(vec3(-dir.z,0.,dir.x)),p;float an=a*6.283,size=.2,L,spin=0.;
 bool fly=sid<62.;
 if(fly){float st=b*.42;L=clamp((k-st*.62)/.4,0.,1.);life=step(.001,L)*step(L,.999)*(1.-smoothstep(.75,1.,L));p=mix(from,to,L);
  float w=sin(L*3.1416);
  if(IS(14)||IS(10)||IS(13)||IS(4)){float t=L*13.+an;p+=(sidev*cos(t)+vec3(0.,1.,0.)*sin(t))*(.34+.4*w);}
  else if(IS(2)||IS(7)){p.y+=w*1.5;p+=(vec3(c,d,a)-.5)*.5;}
  else if(IS(8)||IS(12)){p.y=mix(from.y,to.y,L)-.9+abs(sin(L*17.+an))*.5;p+=sidev*(c-.5)*1.2;}
  else if(IS(9)||IS(16)){p+=sidev*sin(L*7.+an)*.9*w;p.y+=(d-.5)*1.1;}
  else p+=(vec3(c,d,a)-.5)*(.25+.75*w);
  size=.2+.34*c;
 }else{float st=.44+b*.16;L=clamp((k-st)/(.98-st),0.,1.);life=step(.001,L)*(1.-smoothstep(.45,1.,L));
  float up=IS(1)||IS(13)||IS(17)?1.:0.,sp=(1.1+2.1*c)*power;float e=1.-pow(1.-L,2.4);
  vec3 o=normalize(vec3(cos(an),d*1.5-.35,sin(an)))*sp*e;p=to+o;
  if(up>.5){p=to+vec3(cos(an+L*3.)*(.35+.7*c)*power,-.9+e*(1.3+2.*d)*power,sin(an+L*3.)*(.35+.7*c)*power);}
  if(IS(2)||IS(8)||IS(12)||IS(7))p.y-=L*L*2.4;
  if(IS(4)||IS(9)){p.y-=L*.8;p.x+=sin(L*8.+an)*.35;}
  if(IS(15)||IS(10)){float r=(1.-e)*2.6*power+.12;p=to+vec3(cos(an+L*5.)*r,(d-.5)*2.2*(1.-L*.5),sin(an+L*5.)*r);}
  size=(.25+.48*c)*(1.-.35*L)*mix(1.,power,.6);
 }
 if(IS(1))size*=1.75;if(IS(3))size*=.72;if(IS(4)||IS(9))size*=1.4;if(IS(8)||IS(13)||IS(15))size*=2.1;if(IS(17)||IS(5))size*=1.35;
 spin=an+(IS(4)||IS(9)||IS(16)?L*9.:IS(5)||IS(17)?L*2.2:0.);
 vec2 q=position.xy;q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*q;
 vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q*size*step(.001,life);mv.z+=.2;gl_Position=projectionMatrix*mv;}`,
 COMMON+N2+`varying vec2 v;varying float life,s1;
 float star(vec2 p,float n,float m){float a=atan(p.x,p.y),r=length(p);float s=cos(floor(.5+a*n/6.283)*6.283/n-a)*r;return smoothstep(.5,.0,r+(s-r)*-m);}
 void main(){vec2 p=(v-.5)*2.;float r=length(p),a=0.;vec3 c=mix(c1,c0,smoothstep(.8,0.,r));
 if(IS(1)){float n=n2(vec2(p.x*2.2+s1*9.,p.y*1.7-time*5.));a=smoothstep(.95,.1,r+n*.6);c=mix(c2,mix(c1,c0,smoothstep(.45,.95,a)),smoothstep(.1,.65,a));}
 else if(IS(2)||IS(7)){float ring=smoothstep(.16,.02,abs(r-.72));a=max(ring,smoothstep(.75,.2,r)*.32)+smoothstep(.23,0.,length(p-vec2(-.3,.34)));}
 else if(IS(3)){a=pow(max(0.,1.-abs(p.x)),7.)+pow(max(0.,1.-abs(p.y)),7.);a*=1.-r*.8;}
 else if(IS(4)){vec2 q=vec2(p.x*1.9,p.y);float l=length(q-vec2(.55,0.));float m=length(q+vec2(.55,0.));a=smoothstep(1.06,.96,max(l,m));c=mix(c2,c0,.4+.5*p.y)+.2*smoothstep(.07,0.,abs(p.x));}
 else if(IS(5)){float g=atan(p.y,p.x);float s=abs(sin(g*3.));a=smoothstep(.17,.02,s*r)*smoothstep(1.,.7,r)+smoothstep(.09,.02,abs(r-.5))*.5*step(.5,abs(cos(g*3.)));}
 else if(IS(6)||IS(0)){a=pow(max(0.,1.-r),2.)*1.3+star(p,4.,1.)*.5;}
 else if(IS(8)||IS(12)){float n=n2(p*2.4+s1*17.);a=smoothstep(1.,.25,r+n*.45)*.62;c=mix(c2,c1,n+.3*p.y+.2);}
 else if(IS(9)){vec2 q=vec2(p.x*2.6+p.y*p.y*.5,p.y);a=smoothstep(1.,.8,length(q))*(.55+.45*sin(p.y*28.));}
 else if(IS(10)){a=smoothstep(.13,.02,abs(r-.7))+smoothstep(.1,.01,abs(r-.36))*.8+smoothstep(.2,0.,r);}
 else if(IS(11)){vec2 q=abs(p);float hx=max(q.x*.866+q.y*.5,q.y);a=smoothstep(.12,.02,abs(hx-.68))+smoothstep(.6,.1,hx)*.24;}
 else if(IS(13)||IS(15)){float n=n2(p*1.9+vec2(s1*9.,-time*1.6));a=smoothstep(1.,.15,r+n*.6)*.8;c=mix(c2,c1,n);c+=c0*smoothstep(.32,0.,length(p-vec2(.0,.1)))*.5;}
 else if(IS(14)){vec2 q=abs(p);a=smoothstep(.95,.5,q.x*.8+q.y)*(.45+.55*smoothstep(.2,.7,q.x+q.y));c=mix(c2,c1,step(.35,s1));}
 else if(IS(16)){a=pow(max(0.,1.-abs(p.x*3.2)),1.4)*(1.-abs(p.y));c=c0;}
 else{float g=atan(p.x,p.y);float w=.34+.27*cos(g*5.);a=smoothstep(w+.17,w-.05,r)+exp(-r*5.)*.7;c=mix(c1,c2,step(.55,s1));c=mix(c,c0,smoothstep(.4,0.,r));}
 a*=life;if(a<.004)discard;gl_FragColor=vec4(c*gain,clamp(a,0.,1.));`+TAIL],
strip:[COMMON+N2+`uniform float ribbons;varying vec2 v;varying float show,rr;
 vec3 path(float s,float r){vec3 dir=to-from,sd=normalize(vec3(-dir.z,0.,dir.x)),up=vec3(0.,1.,0.),p=mix(from,to,s);float w=sin(s*3.1416),ph=r*6.283/max(ribbons,1.);
  if(IS(3)){float tick=floor(time*19.)+r*7.,id=s*11.,i=floor(id),f=fract(id);float a0=hs(i+tick*3.),a1=hs(i+1.+tick*3.),b0=hs(i+50.+tick*3.),b1=hs(i+51.+tick*3.);
   p+=(up*(mix(a0,a1,f)-.5)+sd*(mix(b0,b1,f)-.5))*w*(r<.5?.9:1.9);}
  else if(IS(14)||IS(10)||IS(13)||IS(17)){float t=s*10.-time*7.+ph;p+=(sd*cos(t)+up*sin(t))*w*.55;}
  else if(IS(2)||IS(7)){float t=s*8.-time*9.+ph;p+=up*w*1.5+(sd*cos(t)+up*sin(t))*.2;}
  else if(IS(9)||IS(16)||IS(11)||IS(15)){float t=(s-.5)*3.1+ph*.12;vec3 e=normalize(dir);p=to+(e*cos(t*1.0)+up*sin(t))*(1.05+r*.17)*power*(.72+.5*k)-e*.55*power+sd*(r-1.5)*.22;}
  else if(IS(6)||IS(0)){p+=sd*(r-1.)*.35*w+up*(r-1.)*.2*w;}
  else{float t=s*6.-time*6.+ph;p+=(sd*cos(t)+up*sin(t))*w*.28;}
  return p;}
 void main(){float s=position.x,r=position.z;rr=r;v=vec2(s,position.y);
 bool arc=IS(9)||IS(16)||IS(11)||IS(15);
 float head=arc?smoothstep(.4+r*.05,.6+r*.05,k):smoothstep(.12,.5,k);
 float tail=arc?smoothstep(.55+r*.05,.86,k):smoothstep(.46,.84,k);
 show=step(r+.5,ribbons)*step(tail,s)*step(s,head)*smoothstep(0.,.1,s-tail)*(IS(3)?(.45+.55*hs(floor(time*24.)+r)):1.);
 vec3 p=path(s,r),q=path(min(1.02,s+.02),r);vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(q,1.);vec2 d=normalize(b.xy-a.xy+vec2(1e-5));
 float w=(IS(1)||IS(2)?.46:IS(3)?(r<.5?.26:.11):arc?.36*sin(s*3.14):.23)*power*(.45+.55*sin(3.14*clamp(s,0.,1.)));
 a.xy+=vec2(-d.y,d.x)*position.y*w;gl_Position=projectionMatrix*a;if(show<.001)gl_Position=vec4(2.,2.,2.,1.);}`,
 COMMON+N2+`varying vec2 v;varying float show,rr;void main(){float e=abs(v.y),n=n2(vec2(v.x*14.-time*11.,v.y*2.+rr*5.));
 float core=smoothstep(.38,.0,e),a=smoothstep(1.,.12,e+n*.42);
 vec3 c=mix(c2,c1,smoothstep(.95,.35,e));c=mix(c,c0,core*core*.85);
 if(IS(14)&&rr>1.5)c=mix(c2,c0,core*.6);
 a=(a*.6+core*.75)*show;if(a<.004)discard;gl_FragColor=vec4(c*gain,clamp(a,0.,1.));`+TAIL],
disc:[COMMON+`varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z-=.004*gl_Position.w;}`,
 COMMON+N2+`varying vec2 v;void main(){float r=length(v),g=atan(v.y,v.x),q=clamp((k-.44)/.56,0.,1.),w=1.-pow(1.-q,2.6),a=0.;
 float wave=smoothstep(.13,.0,abs(r-w*.93))*(1.-q);
 float fade=smoothstep(0.,.12,q)*(1.-smoothstep(.55,1.,q));
 if(IS(8)||IS(12)||IS(6)){float cr=abs(fract(g*2.55/3.1416*3.+n2(v*4.)*.7)-.5);a=smoothstep(.09,.01,cr*r)*step(r,w)*fade*1.2;}
 else if(IS(2)){a=(.5+.5*sin(r*32.-q*22.))*smoothstep(w,w-.35,r)*fade*.55;}
 else if(IS(10)||IS(17)||IS(14)||IS(13)||IS(15)){float t=g+q*2.2;a=(smoothstep(.02,.004,abs(r-.62*w))+smoothstep(.02,.004,abs(r-.78*w))+smoothstep(.02,.003,abs(r*cos(mod(t,1.0472)-.5236)-.52*w))*step(r,.64*w)+step(.7,sin(t*12.))*smoothstep(.06,.02,abs(r-.7*w)))*fade;}
 else if(IS(5)){a=smoothstep(.16,.0,abs(sin(g*6.))*r)*step(r,w)*fade+n2(v*9.)*step(r,w*.8)*fade*.35;}
 else if(IS(1)||IS(3)){a=pow(max(0.,1.-r),1.6)*fade*(.55+.6*n2(v*6.+time*3.));}
 else a=pow(max(0.,1.-r),2.)*fade*.55;
 a+=wave;if(a<.004||r>1.)discard;gl_FragColor=vec4(mix(c1,c0,clamp(a-.4,0.,1.))*gain*.8,clamp(a,0.,1.)*.86);`+TAIL],
shards:[COMMON+`attribute float sid;varying vec3 n;varying float s1,fade;void main(){float a=hs(sid),b=hs(sid+31.),c=hs(sid+77.);s1=c;float an=a*6.283,q;vec3 p,o=position;
 bool ice=solid<.9;float stretch=ice?2.5:1.;
 if(ice){q=clamp((k-.4-b*.05)/.13,0.,1.);float ex=clamp((k-.72)/.28,0.,1.);float r=.35+.95*c;p=to+vec3(cos(an)*r,-1.05+ex*ex*-.4,sin(an)*r)*vec3(power,1.,power);
  o*=vec3(.24,.5*stretch*(.6+.7*b),.24)*q*power;o.y+=.35*q;float t=cos(an)*-.42;o.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*o.xy;p+=vec3(cos(an),.8,sin(an))*ex*1.7;fade=1.-smoothstep(.4,1.,ex);
 }else{float st=b*.2;q=clamp((k-.16-st)/.32,0.,1.);float ex=clamp((k-.5-st*.25)/.45,0.,1.);vec3 e=to+vec3(cos(an),0.,sin(an))*(.3+1.*c)-vec3(0.,.9,0.);
  p=kind<9.?mix(vec3(e.x,to.y-2.1,e.z),e+vec3(0.,.9*c,0.),q):mix(e+vec3(-1.4,6.5,0.),e,q*q);p+=vec3(cos(an)*2.,2.6*c,sin(an)*2.)*ex*vec3(1.)-vec3(0.,3.4*ex*ex,0.);
  o*=(.24+.42*c)*power*step(.001,q)*(1.-.6*ex);float t=an+(q+ex)*5.;o.xy=mat2(cos(t),-sin(t),sin(t),cos(t))*o.xy;o.yz=mat2(cos(t),-sin(t),sin(t),cos(t))*o.yz;fade=1.-smoothstep(.7,1.,ex);}
 n=normalize(normal);vec4 mv=viewMatrix*vec4(p+o,1.);gl_Position=projectionMatrix*mv;}`,
 COMMON+`varying vec3 n;varying float s1,fade;void main(){float l=.42+.58*max(0.,dot(n,normalize(vec3(-.5,.8,.4))));float a=fade*(solid<.9?.82:1.);if(a<.01)discard;
 vec3 c=mix(c2,c1,s1*.7+.3*l);c=c*l+c0*pow(max(0.,dot(n,normalize(vec3(-.3,.6,.75)))),9.)*(solid<.9?1.4:.25);gl_FragColor=vec4(c*mix(1.,gain,.4),a);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;gl_FragColor.a*=max(solid,.75);}`]
};
function build(){
 const u={k:{value:0},kind:{value:0},power:{value:1},seed:{value:0},time:{value:0},solid:{value:0},gain:{value:1},ribbons:{value:3},
  c0:{value:new T.Color()},c1:{value:new T.Color()},c2:{value:new T.Color()},from:{value:new V()},to:{value:new V()}};
 const group=new T.Group(),geo={dots,strip,disc,shards},mesh={};
 for(const n of ['disc','shards','strip','dots']){
  const m=mark(new T.ShaderMaterial({uniforms:u,vertexShader:SRC[n][0],fragmentShader:SRC[n][1],transparent:true,depthWrite:false,side:T.DoubleSide,
   blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor}));
  const o=mesh[n]=new T.Mesh(geo[n],m);o.frustumCulled=false;o.renderOrder=510;o.userData.vfx=true;group.add(o);
 }
 made++;return {group,mesh,u,busy:false};
}
function set(fx,type,from,to,power,ground,linear){
 const L=LOOK[type]||LOOK.normal,u=fx.u;
 [u.c0,u.c1,u.c2].forEach((c,i)=>{c.value.setHex(L[i]);if(linear)c.value.convertSRGBToLinear()});
 u.solid.value=L[3];u.ribbons.value=L[4];u.gain.value=linear?L[6]:1;u.kind.value=Math.max(0,KIND.indexOf(type));u.power.value=power;
 u.seed.value=Math.random()*20;u.from.value.copy(from);u.to.value.copy(to);u.k.value=0;
 fx.mesh.shards.visible=L[5]>0;fx.mesh.strip.visible=L[4]>0;
 fx.mesh.disc.position.set(to.x,ground+.075,to.z);fx.mesh.disc.scale.setScalar(2.5*power);
}
// Trả về một mục để cảnh cập nhật; mốc chạm mục tiêu luôn ở k = 0.44.
function cast(type,from,to,o){
 const fx=free.pop()||build();fx.busy=true;set(fx,type,from,to,o.power||1,o.ground||0,o.linear);
 return {mesh:fx.group,age:0,dur:o.dur,pooled:true,
  update(k,dt,t){fx.u.k.value=k;fx.u.time.value=t%97},
  release(){fx.group.parent?.remove(fx.group);if(fx.busy){fx.busy=false;free.push(fx)}}};
}
// Vẽ thử một khung gần như vô hình lúc vào trận để chiêu đầu tiên không bị khựng vì biên dịch.
function warm(at,linear){
 const fx=cast('rock',at,at,{dur:.12,power:.001,ground:0,linear});
 Object.values(fx.mesh.children).forEach(m=>{m.visible=true});
 return fx;
}
return {cast,warm,KIND,LOOK,HIT:.44,get stats(){return {made,free:free.length}}};
})();
