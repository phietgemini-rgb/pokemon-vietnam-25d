/* ==========================================================================
   game_state.js — Trạng thái trò chơi Pokémon Việt Nam 2.5D (Phiên bản V10.0)
   Quản lý: 5 Hồ sơ lưu trữ (Save Slots 1..5) + Tương thích ngược V1->V2,
   Lịch 4 mùa & Thời tiết chiến đấu, Đàn Di Cư Theo Ngày (Daily Outbreaks),
   Túi đồ mở rộng (Bí kíp TM, 8 Đá Ngũ Hành, Thảo dược Mint, Võ đường EV, Ẩm thực 64 tỉnh),
   Tuyến Cốt truyện 8 Chương Long Mạch, 768 Nhiệm vụ 20 cơ chế, Bí Cảnh Thần Thú 2 Pha,
   Mạng lưới Giao thông cân bằng (Đường bộ • Tàu hỏa Thống Nhất • Sân bay thật).
   ========================================================================== */
(function (global) {
  'use strict';

  var LEGACY_SAVE_KEY = 'pkvn25d_save_v1';
  var ACTIVE_SLOT_KEY = 'pkvn25d_active_slot_v10';
  var SLOT_PREFIX = 'pkvn25d_save_v10_slot_';
  var MAX_SLOTS = 5;
  var SAVE_VERSION = 2; // Giữ định dạng hồ sơ tương thích các bản trước.

  var SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'];
  var SLOTS = ['Sáng', 'Chiều', 'Hoàng Hôn', 'Đêm'];
  var DAYS_PER_SEASON = 28;
  var DAYS_PER_YEAR = 112;
  var SHINY_RATE_BASE = 1 / 180;

  var STARTER_IDS = [
    1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501,
    650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912, 25
  ];

  var RATING_TITLES = [
    { min: 0, name: 'Tân Binh Làng Quê' },
    { min: 150, name: 'Huấn Luyện Viên Tập Sự' },
    { min: 300, name: 'Lữ Khách Bốn Phương' },
    { min: 500, name: 'Cao Thủ Vùng Miền' },
    { min: 750, name: 'Kiện Tướng Quốc Gia' },
    { min: 1000, name: 'Đại Sư' },
    { min: 1200, name: 'Đại Sư Quốc Gia' },
    { min: 1600, name: 'Huyền Thoại Đất Việt' },
    { min: 2200, name: 'Thần Thú Chi Vương' }
  ];

  var DEX_TITLES = [
    { min: 1025, name: 'Vạn Thú Chi Vương' },
    { min: 600, name: 'Bách Thú Đại Vương' },
    { min: 300, name: 'Bách Thú Vương' },
    { min: 150, name: 'Nhà Sưu Tầm Tài Ba' },
    { min: 50, name: 'Người Sưu Tầm' },
    { min: 0, name: 'Người Mới Sưu Tầm' }
  ];

  /* Danh mục vật phẩm đầy đủ V2.0 (đồng nhất giá với moves_and_types.js) */
  var FALLBACK_ITEMS = {
    poke_ball: { id: 'poke_ball', name: 'Poké Ball', kind: 'ball', price: 200, icon: '⚪', desc: 'Bóng bắt Pokémon tiêu chuẩn (1.0×).' },
    great_ball: { id: 'great_ball', name: 'Great Ball', kind: 'ball', price: 600, icon: '🔵', desc: 'Tỷ lệ bắt cao hơn Poké Ball (1.5×).' },
    ultra_ball: { id: 'ultra_ball', name: 'Ultra Ball', kind: 'ball', price: 1200, icon: '🟡', desc: 'Tỷ lệ bắt rất cao (2.0×).' },
    net_ball: { id: 'net_ball', name: 'Net Ball (Lưới)', kind: 'ball', price: 1000, icon: '🕸️', desc: 'Hiệu quả 3.5× với hệ Nước & Côn Trùng.' },
    dusk_ball: { id: 'dusk_ball', name: 'Dusk Ball (Hoàng Hôn)', kind: 'ball', price: 1000, icon: '🌙', desc: 'Hiệu quả 3.0× vào Hoàng hôn/Đêm hoặc Hang động.' },
    quick_ball: { id: 'quick_ball', name: 'Quick Ball (Tốc Hành)', kind: 'ball', price: 1000, icon: '⚡', desc: 'Hiệu quả 4.5× ngay ở lượt đầu tiên.' },
    master_ball: { id: 'master_ball', name: 'Master Ball', kind: 'ball', price: 0, icon: '🟣', desc: 'Thu phục chắc chắn 100%. Phần thưởng huyền thoại.' },

    potion: { id: 'potion', name: 'Thuốc Hồi Phục', kind: 'heal', price: 300, icon: '🧪', heal: 40, desc: 'Hồi 40 HP cho 1 Pokémon.' },
    super_potion: { id: 'super_potion', name: 'Thuốc Hồi Phục Cao', kind: 'heal', price: 700, icon: '🧪', heal: 100, desc: 'Hồi 100 HP cho 1 Pokémon.' },
    hyper_potion: { id: 'hyper_potion', name: 'Thuốc Hồi Phục Siêu', kind: 'heal', price: 1500, icon: '🧪', heal: 220, desc: 'Hồi 220 HP cho 1 Pokémon.' },
    max_potion: { id: 'max_potion', name: 'Thuốc Hồi Phục Tối Đa', kind: 'heal', price: 2500, icon: '🧪', heal: 9999, desc: 'Hồi đầy 100% HP.' },
    full_restore: { id: 'full_restore', name: 'Hoàn Nguyên Đan', kind: 'heal', price: 3500, icon: '✨', heal: 9999, cureStatus: true, desc: 'Hồi đầy 100% HP và hóa giải mọi trạng thái bất thường.' },
    revive: { id: 'revive', name: 'Hồi Sinh Thảo', kind: 'revive', price: 2000, icon: '💫', reviveRatio: 0.5, desc: 'Hồi sinh Pokémon đã gục với 50% HP.' },
    max_revive: { id: 'max_revive', name: 'Đại Hồi Sinh Thảo', kind: 'revive', price: 4500, icon: '🌟', reviveRatio: 1.0, desc: 'Hồi sinh Pokémon đã gục với 100% HP.' },
    full_heal: { id: 'full_heal', name: 'Thuốc Giải Đa Năng', kind: 'status', price: 600, icon: '💊', desc: 'Chữa mọi trạng thái bất thường.' },

    rare_candy: { id: 'rare_candy', name: 'Kẹo Kinh Nghiệm', kind: 'candy', price: 4000, icon: '🍬', desc: 'Tăng ngay 1 cấp độ và độ thân mật.' },
    evo_stone: { id: 'evo_stone', name: 'Đá Ngũ Hành Vạn Năng', kind: 'evo', price: 4800, icon: '💎', desc: 'Đá quý vạn năng kích hoạt mọi nhánh tiến hóa cần đá.' },
    fire_stone: { id: 'fire_stone', name: 'Đá Hỏa Linh', kind: 'evo', price: 2400, icon: '🔥', desc: 'Tiến hóa Pokémon hệ Lửa (Flareon, Arcanine, Ninetales...).' },
    water_stone: { id: 'water_stone', name: 'Đá Thủy Linh', kind: 'evo', price: 2400, icon: '💧', desc: 'Tiến hóa Pokémon hệ Nước (Vaporeon, Starmie, Ludicolo...).' },
    thunder_stone: { id: 'thunder_stone', name: 'Đá Lôi Linh', kind: 'evo', price: 2400, icon: '⚡', desc: 'Tiến hóa Pokémon hệ Điện (Jolteon, Raichu, Magnezone...).' },
    leaf_stone: { id: 'leaf_stone', name: 'Đá Mộc Linh', kind: 'evo', price: 2400, icon: '🍃', desc: 'Tiến hóa Pokémon hệ Cỏ (Leafeon, Exeggutor, Shiftry...).' },
    ice_stone: { id: 'ice_stone', name: 'Đá Băng Linh', kind: 'evo', price: 2400, icon: '❄️', desc: 'Tiến hóa Pokémon hệ Băng (Glaceon, Cetitan, Crabominable...).' },
    moon_stone: { id: 'moon_stone', name: 'Đá Nguyệt Quang', kind: 'evo', price: 2600, icon: '🌙', desc: 'Tiến hóa các loài hấp thụ ánh trăng (Clefable, Nidoking...).' },
    sun_stone: { id: 'sun_stone', name: 'Đá Nhật Quang', kind: 'evo', price: 2600, icon: '☀️', desc: 'Tiến hóa các loài hướng dương (Bellossom, Lilligant, Sunflora...).' },
    dawn_dusk_stone: { id: 'dawn_dusk_stone', name: 'Đá Huyền Quang', kind: 'evo', price: 2800, icon: '🔮', desc: 'Kết tinh Bình minh & Hoàng hôn (Gallade, Froslass, Togekiss, Sylveon...).' },
    link_cord: { id: 'link_cord', name: 'Dây Liên Kết Cổ Truyền', kind: 'evo', price: 3200, icon: '🔗', desc: 'Tiến hóa Pokémon cần giao ước trao đổi (Alakazam, Gengar, Machamp, Scizor...).' },

    mint_adamant: { id: 'mint_adamant', name: 'Thảo Dược Cương Nghị (Adamant)', kind: 'mint', nature: 'adamant', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Adamant (+10% Công, −10% Công ĐB).' },
    mint_jolly: { id: 'mint_jolly', name: 'Thảo Dược Thần Tốc (Jolly)', kind: 'mint', nature: 'jolly', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Jolly (+10% Tốc Độ, −10% Công ĐB).' },
    mint_modest: { id: 'mint_modest', name: 'Thảo Dược Tinh Anh (Modest)', kind: 'mint', nature: 'modest', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Modest (+10% Công ĐB, −10% Công).' },
    mint_timid: { id: 'mint_timid', name: 'Thảo Dược Linh Hoạt (Timid)', kind: 'mint', nature: 'timid', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Timid (+10% Tốc Độ, −10% Công).' },
    mint_bold: { id: 'mint_bold', name: 'Thảo Dược Vững Chãi (Bold)', kind: 'mint', nature: 'bold', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Bold (+10% Thủ, −10% Công).' },
    mint_calm: { id: 'mint_calm', name: 'Thảo Dược Tĩnh Tâm (Calm)', kind: 'mint', nature: 'calm', price: 3500, icon: '🌿', desc: 'Đổi tính cách sang Calm (+10% Thủ ĐB, −10% Công).' },

    vit_hp: { id: 'vit_hp', name: 'Linh Đan Sinh Lực (HP +40 EV)', kind: 'vitamin', evStat: 'hp', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Máu (tối đa 252/chỉ số, 510 tổng).' },
    vit_atk: { id: 'vit_atk', name: 'Linh Đan Hổ Lực (Công +40 EV)', kind: 'vitamin', evStat: 'atk', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Công vật lý.' },
    vit_def: { id: 'vit_def', name: 'Linh Đan Kim Cang (Thủ +40 EV)', kind: 'vitamin', evStat: 'def', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Phòng thủ.' },
    vit_spa: { id: 'vit_spa', name: 'Linh Đan Tâm Pháp (Công ĐB +40 EV)', kind: 'vitamin', evStat: 'spa', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Công đặc biệt.' },
    vit_spd: { id: 'vit_spd', name: 'Linh Đan Hộ Tâm (Thủ ĐB +40 EV)', kind: 'vitamin', evStat: 'spd', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Thủ đặc biệt.' },
    vit_spe: { id: 'vit_spe', name: 'Linh Đan Phong Hành (Tốc +40 EV)', kind: 'vitamin', evStat: 'spe', price: 2500, icon: '🏺', desc: 'Võ đường: Tăng 40 điểm EV Tốc độ.' },
    ev_reset_tea: { id: 'ev_reset_tea', name: 'Trà Sen Tẩy Tủy', kind: 'vitamin', resetEv: true, price: 2000, icon: '🍵', desc: 'Đặt lại toàn bộ điểm EV về 0 để tự phân bổ hướng huấn luyện mới.' },

    leftovers: { id: 'leftovers', name: 'Cơm Nắm Thảo Mộc (Leftovers)', kind: 'held', price: 4800, icon: '🍙', desc: 'Giữ: Hồi 1/16 HP cuối mỗi lượt.' },
    life_orb: { id: 'life_orb', name: 'Châu Sinh Mệnh (Life Orb)', kind: 'held', price: 5200, icon: '🔮', desc: 'Giữ: Tăng 30% sát thương đòn đánh nhưng hao 10% HP.' },
    choice_scarf: { id: 'choice_scarf', name: 'Khăn Lụa Tốc Hành (Choice Scarf)', kind: 'held', price: 5000, icon: '🧣', desc: 'Giữ: Tốc độ ×1.5 nhưng chỉ dùng 1 chiêu.' },
    choice_band: { id: 'choice_band', name: 'Đai Võ Sĩ (Choice Band)', kind: 'held', price: 5000, icon: '🎀', desc: 'Giữ: Công vật lý ×1.5 nhưng chỉ dùng 1 chiêu.' },
    choice_specs: { id: 'choice_specs', name: 'Kính Học Sĩ (Choice Specs)', kind: 'held', price: 5000, icon: '👓', desc: 'Giữ: Công đặc biệt ×1.5 nhưng chỉ dùng 1 chiêu.' },
    focus_sash: { id: 'focus_sash', name: 'Đai Quyết Tâm (Focus Sash)', kind: 'held', price: 4500, icon: '🎗️', desc: 'Giữ: Trụ lại 1 HP khi bị đánh chí tử từ đầy máu.' },
    assault_vest: { id: 'assault_vest', name: 'Giáp Xung Kích (Assault Vest)', kind: 'held', price: 4800, icon: '🦺', desc: 'Giữ: Thủ đặc biệt ×1.5 nhưng không dùng chiêu trạng thái.' },
    rocky_helmet: { id: 'rocky_helmet', name: 'Mũ Đá Gai (Rocky Helmet)', kind: 'held', price: 4600, icon: '🪖', desc: 'Giữ: Phản lại 1/6 HP khi đối thủ đánh tiếp xúc.' },
    expert_belt: { id: 'expert_belt', name: 'Đai Cao Thủ (Expert Belt)', kind: 'held', price: 4200, icon: '🥋', desc: 'Giữ: Tăng 20% sát thương cho các đòn khắc hệ.' },
    muscle_band: { id: 'muscle_band', name: 'Băng Cơ Bắp (Muscle Band)', kind: 'held', price: 3600, icon: '💪', desc: 'Giữ: Tăng 12% sát thương đòn Vật lý.' },
    wise_glasses: { id: 'wise_glasses', name: 'Kính Thông Thái (Wise Glasses)', kind: 'held', price: 3600, icon: '🧐', desc: 'Giữ: Tăng 12% sát thương đòn Đặc biệt.' },
    sitrus_berry: { id: 'sitrus_berry', name: 'Quả Thanh Yên (Sitrus Berry)', kind: 'held', price: 1200, icon: '🍊', desc: 'Giữ: Tự hồi 25% HP khi máu xuống dưới một nửa.' },
    lum_berry: { id: 'lum_berry', name: 'Quả Linh Thảo (Lum Berry)', kind: 'held', price: 1200, icon: '🍑', desc: 'Giữ: Tự hóa giải bất kỳ trạng thái bất thường nào 1 lần.' }
  };

  /* Đầy đủ các vật phẩm mở bán (đã vá 4 trang bị bị thiếu của V1 + Đá Ngũ hành + Võ đường EV + Thảo dược Mint) */
  var SHOP_STOCK = [
    'poke_ball', 'great_ball', 'ultra_ball', 'net_ball', 'dusk_ball', 'quick_ball',
    'potion', 'super_potion', 'hyper_potion', 'max_potion', 'full_restore', 'revive', 'max_revive', 'full_heal',
    'fire_stone', 'water_stone', 'thunder_stone', 'leaf_stone', 'ice_stone', 'moon_stone', 'sun_stone', 'dawn_dusk_stone', 'link_cord', 'evo_stone', 'rare_candy',
    'mint_adamant', 'mint_jolly', 'mint_modest', 'mint_timid', 'mint_bold', 'mint_calm',
    'vit_hp', 'vit_atk', 'vit_def', 'vit_spa', 'vit_spd', 'vit_spe', 'ev_reset_tea',
    'leftovers', 'life_orb', 'choice_scarf', 'choice_band', 'choice_specs', 'focus_sash', 'assault_vest', 'rocky_helmet', 'expert_belt', 'muscle_band', 'wise_glasses', 'sitrus_berry', 'lum_berry'
  ];

  /* ------------------------------ tiện ích ------------------------------ */
  function rnd(n) { return Math.floor(Math.random() * n); }
  function rint(a, b) { return a + rnd(b - a + 1); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function species(id) { return (global.PKVN_POKEMON_BY_ID || {})[id] || null; }
  function province(id) { return (global.PKVN_PROVINCE_BY_ID || {})[id] || null; }
  function provinces() { return global.PKVN_PROVINCES || []; }
  function fmtNum(n) { return Math.round(n || 0).toLocaleString('vi-VN'); }
  function countKeys(o) { var n = 0; for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) n++; return n; }

  var state = null;
  var activeSlot = 1;
  var listeners = [];

  try {
    var savedSlot = parseInt(global.localStorage.getItem(ACTIVE_SLOT_KEY) || global.localStorage.getItem('pkvn25d_active_slot_v8') || global.localStorage.getItem('pkvn25d_active_slot_v7') || global.localStorage.getItem('pkvn25d_active_slot_v6') || global.localStorage.getItem('pkvn25d_active_slot_v2') || '1', 10);
    if (savedSlot >= 1 && savedSlot <= MAX_SLOTS) activeSlot = savedSlot;
  } catch (e) { /* bỏ qua */ }

  function emit(type, payload) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](type, payload); } catch (e) { if (global.console) console.error('[PKVN_GAME listener]', e); }
    }
  }
  function on(fn) { if (typeof fn === 'function') listeners.push(fn); }

  /* ------------------------- tạo Pokémon (instance) ---------------------- */
  function fallbackInstance(speciesId, level, options) {
    var sp = species(speciesId) || { name: '???', stats: [50, 50, 50, 50, 50, 50], types: ['normal'], abilities: ['keen-eye'] };
    var lv = clamp(level || 5, 1, 100);
    var hp = Math.floor(((2 * sp.stats[0] + 20) * lv) / 100) + lv + 10;
    function st(i) { return Math.floor(((2 * sp.stats[i] + 20) * lv) / 100) + 5; }
    return {
      uid: 'm' + Date.now().toString(36) + rnd(1e6).toString(36), speciesId: speciesId, nickname: '', level: lv,
      exp: 0, nextLevelExp: lv * lv * lv,
      ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      nature: 'hardy',
      ability: (sp.abilities && sp.abilities[0]) || 'keen-eye',
      friendship: 80,
      heldItem: null, maxHp: hp, currentHp: hp,
      computedStats: { atk: st(1), def: st(2), spa: st(3), spd: st(4), spe: st(5) },
      moves: [{ id: 'tackle', name: 'Húc', type: 'normal', power: 40, pp: 35, maxPp: 35, category: 'physical' }],
      status: null, isShiny: !!(options && options.isShiny), caughtProvinceId: null, caughtDay: 0
    };
  }

  function createMon(speciesId, level, options) {
    options = options || {};
    var B = global.PKVN_BATTLE;
    var mon = null;
    if (B && typeof B.createPokemonInstance === 'function') {
      try { mon = B.createPokemonInstance(speciesId, level, options); } catch (e) { mon = null; if (global.console) console.error(e); }
    }
    if (!mon) mon = fallbackInstance(speciesId, level, options);
    if (!mon.uid) mon.uid = 'm' + Date.now().toString(36) + rnd(1e6).toString(36);
    var sp = species(speciesId);
    if (!mon.ability) mon.ability = options.ability || (sp && sp.abilities && sp.abilities[0]) || 'keen-eye';
    if (mon.friendship == null) mon.friendship = options.friendship != null ? options.friendship : 80;
    if (options.isShiny) mon.isShiny = true;
    if (state) {
      mon.caughtProvinceId = options.provinceId || mon.caughtProvinceId || state.provinceId;
      mon.caughtDay = mon.caughtDay != null ? mon.caughtDay : totalDays(state);
    }
    return mon;
  }

  /* ------------------------------- lịch & thời tiết ---------------------- */
  function totalDays(s) {
    var c = (s || state).clock;
    return (c.year - 1) * DAYS_PER_YEAR + c.season * DAYS_PER_SEASON + (c.day - 1);
  }
  function clockText(s, short) {
    var c = (s || state).clock;
    if (short) return 'N' + c.year + ' • ' + SEASONS[c.season] + ' • Ngày ' + c.day + ' • ' + SLOTS[c.slot];
    return 'Năm ' + c.year + ' • Mùa ' + SEASONS[c.season] + ' • Ngày ' + c.day + ' • ' + SLOTS[c.slot];
  }
  function advance(s, slots) {
    s = s || state;
    var c = s.clock;
    var passedDays = 0;
    slots = Math.max(0, Math.floor(slots || 0));
    for (var i = 0; i < slots; i++) {
      c.slot++;
      if (c.slot > 3) {
        c.slot = 0; c.day++; passedDays++;
        if (c.day > DAYS_PER_SEASON) {
          c.day = 1; c.season++;
          if (c.season > 3) { c.season = 0; c.year++; }
        }
      }
    }
    emit('clock', { slots: slots, passedDays: passedDays });
    return passedDays;
  }
  function setClock(s, year, season, day, slot) {
    s = s || state;
    s.clock = { year: year, season: season, day: day, slot: slot };
    emit('clock', {});
  }
  function isNight(s) { return (s || state).clock.slot === 3; }

  /* Thời tiết chiến đấu theo Mùa, Buổi và Địa hình tỉnh */
  function getProvinceBattleWeather(s, provinceId) {
    s = s || state;
    var pv = province(provinceId || (s && s.provinceId));
    if (!pv || !s) return 'clear';
    var season = s.clock.season, day = s.clock.day, biome = pv.biome, h = (parseInt(pv.id.slice(1), 10) * 13 + day * 7 + season * 19) % 10;
    if (biome === 'coastal_sand_island' && (pv.id === 'P39' || pv.id === 'P40') && h < 4) return 'sandstorm';
    if (biome === 'terraced_highland' && season === 3 && h < 5) return 'snow';
    if ((biome === 'mekong_floating_wetland' || biome === 'karst_bay') && (season === 1 || season === 2) && h < 4) return 'rain';
    if ((pv.regionId === 'nam_trung_bo' || pv.regionId === 'tay_nguyen') && season === 1 && s.clock.slot <= 1 && h < 4) return 'sun';
    return 'clear';
  }

  /* V10 — Thời tiết gọi đúng loài, cấp hoang dã bám sát đội và chuỗi bắt cùng loài. */
  var WEATHER_LURE = { rain: ['water', 'electric', 'bug'], sun: ['fire', 'grass', 'ground'], snow: ['ice', 'steel'], sandstorm: ['rock', 'ground', 'steel'] };
  function weatherLure(s, pid) { return WEATHER_LURE[getProvinceBattleWeather(s, pid)] || null; }
  function wildRange(avg) {
    if (avg < 8) return [Math.max(2, avg - 3), Math.max(2, avg - 1)];
    if (avg < 12) return [Math.max(2, avg - 3), avg];
    if (avg < 20) return [avg - 3, avg + 2];
    if (avg < 35) return [avg - 4, avg + 4];
    return [avg - 4, avg + 6];
  }
  function chainBonus(s, id) {
    var c = (s || state).chain || {}, n = c.id && c.id === id ? c.n : 0;
    return { n: n, shiny: 1 + Math.min(20, n) * 0.2, perfect: n >= 10 ? 3 : n >= 6 ? 2 : n >= 3 ? 1 : 0, level: Math.min(3, Math.floor(n / 4)) };
  }
  // Bắt cùng loài thì nối chuỗi, bắt loài khác bắt đầu lại, thua trận mất chuỗi.
  function chainResult(s, id, winner) {
    var c = s.chain || (s.chain = { id: 0, n: 0, best: 0 });
    if (winner === 'caught') { c.n = c.id === id ? c.n + 1 : 1; c.id = id; c.best = Math.max(c.best || 0, c.n); }
    else if (winner === 'enemy') { c.n = 0; c.id = 0; }
    return c;
  }
  // Thưởng đầy đủ lần đầu trong ngày, các lần đấu lại sau đó giảm để tiền không lạm phát.
  function firstToday(s, key) {
    var day = totalDays(s), book = s.rewardDay || (s.rewardDay = {}), fresh = book[key] !== day;
    book[key] = day;
    return fresh;
  }

  /* Đàn Pokémon Di Cư Theo Ngày (Daily Outbreaks — giúp săn loài hiếm khắp 64 tỉnh) */
  function getDailyOutbreaks(s) {
    s = s || state;
    var list = provinces();
    if (!list.length || !s) return [];
    var td = totalDays(s);
    var out = [], usedP = {};
    for (var k = 0; k < 4; k++) {
      var idx = ((td * 17 + k * 19 + 7) % list.length);
      while (usedP[idx]) idx = (idx + 1) % list.length;
      usedP[idx] = true;
      var pv = list[idx];
      var pool = (pv.wildPool && pv.wildPool.rare && pv.wildPool.rare.length) ? pv.wildPool.rare : ((pv.wildPool && pv.wildPool.uncommon) || [25]);
      var sid = pool[(td * 11 + k * 5) % pool.length];
      var sp = species(sid);
      out.push({
        provinceId: pv.id,
        provinceName: pv.name,
        speciesId: sid,
        speciesName: sp ? sp.name : ('#' + sid)
      });
    }
    return out;
  }

  /* ----------------------------- bậc danh hiệu --------------------------- */
  function titleOf(rating) {
    var t = RATING_TITLES[0];
    for (var i = 0; i < RATING_TITLES.length; i++) if (rating >= RATING_TITLES[i].min) t = RATING_TITLES[i];
    return t.name;
  }
  function nextTitle(rating) {
    for (var i = 0; i < RATING_TITLES.length; i++) if (rating < RATING_TITLES[i].min) return RATING_TITLES[i];
    return null;
  }
  function dexTitle(n) {
    for (var i = 0; i < DEX_TITLES.length; i++) if (n >= DEX_TITLES[i].min) return DEX_TITLES[i].name;
    return DEX_TITLES[DEX_TITLES.length - 1].name;
  }
  function addRating(pts) {
    if (!state) return;
    var before = titleOf(state.rating);
    state.rating = Math.max(0, Math.round(state.rating + (pts || 0)));
    var after = titleOf(state.rating);
    if (before !== after) emit('title', { from: before, to: after });
  }

  /* ----------------------------- khởi tạo state V2 ----------------------- */
  function emptyState() {
    return {
      version: SAVE_VERSION,
      saveSlot: activeSlot,
      trainerName: 'Huấn Luyện Viên',
      provinceId: 'P01', homeProvinceId: 'P01',
      clock: { year: 1, season: 0, day: 1, slot: 0 },
      money: 6500, rating: 100,
      badges: [], trophies: [], worldTitles: [],
      caughtCount: 0,
      pokedex: { seen: {}, caught: {} },
      party: [], pc: [],
      bag: { poke_ball: 12, great_ball: 3, potion: 6 },
      activeTournament: null,
      quests: {}, defeatedLocal: {}, visited: {}, visitedLandmarks: {},
      clearedSyndicate: {}, conqueredSanctums: {}, quizAnswered: {},
      battleTowerStreak: 0, battleTowerBest: 0, activeTowerRun: null,
      stats: { wins: 0, wildWins: 0, trainerWins: 0, caught: 0, steps: 0, tournamentsWon: 0, flights: 0, sanctumsCleared: 0 },
      settings: { muted: false },
      chain: { id: 0, n: 0, best: 0 }, achievements: {}, rewardDay: {},
      targetProvinceId: null,
      createdAt: Date.now(), savedAt: 0
    };
  }

  function newGame(opts) {
    opts = opts || {};
    if (opts.slot && opts.slot >= 1 && opts.slot <= MAX_SLOTS) setActiveSlot(opts.slot);
    state = emptyState();
    state.saveSlot = activeSlot;
    state.trainerName = (opts.name || 'Huấn Luyện Viên').trim().slice(0, 24) || 'Huấn Luyện Viên';
    state.provinceId = opts.provinceId || 'P01';
    state.homeProvinceId = state.provinceId;
    state.visited[state.provinceId] = true;
    var starter = createMon(opts.starterId || 25, 5, { provinceId: state.provinceId, friendship: 110 });
    addMon(state, starter, true);
    var pv = province(state.provinceId);
    if (pv && pv.cuisineItem) addItem(state, pv.cuisineItem.id, 2);
    if (opts.cheat && typeof opts.cheat === 'function') opts.cheat(state);
    emit('new', {});
    return state;
  }

  /* --------------------------- Pokédex & đội hình ------------------------ */
  function markSeen(s, id) { s = s || state; if (id) s.pokedex.seen[id] = true; }
  function markCaught(s, id) {
    s = s || state;
    if (!id) return false;
    s.pokedex.seen[id] = true;
    if (!s.pokedex.caught[id]) {
      s.pokedex.caught[id] = true;
      s.caughtCount = countKeys(s.pokedex.caught);
      return true;
    }
    return false;
  }
  function dexStatus(s, id) {
    s = s || state;
    if (s.pokedex.caught[id]) return 'caught';
    if (s.pokedex.seen[id]) return 'seen';
    return 'unknown';
  }
  function recountDex(s) {
    s = s || state;
    s.caughtCount = countKeys(s.pokedex.caught);
    return s.caughtCount;
  }

  function addMon(s, mon, silent) {
    s = s || state;
    var isNew = markCaught(s, mon.speciesId);
    if (!mon.caughtProvinceId) mon.caughtProvinceId = s.provinceId;
    if (!mon.ability) {
      var sp = species(mon.speciesId);
      mon.ability = (sp && sp.abilities && sp.abilities[0]) || 'keen-eye';
    }
    if (mon.friendship == null) mon.friendship = 80;
    var where;
    if (s.party.length < 6) { s.party.push(mon); where = 'party'; }
    else { s.pc.push(mon); where = 'pc'; }
    if (!silent) emit('mon_added', { mon: mon, where: where, isNew: isNew });
    return { where: where, isNew: isNew };
  }
  function findMon(s, uid) {
    s = s || state;
    var i;
    for (i = 0; i < s.party.length; i++) if (s.party[i].uid === uid) return { mon: s.party[i], where: 'party', index: i };
    for (i = 0; i < s.pc.length; i++) if (s.pc[i].uid === uid) return { mon: s.pc[i], where: 'pc', index: i };
    return null;
  }
  function aliveCount(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (list[i].currentHp > 0) n++;
    return n;
  }
  function moveMon(s, uid, to) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy Pokémon.' };
    if (s.activeTournament) return { ok: false, reason: 'Đang trong giải đấu — không thể thay đổi đội hình lúc này!' };
    if (to === 'party') {
      if (f.where === 'party') return { ok: false, reason: 'Đã ở trong đội hình.' };
      if (s.party.length >= 6) return { ok: false, reason: 'Đội hình đã đủ 6 Pokémon. Hãy gửi một bạn về PC trước.' };
      s.pc.splice(f.index, 1); s.party.push(f.mon);
    } else {
      if (f.where === 'pc') return { ok: false, reason: 'Đã ở trong Kho PC.' };
      if (s.party.length <= 1) return { ok: false, reason: 'Phải giữ lại ít nhất 1 Pokémon trong đội hình!' };
      s.party.splice(f.index, 1); s.pc.push(f.mon);
    }
    emit('party', {});
    return { ok: true };
  }
  function swapParty(s, i, j) {
    s = s || state;
    if (i < 0 || j < 0 || i >= s.party.length || j >= s.party.length || i === j) return false;
    var t = s.party[i]; s.party[i] = s.party[j]; s.party[j] = t;
    emit('party', {});
    return true;
  }
  function releaseMon(s, uid) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy.' };
    if (f.where === 'party' && s.party.length <= 1) return { ok: false, reason: 'Phải giữ lại ít nhất 1 Pokémon trong đội!' };
    if (s.activeTournament) return { ok: false, reason: 'Đang trong giải đấu.' };
    (f.where === 'party' ? s.party : s.pc).splice(f.index, 1);
    emit('party', {});
    return { ok: true };
  }
  function healMon(mon, full) {
    var B = global.PKVN_BATTLE;
    if (full && B && typeof B.healPokemonFull === 'function') { try { B.healPokemonFull(mon); return; } catch (e) { /* dự phòng */ } }
    mon.currentHp = mon.maxHp;
    mon.status = null;
    if (full && mon.moves) for (var i = 0; i < mon.moves.length; i++) if (mon.moves[i].maxPp != null) mon.moves[i].pp = mon.moves[i].maxPp;
  }
  function healParty(s) {
    s = s || state;
    for (var i = 0; i < s.party.length; i++) healMon(s.party[i], true);
    emit('party', {});
  }
  function partyMaxLevel(s) {
    s = s || state;
    var m = 1;
    for (var i = 0; i < s.party.length; i++) m = Math.max(m, s.party[i].level);
    return m;
  }
  function partyAvgLevel(s) {
    s = s || state;
    if (!s.party.length) return 5;
    var t = 0;
    for (var i = 0; i < s.party.length; i++) t += s.party[i].level;
    return t / s.party.length;
  }
  function monTypes(mon) {
    var sp = species(mon.speciesId);
    return (mon.types && mon.types.length) ? mon.types : (sp ? sp.types : ['normal']);
  }

  /* -------------------------------- túi đồ V2 ---------------------------- */
  function catalogOf(group) {
    var B = global.PKVN_BATTLE || {};
    var src = B[group], out = {};
    if (!src) return out;
    if (Array.isArray(src)) {
      for (var i = 0; i < src.length; i++) if (src[i] && src[i].id) out[src[i].id] = src[i];
    } else {
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) {
        var v = src[k];
        if (v && typeof v === 'object') out[k] = v.id ? v : Object.assign({ id: k }, v);
      }
    }
    return out;
  }
  var itemCache = null;
  function itemCountSig() {
    var B = global.PKVN_BATTLE;
    return B ? (Object.keys(B.CONSUMABLES || {}).length + Object.keys(B.TMS || {}).length + 1) : 0;
  }
  function buildItemCache() {
    var map = {}, k;
    for (k in FALLBACK_ITEMS) map[k] = Object.assign({}, FALLBACK_ITEMS[k]);
    var groups = ['POKEBALLS', 'CONSUMABLES', 'HELD_ITEMS', 'TMS', 'MINTS', 'VITAMINS', 'EVO_STONES'];
    var kinds = { POKEBALLS: 'ball', CONSUMABLES: null, HELD_ITEMS: 'held', TMS: 'tm', MINTS: 'mint', VITAMINS: 'vitamin', EVO_STONES: 'evo' };
    for (var g = 0; g < groups.length; g++) {
      var cat = catalogOf(groups[g]);
      for (k in cat) {
        var base = map[k] || { id: k, kind: kinds[groups[g]] || 'misc', price: 2500, icon: '📦', desc: '' };
        var inc = cat[k];
        var merged = Object.assign({}, base);
        if (inc.name) merged.name = inc.name;
        if (inc.desc || inc.description) merged.desc = inc.desc || inc.description;
        if (inc.icon) merged.icon = inc.icon;
        if (typeof inc.price === 'number' && inc.price >= 0) merged.price = inc.price;
        else if (typeof inc.cost === 'number' && inc.cost >= 0) merged.price = inc.cost;
        var ctg = inc.category || inc.kind || kinds[groups[g]];
        var catMap = { heal: 'heal', status: 'status', revive: 'revive', evolution: 'evo', training: 'candy', ball: 'ball', held: 'held', mint: 'mint', vitamin: 'vitamin', tm: 'tm', cuisine: 'cuisine' };
        if (ctg) merged.kind = catMap[ctg] || merged.kind || ctg;
        if (typeof inc.healHp === 'number') merged.heal = inc.healHp;
        if (inc.healFull) merged.heal = 99999;
        if (inc.cureStatus) merged.cureStatus = true;
        if (typeof inc.reviveRatio === 'number') merged.reviveRatio = inc.reviveRatio;
        if (inc.moveId) merged.moveId = inc.moveId;
        if (inc.nature) merged.nature = inc.nature;
        if (inc.evStat) merged.evStat = inc.evStat;
        if (inc.resetEv) merged.resetEv = true;
        map[k] = merged;
      }
    }
    itemCache = { map: map, _n: itemCountSig() };
    return itemCache;
  }
  function itemInfo(id) {
    if (!itemCache || itemCache._n !== itemCountSig()) buildItemCache();
    if (itemCache.map[id]) return itemCache.map[id];
    if (/^spec_P\d\d$/.test(id)) {
      var pv = province(id.slice(5)), si = pv && pv.specialtyItem;
      return { id: id, name: si ? si.name : 'Bảo Vật Làng Nghề', kind: 'held', price: 3500, icon: '🏺', desc: si ? si.effectDesc : 'Bảo vật thủ công của tỉnh.', specialty: true };
    }
    if (/^cuisine_P\d\d$/.test(id)) {
      var pv2 = province(id.slice(8)), ci = pv2 && pv2.cuisineItem;
      return { id: id, name: ci ? ci.name : 'Ẩm Thực Đặc Sản', kind: 'cuisine', price: (ci && ci.price) || 1600, icon: '🍜', friendshipGain: (ci && ci.friendshipGain) || 38, desc: ci ? ci.effectDesc : 'Món ngon truyền thống tăng mạnh Độ thân mật & hồi 50% HP + PP.', cuisine: true };
    }
    if (/^relic_P\d\d$/.test(id)) {
      var pv3 = province(id.slice(6)), sc = pv3 && pv3.apexSanctum;
      return { id: id, name: sc ? sc.relicName : ('Tín Vật Địa Linh ' + (pv3 ? pv3.name : '')), kind: 'relic', price: 0, icon: '🔱', desc: 'Tín vật thiêng do Thủ lĩnh tỉnh trao tặng, dùng khai mở Bí Cảnh Thần Thú 2 Pha.' };
    }
    if (/^tm_\d+$/.test(id)) {
      var B = global.PKVN_BATTLE, tm = B && B.getTMInfo ? B.getTMInfo(id) : null;
      if (tm) return { id: id, name: tm.name || ('Bí Kíp ' + id.toUpperCase()), kind: 'tm', price: tm.price || 4500, icon: '📘', moveId: tm.moveId, desc: tm.desc || 'Bí kíp truyền thụ tuyệt kỹ cho Pokémon tương thích.' };
      return { id: id, name: 'Bí Kíp Võ Học ' + id.toUpperCase(), kind: 'tm', price: 4500, icon: '📘', desc: 'Bí kíp truyền thụ chiêu thức chiến thuật.' };
    }
    return { id: id, name: id, kind: 'misc', price: 0, icon: '📦', desc: '' };
  }

  function addItem(s, id, qty) {
    s = s || state;
    qty = qty == null ? 1 : qty;
    s.bag[id] = (s.bag[id] || 0) + qty;
    if (s.bag[id] <= 0) delete s.bag[id];
  }
  function itemCount(s, id) { return ((s || state).bag[id]) || 0; }
  function removeItem(s, id, qty) {
    s = s || state;
    qty = qty == null ? 1 : qty;
    if (itemCount(s, id) < qty) return false;
    s.bag[id] -= qty;
    if (s.bag[id] <= 0) delete s.bag[id];
    return true;
  }
  function addMoney(s, n) { s = s || state; s.money = Math.max(0, Math.round(s.money + n)); emit('money', {}); }

  function shopStock(provinceId) {
    var list = [], seen = {};
    for (var i = 0; i < SHOP_STOCK.length; i++) {
      var it = itemInfo(SHOP_STOCK[i]);
      if (it.price > 0 && !seen[it.id]) { seen[it.id] = true; list.push(it); }
    }
    var pv = province(provinceId);
    if (pv) {
      if (pv.cuisineItem) {
        var ci = itemInfo(pv.cuisineItem.id);
        if (!seen[ci.id]) { seen[ci.id] = true; list.unshift(ci); }
      }
      if (pv.specialtyItem) {
        var si = itemInfo(pv.specialtyItem.id || ('spec_' + provinceId));
        if (!seen[si.id]) { seen[si.id] = true; list.unshift(si); }
      }
      /* Mỗi tỉnh bán 3 Bí kíp TM đặc trưng theo mã tỉnh */
      var pnum = parseInt(pv.id.slice(1), 10) || 1;
      for (var t = 0; t < 3; t++) {
        var tmId = 'tm_' + ('0' + (((pnum * 3 + t * 7) % 36) + 1)).slice(-2);
        var tmIt = itemInfo(tmId);
        if (tmIt && tmIt.price > 0 && !seen[tmIt.id]) { seen[tmIt.id] = true; list.push(tmIt); }
      }
    }
    return list;
  }
  function buy(s, itemId, qty, provinceId) {
    s = s || state;
    qty = Math.max(1, qty || 1);
    var stock = shopStock(provinceId || s.provinceId), it = null;
    for (var i = 0; i < stock.length; i++) if (stock[i].id === itemId) it = stock[i];
    if (!it) return { ok: false, reason: 'Cửa hàng không bán mặt hàng này.' };
    var cost = it.price * qty;
    if (s.money < cost) return { ok: false, reason: 'Không đủ tiền! Cần ' + fmtNum(cost) + ' ₫.' };
    s.money -= cost;
    addItem(s, itemId, qty);
    emit('money', {});
    return { ok: true, cost: cost, item: it, qty: qty };
  }
  function sell(s, itemId, qty) {
    s = s || state;
    qty = Math.max(1, qty || 1);
    var it = itemInfo(itemId);
    if (it.kind === 'relic' || itemId === 'master_ball') return { ok: false, reason: 'Tín vật thiêng không thể đem bán!' };
    if (!removeItem(s, itemId, qty)) return { ok: false, reason: 'Không đủ số lượng.' };
    var gain = Math.floor((it.price || 200) * 0.45) * qty;
    s.money += gain;
    emit('money', {});
    return { ok: true, gain: gain, qty: qty };
  }

  /* ------------------ Vật phẩm giữ, Ẩm thực, Võ đường EV, Mint, TM -------- */
  function giveHeldItem(s, uid, itemId) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy Pokémon.' };
    if (s.activeTournament && f.where === 'party') {
      return { ok: false, reason: 'Đang trong giải đấu — đội hình đã niêm phong!' };
    }
    var mon = f.mon;
    if (itemId && itemCount(s, itemId) < 1) return { ok: false, reason: 'Hết vật phẩm.' };
    if (mon.heldItem) addItem(s, mon.heldItem, 1);
    if (itemId) { removeItem(s, itemId, 1); mon.heldItem = itemId; } else { mon.heldItem = null; }
    emit('party', {});
    return { ok: true };
  }

  function recalcMon(mon) {
    var B = global.PKVN_BATTLE;
    if (B && typeof B.recalculateStats === 'function') B.recalculateStats(mon, true);
  }

  function useHealItem(s, uid, itemId, extraOpts) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy Pokémon.' };
    var mon = f.mon, it = itemInfo(itemId);
    if (itemCount(s, itemId) < 1) return { ok: false, reason: 'Bạn không có vật phẩm này.' };
    var kind = it.kind;

    if (kind === 'revive') {
      if (mon.currentHp > 0) return { ok: false, reason: 'Pokémon này vẫn còn sức chiến đấu.' };
      mon.currentHp = Math.max(1, Math.floor(mon.maxHp * (it.reviveRatio || 0.5))); mon.status = null;
    } else if (kind === 'heal') {
      if (mon.currentHp <= 0) return { ok: false, reason: 'Pokémon đã gục — hãy dùng Hồi Sinh Thảo.' };
      /* Đã vá lỗi V1: Cho phép dùng Hoàn Nguyên Đan (full_restore) khi HP đầy nhưng đang dính trạng thái! */
      if (mon.currentHp >= mon.maxHp && !(it.cureStatus && mon.status)) return { ok: false, reason: 'HP đã đầy.' };
      mon.currentHp = Math.min(mon.maxHp, mon.currentHp + (it.heal || 40));
      if (it.cureStatus) mon.status = null;
    } else if (kind === 'status') {
      if (!mon.status) return { ok: false, reason: 'Pokémon không có trạng thái bất thường.' };
      mon.status = null;
    } else if (kind === 'cuisine') {
      mon.friendship = clamp((mon.friendship || 80) + (it.friendshipGain || 38), 0, 255);
      if (mon.currentHp > 0) mon.currentHp = Math.min(mon.maxHp, mon.currentHp + Math.ceil(mon.maxHp * 0.5));
      if (mon.moves) mon.moves.forEach(function (mv) { mv.pp = mv.maxPp || mv.pp; });
      removeItem(s, itemId, 1);
      notify('COOK_SPECIALTY', { itemId: itemId });
      emit('party', {});
      var evoAfterFood = evoOptionsFor(mon, null);
      return { ok: true, message: mon.nickname + ' rất thích ' + it.name + '! (Thân mật: ' + mon.friendship + '/255)', evolveTo: evoAfterFood.length ? evoAfterFood[0].id : null };
    } else if (kind === 'mint') {
      var targetNat = it.nature || itemId.replace(/^mint_/, '');
      if (mon.nature === targetNat) return { ok: false, reason: 'Pokémon đã mang tính cách ' + targetNat + ' rồi.' };
      mon.nature = targetNat;
      recalcMon(mon);
      removeItem(s, itemId, 1);
      notify('DOJO_TRAIN', { itemId: itemId });
      emit('party', {});
      return { ok: true, message: 'Đã đổi thiên hướng tính cách sang ' + targetNat.toUpperCase() + '!' };
    } else if (kind === 'vitamin') {
      if (!mon.evs || Array.isArray(mon.evs)) mon.evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      if (it.resetEv) {
        mon.evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        recalcMon(mon);
        removeItem(s, itemId, 1);
        emit('party', {});
        return { ok: true, message: 'Đã tẩy tủy đặt lại toàn bộ EV về 0!' };
      }
      var sk = it.evStat || 'atk';
      var tot = (mon.evs.hp || 0) + (mon.evs.atk || 0) + (mon.evs.def || 0) + (mon.evs.spa || 0) + (mon.evs.spd || 0) + (mon.evs.spe || 0);
      if ((mon.evs[sk] || 0) >= 252 || tot >= 510) return { ok: false, reason: 'Chỉ số EV này hoặc tổng 510 EV đã đạt giới hạn tối đa!' };
      var add = Math.min(40, 252 - (mon.evs[sk] || 0), 510 - tot);
      mon.evs[sk] = (mon.evs[sk] || 0) + add;
      recalcMon(mon);
      removeItem(s, itemId, 1);
      notify('DOJO_TRAIN', { itemId: itemId });
      emit('party', {});
      return { ok: true, message: 'Võ đường: +' + add + ' EV ' + sk.toUpperCase() + '!' };
    } else if (kind === 'tm') {
      var B = global.PKVN_BATTLE;
      if (B && typeof B.useItemOnPokemon === 'function') {
        var tr = B.useItemOnPokemon(mon, itemId, extraOpts || {});
        if (!tr.ok) return tr;
        /* Bí kíp TM truyền thống có thể tái sử dụng hoặc tiêu hao 1 cuốn; ở V2.0 giữ lại Bí kíp vĩnh viễn như Gen 5-8! */
        notify('DOJO_TRAIN', { tmId: itemId });
        emit('party', {});
        return tr;
      }
      return { ok: false, reason: 'Chưa nạp hệ thống Bí kíp.' };
    } else {
      return { ok: false, reason: 'Vật phẩm này không dùng trực tiếp tại đây.' };
    }
    removeItem(s, itemId, 1);
    emit('party', {});
    return { ok: true };
  }

  /* ---------------------- tiến hóa 8 điều kiện & lên cấp ----------------- */
  function currentTimeTag(s) {
    s = s || state;
    return (s && s.clock && s.clock.slot === 3) ? 'night' : 'day';
  }
  function evoOptionsFor(mon, itemId) {
    var sp = species(mon.speciesId), out = [];
    if (!sp || !sp.evoTo) return out;
    var tod = currentTimeTag(state);
    var B = global.PKVN_BATTLE;
    if (B && typeof B.canEvolveNow === 'function') {
      try {
        var r = B.canEvolveNow(mon, itemId || null, { timeOfDay: state ? state.clock.slot : 0, todTag: tod });
        if (r && r.options && r.options.length) return r.options.slice();
      } catch (e) { /* dự phòng dưới */ }
    }
    for (var i = 0; i < sp.evoTo.length; i++) {
      var e = sp.evoTo[i];
      if (itemId) {
        var isUniversalStone = itemId === 'evo_stone' && /_stone$/.test(e.trigger);
        if (e.trigger === itemId || e.altStone === itemId || isUniversalStone) out.push(e);
      } else {
        if (e.timeOfDay && e.timeOfDay !== tod) continue;
        if (e.trigger === 'level' && mon.level >= (e.minLv || 1)) out.push(e);
        else if (e.trigger === 'friendship' && (mon.friendship || 80) >= (e.minFriendship || 160)) {
          if (e.requireMoveType) {
            var hasType = (mon.moves || []).some(function (mv) { return mv.type === e.requireMoveType; });
            if (!hasType && mon.level < 24) continue;
          }
          out.push(e);
        }
      }
    }
    return out;
  }

  function evolve(s, uid, targetId) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy Pokémon.' };
    var mon = f.mon, B = global.PKVN_BATTLE, from = mon.speciesId;
    if (B && typeof B.evolvePokemon === 'function') {
      try { B.evolvePokemon(mon, targetId); } catch (e) { mon.speciesId = targetId; }
    } else {
      mon.speciesId = targetId;
    }
    if (mon.speciesId !== targetId) mon.speciesId = targetId;
    var toSp = species(targetId);
    if (toSp && toSp.abilities && toSp.abilities.length) {
      if (!mon.ability || (toSp.abilities.indexOf(mon.ability) < 0)) mon.ability = toSp.abilities[0];
    }
    markCaught(s, targetId);
    notify('EVOLVE', { fromId: from, toId: targetId });
    emit('party', {});
    emit('evolved', { mon: mon, from: from, to: targetId });
    return { ok: true, from: from, to: targetId };
  }

  function grantExp(mon, amount, opts) {
    opts = opts || {};
    var B = global.PKVN_BATTLE, before = mon.level, r = null;
    if (B && typeof B.gainExpAndCheckEvolution === 'function') {
      try { r = B.gainExpAndCheckEvolution(mon, amount, { autoEvolve: false, manualLearn: opts.manualLearn !== false }); } catch (e) { r = null; }
    }
    if (!r) {
      mon.exp = (mon.exp || 0) + amount;
      while (mon.exp >= mon.nextLevelExp && mon.level < 100) { mon.level++; mon.nextLevelExp = mon.level * mon.level * mon.level; mon.maxHp += 3; }
    }
    var gained = mon.level - before;
    if (gained > 0) {
      mon.friendship = clamp((mon.friendship || 80) + gained * 3, 0, 255);
      notify('EVOLVE_OR_TRAIN', { levels: gained, train: true });
    }
    var evoOpts = (r && r.evolutionOptions && r.evolutionOptions.length) ? r.evolutionOptions : evoOptionsFor(mon, null);
    return {
      levelsGained: gained,
      evolveTo: evoOpts.length ? evoOpts[0].id : null,
      evolveOptions: evoOpts,
      pendingLearnMoves: (r && r.pendingLearnMoves) || [],
      raw: r
    };
  }

  function useRareCandy(s, uid) {
    s = s || state;
    var f = findMon(s, uid);
    if (!f) return { ok: false, reason: 'Không tìm thấy Pokémon.' };
    if (itemCount(s, 'rare_candy') < 1) return { ok: false, reason: 'Bạn không có Kẹo Kinh Nghiệm.' };
    if (f.mon.level >= 100) return { ok: false, reason: 'Pokémon đã đạt cấp tối đa.' };
    removeItem(s, 'rare_candy', 1);
    var need = Math.max(1, (f.mon.nextLevelExp || 100) - (f.mon.exp || 0));
    var r = grantExp(f.mon, need, { manualLearn: true });
    if (f.mon.currentHp > 0) f.mon.currentHp = Math.min(f.mon.maxHp, f.mon.currentHp + Math.max(1, Math.round(f.mon.maxHp * 0.05)));
    emit('party', {});
    return { ok: true, levelsGained: r.levelsGained, evolveTo: r.evolveTo, evolveOptions: r.evolveOptions, pendingLearnMoves: r.pendingLearnMoves };
  }

  /* ------------------------------ Điểm trình độ -------------------------- */
  function worldEligibilityFallback(s) {
    var tl = (s.trophies || []);
    var aCups = tl.filter(function (t) { return t.tier === 'A'; }).length;
    var bPlus = tl.filter(function (t) { return t.tier === 'A' || t.tier === 'B'; }).length;
    return [
      { label: 'Điểm Trình Độ ≥ 1.000 (Đại Sư)', ok: s.rating >= 1000, current: s.rating, required: 1000 },
      { label: 'Thu thập ≥ 120 loài Pokédex', ok: s.caughtCount >= 120, current: s.caughtCount, required: 120 },
      { label: 'Ấn Chương Tỉnh ≥ 6', ok: s.badges.length >= 6, current: s.badges.length, required: 6 },
      { label: 'Vô địch 1 Giải Hạng A (hoặc ≥ 3 cúp Hạng B+)', ok: aCups >= 1 || bPlus >= 3, current: bPlus, required: 3 }
    ];
  }

  /* ------------------ NHIỆM VỤ 20 CƠ CHẾ & CỐT TRUYỆN 8 CHƯƠNG ---------- */
  function questsOf(pid) {
    var by = global.PKVN_QUESTS_BY_PROVINCE || {};
    return by[pid] || [];
  }
  function allQuests() {
    if (global.PKVN_ALL_QUESTS && global.PKVN_ALL_QUESTS.length) return global.PKVN_ALL_QUESTS;
    var out = [], by = global.PKVN_QUESTS_BY_PROVINCE || {};
    for (var k in by) out = out.concat(by[k]);
    return out;
  }
  function questNeeded(q) {
    var t = q.target || {};
    if (['VISIT_LANDMARK', 'RELIC_PUZZLE', 'CULTURE_QUIZ', 'LOCAL_TRAINER_DUEL', 'RIVAL_ENCOUNTER', 'DARK_SYNDICATE_BATTLE', 'GUARDIAN_BOSS_DUEL', 'APEX_SANCTUM_SEAL'].indexOf(q.type) >= 0) return 1;
    return Math.max(1, t.count || 1);
  }
  function questRec(s, qid) {
    s = s || state;
    if (!s.quests[qid]) s.quests[qid] = { p: 0, claimed: false };
    return s.quests[qid];
  }
  function surveyCount(s, q) {
    var t = q.target || {}, n = 0, i, seen = {};
    for (i = 0; i < s.party.length; i++) {
      var types = monTypes(s.party[i]);
      if (t.pokemonType) { if (types.indexOf(t.pokemonType) >= 0) n++; }
      else { for (var j = 0; j < types.length; j++) seen[types[j]] = true; }
    }
    return t.pokemonType ? n : countKeys(seen);
  }
  function questProgress(s, q) {
    s = s || state;
    var rec = s.quests[q.id] || { p: 0, claimed: false };
    var need = questNeeded(q);
    var cur = rec.p;
    if ((q.type === 'SURVEY_TEAM_TYPE' || q.type === 'COOK_SPECIALTY') && !rec.claimed) {
      cur = Math.max(cur, surveyCount(s, q));
    }
    if ((q.type === 'EVOLVE_OR_TRAIN' || q.type === 'TEACH_TM_OR_DOJO') && !rec.claimed && q.target && q.target.level) {
      cur = Math.max(cur, partyMaxLevel(s) >= q.target.level ? need : 0);
    }
    if (q.type === 'APEX_SANCTUM_SEAL' && !rec.claimed && s.conqueredSanctums && s.conqueredSanctums[q.provinceId]) {
      cur = need;
    }
    cur = Math.min(cur, need);
    return { cur: cur, need: need, done: cur >= need, claimed: !!rec.claimed };
  }

  function notify(type, payload) {
    if (!state) return [];
    payload = payload || {};
    var qs = questsOf(state.provinceId), completed = [];
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i], rec = questRec(state, q.id), t = q.target || {};
      if (rec.claimed) continue;
      var need = questNeeded(q), before = rec.p, inc = 0;
      switch (q.type) {
        case 'CAPTURE_TYPE':
          if (type === 'CAPTURE' && (!t.pokemonType || (payload.types || []).indexOf(t.pokemonType) >= 0)) inc = 1;
          break;
        case 'CAPTURE_SPECIES':
          if (type === 'CAPTURE' && (t.speciesId == null || payload.speciesId === t.speciesId)) inc = 1;
          break;
        case 'WIN_WILD_BATTLES':
        case 'WEATHER_EXPEDITION':
          if (type === 'WIN_WILD' || type === 'CAPTURE') inc = 1;
          break;
        case 'NIGHT_INVESTIGATION':
          if (type === 'WIN_WILD' || type === 'CAPTURE') inc = (state.clock.slot >= 2) ? 2 : 1;
          break;
        case 'VISIT_LANDMARK':
        case 'RELIC_PUZZLE':
          if (type === 'VISIT_LANDMARK' && (!t.landmarkId || payload.landmarkId === t.landmarkId)) inc = need;
          break;
        case 'CULTURE_QUIZ':
          if (type === 'QUIZ_SOLVED' && payload.questId === q.id) inc = need;
          break;
        case 'COOK_SPECIALTY':
          if (type === 'COOK_SPECIALTY') inc = need;
          break;
        case 'EVOLVE_OR_TRAIN':
        case 'TEACH_TM_OR_DOJO':
          if (type === 'EVOLVE' || type === 'DOJO_TRAIN') inc = need;
          else if (type === 'EVOLVE_OR_TRAIN') inc = payload.levels || 1;
          break;
        case 'LOCAL_TRAINER_DUEL':
        case 'RIVAL_ENCOUNTER':
        case 'DARK_SYNDICATE_BATTLE':
          if (type === 'DUEL' && payload.questId === q.id) inc = need;
          break;
        case 'GUARDIAN_BOSS_DUEL':
          if (type === 'GUARDIAN' || (type === 'DUEL' && payload.questId === q.id)) inc = need;
          break;
        case 'APEX_SANCTUM_SEAL':
          if (type === 'APEX_SANCTUM_CLEARED' && (!payload.provinceId || payload.provinceId === q.provinceId)) inc = need;
          break;
        case 'ENTER_PROVINCE_TOURNAMENT':
          if (type === 'ENTER_TOURNAMENT' && !payload.isWorld) inc = 1;
          break;
        case 'WIN_PROVINCE_TOURNAMENT':
          if (type === 'WIN_TOURNAMENT' && !payload.isWorld && (!t.tier || t.tier === payload.tier)) inc = 1;
          break;
        default: break;
      }
      if (inc > 0) {
        rec.p = Math.min(need, rec.p + inc);
        if (before < need && rec.p >= need) completed.push(q);
      }
    }
    for (var k = 0; k < qs.length; k++) {
      var qq = qs[k];
      if (qq.type === 'SURVEY_TEAM_TYPE' || qq.type === 'COOK_SPECIALTY') {
        var pr = questProgress(state, qq), r2 = questRec(state, qq.id);
        if (pr.done && !r2.announced && !r2.claimed) { r2.announced = true; if (completed.indexOf(qq) < 0) completed.push(qq); }
      }
    }
    for (var c = 0; c < completed.length; c++) { questRec(state, completed[c].id).announced = true; emit('quest_done', { quest: completed[c] }); }
    if (completed.length || type) emit('quest', { type: type });
    return completed;
  }

  function answerCultureQuiz(s, qid, optionIdx) {
    s = s || state;
    var all = allQuests(), q = null;
    for (var i = 0; i < all.length; i++) if (all[i].id === qid) { q = all[i]; break; }
    if (!q || !q.target || !q.target.quiz) return { ok: false, reason: 'Không tìm thấy câu hỏi vấn đáp.' };
    var quiz = q.target.quiz;
    if (+optionIdx === +quiz.answerIndex) {
      s.quizAnswered[qid] = true;
      var done = notify('QUIZ_SOLVED', { questId: qid });
      return { ok: true, correct: true, explanation: quiz.explanation, completed: done };
    }
    return { ok: true, correct: false, explanation: 'Chưa chính xác! Hãy suy ngẫm thêm về văn hóa – thắng cảnh của vùng đất này và chọn lại nhé.' };
  }

  function claimQuest(s, qid) {
    s = s || state;
    var q = null, all = allQuests();
    for (var i = 0; i < all.length; i++) if (all[i].id === qid) { q = all[i]; break; }
    if (!q) return { ok: false, reason: 'Không tìm thấy nhiệm vụ.' };
    var rec = questRec(s, qid), pr = questProgress(s, q);
    if (rec.claimed) return { ok: false, reason: 'Đã nhận thưởng rồi.' };
    if (!pr.done) return { ok: false, reason: 'Nhiệm vụ chưa hoàn thành.' };
    rec.claimed = true; rec.p = pr.need;
    if (q.type === 'DARK_SYNDICATE_BATTLE') s.clearedSyndicate[q.provinceId] = true;
    var rw = q.rewards || {}, lines = [];
    if (rw.money) { s.money += rw.money; lines.push('+' + fmtNum(rw.money) + ' ₫'); }
    if (rw.ratingPts) { addRating(rw.ratingPts); lines.push('+' + rw.ratingPts + ' Điểm Trình Độ'); }
    if (rw.items) for (var j = 0; j < rw.items.length; j++) {
      addItem(s, rw.items[j].id, rw.items[j].qty || 1);
      lines.push('+' + (rw.items[j].qty || 1) + ' ' + itemInfo(rw.items[j].id).name);
    }
    var bonus = null;
    if (rw.bonusPokemonId) {
      var bl = Math.max(5, Math.round(partyAvgLevel(s)));
      bonus = createMon(rw.bonusPokemonId, bl, { provinceId: q.provinceId });
      var sp = species(rw.bonusPokemonId);
      addMon(s, bonus, true);
      lines.push('Pokémon đồng hành mới: ' + (sp ? sp.name : '#' + rw.bonusPokemonId) + ' Lv ' + bl);
    }
    if (q.type === 'GUARDIAN_BOSS_DUEL') {
      var bpid = rw.badgeProvinceId || q.provinceId;
      if (awardBadge(s, bpid)) lines.push('🏅 Ấn Chương Tỉnh ' + ((province(bpid) || {}).name || bpid));
      lines.push('🔱 Đã mở khóa cổng Bí Cảnh Thần Thú 2 Pha tại ' + ((province(bpid) || {}).name || bpid) + '!');
    }
    emit('money', {}); emit('party', {}); emit('quest', {});
    return { ok: true, lines: lines, bonus: bonus, quest: q };
  }

  function questStats(s) {
    s = s || state;
    var all = allQuests(), done = 0, claimed = 0;
    for (var i = 0; i < all.length; i++) {
      var pr = questProgress(s, all[i]);
      if (pr.claimed) claimed++;
      if (pr.done) done++;
    }
    return { total: all.length, done: done, claimed: claimed };
  }
  function awardBadge(s, pid) {
    s = s || state;
    if (pid && s.badges.indexOf(pid) < 0) { s.badges.push(pid); emit('badge', { provinceId: pid }); return true; }
    return false;
  }

  /* Tiến trình 8 Chương Long Mạch & Mở khóa Cộng Hưởng Linh Khí */
  function getStoryProgress(s) {
    s = s || state;
    var chapters = global.PKVN_STORY_CHAPTERS || [];
    var activeSyndicateIds = [];
    var currentStoryProv = null;
    var list = chapters.map(function (ch) {
      var badgesInReg = 0, syndDone = 0, syndTotal = 0;
      (ch.keyProvinces || []).forEach(function (pid) {
        if (s.badges.indexOf(pid) >= 0) badgesInReg++;
      });
      provinces().forEach(function (pv) {
        if (pv.regionId !== ch.regionId) return;
        var qs = questsOf(pv.id);
        qs.forEach(function (q) {
          if (q.type === 'DARK_SYNDICATE_BATTLE') {
            syndTotal++;
            var pr = questProgress(s, q);
            if (pr.done || pr.claimed || (s.clearedSyndicate && s.clearedSyndicate[pv.id])) syndDone++;
            else if (pv.isSyndicateTarget && activeSyndicateIds.indexOf(pv.id) < 0) activeSyndicateIds.push(pv.id);
          }
        });
      });
      var spiritUnlocked = badgesInReg >= 1 || syndDone >= 1;
      var chapterComplete = badgesInReg >= 2 && (syndTotal === 0 || syndDone >= Math.min(2, syndTotal));
      if (!chapterComplete && !currentStoryProv) {
        currentStoryProv = (!s.clearedSyndicate[ch.syndicateTargetProvince]) ? ch.syndicateTargetProvince : ch.keyProvinces[0];
      }
      return {
        chapter: ch,
        badgesInKey: badgesInReg,
        keyTotal: (ch.keyProvinces || []).length,
        syndicateDone: syndDone,
        syndicateTotal: syndTotal,
        spiritUnlocked: spiritUnlocked,
        completed: chapterComplete
      };
    });
    return {
      chapters: list,
      activeSyndicateProvinceIds: activeSyndicateIds,
      currentStoryProvinceId: currentStoryProv || 'P01'
    };
  }

  function canOpenApexSanctum(s, provinceId) {
    s = s || state;
    var pid = provinceId || s.provinceId;
    var hasBadge = s.badges.indexOf(pid) >= 0;
    var hasRelic = itemCount(s, 'relic_' + pid) > 0;
    return {
      ok: hasBadge || hasRelic,
      conquered: !!(s.conqueredSanctums && s.conqueredSanctums[pid]),
      reason: (hasBadge || hasRelic) ? 'Đã hội đủ Ấn Chương & Tín Vật Địa Linh!' : 'Cần đánh bại Thủ Lĩnh Tỉnh để nhận Ấn Chương & Tín Vật Địa Linh trước khi mở Bí Cảnh Thần Thú.'
    };
  }

  /* -------------------------- Pokémon hoang dã & Outbreak ---------------- */
  function pickFrom(arr) { return arr && arr.length ? arr[rnd(arr.length)] : null; }
  function rollWild(s, provinceId, opts) {
    s = s || state; opts = opts || {};
    var pid = provinceId || s.provinceId;
    var pv = province(pid);
    var pool = pv && pv.wildPool;
    var id = null, isOutbreak = false;

    /* Kiểm tra Đàn Di Cư Theo Ngày tại tỉnh này */
    var outbreaks = getDailyOutbreaks(s);
    for (var oi = 0; oi < outbreaks.length; oi++) {
      if (outbreaks[oi].provinceId === pid && Math.random() < 0.42) {
        id = outbreaks[oi].speciesId;
        isOutbreak = true;
        break;
      }
    }

    var link = s.chain || {};
    if (!id && pool && link.n > 0 && Math.random() < 0.3 && ['common', 'uncommon', 'rare'].some(function (t) { return (pool[t] || []).indexOf(link.id) >= 0; })) id = link.id;
    if (!id && pool) {
      var r = Math.random() * 100, night = s.clock.slot === 3;
      /* Giảm tỷ lệ chạm trán trực tiếp Apex ngoài cỏ xuống 0.4% vì Thần Thú chủ lực ngự trong Bí Cảnh 2 Pha */
      var tier = r < 62 ? 'common' : r < 89 ? 'uncommon' : r < 99.6 ? 'rare' : 'apex';
      if (opts.rareBoost && tier === 'common') tier = 'uncommon';
      if (opts.forceTier) tier = opts.forceTier;
      var list = pool[tier] || [];
      if (!list.length) list = pool.common && pool.common.length ? pool.common : (pool.uncommon || pool.rare || []);
      if (night && list.length > 3 && Math.random() < 0.35) {
        var nl = list.filter(function (sid) { var sp = species(sid); return sp && (sp.types.indexOf('ghost') >= 0 || sp.types.indexOf('dark') >= 0 || sp.types.indexOf('psychic') >= 0); });
        if (nl.length) list = nl;
      }
      var lure = weatherLure(s, pid);
      if (lure && Math.random() < 0.45) {
        var wl = list.filter(function (sid) { var sp = species(sid); return sp && sp.types.some(function (t) { return lure.indexOf(t) >= 0; }); });
        if (wl.length) list = wl;
      }
      id = pickFrom(list);
      opts._tier = tier;
    }
    if (!id) id = rint(1, 151);
    var rec = (pv && pv.recommendedLv) || [5, 12];
    var avg = partyAvgLevel(s);
    var target = rint(rec[0], Math.max(rec[0], rec[1]));
    var range = wildRange(avg), lv = Math.round(clamp(target, range[0], range[1]));
    var sp2 = species(id);
    if (sp2 && (sp2.tier === 'legendary' || sp2.tier === 'mythical')) lv = Math.round(clamp(Math.max(lv, avg + 5), avg < 15 ? 12 : 35, 100));
    if (sp2 && sp2.evoFrom && lv < 14 && avg >= 12) lv = 14;
    lv = clamp(lv, 2, 100);
    var sRate = (opts.shinyRate || SHINY_RATE_BASE) * (isOutbreak ? 3.0 : 1.0) * chainBonus(s, id).shiny;
    return { speciesId: id, level: lv, isShiny: Math.random() < sRate, isOutbreak: isOutbreak };
  }

  /* -------------- Mạng lưới Giao thông Cân bằng (Đường bộ • Tàu • Máy bay) */
  function haversine(a, b) {
    if (!a || !b) return 300;
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(x))));
  }
  function bfsRoute(fromId, toId) {
    if (fromId === toId) return [fromId];
    var prev = {}, q = [fromId], seen = {}, i;
    seen[fromId] = true;
    while (q.length) {
      var cur = q.shift();
      var pv = province(cur);
      var nb = (pv && pv.neighbors) || [];
      for (i = 0; i < nb.length; i++) {
        if (seen[nb[i]]) continue;
        seen[nb[i]] = true; prev[nb[i]] = cur;
        if (nb[i] === toId) {
          var path = [toId], p = toId;
          while (prev[p]) { p = prev[p]; path.unshift(p); }
          return path;
        }
        q.push(nb[i]);
      }
    }
    return null;
  }
  function travelOptions(s, fromId, toId) {
    s = s || state;
    var a = province(fromId), b = province(toId), opts = [];
    if (!a || !b || fromId === toId) return opts;
    var km = haversine(a, b), path = bfsRoute(fromId, toId);
    if (path) {
      var hops = path.length - 1;
      opts.push({
        mode: 'road', label: 'Đường bộ Quốc lộ qua các tỉnh lân cận', icon: '🚶', path: path, km: km,
        slots: Math.max(1, hops), cost: 0,
        desc: hops + ' chặng lân cận • Miễn phí • Có cơ hội nhặt vật phẩm dọc đường'
      });
    }
    /* Tàu hỏa Thống Nhất: Tiết kiệm (~4.5₫/km), ưu tiên tỉnh có ga đường sắt */
    var bothRail = !!(a.hasRailway && b.hasRailway);
    var eitherRail = !!(a.hasRailway || b.hasRailway);
    if (eitherRail || km >= 120) {
      var tSlots = Math.max(1, Math.ceil(km / (bothRail ? 280 : 210)));
      var tCost = Math.round((km * (bothRail ? 4.2 : 5.5)) / 10) * 10;
      opts.push({
        mode: 'train',
        label: bothRail ? 'Tàu hỏa Thống Nhất (Trực tiếp 2 ga chính)' : 'Tàu hỏa Bắc – Nam + Xe trung chuyển ga',
        icon: '🚆', path: [fromId, toId], km: km,
        slots: tSlots, cost: Math.max(300, tCost),
        desc: '≈ ' + km + ' km • ' + tSlots + ' buổi • Tiết kiệm, ngắm cảnh non sông'
      });
    }
    /* Máy bay Nội địa: Siêu tốc 1 buổi nhưng đắt hơn Tàu hỏa 3-4 lần, chuẩn sân bay thật */
    if (km >= 220 && (a.hasAirport || b.hasAirport)) {
      var directAir = !!(a.hasAirport && b.hasAirport);
      var airCost = Math.round(((directAir ? 4200 : 5400) + km * 12.5) / 10) * 10;
      opts.push({
        mode: 'plane',
        label: directAir ? 'Đường bay Nội địa Trực tiếp (Sân bay ' + a.name + ' → ' + b.name + ')' : 'Chuyến bay Nội địa + Xe nối chuyến Sân bay',
        icon: '✈️', path: [fromId, toId], km: km,
        slots: 1, cost: airCost,
        desc: '≈ ' + km + ' km • Siêu tốc chỉ 1 buổi • Tuyến hàng không thương mại'
      });
    }
    return opts;
  }
  function canTravel(s) {
    s = s || state;
    if (s.activeTournament) {
      return { ok: false, reason: 'Bạn đang dở dang giải đấu — hãy hoàn thành hoặc rút lui khỏi giải trước khi rời tỉnh!' };
    }
    return { ok: true };
  }
  function travel(s, toId, mode) {
    s = s || state;
    var ct = canTravel(s);
    if (!ct.ok) return ct;
    var opts = travelOptions(s, s.provinceId, toId), opt = null;
    for (var i = 0; i < opts.length; i++) if (opts[i].mode === mode) opt = opts[i];
    if (!opt) return { ok: false, reason: 'Không có tuyến đường này.' };
    if (s.money < opt.cost) return { ok: false, reason: 'Không đủ tiền vé (' + fmtNum(opt.cost) + ' ₫).' };
    s.money -= opt.cost;
    advance(s, opt.slots);
    var from = s.provinceId;
    s.provinceId = toId;
    s.visited[toId] = true;
    s.stats.steps += opt.km;
    if (mode === 'plane') s.stats.flights++;
    if (s.targetProvinceId === toId) s.targetProvinceId = null;

    var bonusNote = null;
    if (mode === 'road' && Math.random() < 0.36) {
      var roadGifts = ['sitrus_berry', 'lum_berry', 'great_ball', 'super_potion'];
      var gid = roadGifts[rnd(roadGifts.length)];
      addItem(s, gid, 1);
      bonusNote = 'Nhặt được 1 ' + itemInfo(gid).name + ' trên hành trình quốc lộ!';
    }
    emit('travel', { from: from, to: toId, option: opt, bonusNote: bonusNote });
    return { ok: true, option: opt, bonusNote: bonusNote };
  }
  function teleport(s, toId) {
    s = s || state;
    if (!province(toId)) return false;
    s.provinceId = toId; s.visited[toId] = true;
    emit('travel', { from: null, to: toId, option: null });
    return true;
  }

  /* -------------- 5 HỒ SƠ LƯU TRỮ (SAVE SLOTS) & MIGRATION V1->V2 -------- */
  function slotKey(slotNum) {
    var n = clamp(parseInt(slotNum || activeSlot || 1, 10), 1, MAX_SLOTS);
    return SLOT_PREFIX + n;
  }
  function setActiveSlot(slotNum) {
    activeSlot = clamp(parseInt(slotNum || 1, 10), 1, MAX_SLOTS);
    try { global.localStorage.setItem(ACTIVE_SLOT_KEY, String(activeSlot)); } catch (e) { /* bỏ qua */ }
    return activeSlot;
  }
  function getActiveSlot() { return activeSlot; }

  function migrateMonV1ToV2(m) {
    if (!m) return m;
    var sp = species(m.speciesId);
    if (Array.isArray(m.ivs)) m.ivs = { hp: m.ivs[0] || 15, atk: m.ivs[1] || 15, def: m.ivs[2] || 15, spa: m.ivs[3] || 15, spd: m.ivs[4] || 15, spe: m.ivs[5] || 15 };
    if (Array.isArray(m.evs)) m.evs = { hp: m.evs[0] || 0, atk: m.evs[1] || 0, def: m.evs[2] || 0, spa: m.evs[3] || 0, spd: m.evs[4] || 0, spe: m.evs[5] || 0 };
    if (!m.ability) m.ability = (sp && sp.abilities && sp.abilities[0]) || 'keen-eye';
    if (m.friendship == null) m.friendship = 90;
    return m;
  }

  function normalizeLoaded(d) {
    var base = emptyState();
    for (var k in base) if (d[k] === undefined) d[k] = base[k];
    d.version = SAVE_VERSION;
    if (!d.pokedex) d.pokedex = { seen: {}, caught: {} };
    d.pokedex.seen = d.pokedex.seen || {}; d.pokedex.caught = d.pokedex.caught || {};
    d.clearedSyndicate = d.clearedSyndicate || {};
    d.conqueredSanctums = d.conqueredSanctums || {};
    d.quizAnswered = d.quizAnswered || {};
    if (!d.chain || typeof d.chain.n !== 'number') d.chain = { id: 0, n: 0, best: 0 };
    if (!d.achievements || typeof d.achievements !== 'object') d.achievements = {};
    if (!d.rewardDay || typeof d.rewardDay !== 'object') d.rewardDay = {};
    d.stats = Object.assign({}, base.stats, d.stats || {});
    d.settings = Object.assign({}, base.settings, d.settings || {});
    (d.party || []).forEach(migrateMonV1ToV2);
    (d.pc || []).forEach(migrateMonV1ToV2);
    d.caughtCount = countKeys(d.pokedex.caught);
    return d;
  }

  function save(slotNum) {
    if (!state) return false;
    var dest = slotNum ? clamp(parseInt(slotNum, 10), 1, MAX_SLOTS) : activeSlot;
    var oldTime = state.savedAt;
    try {
      state.version = SAVE_VERSION;
      state.saveSlot = dest;
      state.savedAt = Date.now();
      var raw = JSON.stringify(state);
      global.localStorage.setItem(slotKey(dest), raw);
      if (dest !== activeSlot) setActiveSlot(dest);
      return true;
     } catch (e) {
      state.saveSlot = activeSlot; state.savedAt = oldTime;
      if (global.PKVN_UI) global.PKVN_UI.toast('Không lưu được. Hãy xuất hồ sơ trong phần Cài đặt trước khi thoát.', 'bad');
      return false;
    }
  }

  function readSave(slotNum) {
    var n = slotNum ? clamp(parseInt(slotNum, 10), 1, MAX_SLOTS) : activeSlot;
    try {
      var t = global.localStorage.getItem(slotKey(n));
      // Chỉ đọc bản cũ, không phục hồi ô đã chủ động xóa.
      if (t == null) t = global.localStorage.getItem('pkvn25d_save_v9_slot_' + n);
      if (t == null) t = global.localStorage.getItem('pkvn25d_save_v8_slot_' + n);
      if (t == null) t = global.localStorage.getItem('pkvn25d_save_v7_slot_' + n);
      if (t == null) t = global.localStorage.getItem('pkvn25d_save_v6_slot_' + n);
      if (t == null) t = global.localStorage.getItem('pkvn25d_save_v2_slot_' + n);
      if (t == null && n === 1) t = global.localStorage.getItem(LEGACY_SAVE_KEY);
      if (!t) return null;
      var d = JSON.parse(t);
      return d && d.party ? d : null;
    } catch (e) { return null; }
  }
  function hasSave(slotNum) {
    if (slotNum) return !!readSave(slotNum);
    for (var i = 1; i <= MAX_SLOTS; i++) if (readSave(i)) return true;
    return false;
  }
  function load(slotNum) {
    if (slotNum) setActiveSlot(slotNum);
    var d = readSave(activeSlot);
    if (!d && !slotNum) {
      for (var i = 1; i <= MAX_SLOTS; i++) { d = readSave(i); if (d) { setActiveSlot(i); break; } }
    }
    if (!d) return null;
    state = normalizeLoaded(d);
    state.saveSlot = activeSlot;
    emit('load', {});
    return state;
  }
  function summarizeRaw(d, slotNum) {
    if (!d) return null;
    var c = d.clock || { year: 1, season: 0, day: 1, slot: 0 };
    var pv = province(d.provinceId);
    return {
      slot: slotNum || d.saveSlot || 1,
      name: d.trainerName, provinceName: pv ? pv.name : d.provinceId, rating: d.rating, title: titleOf(d.rating),
      caught: countKeys((d.pokedex || {}).caught || {}), badges: (d.badges || []).length, money: d.money,
      clock: 'Năm ' + c.year + ' • ' + SEASONS[c.season] + ' • Ngày ' + c.day, savedAt: d.savedAt,
      lead: d.party && d.party[0] ? d.party[0].speciesId : null, partyCount: (d.party || []).length
    };
  }
  function saveSummary(slotNum) {
    var d = readSave(slotNum || activeSlot);
    if (!d && !slotNum) {
      for (var i = 1; i <= MAX_SLOTS; i++) { d = readSave(i); if (d) return summarizeRaw(d, i); }
    }
    return summarizeRaw(d, slotNum || activeSlot);
  }
  function listSaveSlots() {
    var arr = [];
    for (var i = 1; i <= MAX_SLOTS; i++) {
      var d = readSave(i);
      arr.push({ slot: i, active: i === activeSlot, empty: !d, summary: d ? summarizeRaw(d, i) : null });
    }
    return arr;
  }
  function exportJSON() { return JSON.stringify(state, null, 1); }
  function importJSON(text) {
    try {
      var d = JSON.parse(text);
      if (!d || !Array.isArray(d.party) || !d.party.length || d.party.length > 6 ||
          !Array.isArray(d.pc || []) || !d.clock || !province(d.provinceId) ||
          ![0,1,2,3].includes(d.clock.slot) || ![0,1,2,3].includes(d.clock.season) ||
          !d.party.concat(d.pc || []).every(function (m) { return m && species(m.speciesId) && Array.isArray(m.moves); }) ||
          (d.badges && !Array.isArray(d.badges))) return { ok: false, reason: 'Dữ liệu hồ sơ thiếu hoặc sai. Hồ sơ cũ được giữ nguyên.' };
      var previous = state;
      state = normalizeLoaded(d);
      if (!save()) { state = previous; return { ok: false, reason: 'Không đủ chỗ lưu hồ sơ.' }; }
      emit('load', {});
      return { ok: true };
    } catch (e) { return { ok: false, reason: 'Không đọc được JSON: ' + e.message }; }
  }
  function wipe(slotNum) {
    var n = slotNum ? clamp(parseInt(slotNum, 10), 1, MAX_SLOTS) : activeSlot;
    try {
      global.localStorage.setItem(slotKey(n), 'null');
    } catch (e) { /* bỏ qua */ }
  }

  /* ----------------------- Preset Đại Sư (QA V2) ------------------------- */
  function masterPreset(s) {
    s = s || state;
    s.rating = 1420;
    s.money = 850000;
    s.trainerName = s.trainerName || 'Đại Sư Lạc Long';
    var i;
    for (i = 1; i <= 250; i++) markCaught(s, i);
    for (i = 251; i <= 400; i++) s.pokedex.seen[i] = true;
    recountDex(s);
    var bp = ['P01', 'P02', 'P19', 'P20', 'P30', 'P32', 'P33', 'P38', 'P43', 'P45', 'P46', 'P60'];
    for (i = 0; i < bp.length; i++) { awardBadge(s, bp[i]); addItem(s, 'relic_' + bp[i], 1); }
    s.trophies = [
      { tournamentId: 'QA_A_CUP', tier: 'A', year: 1, season: 0, day: 3 },
      { tournamentId: 'QA_B_CUP', tier: 'B', year: 1, season: 0, day: 5 },
      { tournamentId: 'QA_B_CUP2', tier: 'B', year: 1, season: 0, day: 7 }
    ];
    var squad = [[445, 95], [6, 95], [376, 95], [887, 94], [149, 95], [130, 93]];
    s.party = [];
    for (i = 0; i < squad.length; i++) {
      var m = createMon(squad[i][0], squad[i][1], { competitiveTier: 'world_S', friendship: 220 });
      s.pokedex.caught[m.speciesId] = true;
      s.party.push(m);
    }
    var extra = [[25, 45], [133, 25], [131, 50], [248, 65], [448, 70]];
    s.pc = [];
    for (i = 0; i < extra.length; i++) s.pc.push(createMon(extra[i][0], extra[i][1], { friendship: 180 }));
    recountDex(s);
    var bag = {
      poke_ball: 30, great_ball: 30, ultra_ball: 35, net_ball: 15, dusk_ball: 15, quick_ball: 15, master_ball: 2,
      potion: 20, super_potion: 20, hyper_potion: 20, max_potion: 12, full_restore: 10, revive: 10, full_heal: 10,
      rare_candy: 20, fire_stone: 3, water_stone: 3, thunder_stone: 3, leaf_stone: 3, ice_stone: 3, dawn_dusk_stone: 3, link_cord: 3,
      mint_jolly: 3, mint_modest: 3, mint_adamant: 3, vit_atk: 5, vit_spa: 5, vit_spe: 5, ev_reset_tea: 3,
      tm_01: 1, tm_08: 1, tm_15: 1, tm_20: 1, cuisine_P01: 4, cuisine_P32: 4, spec_P01: 1, spec_P02: 1,
      leftovers: 3, life_orb: 3, choice_scarf: 2, focus_sash: 3, rocky_helmet: 2, expert_belt: 2, sitrus_berry: 6
    };
    for (var k in bag) addItem(s, k, bag[k]);
    healParty(s);
    return s;
  }

  global.PKVN_GAME = {
    SEASONS: SEASONS, SLOTS: SLOTS, STARTER_IDS: STARTER_IDS, RATING_TITLES: RATING_TITLES,
    DAYS_PER_SEASON: DAYS_PER_SEASON, DAYS_PER_YEAR: DAYS_PER_YEAR, SHOP_STOCK: SHOP_STOCK, MAX_SLOTS: MAX_SLOTS,
    get state() { return state; },
    setState: function (s) { state = s; emit('load', {}); },
    on: on, emit: emit,
    newGame: newGame, masterPreset: masterPreset,
    save: save, load: load, hasSave: hasSave, saveSummary: saveSummary,
    listSaveSlots: listSaveSlots, setActiveSlot: setActiveSlot, getActiveSlot: getActiveSlot,
    exportJSON: exportJSON, importJSON: importJSON, wipe: wipe,
    clockText: clockText, advance: advance, setClock: setClock, totalDays: totalDays, isNight: isNight,
    getProvinceBattleWeather: getProvinceBattleWeather, getDailyOutbreaks: getDailyOutbreaks,
    titleOf: titleOf, nextTitle: nextTitle, dexTitle: dexTitle, addRating: addRating,
    markSeen: markSeen, markCaught: markCaught, dexStatus: dexStatus, recountDex: recountDex,
    createMon: createMon, addMon: addMon, findMon: findMon, moveMon: moveMon, swapParty: swapParty, releaseMon: releaseMon,
    healMon: healMon, healParty: healParty, partyMaxLevel: partyMaxLevel, partyAvgLevel: partyAvgLevel, aliveCount: aliveCount, monTypes: monTypes,
    itemInfo: itemInfo, addItem: addItem, removeItem: removeItem, itemCount: itemCount, addMoney: addMoney,
    shopStock: shopStock, buy: buy, sell: sell, giveHeldItem: giveHeldItem, useHealItem: useHealItem,
    evoOptionsFor: evoOptionsFor, evolve: evolve, grantExp: grantExp, useRareCandy: useRareCandy,
    worldEligibilityFallback: worldEligibilityFallback,
    questsOf: questsOf, allQuests: allQuests, questNeeded: questNeeded, questProgress: questProgress, notify: notify,
    answerCultureQuiz: answerCultureQuiz, claimQuest: claimQuest, questStats: questStats, awardBadge: awardBadge,
    getStoryProgress: getStoryProgress, canOpenApexSanctum: canOpenApexSanctum,
    rollWild: rollWild, weatherLure: weatherLure, wildRange: wildRange, chainBonus: chainBonus, chainResult: chainResult, firstToday: firstToday, haversine: haversine, travelOptions: travelOptions, canTravel: canTravel, travel: travel, teleport: teleport,
    fmtNum: fmtNum, rnd: rnd, rint: rint, clamp: clamp, species: species, province: province
  };
})(typeof window !== 'undefined' ? window : globalThis);
