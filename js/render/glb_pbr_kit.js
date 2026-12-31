/* V10 • Kho mô hình dùng chung: phân nhóm bề mặt theo tên, ánh viền, tan hạt và môi trường phản chiếu nhiều lớp. */
window.PBR9=(()=>{
'use strict';
const T=THREE, pool=new Map(), leases=new WeakMap(), clamp=T.MathUtils.clamp;
function trim(){
 for(const [id,e] of pool){
  if(pool.size<=14) break;
  if(e.refs||!e.root) continue;
  pool.delete(id);
  const objects=new Set();
  e.root.traverse(o=>{
   if(!o.isMesh)return;
   objects.add(o.geometry);
   for(const m of [].concat(o.material)){
    objects.add(m);
    for(const t of Object.values(m))if(t&&t.isTexture)objects.add(t);
   }
  });
  for(const o of objects){o.dispose();if(o.isTexture&&o.image?.close)o.image.close()}
 }
}
// Nhóm bề mặt: độ nhám, độ kim loại, phản chiếu môi trường, lớp bóng, satin, xuyên sáng, tự sáng.
const SURFACE={
 eye:{r:[.05,.16],m:[0,.02],env:1.25,coat:.95,fx:[0,0,0]},
 metal:{r:[.2,.36],m:[.58,.9],env:1.12,coat:.12,fx:[0,0,0]},
 gem:{r:[.05,.17],m:[.02,.2],env:1.5,coat:.9,fx:[.15,.5,.1]},
 energy:{r:[.4,.62],m:[0,.05],env:.55,coat:0,fx:[0,.2,1]},
 wing:{r:[.36,.52],m:[0,.04],env:.72,coat:.1,fx:[.3,1,0]},
 fur:{r:[.56,.76],m:[0,.02],env:.6,coat:0,fx:[1,.12,0]},
 horn:{r:[.24,.4],m:[0,.06],env:.86,coat:.35,fx:[.12,.1,0]},
 skin:{r:[.34,.5],m:[0,.06],env:.78,coat:.12,fx:[.42,.14,0]}
};
const RULES=[
 ['eye',/(^|[^a-z])(eye|pupil|iris|cornea|sclera)|eyes?(?![a-z])|eyeball|eye_?(gloss|white|black|shine)/],
 ['energy',/flame|fire(?!red)|plasma|lava|magma|ember|energy|lightning|glow|aura|neon|spark(?!le)/],
 ['metal',/steel|metal|armou?r|chrome|silver|gold(?!en_?(fur|skin))|iron|brass|bronze|blade|mechan/],
 ['gem',/gem|crystal|\bice\b|_ice|ice_|glass|jewel|diamond|prism|water_?drop/],
 ['wing',/wing|membrane|translucent|(^|[^a-z])fins?([^a-z]|$)|sail|web/],
 ['horn',/claw|horn|tooth|teeth|beak|nail|tusk|shell|hoof|bone|spike|plate/],
 ['fur',/fur|hair|mane|fluff|wool|feather|plume|velvet|cotton|moss|leaf|petal|fuzzy/]
];
function classify(mat,mesh,m){
 const a=String(mat||'').replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase(),b=String(mesh||'').replace(/([a-z])([A-Z])/g,'$1_$2').toLowerCase();
 for(const [k,re] of RULES)if(re.test(a))return k;
 if(m.metalness>.55&&!m.metalnessMap)return 'metal';
 for(const [k,re] of RULES)if(k!=='energy'&&k!=='eye'&&re.test(b))return k;
 return 'skin';
}
// Vân hướng xoáy và chương trình tô chung cho mọi loài, chỉ khác giá trị biến.
function dress(a,u,shiny){
 const s=SURFACE[a.userData.kind10]||SURFACE.skin,fx={value:new T.Vector4(s.fx[0],s.fx[1],s.fx[2],shiny?1:0)};
 a.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,u);sh.uniforms.fx10=fx;MOTION10.vertex(sh);
  sh.fragmentShader='uniform vec4 poseB,poseC,fx10;uniform vec3 rimColor,auraColor,sunView;varying vec3 vPose;\n'+MOTION10.NOISE+sh.fragmentShader
  .replace('#include <map_fragment>',`float cut10=0.;
   if(poseC.x>.001){cut10=np(vPose*17.)-(poseC.x*1.08-.04);if(cut10<0.)discard;}
   #include <map_fragment>`)
  .replace('#include <tonemapping_fragment>',`{
   vec3 N=normalize(normal),V=normalize(vViewPosition),base=diffuseColor.rgb;
   float ndv=clamp(dot(N,V),0.,1.),edge=1.-ndv,sun=dot(N,sunView);
   vec3 c=gl_FragColor.rgb;
   c+=base*fx10.x*pow(edge,2.2)*.42*(.55+.45*sun);
   float through=pow(clamp(dot(V,-sunView)*.5+.5,0.,1.),2.)*.7+max(0.,-sun)*.35;
   c+=base*fx10.y*through*.5;
   float side=smoothstep(-.25,.75,sun);
   c+=rimColor*pow(edge,3.4)*(.2+.62*side);
   float flick=.82+.18*sin(poseB.x*9.+vPose.y*13.+vPose.x*7.);
   c+=base*fx10.z*flick*(1.25+.8*edge);
   float wave=.6+.4*sin(vPose.y*15.-poseB.x*13.);
   c+=auraColor*poseC.y*(pow(edge,1.9)*1.7*wave+.07);
   float glint=pow(max(0.,np(vPose*31.+vec3(0.,poseB.x*.35,0.))),13.)*step(.4,ndv);
   c+=fx10.w*(vec3(1.,.86,.5)*glint*5.+vec3(.55,.8,1.)*pow(edge,2.6)*(.24+.13*sin(poseB.x*2.+vPose.y*9.)));
   c=mix(c,vec3(1.35,1.3,1.18),poseC.z*(.42+.5*edge));
   if(poseC.x>.001)c+=auraColor*(1.-smoothstep(0.,.13,cut10))*4.2;
   gl_FragColor.rgb=c;}
   #include <tonemapping_fragment>`);
 };
 a.customProgramCacheKey=()=>'mon10';
}
function prepare(root,id){
 const bounds=new T.Box3(),p=new T.Vector3();
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  const name=o.name.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(/(?:shadowcatcher|studioplane|backdrop|basedisc|basedisk|pedestal|standring|groundplane|displaystand)/.test(name)||
     (/auraring|grounddustshockwave/.test(name)&&![201,707,720,493].includes(id)))o.visible=false;
 });
 root.traverseVisible(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,a=g.attributes.position;
  if(!g.attributes.normal)g.computeVertexNormals();
  for(let i=0;i<a.count;i++)bounds.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld));
  o.castShadow=o.receiveShadow=true;
  for(const m of [].concat(o.material)){
   if(!m.isMeshStandardMaterial)continue;
   const kind=classify(m.name,o.name,m),s=SURFACE[kind];
   m.userData.kind10=kind;
   m.roughness=clamp(m.roughness,s.r[0],s.r[1]);
   m.metalness=clamp(m.metalness,s.m[0],s.m[1]);
   m.envMapIntensity=s.env;
   if(m.clearcoat!==undefined&&s.coat!==undefined){m.clearcoat=Math.max(s.coat,Math.min(m.clearcoat,s.coat+.25));m.clearcoatRoughness=clamp(m.clearcoatRoughness,.04,s.r[1]*.6)}
   if(m.transparent||kind==='wing')m.side=T.DoubleSide;
  }
 });
 const size=bounds.getSize(new T.Vector3()),mid=bounds.getCenter(new T.Vector3());
 if(!(size.y>0))throw Error('Thiếu hình khối');
 const offset=new T.Group(),unit=new T.Group();
 offset.add(root);offset.position.set(-mid.x,-bounds.min.y,-mid.z);
 unit.add(offset);unit.scale.setScalar(1/size.y);
 const pivot=new T.Group();pivot.add(unit);pivot.userData.span=Math.max(size.x,size.z)/size.y;pivot.userData.width=size.x/size.y;pivot.userData.depth=size.z/size.y*.5;
 return pivot;
}
async function acquire(id,shiny){
 id=+id;
 if(!window.PKVN_MODELS_3D?.has(id))throw Error('Chưa có mô hình');
 let e=pool.get(id);
 if(!e){
  e={refs:0,id};
  e.ready=new T.GLTFLoader().loadAsync(PKVN_MODELS_3D.url(id)).then(g=>e.root=prepare(g.scene,id)).catch(err=>{pool.delete(id);throw err});
 }
 pool.delete(id);pool.set(id,e);e.refs++;
 try{
  const copy=(await e.ready).clone(true),mats=new Map();
  const motion=copy.userData.motion=MOTION10.create(id,(window.speciesTypes10?.(id)||window.PKVN_POKEMON_BY_ID?.[id]?.types),shiny),depth=copy.userData.depth10=MOTION10.depthMaterial(motion.u);
  motion.u.poseD.value.set(copy.userData.width||1,copy.userData.depth||.5,0,0);
  function material(m){
   if(!mats.has(m)){
    const a=m.isMeshStandardMaterial?m.clone():new T.MeshStandardMaterial({color:m.color,map:m.map,roughness:.46,side:m.side});
    if(shiny){a.color.offsetHSL(.31,.12,.055);a.emissive.add(new T.Color(0x160b01))}
    a.userData.baseGlow=a.emissive.clone();dress(a,motion.u,shiny);mats.set(m,a);
   }
   return mats.get(m);
  }
  copy.traverse(o=>{if(!o.isMesh)return;o.customDepthMaterial=depth;o.frustumCulled=false;o.material=Array.isArray(o.material)?o.material.map(material):material(o.material)});
  copy.userData.materials=[...mats.values()];leases.set(copy,e);return copy;
 }catch(err){e.refs--;throw err}finally{trim()}
}
function release(group){
 const e=leases.get(group);if(!e)return;
 group.removeFromParent?.();if(group.parent)group.parent.remove(group);
 group.userData.materials.forEach(m=>m.dispose());group.userData.depth10.dispose();leases.delete(group);e.refs--;trim();
}
// Bốn lớp: vòm trời, dải mây, đường núi hoặc phố ở chân trời, mặt đất hoặc nước. Đèn dịu và đèn lồng làm điểm phản chiếu.
function environment(renderer,scene,time,region){
 const n=Number(time)||0,studio=region==='studio'?1:0,b=String(region),stage=new T.Scene();
 const wet=/bay|water|coastal|mekong/.test(b)?1:/port|citadel|capital/.test(b)?.35:0;
 const relief=/bay|cave|pagoda/.test(b)?1:/terraced|basalt/.test(b)?.62:/port/.test(b)?.45:.24;
 const col=h=>({value:new T.Color(h).convertSRGBToLinear()});
 const sky=new T.Mesh(new T.SphereGeometry(40,48,24),new T.ShaderMaterial({side:T.BackSide,toneMapped:false,uniforms:{
  zenith:col(studio?0xcfe6fa:[0x4b9be4,0x3c8edf,0x5a4a9a,0x101c4c][n]),horizon:col(studio?0xffffff:[0xfff0d6,0xffe9c0,0xffa468,0x4a68aa][n]),
  land:col(studio?0x8d8a92:/coastal/.test(b)?0xc9b184:/basalt/.test(b)?0x6b4a36:/port/.test(b)?0x606a74:0x5d7748),
  hill:col(studio?0xb6bac4:[0x5e8f86,0x6d8a6a,0x6a4964,0x1b2c4e][n]),
  sun:{value:new T.Vector4(...(studio?[-.5,.75,.5]:n===3?[.55,.7,.45]:n===2?[-.86,.3,-.42]:[-.62,.76,-.32]),[11,13,12,4][n])},
  sunC:col([0xfff0d2,0xffe6bb,0xff9a55,0xa9c4ff][n]),opts:{value:new T.Vector4(wet,relief,n===3?1:0,studio)}},
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;uniform vec3 zenith,horizon,land,hill,sunC;uniform vec4 sun,opts;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  vec3 above(vec3 d){vec3 c=mix(horizon,zenith,pow(clamp(d.y,0.,1.),.55));
   vec2 q=d.xz/(d.y+.22);float m=smoothstep(.44,.78,n2(q*1.7)*.65+n2(q*4.1)*.35)*smoothstep(0.,.25,d.y);
   c=mix(c,horizon*1.2+sunC*.18,m*.62*(1.-opts.z*.7));
   float s=max(0.,dot(d,normalize(sun.xyz)));c+=sunC*(pow(s,260.)*sun.w*2.+pow(s,14.)*.55);return c;}
  void main(){vec3 d=normalize(dir),c;float a=atan(d.z,d.x);
   float ridge=opts.y*(.05+.22*pow(n2(vec2(a*3.2,3.)),1.6)+.07*n2(vec2(a*11.,8.)));
   if(d.y>ridge)c=above(d);
   else if(d.y>0.)c=mix(hill,horizon,.25+.5*(1.-d.y/max(ridge,.001)));
   else{vec3 r=above(vec3(d.x+.05*sin(d.z*40.),-d.y,d.z));float f=pow(1.+d.y,3.);
    c=mix(land*.55,mix(vec3(.02,.1,.14),r,.25+.6*f),opts.x);c=mix(c,horizon*.6,f*.35);}
   float k=pow(max(0.,dot(d,normalize(vec3(.92,.32,.25)))),22.);c+=vec3(.75,.88,1.)*k*(opts.w>.5?3.2:1.1);
   if(opts.z>.5)for(int i=0;i<6;i++){float t=float(i)*1.047+.4;c+=vec3(1.,.47,.15)*7.*pow(max(0.,dot(d,normalize(vec3(cos(t),.17,sin(t))))),420.);}
   gl_FragColor=linearToOutputTexel(vec4(c*(opts.w>.5?.72:.8),1.));}`
 }));
 stage.add(sky);
 const generator=new T.PMREMGenerator(renderer);
 try{const env=generator.fromScene(stage,.012,.1,80);scene.environment=env.texture;return env}
 finally{generator.dispose();sky.geometry.dispose();sky.material.dispose()}
}
return {acquire,release,environment,classify,get count(){return pool.size}};
})();
