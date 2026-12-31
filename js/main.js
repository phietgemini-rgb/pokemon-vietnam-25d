/* ==========================================================================
   main.js — Bộ điều phối trung tâm Pokémon Việt Nam 2.5D V2.0
   (State 5 Hồ sơ • Cảnh HD-2D & Follower • Chiến đấu V2 Đặc tính/Thời tiết/Linh Khí
    • Bí Cảnh Thần Thú 2 Pha • Giải đấu & Tháp Đại Việt • 8 Chương Long Mạch • QA V2)
   ========================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;
  var G = function () { return global.PKVN_GAME; };
  var S = function () { return global.PKVN_GAME && global.PKVN_GAME.state; };
  var UI = function () { return global.PKVN_UI; };
  var BAT = function () { return global.PKVN_BATTLE; };
  var TOUR = function () { return global.PKVN_TOURNAMENTS; };
  var SCENE = function () { return global.PKVN_SCENE; };
  var AUD = function () { return global.PKVN_AUDIO; };
  var VOX = function () { return global.PKVN_VOICE; };
  function $id(id) { return doc.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n || 0).toLocaleString('vi-VN'); }
  function SP(id) { return (global.PKVN_POKEMON_BY_ID || {})[id] || null; }
  function PV(id) { return (global.PKVN_PROVINCE_BY_ID || {})[id] || null; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function safe(fn, label) { try { return fn(); } catch (e) { if (global.console) console.error('[PKVN ' + (label || '') + ']', e); return undefined; } }
  function sceneCall(name) {
    var sc = SCENE(); if (!sc || typeof sc[name] !== 'function') return undefined;
    try { return sc[name].apply(sc, Array.prototype.slice.call(arguments, 1)); } catch (e) { if (global.console) console.error('[PKVN_SCENE.' + name + ']', e); return undefined; }
  }
  function audio(name) {
    var a = AUD(); if (!a || typeof a[name] !== 'function') return undefined;
    try { return a[name].apply(a, Array.prototype.slice.call(arguments, 1)); } catch (e) { return undefined; }
  }
  function voice(cueId, ctx) {
    var v = VOX(); if (!v || typeof v.speak !== 'function') return null;
    try { return v.speak(cueId, ctx || {}); } catch (e) { return null; }
  }
  function toast(m, k) { UI().toast(m, k); }

  var QS = (function () {
    var o = {};
    try {
      (global.location.search || '').replace(/^\?/, '').split('&').forEach(function (p) {
        if (!p) return;
        var kv = p.split('=');
        o[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
      });
    } catch (e) { /* bỏ qua */ }
    return o;
  })();
  var QA_ENABLED = QS.qa === '1' || QS.qa === 'true' || QS.qa === 'master';

  var M = {
    sceneReady: false,
    battle: null,
    lastPos: null,
    encounterLockUntil: 0,
    started: false,
    autosaveTimer: null,
    mode: 'MAP',
    preBattleMode: 'OVERWORLD',
    tourNm: null,
    towerNm: null
  };

  /* ======================================================================
     CHUYỂN CẢNH: THỰC ĐỊA HD-2D  <->  BẢN ĐỒ CHIẾN LƯỢC CHỮ S V2.0
     ====================================================================== */
  function tournamentProvinceIds() {
    var s = S(), T = TOUR(), out = [];
    if (!s || !T || !T.getOpenTournaments) return out;
    var list = safe(function () { return T.getOpenTournaments(s.clock); }, 'open') || [];
    list.forEach(function (t) { if (out.indexOf(t.provinceId) < 0) out.push(t.provinceId); });
    return out;
  }
  function worldProvinceId() {
    var s = S(), T = TOUR(), wi = s && T && T.getWorldChampionshipInfo ? safe(function () { return T.getWorldChampionshipInfo(s.clock); }) : null;
    return wi && wi.isOpenToday ? wi.hostProvinceId : null;
  }
  function computeMapHighlights(s) {
    if (!s) return { outbreakProvinceIds: [], syndicateProvinceIds: [], storyProvinceId: 'P01' };
    var g = G();
    var outbreaks = (g.getDailyOutbreaks ? g.getDailyOutbreaks(s) : []).map(function (o) { return o.provinceId; });
    var spg = g.getStoryProgress ? g.getStoryProgress(s) : { activeSyndicateProvinceIds: [], currentStoryProvinceId: 'P01' };
    return {
      outbreakProvinceIds: outbreaks,
      syndicateProvinceIds: spg.activeSyndicateProvinceIds || [],
      storyProvinceId: spg.currentStoryProvinceId || 'P01'
    };
  }
  function questMarkers() {
    var s = S(), g = G(), pv = s ? PV(s.provinceId) : null, out = {};
    if (!pv) return out;
    var qs = g.questsOf(s.provinceId);
    (pv.landmarks || []).forEach(function (lm) {
      var st = 'none';
      qs.forEach(function (q) {
        var match = (q.target && q.target.landmarkId === lm.id) || q.landmarkName === lm.name;
        if (!match) return;
        var pr = g.questProgress(s, q);
        if (pr.claimed) return;
        if (pr.done) st = 'complete';
        else if (st !== 'complete') st = pr.cur > 0 ? 'active' : (st === 'active' ? 'active' : 'available');
      });
      out[lm.id] = st;
    });
    return out;
  }
  function weatherFor(s) {
    var slot = s.clock.slot, season = s.clock.season;
    var bw = G().getProvinceBattleWeather ? G().getProvinceBattleWeather(s, s.provinceId) : 'clear';
    if (bw === 'rain') return 'rain';
    if (bw === 'snow') return 'snow';
    if (bw === 'sandstorm') return 'sand';
    if (slot === 3) return 'stars';
    if (season === 0) return 'petals';
    if (season === 3) return 'mist';
    return 'clear';
  }
  function musicForExplore(s) { return s.clock.slot === 3 ? 'night' : 'explore'; }
  function playExploreMusic(s) {
    var pv = s ? PV(s.provinceId) : null;
    audio('playMusic', musicForExplore(s), pv && pv.regionId ? { regionId: pv.regionId } : undefined);
  }
  function syncFollower(s) {
    s = s || S();
    if (!s || !s.party || !s.party[0]) return;
    var lead = s.party[0];
    sceneCall('setFollower', lead.speciesId, !!lead.isShiny);
  }

  function localWild(s) {
    var pid = s.provinceId;
    var outbreak = G().getDailyOutbreaks(s).find(function(o){ return o.provinceId === pid; });
    return {
      migration: outbreak && outbreak.speciesId,
      period: G().totalDays(s) * 4 + s.clock.slot + '/' + (s.stats.battles || 0),
      lure: G().weatherLure(s, pid),
      chain: s.chain && s.chain.n ? { id: s.chain.id, n: s.chain.n } : null,
      grass: function () { return G().rollWild(s, pid, { shinyRate: 0.02 }); }
    };
  }
  function enterOverworld(opts) {
    opts = opts || {};
    var s = S(); if (!s) return;
    UI().closeDialog();
    M.mode = 'OVERWORLD';
    if (!s.positions || typeof s.positions !== 'object' || Array.isArray(s.positions)) s.positions = {};
    refreshJourney();
    var lead = s.party && s.party[0];
    var payload = {
      provinceId: s.provinceId,
      timeOfDay: s.clock.slot,
      weather: weatherFor(s),
      tournamentOpen: tournamentProvinceIds().indexOf(s.provinceId) >= 0,
      questMarkers: questMarkers(),
      playerPos: opts.playerPos || undefined,
      positions: s.positions,
      localWild: localWild(s),
      followerSpeciesId: lead ? lead.speciesId : 25,
      followerShiny: !!(lead && lead.isShiny)
    };
    sceneCall('setMode', 'PROVINCE_OVERWORLD_25D', payload);
    sceneCall('setTimeOfDay', s.clock.slot);
    syncFollower(s);
    sceneCall('resume');
    audio('setTimeOfDay', s.clock.slot);
    playExploreMusic(s);
    UI().setMode('OVERWORLD');
    UI().refreshHUD();
  }

  function enterMap() {
    var s = S(); if (!s) return;
    UI().closeDialog();
    M.mode = 'MAP';
    refreshJourney();
    var hl = computeMapHighlights(s);
    sceneCall('setMode', 'VIETNAM_MAP_25D', {
      currentProvinceId: s.provinceId,
      tournamentProvinceIds: tournamentProvinceIds(),
      worldChampionshipProvinceId: worldProvinceId(),
      outbreakProvinceIds: hl.outbreakProvinceIds,
      syndicateProvinceIds: hl.syndicateProvinceIds,
      storyProvinceId: hl.storyProvinceId,
      timeOfDay: s.clock.slot
    });
    sceneCall('setMapHighlights', hl);
    playExploreMusic(s);
    if (M.started) voice('map_open', { context: 'map', timeOfDay: s.clock.slot, priority: 'normal' });
    UI().setMode('MAP');
    UI().refreshHUD();
  }

  function syncSceneMarkers() {
    var s = S(); if (!s) return;
    sceneCall('setTimeOfDay', s.clock.slot);
    sceneCall('setWeather', weatherFor(s));
    if (M.mode === 'OVERWORLD') {
      sceneCall('setQuestMarkers', questMarkers());
      syncFollower(s);
    }
    sceneCall('setTournamentProvinces', tournamentProvinceIds(), worldProvinceId());
    sceneCall('setMapHighlights', computeMapHighlights(s));
    audio('setTimeOfDay', s.clock.slot);
  }

  /* ======================================================================
     CẬP NHẬT TRẠNG THÁI -> LÀM MỚI GIAO DIỆN & LƯU HỒ SƠ
     ====================================================================== */
  var A = {};
  // Chặng dã ngoại được lưu cùng hồ sơ và đổi theo ngày trong trò chơi.
  function journey(s) {
    var day = G().totalDays(s);
    if (!s.journey || s.journey.day !== day) {
      s.journey = { day: day, wins: 0, catches: 0 };
    }
    var j = s.journey, hunt = day % 2 === 1;
    return [
      { name: 'Thắng một trận', value: j.wins, goal: 1, item: 'great_ball', qty: 2, prize: '2 Great Ball' },
      { name: 'Bắt một Pokémon', value: j.catches, goal: 1, item: 'super_potion', qty: 2, prize: '2 Thuốc Hồi Phục Cao' },
      { name: hunt ? 'Thắng 1 trận và bắt 2 Pokémon' : 'Thắng 2 trận và bắt 1 Pokémon',
        value: Math.min(j.wins, hunt ? 1 : 2) + Math.min(j.catches, hunt ? 2 : 1),
        goal: 3, item: 'rare_candy', qty: 1, prize: '1 Kẹo Hiếm' }
    ];
  }

  // Hai dấu riêng cho mỗi tỉnh, thưởng một lần khi đủ cả hai.
  function localMarks(s,pid,winner) {
    if (!PV(pid)) return;
    var book=s.expedition||(s.expedition={}), old=book[pid]||0;
    var next=old | (winner==='player'?1:2);
    if(old===next)return;
    book[pid]=next;
    if(next!==3){toast('Đã ghi một dấu tại '+esc(PV(pid).name),'good');return;}
    G().addItem(s,'rare_candy',1);
    var region=global.PKVN_PROVINCES.filter(function(p){return p.regionId===PV(pid).regionId;});
    var full=region.every(function(p){return book[p.id]===3;});
    if(full)G().addItem(s,'rare_candy',5);
    toast((full?'Hoàn tất cả vùng • +6':'Đủ hai dấu tại '+esc(PV(pid).name)+' • +1')+' Kẹo Hiếm','gold');
  }
  function passport(s) {
    var book=s.expedition||{}, here=PV(s.provinceId);
    var all=global.PKVN_PROVINCES, n=all.filter(function(p){return book[p.id]===3;}).length;
    return '<div class="passport"><h3>Sổ xuyên Việt　'+n+'/64</h3>Thắng một trận và bắt một Pokémon tại mỗi tỉnh để nhận 1 Kẹo Hiếm. Đủ một vùng nhận thêm 5 kẹo. Dấu được giữ qua ngày.'+
      global.PKVN_REGIONS.map(function(r){
        var list=all.filter(function(p){return p.regionId===r.id;});
        var count=list.filter(function(p){return book[p.id]===3;}).length;
        return '<details '+(here.regionId===r.id?'open':'')+'><summary>'+esc(r.name)+'　'+count+'/'+list.length+'</summary>'+
          list.map(function(p){
            var v=book[p.id]||0;
            return '<div class="stamp"><span>'+(p===here?'➤ ':'')+esc(p.name)+'</span><b>'+(v&1?'✓':'○')+' Thắng</b><b>'+(v&2?'✓':'○')+' Bắt</b></div>';
          }).join('')+'</details>';
      }).join('')+'</div>';
  }
  function advanceJourney(s, winner, pid) {
    if (winner !== 'player' && winner !== 'caught') return;
    localMarks(s,pid,winner); var before = journey(s);
    s.journey[winner === 'player' ? 'wins' : 'catches']++;
    journey(s).forEach(function (row, i) {
      if (before[i].value < row.goal && row.value >= row.goal) {
        G().addItem(s, row.item, row.qty);
        toast('Dã ngoại • Đã nhận ' + row.prize, 'gold');
      }
    });
    refreshJourney();
  }
  function refreshJourney() {
    if (!M.started || !S()) return;
    var btn = $id('journey-btn');
    if (!btn) {
      btn = doc.createElement('button');
      btn.id = 'journey-btn';
      btn.title = 'Thử thách dã ngoại (J)';
      btn.onclick = openJourney;
      $id('hud').appendChild(btn);
    }
    var count = journey(S()).filter(function (r) { return r.value >= r.goal; }).length;
    btn.innerHTML = global.Voyage.icon('tent') + '<span>Dã ngoại</span> ' + count + '/3 <kbd>J</kbd>';
    btn.hidden = M.mode !== 'OVERWORLD';
  }
  function openJourney() {
    if (M.battle || M.mode !== 'OVERWORLD' || $id('dialog-root').firstElementChild) return;
    toggleModal('journey', function () {
      var rows = journey(S());
      var h = UI().openModal({id:'journey', title:'Dã ngoại & Sổ xuyên Việt • Ngày ' + (S().journey.day + 1), size:'sm'});
      h.setBody('<div class="journey-list">Hoàn thành theo thứ tự bất kỳ. Phần thưởng tự chuyển vào túi.' +
        rows.map(function (r) {
          var done = r.value >= r.goal;
          return '<section><strong>' + r.name + '</strong><b>' + (done ? '✓ Đã nhận' : r.value + '/' + r.goal) +
            '</b><progress max="' + r.goal + '" value="' + Math.min(r.value, r.goal) + '"></progress>' + r.prize + '</section>';
        }).join('') + 'Mỗi trận tính một lần thắng hoặc một lần bắt. Thử thách đổi vào sáng hôm sau trong game.</div>'+passport(S()));
    });
  }
  function afterStateChange(noSave) {
    if (!S()) return;
    G().recountDex(S());
    if (global.PKVN_GOALS) global.PKVN_GOALS.check(S());
    UI().refreshHUD();
    UI().refreshTour();
    syncSceneMarkers();
    if (!noSave) G().save();
  }
  A.afterStateChange = afterStateChange;

  function announceQuests(list) {
    (list || []).forEach(function (q) {
      toast('📜 Hoàn thành nhiệm vụ: <b>' + esc(q.title) + '</b> — hãy mở Sổ Nhiệm Vụ nhận thưởng!', 'gold');
    });
  }

  /* ======================================================================
     KHỞI ĐỘNG HÀNH TRÌNH / 5 HỒ SƠ / DEMO ĐẠI SƯ
     ====================================================================== */
  function beginSession(welcome) {
    M.started = true;
    M.lastPos = null;
    UI().hideTitle();
    sceneCall('setPaused', false);
    UI().showHUD();
    enterOverworld();
    syncSceneMarkers();
    startAutosave();
    if (welcome) {
      var s = S(), pv = PV(s.provinceId), st = s.party[0];
      UI().showDialog({
        who: 'Già Làng', title: pv ? pv.name : '',
        say: 'Chào ' + s.trainerName + '! ' + (st ? SP(st.speciesId).name : 'Bạn đồng hành') + ' đang chờ cháu đấy. Cùng đến ' +
          (pv && pv.landmarks.length ? pv.landmarks[0].name : 'danh thắng gần nhất') + ' để tìm hiểu vùng đất này nhé!',
        voiceCue: 'intro_elder', voiceCtx: { speaker: 'Già Làng', context: 'intro', priority: 'high' },
        actions: [
          { label: 'Dẫn đường cho cháu', cls: 'btn-primary', fn: function () { global.Voyage.goFirst(); } },
          { label: 'Tự khám phá' },
          { label: 'Xem cốt truyện', fn: function () { UI().openQuests(s.provinceId, 'story'); } }
        ]
      });
    }
  }
  A.startNewGame = function (opts) {
    audio('unlock');
    G().newGame(opts);
    G().save();
    beginSession(true);
  };
  function applyMasterDemo(s) {
    G().masterPreset(s);
    var host = TOUR() && TOUR().getWorldChampionshipInfo ? TOUR().getWorldChampionshipInfo({ year: 1, season: 0, day: 14, slot: 0 }) : { hostProvinceId: 'P01' };
    G().setClock(s, 1, 0, 14, 0);
    G().teleport(s, host.hostProvinceId);
    s.targetProvinceId = null;
  }
  A.startQaDemo = function (opts) {
    opts = opts || {};
    audio('unlock');
    G().newGame({ name: opts.name || 'Đại Sư Lạc Long', provinceId: opts.provinceId || 'P01', starterId: 25 });
    applyMasterDemo(S());
    G().save();
    beginSession(false);
    var wi = TOUR().getWorldChampionshipInfo(S().clock);
    UI().showDialog({
      who: 'Ban Tổ Chức', title: 'Giải Vô Địch Thế Giới — Việt Nam',
      say: 'Hồ sơ Đại Sư của ' + S().trainerName + ' đã mở khóa Ấn Cộng Hưởng Linh Khí, Bí Cảnh Thần Thú, Tháp Đại Việt và hội đủ 4 điều kiện dự Giải Vô Địch Pokémon Thế Giới tại ' + wi.hostProvinceName + ' (' + wi.venueName + ')!',
      voiceCue: 'world_invite', voiceCtx: { speaker: 'Ban Tổ Chức', context: 'world', priority: 'high' },
      actions: [
        { label: '🌏 Mở Giải Vô Địch Thế Giới', cls: 'btn-primary', fn: function () { UI().openTournaments('world'); } },
        { label: '🔱 Mở Bí Cảnh Thần Thú', fn: function () { UI().openQuests(S().provinceId, 'prov'); } },
        { label: 'Khám phá thực địa' }
      ]
    });
  };
  A.continueGame = function (alreadyLoaded) {
    audio('unlock');
    if (!alreadyLoaded && !G().load()) { toast('Không tìm thấy hồ sơ lưu hợp lệ.', 'bad'); return; }
    G().recountDex(S());
    beginSession(false);
    voice('welcome_back', { context: 'welcome', priority: 'high' });
    toast('Chào mừng trở lại Hồ sơ ' + (G().getActiveSlot ? G().getActiveSlot() : 1) + ', ' + esc(S().trainerName) + '!', 'gold');
  };
  A.toTitle = function () {
    M.started = false;
    stopAutosave();
    M.mode = 'MAP';
    refreshJourney();
    sceneCall('setPaused', true);
    UI().showTitle();
  };
  function startAutosave() { stopAutosave(); M.autosaveTimer = setInterval(function () { if (S() && M.started && !M.battle) G().save(); }, 30000); }
  function stopAutosave() { if (M.autosaveTimer) { clearInterval(M.autosaveTimer); M.autosaveTimer = null; } }

  /* ======================================================================
     QUA BUỔI • HỒI PHỤC • BẢN ĐỒ • DI CHUYỂN 3 PHƯƠNG THỨC
     ====================================================================== */
  function onTimePassed(daysPassed) {
    var s = S(); if (!s) return;
    syncSceneMarkers();
    if (M.mode === 'OVERWORLD') {
      var lead = s.party && s.party[0];
      sceneCall('setMode', 'PROVINCE_OVERWORLD_25D', {
        provinceId: s.provinceId, timeOfDay: s.clock.slot, weather: weatherFor(s),
        tournamentOpen: tournamentProvinceIds().indexOf(s.provinceId) >= 0,
        questMarkers: questMarkers(), playerPos: sceneCall('getPlayerPos'),
        positions: s.positions, localWild: localWild(s),
        followerSpeciesId: lead ? lead.speciesId : 25, followerShiny: !!(lead && lead.isShiny)
      });
      syncFollower(s);
    } else if (M.mode === 'MAP') {
      enterMap();
    }
    playExploreMusic(s);
    var T = TOUR();
    if (T && T.getProvinceOpenStatus) {
      var st = T.getProvinceOpenStatus(s.provinceId, s.clock);
      if (st.hasOpenToday && !s.activeTournament && (daysPassed > 0 || s.clock.slot === 0)) toast('🏆 Hôm nay tỉnh <b>' + esc(PV(s.provinceId).name) + '</b> có giải đấu mở đăng ký!', 'gold');
      if (st.hasWorldToday) toast('🌏 Hôm nay khai mạc <b>Giải Vô Địch Thế Giới</b> tại tỉnh này!', 'gold');
    }
  }
  A.rest = function () {
    var s = S();
    if (s.activeTournament) { toast('🔒 Đang dự giải — thời gian trôi theo từng vòng đấu, không thể nghỉ ngơi.', 'bad'); return; }
    var days = G().advance(s, 1);
    s.party.forEach(function (m) {
      if (m.currentHp > 0) { m.currentHp = Math.min(m.maxHp, m.currentHp + Math.ceil(m.maxHp * 0.25)); if (Math.random() < 0.5) m.status = null; }
    });
    audio('playSfx', 'heal');
    voice(s.clock.slot === 3 ? 'rest_night' : 'rest_day', { timeOfDay: s.clock.slot, context: 'rest', priority: 'normal' });
    toast('⏳ Nghỉ ngơi qua buổi — <b>' + esc(G().clockText(s, true)) + '</b>. Đội hình hồi 25% HP.', 'good');
    onTimePassed(days);
    afterStateChange();
  };
  function quickHealCost(s) {
    var tot = 0, need = 0;
    s.party.forEach(function (m) { tot += m.level; if (m.currentHp < m.maxHp || m.status) need++; });
    return need ? Math.max(100, Math.round(tot * 12 + need * 40)) : 0;
  }
  A.quickHeal = function (cb) {
    var s = S(), cost = quickHealCost(s);
    if (!cost) { toast('Cả đội đang khỏe mạnh!', ''); return; }
    if (s.money < cost) { toast('Không đủ tiền hồi phục nhanh (cần ₫ ' + fmt(cost) + '). Hãy đến Trung Tâm Pokémon để hồi phục miễn phí!', 'bad'); return; }
    s.money -= cost;
    G().healParty(s);
    audio('playSfx', 'heal');
    voice('quick_heal', { context: 'heal', priority: 'normal' });
    toast('💊 Hồi phục nhanh toàn đội (−₫ ' + fmt(cost) + ').', 'good');
    afterStateChange();
    if (typeof cb === 'function') cb();
  };
  A.toggleMap = function () {
    if (M.battle) return;
    if (M.mode === 'MAP') enterOverworld({ playerPos: M.lastPos || undefined });
    else { M.lastPos = sceneCall('getPlayerPos') || M.lastPos; enterMap(); }
  };
  A.travel = function (pid, mode) {
    var s = S(), from = s.provinceId;
    var r = G().travel(s, pid, mode);
    if (!r.ok) { toast('🚫 ' + esc(r.reason), 'bad'); return; }
    audio('playSfx', mode === 'plane' ? 'confirm' : 'step');
    M.lastPos = null;
    toast('🧭 Đã đến <b>' + esc(PV(pid).name) + '</b> (' + esc(r.option.label) + ' • ' + r.option.slots + ' buổi' + (r.option.cost ? ' • −₫ ' + fmt(r.option.cost) : '') + ')' + (r.bonusNote ? ' • 🎁 ' + esc(r.bonusNote) : ''), 'good');
    G().save();
    enterOverworld();
    onTimePassed(0);
    afterStateChange();
    var prevPv = PV(from), nextPv = PV(pid);
    if (nextPv && nextPv.regionId && (!prevPv || prevPv.regionId !== nextPv.regionId || Math.random() < 0.6)) {
      voice('region_' + nextPv.regionId, { context: 'region', provinceId: pid, timeOfDay: s.clock.slot, priority: 'high' });
    } else {
      voice(mode === 'plane' ? 'travel_plane' : (mode === 'train' ? 'travel_train' : 'travel_road'), { context: 'travel', timeOfDay: s.clock.slot, priority: 'high' });
    }
  };

  /* ======================================================================
     TƯƠNG TÁC THỰC ĐỊA HD-2D (NPC • Kỳ quan • Trung tâm • Chợ • Thủ lĩnh • Bí cảnh)
     ====================================================================== */
  function findNpcQuest(target) {
    var s = S(), g = G(), qs = g.questsOf(s.provinceId), name = target.npcName || target.name || '';
    var lmName = (target.landmark && target.landmark.name) || '';
    var cand = qs.filter(function (q) { return q.giverNpc === name || (lmName && q.landmarkName === lmName) || (target.landmarkId && q.target && q.target.landmarkId === target.landmarkId); });
    if (!cand.length) return null;
    var ready = cand.filter(function (q) { var p = g.questProgress(s, q); return p.done && !p.claimed; });
    if (ready.length) return ready[0];
    var open = cand.filter(function (q) { return !g.questProgress(s, q).claimed; });
    return open.length ? open[0] : cand[cand.length - 1];
  }

  function onInteract(target) {
    if (!S() || !target || M.battle || UI().modals.length || !M.started) return;
    var kind = target.kind || target.type, s = S(), pv = PV(s.provinceId) || {}, g = G();
    audio('playSfx', 'click');
    switch (kind) {
      case 'pokecenter':
        UI().showDialog({
          who: 'Y Tá Hoa', title: 'Trung Tâm Pokémon ' + (pv.name || ''),
          say: 'Chào mừng đến Trung Tâm Pokémon! Các bạn nhỏ sẽ được chăm sóc hồi phục miễn phí. Tại đây cháu cũng có thể ghé Võ Đường EV, truyền thụ Bí Kíp TM, sắp xếp Kho PC và quản lý 5 Hồ sơ lưu trữ.',
          voiceCue: 'pokecenter_greet', voiceCtx: { speaker: 'Y Tá Hoa', context: 'pokecenter', priority: 'high' },
          actions: [
            { label: '💊 Hồi phục toàn đội', cls: 'btn-jade', fn: function () { g.healParty(s); g.advance(s, 0); audio('playSfx', 'heal'); voice('pokecenter_healed', { speaker: 'Y Tá Hoa', context: 'pokecenter', priority: 'high' }); toast('✨ Cả đội đã hồi phục hoàn toàn!', 'good'); afterStateChange(); } },
            { label: '⚔️ Đội hình & Võ Đường EV', fn: function () { UI().openTeam('party'); } },
            { label: '🗄 Kho PC', fn: function () { UI().openTeam('pc'); } },
            { label: '💾 5 Hồ Sơ Lưu', fn: function () { UI().openSettings(); } },
            { label: 'Tạm biệt' }
          ]
        });
        break;
      case 'market':
        UI().showDialog({
          who: 'Chủ Tiệm Đặc Sản & Võ Học', title: pv.name,
          say: 'Mời ghé chợ quê ' + (pv.name || '') + '! Đặc sản ẩm thực ' + (pv.cuisineItem ? pv.cuisineItem.name : 'địa phương') + ', bảo vật ' + (pv.specialtyItem ? pv.specialtyItem.name : 'truyền thống') + ', Bí kíp TM, Thảo dược Mint và Đá tiến hóa Ngũ hành đều vừa về hàng mới!',
          voiceCue: 'market_greet', voiceCtx: { speaker: 'Chủ Tiệm Tạp Hóa', context: 'market', priority: 'high' },
          actions: [{ label: '🏪 Mở chợ & Ẩm thực', cls: 'btn-primary', fn: function () { UI().openShop(); } }, { label: 'Để sau' }]
        });
        break;
      case 'arena': {
        var T = TOUR(), st = T && T.getProvinceOpenStatus ? T.getProvinceOpenStatus(s.provinceId, s.clock) : null;
        var lines = st && st.openTournaments && st.openTournaments.length ? st.openTournaments.map(function (t) { return '• ' + t.name + ' (Hạng ' + t.tier + ')'; }).join('\n') : (st ? 'Hôm nay giải tỉnh tạm nghỉ (mở lại sau ' + st.daysUntilNext + ' ngày), nhưng Tháp Thử Thách Đại Việt luôn mở cửa 24/7!' : '');
        UI().showDialog({
          who: 'Trọng Tài Đấu Trường', title: pv.name,
          say: (st && st.hasOpenToday ? 'Hôm nay đang mở đăng ký:\n' : '') + lines,
          voiceCue: (st && st.hasOpenToday ? 'arena_open' : 'arena_closed'),
          voiceCtx: { speaker: 'Trọng Tài Đấu Trường', context: 'arena', priority: 'high' },
          actions: [
            { label: '🏆 Trung Tâm Giải Đấu', cls: 'btn-primary', fn: function () { UI().openTournaments('open'); } },
            { label: '🏯 Leo Tháp Đại Việt', fn: function () { UI().openTournaments('tower'); } },
            { label: 'Đóng' }
          ]
        });
        break;
      }
      case 'landmark': {
        var lmId = target.landmarkId || target.id;
        var lm = (pv.landmarks || []).filter(function (l) { return l.id === lmId || l.name === target.name; })[0] || target.landmark || { id: lmId, name: target.name, desc: '' };
        s.visitedLandmarks[lm.id] = true;
        global.Voyage.award(s,pv);
        var done = g.notify('VISIT_LANDMARK', { landmarkId: lm.id });
        announceQuests(done);
        audio('playSfx', done.length ? 'quest_complete' : 'confirm');
        var lmCues = ['landmark_visit_1', 'landmark_visit_2', 'landmark_visit_3'];
        var lmCue = lmCues[Math.floor(Math.random() * lmCues.length)];
        var quizQ = g.questsOf(s.provinceId).filter(function (q) { return q.type === 'CULTURE_QUIZ' && !g.questProgress(s, q).done; })[0];
        var lmActs = [];
        if (done.length) lmActs.push({ label: '🎁 Nhận thưởng Nhiệm Vụ', cls: 'btn-primary', fn: function () { UI().openQuests(); } });
        if (quizQ) lmActs.push({ label: '❓ Vấn đáp Văn hóa ' + pv.name, cls: done.length ? '' : 'btn-primary', fn: function () { UI().A.q_quiz({ getAttribute: function () { return quizQ.id; } }); } });
        lmActs.push({ label: 'Tiếp tục', cls: (!done.length && !quizQ) ? 'btn-primary' : '' });
        UI().showDialog({
          who: lm.name, title: pv.name,
          say: (lm.desc || 'Danh thắng nổi tiếng của vùng đất này.') + (done.length ? '\n\n📜 Nhiệm vụ “' + done[0].title + '” đã hoàn thành!' : ''),
          voiceCue: lmCue, voiceCtx: { context: 'landmark', timeOfDay: s.clock.slot, priority: 'high' },
          actions: lmActs
        });
        afterStateChange();
        break;
      }
      case 'guardian': {
        var gt = pv.guardianTrainer || {}, beaten = s.badges.indexOf(s.provinceId) >= 0;
        var sancOk = g.canOpenApexSanctum && g.canOpenApexSanctum(s, s.provinceId).ok;
        var gCue = beaten ? 'guardian_rematch' : (Math.random() < 0.5 ? 'guardian_intro_1' : 'guardian_intro_2');
        var gActs = [{ label: beaten ? '⚔️ Tái đấu Thủ Lĩnh' : '⚔️ Khiêu Chiến Thủ Lĩnh', cls: 'btn-danger', fn: function () { startGuardianBattle(); } }];
        if (sancOk && pv.apexSanctum) {
          gActs.push({ label: '🔱 Khai Mở Bí Cảnh Thần Thú 2 Pha', cls: 'btn-violet', fn: function () { A.startApexSanctum(s.provinceId); } });
        }
        gActs.push({ label: '📜 Sổ Nhiệm Vụ', fn: function () { UI().openQuests(); } });
        gActs.push({ label: 'Để sau' });
        UI().showDialog({
          who: gt.name || 'Thủ Lĩnh', title: gt.title || '',
          say: '“' + (gt.quote || 'Hãy cho ta thấy bản lĩnh của ngươi!') + '”' +
            (beaten ? '\n\n🏅 Cháu đã sở hữu Ấn Chương ' + pv.name + ' và Tín Vật Địa Linh — cổng Bí Cảnh Thần Thú 2 Pha đã sẵn sàng khai mở!' : ''),
          voiceCue: gCue, voiceCtx: { speaker: gt.name || 'Thủ Lĩnh', context: 'guardian', priority: 'high' },
          actions: gActs
        });
        break;
      }
      case 'npc':
      default: {
        var q = findNpcQuest(target);
        if (!q) {
          var tip = pv.landmarks && pv.landmarks.length ? 'Nghe nói danh thắng ' + pv.landmarks[Math.floor(Math.random() * pv.landmarks.length)].name + ' ẩn chứa linh khí cổ xưa đáng ghé thăm lắm!' : 'Chúc cháu thượng lộ bình an trên khắp 64 tỉnh thành!';
          var npcName = target.npcName || target.name || 'Dân Làng';
          UI().showDialog({ who: npcName, title: pv.name, say: 'Chào cháu! ' + tip, voiceCue: (Math.random() < 0.5 ? 'npc_greet_1' : 'npc_greet_2'), voiceCtx: { speaker: npcName, context: 'npc', timeOfDay: s.clock.slot, priority: 'high' }, actions: [{ label: 'Cảm ơn bác', cls: 'btn-primary' }] });
          break;
        }
        var pr = g.questProgress(s, q), acts = [];
        var isDuel = ['LOCAL_TRAINER_DUEL', 'RIVAL_ENCOUNTER', 'DARK_SYNDICATE_BATTLE', 'GUARDIAN_BOSS_DUEL'].indexOf(q.type) >= 0;
        var isQuiz = q.type === 'CULTURE_QUIZ';
        var isSanctum = q.type === 'APEX_SANCTUM_SEAL';
        if (pr.claimed) acts.push({ label: 'Cảm ơn bác nhiều', cls: 'btn-primary' });
        else if (pr.done) acts.push({ label: '🎁 Nhận Thưởng', cls: 'btn-primary', fn: function () { UI().A.q_claim({ getAttribute: function () { return q.id; } }); } });
        else if (isQuiz) acts.push({ label: '❓ Trả lời Vấn Đáp Văn Hóa', cls: 'btn-primary', fn: function () { UI().A.q_quiz({ getAttribute: function () { return q.id; } }); } });
        else if (isDuel) acts.push({ label: '⚔️ Khiêu Chiến Ngay', cls: 'btn-danger', fn: function () { A.questDuel(q.id); } });
        else if (isSanctum && g.canOpenApexSanctum(s, s.provinceId).ok) acts.push({ label: '🔱 Khai Mở Bí Cảnh 2 Pha', cls: 'btn-violet', fn: function () { A.startApexSanctum(s.provinceId); } });
        else acts.push({ label: 'Cháu sẽ thực hiện ngay!', cls: 'btn-primary' });
        acts.push({ label: '📜 Sổ Nhiệm Vụ', fn: function () { UI().openQuests(); } });
        var qCue = pr.claimed ? (Math.random() < 0.5 ? 'npc_greet_1' : 'npc_greet_2') : (pr.done ? 'npc_quest_done' : (isDuel ? 'npc_duel_challenge' : 'npc_quest_offer'));
        UI().showDialog({
          who: q.giverNpc, title: q.title,
          say: q.story + '\n\n🎯 ' + UI().helpers.questGoal(q) + ' (' + pr.cur + '/' + pr.need + ')',
          voiceCue: qCue, voiceCtx: { speaker: q.giverNpc, context: 'npc', timeOfDay: s.clock.slot, priority: 'high' },
          actions: acts
        });
        break;
      }
    }
  }

  /* ======================================================================
     CHIẾN ĐẤU V2.0 (Đặc tính • Thời tiết • Địa hình • Linh Khí • Bí Cảnh 2 Pha)
     ====================================================================== */
  function tierForLevel(lv, up) {
    var t = lv <= 25 ? 0 : lv <= 40 ? 1 : lv <= 60 ? 2 : 3;
    t = Math.min(3, t + (up ? 1 : 0));
    return ['tier_D', 'tier_C', 'tier_B', 'tier_A'][t];
  }
  function makeEnemy(speciesId, level, opts) {
    opts = opts || {};
    var B = BAT(), mon = B.createPokemonInstance(speciesId, level, {
      competitiveTier: opts.tier || 'wild',
      isShiny: !!opts.isShiny,
      heldItem: opts.heldItem,
      ability: opts.ability,
      nature: opts.nature,
      ivs: opts.ivs || undefined,
      moves: opts.moves
    });
    if (opts.provinceId) mon.caughtProvinceId = opts.provinceId;
    return mon;
  }
  function firstAliveIdx(list) { for (var i = 0; i < list.length; i++) if (list[i] && list[i].currentHp > 0) return i; return -1; }
  function monNm(m) { return m.nickname || m.name || (SP(m.speciesId) || {}).name || '???'; }

  function collectorBonusRatio(s) {
    var T = TOUR(), n = (s && s.caughtCount) || 0;
    if (T && T.getCollectorAuraBonus) {
      var info = T.getCollectorAuraBonus(n);
      if (info && typeof info.bonusRatio === 'number') return info.bonusRatio;
      if (info && typeof info.bonusPct === 'number') return info.bonusPct / 100;
    }
    return n >= 1025 ? 0.15 : n >= 600 ? 0.10 : n >= 300 ? 0.06 : n >= 120 ? 0.03 : 0;
  }

  function resolveSpiritForBattle(s, pv) {
    var spirits = global.PKVN_SPIRIT_RESONANCE || {};
    var regId = (pv && pv.regionId) || 'red_river_delta';
    var spInfo = spirits[regId] || { name: 'Ấn Linh Khí Đất Việt', shortName: 'Linh Khí [5]' };
    var unlocked = false;
    if (G().getStoryProgress) {
      var spg = G().getStoryProgress(s);
      (spg.chapters || []).forEach(function (it) {
        if (it.chapter && it.chapter.regionId === regId && it.spiritUnlocked) unlocked = true;
      });
      if (!unlocked && s.badges && s.badges.length >= 4) unlocked = true;
    } else if (s.badges && s.badges.length >= 1) {
      unlocked = true;
    }
    return {
      unlocked: unlocked,
      name: spInfo.name || ('Linh Khí ' + (pv.name || 'Đất Việt')),
      shortName: spInfo.shortName || 'Linh Khí [5]'
    };
  }

  function startBattle(cfg) {
    var s = S(), B = BAT();
    if (!B || !B.BattleSession) { toast('Hệ thống chiến đấu chưa sẵn sàng.', 'bad'); return; }
    if (M.battle) return;
    if (firstAliveIdx(cfg.playerParty) < 0) {
      UI().showDialog({
        who: 'Cảnh Báo',
        say: 'Cả đội của bạn đã kiệt sức! Hãy đến Trung Tâm Pokémon (mái đỏ), dùng thuốc hồi phục hoặc “Hồi phục nhanh” trước khi chiến đấu.',
        voiceCue: 'warn_fainted', voiceCtx: { speaker: 'Cảnh Báo', context: 'warn', priority: 'high' },
        actions: [{ label: '💊 Hồi phục nhanh', cls: 'btn-jade', fn: function () { A.quickHeal(); } }, { label: 'Đóng' }]
      });
      sceneCall('resume');
      return;
    }
    UI().closeAllModals(); UI().closeDialog();
    M.lastPos = sceneCall('getPlayerPos') || M.lastPos;

    // Lưu mốc trước trận. Nếu mất điện, người chơi trở lại đúng chỗ trước khi giao đấu.
    G().save();
    var battlePid = cfg.provinceId || s.provinceId;
    var pv = PV(battlePid) || PV(s.provinceId) || {};
    var spiritCfg = resolveSpiritForBattle(s, pv);
    var naturalWx = cfg.weather !== undefined ? cfg.weather : ((!cfg.isTournament && G().getProvinceBattleWeather) ? G().getProvinceBattleWeather(s, battlePid) : 'clear');

    var session = new B.BattleSession({
      playerParty: cfg.playerParty,
      enemyParty: cfg.enemyParty,
      isWild: !!cfg.isWild,
      isTrainer: !cfg.isWild,
      isTournament: !!cfg.isTournament,
      isWorldChampionship: !!cfg.isWorld,
      tournamentTier: cfg.tier || null,
      aiTier: cfg.aiTier || 1,
      enemyTrainerName: cfg.enemyName || 'Huấn Luyện Viên',
      enemyTrainerTitle: cfg.enemyTitle || '',
      provinceId: battlePid,
      arenaName: cfg.arenaName || pv.name,
      bag: cfg.isTournament ? null : s.bag,
      timeOfDay: s.clock.slot,
      isCave: pv.biome === 'limestone_cave_forest',
      collectorAuraBonus: collectorBonusRatio(s),
      weather: naturalWx,
      terrain: cfg.terrain || 'none',
      spiritRegionName: spiritCfg.name,
      isApexBoss: !!cfg.isApexBoss,
      noExp: !!cfg.noExp,
      autoSwitchPlayer: false
    });

    var ctx = {
      cfg: cfg,
      session: session,
      spiritMeta: spiritCfg,
      shadow: null,
      summary: { exp: {}, levels: {}, evolveReady: {}, pendingLearn: [] },
      busy: false,
      naps: [],
      skip: false,
      ended: false
    };
    M.battle = ctx;
    sceneCall('setBattleSpeed', UI().battle.speed || 1);
    audio('setIntensity', cfg.guardian || cfg.isWorld ? 1 : 0);
    ctx.banner = cfg.banner || (cfg.isWild ? 'Pokémon hoang dã xuất hiện!' : (cfg.enemyName || 'Thách đấu'));
    G().markSeen(s, session.enemyActive.speciesId);

    var world = !!cfg.isWorld;
    var sanctum = !!(cfg.isApexSanctum || cfg.isApexBoss);
    sceneCall('setMode', 'BATTLE_ARENA_25D', {
      provinceId: battlePid,
      arenaName: cfg.arenaName || pv.name,
      player: { speciesId: session.playerActive.speciesId, isShiny: !!session.playerActive.isShiny },
      enemy: { speciesId: session.enemyActive.speciesId, isShiny: !!session.enemyActive.isShiny },
      isWorldChampionship: world,
      tournamentTier: cfg.tier || null,
      isWild: !!cfg.isWild,
      isTournament: !!cfg.isTournament,
      isApexSanctum: sanctum,
      isApexBoss: !!cfg.isApexBoss,
      isSyndicate: !!cfg.isSyndicate,
      timeOfDay: s.clock.slot,
      intro: cfg.intro !== false
    });

    var musicTrack = sanctum ? 'battle_apex' : (cfg.isSyndicate ? 'battle_syndicate' : (world ? 'battle_world' : (cfg.isWild ? 'battle_wild' : 'battle_local')));
    audio('playMusic', musicTrack);
    audio('playCry', session.enemyActive.speciesId);

    (function () {
      var en0 = session.enemyActive, sp0 = en0 ? SP(en0.speciesId) : null;
      var sc = world ? 'battle_world_start'
        : (cfg.isTournament ? 'battle_tour_start'
          : (cfg.guardian || sanctum ? 'battle_guardian_start'
            : (cfg.isWild
              ? ((en0 && en0.isShiny) ? 'battle_wild_shiny'
                : ((sp0 && (sp0.tier === 'legendary' || sp0.tier === 'mythical')) ? 'battle_wild_legend'
                  : (Math.random() < 0.5 ? 'battle_wild_start_1' : 'battle_wild_start_2')))
              : (Math.random() < 0.5 ? 'battle_trainer_start_1' : 'battle_trainer_start_2'))));
      voice(sc, { context: 'battle', isWild: !!cfg.isWild, isTournament: !!cfg.isTournament, isWorld: world, guardian: !!(cfg.guardian || sanctum), speaker: cfg.enemyName || '', timeOfDay: s.clock.slot, priority: 'high' });
    })();

    UI().setMode('BATTLE');
    UI().battle.open({
      banner: ctx.banner,
      world: world,
      handlers: {
        move: function (i) { doAction({ type: 'MOVE', moveIndex: i }); },
        spirit: function () { doAction({ type: 'SPIRIT_RESONANCE' }); },
        ball: function (id) { doAction({ type: 'THROW_BALL', ballId: id }); },
        item: function (id, idx) { doAction({ type: 'USE_ITEM', itemId: id, targetIndex: idx }); },
        switchTo: function (i) { doSwitch(i); },
        run: function () { doAction({ type: 'RUN' }); },
        forfeit: function () { doAction({ type: 'RUN', forfeit: true }); }
      }
    });
    (session.log || []).forEach(function (line, idx) {
      UI().battle.log(esc(line), idx === 0 ? 'sys' : 'good');
    });
    if (cfg.enemyQuote) UI().battle.log('<i>“' + esc(cfg.enemyQuote) + '”</i>', '');
    refreshBattleView();
  }

  function hpOf(ctx, mon) { var sh = ctx.shadow; return sh && sh.hp[mon.uid] != null ? sh.hp[mon.uid] : mon.currentHp; }
  function stOf(ctx, mon) { var sh = ctx.shadow; return sh && sh.status.hasOwnProperty(mon.uid) ? sh.status[mon.uid] : mon.status; }
  function activeOf(ctx, side) {
    var se = ctx.session, sh = ctx.shadow;
    var party = side === 'player' ? se.playerParty : se.enemyParty;
    var idx = sh ? sh.active[side] : (side === 'player' ? se.playerIndex : se.enemyIndex);
    return { mon: party[idx], idx: idx, party: party };
  }
  function sideView(ctx, side) {
    var a = activeOf(ctx, side), m = a.mon; if (!m) return null;
    var alive = 0;
    a.party.forEach(function (p) { if (hpOf(ctx, p) > 0) alive++; });
    var d = {
      speciesId: m.speciesId,
      name: monNm(m),
      level: m.level,
      types: (m.types && m.types.length) ? m.types : SP(m.speciesId).types,
      ability: m.ability || null,
      heldItem: m.heldItem || null,
      hp: hpOf(ctx, m),
      maxHp: m.maxHp,
      status: stOf(ctx, m),
      isShiny: !!m.isShiny,
      ballsTotal: a.party.length,
      ballsAlive: alive
    };
    if (side === 'enemy') {
      d.dex = G().dexStatus(S(), m.speciesId);
      if (!ctx.cfg.isWild || ctx.cfg.isApexBoss) d.trainerName = ctx.cfg.enemyName || '';
      if (ctx.cfg.isWild) d.ballsTotal = 0;
    } else {
      d.expRatio = UI().helpers.expRatio(m);
    }
    return d;
  }

  function refreshBattleView() {
    var ctx = M.battle; if (!ctx) return;
    var se = ctx.session, s = S(), B = BAT(), cfg = ctx.cfg, sh = ctx.shadow;
    var pa = activeOf(ctx, 'player'), ea = activeOf(ctx, 'enemy');
    if (!pa.mon || !ea.mon) return;
    var etypes = (ea.mon.types && ea.mon.types.length) ? ea.mon.types : SP(ea.mon.speciesId).types;
    var moves = (pa.mon.moves || []).map(function (mv, i) {
      var eff = (mv.category !== 'status' && B.getTypeEffectiveness) ? B.getTypeEffectiveness(mv.type, etypes) : null;
      return {
        index: i,
        name: mv.shortName || mv.name || mv.id,
        type: mv.type,
        power: mv.power,
        pp: mv.pp,
        maxPp: mv.maxPp || mv.pp,
        category: mv.category,
        eff: eff,
        disabled: false
      };
    });
    var allZero = moves.every(function (m) { return m.pp <= 0; });
    if (!allZero) moves.forEach(function (m) { m.disabled = m.pp <= 0; });

    var balls = [], items = [];
    if (!cfg.isTournament) {
      Object.keys(s.bag).forEach(function (id) {
        var q = s.bag[id]; if (q <= 0) return;
        var it = G().itemInfo(id);
        if (it.kind === 'ball') balls.push({ id: id, name: it.name, icon: it.icon, qty: q, desc: it.desc });
        else if (['heal', 'revive', 'status'].indexOf(it.kind) >= 0) items.push({ id: id, name: it.name, icon: it.icon, qty: q, desc: it.desc });
      });
    }
    var team = se.playerParty.map(function (m, i) {
      return { index: i, name: monNm(m), speciesId: m.speciesId, level: m.level, hp: hpOf(ctx, m), maxHp: m.maxHp, active: i === pa.idx, fainted: hpOf(ctx, m) <= 0, status: stOf(ctx, m) };
    });

    var fs = se.getFieldSummary ? se.getFieldSummary() : {};
    var curPhase = (sh && sh.bossPhase != null) ? sh.bossPhase : (se.bossPhase || 0);
    var curShield = (sh && sh.bossShieldHp != null) ? sh.bossShieldHp : (se.bossShieldHp || 0);
    var fieldView = {
      weather: fs.weather || se.weather || 'clear',
      weatherTurns: fs.weatherTurns || se.weatherTurns || 0,
      terrain: fs.terrain || se.terrain || 'none',
      terrainTurns: fs.terrainTurns || se.terrainTurns || 0,
      spiritActiveTurns: fs.spiritTurns || se.playerSpiritTurns || 0,
      spiritName: fs.spiritRegionName || se.spiritRegionName,
      isApexBoss: !!se.isApexBoss,
      bossPhase: curPhase,
      bossShieldHp: curShield,
      bossShieldMax: se.bossShieldMax || 0,
      collectorBonusPct: Math.round((se.collectorAuraBonus || 0) * 100)
    };
    var canThrowBall = !!cfg.isWild && (!se.isApexBoss || curPhase >= 2);
    var canRunWild = !!cfg.isWild && !cfg.isApexBoss;

    UI().battle.view({
      enemy: sideView(ctx, 'enemy'),
      player: sideView(ctx, 'player'),
      field: fieldView,
      spirit: {
        unlocked: !!(ctx.spiritMeta && ctx.spiritMeta.unlocked),
        used: !!se.playerSpiritUsed,
        shortName: (ctx.spiritMeta && ctx.spiritMeta.shortName) || 'Linh Khí [5]',
        name: (ctx.spiritMeta && ctx.spiritMeta.name) || se.spiritRegionName
      },
      moves: moves,
      bag: { balls: balls, items: items },
      team: team,
      canRun: canRunWild,
      canBall: canThrowBall,
      canItems: !cfg.isTournament,
      forceSwitch: !!se.needsPlayerSwitch && !se.finished,
      switchPrompt: se.pendingPivotSwitch ? '⚡ Chiêu luân chuyển chiến thuật! Hãy chọn đồng đội vào thế chỗ:' : 'Hãy chọn Pokémon tiếp theo ra sân!'
    });
  }

  function snapshotShadow(ctx) {
    var se = ctx.session;
    var sh = {
      hp: {},
      status: {},
      active: { player: se.playerIndex, enemy: se.enemyIndex },
      bossPhase: se.bossPhase || 0,
      bossShieldHp: se.bossShieldHp || 0
    };
    se.playerParty.concat(se.enemyParty).forEach(function (m) {
      sh.hp[m.uid] = m.currentHp;
      sh.status[m.uid] = m.status;
    });
    return sh;
  }

  function shadowApply(ctx, ev) {
    var sh = ctx.shadow, se = ctx.session; if (!sh) return;
    var side = ev.side, a = side ? activeOf(ctx, side) : null, tgt = a ? a.mon : null;
    if (typeof ev.shieldHpAfter === 'number') sh.bossShieldHp = ev.shieldHpAfter;
    if (typeof ev.shieldAfter === 'number') sh.bossShieldHp = ev.shieldAfter;
    switch (ev.type) {
      case 'BOSS_SHIELD_HIT':
        if (typeof ev.shieldHp === 'number') sh.bossShieldHp = ev.shieldHp;
        return;
      case 'BOSS_SHIELD_BREAK':
        sh.bossShieldHp = 0;
        sh.bossPhase = 2;
        return;
      case 'SPIRIT_RESONANCE':
        if (tgt && typeof ev.hpAfter === 'number') sh.hp[tgt.uid] = ev.hpAfter;
        return;
      case 'SWITCH':
        if (side) {
          sh.active[side] = ev.partyIndex != null ? ev.partyIndex : sh.active[side];
          if (side === 'enemy') { var em = se.enemyParty[sh.active.enemy]; if (em) G().markSeen(S(), em.speciesId); }
        }
        return;
      case 'DAMAGE': case 'HEAL': case 'ITEM_TRIGGER': case 'HAZARD_TRIGGER':
        if (ev.type === 'HEAL' && ev.partyIndex != null && side === 'player') tgt = se.playerParty[ev.partyIndex];
        if (tgt && typeof ev.hpAfter === 'number') sh.hp[tgt.uid] = ev.hpAfter;
        else if (tgt && ev.type === 'ITEM_TRIGGER' && typeof ev.healed === 'number') sh.hp[tgt.uid] = Math.min(tgt.maxHp, (sh.hp[tgt.uid] || 0) + ev.healed);
        if (tgt && ev.curedStatus) sh.status[tgt.uid] = null;
        return;
      case 'STATUS_APPLY': if (tgt) sh.status[tgt.uid] = ev.status; return;
      case 'STATUS_TICK':
        if (tgt) {
          if (typeof ev.hpAfter === 'number') sh.hp[tgt.uid] = ev.hpAfter;
          else sh.hp[tgt.uid] = Math.max(0, (sh.hp[tgt.uid] || 0) - (ev.damage || 0));
        }
        return;
      case 'FAINT': if (tgt) sh.hp[tgt.uid] = 0; return;
      default: return;
    }
  }

  function evDelay(ev) {
    switch (ev.type) {
      case 'MOVE_USE': return 460;
      case 'DAMAGE': return 500;
      case 'BOSS_SHIELD_BREAK': return 780;
      case 'SPIRIT_RESONANCE': return 760;
      case 'FAINT': return 760;
      case 'BALL_THROW': return 120;
      case 'BREAK_CHAIN': return ev.chain ? 180 : 60;
      case 'STAGGER': return 480;
      case 'CAUGHT': return 580;
      case 'SWITCH': return 540;
      case 'LEVEL_UP': case 'EVOLUTION_READY': return 600;
      case 'TURN_START': case 'EXP_GAIN': return 130;
      case 'BATTLE_END': return 360;
      default: return 320;
    }
  }
  function logClassFor(ev) {
    if (ev.type === 'DAMAGE') return ev.isRecoil ? '' : (ev.crit ? 'crit' : ev.effectiveness >= 2 ? 'eff' : (ev.effectiveness > 0 && ev.effectiveness < 1) ? 'weak' : '');
    if (ev.type === 'FAINT') return 'faint';
    if (ev.type === 'LEVEL_UP' || ev.type === 'CAUGHT' || ev.type === 'EVOLUTION_READY' || ev.type === 'SPIRIT_RESONANCE' || ev.type === 'BOSS_SHIELD_BREAK' || ev.type === 'ABILITY_TRIGGER') return 'good';
    if (ev.type === 'ERROR' || ev.type === 'RULE_BLOCK') return 'faint';
    if (ev.type === 'BATTLE_END' || ev.type === 'TURN_START' || ev.type === 'WEATHER_CHANGE' || ev.type === 'TERRAIN_CHANGE') return 'sys';
    return '';
  }

  function playSceneEvent(ctx, ev) {
    if (ev.type === 'TURN_START') ctx.burst = {};
    if (ev.type === 'STANCE') (ctx.burst || (ctx.burst = {}))[ev.side] = ev.stance === 'burst';
    var payload = null;
    switch (ev.type) {
      case 'MOVE_USE':
        ctx.pendingMove = ev;
        if (ev.moveCategory === 'status') payload = { type: 'MOVE', side: ev.side, moveType: ev.moveType, effectiveness: 1, crit: false, status: true };
        audio('playMoveSfx', ev.moveType, { effectiveness: 1 });
        break;
      case 'DAMAGE':
        if (!ev.isRecoil) {
          payload = { type: 'MOVE', side: ev.attacker || ev.attackerSide, attacker: ev.attacker || ev.attackerSide, moveType: ev.moveType, category: ev.moveCategory, effectiveness: ev.effectiveness, crit: !!ev.crit, breakthrough: !!(ctx.burst && ctx.burst[ev.attacker || ev.attackerSide]) };
          if (ev.effectiveness >= 2) audio('playSfx', 'super_effective');
          else if (ev.effectiveness < 1) audio('playSfx', 'not_effective');
          else audio('playSfx', 'hit');
          if (ev.crit) audio('playSfx', 'crit');
          if (ev.crit) voice(Math.random() < 0.5 ? 'battle_crit_1' : 'battle_crit_2', { context: 'commentary', priority: 'commentary' });
          else if (ev.effectiveness >= 2) voice(Math.random() < 0.5 ? 'battle_super_1' : 'battle_super_2', { context: 'commentary', priority: 'commentary' });
          else if (ev.effectiveness === 0) voice('battle_immune', { context: 'commentary', priority: 'commentary' });
          else if (ev.effectiveness > 0 && ev.effectiveness < 1 && Math.random() < 0.45) voice('battle_weak', { context: 'commentary', priority: 'commentary' });
        }
        break;
      case 'BOSS_SHIELD_BREAK':
        payload = { type: 'BOSS_SHIELD_BREAK' };
        audio('setIntensity', 2);
        S().stats.shieldBreaks = (S().stats.shieldBreaks || 0) + 1;
        audio('playSfx', 'super_effective');
        break;
      case 'STANCE':
        payload = { type: 'STANCE', side: ev.side, stance: ev.stance };
        audio('playSfx', ev.stance === 'burst' ? 'burst' : 'guard');
        break;
      case 'BREAK_CHAIN':
        if (ev.chain) { payload = { type: 'BREAK_CHAIN', side: 'enemy', chain: ev.chain }; audio('playSfx', 'combo', { pitch: 1 + ev.chain * 0.14 }); }
        break;
      case 'STAGGER':
        payload = { type: 'STAGGER', side: 'enemy' };
        audio('playSfx', 'stagger');
        break;
      case 'SPIRIT_RESONANCE':
        payload = { type: 'SPIRIT_RESONANCE', side: ev.side || 'player' };
        audio('playSfx', 'levelup');
        break;
      case 'BALL_THROW':
        payload = { type: 'THROW_BALL', ballId: ev.ballId, shakes: ev.shakes, success: !!ev.success };
        voice('battle_ball_throw', { context: 'battle', priority: 'normal' });
        break;
      case 'CAUGHT':
        payload = { type: 'CATCH_SUCCESS' };
        voice('battle_caught_1', { context: 'battle', priority: 'high' });
        break;
      case 'FAINT':
        payload = { type: 'FAINT', side: ev.side };
        audio('playSfx', 'faint');
        audio('playCry', ev.speciesId);
        voice(ev.side === 'enemy' ? 'battle_enemy_faint' : 'battle_player_faint', { context: 'commentary', priority: 'commentary' });
        break;
      case 'SWITCH':
        payload = { type: 'SWITCH', side: ev.side, speciesId: ev.speciesId, isShiny: !!ev.isShiny };
        sceneCall('setBattleSpecies', ev.side, ev.speciesId, !!ev.isShiny);
        audio('playCry', ev.speciesId);
        break;
      case 'LEVEL_UP':
        payload = { type: 'LEVEL_UP', side: 'player' };
        audio('playSfx', 'levelup');
        voice('battle_levelup', { context: 'battle', priority: 'normal' });
        break;
      case 'EVOLUTION_READY':
        voice('evo_ready', { context: 'evolution', priority: 'high' });
        break;
      case 'HEAL':
        payload = { type: 'HEAL', side: ev.side || 'player' };
        audio('playSfx', 'heal');
        break;
      case 'STATUS_APPLY':
        payload = { type: 'STATUS', side: ev.side, status: ev.status };
        break;
      default: break;
    }
    if (payload) {
      var p = sceneCall('playBattleEvent', payload);
      if (p && typeof p.then === 'function') return Promise.race([p, nap(ctx, ev.type === 'BALL_THROW' ? 8000 : 1900, true)]);
    }
    return Promise.resolve();
  }

  function collectSummary(ctx, ev) {
    var se = ctx.session, sm = ctx.summary;
    if (ev.type === 'EXP_GAIN') {
      var m = se.playerParty[ev.partyIndex];
      if (m) sm.exp[m.uid] = (sm.exp[m.uid] || 0) + ev.exp;
    } else if (ev.type === 'LEVEL_UP') {
      var m2 = se.playerParty[ev.partyIndex];
      if (m2) {
        sm.levels[m2.uid] = (sm.levels[m2.uid] || 0) + (ev.newLevel - ev.oldLevel);
        G().notify('EVOLVE_OR_TRAIN', { levels: ev.newLevel - ev.oldLevel, train: true });
        if (Array.isArray(ev.pendingLearnMoves) && ev.pendingLearnMoves.length) {
          ev.pendingLearnMoves.forEach(function (mv) { sm.pendingLearn.push({ uid: m2.uid, move: mv }); });
        }
      }
    } else if (ev.type === 'EVOLUTION_READY') {
      var m3 = se.playerParty[ev.partyIndex];
      if (m3 && ev.options && ev.options.length) sm.evolveReady[m3.uid] = ev.options;
    }
  }

  async function playEvents(ctx, events) {
    var bt = UI().battle;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.text && ev.type !== 'TURN_START') bt.log(esc(ev.text), logClassFor(ev));
      collectSummary(ctx, ev);
      shadowApply(ctx, ev);
      // Một hiệu ứng lỗi không được phép giữ kẹt cả trận.
      try { await playSceneEvent(ctx, ev); } catch (err) { if (global.console) console.warn('[PKVN] Bỏ qua hiệu ứng', ev.type, err); }
      refreshBattleView();
      if (ev.type === 'ITEM_TRIGGER' && ev.itemId) audio('playSfx', 'confirm');
      await nap(ctx, evDelay(ev) / (bt.speed || 1));
    }
  }
  // Nhịp chờ có thể bỏ qua bằng Space/Enter hoặc nút Bỏ qua, tới hết lượt đang phát.
  function nap(ctx, ms, keep) {
    if (ctx.skip) return sleep(keep ? Math.min(ms, 900) : 16);
    return new Promise(function (done) {
      var timer = setTimeout(end, ms);
      function end() { clearTimeout(timer); var i = ctx.naps.indexOf(cut); if (i >= 0) ctx.naps.splice(i, 1); done(); }
      function cut() { if (keep) { clearTimeout(timer); timer = setTimeout(end, 900); } else end(); }
      ctx.naps.push(cut);
    });
  }
  function skipTurn() {
    var ctx = M.battle; if (!ctx || !ctx.busy || ctx.skip) return false;
    ctx.skip = true;
    sceneCall('setBattleSpeed', 3);
    ctx.naps.slice().forEach(function (f) { f(); });
    return true;
  }
  function turnDone(ctx) {
    if (ctx.skip) { ctx.skip = false; sceneCall('setBattleSpeed', UI().battle.speed || 1); }
  }

  async function doAction(action) {
    var ctx = M.battle; if (!ctx || ctx.busy || ctx.ended) return;
    var se = ctx.session;
    ctx.busy = true; UI().battle.setBusy(true);
    ctx.shadow = snapshotShadow(ctx);
    var events = se.executeTurn(action) || [];
    await playEvents(ctx, events);
    ctx.shadow = null;
    var blocked = events.some(function (e) { return e.type === 'RULE_BLOCK' || e.type === 'ERROR'; }) && !events.some(function (e) { return e.type === 'TURN_START'; });
    if (action.type === 'THROW_BALL' && !blocked && se.winner !== 'caught') {
      sceneCall('playBattleEvent', { type: 'CATCH_FAIL' });
      voice('battle_catch_fail', { context: 'commentary', priority: 'commentary' });
    }
    G().recountDex(S());
    turnDone(ctx);
    refreshBattleView();
    ctx.busy = false; UI().battle.setBusy(false);
    if (se.finished) { await sleep(300); finishBattle(); return; }
    if (se.needsPlayerSwitch) {
      UI().battle.setTab('team');
      toast(se.pendingPivotSwitch ? '⚡ Chọn đồng đội luân chuyển vào sân!' : 'Hãy chọn Pokémon tiếp theo!', 'gold');
    } else if (!blocked) {
      UI().battle.setTab('fight');
    }
  }

  async function doSwitch(i) {
    var ctx = M.battle; if (!ctx || ctx.busy || ctx.ended) return;
    var se = ctx.session;
    if (se.needsPlayerSwitch) {
      ctx.busy = true; UI().battle.setBusy(true);
      ctx.shadow = snapshotShadow(ctx);
      var ev0 = se.forcePlayerSwitch(i) || [];
      await playEvents(ctx, ev0);
      ctx.shadow = null;
      turnDone(ctx);
      refreshBattleView();
      ctx.busy = false; UI().battle.setBusy(false);
      if (se.finished) { await sleep(300); finishBattle(); return; }
      if (se.needsPlayerSwitch) UI().battle.setTab('team');
      else UI().battle.setTab('fight');
      return;
    }
    doAction({ type: 'SWITCH', partyIndex: i });
  }

  /* ---- Kết thúc trận & Phần thưởng ---- */
  function monSprite(id, size) { return global.renderPokemonSpriteHTML(id, size); }
  function finishBattle() {
    var ctx = M.battle; if (!ctx || ctx.ended) return;
    ctx.ended = true;
    var se = ctx.session, cfg = ctx.cfg, s = S(), g = G(), B = UI().battle;
    var lines = [], title = '', win = false, sprite = '', sub = '';
    var winner = se.winner;
    advanceJourney(s, winner, cfg.provinceId || s.provinceId);
    audio('setIntensity', 0);
    s.stats.bestCombo = Math.max(s.stats.bestCombo || 0, se.bestChain || 0);
    var gains = ctx.summary;

    function expLines() {
      var out = [];
      se.playerParty.forEach(function (m) {
        if (gains.exp[m.uid]) {
          out.push('⭐ ' + esc(monNm(m)) + ' +' + fmt(gains.exp[m.uid]) + ' EXP' + (gains.levels[m.uid] ? ' • <b class="gold">lên Lv ' + m.level + '</b>' : ''));
        }
      });
      return out;
    }

    var pendingEvo = [];
    Object.keys(gains.evolveReady).forEach(function (uid) { pendingEvo.push({ uid: uid, options: gains.evolveReady[uid] }); });
    var pendingLearn = (gains.pendingLearn || []).slice();
    var avgEnemyLv = Math.round(se.enemyParty.reduce(function (a, m) { return a + m.level; }, 0) / Math.max(1, se.enemyParty.length));

    function blackout() {
      var lost = Math.min(s.money, Math.max(0, Math.round(s.money * 0.08)));
      s.money -= lost; g.healParty(s); g.advance(s, 1);
      var out = ['🏥 Bạn được đưa về Trung Tâm Pokémon gần nhất và hồi phục toàn đội.'];
      if (lost) out.push('₫ −' + fmt(lost) + ' (chi phí y tế)');
      return out;
    }

    if (cfg.kind === 'tournament') {
      handleTournamentResult(ctx, winner === 'player');
      return;
    }
    if (cfg.kind === 'battle_tower') {
      handleBattleTowerResult(ctx, winner === 'player');
      return;
    }

    if (cfg.kind === 'apex_sanctum') {
      var boss = se.enemyParty[0];
      var pid = cfg.provinceId || s.provinceId;
      if (winner === 'caught') {
        var cMon = se.getCaughtPokemon() || boss;
        cMon.caughtProvinceId = pid; cMon.caughtDay = g.totalDays(s);
        var rC = g.addMon(s, cMon, true);
        s.conqueredSanctums[pid] = true;
        announceQuests(g.notify('CAPTURE', { speciesId: cMon.speciesId, types: cMon.types || SP(cMon.speciesId).types }));
        announceQuests(g.notify('APEX_SANCTUM_CLEARED', { provinceId: pid }));
        g.addRating(60);
        s.money += 18000;
        s.stats.caught++; s.stats.wins++;
        win = true;
        title = '🔱 CHINH PHỤC BÍ CẢNH & THU PHỤC THẦN THÚ!';
        sprite = monSprite(cMon.speciesId, 118);
        sub = '<b>' + esc(monNm(cMon)) + '</b> Lv ' + cMon.level + ' đã quy phục và gia nhập ' + (rC.where === 'party' ? 'đội hình' : 'Kho PC') + '!';
        lines = expLines();
        lines.push('🔱 Đã khai ấn Bí Cảnh Thần Thú tỉnh <b>' + esc((PV(pid) || {}).name || pid) + '</b>!');
        lines.push('₫ +18.000 • ⭐ +60 Điểm Trình Độ');
        audio('playMusic', 'champion');
        sceneCall('playBattleEvent', { type: 'VICTORY' });
        voice('battle_caught_new_dex', { context: 'battle', priority: 'high' });
      } else if (winner === 'player') {
        var fresh = !s.conqueredSanctums[pid], daily = g.firstToday(s, 'apex_' + pid);
        s.conqueredSanctums[pid] = true;
        announceQuests(g.notify('APEX_SANCTUM_CLEARED', { provinceId: pid }));
        var apexPay = fresh ? [15000, 40, 2] : daily ? [6000, 8, 1] : [1500, 0, 0];
        s.money += apexPay[0]; g.addRating(apexPay[1]); if (apexPay[2]) g.addItem(s, 'rare_candy', apexPay[2]);
        s.stats.wins++;
        win = true;
        title = '🔱 ĐÃ KHUẤT PHỤC THẦN THÚ BÍ CẢNH!';
        sprite = monSprite(boss.speciesId, 112);
        sub = 'Bạn đã đánh bại ' + esc(monNm(boss)) + ' qua cả 2 Pha! (Có thể mở lại Bí Cảnh để ném bóng thu phục bất cứ lúc nào).';
        lines = expLines();
        lines.push('₫ +' + fmt(apexPay[0]) + (apexPay[1] ? ' • ⭐ +' + apexPay[1] + ' Điểm Trình Độ' : '') + (apexPay[2] ? ' • 🍬 +' + apexPay[2] + ' Kẹo Kinh Nghiệm' : '') + (fresh ? '' : ' (thưởng tái đấu)'));
        audio('playMusic', 'victory');
        sceneCall('playBattleEvent', { type: 'VICTORY' });
        voice('res_win_guardian', { context: 'result', guardian: true, priority: 'high' });
      } else {
        title = '😵 Thất bại trước Thần Thú Hộ Quốc…';
        sub = 'Khiên Linh Khí quá mạnh — hãy bồi dưỡng EV, Bí kíp TM hoặc dùng Ẩm thực đặc sản rồi thử lại!';
        win = false;
        lines = blackout();
        voice('res_lose', { context: 'result', priority: 'high' });
      }
    } else if (cfg.kind === 'wild') {
      var en = se.enemyParty[0];
      var link = g.chainResult(s, en.speciesId, winner);
      if (winner === 'caught') {
        var mon = se.getCaughtPokemon() || en;
        mon.caughtProvinceId = s.provinceId; mon.caughtDay = g.totalDays(s);
        var r = g.addMon(s, mon, true);
        announceQuests(g.notify('CAPTURE', { speciesId: mon.speciesId, types: mon.types || SP(mon.speciesId).types }));
        var bonus = r.isNew ? (SP(mon.speciesId).tier === 'legendary' || SP(mon.speciesId).tier === 'mythical' ? 40 : 6) : 1;
        g.addRating(bonus);
        s.stats.caught++;
        win = true; title = '🎉 Thu phục thành công!';
        sprite = monSprite(mon.speciesId, 112);
        sub = '<b>' + esc(monNm(mon)) + '</b> Lv ' + mon.level + (mon.isShiny ? ' ✨ (Shiny!)' : '') + ' đã gia nhập ' + (r.where === 'party' ? 'đội hình' : 'Kho PC') + '.';
        lines.push(r.isNew ? '📖 <b class="gold">Loài mới được ghi vào Pokédex!</b> (' + s.caughtCount + ' / 1.025)' : '📖 Đã có trong Pokédex — nhận thêm điểm sưu tầm.');
        lines.push('⭐ +' + bonus + ' Điểm Trình Độ');
        if (link.n >= 2) lines.push('🔗 <b class="gold">Chuỗi bắt ×' + link.n + '</b> • Tỉ lệ Shiny ×' + String(g.chainBonus(s, link.id).shiny.toFixed(1)).replace('.', ',') + (link.n >= 3 ? ' • chỉ số bẩm sinh cao hơn' : ''));
        audio('playMusic', 'victory');
        voice(r.isNew ? 'battle_caught_new_dex' : 'battle_caught_1', { context: 'battle', priority: 'high' });
      } else if (winner === 'player') {
        var money = Math.round(avgEnemyLv * 14 * (0.8 + Math.random() * 0.4));
        s.money += money; g.addRating(avgEnemyLv > g.partyAvgLevel(s) + 3 ? 2 : 1);
        s.stats.wins++; s.stats.wildWins++;
        announceQuests(g.notify('WIN_WILD', { speciesId: en.speciesId, types: en.types || SP(en.speciesId).types }));
        win = true; title = '🏆 Chiến thắng!'; sub = 'Bạn đã đánh bại ' + esc(monNm(en)) + ' hoang dã.';
        lines = expLines(); lines.push('₫ +' + fmt(money)); lines.push('⭐ +1 Điểm Trình Độ');
        audio('playMusic', 'victory');
        voice('res_win_wild', { context: 'result', priority: 'high' });
      } else if (winner === 'fled') {
        title = '🏃 Đã thoát an toàn'; sub = 'Bạn đã bỏ chạy khỏi Pokémon hoang dã.'; win = true;
        voice('res_fled', { context: 'result', priority: 'normal' });
      } else {
        title = '😵 Thất bại…'; win = false; lines = blackout(); voice('res_lose', { context: 'result', priority: 'high' });
      }
    } else {
      /* Đấu Huấn luyện viên / Kình địch / Hội Hắc Long Mạch / Thủ lĩnh */
      if (winner === 'player') {
        var mult = cfg.guardian ? 1.85 : (cfg.isSyndicate ? 1.55 : 1.0);
        var money2 = Math.round(avgEnemyLv * 45 * Math.max(1, se.enemyParty.length) * mult);
        var again = !g.firstToday(s, 'duel_' + (cfg.questId || (cfg.guardian ? 'g_' + s.provinceId : cfg.enemyName)));
        if (again) money2 = Math.round(money2 * 0.25);
        s.money += money2;
        var rp = again ? 1 : cfg.guardian ? 28 : (cfg.isSyndicate ? 18 : 9);
        g.addRating(rp);
        s.stats.wins++; s.stats.trainerWins++;
        win = true; title = '🏆 Đánh bại ' + esc(cfg.enemyName) + '!'; sub = esc(cfg.enemyTitle || '');
        lines = expLines(); lines.push('₫ +' + fmt(money2) + (again ? ' (đấu lại trong ngày)' : '')); lines.push('⭐ +' + rp + ' Điểm Trình Độ');
        if (cfg.questId) {
          s.defeatedLocal[cfg.questId] = true;
          if (cfg.isSyndicate) s.clearedSyndicate[s.provinceId] = true;
          announceQuests(g.notify('DUEL', { questId: cfg.questId }));
        }
        if (cfg.guardian) {
          announceQuests(g.notify('GUARDIAN', {}));
          g.addItem(s, 'relic_' + s.provinceId, 1);
          if (g.awardBadge(s, s.provinceId)) {
            lines.push('🏅 <b class="gold">Ấn Chương Tỉnh ' + esc(PV(s.provinceId).name) + '</b> (' + s.badges.length + ' / 64)');
            lines.push('🔱 Đã nhận <b>Tín Vật Địa Linh</b> — mở khóa cổng Bí Cảnh Thần Thú 2 Pha!');
            audio('playSfx', 'quest_complete');
          }
        }
        lines.push('📜 Hãy mở Sổ Nhiệm Vụ để nhận thưởng nhiệm vụ!');
        audio('playMusic', 'victory');
        voice(cfg.guardian ? 'res_win_guardian' : 'res_win_trainer', { context: 'result', guardian: !!cfg.guardian, priority: 'high' });
      } else {
        title = '😵 Thất bại…'; win = false; sub = esc(cfg.enemyName) + ' đã chiến thắng.'; lines = blackout(); voice('res_lose', { context: 'result', priority: 'high' });
      }
    }

    s.stats.battles = (s.stats.battles || 0) + 1;
    /* Tăng độ thân mật cho đồng đội vừa tham chiến chiến thắng */
    if (win) {
      se.playerParty.forEach(function (m) { if (m.currentHp > 0) m.friendship = clamp((m.friendship || 80) + 3, 0, 255); });
    }
    g.recountDex(s);
    g.save();
    B.result({
      win: win, title: title, sub: sub, sprite: sprite, lines: lines,
      buttons: [{ label: 'Tiếp tục hành trình', cls: 'btn-primary', fn: function () { closeBattle(pendingEvo, null, pendingLearn); } }]
    });
  }

  function closeBattle(pendingEvo, afterCb, pendingLearn) {
    UI().battle.close();
    M.battle = null;
    M.encounterLockUntil = Date.now() + 1500;
    UI().setMode('OVERWORLD');
    if (M.preBattleMode === 'MAP') enterMap(); else enterOverworld({ playerPos: M.lastPos || undefined });
    afterStateChange();

    var learnQueue = (pendingLearn || []).slice();
    var evoQueue = (pendingEvo || []).slice();

    function nextEvo() {
      if (!evoQueue.length) { if (typeof afterCb === 'function') afterCb(); return; }
      var e = evoQueue.shift();
      var f = G().findMon(S(), e.uid);
      if (!f) { nextEvo(); return; }
      var opts = e.options || (e.to ? [{ id: e.to }] : []);
      if (!opts.length) { nextEvo(); return; }
      UI().promptEvolution(e.uid, opts, null, function () { nextEvo(); });
    }
    function nextLearn() {
      if (!learnQueue.length) { nextEvo(); return; }
      var item = learnQueue.shift();
      var f = G().findMon(S(), item.uid);
      if (!f || !UI().promptLearnMove) { nextLearn(); return; }
      UI().promptLearnMove(f.mon, item.move, function () { afterStateChange(); nextLearn(); });
    }
    nextLearn();
  }

  /* ---- Hoang dã & Đàn Di Cư ---- */
  function startWildBattle(info, level) {
    var s = S();
    if (!s || M.battle || M.mode !== 'OVERWORLD') { sceneCall('resume'); return; }
    if (UI().modals.length || Date.now() < M.encounterLockUntil || ($id('dialog-root') && $id('dialog-root').children.length)) { sceneCall('resume'); return; }
    // Chỉ bốc thăm một lần. Loài, màu hiếm và nhãn di cư phải cùng một lần gặp.
    var rolled = info && (info.speciesId || info.id) ? info : G().rollWild(s, s.provinceId);
    var speciesId = rolled.speciesId || rolled.id;
    var avg = G().partyAvgLevel(s);
    var range = G().wildRange(avg), link = G().chainBonus(s, speciesId);
    var lv = clamp(Math.round(level || (info && info.level) || rolled.level || avg), Math.max(2, Math.round(range[0])), Math.round(range[1])) + link.level;
    var sp = SP(speciesId);
    if (sp && (sp.tier === 'legendary' || sp.tier === 'mythical')) lv = clamp(Math.max(lv, Math.round(avg + 4)), avg < 15 ? 10 : 25, 100);
    var shiny = !!rolled.isShiny;
    var ivs = null;
    if (link.perfect) {
      ivs = {};
      ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].sort(function () { return Math.random() - 0.5; }).slice(0, link.perfect).forEach(function (k) { ivs[k] = 31; });
    }
    var enemy = makeEnemy(speciesId, lv, { isShiny: shiny, provinceId: s.provinceId, ivs: ivs });
    M.preBattleMode = 'OVERWORLD';
    audio('playSfx', 'encounter');
    startBattle({
      kind: 'wild', isWild: true, playerParty: s.party, enemyParty: [enemy],
      banner: (link.n ? '🔗 Chuỗi ×' + link.n + ' — ' : rolled.isOutbreak ? '🌊 Đàn Di Cư — ' : 'Pokémon hoang dã — ') + (PV(s.provinceId) || {}).name,
      aiTier: 1
    });
  }

  /* ---- Đấu NPC, Kình địch, Hội Hắc Long Mạch, Thủ lĩnh & Bí Cảnh Thần Thú 2 Pha ---- */
  function findQuestById(id) { var all = G().allQuests(); for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
  function buildTrainerTeam(opp, scaleUp) {
    var s = S(), avg = G().partyAvgLevel(s);
    var lv = Math.max(opp.level || 10, Math.round(avg * (scaleUp ? 1.0 : 0.92)));
    lv = clamp(lv, 5, 100);
    var ids = (opp.speciesIds || opp.teamSpeciesIds || [25]).slice(0, 6);
    return ids.map(function (id, i) {
      var l = clamp(lv + (i === ids.length - 1 ? 3 : 0) - (ids.length - 1 - i > 2 ? 1 : 0), 3, 100);
      return makeEnemy(id, l, { tier: tierForLevel(l, !!scaleUp), provinceId: s.provinceId });
    });
  }
  A.questDuel = function (qid) {
    var q = findQuestById(qid), s = S();
    if (!q) { toast('Không tìm thấy nhiệm vụ.', 'bad'); return; }
    if (q.provinceId !== s.provinceId) { toast('Hãy đến ' + esc(PV(q.provinceId).name) + ' để khiêu chiến!', 'bad'); return; }
    var opp = (q.target && q.target.duelOpponent) || {};
    var guardian = q.type === 'GUARDIAN_BOSS_DUEL';
    var syndicate = q.type === 'DARK_SYNDICATE_BATTLE';
    var rival = q.type === 'RIVAL_ENCOUNTER';
    var enemyParty = buildTrainerTeam(opp, guardian || syndicate || rival);
    M.preBattleMode = 'OVERWORLD';
    var prefix = guardian ? '⭐ Thủ Lĩnh — ' : (syndicate ? '⚡ Hội Hắc Long Mạch — ' : (rival ? '🔥 Kình Địch — ' : 'Đấu tay đôi — '));
    startBattle({
      kind: 'trainer', isWild: false, playerParty: s.party, enemyParty: enemyParty,
      enemyName: opp.name || 'Đối thủ', enemyTitle: opp.title || '', enemyQuote: opp.quote || '',
      aiTier: guardian ? 4 : ((syndicate || rival) ? 3 : 2),
      questId: q.id, guardian: guardian, isSyndicate: syndicate,
      banner: prefix + (opp.name || '')
    });
  };
  function startGuardianBattle() {
    var s = S(), pv = PV(s.provinceId), qs = G().questsOf(s.provinceId), q = null;
    qs.forEach(function (x) { if (x.type === 'GUARDIAN_BOSS_DUEL') q = x; });
    if (q) { A.questDuel(q.id); return; }
    var gt = pv.guardianTrainer || {};
    startBattle({
      kind: 'trainer', isWild: false, playerParty: s.party,
      enemyParty: buildTrainerTeam({ level: (pv.recommendedLv || [10, 20])[1], speciesIds: gt.teamSpeciesIds }, true),
      enemyName: gt.name, enemyTitle: gt.title, enemyQuote: gt.quote, aiTier: 4, guardian: true,
      banner: '⭐ Thủ Lĩnh — ' + gt.name
    });
  }

  A.startApexSanctum = function (pid, forceUnlock) {
    var s = S(), g = G();
    pid = pid || s.provinceId;
    var pv = PV(pid);
    if (!pv || !pv.apexSanctum) { toast('Tỉnh này chưa có dữ liệu Bí Cảnh Thần Thú.', 'bad'); return false; }
    if (!forceUnlock && s.provinceId !== pid) {
      toast('Hãy di chuyển tới <b>' + esc(pv.name) + '</b> để khai mở Bí Cảnh Thần Thú!', 'bad');
      return false;
    }
    var gate = g.canOpenApexSanctum(s, pid);
    if (!forceUnlock && !gate.ok) {
      toast('🔒 ' + esc(gate.reason), 'bad');
      return false;
    }
    var sanc = pv.apexSanctum;
    var apId = (sanc.apexSpeciesIds && sanc.apexSpeciesIds[0]) || 150;
    var bossLv = clamp(Math.max(sanc.bossLevel || 68, Math.round(g.partyAvgLevel(s) + 3)), 45, 96);
    var boss = makeEnemy(apId, bossLv, { tier: 'tier_A', provinceId: pid });
    M.preBattleMode = M.mode === 'MAP' ? 'MAP' : 'OVERWORLD';
    startBattle({
      kind: 'apex_sanctum',
      provinceId: pid,
      isWild: true,
      isApexBoss: true,
      isApexSanctum: true,
      playerParty: s.party,
      enemyParty: [boss],
      enemyName: sanc.name,
      arenaName: sanc.name,
      aiTier: 4,
      banner: '🔱 ' + sanc.name + ' — Thần Thú ' + monNm(boss)
    });
    return true;
  };

  A.gotoLandmark = function (q) {
    var s = S(); if (!q) return;
    if (M.mode !== 'OVERWORLD') enterOverworld();
    var lm = (PV(s.provinceId).landmarks || []).filter(function (l) { return l.id === (q.target && q.target.landmarkId) || l.name === q.landmarkName; })[0];
    if (lm && global.Voyage.go(lm.id)) return;
    toast('📍 Hãy đi tới <b>' + esc(q.landmarkName) + '</b> (công trình kỳ quan có nhãn gọn tinh tế) rồi nhấn <b>E</b> để ghé thăm.', 'gold');
    if (!M.sceneReady || !SCENE() || typeof SCENE().setMode !== 'function') {
      UI().showDialog({ who: 'Hướng Dẫn', say: 'Cảnh 2.5D chưa khả dụng. Bạn có thể xác nhận đã tới ' + q.landmarkName + ' để hoàn thành nhiệm vụ.', actions: [{ label: 'Xác nhận đã tới', cls: 'btn-primary', fn: function () { onInteract({ kind: 'landmark', landmarkId: lm && lm.id, name: q.landmarkName }); } }, { label: 'Đóng' }] });
    }
  };

  /* ======================================================================
     GIẢI ĐẤU 64 TỈNH, GIẢI THẾ GIỚI & THÁP THỬ THÁCH ĐẠI VIỆT (GIỮ 100% BUILD)
     ====================================================================== */
  function cloneForTournament(orig, cap) {
    var B = BAT();
    var targetLv = Math.min(orig.level, cap || 100);
    var c = B.createPokemonInstance(orig.speciesId, targetLv, {
      uid: orig.uid,
      nickname: orig.nickname,
      isShiny: !!orig.isShiny,
      heldItem: orig.heldItem || null,
      competitiveTier: orig.competitiveTier || 'wild',
      preserveBuild: true,
      ivs: orig.ivs ? Object.assign({}, orig.ivs) : undefined,
      evs: orig.evs ? Object.assign({}, orig.evs) : undefined,
      nature: orig.nature,
      ability: orig.ability,
      friendship: orig.friendship,
      moves: Array.isArray(orig.moves) ? orig.moves.map(function (m) { return Object.assign({}, m); }) : undefined
    });
    if (B.healPokemonFull) B.healPokemonFull(c); else { c.currentHp = c.maxHp; c.status = null; }
    return c;
  }

  A.fightTournamentRound = function () {
    var s = S(), T = TOUR(), act = s.activeTournament;
    if (!act) { toast('Bạn chưa ghi danh giải đấu nào.', 'bad'); return; }
    var nm = T.getNextMatch(s);
    if (!nm) { toast('Không có trận đấu kế tiếp.', 'bad'); return; }
    var team = (act.teamUids || []).map(function (u) { var f = G().findMon(s, u); return f ? cloneForTournament(f.mon, act.levelCap || 100) : null; }).filter(Boolean);
    if (!team.length) { toast('Đội hình dự giải không hợp lệ.', 'bad'); return; }
    var enemy = nm.team.map(function (t) { return makeEnemy(t.speciesId, t.level, { tier: nm.competitiveTier || 'tier_C', heldItem: t.heldItem, ability: t.ability, nature: t.nature, moves: t.moves, provinceId: act.provinceId }); });
    M.preBattleMode = 'OVERWORLD';
    M.tourNm = nm;
    startBattle({
      kind: 'tournament', isWild: false, isTournament: true, isWorld: !!nm.isWorld, tier: nm.tier,
      playerParty: team, enemyParty: enemy, enemyName: nm.opponent.name,
      enemyTitle: (nm.opponent.title || '') + ' ' + (nm.opponent.flag || ''),
      enemyQuote: nm.opponent.quote, aiTier: nm.aiTier || 3, noExp: true, arenaName: nm.venue || act.venue,
      banner: (nm.isWorld ? '🌏 ' : '🏆 ') + nm.tournamentName + ' — ' + nm.roundName
    });
  };

  function handleTournamentResult(ctx, won) {
    var s = S(), g = G(), T = TOUR(), act = s.activeTournament, cfg = ctx.cfg, B = UI().battle;
    var nm = M.tourNm, round = nm && nm.roundName;
    var tid = act.tournamentId, tier = act.tier, isWorld = act.isWorld, tname = act.tournamentName;
    var lines = [], expMsg = [];
    if (won) {
      var avgLv = Math.round(cfg.enemyParty.reduce(function (a, m) { return a + m.level; }, 0) / cfg.enemyParty.length);
      var xp = Math.max(30, Math.round(avgLv * avgLv / 3));
      (act.teamUids || []).forEach(function (u) {
        var f = g.findMon(s, u);
        if (f && f.mon.level < 100) {
          var r = g.grantExp(f.mon, xp);
          if (r.levelsGained) expMsg.push('⭐ ' + esc(monNm(f.mon)) + ' lên Lv ' + f.mon.level + '!');
        }
      });
    }
    var res = T.reportMatchResult(s, won);
    g.recountDex(s);
    var title, sub = '', win = won, buttons, sprite = '';
    var afterCb = function () { UI().openTournaments('open'); };
    if (res.finished && res.champion) {
      announceQuests(g.notify('WIN_TOURNAMENT', { tournamentId: tid, tier: tier, isWorld: !!isWorld }));
      s.stats.tournamentsWon = (s.stats.tournamentsWon || 0) + 1;
      g.addRating(0);
      title = isWorld ? '🌏🏆 NHÀ VÔ ĐỊCH THẾ GIỚI!' : '🏆 VÔ ĐỊCH ' + esc(tname).toUpperCase() + '!';
      sub = esc(tname) + (isWorld ? ' • Đại Sân Vận Động Quốc Tế Việt Nam' : '');
      lines.push('🎖 Cúp ' + (isWorld ? 'Thế Giới' : 'Hạng ' + tier) + ' đã được thêm vào tủ cúp!');
      var rw = res.reward || {};
      if (rw.money) lines.push('₫ +' + fmt(rw.money));
      if (rw.ratingPts) lines.push('⭐ +' + fmt(rw.ratingPts) + ' Điểm Trình Độ');
      (rw.items || []).forEach(function (i) { lines.push('🎁 ' + esc(g.itemInfo(i.id).name) + ' ×' + (i.qty || 1)); });
      lines = lines.concat(expMsg);
      audio('playMusic', isWorld ? 'champion' : 'victory');
      voice(isWorld ? 'res_world_champion' : 'res_tour_champion', { context: 'result', isWorld: !!isWorld, isTournament: true, priority: 'high' });
      sceneCall('playBattleEvent', { type: isWorld ? 'CHAMPION' : 'VICTORY' });
      if (isWorld) lines.push('🏛 Tên bạn đã được khắc vào Bảng Vinh Danh Nhà Vô Địch Thế Giới!');
      afterCb = function () { UI().openTournaments(isWorld ? 'world' : 'open'); };
      buttons = [{ label: isWorld ? '🎆 Nhận Cúp Vô Địch' : 'Nhận Cúp', cls: 'btn-primary', fn: function () { closeBattle([], afterCb); } }];
    } else if (res.finished) {
      title = '😢 Bị loại ở ' + esc(res.eliminatedAtRound || round || 'vòng đấu');
      sub = esc(tname);
      var cons = res.reward || {};
      if (cons.money) lines.push('₫ +' + fmt(cons.money) + ' (thưởng khuyến khích)');
      if (cons.ratingPts) lines.push('⭐ +' + cons.ratingPts + ' Điểm Trình Độ');
      lines.push('🔓 Khóa độc quyền đã mở — bạn có thể di chuyển hoặc ghi danh giải khác.');
      lines.push('Đội hình được hồi phục sau giải.'); g.healParty(s);
      playExploreMusic(s);
      voice('res_lose', { context: 'result', isTournament: true, priority: 'high' });
      win = false;
      buttons = [{ label: 'Rời đấu trường', cls: 'btn-primary', fn: function () { closeBattle([], afterCb); } }];
    } else {
      title = '✅ Thắng ' + esc(round || 'vòng này') + '!';
      var nx = res.nextMatch;
      sub = nx ? 'Vòng kế tiếp: <b class="gold">' + esc(nx.roundName) + '</b> gặp <b>' + esc(nx.opponent.name) + '</b> ' + esc(nx.opponent.flag || '') : '';
      lines = expMsg.slice();
      lines.push('⏳ Thời gian trôi 1 buổi — ' + esc(g.clockText(s, true)));
      lines.push('Đội hình thi đấu được hồi sức đầy đủ trước trận kế tiếp.');
      audio('playMusic', 'victory');
      voice('res_tour_round_win', { context: 'result', isTournament: true, priority: 'high' });
      buttons = [{ label: '▶ Tới vòng kế tiếp', cls: 'btn-primary', fn: function () { closeBattle([], afterCb); } }];
    }
    g.save();
    B.result({ win: win, title: title, sub: sub, lines: lines, buttons: buttons, sprite: sprite });
    onTimePassedLite();
  }

  /* ---- Tháp Thử Thách Đại Việt (Battle Tower 3v3 Lv 50) ---- */
  A.fightBattleTower = function () {
    var s = S(), T = TOUR();
    if (!T || !T.startBattleTower) { toast('Tháp Đại Việt chưa sẵn sàng.', 'bad'); return false; }
    if (s.activeTournament) { toast('🔒 Hãy hoàn tất giải đấu đang tham dự trước khi leo Tháp.', 'bad'); return false; }
    if (s.party.length < 3) { toast('Cần tối thiểu 3 Pokémon trong đội hình để leo Tháp Thử Thách Đại Việt (3v3)!', 'bad'); return false; }

    var uids = s.party.slice(0, 3).map(function (m) { return m.uid; });
    if (!s.battleTower || !s.battleTower.active) {
      var stRes = T.startBattleTower(s, uids);
      if (!stRes.ok) { toast('🚫 ' + esc(stRes.reason || stRes.error || 'Không thể mở Tháp.'), 'bad'); return false; }
    }
    var nm = T.getNextBattleTowerMatch(s);
    if (!nm) { toast('Không tạo được đối thủ Tháp Đại Việt.', 'bad'); return false; }

    var cap = nm.levelCap || 50;
    var team = uids.map(function (u) {
      var f = G().findMon(s, u);
      if (!f) return null;
      var c = cloneForTournament(f.mon, cap);
      if (c.level < cap) {
        c = BAT().createPokemonInstance(f.mon.speciesId, cap, {
          uid: f.mon.uid, nickname: f.mon.nickname, isShiny: !!f.mon.isShiny, heldItem: f.mon.heldItem || null,
          preserveBuild: true, ivs: f.mon.ivs, evs: f.mon.evs, nature: f.mon.nature, ability: f.mon.ability, moves: f.mon.moves
        });
        BAT().healPokemonFull(c);
      }
      return c;
    }).filter(Boolean);

    var enemy = (nm.team || []).map(function (t) {
      return makeEnemy(t.speciesId, t.level || cap, { tier: nm.competitiveTier || 'tier_A', heldItem: t.heldItem, ability: t.ability, nature: t.nature, moves: t.moves });
    });

    M.preBattleMode = M.mode === 'MAP' ? 'MAP' : 'OVERWORLD';
    M.towerNm = nm;
    startBattle({
      kind: 'battle_tower', isWild: false, isTournament: true, tier: (nm.floor >= 7 ? 'A' : 'B'),
      playerParty: team, enemyParty: enemy,
      enemyName: nm.opponent.name, enemyTitle: nm.opponent.title || ('Cao Thủ Tầng ' + nm.floor),
      enemyQuote: nm.opponent.quote || 'Muốn bước lên tầng cao hơn, hãy vượt qua đội hình tinh nhuệ của ta!',
      aiTier: nm.aiTier || 4, noExp: true,
      arenaName: 'Tháp Thử Thách Đại Việt • Tầng ' + nm.floor,
      banner: '🏯 Tháp Đại Việt — Tầng ' + nm.floor + ' • ' + nm.opponent.name
    });
    return true;
  };

  function handleBattleTowerResult(ctx, won) {
    var s = S(), g = G(), T = TOUR(), B = UI().battle;
    var res = T.reportBattleTowerResult(s, won);
    var lines = [], title = '', sub = '', buttons = [];
    if (won) {
      title = '🏯 VƯỢT QUA TẦNG ' + res.clearedFloor + ' THÁP ĐẠI VIỆT!';
      sub = 'Chuỗi thắng liên tiếp: <b class="gold">' + res.streak + ' tầng</b> • Kỷ lục: <b>' + res.bestStreak + ' tầng</b>';
      var rw = res.reward || {};
      if (rw.money) lines.push('₫ +' + fmt(rw.money));
      if (rw.ratingPts) lines.push('⭐ +' + fmt(rw.ratingPts) + ' Điểm Trình Độ');
      (rw.items || []).forEach(function (i) { lines.push('🎁 Phần thưởng mốc tầng: <b>' + esc(g.itemInfo(i.id).name) + '</b> ×' + (i.qty || 1)); });
      audio('playMusic', 'victory');
      buttons = [
        { label: '⚔️ Khiêu chiến Tầng ' + (res.clearedFloor + 1), cls: 'btn-primary', fn: function () { closeBattle([], function () { A.fightBattleTower(); }); } },
        { label: '🏛 Tạm nghỉ (Giữ chuỗi thắng)', fn: function () { closeBattle([], function () { UI().openTournaments('tower'); }); } }
      ];
    } else {
      title = '😢 Dừng bước tại Tầng ' + (res.lostAtFloor || 1);
      sub = 'Chuỗi thắng khép lại ở <b>' + (res.finalStreak || 0) + ' tầng</b> (Kỷ lục: <b class="gold">' + (res.bestStreak || 0) + ' tầng</b>).';
      lines.push('Đội hình gốc của bạn vẫn bình an vô sự. Hãy tinh chỉnh EV, Tính cách và Bí kíp TM để chinh phục đỉnh cao mới!');
      playExploreMusic(s);
      buttons = [{ label: '🏯 Về Tháp Đại Việt', cls: 'btn-primary', fn: function () { closeBattle([], function () { UI().openTournaments('tower'); }); } }];
    }
    g.save();
    B.result({ win: won, title: title, sub: sub, lines: lines, buttons: buttons });
  }

  function onTimePassedLite() { syncSceneMarkers(); UI().refreshHUD(); }

  /* ======================================================================
     KẾT NỐI HÀNH ĐỘNG VỚI GIAO DIỆN UI V2.0
     ====================================================================== */
  function bindUIActions() {
    var act = UI().act;
    act.startNewGame = A.startNewGame;
    act.startQaDemo = A.startQaDemo;
    act.continueGame = A.continueGame;
    act.toTitle = A.toTitle;
    act.rest = A.rest;
    act.quickHeal = A.quickHeal;
    act.toggleMap = A.toggleMap;
    act.travel = A.travel;
    act.questDuel = A.questDuel;
    act.gotoLandmark = A.gotoLandmark;
    act.startApexSanctum = A.startApexSanctum;
    act.fightTournamentRound = A.fightTournamentRound;
    act.fightBattleTower = A.fightBattleTower;
    act.afterStateChange = afterStateChange;
  }

  /* ======================================================================
     KHỞI TẠO CẢNH 2.5D HD-2D & SỰ KIỆN
     ====================================================================== */
  function initScene() {
    var sc = SCENE();
    if (!sc || typeof sc.init !== 'function' || !global.THREE) {
      if (global.console) console.warn('[PKVN] Cảnh 2.5D không khả dụng — chạy ở chế độ giao diện thuần.');
      return false;
    }
    var ok = safe(function () {
      return sc.init($id('scene-root'), {
        onWildEncounter: function (info, level) { startWildBattle(info, level); },
        onInteract: function (target) { onInteract(target); },
        onProvinceHover: function (prov) { UI().setMapHover(prov && (prov.id || prov)); },
        onProvinceSelect: function (prov) { var id = prov && (prov.id || prov); if (id) UI().openTravel(id); },
        onModeChanged: function () { },
        onReady: function (r) { M.renderer = r; }
      });
    }, 'scene.init');
    M.sceneReady = !!sc.getRendererType && ok !== false && ok !== undefined;
    return M.sceneReady;
  }

  /* ======================================================================
     PHÍM TẮT TOÀN CỤC (NGOÀI TRẬN & TRONG TRẬN 1-5) + D-PAD CẢM ỨNG
     ====================================================================== */
  function bindInputs() {
    doc.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (e.key === 'Escape' && e.repeat) return;
      if (e.key === 'Escape') {
        if (UI().modals.length) {
          if (!UI().topModal().persistent) UI().closeModal(UI().topModal());
          e.preventDefault(); return;
        }
        if (!M.started && $id('title-screen').classList.contains('setup')) { UI().A.t_back(); return; }
        if ($id('dialog-root').firstElementChild) { UI().closeDialog(); e.preventDefault(); return; }
        if (tag === 'input') { e.target.blur(); return; }
      }
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!M.started) return;
      var k = e.key;
      if (e.repeat) return;
      if (UI().topModal()?.persistent) return;
      if (UI().modalById('trails')) return;
      if ($id('dialog-root').firstElementChild) {
        if ((k==='Enter' || k===' ') && tag!=='button') {
          var first = doc.querySelector('#dialog-root .acts button:not(:disabled)');
          if (first) { e.preventDefault(); first.click(); }
        }
        return;
      }
      if (!M.battle && M.mode==='OVERWORLD' && !UI().modals.length && (k.toLowerCase()==='h' || k.toLowerCase()==='l')) {
        if (k.toLowerCase()==='h') global.PKVN_TRAILS.open(); else global.Voyage.atlas();
        e.preventDefault(); return;
      }
      if (k === 'v' || k === 'V') {
        if (UI().A && typeof UI().A.tb_voice === 'function') UI().A.tb_voice();
        e.preventDefault();
        return;
      }
      if (M.battle) {
        if (UI().modals.length) return;
        if ((k === ' ' || k === 'Enter') && skipTurn()) { e.preventDefault(); return; }
        if (UI().battle && typeof UI().battle.triggerHotkey === 'function') {
          if (UI().battle.triggerHotkey(k)) e.preventDefault();
        }
        return;
      }
      if ((k === 'j' || k === 'J') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (!e.repeat && (!UI().modals.length || UI().modalById('journey'))) openJourney();
        return;
      }
      if (k === 'Escape') {
        if (UI().modals.length) { UI().closeModal(UI().topModal()); e.preventDefault(); return; }
        UI().closeDialog(); UI().openSettings(); e.preventDefault();
        return;
      }
      if (UI().modals.length && ['p', 'P', 'q', 'Q', 't', 'T', 'b', 'B', 'i', 'I', 'o', 'O', 'g', 'G'].indexOf(k) < 0) return;
      switch (k) {
        case 'm': case 'M': UI().closeAllModals(); A.toggleMap(); break;
        case 'p': case 'P': toggleModal('dex', function () { UI().openDex(); }); break;
        case 'q': case 'Q': toggleModal('quests', function () { UI().openQuests(); }); break;
        case 't': case 'T': toggleModal('tour', function () { UI().openTournaments(); }); break;
        case 'b': case 'B': toggleModal('team', function () { UI().openTeam('party'); }); break;
        case 'g': case 'G': toggleModal('goals', function () { global.PKVN_GOALS.open(); }); break;
        case 'i': case 'I': UI().openTeam('bag'); break;
        case 'o': case 'O': UI().openShop(); break;
        case 'n': case 'N': audio('toggleMute'); UI().refreshHUD(); break;
        default: return;
      }
      e.preventDefault();
    });
    var stick = $id('move-stick'), knob = $id('stick-knob'), label = $id('stick-label'), interactBtn = $id('touch-interact');
    if (stick && knob && label && interactBtn) {
      var activePointer = null;
      var canMove = function () {
        return M.started && !M.battle && M.mode === 'OVERWORLD' && !doc.hidden &&
          !UI().modals.length && !$id('dialog-root').firstElementChild;
      };
      var stop = function (e) {
        if (e && e.pointerId != null && activePointer !== e.pointerId) return;
        var previous = activePointer; activePointer = null;
        if (previous !== null && stick.hasPointerCapture(previous)) {
          try { stick.releasePointerCapture(previous); } catch (err) {}
        }
        knob.style.transform = 'translate(-50%, -50%)';
        stick.classList.remove('active', 'running');
        label.textContent = 'DI CHUYỂN';
        sceneCall('moveInput', 0, 0, 1);
      };
      var drag = function (e) {
        if (e.pointerId !== activePointer) return;
        if (!canMove()) { stop(); return; }
        e.preventDefault();
        var r = stick.getBoundingClientRect(), max = Math.min(r.width, r.height) * 0.34;
        var x = (e.clientX - r.left - r.width / 2) / max;
        var z = (e.clientY - r.top - r.height / 2) / max;
        var len = Math.hypot(x, z), capped = Math.min(1, len);
        var ux = len ? x / len : 0, uz = len ? z / len : 0;
        // Inner dead zone and proportional speed; outer range ramps to existing Shift sprint.
        var strength = Math.max(0, (capped - 0.16) / 0.84);
        var velocity = strength < 0.72 ? strength / 0.72 : 1;
        var speed = 1 + 0.6 * Math.max(0, (strength - 0.72) / 0.28);
        knob.style.transform = 'translate(calc(-50% + ' + (ux * capped * max) + 'px), calc(-50% + ' + (uz * capped * max) + 'px))';
        stick.classList.toggle('running', speed > 1.12);
        label.textContent = speed > 1.12 ? 'CHẠY' : 'DI CHUYỂN';
        sceneCall('moveInput', ux * velocity, uz * velocity, speed);
      };
      stick.addEventListener('pointerdown', function (e) {
        if (activePointer !== null || !canMove() || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault(); activePointer = e.pointerId;
        stick.classList.add('active');
        try { stick.setPointerCapture(e.pointerId); } catch (err) {}
        drag(e);
      });
      global.addEventListener('pointermove', drag, { passive: false });
      ['pointerup', 'pointercancel'].forEach(function (n) { global.addEventListener(n, stop); });
      stick.addEventListener('lostpointercapture', stop);
      stick.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      interactBtn.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); if (canMove()) sceneCall('interact');
      });
      interactBtn.addEventListener('click', function (e) { if (e.detail === 0 && canMove()) sceneCall('interact'); });
      global.addEventListener('blur', function () { stop(); });
      global.addEventListener('resize', function () { if (activePointer !== null) stop(); });
      doc.addEventListener('visibilitychange', function () { if (doc.hidden) stop(); });
      if (global.MutationObserver) {
        var touchObserver = new MutationObserver(function () { if (!canMove() && activePointer !== null) stop(); });
        ['modal-root', 'dialog-root'].forEach(function (id) { touchObserver.observe($id(id), { childList: true }); });
        touchObserver.observe($id('hud'), { attributes: true, attributeFilter: ['data-mode', 'class'] });
      }
    }
    global.addEventListener('resize', function () { sceneCall('resize'); });
    global.addEventListener('beforeunload', function () { if (S() && M.started && !M.battle) G().save(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && S() && M.started && !M.battle) G().save(); });
  }
  function toggleModal(id, open) { var m = UI().modalById(id); if (m) UI().closeModal(m); else { UI().closeAllModals(); open(); } }

  /* ======================================================================
     CHẾ ĐỘ KIỂM ĐỊNH V2.0 (window.PKVN_QA & ?qa=1)
     ====================================================================== */
  function ensureGame() {
    if (!S() || !M.started) { G().newGame({ name: 'Đại Sư Lạc Long', provinceId: 'P01', starterId: 25 }); beginSession(false); }
    return S();
  }
  var QA = {
    enabled: QA_ENABLED,
    version: 2,
    get state() { return S(); },
    getState: function () { return S(); },
    start: function (o) { o = o || {}; A.startNewGame({ name: o.name || 'QA', provinceId: o.provinceId || 'P01', starterId: o.starterId || 25 }); return S(); },
    startMaster: function (o) { A.startQaDemo(o || {}); return S(); },
    masterPreset: function () { var s = ensureGame(); applyMasterDemo(s); G().save(); enterOverworld(); afterStateChange(); return s; },
    teleport: function (pid) {
      var s = ensureGame();
      if (!PV(pid)) return false;
      if (s.activeTournament) s.activeTournament = null;
      G().teleport(s, pid); M.lastPos = null; enterOverworld(); afterStateChange(); return true;
    },
    setClock: function (year, season, day, slot) { var s = ensureGame(); G().setClock(s, year, season, day, slot); onTimePassed(0); afterStateChange(); return G().clockText(s); },
    gotoWorldChampionship: function (openTab) {
      var s = ensureGame();
      if (s.rating < 1000 || s.caughtCount < 120 || s.badges.length < 6) G().masterPreset(s);
      s.activeTournament = null;
      var c = s.clock, day = c.day <= 14 ? 14 : 28;
      G().setClock(s, c.year, c.season, day, 0);
      var wi = TOUR().getWorldChampionshipInfo(s.clock);
      G().teleport(s, wi.hostProvinceId);
      M.lastPos = null; enterOverworld(); afterStateChange();
      if (openTab !== false) UI().openTournaments('world');
      return wi;
    },
    startWorldChampionship: function () {
      var info = QA.gotoWorldChampionship(false), s = S();
      var r = TOUR().startTournament(s, 'VIETNAM_WORLD_CHAMPIONSHIP', null);
      if (!r.ok) return r;
      afterStateChange(); UI().closeAllModals();
      A.fightTournamentRound();
      return { ok: true, hostProvinceId: info.hostProvinceId };
    },
    startApexSanctum: function (pid) {
      var s = ensureGame();
      pid = pid || s.provinceId;
      if (s.provinceId !== pid) G().teleport(s, pid);
      G().awardBadge(s, pid);
      G().addItem(s, 'relic_' + pid, 1);
      UI().closeAllModals(); UI().closeDialog();
      if (M.battle) { UI().battle.close(); M.battle = null; }
      return A.startApexSanctum(pid, true);
    },
    startBattleTower: function () {
      var s = ensureGame();
      if (s.party.length < 3) G().masterPreset(s);
      s.activeTournament = null;
      UI().closeAllModals(); UI().closeDialog();
      if (M.battle) { UI().battle.close(); M.battle = null; }
      return A.fightBattleTower();
    },
    customBattle: function (opts) {
      opts = opts || {};
      var s = ensureGame();
      UI().closeAllModals(); UI().closeDialog();
      if (M.battle) { UI().battle.close(); M.battle = null; }
      if (opts.provinceId && s.provinceId !== opts.provinceId) G().teleport(s, opts.provinceId);
      var pMon = BAT().createPokemonInstance(opts.playerSpeciesId || 6, opts.playerLevel || 65, { competitiveTier: 'world_S', isShiny: !!opts.playerShiny });
      var eMon = BAT().createPokemonInstance(opts.enemySpeciesId || 25, opts.enemyLevel || 62, { competitiveTier: 'tier_A', isShiny: !!opts.enemyShiny });
      startBattle({
        kind: opts.isApexBoss ? 'apex_sanctum' : (opts.isWorld ? 'tournament' : 'wild'),
        provinceId: s.provinceId,
        isWild: opts.isWild !== undefined ? !!opts.isWild : !opts.isWorld,
        isTournament: !!opts.isWorld || !!opts.isTournament,
        isWorld: !!opts.isWorld,
        tier: opts.tier || (opts.isWorld ? 'S' : null),
        isApexBoss: !!opts.isApexBoss,
        isApexSanctum: !!opts.isApexSanctum || !!opts.isApexBoss,
        weather: opts.weather,
        terrain: opts.terrain,
        intro: opts.intro !== false,
        playerParty: [pMon].concat(s.party.slice(0, 5)),
        enemyParty: [eMon],
        enemyName: opts.enemyName || monNm(eMon),
        banner: opts.banner || 'Đấu trường Việt Nam',
        aiTier: opts.aiTier || 3
      });
      return !!M.battle;
    },
    wildBattle: function (speciesId, level) {
      var s = ensureGame(); UI().closeAllModals(); UI().closeDialog();
      if (M.battle) { UI().battle.close(); M.battle = null; }
      if (M.mode !== 'OVERWORLD') enterOverworld();
      M.encounterLockUntil = 0;
      var info = { speciesId: speciesId || G().rollWild(s, s.provinceId).speciesId };
      startWildBattle(info, level || G().partyAvgLevel(s));
      return !!M.battle;
    },
    openPanel: function (name, arg, arg2) {
      ensureGame(); UI().closeDialog();
      var u = UI();
      var map = {
        dex: function () { u.openDex(arg); },
        quests: function () { u.openQuests(arg, arg2); },
        tournaments: function () { u.openTournaments(arg); },
        team: function () { u.openTeam(arg || 'party', arg2); },
        shop: function () { u.openShop(); },
        settings: function () { u.openSettings(); },
        travel: function () { u.openTravel(arg); }
      };
      if (!map[name]) return false;
      map[name]();
      return true;
    },
    map: function () { ensureGame(); UI().closeAllModals(); enterMap(); return true; },
    overworld: function () { ensureGame(); UI().closeAllModals(); enterOverworld(); return true; },
    interact: function (target) { ensureGame(); onInteract(target); },
    grant: function (o) {
      var s = ensureGame(); o = o || {};
      if (o.money) s.money += o.money;
      if (o.rating) G().addRating(o.rating);
      if (o.items) Object.keys(o.items).forEach(function (k) { G().addItem(s, k, o.items[k]); });
      afterStateChange();
      return s;
    },
    battleSession: function () { return M.battle && M.battle.session; },
    battleAction: function (a) { return doAction(a); },
    finishNow: function () { return M.battle ? finishBattle() : null; },
    status: function () {
      var s = S();
      return {
        version: '10.0', started: M.started, mode: M.mode, sceneReady: M.sceneReady, renderer: SCENE() && SCENE().getRendererType && SCENE().getRendererType(),
        inBattle: !!M.battle, modals: UI().modals.map(function (m) { return m.id; }),
        province: s && s.provinceId, clock: s && G().clockText(s), caught: s && s.caughtCount,
        rating: s && s.rating, saveSlot: G().getActiveSlot && G().getActiveSlot(),
        activeTournament: s && s.activeTournament ? s.activeTournament.tournamentId : null
      };
    }
  };
  global.PKVN_QA = QA;

  /* ======================================================================
     KHỞI ĐỘNG ỨNG DỤNG
     ====================================================================== */
  function checkDeps() {
    var miss = [];
    ['PKVN_POKEMON_BY_ID', 'PKVN_PROVINCES', 'PKVN_QUESTS_BY_PROVINCE', 'PKVN_BATTLE', 'PKVN_TOURNAMENTS', 'PKVN_GAME', 'PKVN_UI'].forEach(function (k) { if (!global[k]) miss.push(k); });
    return miss;
  }
  function boot() {
    var miss = checkDeps();
    bindUIActions();
    bindInputs();
    G().on(function (type, p) {
      if (type === 'clock') refreshJourney();
      if (type === 'quest_done') { audio('playSfx', 'quest_complete'); voice(Math.random() < 0.5 ? 'quest_complete_1' : 'quest_complete_2', { context: 'quest', priority: 'normal' }); }
      if (type === 'title') { toast('🎖 Bạn đạt danh hiệu mới: <b>' + esc(p.to) + '</b>!', 'gold'); voice('new_title', { context: 'title', priority: 'high' }); }
      if (type === 'party' && M.mode === 'OVERWORLD') syncFollower();
    });
    initScene();
    sceneCall('setQuality', global.Voyage.quality());
    sceneCall('setPaused', true);
    var ld = $id('loading');
    if (miss.length) {
      ld.innerHTML = '<div style="max-width:560px;text-align:center;padding:20px;font-size:16px;color:#f5ead8">⚠️ Thiếu dữ liệu/mô-đun bắt buộc:<br><b style="color:#e2b866">' + miss.join(', ') + '</b><br><br>Hãy mở trò chơi bằng <code>CHAY_GAME_NGAY.cmd</code> hoặc <code>index.html</code> khi đầy đủ thư mục <code>js/</code>.</div>';
      return;
    }
    UI().showTitle();
    setTimeout(function () { ld.classList.add('fade'); setTimeout(function () { ld.style.display = 'none'; }, 550); }, 220);
    if (QS.autostart === 'master' || QS.qa === 'master') setTimeout(function () { A.startQaDemo({ name: 'Đại Sư Lạc Long' }); }, 380);
    else if (QS.autostart === 'new') setTimeout(function () { A.startNewGame({ name: 'QA', provinceId: QS.province || 'P01', starterId: +(QS.starter || 25) }); }, 380);
    else if (QS.autostart === 'continue' && G().hasSave()) setTimeout(function () { A.continueGame(); }, 380);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();

  global.PKVN_APP = { M: M, actions: A, startWildBattle: startWildBattle, enterMap: enterMap, enterOverworld: enterOverworld, onInteract: onInteract, skipTurn: skipTurn };
})(typeof window !== 'undefined' ? window : globalThis);

