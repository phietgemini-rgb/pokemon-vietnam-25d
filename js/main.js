/* ==========================================================================
   main.js — Kết nối toàn bộ ứng dụng Pokémon Việt Nam 2.5D
   (state • cảnh 2.5D • chiến đấu • giải đấu • nhiệm vụ • UI • âm thanh • QA)
   Sở hữu: ui-app-shell.
   ========================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;
  var G = function () { return global.PKVN_GAME; };
  var S = function () { return global.PKVN_GAME.state; };
  var UI = function () { return global.PKVN_UI; };
  var BAT = function () { return global.PKVN_BATTLE; };
  var TOUR = function () { return global.PKVN_TOURNAMENTS; };
  var SCENE = function () { return global.PKVN_SCENE; };
  var AUD = function () { return global.PKVN_AUDIO; };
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
  function toast(m, k) { UI().toast(m, k); }

  var QS = (function () { var o = {}; try { (global.location.search || '').replace(/^\?/, '').split('&').forEach(function (p) { if (!p) return; var kv = p.split('='); o[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); } catch (e) { /* bỏ qua */ } return o; })();
  var QA_ENABLED = QS.qa === '1' || QS.qa === 'true' || QS.qa === 'master';

  var M = {
    sceneReady: false,
    battle: null,            /* trận đang diễn ra */
    lastPos: null,           /* vị trí nhân vật trước khi vào trận */
    encounterLockUntil: 0,
    started: false,
    autosaveTimer: null
  };

  /* ======================================================================
     CHUYỂN CẢNH: THỰC ĐỊA 2.5D  <->  BẢN ĐỒ CHIẾN LƯỢC 64 TỈNH
     ====================================================================== */
  function tournamentProvinceIds() {
    var s = S(), T = TOUR(), out = [];
    if (!T || !T.getOpenTournaments) return out;
    var list = safe(function () { return T.getOpenTournaments(s.clock); }, 'open') || [];
    list.forEach(function (t) { if (out.indexOf(t.provinceId) < 0) out.push(t.provinceId); });
    return out;
  }
  function worldProvinceId() {
    var s = S(), T = TOUR(), wi = T && T.getWorldChampionshipInfo ? safe(function () { return T.getWorldChampionshipInfo(s.clock); }) : null;
    return wi && wi.isOpenToday ? wi.hostProvinceId : null;
  }
  function questMarkers() {
    var s = S(), g = G(), pv = PV(s.provinceId), out = {};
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
    if (slot === 3) return 'stars';
    if (season === 0) return 'petals';
    if (season === 3) return 'mist';
    return 'clear';
  }
  function musicForExplore(s) { return s.clock.slot === 3 ? 'night' : 'explore'; }

  function enterOverworld(opts) {
    opts = opts || {};
    var s = S();
    UI().closeDialog();
    M.mode = 'OVERWORLD';
    var payload = {
      provinceId: s.provinceId, timeOfDay: s.clock.slot, weather: weatherFor(s), tournamentOpen: tournamentProvinceIds().indexOf(s.provinceId) >= 0,
      questMarkers: questMarkers(), playerPos: opts.playerPos || undefined
    };
    sceneCall('setMode', 'PROVINCE_OVERWORLD_25D', payload);
    sceneCall('setTimeOfDay', s.clock.slot);
    sceneCall('resume');
    audio('setTimeOfDay', s.clock.slot);
    audio('playMusic', musicForExplore(s));
    UI().setMode('OVERWORLD');
    UI().refreshHUD();
  }
  function enterMap() {
    var s = S();
    UI().closeDialog();
    M.mode = 'MAP';
    sceneCall('setMode', 'VIETNAM_MAP_25D', { currentProvinceId: s.provinceId, tournamentProvinceIds: tournamentProvinceIds(), worldChampionshipProvinceId: worldProvinceId(), timeOfDay: s.clock.slot });
    audio('playMusic', musicForExplore(s));
    UI().setMode('MAP');
    UI().refreshHUD();
  }
  function syncSceneMarkers() {
    var s = S(); if (!s) return;
    sceneCall('setTimeOfDay', s.clock.slot);
    sceneCall('setWeather', weatherFor(s));
    if (M.mode === 'OVERWORLD') sceneCall('setQuestMarkers', questMarkers());
    sceneCall('setTournamentProvinces', tournamentProvinceIds(), worldProvinceId());
    audio('setTimeOfDay', s.clock.slot);
  }

  /* ======================================================================
     TRẠNG THÁI THAY ĐỔI -> làm mới giao diện, lưu
     ====================================================================== */
  var A = {};
  function afterStateChange(noSave) {
    if (!S()) return;
    G().recountDex(S());
    UI().refreshHUD();
    UI().refreshTour();
    syncSceneMarkers();
    if (!noSave) G().save();
  }
  A.afterStateChange = afterStateChange;

  function announceQuests(list) {
    (list || []).forEach(function (q) { toast('📜 Hoàn thành nhiệm vụ: <b>' + esc(q.title) + '</b> — hãy nhận thưởng!', 'gold'); });
  }

  /* ======================================================================
     BẮT ĐẦU / TIẾP TỤC / VỀ MÀN HÌNH CHÍNH
     ====================================================================== */
  function beginSession(welcome) {
    M.started = true;
    UI().hideTitle();
    UI().showHUD();
    enterOverworld();
    syncSceneMarkers();
    startAutosave();
    if (welcome) {
      var s = S(), pv = PV(s.provinceId), st = s.party[0];
      UI().showDialog({
        who: 'Già Làng', title: pv ? pv.name : '', say: 'Chào ' + s.trainerName + '! Hành trình của cháu bắt đầu tại ' + (pv ? pv.name : 'quê hương') + ', cùng người bạn đồng hành ' + (st ? SP(st.speciesId).name : '') + '.\n' +
          'Hãy bước vào bụi cỏ cao để chạm trán Pokémon, ghé thăm các địa danh, trò chuyện với dân làng nhận nhiệm vụ (dấu “!” vàng), tham dự giải đấu và biến giấc mơ Vô Địch Thế Giới thành sự thật. Bản đồ chữ S 64 tỉnh đang đợi cháu!',
        actions: [{ label: '🌟 Lên đường!', cls: 'btn-primary' }, { label: '📜 Mở Sổ Nhiệm Vụ', fn: function () { UI().openQuests(); } }]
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
    audio('unlock');
    G().newGame({ name: opts.name || 'Đại Sư QA', provinceId: opts.provinceId || 'P01', starterId: 25 });
    applyMasterDemo(S());
    G().save();
    beginSession(false);
    var wi = TOUR().getWorldChampionshipInfo(S().clock);
    UI().showDialog({
      who: 'Ban Tổ Chức', title: 'Giải Vô Địch Thế Giới — Việt Nam',
      say: 'Hồ sơ Đại Sư của ' + S().trainerName + ' đã đủ 4 điều kiện dự Giải Vô Địch Pokémon Thế Giới tại ' + wi.hostProvinceName + ' (' + wi.venueName + '). Hôm nay là Ngày ' + S().clock.day + ' — ngày khai mạc!',
      actions: [{ label: '🌏 Mở Giải Vô Địch Thế Giới', cls: 'btn-primary', fn: function () { UI().openTournaments('world'); } }, { label: 'Khám phá trước' }]
    });
  };
  A.continueGame = function (alreadyLoaded) {
    audio('unlock');
    if (!alreadyLoaded && !G().load()) { toast('Không tìm thấy bản lưu hợp lệ.', 'bad'); return; }
    G().recountDex(S());
    beginSession(false);
    toast('Chào mừng trở lại, ' + esc(S().trainerName) + '!', 'gold');
  };
  A.toTitle = function () {
    M.started = false;
    stopAutosave();
    M.mode = 'MAP';
    sceneCall('setMode', 'VIETNAM_MAP_25D', { currentProvinceId: (S() && S().provinceId) || 'P01', tournamentProvinceIds: [], timeOfDay: 0 });
    UI().showTitle();
  };
  function startAutosave() { stopAutosave(); M.autosaveTimer = setInterval(function () { if (S() && M.started && !M.battle) G().save(); }, 30000); }
  function stopAutosave() { if (M.autosaveTimer) { clearInterval(M.autosaveTimer); M.autosaveTimer = null; } }

  /* ======================================================================
     QUA BUỔI • HỒI PHỤC • BẢN ĐỒ • DI CHUYỂN
     ====================================================================== */
  function onTimePassed(daysPassed) {
    var s = S();
    syncSceneMarkers();
    if (M.mode === 'OVERWORLD') sceneCall('setMode', 'PROVINCE_OVERWORLD_25D', { provinceId: s.provinceId, timeOfDay: s.clock.slot, weather: weatherFor(s), tournamentOpen: tournamentProvinceIds().indexOf(s.provinceId) >= 0, questMarkers: questMarkers(), playerPos: sceneCall('getPlayerPos') });
    else if (M.mode === 'MAP') enterMap();
    audio('playMusic', musicForExplore(s));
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
    toast('💊 Hồi phục nhanh toàn đội (−₫ ' + fmt(cost) + ').', 'good');
    afterStateChange();
    if (typeof cb === 'function') cb();
  };
  A.toggleMap = function () {
    if (M.battle) return;
    if (M.mode === 'MAP') enterOverworld({ playerPos: M.lastPos || undefined }); else { M.lastPos = sceneCall('getPlayerPos') || M.lastPos; enterMap(); }
  };
  A.travel = function (pid, mode) {
    var s = S(), from = s.provinceId;
    var r = G().travel(s, pid, mode);
    if (!r.ok) { toast('🚫 ' + esc(r.reason), 'bad'); return; }
    audio('playSfx', mode === 'plane' ? 'confirm' : 'step');
    M.lastPos = null;
    toast('🧭 Đã đến <b>' + esc(PV(pid).name) + '</b> (' + esc(r.option.label) + ' • ' + r.option.slots + ' buổi' + (r.option.cost ? ' • −₫ ' + fmt(r.option.cost) : '') + ')', 'good');
    G().save();
    enterOverworld();
    onTimePassed(0);
    afterStateChange();
  };

  /* ======================================================================
     TƯƠNG TÁC THẾ GIỚI 2.5D (NPC • Địa danh • Trung tâm • Đấu trường • Thủ lĩnh)
     ====================================================================== */
  function findNpcQuest(target) {
    var s = S(), g = G(), qs = g.questsOf(s.provinceId), best = null, name = target.npcName || target.name || '';
    var lmName = (target.landmark && target.landmark.name) || '';
    var cand = qs.filter(function (q) { return q.giverNpc === name || (lmName && q.landmarkName === lmName) || (target.landmarkId && q.target && q.target.landmarkId === target.landmarkId); });
    if (!cand.length) return null;
    var ready = cand.filter(function (q) { var p = g.questProgress(s, q); return p.done && !p.claimed; });
    if (ready.length) return ready[0];
    var open = cand.filter(function (q) { return !g.questProgress(s, q).claimed; });
    return open.length ? open[0] : cand[cand.length - 1];
  }
  function onInteract(target) {
    if (!S() || !target || M.battle) return;
    var kind = target.kind || target.type, s = S(), pv = PV(s.provinceId) || {}, g = G();
    audio('playSfx', 'click');
    switch (kind) {
      case 'pokecenter':
        UI().showDialog({
          who: 'Y Tá Hoa', title: 'Trung Tâm Pokémon ' + (pv.name || ''), say: 'Chào mừng đến Trung Tâm Pokémon! Hãy để các bạn nhỏ nghỉ ngơi — hoàn toàn miễn phí nhé. Ở đây cháu cũng có thể dùng Kho PC và lưu trò chơi.',
          actions: [
            { label: '💊 Hồi phục toàn đội', cls: 'btn-jade', fn: function () { g.healParty(s); g.advance(s, 0); audio('playSfx', 'heal'); toast('✨ Cả đội đã hồi phục hoàn toàn!', 'good'); afterStateChange(); } },
            { label: '🗄 Kho PC & Đội hình', fn: function () { UI().openTeam('pc'); } },
            { label: '💾 Lưu game', fn: function () { g.save(); toast('💾 Đã lưu tiến trình.', 'good'); } }, { label: 'Tạm biệt' }]
        });
        break;
      case 'market':
        UI().showDialog({ who: 'Chủ Tiệm Tạp Hóa', title: pv.name, say: 'Bóng, thuốc, vật phẩm chiến thuật và cả đặc sản ' + (pv.specialtyItem ? pv.specialtyItem.name : 'địa phương') + ' đều có đủ cả! Cháu cần gì nào?', actions: [{ label: '🏪 Mở cửa hàng', cls: 'btn-primary', fn: function () { UI().openShop(); } }, { label: 'Để sau' }] });
        break;
      case 'arena': {
        var T = TOUR(), st = T && T.getProvinceOpenStatus ? T.getProvinceOpenStatus(s.provinceId, s.clock) : null;
        var lines = st && st.openTournaments && st.openTournaments.length ? st.openTournaments.map(function (t) { return '• ' + t.name + ' (Hạng ' + t.tier + ')'; }).join('\n') : (st ? 'Hôm nay đấu trường nghỉ. Kỳ giải kế tiếp sau ' + st.daysUntilNext + ' ngày.' : '');
        UI().showDialog({ who: 'Trọng Tài Đấu Trường', title: pv.name, say: (st && st.hasOpenToday ? 'Hôm nay đang mở đăng ký:\n' : '') + lines, actions: [{ label: '🏆 Mở Trung Tâm Giải Đấu', cls: 'btn-primary', fn: function () { UI().openTournaments(s.activeTournament ? 'open' : 'open'); } }, { label: 'Đóng' }] });
        break;
      }
      case 'landmark': {
        var lmId = target.landmarkId || target.id, lm = (pv.landmarks || []).filter(function (l) { return l.id === lmId || l.name === target.name; })[0] || target.landmark || { id: lmId, name: target.name, desc: '' };
        s.visitedLandmarks[lm.id] = true;
        var done = g.notify('VISIT_LANDMARK', { landmarkId: lm.id });
        announceQuests(done);
        audio('playSfx', done.length ? 'quest_complete' : 'confirm');
        UI().showDialog({ who: lm.name, title: pv.name, say: lm.desc + (done.length ? '\n\n📜 Nhiệm vụ “' + done[0].title + '” đã hoàn thành!' : ''), actions: done.length ? [{ label: '🎁 Mở Sổ Nhiệm Vụ', cls: 'btn-primary', fn: function () { UI().openQuests(); } }, { label: 'Tiếp tục' }] : [{ label: 'Tiếp tục', cls: 'btn-primary' }] });
        afterStateChange();
        break;
      }
      case 'guardian': {
        var gt = pv.guardianTrainer || {}, beaten = s.badges.indexOf(s.provinceId) >= 0;
        UI().showDialog({
          who: gt.name || 'Thủ Lĩnh', title: gt.title || '', say: '“' + (gt.quote || 'Hãy cho ta thấy bản lĩnh của ngươi!') + '”' + (beaten ? '\n\n🏅 Cháu đã sở hữu Ấn Chương ' + pv.name + ' rồi. Muốn tái đấu để luyện tập không?' : ''),
          actions: [{ label: beaten ? '⚔️ Tái đấu luyện tập' : '⚔️ Khiêu Chiến Thủ Lĩnh', cls: 'btn-danger', fn: function () { startGuardianBattle(); } }, { label: '📜 Xem nhiệm vụ', fn: function () { UI().openQuests(); } }, { label: 'Để sau' }]
        });
        break;
      }
      case 'npc':
      default: {
        var q = findNpcQuest(target);
        if (!q) {
          var tip = pv.landmarks && pv.landmarks.length ? 'Nghe nói ' + pv.landmarks[Math.floor(Math.random() * pv.landmarks.length)].name + ' đáng để ghé thăm đấy!' : 'Chúc cháu một ngày tốt lành!';
          UI().showDialog({ who: target.npcName || target.name || 'Dân Làng', title: pv.name, say: 'Chào cháu! ' + tip, actions: [{ label: 'Cảm ơn bác', cls: 'btn-primary' }] });
          break;
        }
        var pr = g.questProgress(s, q), acts = [], isDuel = q.type === 'LOCAL_TRAINER_DUEL' || q.type === 'GUARDIAN_BOSS_DUEL';
        if (pr.claimed) acts.push({ label: 'Cảm ơn bác nhiều', cls: 'btn-primary' });
        else if (pr.done) acts.push({ label: '🎁 Nhận Thưởng', cls: 'btn-primary', fn: function () { UI().A.q_claim({ getAttribute: function () { return q.id; } }); } });
        else if (isDuel) acts.push({ label: '⚔️ Khiêu Chiến Ngay', cls: 'btn-danger', fn: function () { A.questDuel(q.id); } });
        else acts.push({ label: 'Cháu sẽ làm ngay!', cls: 'btn-primary' });
        acts.push({ label: '📜 Sổ Nhiệm Vụ', fn: function () { UI().openQuests(); } });
        UI().showDialog({ who: q.giverNpc, title: q.title, say: q.story + '\n\n🎯 ' + UI().helpers.questGoal(q) + ' (' + pr.cur + '/' + pr.need + ')', actions: acts });
        break;
      }
    }
  }

  /* ======================================================================
     CHIẾN ĐẤU: dựng phiên, điều khiển, hoạt ảnh, kết quả
     ====================================================================== */
  function tierForLevel(lv, up) {
    var t = lv <= 25 ? 0 : lv <= 40 ? 1 : lv <= 60 ? 2 : 3;
    t = Math.min(3, t + (up ? 1 : 0));
    return ['tier_D', 'tier_C', 'tier_B', 'tier_A'][t];
  }
  function makeEnemy(speciesId, level, opts) {
    opts = opts || {};
    var B = BAT(), mon = B.createPokemonInstance(speciesId, level, { competitiveTier: opts.tier || 'wild', isShiny: !!opts.isShiny, heldItem: opts.heldItem });
    if (opts.provinceId) mon.caughtProvinceId = opts.provinceId;
    return mon;
  }
  function firstAliveIdx(list) { for (var i = 0; i < list.length; i++) if (list[i].currentHp > 0) return i; return -1; }
  function monNm(m) { return m.nickname || m.name || (SP(m.speciesId) || {}).name || '???'; }

  function startBattle(cfg) {
    var s = S(), B = BAT();
    if (!B || !B.BattleSession) { toast('Hệ thống chiến đấu chưa sẵn sàng.', 'bad'); return; }
    if (M.battle) return;
    if (firstAliveIdx(cfg.playerParty) < 0) {
      UI().showDialog({ who: 'Cảnh Báo', say: 'Cả đội của bạn đã kiệt sức! Hãy đến Trung Tâm Pokémon (mái đỏ), dùng thuốc hồi phục hoặc “Hồi phục nhanh” trước khi chiến đấu.', actions: [{ label: '💊 Hồi phục nhanh', cls: 'btn-jade', fn: function () { A.quickHeal(); } }, { label: 'Đóng' }] });
      sceneCall('resume');
      return;
    }
    UI().closeAllModals(); UI().closeDialog();
    M.lastPos = sceneCall('getPlayerPos') || M.lastPos;
    var pv = PV(s.provinceId) || {};
    var session = new B.BattleSession({
      playerParty: cfg.playerParty, enemyParty: cfg.enemyParty,
      isWild: !!cfg.isWild, isTrainer: !cfg.isWild, isTournament: !!cfg.isTournament, isWorldChampionship: !!cfg.isWorld, tournamentTier: cfg.tier || null,
      aiTier: cfg.aiTier || 1, enemyTrainerName: cfg.enemyName || 'Huấn Luyện Viên', enemyTrainerTitle: cfg.enemyTitle || '',
      provinceId: s.provinceId, arenaName: cfg.arenaName || pv.name, bag: cfg.isTournament ? null : s.bag,
      timeOfDay: s.clock.slot, isCave: pv.biome === 'limestone_cave_forest', noExp: !!cfg.noExp, autoSwitchPlayer: false
    });
    var ctx = {
      cfg: cfg, session: session, shadow: null, summary: { exp: {}, levels: {}, evolveReady: {}, learned: [] }, busy: false, ended: false, pendingMoveType: null
    };
    M.battle = ctx;
    ctx.banner = cfg.banner || (cfg.isWild ? 'Pokémon hoang dã xuất hiện!' : (cfg.enemyName || 'Thách đấu'));
    G().markSeen(s, session.enemyActive.speciesId);
    var world = !!cfg.isWorld;
    sceneCall('setMode', 'BATTLE_ARENA_25D', {
      provinceId: s.provinceId, player: { speciesId: session.playerActive.speciesId, isShiny: !!session.playerActive.isShiny }, enemy: { speciesId: session.enemyActive.speciesId, isShiny: !!session.enemyActive.isShiny },
      isWorldChampionship: world, tournamentTier: cfg.tier || null, isWild: !!cfg.isWild, timeOfDay: s.clock.slot
    });
    audio('playMusic', cfg.isWild ? 'battle_wild' : (world ? 'battle_world' : 'battle_local'));
    audio('playCry', session.enemyActive.speciesId);
    UI().setMode('BATTLE');
    UI().battle.open({
      banner: ctx.banner, world: world,
      handlers: {
        move: function (i) { doAction({ type: 'MOVE', moveIndex: i }); },
        ball: function (id) { doAction({ type: 'THROW_BALL', ballId: id }); },
        item: function (id, idx) { doAction({ type: 'USE_ITEM', itemId: id, targetIndex: idx }); },
        switchTo: function (i) { doSwitch(i); },
        run: function () { doAction({ type: 'RUN' }); },
        forfeit: function () { doAction({ type: 'RUN', forfeit: true }); }
      }
    });
    UI().battle.log(esc(session.log[0] || ctx.banner), 'sys');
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
      speciesId: m.speciesId, name: monNm(m), level: m.level, types: UI().helpers.monTypes ? UI().helpers.monTypes(m) : (m.types || SP(m.speciesId).types), hp: hpOf(ctx, m), maxHp: m.maxHp, status: stOf(ctx, m), isShiny: !!m.isShiny,
      ballsTotal: a.party.length, ballsAlive: alive
    };
    d.types = (m.types && m.types.length) ? m.types : SP(m.speciesId).types;
    if (side === 'enemy') {
      d.dex = G().dexStatus(S(), m.speciesId);
      if (!ctx.cfg.isWild) d.trainerName = ctx.cfg.enemyName;
      if (ctx.cfg.isWild) d.ballsTotal = 0;
    } else d.expRatio = UI().helpers.expRatio(m);
    return d;
  }
  function refreshBattleView() {
    var ctx = M.battle; if (!ctx) return;
    var se = ctx.session, s = S(), B = BAT(), cfg = ctx.cfg;
    var pa = activeOf(ctx, 'player'), ea = activeOf(ctx, 'enemy');
    var etypes = (ea.mon.types && ea.mon.types.length) ? ea.mon.types : SP(ea.mon.speciesId).types;
    var moves = (pa.mon.moves || []).map(function (mv, i) {
      var eff = (mv.category !== 'status' && B.getTypeEffectiveness) ? B.getTypeEffectiveness(mv.type, etypes) : null;
      return { index: i, name: mv.shortName || mv.name || mv.id, type: mv.type, power: mv.power, pp: mv.pp, maxPp: mv.maxPp || mv.pp, category: mv.category, eff: eff, disabled: false };
    });
    var allZero = moves.every(function (m) { return m.pp <= 0; });
    if (!allZero) moves.forEach(function (m) { m.disabled = m.pp <= 0; });
    var balls = [], items = [];
    if (!cfg.isTournament) Object.keys(s.bag).forEach(function (id) {
      var q = s.bag[id]; if (q <= 0) return;
      var it = G().itemInfo(id);
      if (it.kind === 'ball') balls.push({ id: id, name: it.name, icon: it.icon, qty: q, desc: it.desc });
      else if (['heal', 'revive', 'status'].indexOf(it.kind) >= 0) items.push({ id: id, name: it.name, icon: it.icon, qty: q, desc: it.desc });
    });
    var team = se.playerParty.map(function (m, i) { return { index: i, name: monNm(m), speciesId: m.speciesId, level: m.level, hp: hpOf(ctx, m), maxHp: m.maxHp, active: i === pa.idx, fainted: hpOf(ctx, m) <= 0, status: stOf(ctx, m) }; });
    UI().battle.view({
      enemy: sideView(ctx, 'enemy'), player: sideView(ctx, 'player'), moves: moves, bag: { balls: balls, items: items }, team: team,
      canRun: !!cfg.isWild, canBall: !!cfg.isWild, canItems: !cfg.isTournament, forceSwitch: !!se.needsPlayerSwitch && !se.finished
    });
  }

  function snapshotShadow(ctx) {
    var se = ctx.session, sh = { hp: {}, status: {}, active: { player: se.playerIndex, enemy: se.enemyIndex } };
    se.playerParty.concat(se.enemyParty).forEach(function (m) { sh.hp[m.uid] = m.currentHp; sh.status[m.uid] = m.status; });
    return sh;
  }
  function shadowApply(ctx, ev) {
    var sh = ctx.shadow, se = ctx.session; if (!sh) return;
    var side = ev.side, a = side ? activeOf(ctx, side) : null, tgt = a ? a.mon : null;
    switch (ev.type) {
      case 'SWITCH':
        if (side) {
          sh.active[side] = ev.partyIndex != null ? ev.partyIndex : sh.active[side];
          if (side === 'enemy') { var em = se.enemyParty[sh.active.enemy]; if (em) G().markSeen(S(), em.speciesId); }
        }
        return;
      case 'DAMAGE': case 'HEAL': case 'ITEM_TRIGGER':
        if (ev.type === 'HEAL' && ev.partyIndex != null && side === 'player') tgt = se.playerParty[ev.partyIndex];
        if (tgt && typeof ev.hpAfter === 'number') sh.hp[tgt.uid] = ev.hpAfter;
        else if (tgt && ev.type === 'ITEM_TRIGGER' && typeof ev.healed === 'number') sh.hp[tgt.uid] = Math.min(tgt.maxHp, (sh.hp[tgt.uid] || 0) + ev.healed);
        if (tgt && ev.curedStatus) sh.status[tgt.uid] = null;
        return;
      case 'STATUS_APPLY': if (tgt) sh.status[tgt.uid] = ev.status; return;
      case 'STATUS_TICK': if (tgt) { if (typeof ev.hpAfter === 'number') sh.hp[tgt.uid] = ev.hpAfter; else sh.hp[tgt.uid] = Math.max(0, (sh.hp[tgt.uid] || 0) - (ev.damage || 0)); } return;
      case 'FAINT': if (tgt) sh.hp[tgt.uid] = 0; return;
      default: return;
    }
  }

  function evDelay(ev) {
    switch (ev.type) {
      case 'MOVE_USE': return 520;
      case 'DAMAGE': return 560;
      case 'FAINT': return 800;
      case 'BALL_THROW': return 700 + 380 * (ev.shakes || 0);
      case 'CAUGHT': return 600;
      case 'SWITCH': return 600;
      case 'LEVEL_UP': case 'EVOLUTION_READY': return 650;
      case 'TURN_START': case 'EXP_GAIN': return 150;
      case 'BATTLE_END': return 400;
      default: return 380;
    }
  }
  function logClassFor(ev) {
    if (ev.type === 'DAMAGE') return ev.isRecoil ? '' : (ev.crit ? 'crit' : ev.effectiveness >= 2 ? 'eff' : (ev.effectiveness > 0 && ev.effectiveness < 1) ? 'weak' : '');
    if (ev.type === 'FAINT') return 'faint';
    if (ev.type === 'LEVEL_UP' || ev.type === 'CAUGHT' || ev.type === 'EVOLUTION_READY') return 'good';
    if (ev.type === 'ERROR' || ev.type === 'RULE_BLOCK') return 'faint';
    if (ev.type === 'BATTLE_END' || ev.type === 'TURN_START') return 'sys';
    return '';
  }
  function playSceneEvent(ctx, ev) {
    var payload = null;
    switch (ev.type) {
      case 'MOVE_USE':
        ctx.pendingMove = ev;
        if (ev.moveCategory === 'status') payload = { type: 'MOVE', side: ev.side, moveType: ev.moveType, effectiveness: 1, crit: false, status: true };
        audio('playMoveSfx', ev.moveType, { effectiveness: 1 });
        break;
      case 'DAMAGE':
        if (!ev.isRecoil) { payload = { type: 'MOVE', side: ev.attacker || ev.attackerSide, attacker: ev.attacker || ev.attackerSide, moveType: ev.moveType, effectiveness: ev.effectiveness, crit: !!ev.crit }; if (ev.effectiveness >= 2) audio('playSfx', 'super_effective'); else if (ev.effectiveness < 1) audio('playSfx', 'not_effective'); else audio('playSfx', 'hit'); if (ev.crit) audio('playSfx', 'crit'); }
        break;
      case 'BALL_THROW': payload = { type: 'THROW_BALL', ballId: ev.ballId, shakes: ev.shakes, success: !!ev.success }; audio('playSfx', 'pokeball_throw'); break;
      case 'CAUGHT': payload = { type: 'CATCH_SUCCESS' }; audio('playSfx', 'pokeball_catch'); break;
      case 'FAINT': payload = { type: 'FAINT', side: ev.side }; audio('playSfx', 'faint'); audio('playCry', ev.speciesId); break;
      case 'SWITCH': payload = { type: 'SWITCH', side: ev.side, speciesId: ev.speciesId }; sceneCall('setBattleSpecies', ev.side, ev.speciesId, !!ev.isShiny); audio('playCry', ev.speciesId); break;
      case 'LEVEL_UP': audio('playSfx', 'levelup'); break;
      case 'HEAL': audio('playSfx', 'heal'); break;
      default: break;
    }
    if (payload) { var p = sceneCall('playBattleEvent', payload); if (p && typeof p.then === 'function') return Promise.race([p, sleep(1800)]); }
    return Promise.resolve();
  }
  function collectSummary(ctx, ev) {
    var se = ctx.session, sm = ctx.summary;
    if (ev.type === 'EXP_GAIN') { var m = se.playerParty[ev.partyIndex]; if (m) sm.exp[m.uid] = (sm.exp[m.uid] || 0) + ev.exp; }
    else if (ev.type === 'LEVEL_UP') {
      var m2 = se.playerParty[ev.partyIndex];
      if (m2) { sm.levels[m2.uid] = (sm.levels[m2.uid] || 0) + (ev.newLevel - ev.oldLevel); G().notify('EVOLVE_OR_TRAIN', { levels: ev.newLevel - ev.oldLevel, train: true }); }
    } else if (ev.type === 'EVOLUTION_READY') {
      var m3 = se.playerParty[ev.partyIndex];
      if (m3 && ev.options && ev.options.length) sm.evolveReady[m3.uid] = ev.options[0].id;
    }
  }
  async function playEvents(ctx, events) {
    var bt = UI().battle;
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.text && ev.type !== 'TURN_START') bt.log(esc(ev.text), logClassFor(ev));
      collectSummary(ctx, ev);
      shadowApply(ctx, ev);
      await playSceneEvent(ctx, ev);
      refreshBattleView();
      if (ev.type === 'ITEM_TRIGGER' && ev.itemId) audio('playSfx', 'confirm');
      await sleep(evDelay(ev));
    }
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
    if (action.type === 'THROW_BALL' && se.winner !== 'caught') sceneCall('playBattleEvent', { type: 'CATCH_FAIL' });
    G().recountDex(S());
    refreshBattleView();
    ctx.busy = false; UI().battle.setBusy(false);
    if (se.finished) { await sleep(300); finishBattle(); return; }
    if (se.needsPlayerSwitch) { UI().battle.setTab('team'); toast('Hãy chọn Pokémon tiếp theo!', 'gold'); }
    else if (!blocked) UI().battle.setTab('fight');
  }
  async function doSwitch(i) {
    var ctx = M.battle; if (!ctx || ctx.busy || ctx.ended) return;
    var se = ctx.session;
    if (se.needsPlayerSwitch) {
      ctx.busy = true; UI().battle.setBusy(true);
      ctx.shadow = snapshotShadow(ctx);
      var ev0 = se.forcePlayerSwitch(i) || [];
      await playEvents(ctx, ev0);
      ctx.shadow = null; refreshBattleView();
      ctx.busy = false; UI().battle.setBusy(false); UI().battle.setTab('fight');
      return;
    }
    doAction({ type: 'SWITCH', partyIndex: i });
  }

  /* ---- Kết thúc trận & phần thưởng ---- */
  function monSprite(id, size) { return global.renderPokemonSpriteHTML(id, size); }
  function finishBattle() {
    var ctx = M.battle; if (!ctx || ctx.ended) return;
    ctx.ended = true;
    var se = ctx.session, cfg = ctx.cfg, s = S(), g = G(), B = UI().battle;
    var lines = [], title = '', win = false, buttons = null, sprite = '', sub = '';
    var winner = se.winner;
    var gains = ctx.summary;
    /* Dòng EXP / lên cấp */
    function expLines() {
      var out = [];
      se.playerParty.forEach(function (m) {
        if (gains.exp[m.uid]) out.push('⭐ ' + esc(monNm(m)) + ' +' + fmt(gains.exp[m.uid]) + ' EXP' + (gains.levels[m.uid] ? ' • <b class="gold">lên Lv ' + m.level + '</b>' : ''));
      });
      return out;
    }
    var pendingEvo = [];
    Object.keys(gains.evolveReady).forEach(function (uid) { pendingEvo.push({ uid: uid, to: gains.evolveReady[uid] }); });
    var onClose = function () { };
    var avgEnemyLv = Math.round(se.enemyParty.reduce(function (a, m) { return a + m.level; }, 0) / Math.max(1, se.enemyParty.length));

    if (cfg.kind === 'wild') {
      var en = se.enemyParty[0];
      if (winner === 'caught') {
        var mon = se.getCaughtPokemon() || en;
        mon.caughtProvinceId = s.provinceId; mon.caughtDay = g.totalDays(s);
        var r = g.addMon(s, mon, true);
        var done = g.notify('CAPTURE', { speciesId: mon.speciesId, types: mon.types || SP(mon.speciesId).types });
        announceQuests(done);
        var bonus = r.isNew ? (SP(mon.speciesId).tier === 'legendary' || SP(mon.speciesId).tier === 'mythical' ? 40 : 6) : 1;
        g.addRating(bonus);
        s.stats.caught++;
        win = true; title = '🎉 Thu phục thành công!';
        sprite = monSprite(mon.speciesId, 112);
        sub = '<b>' + esc(monNm(mon)) + '</b> Lv ' + mon.level + (mon.isShiny ? ' ✨ (Shiny!)' : '') + ' đã gia nhập ' + (r.where === 'party' ? 'đội hình' : 'Kho PC') + '.';
        lines.push(r.isNew ? '📖 <b class="gold">Loài mới được ghi vào Pokédex!</b> (' + s.caughtCount + ' / 1.025)' : '📖 Đã có trong Pokédex — nhận thêm điểm sưu tầm.');
        lines.push('⭐ +' + bonus + ' Điểm Trình Độ');
        audio('playMusic', 'victory');
      } else if (winner === 'player') {
        var money = Math.round(avgEnemyLv * 14 * (0.8 + Math.random() * 0.4));
        s.money += money; g.addRating(avgEnemyLv > g.partyAvgLevel(s) + 3 ? 2 : 1);
        s.stats.wins++; s.stats.wildWins++;
        announceQuests(g.notify('WIN_WILD', { speciesId: en.speciesId, types: en.types || SP(en.speciesId).types }));
        win = true; title = '🏆 Chiến thắng!'; sub = 'Bạn đã đánh bại ' + esc(monNm(en)) + ' hoang dã.';
        lines = expLines(); lines.push('₫ +' + fmt(money)); lines.push('⭐ +1 Điểm Trình Độ');
        audio('playMusic', 'victory');
      } else if (winner === 'fled') {
        title = '🏃 Đã thoát an toàn'; sub = 'Bạn đã bỏ chạy khỏi Pokémon hoang dã.'; win = true;
      } else { title = '😵 Thất bại…'; win = false; lines = blackout(); }
    } else if (cfg.kind === 'tournament') {
      handleTournamentResult(ctx, winner === 'player');
      return;
    } else {
      /* Đấu Huấn luyện viên / Thủ lĩnh */
      if (winner === 'player') {
        var money2 = Math.round(avgEnemyLv * 45 * Math.max(1, se.enemyParty.length) * (cfg.guardian ? 1.8 : 1));
        s.money += money2; var rp = cfg.guardian ? 25 : 8; g.addRating(rp);
        s.stats.wins++; s.stats.trainerWins++;
        win = true; title = '🏆 Đánh bại ' + esc(cfg.enemyName) + '!'; sub = esc(cfg.enemyTitle || '');
        lines = expLines(); lines.push('₫ +' + fmt(money2)); lines.push('⭐ +' + rp + ' Điểm Trình Độ');
        if (cfg.questId) { s.defeatedLocal[cfg.questId] = true; announceQuests(g.notify('DUEL', { questId: cfg.questId })); }
        if (cfg.guardian) {
          announceQuests(g.notify('GUARDIAN', {}));
          if (g.awardBadge(s, s.provinceId)) { lines.push('🏅 <b class="gold">Ấn Chương Tỉnh ' + esc(PV(s.provinceId).name) + '</b> (' + s.badges.length + ' / 64)'); audio('playSfx', 'quest_complete'); }
        }
        lines.push('📜 Hãy mở Sổ Nhiệm Vụ để nhận thưởng nhiệm vụ!');
        audio('playMusic', 'victory');
      } else { title = '😵 Thất bại…'; win = false; sub = esc(cfg.enemyName) + ' đã chiến thắng.'; lines = blackout(); }
    }
    function blackout() {
      var lost = Math.min(s.money, Math.max(0, Math.round(s.money * 0.08)));
      s.money -= lost; g.healParty(s); g.advance(s, 1);
      var out = ['🏥 Bạn được đưa về Trung Tâm Pokémon gần nhất và hồi phục toàn đội.'];
      if (lost) out.push('₫ −' + fmt(lost) + ' (chi phí chữa trị)');
      return out;
    }
    s.stats.battles = (s.stats.battles || 0) + 1;
    g.recountDex(s);
    g.save();
    B.result({
      win: win, title: title, sub: sub, sprite: sprite, lines: lines,
      buttons: [{ label: 'Tiếp tục hành trình', cls: 'btn-primary', fn: function () { closeBattle(pendingEvo); } }]
    });
  }

  function closeBattle(pendingEvo, afterCb) {
    var ctx = M.battle;
    UI().battle.close();
    M.battle = null;
    M.encounterLockUntil = Date.now() + 1500;
    var s = S();
    UI().setMode('OVERWORLD');
    if (M.preBattleMode === 'MAP') enterMap(); else enterOverworld({ playerPos: M.lastPos || undefined });
    afterStateChange();
    var queue = (pendingEvo || []).slice();
    (function next() {
      if (!queue.length) { if (typeof afterCb === 'function') afterCb(); return; }
      var e = queue.shift();
      var f = G().findMon(S(), e.uid);
      if (!f || (SP(f.mon.speciesId).evoTo || []).every(function (x) { return x.id !== e.to; })) { next(); return; }
      UI().promptEvolution(e.uid, e.to, null, function () { next(); });
    })();
  }

  /* ---- Hoang dã ---- */
  function startWildBattle(info, level) {
    var s = S();
    if (!s || M.battle || M.mode !== 'OVERWORLD') { sceneCall('resume'); return; }
    if (UI().modals.length || Date.now() < M.encounterLockUntil || ($id('dialog-root') && $id('dialog-root').children.length)) { sceneCall('resume'); return; }
    var speciesId = (info && (info.speciesId || info.id)) || G().rollWild(s, s.provinceId).speciesId;
    var avg = G().partyAvgLevel(s);
    var lv = clamp(Math.round(level || (info && info.level) || avg), Math.max(2, Math.round(avg - 4)), Math.round(avg + 6));
    var sp = SP(speciesId);
    if (sp && (sp.tier === 'legendary' || sp.tier === 'mythical')) lv = clamp(Math.max(lv, Math.round(avg + 3)), 20, 100);
    var shiny = !!(info && info.isShiny) || Math.random() < 1 / 200;
    var enemy = makeEnemy(speciesId, lv, { isShiny: shiny, provinceId: s.provinceId });
    M.preBattleMode = 'OVERWORLD';
    audio('playSfx', 'encounter');
    startBattle({ kind: 'wild', isWild: true, playerParty: s.party, enemyParty: [enemy], banner: 'Pokémon hoang dã — ' + (PV(s.provinceId) || {}).name, aiTier: 1 });
  }

  /* ---- Đấu NPC & Thủ lĩnh ---- */
  function findQuestById(id) { var all = G().allQuests(); for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i]; return null; }
  function buildTrainerTeam(opp, scaleUp, lvBase) {
    var s = S(), avg = G().partyAvgLevel(s);
    var lv = Math.max(opp.level || 10, Math.round(avg * (scaleUp ? 1.0 : 0.9)));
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
    var enemyParty = buildTrainerTeam(opp, guardian);
    M.preBattleMode = 'OVERWORLD';
    startBattle({
      kind: 'trainer', isWild: false, playerParty: s.party, enemyParty: enemyParty, enemyName: opp.name || 'Đối thủ', enemyTitle: opp.title || '', enemyQuote: opp.quote || '',
      aiTier: guardian ? 3 : 2, questId: q.id, guardian: guardian, banner: (guardian ? '⭐ Thủ Lĩnh — ' : 'Đấu tay đôi — ') + (opp.name || '')
    });
  };
  function startGuardianBattle() {
    var s = S(), pv = PV(s.provinceId), qs = G().questsOf(s.provinceId), q = null;
    qs.forEach(function (x) { if (x.type === 'GUARDIAN_BOSS_DUEL') q = x; });
    if (q) { A.questDuel(q.id); return; }
    var gt = pv.guardianTrainer || {};
    startBattle({ kind: 'trainer', isWild: false, playerParty: s.party, enemyParty: buildTrainerTeam({ level: (pv.recommendedLv || [10, 20])[1], speciesIds: gt.teamSpeciesIds }, true), enemyName: gt.name, enemyTitle: gt.title, enemyQuote: gt.quote, aiTier: 3, guardian: true, banner: '⭐ Thủ Lĩnh — ' + gt.name });
  }
  A.gotoLandmark = function (q) {
    var s = S(); if (!q) return;
    if (M.mode !== 'OVERWORLD') enterOverworld();
    var lm = (PV(s.provinceId).landmarks || []).filter(function (l) { return l.id === (q.target && q.target.landmarkId) || l.name === q.landmarkName; })[0];
    toast('📍 Hãy đi tới <b>' + esc(q.landmarkName) + '</b> (địa danh có biển tên nổi) rồi nhấn <b>E</b> hoặc chạm vào để ghé thăm.', 'gold');
    if (!M.sceneReady || !SCENE() || typeof SCENE().setMode !== 'function') {
      UI().showDialog({ who: 'Hướng Dẫn', say: 'Cảnh 2.5D chưa khả dụng. Bạn có thể xác nhận đã tới ' + q.landmarkName + ' để hoàn thành nhiệm vụ.', actions: [{ label: 'Xác nhận đã tới', cls: 'btn-primary', fn: function () { onInteract({ kind: 'landmark', landmarkId: lm && lm.id, name: q.landmarkName }); } }, { label: 'Đóng' }] });
    }
  };

  /* ---- Giải đấu ---- */
  function cloneForTournament(orig, cap) {
    var B = BAT(), c = JSON.parse(JSON.stringify(orig));
    if (c.level > cap) {
      c = B.createPokemonInstance(orig.speciesId, cap, { nickname: orig.nickname, heldItem: orig.heldItem, isShiny: orig.isShiny, uid: orig.uid, competitiveTier: orig.competitiveTier || 'wild', nature: orig.nature });
    }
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
    var enemy = nm.team.map(function (t) { return makeEnemy(t.speciesId, t.level, { tier: nm.competitiveTier || 'tier_C', heldItem: t.heldItem, provinceId: act.provinceId }); });
    M.preBattleMode = 'OVERWORLD';
    M.tourNm = nm;
    startBattle({
      kind: 'tournament', isWild: false, isTournament: true, isWorld: !!nm.isWorld, tier: nm.tier, playerParty: team, enemyParty: enemy, enemyName: nm.opponent.name, enemyTitle: (nm.opponent.title || '') + ' ' + (nm.opponent.flag || ''),
      enemyQuote: nm.opponent.quote, aiTier: nm.aiTier || 2, noExp: true, arenaName: nm.venue || act.venue,
      banner: (nm.isWorld ? '🌏 ' : '🏆 ') + nm.tournamentName + ' — ' + nm.roundName
    });
  };
  function handleTournamentResult(ctx, won) {
    var s = S(), g = G(), T = TOUR(), act = s.activeTournament, cfg = ctx.cfg, B = UI().battle;
    var nm = M.tourNm, round = nm && nm.roundName;
    var preRating = s.rating, preMoney = s.money;
    var tid = act.tournamentId, tier = act.tier, isWorld = act.isWorld, pid = act.provinceId, tname = act.tournamentName;
    /* EXP khiêm tốn cho đội gốc khi thắng vòng */
    var lines = [], expMsg = [];
    if (won) {
      var avgLv = Math.round(cfg.enemyParty.reduce(function (a, m) { return a + m.level; }, 0) / cfg.enemyParty.length);
      var xp = Math.max(30, Math.round(avgLv * avgLv / 3));
      (act.teamUids || []).forEach(function (u) { var f = g.findMon(s, u); if (f && f.mon.level < 100) { var r = g.grantExp(f.mon, xp); if (r.levelsGained) expMsg.push('⭐ ' + esc(monNm(f.mon)) + ' lên Lv ' + f.mon.level + '!'); } });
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
      lines.push('🔓 Khóa độc quyền đã được mở — bạn có thể di chuyển hoặc ghi danh giải khác.');
      lines.push('Bạn được hồi phục toàn đội sau giải.'); g.healParty(s);
      audio('playMusic', 'explore');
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
      buttons = [{ label: '▶ Tới vòng kế tiếp', cls: 'btn-primary', fn: function () { closeBattle([], afterCb); } }];
    }
    g.save();
    B.result({ win: win, title: title, sub: sub, lines: lines, buttons: buttons, sprite: sprite });
    onTimePassedLite();
  }
  function onTimePassedLite() { syncSceneMarkers(); UI().refreshHUD(); }

  /* ======================================================================
     QUÀ TẶNG CHO UI
     ====================================================================== */
  function bindUIActions() {
    var act = UI().act;
    act.startNewGame = A.startNewGame; act.startQaDemo = A.startQaDemo; act.continueGame = A.continueGame; act.toTitle = A.toTitle;
    act.rest = A.rest; act.quickHeal = A.quickHeal; act.toggleMap = A.toggleMap; act.travel = A.travel;
    act.questDuel = A.questDuel; act.gotoLandmark = A.gotoLandmark; act.fightTournamentRound = A.fightTournamentRound; act.afterStateChange = afterStateChange;
  }

  /* ======================================================================
     CẢNH 2.5D — KHỞI TẠO & CALLBACK
     ====================================================================== */
  function initScene() {
    var sc = SCENE();
    if (!sc || typeof sc.init !== 'function' || !global.THREE) { if (global.console) console.warn('[PKVN] Cảnh 2.5D không khả dụng — chạy ở chế độ giao diện thuần.'); return false; }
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
    M.sceneReady = ok !== false;
    return M.sceneReady;
  }

  /* ======================================================================
     PHÍM TẮT & D-PAD
     ====================================================================== */
  function bindInputs() {
    doc.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!M.started) return;
      var k = e.key;
      if (k === 'Escape') {
        if (UI().modals.length) { UI().closeModal(UI().topModal()); e.preventDefault(); return; }
        if (!M.battle) { UI().closeDialog(); UI().openSettings(); e.preventDefault(); }
        return;
      }
      if (M.battle) return;
      if (UI().modals.length && ['p', 'P', 'q', 'Q', 't', 'T', 'b', 'B'].indexOf(k) < 0) return;
      switch (k) {
        case 'm': case 'M': A.toggleMap(); break;
        case 'p': case 'P': toggleModal('dex', function () { UI().openDex(); }); break;
        case 'q': case 'Q': toggleModal('quests', function () { UI().openQuests(); }); break;
        case 't': case 'T': toggleModal('tour', function () { UI().openTournaments(); }); break;
        case 'b': case 'B': toggleModal('team', function () { UI().openTeam('party'); }); break;
        case 'n': case 'N': audio('toggleMute'); UI().refreshHUD(); break;
        default: return;
      }
      e.preventDefault();
    });
    var dp = $id('dpad');
    if (dp) {
      var stop = function () { sceneCall('moveInput', 0, 0); };
      dp.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        e.preventDefault();
        if (b.getAttribute('data-act') === 'interact') { sceneCall('interact'); return; }
        try { b.setPointerCapture(e.pointerId); } catch (x) { /* bỏ qua */ }
        sceneCall('moveInput', +b.getAttribute('data-dx'), +b.getAttribute('data-dz'));
      });
      ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(function (n) { dp.addEventListener(n, stop); });
    }
    global.addEventListener('resize', function () { sceneCall('resize'); });
    global.addEventListener('beforeunload', function () { if (S() && M.started) G().save(); });
    doc.addEventListener('visibilitychange', function () { if (doc.hidden && S() && M.started) G().save(); });
  }
  function toggleModal(id, open) { var m = UI().modalById(id); if (m) UI().closeModal(m); else open(); }

  /* ======================================================================
     CHẾ ĐỘ KIỂM ĐỊNH (window.PKVN_QA & ?qa=1)
     ====================================================================== */
  function ensureGame() {
    if (!S() || !M.started) { G().newGame({ name: 'Đại Sư QA', provinceId: 'P01', starterId: 25 }); beginSession(false); }
    return S();
  }
  var QA = {
    enabled: QA_ENABLED,
    version: 1,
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
    wildBattle: function (speciesId, level) {
      var s = ensureGame(); UI().closeAllModals();
      if (M.mode !== 'OVERWORLD') enterOverworld();
      M.encounterLockUntil = 0;
      var info = { speciesId: speciesId || G().rollWild(s, s.provinceId).speciesId };
      startWildBattle(info, level || G().partyAvgLevel(s));
      return !!M.battle;
    },
    openPanel: function (name, arg) {
      ensureGame();
      var u = UI();
      var map = { dex: function () { u.openDex(arg); }, quests: function () { u.openQuests(arg); }, tournaments: function () { u.openTournaments(arg); }, team: function () { u.openTeam(arg || 'party'); }, shop: function () { u.openShop(); }, settings: function () { u.openSettings(); }, travel: function () { u.openTravel(arg); } };
      if (!map[name]) return false; map[name](); return true;
    },
    map: function () { ensureGame(); enterMap(); return true; },
    overworld: function () { ensureGame(); enterOverworld(); return true; },
    interact: function (target) { ensureGame(); onInteract(target); },
    grant: function (o) { var s = ensureGame(); o = o || {}; if (o.money) s.money += o.money; if (o.rating) G().addRating(o.rating); if (o.items) Object.keys(o.items).forEach(function (k) { G().addItem(s, k, o.items[k]); }); afterStateChange(); return s; },
    battleSession: function () { return M.battle && M.battle.session; },
    battleAction: function (a) { return doAction(a); },
    finishNow: function () { return M.battle ? finishBattle() : null; },
    status: function () {
      var s = S();
      return { started: M.started, mode: M.mode, sceneReady: M.sceneReady, inBattle: !!M.battle, modals: UI().modals.map(function (m) { return m.id; }), province: s && s.provinceId, clock: s && G().clockText(s), caught: s && s.caughtCount, rating: s && s.rating, activeTournament: s && s.activeTournament ? s.activeTournament.tournamentId : null };
    }
  };
  global.PKVN_QA = QA;

  /* ======================================================================
     KHỞI ĐỘNG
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
      if (type === 'quest_done') { audio('playSfx', 'quest_complete'); }
      if (type === 'title') toast('🎖 Bạn đạt danh hiệu mới: <b>' + esc(p.to) + '</b>!', 'gold');
    });
    var sceneOk = initScene();
    if (sceneOk && !miss.length) sceneCall('setMode', 'VIETNAM_MAP_25D', { currentProvinceId: 'P01', tournamentProvinceIds: [], timeOfDay: 0 });
    var ld = $id('loading');
    if (miss.length) {
      ld.innerHTML = '<div style="max-width:560px;text-align:center;padding:20px;font-size:16px;color:#f5ead8">⚠️ Thiếu dữ liệu/mô-đun bắt buộc:<br><b style="color:#e2b866">' + miss.join(', ') + '</b><br><br>Hãy mở trò chơi qua máy chủ cục bộ (ví dụ <code>python -m http.server</code>) và đảm bảo mọi tệp trong thư mục <code>js/</code> đã được nạp.</div>';
      return;
    }
    UI().showTitle();
    setTimeout(function () { ld.classList.add('fade'); setTimeout(function () { ld.style.display = 'none'; }, 600); }, 250);
    /* Tham số tự khởi động cho kiểm định tự động */
    if (QS.autostart === 'master' || QS.qa === 'master') setTimeout(function () { A.startQaDemo({ name: 'Đại Sư QA' }); }, 400);
    else if (QS.autostart === 'new') setTimeout(function () { A.startNewGame({ name: 'QA', provinceId: QS.province || 'P01', starterId: +(QS.starter || 25) }); }, 400);
    else if (QS.autostart === 'continue' && G().hasSave()) setTimeout(function () { A.continueGame(); }, 400);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();

  global.PKVN_APP = { M: M, actions: A, startWildBattle: startWildBattle, enterMap: enterMap, enterOverworld: enterOverworld, onInteract: onInteract };
})(typeof window !== 'undefined' ? window : globalThis);
