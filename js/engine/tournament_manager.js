/* ============================================================================
 * tournament_manager.js
 * Engine Quản Lý Lịch Thời Gian (GameClock), Lịch Giải Đấu Không Liên Tục,
 * Khóa Độc Quyền 1 Giải Đấu Tại 1 Thời Điểm (Single Active Tournament Lock),
 * Kiểm Định Chủng Loại Pokémon, Nhánh Đấu Loại Trực Tiếp (8/16 Người) &
 * Giải Vô Địch Pokémon Thế Giới Tại Việt Nam.
 *
 * Thuộc quyền sở hữu của Worker: tournaments-world
 * Phải được nạp SAU tournaments_schedule.js.
 * ============================================================================ */
(function (global) {
  "use strict";

  var ROOT = global.PKVN_TOURNAMENTS = global.PKVN_TOURNAMENTS || {};
  var CLOCK_CFG = ROOT.CLOCK_CONFIG || {
    SEASONS: ["Xuân", "Hạ", "Thu", "Đông"],
    SEASON_KEYS: ["spring", "summer", "autumn", "winter"],
    DAYS_PER_SEASON: 28,
    SEASONS_PER_YEAR: 4,
    DAYS_PER_YEAR: 112,
    SLOTS: ["Sáng", "Chiều", "Hoàng Hôn", "Đêm"],
    SLOTS_PER_DAY: 4
  };

  // --------------------------------------------------------------------------
  // 1. Tiện ích Đồng Hồ Thời Gian Vũ Trụ (GameClock)
  // --------------------------------------------------------------------------
  function extractClockObj(clockOrState) {
    if (!clockOrState) return null;
    if (clockOrState.clock && typeof clockOrState.clock === "object") {
      return clockOrState.clock;
    }
    return clockOrState;
  }

  function ensureClock(clockOrState) {
    var raw = extractClockObj(clockOrState);
    if (!raw || typeof raw !== "object") {
      return { year: 1, season: 0, day: 1, slot: 0 };
    }
    var year = Math.max(1, parseInt(raw.year, 10) || 1);
    var seasonVal = raw.season !== undefined ? raw.season : raw.seasonIndex;
    var season = ((parseInt(seasonVal, 10) || 0) % 4 + 4) % 4;
    var day = parseInt(raw.day, 10) || 1;
    if (day < 1) day = 1;
    if (day > CLOCK_CFG.DAYS_PER_SEASON) day = ((day - 1) % CLOCK_CFG.DAYS_PER_SEASON) + 1;
    var slot = ((parseInt(raw.slot, 10) || 0) % 4 + 4) % 4;
    return { year: year, season: season, day: day, slot: slot };
  }

  function getTotalDaysFromClock(clockOrState) {
    var c = ensureClock(clockOrState);
    return (c.year - 1) * CLOCK_CFG.DAYS_PER_YEAR + c.season * CLOCK_CFG.DAYS_PER_SEASON + c.day;
  }

  function getClockFromTotalDays(totalDays, slot) {
    var td = Math.max(1, parseInt(totalDays, 10) || 1);
    var zeroIdx = td - 1;
    var year = Math.floor(zeroIdx / CLOCK_CFG.DAYS_PER_YEAR) + 1;
    var remYear = zeroIdx % CLOCK_CFG.DAYS_PER_YEAR;
    var season = Math.floor(remYear / CLOCK_CFG.DAYS_PER_SEASON);
    var day = (remYear % CLOCK_CFG.DAYS_PER_SEASON) + 1;
    var s = ((parseInt(slot, 10) || 0) % 4 + 4) % 4;
    return { year: year, season: season, day: day, slot: s };
  }

  function advanceClock(clockOrState, slots) {
    var count = slots === undefined ? 1 : parseInt(slots, 10);
    if (isNaN(count) || count < 0) count = 1;

    var target = extractClockObj(clockOrState);
    var norm = ensureClock(target);
    var absSlot = (getTotalDaysFromClock(norm) - 1) * CLOCK_CFG.SLOTS_PER_DAY + norm.slot + count;
    var newTotalDays = Math.floor(absSlot / CLOCK_CFG.SLOTS_PER_DAY) + 1;
    var newSlot = absSlot % CLOCK_CFG.SLOTS_PER_DAY;
    var nextClock = getClockFromTotalDays(newTotalDays, newSlot);

    if (target && typeof target === "object") {
      target.year = nextClock.year;
      target.season = nextClock.season;
      target.day = nextClock.day;
      target.slot = nextClock.slot;
      if (target.seasonIndex !== undefined) target.seasonIndex = nextClock.season;
      return target;
    }
    return nextClock;
  }

  function advanceSlot(clockOrState, count) {
    return advanceClock(clockOrState, count === undefined ? 1 : count);
  }

  function advanceDay(clockOrState, days) {
    var d = days === undefined ? 1 : parseInt(days, 10) || 1;
    return advanceClock(clockOrState, d * CLOCK_CFG.SLOTS_PER_DAY);
  }

  function formatClock(clockOrState) {
    var c = ensureClock(clockOrState);
    var sName = CLOCK_CFG.SEASONS[c.season] || "Xuân";
    var slotName = CLOCK_CFG.SLOTS[c.slot] || "Sáng";
    return "Năm " + c.year + " • Mùa " + sName + " • Ngày " + c.day + " • " + slotName;
  }

  function getClockInfo(clockOrState) {
    var c = ensureClock(clockOrState);
    var sName = CLOCK_CFG.SEASONS[c.season] || "Xuân";
    var slotName = CLOCK_CFG.SLOTS[c.slot] || "Sáng";
    var worldInfo = getWorldChampionshipInfo(c);
    return {
      year: c.year,
      season: c.season,
      seasonIndex: c.season,
      seasonName: sName,
      day: c.day,
      slot: c.slot,
      slotName: slotName,
      totalDays: getTotalDaysFromClock(c),
      formatted: "Năm " + c.year + " • Mùa " + sName + " • Ngày " + c.day + " • " + slotName,
      shortFormatted: "N" + c.year + " " + sName + " Ng." + c.day + " (" + slotName + ")",
      worldHostProvinceId: worldInfo.hostProvinceId,
      worldHostProvinceName: worldInfo.hostProvinceName,
      worldVenueName: worldInfo.venueName,
      isWorldDay: worldInfo.isOpenToday,
      daysToNextWorld: worldInfo.daysUntilOpen
    };
  }

  function makeDateKey(clockOrState) {
    var c = ensureClock(clockOrState);
    return c.year + "_" + c.season + "_" + c.day;
  }

  // --------------------------------------------------------------------------
  // 2. Tra cứu Tỉnh Thành & Loài Pokémon (Tương thích có/không có file khác)
  // --------------------------------------------------------------------------
  function getProvinceName(provinceId) {
    if (global.PKVN_PROVINCE_BY_ID && global.PKVN_PROVINCE_BY_ID[provinceId]) {
      return global.PKVN_PROVINCE_BY_ID[provinceId].name;
    }
    if (ROOT.PROVINCE_META_64 && ROOT.PROVINCE_META_64[provinceId]) {
      return ROOT.PROVINCE_META_64[provinceId].name;
    }
    return provinceId || "Không rõ";
  }

  function getSpeciesRecord(speciesId) {
    if (global.PKVN_POKEMON_BY_ID && global.PKVN_POKEMON_BY_ID[speciesId]) {
      return global.PKVN_POKEMON_BY_ID[speciesId];
    }
    return null;
  }

  function getPokemonTypes(monOrSpecies) {
    if (!monOrSpecies) return [];
    if (Array.isArray(monOrSpecies.types) && monOrSpecies.types.length > 0) {
      return monOrSpecies.types;
    }
    var sp = getSpeciesRecord(monOrSpecies.speciesId || monOrSpecies.id);
    if (sp && Array.isArray(sp.types)) return sp.types;
    return [];
  }

  function getPokemonDisplayName(mon) {
    if (!mon) return "Pokémon";
    if (mon.nickname) return mon.nickname;
    if (mon.name) return mon.name;
    var sp = getSpeciesRecord(mon.speciesId || mon.id);
    return sp ? sp.name : ("#" + (mon.speciesId || mon.id || "?"));
  }

  // --------------------------------------------------------------------------
  // 3. Truy vấn Lịch Giải Đấu Không Liên Tục (64 Tỉnh + Thế Giới)
  // --------------------------------------------------------------------------
  function getTournamentById(id) {
    if (!id) return null;
    if (ROOT.TOURNAMENT_BY_ID && ROOT.TOURNAMENT_BY_ID[id]) {
      return ROOT.TOURNAMENT_BY_ID[id];
    }
    return null;
  }

  function getProvinceTournaments(provinceId) {
    var list = (ROOT.TOURNAMENTS_BY_PROVINCE && ROOT.TOURNAMENTS_BY_PROVINCE[provinceId]) || [];
    return list.slice();
  }

  function isTournamentOpenOnDay(tournament, day) {
    if (!tournament || !Array.isArray(tournament.openDaysOfSeason)) return false;
    var dur = tournament.durationDays || 1;
    for (var i = 0; i < tournament.openDaysOfSeason.length; i++) {
      var startDay = tournament.openDaysOfSeason[i];
      if (day >= startDay && day < startDay + dur) {
        return true;
      }
    }
    return false;
  }

  function isTournamentOpenNow(tournament, clockOrState) {
    var c = ensureClock(clockOrState);
    if (!isTournamentOpenOnDay(tournament, c.day)) return false;
    if (Array.isArray(tournament.registrationSlots) && tournament.registrationSlots.length > 0) {
      return tournament.registrationSlots.indexOf(c.slot) !== -1;
    }
    return true;
  }

  function getDaysUntilNextOpen(tournament, clockOrState) {
    if (!tournament || !Array.isArray(tournament.openDaysOfSeason) || tournament.openDaysOfSeason.length === 0) {
      return 999;
    }
    var c = ensureClock(clockOrState);
    if (isTournamentOpenOnDay(tournament, c.day)) return 0;

    var sortedDays = tournament.openDaysOfSeason.slice().sort(function (a, b) { return a - b; });
    for (var i = 0; i < sortedDays.length; i++) {
      if (sortedDays[i] > c.day) {
        return sortedDays[i] - c.day;
      }
    }
    return (CLOCK_CFG.DAYS_PER_SEASON - c.day) + sortedDays[0];
  }

  function getNextOpenDay(tournament, clockOrState) {
    var c = ensureClock(clockOrState);
    var daysUntil = getDaysUntilNextOpen(tournament, c);
    var futureClock = getClockFromTotalDays(getTotalDaysFromClock(c) + daysUntil, 0);
    return {
      daysUntilOpen: daysUntil,
      year: futureClock.year,
      season: futureClock.season,
      seasonName: CLOCK_CFG.SEASONS[futureClock.season],
      day: futureClock.day
    };
  }

  function getStatus(idOrTournament, clockOrState) {
    var t = typeof idOrTournament === "string" ? getTournamentById(idOrTournament) : idOrTournament;
    if (!t) {
      return { open: false, daysUntilOpen: 999, reason: "Không tìm thấy giải đấu." };
    }
    var c = ensureClock(clockOrState);
    var open = isTournamentOpenNow(t, c);
    var nextInfo = getNextOpenDay(t, c);
    return {
      open: open,
      daysUntilOpen: nextInfo.daysUntilOpen,
      nextOpenDay: nextInfo.day,
      nextOpenSeason: nextInfo.season,
      nextOpenSeasonName: nextInfo.seasonName,
      nextOpenYear: nextInfo.year,
      openDaysOfSeason: t.openDaysOfSeason.slice(),
      reason: open
        ? "Đang mở đăng ký hôm nay!"
        : ("Đang nghỉ chờ kỳ giải tiếp theo (Mở lại sau " + nextInfo.daysUntilOpen + " ngày — Ngày " + nextInfo.day + " Mùa " + nextInfo.seasonName + ").")
    };
  }

  function getOpenTournaments(clockOrState, options) {
    var c = ensureClock(clockOrState);
    var opts = options || {};
    var list = ROOT.PROVINCE_TOURNAMENTS || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (isTournamentOpenNow(t, c)) {
        out.push(t);
      }
    }
    if (opts.includeWorld && ROOT.WORLD_CHAMPIONSHIP && isTournamentOpenNow(ROOT.WORLD_CHAMPIONSHIP, c)) {
      var wInfo = getWorldChampionshipInfo(c);
      var worldCopy = {};
      for (var k in ROOT.WORLD_CHAMPIONSHIP) {
        if (Object.prototype.hasOwnProperty.call(ROOT.WORLD_CHAMPIONSHIP, k)) {
          worldCopy[k] = ROOT.WORLD_CHAMPIONSHIP[k];
        }
      }
      worldCopy.provinceId = wInfo.hostProvinceId;
      worldCopy.provinceName = wInfo.hostProvinceName;
      worldCopy.venue = wInfo.venueName;
      out.push(worldCopy);
    }
    return out;
  }

  function getProvinceOpenStatus(provinceId, clockOrState) {
    var c = ensureClock(clockOrState);
    var list = getProvinceTournaments(provinceId);
    var openOnes = [];
    var minDays = 999;
    var nearest = null;
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      var d = getDaysUntilNextOpen(t, c);
      if (d === 0 && isTournamentOpenNow(t, c)) {
        openOnes.push(t);
      }
      if (d < minDays) {
        minDays = d;
        nearest = t;
      }
    }
    var wInfo = getWorldChampionshipInfo(c);
    var hasWorldToday = wInfo.isOpenToday && wInfo.hostProvinceId === provinceId;
    return {
      provinceId: provinceId,
      hasOpenToday: openOnes.length > 0 || hasWorldToday,
      openTournaments: openOnes,
      hasWorldToday: hasWorldToday,
      nearestTournament: nearest,
      daysUntilNext: hasWorldToday ? 0 : minDays
    };
  }

  function getUpcomingSchedule(clockOrState, horizonDays) {
    var c = ensureClock(clockOrState);
    var days = Math.max(1, Math.min(28, parseInt(horizonDays, 10) || 14));
    var baseTotal = getTotalDaysFromClock(c);
    var schedule = [];
    var list = ROOT.PROVINCE_TOURNAMENTS || [];

    for (var offset = 0; offset < days; offset++) {
      var dc = getClockFromTotalDays(baseTotal + offset, 0);
      var items = [];
      for (var i = 0; i < list.length; i++) {
        if (isTournamentOpenOnDay(list[i], dc.day)) {
          items.push(list[i]);
        }
      }
      var wInfo = getWorldChampionshipInfo(dc);
      schedule.push({
        offsetDays: offset,
        year: dc.year,
        season: dc.season,
        seasonName: CLOCK_CFG.SEASONS[dc.season],
        day: dc.day,
        isWorldDay: wInfo.isOpenToday,
        worldHostProvinceId: wInfo.isOpenToday ? wInfo.hostProvinceId : null,
        worldHostProvinceName: wInfo.isOpenToday ? wInfo.hostProvinceName : null,
        tournaments: items
      });
    }
    return schedule;
  }

  // --------------------------------------------------------------------------
  // 4. Giải Vô Địch Pokémon Thế Giới Tại Việt Nam & Kiểm Tra Trình Độ
  // --------------------------------------------------------------------------
  function getWorldChampionshipInfo(clockOrState) {
    var c = ensureClock(clockOrState);
    var rot = ROOT.WORLD_HOST_ROTATION || [
      { seasonIndex: 0, seasonName: "Xuân", provinceId: "P01", provinceName: "Hà Nội", venueName: "Sân Vận Động Quốc Gia Mỹ Đình — Hà Nội" },
      { seasonIndex: 1, seasonName: "Hạ",   provinceId: "P33", provinceName: "Đà Nẵng", venueName: "Cung Thể Thao Tiên Sơn — Đà Nẵng" },
      { seasonIndex: 2, seasonName: "Thu",  provinceId: "P46", provinceName: "TP. Hồ Chí Minh", venueName: "Đấu Trường Phú Thọ — TP. Hồ Chí Minh" },
      { seasonIndex: 3, seasonName: "Đông", provinceId: "P32", provinceName: "Thừa Thiên Huế", venueName: "Quảng Trường Ngọ Môn — Cố Đô Huế" }
    ];
    var host = rot[c.season] || rot[0];
    var worldObj = ROOT.WORLD_CHAMPIONSHIP || { openDaysOfSeason: [14, 28] };
    var daysUntil = getDaysUntilNextOpen(worldObj, c);
    var nextDay = c.day <= 14 ? 14 : 28;
    var isOpenToday = isTournamentOpenOnDay(worldObj, c.day);

    return {
      tournamentId: "VIETNAM_WORLD_CHAMPIONSHIP",
      name: worldObj.name || "Giải Vô Địch Pokémon Thế Giới — Việt Nam",
      hostProvinceId: host.provinceId,
      provinceId: host.provinceId,
      hostProvinceName: getProvinceName(host.provinceId),
      provinceName: getProvinceName(host.provinceId),
      venueName: host.venueName,
      season: c.season,
      seasonIndex: c.season,
      seasonName: CLOCK_CFG.SEASONS[c.season],
      openDay: isOpenToday ? c.day : nextDay,
      openDays: worldObj.openDaysOfSeason.slice(),
      isOpenToday: isOpenToday,
      daysUntil: daysUntil,
      daysUntilOpen: daysUntil
    };
  }

  function getCollectorAuraBonus(caughtCount) {
    var n = parseInt(caughtCount, 10) || 0;
    if (n >= 1025) {
      return { tier: "legend_1025", title: "Huyền Thoại Sưu Tập — Bách Thú Chí Tôn (1.025/1.025)", statMult: 1.15, bonusPct: 15 };
    }
    if (n >= 600) {
      return { tier: "master_600", title: "Huyền Thoại Sưu Tập — Bách Thú Vương (600+)", statMult: 1.12, bonusPct: 12 };
    }
    if (n >= 300) {
      return { tier: "scholar_300", title: "Đại Học Giả Pokédex Quốc Gia (300+)", statMult: 1.08, bonusPct: 8 };
    }
    if (n >= 120) {
      return { tier: "collector_120", title: "Nhà Sưu Tập Quốc Gia (120+)", statMult: 1.05, bonusPct: 5 };
    }
    return { tier: "none", title: "Chưa mở khóa Hào Quang Sưu Tập (cần 120+ loài)", statMult: 1.0, bonusPct: 0 };
  }

  function getStateCaughtCount(state) {
    if (!state) return 0;
    if (typeof state.caughtCount === "number") return state.caughtCount;
    if (state.pokedex && state.pokedex.caught) {
      return Object.keys(state.pokedex.caught).length;
    }
    return 0;
  }

  function getTrophyStats(state) {
    var trophies = (state && Array.isArray(state.trophies)) ? state.trophies : [];
    var tierAWins = 0;
    var tierBPlusWins = 0;
    var totalWins = trophies.length;
    for (var i = 0; i < trophies.length; i++) {
      var tr = trophies[i];
      if (!tr) continue;
      if (tr.tier === "A" || tr.tier === "S") {
        tierAWins++;
        tierBPlusWins++;
      } else if (tr.tier === "B") {
        tierBPlusWins++;
      }
    }
    return { totalWins: totalWins, tierAWins: tierAWins, tierBPlusWins: tierBPlusWins };
  }

  function checkWorldChampionshipEligibility(state) {
    var s = state || {};
    var c = ensureClock(s.clock);
    var hostInfo = getWorldChampionshipInfo(c);

    var rating = parseInt(s.rating, 10) || 0;
    var caughtCount = getStateCaughtCount(s);
    var badgesCount = Array.isArray(s.badges) ? s.badges.length : 0;
    var trophyStats = getTrophyStats(s);

    var cond1 = rating >= 1000;
    var cond2 = caughtCount >= 120;
    var cond3Badges = badgesCount >= 6;
    var cond3Cups = (trophyStats.tierAWins >= 1) || (trophyStats.tierBPlusWins >= 3);
    var cond3 = cond3Badges && cond3Cups;
    var atHostProvince = s.provinceId === hostInfo.hostProvinceId;
    var cond4 = atHostProvince && hostInfo.isOpenToday;

    var conditions = [
      {
        id: "rating",
        label: "Điểm Trình Độ Đại Sư (Rating >= 1.000)",
        ok: cond1,
        passed: cond1,
        current: rating,
        required: 1000,
        detail: rating + " / 1.000 điểm"
      },
      {
        id: "pokedex",
        label: "Pokédex Quốc Gia (>= 120 loài đã thu thập)",
        ok: cond2,
        passed: cond2,
        current: caughtCount,
        required: 120,
        detail: caughtCount + " / 120 loài"
      },
      {
        id: "badges_and_cups",
        label: ">= 6 Ấn Chương Tỉnh VÀ >= 1 Cúp Hạng A (hoặc >= 3 Cúp từ Hạng B)",
        ok: cond3,
        passed: cond3,
        current: badgesCount + " Ấn Chương • " + trophyStats.tierAWins + " Hạng A / " + trophyStats.tierBPlusWins + " Hạng B+",
        required: "6 Ấn Chương + 1 Cúp A (hoặc 3 Cúp B+)",
        detail: "Ấn Chương: " + badgesCount + "/6 • Cúp A: " + trophyStats.tierAWins + "/1 • Cúp B+: " + trophyStats.tierBPlusWins + "/3"
      },
      {
        id: "host_and_day",
        label: "Có mặt tại " + hostInfo.hostProvinceName + " đúng Ngày Khai Mạc (14 hoặc 28)",
        ok: cond4,
        passed: cond4,
        current: getProvinceName(s.provinceId) + " • Ngày " + c.day,
        required: hostInfo.hostProvinceName + " • Ngày 14 hoặc 28",
        detail: (atHostProvince ? "Đúng tỉnh đăng cai" : ("Cần tới " + hostInfo.hostProvinceName)) + " • " + (hostInfo.isOpenToday ? "Đang mở hội hôm nay!" : ("Còn " + hostInfo.daysUntilOpen + " ngày nữa"))
      }
    ];

    var missingReasons = [];
    for (var i = 0; i < conditions.length; i++) {
      if (!conditions[i].ok) {
        missingReasons.push(conditions[i].label + " (" + conditions[i].detail + ")");
      }
    }

    var collectorBonus = getCollectorAuraBonus(caughtCount);
    var qualifiedStats = cond1 && cond2 && cond3;
    var eligible = qualifiedStats && cond4;

    return {
      eligible: eligible,
      qualifiedStats: qualifiedStats,
      canEnterToday: eligible,
      conditions: conditions,
      checks: conditions,
      collectorBonus: collectorBonus,
      hostInfo: hostInfo,
      missingReasons: missingReasons
    };
  }

  // --------------------------------------------------------------------------
  // 5. Kiểm Tra Đội Hình & Khóa Độc Quyền Thời Điểm (Single Active Tournament Lock)
  // --------------------------------------------------------------------------
  function validateTeam(tournamentOrId, partyMons) {
    var t = typeof tournamentOrId === "string" ? getTournamentById(tournamentOrId) : tournamentOrId;
    if (!t) {
      return { ok: false, reason: "Giải đấu không tồn tại.", invalidMons: [], overCapCount: 0 };
    }
    var squad = Array.isArray(partyMons) ? partyMons : [];
    if (squad.length !== t.teamSize) {
      return {
        ok: false,
        reason: "Giải " + t.name + " yêu cầu chọn đúng " + t.teamSize + " Pokémon trong đội hình (hiện có " + squad.length + ").",
        invalidMons: [],
        overCapCount: 0
      };
    }

    var seenUids = {};
    var invalidMons = [];
    var overCapCount = 0;
    var allowedSet = {};
    if (!t.allowAnyType && Array.isArray(t.allowedTypes)) {
      for (var k = 0; k < t.allowedTypes.length; k++) {
        allowedSet[t.allowedTypes[k]] = true;
      }
    }

    for (var i = 0; i < squad.length; i++) {
      var mon = squad[i];
      if (!mon) {
        return { ok: false, reason: "Có vị trí Pokémon trống trong đội hình đăng ký.", invalidMons: [], overCapCount: 0 };
      }
      if (mon.uid) {
        if (seenUids[mon.uid]) {
          return { ok: false, reason: "Không được chọn trùng cùng một cá thể Pokémon.", invalidMons: [], overCapCount: 0 };
        }
        seenUids[mon.uid] = true;
      }
      if ((mon.level || 1) > (t.levelCap || 100)) {
        overCapCount++;
      }
      if (!t.allowAnyType) {
        var mTypes = getPokemonTypes(mon);
        var matchType = false;
        for (var j = 0; j < mTypes.length; j++) {
          if (allowedSet[mTypes[j]]) {
            matchType = true;
            break;
          }
        }
        if (!matchType) {
          invalidMons.push({
            uid: mon.uid || null,
            name: getPokemonDisplayName(mon),
            types: mTypes
          });
        }
      }
    }

    if (invalidMons.length > 0) {
      var badNames = [];
      for (var b = 0; b < invalidMons.length; b++) {
        badNames.push(invalidMons[b].name + " (" + invalidMons[b].types.join("/") + ")");
      }
      return {
        ok: false,
        reason: "Sai quy định chủng loại! Giải yêu cầu hệ [" + t.allowedTypes.join(", ") + "]. Không hợp lệ: " + badNames.join(", ") + ".",
        invalidMons: invalidMons,
        overCapCount: overCapCount
      };
    }

    return {
      ok: true,
      reason: overCapCount > 0
        ? ("Đội hình hợp lệ! Lưu ý: " + overCapCount + " Pokémon vượt trần Lv " + t.levelCap + " sẽ được đồng bộ sức mạnh chuẩn giải đấu.")
        : "Đội hình hợp lệ hoàn toàn!",
      invalidMons: [],
      overCapCount: overCapCount,
      scaledCapNote: overCapCount > 0 ? ("Đồng bộ trần Lv " + t.levelCap) : ""
    };
  }

  function findEligiblePartyUids(tournament, party) {
    var list = Array.isArray(party) ? party : [];
    var eligible = [];
    for (var i = 0; i < list.length; i++) {
      var mon = list[i];
      if (!mon) continue;
      if (tournament.allowAnyType) {
        eligible.push(mon);
      } else {
        var mTypes = getPokemonTypes(mon);
        for (var j = 0; j < mTypes.length; j++) {
          if (tournament.allowedTypes.indexOf(mTypes[j]) !== -1) {
            eligible.push(mon);
            break;
          }
        }
      }
    }
    eligible.sort(function (a, b) {
      return (b.level || 1) - (a.level || 1);
    });
    var uids = [];
    for (var k = 0; k < Math.min(tournament.teamSize, eligible.length); k++) {
      uids.push(eligible[k].uid || k);
    }
    return { eligibleCount: eligible.length, suggestedUids: uids };
  }

  function canRegister(state, tournamentId) {
    var s = state || {};
    var t = getTournamentById(tournamentId);
    if (!t) {
      return { ok: false, code: "NOT_FOUND", reason: "Không tìm thấy giải đấu này." };
    }

    // 1. KHÓA ĐỘC QUYỀN THỜI ĐIỂM (Single Active Tournament Lock)
    if (s.activeTournament) {
      var act = s.activeTournament;
      var actName = act.tournamentName || act.name || act.tournamentId || "Giải đấu đang diễn ra";
      var actProvName = act.provinceName || getProvinceName(act.provinceId);
      return {
        ok: false,
        code: "LOCKED_ACTIVE_TOURNAMENT",
        reason: "Trùng thời điểm thi đấu! Bạn đang tham gia " + actName + " tại " + actProvName + " — trong cùng thời điểm chỉ có thể tham gia 1 cuộc thi."
      };
    }

    var c = ensureClock(s.clock);

    // 2. Kiểm tra đúng tỉnh đăng cai
    if (t.isWorld) {
      var wInfo = getWorldChampionshipInfo(c);
      if (s.provinceId !== wInfo.hostProvinceId) {
        return {
          ok: false,
          code: "WRONG_PROVINCE",
          reason: "Mùa " + wInfo.seasonName + " này Giải Vô Địch Thế Giới đăng cai tại " + wInfo.hostProvinceName + " (" + wInfo.venueName + "). Hãy di chuyển tới đó để dự thi!"
        };
      }
    } else if (s.provinceId !== t.provinceId) {
      return {
        ok: false,
        code: "WRONG_PROVINCE",
        reason: "Bạn cần có mặt tại " + t.provinceName + " để đăng ký giải " + t.name + "."
      };
    }

    // 3. Kiểm tra lịch mở giải không liên tục
    var st = getStatus(t, c);
    if (!st.open) {
      return {
        ok: false,
        code: "CLOSED_SCHEDULE",
        reason: "Giải " + t.name + " đang đóng nghỉ! " + st.reason
      };
    }

    // 4. Kiểm tra đã tham gia giải này trong hôm nay chưa
    var dateKey = t.id + "_" + makeDateKey(c);
    var doneKeys = Array.isArray(s.completedTournamentKeys) ? s.completedTournamentKeys : [];
    if (doneKeys.indexOf(dateKey) !== -1) {
      return {
        ok: false,
        code: "ALREADY_COMPLETED_TODAY",
        reason: "Bạn đã hoàn tất lượt thi đấu kỳ giải này trong ngày hôm nay. Hãy quay lại vào kỳ giải tiếp theo!"
      };
    }

    // 5. Kiểm tra trình độ
    if (t.isWorld) {
      var wElig = checkWorldChampionshipEligibility(s);
      if (!wElig.eligible) {
        return {
          ok: false,
          code: "WORLD_NOT_QUALIFIED",
          reason: "Chưa đủ điều kiện dự Giải Vô Địch Thế Giới: " + wElig.missingReasons[0],
          eligibility: wElig
        };
      }
    } else {
      var rating = parseInt(s.rating, 10) || 0;
      var caught = getStateCaughtCount(s);
      if (rating < (t.minRating || 0)) {
        return {
          ok: false,
          code: "LOW_RATING",
          reason: "Yêu cầu Điểm Trình Độ tối thiểu " + t.minRating + " (hiện có " + rating + ")."
        };
      }
      if (caught < (t.minPokedexCaught || 0)) {
        return {
          ok: false,
          code: "LOW_POKEDEX",
          reason: "Yêu cầu Pokédex tối thiểu " + t.minPokedexCaught + " loài đã bắt (hiện có " + caught + ")."
        };
      }
    }

    // 6. Kiểm tra lệ phí
    var money = parseInt(s.money, 10) || 0;
    if (money < (t.entryFee || 0)) {
      return {
        ok: false,
        code: "INSUFFICIENT_FUNDS",
        reason: "Không đủ tiền lệ phí đăng ký (" + t.entryFee + "₫)."
      };
    }

    // 7. Kiểm tra đội hình khả dụng trong Party
    var partyInfo = findEligiblePartyUids(t, s.party);
    if (partyInfo.eligibleCount < t.teamSize) {
      return {
        ok: false,
        code: "INSUFFICIENT_ELIGIBLE_PARTY",
        reason: t.allowAnyType
          ? ("Cần ít nhất " + t.teamSize + " Pokémon trong đội hình (hiện có " + partyInfo.eligibleCount + ").")
          : ("Cần ít nhất " + t.teamSize + " Pokémon mang hệ [" + t.allowedTypes.join(", ") + "] trong đội hình (hiện có " + partyInfo.eligibleCount + ").")
      };
    }

    return {
      ok: true,
      code: "OK",
      reason: "Đủ mọi điều kiện đăng ký thi đấu!",
      suggestedTeamUids: partyInfo.suggestedUids
    };
  }

  function canTravelToProvince(state) {
    if (state && state.activeTournament) {
      var act = state.activeTournament;
      return {
        ok: false,
        code: "LOCKED_ACTIVE_TOURNAMENT",
        reason: "Đang bị khóa di chuyển! Bạn đang thi đấu giải " + (act.tournamentName || act.tournamentId) + " tại " + (act.provinceName || getProvinceName(act.provinceId)) + ". Hãy đánh xong giải hoặc rút lui bỏ cuộc."
      };
    }
    return { ok: true, code: "OK", reason: "" };
  }

  // --------------------------------------------------------------------------
  // 6. Sinh Đội Hình Đối Thủ & Cây Nhánh Đấu Loại Trực Tiếp (Bracket 8 / 16)
  // --------------------------------------------------------------------------
  function deterministicHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getSpeciesPoolForTypes(allowedTypes, tier) {
    var fallback = ROOT.FALLBACK_TYPE_SPECIES || {};
    var pool = [];
    var seen = {};
    var bstMin = 0;
    var bstMax = 999;
    if (tier === "D") { bstMin = 180; bstMax = 385; }
    else if (tier === "C") { bstMin = 330; bstMax = 485; }
    else if (tier === "B") { bstMin = 430; bstMax = 555; }
    else if (tier === "A") { bstMin = 490; bstMax = 610; }

    // Ưu tiên trích xuất từ PKVN_POKEMON_1025 nếu đã nạp trong trình duyệt/Node
    if (Array.isArray(global.PKVN_POKEMON_1025) && global.PKVN_POKEMON_1025.length > 0) {
      var allMons = global.PKVN_POKEMON_1025;
      for (var i = 0; i < allMons.length; i++) {
        var sp = allMons[i];
        if (!sp || sp.tier === "legendary" || sp.tier === "mythical") continue;
        if (sp.bst < bstMin || sp.bst > bstMax) continue;
        var hasType = false;
        for (var j = 0; j < allowedTypes.length; j++) {
          if (sp.types.indexOf(allowedTypes[j]) !== -1) {
            hasType = true;
            break;
          }
        }
        if (hasType && !seen[sp.id]) {
          seen[sp.id] = true;
          pool.push(sp.id);
        }
      }
    }

    // Fallback an toàn nếu chạy độc lập không có pokemon_1025.js
    if (pool.length < 12) {
      var bucket = (tier === "D") ? "low" : (tier === "C" ? "mid" : "high");
      for (var tIdx = 0; tIdx < allowedTypes.length; tIdx++) {
        var tKey = allowedTypes[tIdx];
        var entry = fallback[tKey];
        if (entry && Array.isArray(entry[bucket])) {
          for (var m = 0; m < entry[bucket].length; m++) {
            var sid = entry[bucket][m];
            if (!seen[sid]) {
              seen[sid] = true;
              pool.push(sid);
            }
          }
        }
      }
    }

    if (pool.length === 0) pool = [25, 6, 9, 3, 94, 149];
    return pool;
  }

  function buildLocalNpcOpponents(tournament, clock) {
    var pool = getSpeciesPoolForTypes(tournament.allowedTypes, tournament.tier);
    var prefixes = ROOT.LOCAL_NPC_PREFIXES || ["Võ Sĩ", "Đạo Sư", "Học Giả", "Kỳ Tài"];
    var names = ROOT.LOCAL_NPC_NAMES || ["Minh Khôi", "Bảo Ngọc", "Quốc Tuấn", "Thảo Vy", "Hoàng Nam", "Gia Hân", "Đức Thịnh"];
    var heldChoices = ["sitrus_berry", "leftovers", "life_orb", "focus_sash", "assault_vest"];

    var seedBase = deterministicHash(tournament.id + "_" + clock.year + "_" + clock.season + "_" + clock.day);
    var opponents = [];
    var lvMin = tournament.levelRange[0];
    var lvMax = tournament.levelRange[1];

    for (var i = 0; i < 7; i++) {
      var pIdx = (seedBase + i * 3) % prefixes.length;
      var nIdx = (seedBase + i * 5) % names.length;
      var npcName = prefixes[pIdx] + " " + names[nIdx];
      var team = [];
      for (var slot = 0; slot < tournament.teamSize; slot++) {
        var spIdx = (seedBase + i * 17 + slot * 31) % pool.length;
        // Đấu thủ hạt giống cao hơn có cấp cao hơn trong levelRange
        var lvRatio = (i + 1) / 7;
        var lv = Math.round(lvMin + (lvMax - lvMin) * lvRatio);
        if (slot === tournament.teamSize - 1) lv = Math.min(lvMax, lv + 1);
        var held = (tournament.tier === "A" || tournament.tier === "B")
          ? heldChoices[(seedBase + i + slot) % heldChoices.length]
          : null;
        team.push({
          speciesId: pool[spIdx],
          level: lv,
          heldItem: held
        });
      }
      opponents.push({
        id: "NPC_" + tournament.id + "_" + (i + 1),
        seed: i + 2,
        isPlayer: false,
        name: npcName,
        title: "Đấu Sĩ " + tournament.provinceName + " (Hạng " + tournament.tier + ")",
        flag: "🇻🇳",
        country: tournament.provinceName,
        quote: "Hãy chứng tỏ đội hình của bạn xứng đáng bước tiếp tại " + tournament.venue + "!",
        aiTier: tournament.aiTier,
        competitiveTier: tournament.competitiveTier,
        powerScore: 100 + i * 12,
        team: team
      });
    }
    return opponents;
  }

  function buildWorldNpcOpponents(clock) {
    var allWorld = ROOT.WORLD_OPPONENTS || [];
    // Giữ lại 15 đấu thủ quốc tế & Lạc Long Quân + Leonhart Sterling (loại bỏ 1 seed trung bình luân phiên theo mùa)
    var dropIdx = clock.season % 10; // Chỉ loại 1 trong 10 seed đầu, giữ nguyên top cuối #11..#16
    var selected = [];
    for (var i = 0; i < allWorld.length; i++) {
      if (i === dropIdx && allWorld.length >= 16) continue;
      var o = allWorld[i];
      selected.push({
        id: o.id,
        seed: o.seed,
        isPlayer: false,
        name: o.name,
        title: o.title,
        flag: o.flag,
        country: o.country,
        strategy: o.strategy,
        quote: o.quote,
        aiTier: 5,
        competitiveTier: "world_S",
        powerScore: 200 + o.seed * 8,
        team: o.team.map(function (m) {
          return { speciesId: m.speciesId, level: m.level, heldItem: m.heldItem || null };
        })
      });
      if (selected.length === 15) break;
    }
    return selected;
  }

  function createBracketRounds(participants, roundNames) {
    // Phân nhánh hạt giống chuẩn quốc tế (Seed 1 gặp Seed cuối, Seed 2 nằm nhánh đối diện chỉ gặp ở Chung Kết)
    var rounds = [];
    var r0Matches = [];
    var n = participants.length; // 8 hoặc 16
    var seedPairs = null;
    if (n === 16) {
      seedPairs = [[0, 15], [7, 8], [3, 12], [4, 11], [1, 14], [6, 9], [2, 13], [5, 10]];
    } else if (n === 8) {
      seedPairs = [[0, 7], [3, 4], [1, 6], [2, 5]];
    }

    if (seedPairs) {
      for (var p = 0; p < seedPairs.length; p++) {
        var idxA = seedPairs[p][0];
        var idxB = seedPairs[p][1];
        var pa = participants[idxA];
        var pb = participants[idxB];
        r0Matches.push({
          matchIndex: p,
          aId: pa ? pa.id : null,
          bId: pb ? pb.id : null,
          winnerId: null
        });
      }
    } else {
      for (var i = 0; i < n; i += 2) {
        var a = participants[i];
        var b = participants[i + 1];
        r0Matches.push({
          matchIndex: i / 2,
          aId: a ? a.id : null,
          bId: b ? b.id : null,
          winnerId: null
        });
      }
    }
    rounds.push({
      roundIndex: 0,
      name: roundNames[0] || "Vòng 1",
      matches: r0Matches
    });

    var count = r0Matches.length / 2;
    var rIdx = 1;
    while (count >= 1) {
      var ms = [];
      for (var m = 0; m < count; m++) {
        ms.push({
          matchIndex: m,
          aId: null,
          bId: null,
          winnerId: null
        });
      }
      rounds.push({
        roundIndex: rIdx,
        name: roundNames[rIdx] || ("Vòng " + (rIdx + 1)),
        matches: ms
      });
      count = Math.floor(count / 2);
      rIdx++;
    }
    return rounds;
  }

  function startTournament(state, tournamentId, teamUidsOrNull) {
    var check = canRegister(state, tournamentId);
    if (!check.ok) {
      return { ok: false, code: check.code, reason: check.reason };
    }

    var t = getTournamentById(tournamentId);
    var party = Array.isArray(state.party) ? state.party : [];

    var selectedMons = [];
    var selectedUids = [];
    if (Array.isArray(teamUidsOrNull) && teamUidsOrNull.length > 0) {
      for (var i = 0; i < teamUidsOrNull.length; i++) {
        var key = teamUidsOrNull[i];
        var found = null;
        if (typeof key === "number" && party[key]) {
          found = party[key];
        } else {
          for (var p = 0; p < party.length; p++) {
            if (party[p] && party[p].uid === key) {
              found = party[p];
              break;
            }
          }
        }
        if (found) {
          selectedMons.push(found);
          selectedUids.push(found.uid || key);
        }
      }
    } else {
      var autoUids = check.suggestedTeamUids || [];
      for (var u = 0; u < autoUids.length; u++) {
        var k2 = autoUids[u];
        var m2 = typeof k2 === "number" ? party[k2] : party.find(function (x) { return x && x.uid === k2; });
        if (m2) {
          selectedMons.push(m2);
          selectedUids.push(m2.uid || k2);
        }
      }
    }

    var teamCheck = validateTeam(t, selectedMons);
    if (!teamCheck.ok) {
      return { ok: false, code: "INVALID_TEAM", reason: teamCheck.reason };
    }

    // Trừ lệ phí đăng ký
    state.money = (parseInt(state.money, 10) || 0) - (t.entryFee || 0);

    var c = ensureClock(state.clock);
    var worldInfo = t.isWorld ? getWorldChampionshipInfo(c) : null;
    var hostProvId = t.isWorld ? worldInfo.hostProvinceId : t.provinceId;
    var hostProvName = t.isWorld ? worldInfo.hostProvinceName : t.provinceName;
    var venueName = t.isWorld ? worldInfo.venueName : t.venue;

    var playerParticipant = {
      id: "PLAYER",
      seed: 0,
      isPlayer: true,
      name: state.trainerName || "Huấn Luyện Viên",
      title: t.isWorld ? "Ứng Cử Viên Chủ Nhà Việt Nam" : "Thí Sinh Dự Giải",
      flag: "🇻🇳",
      country: getProvinceName(state.provinceId),
      powerScore: 150
    };

    var npcOpponents = t.isWorld ? buildWorldNpcOpponents(c) : buildLocalNpcOpponents(t, c);
    var participants = [playerParticipant].concat(npcOpponents);
    var participantsById = {};
    for (var idx = 0; idx < participants.length; idx++) {
      participantsById[participants[idx].id] = participants[idx];
    }

    var rounds = createBracketRounds(participants, t.roundNames);

    state.activeTournament = {
      tournamentId: t.id,
      tournamentName: t.name,
      provinceId: hostProvId,
      provinceName: hostProvName,
      venue: venueName,
      tier: t.tier,
      isWorld: !!t.isWorld,
      allowedTypes: t.allowedTypes.slice(),
      allowAnyType: !!t.allowAnyType,
      teamSize: t.teamSize,
      levelCap: t.levelCap,
      aiTier: t.aiTier,
      competitiveTier: t.competitiveTier,
      teamUids: selectedUids,
      roundIndex: 0,
      totalRounds: rounds.length,
      participants: participants,
      participantsById: participantsById,
      rounds: rounds,
      startedDateKey: makeDateKey(c),
      startedClock: { year: c.year, season: c.season, day: c.day, slot: c.slot }
    };

    return {
      ok: true,
      activeTournament: state.activeTournament,
      nextMatch: getNextMatch(state)
    };
  }

  function getNextMatch(state) {
    if (!state || !state.activeTournament) return null;
    var act = state.activeTournament;
    var round = act.rounds[act.roundIndex];
    if (!round) return null;

    for (var i = 0; i < round.matches.length; i++) {
      var m = round.matches[i];
      if ((m.aId === "PLAYER" || m.bId === "PLAYER") && !m.winnerId) {
        var oppId = m.aId === "PLAYER" ? m.bId : m.aId;
        var opp = (act.participantsById && act.participantsById[oppId]) || null;
        if (!opp) return null;
        return {
          tournamentId: act.tournamentId,
          tournamentName: act.tournamentName,
          provinceId: act.provinceId,
          provinceName: act.provinceName,
          venue: act.venue,
          tier: act.tier,
          roundIndex: act.roundIndex,
          roundName: round.name,
          matchIndex: m.matchIndex,
          opponent: {
            id: opp.id,
            name: opp.name,
            title: opp.title,
            quote: opp.quote,
            flag: opp.flag || "🇻🇳",
            country: opp.country || act.provinceName,
            strategy: opp.strategy || ""
          },
          team: opp.team.slice(),
          aiTier: opp.aiTier || act.aiTier,
          competitiveTier: opp.competitiveTier || act.competitiveTier,
          levelCap: act.levelCap,
          isWorld: !!act.isWorld
        };
      }
    }
    return null;
  }

  function simulateNpcMatchWinner(act, match) {
    var a = act.participantsById[match.aId];
    var b = act.participantsById[match.bId];
    if (!a) return match.bId;
    if (!b) return match.aId;
    var scoreA = (a.powerScore || 100) + ((deterministicHash(act.tournamentId + "_" + match.aId + "_" + act.roundIndex) % 25));
    var scoreB = (b.powerScore || 100) + ((deterministicHash(act.tournamentId + "_" + match.bId + "_" + act.roundIndex) % 25));
    return scoreA >= scoreB ? a.id : b.id;
  }

  function markCompletedDateKey(state, act) {
    if (!Array.isArray(state.completedTournamentKeys)) {
      state.completedTournamentKeys = [];
    }
    var key = act.tournamentId + "_" + (act.startedDateKey || makeDateKey(state.clock));
    if (state.completedTournamentKeys.indexOf(key) === -1) {
      state.completedTournamentKeys.push(key);
      if (state.completedTournamentKeys.length > 200) {
        state.completedTournamentKeys = state.completedTournamentKeys.slice(-200);
      }
    }
  }

  function grantItemsToBag(state, items) {
    if (!state || !Array.isArray(items)) return;
    if (!state.bag || typeof state.bag !== "object") state.bag = {};
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || !it.id) continue;
      state.bag[it.id] = (parseInt(state.bag[it.id], 10) || 0) + (parseInt(it.qty, 10) || 1);
    }
  }

  function reportMatchResult(state, won) {
    if (!state || !state.activeTournament) {
      return { finished: false, error: "Không có giải đấu nào đang diễn ra." };
    }
    var act = state.activeTournament;
    var t = getTournamentById(act.tournamentId);
    var round = act.rounds[act.roundIndex];
    if (!round) return { finished: true, champion: false, eliminated: true };

    var playerMatch = null;
    for (var i = 0; i < round.matches.length; i++) {
      var m = round.matches[i];
      if (m.aId === "PLAYER" || m.bId === "PLAYER") {
        playerMatch = m;
        break;
      }
    }
    if (!playerMatch) return { finished: true, champion: false, eliminated: true };

    var oppId = playerMatch.aId === "PLAYER" ? playerMatch.bId : playerMatch.aId;
    playerMatch.winnerId = won ? "PLAYER" : oppId;

    // Mô phỏng các trận NPC khác cùng vòng
    for (var j = 0; j < round.matches.length; j++) {
      var om = round.matches[j];
      if (om !== playerMatch && !om.winnerId) {
        om.winnerId = simulateNpcMatchWinner(act, om);
      }
    }

    // Đẩy người thắng vào vòng kế tiếp (nếu có)
    var nextRound = act.rounds[act.roundIndex + 1];
    if (nextRound) {
      for (var k = 0; k < round.matches.length; k += 2) {
        var m1 = round.matches[k];
        var m2 = round.matches[k + 1];
        var targetMatch = nextRound.matches[k / 2];
        if (targetMatch) {
          targetMatch.aId = m1 ? m1.winnerId : null;
          targetMatch.bId = m2 ? m2.winnerId : null;
        }
      }
    }

    // Mỗi vòng đấu trôi 1 buổi (làm giải khác cùng khung giờ trên 63 tỉnh trôi theo!)
    advanceClock(state.clock, 1);

    var isFinalRound = act.roundIndex >= act.rounds.length - 1;
    if (!won) {
      // Bị loại -> mở khóa activeTournament, trao thưởng khuyến khích nếu vào sâu
      var consolationMoney = act.roundIndex > 0 ? Math.round(((t && t.rewards && t.rewards.money) || 2000) * 0.2 * act.roundIndex) : 0;
      var consolationRating = act.roundIndex > 0 ? Math.round(((t && t.rewards && t.rewards.ratingPts) || 20) * 0.25 * act.roundIndex) : 0;
      if (consolationMoney > 0) state.money = (parseInt(state.money, 10) || 0) + consolationMoney;
      if (consolationRating > 0) state.rating = (parseInt(state.rating, 10) || 0) + consolationRating;

      markCompletedDateKey(state, act);
      var reachedName = round.name;
      state.activeTournament = null;
      return {
        finished: true,
        champion: false,
        eliminated: true,
        eliminatedAtRound: reachedName,
        reward: { money: consolationMoney, ratingPts: consolationRating, items: [] },
        rewards: { money: consolationMoney, ratingPts: consolationRating, items: [] },
        clockFormatted: formatClock(state.clock)
      };
    }

    if (isFinalRound) {
      // ĐĂNG QUANG VÔ ĐỊCH!
      var rewards = (t && t.rewards) ? t.rewards : { money: 10000, ratingPts: 50, items: [] };
      state.money = (parseInt(state.money, 10) || 0) + (rewards.money || 0);
      state.rating = (parseInt(state.rating, 10) || 0) + (rewards.ratingPts || 0);
      grantItemsToBag(state, rewards.items || []);

      var cNow = ensureClock(state.clock);
      if (!Array.isArray(state.trophies)) state.trophies = [];
      state.trophies.push({
        tournamentId: act.tournamentId,
        tournamentName: act.tournamentName,
        provinceId: act.provinceId,
        provinceName: act.provinceName,
        tier: act.tier,
        isWorld: !!act.isWorld,
        year: cNow.year,
        season: cNow.season,
        day: cNow.day
      });

      if (act.isWorld) {
        if (!Array.isArray(state.worldTitles)) state.worldTitles = [];
        var championEntry = {
          year: cNow.year,
          seasonName: "Mùa " + CLOCK_CFG.SEASONS[cNow.season],
          provinceName: act.provinceName,
          winnerName: state.trainerName || "Huấn Luyện Viên",
          country: "🇻🇳 Việt Nam",
          aceName: getPokemonDisplayName((state.party || [])[0]),
          rating: state.rating
        };
        state.worldTitles.push(championEntry);
        if (Array.isArray(ROOT.WORLD_HALL_OF_FAME)) {
          ROOT.WORLD_HALL_OF_FAME.unshift(championEntry);
        }
      }

      markCompletedDateKey(state, act);
      state.activeTournament = null;
      return {
        finished: true,
        champion: true,
        eliminated: false,
        reward: rewards,
        rewards: rewards,
        clockFormatted: formatClock(state.clock)
      };
    }

    // Chuyển sang vòng kế tiếp
    act.roundIndex += 1;
    return {
      finished: false,
      champion: false,
      eliminated: false,
      nextMatch: getNextMatch(state),
      clockFormatted: formatClock(state.clock)
    };
  }

  function withdraw(state) {
    if (!state || !state.activeTournament) {
      return { ok: false, reason: "Hiện không tham gia giải đấu nào." };
    }
    var act = state.activeTournament;
    markCompletedDateKey(state, act);
    advanceClock(state.clock, 1);
    state.activeTournament = null;
    return {
      ok: true,
      reason: "Đã rút lui khỏi giải " + act.tournamentName + ". Mất lượt đăng ký kỳ giải hôm nay.",
      clockFormatted: formatClock(state.clock)
    };
  }

  function getBracket(state) {
    if (!state || !state.activeTournament) return [];
    var act = state.activeTournament;
    var pMap = act.participantsById || {};
    var out = [];

    for (var r = 0; r < act.rounds.length; r++) {
      var rnd = act.rounds[r];
      var ms = [];
      for (var i = 0; i < rnd.matches.length; i++) {
        var m = rnd.matches[i];
        var pa = m.aId ? pMap[m.aId] : null;
        var pb = m.bId ? pMap[m.bId] : null;
        var pw = m.winnerId ? pMap[m.winnerId] : null;
        ms.push({
          matchIndex: m.matchIndex,
          a: pa ? { id: pa.id, name: pa.name, flag: pa.flag || "🇻🇳", isPlayer: !!pa.isPlayer } : null,
          b: pb ? { id: pb.id, name: pb.name, flag: pb.flag || "🇻🇳", isPlayer: !!pb.isPlayer } : null,
          winner: pw ? { id: pw.id, name: pw.name, isPlayer: !!pw.isPlayer } : null,
          isPlayerMatch: m.aId === "PLAYER" || m.bId === "PLAYER"
        });
      }
      out.push({
        roundIndex: rnd.roundIndex,
        name: rnd.name,
        isCurrent: r === act.roundIndex,
        matches: ms
      });
    }
    return out;
  }

  // --------------------------------------------------------------------------
  // 6B. THÁP THỬ THÁCH ĐẠI VIỆT (BATTLE TOWER 3v3 — TRẦN LV.50, KHÔNG KHÓA TỈNH)
  // --------------------------------------------------------------------------
  var BATTLE_TOWER_DEFAULT_POOL = [
    25, 6, 9, 3, 59, 65, 68, 94, 130, 131, 143, 149,
    212, 248, 254, 257, 260, 282, 306, 330, 373, 376,
    445, 448, 468, 474, 530, 571, 609, 612, 635, 637,
    658, 681, 700, 748, 778, 784, 815, 823, 887, 937, 977, 998, 1000
  ];

  function getBattleTowerTitle(streak) {
    var s = parseInt(streak, 10) || 0;
    if (s >= 50) return "Thần Thoại Bất Bại Tháp Đại Việt";
    if (s >= 25) return "Tháp Chủ Tối Cao";
    if (s >= 15) return "Kỳ Tài Trấn Tháp";
    if (s >= 10) return "Chiến Tướng Bạch Hạc";
    if (s >= 5) return "Đấu Sĩ Tinh Anh";
    return "Tân Binh Tháp Thử Thách";
  }

  function buildBattleTowerPool(floor) {
    var bstMin = 350;
    var bstMax = 490;
    var allowLegend = false;
    if (floor >= 10) {
      bstMin = 510;
      bstMax = 680;
      allowLegend = (floor % 10 === 0);
    } else if (floor >= 5) {
      bstMin = 480;
      bstMax = 605;
    } else if (floor >= 3) {
      bstMin = 430;
      bstMax = 550;
    }

    var pool = [];
    var seen = {};
    if (Array.isArray(global.PKVN_POKEMON_1025) && global.PKVN_POKEMON_1025.length > 0) {
      var all = global.PKVN_POKEMON_1025;
      for (var i = 0; i < all.length; i++) {
        var sp = all[i];
        if (!sp) continue;
        if (!allowLegend && (sp.tier === "legendary" || sp.tier === "mythical")) continue;
        if (sp.bst < bstMin || sp.bst > bstMax) continue;
        if (!seen[sp.id]) {
          seen[sp.id] = true;
          pool.push(sp.id);
        }
      }
    }
    if (pool.length < 15) {
      for (var j = 0; j < BATTLE_TOWER_DEFAULT_POOL.length; j++) {
        var pid = BATTLE_TOWER_DEFAULT_POOL[j];
        if (!seen[pid]) {
          seen[pid] = true;
          pool.push(pid);
        }
      }
    }
    return pool;
  }

  function getBattleTowerStatus(state) {
    var s = state || {};
    var bt = (s.battleTower && typeof s.battleTower === "object") ? s.battleTower : null;
    var streak = parseInt(s.battleTowerStreak, 10) || 0;
    var best = Math.max(parseInt(s.battleTowerBest, 10) || 0, streak);
    var active = !!(bt && bt.active);
    var floor = active ? Math.max(1, streak + 1) : 1;

    var toNextTm = 3 - (floor % 3 === 0 ? 0 : floor % 3);
    var toNextMint = 5 - (floor % 5 === 0 ? 0 : floor % 5);
    var rewardHint = "Thưởng tiền & Rating mỗi tầng • Tầng " + (floor + toNextTm) + " nhận Bí Kíp TM • Tầng " + (floor + toNextMint) + " nhận Thảo Dược Đổi Tính Cách.";

    return {
      active: active,
      floor: floor,
      streak: streak,
      bestStreak: best,
      levelCap: 50,
      teamSize: 3,
      teamUids: (bt && Array.isArray(bt.teamUids)) ? bt.teamUids.slice() : [],
      title: getBattleTowerTitle(best),
      nextRewardHint: rewardHint,
      currentMatch: active ? (bt.currentOpponent || null) : null
    };
  }

  function getNextBattleTowerMatch(state) {
    if (!state || !state.battleTower || !state.battleTower.active) return null;
    var bt = state.battleTower;
    if (bt.currentOpponent) return bt.currentOpponent;

    var floor = Math.max(1, (parseInt(state.battleTowerStreak, 10) || 0) + 1);
    bt.floor = floor;

    var aiTier = 2;
    var compTier = "tier_C";
    var lv = 46;
    if (floor >= 9) {
      aiTier = 5;
      compTier = "world_S";
      lv = 50;
    } else if (floor >= 5) {
      aiTier = (floor >= 7) ? 5 : 4;
      compTier = (floor >= 7) ? "world_S" : "tier_A";
      lv = 50;
    } else if (floor >= 3) {
      aiTier = 3;
      compTier = "tier_B";
      lv = 48 + (floor - 3);
    } else {
      aiTier = 2;
      compTier = "tier_C";
      lv = 45 + (floor - 1) * 2;
    }

    var pool = buildBattleTowerPool(floor);
    var c = ensureClock(state.clock);
    var seedBase = deterministicHash("BT_" + floor + "_" + (state.battleTowerBest || 0) + "_" + c.year + "_" + c.season + "_" + c.day);

    var prefixes = floor >= 10
      ? ["Tháp Chủ", "Đại Tông Sư", "Huyền Thoại", "Thần Tướng"]
      : (floor >= 5 ? ["Cao Thủ Tháp", "Tinh Anh", "Kiếm Sư", "Kỳ Tài"] : ["Tháp Đấu Sĩ", "Võ Sinh", "Chiến Sĩ", "Thử Thách Giả"]);
    var names = ROOT.LOCAL_NPC_NAMES || ["Minh Khôi", "Bảo Ngọc", "Quốc Tuấn", "Thảo Vy", "Hoàng Nam", "Gia Hân", "Đức Thịnh", "Khánh Linh", "Trung Kiên"];
    var npcName = prefixes[seedBase % prefixes.length] + " " + names[(seedBase * 7 + floor) % names.length];

    var heldPoolHigh = ["leftovers", "life_orb", "focus_sash", "choice_scarf", "choice_band", "choice_specs", "assault_vest", "rocky_helmet", "lum_berry", "sitrus_berry"];
    var heldPoolMid = ["sitrus_berry", "expert_belt", "muscle_band", "wise_glasses", "leftovers"];

    var team = [];
    var usedSpecies = {};
    for (var slot = 0; slot < 3; slot++) {
      var pick = pool[(seedBase + slot * 37 + floor * 13) % pool.length];
      var guard = 0;
      while (usedSpecies[pick] && guard < pool.length) {
        pick = pool[(seedBase + slot * 37 + floor * 13 + guard + 1) % pool.length];
        guard += 1;
      }
      usedSpecies[pick] = true;

      var held = null;
      if (floor >= 5) {
        held = heldPoolHigh[(seedBase + floor + slot * 3) % heldPoolHigh.length];
      } else if (floor >= 3) {
        held = heldPoolMid[(seedBase + floor + slot) % heldPoolMid.length];
      } else if (floor === 2 && slot === 2) {
        held = "sitrus_berry";
      }

      team.push({
        speciesId: pick,
        level: lv,
        heldItem: held
      });
    }

    var isMilestone = (floor % 5 === 0);
    var match = {
      isBattleTower: true,
      floor: floor,
      streak: parseInt(state.battleTowerStreak, 10) || 0,
      bestStreak: parseInt(state.battleTowerBest, 10) || 0,
      levelCap: 50,
      teamSize: 3,
      aiTier: aiTier,
      competitiveTier: compTier,
      arenaName: "Tháp Thử Thách Đại Việt — Tầng " + floor,
      opponent: {
        id: "BT_FLOOR_" + floor,
        name: npcName,
        title: isMilestone ? ("Thủ Lĩnh Trấn Tầng " + floor + " (AI Tầng " + aiTier + ")") : ("Tháp Đấu Sĩ Tầng " + floor + " (AI Tầng " + aiTier + ")"),
        quote: floor >= 5
          ? "Chào mừng tới tầng cao Tháp Đại Việt! Hãy xem đội hình chuẩn chiến thuật của ta đây!"
          : "Muốn vượt qua Tháp Thử Thách Đại Việt, hãy thắng trận 3v3 này trước đã!",
        flag: "🇻🇳",
        country: "Tháp Đại Việt"
      },
      team: team
    };

    bt.currentOpponent = match;
    return match;
  }

  function startBattleTower(state, teamUids) {
    if (!state || typeof state !== "object") {
      return { ok: false, code: "INVALID_STATE", reason: "Không tìm thấy trạng thái người chơi." };
    }
    var party = Array.isArray(state.party) ? state.party : [];
    if (party.length < 3) {
      return {
        ok: false,
        code: "INSUFFICIENT_PARTY",
        reason: "Tháp Thử Thách Đại Việt (3v3) yêu cầu đội hình có ít nhất 3 Pokémon (hiện có " + party.length + ")."
      };
    }

    var selectedMons = [];
    var selectedUids = [];
    var seenUids = {};

    if (Array.isArray(teamUids) && teamUids.length > 0) {
      for (var i = 0; i < teamUids.length; i++) {
        var key = teamUids[i];
        var found = null;
        if (typeof key === "number" && party[key]) {
          found = party[key];
        } else {
          for (var p = 0; p < party.length; p++) {
            if (party[p] && party[p].uid === key) { found = party[p]; break; }
          }
        }
        if (found) {
          var fKey = found.uid || String(found.speciesId) + "_" + i;
          if (seenUids[fKey]) {
            return { ok: false, code: "DUPLICATE_POKEMON", reason: "Không được chọn trùng cùng một cá thể Pokémon trong đội hình 3v3." };
          }
          seenUids[fKey] = true;
          selectedMons.push(found);
          selectedUids.push(found.uid || key);
        }
      }
    } else {
      var sorted = party.slice().sort(function (a, b) {
        return ((b && b.level) || 1) - ((a && a.level) || 1);
      });
      for (var s = 0; s < Math.min(3, sorted.length); s++) {
        if (sorted[s]) {
          selectedMons.push(sorted[s]);
          selectedUids.push(sorted[s].uid || s);
        }
      }
    }

    if (selectedMons.length !== 3) {
      return {
        ok: false,
        code: "INVALID_TEAM_SIZE",
        reason: "Tháp Thử Thách Đại Việt yêu cầu chọn đúng 3 Pokémon (hiện chọn " + selectedMons.length + ")."
      };
    }

    state.battleTowerStreak = 0;
    state.battleTowerBest = Math.max(parseInt(state.battleTowerBest, 10) || 0, 0);
    state.battleTower = {
      active: true,
      floor: 1,
      teamUids: selectedUids,
      levelCap: 50,
      teamSize: 3,
      currentOpponent: null
    };

    var nextMatch = getNextBattleTowerMatch(state);
    return {
      ok: true,
      status: getBattleTowerStatus(state),
      nextMatch: nextMatch
    };
  }

  function pickRandomBattleTowerRewardItem(kind, seedNum) {
    if (kind === "tm") {
      var tmKeys = [];
      if (global.PKVN_BATTLE && global.PKVN_BATTLE.TMS) {
        tmKeys = Object.keys(global.PKVN_BATTLE.TMS);
      }
      if (!tmKeys.length) {
        for (var i = 1; i <= 36; i++) {
          tmKeys.push("tm_" + (i < 10 ? "0" + i : String(i)));
        }
      }
      var chosenTm = tmKeys[Math.abs(seedNum) % tmKeys.length];
      var tmObj = global.PKVN_BATTLE && global.PKVN_BATTLE.TMS && global.PKVN_BATTLE.TMS[chosenTm];
      return { id: chosenTm, qty: 1, name: tmObj ? tmObj.name : ("Bí Kíp " + chosenTm.toUpperCase()) };
    }
    var mintPool = ["mint_adamant", "mint_jolly", "mint_modest", "mint_timid", "mint_bold", "mint_calm"];
    var chosenMint = mintPool[Math.abs(seedNum) % mintPool.length];
    var mintObj = global.PKVN_BATTLE && global.PKVN_BATTLE.MINTS && global.PKVN_BATTLE.MINTS[chosenMint];
    return { id: chosenMint, qty: 1, name: mintObj ? mintObj.name : chosenMint };
  }

  function reportBattleTowerResult(state, didWin) {
    if (!state || !state.battleTower || !state.battleTower.active) {
      return { ok: false, finished: true, error: "Chưa bắt đầu lượt leo Tháp Thử Thách Đại Việt." };
    }

    var floor = Math.max(1, (parseInt(state.battleTowerStreak, 10) || 0) + 1);
    if (!didWin) {
      var finalStreak = parseInt(state.battleTowerStreak, 10) || 0;
      state.battleTowerBest = Math.max(parseInt(state.battleTowerBest, 10) || 0, finalStreak);
      state.battleTowerStreak = 0;
      state.battleTower = {
        active: false,
        floor: 1,
        teamUids: [],
        levelCap: 50,
        teamSize: 3,
        currentOpponent: null
      };
      return {
        ok: true,
        won: false,
        finished: true,
        lostAtFloor: floor,
        finalStreak: finalStreak,
        bestStreak: state.battleTowerBest,
        rewards: { money: 0, ratingPts: 0, items: [] },
        reward: { money: 0, ratingPts: 0, items: [] },
        status: getBattleTowerStatus(state)
      };
    }

    state.battleTowerStreak = floor;
    state.battleTowerBest = Math.max(parseInt(state.battleTowerBest, 10) || 0, state.battleTowerStreak);

    var money = 1800 + floor * 700;
    var ratingPts = 8 + Math.min(24, floor * 2);
    state.money = (parseInt(state.money, 10) || 0) + money;
    state.rating = (parseInt(state.rating, 10) || 0) + ratingPts;

    var items = [];
    var rewardSeed = deterministicHash("BT_RWD_" + floor + "_" + (state.battleTowerBest || 0) + "_" + (state.rating || 0));
    if (floor % 3 === 0) {
      items.push(pickRandomBattleTowerRewardItem("tm", rewardSeed));
    }
    if (floor % 5 === 0) {
      items.push(pickRandomBattleTowerRewardItem("mint", rewardSeed + 17));
      if (floor % 10 === 0) {
        var vitPool = ["vit_hp", "vit_atk", "vit_def", "vit_spa", "vit_spd", "vit_spe"];
        var vId = vitPool[rewardSeed % vitPool.length];
        items.push({ id: vId, qty: 2, name: "Ấn Phẩm Võ Đường (" + vId + ")" });
      }
    }
    grantItemsToBag(state, items);

    state.battleTower.floor = floor + 1;
    state.battleTower.currentOpponent = null;
    var nextMatch = getNextBattleTowerMatch(state);

    var rewardObj = { money: money, ratingPts: ratingPts, items: items };
    return {
      ok: true,
      won: true,
      finished: false,
      clearedFloor: floor,
      streak: state.battleTowerStreak,
      bestStreak: state.battleTowerBest,
      rewards: rewardObj,
      reward: rewardObj,
      nextMatch: nextMatch,
      status: getBattleTowerStatus(state)
    };
  }

  function endBattleTowerRun(state) {
    if (!state || typeof state !== "object") {
      return { ok: false, reason: "Không có dữ liệu người chơi." };
    }
    var finalStreak = parseInt(state.battleTowerStreak, 10) || 0;
    state.battleTowerBest = Math.max(parseInt(state.battleTowerBest, 10) || 0, finalStreak);
    state.battleTowerStreak = 0;
    state.battleTower = {
      active: false,
      floor: 1,
      teamUids: [],
      levelCap: 50,
      teamSize: 3,
      currentOpponent: null
    };
    return {
      ok: true,
      finalStreak: finalStreak,
      bestStreak: state.battleTowerBest,
      reason: "Đã kết thúc lượt leo Tháp Thử Thách Đại Việt (Chuỗi thắng: " + finalStreak + " • Kỷ lục: " + state.battleTowerBest + ").",
      status: getBattleTowerStatus(state)
    };
  }

  // --------------------------------------------------------------------------
  // 7. Gắn Toàn Bộ API Lên window.PKVN_TOURNAMENTS (Cả tên chính & alias)
  // --------------------------------------------------------------------------
  ROOT.ensureClock = ensureClock;
  ROOT.getTotalDaysFromClock = getTotalDaysFromClock;
  ROOT.getClockFromTotalDays = getClockFromTotalDays;
  ROOT.advanceClock = advanceClock;
  ROOT.advanceSlot = advanceSlot;
  ROOT.advanceDay = advanceDay;
  ROOT.formatClock = formatClock;
  ROOT.getClockInfo = getClockInfo;

  ROOT.getProvinceName = getProvinceName;
  ROOT.getTournamentById = getTournamentById;
  ROOT.getProvinceTournaments = getProvinceTournaments;
  ROOT.getTournamentsForProvince = getProvinceTournaments;
  ROOT.isTournamentOpenOnDay = isTournamentOpenOnDay;
  ROOT.isTournamentOpenNow = isTournamentOpenNow;
  ROOT.getDaysUntilNextOpen = getDaysUntilNextOpen;
  ROOT.getStatus = getStatus;
  ROOT.getOpenTournaments = getOpenTournaments;
  ROOT.getOpenTournamentsToday = getOpenTournaments;
  ROOT.getProvinceOpenStatus = getProvinceOpenStatus;
  ROOT.getUpcomingSchedule = getUpcomingSchedule;

  ROOT.getWorldChampionshipInfo = getWorldChampionshipInfo;
  ROOT.getWorldHostForClock = getWorldChampionshipInfo;
  ROOT.getCollectorAuraBonus = getCollectorAuraBonus;
  ROOT.checkWorldChampionshipEligibility = checkWorldChampionshipEligibility;
  ROOT.checkWorldQualification = checkWorldChampionshipEligibility;

  ROOT.validateTeam = validateTeam;
  ROOT.validateSquadForTournament = validateTeam;
  ROOT.canRegister = canRegister;
  ROOT.canTravelToProvince = canTravelToProvince;
  ROOT.startTournament = startTournament;
  ROOT.registerAndStartTournament = startTournament;
  ROOT.getNextMatch = getNextMatch;
  ROOT.getNextPlayerMatch = getNextMatch;
  ROOT.reportMatchResult = reportMatchResult;
  ROOT.resolvePlayerMatchResult = reportMatchResult;
  ROOT.withdraw = withdraw;
  ROOT.forfeitActiveTournament = withdraw;
  ROOT.getBracket = getBracket;

  ROOT.getBattleTowerStatus = getBattleTowerStatus;
  ROOT.startBattleTower = startBattleTower;
  ROOT.getNextBattleTowerMatch = getNextBattleTowerMatch;
  ROOT.reportBattleTowerResult = reportBattleTowerResult;
  ROOT.endBattleTowerRun = endBattleTowerRun;

})(typeof window !== "undefined" ? window : globalThis);
