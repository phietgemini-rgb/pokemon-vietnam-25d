/* ============================================================================
 * PKVN_VOICE - Bộ Quản Lý Giọng Lồng Tiếng AI Phòng Thu (100% MP3 AI, 0% giọng máy)
 * Chế độ:
 *   - 'auto'   (Mặc định): Tự luân chuyển giọng Nam & Nữ phù hợp bối cảnh,
 *                         nhân vật, thời điểm trong ngày, vùng miền & bình luận trận đấu.
 *   - 'female' : Chỉ dùng giọng Nữ AI (Aoede / Zephyr).
 *   - 'male'   : Chỉ dùng giọng Nam AI (Charon / Fenrir).
 *   - 'off'    : Tắt lồng tiếng (chỉ giữ nhạc & SFX).
 * ========================================================================== */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'pkvn_voice_settings_v1';
  var VALID_MODES = ['auto', 'female', 'male', 'off'];
  var MODE_META = {
    auto:   { id: 'auto',   icon: '🎙️', shortLabel: 'Tự động',  fullLabel: 'Tự động theo bối cảnh', hint: 'Mặc định: tự luân chuyển giọng Nam & Nữ theo từng nhân vật và bối cảnh (100% giọng AI).' },
    female: { id: 'female', icon: '👩', shortLabel: 'Giọng Nữ', fullLabel: 'Chỉ giọng Nữ AI',       hint: 'Ưu tiên giọng Nữ AI ấm áp & sôi nổi xuyên suốt hành trình.' },
    male:   { id: 'male',   icon: '👨', shortLabel: 'Giọng Nam',fullLabel: 'Chỉ giọng Nam AI',       hint: 'Ưu tiên giọng Nam AI trầm ấm & hào hùng xuyên suốt hành trình.' },
    off:    { id: 'off',    icon: '🔇', shortLabel: 'Tắt giọng',fullLabel: 'Tắt lồng tiếng',         hint: 'Tạm tắt giọng lồng tiếng AI (vẫn giữ nhạc nền & hiệu ứng).' }
  };

  var FEMALE_RE = /(y tá|bà\s|cô\s|chị\s|nữ\s|lan khuê|bảo ngọc|thảo vy|gia hân|dệt lụa|tiên nữ|công chúa|mỹ nhân|hoa|mai|linh|hương|ngọc|trang|thảo|vy|hân|nhi|lan|anh thư|minh thư|thùy)/i;
  var MALE_RE = /(già làng|thủ lĩnh|trọng tài|chủ tiệm|ban tổ chức|cụ đồ|lão\s|ông\s|bác\s|anh\s|chú\s|quốc sư|võ sư|sơn chủ|đô đốc|thuyền trưởng|đạo sĩ|kỹ sư|kỳ thủ|tay đấu|đại sư|vua|hoàng đế|tướng|khôi|hùng|tuấn|thịnh|đạo|hải|nam|minh|dũng|cường|phong|long|lộc|tài|thành)/i;

  var cfg = { mode: 'auto', volume: 0.92 };
  var audioEl = null;
  var speaking = false;
  var currentInfo = null;
  var lastPlayed = null;      // { cueId, ctx, gender, label, text, source }
  var lastAutoGender = null;
  var sameGenderStreak = 0;
  var lastCommentaryAt = 0;
  var lastSpeakAt = 0;
  var previewToggle = 'female';
  var listeners = [];

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function loadConfig() {
    try {
      if (!root.localStorage) return;
      var raw = root.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && VALID_MODES.indexOf(d.mode) >= 0) cfg.mode = d.mode;
      if (d && typeof d.volume === 'number' && !isNaN(d.volume)) cfg.volume = clamp(d.volume, 0, 1);
    } catch (e) { /* bỏ qua */ }
  }
  function saveConfig() {
    try {
      if (!root.localStorage) return;
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: cfg.mode, volume: cfg.volume }));
    } catch (e) { /* bỏ qua */ }
  }
  loadConfig();

  function getManifest() { return root.PKVN_VOICE_MANIFEST || null; }
  function getCue(cueId) {
    var mf = getManifest();
    return (mf && mf.cues && cueId) ? (mf.cues[cueId] || null) : null;
  }

  function emitChange(evt) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](evt || {}); } catch (e) { /* */ }
    }
  }

  function setDuck(active) {
    try {
      if (root.PKVN_AUDIO && typeof root.PKVN_AUDIO.setDucking === 'function') {
        root.PKVN_AUDIO.setDucking(!!active);
      }
    } catch (e) { /* */ }
  }

  function ensureAudio() {
    if (audioEl) return audioEl;
    if (typeof root.Audio !== 'function') return null;
    try {
      audioEl = new root.Audio();
      audioEl.preload = 'auto';
      audioEl.addEventListener('play', function () {
        speaking = true;
        setDuck(true);
        emitChange({ type: 'start', info: currentInfo });
      });
      audioEl.addEventListener('ended', function () {
        speaking = false;
        currentInfo = null;
        setDuck(false);
        emitChange({ type: 'end' });
      });
      audioEl.addEventListener('pause', function () {
        if (speaking) {
          speaking = false;
          setDuck(false);
          emitChange({ type: 'pause' });
        }
      });
      audioEl.addEventListener('error', function () {
        speaking = false;
        currentInfo = null;
        setDuck(false);
        emitChange({ type: 'error' });
      });
    } catch (e) {
      audioEl = null;
    }
    return audioEl;
  }

  /* -------------------------------------------------------------------------
   * Thuật toán chọn giới tính giọng AI thông minh theo bối cảnh
   * ----------------------------------------------------------------------- */
  function resolveGender(cueId, ctx) {
    ctx = ctx || {};
    var mode = cfg.mode;
    if (mode === 'off') return null;
    if (mode === 'female') return 'female';
    if (mode === 'male') return 'male';

    var cue = getCue(cueId);
    // 1. Ghi đè tường minh nếu gọi trực tiếp
    if (ctx.forceGender === 'female' || ctx.forceGender === 'male') return ctx.forceGender;

    // 2. Nhận diện theo tên nhân vật / người nói
    var spk = String(ctx.speaker || ctx.who || '').trim();
    if (spk) {
      if (FEMALE_RE.test(spk)) return 'female';
      if (MALE_RE.test(spk)) return 'male';
    }

    // 3. Bối cảnh trận đấu: mở màn Giải Đấu / Thủ Lĩnh ưu tiên Nam, nhưng bình luận viên luân phiên Nam ↔ Nữ
    if (cue && cue.alternate && (cue.context === 'commentary' || cue.context === 'battle' || cue.context === 'result')) {
      if (lastAutoGender === 'female') return 'male';
      if (lastAutoGender === 'male') return 'female';
    }
    if (ctx.isWorld || ctx.isTournament || ctx.guardian) {
      if (!cue || !cue.alternate) return 'male';
    }

    // 4. Bối cảnh thời gian trong ngày (sáng/chiều nghiêng Nữ, hoàng hôn/đêm nghiêng Nam) cho các cue khám phá luân phiên
    if (typeof ctx.timeOfDay === 'number' && cue && cue.alternate && (cue.context === 'landmark' || cue.context === 'npc' || cue.context === 'travel')) {
      var todPref = ctx.timeOfDay >= 2 ? 'male' : 'female';
      if (lastAutoGender !== todPref || sameGenderStreak < 2) return todPref;
    }

    // 5. Tránh lặp quá 2 lần liên tiếp cùng 1 giới tính nếu cue cho phép luân phiên
    if (cue && cue.alternate && lastAutoGender && sameGenderStreak >= 2) {
      return lastAutoGender === 'female' ? 'male' : 'female';
    }

    if (cue && (cue.defaultGender === 'female' || cue.defaultGender === 'male')) {
      return cue.defaultGender;
    }
    return 'female';
  }

  function pickAudioUrl(cue, gender) {
    if (!cue || !cue.files) return null;
    if (cue.files[gender]) return { url: cue.files[gender], gender: gender };
    var alt = gender === 'female' ? 'male' : 'female';
    if (cue.files[alt]) return { url: cue.files[alt], gender: alt };
    return null;
  }

  function recordAutoGender(g) {
    if (lastAutoGender === g) sameGenderStreak += 1;
    else { lastAutoGender = g; sameGenderStreak = 1; }
  }

  function stop() {
    speaking = false;
    currentInfo = null;
    setDuck(false);
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch (e) { /* */ }
    }
    emitChange({ type: 'stop' });
  }

  function speak(cueId, ctx) {
    ctx = ctx || {};
    if (cfg.mode === 'off') return { ok: false, reason: 'off' };
    if (root.PKVN_AUDIO && typeof root.PKVN_AUDIO.isMuted === 'function' && root.PKVN_AUDIO.isMuted()) {
      return { ok: false, reason: 'muted' };
    }

    var cue = getCue(cueId);
    if (!cue) return { ok: false, reason: 'missing_cue' };

    var priority = ctx.priority || (cue.context === 'commentary' ? 'commentary' : 'normal');
    var now = Date.now();

    if (priority === 'commentary') {
      if (speaking && currentInfo && currentInfo.priority === 'high') {
        return { ok: false, reason: 'high_active' };
      }
      if (now - lastCommentaryAt < 3200) {
        return { ok: false, reason: 'cooldown' };
      }
    } else if (priority === 'normal') {
      if (speaking && currentInfo && currentInfo.priority === 'high' && now - lastSpeakAt < 1800) {
        return { ok: false, reason: 'high_active' };
      }
    }

    var g = resolveGender(cueId, ctx);
    if (!g) return { ok: false, reason: 'off' };

    var picked = pickAudioUrl(cue, g);
    if (!picked) return { ok: false, reason: 'missing_file' };

    if (cfg.mode === 'auto') recordAutoGender(picked.gender);
    if (priority === 'commentary') lastCommentaryAt = now;
    lastSpeakAt = now;

    var info = {
      ok: true,
      cueId: cueId,
      gender: picked.gender,
      label: picked.gender === 'female' ? 'Nữ AI' : 'Nam AI',
      url: picked.url,
      text: cue.text,
      source: ctx.source || cue.context || 'general',
      priority: priority,
      ctx: ctx
    };
    currentInfo = info;
    lastPlayed = info;

    var el = ensureAudio();
    if (!el) {
      emitChange({ type: 'resolved', info: info });
      return info;
    }

    try {
      el.pause();
      el.src = picked.url;
      el.volume = clamp(cfg.volume, 0, 1);
      el.currentTime = 0;
      var p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          speaking = false;
          setDuck(false);
        });
      }
    } catch (e) {
      speaking = false;
      setDuck(false);
    }
    return info;
  }

  function replay() {
    if (!lastPlayed) return { ok: false, reason: 'empty' };
    var nextCtx = {};
    if (lastPlayed.ctx) {
      for (var k in lastPlayed.ctx) if (Object.prototype.hasOwnProperty.call(lastPlayed.ctx, k)) nextCtx[k] = lastPlayed.ctx[k];
    }
    nextCtx.priority = 'high';
    if (cfg.mode === 'auto' && lastPlayed.gender) nextCtx.forceGender = lastPlayed.gender;
    return speak(lastPlayed.cueId, nextCtx);
  }

  function preview(modeOverride) {
    var m = VALID_MODES.indexOf(modeOverride) >= 0 ? modeOverride : cfg.mode;
    if (m === 'off') { stop(); return { ok: false, reason: 'off' }; }
    var forceG = m;
    if (m === 'auto') {
      forceG = previewToggle;
      previewToggle = (previewToggle === 'female') ? 'male' : 'female';
    }
    var cue = getCue('sample_voice');
    if (!cue) return { ok: false, reason: 'missing_cue' };
    var picked = pickAudioUrl(cue, forceG);
    if (!picked) return { ok: false, reason: 'missing_file' };

    var info = {
      ok: true,
      cueId: 'sample_voice',
      gender: picked.gender,
      label: picked.gender === 'female' ? 'Nữ AI' : 'Nam AI',
      url: picked.url,
      text: cue.text,
      source: 'preview',
      priority: 'high'
    };
    currentInfo = info;
    var el = ensureAudio();
    if (!el) return info;
    try {
      el.pause();
      el.src = picked.url;
      el.volume = clamp(cfg.volume, 0, 1);
      el.currentTime = 0;
      var p = el.play();
      if (p && typeof p.catch === 'function') p.catch(function () { speaking = false; setDuck(false); });
    } catch (e) { /* */ }
    return info;
  }

  function getMode() { return cfg.mode; }
  function setMode(mode) {
    if (VALID_MODES.indexOf(mode) < 0) return cfg.mode;
    cfg.mode = mode;
    if (mode === 'off') stop();
    saveConfig();
    emitChange({ type: 'mode', mode: cfg.mode });
    return cfg.mode;
  }
  function cycleMode() {
    var idx = VALID_MODES.indexOf(cfg.mode);
    var next = VALID_MODES[(idx + 1) % VALID_MODES.length];
    return setMode(next);
  }
  function getVolume() { return cfg.volume; }
  function setVolume(v) {
    v = +v;
    if (isNaN(v)) return cfg.volume;
    cfg.volume = clamp(v, 0, 1);
    if (audioEl) {
      try { audioEl.volume = cfg.volume; } catch (e) { /* */ }
    }
    saveConfig();
    emitChange({ type: 'volume', volume: cfg.volume });
    return cfg.volume;
  }
  function getModeMeta(mode) { return MODE_META[mode || cfg.mode] || MODE_META.auto; }
  function getLastInfo() { return currentInfo || lastPlayed; }
  function isSpeaking() { return speaking; }
  function onChange(fn) {
    if (typeof fn === 'function' && listeners.indexOf(fn) < 0) listeners.push(fn);
    return function () {
      var ix = listeners.indexOf(fn);
      if (ix >= 0) listeners.splice(ix, 1);
    };
  }
  function stopIfSource(source) {
    if (speaking && currentInfo && currentInfo.source === source) stop();
  }

  root.PKVN_VOICE = {
    version: '1.0.0',
    MODES: VALID_MODES.slice(),
    speak: speak,
    stop: stop,
    stopIfSource: stopIfSource,
    replay: replay,
    preview: preview,
    resolveGender: resolveGender,
    getMode: getMode,
    setMode: setMode,
    cycleMode: cycleMode,
    getVolume: getVolume,
    setVolume: setVolume,
    getModeMeta: getModeMeta,
    getLastInfo: getLastInfo,
    isSpeaking: isSpeaking,
    onChange: onChange
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
