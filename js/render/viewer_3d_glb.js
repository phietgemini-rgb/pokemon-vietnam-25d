/* Trình trưng bày V10.0 dùng chung cho Bộ sưu tập và Pokédex. */
(function (global) {
  'use strict';
  const themes = ['Sáng Studio', 'Tối Trưng bày', 'Đấu trường'];
  const icons = {
    rotate: 'M3 11a9 9 0 1 1 2.6 7.4M3 4v7h7',
    scene: 'M3 4h18v16H3zM3 17l6-7 4 5 3-3 5 5M16 8h.1',
    act: 'M13 2 4 14h7l-1 8 10-13h-7z',
    pulse: 'M2 12h5l3-8 4 16 3-8h5',
    reset: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0'
  };
  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
      return !!gl;
    } catch (_) { return false; }
  }
  function ensureStyles() {
    if (document.getElementById('pkvn-studio-style')) return;
    const css = document.createElement('style');
    css.id = 'pkvn-studio-style';
    css.textContent = `
      .pk-stage.is-3d .pk-podium::before,.pk-stage.is-3d .pk-podium::after,
      .pk-stage.is-3d::before,#art.showcase9::before,#art.showcase9::after{display:none}
      .pk-stage.is-3d{padding:14px 0 10px;gap:8px}
      [data-studio9="0"]{background:radial-gradient(ellipse at 50% 40%,#ffffff 8%,#f6faf9 46%,#dbe8ea 100%)}
      [data-studio9="1"]{background:radial-gradient(ellipse at 50% 47%,#38576a,#112535 65%,#091622)}
      [data-studio9="2"]{background:linear-gradient(#09273991,#18415018 47%,#0a253de6 90%),url('assets/vinh.jpg') center center/cover}
      section:is([data-studio9="1"],[data-studio9="2"]) :is(h1,#idx,#idx a,#ref,#number,#data){color:#f3faf9!important;text-shadow:0 1px 4px #102b39a6}
      .glb3d-loading,.glb3d-msg{z-index:3}
      [data-studio9="0"] .glb3d-loading,[data-studio9="0"] .glb3d-msg{color:#244c56!important}
      .studio9-tools{display:flex;align-items:center;justify-content:center;max-width:100%;gap:4px;padding:4px;border-radius:30px;border:1px solid #a6c2c755;background:#ffffffe0;box-shadow:0 6px 20px #09283412;backdrop-filter:blur(13px)}
      .studio9-tools button{display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;color:#264854;background:transparent;border:0;padding:0 10px;font:600 12px/1.2 "Segoe UI",sans-serif;border-radius:24px;min-height:34px;min-width:34px;cursor:pointer}
      .studio9-tools button:hover{background:#dcebe9}
      .studio9-tools button[aria-pressed="true"]{background:#126b62;color:white}
      .studio9-tools svg{width:16px;height:16px;flex:none}
      .pk-stage .studio9-tools button:not(.theme9) span{display:none}
      .pk-stage .studio9-tools button{padding:0 6px}
      @media(max-width:750px){
        .studio9-tools button:not(.theme9) span{display:none}
        .studio9-tools button{padding:0 7px}
      }
      @media(max-width:310px),(max-height:450px){.studio9-tools .theme9 span{display:none}}
    `;
    document.head.appendChild(css);
  }

  function mount(container, speciesId, opts = {}) {
    const T = global.THREE, kit = global.PBR9;
    const noop = () => {};
    function error(message, err) {
      if (container) container.innerHTML = '<div class="glb3d-msg">' + message + '</div>';
      opts.onError?.(err || new Error(message));
      return {destroy:noop, resetView:noop, toggleAutoSpin:noop, setShiny:noop, setSpecies:noop};
    }
    if (!container || !T || !kit || !global.PKVN_MODELS_3D?.has(speciesId))
      return error('Chưa có mô hình 3D cho loài này.');
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' });
    } catch (err) { return error('Cần bật WebGL để xem mô hình 3D.', err); }
    ensureStyles();
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(31, 1, 0.02, 100);
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0,0);
    canvas.className = 'glb3d-canvas';
    canvas.setAttribute('aria-label','Kéo để xoay mô hình, cuộn để phóng to, nhấp đúp để đặt lại.');
    canvas.title = 'Kéo để xoay · Cuộn để phóng to';
    canvas.style.touchAction = 'none';
    const status = document.createElement('div');
    status.className = 'glb3d-loading';
    container.replaceChildren(canvas, status);
    const stage = container.closest('.pk-stage,section') || container;
    const art = container.parentElement;
    art.classList.add('showcase9');
    let environment;
    try { environment = kit.environment(renderer,scene,'day','studio'); }
    catch (_) { scene.environment = null; }

    const hemi = new T.HemisphereLight(0xf4faff, 0xb2abb1, 0.34);
    const key = new T.DirectionalLight(0xfff7ed, 0.82);
    const rim = new T.DirectionalLight(0xe2f6ff, 0.86);
    const fill = new T.DirectionalLight(0xd6ebff, 0.33);
    key.position.set(3,5,3.5);
    rim.position.set(-1.5,2,-4);
    fill.position.set(-3,1,3);
    key.castShadow = true;
    key.shadow.mapSize.set(1024,1024);
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.002;
    Object.assign(key.shadow.camera, {left:-1.1,right:1.1,top:1.3,bottom:-1.1,near:3,far:12});
    key.shadow.camera.updateProjectionMatrix();
    scene.add(hemi,key,rim,fill);
    const display = new T.Group(), pivot = new T.Group();
    scene.add(display,pivot);
    function base(geo, mat, y, rotate) {
      const mesh = new T.Mesh(geo,mat);
      mesh.position.y = y;
      if (rotate) mesh.rotation.x = -Math.PI/2;
      display.add(mesh);
      return mesh;
    }
    const glass = new T.MeshStandardMaterial({color:0xc2dddF,roughness:.38,metalness:.09,transparent:true,opacity:.67});
    const trim = new T.MeshStandardMaterial({color:0xf5ffff,roughness:.21,metalness:.36});
    base(new T.CylinderGeometry(1,.994,.076,96),glass,-.042);
    base(new T.TorusGeometry(.988,.012,10,96),trim,-.013,true);
    base(new T.TorusGeometry(.965,.009,10,96),trim,-.078,true);
    const shadow = base(new T.CircleGeometry(.99,96),new T.ShadowMaterial({color:0x193343,opacity:.34,depthWrite:false}),-.001,true);
    shadow.receiveShadow = true;
    shadow.renderOrder = 2;
    const contact = base(new T.PlaneGeometry(1.7,1.7),new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){vec2 p=v-.5;gl_FragColor=vec4(.03,.12,.17,.32*exp(-23.*dot(p,p)));}'
    }),-.0005,true);
    contact.renderOrder = 3;
    let destroyed=false, model=null, theme=0, spin=opts.autoSpin !== false, breathing=true;
    let yaw=.52, pitch=.19, zoom=1, height=1, width=1, radius=.45, distance=3, pointer=null;
    let lastX=0,lastY=0,frame=0,clock=performance.now(),time=0,request=0,loadedId=null;
    let selectedId=speciesId, shiny=!!opts.shiny;
    const tools = document.createElement('div');
    tools.className='studio9-tools';
    tools.setAttribute('role','group');
    tools.setAttribute('aria-label','Điều khiển mô hình');
    function button(icon,label,handler) {
      const b=document.createElement('button');
      b.type='button';
      b.title=label;
      b.setAttribute('aria-label',label);
      b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[icon]+'"/></svg><span>'+label+'</span>';
      b.onclick=handler;
      tools.append(b);
      return b;
    }
    function setSpin(on) {
      spin=on;
      spinBtn.setAttribute('aria-pressed',String(on));
      return spin;
    }
    function resetView() {
      yaw=.52; pitch=.19; zoom=1;
      updateCamera();
    }
    function setTheme(i) {
      theme=i;
      stage.dataset.studio9=i;
      themeBtn.querySelector('span').textContent=themes[i];
      themeBtn.title='Đổi nền · '+themes[i]+' → '+themes[(i+1)%3];
      themeBtn.setAttribute('aria-label',themeBtn.title);
      rim.color.set([0xe2f6ff,0x8fcaff,0xffeca8][i]);
      rim.intensity=[.86,1.3,1.02][i];
      glass.color.set([0xc2dddf,0x446688,0xd6bd86][i]);
      trim.color.set([0xf5ffff,0x69edff,0xffdc93][i]);
      renderer.toneMappingExposure=[.78,.72,.75][i];
    }
    const spinBtn=button('rotate','Tự xoay',()=>setSpin(!spin));
    const themeBtn=button('scene','Đổi nền',()=>setTheme((theme+1)%3));
    themeBtn.className='theme9';
    const breathBtn=button('pulse','Nhịp thở 3D',()=>{
      breathing=!breathing;
      breathBtn.setAttribute('aria-pressed',String(breathing));
    });
    breathBtn.setAttribute('aria-pressed','true');
    // Xem lần lượt các động tác của mô hình: ra sân, lao đòn, tung chiêu, trúng đòn, ăn mừng.
    const moves=['entry','windup','cast','hurt','victory','resonance'];
    let turn=0, sun=new T.Vector3();
    function playNext(){ model?.userData.motion?.play(moves[turn++%moves.length]); }
    button('act','Động tác',playNext);
    button('reset','Đặt lại góc nhìn',resetView);
    setSpin(spin);
    setTheme(stage.classList.contains('pk-stage')?1:0);
    const flip=stage.querySelector('#flip');
    if (flip) flip.before(tools); else stage.append(tools);

    function updateCamera() {
      const target=height*.45;
      const d=distance*zoom, cp=Math.cos(pitch);
      camera.position.set(Math.sin(yaw)*cp*d,target+Math.sin(pitch)*d,Math.cos(yaw)*cp*d);
      camera.lookAt(0,target,0);
    }
    function fit() {
      distance=Math.max(height*2.32+width*.46, 4.28*Math.max(width*.5,radius)/camera.aspect, radius*.92+(height*.45+.08+radius*.19)/.258);
      updateCamera();
    }
    function resize() {
      if(destroyed) return;
      const w=Math.max(1,container.clientWidth), h=Math.max(1,container.clientHeight);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
      fit();
    }
    const observer=new ResizeObserver(resize);
    observer.observe(container);
    resize();
    canvas.onpointerdown=e=>{
      if(pointer!==null)return;
      e.stopPropagation();
      pointer=e.pointerId;
      setSpin(false);
      lastX=e.clientX;lastY=e.clientY;
      canvas.setPointerCapture(pointer);
    };
    canvas.onpointermove=e=>{
      if(pointer!==e.pointerId)return;
      e.stopPropagation();
      yaw-=(e.clientX-lastX)*.011;
      pitch=Math.max(-.85,Math.min(1.05,pitch+(e.clientY-lastY)*.008));
      lastX=e.clientX;lastY=e.clientY;
      updateCamera();
    };
    canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
      if(e.pointerId===pointer)pointer=null;
    };
    canvas.onwheel=e=>{
      e.preventDefault(); e.stopPropagation();
      zoom=Math.max(.46,Math.min(2.25,zoom*(e.deltaY>0?1.09:.92)));
      updateCamera();
    };
    canvas.ondblclick=resetView;
    function pose(dt) {
      const m=model?.userData.motion;
      if(!m)return;
      const q=m.step(dt), t=breathing ? .007*Math.sin(time*2.32):0;
      pivot.scale.set((1-t*.36)*q.grow,(1+t)*q.grow,(1-t*.36)*q.grow);
      pivot.position.set(0,q.hop*height,q.fwd*.22);
      camera.updateMatrixWorld();
      m.u.sunView.value.copy(sun.copy(key.position).normalize().transformDirection(camera.matrixWorldInverse));
      m.bind(model);
    }
    function animate(now) {
      if(destroyed)return;
      frame=requestAnimationFrame(animate);
      const dt=Math.min(.05,(now-clock)/1000);
      clock=now;
      if(!model || document.hidden)return;
      if(spin && pointer===null){yaw+=dt*.34;updateCamera();}
      time+=dt;
      pose(dt);
      renderer.render(scene,camera);
    }
    frame=requestAnimationFrame(animate);
    function unload() {
      if(!model)return;
      pivot.remove(model);
      kit.release(model);
      model=null;loadedId=null;
    }
    async function setSpecies(id,isShiny=false) {
      const n=++request;
      selectedId=id;shiny=!!isShiny;
      status.textContent='Đang tải 3D…';
      status.hidden=false;
      status.style.display='grid';
      let root;
      try {
        root=await kit.acquire(id,shiny);
        if(destroyed||request!==n){if(root)kit.release(root);return;}
        root.updateMatrixWorld(true);
        const bounds=new T.Box3();
        root.traverseVisible(node=>{
          if(!node.isMesh)return;
          if(!node.geometry.boundingBox)node.geometry.computeBoundingBox();
          bounds.union(node.geometry.boundingBox.clone().applyMatrix4(node.matrixWorld));
        });
        if(bounds.isEmpty())throw Error('Mô hình trống');
        const size=bounds.getSize(new T.Vector3());
        const scale=1/Math.max(size.x,size.y,size.z,.001);
        height=size.y*scale;
        width=Math.max(size.x,size.z)*scale;
        radius=Math.max(.36,width*.52);
        display.scale.set(radius,1,radius);
        unload();
        model=root;
        model.scale.multiplyScalar(scale);
        model.position.multiplyScalar(scale);
        pivot.add(model);
        fit();
        model.userData.motion?.play('entry');
        pose(0);
        renderer.render(scene,camera);
        loadedId=id;
        status.hidden=true;
        status.style.display='none';
        opts.onReady?.({size:size.multiplyScalar(scale),dist:distance});
      } catch(err) {
        if(destroyed || n!==request)return;
        if(root && model!==root)kit.release(root);
        unload();
        renderer.clear();
        status.textContent='Không tải được mô hình 3D.';
        opts.onError?.(err);
      }
    }
    setSpecies(speciesId,shiny);
    return {
      renderer,get loadedId(){return loadedId;},
      setSpecies,resetView,
      setShiny:on=>setSpecies(selectedId,on),
      toggleAutoSpin:()=>setSpin(!spin),
      setCamera(newYaw=yaw,newPitch=pitch,newZoom=zoom) {
        yaw=newYaw; pitch=Math.max(-.85,Math.min(1.05,newPitch)); zoom=Math.max(.46,Math.min(2.25,newZoom));
        setSpin(false);updateCamera();model?.userData.motion?.clear();pose(0);renderer.render(scene,camera);
      },
      play:name=>model?.userData.motion?.play(name),
      destroy() {
        if(destroyed)return;
        destroyed=true;
        cancelAnimationFrame(frame);
        observer.disconnect();
        unload();
        display.children.forEach(m=>m.geometry.dispose());
        new Set(display.children.map(m=>m.material)).forEach(m=>m.dispose());
        key.shadow.map?.dispose();
        environment?.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        delete stage.dataset.studio9;
        art.classList.remove('showcase9');
        tools.remove();
        container.replaceChildren();
      }
    };
  }
  global.PKVN_GLB_VIEWER={mount,hasWebGL};
})(window);
