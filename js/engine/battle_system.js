/* ============================================================================
 * POKÉMON VIỆT NAM 2.5D — Hệ Thống Chiến Đấu V2.0 (Abilities, Thời Tiết, Địa Hình,
 * Bẫy Sân, Linh Khí Đất Việt, Boss 2 Pha, Tiến Hóa 8 Điều Kiện & AI 5 Tầng)
 * Tệp: js/engine/battle_system.js
 * Mở rộng: window.PKVN_BATTLE
 * Yêu cầu nạp sau: js/data/pokemon_1025.js & js/engine/moves_and_types.js
 * ============================================================================ */
(function (global) {
  "use strict";

  var PKVN_BATTLE = global.PKVN_BATTLE || {};
  var _uidCounter = 1;

  function makeUid(speciesId) {
    _uidCounter += 1;
    var ts = Date.now().toString(36);
    var rnd = Math.floor(Math.random() * 1679616).toString(36);
    return "pk_" + speciesId + "_" + ts + "_" + _uidCounter + "_" + rnd;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function normalizeChance(rawChance, fallback) {
    if (rawChance === undefined || rawChance === null) return fallback;
    var c = Number(rawChance);
    if (isNaN(c)) return fallback;
    return c > 1 ? c / 100 : c;
  }

  function getSpecies(speciesId) {
    var byId = global.PKVN_POKEMON_BY_ID || {};
    var sp = byId[speciesId];
    if (sp) return sp;
    return {
      id: speciesId || 1,
      slug: "pokemon-" + (speciesId || 1),
      name: "Pokémon #" + (speciesId || 1),
      types: ["normal"],
      stats: [60, 60, 60, 60, 60, 60],
      bst: 360,
      abilities: ["inner-focus"],
      evoFrom: null,
      evoTo: [],
      catchRate: 120,
      tier: "common",
      baseExp: 100,
      atlas: [0, 0, 0]
    };
  }

  function getAbilityData(slug) {
    if (PKVN_BATTLE.getAbilityInfo) {
      return PKVN_BATTLE.getAbilityInfo(slug);
    }
    return {
      id: slug || "combat-instinct",
      name: slug || "Bản Năng Chiến Đấu",
      enName: slug || "Combat Instinct",
      desc: "Tăng nhẹ 5% uy lực STAB và giảm 5% sát thương nhận vào.",
      hooks: { stabBonus: 1.05, dmgTakenMult: 0.95, isFallback: true }
    };
  }

  function getStageMultiplier(stage) {
    var s = clamp(Math.floor(stage || 0), -6, 6);
    if (s >= 0) return (2 + s) / 2;
    return 2 / (2 - s);
  }

  function calcExpForLevel(level) {
    var lv = clamp(Math.floor(level || 1), 1, 100);
    if (lv <= 1) return 0;
    return Math.floor(Math.pow(lv, 3) * 0.85);
  }

  function buildMoveEntry(moveOrId) {
    var mv = (typeof moveOrId === "string")
      ? (PKVN_BATTLE.MOVES && PKVN_BATTLE.MOVES[moveOrId])
      : moveOrId;
    if (!mv) {
      mv = (PKVN_BATTLE.MOVES && PKVN_BATTLE.MOVES.tackle) || {
        id: "tackle", name: "Húc Mạnh (Tackle)", shortName: "Húc Mạnh",
        type: "normal", category: "physical", power: 40, accuracy: 100, pp: 35, priority: 0, effect: null, desc: ""
      };
    }
    return {
      id: mv.id,
      name: mv.name,
      shortName: mv.shortName || mv.name,
      type: mv.type,
      category: mv.category,
      power: mv.power,
      accuracy: mv.accuracy,
      pp: mv.pp,
      maxPp: mv.pp,
      priority: mv.priority || 0,
      effect: mv.effect || null,
      desc: mv.desc || ""
    };
  }

  // Bảng xếp hạng đặc tính thực chiến dùng cho world_S / tier_A
  var COMPETITIVE_ABILITY_PRIORITY = {
    "wonder-guard": 100,
    "huge-power": 98, "pure-power": 98,
    "intrepid-sword": 96, "dauntless-shield": 94,
    "orichalcum-pulse": 96, "hadron-engine": 96,
    "protosynthesis": 95, "quark-drive": 95,
    "supreme-overlord": 94, "good-as-gold": 94, "purifying-salt": 92,
    "drizzle": 93, "drought": 93, "sand-stream": 90, "snow-warning": 88,
    "electric-surge": 91, "grassy-surge": 90, "psychic-surge": 91, "misty-surge": 88,
    "multiscale": 94, "shadow-shield": 95, "magic-guard": 93, "magic-bounce": 92,
    "speed-boost": 93, "intimidate": 92, "regenerator": 92, "unaware": 90,
    "prankster": 90, "adaptability": 90, "technician": 89, "sheer-force": 89,
    "tough-claws": 88, "sharpness": 88, "pixilate": 88, "aerilate": 88, "refrigerate": 88, "galvanize": 88,
    "moxie": 88, "beast-boost": 88, "soul-heart": 88,
    "guts": 86, "marvel-scale": 84, "poison-heal": 87, "sturdy": 85,
    "levitate": 87, "earth-eater": 88, "flash-fire": 84, "water-absorb": 84, "volt-absorb": 84,
    "sap-sipper": 84, "storm-drain": 85, "lightning-rod": 85, "motor-drive": 85,
    "swift-swim": 85, "chlorophyll": 85, "sand-rush": 85, "slush-rush": 84,
    "thick-fat": 85, "filter": 84, "solid-rock": 84, "prism-armor": 87,
    "mold-breaker": 84, "serene-grace": 84, "skill-link": 83, "unseen-fist": 86,
    "triage": 85, "gale-wings": 83, "defiant": 84, "competitive": 84,
    "clear-body": 80, "white-smoke": 78, "inner-focus": 79, "natural-cure": 82,
    "contrary": 89, "simple": 85, "tinted-lens": 86, "scrappy": 83,
    "ice-scales": 88, "fur-coat": 88, "fluffy": 84, "thermal-exchange": 82,
    "rough-skin": 83, "iron-barbs": 83, "flame-body": 80, "static": 79,
    "strong-jaw": 82, "iron-fist": 80, "mega-launcher": 82, "rock-head": 82,
    "compound-eyes": 80, "no-guard": 82, "sniper": 78, "super-luck": 78,
    "dry-skin": 82, "analytic": 80, "download": 83, "stamina": 82, "pressure": 74
  };

  function pickAbilityForSpecies(sp, tierKey, isCompetitive, rng) {
    var pool = Array.isArray(sp && sp.abilities) ? sp.abilities.filter(Boolean) : [];
    if (!pool.length) {
      var fallbackByType = {
        fire: "blaze", water: "torrent", grass: "overgrow", bug: "swarm",
        electric: "static", rock: "sturdy", steel: "clear-body", dragon: "multiscale",
        ghost: "levitate", psychic: "inner-focus", ice: "ice-body", fighting: "guts",
        poison: "poison-point", ground: "sand-veil", flying: "keen-eye", dark: "intimidate",
        fairy: "pixilate", normal: "inner-focus"
      };
      var t0 = (sp && sp.types && sp.types[0]) || "normal";
      return fallbackByType[t0] || "inner-focus";
    }
    if (tierKey === "world_S" || tierKey === "tier_A" || isCompetitive) {
      var bestSlug = pool[0];
      var bestScore = -1;
      for (var i = 0; i < pool.length; i++) {
        var slug = String(pool[i]).toLowerCase();
        var sc = COMPETITIVE_ABILITY_PRIORITY[slug];
        if (sc === undefined) {
          sc = (PKVN_BATTLE.ABILITIES && PKVN_BATTLE.ABILITIES[slug]) ? 65 : 40;
        }
        if (sc > bestScore) {
          bestScore = sc;
          bestSlug = pool[i];
        }
      }
      return bestSlug;
    }
    return pool[Math.floor(rng() * pool.length)];
  }

  // --------------------------------------------------------------------------
  // 1. TÍNH CHỈ SỐ & KHỞI TẠO THỰC THỂ POKÉMON (1.025 LOÀI)
  // --------------------------------------------------------------------------
  function recalculateStats(mon, preserveHpDelta) {
    if (!mon) return mon;
    var sp = getSpecies(mon.speciesId);
    var base = sp.stats || [60, 60, 60, 60, 60, 60];
    var lv = clamp(Math.floor(mon.level || 1), 1, 100);
    mon.level = lv;
    var ivs = mon.ivs || { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };
    var evs = mon.evs || { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };

    var oldMaxHp = mon.maxHp || 0;
    var newMaxHp = Math.floor(((2 * base[0] + (ivs.hp || 0) + Math.floor((evs.hp || 0) / 4)) * lv) / 100) + lv + 10;
    if (newMaxHp < 12) newMaxHp = 12;

    var statKeys = ["atk", "def", "spa", "spd", "spe"];
    var computed = {};
    for (var i = 0; i < statKeys.length; i++) {
      var k = statKeys[i];
      var b = base[i + 1];
      var raw = Math.floor(((2 * b + (ivs[k] || 0) + Math.floor((evs[k] || 0) / 4)) * lv) / 100) + 5;
      var nMult = PKVN_BATTLE.getNatureMultiplier ? PKVN_BATTLE.getNatureMultiplier(mon.nature, k) : 1.0;
      computed[k] = Math.max(5, Math.floor(raw * nMult));
    }

    mon.maxHp = newMaxHp;
    mon.computedStats = computed;
    mon.types = sp.types ? sp.types.slice() : ["normal"];
    mon.atlas = sp.atlas ? sp.atlas.slice() : [0, 0, 0];
    mon.name = sp.name;
    mon.tier = sp.tier || "common";
    mon.nextLevelExp = lv >= 100 ? calcExpForLevel(100) : calcExpForLevel(lv + 1);

    if (mon.currentHp === undefined || mon.currentHp === null) {
      mon.currentHp = newMaxHp;
    } else if (preserveHpDelta && oldMaxHp > 0 && mon.currentHp > 0) {
      var diff = newMaxHp - oldMaxHp;
      mon.currentHp = clamp(mon.currentHp + (diff > 0 ? diff : 0), 1, newMaxHp);
    } else {
      mon.currentHp = clamp(mon.currentHp, 0, newMaxHp);
    }
    return mon;
  }

  function pickOptimalCompetitiveBuild(sp, tierKey, rng) {
    var s = sp.stats || [60, 60, 60, 60, 60, 60];
    var hp = s[0], atk = s[1], def = s[2], spa = s[3], spd = s[4], spe = s[5];
    var bulk = hp + def + spd;
    var isPhys = atk >= spa;
    var isFast = spe >= 82;
    var isTank = bulk >= 265 && Math.max(atk, spa) < 110;

    var nature = "hardy";
    var evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    var ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    var heldItem = null;

    if (tierKey === "world_S" || tierKey === "tier_A") {
      var ivMin = tierKey === "world_S" ? 31 : 28;
      ivs = {
        hp: ivMin + Math.floor(rng() * (32 - ivMin)),
        atk: ivMin + Math.floor(rng() * (32 - ivMin)),
        def: ivMin + Math.floor(rng() * (32 - ivMin)),
        spa: ivMin + Math.floor(rng() * (32 - ivMin)),
        spd: ivMin + Math.floor(rng() * (32 - ivMin)),
        spe: ivMin + Math.floor(rng() * (32 - ivMin))
      };
      if (isTank) {
        nature = (def >= spd) ? "bold" : "calm";
        if (isPhys) nature = (def >= spd) ? "impish" : "careful";
        evs = { hp: 252, atk: 0, def: def >= spd ? 252 : 4, spa: 0, spd: def >= spd ? 4 : 252, spe: 0 };
        var tankItems = ["leftovers", "sitrus_berry", "rocky_helmet", "assault_vest"];
        heldItem = tankItems[sp.id % tankItems.length];
      } else if (isPhys) {
        nature = isFast ? "jolly" : "adamant";
        evs = isFast
          ? { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 }
          : { hp: 252, atk: 252, def: 0, spa: 0, spd: 4, spe: 0 };
        var physItems = isFast
          ? ["life_orb", "focus_sash", "choice_band", "choice_scarf", "lum_berry"]
          : ["life_orb", "choice_band", "assault_vest", "leftovers", "sitrus_berry"];
        heldItem = physItems[sp.id % physItems.length];
      } else {
        nature = isFast ? "timid" : "modest";
        evs = isFast
          ? { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 }
          : { hp: 252, atk: 0, def: 0, spa: 252, spd: 4, spe: 0 };
        var specItems = isFast
          ? ["life_orb", "focus_sash", "choice_specs", "choice_scarf", "expert_belt"]
          : ["life_orb", "choice_specs", "assault_vest", "leftovers", "sitrus_berry"];
        heldItem = specItems[sp.id % specItems.length];
      }
      if (tierKey === "tier_A" && rng() < 0.25) {
        heldItem = "sitrus_berry";
      }
    } else if (tierKey === "tier_B") {
      ivs = { hp: 25, atk: 25, def: 25, spa: 25, spd: 25, spe: 25 };
      evs = isPhys
        ? { hp: 80, atk: 180, def: 0, spa: 0, spd: 0, spe: 140 }
        : { hp: 80, atk: 0, def: 0, spa: 180, spd: 0, spe: 140 };
      nature = isPhys ? (isFast ? "jolly" : "adamant") : (isFast ? "timid" : "modest");
      var bItems = ["sitrus_berry", "expert_belt", "leftovers", "muscle_band", "wise_glasses"];
      heldItem = bItems[sp.id % bItems.length];
    } else if (tierKey === "tier_C") {
      ivs = { hp: 19, atk: 19, def: 19, spa: 19, spd: 19, spe: 19 };
      evs = { hp: 48, atk: 80, def: 40, spa: 80, spd: 40, spe: 80 };
      nature = isPhys ? "adamant" : "modest";
      heldItem = (sp.id % 2 === 0) ? "sitrus_berry" : null;
    } else if (tierKey === "tier_D") {
      ivs = { hp: 14, atk: 14, def: 14, spa: 14, spd: 14, spe: 14 };
      evs = { hp: 20, atk: 32, def: 20, spa: 32, spd: 20, spe: 32 };
      nature = "hardy";
      heldItem = null;
    } else {
      ivs = {
        hp: Math.floor(rng() * 32),
        atk: Math.floor(rng() * 32),
        def: Math.floor(rng() * 32),
        spa: Math.floor(rng() * 32),
        spd: Math.floor(rng() * 32),
        spe: Math.floor(rng() * 32)
      };
      var nList = PKVN_BATTLE.NATURE_IDS || ["hardy"];
      nature = nList[Math.floor(rng() * nList.length)];
    }

    return { ivs: ivs, evs: evs, nature: nature, heldItem: heldItem };
  }

  /**
   * Tạo thực thể Pokémon hoàn chỉnh từ speciesId (1..1025) & level (1..100).
   */
  function createPokemonInstance(speciesId, level, options) {
    var opts = options || {};
    var rng = typeof opts.rng === "function" ? opts.rng : Math.random;
    var sp = getSpecies(speciesId);
    var lv = clamp(Math.floor(level || 5), 1, 100);
    var compTier = opts.competitiveTier || "wild";
    var isCompetitive = (compTier === "world_S" || compTier === "tier_A" || compTier === "tier_B" || !!opts.isCompetitive);
    var preserveBuild = !!opts.preserveBuild;

    var build = pickOptimalCompetitiveBuild(sp, compTier, rng);
    var baseZeroEvs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    var baseMidIvs = { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 };

    var ivs = opts.ivs
      ? Object.assign({}, preserveBuild ? baseMidIvs : build.ivs, opts.ivs)
      : build.ivs;
    var evs = opts.evs
      ? Object.assign({}, preserveBuild ? baseZeroEvs : build.evs, opts.evs)
      : (preserveBuild ? Object.assign({}, baseZeroEvs) : build.evs);
    var nature = opts.nature || build.nature;
    var heldItem = (opts.heldItem !== undefined) ? opts.heldItem : (preserveBuild ? null : build.heldItem);
    var ability = opts.ability || pickAbilityForSpecies(sp, compTier, isCompetitive, rng);
    var friendship = (opts.friendship !== undefined && opts.friendship !== null)
      ? clamp(Math.floor(opts.friendship), 0, 255)
      : 75;

    var rawMoves;
    if (Array.isArray(opts.moves) && opts.moves.length > 0) {
      rawMoves = opts.moves.slice(0, 4);
    } else {
      rawMoves = PKVN_BATTLE.getMovesForSpecies
        ? PKVN_BATTLE.getMovesForSpecies(sp.id, lv, { isCompetitive: isCompetitive, heldItem: heldItem })
        : ["tackle"];
    }
    var moveList = [];
    for (var i = 0; i < rawMoves.length; i++) {
      moveList.push(buildMoveEntry(rawMoves[i]));
    }

    var isShiny = (opts.isShiny !== undefined) ? !!opts.isShiny : (rng() < 0.012);

    var mon = {
      uid: opts.uid || makeUid(sp.id),
      speciesId: sp.id,
      name: sp.name,
      nickname: opts.nickname || sp.name,
      types: sp.types ? sp.types.slice() : ["normal"],
      level: lv,
      exp: opts.exp !== undefined ? opts.exp : calcExpForLevel(lv),
      nextLevelExp: lv >= 100 ? calcExpForLevel(100) : calcExpForLevel(lv + 1),
      ivs: ivs,
      evs: evs,
      nature: nature,
      ability: ability,
      friendship: friendship,
      preserveBuild: preserveBuild,
      heldItem: heldItem,
      maxHp: 0,
      currentHp: null,
      computedStats: { atk: 10, def: 10, spa: 10, spd: 10, spe: 10 },
      moves: moveList,
      status: opts.status || null,
      sleepTurns: 0,
      isShiny: isShiny,
      caughtProvinceId: opts.caughtProvinceId || null,
      caughtDay: opts.caughtDay || null,
      competitiveTier: compTier,
      atlas: sp.atlas ? sp.atlas.slice() : [0, 0, 0],
      tier: sp.tier || "common"
    };

    recalculateStats(mon, false);
    if (opts.currentHp !== undefined && opts.currentHp !== null) {
      mon.currentHp = clamp(Math.floor(opts.currentHp), 0, mon.maxHp);
    }
    return mon;
  }

  function healPokemonFull(mon) {
    if (!mon) return mon;
    recalculateStats(mon, false);
    mon.currentHp = mon.maxHp;
    mon.status = null;
    mon.sleepTurns = 0;
    if (Array.isArray(mon.moves)) {
      for (var i = 0; i < mon.moves.length; i++) {
        mon.moves[i].pp = mon.moves[i].maxPp || 10;
      }
    }
    return mon;
  }

  // --------------------------------------------------------------------------
  // 2. KINH NGHIỆM, HỌC CHIÊU & TIẾN HÓA 8 ĐIỀU KIỆN (DỰA TRÊN evoTo)
  // --------------------------------------------------------------------------
  var ELEMENTAL_STONE_IDS = [
    "fire_stone", "water_stone", "thunder_stone", "leaf_stone",
    "ice_stone", "moon_stone", "sun_stone", "dawn_dusk_stone"
  ];

  function resolveTimeOfDayPeriod(context) {
    var ctx = context || {};
    var slotVal = ctx.timeOfDay;
    if (slotVal === undefined || slotVal === null) {
      if (global.PKVN_GAME && global.PKVN_GAME.state && global.PKVN_GAME.state.clock) {
        slotVal = global.PKVN_GAME.state.clock.slot;
      } else {
        slotVal = 0;
      }
    }
    if (typeof slotVal === "string") {
      var low = slotVal.toLowerCase();
      return (low === "night" || low === "đêm" || low === "3") ? "night" : "day";
    }
    return Number(slotVal) === 3 ? "night" : "day";
  }

  function hasMoveOfType(mon, reqType) {
    if (!reqType) return true;
    if (!mon || !Array.isArray(mon.moves)) return false;
    for (var i = 0; i < mon.moves.length; i++) {
      if (mon.moves[i] && mon.moves[i].type === reqType) return true;
    }
    return false;
  }

  function canEvolveNow(mon, itemId, context) {
    if (!mon) return { canEvolve: false, options: [] };
    var sp = getSpecies(mon.speciesId);
    var list = sp.evoTo || [];
    if (!list.length) return { canEvolve: false, options: [] };

    var currentPeriod = resolveTimeOfDayPeriod(context);
    var friendship = (mon.friendship !== undefined && mon.friendship !== null) ? mon.friendship : 75;
    var matches = [];

    for (var i = 0; i < list.length; i++) {
      var evo = list[i];
      if (!evo) continue;
      var target = getSpecies(evo.id);

      // Kiểm tra điều kiện thời gian nếu có
      if (evo.timeOfDay) {
        var reqPeriod = (evo.timeOfDay === "night" || evo.timeOfDay === 3) ? "night" : "day";
        if (currentPeriod !== reqPeriod) continue;
      }
      // Kiểm tra điều kiện chiêu thức cùng hệ nếu có
      if (evo.requireMoveType && !hasMoveOfType(mon, evo.requireMoveType)) {
        continue;
      }

      var ok = false;
      if (itemId) {
        if (itemId === "evo_stone") {
          ok = (evo.trigger === "evo_stone")
            || (ELEMENTAL_STONE_IDS.indexOf(evo.trigger) >= 0)
            || !!evo.altStone;
        } else if (ELEMENTAL_STONE_IDS.indexOf(itemId) >= 0) {
          ok = (evo.trigger === itemId || evo.altStone === itemId);
        } else if (itemId === "link_cord") {
          ok = (evo.trigger === "link_cord");
        } else {
          ok = (evo.trigger === itemId || evo.altStone === itemId);
        }
      } else {
        if (evo.trigger === "level" && (mon.level || 1) >= (evo.minLv || 1)) {
          ok = true;
        } else if (evo.trigger === "friendship" && friendship >= (evo.minFriendship || 160)) {
          ok = true;
        }
      }

      if (ok) {
        matches.push({
          id: evo.id,
          name: target.name,
          types: target.types,
          minLv: evo.minLv || 1,
          minFriendship: evo.minFriendship || null,
          timeOfDay: evo.timeOfDay || null,
          requireMoveType: evo.requireMoveType || null,
          trigger: evo.trigger
        });
      }
    }
    return {
      canEvolve: matches.length > 0,
      options: matches
    };
  }

  function refreshMovesOnGrowth(mon, isCompetitive, options) {
    var opts = options || {};
    var manualLearn = !!opts.manualLearn;
    var pendingOut = Array.isArray(opts.pendingOut) ? opts.pendingOut : null;
    if (!PKVN_BATTLE.getMovesForSpecies) return [];
    var recommended = PKVN_BATTLE.getMovesForSpecies(mon.speciesId, mon.level, {
      isCompetitive: !!isCompetitive,
      heldItem: mon.heldItem
    });
    var learned = [];
    if (!Array.isArray(mon.moves)) mon.moves = [];

    for (var i = 0; i < recommended.length; i++) {
      var cand = recommended[i];
      var exists = false;
      for (var j = 0; j < mon.moves.length; j++) {
        if (mon.moves[j] && mon.moves[j].id === cand.id) { exists = true; break; }
      }
      if (exists) continue;

      if (mon.moves.length < 4) {
        mon.moves.push(buildMoveEntry(cand));
        learned.push(cand);
      } else if (manualLearn) {
        if (pendingOut) {
          var alreadyPending = false;
          for (var p = 0; p < pendingOut.length; p++) {
            if (pendingOut[p] && pendingOut[p].id === cand.id) { alreadyPending = true; break; }
          }
          if (!alreadyPending) pendingOut.push(cand);
        }
      } else if (cand.power > 0) {
        var weakestIdx = -1;
        var weakestPow = 999;
        for (var k = 0; k < mon.moves.length; k++) {
          var cur = mon.moves[k];
          if (cur && cur.category !== "status" && cur.power < weakestPow) {
            weakestPow = cur.power;
            weakestIdx = k;
          }
        }
        if (weakestIdx >= 0 && cand.power >= weakestPow + 15) {
          mon.moves[weakestIdx] = buildMoveEntry(cand);
          learned.push(cand);
        }
      }
    }
    return learned;
  }

  function teachMoveToPokemon(mon, moveId, slotIndex) {
    if (!mon) return { ok: false, reason: "Không tìm thấy Pokémon." };
    var mv = (typeof moveId === "string")
      ? (PKVN_BATTLE.MOVES && PKVN_BATTLE.MOVES[moveId])
      : moveId;
    if (!mv) return { ok: false, reason: "Không tìm thấy chiêu thức cần học." };
    if (!Array.isArray(mon.moves)) mon.moves = [];

    for (var i = 0; i < mon.moves.length; i++) {
      if (mon.moves[i] && mon.moves[i].id === mv.id) {
        return { ok: false, alreadyKnown: true, reason: (mon.nickname || mon.name) + " đã thuộc chiêu " + mv.name + " rồi!" };
      }
    }

    var entry = buildMoveEntry(mv);
    if (mon.moves.length < 4 && (slotIndex === undefined || slotIndex === null || slotIndex < 0)) {
      mon.moves.push(entry);
      return {
        ok: true,
        slotIndex: mon.moves.length - 1,
        learnedMove: entry,
        replacedMove: null,
        message: (mon.nickname || mon.name) + " đã lĩnh hội chiêu " + entry.name + "!"
      };
    }

    var idx = Number(slotIndex);
    if (!isNaN(idx) && idx >= 0 && idx < mon.moves.length) {
      var oldMove = mon.moves[idx];
      mon.moves[idx] = entry;
      return {
        ok: true,
        slotIndex: idx,
        learnedMove: entry,
        replacedMove: oldMove,
        message: (mon.nickname || mon.name) + " đã thay " + (oldMove ? oldMove.shortName : "chiêu cũ") + " bằng " + entry.name + "!"
      };
    }

    return {
      ok: false,
      needsSlot: true,
      move: entry,
      reason: (mon.nickname || mon.name) + " đã có đủ 4 chiêu. Vui lòng chọn 1 ô chiêu (0–3) để thay thế."
    };
  }

  function getLearnableMovePool(speciesId, level) {
    var sp = getSpecies(speciesId);
    var lv = clamp(Math.floor(level || 50), 1, 100);
    var MOVES = PKVN_BATTLE.MOVES || {};
    var MOVES_BY_TYPE = PKVN_BATTLE.MOVES_BY_TYPE || {};
    var types = (sp.types && sp.types.length) ? sp.types : ["normal"];
    var stats = sp.stats || [60, 60, 60, 60, 60, 60];
    var preferCat = stats[1] >= stats[3] ? "physical" : "special";

    var pool = [];
    var seen = {};
    function pushMove(mv) {
      if (!mv || seen[mv.id]) return;
      seen[mv.id] = true;
      pool.push(mv);
    }

    // 1. 4 chiêu gợi ý chuẩn hiện tại
    if (PKVN_BATTLE.getMovesForSpecies) {
      var core = PKVN_BATTLE.getMovesForSpecies(sp.id, lv, { isCompetitive: true });
      for (var c = 0; c < core.length; c++) pushMove(core[c]);
    }

    // 2. Các chiêu bản hệ theo bậc cấp độ
    var maxLvAllow = Math.max(lv + 10, 26);
    for (var ti = 0; ti < types.length; ti++) {
      var list = MOVES_BY_TYPE[types[ti]] || [];
      for (var i = 0; i < list.length; i++) {
        var mv = list[i];
        if ((mv.minLv || 1) <= maxLvAllow) {
          pushMove(mv);
        }
      }
    }

    // 3. Chiêu chiến thuật & coverage hợp vai trò
    var tacticalByRole = preferCat === "physical"
      ? ["protect", "swords_dance", "u_turn", "knock_off", "earthquake", "rock_slide", "ice_punch", "fire_punch", "thunder_punch", "drain_punch"]
      : ["protect", "calm_mind", "volt_switch", "shadow_ball", "energy_ball", "ice_beam", "flamethrower", "thunderbolt", "dazzling_gleam", "toxic"];
    for (var k = 0; k < tacticalByRole.length && pool.length < 12; k++) {
      if (MOVES[tacticalByRole[k]]) pushMove(MOVES[tacticalByRole[k]]);
    }

    // 4. Đảm bảo tối thiểu 8 chiêu ngay cả ở cấp rất thấp
    if (pool.length < 8) {
      var fallbackOrder = [types[0], types[1] || "normal", "normal", "dark", "fighting"];
      for (var fi = 0; fi < fallbackOrder.length && pool.length < 10; fi++) {
        var fList = MOVES_BY_TYPE[fallbackOrder[fi]] || [];
        for (var fj = 0; fj < fList.length && pool.length < 10; fj++) {
          pushMove(fList[fj]);
        }
      }
    }

    return pool.slice(0, 12);
  }

  function applyEvGain(mon, evYieldObj) {
    if (!mon || !mon.evs || !evYieldObj) return;
    var keys = ["hp", "atk", "def", "spa", "spd", "spe"];
    var totalEv = 0;
    for (var i = 0; i < keys.length; i++) totalEv += (mon.evs[keys[i]] || 0);
    if (totalEv >= 510) return;

    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      var add = Math.max(0, Math.floor(evYieldObj[k] || 0));
      if (add <= 0) continue;
      var cur = mon.evs[k] || 0;
      var roomStat = Math.max(0, 252 - cur);
      var roomTotal = Math.max(0, 510 - totalEv);
      var actual = Math.min(add, roomStat, roomTotal);
      if (actual > 0) {
        mon.evs[k] = cur + actual;
        totalEv += actual;
      }
    }
  }

  function getStrongestBaseStatKey(sp) {
    var keys = ["hp", "atk", "def", "spa", "spd", "spe"];
    var stats = (sp && sp.stats) || [60, 60, 60, 60, 60, 60];
    var bestKey = "atk";
    var bestVal = -1;
    for (var i = 0; i < keys.length; i++) {
      if ((stats[i] || 0) > bestVal) {
        bestVal = stats[i] || 0;
        bestKey = keys[i];
      }
    }
    return bestKey;
  }

  function evolvePokemon(mon, targetSpeciesId) {
    if (!mon) return { ok: false, reason: "Không tìm thấy Pokémon." };
    var fromSp = getSpecies(mon.speciesId);
    var evoList = fromSp.evoTo || [];
    if (!evoList.length) {
      return { ok: false, reason: fromSp.name + " đã đạt hình thái tiến hóa cuối cùng." };
    }

    var chosenEvo = null;
    if (targetSpeciesId) {
      for (var i = 0; i < evoList.length; i++) {
        if (evoList[i].id === targetSpeciesId) {
          chosenEvo = evoList[i];
          break;
        }
      }
    }
    if (!chosenEvo) {
      chosenEvo = evoList[0];
    }

    var toSp = getSpecies(chosenEvo.id);
    var oldMaxHp = mon.maxHp;
    var oldStats = Object.assign({}, mon.computedStats);
    var wasDefaultName = (!mon.nickname || mon.nickname === fromSp.name);

    mon.speciesId = toSp.id;
    mon.name = toSp.name;
    if (wasDefaultName) mon.nickname = toSp.name;
    mon.types = toSp.types ? toSp.types.slice() : ["normal"];
    mon.atlas = toSp.atlas ? toSp.atlas.slice() : [0, 0, 0];
    mon.tier = toSp.tier || mon.tier;

    // Cập nhật đặc tính tương ứng nếu loài mới có danh sách đặc tính mới
    if (!mon.preserveBuild && Array.isArray(toSp.abilities) && toSp.abilities.length > 0) {
      var oldIdx = Array.isArray(fromSp.abilities) ? fromSp.abilities.indexOf(mon.ability) : 0;
      if (oldIdx < 0 || oldIdx >= toSp.abilities.length) oldIdx = 0;
      mon.ability = toSp.abilities[oldIdx] || toSp.abilities[0];
    }

    recalculateStats(mon, true);
    var pendingOnEvo = [];
    var learnedMoves = mon.preserveBuild
      ? []
      : refreshMovesOnGrowth(mon, mon.competitiveTier === "world_S" || mon.competitiveTier === "tier_A", {
          manualLearn: false,
          pendingOut: pendingOnEvo
        });

    return {
      ok: true,
      fromSpecies: fromSp,
      toSpecies: toSp,
      learnedMoves: learnedMoves,
      statDiff: {
        hp: mon.maxHp - oldMaxHp,
        atk: mon.computedStats.atk - oldStats.atk,
        def: mon.computedStats.def - oldStats.def,
        spa: mon.computedStats.spa - oldStats.spa,
        spd: mon.computedStats.spd - oldStats.spd,
        spe: mon.computedStats.spe - oldStats.spe
      }
    };
  }

  function gainExpAndCheckEvolution(mon, expAmount, options) {
    var opts = options || {};
    if (!mon) {
      return {
        leveledUp: false, oldLevel: 1, newLevel: 1, expGained: 0,
        learnedMoves: [], pendingLearnMoves: [],
        canEvolve: false, evolutionOptions: [], evolvedTo: null
      };
    }
    var gain = Math.max(0, Math.floor(expAmount || 0));
    var oldLevel = mon.level;
    var learnedAll = [];
    var pendingLearnMoves = [];
    var sp = getSpecies(mon.speciesId);

    // Nếu truyền evYield từ trận thắng thì cộng trực tiếp theo evYield
    if (opts.evYield && mon.evs) {
      applyEvGain(mon, opts.evYield);
      recalculateStats(mon, true);
    }

    if (mon.level < 100 && gain > 0) {
      mon.exp = (mon.exp || calcExpForLevel(mon.level)) + gain;
      while (mon.level < 100 && mon.exp >= calcExpForLevel(mon.level + 1)) {
        mon.level += 1;
        // Cộng EV tự động rất nhẹ (+2 vào chỉ số gốc mạnh nhất nếu tổng EV < 510)
        if (!opts.evYield && mon.evs && !mon.preserveBuild) {
          var strongKey = getStrongestBaseStatKey(sp);
          var yieldObj = {};
          yieldObj[strongKey] = 2;
          applyEvGain(mon, yieldObj);
        }
        recalculateStats(mon, true);
        if (!mon.preserveBuild) {
          var learned = refreshMovesOnGrowth(mon, false, {
            manualLearn: !!opts.manualLearn,
            pendingOut: pendingLearnMoves
          });
          for (var i = 0; i < learned.length; i++) learnedAll.push(learned[i]);
        }
      }
      if (mon.level >= 100) {
        mon.exp = calcExpForLevel(100);
        mon.nextLevelExp = calcExpForLevel(100);
      } else {
        mon.nextLevelExp = calcExpForLevel(mon.level + 1);
      }
    }

    var evoCheck = canEvolveNow(mon, null, opts.context || opts);
    var evolvedTo = null;
    if (opts.autoEvolve && evoCheck.canEvolve) {
      var res = evolvePokemon(mon, evoCheck.options[0].id);
      if (res.ok) {
        evolvedTo = res.toSpecies;
        for (var j = 0; j < res.learnedMoves.length; j++) learnedAll.push(res.learnedMoves[j]);
      }
    }

    return {
      leveledUp: mon.level > oldLevel,
      oldLevel: oldLevel,
      newLevel: mon.level,
      expGained: gain,
      learnedMoves: learnedAll,
      pendingLearnMoves: pendingLearnMoves,
      canEvolve: evoCheck.canEvolve,
      evolutionOptions: evoCheck.options,
      evolvedTo: evolvedTo
    };
  }

  function useItemOnPokemon(mon, itemId, options) {
    var opts = options || {};
    var item = PKVN_BATTLE.getItemInfo ? PKVN_BATTLE.getItemInfo(itemId) : null;
    if (!mon || !item) return { ok: false, reason: "Vật phẩm hoặc Pokémon không hợp lệ." };

    if (item.category === "revive") {
      if (mon.currentHp > 0) return { ok: false, reason: mon.nickname + " vẫn đang còn sức chiến đấu!" };
      var restored = Math.max(1, Math.floor(mon.maxHp * (item.reviveRatio || 0.5)));
      mon.currentHp = restored;
      mon.status = null;
      return { ok: true, message: mon.nickname + " đã hồi sinh với " + restored + " HP!", healed: restored };
    }

    if (item.category === "heal") {
      if (mon.currentHp <= 0) return { ok: false, reason: mon.nickname + " đã kiệt sức, cần dùng Hồi Sinh Thảo!" };
      if (mon.currentHp >= mon.maxHp && (!item.cureStatus || !mon.status)) {
        return { ok: false, reason: mon.nickname + " đã đầy HP!" };
      }
      var before = mon.currentHp;
      mon.currentHp = item.healFull ? mon.maxHp : Math.min(mon.maxHp, mon.currentHp + (item.healHp || 40));
      var cured = false;
      if (item.cureStatus && mon.status) {
        mon.status = null;
        mon.sleepTurns = 0;
        cured = true;
      }
      var delta = mon.currentHp - before;
      return {
        ok: true,
        healed: delta,
        cured: cured,
        message: mon.nickname + " hồi phục +" + delta + " HP" + (cured ? " và hóa giải trạng thái!" : "!")
      };
    }

    if (item.category === "status") {
      if (!mon.status) return { ok: false, reason: mon.nickname + " không bị trạng thái bất lợi nào." };
      mon.status = null;
      mon.sleepTurns = 0;
      return { ok: true, cured: true, message: mon.nickname + " đã hoàn toàn hồi phục trạng thái!" };
    }

    if (item.category === "training" && item.levelUp) {
      if (mon.level >= 100) return { ok: false, reason: mon.nickname + " đã đạt cấp tối đa 100!" };
      var needExp = Math.max(1, calcExpForLevel(mon.level + 1) - (mon.exp || calcExpForLevel(mon.level)));
      var grow = gainExpAndCheckEvolution(mon, needExp, {
        autoEvolve: !!opts.autoEvolve,
        manualLearn: !!opts.manualLearn,
        context: opts
      });
      return {
        ok: true,
        grow: grow,
        message: mon.nickname + " tăng lên Cấp " + mon.level + "!" + (grow.canEvolve ? " Đã sẵn sàng tiến hóa!" : "")
      };
    }

    if (item.category === "evolution" && (item.evoTrigger || item.id)) {
      var triggerId = item.evoTrigger || item.id;
      var check = canEvolveNow(mon, triggerId, opts);
      if (!check.canEvolve) {
        return { ok: false, reason: mon.nickname + " không tương thích với " + item.name + "." };
      }
      var targetId = opts.targetSpeciesId || check.options[0].id;
      var evoRes = evolvePokemon(mon, targetId);
      if (!evoRes.ok) return evoRes;
      return {
        ok: true,
        evolved: evoRes,
        message: "Chúc mừng! " + evoRes.fromSpecies.name + " đã tiến hóa thành " + evoRes.toSpecies.name + "!"
      };
    }

    // 6 Thảo dược Đổi Tính Cách (Mints)
    if (item.category === "mint" && item.targetNature) {
      if (mon.nature === item.targetNature) {
        var natSame = PKVN_BATTLE.NATURES && PKVN_BATTLE.NATURES[mon.nature];
        return { ok: false, reason: mon.nickname + " đã mang tính cách " + (natSame ? natSame.name : mon.nature) + " rồi!" };
      }
      var oldNature = mon.nature;
      mon.nature = item.targetNature;
      recalculateStats(mon, true);
      var natInfo = PKVN_BATTLE.NATURES && PKVN_BATTLE.NATURES[item.targetNature];
      return {
        ok: true,
        oldNature: oldNature,
        newNature: item.targetNature,
        message: mon.nickname + " đã đổi tính cách sang " + (natInfo ? natInfo.name : item.targetNature) + "!"
      };
    }

    // 6 Ấn phẩm Võ Đường EV & Trà Tẩy Tủy
    if (item.category === "vitamin") {
      if (!mon.evs) mon.evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      if (item.resetEvs) {
        mon.evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        recalculateStats(mon, true);
        return {
          ok: true,
          evsReset: true,
          message: mon.nickname + " đã thưởng thức " + item.name + ", toàn bộ EV đã đặt lại về 0!"
        };
      }
      if (item.evStat) {
        var keys = ["hp", "atk", "def", "spa", "spd", "spe"];
        var totalEv = 0;
        for (var vi = 0; vi < keys.length; vi++) totalEv += (mon.evs[keys[vi]] || 0);
        var curStatEv = mon.evs[item.evStat] || 0;
        if (totalEv >= 510) {
          return { ok: false, reason: mon.nickname + " đã đạt trần 510 tổng EV. Hãy dùng Trà Tẩy Tủy nếu muốn phân phối lại!" };
        }
        if (curStatEv >= 252) {
          return { ok: false, reason: "Chỉ số " + item.evStat.toUpperCase() + " của " + mon.nickname + " đã đạt tối đa 252 EV!" };
        }
        var evGain = Math.min(item.evDelta || 40, 252 - curStatEv, 510 - totalEv);
        mon.evs[item.evStat] = curStatEv + evGain;
        recalculateStats(mon, true);
        return {
          ok: true,
          evStat: item.evStat,
          evAdded: evGain,
          newEv: mon.evs[item.evStat],
          message: mon.nickname + " đã rèn luyện +" + evGain + " EV (" + item.evStat.toUpperCase() + ": " + mon.evs[item.evStat] + "/252)!"
        };
      }
    }

    // 36 Bí Kíp Võ Học (TMS)
    if (item.category === "tm" && item.moveId) {
      if (PKVN_BATTLE.canPokemonLearnTM && !PKVN_BATTLE.canPokemonLearnTM(mon, item.id)) {
        var detail = PKVN_BATTLE.getTMCompatibilityDetail
          ? PKVN_BATTLE.getTMCompatibilityDetail(mon, item.id)
          : { reason: mon.nickname + " không tương thích với " + item.name + "." };
        return { ok: false, reason: detail.reason };
      }
      return teachMoveToPokemon(mon, item.moveId, opts.slotIndex);
    }

    // Ẩm thực Đặc sản Tỉnh (cuisine_P01..P64)
    if (item.category === "cuisine") {
      if (mon.currentHp <= 0) {
        return { ok: false, reason: mon.nickname + " đã kiệt sức, hãy hồi sinh trước khi dùng món ngon!" };
      }
      var healAmount = Math.max(1, Math.floor(mon.maxHp * (item.healRatio || 0.5)));
      var hpPrev = mon.currentHp;
      mon.currentHp = Math.min(mon.maxHp, mon.currentHp + healAmount);
      var healedReal = mon.currentHp - hpPrev;

      if (item.restorePp && Array.isArray(mon.moves)) {
        for (var mi = 0; mi < mon.moves.length; mi++) {
          if (mon.moves[mi]) mon.moves[mi].pp = mon.moves[mi].maxPp || 10;
        }
      }
      var oldFr = (mon.friendship !== undefined && mon.friendship !== null) ? mon.friendship : 75;
      mon.friendship = clamp(oldFr + (item.friendshipGain || 35), 0, 255);
      var frGain = mon.friendship - oldFr;
      var evoCheckAfter = canEvolveNow(mon, null, opts);
      return {
        ok: true,
        healed: healedReal,
        restoredPp: !!item.restorePp,
        friendshipGained: frGain,
        friendship: mon.friendship,
        canEvolve: evoCheckAfter.canEvolve,
        evolutionOptions: evoCheckAfter.options,
        message: mon.nickname + " thưởng thức " + item.name + ": hồi +" + healedReal + " HP, đầy toàn bộ PP và +" + frGain + " Thân Thiết!"
      };
    }

    return { ok: false, reason: "Không thể dùng " + item.name + " theo cách này." };
  }

  // --------------------------------------------------------------------------
  // 3. CÔNG THỨC THU PHỤC POKÉMON HOANG DÃ
  // --------------------------------------------------------------------------
  function calculateCatchProbability(wildMon, ballId, context) {
    var ctx = context || {};
    var ball = (PKVN_BATTLE.POKEBALLS && PKVN_BATTLE.POKEBALLS[ballId]) || (PKVN_BATTLE.POKEBALLS && PKVN_BATTLE.POKEBALLS.poke_ball) || { baseMult: 1.0 };
    if (ball.guaranteed) {
      return { probability: 1.0, ballMult: 255, statusMult: 1.0, hpFactor: 1.0, catchRate: 255, guaranteed: true };
    }
    var sp = getSpecies(wildMon.speciesId);
    var catchRate = sp.catchRate || 45;
    var maxHp = Math.max(1, wildMon.maxHp || 1);
    var curHp = clamp(wildMon.currentHp !== undefined ? wildMon.currentHp : maxHp, 1, maxHp);

    var hpFactor = (3 * maxHp - 2 * curHp) / (3 * maxHp);

    var ballMult = ball.baseMult || 1.0;
    if (ball.bonusTypes && Array.isArray(wildMon.types)) {
      for (var i = 0; i < wildMon.types.length; i++) {
        if (ball.bonusTypes.indexOf(wildMon.types[i]) >= 0) {
          ballMult = ball.bonusMult || 3.5;
          break;
        }
      }
    }
    if (ball.nightMult) {
      var isNightOrCave = (ctx.timeOfDay !== undefined && ctx.timeOfDay >= 2) || !!ctx.isCave;
      if (isNightOrCave) ballMult = ball.nightMult;
    }
    if (ball.turn1Mult) {
      if ((ctx.turn || 1) <= 1) ballMult = ball.turn1Mult;
    }

    var statusMult = 1.0;
    if (wildMon.status && PKVN_BATTLE.STATUS_META && PKVN_BATTLE.STATUS_META[wildMon.status]) {
      statusMult = PKVN_BATTLE.STATUS_META[wildMon.status].catchMult || 1.0;
    }

    // Thống nhất collectorAuraBonus tối đa 0.15
    var auraBonus = 1 + clamp(ctx.collectorAuraBonus || 0, 0, 0.15);

    var a = hpFactor * catchRate * ballMult * statusMult * auraBonus;
    var prob = clamp(Math.pow(a / 255, 0.85), 0.02, 0.99);
    if (a >= 255) prob = 0.99;

    return {
      probability: prob,
      ballMult: ballMult,
      statusMult: statusMult,
      hpFactor: hpFactor,
      catchRate: catchRate,
      guaranteed: false
    };
  }

  function attemptCatch(wildMon, ballId, context, rngFn) {
    var rng = typeof rngFn === "function" ? rngFn : Math.random;
    var calc = calculateCatchProbability(wildMon, ballId, context);
    if (calc.guaranteed) {
      return { caught: true, shakes: 3, probability: 1.0, ballMult: calc.ballMult, statusMult: calc.statusMult };
    }
    var perShakeProb = Math.pow(calc.probability, 1 / 3);
    var shakes = 0;
    for (var s = 0; s < 3; s++) {
      if (rng() <= perShakeProb) {
        shakes += 1;
      } else {
        return { caught: false, shakes: shakes, probability: calc.probability, ballMult: calc.ballMult, statusMult: calc.statusMult };
      }
    }
    return { caught: true, shakes: 3, probability: calc.probability, ballMult: calc.ballMult, statusMult: calc.statusMult };
  }

  // --------------------------------------------------------------------------
  // 4. CÔNG THỨC SÁT THƯƠNG, ABILITIES & THỜI TIẾT / ĐỊA HÌNH / TƯỜNG CHẮN
  // --------------------------------------------------------------------------
  function hasActiveHeldItem(mon, session) {
    if (!mon || !mon.heldItem) return null;
    if (session && session._consumedItems && session._consumedItems[mon.uid]) return null;
    return PKVN_BATTLE.getHeldItem ? PKVN_BATTLE.getHeldItem(mon.heldItem) : null;
  }

  function isWeatherActive(session, weatherId) {
    if (!session || session.weather !== weatherId) return false;
    var pAb = session.playerActive ? getAbilityData(session.playerActive.ability) : null;
    var eAb = session.enemyActive ? getAbilityData(session.enemyActive.ability) : null;
    if ((pAb && pAb.hooks && pAb.hooks.suppressWeather) || (eAb && eAb.hooks && eAb.hooks.suppressWeather)) {
      return false;
    }
    return true;
  }

  function isGroundedMon(mon) {
    if (!mon) return true;
    if (mon.types && mon.types.indexOf("flying") >= 0) return false;
    var ab = getAbilityData(mon.ability);
    if (ab && ab.hooks && ab.hooks.airborne) return false;
    return true;
  }

  function getHighestStatKey(mon) {
    if (!mon || !mon.computedStats) return "atk";
    var keys = ["atk", "def", "spa", "spd", "spe"];
    var bestK = "atk";
    var bestV = -1;
    for (var i = 0; i < keys.length; i++) {
      var v = mon.computedStats[keys[i]] || 0;
      if (v > bestV) { bestV = v; bestK = keys[i]; }
    }
    return bestK;
  }

  function getEffectiveSpeed(mon, stages, session) {
    if (!mon) return 1;
    var baseSpe = (mon.computedStats && mon.computedStats.spe) ? mon.computedStats.spe : 50;
    var spe = baseSpe * getStageMultiplier(stages ? stages.spe : 0);

    var ab = getAbilityData(mon.ability);
    var hooks = (ab && ab.hooks) || {};

    if (mon.status === "paralyze" && ab.id !== "quick-feet") {
      spe *= 0.5;
    } else if (mon.status && ab.id === "quick-feet") {
      spe *= 1.5;
    }

    if (hooks.weatherSpeed && session && isWeatherActive(session, hooks.weatherSpeed)) {
      spe *= (hooks.mult || 2.0);
    }

    if (session) {
      if (hooks.paradoxWeather && isWeatherActive(session, hooks.paradoxWeather) && getHighestStatKey(mon) === "spe") {
        spe *= 1.5;
      }
      if (hooks.paradoxTerrain && session.terrain === hooks.paradoxTerrain && getHighestStatKey(mon) === "spe") {
        spe *= 1.5;
      }
      if (ab.id === "unburden" && session._consumedItems && session._consumedItems[mon.uid]) {
        spe *= 2.0;
      }
    }

    var item = hasActiveHeldItem(mon, session);
    if (item) {
      if (item.effectType === "choice" && item.stat === "spe") spe *= (item.mult || 1.5);
      if (item.speedMult && item.speedMult !== 1.0) spe *= item.speedMult;
    }
    return Math.max(1, Math.floor(spe));
  }

  function getEffectiveMoveType(move, attacker) {
    if (!move) return "normal";
    var mType = move.type || "normal";
    if (mType === "normal" && move.category !== "status" && attacker) {
      var ab = getAbilityData(attacker.ability);
      if (ab && ab.hooks && ab.hooks.convertNormalTo) {
        return ab.hooks.convertNormalTo;
      }
    }
    return mType;
  }

  function computeMoveTypeEffectiveness(move, defender, attacker) {
    if (!move || !defender) return 1;
    var effectiveType = getEffectiveMoveType(move, attacker);
    var attAb = attacker ? getAbilityData(attacker.ability) : null;
    var eff = 1;
    var defs = Array.isArray(defender.types) ? defender.types : [defender.types];

    for (var i = 0; i < defs.length; i++) {
      var dt = defs[i];
      if (!dt) continue;
      if (move.effect && move.effect.superVsWater && dt === "water") {
        eff *= 2;
      } else {
        var single = PKVN_BATTLE.getTypeEffectiveness(effectiveType, [dt]);
        if (single === 0 && dt === "ghost" && (effectiveType === "normal" || effectiveType === "fighting") && attAb && attAb.hooks && attAb.hooks.hitGhostWithNormalFighting) {
          single = 1;
        }
        eff *= single;
      }
    }
    return eff;
  }

  function checkAbilityImmunity(move, effectiveType, eff, attacker, defender, session) {
    if (!defender || !move || move.category === "status") return null;
    var attAb = attacker ? getAbilityData(attacker.ability) : null;
    var defAb = getAbilityData(defender.ability);
    var defHooks = (defAb && defAb.hooks) || {};

    var ignoreDefAb = !!(attAb && attAb.hooks && attAb.hooks.ignoreTargetAbility) && !defHooks.ignoreMoldBreaker;
    if (ignoreDefAb) return null;

    if (defHooks.immuneType === effectiveType) {
      return { immune: true, reason: "immune_type", ability: defAb };
    }
    if (defHooks.absorbType === effectiveType) {
      return {
        immune: true,
        reason: "absorb",
        ability: defAb,
        healRatio: defHooks.healRatio || 0,
        boostStat: defHooks.boostStat || null,
        boostDelta: defHooks.boostDelta || 1,
        boostFireFlag: !!defHooks.boostFireFlag
      };
    }
    if (defHooks.onlySuperEffective && eff < 2) {
      return { immune: true, reason: "wonder_guard", ability: defAb };
    }
    if (defHooks.immuneBallMoves && move.effect && move.effect.ball) {
      return { immune: true, reason: "bulletproof", ability: defAb };
    }
    if (defHooks.immuneSoundMoves && move.effect && move.effect.sound) {
      return { immune: true, reason: "soundproof", ability: defAb };
    }
    return null;
  }

  function computeDamageDetail(attacker, defender, move, attStages, defStages, session, attSide, isCrit, randFactor) {
    if (!move || move.category === "status" || move.power <= 0) {
      return { damage: 0, effectiveness: 1, stab: false, power: 0, effectiveType: move ? move.type : "normal" };
    }

    var effectiveType = getEffectiveMoveType(move, attacker);
    var eff = computeMoveTypeEffectiveness(move, defender, attacker);
    if (eff === 0) {
      return { damage: 0, effectiveness: 0, stab: false, power: move.power, effectiveType: effectiveType };
    }

    var immunity = checkAbilityImmunity(move, effectiveType, eff, attacker, defender, session);
    if (immunity && immunity.immune) {
      return { damage: 0, effectiveness: 0, stab: false, power: move.power, effectiveType: effectiveType, abilityImmunity: immunity };
    }

    var attAb = getAbilityData(attacker.ability);
    var defAb = getAbilityData(defender.ability);
    var attHooks = attAb.hooks || {};
    var defHooks = defAb.hooks || {};
    var ignoreDefAb = !!attHooks.ignoreTargetAbility && !defHooks.ignoreMoldBreaker;

    var power = move.power;
    var attItem = hasActiveHeldItem(attacker, session);
    var defItem = hasActiveHeldItem(defender, session);

    if (move.type === "normal" && attHooks.convertNormalTo) {
      power = Math.round(power * (attHooks.convertMult || 1.2));
    }

    if (move.effect) {
      if (move.effect.type === "double_if_poisoned" && (defender.status === "poison" || defender.status === "bad_poison")) power *= 2;
      if (move.effect.type === "double_if_status" && defender.status) power *= 2;
      if (move.effect.type === "double_if_self_status" && attacker.status) power *= 2;
      if (move.effect.type === "double_if_no_item" && !attItem) power *= 2;
      if (move.effect.type === "knock_off" && defItem) power = Math.round(power * (move.effect.boostIfItem || 1.5));
      if (move.effect.type === "boost_per_stage" && attStages) {
        var posSum = 0;
        for (var sk in attStages) {
          if (attStages[sk] > 0) posSum += attStages[sk];
        }
        power += posSum * 20;
      }
      if (move.effect.type === "terrain_boost" && session && session.terrain === move.effect.terrain && isGroundedMon(attacker)) {
        power = Math.round(power * (move.effect.mult || 1.5));
      }
    }

    // Technician: chiêu <= 60 uy lực được x1.5
    if (attHooks.lowPowerThreshold && power <= attHooks.lowPowerThreshold) {
      power = Math.round(power * (attHooks.lowPowerMult || 1.5));
    }

    var isPhys = move.category === "physical";
    var useDefForSpecial = !!(move.effect && move.effect.type === "hits_def");
    var useSelfDef = !!(move.effect && move.effect.type === "use_self_def");
    var ignoreDefStages = !!(move.effect && move.effect.type === "ignore_def_stages");

    var atkStage = useSelfDef
      ? (attStages ? attStages.def : 0)
      : (isPhys ? (attStages ? attStages.atk : 0) : (attStages ? attStages.spa : 0));
    var defStage = (isPhys || useDefForSpecial) ? (defStages ? defStages.def : 0) : (defStages ? defStages.spd : 0);

    // Unaware: bỏ qua bậc tăng/giảm của đối thủ
    if (!ignoreDefAb && defHooks.ignoreTargetStages) atkStage = 0;
    if (attHooks.ignoreTargetStages || ignoreDefStages) defStage = 0;

    if (isCrit) {
      if (atkStage < 0) atkStage = 0;
      if (defStage > 0) defStage = 0;
    }

    var rawAtk;
    if (move.effect && move.effect.type === "use_target_atk") {
      rawAtk = defender.computedStats.atk * getStageMultiplier(defStages ? defStages.atk : 0);
    } else if (useSelfDef) {
      rawAtk = attacker.computedStats.def * getStageMultiplier(atkStage);
    } else {
      rawAtk = (isPhys ? attacker.computedStats.atk : attacker.computedStats.spa) * getStageMultiplier(atkStage);
    }
    var rawDef = ((isPhys || useDefForSpecial) ? defender.computedStats.def : defender.computedStats.spd) * getStageMultiplier(defStage);

    // Ability tác động chỉ số Atk / Def
    if (isPhys) {
      if (attHooks.atkMult) rawAtk *= attHooks.atkMult;
      if (attHooks.statusAtkMult && attacker.status) rawAtk *= attHooks.statusAtkMult;
      if (attHooks.sunAtkMult && session && isWeatherActive(session, "sun")) rawAtk *= attHooks.sunAtkMult;
    } else {
      if (attHooks.sunSpaMult && session && isWeatherActive(session, "sun")) rawAtk *= attHooks.sunSpaMult;
      if (attHooks.electricSpaMult && session && session.terrain === "electric") rawAtk *= attHooks.electricSpaMult;
    }
    if (session) {
      if (attHooks.paradoxWeather && isWeatherActive(session, attHooks.paradoxWeather)) {
        var hk = getHighestStatKey(attacker);
        if ((isPhys && hk === "atk") || (!isPhys && hk === "spa")) rawAtk *= 1.3;
      }
      if (attHooks.paradoxTerrain && session.terrain === attHooks.paradoxTerrain) {
        var hk2 = getHighestStatKey(attacker);
        if ((isPhys && hk2 === "atk") || (!isPhys && hk2 === "spa")) rawAtk *= 1.3;
      }
    }

    if (!ignoreDefAb && (isPhys || useDefForSpecial) && defHooks.statusDefMult && defender.status) {
      rawDef *= defHooks.statusDefMult;
    }

    // Thời tiết Snow tăng 50% Def cho hệ Băng; Sandstorm tăng 50% SpD cho hệ Đá
    if (session) {
      if ((isPhys || useDefForSpecial) && isWeatherActive(session, "snow") && defender.types && defender.types.indexOf("ice") >= 0) {
        rawDef *= 1.5;
      }
      if (!isPhys && !useDefForSpecial && isWeatherActive(session, "sandstorm") && defender.types && defender.types.indexOf("rock") >= 0) {
        rawDef *= 1.5;
      }
    }

    if (attItem && attItem.effectType === "choice") {
      if (isPhys && attItem.stat === "atk") rawAtk *= (attItem.mult || 1.5);
      if (!isPhys && attItem.stat === "spa") rawAtk *= (attItem.mult || 1.5);
    }
    if (defItem && defItem.effectType === "spd_boost" && !isPhys && !useDefForSpecial) {
      rawDef *= (defItem.mult || 1.5);
    }

    var baseDmg = Math.floor((Math.floor((2 * attacker.level) / 5 + 2) * power * (rawAtk / Math.max(1, rawDef))) / 50) + 2;

    var stab = !!(attacker.types && attacker.types.indexOf(effectiveType) >= 0);
    var mult = 1.0;
    if (stab) {
      mult *= (attHooks.stabMult || 1.5);
      if (attHooks.stabBonus) mult *= attHooks.stabBonus;
    }
    mult *= eff;

    if (isCrit) mult *= (attHooks.critMult || 1.5);
    if (isPhys && attacker.status === "burn" && !attHooks.ignoreBurnAtkDrop) mult *= 0.5;

    // Ability cường hóa đòn tấn công
    if (attHooks.pinchType === effectiveType && attacker.currentHp <= Math.floor(attacker.maxHp / 3)) {
      mult *= (attHooks.mult || 1.5);
    }
    if (attHooks.sheerForceMult && move.effect && (move.effect.status || move.effect.type === "flinch" || move.effect.type === "target_stat_hit")) {
      mult *= attHooks.sheerForceMult;
    }
    if (attHooks.physicalDmgMult && isPhys) mult *= attHooks.physicalDmgMult;
    if (attHooks.punchDmgMult && move.effect && move.effect.punch) mult *= attHooks.punchDmgMult;
    if (attHooks.biteDmgMult && move.effect && move.effect.bite) mult *= attHooks.biteDmgMult;
    if (attHooks.pulseDmgMult && move.effect && move.effect.pulse) mult *= attHooks.pulseDmgMult;
    if (attHooks.sliceDmgMult && move.effect && move.effect.slice) mult *= attHooks.sliceDmgMult;
    if (attHooks.recoilDmgMult && move.effect && move.effect.type === "recoil") mult *= attHooks.recoilDmgMult;
    if (attHooks.multiHitBonus && move.effect && move.effect.multiHit) mult *= attHooks.multiHitBonus;
    if (attHooks.allDmgMult) mult *= attHooks.allDmgMult;
    if (attHooks.doubleResistDmg && eff > 0 && eff < 1) mult *= 2.0;
    if (attHooks.sandBoostTypes && session && isWeatherActive(session, "sandstorm") && attHooks.sandBoostTypes.indexOf(effectiveType) >= 0) {
      mult *= (attHooks.mult || 1.3);
    }
    if (attHooks.fallenAllyBoost && session) {
      var attParty = attSide === "player" ? session.playerParty : session.enemyParty;
      if (Array.isArray(attParty)) {
        var fallen = 0;
        for (var fi = 0; fi < attParty.length; fi++) {
          if (attParty[fi] && attParty[fi].currentHp <= 0) fallen += 1;
        }
        mult *= (1 + Math.min(5, fallen) * attHooks.fallenAllyBoost);
      }
    }
    // Flash Fire đã kích hoạt trước đó
    if (effectiveType === "fire" && session) {
      var attStObj = attSide === "player" ? session._playerState : session._enemyState;
      if (attStObj && attStObj.flashFireBoost) mult *= 1.5;
    }

    // Ability giảm sát thương phía phòng thủ
    if (!ignoreDefAb) {
      if (defHooks.fullHpDmgTakenMult && defender.currentHp === defender.maxHp) {
        mult *= defHooks.fullHpDmgTakenMult;
      }
      if (defHooks.resistTypes && defHooks.resistTypes[effectiveType]) {
        mult *= defHooks.resistTypes[effectiveType];
      }
      if (defHooks.superEffectiveTakenMult && eff >= 2) {
        mult *= defHooks.superEffectiveTakenMult;
      }
      if (defHooks.physicalDmgTakenMult && isPhys) mult *= defHooks.physicalDmgTakenMult;
      if (defHooks.specialDmgTakenMult && !isPhys) mult *= defHooks.specialDmgTakenMult;
      if (defHooks.weakToFire && effectiveType === "fire") mult *= defHooks.weakToFire;
      if (defHooks.weatherDmgReduction && session && isWeatherActive(session, defHooks.weatherDmgReduction)) {
        mult *= (defHooks.reductionMult || 0.85);
      }
      if (defHooks.dmgTakenMult) mult *= defHooks.dmgTakenMult;
    }

    // Thời tiết & Địa hình tác động sát thương
    if (session) {
      if (isWeatherActive(session, "rain")) {
        if (effectiveType === "water") mult *= 1.5;
        else if (effectiveType === "fire") mult *= 0.5;
      } else if (isWeatherActive(session, "sun")) {
        if (effectiveType === "fire") mult *= 1.5;
        else if (effectiveType === "water") mult *= 0.5;
      }
      if (session.terrain === "electric" && effectiveType === "electric" && isGroundedMon(attacker)) {
        mult *= 1.3;
      } else if (session.terrain === "grassy") {
        if (effectiveType === "grass" && isGroundedMon(attacker)) mult *= 1.3;
        if ((move.id === "earthquake" || move.id === "bulldoze") && isGroundedMon(defender)) mult *= 0.5;
      } else if (session.terrain === "psychic" && effectiveType === "psychic" && isGroundedMon(attacker)) {
        mult *= 1.3;
      } else if (session.terrain === "misty" && effectiveType === "dragon" && isGroundedMon(defender)) {
        mult *= 0.5;
      }
    }

    // Tường chắn (Screens) của bên phòng thủ (bỏ qua khi chí mạng)
    if (session && !isCrit) {
      var defSideState = (attSide === "player") ? session._enemyState : session._playerState;
      if (defSideState && defSideState.screens) {
        if (isPhys && (defSideState.screens.reflect > 0 || defSideState.screens.aurora_veil > 0)) {
          mult *= 0.5;
        } else if (!isPhys && (defSideState.screens.light_screen > 0 || defSideState.screens.aurora_veil > 0)) {
          mult *= 0.5;
        }
      }
    }

    // Linh Khí Đất Việt giảm 20% sát thương nhận vào trong 3 lượt
    if (session && attSide === "enemy" && session.playerSpiritTurns > 0) {
      mult *= 0.80;
    }

    // Vật phẩm giữ tăng sát thương
    if (attItem) {
      if (attItem.effectType === "damage_boost") mult *= (attItem.mult || 1.3);
      else if (attItem.effectType === "super_effective_boost" && eff > 1) mult *= (attItem.mult || 1.2);
      else if (attItem.effectType === "cat_boost" && attItem.targetCategory === move.category) mult *= (attItem.mult || 1.12);
      else if (attItem.effectType === "type_boost" && attItem.boostTypes && attItem.boostTypes.indexOf(effectiveType) >= 0) {
        mult *= (attItem.mult || 1.12);
      }
    }
    if (move.effect && move.effect.type === "super_effective_boost" && eff > 1) {
      mult *= (move.effect.mult || 1.33);
    }

    // Hào quang Bộ sưu tập Pokédex cho người chơi (thống nhất tối đa +15%)
    if (attSide === "player" && session && session.collectorAuraBonus > 0) {
      mult *= (1 + clamp(session.collectorAuraBonus, 0, 0.15));
    }

    mult *= (randFactor !== undefined ? randFactor : 0.925);

    var finalDmg = Math.max(1, Math.floor(baseDmg * mult));
    return { damage: finalDmg, effectiveness: eff, stab: stab, power: power, effectiveType: effectiveType };
  }

  function estimateMoveDamage(attacker, defender, move, attStages, defStages, session, attSide) {
    var avg = computeDamageDetail(attacker, defender, move, attStages, defStages, session, attSide, false, 0.925);
    var minD = computeDamageDetail(attacker, defender, move, attStages, defStages, session, attSide, false, 0.85);
    var acc = (move && move.accuracy ? move.accuracy : 100) / 100;
    return {
      expected: Math.floor(avg.damage * acc),
      average: avg.damage,
      minDamage: minD.damage,
      effectiveness: avg.effectiveness,
      stab: avg.stab
    };
  }

  // --------------------------------------------------------------------------
  // 5. AI ĐẤU THỦ 5 TẦNG (NHẬN BIẾT ABILITY, BẪY, TƯỜNG CHẮN & CHIẾN THUẬT V2)
  // --------------------------------------------------------------------------
  function getAvailableMoveIndices(mon, sideState, session) {
    var out = [];
    if (!mon || !Array.isArray(mon.moves)) return out;
    var item = hasActiveHeldItem(mon, session);
    var lockedId = (item && item.effectType === "choice" && sideState) ? sideState.lockedMoveId : null;
    var blockStatus = !!(item && item.blocksStatusMoves) || !!(sideState && sideState.tauntTurns > 0);

    for (var i = 0; i < mon.moves.length; i++) {
      var m = mon.moves[i];
      if (!m || m.pp <= 0) continue;
      if (blockStatus && m.category === "status") continue;
      if (lockedId && m.id !== lockedId) continue;
      if (m.effect && m.effect.firstTurnOnly && sideState && !sideState.justEntered) continue;
      out.push(i);
    }
    if (!out.length) {
      for (var j = 0; j < mon.moves.length; j++) {
        if (mon.moves[j] && mon.moves[j].pp > 0) out.push(j);
      }
      if (!out.length && mon.moves.length > 0) out.push(0);
    }
    return out;
  }

  function getAliveBenchIndices(party, activeIndex) {
    var list = [];
    for (var i = 0; i < party.length; i++) {
      if (i !== activeIndex && party[i] && party[i].currentHp > 0) {
        list.push(i);
      }
    }
    return list;
  }

  function canApplyStatus(target, move, session) {
    if (!target || !move || !move.effect || !move.effect.status) return false;
    if (target.status) return false;
    var st = move.effect.status;
    var types = target.types || [];
    var defAb = getAbilityData(target.ability);
    var defHooks = defAb.hooks || {};

    if (defHooks.immuneAllStatus) return false;
    if (defHooks.immuneStatus === st || (defHooks.immuneStatus === "poison" && st === "bad_poison")) return false;
    if (session && session.terrain === "misty" && isGroundedMon(target)) return false;
    if (session && session.terrain === "electric" && st === "sleep" && isGroundedMon(target)) return false;

    if (st === "burn" && types.indexOf("fire") >= 0) return false;
    if (st === "paralyze" && (types.indexOf("electric") >= 0 || (move.type === "electric" && types.indexOf("ground") >= 0))) return false;
    if ((st === "poison" || st === "bad_poison") && (types.indexOf("poison") >= 0 || types.indexOf("steel") >= 0)) return false;
    if (st === "freeze" && types.indexOf("ice") >= 0) return false;
    if (move.effect.powder && (types.indexOf("grass") >= 0 || defHooks.immunePowder)) return false;
    return true;
  }

  function evaluateOpponentThreat(oppMon, myMon, oppStages, myStages, session, oppSide) {
    var maxAvg = 0;
    var maxMin = 0;
    var maxEff = 0;
    var bestOppMove = null;
    var moves = oppMon.moves || [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      if (!m || m.category === "status" || m.power <= 0) continue;
      var est = estimateMoveDamage(oppMon, myMon, m, oppStages, myStages, session, oppSide);
      if (est.effectiveness > maxEff) maxEff = est.effectiveness;
      if (est.average > maxAvg) {
        maxAvg = est.average;
        maxMin = est.minDamage;
        bestOppMove = m;
      }
    }
    return { maxAvg: maxAvg, maxMin: maxMin, maxEff: maxEff, bestMove: bestOppMove };
  }

  function evaluateWorldMasterDecision(session, side) {
    var mySide = side || "enemy";
    var oppSide = mySide === "enemy" ? "player" : "enemy";
    var myParty = mySide === "enemy" ? session.enemyParty : session.playerParty;
    var oppParty = oppSide === "enemy" ? session.enemyParty : session.playerParty;
    var myState = mySide === "enemy" ? session._enemyState : session._playerState;
    var oppState = oppSide === "enemy" ? session._enemyState : session._playerState;

    var myMon = myParty[myState.activeIndex];
    var oppMon = oppParty[oppState.activeIndex];
    var availIdx = getAvailableMoveIndices(myMon, myState, session);
    var bench = getAliveBenchIndices(myParty, myState.activeIndex);

    var mySpeed = getEffectiveSpeed(myMon, myState.stages, session);
    var oppSpeed = getEffectiveSpeed(oppMon, oppState.stages, session);
    var iAmFaster = mySpeed > oppSpeed;

    var oppDefItem = hasActiveHeldItem(oppMon, session);
    var myDefItem = hasActiveHeldItem(myMon, session);
    var oppDefAb = getAbilityData(oppMon.ability);
    var myDefAb = getAbilityData(myMon.ability);
    var oppHasSash = !!((oppDefItem && oppDefItem.effectType === "survive_ohko" || (oppDefAb.hooks && oppDefAb.hooks.surviveFullHp)) && oppMon.currentHp === oppMon.maxHp);
    var myHasSash = !!((myDefItem && myDefItem.effectType === "survive_ohko" || (myDefAb.hooks && myDefAb.hooks.surviveFullHp)) && myMon.currentHp === myMon.maxHp);

    var threat = evaluateOpponentThreat(oppMon, myMon, oppState.stages, myState.stages, session, oppSide);
    var oppThreatRatio = threat.maxAvg / Math.max(1, myMon.currentHp);
    var oppCanOHKO = !myHasSash && (threat.maxAvg >= myMon.currentHp);

    var bestAttackIdx = availIdx[0];
    var bestAttackScore = -1e9;
    var bestDamageRatio = 0;
    var bestKOIdx = -1;
    var bestKOAcc = -1;
    var bestPrioKOIdx = -1;
    var bestPrioScore = -1;
    var healIdx = -1;
    var setupIdx = -1;
    var statusIdx = -1;
    var statusScoreBest = -1;
    var hazardIdx = -1;
    var screenIdx = -1;

    for (var i = 0; i < availIdx.length; i++) {
      var idx = availIdx[i];
      var mv = myMon.moves[idx];
      if (!mv) continue;

      if (mv.category === "status") {
        var ef = mv.effect || {};
        if (ef.type === "heal") {
          healIdx = idx;
        } else if (ef.type === "self_stat") {
          setupIdx = idx;
        } else if (ef.type === "hazard") {
          var hz = ef.hazard;
          if (oppState.hazards && ((hz === "stealth_rock" && !oppState.hazards.stealth_rock) || (hz === "spikes" && oppState.hazards.spikes < 2) || (hz === "sticky_web" && !oppState.hazards.sticky_web) || (hz === "toxic_spikes" && oppState.hazards.toxic_spikes < 1))) {
            hazardIdx = idx;
          }
        } else if (ef.type === "screen") {
          if (myState.screens && !myState.screens[ef.screen]) screenIdx = idx;
        } else if (ef.type === "leech_seed" && !oppState.leechSeeded && oppMon.types.indexOf("grass") < 0) {
          if (80 > statusScoreBest) { statusScoreBest = 80; statusIdx = idx; }
        } else if (ef.type === "status" && canApplyStatus(oppMon, mv, session)) {
          var sScore = 0;
          if (ef.status === "sleep") sScore = 95;
          else if (ef.status === "burn" && oppMon.computedStats.atk >= oppMon.computedStats.spa) sScore = 88;
          else if (ef.status === "paralyze" && !iAmFaster) sScore = 85;
          else if ((ef.status === "poison" || ef.status === "bad_poison") && (oppMon.currentHp / oppMon.maxHp) > 0.6) sScore = 82;
          else sScore = 40;
          if (sScore > statusScoreBest) {
            statusScoreBest = sScore;
            statusIdx = idx;
          }
        }
        continue;
      }

      var est = estimateMoveDamage(myMon, oppMon, mv, myState.stages, oppState.stages, session, mySide);
      var dmgRatio = est.average / Math.max(1, oppMon.currentHp);
      if (dmgRatio > bestDamageRatio) bestDamageRatio = dmgRatio;

      var killsNow = !oppHasSash && (est.minDamage >= oppMon.currentHp);
      var likelyKills = !oppHasSash && (est.average >= oppMon.currentHp);

      if (killsNow || likelyKills) {
        var accScore = (mv.accuracy || 100) + (killsNow ? 20 : 0) - ((mv.effect && mv.effect.type === "recoil") ? 12 : 0);
        if (mv.priority > 0 && accScore > bestPrioScore) {
          bestPrioScore = accScore;
          bestPrioKOIdx = idx;
        }
        if (accScore > bestKOAcc) {
          bestKOAcc = accScore;
          bestKOIdx = idx;
        }
      }

      var score = (est.expected / Math.max(1, oppMon.maxHp)) * 120;
      if (est.effectiveness === 0) score = -500;
      if (likelyKills) score += 75;
      if (mv.priority > 0 && !iAmFaster && oppCanOHKO) score += 40;
      if (mv.effect && mv.effect.type === "drain" && myMon.currentHp < myMon.maxHp * 0.78) score += 22;
      if (mv.effect && mv.effect.type === "flinch" && iAmFaster) score += 10;
      if (mv.effect && mv.effect.type === "pivot" && bench.length > 0 && oppThreatRatio > 0.45 && !likelyKills) score += 16;
      if (mv.effect && mv.effect.type === "knock_off" && oppDefItem) score += 14;
      if (mv.effect && mv.effect.status && canApplyStatus(oppMon, mv, session)) score += normalizeChance(mv.effect.chance, 0.1) * 35;
      if (mv.effect && mv.effect.type === "self_stat_hit" && mv.effect.stats) {
        var deltaSum = 0;
        for (var sk2 in mv.effect.stats) deltaSum += mv.effect.stats[sk2];
        score += deltaSum * 10 * normalizeChance(mv.effect.chance, 1);
      }
      if (mv.effect && mv.effect.type === "recoil" && myMon.currentHp < myMon.maxHp * 0.35 && !likelyKills) {
        score -= 18;
      }

      if (score > bestAttackScore) {
        bestAttackScore = score;
        bestAttackIdx = idx;
      }
    }

    if (bestPrioKOIdx >= 0 && (!iAmFaster || oppCanOHKO)) {
      return { type: "MOVE", moveIndex: bestPrioKOIdx, reason: "priority_ko" };
    }
    if (bestKOIdx >= 0 && iAmFaster) {
      return { type: "MOVE", moveIndex: bestKOIdx, reason: "fast_ko" };
    }

    var canSwitch = bench.length > 0 && (myState.consecutiveSwitches || 0) < 2;
    var hasBoosts = (myState.stages.atk >= 2 || myState.stages.spa >= 2 || myState.stages.spe >= 2);
    var myHpRatio = myMon.currentHp / Math.max(1, myMon.maxHp);

    var badMatchup =
      bestAttackScore < 5 ||
      (threat.maxEff >= 2 && bestDamageRatio < 0.65 && (!iAmFaster || oppThreatRatio >= 0.62)) ||
      (oppCanOHKO && !iAmFaster && bestPrioKOIdx < 0) ||
      (oppThreatRatio >= 0.55 && bestDamageRatio < 0.32 && myHpRatio > 0.35);

    if (canSwitch && badMatchup && !hasBoosts) {
      var bestSubIdx = -1;
      var bestSubScore = -1e9;
      var stayScore = (bestDamageRatio * 80) - (oppThreatRatio * 95) + (iAmFaster ? 15 : -15);

      for (var b = 0; b < bench.length; b++) {
        var candIdx = bench[b];
        var cand = myParty[candIdx];
        var candThreat = evaluateOpponentThreat(oppMon, cand, oppState.stages, { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, session, oppSide);
        var switchInDmgRatio = candThreat.maxAvg / Math.max(1, cand.currentHp);
        if (switchInDmgRatio >= 0.78) continue;

        var candBestDmgRatio = 0;
        var candMaxEff = 0;
        for (var cm = 0; cm < cand.moves.length; cm++) {
          var cmv = cand.moves[cm];
          if (!cmv || cmv.category === "status" || cmv.pp <= 0) continue;
          var cest = estimateMoveDamage(cand, oppMon, cmv, { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, oppState.stages, session, mySide);
          var dr = cest.average / Math.max(1, oppMon.currentHp);
          if (dr > candBestDmgRatio) candBestDmgRatio = dr;
          if (cest.effectiveness > candMaxEff) candMaxEff = cest.effectiveness;
        }

        var candSpeed = getEffectiveSpeed(cand, { spe: 0 }, session);
        var candFaster = candSpeed > oppSpeed;

        var subScore = 0;
        if (candThreat.maxEff === 0) subScore += 95;
        else if (candThreat.maxEff <= 0.5) subScore += 62;
        else if (candThreat.maxEff >= 2) subScore -= 55;

        subScore -= switchInDmgRatio * 110;
        subScore += Math.min(1.4, candBestDmgRatio) * 85;
        if (candMaxEff >= 2) subScore += 30;
        if (candFaster && candBestDmgRatio >= 0.85) subScore += 38;
        else if (candFaster) subScore += 14;
        if (cand.currentHp / cand.maxHp > 0.7) subScore += 12;

        if (subScore > bestSubScore) {
          bestSubScore = subScore;
          bestSubIdx = candIdx;
        }
      }

      if (bestSubIdx >= 0 && bestSubScore > Math.max(25, stayScore + 30)) {
        return { type: "SWITCH", partyIndex: bestSubIdx, reason: "predictive_switch" };
      }
    }

    if (healIdx >= 0) {
      var oppMaxRatioOfMaxHp = threat.maxAvg / Math.max(1, myMon.maxHp);
      var needHeal = (myHpRatio < 0.45) || (!iAmFaster && myHpRatio < 0.52);
      if (needHeal && oppMaxRatioOfMaxHp < 0.44 && bestKOIdx < 0) {
        return { type: "MOVE", moveIndex: healIdx, reason: "tactical_heal" };
      }
    }

    var oppHpRatio = oppMon.currentHp / Math.max(1, oppMon.maxHp);
    var alreadyBoosted = (myState.stages.atk >= 3 || myState.stages.spa >= 3);

    if (hazardIdx >= 0 && getAliveBenchIndices(oppParty, oppState.activeIndex).length >= 1 && myHpRatio > 0.65 && oppThreatRatio < 0.45 && bestDamageRatio < 0.7) {
      return { type: "MOVE", moveIndex: hazardIdx, reason: "tactical_hazard" };
    }
    if (screenIdx >= 0 && myHpRatio > 0.65 && oppThreatRatio < 0.5 && bestDamageRatio < 0.65) {
      return { type: "MOVE", moveIndex: screenIdx, reason: "tactical_screen" };
    }
    if (setupIdx >= 0 && !alreadyBoosted && myHpRatio > 0.68 && oppThreatRatio < 0.36 && bestDamageRatio < 0.85) {
      return { type: "MOVE", moveIndex: setupIdx, reason: "safe_setup" };
    }
    if (statusIdx >= 0 && statusScoreBest >= 76 && !oppMon.status && oppHpRatio > 0.55 && bestDamageRatio < 0.72 && !oppCanOHKO) {
      return { type: "MOVE", moveIndex: statusIdx, reason: "tactical_status" };
    }

    return { type: "MOVE", moveIndex: bestAttackIdx, reason: "optimal_attack" };
  }

  /* V10 — Lọc chiêu vô nghĩa, đổi khắc hệ và chọn thế đánh theo bậc đối thủ. */
  function isPointless(session, side, mv) {
    if (!mv) return true;
    var foe = side === "enemy";
    var me = foe ? session.enemyActive : session.playerActive, op = foe ? session.playerActive : session.enemyActive;
    var ms = foe ? session._enemyState : session._playerState, os = foe ? session._playerState : session._enemyState;
    var ef = mv.effect || {};
    if (mv.category !== "status" && mv.power > 0) {
      if (ef.firstTurnOnly && !ms.justEntered) return true;
      return estimateMoveDamage(me, op, mv, ms.stages, os.stages, session, side).effectiveness === 0;
    }
    if (ms.tauntTurns > 0) return true;
    switch (ef.type) {
      case "heal": return me.currentHp > me.maxHp * 0.72;
      case "status": return !canApplyStatus(op, mv, session);
      case "leech_seed": return !!os.leechSeeded || (op.types || []).indexOf("grass") >= 0;
      case "screen": return !!(ms.screens && ms.screens[ef.screen]);
      case "protect": return ms.protectStreak > 0;
      case "self_stat":
        for (var k in (ef.stats || {})) if (ef.stats[k] > 0 && (ms.stages[k] || 0) < 3) return false;
        return true;
      case "target_stat":
        for (var j in (ef.stats || {})) if (ef.stats[j] < 0 && (os.stages[j] || 0) > -3) return false;
        return true;
    }
    return false;
  }
  function chooseEnemyAction(session, aiTier, side) {
    var mySide = side || "enemy", foe = mySide === "enemy";
    var tier = clamp(Math.floor(aiTier !== undefined ? aiTier : (session.aiTier || 2)), 1, 5);
    var act = chooseBaseAction(session, tier, mySide);
    var party = foe ? session.enemyParty : session.playerParty, st = foe ? session._enemyState : session._playerState;
    var oSt = foe ? session._playerState : session._enemyState;
    var me = party[st.activeIndex], op = foe ? session.playerActive : session.enemyActive;
    if (!me || !op || !act) return act;
    var rng = session.rng || Math.random;
    if (act.type === "MOVE") {
      var idx = getAvailableMoveIndices(me, st, session);
      if (idx.length && isPointless(session, mySide, me.moves[act.moveIndex])) {
        var best = -1, top = -1;
        idx.forEach(function (i) {
          var mv = me.moves[i];
          if (isPointless(session, mySide, mv)) return;
          var v = mv.power > 0 ? estimateMoveDamage(me, op, mv, st.stages, oSt.stages, session, mySide).expected : 4;
          if (tier === 1) v = 1 + rng();
          if (v > top) { top = v; best = i; }
        });
        if (best >= 0) act = { type: "MOVE", moveIndex: best, reason: "useful_move" };
      }
      // Huấn luyện viên bậc 3 biết rút khỏi cặp đấu bất lợi rõ rệt.
      if (tier === 3 && !(st.consecutiveSwitches > 0)) {
        var danger = evaluateOpponentThreat(op, me, oSt.stages, st.stages, session, foe ? "player" : "enemy");
        var mine = me.moves[act.moveIndex], hit = mine && mine.power > 0 ? estimateMoveDamage(me, op, mine, st.stages, oSt.stages, session, mySide).average : 0;
        if (danger.maxEff >= 2 && danger.maxAvg < me.currentHp * 1.4 && hit < op.currentHp * 0.6 && rng() < 0.55) {
          var pick = -1, low = 1.01;
          getAliveBenchIndices(party, st.activeIndex).forEach(function (i) {
            var d = evaluateOpponentThreat(op, party[i], oSt.stages, {atk:0,def:0,spa:0,spd:0,spe:0}, session, foe ? "player" : "enemy");
            var r = d.maxAvg / Math.max(1, party[i].currentHp);
            if (d.maxEff <= 1 && r < low) { low = r; pick = i; }
          });
          if (pick >= 0 && low < 0.6) act = { type: "SWITCH", partyIndex: pick, reason: "type_switch" };
        }
      }
    }
    if (foe && act.type === "MOVE") act.stance = chooseStance(session, tier, act.moveIndex);
    return act;
  }
  // Đối thủ dùng cùng luật với người chơi và chỉ dựa vào thông tin đang hiện trên sân.
  function chooseStance(session, tier, index) {
    if (tier < 2 || (session.isWild && !session.isApexBoss)) return "neutral";
    var me = session.enemyActive, op = session.playerActive, mv = me && me.moves[index];
    if (!op || !mv || !mv.power || mv.category === "status") return "neutral";
    var es = session._enemyState, ps = session._playerState, rng = session.rng || Math.random;
    var est = estimateMoveDamage(me, op, mv, es.stages, ps.stages, session, "enemy");
    var threat = evaluateOpponentThreat(op, me, ps.stages, es.stages, session, "player");
    var finish = est.average >= op.currentHp, burstFinish = est.average * 1.35 >= op.currentHp;
    if (session.enemyMomentum) {
      if (!finish && burstFinish) return "burst";
      if (tier >= 4) return !finish && threat.maxAvg * 1.15 < me.currentHp && est.effectiveness >= 1 ? "burst" : "neutral";
      return rng() < 0.4 ? "burst" : "neutral";
    }
    if (finish) return "neutral";
    var hp = me.currentHp / Math.max(1, me.maxHp);
    if (tier >= 4) {
      if (threat.maxAvg >= me.currentHp && threat.maxAvg * 0.65 < me.currentHp) return "guard";
      if (session.momentum && threat.maxAvg * 1.35 >= me.currentHp * 0.6) return "guard";
      return (hp < 0.45 || est.average < op.currentHp * 0.3) && rng() < 0.6 ? "guard" : "neutral";
    }
    return hp < 0.4 && rng() < (tier === 3 ? 0.5 : 0.25) ? "guard" : "neutral";
  }

  function chooseBaseAction(session, aiTier, side) {
    var tier = clamp(Math.floor(aiTier !== undefined ? aiTier : (session.aiTier || 2)), 1, 5);
    var mySide = side || "enemy";
    var oppSide = mySide === "enemy" ? "player" : "enemy";
    var rng = session.rng || Math.random;

    var myParty = mySide === "enemy" ? session.enemyParty : session.playerParty;
    var oppParty = oppSide === "enemy" ? session.enemyParty : session.playerParty;
    var myState = mySide === "enemy" ? session._enemyState : session._playerState;
    var oppState = oppSide === "enemy" ? session._enemyState : session._playerState;

    var myMon = myParty[myState.activeIndex];
    var oppMon = oppParty[oppState.activeIndex];
    var availIdx = getAvailableMoveIndices(myMon, myState, session);
    if (!availIdx.length) return { type: "MOVE", moveIndex: 0 };

    if (tier >= 5) {
      return evaluateWorldMasterDecision(session, mySide);
    }

    if (tier === 1) {
      if (rng() < 0.70) {
        return { type: "MOVE", moveIndex: availIdx[Math.floor(rng() * availIdx.length)] };
      }
      var dmgChoices = availIdx.filter(function (idx) { return myMon.moves[idx].power > 0; });
      var pool = dmgChoices.length ? dmgChoices : availIdx;
      return { type: "MOVE", moveIndex: pool[Math.floor(rng() * pool.length)] };
    }

    if (tier === 2) {
      var scored2 = availIdx.map(function (idx) {
        var mv = myMon.moves[idx];
        var sc = mv.category === "status" ? 18 : estimateMoveDamage(myMon, oppMon, mv, myState.stages, oppState.stages, session, mySide).expected;
        return { idx: idx, score: sc };
      }).sort(function (a, b) { return b.score - a.score; });

      if (rng() < 0.25 && scored2.length > 1) {
        return { type: "MOVE", moveIndex: scored2[1].idx };
      }
      return { type: "MOVE", moveIndex: scored2[0].idx };
    }

    if (tier === 3) {
      var bench3 = getAliveBenchIndices(myParty, myState.activeIndex);
      var bestIdx3 = availIdx[0];
      var bestDmg3 = -1;
      var statusIdx3 = -1;
      for (var i = 0; i < availIdx.length; i++) {
        var idx3 = availIdx[i];
        var mv3 = myMon.moves[idx3];
        if (mv3.category === "status") {
          if (mv3.effect && mv3.effect.type === "status" && canApplyStatus(oppMon, mv3, session)) statusIdx3 = idx3;
          else if (mv3.effect && mv3.effect.type === "self_stat" && myMon.currentHp > myMon.maxHp * 0.78 && myState.stages.atk < 1 && myState.stages.spa < 1) statusIdx3 = idx3;
        } else {
          var est3 = estimateMoveDamage(myMon, oppMon, mv3, myState.stages, oppState.stages, session, mySide);
          if (est3.expected > bestDmg3) {
            bestDmg3 = est3.expected;
            bestIdx3 = idx3;
          }
        }
      }
      if (bestDmg3 <= 0 && bench3.length > 0 && (myState.consecutiveSwitches || 0) < 1) {
        return { type: "SWITCH", partyIndex: bench3[0] };
      }
      if (statusIdx3 >= 0 && bestDmg3 < oppMon.currentHp * 0.65 && rng() < 0.35) {
        return { type: "MOVE", moveIndex: statusIdx3 };
      }
      return { type: "MOVE", moveIndex: bestIdx3 };
    }

    var decision4 = evaluateWorldMasterDecision(session, mySide);
    if (decision4.type === "SWITCH" && rng() < 0.25) {
      var fallbackIdx = availIdx[0];
      var bestD4 = -1;
      for (var j = 0; j < availIdx.length; j++) {
        var id4 = availIdx[j];
        var m4 = myMon.moves[id4];
        if (m4.category !== "status") {
          var e4 = estimateMoveDamage(myMon, oppMon, m4, myState.stages, oppState.stages, session, mySide).expected;
          if (e4 > bestD4) { bestD4 = e4; fallbackIdx = id4; }
        }
      }
      return { type: "MOVE", moveIndex: fallbackIdx };
    }
    return decision4;
  }

  function chooseBestReplacement(session, side) {
    var mySide = side || "enemy";
    var oppSide = mySide === "enemy" ? "player" : "enemy";
    var myParty = mySide === "enemy" ? session.enemyParty : session.playerParty;
    var oppParty = oppSide === "enemy" ? session.enemyParty : session.playerParty;
    var oppState = oppSide === "enemy" ? session._enemyState : session._playerState;
    var oppMon = oppParty[oppState.activeIndex];
    var bench = getAliveBenchIndices(myParty, -1);
    if (!bench.length) return -1;

    var tier = mySide === "enemy" ? (session.aiTier || 2) : (session.playerAiTier || 1);
    if (tier <= 2 || !oppMon || oppMon.currentHp <= 0) {
      return bench[0];
    }

    var bestIdx = bench[0];
    var bestScore = -1e9;
    for (var i = 0; i < bench.length; i++) {
      var idx = bench[i];
      var cand = myParty[idx];
      var th = evaluateOpponentThreat(oppMon, cand, oppState.stages, { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, session, oppSide);
      var myBest = 0;
      for (var m = 0; m < cand.moves.length; m++) {
        var mv = cand.moves[m];
        if (mv.category === "status" || mv.pp <= 0) continue;
        var est = estimateMoveDamage(cand, oppMon, mv, { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, oppState.stages, session, mySide);
        if (est.average > myBest) myBest = est.average;
      }
      var spdBonus = getEffectiveSpeed(cand, { spe: 0 }, session) > getEffectiveSpeed(oppMon, oppState.stages, session) ? 25 : 0;
      var sc = (myBest / Math.max(1, oppMon.currentHp)) * 100 - (th.maxAvg / Math.max(1, cand.currentHp)) * 85 + spdBonus;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  // --------------------------------------------------------------------------
  // 6. LỚP BATTLESESSION V2 — ĐIỀU PHỐI TRẬN ĐẤU TOÀN DIỆN
  // --------------------------------------------------------------------------
  var WEATHER_NAMES = {
    clear: "Quang Đãng",
    rain: "Mưa Lớn",
    sun: "Nắng Gắt",
    sandstorm: "Bão Cát",
    snow: "Tuyết Rơi"
  };
  var TERRAIN_NAMES = {
    none: "Bình Thường",
    electric: "Địa Hình Điện",
    grassy: "Địa Hình Cỏ",
    psychic: "Địa Hình Tâm Linh",
    misty: "Địa Hình Sương Mù"
  };

  function freshSideState(activeIndex) {
    return {
      activeIndex: activeIndex,
      stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      lockedMoveId: null,
      flinched: false,
      consecutiveSwitches: 0,
      protected: false,
      protectStreak: 0,
      leechSeeded: false,
      badPoisonTurn: 0,
      tauntTurns: 0,
      justEntered: true,
      flashFireBoost: false,
      hazards: { stealth_rock: false, spikes: 0, toxic_spikes: 0, sticky_web: false },
      screens: { reflect: 0, light_screen: 0, aurora_veil: 0 }
    };
  }

  function findFirstAliveIndex(party) {
    for (var i = 0; i < party.length; i++) {
      if (party[i] && party[i].currentHp > 0) return i;
    }
    return 0;
  }

  function BattleSession(config) {
    var cfg = config || {};
    this.playerParty = cfg.playerParty || cfg.playerTeam || [];
    this.enemyParty = cfg.enemyParty || cfg.enemyTeam || [];
    this.playerTeam = this.playerParty;
    this.enemyTeam = this.enemyParty;

    this.isWild = !!cfg.isWild;
    this.isTournament = !!cfg.isTournament || !!cfg.isWorldChampionship;
    this.isWorldChampionship = !!cfg.isWorldChampionship || cfg.tournamentTier === "S";
    this.isTrainer = cfg.isTrainer !== undefined ? !!cfg.isTrainer : (!this.isWild);
    this.tournamentTier = cfg.tournamentTier || null;
    this.aiTier = clamp(Math.floor(cfg.aiTier !== undefined ? cfg.aiTier : (this.isWild ? 1 : 2)), 1, 5);
    this.enemyTrainerName = cfg.enemyTrainerName || (this.isWild ? "Pokémon Hoang Dã" : "Huấn Luyện Viên");
    this.enemyTrainerTitle = cfg.enemyTrainerTitle || "";
    this.provinceId = cfg.provinceId || "P01";
    this.arenaName = cfg.arenaName || "";
    this.timeOfDay = cfg.timeOfDay !== undefined ? cfg.timeOfDay : 0;
    this.isCave = !!cfg.isCave;
    this.collectorAuraBonus = clamp(cfg.collectorAuraBonus || 0, 0, 0.15);
    this.noExp = !!cfg.noExp;
    this.autoSwitchPlayer = !!cfg.autoSwitchPlayer;
    this.bag = cfg.bag || null;
    this.rng = typeof cfg.rng === "function" ? cfg.rng : Math.random;

    // Trạng thái sân đấu V2
    this.weather = cfg.weather || "clear";
    this.weatherTurns = cfg.weather && cfg.weather !== "clear" ? (cfg.weatherTurns || 5) : 0;
    this.terrain = cfg.terrain || "none";
    this.terrainTurns = cfg.terrain && cfg.terrain !== "none" ? (cfg.terrainTurns || 5) : 0;

    // Cộng Hưởng Linh Khí Đất Việt
    this.playerSpiritUsed = false;
    this.playerSpiritTurns = 0;
    var provMeta = global.PKVN_PROVINCE_BY_ID && global.PKVN_PROVINCE_BY_ID[this.provinceId];
    this.spiritRegionName = cfg.spiritRegionName || (provMeta && provMeta.name ? ("Linh Khí " + provMeta.name) : "Long Mạch Đất Việt");

    // Boss Bí Cảnh Thần Thú 2 Pha
    this.isApexBoss = !!cfg.isApexBoss;
    this.bossPhase = this.isApexBoss ? 1 : 0;
    this.bossShieldMax = 0;
    this.bossShieldHp = 0;

    this.turn = 0;
    // Thế đánh chỉ tồn tại trong trận. Lực được giữ cho cả đội khi đổi quân.
    this.momentum = 0;
    this.nextStance = "neutral";
    this.activeStance = "neutral";
    this.enemyMomentum = 0;
    this.enemyStance = "neutral";
    // Chuỗi khắc hệ: đòn khắc hệ hoặc chí mạng nối nhau, tối đa 4 nhịp.
    this.breakChain = 0;
    this.bestChain = 0;
    this.staggerTurns = 0;
    this.finished = false;
    this.winner = null;
    this.needsPlayerSwitch = false;
    this.pendingPivotSwitch = false;
    this._pendingTurnSteps = null;
    this._faintedThisTurn = { player: false, enemy: false };
    this._usedOnceAbilities = {};
    this.caughtPokemon = null;
    this.log = [];
    this.stats = { playerSwitches: 0, enemySwitches: 0, totalTurns: 0 };

    this._consumedItems = {};
    this._playerState = freshSideState(findFirstAliveIndex(this.playerParty));
    this._enemyState = freshSideState(findFirstAliveIndex(this.enemyParty));

    var p0 = this.playerActive;
    var e0 = this.enemyActive;
    if (p0 && e0) {
      var intro = this.isWild
        ? ("Một chú " + e0.nickname + " (Lv." + e0.level + ") hoang dã bất ngờ xuất hiện!")
        : (this.enemyTrainerName + " tung ra " + e0.nickname + " (Lv." + e0.level + ")!");
      this.log.push(intro);

      var initEvents = [];
      if (this.isApexBoss) {
        this.bossShieldMax = Math.max(80, Math.round(e0.maxHp * 1.15));
        this.bossShieldHp = this.bossShieldMax;
        var bossAtkKey = (e0.computedStats.atk >= e0.computedStats.spa) ? "atk" : "spa";
        this._enemyState.stages[bossAtkKey] = clamp((this._enemyState.stages[bossAtkKey] || 0) + 1, -6, 6);
        this.log.push("🛡️ " + e0.nickname + " triệu hồi Khiên Linh Khí Cổ Đại (" + this.bossShieldHp + " HP) và tăng +1 bậc " + (bossAtkKey === "atk" ? "Công Vật Lý" : "Công Đặc Biệt") + "!");
      }

      // Kích hoạt đặc tính vào sân theo tốc độ
      var pSpd = getEffectiveSpeed(p0, this._playerState.stages, this);
      var eSpd = getEffectiveSpeed(e0, this._enemyState.stages, this);
      if (pSpd >= eSpd) {
        this._triggerEntryAbility("player", initEvents);
        this._triggerEntryAbility("enemy", initEvents);
      } else {
        this._triggerEntryAbility("enemy", initEvents);
        this._triggerEntryAbility("player", initEvents);
      }
    }
  }

  Object.defineProperty(BattleSession.prototype, "playerActive", {
    get: function () { return this.playerParty[this._playerState.activeIndex] || null; }
  });
  Object.defineProperty(BattleSession.prototype, "enemyActive", {
    get: function () { return this.enemyParty[this._enemyState.activeIndex] || null; }
  });
  Object.defineProperty(BattleSession.prototype, "playerIndex", {
    get: function () { return this._playerState.activeIndex; }
  });
  Object.defineProperty(BattleSession.prototype, "enemyIndex", {
    get: function () { return this._enemyState.activeIndex; }
  });
  Object.defineProperty(BattleSession.prototype, "state", {
    get: function () {
      return {
        turn: this.turn,
        finished: this.finished,
        winner: this.winner,
        needsPlayerSwitch: this.needsPlayerSwitch,
        isWild: this.isWild,
        isTrainer: this.isTrainer,
        isTournament: this.isTournament,
        isWorldChampionship: this.isWorldChampionship,
        aiTier: this.aiTier,
        playerActive: this.playerActive,
        enemyActive: this.enemyActive,
        playerIndex: this.playerIndex,
        enemyIndex: this.enemyIndex,
        playerParty: this.playerParty,
        enemyParty: this.enemyParty,
        playerStages: Object.assign({}, this._playerState.stages),
        enemyStages: Object.assign({}, this._enemyState.stages),
        weather: this.weather,
        terrain: this.terrain,
        isApexBoss: this.isApexBoss,
        bossPhase: this.bossPhase,
        bossShieldHp: this.bossShieldHp,
        bossShieldMax: this.bossShieldMax,
        fieldSummary: this.getFieldSummary(),
        log: this.log
      };
    }
  });

  BattleSession.prototype.getFieldSummary = function () {
    var pMon = this.playerActive;
    var eMon = this.enemyActive;
    return {
      turn: this.turn,
      weather: this.weather,
      weatherName: WEATHER_NAMES[this.weather] || this.weather,
      weatherTurns: this.weatherTurns,
      terrain: this.terrain,
      terrainName: TERRAIN_NAMES[this.terrain] || this.terrain,
      terrainTurns: this.terrainTurns,
      spiritUsed: !!this.playerSpiritUsed,
      spiritActive: this.playerSpiritTurns > 0,
      spiritTurns: this.playerSpiritTurns,
      spiritRegionName: this.spiritRegionName,
      isApexBoss: !!this.isApexBoss,
      bossPhase: this.bossPhase,
      bossShieldHp: this.bossShieldHp,
      bossShieldMax: this.bossShieldMax,
      playerAbility: pMon ? getAbilityData(pMon.ability) : null,
      enemyAbility: eMon ? getAbilityData(eMon.ability) : null,
      player: {
        hazards: Object.assign({}, this._playerState.hazards),
        screens: Object.assign({}, this._playerState.screens),
        leechSeeded: !!this._playerState.leechSeeded,
        stages: Object.assign({}, this._playerState.stages),
        ability: pMon ? getAbilityData(pMon.ability) : null
      },
      enemy: {
        hazards: Object.assign({}, this._enemyState.hazards),
        screens: Object.assign({}, this._enemyState.screens),
        leechSeeded: !!this._enemyState.leechSeeded,
        stages: Object.assign({}, this._enemyState.stages),
        ability: eMon ? getAbilityData(eMon.ability) : null
      }
    };
  };

  BattleSession.prototype._pushEvent = function (events, ev) {
    events.push(ev);
    if (ev.text) this.log.push(ev.text);
  };

  BattleSession.prototype._getSide = function (side) {
    return side === "player"
      ? { side: "player", oppSide: "enemy", party: this.playerParty, oppParty: this.enemyParty, state: this._playerState, oppState: this._enemyState }
      : { side: "enemy", oppSide: "player", party: this.enemyParty, oppParty: this.playerParty, state: this._enemyState, oppState: this._playerState };
  };

  BattleSession.prototype._setWeather = function (weatherId, turns, events, sourceText) {
    this.weather = weatherId || "clear";
    this.weatherTurns = (this.weather === "clear") ? 0 : (turns || 5);
    var wName = WEATHER_NAMES[this.weather] || this.weather;
    this._pushEvent(events, {
      type: "WEATHER_CHANGE",
      weather: this.weather,
      turns: this.weatherTurns,
      text: sourceText || ("⛅ Thời tiết chiến trường chuyển sang " + wName + " (" + this.weatherTurns + " lượt)!")
    });
  };

  BattleSession.prototype._setTerrain = function (terrainId, turns, events, sourceText) {
    this.terrain = terrainId || "none";
    this.terrainTurns = (this.terrain === "none") ? 0 : (turns || 5);
    var tName = TERRAIN_NAMES[this.terrain] || this.terrain;
    this._pushEvent(events, {
      type: "TERRAIN_CHANGE",
      terrain: this.terrain,
      turns: this.terrainTurns,
      text: sourceText || ("🌐 Mặt sân phủ " + tName + " (" + this.terrainTurns + " lượt)!")
    });
  };

  BattleSession.prototype._triggerEntryAbility = function (side, events) {
    var ctx = this._getSide(side);
    var mon = ctx.party[ctx.state.activeIndex];
    var opp = ctx.oppParty[ctx.oppState.activeIndex];
    if (!mon || mon.currentHp <= 0) return;

    var ab = getAbilityData(mon.ability);
    var hooks = ab.hooks || {};

    if (hooks.oncePerBattle) {
      var onceKey = mon.uid + "_" + ab.id;
      if (this._usedOnceAbilities[onceKey]) return;
      this._usedOnceAbilities[onceKey] = true;
    }

    if (hooks.onEnterWeather && this.weather !== hooks.onEnterWeather) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " kích hoạt!"
      });
      this._setWeather(hooks.onEnterWeather, hooks.turns || 5, events);
    }

    if (hooks.onEnterTerrain && this.terrain !== hooks.onEnterTerrain) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " kích hoạt!"
      });
      this._setTerrain(hooks.onEnterTerrain, hooks.turns || 5, events);
    }

    if (hooks.onEnter === "lower_opp_atk" && opp && opp.currentHp > 0) {
      var oppAb = getAbilityData(opp.ability);
      var oppHooks = oppAb.hooks || {};
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " tỏa áp lực lên " + opp.nickname + "!"
      });
      if (oppHooks.immuneIntimidate || oppHooks.preventStatDrops) {
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: oppAb.id, abilityName: oppAb.name,
          text: opp.nickname + " miễn nhiễm Uy Hiếp nhờ [" + oppAb.name + "]!"
        });
      } else {
        this._applyStatChanges(opp, ctx.oppState, ctx.oppSide, { atk: -1 }, events, true);
        if (oppHooks.onRattledSpe) {
          this._applyStatChanges(opp, ctx.oppState, ctx.oppSide, { spe: 1 }, events, false);
        }
      }
    }

    if (hooks.onEnterSelfStat) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " bùng phát sức mạnh!"
      });
      var stObj = {};
      stObj[hooks.onEnterSelfStat] = hooks.delta || 1;
      this._applyStatChanges(mon, ctx.state, side, stObj, events, false);
    }

    if (hooks.onEnterDownload && opp && opp.currentHp > 0) {
      var targetStat = (opp.computedStats.def < opp.computedStats.spd) ? "atk" : "spa";
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] phân tích điểm yếu và tăng sức mạnh cho " + mon.nickname + "!"
      });
      var dlObj = {};
      dlObj[targetStat] = 1;
      this._applyStatChanges(mon, ctx.state, side, dlObj, events, false);
    }

    if (ab.id === "protosynthesis" && isWeatherActive(this, "sun")) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " cộng hưởng dưới ánh Nắng gắt!"
      });
    } else if (ab.id === "quark-drive" && this.terrain === "electric") {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ [" + ab.name + "] của " + mon.nickname + " kích hoạt năng lượng từ Sân Điện!"
      });
    } else if (ab.id === "pressure") {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "✨ " + mon.nickname + " tỏa ra [" + ab.name + "] đè nặng đối thủ!"
      });
    }
  };

  BattleSession.prototype._checkAndTriggerBerries = function (mon, side, events) {
    if (!mon || mon.currentHp <= 0) return;
    var item = hasActiveHeldItem(mon, this);
    if (!item) return;

    if (item.effectType === "auto_cure" && mon.status) {
      var oldSt = mon.status;
      mon.status = null;
      mon.sleepTurns = 0;
      this._consumedItems[mon.uid] = true;
      this._pushEvent(events, {
        type: "ITEM_TRIGGER", side: side, itemId: item.id, curedStatus: oldSt,
        text: mon.nickname + " kích hoạt " + item.name + " và hóa giải ngay trạng thái bất lợi!"
      });
    } else if (item.effectType === "pinch_heal" && mon.currentHp <= Math.floor(mon.maxHp * (item.threshold || 0.5))) {
      var healAmt = Math.max(1, Math.floor(mon.maxHp * (item.ratio || 0.25)));
      var before = mon.currentHp;
      mon.currentHp = Math.min(mon.maxHp, mon.currentHp + healAmt);
      this._consumedItems[mon.uid] = true;
      this._pushEvent(events, {
        type: "ITEM_TRIGGER", side: side, itemId: item.id, healed: mon.currentHp - before,
        hpBefore: before, hpAfter: mon.currentHp, maxHp: mon.maxHp,
        text: mon.nickname + " ăn " + item.name + " và hồi phục +" + (mon.currentHp - before) + " HP!"
      });
    }
  };

  BattleSession.prototype._applyStatChanges = function (mon, sideState, side, statsObj, events, fromOpponent) {
    var labels = { atk: "Công Vật Lý", def: "Thủ Vật Lý", spa: "Công Đặc Biệt", spd: "Thủ Đặc Biệt", spe: "Tốc Độ" };
    var ab = getAbilityData(mon.ability);
    var hooks = ab.hooks || {};
    var anyDrop = false;

    for (var k in statsObj) {
      if (!Object.prototype.hasOwnProperty.call(statsObj, k)) continue;
      var delta = statsObj[k];
      if (hooks.invertStatChanges) delta = -delta;
      if (hooks.doubleStatChanges) delta *= 2;

      if (fromOpponent && delta < 0 && hooks.preventStatDrops) {
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
          text: mon.nickname + " bảo toàn chỉ số nhờ [" + ab.name + "]!"
        });
        continue;
      }

      var prev = sideState.stages[k] || 0;
      var next = clamp(prev + delta, -6, 6);
      if (next === prev) continue;
      sideState.stages[k] = next;
      if (next - prev < 0) anyDrop = true;
      var dir = (next - prev) > 0 ? ("tăng +" + Math.abs(next - prev) + " bậc") : ("giảm -" + Math.abs(next - prev) + " bậc");
      this._pushEvent(events, {
        type: "STAT_CHANGE", side: side, stat: k, delta: next - prev, stage: next,
        text: (labels[k] || k) + " của " + mon.nickname + " " + dir + "!"
      });
    }

    if (fromOpponent && anyDrop && hooks.onStatDropBoost) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: side, abilityId: ab.id, abilityName: ab.name,
        text: "🔥 [" + ab.name + "] của " + mon.nickname + " bùng phát phản kháng!"
      });
      var boostObj = {};
      boostObj[hooks.onStatDropBoost.stat] = hooks.onStatDropBoost.delta || 2;
      this._applyStatChanges(mon, sideState, side, boostObj, events, false);
    }
  };

  BattleSession.prototype._tryApplyStatus = function (target, targetSide, move, events, sourceSide) {
    if (!canApplyStatus(target, move, this)) return false;
    var st = move.effect.status;
    target.status = st;
    var targetCtx = this._getSide(targetSide);
    if (st === "sleep") target.sleepTurns = 1 + Math.floor(this.rng() * 3);
    if (st === "bad_poison") targetCtx.state.badPoisonTurn = 1;
    var meta = PKVN_BATTLE.STATUS_META && PKVN_BATTLE.STATUS_META[st];
    this._pushEvent(events, {
      type: "STATUS_APPLY", side: targetSide, status: st,
      text: target.nickname + " bị dính trạng thái " + (meta ? meta.name : st) + "!"
    });
    this._checkAndTriggerBerries(target, targetSide, events);

    // Synchronize truyền trạng thái sang đối thủ
    var tAb = getAbilityData(target.ability);
    if (tAb.hooks && tAb.hooks.mirrorStatus && sourceSide && sourceSide !== targetSide && (st === "burn" || st === "paralyze" || st === "poison" || st === "bad_poison")) {
      var srcCtx = this._getSide(sourceSide);
      var srcMon = srcCtx.party[srcCtx.state.activeIndex];
      if (srcMon && srcMon.currentHp > 0 && canApplyStatus(srcMon, { type: move.type, effect: { status: st } }, this)) {
        srcMon.status = st;
        if (st === "bad_poison") srcCtx.state.badPoisonTurn = 1;
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: targetSide, abilityId: tAb.id, abilityName: tAb.name,
          text: "✨ [" + tAb.name + "] truyền ngược trạng thái " + (meta ? meta.name : st) + " sang " + srcMon.nickname + "!"
        });
      }
    }
    return true;
  };

  BattleSession.prototype._inflictDamage = function (targetSide, rawDmg, meta, events) {
    var m = meta || {};
    var ctx = this._getSide(targetSide);
    var target = ctx.party[ctx.state.activeIndex];
    if (!target || target.currentHp <= 0) {
      return { actualHpDmg: 0, shieldDmg: 0, brokeShield: false, triggeredSash: false, triggeredSturdy: false };
    }

    // Pha 1 của Boss Bí Cảnh Thần Thú: sát thương trừ vào bossShieldHp trước
    if (targetSide === "enemy" && this.isApexBoss && this.bossPhase === 1 && this.bossShieldHp > 0) {
      var shieldDmg = Math.min(this.bossShieldHp, Math.max(1, rawDmg));
      this.bossShieldHp -= shieldDmg;
      var overflow = Math.max(0, rawDmg - shieldDmg);
      var actualHpDmg = 0;
      var brokeShield = false;

      if (this.bossShieldHp <= 0) {
        this.bossShieldHp = 0;
        this.bossPhase = 2;
        brokeShield = true;
        var capOverflow = Math.min(overflow, Math.floor(target.maxHp * 0.25));
        if (target.currentHp > 1 && capOverflow >= target.currentHp) {
          capOverflow = target.currentHp - 1;
        }
        actualHpDmg = capOverflow;
        target.currentHp = Math.max(1, target.currentHp - actualHpDmg);
      }

      return {
        actualHpDmg: actualHpDmg,
        shieldDmg: shieldDmg,
        shieldHpAfter: this.bossShieldHp,
        shieldMax: this.bossShieldMax,
        brokeShield: brokeShield,
        triggeredSash: false,
        triggeredSturdy: false
      };
    }

    var dmg = Math.max(1, rawDmg);
    var triggeredSash = false;
    var triggeredSturdy = false;

    if (!m.isIndirect) {
      var defItem = hasActiveHeldItem(target, this);
      var defAb = getAbilityData(target.ability);
      if (defAb.hooks && defAb.hooks.surviveFullHp && !m.ignoreTargetAbility && target.currentHp === target.maxHp && dmg >= target.currentHp) {
        dmg = target.currentHp - 1;
        triggeredSturdy = true;
      } else if (defItem && defItem.effectType === "survive_ohko" && target.currentHp === target.maxHp && dmg >= target.currentHp) {
        dmg = target.currentHp - 1;
        triggeredSash = true;
        this._consumedItems[target.uid] = true;
      }
    }

    target.currentHp = Math.max(0, target.currentHp - dmg);
    return {
      actualHpDmg: dmg,
      shieldDmg: 0,
      shieldHpAfter: this.bossShieldHp,
      shieldMax: this.bossShieldMax,
      brokeShield: false,
      triggeredSash: triggeredSash,
      triggeredSturdy: triggeredSturdy
    };
  };

  BattleSession.prototype._applyEntryHazards = function (side, events) {
    var ctx = this._getSide(side);
    var mon = ctx.party[ctx.state.activeIndex];
    var hz = ctx.state.hazards;
    if (!mon || mon.currentHp <= 0 || !hz) return;

    var ab = getAbilityData(mon.ability);
    var hooks = ab.hooks || {};
    var grounded = isGroundedMon(mon);

    // Toxic Spikes: hệ Độc chạm đất dọn sạch ngay
    if (hz.toxic_spikes > 0 && grounded) {
      if (mon.types && mon.types.indexOf("poison") >= 0) {
        hz.toxic_spikes = 0;
        this._pushEvent(events, {
          type: "HAZARDS_CLEARED", side: side, hazard: "toxic_spikes",
          text: mon.nickname + " (hệ Độc) hấp thụ sạch Chông Độc trên sân!"
        });
      } else if (!mon.status && !hooks.immuneAllStatus && hooks.immuneStatus !== "poison" && !(mon.types && mon.types.indexOf("steel") >= 0)) {
        var toxicStatus = hz.toxic_spikes >= 2 ? "bad_poison" : "poison";
        this._tryApplyStatus(mon, side, { type: "poison", effect: { status: toxicStatus } }, events);
      }
    }

    // Sticky Web
    if (hz.sticky_web && grounded) {
      this._pushEvent(events, {
        type: "HAZARD_TRIGGER", side: side, hazard: "sticky_web",
        text: "🕸️ " + mon.nickname + " vướng phải Mạng Nhện Dính!"
      });
      this._applyStatChanges(mon, ctx.state, side, { spe: -1 }, events, true);
    }

    // Stealth Rock
    if (hz.stealth_rock && !hooks.immuneIndirect) {
      var rockEff = PKVN_BATTLE.getTypeEffectiveness("rock", mon.types);
      var srDmg = Math.max(1, Math.floor(mon.maxHp * 0.125 * rockEff));
      var srBefore = mon.currentHp;
      mon.currentHp = Math.max(0, mon.currentHp - srDmg);
      this._pushEvent(events, {
        type: "HAZARD_TRIGGER", side: side, hazard: "stealth_rock", damage: srDmg,
        hpBefore: srBefore, hpAfter: mon.currentHp, maxHp: mon.maxHp,
        text: "🪨 Đá Lén đâm trúng " + mon.nickname + " gây -" + srDmg + " HP!"
      });
      if (mon.currentHp <= 0) {
        this._handleFaint(side, events);
        return;
      }
    }

    // Spikes
    if (hz.spikes > 0 && grounded && !hooks.immuneIndirect) {
      var spRatio = hz.spikes === 1 ? (1 / 8) : (hz.spikes === 2 ? (1 / 6) : (1 / 4));
      var spDmg = Math.max(1, Math.floor(mon.maxHp * spRatio));
      var spBefore = mon.currentHp;
      mon.currentHp = Math.max(0, mon.currentHp - spDmg);
      this._pushEvent(events, {
        type: "HAZARD_TRIGGER", side: side, hazard: "spikes", damage: spDmg,
        hpBefore: spBefore, hpAfter: mon.currentHp, maxHp: mon.maxHp,
        text: "📌 Đinh Sắt gây -" + spDmg + " HP cho " + mon.nickname + " khi vào sân!"
      });
      if (mon.currentHp <= 0) {
        this._handleFaint(side, events);
      }
    }
  };

  BattleSession.prototype._performSwitch = function (side, newIndex, events, isForced) {
    var ctx = this._getSide(side);
    var oldMon = ctx.party[ctx.state.activeIndex];
    var targetMon = ctx.party[newIndex];
    if (!targetMon || targetMon.currentHp <= 0) return false;
    if (!isForced && newIndex === ctx.state.activeIndex) return false;

    // Ability khi rời sân (Regenerator, Natural Cure)
    if (oldMon && oldMon.currentHp > 0 && oldMon !== targetMon) {
      var oldAb = getAbilityData(oldMon.ability);
      if (oldAb.hooks && oldAb.hooks.onSwitchOutHealRatio && oldMon.currentHp < oldMon.maxHp) {
        var rHeal = Math.max(1, Math.floor(oldMon.maxHp * oldAb.hooks.onSwitchOutHealRatio));
        oldMon.currentHp = Math.min(oldMon.maxHp, oldMon.currentHp + rHeal);
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: side, abilityId: oldAb.id, abilityName: oldAb.name,
          text: "✨ [" + oldAb.name + "] giúp " + oldMon.nickname + " hồi +" + rHeal + " HP khi rút về nghỉ!"
        });
      }
      if (oldAb.hooks && oldAb.hooks.cureStatusOnSwitchOut && oldMon.status) {
        oldMon.status = null;
        oldMon.sleepTurns = 0;
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: side, abilityId: oldAb.id, abilityName: oldAb.name,
          text: "✨ [" + oldAb.name + "] thanh lọc sạch trạng thái bất lợi cho " + oldMon.nickname + "!"
        });
      }
    }

    ctx.state.activeIndex = newIndex;
    ctx.state.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    ctx.state.lockedMoveId = null;
    ctx.state.flinched = false;
    ctx.state.protected = false;
    ctx.state.protectStreak = 0;
    ctx.state.leechSeeded = false;
    ctx.state.badPoisonTurn = 0;
    ctx.state.tauntTurns = 0;
    ctx.state.justEntered = true;
    ctx.state.flashFireBoost = false;

    if (!isForced) {
      ctx.state.consecutiveSwitches = (ctx.state.consecutiveSwitches || 0) + 1;
      if (side === "player") this.stats.playerSwitches += 1;
      else this.stats.enemySwitches += 1;
    } else {
      ctx.state.consecutiveSwitches = 0;
    }

    var text = side === "player"
      ? ("Lên đi, " + targetMon.nickname + " (Lv." + targetMon.level + ")!")
      : (this.enemyTrainerName + (isForced ? " tung ra " : " chủ động đổi chiến thuật sang ") + targetMon.nickname + " (Lv." + targetMon.level + ")!");
    this._pushEvent(events, {
      type: "SWITCH", side: side, partyIndex: newIndex, speciesId: targetMon.speciesId,
      isShiny: !!targetMon.isShiny, isForced: !!isForced, text: text
    });

    this._applyEntryHazards(side, events);
    if (!this.finished && targetMon.currentHp > 0) {
      this._triggerEntryAbility(side, events);
    }
    return true;
  };

  BattleSession.prototype._handleFaint = function (faintedSide, events) {
    var ctx = this._getSide(faintedSide);
    var faintedMon = ctx.party[ctx.state.activeIndex];
    if (!faintedMon || faintedMon.currentHp > 0) return;

    this._faintedThisTurn[faintedSide] = true;
    faintedMon.currentHp = 0;
    faintedMon.status = null;
    this._pushEvent(events, {
      type: "FAINT", side: faintedSide, speciesId: faintedMon.speciesId,
      text: faintedMon.nickname + " đã kiệt sức và gục ngã!"
    });

    // Moxie / Beast Boost / Soul-Heart bên đối thủ khi hạ gục
    var oppActive = ctx.oppParty[ctx.oppState.activeIndex];
    if (oppActive && oppActive.currentHp > 0) {
      var oppAb = getAbilityData(oppActive.ability);
      if (oppAb.hooks && oppAb.hooks.onKOStat) {
        var boostKey = oppAb.hooks.onKOStat === "highest" ? getHighestStatKey(oppActive) : oppAb.hooks.onKOStat;
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: oppAb.id, abilityName: oppAb.name,
          text: "🔥 [" + oppAb.name + "] của " + oppActive.nickname + " kích hoạt sau khi hạ gục đối thủ!"
        });
        var koObj = {};
        koObj[boostKey] = oppAb.hooks.delta || 1;
        this._applyStatChanges(oppActive, ctx.oppState, ctx.oppSide, koObj, events, false);
      }
    }

    if (faintedSide === "enemy" && !this.noExp) {
      var fSp = getSpecies(faintedMon.speciesId);
      var baseExp = fSp.baseExp || 110;
      var trainerMult = this.isWild ? 1.0 : (this.isWorldChampionship ? 2.2 : 1.5);
      var rawExp = Math.max(18, Math.floor((baseExp * faintedMon.level * trainerMult) / 5));

      var pActive = this.playerActive;
      if (pActive && pActive.currentHp > 0) {
        var res = gainExpAndCheckEvolution(pActive, rawExp, { autoEvolve: false });
        this._pushEvent(events, {
          type: "EXP_GAIN", side: "player", partyIndex: this._playerState.activeIndex,
          exp: rawExp, text: pActive.nickname + " nhận được +" + rawExp + " điểm kinh nghiệm!"
        });
        if (res.leveledUp) {
          this._pushEvent(events, {
            type: "LEVEL_UP", side: "player", partyIndex: this._playerState.activeIndex,
            oldLevel: res.oldLevel, newLevel: res.newLevel, learnedMoves: res.learnedMoves,
            pendingLearnMoves: res.pendingLearnMoves,
            text: pActive.nickname + " đã thăng lên Cấp " + res.newLevel + "!"
          });
        }
        if (res.canEvolve) {
          this._pushEvent(events, {
            type: "EVOLUTION_READY", side: "player", partyIndex: this._playerState.activeIndex,
            options: res.evolutionOptions,
            text: "✨ " + pActive.nickname + " đang phát sáng và sẵn sàng tiến hóa thành " + res.evolutionOptions[0].name + "!"
          });
        }
      }
      var shareExp = Math.max(8, Math.floor(rawExp * 0.35));
      for (var pi = 0; pi < this.playerParty.length; pi++) {
        if (pi === this._playerState.activeIndex) continue;
        var ally = this.playerParty[pi];
        if (ally && ally.currentHp > 0 && ally.level < 100) {
          var aRes = gainExpAndCheckEvolution(ally, shareExp, { autoEvolve: false });
          if (aRes.leveledUp) {
            this._pushEvent(events, {
              type: "LEVEL_UP", side: "player", partyIndex: pi,
              oldLevel: aRes.oldLevel, newLevel: aRes.newLevel, learnedMoves: aRes.learnedMoves,
              pendingLearnMoves: aRes.pendingLearnMoves,
              text: "Đồng đội " + ally.nickname + " cũng tăng lên Cấp " + aRes.newLevel + "!"
            });
          }
          if (aRes.canEvolve) {
            this._pushEvent(events, {
              type: "EVOLUTION_READY", side: "player", partyIndex: pi,
              options: aRes.evolutionOptions,
              text: "✨ " + ally.nickname + " đã đủ điều kiện tiến hóa thành " + aRes.evolutionOptions[0].name + "!"
            });
          }
        }
      }
    }

    var aliveBench = getAliveBenchIndices(ctx.party, -1);
    if (!aliveBench.length) {
      this.finished = true;
      this.winner = ctx.oppSide;
      var winText = this.winner === "player"
        ? (this.isWild ? "Bạn đã đánh bại Pokémon hoang dã!" : ("Chiến thắng vang dội trước " + this.enemyTrainerName + "!"))
        : "Toàn bộ đội hình của bạn đã kiệt sức...";
      this._pushEvent(events, {
        type: "BATTLE_END", winner: this.winner, text: winText
      });
      return;
    }

    if (faintedSide === "enemy") {
      var nextEnemyIdx = chooseBestReplacement(this, "enemy");
      if (nextEnemyIdx >= 0) {
        this._performSwitch("enemy", nextEnemyIdx, events, true);
      }
    } else {
      if (this.autoSwitchPlayer) {
        var nextPlayerIdx = chooseBestReplacement(this, "player");
        if (nextPlayerIdx >= 0) this._performSwitch("player", nextPlayerIdx, events, true);
      } else {
        this.needsPlayerSwitch = true;
        this.pendingPivotSwitch = false;
        this._pushEvent(events, {
          type: "NEED_SWITCH", side: "player",
          text: "Hãy chọn Pokémon tiếp theo trong đội hình để tiếp tục chiến đấu!"
        });
      }
    }
  };

  BattleSession.prototype._handlePivotAfterMove = function (side, attacker, events) {
    var ctx = this._getSide(side);
    if (this.finished || !attacker || attacker.currentHp <= 0) return false;
    var bench = getAliveBenchIndices(ctx.party, ctx.state.activeIndex);
    if (!bench.length) return false;

    if (side === "enemy" || this.autoSwitchPlayer) {
      var nextIdx = chooseBestReplacement(this, side);
      if (nextIdx >= 0 && nextIdx !== ctx.state.activeIndex) {
        this._performSwitch(side, nextIdx, events, true);
        return true;
      }
      return false;
    }

    this.needsPlayerSwitch = true;
    this.pendingPivotSwitch = true;
    this._pushEvent(events, {
      type: "NEED_SWITCH", side: "player", isPivot: true,
      text: "🔄 " + attacker.nickname + " rút lui an toàn! Hãy chọn đồng đội kế tiếp ra sân!"
    });
    return true;
  };

  function moveAccuracy(mv, attHooks, defHooks, session) {
    var acc = (mv.accuracy !== undefined ? mv.accuracy : 100);
    if (mv.effect && mv.effect.alwaysHitInRain && isWeatherActive(session, "rain")) acc = 100;
    if (mv.effect && mv.effect.alwaysHitInSnow && isWeatherActive(session, "snow")) acc = 100;
    if (attHooks.alwaysHit || defHooks.alwaysHit) acc = 100;
    if (attHooks.accMult) acc = Math.min(100, acc * attHooks.accMult);
    if (mv.category === "physical" && attHooks.physicalAccMult) acc *= attHooks.physicalAccMult;
    return Math.min(100, acc);
  }

  function healingRatio(effect, session) {
    if (!effect.weatherScaled) return effect.ratio || 0.5;
    if (isWeatherActive(session, "sun")) return 0.66;
    if (session.weather !== "clear" && !isWeatherActive(session, "clear")) return 0.25;
    return effect.ratio || 0.5;
  }

  BattleSession.prototype._executeMoveAction = function (side, moveIndex, events) {
    if (this.finished || this._faintedThisTurn[side]) return;
    var ctx = this._getSide(side);
    var attacker = ctx.party[ctx.state.activeIndex];
    var defender = ctx.oppParty[ctx.oppState.activeIndex];
    if (!attacker || attacker.currentHp <= 0 || !defender || defender.currentHp <= 0) return;

    ctx.state.consecutiveSwitches = 0;
    var wasJustEntered = !!ctx.state.justEntered;
    ctx.state.justEntered = false;

    // Kiểm tra Chùn bước (Flinch)
    if (ctx.state.flinched) {
      ctx.state.flinched = false;
      var flAb = getAbilityData(attacker.ability);
      if (!(flAb.hooks && flAb.hooks.immuneFlinch)) {
        this._pushEvent(events, {
          type: "MESSAGE", side: side,
          text: attacker.nickname + " bị chùn bước và không thể ra đòn!"
        });
        return;
      }
    }

    // Kiểm tra trạng thái đầu hành động (Ngủ, Đóng băng, Tê liệt)
    if (attacker.status === "sleep") {
      attacker.sleepTurns = (attacker.sleepTurns || 1) - 1;
      if (attacker.sleepTurns <= 0) {
        attacker.status = null;
        this._pushEvent(events, {
          type: "MESSAGE", side: side,
          text: attacker.nickname + " đã tỉnh giấc!"
        });
      } else {
        this._pushEvent(events, {
          type: "MESSAGE", side: side,
          text: attacker.nickname + " đang ngủ say không thể hành động..."
        });
        return;
      }
    }

    var mv = attacker.moves[moveIndex] || attacker.moves[0];
    if (!mv) return;

    if (ctx.state.tauntTurns > 0 && mv.category === "status") {
      this._pushEvent(events, {
        type: "MESSAGE", side: side,
        text: attacker.nickname + " đang bị Khiêu Khích nên không thể dùng chiêu Trạng thái!"
      });
      return;
    }

    if (attacker.status === "freeze") {
      if (mv.type === "fire" || this.rng() < 0.22) {
        attacker.status = null;
        this._pushEvent(events, {
          type: "MESSAGE", side: side,
          text: attacker.nickname + " đã phá tan lớp băng!"
        });
      } else {
        this._pushEvent(events, {
          type: "MESSAGE", side: side,
          text: attacker.nickname + " đang bị đóng băng cứng!"
        });
        return;
      }
    }

    if (attacker.status === "paralyze" && this.rng() < 0.25) {
      this._pushEvent(events, {
        type: "MESSAGE", side: side,
        text: attacker.nickname + " bị tê cứng toàn thân, không thể tung chiêu!"
      });
      return;
    }

    var attItem = hasActiveHeldItem(attacker, this);
    if (attItem && attItem.effectType === "choice" && !ctx.state.lockedMoveId) {
      ctx.state.lockedMoveId = mv.id;
    }

    var attAb = getAbilityData(attacker.ability);
    var defAb = getAbilityData(defender.ability);
    var attHooks = attAb.hooks || {};
    var defHooks = defAb.hooks || {};
    var ignoreDefAb = !!attHooks.ignoreTargetAbility && !defHooks.ignoreMoldBreaker;

    var ppCost = (defHooks.extraPpDrain && mv.category !== "status") ? (1 + defHooks.extraPpDrain) : 1;
    if (mv.pp > 0) mv.pp = Math.max(0, mv.pp - ppCost);

    if (!mv.effect || mv.effect.type !== "protect") {
      ctx.state.protectStreak = 0;
    }

    var effectiveMoveType = getEffectiveMoveType(mv, attacker);
    this._pushEvent(events, {
      type: "MOVE_USE",
      side: side,
      targetSide: ctx.oppSide,
      moveId: mv.id,
      moveName: mv.name,
      moveType: effectiveMoveType,
      moveCategory: mv.category,
      text: attacker.nickname + " tung chiêu " + mv.shortName + "!"
    });

    // Fake Out / First Impression chỉ dùng được lượt đầu vào sân
    if (mv.effect && mv.effect.firstTurnOnly && !wasJustEntered) {
      this._pushEvent(events, {
        type: "MISS", side: side, targetSide: ctx.oppSide, moveId: mv.id,
        text: "Nhưng chiêu thức này chỉ thành công ở lượt đầu tiên ngay khi vừa ra sân!"
      });
      return;
    }

    // Kiểm tra độ chính xác
    var acc = moveAccuracy(mv, attHooks, defHooks, this);

    if (acc < 100 && (this.rng() * 100) > acc) {
      this._pushEvent(events, {
        type: "MISS", side: side, targetSide: ctx.oppSide, moveId: mv.id,
        text: "Nhưng đòn đánh đã trượt mục tiêu!"
      });
      if (mv.effect && mv.effect.type === "crash_on_miss" && attacker.currentHp > 0) {
        var crashDmg = Math.max(1, Math.floor(attacker.maxHp * (mv.effect.ratio || 0.35)));
        var cBefore = attacker.currentHp;
        attacker.currentHp = Math.max(0, attacker.currentHp - crashDmg);
        this._pushEvent(events, {
          type: "DAMAGE", side: side, damage: crashDmg, isRecoil: true,
          hpBefore: cBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " hụt đà lao xuống đất chịu -" + crashDmg + " HP!"
        });
        if (attacker.currentHp <= 0) this._handleFaint(side, events);
      }
      return;
    }

    // Xử lý chiêu TRẠNG THÁI (STATUS)
    if (mv.category === "status") {
      var ef = mv.effect || {};
      if (ef.type === "protect") {
        var protectSuccessProb = 1 / Math.pow(2, ctx.state.protectStreak || 0);
        if (this.rng() <= protectSuccessProb) {
          ctx.state.protected = true;
          ctx.state.protectStreak = (ctx.state.protectStreak || 0) + 1;
          this._pushEvent(events, {
            type: "PROTECT", side: side,
            text: "🛡️ " + attacker.nickname + " dựng kết giới Bảo Hộ hoàn hảo!"
          });
        } else {
          ctx.state.protectStreak = 0;
          this._pushEvent(events, {
            type: "MESSAGE", side: side,
            text: "Nhưng kết giới Bảo Hộ liên tiếp đã thất bại!"
          });
        }
        return;
      }

      if (ef.type === "heal") {
        var ratio = healingRatio(ef, this);
        var healAmt = Math.max(1, Math.floor(attacker.maxHp * ratio));
        var hpBefore = attacker.currentHp;
        attacker.currentHp = Math.min(attacker.maxHp, attacker.currentHp + healAmt);
        this._pushEvent(events, {
          type: "HEAL", side: side, healed: attacker.currentHp - hpBefore,
          hpBefore: hpBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " hồi phục +" + (attacker.currentHp - hpBefore) + " HP!"
        });
        return;
      }

      if (ef.type === "belly_drum") {
        var cost = Math.floor(attacker.maxHp / 2);
        if (attacker.currentHp <= cost || ctx.state.stages.atk >= 6) {
          this._pushEvent(events, { type: "MESSAGE", side: side, text: "Nhưng " + attacker.nickname + " không đủ HP để đánh Trống Bụng!" });
        } else {
          attacker.currentHp -= cost;
          this._applyStatChanges(attacker, ctx.state, side, { atk: 6 }, events, false);
        }
        return;
      }

      if (ef.type === "self_stat" && ef.stats) {
        this._applyStatChanges(attacker, ctx.state, side, ef.stats, events, false);
        return;
      }

      if (ef.type === "weather") {
        this._setWeather(ef.weather, ef.turns || 5, events);
        return;
      }

      if (ef.type === "terrain") {
        this._setTerrain(ef.terrain, ef.turns || 5, events);
        return;
      }

      if (ef.type === "screen") {
        ctx.state.screens[ef.screen] = ef.turns || 5;
        var sLabels = { reflect: "Kết Giới Phản Lực", light_screen: "Màn Ánh Sáng", aurora_veil: "Màn Cực Quang" };
        this._pushEvent(events, {
          type: "SCREEN_SET", side: side, screen: ef.screen, turns: ef.turns || 5,
          text: "🔷 Phe " + (side === "player" ? "bạn" : this.enemyTrainerName) + " dựng " + (sLabels[ef.screen] || ef.screen) + " trong " + (ef.turns || 5) + " lượt!"
        });
        return;
      }

      if (ef.type === "clear_hazards") {
        this._playerState.hazards = { stealth_rock: false, spikes: 0, toxic_spikes: 0, sticky_web: false };
        this._enemyState.hazards = { stealth_rock: false, spikes: 0, toxic_spikes: 0, sticky_web: false };
        if (ef.clearScreens) {
          ctx.oppState.screens = { reflect: 0, light_screen: 0, aurora_veil: 0 };
        }
        this._pushEvent(events, {
          type: "HAZARDS_CLEARED", side: side,
          text: "💨 " + attacker.nickname + " thổi bay toàn bộ Bẫy Sân" + (ef.clearScreens ? " và Tường Chắn của đối thủ!" : "!")
        });
        return;
      }

      // Các chiêu Status nhắm sang đối thủ: kiểm tra Protect, Prankster vs Dark, Good as Gold, Magic Bounce
      if (ctx.oppState.protected) {
        this._pushEvent(events, {
          type: "MESSAGE", side: ctx.oppSide,
          text: "🛡️ Nhưng " + defender.nickname + " đã tự bảo vệ an toàn!"
        });
        return;
      }
      if (attHooks.statusPriorityBoost && defender.types && defender.types.indexOf("dark") >= 0 && ef.type !== "hazard") {
        this._pushEvent(events, {
          type: "MESSAGE", side: ctx.oppSide,
          text: "Nhưng hệ Bóng Tối miễn nhiễm với chiêu Trạng thái từ [" + attAb.name + "]!"
        });
        return;
      }
      if (!ignoreDefAb && defHooks.immuneStatusMoves && ef.type !== "hazard") {
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
          text: "✨ " + defender.nickname + " miễn nhiễm hoàn toàn nhờ [" + defAb.name + "]!"
        });
        return;
      }

      // Magic Bounce phản lại Hazard / Status
      if (!ignoreDefAb && defHooks.reflectStatusMoves && (ef.type === "hazard" || ef.type === "status" || ef.type === "leech_seed" || ef.type === "taunt" || ef.type === "target_stat")) {
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
          text: "🪞 [" + defAb.name + "] phản ngược chiêu " + mv.shortName + " về phía " + attacker.nickname + "!"
        });
        if (ef.type === "hazard") {
          this._placeHazardOnSide(side, ef.hazard, events);
        } else if (ef.type === "status") {
          this._tryApplyStatus(attacker, side, mv, events, ctx.oppSide);
        } else if (ef.type === "target_stat" && ef.stats) {
          this._applyStatChanges(attacker, ctx.state, side, ef.stats, events, true);
        }
        return;
      }

      if (ef.type === "hazard") {
        this._placeHazardOnSide(ctx.oppSide, ef.hazard, events);
        return;
      }

      if (ef.type === "leech_seed") {
        if (defender.types && defender.types.indexOf("grass") >= 0) {
          this._pushEvent(events, { type: "MESSAGE", side: ctx.oppSide, text: defender.nickname + " (hệ Cỏ) miễn nhiễm Hạt Giống Ký Sinh!" });
        } else if (ctx.oppState.leechSeeded) {
          this._pushEvent(events, { type: "MESSAGE", side: ctx.oppSide, text: defender.nickname + " đã bị ký sinh sẵn rồi!" });
        } else {
          ctx.oppState.leechSeeded = true;
          this._pushEvent(events, { type: "LEECH_SEED_APPLY", side: ctx.oppSide, text: "🌱 " + defender.nickname + " bị gieo Hạt Giống Ký Sinh!" });
        }
        return;
      }

      if (ef.type === "taunt") {
        if (defHooks.immuneTaunt) {
          this._pushEvent(events, { type: "MESSAGE", side: ctx.oppSide, text: defender.nickname + " miễn nhiễm Khiêu Khích!" });
        } else {
          ctx.oppState.tauntTurns = ef.turns || 3;
          this._pushEvent(events, { type: "MESSAGE", side: ctx.oppSide, text: "💢 " + defender.nickname + " bị Khiêu Khích trong " + ctx.oppState.tauntTurns + " lượt!" });
        }
        return;
      }

      if (ef.type === "target_stat" && ef.stats) {
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, ef.stats, events, true);
        return;
      }

      if (ef.type === "pivot" && ef.targetStats) {
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, ef.targetStats, events, true);
        this._handlePivotAfterMove(side, attacker, events);
        return;
      }

      if (ef.type === "status") {
        if (!this._tryApplyStatus(defender, ctx.oppSide, mv, events, side)) {
          this._pushEvent(events, {
            type: "MESSAGE", side: ctx.oppSide,
            text: "Nhưng chiêu thức không có tác dụng lên " + defender.nickname + "!"
          });
        }
      }
      return;
    }

    // Xử lý chiêu TẤN CÔNG (PHYSICAL / SPECIAL)
    // 1. Kiểm tra Protect / Detect
    var bypassProtect = !!(mv.effect && mv.effect.type === "ignore_protect") || (mv.category === "physical" && !!attHooks.bypassProtectOnPhysical);
    if (ctx.oppState.protected && !bypassProtect) {
      this._pushEvent(events, {
        type: "MESSAGE", side: ctx.oppSide,
        text: "🛡️ Nhưng " + defender.nickname + " đã chặn đứng đòn đánh nhờ Bảo Hộ!"
      });
      return;
    }

    // 2. Kiểm tra Psychic Terrain chặn đòn ưu tiên (+1 trở lên) lên mục tiêu chạm đất
    var effPrio = (mv.priority || 0)
      + (attHooks.healingPriorityBoost && mv.effect && mv.effect.type === "drain" ? attHooks.healingPriorityBoost : 0)
      + (attHooks.flyingPriorityBoost && effectiveMoveType === "flying" && attacker.currentHp >= Math.ceil(attacker.maxHp * 0.5) ? attHooks.flyingPriorityBoost : 0);
    if (this.terrain === "psychic" && effPrio > 0 && isGroundedMon(defender)) {
      this._pushEvent(events, {
        type: "MESSAGE", side: ctx.oppSide,
        text: "🔮 Địa Hình Tâm Linh chặn đứng đòn đánh ưu tiên nhắm vào " + defender.nickname + "!"
      });
      return;
    }

    // 3. Phá Tường Chắn trước khi tính sát thương (Brick Break, Psychic Fangs)
    if (mv.effect && mv.effect.clearScreens && ctx.oppState.screens) {
      var sc = ctx.oppState.screens;
      if (sc.reflect > 0 || sc.light_screen > 0 || sc.aurora_veil > 0) {
        sc.reflect = 0; sc.light_screen = 0; sc.aurora_veil = 0;
        this._pushEvent(events, {
          type: "SCREEN_BREAK", side: ctx.oppSide,
          text: "💥 " + mv.shortName + " đập tan toàn bộ Tường Chắn của đối thủ!"
        });
      }
    }

    var highCrit = !!(mv.effect && mv.effect.type === "high_crit");
    var alwaysCrit = !!(mv.effect && mv.effect.type === "always_crit");
    var critChance = alwaysCrit ? 1.0 : ((highCrit ? (1 / 6) : (1 / 16)) + (attHooks.critChanceBonus || 0));
    var isCrit = (!ignoreDefAb && defHooks.immuneCrit) ? false : (this.rng() < critChance);
    var randFactor = 0.85 + this.rng() * 0.15;
    var detail = computeDamageDetail(attacker, defender, mv, ctx.state.stages, ctx.oppState.stages, this, side, isCrit, randFactor);
    detail.damage = stanceDamage(detail.damage, side, this.activeStance, this.enemyStance);
    if (side === "player" && detail.damage > 0) detail.damage = Math.max(1, Math.round(detail.damage * this.chainBonus(detail.effectiveness, isCrit)));

    // Miễn nhiễm do Ability (Levitate, Flash Fire, Water Absorb, Volt Absorb, Lightning Rod, Sap Sipper, Storm Drain, Motor Drive, Earth Eater, Wonder Guard...)
    if (detail.abilityImmunity && detail.abilityImmunity.immune) {
      var imm = detail.abilityImmunity;
      var immAb = imm.ability;
      if (imm.reason === "absorb") {
        if (imm.healRatio > 0) {
          var abHeal = Math.max(1, Math.floor(defender.maxHp * imm.healRatio));
          var abBefore = defender.currentHp;
          defender.currentHp = Math.min(defender.maxHp, defender.currentHp + abHeal);
          this._pushEvent(events, {
            type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: immAb.id, abilityName: immAb.name,
            healed: defender.currentHp - abBefore, hpAfter: defender.currentHp, maxHp: defender.maxHp,
            text: "✨ [" + immAb.name + "] hấp thụ đòn " + effectiveMoveType + " giúp " + defender.nickname + " hồi +" + (defender.currentHp - abBefore) + " HP!"
          });
        } else if (imm.boostStat) {
          this._pushEvent(events, {
            type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: immAb.id, abilityName: immAb.name,
            text: "✨ [" + immAb.name + "] hấp thụ đòn " + effectiveMoveType + " cường hóa cho " + defender.nickname + "!"
          });
          var immBoost = {};
          immBoost[imm.boostStat] = imm.boostDelta || 1;
          this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, immBoost, events, false);
        } else if (imm.boostFireFlag) {
          ctx.oppState.flashFireBoost = true;
          this._pushEvent(events, {
            type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: immAb.id, abilityName: immAb.name,
            text: "🔥 [" + immAb.name + "] hấp thụ ngọn lửa, tăng 50% sức mạnh chiêu Lửa cho " + defender.nickname + "!"
          });
        }
      } else {
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: immAb.id, abilityName: immAb.name,
          text: "🛡️ " + defender.nickname + " miễn nhiễm hoàn toàn nhờ [" + immAb.name + "]!"
        });
      }
      return;
    }

    if (detail.effectiveness === 0) {
      this._pushEvent(events, {
        type: "EFFECTIVENESS", side: ctx.oppSide, effectiveness: 0, moveType: effectiveMoveType,
        text: "Hoàn toàn vô hiệu với " + defender.nickname + "!"
      });
      return;
    }

    var defHpBefore = defender.currentHp;
    var dmg = detail.damage;
    var infRes = this._inflictDamage(ctx.oppSide, dmg, {
      isIndirect: false,
      ignoreTargetAbility: ignoreDefAb
    }, events);

    // Đòn hệ Lửa làm tan băng mục tiêu
    if (effectiveMoveType === "fire" && defender.status === "freeze" && defender.currentHp > 0) {
      defender.status = null;
    }

    var effInfo = PKVN_BATTLE.getEffectivenessLabel ? PKVN_BATTLE.getEffectivenessLabel(detail.effectiveness) : { text: "" };
    var hitMsg = (infRes.shieldDmg > 0 && infRes.actualHpDmg === 0)
      ? ("🛡️ Khiên Linh Khí của " + defender.nickname + " hấp thụ " + infRes.shieldDmg + " sát thương!" + (isCrit ? " 💥 Đòn chí mạng!" : ""))
      : (defender.nickname + " chịu " + (infRes.actualHpDmg || dmg) + " sát thương!" + (isCrit ? " 💥 Đòn chí mạng!" : "") + (detail.effectiveness !== 1 ? (" " + effInfo.text) : ""));

    this._pushEvent(events, {
      type: "DAMAGE",
      side: ctx.oppSide,
      attackerSide: side,
      attacker: side,
      moveType: effectiveMoveType,
      moveCategory: mv.category,
      damage: dmg,
      shieldDamage: infRes.shieldDmg,
      shieldHpAfter: infRes.shieldHpAfter,
      shieldMax: infRes.shieldMax,
      isCrit: isCrit,
      crit: isCrit,
      effectiveness: detail.effectiveness,
      hpBefore: defHpBefore,
      hpAfter: defender.currentHp,
      maxHp: defender.maxHp,
      text: hitMsg
    });

    if (side === "player" && detail.effectiveness > 0) {
      if (detail.effectiveness >= 2 || isCrit) {
        this.breakChain = Math.min(4, this.breakChain + 1);
        this.bestChain = Math.max(this.bestChain, this.breakChain);
        if (this.breakChain >= 2) this._pushEvent(events, {
          type: "BREAK_CHAIN", side: "enemy", chain: this.breakChain,
          text: "Chuỗi khắc hệ ×" + this.breakChain + "! Đòn kế tiếp mạnh hơn " + this.breakChain * 8 + "%."
        });
      } else if (this.breakChain) {
        this.breakChain = 0;
        this._pushEvent(events, { type: "BREAK_CHAIN", side: "enemy", chain: 0, text: "Chuỗi khắc hệ đã ngắt." });
      }
    }
    if (infRes.brokeShield) {
      // Phá khiên bằng chuỗi từ 2 nhịp làm Thần Thú choáng, mất lượt kế.
      if (this.breakChain >= 2) this.staggerTurns = 1; else this._enrage(events);
      this._pushEvent(events, {
        type: "BOSS_SHIELD_BREAK",
        side: "enemy",
        chain: this.breakChain, stagger: this.staggerTurns > 0,
        bossPhase: 2,
        text: "💥 Khiên Linh Khí Cổ Đại đã vỡ tan! Cơ hội thu phục Thần Thú đã mở!"
      });
    }

    if (infRes.triggeredSturdy) {
      this._pushEvent(events, {
        type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
        text: "🛡️ " + defender.nickname + " trụ vững với đúng 1 HP nhờ [" + defAb.name + "]!"
      });
    }
    if (infRes.triggeredSash) {
      var defItemSash = PKVN_BATTLE.getHeldItem ? PKVN_BATTLE.getHeldItem(defender.heldItem) : { id: "focus_sash", name: "Đai Kiên Định" };
      this._pushEvent(events, {
        type: "ITEM_TRIGGER", side: ctx.oppSide, itemId: defItemSash.id,
        text: defender.nickname + " trụ vững với đúng 1 HP nhờ " + defItemSash.name + "!"
      });
    }

    // Hiệu ứng phụ sau đòn đánh trúng (Sheer Force bỏ qua hiệu ứng phụ)
    var sheerForceBlocked = !!(attHooks.sheerForceMult && mv.effect && (mv.effect.status || mv.effect.type === "flinch" || mv.effect.type === "target_stat_hit"));
    var effObj = mv.effect;
    var secMult = attHooks.doubleSecondaryChance ? 2 : 1;
    var defBlocksSec = (!ignoreDefAb && !!defHooks.blockEnemySecondary);

    if (effObj) {
      if (effObj.type === "drain" && attacker.currentHp > 0 && dmg > 0) {
        var drained = Math.max(1, Math.floor((infRes.actualHpDmg || dmg) * (effObj.ratio || 0.5)));
        var aBefore = attacker.currentHp;
        attacker.currentHp = Math.min(attacker.maxHp, attacker.currentHp + drained);
        this._pushEvent(events, {
          type: "HEAL", side: side, healed: attacker.currentHp - aBefore,
          hpBefore: aBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " hấp thu +" + (attacker.currentHp - aBefore) + " HP!"
        });
      }
      if (effObj.type === "recoil" && attacker.currentHp > 0 && dmg > 0 && !attHooks.immuneRecoil) {
        var rec = Math.max(1, Math.floor(dmg * (effObj.ratio || 0.25)));
        var rBefore = attacker.currentHp;
        attacker.currentHp = Math.max(0, attacker.currentHp - rec);
        this._pushEvent(events, {
          type: "DAMAGE", side: side, damage: rec, isRecoil: true,
          hpBefore: rBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " chịu " + rec + " sát thương phản lực!"
        });
      }
      if (effObj.type === "clear_hazards" && attacker.currentHp > 0) {
        ctx.state.hazards = { stealth_rock: false, spikes: 0, toxic_spikes: 0, sticky_web: false };
        this._pushEvent(events, {
          type: "HAZARDS_CLEARED", side: side,
          text: "💨 " + attacker.nickname + " quét sạch toàn bộ bẫy trên sân nhà!"
        });
        if (effObj.selfStats) this._applyStatChanges(attacker, ctx.state, side, effObj.selfStats, events, false);
      }
      if (effObj.type === "clear_terrain" && this.terrain !== "none") {
        this._setTerrain("none", 0, events, "❄️ " + mv.shortName + " phá tan Địa Hình hiện tại!");
      }
      if (effObj.type === "reset_target_stages" && defender.currentHp > 0) {
        ctx.oppState.stages = { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
        this._pushEvent(events, { type: "MESSAGE", side: ctx.oppSide, text: "🌫️ Toàn bộ chỉ số biến đổi của " + defender.nickname + " bị xóa sạch!" });
      }
      if (effObj.type === "knock_off" && defender.currentHp > 0) {
        var targetItem = hasActiveHeldItem(defender, this);
        if (targetItem) {
          this._consumedItems[defender.uid] = true;
          this._pushEvent(events, {
            type: "ITEM_KNOCKED_OFF", side: ctx.oppSide, itemId: targetItem.id,
            text: "💥 " + attacker.nickname + " đánh văng " + targetItem.name + " của " + defender.nickname + "!"
          });
        }
      }
      if (!sheerForceBlocked && !defBlocksSec) {
        if (effObj.status && defender.currentHp > 0 && this.rng() < (normalizeChance(effObj.chance, 0.1) * secMult)) {
          this._tryApplyStatus(defender, ctx.oppSide, mv, events, side);
        }
        if (effObj.type === "flinch" && defender.currentHp > 0 && this.rng() < (normalizeChance(effObj.chance, 0.2) * secMult)) {
          ctx.oppState.flinched = true;
        }
        if (effObj.type === "target_stat_hit" && defender.currentHp > 0 && effObj.stats && this.rng() < (normalizeChance(effObj.chance, 0.2) * secMult)) {
          this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, effObj.stats, events, true);
        }
      }
      if (effObj.type === "self_stat_hit" && attacker.currentHp > 0 && effObj.stats && this.rng() < normalizeChance(effObj.chance, 1.0)) {
        this._applyStatChanges(attacker, ctx.state, side, effObj.stats, events, false);
      }
    }

    // Poison Touch phía người tấn công (đòn vật lý)
    if (mv.category === "physical" && attHooks.onAttackPoisonChance && defender.currentHp > 0 && this.rng() < attHooks.onAttackPoisonChance) {
      this._tryApplyStatus(defender, ctx.oppSide, { type: "poison", effect: { status: "poison" } }, events, side);
    }

    // Hiệu ứng phản đòn khi mục tiêu trúng đòn (Thermal Exchange, Stamina, Weak Armor, Justified, Rattled, Berserk, Berserk)
    if (defender.currentHp > 0 && !ignoreDefAb) {
      if (defHooks.onHitSelfStat) {
        var hObj = {}; hObj[defHooks.onHitSelfStat] = defHooks.delta || 1;
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, hObj, events, false);
      }
      if (defHooks.onHitTypesSelf && defHooks.onHitTypesSelf[effectiveMoveType]) {
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, defHooks.onHitTypesSelf[effectiveMoveType], events, false);
      }
      if (mv.category === "physical" && defHooks.onPhysicalHitSelf) {
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, defHooks.onPhysicalHitSelf, events, false);
      }
      if (defHooks.onRattledSpe && (effectiveMoveType === "bug" || effectiveMoveType === "ghost" || effectiveMoveType === "dark")) {
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, { spe: 1 }, events, false);
      }
      if (defHooks.onDropBelowHalfHp && defHpBefore > Math.floor(defender.maxHp / 2) && defender.currentHp <= Math.floor(defender.maxHp / 2)) {
        var bObj = {}; bObj[defHooks.onDropBelowHalfHp.stat] = defHooks.onDropBelowHalfHp.delta || 1;
        this._applyStatChanges(defender, ctx.oppState, ctx.oppSide, bObj, events, false);
      }
    }

    // Phản sát thương & trạng thái tiếp xúc (Rough Skin, Iron Barbs, Static, Flame Body, Poison Point, Effect Spore, Gooey, Rocky Helmet)
    if (mv.category === "physical" && attacker.currentHp > 0) {
      if (defHooks.contactRecoilRatio && !attHooks.immuneIndirect) {
        var abRec = Math.max(1, Math.floor(attacker.maxHp * defHooks.contactRecoilRatio));
        var abRecBefore = attacker.currentHp;
        attacker.currentHp = Math.max(0, attacker.currentHp - abRec);
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
          damage: abRec, hpBefore: abRecBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " bị phản -" + abRec + " HP bởi [" + defAb.name + "] của " + defender.nickname + "!"
        });
      }
      if (defHooks.onContactStatus && attacker.currentHp > 0 && this.rng() < (defHooks.chance || 0.3)) {
        if (this._tryApplyStatus(attacker, side, { type: "normal", effect: { status: defHooks.onContactStatus } }, events, ctx.oppSide)) {
          this._pushEvent(events, {
            type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
            text: "✨ [" + defAb.name + "] của " + defender.nickname + " kích hoạt!"
          });
        }
      }
      if (defHooks.onContactRandomStatus && attacker.currentHp > 0 && this.rng() < defHooks.onContactRandomStatus) {
        var poolSt = ["paralyze", "poison", "sleep"];
        var chosenSt = poolSt[Math.floor(this.rng() * poolSt.length)];
        this._tryApplyStatus(attacker, side, { type: "normal", effect: { status: chosenSt } }, events, ctx.oppSide);
      }
      if (defHooks.onContactDropStat && attacker.currentHp > 0) {
        var dropObj = {}; dropObj[defHooks.onContactDropStat] = defHooks.delta || -1;
        this._applyStatChanges(attacker, ctx.state, side, dropObj, events, true);
      }

      var defItem = hasActiveHeldItem(defender, this);
      if (defItem && defItem.effectType === "contact_recoil" && attacker.currentHp > 0 && !attHooks.immuneIndirect) {
        var helmDmg = Math.max(1, Math.floor(attacker.maxHp * (defItem.ratio || 1 / 6)));
        var hBefore = attacker.currentHp;
        attacker.currentHp = Math.max(0, attacker.currentHp - helmDmg);
        this._pushEvent(events, {
          type: "ITEM_TRIGGER", side: side, itemId: defItem.id, damage: helmDmg,
          hpBefore: hBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: attacker.nickname + " bị thương -" + helmDmg + " HP bởi " + defItem.name + "!"
        });
      }
    }

    // Phản lực Life Orb (Magic Guard miễn sát thương Life Orb)
    if (attItem && attItem.effectType === "damage_boost" && attItem.recoilRatio && attacker.currentHp > 0 && !attHooks.immuneIndirect) {
      var orbDmg = Math.max(1, Math.floor(attacker.maxHp * attItem.recoilRatio));
      var oBefore = attacker.currentHp;
      attacker.currentHp = Math.max(0, attacker.currentHp - orbDmg);
      this._pushEvent(events, {
        type: "ITEM_TRIGGER", side: side, itemId: attItem.id, damage: orbDmg,
        hpBefore: oBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
        text: attacker.nickname + " tiêu hao -" + orbDmg + " HP cho " + attItem.name + "!"
      });
    }

    // Kích hoạt Sitrus Berry nếu mục tiêu còn sống & xuống <= 50% HP
    if (defender.currentHp > 0) {
      this._checkAndTriggerBerries(defender, ctx.oppSide, events);
    }

    // Kiểm tra gục ngã
    var oppFainted = false;
    if (defender.currentHp <= 0) {
      oppFainted = true;
      // Aftermath nếu bị hạ bởi đòn vật lý
      if (mv.category === "physical" && defHooks.onFaintContactDmg && attacker.currentHp > 0 && !attHooks.immuneIndirect) {
        var aftDmg = Math.max(1, Math.floor(attacker.maxHp * defHooks.onFaintContactDmg));
        var aftBefore = attacker.currentHp;
        attacker.currentHp = Math.max(0, attacker.currentHp - aftDmg);
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: ctx.oppSide, abilityId: defAb.id, abilityName: defAb.name,
          damage: aftDmg, hpBefore: aftBefore, hpAfter: attacker.currentHp, maxHp: attacker.maxHp,
          text: "💥 [" + defAb.name + "] phát nổ gây -" + aftDmg + " HP cho " + attacker.nickname + "!"
        });
      }
      this._handleFaint(ctx.oppSide, events);
    }
    if (oppFainted && effObj && effObj.type === "boost_on_ko" && effObj.stats && attacker.currentHp > 0) {
      this._applyStatChanges(attacker, ctx.state, side, effObj.stats, events, false);
    }
    if (!this.finished && attacker.currentHp <= 0) {
      this._handleFaint(side, events);
    }

    // Đổi quân Pivot (U-turn, Volt Switch, Flip Turn) nếu còn sống và chưa hết trận
    if (!this.finished && effObj && effObj.type === "pivot" && attacker.currentHp > 0) {
      this._handlePivotAfterMove(side, attacker, events);
    }
  };

  BattleSession.prototype._placeHazardOnSide = function (targetSide, hazardType, events) {
    var ctx = this._getSide(targetSide);
    var hz = ctx.state.hazards;
    if (!hz) return;
    var sideLabel = targetSide === "player" ? "bạn" : this.enemyTrainerName;
    if (hazardType === "stealth_rock") {
      if (hz.stealth_rock) {
        this._pushEvent(events, { type: "MESSAGE", side: targetSide, text: "Trên sân đã có sẵn Đá Lén rồi!" });
        return;
      }
      hz.stealth_rock = true;
      this._pushEvent(events, { type: "HAZARD_SET", side: targetSide, hazard: "stealth_rock", text: "🪨 Đá Lén lơ lửng đã được rải lên sân của " + sideLabel + "!" });
    } else if (hazardType === "spikes") {
      if (hz.spikes >= 3) {
        this._pushEvent(events, { type: "MESSAGE", side: targetSide, text: "Đinh Sắt trên sân đã đạt tối đa 3 lớp!" });
        return;
      }
      hz.spikes += 1;
      this._pushEvent(events, { type: "HAZARD_SET", side: targetSide, hazard: "spikes", layers: hz.spikes, text: "📌 Đinh Sắt (lớp " + hz.spikes + "/3) đã rải lên sân của " + sideLabel + "!" });
    } else if (hazardType === "toxic_spikes") {
      if (hz.toxic_spikes >= 2) {
        this._pushEvent(events, { type: "MESSAGE", side: targetSide, text: "Chông Độc trên sân đã đạt tối đa 2 lớp!" });
        return;
      }
      hz.toxic_spikes += 1;
      this._pushEvent(events, { type: "HAZARD_SET", side: targetSide, hazard: "toxic_spikes", layers: hz.toxic_spikes, text: "☣️ Chông Độc (lớp " + hz.toxic_spikes + "/2) đã rải lên sân của " + sideLabel + "!" });
    } else if (hazardType === "sticky_web") {
      if (hz.sticky_web) {
        this._pushEvent(events, { type: "MESSAGE", side: targetSide, text: "Mạng Nhện Dính đã giăng sẵn trên sân rồi!" });
        return;
      }
      hz.sticky_web = true;
      this._pushEvent(events, { type: "HAZARD_SET", side: targetSide, hazard: "sticky_web", text: "🕸️ Mạng Nhện Dính đã giăng kín sân của " + sideLabel + "!" });
    }
  };

  BattleSession.prototype._processEndOfTurn = function (events) {
    if (this.finished) return;
    var sides = ["player", "enemy"];

    // Reset protect & đếm ngược thời tiết / địa hình / tường chắn / linh khí
    for (var s0 = 0; s0 < sides.length; s0++) {
      var st0 = this._getSide(sides[s0]).state;
      st0.protected = false;
      st0.flinched = false;
      if (st0.tauntTurns > 0) st0.tauntTurns -= 1;
      var sc = st0.screens;
      if (sc) {
        var screenKeys = ["reflect", "light_screen", "aurora_veil"];
        for (var sk = 0; sk < screenKeys.length; sk++) {
          var kName = screenKeys[sk];
          if (sc[kName] > 0) {
            sc[kName] -= 1;
            if (sc[kName] === 0) {
              this._pushEvent(events, { type: "SCREEN_END", side: sides[s0], screen: kName, text: "Tường Chắn của " + (sides[s0] === "player" ? "phe bạn" : this.enemyTrainerName) + " đã hết hiệu lực." });
            }
          }
        }
      }
    }

    for (var i = 0; i < sides.length; i++) {
      if (this.finished) break;
      var s = sides[i];
      var ctx = this._getSide(s);
      var mon = ctx.party[ctx.state.activeIndex];
      if (!mon || mon.currentHp <= 0) continue;

      var ab = getAbilityData(mon.ability);
      var hooks = ab.hooks || {};

      // Leftovers hồi 1/16 HP
      var item = hasActiveHeldItem(mon, this);
      if (item && item.effectType === "end_turn_heal" && mon.currentHp < mon.maxHp) {
        var heal = Math.max(1, Math.floor(mon.maxHp * (item.ratio || 1 / 16)));
        var hb = mon.currentHp;
        mon.currentHp = Math.min(mon.maxHp, mon.currentHp + heal);
        this._pushEvent(events, {
          type: "ITEM_TRIGGER", side: s, itemId: item.id, healed: mon.currentHp - hb,
          hpBefore: hb, hpAfter: mon.currentHp, maxHp: mon.maxHp,
          text: mon.nickname + " hồi +" + (mon.currentHp - hb) + " HP nhờ " + item.name + "."
        });
      }

      // Grassy Terrain hồi 1/16 HP cho Pokémon chạm đất
      if (this.terrain === "grassy" && isGroundedMon(mon) && mon.currentHp < mon.maxHp) {
        var gHeal = Math.max(1, Math.floor(mon.maxHp / 16));
        var gb = mon.currentHp;
        mon.currentHp = Math.min(mon.maxHp, mon.currentHp + gHeal);
        this._pushEvent(events, {
          type: "HEAL", side: s, healed: mon.currentHp - gb, hpBefore: gb, hpAfter: mon.currentHp, maxHp: mon.maxHp,
          text: "🌿 Địa Hình Cỏ hồi +" + (mon.currentHp - gb) + " HP cho " + mon.nickname + "."
        });
      }

      // Ability hồi máu theo thời tiết (Rain Dish, Dry Skin, Ice Body)
      if (hooks.weatherHeal && isWeatherActive(this, hooks.weatherHeal) && mon.currentHp < mon.maxHp) {
        var wHeal = Math.max(1, Math.floor(mon.maxHp * (hooks.ratio || 1 / 16)));
        var wb = mon.currentHp;
        mon.currentHp = Math.min(mon.maxHp, mon.currentHp + wHeal);
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: s, abilityId: ab.id, abilityName: ab.name,
          healed: mon.currentHp - wb, hpBefore: wb, hpAfter: mon.currentHp, maxHp: mon.maxHp,
          text: "✨ [" + ab.name + "] giúp " + mon.nickname + " hồi +" + (mon.currentHp - wb) + " HP."
        });
      }

      // Solar Power mất máu khi nắng
      if (hooks.sunSelfDmg && isWeatherActive(this, "sun") && !hooks.immuneIndirect) {
        var spDmg = Math.max(1, Math.floor(mon.maxHp * hooks.sunSelfDmg));
        mon.currentHp = Math.max(0, mon.currentHp - spDmg);
        this._pushEvent(events, { type: "DAMAGE", side: s, damage: spDmg, text: "☀️ " + mon.nickname + " mất -" + spDmg + " HP do Nắng Gắt [" + ab.name + "]." });
        if (mon.currentHp <= 0) { this._handleFaint(s, events); continue; }
      }

      // Bão cát gây 1/16 HP (miễn cho Rock/Ground/Steel & Magic Guard/Overcoat/Sand Veil/Sand Rush/Sand Force)
      if (isWeatherActive(this, "sandstorm") && !hooks.immuneIndirect && hooks.immuneWeather !== "sandstorm") {
        var mt = mon.types || [];
        if (mt.indexOf("rock") < 0 && mt.indexOf("ground") < 0 && mt.indexOf("steel") < 0) {
          var sandDmg = Math.max(1, Math.floor(mon.maxHp / 16));
          var sandRes = this._inflictDamage(s, sandDmg, { isIndirect: true }, events);
          this._pushEvent(events, {
            type: "WEATHER_TICK", side: s, weather: "sandstorm", damage: sandDmg,
            hpAfter: mon.currentHp, maxHp: mon.maxHp,
            text: "🌪️ Bão Cát bào mòn -" + (sandRes.actualHpDmg || sandRes.shieldDmg) + " HP của " + mon.nickname + "."
          });
          if (mon.currentHp <= 0) { this._handleFaint(s, events); continue; }
        }
      }

      // Sát thương Bỏng / Trúng Độc / Kịch Độc / Poison Heal
      if (mon.status === "burn" || mon.status === "poison" || mon.status === "bad_poison") {
        if ((mon.status === "poison" || mon.status === "bad_poison") && hooks.healWhenPoisoned) {
          if (mon.currentHp < mon.maxHp) {
            var phAmt = Math.max(1, Math.floor(mon.maxHp / 8));
            var phB = mon.currentHp;
            mon.currentHp = Math.min(mon.maxHp, mon.currentHp + phAmt);
            this._pushEvent(events, {
              type: "ABILITY_TRIGGER", side: s, abilityId: ab.id, abilityName: ab.name,
              healed: mon.currentHp - phB, text: "✨ [" + ab.name + "] giúp " + mon.nickname + " hấp thụ độc hồi +" + (mon.currentHp - phB) + " HP!"
            });
          }
        } else if (!hooks.immuneIndirect) {
          var ratio = 1 / 16;
          if (mon.status === "poison") ratio = 1 / 8;
          else if (mon.status === "bad_poison") {
            ctx.state.badPoisonTurn = Math.min(8, (ctx.state.badPoisonTurn || 1));
            ratio = ctx.state.badPoisonTurn / 16;
            ctx.state.badPoisonTurn += 1;
          }
          var tick = Math.max(1, Math.floor(mon.maxHp * ratio));
          var sb = mon.currentHp;
          var stRes = this._inflictDamage(s, tick, { isIndirect: true }, events);
          var stName = mon.status === "burn" ? "Bỏng!" : (mon.status === "bad_poison" ? "Kịch Độc!" : "Trúng Độc!");
          this._pushEvent(events, {
            type: "STATUS_TICK", side: s, status: mon.status, damage: tick,
            hpBefore: sb, hpAfter: mon.currentHp, maxHp: mon.maxHp,
            shieldHpAfter: stRes.shieldHpAfter, shieldMax: stRes.shieldMax,
            text: mon.nickname + " mất -" + (stRes.actualHpDmg || stRes.shieldDmg || tick) + " HP do " + stName
          });
          if (stRes.brokeShield) {
            this._pushEvent(events, { type: "BOSS_SHIELD_BREAK", side: "enemy", bossPhase: 2, text: "💥 Khiên Linh Khí Cổ Đại đã vỡ tan! Cơ hội thu phục Thần Thú đã mở!" });
          }
          if (mon.currentHp <= 0) {
            this._handleFaint(s, events);
            continue;
          } else {
            this._checkAndTriggerBerries(mon, s, events);
          }
        }
      }

      // Leech Seed hút 1/8 HP mỗi lượt
      if (ctx.state.leechSeeded && mon.currentHp > 0 && !hooks.immuneIndirect) {
        var oppMon = ctx.oppParty[ctx.oppState.activeIndex];
        if (oppMon && oppMon.currentHp > 0) {
          var lsDmg = Math.max(1, Math.floor(mon.maxHp / 8));
          var lsBefore = mon.currentHp;
          var lsRes = this._inflictDamage(s, lsDmg, { isIndirect: true }, events);
          var drainedLs = lsRes.actualHpDmg || lsRes.shieldDmg || 0;
          if (drainedLs > 0 && oppMon.currentHp < oppMon.maxHp) {
            oppMon.currentHp = Math.min(oppMon.maxHp, oppMon.currentHp + drainedLs);
          }
          this._pushEvent(events, {
            type: "LEECH_SEED_TICK", side: s, damage: drainedLs, hpBefore: lsBefore, hpAfter: mon.currentHp, maxHp: mon.maxHp,
            text: "🌱 Hạt Giống Ký Sinh rút -" + drainedLs + " HP của " + mon.nickname + " truyền cho " + oppMon.nickname + "!"
          });
          if (mon.currentHp <= 0) {
            this._handleFaint(s, events);
            continue;
          }
        }
      }

      // Shed Skin (33% tự giải trạng thái) & Speed Boost (+1 Spe cuối lượt)
      if (mon.status && hooks.endTurnCureChance && this.rng() < hooks.endTurnCureChance) {
        mon.status = null;
        mon.sleepTurns = 0;
        this._pushEvent(events, {
          type: "ABILITY_TRIGGER", side: s, abilityId: ab.id, abilityName: ab.name,
          text: "✨ [" + ab.name + "] giúp " + mon.nickname + " tự lột xác hóa giải trạng thái!"
        });
      }
      if (hooks.endTurnStat && mon.currentHp > 0) {
        var eSt = {}; eSt[hooks.endTurnStat] = hooks.delta || 1;
        this._applyStatChanges(mon, ctx.state, s, eSt, events, false);
      }
    }

    // Đếm ngược thời tiết, địa hình, Linh Khí Đất Việt
    if (!this.finished) {
      if (this.weatherTurns > 0) {
        this.weatherTurns -= 1;
        if (this.weatherTurns === 0 && this.weather !== "clear") {
          this.weather = "clear";
          this._pushEvent(events, { type: "WEATHER_CHANGE", weather: "clear", turns: 0, text: "⛅ Thời tiết trên sân đấu đã trở lại Quang Đãng." });
        }
      }
      if (this.terrainTurns > 0) {
        this.terrainTurns -= 1;
        if (this.terrainTurns === 0 && this.terrain !== "none") {
          this.terrain = "none";
          this._pushEvent(events, { type: "TERRAIN_CHANGE", terrain: "none", turns: 0, text: "🌐 Địa Hình đặc biệt trên mặt sân đã tan biến." });
        }
      }
      if (this.playerSpiritTurns > 0) {
        this.playerSpiritTurns -= 1;
        if (this.playerSpiritTurns === 0) {
          this._pushEvent(events, { type: "SPIRIT_RESONANCE_END", side: "player", text: "✨ Hào quang " + this.spiritRegionName + " đã dịu xuống." });
        }
      }
    }
  };

  BattleSession.prototype.forcePlayerSwitch = function (partyIndex) {
    var events = [];
    if (this.finished) return events;
    var mon = this.playerParty[partyIndex];
    if (!mon || mon.currentHp <= 0) {
      this._pushEvent(events, { type: "ERROR", text: "Pokémon này đã kiệt sức, hãy chọn đồng đội khác!" });
      return events;
    }
    var wasPivot = !!this.pendingPivotSwitch;
    this.needsPlayerSwitch = false;
    this.pendingPivotSwitch = false;
    this._performSwitch("player", partyIndex, events, true);

    if (wasPivot && Array.isArray(this._pendingTurnSteps)) {
      var rem = this._pendingTurnSteps;
      this._pendingTurnSteps = null;
      for (var r = 0; r < rem.length; r++) {
        if (this.finished || this.needsPlayerSwitch) break;
        var step = rem[r];
        if (step.action.type === "SWITCH") {
          this._performSwitch(step.side, step.action.partyIndex, events, false);
        } else if (step.action.type === "MOVE") {
          this._executeMoveAction(step.side, step.action.moveIndex || 0, events);
        }
      }
      if (!this.finished && !this.needsPlayerSwitch) {
        this._processEndOfTurn(events);
      }
    }
    return events;
  };

  // Chỉ nhân sát thương trực tiếp. Độc, phản đòn, hồi máu và bẫy giữ quy tắc cũ.
  // Không để máy biết trước thế đánh khi chọn hành động của đối thủ.
  var STANCES = {
    neutral: { outgoing: 1, incoming: 1 },
    guard: { outgoing: 0.55, incoming: 0.65 },
    burst: { outgoing: 1.35, incoming: 1.15 }
  };
  function stanceDamage(damage, side, stance, enemyStance) {
    if (damage <= 0) return 0;
    var mult = STANCES[stance] || STANCES.neutral, foe = STANCES[enemyStance] || STANCES.neutral;
    return Math.max(1, Math.round(damage * (side === "player" ? mult.outgoing * foe.incoming : mult.incoming * foe.outgoing)));
  }
  BattleSession.prototype.chainBonus = function (effectiveness, crit) {
    var strong = effectiveness >= 2 || crit;
    var k = strong ? 1 + 0.08 * this.breakChain : 1;
    if (strong && this.isApexBoss && this.bossPhase === 1) k *= 1.2;
    if (this.staggerTurns === 2) k *= 1.25;
    return k;
  };
  // Pha 2: Thần Thú nổi giận, tích sẵn lực để người chơi phải đổi nhịp.
  BattleSession.prototype._enrage = function (events) {
    var e = this.enemyActive;
    if (!e || e.currentHp <= 0 || this.enemyMomentum) return;
    this.enemyMomentum = 1;
    this._pushEvent(events, { type: "MESSAGE", side: "enemy", text: e.nickname + " nổi giận và tích lực! Hãy Thủ thế trước đòn Bứt phá." });
  };
  // Chốt thế đánh của đối thủ cùng lúc với người chơi, trước khi biết ai ra tay trước.
  BattleSession.prototype._commitEnemy = function (action, events) {
    var e = this.enemyActive;
    this.enemyStance = "neutral";
    if (this.staggerTurns === 2) this._enrage(events);
    this.staggerTurns = this.staggerTurns === 1 ? 2 : 0; // 1 là chờ, 2 là đang choáng
    if (this.staggerTurns) {
      this._pushEvent(events, { type: "STAGGER", side: "enemy", text: e.nickname + " đang choáng vì mất khiên! Mất lượt và nhận thêm 25% sát thương." });
      this._enemyState.flinched = true;
      return;
    }
    if (!action || action.type !== "MOVE") return;
    this.enemyStance = validStance(action.stance, this.enemyMomentum, e.moves[action.moveIndex || 0]);
    if (this.enemyStance === "neutral") return;
    var guard = this.enemyStance === "guard";
    this.enemyMomentum = guard ? 1 : 0;
    this._pushEvent(events, { type: "STANCE", side: "enemy", stance: this.enemyStance,
      text: e.nickname + (guard ? " thủ thế và đang tích lực. Coi chừng Bứt phá!" : " bứt phá! Đòn này mạnh hơn 35%.") });
  };
  function validStance(request, momentum, move) {
    if (!move || !move.power || move.category === "status" || move.pp <= 0) return "neutral";
    if (request === "guard" && !momentum) return "guard";
    if (request === "burst" && momentum) return "burst";
    return "neutral";
  }
  BattleSession.prototype.forecastMove = function (index, request) {
    var a = this.playerActive, d = this.enemyActive;
    var mv = a && a.moves[index];
    if (!a || !d || !mv) return null;
    var stance = validStance(request, this.momentum, mv);
    var ast = this._playerState.stages, dst = this._enemyState.stages;
    var ah = getAbilityData(a.ability).hooks || {}, dh = getAbilityData(d.ability).hooks || {};
    var crit = !!(mv.effect && mv.effect.type === "always_crit" &&
      (!dh.immuneCrit || (ah.ignoreTargetAbility && !dh.ignoreMoldBreaker)));
    var low = computeDamageDetail(a, d, mv, ast, dst, this, "player", crit, 0.85);
    var high = computeDamageDetail(a, d, mv, ast, dst, this, "player", crit, 1);
    var accuracy = moveAccuracy(mv, ah, dh, this);
    return {
      stance: stance, type: low.effectiveType, effectiveness: low.effectiveness,
      min: Math.round(stanceDamage(low.damage, "player", stance) * this.chainBonus(low.effectiveness, crit)),
      max: Math.round(stanceDamage(high.damage, "player", stance) * this.chainBonus(high.effectiveness, crit)),
      accuracy: accuracy,
      healRatio: mv.effect && mv.effect.type === "heal" ? healingRatio(mv.effect, this) : 0,
      reason: mv.effect && mv.effect.firstTurnOnly && !this._playerState.justEntered ? "Chỉ dùng khi vừa ra sân" :
        mv.category === "status" && this._playerState.tauntTurns > 0 ? "Đang bị khiêu khích" :
        mv.effect && mv.effect.type === "status" && !canApplyStatus(d, mv, this) ? "Không tác dụng" : ""
    };
  };

  BattleSession.prototype.executeTurn = function (playerAction, optionalEnemyAction) {
    var events = [];
    if (this.finished) {
      this._pushEvent(events, { type: "MESSAGE", text: "Trận đấu đã kết thúc." });
      return events;
    }
    if (!playerAction || !playerAction.type) {
      this._pushEvent(events, { type: "ERROR", text: "Hành động không hợp lệ." });
      return events;
    }

    if (this.needsPlayerSwitch) {
      if (playerAction.type === "SWITCH") {
        return this.forcePlayerSwitch(playerAction.partyIndex);
      }
      this._pushEvent(events, { type: "NEED_SWITCH", side: "player", text: "Bạn cần chọn Pokémon tiếp theo trước khi tiếp tục!" });
      return events;
    }

    if (playerAction.type === "SPIRIT_RESONANCE" && this.playerSpiritUsed) {
      this._pushEvent(events, {
        type: "RULE_BLOCK", side: "player",
        text: "Cộng Hưởng Linh Khí Đất Việt chỉ được kích hoạt 1 lần duy nhất trong mỗi trận đấu!"
      });
      return events;
    }

    if (playerAction.type === "USE_ITEM") {
      if (this.isTournament || this.isWorldChampionship) {
        this._pushEvent(events, {
          type: "RULE_BLOCK", side: "player",
          text: "⚖️ Luật Thi Đấu Chính Thức: Cấm sử dụng thuốc hồi máu giữa trận giải đấu!"
        });
        return events;
      }
      if (this.bag && (!this.bag[playerAction.itemId] || this.bag[playerAction.itemId] <= 0)) {
        this._pushEvent(events, { type: "ERROR", text: "Bạn đã hết vật phẩm này trong túi đồ!" });
        return events;
      }
    }

    if (playerAction.type === "THROW_BALL") {
      if (!this.isWild) {
        this._pushEvent(events, {
          type: "RULE_BLOCK", side: "player",
          text: "Không thể ném Pokéball bắt Pokémon của Huấn luyện viên khác!"
        });
        return events;
      }
      if (this.isApexBoss && this.bossPhase === 1) {
        this._pushEvent(events, {
          type: "RULE_BLOCK",
          side: "player",
          reason: "BOSS_SHIELD",
          text: "🛡️ Khiên Linh Khí Cổ Đại đang bảo vệ Thần Thú! Hãy đánh vỡ Khiên trước khi thu phục!"
        });
        return events;
      }
      if (this.bag && (!this.bag[playerAction.ballId] || this.bag[playerAction.ballId] <= 0)) {
        this._pushEvent(events, { type: "ERROR", text: "Bạn đã hết loại bóng này!" });
        return events;
      }
    }

    if (playerAction.type === "RUN" && !this.isWild && !playerAction.forfeit) {
      this._pushEvent(events, {
        type: "RULE_BLOCK", side: "player",
        text: "Không thể bỏ chạy khỏi trận đấu Huấn luyện viên hoặc Giải Đấu!"
      });
      return events;
    }

    this.turn += 1;
    this.stats.totalTurns = this.turn;
    this._playerState.flinched = false;
    this._enemyState.flinched = false;
    this._faintedThisTurn = { player: false, enemy: false };
    this._pushEvent(events, { type: "TURN_START", turn: this.turn });

    // Chốt thế trước khi xếp lượt để bảo vệ được cả khi đối thủ ra tay trước.
    // Chiêu hỗ trợ và các hành động khác không tiêu lực, không hưởng hiệu ứng.
    var attack = playerAction.type === "MOVE" && this.playerActive.moves[playerAction.moveIndex || 0];
    this.activeStance = validStance(this.nextStance, this.momentum, attack);
    this.nextStance = "neutral";
    if (this.activeStance !== "neutral") {
      var guard = this.activeStance === "guard";
      this.momentum = guard ? 1 : 0;
      this._pushEvent(events, {
        type: "STANCE", side: "player", stance: this.activeStance,
        text: guard ? "Thủ thế • Nhận ít hơn 35% sát thương. Đã tích lực cho Bứt phá!" :
          "Bứt phá • Đòn đánh mạnh hơn 35%, nhưng nhận thêm 15% sát thương."
      });
    }

    // BỎ CHẠY / ĐẦU HÀNG
    if (playerAction.type === "RUN") {
      if (playerAction.forfeit) {
        this.finished = true;
        this.winner = "enemy";
        this._pushEvent(events, { type: "BATTLE_END", winner: "enemy", text: "Bạn đã nhận thua và rút khỏi trận đấu." });
        return events;
      }
      var pSpd = getEffectiveSpeed(this.playerActive, this._playerState.stages, this);
      var eSpd = getEffectiveSpeed(this.enemyActive, this._enemyState.stages, this);
      var runChance = clamp(0.60 + (pSpd - eSpd) * 0.004 + this.turn * 0.12, 0.45, 0.98);
      if (this.rng() <= runChance) {
        this.finished = true;
        this.winner = "fled";
        this._pushEvent(events, { type: "RUN", success: true, text: "Bạn đã thoát khỏi Pokémon hoang dã an toàn!" });
        this._pushEvent(events, { type: "BATTLE_END", winner: "fled", text: "Trận chạm trán kết thúc." });
        return events;
      } else {
        this._pushEvent(events, { type: "RUN", success: false, text: "Không thể thoát ra được!" });
        var eActRunFail = optionalEnemyAction || chooseEnemyAction(this, this.aiTier, "enemy");
        this._commitEnemy(eActRunFail, events);
        this._executeMoveAction("enemy", eActRunFail.moveIndex || 0, events);
        this._processEndOfTurn(events);
        return events;
      }
    }

    // NÉM POKÉBALL
    if (playerAction.type === "THROW_BALL") {
      var ballId = playerAction.ballId || "poke_ball";
      if (this.bag && this.bag[ballId] > 0) this.bag[ballId] -= 1;
      var ballInfo = (PKVN_BATTLE.POKEBALLS && PKVN_BATTLE.POKEBALLS[ballId]) || { name: "Poké Ball", color: "#E53935" };
      var wildMon = this.enemyActive;
      var catchRes = attemptCatch(wildMon, ballId, {
        turn: this.turn,
        timeOfDay: this.timeOfDay,
        isCave: this.isCave,
        collectorAuraBonus: this.collectorAuraBonus
      }, this.rng);

      this._pushEvent(events, {
        type: "BALL_THROW",
        side: "player",
        ballId: ballId,
        ballName: ballInfo.name,
        ballColor: ballInfo.color,
        shakes: catchRes.shakes,
        caught: catchRes.caught,
        success: catchRes.caught,
        probability: catchRes.probability,
        text: "Bạn ném " + ballInfo.name + " về phía " + wildMon.nickname + "!"
      });

      if (catchRes.caught) {
        wildMon.caughtProvinceId = this.provinceId;
        this.caughtPokemon = wildMon;
        this.finished = true;
        this.winner = "caught";
        this._pushEvent(events, {
          type: "CAUGHT",
          speciesId: wildMon.speciesId,
          pokemon: wildMon,
          shakes: catchRes.shakes,
          text: "🎉 Tuyệt vời! Bạn đã thu phục thành công " + wildMon.nickname + " (Lv." + wildMon.level + ")!"
        });
        this._pushEvent(events, {
          type: "BATTLE_END", winner: "caught", text: wildMon.nickname + " đã gia nhập hành trình của bạn!"
        });
        return events;
      } else {
        var shakeMsgs = [
          "Ôi không! " + wildMon.nickname + " bật tung quả cầu ngay lập tức!",
          "Quả cầu lắc 1 nhịp rồi bung mở!",
          "Suýt nữa thì bắt được rồi! Quả cầu lắc 2 nhịp thì " + wildMon.nickname + " thoát ra!"
        ];
        this._pushEvent(events, {
          type: "MESSAGE", side: "enemy",
          text: shakeMsgs[Math.min(2, catchRes.shakes)]
        });
        var eActBall = optionalEnemyAction || chooseEnemyAction(this, this.aiTier, "enemy");
        this._commitEnemy(eActBall, events);
        this._executeMoveAction("enemy", eActBall.moveIndex || 0, events);
        this._processEndOfTurn(events);
        return events;
      }
    }

    var enemyAction = optionalEnemyAction || chooseEnemyAction(this, this.aiTier, "enemy");
    if (this.staggerTurns === 1) enemyAction = { type: "MOVE", moveIndex: 0 };
    if (playerAction.type !== "USE_ITEM") this._commitEnemy(enemyAction, events);

    // CỘNG HƯỞNG LINH KHÍ ĐẤT VIỆT
    if (playerAction.type === "SPIRIT_RESONANCE") {
      this.playerSpiritUsed = true;
      this.playerSpiritTurns = 3;
      var pAct = this.playerActive;
      var spHealed = 0;
      if (pAct && pAct.currentHp > 0) {
        var spHealAmt = Math.max(1, Math.round(pAct.maxHp * 0.20));
        var spPrev = pAct.currentHp;
        pAct.currentHp = Math.min(pAct.maxHp, pAct.currentHp + spHealAmt);
        spHealed = pAct.currentHp - spPrev;
      }
      this._pushEvent(events, {
        type: "SPIRIT_RESONANCE",
        side: "player",
        regionName: this.spiritRegionName || "Long Mạch Đất Việt",
        turns: 3,
        healed: spHealed,
        hpAfter: pAct ? pAct.currentHp : 0,
        maxHp: pAct ? pAct.maxHp : 0,
        text: "🐉 Cộng Hưởng [" + (this.spiritRegionName || "Long Mạch Đất Việt") + "]! " + (pAct ? pAct.nickname : "Đội hình") + " hồi +" + spHealed + " HP, tăng Công/Công ĐB/Tốc +1 và giảm 20% sát thương nhận trong 3 lượt!"
      });
      if (pAct && pAct.currentHp > 0) {
        this._applyStatChanges(pAct, this._playerState, "player", { atk: 1, spa: 1, spe: 1 }, events, false);
      }

      if (enemyAction.type === "SWITCH") {
        this._performSwitch("enemy", enemyAction.partyIndex, events, false);
      } else {
        this._executeMoveAction("enemy", enemyAction.moveIndex || 0, events);
      }
      if (!this.finished && !this.needsPlayerSwitch) {
        this._processEndOfTurn(events);
      }
      return events;
    }

    // DÙNG THUỐC
    if (playerAction.type === "USE_ITEM") {
      var targetIdx = (playerAction.targetIndex !== undefined) ? playerAction.targetIndex : this._playerState.activeIndex;
      var targetMon = this.playerParty[targetIdx];
      var useRes = useItemOnPokemon(targetMon, playerAction.itemId);
      if (!useRes.ok) {
        this.turn -= 1;
        this._pushEvent(events, { type: "ERROR", text: useRes.reason });
        return events;
      }
      if (this.bag && this.bag[playerAction.itemId] > 0) this.bag[playerAction.itemId] -= 1;
      this._pushEvent(events, {
        type: "HEAL", side: "player", partyIndex: targetIdx, itemId: playerAction.itemId,
        hpAfter: targetMon.currentHp, maxHp: targetMon.maxHp,
        text: useRes.message
      });
      this._commitEnemy(enemyAction, events);
      if (enemyAction.type === "SWITCH") {
        this._performSwitch("enemy", enemyAction.partyIndex, events, false);
      } else {
        this._executeMoveAction("enemy", enemyAction.moveIndex || 0, events);
      }
      this._processEndOfTurn(events);
      return events;
    }

    // Xếp thứ tự thực thi: SWITCH -> MOVE (Priority + Ability Priority -> Effective Speed)
    var queue = [
      { side: "player", action: playerAction },
      { side: "enemy", action: enemyAction }
    ];

    var self = this;
    function actionOrderScore(entry) {
      if (entry.action.type === "SWITCH") return 100000;
      var mon = entry.side === "player" ? self.playerActive : self.enemyActive;
      var st = entry.side === "player" ? self._playerState : self._enemyState;
      var mv = mon && mon.moves[entry.action.moveIndex || 0];
      var prio = (mv && mv.priority) ? mv.priority : 0;
      if (mon && mv) {
        var ab = getAbilityData(mon.ability);
        var hk = ab.hooks || {};
        if (hk.statusPriorityBoost && mv.category === "status") prio += hk.statusPriorityBoost;
        if (hk.healingPriorityBoost && mv.effect && (mv.effect.type === "heal" || mv.effect.type === "drain")) prio += hk.healingPriorityBoost;
        if (hk.flyingPriorityBoost && getEffectiveMoveType(mv, mon) === "flying" && mon.currentHp >= Math.ceil(mon.maxHp * 0.5)) prio += hk.flyingPriorityBoost;
      }
      var spd = getEffectiveSpeed(mon, st.stages, self);
      return prio * 10000 + spd;
    }

    var s0 = actionOrderScore(queue[0]);
    var s1 = actionOrderScore(queue[1]);
    if (s1 > s0 || (s1 === s0 && this.rng() < 0.5)) {
      queue = [queue[1], queue[0]];
    }

    for (var q = 0; q < queue.length; q++) {
      if (this.finished || this.needsPlayerSwitch) {
        if (this.pendingPivotSwitch && q < queue.length) {
          this._pendingTurnSteps = queue.slice(q);
        }
        break;
      }
      var step = queue[q];
      if (step.action.type === "SWITCH") {
        this._performSwitch(step.side, step.action.partyIndex, events, false);
      } else if (step.action.type === "MOVE") {
        this._executeMoveAction(step.side, step.action.moveIndex || 0, events);
      }
    }
    if (this.pendingPivotSwitch && !this._pendingTurnSteps) {
      this._pendingTurnSteps = [];
    }

    if (!this.finished && !this.needsPlayerSwitch) {
      this._processEndOfTurn(events);
    }

    return events;
  };

  BattleSession.prototype.getCaughtPokemon = function () {
    return this.caughtPokemon;
  };

  // --------------------------------------------------------------------------
  // GẮN TOÀN BỘ API VÀO window.PKVN_BATTLE (GIỮ 100% API CŨ + V2.0)
  // --------------------------------------------------------------------------
  PKVN_BATTLE.calcExpForLevel = calcExpForLevel;
  PKVN_BATTLE.recalculateStats = recalculateStats;
  PKVN_BATTLE.createPokemonInstance = createPokemonInstance;
  PKVN_BATTLE.healPokemonFull = healPokemonFull;
  PKVN_BATTLE.canEvolveNow = canEvolveNow;
  PKVN_BATTLE.checkEvolution = canEvolveNow;
  PKVN_BATTLE.evolvePokemon = evolvePokemon;
  PKVN_BATTLE.gainExpAndCheckEvolution = gainExpAndCheckEvolution;
  PKVN_BATTLE.teachMoveToPokemon = teachMoveToPokemon;
  PKVN_BATTLE.getLearnableMovePool = getLearnableMovePool;
  PKVN_BATTLE.useItemOnPokemon = useItemOnPokemon;
  PKVN_BATTLE.calculateCatchProbability = calculateCatchProbability;
  PKVN_BATTLE.attemptCatch = attemptCatch;
  PKVN_BATTLE.getEffectiveSpeed = getEffectiveSpeed;
  PKVN_BATTLE.estimateMoveDamage = estimateMoveDamage;
  PKVN_BATTLE.evaluateWorldMasterDecision = evaluateWorldMasterDecision;
  PKVN_BATTLE.chooseEnemyAction = chooseEnemyAction;
  PKVN_BATTLE.BattleSession = BattleSession;

  global.PKVN_BATTLE = PKVN_BATTLE;
})(typeof window !== "undefined" ? window : globalThis);
