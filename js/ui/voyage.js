/* Giao diện hành trình, điều hướng và sổ khám phá V8. */
(function () {
  'use strict';
  const ui = window.PKVN_UI, A=ui.A, game=window.PKVN_GAME, scene=window.PKVN_SCENE;
  const $=id=>document.getElementById(id), state=()=>game.state, provinces=window.PKVN_PROVINCES;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
  const fmt=n=>Number(n||0).toLocaleString('vi-VN'), dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const paths={
    arrow:'M3 12h17m-7-7 7 7-7 7', back:'M21 12H4m7-7-7 7 7 7',down:'m6 9 6 6 6-6',
    tick:'m4 12 5 5L20 6', plus:'M12 4v16M4 12h16',
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
    muted:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
    full:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',save:'M4 3h12l5 5v13H3V3zM8 3v6h7V3M7 21v-8h10v8',
    book:'M12 6C8 3 5 4 2 4v15q6-1 10 1 4-2 10-1V4q-5-1-10 2v14',
    pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14.4 10a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 1 1 4.8 0Z',
    paw:'M6 10a1.7 2.4 -20 1 1-3.2 1.2A1.7 2.4 -20 1 1 6 10M12 15c3-4 9 5 5 6-2 .5-3-.6-5-.6S8 22 6 21c-3-2 2-9 6-6ZM10 6a1.7 2.5 0 1 1-3.4 0A1.7 2.5 0 1 1 10 6M17 6a1.7 2.5 0 1 1-3.4 0A1.7 2.5 0 1 1 17 6M21 11a1.7 2.4 20 1 1-3.2-.9A1.7 2.4 20 1 1 21 11',
    map:'m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15',
    quests:'M6 4h12q3 0 3 3v2h-4M6 4q-3 0-3 3v10h10q0 4 2 4t2-4V7q0-2 1-3M3 17q-1 4 4 4h8M7 9h6M7 13h4',
    cup:'M6 3h12v5q0 6-6 8-6-2-6-8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 16v4m-5 1h10',
    team:'M9 9a3 3 0 1 1 6 0 3 3 0 0 1-6 0Zm-3 11q0-5 6-5t6 5zM5 6a3 3 0 0 0 0 6M19 6a3 3 0 0 1 0 6M5 15q-3 0-3 4m17-4q3 0 3 4',
    bag:'M5 21q-2 0-2-2V10q0-6 9-6t9 6v9q0 2-2 2zM9 4q3-5 6 0M7 21v-8h10v8M9 9h6M10 13v2',
    shop:'m4 4-2 6q2 4 5 1 3 3 5 0 2 3 5 0 3 3 5-1l-2-6zM4 12v9h16v-9m-11 9v-6h6v6M8 4l-1 6m10 0-1-6',
    tent:'m9 3 11 17H4L15 3M9 20l3-6 3 6M2 20h20',
    compass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM17 7l-3 7-7 3 3-7z',
    heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    moon:'M21 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
    star:'m12 2 3 7 7 .5-5 5 1.5 7-6.5-3.6-6.5 3.6 1.5-7-5-5L9 9Z',
    flag:'M5 21V4q4-3 8 0t7 0v10q-3 3-7 0t-8 0',
    home:'M3 10 12 3l9 7M5 9v12h14V9M10 21v-7h4v7',
    prefs:'M4 6h16M4 18h16M4 12h16M8 4v4M16 10v4M11 16v4',
    close:'M6 6l12 12M18 6 6 18',seek:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    steps:'M2 20 9 6l4 7 3-5 6 12ZM9 6V1l5 2-5 2',
    wing:'M3 12c5-1 10-6 17-8-1 8-6 16-13 14M2 21l13-11',
    badge:'m6 3 6 3 6-3v5l-6 3-6-3zm11 13a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'
  };
  const icon=name=>`<svg viewBox="0 0 24 24" class="vi" aria-hidden="true"><path d="${paths[name]||paths.star}"/></svg>`;
  const orb=(action,name,title)=>`<button class="v-orb" data-a="${action}" aria-label="${title}" title="${title}">${icon(name)}</button>`;
  function cover(slot,sum) {
    const sound=window.PKVN_AUDIO?.isMuted()?'muted':'sound';
    const mote=Array.from({length:27},(_,i)=>`<i style="--x:${(i*73)%99}%;--y:${(i*23)%53}%;--d:${7+i%6}s;--l:-${(i*3.49)%13}s"></i>`).join('');
    return `<div class="cover">
      <div class="v-embers">${mote}</div>
      <div class="v-tools"><a class="v-gallery" href="./bo_suu_tap.html?game">${icon('paw')} Bộ sưu tập</a>${orb('v_sound',sound,'Âm thanh')}${orb('v_full','full','Toàn màn hình')}</div>
      <div class="v-brand"><div class="v-kicker"><svg viewBox="0 0 52 38" aria-hidden="true"><g fill="currentColor">
      <path d="M1 5Q18 6 26 23 23 7 49 1 37 7 32 18L49 15Q38 19 31 24l-2 5-3 8-4-8L8 21l12 2Z"/>
      <path d="m6 12 13 5-3-4zM35 10l-2 5 14-6zM12 29l9 1 1 3zm21 0-2 3 12-6z"/></g></svg>Long Mạch Đất Việt</div>
      <h1>Pokémon<br><strong>Việt Nam</strong></h1>
      <div class="v-meta">64 tỉnh thành <i></i> 8 chương <i></i> 1.025 loài (743 mô hình 3D)</div>
      ${sum?`<div class="v-resume">${window.renderPokemonSpriteHTML(sum.lead,62)}<div><b>${esc(sum.name)}</b><small>${esc(sum.provinceName)} · ${sum.caught} loài · ${sum.badges} ấn chương</small></div></div>`:''}
      <button class="v-launch" data-a="${sum?'t_continue':'t_setup'}">${icon('compass')} ${sum?'Tiếp tục':'Hành trình mới'} ${icon('arrow')}</button>
      <nav>${sum?`<button data-a="t_setup">${icon('plus')}Chơi mới</button>`:''}
      <button data-a="v_slots">${icon('save')} Hồ sơ ${slot}</button>
      <button data-a="v_help">${icon('book')} Cách chơi</button></nav>
      </div>
      <div class="v-version">Phiên bản 10.0</div>
      <div class="v-location">${icon('pin')} Vịnh Hạ Long</div>
    </div>`;
  }
  A.v_sound=el=>{window.PKVN_AUDIO?.unlock(); const mute=window.PKVN_AUDIO.toggleMute(); el.innerHTML=icon(mute?'muted':'sound'); el.title=mute?'Bật âm thanh':'Tắt âm thanh';};
  A.v_full=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{ui.toast('Thiết bị này chưa hỗ trợ toàn màn hình.');}};
  A.v_slots=()=>{
    const n=game.getActiveSlot(), m=ui.openModal({id:'profiles',title:'Chọn hồ sơ',size:'sm'});
    m.setBody(`<div class="v-profiles">${game.listSaveSlots().map(({slot,summary:o})=>`<button data-a="t_slot" data-s="${slot}" class="${slot===n?'is-current':''}">
      <b>0${slot}</b> ${o?window.renderPokemonSpriteHTML(o.lead,56):icon('plus')}
      <span>${o?esc(o.name):'Hồ sơ trống'}<small>${o?esc(o.provinceName)+' · '+o.caught+' loài · '+o.badges+' ấn chương':'Bắt đầu hành trình mới'}</small></span>${icon(slot===n?'tick':'arrow')}</button>`).join('')}
      ${game.saveSummary(n)?`<button class="v-del" data-a="t_wipe">Xóa hồ sơ ${n} trên bản V10</button>`:''}</div>`);
  };
  A.v_help=()=>{
    const m=ui.openModal({id:'guide',title:'Cách chơi',size:'sm',foot:true});
    const guide=[
      ['compass','Khám phá','Nhấp vào mặt đất để đi, hoặc dùng phím mũi tên và giữ Shift để chạy. Mở la bàn bằng phím L để chọn điểm đến. Nhấn E khi tới nơi.'],
      ['steps','Thám hiểm','Nhấn H tại một tỉnh để chọn lối đi qua 5 chặng. Lối đỏ cho nhiều ngọc nhất nhưng sai mất 2 tim. Nhấn J để xem thử thách trong ngày và sổ xuyên Việt.'],
      ['paw','Thu phục','Chạm vào một Pokémon hoang dã. Dùng các phím 1–4 chọn chiêu để giảm máu, sau đó mở túi bằng I và chọn bóng.'],
      ['star','Thế đánh','Trong trận, nhấn X để Thủ thế và dùng chiêu tấn công để tích lực. Nhấn C để Bứt phá, đánh mạnh hơn và chịu nhiều sát thương hơn. Nhấn Z để trở về Cân bằng. Thủ lĩnh cũng biết dùng thế đánh. Nhấn Space để lướt nhanh lượt đang diễn ra.'],
      ['badge','Chuỗi khắc hệ','Nối các đòn khắc hệ hoặc chí mạng để mỗi nhịp mạnh thêm 8%. Phá khiên Thần Thú khi chuỗi từ ×2 sẽ làm đối thủ choáng một lượt.'],
      ['paw','Chuỗi bắt','Bắt liên tiếp cùng một loài để tăng tỉ lệ Shiny, chỉ số bẩm sinh và cấp độ. Nhấn G để mở sổ tay thành tựu.'],
      ['cup','Đấu trường','Dùng B để đổi đội và Q để nhận thưởng nhiệm vụ. Thách đấu thủ lĩnh tỉnh để giành ấn chương, nhấn T để xem lịch giải.'],
      ['map','Đi xa','Nhấn M để tìm tỉnh, chọn đường bộ, tàu hỏa hoặc máy bay. Nhấn M lần nữa để quay về.'],
      ['save','Giữ hành trình','Trò chơi lưu trên trình duyệt này. Nhấn Esc để lưu bản sao hoặc chuyển máy. Nhấn N để đổi âm thanh, V để đổi giọng đọc.']
    ];
    m.setBody(`<div class="v-guide">${guide.map(([ic,h,t])=>`<section>${icon(ic)}<div><b>${h}</b><p>${t}</p></div></section>`).join('')}</div>`);
    m.setFoot('<button class="btn btn-primary" data-a="modal_close">Đã hiểu</button>');
  };
  // Dừng cảnh khi đọc bảng, tránh đi tiếp hoặc gặp đối thủ trong lúc đang chọn.
  let token=0;
  function syncPause() {
    const id=++token, title=!$('title-screen').classList.contains('hidden');
    if(title || document.hidden) {scene?.setPaused(true); return;}
    if(ui.modals.length || $('dialog-root').firstElementChild){
      requestAnimationFrame(()=>requestAnimationFrame(()=>{if(token===id)scene?.setPaused(true);}));
    } else scene?.setPaused(false);
  }
  const observer=new MutationObserver(syncPause);
  ['modal-root','dialog-root'].forEach(id=>observer.observe($(id),{childList:true}));
  observer.observe($('title-screen'),{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',syncPause);
  const kindLabel={landmark:'Danh thắng',pokecenter:'Hồi phục miễn phí',market:'Chợ',npc:'Người dân',guardian:'Thủ lĩnh',arena:'Đấu trường'};
  const kindIcon={landmark:'pin',pokecenter:'heal',market:'shop',npc:'team',guardian:'badge',arena:'cup'};
  const current=()=>window.PKVN_PROVINCE_BY_ID[state().provinceId];
  const places=()=>scene?.getInteractables?.()||[];
  const medals=s=>s.scenicAwards||{};
  function progress(s,pv){
    const list=pv.landmarks||[];
    return {n:list.filter(l=>s.visitedLandmarks[l.id]).length,total:list.length,claimed:!!medals(s)[pv.id]};
  }
  function award(s,pv) {
    const p=progress(s,pv);
    if(p.claimed||!p.total||p.n!==p.total)return false;
    const book=s.scenicAwards||(s.scenicAwards={});
    book[pv.id]=true;
    game.addItem(s,'great_ball',3);
    game.addItem(s,'super_potion',1);
    ui.toast('Đã khám phá hết '+esc(pv.name)+'! Nhận 3 Great Ball và 1 thuốc hồi phục cao.','gold');
    return true;
  }
  let goal=null;
  function go(id) {
    const l=places().find(l=>l.id===id);
    if(!l || !scene.navigateTo?.(l.x,l.z))return false;
    goal={...l,pid:state().provinceId};
    return true;
  }
  function goFirst(){
    const list=places().filter(l=>l.kind==='landmark');
    const to=list.find(l=>!state().visitedLandmarks[l.id])||list[0], near=scene.getNearest?.();
    // Đã đứng cạnh danh thắng thì chạm thẻ mục tiêu là khám phá ngay.
    if(to&&near&&near.id===to.id){scene.interact();return;}
    if(!go(to?.id)) atlas();
  }
  function atlas(){
    if(ui.mode!=='OVERWORLD'||ui.modals.length||$('dialog-root').firstElementChild)return;
    const s=state(),pv=current(),pos=scene.getPlayerPos(),ls=places();
    const p=progress(s,pv), found=Object.keys(medals(s)).length;
    const panel=ui.openModal({id:'atlas',size:'md',title:'La bàn · '+esc(pv.name)});
    const loc=l=>ls.find(it=>it.id===l.landmarkId)?.name;
    const rows=l=>`<button class="v-spot" data-a="v_go" data-id="${esc(l.id)}">
      ${icon(kindIcon[l.kind])}<span>${esc(l.name)}<small>${l.kind==='landmark'?(s.visitedLandmarks[l.id]?'Đã ghé thăm':'Chưa khám phá'):l.kind==='npc'&&loc(l)?esc(loc(l)):kindLabel[l.kind]}</small></span>
      ${l.kind==='landmark'&&s.visitedLandmarks[l.id]?icon('tick'):icon('arrow')}</button>`;
    const migrant=game.getDailyOutbreaks(s).find(o=>o.provinceId===pv.id);
    const groups=[ls.filter(l=>l.kind==='landmark'),ls.filter(l=>l.kind!=='landmark')];
    panel.setBody(`<section class="v-survey"><div><b>${p.n} / ${p.total} danh thắng</b><small>${p.claimed?'Đã nhận quà khám phá · Hoàn thành '+found+'/64 tỉnh':'Ghé đủ các điểm để nhận 3 Great Ball và 1 thuốc hồi phục cao.'}</small></div>
      ${p.n===p.total&&!p.claimed?'<button class="btn btn-primary" data-a="v_claim">Nhận quà</button>':icon(p.claimed?'badge':'compass')}</section>
      <p class="v-note">Chọn điểm đến để tự đi. Khi đến gần, nhấn E hoặc chạm vào tên điểm đến.</p>
      <div class="v-legend"><span>◆ Danh thắng</span><span>✚ Hồi phục</span><span>● Hoang dã</span><span>● Dịch vụ</span>${migrant?`<span style="color:#79efff">◎ Đàn di cư · ${esc(migrant.speciesName)}</span>`:''}</div>
      ${groups.map(g=>`<div class="v-spot-grid">${g.sort((a,b)=>dist(a,pos)-dist(b,pos)).map(rows).join('')}</div>`).join('')}`);
  }
  A.v_atlas=atlas;
  A.v_claim=()=>{if(award(state(),current())){ui.topModal().close();ui.act.afterStateChange();}};
  A.v_go=el=>{
    if(go(el.dataset.id))ui.topModal().close();
    else ui.toast('Chưa tìm được lối đi. Hãy thử lại từ đường chính.');
  };
  A.v_interact=()=>scene.interact();
  A.v_trail=()=>{if(ui.mode==='OVERWORLD'&&!ui.modals.length&&!$('dialog-root').firstElementChild)window.PKVN_TRAILS.open();};
  A.v_find=()=>{
    const s=state(),pv=current(),m=ui.openModal({id:'searchmap',size:'md',title:'Đi tới tỉnh thành'});
    const outbreaks=game.getDailyOutbreaks(s),story=game.getStoryProgress(s);
    m.setBody(`<div class="v-filter"><input class="input" id="v-find" placeholder="Tên tỉnh thành hoặc thủ phủ" aria-label="Tìm tỉnh thành">
      <select class="input" id="v-scope" aria-label="Lọc địa điểm"><option value="">Tất cả</option><option value="new">Chưa ghé thăm</option><option value="migrate">Có đàn di cư</option>
      <option value="story">Long Mạch</option><option value="tour">Đang mở giải</option></select></div>
      <div class="v-spot-grid" id="v-list"></div>`);
    const list=provinces.map(p=>{
      const ob=outbreaks.find(o=>o.provinceId===p.id),cur=p.id===pv.id;
      return {p,ob,cur,km:cur?0:Math.round(game.haversine(pv,p)),here:!!s.visited[p.id],story:story.currentStoryProvinceId===p.id||story.activeSyndicateProvinceIds?.includes(p.id),tour:window.PKVN_TOURNAMENTS?.getProvinceOpenStatus(p.id,s.clock)?.hasOpenToday};
    }).sort((a,b)=>a.km-b.km);
    function filter(){
      const q=norm($('v-find').value),f=$('v-scope').value;
      $('v-list').innerHTML=list.filter(l=>norm(l.p.name+' '+l.p.capital+' '+l.p.regionName).includes(q) &&
        (!f || (f==='new'&&!l.here)||(f==='migrate'&&l.ob)||(f==='story'&&l.story)||(f==='tour'&&l.tour)))
      .map(({p,ob,cur,km,here,story,tour})=>`<button class="v-spot" data-a="v_travel" data-id="${p.id}">
        ${icon(cur?'pin':story?'flag':ob?'paw':tour?'cup':here?'tick':'compass')}
        <span>${esc(p.name)}<small>${cur?'Đang ở đây':fmt(km)+' km'} · ${esc(ob?.speciesName||p.regionName)}</small></span>${icon('arrow')}</button>`).join('')||'<p class="dim">Không tìm được địa điểm phù hợp.</p>';
    }
    filter(); $('v-find').oninput=$('v-scope').onchange=filter; $('v-find').focus();
  };
  A.v_travel=el=>{ui.topModal().close();ui.openTravel(el.dataset.id);};
  function toolbar(s,qdone){
    const map=ui.mode==='MAP';
    const rows=[
      [map?'home':'map',map?'Thực địa':'Bản đồ','M','tb_map',map],
      ['book','Pokédex','P','open_dex'],['quests','Nhiệm vụ','Q','open_quests',false,qdone],
      ['team','Đội hình','B','open_team'],['bag','Túi đồ','I','open_bag'],
      ['shop','Cửa hàng','O','open_shop_btn'],['cup','Giải đấu','T','open_tour',false,s.activeTournament],
      ['prefs','Cài đặt','Esc','open_settings']
    ];
    if(!map){
      const trip=window.PKVN_TRAILS?.summary();
      rows.splice(1,0,['steps',trip?.active?trip.text:'Thám hiểm','H','v_trail',true]);
    }
    else rows.splice(1,0,['seek','Tìm tỉnh','','v_find']);
    $('toolbar').innerHTML=rows.map(([ic,name,k,a,on,flag])=>`<button class="tool-btn${on?' on':''}${flag?' alert':''}" data-a="${a}" title="${name} ${k}" aria-label="${name}">${icon(ic)}<span>${name}</span><kbd>${k}</kbd></button>`).join('');
  }
  function hud(s,pv,wx){
    const map=ui.mode==='MAP',prog=progress(s,pv),story=game.getStoryProgress(s),money=fmt(s.money),clock=s.clock;
    if(map||goal?.pid!==pv.id)goal=null;
    $('hud').dataset.mode=ui.mode;
    const sp=story.currentStoryProvinceId,ob=game.getDailyOutbreaks(s),local=ob.find(o=>o.provinceId===pv.id)||ob[0];
    const target=s.targetProvinceId,open=game.canOpenApexSanctum(s,pv.id).ok;
    const extras=`<div class="v-extras">
      ${!map&&local?.provinceId===pv.id?`<button class="v-migration" data-a="v_atlas" title="Đàn di cư trong tỉnh">${icon('paw')}${esc(local.speciesName)}</button>`:''}
      ${!map&&s.chain?.n>1?`<button data-a="open_goals" title="Chuỗi bắt cùng loài">${icon('paw')}Chuỗi ×${s.chain.n}</button>`:''}
      ${s.activeTournament?`<button data-a="hud_tour">${icon('cup')}Tiếp tục giải</button>`:''}
      ${target?`<button data-a="open_travel" data-id="${esc(target)}">${icon('flag')}${esc(window.PKVN_PROVINCE_BY_ID[target]?.name)}</button>`:''}
      ${open?`<button data-a="hud_sanctum">${icon('star')}Bí cảnh</button>`:''}
      </div>`;
    $('hud-tl').innerHTML=`<div class="v-place">${icon(clock.slot===3?'moon':'sun')}<span><b>${esc(pv.name)}</b>
      <small title="${esc(game.clockText(s))}">${game.SLOTS[clock.slot]} · Ngày ${clock.day} · Mùa ${game.SEASONS[clock.season]}${wx?' · '+esc(wx.replace(/^[^\p{L}]+/u,'')):''}</small></span></div>
      <div class="v-quick">${map?`<button data-a="v_find">${icon('seek')}Tìm trong 64 tỉnh</button>`:`<button data-a="hud_rest" title="Hồi 25% máu cho đội">${icon('moon')}Nghỉ</button><button data-a="hud_quickheal" title="Trả phí để hồi phục cả đội">${icon('heal')}Hồi phục</button>`}</div>`;
    $('hud-tr').innerHTML=`<div class="v-resources"><span>₫ ${money}</span>
      <button title="${esc(game.titleOf(s.rating))}" data-a="open_tour">${icon('star')}${fmt(s.rating)}</button>
      <button title="Số loài đã bắt" data-a="open_dex">${icon('book')}${s.caughtCount}</button>
      <button title="Ấn chương đã có" data-a="open_quests">${icon('badge')}${s.badges.length}</button></div>
      ${map?'':`<button class="v-radar" data-a="v_atlas" title="Chọn điểm đến trong tỉnh (L)" aria-label="La bàn">
        <canvas id="radar" width="320" height="320"></canvas><span>La bàn <kbd>L</kbd></span></button>
        <button class="v-prog" data-a="v_atlas">${icon('pin')}${prog.n}/${prog.total} danh thắng</button>${window.PKVN_GOALS?.chip(s)||''}`}
      ${extras}
      ${map?`<div class="v-news">${sp?`<button data-a="open_story">${icon('flag')} Long Mạch · ${esc(window.PKVN_PROVINCE_BY_ID[sp]?.name)}</button>`:''}
        ${local?`<button data-a="open_travel" data-id="${local.provinceId}">${icon('paw')}${esc(local.speciesName)} · ${esc(local.provinceName)}</button>`:''}</div>`:''}`;
    if(!map)updateRadar();
  }
  function updateRadar(){
    const canvas=$('radar');
    if(!canvas||!state()||ui.mode!=='OVERWORLD'||document.hidden||ui.modals.length||!scene?.getPlayerPos)return;
    const ctx=canvas.getContext('2d'),pl=scene.getPlayerPos(),s=state(),items=places();
    const xy=({x,z})=>[160+x*4.85,160+z*4.85];
    function ring(x,y,r,c,b,w=2){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(c){ctx.fillStyle=c;ctx.fill();}if(b){ctx.lineWidth=w;ctx.strokeStyle=b;ctx.stroke();}
    }
    ctx.clearRect(0,0,320,320);
    ring(160,160,157,'#0b2c36ed','#edcf8a',4);
    for(let r=50;r<=150;r+=50)ring(160,160,r,null,'#518b8c66');
    ctx.strokeStyle='#75beb64a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(14,160);ctx.lineTo(306,160);ctx.moveTo(160,36);ctx.lineTo(160,295);ctx.stroke();
    for(let n=0;n<32;n++){const a=n*Math.PI/16;ring(160+143*Math.sin(a),160+143*Math.cos(a),n%4?1.6:3,'#b0dec7');}
    ctx.font='bold 22px Segoe UI';ctx.fillStyle='#ffe5a8';ctx.textAlign='center';ctx.fillText('B',160,35);
    const [x,y]=xy(pl);
    const navigating=scene.isNavigating?.();
    if(goal&&!navigating)goal=null;
    for(const it of items) {
      const [u,v]=xy(it);
      if(goal&&goal.id===it.id){
        ctx.strokeStyle='#ffd06e';ctx.lineWidth=3;ctx.setLineDash([6,6]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();ctx.setLineDash([]);ring(u,v,18,null,'#ffda81');
      }
      if(it.kind==='landmark'){
        const seen=s.visitedLandmarks[it.id];
        ctx.save();ctx.translate(u,v);ctx.rotate(Math.PI/4);ctx.fillStyle=seen?'#59cfb3':'#ffcf6e';ctx.fillRect(-8,-8,16,16);ctx.restore();
      }else if(it.kind==='pokecenter'){ctx.fillStyle='#ff888a';ctx.fillRect(u-4,v-11,8,22);ctx.fillRect(u-11,v-4,22,8);}
      else if(it.kind!=='npc')ring(u,v,6,'#adc8fa');
    }
    (scene.getWildMons?.()||[]).forEach(m=>{let [u,v]=xy(m);if(m.migration)ring(u,v,11,'#095057','#72f9ff',3);ring(u,v,m.shiny?6:3.8,m.shiny?'#ff98ed':'#a8e8a6');});
    ring(x,y,18,'#33f0d339');ring(x,y,9,'#63f9d9','#effffb',4);
    const near=scene.getNearest?.();
    const hint=$('hint-bar');
    let h='';
    if(navigating&&goal)h=`${icon('compass')} Đang tới ${esc(goal.name)}`;
    else if(near)h=`<button data-a="v_interact"><kbd>E</kbd>${esc(near.name)}</button>`;
    else h=`<span><kbd>W A S D</kbd> Di chuyển</span> <span><kbd>Shift</kbd> Chạy</span> <span><kbd>E</kbd> Tương tác</span>`;
    if(hint.dataset.value!==h){hint.dataset.value=h;hint.innerHTML=h;hint.classList.toggle('contextual',!!near||!!(navigating&&goal));}
  }
  setInterval(updateRadar,180);
  const presets={ultra:'Ultra',high:'Cao',auto:'Cân bằng',eco:'Tiết kiệm'};
  function quality(){
    try { const q=localStorage.getItem('pkvn_quality_v10')||localStorage.getItem('pkvn_quality_v9'); if(Object.hasOwn(presets,q))return q; } catch{}
    return navigator.hardwareConcurrency>=8?'ultra':'auto';
  }
  function displayOptions(){
    const q=quality();
    let flat=false;try{flat=localStorage.getItem('pkvn_battle_art_v10')==='flat'}catch{}
    return `<div class="setting-row v-quality"><div class="lbl"><b>Đồ họa</b><small>Chọn Tiết kiệm nếu cảnh di chuyển chưa mượt.</small></div>
      <select aria-label="Đồ họa" class="input" data-i="v_quality">${Object.entries(presets).map(([id,name])=>`<option value="${id}" ${q===id?'selected':''}>${name}</option>`).join('')}</select></div>
    <div class="setting-row v-quality"><div class="lbl"><b>Nhân vật trên sân</b><small>Giữ nguyên ánh sáng và cảnh quan ở mức đã chọn.</small></div>
    <select aria-label="Nhân vật trên sân" class="input" data-i="art9"><option value="live">Ưu tiên 3D</option><option value="flat" ${flat?'selected':''}>2.5D nổi</option></select></div>`;
  }
  ui.I.art9=el=>window.changeBattleArt9(el.value);
  ui.I.v_quality=el=>{
    scene.setQuality?.(el.value);
    try { localStorage.setItem('pkvn_quality_v10',el.value); }catch{}
  };
  window.Voyage={icon,cover,hud,toolbar,atlas,goFirst,go,award,quality,displayOptions};
})();