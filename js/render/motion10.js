/* V10 • Máy trạng thái hoạt ảnh và biến dạng đỉnh dùng chung.
   Mô hình không có khung xương vẫn thở, vỗ cánh, vẫy đuôi, lấy đà, lao, trúng đòn và ngã. */
window.MOTION10=(()=>{
'use strict';
const T=THREE,PI=Math.PI,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
const bump=k=>Math.sin(PI*cl(k)),out=k=>1-Math.pow(1-cl(k),3);
const back=k=>{k=cl(k)-1;return 1+2.7*k*k*k+1.7*k*k};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLOAT=new Set([92,93,94,109,110,81,82,462,200,429,337,338,343,344,358,433,436,437,63,150,151,249,250,384,385,386,425,426,479,480,481,482,487,491,561,562,563,577,578,579,592,593,602,603,604,605,606,615,622,623,654,707,708,709,710,711,720,781,791,792,793,800,854,855,890,898]);
const SWIM=/water/;
// Mỗi trạng thái là một đường cong tham số theo k trong [0, 1].
const STATE={
 entry:{dur:.86,f:(k,p)=>{const g=ss(0,.42,k);p.grow=Math.max(.001,back(k*1.45)*(k<.7?1:1));p.flash=1-ss(.12,.62,k);p.crouch=-.16*bump((k-.1)/.45)+.1*bump((k-.5)/.36);p.hop=.55*(1-ss(0,.5,k))*g;p.flap+=1.4*(1-k)}},
 windup:{dur:.2,f:(k,p)=>{const e=out(k);p.crouch=.17*e;p.lean=-.24*e;p.fwd=-.34*e;p.charge=e*.75}},
 lunge:{dur:.24,f:(k,p)=>{const e=ss(0,1,k);p.crouch=.17*(1-e)-.1*bump(k);p.lean=-.24*(1-e)+.42*e;p.run=bump(k);p.charge=.75*(1-k*.4);p.flap+=bump(k)*1.8}},
 recover:{dur:.3,f:(k,p)=>{const e=1-out(k);p.lean=.42*e-.1*bump(k);p.run=-.7*bump(k);p.crouch=.09*bump((k-.55)/.45);p.charge=.3*e}},
 cast:{dur:.92,f:(k,p)=>{const w=ss(0,.3,k)*(1-ss(.36,.48,k)),r=ss(.36,.5,k)*(1-ss(.62,1,k));p.crouch=.13*w-.11*r;p.lean=-.25*w+.31*r;p.hop=.05*r;p.charge=ss(0,.33,k)*(1-ss(.5,.85,k));p.twist=-.16*w+.12*r;p.flap+=1.1*w+2*r}},
 hurt:{dur:.46,f:(k,p,m)=>{const d=Math.pow(1-k,1.7),a=m.power||1;p.lean=-.5*d*a*Math.cos(k*7);p.twist=.26*d*Math.sin(k*17)*a;p.fwd=-.42*bump(Math.pow(k,.55))*a;p.crouch=.13*d;p.flash=k<.16?1:.42*(1-ss(.16,.55,k))}},
 faint:{dur:1.12,f:(k,p)=>{const f=ss(.05,.52,k);p.lean=-.16*bump(k/.35);p.topple=1.38*f*f+.07*bump((k-.52)/.2);p.crouch=.09*f;p.gone=ss(.46,1,k);p.flash=.3*(1-ss(0,.2,k))}},
 victory:{dur:1.7,f:(k,p)=>{const j=Math.abs(Math.sin(k*PI*3))*(1-k*.45);p.hop=.27*j;p.crouch=.11*(1-j)*(1-k)-.05*j;p.twist=.2*Math.sin(k*PI*6)*(1-k);p.lean=-.09*bump(k);p.flap+=1.6*(1-k)}},
 brace:{dur:.6,f:(k,p)=>{const b=bump(k);p.crouch=.16*b;p.lean=.1*b;p.charge=.4*b}},
 resonance:{dur:1.2,f:(k,p)=>{const b=bump(k);p.hop=.36*b;p.crouch=-.09*b;p.lean=-.13*b;p.charge=b;p.twist=.15*Math.sin(k*20)*b;p.flap+=2*b}}
};
function create(id,types,shiny){
 types=types||[];
 const u={
  poseInv:{value:new T.Matrix4()},poseMat:{value:new T.Matrix4()},
  poseA:{value:new T.Vector4()},poseB:{value:new T.Vector4()},poseC:{value:new T.Vector4()},poseD:{value:new T.Vector4(1,.5,0,0)},
  rimColor:{value:new T.Color(.8,.9,1)},auraColor:{value:new T.Color(1,.8,.3)},sunView:{value:new T.Vector3(-.5,.7,.5)}
 };
 const style=types.includes('flying')?1:FLOAT.has(+id)||types.includes('ghost')?2:types.some(t=>SWIM.test(t))?3:types.includes('dragon')||types.includes('bug')?1.4:0;
 const m={id,u,style,shiny:!!shiny,state:null,t:0,phase:((+id||1)*.618%1)*6.283,clock:0,power:1,p:{},
  play(name,power,dur){if(!STATE[name])return;m.state=name;m.t=0;m.power=power||1;m.dur=dur||STATE[name].dur;m.hold=name==='faint'},
  clear(){m.state=null},
  step(dt){
   m.clock+=dt;const p=m.p,c=m.clock+m.phase;
   p.grow=1;p.fwd=p.hop=p.lean=p.twist=p.crouch=p.run=p.topple=p.gone=p.charge=p.flash=0;
   p.flap=style===1?1:style===2?.55:style===1.4?.4:.18;
   const calm=reduced()?.3:1;
   if(style===2)p.hop+=.045*calm*Math.sin(c*1.7);
   else if(style===1)p.hop+=.026*calm*Math.sin(c*2.1);
   if(m.state){
    m.t+=dt;const k=cl(m.t/m.dur);STATE[m.state].f(k,p,m);
    if(calm<1){p.hop*=.25;p.twist*=.2;p.flash*=.2;p.lean*=.5}
    if(k>=1&&!m.hold)m.state=null;
   }
   p.breath=Math.sin(c*2.25)*calm;p.sway=Math.sin(c*1.1)*calm;
   u.poseA.value.set(p.lean+.012*p.sway,p.twist+.035*p.sway,p.crouch,p.run);
   u.poseB.value.set(c,p.flap*calm,calm,style);
   u.poseC.value.set(p.gone,p.charge,p.flash,m.shiny?1:0);
   return p;
  },
  // Cập nhật sau khi vật cha đã đặt vị trí, trước khi vẽ.
  bind(obj){obj.updateWorldMatrix(true,false);u.poseMat.value.copy(obj.matrixWorld);u.poseInv.value.copy(obj.matrixWorld).invert()}
 };
 return m;
}
const DECL=`uniform mat4 poseInv,poseMat;uniform vec4 poseA,poseB,poseC,poseD;varying vec3 vPose;\n`;
// q: gốc ở chân, cao 1, mặt trước là +z. poseD.x = bề ngang, poseD.y = nửa chiều sâu.
const WARP=`vec3 warp10(vec3 q){
 float y=clamp(q.y,0.,1.3),ax=abs(q.x),t=poseB.x,calm=poseB.z;
 float chest=smoothstep(.16,.48,y)*(1.-smoothstep(.6,.94,y));
 float br=sin(t*2.25)*calm;
 q.xz*=1.+.015*br*chest;q.y+=.009*br*smoothstep(.2,.8,y);
 float wing=smoothstep(.36,1.,ax/max(poseD.x*.5,.2))*smoothstep(.22,.4,y);
 float rate=poseB.w==1.?5.2:2.4;
 float fl=sin(t*rate-ax*2.3)*poseB.y;
 q.y+=fl*wing*.105;q.z-=cos(t*rate-ax*2.3)*poseB.y*wing*.05;
 float tail=smoothstep(.3,1.,-q.z/max(poseD.y,.15));
 q.x+=sin(t*2.6+q.z*3.4)*tail*.055*calm;q.y+=sin(t*1.9+q.z*2.)*tail*.018*calm;
 if(poseB.w==3.)q.x+=sin(t*2.8-y*4.2)*.014*y*calm;
 float head=smoothstep(.66,.95,y);
 q.z+=sin(t*1.13)*.013*head*calm;q.x+=sin(t*.71)*.01*head*calm;
 float leg=1.-smoothstep(.04,.34,y);
 q.z+=sin(t*21.)*sign(q.x)*leg*poseA.w*.1;q.y+=max(0.,cos(t*21.)*sign(q.x))*leg*poseA.w*.05;
 float c=poseA.z;q.y*=1.-c;q.xz*=1.+c*.42;
 float tw=poseA.y*smoothstep(.05,1.,y),cs=cos(tw),sn=sin(tw);q.xz=mat2(cs,-sn,sn,cs)*q.xz;
 float l=poseA.x*y;q.z+=sin(l)*q.y;q.y*=1.-.32*l*l;
 return q;}\n`;
const NOISE=`float hp(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float np(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(hp(i),hp(i+vec3(1,0,0)),f.x),mix(hp(i+vec3(0,1,0)),hp(i+vec3(1,1,0)),f.x),f.y),mix(mix(hp(i+vec3(0,0,1)),hp(i+vec3(1,0,1)),f.x),mix(hp(i+vec3(0,1,1)),hp(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;
function vertex(sh){
 sh.vertexShader=DECL+WARP+sh.vertexShader
  .replace('#include <project_vertex>',`vec4 q10=poseInv*(modelMatrix*vec4(transformed,1.));vPose=q10.xyz;
   vec4 w10=poseMat*vec4(warp10(q10.xyz),1.);vec4 mvPosition=viewMatrix*w10;gl_Position=projectionMatrix*mvPosition;`)
  .replace('#include <worldpos_vertex>','#if defined(USE_ENVMAP)||defined(DISTANCE)||defined(USE_SHADOWMAP)\nvec4 worldPosition=w10;\n#endif');
}
function depthMaterial(u){
 const d=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 d.onBeforeCompile=sh=>{Object.assign(sh.uniforms,u);vertex(sh);
  sh.fragmentShader='uniform vec4 poseC;varying vec3 vPose;\n'+NOISE+sh.fragmentShader.replace('#include <map_fragment>','if(np(vPose*17.)<poseC.x*1.08-.04)discard;\n#include <map_fragment>')};
 d.customProgramCacheKey=()=>'depth10';
 return d;
}
return {create,vertex,depthMaterial,NOISE,WARP,STATE,reduced};
})();
