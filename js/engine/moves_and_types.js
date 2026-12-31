/* ============================================================================
 * POKÉMON VIỆT NAM 2.5D — Hệ Thống 18 Hệ, 130+ Đặc Tính, 290+ Chiêu Thức & Vật Phẩm V2.0
 * Tệp: js/engine/moves_and_types.js
 * Xuất ra: window.PKVN_BATTLE (phần lõi dữ liệu Hệ, Đặc Tính, Chiêu, Bí Kíp TM, Bóng, Vật Phẩm)
 * Chuẩn tương khắc: Pokémon Gen 9 (18×18 chính xác 100%)
 * ============================================================================ */
(function (global) {
  "use strict";

  var PKVN_BATTLE = global.PKVN_BATTLE || {};

  // --------------------------------------------------------------------------
  // 1. DANH SÁCH & METADATA 18 HỆ CHUẨN
  // --------------------------------------------------------------------------
  var TYPES_ORDER = [
    "normal", "fire", "water", "grass", "electric", "ice",
    "fighting", "poison", "ground", "flying", "psychic", "bug",
    "rock", "ghost", "dragon", "dark", "steel", "fairy"
  ];

  var TYPES_META = {
    normal:   { id: "normal",   name: "Thường",    color: "#A8A77A", accent: "#D5D4B8", dark: "#6D6D4E", icon: "⚪" },
    fire:     { id: "fire",     name: "Lửa",       color: "#EE8130", accent: "#FFB971", dark: "#9C531F", icon: "🔥" },
    water:    { id: "water",    name: "Nước",      color: "#6390F0", accent: "#9DB7F5", dark: "#3D5E9E", icon: "💧" },
    grass:    { id: "grass",    name: "Cỏ",        color: "#7AC74C", accent: "#A7DB8D", dark: "#4E8234", icon: "🌿" },
    electric: { id: "electric", name: "Điện",      color: "#F7D02C", accent: "#FAE078", dark: "#A1871F", icon: "⚡" },
    ice:      { id: "ice",      name: "Băng",      color: "#96D9D6", accent: "#BCE6E6", dark: "#638D8D", icon: "❄️" },
    fighting: { id: "fighting", name: "Giác Đấu",  color: "#C22E28", accent: "#E86F6A", dark: "#7D1F1A", icon: "🥊" },
    poison:   { id: "poison",   name: "Độc",       color: "#A33EA1", accent: "#C97AC8", dark: "#682A68", icon: "☠️" },
    ground:   { id: "ground",   name: "Đất",       color: "#E2BF65", accent: "#F2DCA2", dark: "#927D44", icon: "⛰️" },
    flying:   { id: "flying",   name: "Bay",       color: "#A98FF3", accent: "#C6B7F5", dark: "#6D5E9C", icon: "🕊️" },
    psychic:  { id: "psychic",  name: "Tâm Linh",  color: "#F95587", accent: "#FA92B2", dark: "#A13959", icon: "🔮" },
    bug:      { id: "bug",      name: "Côn Trùng", color: "#A6B91A", accent: "#C6D16E", dark: "#6D7815", icon: "🐞" },
    rock:     { id: "rock",     name: "Đá",        color: "#B6A136", accent: "#D1C17D", dark: "#786824", icon: "🪨" },
    ghost:    { id: "ghost",    name: "Ma",        color: "#735797", accent: "#A292BC", dark: "#493963", icon: "👻" },
    dragon:   { id: "dragon",   name: "Rồng",      color: "#6F35FC", accent: "#A27DFA", dark: "#4924A1", icon: "🐉" },
    dark:     { id: "dark",     name: "Bóng Tối",  color: "#705746", accent: "#A29288", dark: "#49392F", icon: "🌙" },
    steel:    { id: "steel",    name: "Thép",      color: "#B7B7CE", accent: "#D1D1E0", dark: "#787887", icon: "⚙️" },
    fairy:    { id: "fairy",    name: "Tiên",      color: "#D685AD", accent: "#F4BDC9", dark: "#9B6470", icon: "✨" }
  };

  // --------------------------------------------------------------------------
  // 2. BẢNG TƯƠNG KHẮC 18×18 CHUẨN GEN 9 (chỉ liệt kê các hệ số khác 1.0)
  // --------------------------------------------------------------------------
  var TYPE_CHART_SPARSE = {
    normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
    fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
    water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
    grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
    electric: { water: 2, grass: 0.5, electric: 0.5, ground: 0, flying: 2, dragon: 0.5 },
    ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
    fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
    poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
    ground:   { fire: 2, grass: 0.5, electric: 2, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
    flying:   { grass: 2, electric: 0.5, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
    psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
    bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
    rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
    ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
    dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
    dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
    steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
    fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 }
  };

  // Ma trận đầy đủ 18×18 (mọi cặp đều có số 0 | 0.5 | 1 | 2)
  var TYPE_CHART = {};
  for (var ti = 0; ti < TYPES_ORDER.length; ti++) {
    var atkT = TYPES_ORDER[ti];
    TYPE_CHART[atkT] = {};
    var sparse = TYPE_CHART_SPARSE[atkT] || {};
    for (var tj = 0; tj < TYPES_ORDER.length; tj++) {
      var defT = TYPES_ORDER[tj];
      TYPE_CHART[atkT][defT] = (sparse[defT] !== undefined) ? sparse[defT] : 1;
    }
  }

  function getTypeEffectiveness(moveType, defenderTypes) {
    if (!moveType || !TYPE_CHART[moveType]) return 1;
    if (!defenderTypes) return 1;
    var defs = Array.isArray(defenderTypes) ? defenderTypes : [defenderTypes];
    var mult = 1;
    var row = TYPE_CHART[moveType];
    for (var i = 0; i < defs.length; i++) {
      var dt = defs[i];
      if (dt && row[dt] !== undefined) {
        mult *= row[dt];
      }
    }
    return mult;
  }

  function getEffectivenessLabel(mult) {
    if (mult === 0) return { text: "Vô hiệu (0×)", short: "Vô hiệu", tone: "immune" };
    if (mult <= 0.25) return { text: "Rất kém hiệu quả (0.25×)", short: "0.25×", tone: "resist" };
    if (mult < 1) return { text: "Ít hiệu quả (0.5×)", short: "0.5×", tone: "resist" };
    if (mult >= 4) return { text: "Cực kỳ hiệu quả (4×)!", short: "4×!", tone: "super" };
    if (mult > 1) return { text: "Siêu hiệu quả (2×)!", short: "2×!", tone: "super" };
    return { text: "Hiệu quả bình thường", short: "1×", tone: "neutral" };
  }

  // --------------------------------------------------------------------------
  // 3. BẢN TÍNH (NATURES) & TRẠNG THÁI (STATUS)
  // --------------------------------------------------------------------------
  var NATURES = {
    hardy:   { id: "hardy",   name: "Kiên Cường",  up: null,  down: null },
    lonely:  { id: "lonely",  name: "Cô Độc",      up: "atk", down: "def" },
    brave:   { id: "brave",   name: "Dũng Cảm",    up: "atk", down: "spe" },
    adamant: { id: "adamant", name: "Cương Quyết", up: "atk", down: "spa" },
    naughty: { id: "naughty", name: "Nghịch Ngợm", up: "atk", down: "spd" },
    bold:    { id: "bold",    name: "Táo Bạo",     up: "def", down: "atk" },
    docile:  { id: "docile",  name: "Ôn Hòa",      up: null,  down: null },
    relaxed: { id: "relaxed", name: "Thư Thái",    up: "def", down: "spe" },
    impish:  { id: "impish",  name: "Tinh Quái",   up: "def", down: "spa" },
    lax:     { id: "lax",     name: "Phóng Khoáng",up: "def", down: "spd" },
    timid:   { id: "timid",   name: "Nhanh Nhạy",  up: "spe", down: "atk" },
    hasty:   { id: "hasty",   name: "Nóng Vội",    up: "spe", down: "def" },
    serious: { id: "serious", name: "Nghiêm Túc",  up: null,  down: null },
    jolly:   { id: "jolly",   name: "Vui Vẻ",      up: "spe", down: "spa" },
    naive:   { id: "naive",   name: "Ngây Thơ",    up: "spe", down: "spd" },
    modest:  { id: "modest",  name: "Khiêm Tốn",   up: "spa", down: "atk" },
    mild:    { id: "mild",    name: "Dịu Dàng",    up: "spa", down: "def" },
    quiet:   { id: "quiet",   name: "Trầm Lặng",   up: "spa", down: "spe" },
    bashful: { id: "bashful", name: "E Lệ",        up: null,  down: null },
    rash:    { id: "rash",    name: "Bồng Bột",    up: "spa", down: "spd" },
    calm:    { id: "calm",    name: "Điềm Tĩnh",   up: "spd", down: "atk" },
    gentle:  { id: "gentle",  name: "Hiền Hậu",    up: "spd", down: "def" },
    sassy:   { id: "sassy",   name: "Kiêu Hãnh",   up: "spd", down: "spe" },
    careful: { id: "careful", name: "Thận Trọng",  up: "spd", down: "spa" },
    quirky:  { id: "quirky",  name: "Lập Dị",      up: null,  down: null }
  };
  var NATURE_IDS = Object.keys(NATURES);

  function getNatureMultiplier(natureId, statKey) {
    var n = NATURES[natureId];
    if (!n) return 1.0;
    if (n.up === statKey) return 1.1;
    if (n.down === statKey) return 0.9;
    return 1.0;
  }

  var STATUS_META = {
    burn:       { id: "burn",       name: "Bỏng",       short: "BỎNG",  color: "#EF6C00", icon: "🔥", catchMult: 1.5 },
    paralyze:   { id: "paralyze",   name: "Tê Liệt",    short: "TÊ",    color: "#FBC02D", icon: "⚡", catchMult: 1.5 },
    poison:     { id: "poison",     name: "Trúng Độc",  short: "ĐỘC",   color: "#8E24AA", icon: "☠️", catchMult: 1.5 },
    bad_poison: { id: "bad_poison", name: "Kịch Độc",   short: "K.ĐỘC", color: "#6A1B9A", icon: "☣️", catchMult: 1.75 },
    sleep:      { id: "sleep",      name: "Ngủ Say",    short: "NGỦ",   color: "#5C6BC0", icon: "💤", catchMult: 2.2 },
    freeze:     { id: "freeze",     name: "Đóng Băng",  short: "BĂNG",  color: "#26C6DA", icon: "❄️", catchMult: 2.2 }
  };

  // --------------------------------------------------------------------------
  // 3B. HỆ THỐNG 130+ ĐẶC TÍNH (ABILITIES) CHUẨN POKEAPI V2.0
  // --------------------------------------------------------------------------
  var ABILITIES = {
    "intimidate": {
      id: "intimidate", name: "Uy Hiếp", enName: "Intimidate",
      desc: "Khi xuất trận lập tức gây áp lực làm giảm -1 bậc Công Vật Lý đối thủ.",
      hooks: { onEnter: "lower_opp_atk", stat: "atk", delta: -1 }
    },
    "levitate": {
      id: "levitate", name: "Bay Lơ Lửng", enName: "Levitate",
      desc: "Miễn nhiễm hoàn toàn mọi đòn tấn công hệ Đất và né bẫy mặt đất.",
      hooks: { immuneType: "ground", airborne: true }
    },
    "sturdy": {
      id: "sturdy", name: "Kiên Cố", enName: "Sturdy",
      desc: "Khi đang đầy 100% HP, chắc chắn sống sót với 1 HP trước mọi đòn chí mạng.",
      hooks: { surviveFullHp: true }
    },
    "blaze": {
      id: "blaze", name: "Mãnh Hỏa", enName: "Blaze",
      desc: "Khi HP dưới 1/3 tối đa, tăng 50% sức mạnh mọi chiêu hệ Lửa.",
      hooks: { pinchType: "fire", mult: 1.5 }
    },
    "torrent": {
      id: "torrent", name: "Thủy Triều Cuồng", enName: "Torrent",
      desc: "Khi HP dưới 1/3 tối đa, tăng 50% sức mạnh mọi chiêu hệ Nước.",
      hooks: { pinchType: "water", mult: 1.5 }
    },
    "overgrow": {
      id: "overgrow", name: "Sinh Trưởng Mạnh", enName: "Overgrow",
      desc: "Khi HP dưới 1/3 tối đa, tăng 50% sức mạnh mọi chiêu hệ Cỏ.",
      hooks: { pinchType: "grass", mult: 1.5 }
    },
    "swarm": {
      id: "swarm", name: "Bầy Đàn", enName: "Swarm",
      desc: "Khi HP dưới 1/3 tối đa, tăng 50% sức mạnh mọi chiêu hệ Côn Trùng.",
      hooks: { pinchType: "bug", mult: 1.5 }
    },
    "static": {
      id: "static", name: "Tĩnh Điện", enName: "Static",
      desc: "30% khiến kẻ tung đòn đánh tiếp xúc bị dính trạng thái Tê Liệt.",
      hooks: { onContactStatus: "paralyze", chance: 0.30 }
    },
    "flame-body": {
      id: "flame-body", name: "Thân Lửa Bỏng", enName: "Flame Body",
      desc: "30% khiến kẻ tung đòn đánh tiếp xúc bị dính trạng thái Bỏng.",
      hooks: { onContactStatus: "burn", chance: 0.30 }
    },
    "poison-point": {
      id: "poison-point", name: "Gai Độc", enName: "Poison Point",
      desc: "30% khiến kẻ tung đòn đánh tiếp xúc bị dính trạng thái Trúng Độc.",
      hooks: { onContactStatus: "poison", chance: 0.30 }
    },
    "lightning-rod": {
      id: "lightning-rod", name: "Thu Lôi Dẫn Điện", enName: "Lightning Rod",
      desc: "Hấp thụ hoàn toàn đòn hệ Điện và tăng +1 bậc Công Đặc Biệt.",
      hooks: { absorbType: "electric", boostStat: "spa", boostDelta: 1 }
    },
    "water-absorb": {
      id: "water-absorb", name: "Hấp Thụ Nước", enName: "Water Absorb",
      desc: "Miễn nhiễm đòn hệ Nước và hồi ngay 25% HP tối đa khi trúng đòn.",
      hooks: { absorbType: "water", healRatio: 0.25 }
    },
    "volt-absorb": {
      id: "volt-absorb", name: "Hấp Thụ Điện", enName: "Volt Absorb",
      desc: "Miễn nhiễm đòn hệ Điện và hồi ngay 25% HP tối đa khi trúng đòn.",
      hooks: { absorbType: "electric", healRatio: 0.25 }
    },
    "flash-fire": {
      id: "flash-fire", name: "Hấp Hỏa", enName: "Flash Fire",
      desc: "Miễn nhiễm đòn hệ Lửa và cường hóa 50% sát thương chiêu Lửa của bản thân.",
      hooks: { absorbType: "fire", boostFireFlag: true }
    },
    "sap-sipper": {
      id: "sap-sipper", name: "Hút Nhựa Thảo Mộc", enName: "Sap Sipper",
      desc: "Miễn nhiễm hoàn toàn đòn hệ Cỏ và tăng +1 bậc Công Vật Lý.",
      hooks: { absorbType: "grass", boostStat: "atk", boostDelta: 1 }
    },
    "storm-drain": {
      id: "storm-drain", name: "Hút Thủy Triều", enName: "Storm Drain",
      desc: "Miễn nhiễm đòn hệ Nước và tăng +1 bậc Công Đặc Biệt.",
      hooks: { absorbType: "water", boostStat: "spa", boostDelta: 1 }
    },
    "motor-drive": {
      id: "motor-drive", name: "Động Cơ Điện", enName: "Motor Drive",
      desc: "Miễn nhiễm đòn hệ Điện và tăng +1 bậc Tốc Độ.",
      hooks: { absorbType: "electric", boostStat: "spe", boostDelta: 1 }
    },
    "sand-veil": {
      id: "sand-veil", name: "Màn Cát Che Phủ", enName: "Sand Veil",
      desc: "Miễn sát thương bão cát và giảm 15% sát thương nhận vào khi có bão cát.",
      hooks: { immuneWeather: "sandstorm", weatherDmgReduction: "sandstorm", reductionMult: 0.85 }
    },
    "rough-skin": {
      id: "rough-skin", name: "Da Gai Sắc", enName: "Rough Skin",
      desc: "Phản lại 1/8 HP tối đa lên kẻ tấn công bằng đòn tiếp xúc vật lý.",
      hooks: { contactRecoilRatio: 0.125 }
    },
    "iron-barbs": {
      id: "iron-barbs", name: "Gai Thép", enName: "Iron Barbs",
      desc: "Phản lại 1/8 HP tối đa lên kẻ tấn công bằng đòn tiếp xúc vật lý.",
      hooks: { contactRecoilRatio: 0.125 }
    },
    "drizzle": {
      id: "drizzle", name: "Mưa Phùn Triệu Hồi", enName: "Drizzle",
      desc: "Khi xuất trận lập tức gọi Mưa lớn trong 5 lượt.",
      hooks: { onEnterWeather: "rain", turns: 5 }
    },
    "drought": {
      id: "drought", name: "Hạn Hán Nắng Gắt", enName: "Drought",
      desc: "Khi xuất trận lập tức gọi Trời Nắng gắt trong 5 lượt.",
      hooks: { onEnterWeather: "sun", turns: 5 }
    },
    "sand-stream": {
      id: "sand-stream", name: "Bão Cát Cuồn Cuộn", enName: "Sand Stream",
      desc: "Khi xuất trận lập tức triệu hồi Bão Cát trong 5 lượt.",
      hooks: { onEnterWeather: "sandstorm", turns: 5 }
    },
    "snow-warning": {
      id: "snow-warning", name: "Cảnh Báo Bão Tuyết", enName: "Snow Warning",
      desc: "Khi xuất trận lập tức triệu hồi Mưa Tuyết trong 5 lượt.",
      hooks: { onEnterWeather: "snow", turns: 5 }
    },
    "electric-surge": {
      id: "electric-surge", name: "Xung Điện Sân Đấu", enName: "Electric Surge",
      desc: "Khi xuất trận trải Địa Hình Điện trong 5 lượt.",
      hooks: { onEnterTerrain: "electric", turns: 5 }
    },
    "grassy-surge": {
      id: "grassy-surge", name: "Thảm Cỏ Sinh Sôi", enName: "Grassy Surge",
      desc: "Khi xuất trận trải Địa Hình Cỏ trong 5 lượt.",
      hooks: { onEnterTerrain: "grassy", turns: 5 }
    },
    "psychic-surge": {
      id: "psychic-surge", name: "Linh Giới Trải Rộng", enName: "Psychic Surge",
      desc: "Khi xuất trận trải Địa Hình Tâm Linh trong 5 lượt.",
      hooks: { onEnterTerrain: "psychic", turns: 5 }
    },
    "misty-surge": {
      id: "misty-surge", name: "Sương Mù Huyền Ảo", enName: "Misty Surge",
      desc: "Khi xuất trận trải Địa Hình Sương Mù trong 5 lượt.",
      hooks: { onEnterTerrain: "misty", turns: 5 }
    },
    "swift-swim": {
      id: "swift-swim", name: "Bơi Nhanh", enName: "Swift Swim",
      desc: "Nhân đôi Tốc Độ (2×) khi trên sân đang có Mưa.",
      hooks: { weatherSpeed: "rain", mult: 2.0 }
    },
    "chlorophyll": {
      id: "chlorophyll", name: "Diệp Lục Tố", enName: "Chlorophyll",
      desc: "Nhân đôi Tốc Độ (2×) khi trên sân đang có Nắng gắt.",
      hooks: { weatherSpeed: "sun", mult: 2.0 }
    },
    "sand-rush": {
      id: "sand-rush", name: "Xung Phong Bão Cát", enName: "Sand Rush",
      desc: "Nhân đôi Tốc Độ (2×) và miễn sát thương trong Bão Cát.",
      hooks: { weatherSpeed: "sandstorm", mult: 2.0, immuneWeather: "sandstorm" }
    },
    "slush-rush": {
      id: "slush-rush", name: "Trượt Tuyết Thần Tốc", enName: "Slush Rush",
      desc: "Nhân đôi Tốc Độ (2×) khi trên sân đang có Tuyết rơi.",
      hooks: { weatherSpeed: "snow", mult: 2.0 }
    },
    "multiscale": {
      id: "multiscale", name: "Đa Tầng Lân Giáp", enName: "Multiscale",
      desc: "Giảm một nửa (50%) sát thương nhận vào khi đang đầy 100% HP.",
      hooks: { fullHpDmgTakenMult: 0.5 }
    },
    "shadow-shield": {
      id: "shadow-shield", name: "Khiên U Linh", enName: "Shadow Shield",
      desc: "Giảm một nửa (50%) sát thương nhận vào khi đang đầy 100% HP.",
      hooks: { fullHpDmgTakenMult: 0.5, ignoreMoldBreaker: true }
    },
    "moxie": {
      id: "moxie", name: "Tự Tin Chiến Thắng", enName: "Moxie",
      desc: "Mỗi khi hạ gục một đối thủ, lập tức tăng +1 bậc Công Vật Lý.",
      hooks: { onKOStat: "atk", delta: 1 }
    },
    "beast-boost": {
      id: "beast-boost", name: "Siêu Thú Cường Hóa", enName: "Beast Boost",
      desc: "Mỗi khi hạ gục đối thủ, tăng +1 bậc chỉ số cơ bản mạnh nhất.",
      hooks: { onKOStat: "highest", delta: 1 }
    },
    "soul-heart": {
      id: "soul-heart", name: "Tâm Hồn Cộng Hưởng", enName: "Soul-Heart",
      desc: "Khi đối thủ gục ngã trên sân, tăng +1 bậc Công Đặc Biệt.",
      hooks: { onKOStat: "spa", delta: 1 }
    },
    "regenerator": {
      id: "regenerator", name: "Tái Sinh Bền Bỉ", enName: "Regenerator",
      desc: "Khi đổi ra nghỉ ngơi khỏi sân đấu, hồi ngay 1/3 HP tối đa.",
      hooks: { onSwitchOutHealRatio: 1 / 3 }
    },
    "technician": {
      id: "technician", name: "Kỹ Thuật Gia", enName: "Technician",
      desc: "Tăng 50% uy lực cho mọi chiêu tấn công có sức mạnh cơ bản từ 60 trở xuống.",
      hooks: { lowPowerThreshold: 60, lowPowerMult: 1.5 }
    },
    "adaptability": {
      id: "adaptability", name: "Thích Nghi Vượt Bậc", enName: "Adaptability",
      desc: "Đòn đánh thuận hệ (STAB) được nhân 2.0× sát thương thay vì 1.5×.",
      hooks: { stabMult: 2.0 }
    },
    "thick-fat": {
      id: "thick-fat", name: "Lớp Mỡ Dày", enName: "Thick Fat",
      desc: "Giảm 50% sát thương nhận vào từ mọi đòn hệ Lửa và Băng.",
      hooks: { resistTypes: { fire: 0.5, ice: 0.5 } }
    },
    "guts": {
      id: "guts", name: "Gan Dạ Bất Khuất", enName: "Guts",
      desc: "Khi dính trạng thái bất lợi, tăng 50% Công Vật Lý và bỏ qua phạt Bỏng.",
      hooks: { statusAtkMult: 1.5, ignoreBurnAtkDrop: true }
    },
    "marvel-scale": {
      id: "marvel-scale", name: "Vảy Thần Kỳ", enName: "Marvel Scale",
      desc: "Khi dính trạng thái bất lợi, tăng 50% Thủ Vật Lý.",
      hooks: { statusDefMult: 1.5 }
    },
    "magic-guard": {
      id: "magic-guard", name: "Pháp Thuật Hộ Thân", enName: "Magic Guard",
      desc: "Chỉ nhận sát thương từ đòn đánh trực tiếp; miễn bẫy sân, độc, bỏng, bão cát và Life Orb.",
      hooks: { immuneIndirect: true }
    },
    "prankster": {
      id: "prankster", name: "Tinh Nghịch Tiên Thủ", enName: "Prankster",
      desc: "Các chiêu Trạng thái được cộng thêm +1 độ ưu tiên (vô hiệu lên hệ Bóng Tối).",
      hooks: { statusPriorityBoost: 1 }
    },
    "sheer-force": {
      id: "sheer-force", name: "Thuần Lực Tuyệt Đối", enName: "Sheer Force",
      desc: "Tăng 30% sát thương các chiêu có hiệu ứng phụ, đổi lại bỏ qua hiệu ứng phụ đó.",
      hooks: { sheerForceMult: 1.3 }
    },
    "serene-grace": {
      id: "serene-grace", name: "Thiên Ân Thanh Nhã", enName: "Serene Grace",
      desc: "Nhân đôi xác suất kích hoạt mọi hiệu ứng phụ của chiêu thức.",
      hooks: { doubleSecondaryChance: true }
    },
    "skill-link": {
      id: "skill-link", name: "Liên Hoàn Kỹ Năng", enName: "Skill Link",
      desc: "Các chiêu tấn công nhiều nhịp luôn đánh đủ số lần tối đa (cộng thêm +15% uy lực).",
      hooks: { maxMultiHit: true, multiHitBonus: 1.15 }
    },
    "mold-breaker": {
      id: "mold-breaker", name: "Phá Vỡ Khuôn Mẫu", enName: "Mold Breaker",
      desc: "Đòn đánh xuyên qua các đặc tính phòng ngự và miễn nhiễm của đối thủ.",
      hooks: { ignoreTargetAbility: true }
    },
    "supreme-overlord": {
      id: "supreme-overlord", name: "Bá Chủ Tối Cao", enName: "Supreme Overlord",
      desc: "Tăng +10% sức mạnh với mỗi đồng minh đã kiệt sức trong đội (tối đa +50%).",
      hooks: { fallenAllyBoost: 0.10 }
    },
    "protosynthesis": {
      id: "protosynthesis", name: "Quang Hợp Cổ Đại", enName: "Protosynthesis",
      desc: "Khi trời Nắng gắt, tăng 30% chỉ số chiến đấu cao nhất (hoặc 50% nếu là Tốc Độ).",
      hooks: { paradoxWeather: "sun", boostRatio: 1.3 }
    },
    "quark-drive": {
      id: "quark-drive", name: "Động Cơ Lượng Tử", enName: "Quark Drive",
      desc: "Khi sân có Địa Hình Điện, tăng 30% chỉ số chiến đấu cao nhất (hoặc 50% nếu là Tốc Độ).",
      hooks: { paradoxTerrain: "electric", boostRatio: 1.3 }
    },
    "good-as-gold": {
      id: "good-as-gold", name: "Hoàng Kim Bất Hoại", enName: "Good as Gold",
      desc: "Miễn nhiễm hoàn toàn mọi chiêu thức Trạng thái từ đối thủ.",
      hooks: { immuneStatusMoves: true }
    },
    "purifying-salt": {
      id: "purifying-salt", name: "Muối Thanh Tẩy", enName: "Purifying Salt",
      desc: "Miễn mọi trạng thái bất lợi và giảm 50% sát thương từ chiêu hệ Ma.",
      hooks: { immuneAllStatus: true, resistTypes: { ghost: 0.5 } }
    },
    "earth-eater": {
      id: "earth-eater", name: "Thôn Phệ Thổ Địa", enName: "Earth Eater",
      desc: "Miễn nhiễm đòn hệ Đất và hồi ngay 25% HP tối đa khi trúng chiêu Đất.",
      hooks: { absorbType: "ground", healRatio: 0.25 }
    },
    "thermal-exchange": {
      id: "thermal-exchange", name: "Trao Đổi Nhiệt Năng", enName: "Thermal Exchange",
      desc: "Miễn Bỏng, giảm nửa sát thương Lửa và tăng +1 bậc Công khi trúng đòn Lửa.",
      hooks: { immuneStatus: "burn", resistTypes: { fire: 0.5 }, onHitTypeBoost: { fire: "atk" } }
    },
    "unseen-fist": {
      id: "unseen-fist", name: "Vô Hình Thiết Quyền", enName: "Unseen Fist",
      desc: "Các đòn tấn công vật lý có thể đánh xuyên qua Bảo Hộ (Protect/Detect).",
      hooks: { bypassProtectOnPhysical: true }
    },
    "huge-power": {
      id: "huge-power", name: "Sức Mạnh Khổng Lồ", enName: "Huge Power",
      desc: "Nhân đôi (2×) chỉ số Công Vật Lý thực chiến trong trận đấu.",
      hooks: { atkMult: 2.0 }
    },
    "pure-power": {
      id: "pure-power", name: "Nội Công Thuần Khiết", enName: "Pure Power",
      desc: "Nhân đôi (2×) chỉ số Công Vật Lý thực chiến nhờ thiền định.",
      hooks: { atkMult: 2.0 }
    },
    "speed-boost": {
      id: "speed-boost", name: "Gia Tốc Liên Tục", enName: "Speed Boost",
      desc: "Cuối mỗi lượt đấu tự động tăng +1 bậc Tốc Độ.",
      hooks: { endTurnStat: "spe", delta: 1 }
    },
    "natural-cure": {
      id: "natural-cure", name: "Thanh Lọc Tự Nhiên", enName: "Natural Cure",
      desc: "Tự động hóa giải mọi trạng thái bất lợi mỗi khi đổi quân ra nghỉ.",
      hooks: { cureStatusOnSwitchOut: true }
    },
    "inner-focus": {
      id: "inner-focus", name: "Tâm Trí Định Tĩnh", enName: "Inner Focus",
      desc: "Không bao giờ bị chùn bước (Flinch) và miễn nhiễm Uy Hiếp (Intimidate).",
      hooks: { immuneFlinch: true, immuneIntimidate: true }
    },
    "clear-body": {
      id: "clear-body", name: "Thân Thể Tinh Khiết", enName: "Clear Body",
      desc: "Ngăn chặn mọi hiệu ứng giảm chỉ số do đối thủ hoặc bẫy gây ra.",
      hooks: { preventStatDrops: true }
    },
    "white-smoke": {
      id: "white-smoke", name: "Khói Trắng Bảo Hộ", enName: "White Smoke",
      desc: "Ngăn chặn mọi hiệu ứng giảm chỉ số do đối thủ gây ra.",
      hooks: { preventStatDrops: true }
    },
    "pressure": {
      id: "pressure", name: "Áp Lực Uy Quyền", enName: "Pressure",
      desc: "Khiến chiêu thức của đối thủ tiêu hao gấp đôi PP khi tấn công.",
      hooks: { extraPpDrain: 1 }
    },
    "keen-eye": {
      id: "keen-eye", name: "Tinh Nhãn Sắc Bén", enName: "Keen Eye",
      desc: "Tăng +8% độ chính xác và chống giảm độ chính xác.",
      hooks: { accMult: 1.08 }
    },
    "defiant": {
      id: "defiant", name: "Bất Khuất Nghịch Chiến", enName: "Defiant",
      desc: "Mỗi khi bị đối thủ làm giảm chỉ số, lập tức tăng +2 bậc Công Vật Lý.",
      hooks: { onStatDropBoost: { stat: "atk", delta: 2 } }
    },
    "competitive": {
      id: "competitive", name: "Hiếu Thắng Bộc Phát", enName: "Competitive",
      desc: "Mỗi khi bị đối thủ làm giảm chỉ số, lập tức tăng +2 bậc Công Đặc Biệt.",
      hooks: { onStatDropBoost: { stat: "spa", delta: 2 } }
    },
    "intrepid-sword": {
      id: "intrepid-sword", name: "Thần Kiếm Dũng Mãnh", enName: "Intrepid Sword",
      desc: "Khi xuất trận lập tức tăng +1 bậc Công Vật Lý.",
      hooks: { onEnterSelfStat: "atk", delta: 1, oncePerBattle: true }
    },
    "dauntless-shield": {
      id: "dauntless-shield", name: "Thần Thuẫn Bất Diệt", enName: "Dauntless Shield",
      desc: "Khi xuất trận lập tức tăng +1 bậc Thủ Vật Lý.",
      hooks: { onEnterSelfStat: "def", delta: 1, oncePerBattle: true }
    },
    "orichalcum-pulse": {
      id: "orichalcum-pulse", name: "Xung Mạch Thái Dương", enName: "Orichalcum Pulse",
      desc: "Khi xuất trận gọi Nắng gắt 5 lượt và tăng 30% Công Vật Lý khi có Nắng.",
      hooks: { onEnterWeather: "sun", turns: 5, sunAtkMult: 1.3 }
    },
    "hadron-engine": {
      id: "hadron-engine", name: "Động Cơ Hadron", enName: "Hadron Engine",
      desc: "Khi xuất trận trải Địa Hình Điện 5 lượt và tăng 30% Công ĐB trên Sân Điện.",
      hooks: { onEnterTerrain: "electric", turns: 5, electricSpaMult: 1.3 }
    },
    "multitype": {
      id: "multitype", name: "Vạn Hệ Biến Ảo", enName: "Multitype",
      desc: "Tăng 15% sức mạnh cho các đòn đánh thuận hệ (STAB) của bản thân.",
      hooks: { allDmgMult: 1.15 }
    },
    "wonder-guard": {
      id: "wonder-guard", name: "Thánh Khiên Kỳ Diệu", enName: "Wonder Guard",
      desc: "Chỉ có các đòn Siêu Hiệu Quả (2×/4×) mới có thể gây sát thương.",
      hooks: { onlySuperEffective: true }
    },
    "prism-armor": {
      id: "prism-armor", name: "Giáp Lăng Kính", enName: "Prism Armor",
      desc: "Giảm 25% sát thương từ các đòn Siêu Hiệu Quả (không bị xuyên phá).",
      hooks: { superEffectiveTakenMult: 0.75, ignoreMoldBreaker: true }
    },
    "filter": {
      id: "filter", name: "Lọc Xung Lực", enName: "Filter",
      desc: "Giảm 25% sát thương nhận vào từ các đòn Siêu Hiệu Quả.",
      hooks: { superEffectiveTakenMult: 0.75 }
    },
    "solid-rock": {
      id: "solid-rock", name: "Đá Cứng Bất Hoại", enName: "Solid Rock",
      desc: "Giảm 25% sát thương nhận vào từ các đòn Siêu Hiệu Quả.",
      hooks: { superEffectiveTakenMult: 0.75 }
    },
    "unaware": {
      id: "unaware", name: "Thản Nhiên Bất Biến", enName: "Unaware",
      desc: "Bỏ qua mọi bậc tăng/giảm Công và Thủ của đối thủ khi giao tranh.",
      hooks: { ignoreTargetStages: true }
    },
    "triage": {
      id: "triage", name: "Y Thuật Ưu Tiên", enName: "Triage",
      desc: "Các chiêu hồi phục và hút máu được cộng +3 độ ưu tiên.",
      hooks: { healingPriorityBoost: 3 }
    },
    "gale-wings": {
      id: "gale-wings", name: "Đôi Cánh Cuồng Phong", enName: "Gale Wings",
      desc: "Khi còn đầy HP (hoặc > 50% HP), các chiêu hệ Bay được +1 độ ưu tiên.",
      hooks: { flyingPriorityBoost: 1 }
    },
    "pixilate": {
      id: "pixilate", name: "Tiên Hóa Âm Thanh", enName: "Pixilate",
      desc: "Chuyển chiêu hệ Thường thành hệ Tiên và tăng 20% uy lực.",
      hooks: { convertNormalTo: "fairy", convertMult: 1.2 }
    },
    "refrigerate": {
      id: "refrigerate", name: "Băng Hóa Chiêu Thức", enName: "Refrigerate",
      desc: "Chuyển chiêu hệ Thường thành hệ Băng và tăng 20% uy lực.",
      hooks: { convertNormalTo: "ice", convertMult: 1.2 }
    },
    "aerilate": {
      id: "aerilate", name: "Phong Hóa Chiêu Thức", enName: "Aerilate",
      desc: "Chuyển chiêu hệ Thường thành hệ Bay và tăng 20% uy lực.",
      hooks: { convertNormalTo: "flying", convertMult: 1.2 }
    },
    "galvanize": {
      id: "galvanize", name: "Điện Hóa Chiêu Thức", enName: "Galvanize",
      desc: "Chuyển chiêu hệ Thường thành hệ Điện và tăng 20% uy lực.",
      hooks: { convertNormalTo: "electric", convertMult: 1.2 }
    },
    "tough-claws": {
      id: "tough-claws", name: "Móng Vuốt Cương Lực", enName: "Tough Claws",
      desc: "Tăng 30% sát thương cho mọi chiêu tấn công Vật lý tiếp xúc.",
      hooks: { physicalDmgMult: 1.3 }
    },
    "strong-jaw": {
      id: "strong-jaw", name: "Hàm Răng Thép", enName: "Strong Jaw",
      desc: "Tăng 40% sát thương cho các chiêu cắn xé.",
      hooks: { biteDmgMult: 1.4 }
    },
    "iron-fist": {
      id: "iron-fist", name: "Thiết Quyền Vương", enName: "Iron Fist",
      desc: "Tăng 25% sát thương cho các chiêu đấm quyền.",
      hooks: { punchDmgMult: 1.25 }
    },
    "mega-launcher": {
      id: "mega-launcher", name: "Siêu Pháo Đài", enName: "Mega Launcher",
      desc: "Tăng 35% sát thương cho các chiêu cầu năng lượng và sóng xung kích.",
      hooks: { pulseDmgMult: 1.35 }
    },
    "sharpness": {
      id: "sharpness", name: "Kiếm Ý Sắc Bén", enName: "Sharpness",
      desc: "Tăng 35% sát thương cho các chiêu chém lưỡi kiếm.",
      hooks: { sliceDmgMult: 1.35 }
    },
    "reckless": {
      id: "reckless", name: "Xung Kích Bất Chấp", enName: "Reckless",
      desc: "Tăng 20% sát thương cho các chiêu thức có phản lực.",
      hooks: { recoilDmgMult: 1.2 }
    },
    "rock-head": {
      id: "rock-head", name: "Đầu Đá Bất Bại", enName: "Rock Head",
      desc: "Hoàn toàn không chịu sát thương phản lực từ các đòn húc liều mạng.",
      hooks: { immuneRecoil: true }
    },
    "sniper": {
      id: "sniper", name: "Xạ Thủ Chí Mạng", enName: "Sniper",
      desc: "Đòn chí mạng gây 2.25× sát thương thay vì 1.5×.",
      hooks: { critMult: 2.25 }
    },
    "super-luck": {
      id: "super-luck", name: "Siêu Vận Khí", enName: "Super Luck",
      desc: "Tăng gấp đôi tỷ lệ đánh ra đòn chí mạng.",
      hooks: { critChanceBonus: 0.12 }
    },
    "compound-eyes": {
      id: "compound-eyes", name: "Mắt Kép Chuẩn Xác", enName: "Compound Eyes",
      desc: "Tăng 30% độ chính xác của mọi chiêu thức.",
      hooks: { accMult: 1.3 }
    },
    "no-guard": {
      id: "no-guard", name: "Vô Phòng Thủ", enName: "No Guard",
      desc: "Mọi đòn đánh của hai bên trên sân đều chắc chắn trúng đích 100%.",
      hooks: { alwaysHit: true }
    },
    "hustle": {
      id: "hustle", name: "Cuồng Lực Vật Lý", enName: "Hustle",
      desc: "Tăng 40% Công Vật Lý nhưng giảm 15% độ chính xác đòn Vật lý.",
      hooks: { atkMult: 1.4, physicalAccMult: 0.85 }
    },
    "tinted-lens": {
      id: "tinted-lens", name: "Thấu Kính Xuyên Kháng", enName: "Tinted Lens",
      desc: "Nhân đôi sát thương cho các đòn bị đối thủ kháng hệ (0.5× thành 1×).",
      hooks: { doubleResistDmg: true }
    },
    "scrappy": {
      id: "scrappy", name: "Can Trường Xuyên Linh", enName: "Scrappy",
      desc: "Chiêu hệ Thường và Giác Đấu đánh trúng được hệ Ma và miễn Uy Hiếp.",
      hooks: { hitGhostWithNormalFighting: true, immuneIntimidate: true }
    },
    "analytic": {
      id: "analytic", name: "Phân Tích Phản Công", enName: "Analytic",
      desc: "Khi ra đòn sau đối thủ, tăng 25% sức mạnh chiêu thức.",
      hooks: { moveLastDmgMult: 1.25 }
    },
    "contrary": {
      id: "contrary", name: "Nghịch Đảo Càn Khôn", enName: "Contrary",
      desc: "Mọi hiệu ứng tăng/giảm bậc chỉ số trên bản thân bị đảo ngược lại.",
      hooks: { invertStatChanges: true }
    },
    "simple": {
      id: "simple", name: "Đơn Thuần Bộc Phát", enName: "Simple",
      desc: "Nhân đôi mọi bậc tăng hoặc giảm chỉ số của bản thân.",
      hooks: { doubleStatChanges: true }
    },
    "magic-bounce": {
      id: "magic-bounce", name: "Gương Phản Xạ Phép", enName: "Magic Bounce",
      desc: "Phản ngược lại các chiêu Trạng thái và Bẫy sân về phía đối thủ.",
      hooks: { reflectStatusMoves: true }
    },
    "poison-heal": {
      id: "poison-heal", name: "Độc Dưỡng Sinh", enName: "Poison Heal",
      desc: "Khi bị Trúng Độc, hồi 1/8 HP mỗi lượt thay vì mất máu.",
      hooks: { healWhenPoisoned: true }
    },
    "dry-skin": {
      id: "dry-skin", name: "Da Khô Háo Nước", enName: "Dry Skin",
      desc: "Miễn và hồi 25% HP khi trúng đòn Nước, hồi HP trong Mưa, nhận thêm 25% sát thương Lửa.",
      hooks: { absorbType: "water", healRatio: 0.25, weatherHeal: "rain", weakToFire: 1.25 }
    },
    "immunity": {
      id: "immunity", name: "Miễn Nhiễm Kịch Độc", enName: "Immunity",
      desc: "Không bao giờ bị dính trạng thái Trúng Độc hoặc Kịch Độc.",
      hooks: { immuneStatus: "poison" }
    },
    "limber": {
      id: "limber", name: "Thân Pháp Dẻo Dai", enName: "Limber",
      desc: "Không bao giờ bị dính trạng thái Tê Liệt.",
      hooks: { immuneStatus: "paralyze" }
    },
    "insomnia": {
      id: "insomnia", name: "Tỉnh Táo Tuyệt Đối", enName: "Insomnia",
      desc: "Không bao giờ bị rơi vào trạng thái Ngủ Say.",
      hooks: { immuneStatus: "sleep" }
    },
    "vital-spirit": {
      id: "vital-spirit", name: "Tinh Thần Bất Khuất", enName: "Vital Spirit",
      desc: "Giữ tinh thần minh mẫn, miễn nhiễm hoàn toàn trạng thái Ngủ Say.",
      hooks: { immuneStatus: "sleep" }
    },
    "water-veil": {
      id: "water-veil", name: "Màn Nước Hộ Thân", enName: "Water Veil",
      desc: "Bao phủ lớp nước mỏng giúp miễn nhiễm trạng thái Bỏng.",
      hooks: { immuneStatus: "burn" }
    },
    "magma-armor": {
      id: "magma-armor", name: "Giáp Dung Nham", enName: "Magma Armor",
      desc: "Thân thể nóng rực giúp miễn nhiễm hoàn toàn Đóng Băng.",
      hooks: { immuneStatus: "freeze" }
    },
    "own-tempo": {
      id: "own-tempo", name: "Nhịp Điệu Riêng", enName: "Own Tempo",
      desc: "Giữ vững nhịp chiến đấu, miễn nhiễm Uy Hiếp và chùn bước.",
      hooks: { immuneIntimidate: true, immuneFlinch: true }
    },
    "oblivious": {
      id: "oblivious", name: "Vô Tư Lự", enName: "Oblivious",
      desc: "Không bị tác động bởi Uy Hiếp (Intimidate) hay Khiêu Khích.",
      hooks: { immuneIntimidate: true, immuneTaunt: true }
    },
    "shed-skin": {
      id: "shed-skin", name: "Lột Xác Hồi Phục", enName: "Shed Skin",
      desc: "Cuối mỗi lượt có 33% cơ hội tự lột xác hóa giải trạng thái bất lợi.",
      hooks: { endTurnCureChance: 0.33 }
    },
    "poison-touch": {
      id: "poison-touch", name: "Độc Chưởng Tiếp Xúc", enName: "Poison Touch",
      desc: "30% gây Trúng Độc khi tung đòn tấn công vật lý.",
      hooks: { onAttackPoisonChance: 0.30 }
    },
    "effect-spore": {
      id: "effect-spore", name: "Bào Tử Phòng Vệ", enName: "Effect Spore",
      desc: "30% gây Tê Liệt, Ngủ hoặc Độc cho kẻ đánh đòn tiếp xúc.",
      hooks: { onContactRandomStatus: 0.30 }
    },
    "gooey": {
      id: "gooey", name: "Chất Nhầy Bám Dính", enName: "Gooey",
      desc: "Làm giảm -1 bậc Tốc Độ của kẻ tung đòn đánh tiếp xúc.",
      hooks: { onContactDropStat: "spe", delta: -1 }
    },
    "tangling-hair": {
      id: "tangling-hair", name: "Tóc Mây Bám Víu", enName: "Tangling Hair",
      desc: "Làm giảm -1 bậc Tốc Độ của kẻ tung đòn đánh tiếp xúc.",
      hooks: { onContactDropStat: "spe", delta: -1 }
    },
    "weak-armor": {
      id: "weak-armor", name: "Giáp Mỏng Hóa Tốc", enName: "Weak Armor",
      desc: "Khi trúng đòn Vật lý: giảm -1 Thủ Vật Lý nhưng tăng vọt +2 Tốc Độ.",
      hooks: { onPhysicalHitSelf: { def: -1, spe: 2 } }
    },
    "stamina": {
      id: "stamina", name: "Sức Bền Vững Chắc", enName: "Stamina",
      desc: "Mỗi khi trúng đòn tấn công, lập tức tăng +1 bậc Thủ Vật Lý.",
      hooks: { onHitSelfStat: "def", delta: 1 }
    },
    "steam-engine": {
      id: "steam-engine", name: "Động Cơ Hơi Nước", enName: "Steam Engine",
      desc: "Khi trúng đòn hệ Lửa hoặc Nước, tăng ngay +3 bậc Tốc Độ.",
      hooks: { onHitTypesSelf: { fire: { spe: 3 }, water: { spe: 3 } } }
    },
    "justified": {
      id: "justified", name: "Chính Nghĩa Đường Hoàng", enName: "Justified",
      desc: "Khi trúng đòn hệ Bóng Tối, tăng +1 bậc Công Vật Lý.",
      hooks: { onHitTypesSelf: { dark: { atk: 1 } } }
    },
    "rattled": {
      id: "rattled", name: "Giật Mình Tăng Tốc", enName: "Rattled",
      desc: "Khi trúng đòn Côn Trùng, Ma, Bóng Tối hoặc Uy Hiếp, tăng +1 bậc Tốc Độ.",
      hooks: { onRattledSpe: true }
    },
    "berserk": {
      id: "berserk", name: "Cuồng Nộ Bùng Nổ", enName: "Berserk",
      desc: "Khi bị đánh tụt xuống dưới 50% HP, tăng +1 bậc Công Đặc Biệt.",
      hooks: { onDropBelowHalfHp: { stat: "spa", delta: 1 } }
    },
    "ice-body": {
      id: "ice-body", name: "Thân Thể Băng Tuyết", enName: "Ice Body",
      desc: "Trong thời tiết Tuyết rơi, hồi 1/16 HP tối đa cuối mỗi lượt.",
      hooks: { weatherHeal: "snow", ratio: 1 / 16 }
    },
    "rain-dish": {
      id: "rain-dish", name: "Đĩa Hứng Mưa", enName: "Rain Dish",
      desc: "Trong thời tiết Mưa, hồi 1/16 HP tối đa cuối mỗi lượt.",
      hooks: { weatherHeal: "rain", ratio: 1 / 16 }
    },
    "solar-power": {
      id: "solar-power", name: "Năng Lượng Thái Dương", enName: "Solar Power",
      desc: "Khi trời Nắng gắt, tăng 50% Công Đặc Biệt (tiêu hao 1/8 HP mỗi lượt).",
      hooks: { sunSpaMult: 1.5, sunSelfDmg: 0.125 }
    },
    "sand-force": {
      id: "sand-force", name: "Địa Lực Bão Cát", enName: "Sand Force",
      desc: "Trong Bão Cát, tăng 30% uy lực các chiêu hệ Đá, Đất và Thép.",
      hooks: { sandBoostTypes: ["rock", "ground", "steel"], mult: 1.3 }
    },
    "snow-cloak": {
      id: "snow-cloak", name: "Áo Choàng Tuyết Trắng", enName: "Snow Cloak",
      desc: "Khi trời có Tuyết rơi, giảm 15% sát thương nhận vào.",
      hooks: { weatherDmgReduction: "snow", reductionMult: 0.85 }
    },
    "ice-scales": {
      id: "ice-scales", name: "Vảy Băng Kháng Pháp", enName: "Ice Scales",
      desc: "Giảm một nửa (50%) sát thương từ mọi chiêu Đặc biệt.",
      hooks: { specialDmgTakenMult: 0.5 }
    },
    "fur-coat": {
      id: "fur-coat", name: "Bộ Lông Giáp Dày", enName: "Fur Coat",
      desc: "Giảm một nửa (50%) sát thương từ mọi chiêu Vật lý.",
      hooks: { physicalDmgTakenMult: 0.5 }
    },
    "fluffy": {
      id: "fluffy", name: "Lông Bông Êm Ái", enName: "Fluffy",
      desc: "Giảm 50% sát thương Vật lý nhưng nhận gấp đôi sát thương từ chiêu Lửa.",
      hooks: { physicalDmgTakenMult: 0.5, weakToFire: 2.0 }
    },
    "bulletproof": {
      id: "bulletproof", name: "Thân Giáp Chống Đạn", enName: "Bulletproof",
      desc: "Miễn nhiễm hoàn toàn với các chiêu cầu đạn, bom và bào tử nổ.",
      hooks: { immuneBallMoves: true }
    },
    "soundproof": {
      id: "soundproof", name: "Cách Âm Tuyệt Đối", enName: "Soundproof",
      desc: "Miễn nhiễm hoàn toàn với mọi chiêu thức dựa trên sóng âm thanh.",
      hooks: { immuneSoundMoves: true }
    },
    "overcoat": {
      id: "overcoat", name: "Áo Khoác Kín Gió", enName: "Overcoat",
      desc: "Miễn nhiễm các chiêu phấn/bào tử và sát thương thời tiết Bão Cát.",
      hooks: { immunePowder: true, immuneWeather: "sandstorm" }
    },
    "shield-dust": {
      id: "shield-dust", name: "Lớp Bụi Khiên Chắn", enName: "Shield Dust",
      desc: "Chặn đứng mọi hiệu ứng phụ bất lợi từ đòn tấn công của đối thủ.",
      hooks: { blockEnemySecondary: true }
    },
    "cloud-nine": {
      id: "cloud-nine", name: "Cửu Vân Tiêu Tán", enName: "Cloud Nine",
      desc: "Vô hiệu hóa hoàn toàn ảnh hưởng của thời tiết trên chiến trường.",
      hooks: { suppressWeather: true }
    },
    "air-lock": {
      id: "air-lock", name: "Khóa Khí Quyển", enName: "Air Lock",
      desc: "Vô hiệu hóa hoàn toàn ảnh hưởng của thời tiết trên chiến trường.",
      hooks: { suppressWeather: true }
    },
    "battle-armor": {
      id: "battle-armor", name: "Chiến Giáp Kiên Cố", enName: "Battle Armor",
      desc: "Không bao giờ bị nhận đòn chí mạng (Critical Hit).",
      hooks: { immuneCrit: true }
    },
    "shell-armor": {
      id: "shell-armor", name: "Mai Rùa Phòng Thủ", enName: "Shell Armor",
      desc: "Không bao giờ bị nhận đòn chí mạng (Critical Hit).",
      hooks: { immuneCrit: true }
    },
    "synchronize": {
      id: "synchronize", name: "Đồng Bộ Trạng Thái", enName: "Synchronize",
      desc: "Khi bị gây Bỏng, Tê Liệt hay Trúng Độc, truyền ngược lại kẻ ra chiêu.",
      hooks: { mirrorStatus: true }
    },
    "download": {
      id: "download", name: "Phân Tích Điểm Yếu", enName: "Download",
      desc: "Khi xuất trận tự tăng +1 Công Vật Lý hoặc +1 Công Đặc Biệt tùy giáp yếu hơn của địch.",
      hooks: { onEnterDownload: true }
    },
    "aftermath": {
      id: "aftermath", name: "Bùng Nổ Dư Chấn", enName: "Aftermath",
      desc: "Khi bị hạ gục bởi đòn Vật lý, gây sát thương 25% HP lên kẻ tấn công.",
      hooks: { onFaintContactDmg: 0.25 }
    },
    "trace": {
      id: "trace", name: "Sao Chép Đặc Tính", enName: "Trace",
      desc: "Khi vào sân tự động sao chép đặc tính chiến đấu của đối thủ.",
      hooks: { onEnterTrace: true }
    }
  };

  function normalizeAbilitySlug(slug) {
    if (!slug || typeof slug !== "string") return "";
    return slug.trim().toLowerCase().replace(/[\s_]+/g, "-");
  }

  function formatAbilityEnName(slug) {
    if (!slug) return "Combat Instinct";
    var parts = slug.split("-");
    for (var i = 0; i < parts.length; i++) {
      if (parts[i]) parts[i] = parts[i].charAt(0).toUpperCase() + parts[i].slice(1);
    }
    return parts.join(" ");
  }

  function getAbilityInfo(slug) {
    var norm = normalizeAbilitySlug(slug);
    if (norm && ABILITIES[norm]) {
      return ABILITIES[norm];
    }
    if (!norm) {
      return {
        id: "combat-instinct",
        name: "Bản Năng Chiến Đấu",
        enName: "Combat Instinct",
        desc: "Tăng nhẹ 5% uy lực đòn thuận hệ (STAB) và giảm 5% sát thương nhận vào.",
        hooks: { stabBonus: 1.05, dmgTakenMult: 0.95, isFallback: true }
      };
    }
    var enName = formatAbilityEnName(norm);
    return {
      id: norm,
      name: "Bản Lĩnh " + enName,
      enName: enName,
      desc: "Đặc tính thiên phú giúp tăng 5% sát thương đòn thuận hệ (STAB) và giảm 5% sát thương nhận vào.",
      hooks: { stabBonus: 1.05, dmgTakenMult: 0.95, isFallback: true }
    };
  }

  // --------------------------------------------------------------------------
  // 4. POKÉBALLS, VẬT PHẨM TIÊU HAO & VẬT PHẨM GIỮ (HELD ITEMS)
  // --------------------------------------------------------------------------
  var POKEBALLS = {
    poke_ball: {
      id: "poke_ball", name: "Poké Ball", category: "ball", price: 200,
      baseMult: 1.0, color: "#E53935", icon: "🔴",
      desc: "Quả cầu thu phục cơ bản dùng cho mọi loài Pokémon hoang dã."
    },
    great_ball: {
      id: "great_ball", name: "Siêu Cầu (Great Ball)", category: "ball", price: 600,
      baseMult: 1.5, color: "#1E88E5", icon: "🔵",
      desc: "Quả cầu cải tiến có tỷ lệ thu phục cao gấp 1.5× Poké Ball thường."
    },
    ultra_ball: {
      id: "ultra_ball", name: "Cực Cầu (Ultra Ball)", category: "ball", price: 1200,
      baseMult: 2.0, color: "#FDD835", icon: "🟡",
      desc: "Quả cầu cao cấp có tỷ lệ thu phục cao gấp 2.0×, phù hợp loài hiếm."
    },
    net_ball: {
      id: "net_ball", name: "Lưới Cầu (Net Ball)", category: "ball", price: 1000,
      baseMult: 1.0, bonusTypes: ["water", "bug"], bonusMult: 3.5, color: "#00ACC1", icon: "🕸️",
      desc: "Hiệu quả vượt trội 3.5× khi thu phục Pokémon hệ Nước hoặc Côn Trùng."
    },
    dusk_ball: {
      id: "dusk_ball", name: "Dạ Cầu (Dusk Ball)", category: "ball", price: 1000,
      baseMult: 1.0, nightMult: 3.0, color: "#2E7D32", icon: "🌑",
      desc: "Tăng tỷ lệ bắt lên 3.0× vào buổi Hoàng Hôn, Ban Đêm hoặc trong hang động."
    },
    quick_ball: {
      id: "quick_ball", name: "Tốc Cầu (Quick Ball)", category: "ball", price: 1000,
      baseMult: 1.0, turn1Mult: 4.5, color: "#29B6F6", icon: "⚡",
      desc: "Đạt sức mạnh thu phục 4.5× nếu ném ngay ở Lượt 1 của trận đấu!"
    },
    master_ball: {
      id: "master_ball", name: "Đại Sư Cầu (Master Ball)", category: "ball", price: 999999,
      baseMult: 255, guaranteed: true, color: "#8E24AA", icon: "🟣",
      desc: "Tuyệt phẩm hiếm có, thu phục chắc chắn 100% bất kỳ loài Pokémon hoang dã nào!"
    }
  };

  var CONSUMABLES = {
    potion: {
      id: "potion", name: "Thuốc Hồi Phục", category: "heal", price: 300,
      healHp: 40, icon: "🧪", inBattle: true,
      desc: "Hồi phục 40 HP cho một Pokémon."
    },
    super_potion: {
      id: "super_potion", name: "Siêu Thuốc Hồi Phục", category: "heal", price: 700,
      healHp: 100, icon: "🧴", inBattle: true,
      desc: "Hồi phục 100 HP cho một Pokémon."
    },
    hyper_potion: {
      id: "hyper_potion", name: "Cực Thuốc Hồi Phục", category: "heal", price: 1500,
      healHp: 220, icon: "⚗️", inBattle: true,
      desc: "Hồi phục 220 HP cho một Pokémon."
    },
    max_potion: {
      id: "max_potion", name: "Thánh Dược Hồi Đầy", category: "heal", price: 2500,
      healFull: true, icon: "💎", inBattle: true,
      desc: "Hồi phục hoàn toàn 100% HP cho một Pokémon."
    },
    full_restore: {
      id: "full_restore", name: "Linh Đan Toàn Năng", category: "heal", price: 3500,
      healFull: true, cureStatus: true, icon: "🌟", inBattle: true,
      desc: "Hồi đầy 100% HP và hóa giải mọi trạng thái bất lợi."
    },
    full_heal: {
      id: "full_heal", name: "Thuốc Giải Bách Bệnh", category: "status", price: 600,
      cureStatus: true, icon: "💊", inBattle: true,
      desc: "Hóa giải mọi trạng thái (Bỏng, Tê liệt, Độc, Ngủ, Đóng băng)."
    },
    revive: {
      id: "revive", name: "Hồi Sinh Thảo", category: "revive", price: 2000,
      reviveRatio: 0.5, icon: "🌼", inBattle: true,
      desc: "Hồi sinh một Pokémon đã kiệt sức với 50% HP tối đa."
    },
    max_revive: {
      id: "max_revive", name: "Thiên Niên Hồi Sinh", category: "revive", price: 4500,
      reviveRatio: 1.0, icon: "🌺", inBattle: true,
      desc: "Hồi sinh một Pokémon đã kiệt sức với 100% HP tối đa."
    },
    evo_stone: {
      id: "evo_stone", name: "Đá Tiến Hóa Ngũ Hành Vạn Năng", category: "evolution", price: 3000,
      evoTrigger: "evo_stone", icon: "🔮", inBattle: false,
      desc: "Đá thần vạn năng kích hoạt tiến hóa cho mọi loài Pokémon cần Đá Ngũ Hành."
    },
    fire_stone: {
      id: "fire_stone", name: "Đá Hỏa Linh", category: "evolution", price: 2400,
      evoTrigger: "fire_stone", icon: "🔥", inBattle: false,
      desc: "Đá tiến hóa hệ Lửa dành cho Vulpix, Growlithe, Eevee (Flareon)..."
    },
    water_stone: {
      id: "water_stone", name: "Đá Thủy Linh", category: "evolution", price: 2400,
      evoTrigger: "water_stone", icon: "💧", inBattle: false,
      desc: "Đá tiến hóa hệ Nước dành cho Poliwhirl, Shellder, Staryu, Eevee (Vaporeon)..."
    },
    thunder_stone: {
      id: "thunder_stone", name: "Đá Lôi Linh", category: "evolution", price: 2400,
      evoTrigger: "thunder_stone", icon: "⚡", inBattle: false,
      desc: "Đá tiến hóa hệ Điện dành cho Pikachu, Eelektrik, Eevee (Jolteon)..."
    },
    leaf_stone: {
      id: "leaf_stone", name: "Đá Mộc Linh", category: "evolution", price: 2400,
      evoTrigger: "leaf_stone", icon: "🌿", inBattle: false,
      desc: "Đá tiến hóa hệ Cỏ dành cho Gloom, Weepinbell, Exeggcute, Eevee (Leafeon)..."
    },
    ice_stone: {
      id: "ice_stone", name: "Đá Băng Linh", category: "evolution", price: 2400,
      evoTrigger: "ice_stone", icon: "❄️", inBattle: false,
      desc: "Đá tiến hóa hệ Băng dành cho Alolan Vulpix, Darumaka, Eevee (Glaceon)..."
    },
    moon_stone: {
      id: "moon_stone", name: "Đá Nguyệt Quang", category: "evolution", price: 2600,
      evoTrigger: "moon_stone", icon: "🌙", inBattle: false,
      desc: "Đá ánh trăng giúp tiến hóa Clefairy, Jigglypuff, Nidorina, Nidorino, Munna..."
    },
    sun_stone: {
      id: "sun_stone", name: "Đá Nhật Quang", category: "evolution", price: 2600,
      evoTrigger: "sun_stone", icon: "☀️", inBattle: false,
      desc: "Đá mặt trời giúp tiến hóa Gloom (Bellossom), Sunkern, Cottonee, Petilil..."
    },
    dawn_dusk_stone: {
      id: "dawn_dusk_stone", name: "Đá Huyền Quang", category: "evolution", price: 2800,
      evoTrigger: "dawn_dusk_stone", icon: "💠", inBattle: false,
      desc: "Bảo thạch Bình Minh & Hoàng Hôn dùng cho Kirlia, Snorunt, Murkrow, Misdreavus, Lampent..."
    },
    link_cord: {
      id: "link_cord", name: "Dây Liên Kết Huyền Bí", category: "evolution", price: 3200,
      evoTrigger: "link_cord", icon: "🔗", inBattle: false,
      desc: "Kích hoạt tiến hóa cho các loài cần Trao đổi (Kadabra, Machoke, Haunter, Scyther, Graveler...)."
    },
    rare_candy: {
      id: "rare_candy", name: "Kẹo Kinh Nghiệm Thần Kỳ", category: "training", price: 4000,
      levelUp: 1, icon: "🍬", inBattle: false,
      desc: "Tăng ngay +1 Cấp độ và kiểm tra tiến hóa cho Pokémon được chọn."
    },
    // 6 Thảo dược Đổi Tính Cách (Mints)
    mint_adamant: {
      id: "mint_adamant", name: "Thảo Dược Cương Quyết (Adamant Mint)", category: "mint", price: 3000,
      targetNature: "adamant", icon: "🌱", inBattle: false,
      desc: "Chuyển tính cách sang Cương Quyết (+10% Công Vật Lý, -10% Công Đặc Biệt)."
    },
    mint_jolly: {
      id: "mint_jolly", name: "Thảo Dược Vui Vẻ (Jolly Mint)", category: "mint", price: 3000,
      targetNature: "jolly", icon: "🌱", inBattle: false,
      desc: "Chuyển tính cách sang Vui Vẻ (+10% Tốc Độ, -10% Công Đặc Biệt)."
    },
    mint_modest: {
      id: "mint_modest", name: "Thảo Dược Khiêm Tốn (Modest Mint)", category: "mint", price: 3000,
      targetNature: "modest", icon: "🌺", inBattle: false,
      desc: "Chuyển tính cách sang Khiêm Tốn (+10% Công Đặc Biệt, -10% Công Vật Lý)."
    },
    mint_timid: {
      id: "mint_timid", name: "Thảo Dược Nhanh Nhạy (Timid Mint)", category: "mint", price: 3000,
      targetNature: "timid", icon: "🌺", inBattle: false,
      desc: "Chuyển tính cách sang Nhanh Nhạy (+10% Tốc Độ, -10% Công Vật Lý)."
    },
    mint_bold: {
      id: "mint_bold", name: "Thảo Dược Táo Bạo (Bold Mint)", category: "mint", price: 3000,
      targetNature: "bold", icon: "🍃", inBattle: false,
      desc: "Chuyển tính cách sang Táo Bạo (+10% Thủ Vật Lý, -10% Công Vật Lý)."
    },
    mint_calm: {
      id: "mint_calm", name: "Thảo Dược Điềm Tĩnh (Calm Mint)", category: "mint", price: 3000,
      targetNature: "calm", icon: "🍃", inBattle: false,
      desc: "Chuyển tính cách sang Điềm Tĩnh (+10% Thủ Đặc Biệt, -10% Công Vật Lý)."
    },
    // 6 Ấn phẩm Võ Đường EV + Trà Tẩy Tủy
    vit_hp: {
      id: "vit_hp", name: "Ấn Phẩm Sinh Lực (HP EV +40)", category: "vitamin", price: 2200,
      evStat: "hp", evDelta: 40, icon: "📕", inBattle: false,
      desc: "Rèn luyện +40 EV Sinh Lực (HP) cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    vit_atk: {
      id: "vit_atk", name: "Ấn Phẩm Cương Lực (ATK EV +40)", category: "vitamin", price: 2200,
      evStat: "atk", evDelta: 40, icon: "📙", inBattle: false,
      desc: "Rèn luyện +40 EV Công Vật Lý cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    vit_def: {
      id: "vit_def", name: "Ấn Phẩm Thiết Giáp (DEF EV +40)", category: "vitamin", price: 2200,
      evStat: "def", evDelta: 40, icon: "📒", inBattle: false,
      desc: "Rèn luyện +40 EV Thủ Vật Lý cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    vit_spa: {
      id: "vit_spa", name: "Ấn Phẩm Linh Lực (SPA EV +40)", category: "vitamin", price: 2200,
      evStat: "spa", evDelta: 40, icon: "📘", inBattle: false,
      desc: "Rèn luyện +40 EV Công Đặc Biệt cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    vit_spd: {
      id: "vit_spd", name: "Ấn Phẩm Tĩnh Tâm (SPD EV +40)", category: "vitamin", price: 2200,
      evStat: "spd", evDelta: 40, icon: "📓", inBattle: false,
      desc: "Rèn luyện +40 EV Thủ Đặc Biệt cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    vit_spe: {
      id: "vit_spe", name: "Ấn Phẩm Thần Tốc (SPE EV +40)", category: "vitamin", price: 2200,
      evStat: "spe", evDelta: 40, icon: "📗", inBattle: false,
      desc: "Rèn luyện +40 EV Tốc Độ cho Pokémon (tối đa 252/chỉ số, 510 tổng)."
    },
    ev_reset_tea: {
      id: "ev_reset_tea", name: "Trà Tẩy Tủy Võ Đường", category: "vitamin", price: 2500,
      resetEvs: true, icon: "🍵", inBattle: false,
      desc: "Đặt lại toàn bộ điểm rèn luyện (EV) về 0 để tự phân phối lại từ đầu."
    }
  };

  var EVO_STONES = {
    fire_stone: CONSUMABLES.fire_stone,
    water_stone: CONSUMABLES.water_stone,
    thunder_stone: CONSUMABLES.thunder_stone,
    leaf_stone: CONSUMABLES.leaf_stone,
    ice_stone: CONSUMABLES.ice_stone,
    moon_stone: CONSUMABLES.moon_stone,
    sun_stone: CONSUMABLES.sun_stone,
    dawn_dusk_stone: CONSUMABLES.dawn_dusk_stone
  };

  var MINTS = {
    mint_adamant: CONSUMABLES.mint_adamant,
    mint_jolly: CONSUMABLES.mint_jolly,
    mint_modest: CONSUMABLES.mint_modest,
    mint_timid: CONSUMABLES.mint_timid,
    mint_bold: CONSUMABLES.mint_bold,
    mint_calm: CONSUMABLES.mint_calm
  };

  var VITAMINS = {
    vit_hp: CONSUMABLES.vit_hp,
    vit_atk: CONSUMABLES.vit_atk,
    vit_def: CONSUMABLES.vit_def,
    vit_spa: CONSUMABLES.vit_spa,
    vit_spd: CONSUMABLES.vit_spd,
    vit_spe: CONSUMABLES.vit_spe,
    ev_reset_tea: CONSUMABLES.ev_reset_tea
  };

  var HELD_ITEMS = {
    leftovers: {
      id: "leftovers", name: "Tàn Dư Dinh Dưỡng (Leftovers)", category: "held", price: 4800,
      icon: "🍎", effectType: "end_turn_heal", ratio: 1 / 16,
      desc: "Cuối mỗi lượt hồi 1/16 HP tối đa cho Pokémon mang theo."
    },
    life_orb: {
      id: "life_orb", name: "Ngọc Sinh Mệnh (Life Orb)", category: "held", price: 5200,
      icon: "🔴", effectType: "damage_boost", mult: 1.3, recoilRatio: 0.1,
      desc: "Tăng 30% uy lực mọi đòn tấn công, đánh đổi 10% HP tối đa sau mỗi đòn trúng."
    },
    choice_scarf: {
      id: "choice_scarf", name: "Khăn Lựa Chọn (Choice Scarf)", category: "held", price: 5000,
      icon: "🧣", effectType: "choice", stat: "spe", mult: 1.5,
      desc: "Tăng 50% Tốc độ (SPE), nhưng khóa Pokémon vào chiêu đầu tiên đã dùng đến khi đổi quân."
    },
    choice_band: {
      id: "choice_band", name: "Băng Đô Lực Sĩ (Choice Band)", category: "held", price: 5000,
      icon: "🎗️", effectType: "choice", stat: "atk", mult: 1.5,
      desc: "Tăng 50% sát thương Vật lý, nhưng khóa Pokémon vào chiêu đầu tiên đến khi đổi quân."
    },
    choice_specs: {
      id: "choice_specs", name: "Kính Chuyên Dụng (Choice Specs)", category: "held", price: 5000,
      icon: "🕶️", effectType: "choice", stat: "spa", mult: 1.5,
      desc: "Tăng 50% sát thương Đặc biệt, nhưng khóa Pokémon vào chiêu đầu tiên đến khi đổi quân."
    },
    focus_sash: {
      id: "focus_sash", name: "Đai Kiên Định (Focus Sash)", category: "held", price: 4500,
      icon: "🥋", effectType: "survive_ohko",
      desc: "Khi đang đầy 100% HP, chắc chắn sống sót với 1 HP trước một đòn chí mạng (1 lần/trận)."
    },
    assault_vest: {
      id: "assault_vest", name: "Áo Giáp Xung Kích (Assault Vest)", category: "held", price: 5000,
      icon: "🦺", effectType: "spd_boost", mult: 1.5, blocksStatusMoves: true,
      desc: "Tăng 50% Thủ Đặc Biệt (SPD), không thể dùng chiêu Trạng thái."
    },
    sitrus_berry: {
      id: "sitrus_berry", name: "Quả Cam Sitrus (Sitrus Berry)", category: "held", price: 1800,
      icon: "🍊", effectType: "pinch_heal", threshold: 0.5, ratio: 0.25,
      desc: "Tự động hồi 25% HP tối đa khi HP tụt xuống dưới 50% (1 lần/trận)."
    },
    lum_berry: {
      id: "lum_berry", name: "Quả Giải Độc Lum (Lum Berry)", category: "held", price: 1800,
      icon: "🫐", effectType: "auto_cure",
      desc: "Tự động hóa giải ngay bất kỳ trạng thái bất lợi nào (1 lần/trận)."
    },
    rocky_helmet: {
      id: "rocky_helmet", name: "Mũ Đá Gai (Rocky Helmet)", category: "held", price: 4400,
      icon: "🪖", effectType: "contact_recoil", ratio: 1 / 6,
      desc: "Khi trúng đòn Vật lý, kẻ tấn công chịu phản sát thương 1/6 HP tối đa."
    },
    expert_belt: {
      id: "expert_belt", name: "Đai Đại Sư (Expert Belt)", category: "held", price: 4200,
      icon: "🥋", effectType: "super_effective_boost", mult: 1.2,
      desc: "Tăng thêm 20% sát thương cho mọi đòn Siêu Hiệu Quả (2×/4×)."
    },
    muscle_band: {
      id: "muscle_band", name: "Vòng Tay Cơ Bắp (Muscle Band)", category: "held", price: 3200,
      icon: "💪", effectType: "cat_boost", targetCategory: "physical", mult: 1.12,
      desc: "Tăng 12% uy lực các chiêu Vật lý."
    },
    wise_glasses: {
      id: "wise_glasses", name: "Kính Minh Triết (Wise Glasses)", category: "held", price: 3200,
      icon: "👓", effectType: "cat_boost", targetCategory: "special", mult: 1.12,
      desc: "Tăng 12% uy lực các chiêu Đặc biệt."
    }
  };

  // Fallback thông minh cho 64 đặc sản tỉnh spec_P01..spec_P64
  // (Ưu tiên lấy tên + primaryTypes từ PKVN_PROVINCE_BY_ID nếu đã nạp)
  var PROVINCE_FALLBACK_TYPES = [
    ["dragon", "psychic"], ["fighting", "fairy"], ["water", "steel"], ["grass", "bug"],
    ["grass", "normal"], ["rock", "water"], ["water", "flying"], ["grass", "ground"],
    ["rock", "dragon"], ["flying", "grass"], ["fairy", "psychic"], ["rock", "ice"],
    ["water", "ice"], ["grass", "water"], ["grass", "ghost"], ["grass", "dark"],
    ["rock", "fighting"], ["fire", "grass"], ["water", "dragon"], ["fighting", "dragon"],
    ["ice", "rock"], ["grass", "rock"], ["ground", "water"], ["grass", "ice"],
    ["fighting", "ground"], ["rock", "flying"], ["water", "fighting"], ["fighting", "fire"],
    ["fire", "ground"], ["rock", "dark"], ["fire", "steel"], ["psychic", "dragon"],
    ["water", "fire"], ["ghost", "fairy"], ["water", "steel"], ["fighting", "dragon"],
    ["water", "rock"], ["water", "electric"], ["fire", "ground"], ["ground", "fire"],
    ["grass", "ghost"], ["fire", "ground"], ["ground", "fighting"], ["rock", "fire"],
    ["fairy", "ice"], ["electric", "steel"], ["water", "electric"], ["steel", "normal"],
    ["grass", "bug"], ["grass", "steel"], ["psychic", "fire"], ["water", "grass"],
    ["grass", "water"], ["grass", "water"], ["ghost", "grass"], ["water", "fairy"],
    ["grass", "fairy"], ["rock", "psychic"], ["water", "dragon"], ["water", "normal"],
    ["water", "bug"], ["water", "ghost"], ["electric", "water"], ["water", "poison"]
  ];

  function getHeldItem(itemId) {
    if (!itemId) return null;
    if (HELD_ITEMS[itemId]) return HELD_ITEMS[itemId];
    if (typeof itemId === "string" && itemId.indexOf("spec_P") === 0) {
      var provId = itemId.slice(5); // "P01".."P64"
      var num = parseInt(provId.slice(1), 10);
      var prov = global.PKVN_PROVINCE_BY_ID && global.PKVN_PROVINCE_BY_ID[provId];
      var boostTypes = (prov && prov.primaryTypes && prov.primaryTypes.length)
        ? prov.primaryTypes.slice(0, 4)
        : (PROVINCE_FALLBACK_TYPES[(num - 1) % PROVINCE_FALLBACK_TYPES.length] || ["normal"]);
      var specName = (prov && prov.specialtyItem && prov.specialtyItem.name)
        ? prov.specialtyItem.name
        : ("Đặc Sản Tỉnh " + provId);
      var specDesc = (prov && prov.specialtyItem && prov.specialtyItem.effectDesc)
        ? prov.specialtyItem.effectDesc
        : ("Tăng 12% sát thương các chiêu thuộc hệ đặc trưng của tỉnh " + provId + ".");
      return {
        id: itemId,
        name: specName,
        category: "held",
        isSpecialty: true,
        provinceId: provId,
        price: 3500,
        icon: "🏺",
        effectType: "type_boost",
        boostTypes: boostTypes,
        mult: 1.12,
        speedMult: (provId === "P02") ? 1.08 : 1.0,
        desc: specDesc
      };
    }
    return null;
  }

  function getCuisineItem(itemId) {
    if (!itemId || typeof itemId !== "string" || itemId.indexOf("cuisine_P") !== 0) return null;
    var provId = itemId.slice(8); // "P01".."P64"
    var prov = global.PKVN_PROVINCE_BY_ID && global.PKVN_PROVINCE_BY_ID[provId];
    var provName = prov && prov.name ? prov.name : ("Tỉnh " + provId);
    var cuisineName = (prov && (prov.cuisineName || prov.cuisine || (prov.specialtyCuisine && prov.specialtyCuisine.name)))
      ? (prov.cuisineName || prov.cuisine || prov.specialtyCuisine.name)
      : ("Ẩm Thực Đặc Sản " + provName);
    var cuisineDesc = (prov && prov.specialtyCuisine && prov.specialtyCuisine.desc)
      ? prov.specialtyCuisine.desc
      : ("Món ngon đặc sản " + provName + ": hồi 50% HP, hồi đầy PP mọi chiêu và tăng +35 điểm Thân Thiết.");
    return {
      id: itemId,
      name: cuisineName,
      category: "cuisine",
      isCuisine: true,
      provinceId: provId,
      price: (prov && prov.specialtyCuisine && prov.specialtyCuisine.price) || 1800,
      icon: "🍜",
      inBattle: false,
      healRatio: 0.5,
      restorePp: true,
      friendshipGain: 35,
      desc: cuisineDesc
    };
  }

  // Bảng 36 Bí Kíp Võ Học (TM01..TM36 — 18 hệ × 2 chiêu)
  var RAW_TMS = [
    ["tm_01", 1,  "swords_dance",    "Bí Kíp TM01: Kiếm Vũ",               3200],
    ["tm_02", 2,  "protect",         "Bí Kíp TM02: Bảo Hộ",               2800],
    ["tm_03", 3,  "flamethrower",    "Bí Kíp TM03: Phun Lửa",             3600],
    ["tm_04", 4,  "flare_blitz",     "Bí Kíp TM04: Hỏa Bộc Xung Kích",    4400],
    ["tm_05", 5,  "surf",            "Bí Kíp TM05: Đại Hải Triều",        3600],
    ["tm_06", 6,  "hydro_pump",      "Bí Kíp TM06: Thủy Pháo",            4400],
    ["tm_07", 7,  "energy_ball",     "Bí Kíp TM07: Quả Cầu Thảo Mộc",     3500],
    ["tm_08", 8,  "leaf_blade",      "Bí Kíp TM08: Lưỡi Kiếm Lá",         3500],
    ["tm_09", 9,  "thunderbolt",     "Bí Kíp TM09: Mười Vạn Vôn",         3600],
    ["tm_10", 10, "volt_switch",     "Bí Kíp TM10: Điện Chuyển Tốc",      3400],
    ["tm_11", 11, "ice_beam",        "Bí Kíp TM11: Tia Băng",             3600],
    ["tm_12", 12, "aurora_veil",     "Bí Kíp TM12: Màn Cực Quang",        3200],
    ["tm_13", 13, "close_combat",    "Bí Kíp TM13: Cận Chiến Bộc Phá",    4400],
    ["tm_14", 14, "aura_sphere",     "Bí Kíp TM14: Cầu Khí Công",         3500],
    ["tm_15", 15, "toxic",           "Bí Kíp TM15: Độc Kịch",             3000],
    ["tm_16", 16, "sludge_bomb",     "Bí Kíp TM16: Bom Bùn Độc",          3600],
    ["tm_17", 17, "earthquake",      "Bí Kíp TM17: Động Đất",             4200],
    ["tm_18", 18, "earth_power",     "Bí Kíp TM18: Địa Lực Phun Trào",    3800],
    ["tm_19", 19, "air_slash",       "Bí Kíp TM19: Phong Nhận Trảm",      3400],
    ["tm_20", 20, "brave_bird",      "Bí Kíp TM20: Thần Điểu Liều Mạng",  4400],
    ["tm_21", 21, "psychic",         "Bí Kíp TM21: Siêu Niệm Lực",        3600],
    ["tm_22", 22, "calm_mind",       "Bí Kíp TM22: Bình Tâm Tĩnh Khí",    3200],
    ["tm_23", 23, "u_turn",          "Bí Kíp TM23: Đột Kích Hồi Mã",      3400],
    ["tm_24", 24, "bug_buzz",        "Bí Kíp TM24: Tiếng Rền Côn Trùng",  3500],
    ["tm_25", 25, "stealth_rock",    "Bí Kíp TM25: Đá Lén Bẫy Sân",       3200],
    ["tm_26", 26, "stone_edge",      "Bí Kíp TM26: Thạch Nhận Trảm",      4000],
    ["tm_27", 27, "shadow_ball",     "Bí Kíp TM27: Ám Ảnh Cầu",           3600],
    ["tm_28", 28, "shadow_claw",     "Bí Kíp TM28: Trảo Bóng Ma",         3200],
    ["tm_29", 29, "dragon_dance",    "Bí Kíp TM29: Vũ Điệu Rồng",         4200],
    ["tm_30", 30, "dragon_pulse",    "Bí Kíp TM30: Long Chi Ba Động",     3800],
    ["tm_31", 31, "knock_off",       "Bí Kíp TM31: Đánh Bật Vật Phẩm",    3800],
    ["tm_32", 32, "dark_pulse",      "Bí Kíp TM32: Hắc Ám Ba Động",       3600],
    ["tm_33", 33, "iron_head",       "Bí Kíp TM33: Thiết Đầu Công",       3500],
    ["tm_34", 34, "flash_cannon",    "Bí Kíp TM34: Quang Pháo Kim Loại",  3600],
    ["tm_35", 35, "moonblast",       "Bí Kíp TM35: Trăng Khuyết",         4000],
    ["tm_36", 36, "dazzling_gleam",  "Bí Kíp TM36: Ánh Sáng Rực Rỡ",      3500]
  ];

  var TMS = {};
  for (var tmI = 0; tmI < RAW_TMS.length; tmI++) {
    var rtm = RAW_TMS[tmI];
    TMS[rtm[0]] = {
      id: rtm[0],
      number: rtm[1],
      moveId: rtm[2],
      name: rtm[3],
      category: "tm",
      price: rtm[4],
      icon: "📜",
      inBattle: false,
      type: "normal", // sẽ đồng bộ ngay sau khi MOVES được khởi tạo
      desc: "Truyền thụ trực tiếp bí kíp võ học cho Pokémon tương thích."
    };
  }

  function getTMInfo(tmId) {
    if (!tmId) return null;
    var key = String(tmId).toLowerCase();
    return TMS[key] || null;
  }

  // Bảng tương thích mở rộng cho 36 Bí Kíp (ngoài hệ chính còn bao gồm coverage hợp lý)
  var TM_COMPAT_TYPES = {
    swords_dance:   ["normal", "fighting", "steel", "bug", "dark", "grass", "dragon", "ground", "rock", "ghost", "fire", "ice", "flying"],
    protect:        TYPES_ORDER,
    flamethrower:   ["fire", "dragon", "rock", "ground", "dark", "psychic", "ghost", "steel", "normal"],
    flare_blitz:    ["fire", "fighting", "dragon", "dark", "normal"],
    surf:           ["water", "ice", "dragon", "normal", "ground", "rock", "psychic", "fairy"],
    hydro_pump:     ["water", "ice", "dragon", "electric"],
    energy_ball:    ["grass", "bug", "fairy", "psychic", "ghost", "poison", "normal"],
    leaf_blade:     ["grass", "bug", "fighting", "steel", "dark"],
    thunderbolt:    ["electric", "steel", "psychic", "fairy", "ghost", "normal", "dragon", "flying"],
    volt_switch:    ["electric", "steel", "bug", "flying"],
    ice_beam:       ["ice", "water", "dragon", "psychic", "fairy", "normal", "ghost", "dark"],
    aurora_veil:    ["ice", "fairy", "psychic", "water"],
    close_combat:   ["fighting", "steel", "rock", "dark", "fire", "ground", "normal"],
    aura_sphere:    ["fighting", "psychic", "dragon", "steel", "fairy", "ghost"],
    toxic:          TYPES_ORDER,
    sludge_bomb:    ["poison", "grass", "bug", "ground", "ghost", "dark"],
    earthquake:     ["ground", "rock", "steel", "fighting", "dragon", "fire", "normal", "water"],
    earth_power:    ["ground", "rock", "steel", "fire", "grass", "dragon"],
    air_slash:      ["flying", "dragon", "bug", "fairy", "psychic", "grass"],
    brave_bird:     ["flying", "fighting", "fire", "normal"],
    psychic:        ["psychic", "fairy", "ghost", "dark", "poison", "electric", "grass"],
    calm_mind:      ["psychic", "fairy", "ghost", "water", "fire", "electric", "grass", "ice", "dragon"],
    u_turn:         ["bug", "flying", "dark", "electric", "fighting", "normal", "grass", "water"],
    bug_buzz:       ["bug", "grass", "flying", "poison"],
    stealth_rock:   ["rock", "ground", "steel", "fighting", "normal", "dragon"],
    stone_edge:     ["rock", "ground", "fighting", "steel", "dragon", "fire"],
    shadow_ball:    ["ghost", "psychic", "dark", "fairy", "poison", "normal"],
    shadow_claw:    ["ghost", "dark", "fighting", "dragon", "normal", "steel"],
    dragon_dance:   ["dragon", "water", "fire", "rock", "dark", "flying"],
    dragon_pulse:   ["dragon", "water", "fire", "electric", "psychic"],
    knock_off:      ["dark", "fighting", "bug", "ghost", "normal", "grass", "psychic", "flying"],
    dark_pulse:     ["dark", "ghost", "psychic", "poison", "dragon"],
    iron_head:      ["steel", "rock", "ground", "fighting", "dragon", "normal"],
    flash_cannon:   ["steel", "electric", "rock", "psychic", "water"],
    moonblast:      ["fairy", "psychic", "ghost", "grass", "dark"],
    dazzling_gleam: ["fairy", "psychic", "electric", "grass", "ghost", "normal"]
  };

  function canPokemonLearnTM(mon, tmId) {
    if (!mon) return false;
    var tm = getTMInfo(tmId);
    if (!tm) return false;
    var mv = MOVES[tm.moveId];
    if (!mv) return false;
    if (Array.isArray(mon.moves)) {
      for (var i = 0; i < mon.moves.length; i++) {
        if (mon.moves[i] && mon.moves[i].id === tm.moveId) return false;
      }
    }
    var mTypes = Array.isArray(mon.types) && mon.types.length ? mon.types : ["normal"];
    for (var j = 0; j < mTypes.length; j++) {
      if (mTypes[j] === mv.type) return true;
    }
    var compat = TM_COMPAT_TYPES[tm.moveId];
    if (compat) {
      for (var k = 0; k < mTypes.length; k++) {
        if (compat.indexOf(mTypes[k]) >= 0) return true;
      }
      return false;
    }
    return true;
  }

  function getTMCompatibilityDetail(mon, tmId) {
    if (!mon) return { canLearn: false, reason: "Không tìm thấy Pokémon." };
    var tm = getTMInfo(tmId);
    if (!tm) return { canLearn: false, reason: "Không tìm thấy Bí Kíp TM này." };
    if (Array.isArray(mon.moves)) {
      for (var i = 0; i < mon.moves.length; i++) {
        if (mon.moves[i] && mon.moves[i].id === tm.moveId) {
          return { canLearn: false, alreadyKnown: true, reason: (mon.nickname || mon.name || "Pokémon") + " đã thuộc chiêu này rồi!" };
        }
      }
    }
    var ok = canPokemonLearnTM(mon, tmId);
    return {
      canLearn: ok,
      alreadyKnown: false,
      reason: ok ? "Tương thích hoàn hảo!" : ((mon.nickname || mon.name || "Pokémon") + " không phù hợp hệ chất với " + tm.name + ".")
    };
  }

  function getItemInfo(itemId) {
    if (!itemId) return null;
    return POKEBALLS[itemId]
      || CONSUMABLES[itemId]
      || TMS[itemId]
      || MINTS[itemId]
      || VITAMINS[itemId]
      || EVO_STONES[itemId]
      || getCuisineItem(itemId)
      || getHeldItem(itemId)
      || null;
  }

  // --------------------------------------------------------------------------
  // 5. KHO 180 CHIÊU THỨC PHỦ KÍN 18 HỆ (10 CHIÊU / HỆ)
  // --------------------------------------------------------------------------
  // Compact builder giúp dữ liệu rõ ràng, đồng nhất và dễ kiểm soát
  var RAW_MOVES = [
    // === 1. NORMAL (THƯỜNG) — 18 chiêu ===
    ["tackle", "Húc Mạnh (Tackle)", "normal", "physical", 40, 100, 35, 0, 1, null, "Lao toàn thân húc thẳng vào mục tiêu."],
    ["quick_attack", "Tốc Kích (Quick Attack)", "normal", "physical", 40, 100, 30, 1, 8, null, "Ra đòn chớp nhoáng luôn đánh trước mục tiêu."],
    ["swift", "Mưa Sao Băng (Swift)", "normal", "special", 60, 100, 20, 0, 14, null, "Phóng chùm sao vàng đánh trúng tuyệt đối."],
    ["body_slam", "Đè Nát (Body Slam)", "normal", "physical", 85, 100, 15, 0, 26, { type: "status", status: "paralyze", chance: 0.30 }, "Đè toàn thân xuống đối thủ; 30% gây Tê Liệt."],
    ["hyper_voice", "Siêu Âm Gầm Thét (Hyper Voice)", "normal", "special", 90, 100, 10, 0, 34, { sound: true }, "Phát sóng âm rung chuyển sàn đấu."],
    ["double_edge", "Xung Kích Liều Mạng (Double-Edge)", "normal", "physical", 120, 100, 15, 0, 48, { type: "recoil", ratio: 0.25 }, "Đòn húc cực mạnh, người dùng chịu 25% phản lực."],
    ["boomburst", "Bộc Phá Thanh Âm (Boomburst)", "normal", "special", 130, 95, 10, 0, 56, { sound: true }, "Sóng âm hủy diệt công phá mọi lớp phòng thủ."],
    ["extreme_speed", "Thần Tốc Kích (Extreme Speed)", "normal", "physical", 80, 100, 5, 2, 44, null, "Đòn đánh thần tốc ưu tiên cấp +2, gần như luôn đi trước."],
    ["swords_dance", "Kiếm Vũ (Swords Dance)", "normal", "status", 0, 100, 20, 0, 24, { type: "self_stat", stats: { atk: 2 } }, "Điệu múa chiến ý tăng mạnh Công Vật Lý +2 bậc."],
    ["recover", "Tự Hồi Phục (Recover)", "normal", "status", 0, 100, 10, 0, 30, { type: "heal", ratio: 0.50 }, "Tái tạo tế bào hồi ngay 50% HP tối đa."],
    ["protect", "Bảo Hộ (Protect)", "normal", "status", 0, 100, 10, 4, 16, { type: "protect" }, "Tạo kết giới bảo vệ hoàn toàn bản thân trong lượt này (ưu tiên +4)."],
    ["rapid_spin", "Xoáy Phá Bẫy (Rapid Spin)", "normal", "physical", 50, 100, 40, 0, 14, { type: "clear_hazards", clearHazards: true, selfStats: { spe: 1 } }, "Xoay tròn quét sạch toàn bộ bẫy trên sân nhà và tăng +1 Tốc độ."],
    ["facade", "Phản Kháng Cương Cường (Facade)", "normal", "physical", 70, 100, 20, 0, 24, { type: "double_if_self_status" }, "Uy lực tăng gấp đôi lên 140 nếu bản thân đang dính trạng thái bất lợi!"],
    ["fake_out", "Đánh Lạc Hướng (Fake Out)", "normal", "physical", 40, 100, 10, 3, 12, { type: "flinch", chance: 1.0, firstTurnOnly: true }, "Ra đòn bất ngờ ở lượt đầu vào sân (+3 ưu tiên), chắc chắn khiến địch chùn bước."],
    ["hyper_beam", "Hủy Diệt Quang Tuyến (Hyper Beam)", "normal", "special", 140, 90, 5, 0, 58, { type: "self_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Bắn tia sáng hủy diệt uy lực 140."],
    ["belly_drum", "Trống Bụng Bộc Lực (Belly Drum)", "normal", "status", 0, 100, 10, 0, 44, { type: "belly_drum" }, "Hy sinh 50% HP tối đa để đẩy Công Vật Lý lên mức tối đa (+6 bậc)!"],
    ["slash", "Chém Xé (Slash)", "normal", "physical", 70, 100, 20, 0, 20, { type: "high_crit", slice: true }, "Chém vuốt sắc bén với tỷ lệ chí mạng cao."],
    ["return_strike", "Tri Ân Xung Kích (Return)", "normal", "physical", 102, 100, 20, 0, 36, null, "Đòn húc dốc hết lòng tin gắn kết với Huấn luyện viên."],

    // === 2. FIRE (LỬA) — 17 chiêu ===
    ["ember", "Tàn Lửa (Ember)", "fire", "special", 40, 100, 25, 0, 1, { type: "status", status: "burn", chance: 0.10 }, "Bắn tia lửa nhỏ; 10% gây Bỏng."],
    ["flame_charge", "Xung Phong Hỏa Diễm (Flame Charge)", "fire", "physical", 50, 100, 20, 0, 12, { type: "self_stat_hit", stats: { spe: 1 }, chance: 1.0 }, "Bao bọc lửa lao tới và tăng Tốc độ +1 bậc."],
    ["fire_fang", "Nanh Lửa (Fire Fang)", "fire", "physical", 65, 95, 15, 0, 20, { type: "status", status: "burn", chance: 0.15, bite: true }, "Cắn bằng răng rực lửa; 15% gây Bỏng."],
    ["flamethrower", "Phun Lửa (Flamethrower)", "fire", "special", 90, 100, 15, 0, 32, { type: "status", status: "burn", chance: 0.10 }, "Phun luồng lửa dữ dội thiêu đốt; 10% gây Bỏng."],
    ["fire_punch", "Thiết Quyền Lửa (Fire Punch)", "fire", "physical", 75, 100, 15, 0, 26, { type: "status", status: "burn", chance: 0.10, punch: true }, "Cú đấm rực cháy có khả năng gây Bỏng."],
    ["flare_blitz", "Hỏa Bộc Xung Kích (Flare Blitz)", "fire", "physical", 120, 100, 15, 0, 50, { type: "recoil", ratio: 0.25, status: "burn", chance: 0.10 }, "Hóa thành cầu lửa lao vào đối thủ, chịu phản lực nhẹ."],
    ["fire_blast", "Đại Tự Hỏa (Fire Blast)", "fire", "special", 110, 85, 5, 0, 48, { type: "status", status: "burn", chance: 0.15 }, "Ngọn lửa hình chữ Đại bùng nổ dữ dội; 15% gây Bỏng."],
    ["overheat", "Quá Nhiệt Bộc Phát (Overheat)", "fire", "special", 130, 90, 5, 0, 58, { type: "self_stat_hit", stats: { spa: -2 }, chance: 1.0 }, "Xả toàn bộ nhiệt năng đốt cháy mục tiêu rồi giảm SpA -2 bậc."],
    ["sacred_fire", "Thánh Hỏa (Sacred Fire)", "fire", "physical", 100, 95, 5, 0, 54, { type: "status", status: "burn", chance: 0.50 }, "Ngọn lửa thần bí; 50% khiến đối thủ bị Bỏng."],
    ["will_o_wisp", "Ma Trơi (Will-O-Wisp)", "fire", "status", 0, 85, 15, 0, 22, { type: "status", status: "burn", chance: 1.0 }, "Phóng ngọn lửa xanh lam gây Bỏng, giảm nửa sức đánh Vật lý của đối thủ."],
    ["sunny_day", "Ngày Nắng Chói Chang (Sunny Day)", "fire", "status", 0, 100, 5, 0, 18, { type: "weather", weather: "sun", turns: 5 }, "Gọi Nắng gắt trong 5 lượt, tăng 50% sức mạnh hệ Lửa và giảm nửa hệ Nước."],
    ["heat_wave", "Sóng Nhiệt Bức Bối (Heat Wave)", "fire", "special", 95, 90, 10, 0, 38, { type: "status", status: "burn", chance: 0.10 }, "Thổi luồng gió nóng rực thiêu đốt mục tiêu."],
    ["lava_plume", "Nham Thạch Phun Trào (Lava Plume)", "fire", "special", 80, 100, 15, 0, 30, { type: "status", status: "burn", chance: 0.30 }, "Phun dòng dung nham rực đỏ; 30% gây Bỏng."],
    ["blaze_kick", "Hỏa Cước Bộc Phát (Blaze Kick)", "fire", "physical", 85, 90, 10, 0, 34, { type: "high_crit", status: "burn", chance: 0.10 }, "Cú đá xoáy rực lửa tỷ lệ chí mạng cao."],
    ["mystical_fire", "Hỏa Cầu Huyền Bí (Mystical Fire)", "fire", "special", 75, 100, 10, 0, 28, { type: "target_stat_hit", stats: { spa: -1 }, chance: 1.0, ball: true }, "Phóng ngọn lửa ma thuật chắc chắn giảm -1 bậc Công Đặc Biệt địch."],
    ["bitter_blade", "Kiếm Hỏa Oán Hồn (Bitter Blade)", "fire", "physical", 90, 100, 10, 0, 42, { type: "drain", ratio: 0.50, slice: true }, "Chém bằng thanh kiếm rực lửa hút lại 50% sát thương thành HP."],
    ["armor_cannon", "Đại Pháo Hỏa Giáp (Armor Cannon)", "fire", "special", 120, 100, 5, 0, 52, { type: "self_stat_hit", stats: { def: -1, spd: -1 }, chance: 1.0 }, "Phóng hỏa cầu cực đại từ giáp vai, giảm -1 Def và SpD bản thân."],

    // === 3. WATER (NƯỚC) — 17 chiêu ===
    ["water_gun", "Súng Nước (Water Gun)", "water", "special", 40, 100, 25, 0, 1, null, "Phun tia nước áp suất cao vào mục tiêu."],
    ["aqua_jet", "Thủy Lưu Đột Kích (Aqua Jet)", "water", "physical", 40, 100, 20, 1, 10, null, "Lao đi như tên bắn trên sóng nước, ưu tiên đánh trước +1."],
    ["water_pulse", "Sóng Xung Thủy (Water Pulse)", "water", "special", 60, 100, 20, 0, 18, { pulse: true }, "Phát vòng sóng nước chấn động mạnh."],
    ["scald", "Nước Sôi Bỏng Rát (Scald)", "water", "special", 80, 100, 15, 0, 28, { type: "status", status: "burn", chance: 0.30 }, "Phun dòng nước sôi sùng sục; 30% gây Bỏng."],
    ["liquidation", "Thủy Kiếm Trảm (Liquidation)", "water", "physical", 85, 100, 10, 0, 32, { type: "target_stat_hit", stats: { def: -1 }, chance: 0.20, slice: true }, "Chém bằng dòng nước nén cực áp; 20% giảm Thủ Vật lý."],
    ["surf", "Đại Hải Triều (Surf)", "water", "special", 90, 100, 15, 0, 36, null, "Triệu hồi cơn sóng thần cuốn phăng đối thủ."],
    ["wave_crash", "Hải Lãng Bộc Kích (Wave Crash)", "water", "physical", 120, 100, 10, 0, 50, { type: "recoil", ratio: 0.25 }, "Đâm xuyên qua sóng dữ với uy lực kinh hồn."],
    ["hydro_pump", "Thủy Pháo Cực Đại (Hydro Pump)", "water", "special", 110, 85, 5, 0, 48, null, "Bắn cột nước khổng lồ áp lực cực cao."],
    ["jet_punch", "Thủy Quyền Tốc Biến (Jet Punch)", "water", "physical", 60, 100, 15, 1, 38, { punch: true }, "Cú đấm phun phản lực nước ưu tiên đánh trước +1."],
    ["shell_smash", "Phá Vỏ Bộc Phát (Shell Smash)", "water", "status", 0, 100, 15, 0, 36, { type: "self_stat", stats: { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 } }, "Đập vỡ lớp vỏ để tăng bùng nổ Công/SpA/Tốc +2 bậc."],
    ["rain_dance", "Vũ Điệu Cầu Mưa (Rain Dance)", "water", "status", 0, 100, 5, 0, 18, { type: "weather", weather: "rain", turns: 5 }, "Gọi Mưa lớn trong 5 lượt, tăng 50% sát thương hệ Nước và giảm nửa hệ Lửa."],
    ["flip_turn", "Lộn Sóng Đổi Quân (Flip Turn)", "water", "physical", 60, 100, 20, 0, 24, { type: "pivot" }, "Lao lên đánh trúng rồi lộn vòng trên sóng rút về đổi đồng đội."],
    ["waterfall", "Thác Đổ Cuồng Bạo (Waterfall)", "water", "physical", 80, 100, 15, 0, 30, { type: "flinch", chance: 0.20 }, "Lao ngược dòng thác tấn công; 20% làm đối thủ chùn bước."],
    ["aqua_tail", "Thủy Vĩ Hoành Kích (Aqua Tail)", "water", "physical", 90, 90, 10, 0, 36, null, "Vung chiếc đuôi cuộn sóng dữ giáng xuống đối thủ."],
    ["muddy_water", "Nước Đục Phù Sa (Muddy Water)", "water", "special", 90, 85, 10, 0, 38, { type: "target_stat_hit", stats: { atk: -1 }, chance: 0.25 }, "Phóng luồng nước bùn xoáy mạnh lên mục tiêu."],
    ["water_shuriken", "Thủy Phi Tiêu (Water Shuriken)", "water", "special", 55, 100, 20, 1, 26, { multiHit: true }, "Phóng phi tiêu nước liên hoàn với độ ưu tiên +1."],
    ["origin_pulse", "Sóng Nguyên Thủy (Origin Pulse)", "water", "special", 110, 85, 10, 0, 54, { pulse: true }, "Bắn chùm sóng xanh lam kết tinh từ đại dương nguyên thủy."],

    // === 4. GRASS (CỎ) — 17 chiêu ===
    ["vine_whip", "Roi Dây Leo (Vine Whip)", "grass", "physical", 45, 100, 25, 0, 1, null, "Quất mạnh đối thủ bằng dây leo sắc bén."],
    ["mega_drain", "Hút Tinh Lực (Mega Drain)", "grass", "special", 50, 100, 15, 0, 12, { type: "drain", ratio: 0.50 }, "Hút năng lượng đối thủ hồi 50% lượng sát thương gây ra."],
    ["razor_leaf", "Lá Dao Bay (Razor Leaf)", "grass", "physical", 55, 95, 25, 0, 16, { type: "high_crit", slice: true }, "Phóng phi tiêu lá sắc lẹm, tỷ lệ chí mạng cao."],
    ["giga_drain", "Siêu Hấp Thụ (Giga Drain)", "grass", "special", 75, 100, 10, 0, 28, { type: "drain", ratio: 0.50 }, "Rút cạn sinh lực đối phương, hồi 50% sát thương thành HP."],
    ["leaf_blade", "Lưỡi Kiếm Lá (Leaf Blade)", "grass", "physical", 90, 100, 15, 0, 34, { type: "high_crit", slice: true }, "Chém bằng thanh kiếm lá sắc như thép, dễ chí mạng."],
    ["energy_ball", "Quả Cầu Thảo Mộc (Energy Ball)", "grass", "special", 90, 100, 10, 0, 34, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10, ball: true }, "Bắn cầu năng lượng thiên nhiên; 10% giảm SpD đối thủ."],
    ["wood_hammer", "Mộc Chùy Hủy Diệt (Wood Hammer)", "grass", "physical", 120, 100, 15, 0, 50, { type: "recoil", ratio: 0.25 }, "Đập thân cây cứng như sắt vào mục tiêu, chịu phản lực."],
    ["leaf_storm", "Bão Lá Cuồng Phong (Leaf Storm)", "grass", "special", 130, 90, 5, 0, 54, { type: "self_stat_hit", stats: { spa: -2 }, chance: 1.0 }, "Triệu hồi cơn bão lá dữ dội rồi giảm SpA -2 bậc."],
    ["spore", "Bào Tử Mê Ngủ (Spore)", "grass", "status", 0, 95, 15, 0, 30, { type: "status", status: "sleep", chance: 1.0, powder: true }, "Rải bào tử thần bí khiến đối thủ chìm vào giấc ngủ sâu."],
    ["synthesis", "Quang Hợp Hồi Sinh (Synthesis)", "grass", "status", 0, 100, 5, 0, 26, { type: "heal", ratio: 0.50, weatherScaled: true }, "Hấp thu ánh nắng thiên nhiên hồi 50% HP tối đa (66% khi trời Nắng)."],
    ["grassy_terrain", "Địa Hình Thảo Nguyên (Grassy Terrain)", "grass", "status", 0, 100, 10, 0, 20, { type: "terrain", terrain: "grassy", turns: 5 }, "Trải thảm cỏ 5 lượt: tăng 30% chiêu Cỏ và hồi 1/16 HP mỗi lượt."],
    ["leech_seed", "Hạt Giống Ký Sinh (Leech Seed)", "grass", "status", 0, 90, 10, 0, 18, { type: "leech_seed" }, "Gieo hạt hút 1/8 HP của mục tiêu mỗi lượt để hồi cho phe mình."],
    ["seed_bomb", "Bom Hạt Giống (Seed Bomb)", "grass", "physical", 80, 100, 15, 0, 30, { ball: true }, "Phóng hạt cứng phát nổ mạnh giáng xuống đầu đối thủ."],
    ["power_whip", "Roi Thảo Mộc Cực Đại (Power Whip)", "grass", "physical", 120, 85, 10, 0, 48, null, "Quất dây leo khổng lồ với lực phá hủy kinh hoàng."],
    ["solar_beam", "Thái Dương Quang (Solar Beam)", "grass", "special", 120, 100, 10, 0, 46, null, "Hội tụ ánh nắng bắn chùm tia năng lượng cực mạnh."],
    ["trailblaze", "Mở Đường Thảo Nguyên (Trailblaze)", "grass", "physical", 50, 100, 20, 0, 14, { type: "self_stat_hit", stats: { spe: 1 }, chance: 1.0 }, "Phóng qua bụi rậm tấn công và chắc chắn tăng +1 Tốc độ."],
    ["flower_trick", "Ảo Thuật Hoa Tiên (Flower Trick)", "grass", "physical", 70, 100, 10, 0, 44, { type: "always_crit" }, "Đóa hoa biến ảo không bao giờ trượt và LUÔN gây đòn chí mạng!"],

    // === 5. ELECTRIC (ĐIỆN) — 16 chiêu ===
    ["thunder_shock", "Tia Chớp Nhỏ (Thunder Shock)", "electric", "special", 40, 100, 30, 0, 1, { type: "status", status: "paralyze", chance: 0.10 }, "Phóng xung điện nhẹ; 10% gây Tê Liệt."],
    ["spark", "Tia Lửa Điện (Spark)", "electric", "physical", 65, 100, 20, 0, 16, { type: "status", status: "paralyze", chance: 0.30 }, "Lao vào giật điện đối thủ; 30% gây Tê Liệt."],
    ["volt_switch", "Điện Chuyển Tốc (Volt Switch)", "electric", "special", 70, 100, 20, 0, 24, { type: "pivot" }, "Phóng xung điện tấn công rồi lập tức rút về đổi đồng đội."],
    ["thunder_punch", "Lôi Quyền (Thunder Punch)", "electric", "physical", 75, 100, 15, 0, 26, { type: "status", status: "paralyze", chance: 0.10, punch: true }, "Cú đấm tích tụ sấm sét; 10% gây Tê Liệt."],
    ["discharge", "Xả Điện Lan Tỏa (Discharge)", "electric", "special", 80, 100, 15, 0, 30, { type: "status", status: "paralyze", chance: 0.30 }, "Phóng luồng điện áp cao; 30% gây Tê Liệt."],
    ["thunderbolt", "Thập Vạn Vôn (Thunderbolt)", "electric", "special", 90, 100, 15, 0, 34, { type: "status", status: "paralyze", chance: 0.10 }, "Đòn sét kinh điển uy lực 90 chuẩn xác tuyệt đối."],
    ["wild_charge", "Cuồng Lôi Xung Kích (Wild Charge)", "electric", "physical", 95, 100, 15, 0, 42, { type: "recoil", ratio: 0.20 }, "Bọc sấm sét toàn thân húc mạnh đối thủ."],
    ["volt_tackle", "Thần Lôi Bộc Kích (Volt Tackle)", "electric", "physical", 120, 100, 15, 0, 54, { type: "recoil", ratio: 0.25, status: "paralyze", chance: 0.10 }, "Tuyệt kỹ sấm sét tối thượng, tốc độ như điện xẹt."],
    ["thunder", "Thiên Lôi Giáng Thế (Thunder)", "electric", "special", 110, 80, 10, 0, 50, { type: "status", status: "paralyze", chance: 0.30, alwaysHitInRain: true }, "Gọi thiên lôi giáng thẳng xuống mục tiêu (100% trúng khi trời Mưa)."],
    ["thunder_wave", "Sóng Điện Tê Liệt (Thunder Wave)", "electric", "status", 0, 90, 20, 0, 18, { type: "status", status: "paralyze", chance: 1.0 }, "Phóng luồng điện làm tê liệt ngay lập tức, giảm nửa tốc độ địch."],
    ["electric_terrain", "Địa Hình Điện Từ (Electric Terrain)", "electric", "status", 0, 100, 10, 0, 22, { type: "terrain", terrain: "electric", turns: 5 }, "Trải Địa Hình Điện 5 lượt: tăng 30% chiêu Điện và chống trạng thái Ngủ."],
    ["nuzzle", "Cọ Xát Tích Điện (Nuzzle)", "electric", "physical", 25, 100, 20, 0, 10, { type: "status", status: "paralyze", chance: 1.0 }, "Áp sát cọ má tích điện, chắc chắn 100% gây Tê Liệt."],
    ["thunder_fang", "Nanh Sấm Sét (Thunder Fang)", "electric", "physical", 65, 95, 15, 0, 20, { type: "status", status: "paralyze", chance: 0.15, bite: true }, "Cắn bằng răng tích điện; 15% gây Tê Liệt."],
    ["rising_voltage", "Điện Áp Tăng Vọt (Rising Voltage)", "electric", "special", 70, 100, 20, 0, 36, { type: "terrain_boost", terrain: "electric", mult: 2.0 }, "Sức mạnh nhân đôi lên 140 khi đối thủ đứng trên Địa Hình Điện!"],
    ["parabolic_charge", "Sạc Điện Hấp Thụ (Parabolic Charge)", "electric", "special", 65, 100, 20, 0, 28, { type: "drain", ratio: 0.50 }, "Phóng vòng điện hút 50% sát thương gây ra thành HP."],
    ["electro_drift", "Xung Kích Lượng Tử (Electro Drift)", "electric", "special", 100, 100, 5, 0, 54, { type: "super_effective_boost", mult: 1.33 }, "Tăng thêm 33% sát thương nếu chiêu thức đánh Siêu Hiệu Quả!"],

    // === 6. ICE (BĂNG) — 16 chiêu ===
    ["powder_snow", "Tuyết Bụi (Powder Snow)", "ice", "special", 40, 100, 25, 0, 1, { type: "status", status: "freeze", chance: 0.10 }, "Thổi luồng tuyết lạnh giá; 10% Đóng Băng."],
    ["ice_shard", "Mảnh Băng Ưu Tiên (Ice Shard)", "ice", "physical", 40, 100, 30, 1, 12, null, "Phóng mảnh băng sắc như dao, ưu tiên đánh trước +1."],
    ["icy_wind", "Gió Băng Giá (Icy Wind)", "ice", "special", 55, 95, 15, 0, 18, { type: "target_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Thổi gió buốt chắc chắn giảm Tốc độ đối thủ -1 bậc."],
    ["ice_punch", "Băng Quyền (Ice Punch)", "ice", "physical", 75, 100, 15, 0, 26, { type: "status", status: "freeze", chance: 0.10, punch: true }, "Cú đấm lạnh thấu xương; 10% gây Đóng Băng."],
    ["freeze_dry", "Đông Khô Cực Hàn (Freeze-Dry)", "ice", "special", 75, 100, 20, 0, 30, { type: "status", status: "freeze", chance: 0.10, superVsWater: true }, "Làm lạnh siêu tốc — Siêu hiệu quả 2× ngay cả lên hệ Nước!"],
    ["icicle_crash", "Băng Trụ Giáng Hạ (Icicle Crash)", "ice", "physical", 85, 90, 10, 0, 36, { type: "flinch", chance: 0.25 }, "Thả cột băng khổng lồ xuống đối thủ; 25% làm chùn bước."],
    ["ice_beam", "Tia Băng Cực Quang (Ice Beam)", "ice", "special", 90, 100, 10, 0, 36, { type: "status", status: "freeze", chance: 0.10 }, "Bắn chùm tia băng sắc lạnh; 10% Đóng Băng."],
    ["triple_axel", "Tam Liên Băng Vũ (Triple Axel)", "ice", "physical", 105, 90, 10, 0, 48, { multiHit: true }, "Ba cú xoay đá băng liên hoàn tăng dần sức phá hủy."],
    ["blizzard", "Bão Tuyết Tận Thế (Blizzard)", "ice", "special", 110, 80, 5, 0, 52, { type: "status", status: "freeze", chance: 0.15, alwaysHitInSnow: true }, "Triệu hồi bão tuyết dữ dội (100% trúng khi trời Tuyết)."],
    ["aurora_veil", "Màn Cực Quang (Aurora Veil)", "ice", "status", 0, 100, 20, 0, 32, { type: "screen", screen: "aurora_veil", turns: 5 }, "Dựng lớp màn cực quang trong 5 lượt giảm nửa sát thương Vật lý & Đặc biệt."],
    ["snowscape", "Cảnh Tuyết Băng Giá (Snowscape)", "ice", "status", 0, 100, 10, 0, 20, { type: "weather", weather: "snow", turns: 5 }, "Triệu hồi Mưa Tuyết trong 5 lượt, tăng 50% Thủ Vật Lý cho hệ Băng."],
    ["ice_spinner", "Xoay Băng Phá Sân (Ice Spinner)", "ice", "physical", 80, 100, 15, 0, 32, { type: "clear_terrain" }, "Bọc băng chân xoay tròn tấn công và phá tan Địa Hình hiện tại."],
    ["ice_fang", "Nanh Băng Giá (Ice Fang)", "ice", "physical", 65, 95, 15, 0, 20, { type: "status", status: "freeze", chance: 0.10, bite: true }, "Cắn bằng răng băng giá; 10% gây Đóng Băng."],
    ["icicle_spear", "Mưa Băng Thương (Icicle Spear)", "ice", "physical", 85, 100, 20, 0, 28, { multiHit: true }, "Phóng liên tiếp loạt thương băng sắc nhọn."],
    ["glaciate", "Băng Phong Hàn Thấu (Glaciate)", "ice", "special", 65, 95, 10, 0, 34, { type: "target_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Phóng luồng khí lạnh thấu xương chắc chắn giảm Tốc độ -1 bậc."],
    ["avalanche", "Tuyết Lở Phản Công (Avalanche)", "ice", "physical", 90, 100, 10, 0, 38, null, "Đánh trả bằng cả khối tuyết lở nặng nề."],

    // === 7. FIGHTING (GIÁC ĐẤU) — 17 chiêu ===
    ["karate_chop", "Thủ Đao Giác Đấu (Karate Chop)", "fighting", "physical", 50, 100, 25, 0, 1, { type: "high_crit" }, "Chém cạnh tay mạnh mẽ, tỷ lệ chí mạng cao."],
    ["mach_punch", "Siêu Thanh Quyền (Mach Punch)", "fighting", "physical", 40, 100, 30, 1, 12, { punch: true }, "Cú đấm tốc độ âm thanh, ưu tiên đánh trước +1."],
    ["vacuum_wave", "Sóng Chân Không (Vacuum Wave)", "fighting", "special", 40, 100, 30, 1, 14, null, "Đẩy luồng chân không sắc bén, ưu tiên đánh trước +1."],
    ["brick_break", "Phá Ngói Thiết Thủ (Brick Break)", "fighting", "physical", 75, 100, 15, 0, 24, { type: "clear_screens", clearScreens: true }, "Đòn chém phá tan mọi Tường Chắn (Reflect/Light Screen/Aurora Veil) của địch!"],
    ["drain_punch", "Hấp Tinh Quyền (Drain Punch)", "fighting", "physical", 75, 100, 10, 0, 28, { type: "drain", ratio: 0.50, punch: true }, "Đấm rút sinh khí, hồi 50% sát thương gây ra thành HP."],
    ["aura_sphere", "Cầu Khí Công (Aura Sphere)", "fighting", "special", 80, 100, 20, 0, 32, { pulse: true, ball: true }, "Ngưng tụ sóng khí công bách phát bách trúng."],
    ["close_combat", "Cận Chiến Bộc Phá (Close Combat)", "fighting", "physical", 120, 100, 5, 0, 48, { type: "self_stat_hit", stats: { def: -1, spd: -1 }, chance: 1.0 }, "Dốc toàn lực tấn công cự ly gần, giảm phòng thủ bản thân -1."],
    ["focus_blast", "Khí Công Pháo (Focus Blast)", "fighting", "special", 120, 75, 5, 0, 50, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10, ball: true }, "Bắn quả cầu khí công khổng lồ phá tan giáp thép."],
    ["high_jump_kick", "Phi Thiên Cước (High Jump Kick)", "fighting", "physical", 115, 90, 10, 0, 46, { type: "crash_on_miss", ratio: 0.35 }, "Cú bay đá từ trên không uy lực kinh hoàng."],
    ["bulk_up", "Vận Công Cương Cốt (Bulk Up)", "fighting", "status", 0, 100, 20, 0, 22, { type: "self_stat", stats: { atk: 1, def: 1 } }, "Căng cơ vận khí tăng cả Công Vật Lý & Thủ Vật Lý +1 bậc."],
    ["detect", "Cảm Biến Né Đòn (Detect)", "fighting", "status", 0, 100, 5, 4, 16, { type: "protect" }, "Đọc chuyển động địch để né hoàn toàn mọi đòn đánh trong lượt (+4 ưu tiên)."],
    ["body_press", "Ép Thân Cương Giáp (Body Press)", "fighting", "physical", 80, 100, 10, 0, 36, { type: "use_self_def" }, "Dùng trực tiếp chỉ số Thủ Vật Lý (DEF) thay Công để nghiền nát đối thủ!"],
    ["sacred_sword", "Thánh Kiếm Bất Bại (Sacred Sword)", "fighting", "physical", 90, 100, 15, 0, 44, { type: "ignore_def_stages", slice: true }, "Đường kiếm sắc bén bỏ qua mọi bậc tăng phòng thủ của đối thủ!"],
    ["superpower", "Siêu Sức Mạnh (Superpower)", "fighting", "physical", 120, 100, 5, 0, 52, { type: "self_stat_hit", stats: { atk: -1, def: -1 }, chance: 1.0 }, "Tung sức mạnh tối đa đánh địch rồi giảm -1 Công & Thủ."],
    ["cross_chop", "Thập Tự Chưởng (Cross Chop)", "fighting", "physical", 100, 85, 5, 0, 40, { type: "high_crit" }, "Chém chéo song thủ uy lực cao, rất dễ chí mạng."],
    ["low_kick", "Quét Chân Nhanh (Low Kick)", "fighting", "physical", 75, 100, 20, 0, 18, null, "Quét trụ hạ gục đối thủ nặng ký."],
    ["focus_punch", "Khí Công Thần Quyền (Focus Punch)", "fighting", "physical", 135, 95, 10, 0, 56, { punch: true }, "Tụ khí toàn thân tung cú đấm long trời lở đất."],

    // === 8. POISON (ĐỘC) — 16 chiêu ===
    ["poison_sting", "Kim Độc (Poison Sting)", "poison", "physical", 40, 100, 35, 0, 1, { type: "status", status: "poison", chance: 0.30 }, "Phóng gai độc nhỏ; 30% gây Trúng Độc."],
    ["acid_spray", "Phun Axit Ăn Mòn (Acid Spray)", "poison", "special", 45, 100, 20, 0, 14, { type: "target_stat_hit", stats: { spd: -2 }, chance: 1.0 }, "Phun dịch axit làm mục tiêu giảm mạnh SpD -2 bậc."],
    ["venoshock", "Xung Độc Kịch Liệt (Venoshock)", "poison", "special", 65, 100, 10, 0, 22, { type: "double_if_poisoned" }, "Uy lực tăng gấp đôi lên 130 nếu mục tiêu đang Trúng Độc!"],
    ["poison_jab", "Độc Thích Quyền (Poison Jab)", "poison", "physical", 80, 100, 20, 0, 30, { type: "status", status: "poison", chance: 0.30 }, "Đâm đòn tẩm kịch độc; 30% gây Trúng Độc."],
    ["sludge_bomb", "Bom Bùn Độc (Sludge Bomb)", "poison", "special", 90, 100, 10, 0, 34, { type: "status", status: "poison", chance: 0.30, ball: true }, "Ném khối bùn độc nổ tung; 30% gây Trúng Độc."],
    ["sludge_wave", "Sóng Thần Kịch Độc (Sludge Wave)", "poison", "special", 95, 100, 10, 0, 42, { type: "status", status: "poison", chance: 0.10 }, "Quét lớp sóng độc cực mạnh phủ khắp chiến trường."],
    ["gunk_shot", "Pháo Kịch Độc (Gunk Shot)", "poison", "physical", 120, 80, 5, 0, 50, { type: "status", status: "poison", chance: 0.30 }, "Ném khối chất độc khổng lồ uy lực 120; 30% Trúng Độc."],
    ["cross_poison", "Thập Tự Độc Trảm (Cross Poison)", "poison", "physical", 70, 100, 20, 0, 26, { type: "high_crit", status: "poison", chance: 0.10, slice: true }, "Chém chữ thập tẩm độc, tỷ lệ chí mạng cao."],
    ["toxic", "Kịch Độc Thấm Xương (Toxic)", "poison", "status", 0, 90, 10, 0, 20, { type: "status", status: "bad_poison", chance: 100 }, "Gieo Kịch Độc rút máu đối thủ tăng dần theo từng lượt."],
    ["coil", "Cuộn Thân Tụ Lực (Coil)", "poison", "status", 0, 100, 20, 0, 32, { type: "self_stat", stats: { atk: 1, def: 1 } }, "Cuộn chặt thân thể tăng Công Vật Lý & Thủ Vật Lý +1 bậc."],
    ["toxic_spikes", "Chông Độc Bẫy Sân (Toxic Spikes)", "poison", "status", 0, 100, 20, 0, 22, { type: "hazard", hazard: "toxic_spikes" }, "Rải chông độc lên sân địch (1 lớp: Trúng Độc; 2 lớp: Kịch Độc khi vào sân)."],
    ["clear_smog", "Khói Thanh Tẩy (Clear Smog)", "poison", "special", 50, 100, 15, 0, 20, { type: "reset_target_stages" }, "Phóng khói trắng xóa sạch toàn bộ bậc tăng/giảm chỉ số của đối thủ."],
    ["mortal_spin", "Xoáy Độc Phá Bẫy (Mortal Spin)", "poison", "physical", 40, 100, 15, 0, 28, { type: "clear_hazards", clearHazards: true, status: "poison", chance: 1.0 }, "Xoay tròn quét sạch bẫy sân nhà và chắc chắn gây Trúng Độc."],
    ["poison_fang", "Nanh Độc Kịch Tính (Poison Fang)", "poison", "physical", 55, 100, 15, 0, 18, { type: "status", status: "bad_poison", chance: 0.50, bite: true }, "Cắn nanh độc; 50% gây Kịch Độc tích lũy."],
    ["barb_barrage", "Mưa Gai Độc (Barb Barrage)", "poison", "physical", 60, 100, 10, 0, 34, { type: "double_if_poisoned", status: "poison", chance: 0.50 }, "Phóng gai độc (30-50% gây Độc); uy lực gấp đôi lên địch đã Trúng Độc."],
    ["dire_claw", "Ma Trảo Kịch Độc (Dire Claw)", "poison", "physical", 85, 100, 15, 0, 44, { type: "status", status: "poison", chance: 0.50 }, "Cào móng vuốt tẩm độc dị biến; 50% gây Độc hoặc Tê."],

    // === 9. GROUND (ĐẤT) — 16 chiêu ===
    ["mud_slap", "Bùn Đá Tạt Mặt (Mud-Slap)", "ground", "special", 40, 100, 25, 0, 1, null, "Hất bùn đất công kích mục tiêu."],
    ["bulldoze", "Địa Chấn Nhẹ (Bulldoze)", "ground", "physical", 60, 100, 20, 0, 16, { type: "target_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Giậm chân rung mặt đất chắc chắn giảm Tốc độ đối thủ -1 bậc."],
    ["mud_shot", "Đạn Bùn Nén (Mud Shot)", "ground", "special", 55, 95, 15, 0, 18, { type: "target_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Bắn cầu bùn làm chậm tốc độ đối thủ -1 bậc."],
    ["stomping_tantrum", "Địa Liệt Cước (Stomping Tantrum)", "ground", "physical", 75, 100, 10, 0, 26, null, "Dồn cơn thịnh nộ giậm nát mặt đất."],
    ["earth_power", "Địa Lực Phun Trào (Earth Power)", "ground", "special", 90, 100, 10, 0, 36, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10 }, "Khiến lòng đất phun trào năng lượng dưới chân địch."],
    ["high_horsepower", "Thiên Mã Địa Kích (High Horsepower)", "ground", "physical", 95, 95, 10, 0, 38, null, "Lao toàn lực với sức nặng ngàn cân."],
    ["earthquake", "Đại Địa Chấn (Earthquake)", "ground", "physical", 100, 100, 10, 0, 42, null, "Tạo trận động đất kinh thiên động địa, chuẩn xác 100%."],
    ["headlong_rush", "Thổ Lôi Cuồng Kích (Headlong Rush)", "ground", "physical", 120, 100, 5, 0, 54, { type: "self_stat_hit", stats: { def: -1, spd: -1 }, chance: 1.0 }, "Đòn húc nghiền nát mọi địa hình, giảm phòng thủ bản thân -1."],
    ["sandsear_storm", "Bão Cát Cháy (Sandsear Storm)", "ground", "special", 105, 85, 10, 0, 50, { type: "status", status: "burn", chance: 0.20 }, "Cuốn cát nóng thiêu đốt; 20% gây Bỏng."],
    ["shore_up", "Bồi Đắp Bờ Cát (Shore Up)", "ground", "status", 0, 100, 10, 0, 30, { type: "heal", ratio: 0.50 }, "Hấp thu địa khí bồi đắp cơ thể hồi 50% HP tối đa."],
    ["spikes", "Rải Đinh Sắt (Spikes)", "ground", "status", 0, 100, 20, 0, 20, { type: "hazard", hazard: "spikes" }, "Rải đinh thép lên sân địch (tối đa 3 lớp) gây sát thương khi địch đổi quân."],
    ["drill_run", "Khoan Đất Xuyên Giáp (Drill Run)", "ground", "physical", 80, 95, 10, 0, 32, { type: "high_crit" }, "Xoáy toàn thân như mũi khoan lao tới, dễ chí mạng."],
    ["scorching_sands", "Cát Nóng Thiêu Đốt (Scorching Sands)", "ground", "special", 70, 100, 10, 0, 28, { type: "status", status: "burn", chance: 0.30 }, "Phóng luồng cát nóng rực; 30% gây Bỏng."],
    ["precipice_blades", "Lưỡi Kiếm Vực Thẳm (Precipice Blades)", "ground", "physical", 120, 85, 10, 0, 54, null, "Triệu hồi các mũi đá khổng lồ trồi lên từ vực sâu."],
    ["bone_rush", "Cốt Trượng Liên Kích (Bone Rush)", "ground", "physical", 85, 90, 10, 0, 26, { multiHit: true }, "Liên tiếp tung đòn trượng xương đầy uy lực."],
    ["dig", "Đào Hầm Tập Kích (Dig)", "ground", "physical", 80, 100, 10, 0, 24, null, "Lặn xuống lòng đất rồi bất ngờ trồi lên húc tung mục tiêu."],

    // === 10. FLYING (BAY) — 16 chiêu ===
    ["peck", "Mổ Mạnh (Peck)", "flying", "physical", 40, 100, 35, 0, 1, null, "Dùng mỏ sắc lao tới mổ nhanh vào đối thủ."],
    ["gust", "Gió Lốc (Gust)", "flying", "special", 45, 100, 35, 0, 1, null, "Vỗ cánh tạo luồng gió sắc quét qua mục tiêu."],
    ["aerial_ace", "Yến Phản Trảm (Aerial Ace)", "flying", "physical", 60, 100, 20, 0, 18, { slice: true }, "Đòn chém trên không cực nhanh, không bao giờ trượt."],
    ["air_slash", "Phong Nhận Trảm (Air Slash)", "flying", "special", 75, 95, 15, 0, 28, { type: "flinch", chance: 0.30, slice: true }, "Chém lưỡi gió sắc lẹm; 30% khiến đối thủ chùn bước."],
    ["dual_wingbeat", "Song Dực Liên Kích (Dual Wingbeat)", "flying", "physical", 80, 95, 10, 0, 30, { multiHit: true }, "Quất liên hoàn hai cánh đầy uy lực."],
    ["acrobatics", "Không Chiến Nhào Lộn (Acrobatics)", "flying", "physical", 55, 100, 15, 0, 34, { type: "double_if_no_item" }, "Uy lực tăng gấp đôi lên 110 nếu bản thân không mang vật phẩm giữ!"],
    ["brave_bird", "Thần Điểu Liều Mạng (Brave Bird)", "flying", "physical", 120, 100, 15, 0, 48, { type: "recoil", ratio: 0.25 }, "Gấp cánh lao xuống như sao băng, chịu phản lực 25%."],
    ["hurricane", "Siêu Cuồng Phong (Hurricane)", "flying", "special", 110, 80, 10, 0, 50, { type: "status", status: "paralyze", chance: 0.20, alwaysHitInRain: true }, "Quấn đối thủ vào tâm bão lốc khổng lồ (100% trúng khi trời Mưa)."],
    ["bleakwind_storm", "Phong Bạo Hàn Sương (Bleakwind Storm)", "flying", "special", 100, 85, 10, 0, 46, { type: "target_stat_hit", stats: { spe: -1 }, chance: 0.30 }, "Gió lạnh gào thét; 30% làm chậm tốc độ đối thủ."],
    ["roost", "Hạ Cánh Nghỉ Ngơi (Roost)", "flying", "status", 0, 100, 10, 0, 26, { type: "heal", ratio: 0.50 }, "Hạ cánh dưỡng sức hồi ngay 50% HP tối đa."],
    ["defog", "Tan Sương Phá Bẫy (Defog)", "flying", "status", 0, 100, 15, 0, 22, { type: "clear_hazards", clearHazards: true, clearScreens: true }, "Thổi bay toàn bộ bẫy sân hai bên và phá tan Tường Chắn của đối thủ!"],
    ["tailwind", "Thuận Phong Đẩy Tốc (Tailwind)", "flying", "status", 0, 100, 15, 0, 28, { type: "self_stat", stats: { spe: 2 } }, "Tạo luồng gió thuận nâng Tốc độ chiến đấu +2 bậc."],
    ["drill_peck", "Mỏ Khoan Siêu Tốc (Drill Peck)", "flying", "physical", 80, 100, 20, 0, 30, null, "Xoay mỏ nhọn như mũi khoan lao tới mổ thẳng mục tiêu."],
    ["oblivion_wing", "Đôi Cánh Hư Vô (Oblivion Wing)", "flying", "special", 80, 100, 10, 0, 52, { type: "drain", ratio: 0.75 }, "Hút cạn sinh khí đối thủ, hồi tới 75% lượng sát thương gây ra!"],
    ["dragon_ascent", "Họa Long Thăng Thiên (Dragon Ascent)", "flying", "physical", 120, 100, 5, 0, 56, { type: "self_stat_hit", stats: { def: -1, spd: -1 }, chance: 1.0 }, "Lao thẳng từ tầng bình lưu giáng xuống, giảm -1 Def và SpD."],
    ["feather_dance", "Vũ Điệu Lông Vũ (Feather Dance)", "flying", "status", 0, 100, 15, 0, 20, { type: "target_stat", stats: { atk: -2 } }, "Tung lông vũ mềm mại khiến Công Vật Lý địch giảm -2 bậc."],

    // === 11. PSYCHIC (TÂM LINH) — 17 chiêu ===
    ["confusion", "Niệm Lực (Confusion)", "psychic", "special", 50, 100, 25, 0, 1, null, "Bắn sóng niệm lực tác động trực tiếp vào tâm trí."],
    ["psybeam", "Tia Tâm Linh (Psybeam)", "psychic", "special", 65, 100, 20, 0, 18, null, "Phóng tia sáng huyền bí công phá tinh thần."],
    ["psycho_cut", "Niệm Đao Trảm (Psycho Cut)", "psychic", "physical", 70, 100, 20, 0, 24, { type: "high_crit", slice: true }, "Ngưng tụ niệm lực thành lưỡi đao sắc bén, dễ chí mạng."],
    ["zen_headbutt", "Thiền Định Thiết Đầu (Zen Headbutt)", "psychic", "physical", 80, 90, 15, 0, 30, { type: "flinch", chance: 0.20 }, "Tập trung ý chí húc mạnh; 20% làm đối thủ chùn bước."],
    ["psychic", "Siêu Niệm Lực (Psychic)", "psychic", "special", 90, 100, 10, 0, 36, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10 }, "Đòn tâm linh thượng thừa; 10% giảm SpD mục tiêu."],
    ["psyshock", "Tâm Linh Xung Kích (Psyshock)", "psychic", "special", 80, 100, 10, 0, 34, { type: "hits_def" }, "Hóa sóng tâm linh thành đòn đánh thẳng vào Thủ Vật lý (DEF)."],
    ["psychic_fangs", "Nanh Niệm Lực (Psychic Fangs)", "psychic", "physical", 85, 100, 10, 0, 38, { type: "clear_screens", clearScreens: true, bite: true }, "Cắn xé bằng năng lượng tâm linh, phá tan mọi Tường Chắn của đối thủ!"],
    ["expanding_force", "Khai Phóng Niệm Giới (Expanding Force)", "psychic", "special", 80, 95, 10, 0, 52, { type: "terrain_boost", terrain: "psychic", mult: 1.5 }, "Khuếch đại sóng tâm linh (+50% uy lực trên Địa Hình Tâm Linh)."],
    ["calm_mind", "Bình Tâm Tĩnh Khí (Calm Mind)", "psychic", "status", 0, 100, 20, 0, 24, { type: "self_stat", stats: { spa: 1, spd: 1 } }, "Tĩnh tâm nâng cao cả Công Đặc Biệt & Thủ Đặc Biệt +1 bậc."],
    ["agility", "Khinh Công Cao Tốc (Agility)", "psychic", "status", 0, 100, 30, 0, 22, { type: "self_stat", stats: { spe: 2 } }, "Thả lỏng tâm trí giúp tăng vọt Tốc độ +2 bậc."],
    ["reflect", "Kết Giới Phản Lực (Reflect)", "psychic", "status", 0, 100, 20, 0, 20, { type: "screen", screen: "reflect", turns: 5 }, "Dựng tường ánh sáng trong 5 lượt giảm 50% sát thương Vật lý nhận vào."],
    ["light_screen", "Màn Ánh Sáng (Light Screen)", "psychic", "status", 0, 100, 30, 0, 20, { type: "screen", screen: "light_screen", turns: 5 }, "Dựng tường quang học trong 5 lượt giảm 50% sát thương Đặc biệt nhận vào."],
    ["psychic_terrain", "Địa Hình Tâm Linh (Psychic Terrain)", "psychic", "status", 0, 100, 10, 0, 24, { type: "terrain", terrain: "psychic", turns: 5 }, "Trải Địa Hình Tâm Linh 5 lượt: tăng 30% chiêu Tâm Linh và chặn đòn ưu tiên."],
    ["hypnosis", "Thôi Miên Sâu (Hypnosis)", "psychic", "status", 0, 70, 20, 0, 16, { type: "status", status: "sleep", chance: 1.0 }, "Đưa đối thủ rơi vào giấc ngủ sâu không thể kháng cự."],
    ["stored_power", "Sức Mạnh Tích Tụ (Stored Power)", "psychic", "special", 40, 100, 10, 0, 36, { type: "boost_per_stage" }, "Cộng thêm +20 uy lực cho mỗi bậc tăng chỉ số đang có trên người!"],
    ["lumina_crash", "Ánh Sáng Sụp Đổ (Lumina Crash)", "psychic", "special", 80, 100, 10, 0, 44, { type: "target_stat_hit", stats: { spd: -2 }, chance: 1.0 }, "Phóng ánh sáng chói lòa chắc chắn giảm -2 bậc Thủ Đặc Biệt địch!"],
    ["photon_geyser", "Mạch Quang Tử (Photon Geyser)", "psychic", "special", 100, 100, 5, 0, 52, null, "Bắn cột ánh sáng năng lượng cao xuyên thủng đặc tính phòng thủ."],

    // === 12. BUG (CÔN TRÙNG) — 16 chiêu ===
    ["bug_bite", "Côn Trùng Cắn (Bug Bite)", "bug", "physical", 50, 100, 25, 0, 1, { bite: true }, "Cắn nhanh mục tiêu với bộ hàm sắc nhọn."],
    ["struggle_bug", "Sóng Côn Trùng (Struggle Bug)", "bug", "special", 50, 100, 20, 0, 14, { type: "target_stat_hit", stats: { spa: -1 }, chance: 1.0 }, "Vùng vẫy tấn công chắc chắn giảm SpA đối thủ -1 bậc."],
    ["u_turn", "Đột Kích Hồi Mã (U-turn)", "bug", "physical", 70, 100, 20, 0, 24, { type: "pivot" }, "Lao tới tung đòn rồi nhanh chóng rút về đổi đồng đội ra sân."],
    ["x_scissor", "Chữ Thập Trảm (X-Scissor)", "bug", "physical", 80, 100, 15, 0, 32, { slice: true }, "Chém chéo bằng đôi càng sắc như kéo thép."],
    ["leech_life", "Hút Huyết Sinh Lực (Leech Life)", "bug", "physical", 80, 100, 10, 0, 34, { type: "drain", ratio: 0.50 }, "Hút sinh lực đối phương, hồi ngay 50% sát thương gây ra."],
    ["bug_buzz", "Tiếng Rền Côn Trùng (Bug Buzz)", "bug", "special", 90, 100, 10, 0, 36, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10, sound: true }, "Rung cánh tạo sóng âm; 10% giảm SpD đối thủ."],
    ["megahorn", "Cự Giác Đột Phá (Megahorn)", "bug", "physical", 120, 85, 10, 0, 50, null, "Húc bằng chiếc sừng khổng lồ uy lực 120."],
    ["first_impression", "Tiên Thủ Chớp Nhoáng (First Impression)", "bug", "physical", 90, 100, 10, 2, 42, { firstTurnOnly: true }, "Đòn đánh bất ngờ ưu tiên cấp +2 ở lượt đầu ra sân cực kỳ lợi hại!"],
    ["pollen_puff", "Đạn Phấn Hoa (Pollen Puff)", "bug", "special", 90, 100, 15, 0, 40, { ball: true }, "Ném khối phấn hoa nổ bùng sức mạnh thiên nhiên."],
    ["quiver_dance", "Điệp Vũ Mê Hoặc (Quiver Dance)", "bug", "status", 0, 100, 20, 0, 34, { type: "self_stat", stats: { spa: 1, spd: 1, spe: 1 } }, "Điệu múa huyền ảo tăng đồng loạt SpA, SpD và Tốc độ +1 bậc!"],
    ["sticky_web", "Mạng Nhện Dính (Sticky Web)", "bug", "status", 0, 100, 20, 0, 20, { type: "hazard", hazard: "sticky_web" }, "Giăng tơ nhện trên sân địch làm giảm -1 Tốc độ mọi đối thủ bước vào sân."],
    ["lunge", "Lao Tới Húc Địch (Lunge)", "bug", "physical", 80, 100, 15, 0, 30, { type: "target_stat_hit", stats: { atk: -1 }, chance: 1.0 }, "Lao toàn lực húc mạnh, chắc chắn giảm -1 Công Vật Lý địch."],
    ["pounce", "Vồ Bắt Tốc Độ (Pounce)", "bug", "physical", 50, 100, 20, 0, 12, { type: "target_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Vồ tới ghìm đối thủ làm giảm -1 Tốc độ."],
    ["pin_missile", "Tên Lửa Gai (Pin Missile)", "bug", "physical", 85, 95, 20, 0, 28, { multiHit: true }, "Bắn loạt gai nhọn liên tiếp vào mục tiêu."],
    ["silver_wind", "Ngân Phong Bụi Bạc (Silver Wind)", "bug", "special", 60, 100, 5, 0, 26, { type: "self_stat_hit", stats: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, chance: 0.12 }, "Thổi luồng phấn bạc; 12% tăng toàn bộ 5 chỉ số +1 bậc."],
    ["fell_stinger", "Kim Độc Đoạt Mệnh (Fell Stinger)", "bug", "physical", 50, 100, 25, 0, 22, { type: "boost_on_ko", stats: { atk: 3 } }, "Đâm kim độc; nếu hạ gục được mục tiêu lập tức tăng +3 Công Vật Lý!"],

    // === 13. ROCK (ĐÁ) — 16 chiêu ===
    ["rock_throw", "Ném Đá (Rock Throw)", "rock", "physical", 50, 95, 20, 0, 1, null, "Ném tảng đá cứng vào mục tiêu."],
    ["accelerock", "Thạch Tốc Kích (Accelerock)", "rock", "physical", 40, 100, 20, 1, 14, null, "Lao tới với tốc độ đá lăn, ưu tiên đánh trước +1."],
    ["ancient_power", "Cổ Đại Chi Lực (Ancient Power)", "rock", "special", 60, 100, 10, 0, 20, { type: "self_stat_hit", stats: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, chance: 0.12 }, "Sức mạnh tiền sử; 12% tăng toàn bộ 5 chỉ số +1 bậc!"],
    ["rock_slide", "Đá Lở Núi Sập (Rock Slide)", "rock", "physical", 75, 90, 10, 0, 28, { type: "flinch", chance: 0.25 }, "Đổ mưa đá lớn xuống đối thủ; 25% gây chùn bước."],
    ["power_gem", "Bảo Thạch Quang (Power Gem)", "rock", "special", 80, 100, 20, 0, 32, null, "Phóng chùm tia sáng kết tinh từ ngọc quý."],
    ["stone_edge", "Thạch Nhận Trảm (Stone Edge)", "rock", "physical", 100, 85, 5, 0, 42, { type: "high_crit" }, "Đâm mũi đá sắc nhọn từ lòng đất, tỷ lệ chí mạng cao."],
    ["meteor_beam", "Thiên Thạch Quang Pháo (Meteor Beam)", "rock", "special", 115, 90, 10, 0, 50, { type: "self_stat_hit", stats: { spa: 1 }, chance: 0.50 }, "Hội tụ năng lượng vũ trụ bắn ra tia sáng thiên thạch."],
    ["head_smash", "Thiên Thạch Thiết Đầu (Head Smash)", "rock", "physical", 135, 85, 5, 0, 56, { type: "recoil", ratio: 0.30 }, "Đòn húc liều mạng uy lực hủy diệt, chịu phản lực nặng."],
    ["diamond_storm", "Bão Kim Cương (Diamond Storm)", "rock", "physical", 100, 95, 5, 0, 52, { type: "self_stat_hit", stats: { def: 2 }, chance: 0.40 }, "Bão tinh thể kim cương; 40% tăng Thủ Vật lý +2 bậc."],
    ["rock_polish", "Mài Giũa Thân Đá (Rock Polish)", "rock", "status", 0, 100, 20, 0, 24, { type: "self_stat", stats: { spe: 2 } }, "Mài nhẵn thân đá giảm ma sát, tăng Tốc độ +2 bậc."],
    ["stealth_rock", "Đá Lén Bẫy Sân (Stealth Rock)", "rock", "status", 0, 100, 20, 0, 22, { type: "hazard", hazard: "stealth_rock" }, "Tạo đá lơ lửng gây sát thương hệ Đá (nhân tương khắc) mỗi khi địch vào sân."],
    ["sandstorm", "Bão Cát Sa Mạc (Sandstorm)", "rock", "status", 0, 100, 10, 0, 20, { type: "weather", weather: "sandstorm", turns: 5 }, "Gọi Bão Cát 5 lượt: tăng 50% SpD cho hệ Đá và bào mòn kẻ không kháng cát."],
    ["rock_blast", "Liên Xạ Đá Tảng (Rock Blast)", "rock", "physical", 85, 90, 10, 0, 28, { multiHit: true, ball: true }, "Ném liên tiếp loạt đá tảng cứng chắc."],
    ["salt_cure", "Muối Ướp Ăn Mòn (Salt Cure)", "rock", "physical", 55, 100, 15, 0, 32, { type: "status", status: "bad_poison", chance: 0.45 }, "Rắc muối khoáng ăn mòn mạnh vào thân thể đối thủ."],
    ["mighty_cleave", "Thạch Đao Xuyên Thủ (Mighty Cleave)", "rock", "physical", 95, 100, 5, 0, 46, { type: "ignore_protect", slice: true }, "Chém lưỡi rìu đá xuyên thủng cả Bảo Hộ (Protect)!"],
    ["smack_down", "Đá Bắn Hạ Cánh (Smack Down)", "rock", "physical", 55, 100, 15, 0, 18, null, "Ném đá đánh rớt mục tiêu từ trên không xuống mặt đất."],

    // === 14. GHOST (MA) — 16 chiêu ===
    ["astonish", "Hù Dọa (Astonish)", "ghost", "physical", 40, 100, 25, 0, 1, { type: "flinch", chance: 0.20 }, "Xuất hiện bất ngờ hù dọa; 20% làm đối thủ chùn bước."],
    ["shadow_sneak", "Ảnh Kích Lén (Shadow Sneak)", "ghost", "physical", 40, 100, 30, 1, 12, null, "Kéo dài bóng tối tập kích từ sau lưng, ưu tiên đánh trước +1."],
    ["hex", "Lời Nguyền U Ám (Hex)", "ghost", "special", 65, 100, 10, 0, 22, { type: "double_if_status" }, "Uy lực tăng gấp đôi lên 130 nếu đối thủ đang dính bất kỳ trạng thái nào!"],
    ["shadow_claw", "Trảo Bóng Ma (Shadow Claw)", "ghost", "physical", 70, 100, 15, 0, 26, { type: "high_crit" }, "Cào bằng móng vuốt bóng tối, tỷ lệ chí mạng cao."],
    ["shadow_ball", "Cầu Bóng Ma (Shadow Ball)", "ghost", "special", 80, 100, 15, 0, 32, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.20, ball: true }, "Phóng quả cầu u linh; 20% giảm SpD đối thủ."],
    ["phantom_force", "U Linh Xuyên Phá (Phantom Force)", "ghost", "physical", 90, 100, 10, 0, 40, { type: "ignore_protect" }, "Ẩn vào cõi hư vô rồi đột kích xuyên cả Bảo Hộ!"],
    ["poltergeist", "Ma Thần Khống Vật (Poltergeist)", "ghost", "physical", 110, 90, 5, 0, 48, null, "Điều khiển tà khí giáng đòn mạnh mẽ xuống đối thủ."],
    ["astral_barrage", "Tinh Tú U Hồn (Astral Barrage)", "ghost", "special", 115, 95, 5, 0, 56, null, "Triệu hồi muôn vàn u hồn càn quét chiến trường."],
    ["bitter_malice", "Oán Khí Băng Lạnh (Bitter Malice)", "ghost", "special", 80, 100, 10, 0, 36, { type: "target_stat_hit", stats: { atk: -1 }, chance: 0.50 }, "Trút oán niệm lạnh buốt; 50% giảm Công Vật lý địch."],
    ["curse_guard", "Minh Giới Chú (Destiny Ward)", "ghost", "status", 0, 100, 15, 0, 28, { type: "self_stat", stats: { spa: 2, def: 1 } }, "Hấp thu linh khí tăng Công Đặc Biệt +2 và Thủ +1 bậc."],
    ["night_shade", "Bóng Đêm Cố Định (Night Shade)", "ghost", "special", 65, 100, 15, 0, 18, null, "Tạo ảo ảnh rùng rợn đánh thẳng vào tinh thần mục tiêu."],
    ["shadow_bone", "Cốt Ảnh Đao (Shadow Bone)", "ghost", "physical", 85, 100, 10, 0, 34, { type: "target_stat_hit", stats: { def: -1 }, chance: 0.20 }, "Vung khúc xương bọc linh hỏa chém mạnh; 20% giảm Thủ."],
    ["infernal_parade", "Diễu Hành Ma Hỏa (Infernal Parade)", "ghost", "special", 65, 100, 15, 0, 38, { type: "double_if_status", status: "burn", chance: 0.30 }, "Phóng ma hỏa gây Bỏng (30%); uy lực gấp đôi lên mục tiêu dính trạng thái!"],
    ["rage_fist", "Nắm Đấm Phẫn Nộ (Rage Fist)", "ghost", "physical", 95, 100, 10, 0, 44, { punch: true }, "Tích tụ uất hận thành cú đấm linh hồn cực nặng."],
    ["moongeist_beam", "Nguyệt U Quang Pháo (Moongeist Beam)", "ghost", "special", 100, 100, 5, 0, 52, null, "Bắn tia sáng mặt trăng u ám xuyên phá đặc tính phòng thủ."],
    ["ominous_wind", "Âm Phong Quỷ Khí (Ominous Wind)", "ghost", "special", 60, 100, 5, 0, 24, { type: "self_stat_hit", stats: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }, chance: 0.12 }, "Thổi luồng gió quái dị; 12% tăng toàn bộ 5 chỉ số +1 bậc."],

    // === 15. DRAGON (RỒNG) — 16 chiêu ===
    ["twister", "Long Quyển Phong (Twister)", "dragon", "special", 45, 100, 20, 0, 1, { type: "flinch", chance: 0.20 }, "Tạo lốc xoáy rồng quật vào mục tiêu."],
    ["dragon_breath", "Hơi Thở Rồng (Dragon Breath)", "dragon", "special", 60, 100, 20, 0, 18, { type: "status", status: "paralyze", chance: 0.30 }, "Phun luồng khí rồng cổ đại; 30% gây Tê Liệt."],
    ["breaking_swipe", "Long Vĩ Hoành Tảo (Breaking Swipe)", "dragon", "physical", 65, 100, 15, 0, 22, { type: "target_stat_hit", stats: { atk: -1 }, chance: 1.0 }, "Quất đuôi rồng mạnh mẽ chắc chắn giảm ATK đối thủ -1 bậc."],
    ["dragon_claw", "Long Trảo Trảm (Dragon Claw)", "dragon", "physical", 80, 100, 15, 0, 30, null, "Xé toạc không khí bằng móng vuốt rồng sắc bén."],
    ["dragon_pulse", "Long Chi Ba Động (Dragon Pulse)", "dragon", "special", 85, 100, 10, 0, 34, { pulse: true }, "Bắn sóng năng lượng rồng hùng mạnh."],
    ["scale_shot", "Long Lân Liên Xạ (Scale Shot)", "dragon", "physical", 95, 90, 15, 0, 42, { type: "self_stat_hit", stats: { spe: 1 }, chance: 0.70, multiHit: true }, "Bắn mưa vảy rồng sắc nhọn và tăng tốc bản thân."],
    ["outrage", "Nghịch Lân Cuồng Nộ (Outrage)", "dragon", "physical", 120, 100, 10, 0, 50, null, "Nổi cơn thịnh nộ càn quét với sức mạnh rồng cổ đại."],
    ["draco_meteor", "Thiên Thạch Long Tinh (Draco Meteor)", "dragon", "special", 130, 90, 5, 0, 54, { type: "self_stat_hit", stats: { spa: -2 }, chance: 1.0 }, "Triệu hồi mưa thiên thạch hủy diệt rồi giảm SpA -2 bậc."],
    ["clanging_scales", "Long Lân Cộng Hưởng (Clanging Scales)", "dragon", "special", 110, 100, 5, 0, 50, { type: "self_stat_hit", stats: { def: -1 }, chance: 1.0, sound: true }, "Chà xát vảy rồng tạo sóng chấn động cực mạnh."],
    ["dragon_dance", "Vũ Điệu Long Thần (Dragon Dance)", "dragon", "status", 0, 100, 20, 0, 30, { type: "self_stat", stats: { atk: 1, spe: 1 } }, "Điệu múa huyền thoại tăng cả Công Vật Lý & Tốc độ +1 bậc!"],
    ["dragon_tail", "Long Vĩ Đuổi Địch (Dragon Tail)", "dragon", "physical", 65, 90, 10, 0, 24, { type: "force_switch_target" }, "Quất đuôi hất văng mục tiêu khỏi sân đấu!"],
    ["dragon_rush", "Long Thần Xung Kích (Dragon Rush)", "dragon", "physical", 100, 80, 10, 0, 44, { type: "flinch", chance: 0.20 }, "Lao thân với uy thế Long Thần; 20% gây chùn bước."],
    ["dual_chop", "Song Long Trảm (Dual Chop)", "dragon", "physical", 80, 90, 15, 0, 28, { multiHit: true }, "Chém liên tiếp 2 nhát mạnh mẽ."],
    ["spacial_rend", "Xé Rách Không Gian (Spacial Rend)", "dragon", "special", 100, 95, 5, 0, 52, { type: "high_crit" }, "Xé rách không gian xung quanh mục tiêu, tỷ lệ chí mạng cực cao."],
    ["roar_of_time", "Tiếng Gầm Thời Gian (Roar of Time)", "dragon", "special", 140, 90, 5, 0, 58, { type: "self_stat_hit", stats: { spe: -1 }, chance: 1.0 }, "Tiếng gầm làm biến dạng dòng thời gian với sức tàn phá 140."],
    ["glaive_rush", "Cự Kiếm Băng Long (Glaive Rush)", "dragon", "physical", 120, 100, 5, 0, 54, { type: "self_stat_hit", stats: { def: -1 }, chance: 1.0 }, "Lao thân với đại kiếm rồng uy lực tối thượng."],

    // === 16. DARK (BÓNG TỐI) — 16 chiêu ===
    ["bite", "Cắn Xé (Bite)", "dark", "physical", 55, 100, 25, 0, 1, { type: "flinch", chance: 0.25, bite: true }, "Cắn mạnh bằng hàm răng sắc nhọn; 25% gây chùn bước."],
    ["snarl", "Gầm Gừ Hắc Ám (Snarl)", "dark", "special", 55, 95, 15, 0, 16, { type: "target_stat_hit", stats: { spa: -1 }, chance: 1.0, sound: true }, "Gầm lên đầy uy hiếp chắc chắn giảm SpA đối thủ -1 bậc."],
    ["sucker_punch", "Ám Tập Bất Ngờ (Sucker Punch)", "dark", "physical", 70, 100, 10, 1, 28, null, "Ra đòn đánh lén ưu tiên +1 cực kỳ sắc bén!"],
    ["crunch", "Nghiền Nát (Crunch)", "dark", "physical", 80, 100, 15, 0, 30, { type: "target_stat_hit", stats: { def: -1 }, chance: 0.20, bite: true }, "Cắn xuyên giáp; 20% giảm Thủ Vật lý đối thủ."],
    ["dark_pulse", "Hắc Ám Ba Động (Dark Pulse)", "dark", "special", 80, 100, 15, 0, 32, { type: "flinch", chance: 0.20, pulse: true }, "Phóng luồng tà khí đen kịt; 20% làm đối thủ chùn bước."],
    ["knock_off", "Đánh Bật Vật Phẩm (Knock Off)", "dark", "physical", 65, 100, 20, 0, 36, { type: "knock_off", boostIfItem: 1.5 }, "Đánh rơi vật phẩm giữ của đối thủ và tăng 50% sát thương nếu địch mang đồ!"],
    ["kowtow_cleave", "Hắc Đao Tất Trúng (Kowtow Cleave)", "dark", "physical", 95, 100, 10, 0, 44, { slice: true }, "Chém thanh đao bóng tối không bao giờ trượt đích."],
    ["foul_play", "Mượn Sức Đánh Địch (Foul Play)", "dark", "physical", 95, 100, 15, 0, 42, { type: "use_target_atk" }, "Lợi dụng chính Công Vật lý của đối thủ để phản đòn!"],
    ["fiery_wrath", "Hắc Hỏa Thịnh Nộ (Fiery Wrath)", "dark", "special", 100, 95, 10, 0, 48, { type: "flinch", chance: 0.20 }, "Biến cơn phẫn nộ thành ngọn lửa bóng tối càn quét."],
    ["nasty_plot", "Mưu Kế Thâm Độc (Nasty Plot)", "dark", "status", 0, 100, 20, 0, 26, { type: "self_stat", stats: { spa: 2 } }, "Vạch kế sách hiểm ác tăng mạnh Công Đặc Biệt +2 bậc."],
    ["parting_shot", "Lời Chia Tay Độc Địa (Parting Shot)", "dark", "status", 0, 100, 20, 0, 26, { type: "pivot", targetStats: { atk: -1, spa: -1 } }, "Buông lời khiêu khích giảm -1 Công & Công ĐB địch rồi lập tức đổi quân."],
    ["taunt", "Khiêu Khích Khống Chế (Taunt)", "dark", "status", 0, 100, 20, 0, 22, { type: "taunt", turns: 3 }, "Khiêu khích khiến đối thủ không thể dùng chiêu Trạng thái trong 3 lượt."],
    ["throat_chop", "Chặt Cổ Chặn Âm (Throat Chop)", "dark", "physical", 80, 100, 15, 0, 32, null, "Tung đòn chặt cực hiểm khóa chặt mọi chiêu âm thanh."],
    ["wicked_blow", "Ám Kích Chí Mạng (Wicked Blow)", "dark", "physical", 75, 100, 5, 0, 50, { type: "always_crit", punch: true }, "Đòn tối thượng của bóng tối, LUÔN gây sát thương chí mạng!"],
    ["darkest_lariat", "Vòng Tay Hắc Ám (Darkest Lariat)", "dark", "physical", 85, 100, 10, 0, 38, { type: "ignore_def_stages" }, "Xoay người giáng đòn bỏ qua toàn bộ bậc tăng phòng thủ của địch."],
    ["lash_out", "Trút Giận Cuồng Nộ (Lash Out)", "dark", "physical", 75, 100, 5, 0, 34, null, "Xả toàn bộ cơn thịnh nộ tấn công dồn dập."],

    // === 17. STEEL (THÉP) — 16 chiêu ===
    ["metal_claw", "Thiết Trảo (Metal Claw)", "steel", "physical", 50, 95, 35, 0, 1, { type: "self_stat_hit", stats: { atk: 1 }, chance: 0.15 }, "Cào bằng móng thép; 15% tăng Công Vật lý +1 bậc."],
    ["bullet_punch", "Thiết Đạn Quyền (Bullet Punch)", "steel", "physical", 40, 100, 30, 1, 14, { punch: true }, "Đấm nhanh như đạn bắn, ưu tiên đánh trước +1."],
    ["smart_strike", "Thương Thép Tất Trúng (Smart Strike)", "steel", "physical", 70, 100, 15, 0, 24, null, "Đâm mũi sừng thép chính xác tuyệt đối."],
    ["iron_head", "Thiết Đầu Công (Iron Head)", "steel", "physical", 80, 100, 15, 0, 30, { type: "flinch", chance: 0.30 }, "Húc đầu cứng như sắt thép; 30% làm đối thủ chùn bước."],
    ["flash_cannon", "Quang Pháo Kim Loại (Flash Cannon)", "steel", "special", 80, 100, 10, 0, 32, { type: "target_stat_hit", stats: { spd: -1 }, chance: 0.10 }, "Bắn chùm tia ánh kim; 10% giảm SpD đối thủ."],
    ["meteor_mash", "Sao Băng Thiết Quyền (Meteor Mash)", "steel", "physical", 95, 90, 10, 0, 42, { type: "self_stat_hit", stats: { atk: 1 }, chance: 0.20, punch: true }, "Cú đấm nặng như thiên thạch; 20% tăng Công +1 bậc."],
    ["make_it_rain", "Hoàng Kim Vũ (Make It Rain)", "steel", "special", 120, 100, 5, 0, 54, { type: "self_stat_hit", stats: { spa: -1 }, chance: 1.0 }, "Phóng cơn mưa đồng xu vàng óng uy lực 120 rồi giảm SpA -1."],
    ["steel_beam", "Tia Cương Thiết (Steel Beam)", "steel", "special", 125, 95, 5, 0, 54, { type: "recoil", ratio: 0.25 }, "Nén toàn bộ thép trong cơ thể bắn tia sáng hủy diệt."],
    ["gigaton_hammer", "Cự Chùy Thiên Tấn (Gigaton Hammer)", "steel", "physical", 125, 100, 5, 0, 56, null, "Vung búa thép khổng lồ giáng xuống nghiền nát sàn đấu."],
    ["iron_defense", "Thiết Bích Phòng Ngự (Iron Defense)", "steel", "status", 0, 100, 15, 0, 22, { type: "self_stat", stats: { def: 2 } }, "Tôi luyện thân thể như tường đồng vách sắt, tăng Thủ +2 bậc."],
    ["iron_tail", "Đuôi Sắt Ngàn Cân (Iron Tail)", "steel", "physical", 100, 80, 15, 0, 34, { type: "target_stat_hit", stats: { def: -1 }, chance: 0.30 }, "Quật chiếc đuôi cứng như thép; 30% giảm Thủ đối thủ."],
    ["heavy_slam", "Trọng Lực Nghiền Nát (Heavy Slam)", "steel", "physical", 95, 100, 10, 0, 38, null, "Lấy cả thân hình kim loại nặng nề đè nát đối phương."],
    ["tachyon_cutter", "Song Quang Đao Thép (Tachyon Cutter)", "steel", "special", 100, 100, 10, 0, 48, { multiHit: true, slice: true }, "Chém liên hoàn hai tia ánh sáng kim loại không thể né tránh."],
    ["shift_gear", "Chuyển Số Tăng Tốc (Shift Gear)", "steel", "status", 0, 100, 10, 0, 36, { type: "self_stat", stats: { atk: 1, spe: 2 } }, "Xoay bánh răng cơ khí tăng +1 Công Vật Lý và +2 Tốc Độ!"],
    ["sunsteel_strike", "Nhật Luân Cương Kích (Sunsteel Strike)", "steel", "physical", 100, 100, 5, 0, 52, null, "Lao tới với hào quang mặt trời rực cháy xuyên phá đặc tính phòng thủ."],
    ["gyro_ball", "Cầu Xoay Tốc Độ (Gyro Ball)", "steel", "physical", 80, 100, 5, 0, 26, null, "Xoay tròn với tốc độ cao tấn công đối thủ."],

    // === 18. FAIRY (TIÊN) — 16 chiêu ===
    ["fairy_wind", "Gió Tiên (Fairy Wind)", "fairy", "special", 45, 100, 30, 0, 1, null, "Thổi luồng gió phép màu tấn công đối thủ."],
    ["disarming_voice", "Tiếng Hát Mê Hồn (Disarming Voice)", "fairy", "special", 50, 100, 20, 0, 12, { sound: true }, "Phát âm thanh du dương công kích không bao giờ trượt."],
    ["draining_kiss", "Nụ Hôn Hút Lực (Draining Kiss)", "fairy", "special", 60, 100, 15, 0, 20, { type: "drain", ratio: 0.75 }, "Hút sinh lực cực mạnh, hồi tới 75% lượng sát thương gây ra!"],
    ["spirit_break", "Phá Hồn Chưởng (Spirit Break)", "fairy", "physical", 75, 100, 15, 0, 28, { type: "target_stat_hit", stats: { spa: -1 }, chance: 1.0 }, "Đòn đánh tinh linh chắc chắn giảm SpA đối thủ -1 bậc."],
    ["dazzling_gleam", "Ánh Sáng Rực Rỡ (Dazzling Gleam)", "fairy", "special", 80, 100, 10, 0, 32, null, "Tỏa ra vầng hào quang chói lòa công kích mục tiêu."],
    ["play_rough", "Vờn Đùa Mạnh Bạo (Play Rough)", "fairy", "physical", 90, 90, 10, 0, 36, { type: "target_stat_hit", stats: { atk: -1 }, chance: 0.10 }, "Lao vào tấn công dồn dập; 10% giảm Công Vật lý địch."],
    ["moonblast", "Nguyệt Quang Pháo (Moonblast)", "fairy", "special", 95, 100, 15, 0, 40, { type: "target_stat_hit", stats: { spa: -1 }, chance: 0.30 }, "Mượn sức mạnh ánh trăng bắn đòn cực mạnh; 30% giảm SpA địch."],
    ["fleur_cannon", "Bách Hoa Thần Pháo (Fleur Cannon)", "fairy", "special", 130, 90, 5, 0, 56, { type: "self_stat_hit", stats: { spa: -2 }, chance: 1.0 }, "Bắn chùm sáng hoa tiên uy lực 130 rồi giảm SpA -2 bậc."],
    ["magical_torque", "Tinh Linh Xung Kích (Magical Torque)", "fairy", "physical", 100, 100, 10, 0, 48, null, "Đòn xung kích phép màu tốc độ cao."],
    ["moonlight", "Ánh Trăng Chữa Lành (Moonlight)", "fairy", "status", 0, 100, 5, 0, 26, { type: "heal", ratio: 0.50, weatherScaled: true }, "Tắm trong ánh trăng huyền ảo hồi 50% HP tối đa (66% khi trời Nắng)."],
    ["misty_terrain", "Địa Hình Sương Mù Tiên (Misty Terrain)", "fairy", "status", 0, 100, 10, 0, 22, { type: "terrain", terrain: "misty", turns: 5 }, "Phủ Sương Mù 5 lượt: giảm nửa sát thương hệ Rồng và chống mọi trạng thái."],
    ["charm", "Ánh Mắt Mê Hoặc (Charm)", "fairy", "status", 0, 100, 20, 0, 16, { type: "target_stat", stats: { atk: -2 } }, "Ánh mắt đáng yêu khiến Công Vật Lý địch giảm ngay -2 bậc."],
    ["alluring_voice", "Thanh Âm Quyến Rũ (Alluring Voice)", "fairy", "special", 80, 100, 10, 0, 34, { sound: true }, "Giọng hát mê hoặc gây sát thương chuẩn xác bằng sóng âm."],
    ["springtide_storm", "Xuân Triều Bão Tố (Springtide Storm)", "fairy", "special", 100, 85, 5, 0, 50, { type: "target_stat_hit", stats: { atk: -1 }, chance: 0.30 }, "Bão hoa mùa xuân cuồn cuộn; 30% giảm Công Vật Lý đối thủ."],
    ["aromatic_mist", "Hương Thơm Tinh Khiết (Aromatic Mist)", "fairy", "status", 0, 100, 20, 0, 24, { type: "self_stat", stats: { spd: 2 } }, "Lan tỏa hương hoa giúp tăng +2 bậc Thủ Đặc Biệt."],
    ["misty_explosion", "Sương Tiên Bùng Nổ (Misty Explosion)", "fairy", "special", 100, 100, 5, 0, 46, { type: "terrain_boost", terrain: "misty", mult: 1.5 }, "Kích nổ tinh chất sương mù (+50% uy lực trên Địa Hình Sương Mù)."]
  ];

  var MOVES = {};
  var MOVES_BY_TYPE = {};
  for (var tIdx = 0; tIdx < TYPES_ORDER.length; tIdx++) {
    MOVES_BY_TYPE[TYPES_ORDER[tIdx]] = [];
  }

  for (var mIdx = 0; mIdx < RAW_MOVES.length; mIdx++) {
    var rm = RAW_MOVES[mIdx];
    var parenPos = rm[1].indexOf(" (");
    var shortName = parenPos > 0 ? rm[1].slice(0, parenPos) : rm[1];
    var moveObj = {
      id: rm[0],
      name: rm[1],
      shortName: shortName,
      type: rm[2],
      category: rm[3],
      power: rm[4],
      accuracy: rm[5],
      pp: rm[6],
      priority: rm[7],
      minLv: rm[8],
      effect: rm[9],
      desc: rm[10]
    };
    MOVES[moveObj.id] = moveObj;
    MOVES_BY_TYPE[moveObj.type].push(moveObj);
  }

  // Đồng bộ hệ & mô tả cho 36 Bí Kíp Võ Học (TMS) từ kho MOVES
  for (var tmKey in TMS) {
    if (Object.prototype.hasOwnProperty.call(TMS, tmKey)) {
      var tmObj = TMS[tmKey];
      var tmMove = MOVES[tmObj.moveId];
      if (tmMove) {
        tmObj.type = tmMove.type;
        tmObj.desc = "Truyền thụ chiêu [" + tmMove.name + "] (" + (TYPES_META[tmMove.type] ? TYPES_META[tmMove.type].name : tmMove.type) + "): " + tmMove.desc;
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. BỘ CHỌN CHIÊU THÔNG MINH CHO CẢ 1.025 LOÀI (CÓ COVERAGE COMPETITIVE!)
  // --------------------------------------------------------------------------
  // Bản đồ hệ phủ (Coverage) khắc chế trực tiếp từng hệ thiên địch
  var COUNTER_MOVE_TYPES = {
    normal:   ["fighting"],
    fire:     ["water", "ground", "rock"],
    water:    ["electric", "grass", "ice"], // freeze_dry cũng siêu hiệu quả!
    grass:    ["fire", "ice", "flying", "poison", "bug"],
    electric: ["ground"],
    ice:      ["fire", "fighting", "rock", "steel"],
    fighting: ["fairy", "psychic", "flying"],
    poison:   ["ground", "psychic"],
    ground:   ["water", "grass", "ice"],
    flying:   ["electric", "ice", "rock"],
    psychic:  ["dark", "ghost", "bug"],
    bug:      ["fire", "flying", "rock"],
    rock:     ["water", "grass", "fighting", "ground", "steel"],
    ghost:    ["dark", "ghost"],
    dragon:   ["ice", "fairy", "dragon"],
    dark:     ["fighting", "fairy", "bug"],
    steel:    ["fire", "fighting", "ground"],
    fairy:    ["steel", "poison"]
  };

  function scoreOffensiveMove(move, level, preferCat, isCompetitive) {
    if (move.category === "status" || move.power <= 0) return -999;
    // Cho phép vượt nhẹ minLv ở chế độ Competitive hoặc cao cấp
    var lvAllowance = isCompetitive ? 10 : 0;
    if (move.minLv > level + lvAllowance) return -500;
    var accFactor = (move.accuracy || 100) / 100;
    var score = move.power * accFactor;
    if (move.category === preferCat) score += 28;
    else if (preferCat === "mixed") score += 16;
    if (isCompetitive) {
      // Đấu thủ thế giới chuộng độ chính xác cao & không thích tự giảm SpA quá sớm nếu có chiêu 90-100 ổn định
      if (move.accuracy < 85) score -= 18;
      if (move.effect && move.effect.type === "self_stat_hit" && move.effect.stats && move.effect.stats.spa < 0) {
        score -= 10;
      }
      if (move.effect && move.effect.type === "drain") score += 8;
      if (move.priority > 0) score += 6;
    } else {
      // Loài cấp thấp chưa dùng ngay tuyệt kỹ lv50
      score -= Math.max(0, move.minLv - level) * 4;
    }
    return score;
  }

  function pickBestMoveOfType(type, level, preferCat, isCompetitive, excludeIds, wantPriority) {
    var list = MOVES_BY_TYPE[type] || [];
    var best = null;
    var bestScore = -9999;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (excludeIds[m.id]) continue;
      if (m.category === "status") continue;
      if (wantPriority && m.priority <= 0) continue;
      var s = scoreOffensiveMove(m, level, preferCat, isCompetitive);
      if (s > bestScore) {
        bestScore = s;
        best = m;
      }
    }
    // Fallback chiêu sơ cấp nhất của hệ nếu level rất thấp
    if (!best && !wantPriority) {
      for (var j = 0; j < list.length; j++) {
        var m2 = list[j];
        if (!excludeIds[m2.id] && m2.category !== "status") {
          if (!best || m2.minLv < best.minLv) best = m2;
        }
      }
    }
    return best;
  }

  function pickTacticalStatusMove(species, level, preferCat, isCompetitive, excludeIds) {
    var stats = species.stats || [60, 60, 60, 60, 60, 60];
    var hp = stats[0], atk = stats[1], def = stats[2], spa = stats[3], spd = stats[4], spe = stats[5];
    var bulk = hp + def + spd;
    var types = species.types || ["normal"];
    var candidates = [];

    // 1. Ưu tiên chiêu status bản hệ của loài
    for (var ti = 0; ti < types.length; ti++) {
      var tList = MOVES_BY_TYPE[types[ti]] || [];
      for (var j = 0; j < tList.length; j++) {
        var sm = tList[j];
        if (sm.category === "status" && !excludeIds[sm.id] && (isCompetitive || sm.minLv <= level + 4)) {
          candidates.push(sm);
        }
      }
    }

    // 2. Chọn chiêu chiến thuật tối ưu theo archetype khi Competitive hoặc thiếu status hợp vai trò
    var desiredIds = [];
    if (bulk >= 255 && Math.max(atk, spa) < 115) {
      // Tank / Phòng ngự -> Hồi phục hoặc Toxic / Will-O-Wisp / Calm Mind
      desiredIds = ["recover", "roost", "moonlight", "synthesis", "shore_up", "toxic", "will_o_wisp", "thunder_wave", "calm_mind", "iron_defense"];
    } else if (preferCat === "physical") {
      desiredIds = (types.indexOf("dragon") >= 0)
        ? ["dragon_dance", "swords_dance", "bulk_up", "coil", "thunder_wave"]
        : ["swords_dance", "dragon_dance", "bulk_up", "coil", "agility", "will_o_wisp", "thunder_wave"];
    } else {
      desiredIds = (types.indexOf("bug") >= 0)
        ? ["quiver_dance", "nasty_plot", "calm_mind", "recover"]
        : ["nasty_plot", "calm_mind", "quiver_dance", "shell_smash", "recover", "will_o_wisp", "thunder_wave", "spore"];
    }

    // Ưu tiên status có trong candidates mà hợp vai trò (VD không cho con Special dùng Swords Dance!)
    for (var d = 0; d < desiredIds.length; d++) {
      var id = desiredIds[d];
      for (var c = 0; c < candidates.length; c++) {
        if (candidates[c].id === id) return candidates[c];
      }
    }

    // Nếu Competitive: chọn ngay chiêu tối ưu theo archetype kể cả ngoài hệ để AI thật hiểm!
    if (isCompetitive) {
      for (var d2 = 0; d2 < desiredIds.length; d2++) {
        var mv = MOVES[desiredIds[d2]];
        if (!mv || excludeIds[mv.id]) continue;
        // Kiểm tra độ hợp lý cơ bản
        if (mv.id === "quiver_dance" && types.indexOf("bug") < 0 && types.indexOf("fairy") < 0 && types.indexOf("grass") < 0) continue;
        if (mv.id === "dragon_dance" && types.indexOf("dragon") < 0 && types.indexOf("water") < 0 && types.indexOf("rock") < 0 && types.indexOf("dark") < 0 && types.indexOf("fire") < 0) continue;
        if (mv.id === "spore" && types.indexOf("grass") < 0 && types.indexOf("bug") < 0) continue;
        if (mv.id === "shell_smash" && types.indexOf("water") < 0 && types.indexOf("rock") < 0) continue;
        return mv;
      }
    }

    // Nếu không Competitive: dùng candidate phù hợp hoặc chọn chiêu status cơ bản theo loại
    for (var c2 = 0; c2 < candidates.length; c2++) {
      var cm = candidates[c2];
      var eff = cm.effect;
      if (eff && eff.type === "self_stat" && eff.stats) {
        if (preferCat === "special" && eff.stats.atk && !eff.stats.spa) continue;
        if (preferCat === "physical" && eff.stats.spa && !eff.stats.atk) continue;
      }
      return cm;
    }

    // Fallback theo thiên hướng
    if (preferCat === "physical") return MOVES.swords_dance && !excludeIds.swords_dance && level >= 20 ? MOVES.swords_dance : MOVES.bulk_up;
    return MOVES.calm_mind && !excludeIds.calm_mind ? MOVES.calm_mind : MOVES.recover;
  }

  function findWeaknessCounterTypes(defenderTypes) {
    // Tìm những hệ gây 4× hoặc 2× vào loài này, rồi trả về các hệ đòn tấn công khắc ngược lại chúng!
    var threats = [];
    for (var i = 0; i < TYPES_ORDER.length; i++) {
      var t = TYPES_ORDER[i];
      var mult = getTypeEffectiveness(t, defenderTypes);
      if (mult >= 2) {
        threats.push({ type: t, mult: mult });
      }
    }
    threats.sort(function (a, b) { return b.mult - a.mult; });

    var counterWeight = {};
    for (var j = 0; j < threats.length; j++) {
      var th = threats[j];
      var counters = COUNTER_MOVE_TYPES[th.type] || [];
      for (var k = 0; k < counters.length; k++) {
        var ct = counters[k];
        if (defenderTypes.indexOf(ct) >= 0) continue; // đã có STAB rồi
        counterWeight[ct] = (counterWeight[ct] || 0) + (th.mult >= 4 ? 5 : 2);
      }
    }
    var ranked = Object.keys(counterWeight).sort(function (a, b) {
      return counterWeight[b] - counterWeight[a];
    });
    if (!ranked.length) {
      // Nếu hầu như không sợ hệ nào (VD Electric thuần chỉ sợ Ground -> Water/Ice/Grass; hoặc Normal -> Fighting/Dark)
      ranked = ["ground", "ice", "fighting", "fire", "rock", "dark", "fairy"];
    }
    return ranked;
  }

  // Các chiêu ưu tiên mạnh cho Competitive
  var PRIORITY_BY_CAT = {
    physical: ["extreme_speed", "first_impression", "sucker_punch", "jet_punch", "bullet_punch", "mach_punch", "aqua_jet", "ice_shard", "shadow_sneak", "accelerock", "quick_attack"],
    special:  ["vacuum_wave"]
  };

  /**
   * Trả về mảng đúng 4 đối tượng chiêu thức cho loài speciesId ở cấp level.
   * @param {number} speciesId (1..1025)
   * @param {number} level (1..100)
   * @param {boolean|object} isCompetitiveOrOpts boolean hoặc { isCompetitive, heldItem }
   */
  function getMovesForSpecies(speciesId, level, isCompetitiveOrOpts) {
    var byId = global.PKVN_POKEMON_BY_ID || {};
    var sp = byId[speciesId] || {
      id: speciesId || 1,
      name: "Pokémon",
      types: ["normal"],
      stats: [60, 60, 60, 60, 60, 60]
    };
    var lv = Math.max(1, Math.min(100, Math.floor(level || 5)));
    var isComp = false;
    var heldItemId = null;
    if (typeof isCompetitiveOrOpts === "object" && isCompetitiveOrOpts !== null) {
      isComp = !!isCompetitiveOrOpts.isCompetitive;
      heldItemId = isCompetitiveOrOpts.heldItem || null;
    } else {
      isComp = !!isCompetitiveOrOpts;
    }

    var heldInfo = getHeldItem(heldItemId);
    var disallowStatus = !!(heldInfo && (heldInfo.blocksStatusMoves || heldInfo.effectType === "choice"));

    var stats = sp.stats || [60, 60, 60, 60, 60, 60];
    var atk = stats[1], spa = stats[3], spe = stats[5];
    var preferCat = Math.abs(atk - spa) <= 10 ? "mixed" : (atk > spa ? "physical" : "special");
    if (heldInfo && heldInfo.effectType === "choice") {
      if (heldInfo.stat === "atk") preferCat = "physical";
      if (heldInfo.stat === "spa") preferCat = "special";
    }

    var types = (sp.types && sp.types.length) ? sp.types : ["normal"];
    var chosen = [];
    var used = {};

    function addMove(mv) {
      if (!mv || used[mv.id] || chosen.length >= 4) return false;
      used[mv.id] = true;
      chosen.push(mv);
      return true;
    }

    // Slot 1: STAB chủ lực của hệ 1
    addMove(pickBestMoveOfType(types[0], lv, preferCat, isComp, used, false));

    // Slot 2: STAB hệ 2 (nếu song hệ) hoặc STAB ưu tiên / STAB bổ trợ của hệ 1
    if (types.length > 1) {
      addMove(pickBestMoveOfType(types[1], lv, preferCat, isComp, used, false));
    } else {
      // Thử tìm chiêu ưu tiên cùng hệ trước nếu lv >= 14
      var prioStab = (lv >= 12) ? pickBestMoveOfType(types[0], lv, preferCat, isComp, used, true) : null;
      if (prioStab && isComp && preferCat !== "special") {
        addMove(prioStab);
      } else if (!isComp && lv < 16) {
        addMove(pickBestMoveOfType("normal", lv, preferCat, false, used, false));
      } else {
        // Chọn coverage phụ khác hệ để bộ chiêu đa dạng
        var countersEarly = findWeaknessCounterTypes(types);
        var covFirst = countersEarly[(sp.id) % Math.min(3, countersEarly.length)] || "normal";
        addMove(pickBestMoveOfType(covFirst, lv, preferCat, isComp, used, false));
      }
    }

    // Slot 3: Coverage khắc chế hệ thiên địch (đặc biệt tối ưu khi isCompetitive)
    var counterTypes = findWeaknessCounterTypes(types);
    if (isComp) {
      // Đấu thủ cao cấp lấy đúng hệ khắc thiên địch #1
      for (var ci = 0; ci < counterTypes.length && chosen.length < 3; ci++) {
        var cmv = pickBestMoveOfType(counterTypes[ci], lv, preferCat, true, used, false);
        if (cmv) addMove(cmv);
      }
    } else if (lv < 22) {
      // Cấp thấp (< 22): ưu tiên hệ tự nhiên gần gũi thay vì hệ nguyên tố đối nghịch trực tiếp
      var naturalEarlyPool = {
        fire: ["fighting", "ground", "rock", "dark", "dragon"],
        water: ["ice", "normal", "ground", "flying", "psychic"],
        grass: ["poison", "ground", "fairy", "bug", "rock"],
        electric: ["steel", "normal", "normal", "fairy", "flying"]
      };
      var natList = naturalEarlyPool[types[0]] || ["normal", "fighting", "dark", "ground", "rock"];
      var natT = natList[sp.id % natList.length];
      if (!MOVES_BY_TYPE[natT]) natT = "normal";
      addMove(pickBestMoveOfType(natT, lv, preferCat, false, used, false));
    } else {
      // Hoang dã / cấp trung-cao: chọn 1 chiêu phủ hệ hợp lý theo ID loài (deterministic)
      var pickIdx = sp.id % Math.max(1, Math.min(4, counterTypes.length));
      var covT = counterTypes[pickIdx] || "normal";
      addMove(pickBestMoveOfType(covT, lv, preferCat, false, used, false));
    }

    // Slot 4: Chiến thuật (Setup/Hồi phục/Trạng thái) hoặc Priority/Coverage nếu cầm Choice/Assault Vest
    if (!disallowStatus && (isComp || lv >= 18)) {
      // Nếu là attacker nhanh/vật lý có chiêu priority mạnh và không cần setup ở 35% loài -> gắn priority cực hiểm
      var wantPrio = isComp && preferCat === "physical" && (sp.id % 3 === 0);
      if (wantPrio) {
        // Tìm chiêu ưu tiên bản hệ trước, rồi đến extreme_speed / sucker_punch
        var myPrio = pickBestMoveOfType(types[0], lv, "physical", true, used, true)
          || (types[1] ? pickBestMoveOfType(types[1], lv, "physical", true, used, true) : null);
        if (!myPrio) {
          var prioPool = PRIORITY_BY_CAT.physical;
          for (var pi = 0; pi < prioPool.length; pi++) {
            var pm = MOVES[prioPool[pi]];
            if (pm && !used[pm.id] && (pm.type === types[0] || pm.type === types[1] || pm.id === "sucker_punch" || pm.id === "quick_attack")) {
              myPrio = pm;
              break;
            }
          }
        }
        if (myPrio) addMove(myPrio);
      }
      if (chosen.length < 4) {
        addMove(pickTacticalStatusMove(sp, lv, preferCat, isComp, used));
      }
    } else if (disallowStatus) {
      // Cầm Choice Band/Specs/Scarf hoặc Assault Vest: bắt buộc đủ 4 chiêu công phủ kín hệ!
      for (var ci2 = 0; ci2 < counterTypes.length && chosen.length < 4; ci2++) {
        var cmv2 = pickBestMoveOfType(counterTypes[ci2], lv, preferCat, true, used, false);
        if (cmv2) addMove(cmv2);
      }
    }

    // Bảo đảm LUÔN đủ 4 chiêu không trùng lặp cho mọi loài ở mọi cấp độ 1..100
    var fallbackTypes = [types[0], types[1] || "normal", "normal", "dark", "ground", "ice", "fighting"];
    for (var fi = 0; fi < fallbackTypes.length && chosen.length < 4; fi++) {
      var ft = fallbackTypes[fi];
      if (!ft) continue;
      var fList = MOVES_BY_TYPE[ft] || [];
      for (var fj = 0; fj < fList.length && chosen.length < 4; fj++) {
        var fm = fList[fj];
        if (!used[fm.id] && (!disallowStatus || fm.category !== "status")) {
          addMove(fm);
        }
      }
    }

    return chosen.slice(0, 4);
  }

  // --------------------------------------------------------------------------
  // GẮN VÀO window.PKVN_BATTLE
  // --------------------------------------------------------------------------
  PKVN_BATTLE.TYPES_ORDER = TYPES_ORDER;
  PKVN_BATTLE.TYPES_META = TYPES_META;
  PKVN_BATTLE.TYPE_CHART = TYPE_CHART;
  PKVN_BATTLE.getTypeEffectiveness = getTypeEffectiveness;
  PKVN_BATTLE.getEffectivenessLabel = getEffectivenessLabel;
  PKVN_BATTLE.NATURES = NATURES;
  PKVN_BATTLE.NATURE_IDS = NATURE_IDS;
  PKVN_BATTLE.getNatureMultiplier = getNatureMultiplier;
  PKVN_BATTLE.STATUS_META = STATUS_META;
  PKVN_BATTLE.ABILITIES = ABILITIES;
  PKVN_BATTLE.getAbilityInfo = getAbilityInfo;
  PKVN_BATTLE.POKEBALLS = POKEBALLS;
  PKVN_BATTLE.CONSUMABLES = CONSUMABLES;
  PKVN_BATTLE.EVO_STONES = EVO_STONES;
  PKVN_BATTLE.MINTS = MINTS;
  PKVN_BATTLE.VITAMINS = VITAMINS;
  PKVN_BATTLE.TMS = TMS;
  PKVN_BATTLE.getTMInfo = getTMInfo;
  PKVN_BATTLE.canPokemonLearnTM = canPokemonLearnTM;
  PKVN_BATTLE.getTMCompatibilityDetail = getTMCompatibilityDetail;
  PKVN_BATTLE.getCuisineItem = getCuisineItem;
  PKVN_BATTLE.HELD_ITEMS = HELD_ITEMS;
  PKVN_BATTLE.getHeldItem = getHeldItem;
  PKVN_BATTLE.getItemInfo = getItemInfo;
  PKVN_BATTLE.MOVES = MOVES;
  PKVN_BATTLE.MOVES_BY_TYPE = MOVES_BY_TYPE;
  PKVN_BATTLE.getMovesForSpecies = getMovesForSpecies;

  global.PKVN_BATTLE = PKVN_BATTLE;
})(typeof window !== "undefined" ? window : globalThis);
