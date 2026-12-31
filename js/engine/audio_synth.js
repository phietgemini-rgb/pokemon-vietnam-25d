/* ============================================================================
 * PKVN_AUDIO - Âm thanh tổng hợp 100% WebAudio (không tệp mp3/wav ngoài)
 * Nhạc nền ngũ cung Việt Nam (Cung-Thương-Giác-Chủy-Vũ = C D E G A), SFX,
 * tiếng kêu 1025 Pokémon (tất định theo id), âm thanh chiêu thức 18 hệ.
 * An toàn khi không có AudioContext: mọi hàm là no-op, không throw.
 * ========================================================================== */
(function (root) {
  'use strict';

  var MUTE_KEY = 'pkvn_audio_muted';
  var MAX_VOICES = 24;
  var LOOKAHEAD = 0.14;     // giây
  var TICK_MS = 25;
  var XFADE = 0.8;          // crossfade đổi bài (giây)

  var AC = root.AudioContext || root.webkitAudioContext || null;

  var ctx = null, master = null, comp = null, musicBus = null, sfxBus = null, echoIn = null, revNode = null, revSend = null;
  var noiseBuf = null;
  var unlocked = false, listening = false;
  var muted = false, volume = 0.5, ducked = false;
  var tod = 0;                       // 0 Sáng, 1 Chiều, 2 Hoàng hôn, 3 Đêm
  var voices = 0, voiceEnds = [], lastEnd = 0, pitchMul = 1, volMul = 1;
  var wanted = null, wantedRegion = null, inst = null, timer = null, fadingInsts = [];
  var btn = null;

  try {
    if (root.localStorage && root.localStorage.getItem(MUTE_KEY) === '1') muted = true;
  } catch (e0) { /* bỏ qua */ }

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function mf(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function clampF(f) { return clamp(f, 20, 19000); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- Bối cảnh
  function ensureCtx() {
    if (ctx) return ctx;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      comp = ctx.createDynamicsCompressor();
      try {
        comp.threshold.value = -14; comp.knee.value = 20; comp.ratio.value = 6;
        comp.attack.value = 0.003; comp.release.value = 0.2;
      } catch (e1) { /* bỏ qua */ }
      master.gain.value = muted ? 0 : volume;
      master.connect(comp); comp.connect(ctx.destination);

      musicBus = ctx.createGain(); musicBus.gain.value = ducked ? 0.24 : 0.7; musicBus.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);

      // Echo nhẹ cho nhạc (không gian)
      echoIn = ctx.createGain(); echoIn.gain.value = 0.16;
      var dl = ctx.createDelay(1.0); dl.delayTime.value = 0.33;
      var fb = ctx.createGain(); fb.gain.value = 0.25;
      var lpf = ctx.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = 2600;
      musicBus.connect(echoIn); echoIn.connect(dl); dl.connect(lpf); lpf.connect(fb); fb.connect(dl);
      lpf.connect(master);

      // ConvolverNode reverb thuật toán ngắn ấm áp (0.9s decay mượt) song song trên musicBus
      try {
        if (ctx.createConvolver) {
          var irLen = Math.max(1, Math.floor(ctx.sampleRate * 0.9));
          var irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
          var irRand = mulberry32(20261217);
          for (var ch = 0; ch < 2; ch++) {
            var chData = irBuf.getChannelData(ch);
            var prev = 0;
            for (var s = 0; s < irLen; s++) {
              var u = s / irLen;
              var atk = s < 400 ? (s / 400) : 1;
              var dec = Math.pow(1 - u, 2.75);
              var raw = (irRand() * 2 - 1) * atk * dec;
              prev = prev * 0.42 + raw * 0.58;   // làm mượt dải cao cho tiếng đàn ấm áp
              chData[s] = prev;
            }
          }
          revNode = ctx.createConvolver();
          revNode.buffer = irBuf;
          revSend = ctx.createGain(); revSend.gain.value = 0.32;
          var revHp = ctx.createBiquadFilter(); revHp.type = 'highpass'; revHp.frequency.value = 180;
          var revLp = ctx.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 3400;
          musicBus.connect(revSend); revSend.connect(revHp); revHp.connect(revNode); revNode.connect(revLp); revLp.connect(master);
        }
      } catch (eRev) { /* bỏ qua nếu trình duyệt không hỗ trợ ConvolverNode */ }

      // Bộ đệm nhiễu dùng chung
      var len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0), r = mulberry32(20261216);
      for (var i = 0; i < len; i++) d[i] = r() * 2 - 1;
    } catch (e) {
      ctx = null;
      return null;
    }
    return ctx;
  }

  function unlock() {
    try {
      if (!AC) return false;
      if (!ensureCtx()) return false;
      var p = null;
      if (ctx.state !== 'running' && ctx.resume) p = ctx.resume();
      unlocked = true;
      var after = function () {
        if (ctx && ctx.state === 'running') removeListeners();
        applyMusic();
      };
      if (p && p.then) p.then(after, function () { /* chưa có cử chỉ người dùng */ });
      else after();
      applyMusic();
      return true;
    } catch (e) { return false; }
  }

  var EVS = ['pointerdown', 'keydown', 'touchstart', 'mousedown'];
  function onGesture() { unlock(); }
  function addListeners() {
    if (listening || !root.document || !root.document.addEventListener) return;
    listening = true;
    for (var i = 0; i < EVS.length; i++) root.document.addEventListener(EVS[i], onGesture, true);
  }
  function removeListeners() {
    if (!listening || !root.document) return;
    listening = false;
    for (var i = 0; i < EVS.length; i++) root.document.removeEventListener(EVS[i], onGesture, true);
  }

  // ------------------------------------------------------- Khối dựng âm cơ bản
  function env(g, t, dur, vol, a, sus, r) {
    var p = g.gain;
    a = Math.min(a, dur * 0.5);
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(vol, t + a);
    if (sus == null) {
      p.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      var t1 = t + a + Math.min(0.08, (dur - a) * 0.3);
      var sv = Math.max(vol * sus, 0.0001);
      p.exponentialRampToValueAtTime(sv, t1);
      var t2 = Math.max(t1 + 0.001, t + dur - (r == null ? Math.min(0.12, dur * 0.4) : r));
      p.setValueAtTime(sv, t2);
      p.exponentialRampToValueAtTime(0.0001, t + dur);
    }
  }

  function cleanup(nodes) {
    for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) { /* */ } }
  }

  // o: {t,f,f2,glideT,type,dur,vol,a,sus,r,dest,lp,lpTo,lpT,ft,q,vib:[rate,cents,delay],trem:[rate,depth],detune,fm:[ratio,index]}
  function tone(o) {
    if (!ctx || muted) return;
    var c = ctx, t = o.t == null ? c.currentTime : o.t;
    var dur = Math.max(0.02, o.dur || 0.2), end = t + dur + 0.06;
    if (end > lastEnd) lastEnd = end;
    var vol = Math.max(0.0002, (o.vol == null ? 0.2 : o.vol) * volMul);
    var nodes = [];
    var osc = c.createOscillator(); nodes.push(osc);
    osc.type = o.type || 'sine';
    var f = clampF(o.f * pitchMul);
    osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(clampF(o.f2 * pitchMul), t + clamp(o.glideT || dur, 0.01, dur));
    if (o.detune) osc.detune.value = o.detune;
    var last = osc;
    if (o.lp) {
      var fl = c.createBiquadFilter(); nodes.push(fl);
      fl.type = o.ft || 'lowpass';
      fl.frequency.setValueAtTime(clampF(o.lp * pitchMul), t);
      if (o.lpTo) fl.frequency.exponentialRampToValueAtTime(clampF(o.lpTo * pitchMul), t + (o.lpT || dur));
      fl.Q.value = o.q || 0.7;
      last.connect(fl); last = fl;
    }
    var g = c.createGain(); nodes.push(g);
    env(g, t, dur, vol, o.a == null ? 0.005 : o.a, o.sus, o.r);
    last.connect(g); last = g;
    if (o.trem) {
      var tg = c.createGain(); nodes.push(tg);
      var td = o.trem[1] * 0.5;
      tg.gain.value = 1 - td;
      var tl = c.createOscillator(), tlg = c.createGain(); nodes.push(tl, tlg);
      tl.frequency.value = o.trem[0]; tlg.gain.value = td;
      tl.connect(tlg); tlg.connect(tg.gain); tl.start(t); tl.stop(end);
      last.connect(tg); last = tg;
    }
    if (o.vib) {
      var vl = c.createOscillator(), vg = c.createGain(); nodes.push(vl, vg);
      vl.frequency.value = o.vib[0]; vg.gain.value = o.vib[1];
      vl.connect(vg); vg.connect(osc.detune);
      vl.start(t + (o.vib[2] || 0)); vl.stop(end);
    }
    if (o.fm) {
      var mod = c.createOscillator(), mg = c.createGain(); nodes.push(mod, mg);
      mod.frequency.value = f * o.fm[0];
      mg.gain.setValueAtTime(o.fm[1], t);
      mg.gain.exponentialRampToValueAtTime(Math.max(1, o.fm[1] * 0.04), t + dur);
      mod.connect(mg); mg.connect(osc.frequency); mod.start(t); mod.stop(end);
    }
    last.connect(o.dest || sfxBus);
    osc.onended = function () { cleanup(nodes); };
    osc.start(t); osc.stop(end);
  }

  // o: {t,dur,vol,a,sus,f,f2,q,ft,dest,trem}
  function noise(o) {
    if (!ctx || muted || !noiseBuf) return;
    var c = ctx, t = o.t == null ? c.currentTime : o.t;
    var dur = Math.max(0.02, o.dur || 0.1), end = t + dur + 0.06;
    if (end > lastEnd) lastEnd = end;
    var vol = Math.max(0.0002, (o.vol == null ? 0.2 : o.vol) * volMul);
    var nodes = [];
    var src = c.createBufferSource(); nodes.push(src);
    src.buffer = noiseBuf; src.loop = true;
    var fl = c.createBiquadFilter(); nodes.push(fl);
    fl.type = o.ft || 'bandpass';
    fl.frequency.setValueAtTime(clampF((o.f || 1000) * pitchMul), t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(clampF(o.f2 * pitchMul), t + dur);
    fl.Q.value = o.q == null ? 1 : o.q;
    var g = c.createGain(); nodes.push(g);
    env(g, t, dur, vol, o.a == null ? 0.003 : o.a, o.sus, o.r);
    src.connect(fl); fl.connect(g);
    var last = g;
    if (o.trem) {
      var tg = c.createGain(); nodes.push(tg);
      var td = o.trem[1] * 0.5; tg.gain.value = 1 - td;
      var tl = c.createOscillator(), tlg = c.createGain(); nodes.push(tl, tlg);
      tl.frequency.value = o.trem[0]; tlg.gain.value = td;
      tl.connect(tlg); tlg.connect(tg.gain); tl.start(t); tl.stop(end);
      last.connect(tg); last = tg;
    }
    last.connect(o.dest || sfxBus);
    src.onended = function () { cleanup(nodes); };
    src.start(t, Math.random() * 1.5); src.stop(end);
  }

  // Bọc 1 "giọng" SFX: giới hạn đồng thời, hệ số âm lượng/cao độ
  function voiced(opts, fn) {
    if (!ctx || muted || !unlocked) return false;
    var now = ctx.currentTime;
    for (var vi = voiceEnds.length - 1; vi >= 0; vi--) if (voiceEnds[vi] <= now) voiceEnds.splice(vi, 1);
    voices = voiceEnds.length;
    if (voices >= MAX_VOICES) return false;
    lastEnd = now;
    volMul = (opts && typeof opts.volume === 'number') ? clamp(opts.volume, 0, 2) : 1;
    pitchMul = (opts && typeof opts.pitch === 'number') ? clamp(opts.pitch, 0.25, 4) : 1;
    try { fn(now + 0.005); } catch (e) { /* nuốt lỗi */ }
    volMul = 1; pitchMul = 1;
    voiceEnds.push(Math.max(lastEnd, now + 0.03));
    voices = voiceEnds.length;
    return true;
  }

  // ----------------------------------------------------- Nhạc cụ (cho nhạc nền)
  var SC_VN = [0, 2, 4, 7, 9];     // Cung Thương Giác Chủy Vũ
  var SC_MIN = [0, 3, 5, 7, 10];
  function pf(rootM, sc, idx) {
    var oct = Math.floor(idx / 5), k = ((idx % 5) + 5) % 5;
    return mf(rootM + sc[k] + 12 * oct);
  }

  function tranh(d, t, f, dur, vol, br) {   // đàn tranh: gảy
    tone({ t: t, f: f * 1.012, f2: f, glideT: 0.04, type: 'triangle', dur: dur, vol: vol, a: 0.003, dest: d, lp: f * (3 + 5 * br), q: 0.8 });
    tone({ t: t, f: f * 2, type: 'sine', dur: dur * 0.4, vol: vol * 0.35, a: 0.002, dest: d });
  }
  function bau(d, t, f, dur, vol, br) {     // đàn bầu: luyến láy
    tone({ t: t, f: f * 0.89, f2: f, glideT: Math.min(0.16, dur * 0.4), type: 'sawtooth', dur: dur, vol: vol * 0.55, a: 0.04, sus: 0.8,
      dest: d, lp: f * (2 + 2 * br), q: 1.2, vib: [5, 22, dur * 0.3] });
    tone({ t: t, f: f * 0.89, f2: f, glideT: Math.min(0.16, dur * 0.4), type: 'sine', dur: dur, vol: vol * 0.7, a: 0.04, sus: 0.85,
      dest: d, vib: [5, 22, dur * 0.3] });
  }
  function sao(d, t, f, dur, vol, br) {     // sáo trúc
    tone({ t: t, f: f, type: 'sine', dur: dur, vol: vol, a: 0.06, sus: 0.8, dest: d, vib: [5.5, 14, dur * 0.25] });
    tone({ t: t, f: f * 2, type: 'triangle', dur: dur, vol: vol * 0.12 * br, a: 0.08, sus: 0.7, dest: d });
    noise({ t: t, dur: dur, vol: vol * 0.1, a: 0.06, sus: 0.7, f: f * 2, q: 6, dest: d });
  }
  function trongcom(d, t, vol) {            // trống cơm
    tone({ t: t, f: 210, f2: 112, glideT: 0.12, type: 'sine', dur: 0.22, vol: vol, a: 0.002, dest: d });
    noise({ t: t, dur: 0.05, vol: vol * 0.5, f: 450, q: 1.5, dest: d });
  }
  function kick(d, t, vol) { tone({ t: t, f: 150, f2: 45, glideT: 0.16, type: 'sine', dur: 0.24, vol: vol, a: 0.002, dest: d }); }
  function snare(d, t, vol) {
    noise({ t: t, dur: 0.16, vol: vol, f: 1900, q: 0.7, dest: d });
    tone({ t: t, f: 220, f2: 140, glideT: 0.08, type: 'triangle', dur: 0.1, vol: vol * 0.6, dest: d });
  }
  function hat(d, t, vol) { noise({ t: t, dur: 0.045, vol: vol, f: 7500, ft: 'highpass', q: 0.5, dest: d }); }
  function timp(d, t, f, vol, dur) {
    tone({ t: t, f: f * 1.06, f2: f, glideT: 0.05, type: 'sine', dur: dur || 0.8, vol: vol, a: 0.003, dest: d });
    noise({ t: t, dur: 0.06, vol: vol * 0.5, f: 200, ft: 'lowpass', q: 0.7, dest: d });
  }
  function taiko(d, t, vol) {
    tone({ t: t, f: 118, f2: 52, glideT: 0.3, type: 'sine', dur: 0.4, vol: vol, a: 0.002, dest: d });
    noise({ t: t, dur: 0.09, vol: vol * 0.45, f: 650, q: 0.8, dest: d });
  }
  function crash(d, t, vol, dur) { noise({ t: t, dur: dur || 1.2, vol: vol, f: 6500, ft: 'highpass', q: 0.5, dest: d }); }
  function strings(d, t, f, dur, vol, br) {
    tone({ t: t, f: f, type: 'sawtooth', dur: dur, vol: vol, a: 0.25, sus: 0.85, dest: d, detune: -7, lp: f * (2 + 2 * br), q: 0.6 });
    tone({ t: t, f: f, type: 'sawtooth', dur: dur, vol: vol, a: 0.28, sus: 0.85, dest: d, detune: 7, lp: f * (2 + 2 * br), q: 0.6, vib: [5.2, 8, 0.3] });
  }
  function brass(d, t, f, dur, vol) {
    tone({ t: t, f: f, type: 'sawtooth', dur: dur, vol: vol, a: 0.03, sus: 0.8, dest: d, lp: f * 1.2, lpTo: f * 5, lpT: 0.12, q: 1, detune: -4 });
    tone({ t: t, f: f, type: 'square', dur: dur, vol: vol * 0.45, a: 0.035, sus: 0.8, dest: d, lp: f * 3, detune: 5 });
  }
  function bell(d, t, f, dur, vol) {
    tone({ t: t, f: f, type: 'sine', dur: dur, vol: vol, a: 0.002, dest: d });
    tone({ t: t, f: f * 2.76, type: 'sine', dur: dur * 0.5, vol: vol * 0.3, a: 0.002, dest: d });
    tone({ t: t, f: f * 5.4, type: 'sine', dur: dur * 0.25, vol: vol * 0.1, a: 0.002, dest: d });
  }
  function pad(d, t, f, dur, vol) {
    tone({ t: t, f: f, type: 'sine', dur: dur, vol: vol, a: 0.6, sus: 0.9, r: 0.8, dest: d });
    tone({ t: t, f: f * 2, type: 'triangle', dur: dur, vol: vol * 0.3, a: 0.8, sus: 0.9, r: 0.8, dest: d });
  }
  function dan(d, t, f, dur, vol, br) {     // đàn nhị/đàn gảy sắc nét cho nhạc chiến
    tone({ t: t, f: f, type: 'sawtooth', dur: dur, vol: vol, a: 0.004, dest: d, lp: f * 1.5, lpTo: f * (3 + 3 * br), lpT: 0.05, q: 2 });
  }
  function tinh(d, t, f, dur, vol, br) {    // đàn tính Đông Bắc: mộc mạc, tròn ấm
    tone({ t: t, f: f * 1.008, f2: f, glideT: 0.03, type: 'triangle', dur: dur, vol: vol, a: 0.005, dest: d, lp: f * (2.6 + 2.5 * br), q: 1.0 });
    tone({ t: t, f: f * 2, type: 'sine', dur: dur * 0.35, vol: vol * 0.22, a: 0.004, dest: d });
  }
  function saoMeo(d, t, f, dur, vol, br) {  // sáo Mèo Tây Bắc: luyến sâu, hơi rõ
    tone({ t: t, f: f * 0.85, f2: f, glideT: Math.min(0.14, dur * 0.35), type: 'sine', dur: dur, vol: vol, a: 0.05, sus: 0.82, dest: d, vib: [6.2, 24, dur * 0.2] });
    tone({ t: t, f: f * 2, type: 'triangle', dur: dur, vol: vol * 0.14 * br, a: 0.07, sus: 0.7, dest: d });
    noise({ t: t, dur: dur, vol: vol * 0.14, a: 0.05, sus: 0.75, f: f * 2.2, q: 5, dest: d });
  }
  function congChieng(d, t, f, dur, vol) {   // cồng chiêng Tây Nguyên trầm hùng
    tone({ t: t, f: f, type: 'sine', dur: dur, vol: vol, a: 0.004, dest: d });
    tone({ t: t, f: f * 1.5, type: 'sine', dur: dur * 0.85, vol: vol * 0.42, a: 0.004, dest: d });
    tone({ t: t, f: f * 2.02, type: 'triangle', dur: dur * 0.6, vol: vol * 0.25, a: 0.005, lp: f * 4, dest: d });
    tone({ t: t, f: f * 2.75, type: 'sine', dur: dur * 0.35, vol: vol * 0.14, a: 0.004, dest: d });
  }
  function trung(d, t, f, dur, vol) {        // đàn T'rưng ống tre gõ giòn
    tone({ t: t, f: f * 1.02, f2: f, glideT: 0.02, type: 'sine', dur: Math.min(dur, 0.28), vol: vol, a: 0.002, dest: d });
    tone({ t: t, f: f * 2.98, type: 'triangle', dur: 0.08, vol: vol * 0.25, a: 0.002, dest: d });
  }
  function songLang(d, t, vol) {             // song lang ĐBSCL giữ nhịp
    tone({ t: t, f: 960, f2: 720, glideT: 0.025, type: 'triangle', dur: 0.045, vol: vol, a: 0.001, dest: d, lp: 3200 });
    noise({ t: t, dur: 0.02, vol: vol * 0.4, f: 2200, q: 3, dest: d });
  }

  function each(list, step, fn) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === step) fn(list[i]);
  }
  function brightOf() { return [1, 0.9, 0.7, 0.5][tod] || 1; }
  function tempoOf() { return [1, 0.95, 0.85, 0.72][tod] || 1; }

  // Hồ sơ âm nhạc 8 vùng miền Việt Nam cho bản 'explore'
  var REGION_PROFILES = {
    dong_bang_song_hong:    { bpm: 88,  root: 60, scale: [0, 2, 4, 7, 9],  arpInst: 'tranh', leadA: 'bau',    leadB: 'sao',     perc: 'trongcom' },
    dong_bac_bo:             { bpm: 84,  root: 62, scale: [0, 2, 5, 7, 9],  arpInst: 'tinh',  leadA: 'tinh',   leadB: 'sao',     perc: 'trongcom' },
    tay_bac_bo:              { bpm: 80,  root: 62, scale: [0, 3, 5, 7, 10], arpInst: 'tinh',  leadA: 'saoMeo', leadB: 'saoMeo',  perc: 'trongcom', khem: true },
    bac_trung_bo:            { bpm: 76,  root: 57, scale: [0, 2, 5, 7, 10], arpInst: 'bau',   leadA: 'bau',    leadB: 'sao',     perc: 'bell' },
    nam_trung_bo:            { bpm: 96,  root: 64, scale: [0, 2, 4, 7, 9],  arpInst: 'tranh', leadA: 'dan',    leadB: 'sao',     perc: 'festival' },
    tay_nguyen:              { bpm: 82,  root: 55, scale: [0, 3, 5, 7, 10], arpInst: 'trung', leadA: 'gong',   leadB: 'saoMeo',  perc: 'taiko' },
    dong_nam_bo:             { bpm: 100, root: 65, scale: [0, 2, 4, 7, 9],  arpInst: 'tranh', leadA: 'tranh',  leadB: 'sao',     perc: 'trongcom' },
    dong_bang_song_cuu_long: { bpm: 82,  root: 58, scale: [0, 2, 5, 7, 10], arpInst: 'tranh', leadA: 'bau',    leadB: 'tranh',   perc: 'songlang' }
  };
  function detectCurrentRegion() {
    try {
      var g = root.PKVN_GAME, pid = g && g.state && g.state.provinceId;
      if (!pid) return null;
      if (root.PKVN_PROVINCE_BY_ID && root.PKVN_PROVINCE_BY_ID[pid]) return root.PKVN_PROVINCE_BY_ID[pid].regionId || null;
      var list = root.PKVN_PROVINCES;
      if (list && list.length) {
        for (var i = 0; i < list.length; i++) if (list[i].id === pid) return list[i].regionId || null;
      }
    } catch (e) { /* */ }
    return null;
  }
  function resolveRegionProfile(regId) {
    return (regId && REGION_PROFILES[regId]) || REGION_PROFILES.dong_bang_song_hong;
  }

  // ------------------------------------------------------------- Bản nhạc
  var TRACKS = {};

  (function () {
    // ---- MENU: êm ái, đàn tranh + sáo + bầu
    var ARP_MENU = [[0, 2, 3, 2, 4, 3, 2, 0], [1, 3, 4, 3, 5, 4, 3, 1], [0, 2, 4, 2, 3, 2, 1, 0], [-2, 0, 1, 0, 2, 1, 0, -2]];
    var MEL_MENU = [[0, 7, 6], [6, 5, 2], [8, 4, 4], [12, 3, 4], [16, 5, 4], [20, 7, 4], [24, 8, 6], [30, 7, 2], [32, 9, 8], [40, 8, 4], [44, 7, 4], [48, 5, 6], [54, 4, 2], [56, 3, 4], [60, 2, 4]];
    TRACKS.menu = { bpm: 70, spb: 2, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, br = 1, bar = Math.floor(s / 8) % 4, k = s % 8;
      if (s % 16 === 0) { pad(d, t, mf(48), sd * 16, 0.05); pad(d, t, mf(55), sd * 16, 0.04); }
      tranh(d, t, pf(60, SC_VN, ARP_MENU[bar][k]), sd * 3, k % 4 === 0 ? 0.11 : 0.07, br);
      each(MEL_MENU, s, function (e) { (s < 32 ? sao : bau)(d, t, pf(72, SC_VN, e[1] - 5), sd * e[2] * 0.95, 0.09, br); });
      if (k === 0) trongcom(d, t, 0.12); if (k === 5) trongcom(d, t, 0.07);
    } };

    // ---- EXPLORE: bản đồ & thực địa, hỗ trợ 8 biến thể âm hưởng 8 vùng miền
    var ARP_EX = [[0, 2, 4, 3, 2, 3, 4, 2], [1, 3, 4, 5, 4, 3, 2, 1], [0, 3, 2, 4, 3, 2, 1, 2], [-1, 1, 2, 3, 2, 1, 0, 1]];
    var MEL_EX = [[0, 4, 3], [4, 5, 3], [8, 7, 4], [12, 5, 2], [14, 4, 2], [16, 3, 3], [20, 4, 3], [24, 5, 6], [32, 7, 3], [36, 8, 3], [40, 7, 2], [42, 5, 2], [44, 4, 4], [48, 5, 3], [52, 3, 3], [56, 2, 4], [60, 4, 4]];
    var TCOM = { 0: 0.14, 3: 0.07, 4: 0.11, 6: 0.06 };
    function playVoice(kind, d, t, f, dur, vol, br) {
      if (kind === 'tinh') tinh(d, t, f, dur, vol, br);
      else if (kind === 'saoMeo') saoMeo(d, t, f, dur, vol, br);
      else if (kind === 'sao') sao(d, t, f, dur, vol, br);
      else if (kind === 'bau') bau(d, t, f, dur, vol, br);
      else if (kind === 'dan') dan(d, t, f, Math.min(dur, 0.45), vol * 0.75, br);
      else if (kind === 'trung') trung(d, t, f * 2, dur, vol * 0.9);
      else if (kind === 'gong') congChieng(d, t, f * 0.5, dur * 1.4, vol * 1.15);
      else tranh(d, t, f, dur, vol, br);
    }
    TRACKS.explore = { bpm: 88, spb: 2, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, br = brightOf(), k = s % 8, bar = Math.floor(s / 8) % 4;
      var cfg = I.regionCfg || REGION_PROFILES.dong_bang_song_hong;
      var sc = cfg.scale || SC_VN, rt = cfg.root || 60;
      if (s % 16 === 0) {
        pad(d, t, mf(rt - 12), sd * 16, 0.04);
        pad(d, t, mf(rt - 5), sd * 16, 0.03);
        if (cfg.khem) pad(d, t, mf(rt - 9), sd * 16, 0.025);
      }
      playVoice(cfg.arpInst, d, t, pf(rt, sc, ARP_EX[bar][k]), sd * 2.8, k % 4 === 0 ? 0.095 : 0.062, br);
      each(MEL_EX, s, function (e) {
        var f = pf(rt + 12, sc, e[1] - 5);
        playVoice(s < 32 ? cfg.leadA : cfg.leadB, d, t, f, sd * e[2], 0.09, br);
      });
      if (cfg.perc === 'songlang') {
        if (k === 0 || k === 4) trongcom(d, t, 0.09);
        if (k === 2 || k === 6) songLang(d, t, 0.085);
      } else if (cfg.perc === 'taiko') {
        if (k === 0) taiko(d, t, 0.14);
        if (k === 4) congChieng(d, t, mf(rt - 12), sd * 4, 0.075);
        if (k === 3 || k === 6) trongcom(d, t, 0.08);
      } else if (cfg.perc === 'festival') {
        if (k === 0 || k === 4) taiko(d, t, 0.14);
        if (k === 2 || k === 6) snare(d, t, 0.06);
        if (k === 3 || k === 7) trongcom(d, t, 0.09);
      } else if (cfg.perc === 'bell') {
        if (k === 0 && s % 16 === 0) bell(d, t, pf(rt + 12, sc, 0), sd * 6, 0.045);
        if (k === 0 || k === 4) trongcom(d, t, 0.08);
      } else {
        if (TCOM[k]) trongcom(d, t, TCOM[k]);
      }
      if (tod === 0 && s % 32 === 20) { tone({ t: t, f: 3200, f2: 4200, glideT: 0.08, type: 'sine', dur: 0.1, vol: 0.02, dest: d }); tone({ t: t + 0.12, f: 3600, f2: 4600, glideT: 0.08, type: 'sine', dur: 0.1, vol: 0.02, dest: d }); }
      if (tod === 2 && k === 0 && (s % 16 === 0)) bell(d, t, mf(84), sd * 6, 0.025);
    } };

    // ---- NIGHT: đêm tĩnh lặng, chuông, dế
    var BELL_NI = [[0, 5], [6, 3], [10, 4], [16, 2], [22, 3], [26, 5], [32, 7], [40, 5], [46, 4], [52, 3], [58, 2]];
    TRACKS.night = { bpm: 56, spb: 2, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, br = brightOf();
      if (s % 32 === 0) { pad(d, t, mf(43), sd * 32, 0.06); pad(d, t, mf(50), sd * 32, 0.04); pad(d, t, mf(55), sd * 32, 0.035); }
      each(BELL_NI, s, function (e) { bell(d, t, pf(72, SC_VN, e[1] - 5), sd * 8, 0.06); });
      if (s % 24 === 8) bau(d, t, pf(48, SC_VN, [0, 2, 3][Math.floor(s / 24) % 3]), sd * 10, 0.06, 0.6);
      if (s % 16 === 4) tranh(d, t, pf(60, SC_VN, [4, 3, 2, 0][Math.floor(s / 16) % 4]), sd * 4, 0.05, 0.6);
      if (s % 6 === 1) { for (var j = 0; j < 3; j++) tone({ t: t + j * 0.05, f: 4300, type: 'sine', dur: 0.025, vol: 0.012, dest: d }); }
    } };

    // ---- BATTLE_LOCAL: đấu giải địa phương, điệu Vũ, hào hùng
    var MEL_BL = [[0, 7, 2], [2, 5, 1], [3, 4, 1], [4, 5, 2], [6, 3, 2], [8, 7, 2], [10, 8, 1], [11, 7, 1], [12, 5, 3], [15, 4, 1], [16, 7, 2], [18, 9, 2], [20, 8, 2], [22, 7, 1], [23, 5, 1], [24, 4, 2], [26, 5, 2], [28, 3, 2], [30, 4, 1], [31, 3, 1]];
    var BASS_BL = [0, 0, 3, 0, 4, 0, 3, 2];
    TRACKS.battle_local = { bpm: 146, spb: 2, len: 32, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, k = s % 8;
      if (k === 0 || k === 4) kick(d, t, 0.2);
      if (k === 2 || k === 6) snare(d, t, 0.1);
      if (k % 2 === 1) hat(d, t, 0.04);
      if (k === 0 || k === 3) taiko(d, t, 0.16);
      tone({ t: t, f: pf(45, SC_MIN, BASS_BL[k] - 5), type: 'triangle', dur: sd * 0.9, vol: 0.16, a: 0.004, dest: d, lp: 700 });
      tone({ t: t, f: pf(45, SC_MIN, BASS_BL[k] - 5), type: 'sawtooth', dur: sd * 0.7, vol: 0.04, a: 0.004, dest: d, lp: 500 });
      each(MEL_BL, s, function (e) { dan(d, t, pf(69, SC_MIN, e[1] - 5), sd * e[2] * 0.9, 0.06, 1); });
      if (s % 16 === 0) crash(d, t, 0.03, 0.6);
    } };

    // ---- BATTLE_WILD: hoang dã, đuổi bắt
    var BASS_BW = [0, 0, 0, 0, 2, 2, 1, 1];
    var STAB_BW = [[0, 5], [3, 5], [6, 4], [8, 5], [11, 5], [14, 6], [16, 5], [19, 5], [22, 4], [24, 6], [27, 7], [30, 6], [31, 7]];
    TRACKS.battle_wild = { bpm: 132, spb: 2, len: 32, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, k = s % 8;
      if (k % 2 === 0) kick(d, t, 0.2);
      if (k === 4) snare(d, t, 0.13);
      hat(d, t, k % 2 ? 0.05 : 0.025);
      tone({ t: t, f: pf(38, SC_MIN, BASS_BW[k]), type: 'sawtooth', dur: sd * 0.85, vol: 0.09, a: 0.004, dest: d, lp: 520, q: 2 });
      each(STAB_BW, s, function (e) { tone({ t: t, f: pf(62, SC_MIN, e[1] - 5), type: 'square', dur: sd * 1.2, vol: 0.05, a: 0.004, dest: d, lp: 1800, detune: 6 }); });
      if (s === 28) bau(d, t, mf(62), sd * 4, 0.1, 1);
    } };

    // ---- BATTLE_WORLD: giao hưởng kịch tính, hợp âm thứ/giảm, arpeggio thăng tiến
    var CH = [[57, 60, 64], [59, 62, 65], [62, 65, 69], [56, 59, 62, 65]];
    var CH_BASS = [45, 47, 50, 44];
    TRACKS.battle_world = { bpm: 150, spb: 4, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, bar = Math.floor(s / 16) % 4, k = s % 16, ch = CH[bar], n = ch.length;
      if (k === 0) {
        for (var i = 0; i < n; i++) strings(d, t, mf(ch[i] + 12), sd * 16, 0.035, 1);
        strings(d, t, mf(ch[0] + 24), sd * 16, 0.02, 1);
        tone({ t: t, f: mf(CH_BASS[bar]), type: 'sawtooth', dur: sd * 16, vol: 0.07, a: 0.02, sus: 0.8, dest: d, lp: 400 });
        if (bar === 0) crash(d, t, 0.05, 1.5);
      }
      if (k === 0 || k === 6 || k === 10) for (var j = 0; j < n; j++) brass(d, t, mf(ch[j]), sd * (k === 0 ? 5 : 3), 0.035);
      if (k % 2 === 0) timp(d, t, mf(CH_BASS[bar] - 12 + 12), k % 4 === 0 ? 0.2 : 0.1, 0.5);
      if (k === 4 || k === 12) snare(d, t, 0.11);
      if (bar === 3 && k >= 12) snare(d, t, 0.05 + (k - 12) * 0.03);
      var up = (bar >= 2 ? 12 : 0) + 12 * Math.floor(k / n);
      tone({ t: t, f: mf(ch[k % n] + 12 + up), type: 'triangle', dur: sd * 1.6, vol: 0.05, a: 0.003, dest: d, lp: 3500 });
      if (k === 15 && bar === 3) crash(d, t + sd, 0.04, 0.8);
    } };

    // ---- BATTLE_APEX: Bí Cảnh Thần Thú — chuông đồng, trống sấm & dàn dây sử thi 154 BPM
    var APEX_CH = [[50, 53, 57, 62], [48, 52, 55, 60], [46, 50, 53, 58], [45, 49, 52, 57]];
    var APEX_MEL = [[0, 7, 4], [4, 5, 4], [8, 4, 6], [14, 5, 2], [16, 7, 4], [20, 8, 4], [24, 9, 8], [32, 8, 4], [36, 7, 4], [40, 5, 4], [44, 4, 4], [48, 7, 6], [54, 5, 2], [56, 4, 4], [60, 7, 4]];
    TRACKS.battle_apex = { bpm: 154, spb: 4, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, bar = Math.floor(s / 16) % 4, k = s % 16, ch = APEX_CH[bar];
      if (k === 0) {
        for (var i = 0; i < ch.length; i++) strings(d, t, mf(ch[i] + 12), sd * 16, 0.038, 1);
        strings(d, t, mf(ch[0] + 24), sd * 16, 0.022, 1);
        congChieng(d, t, mf(ch[0] - 12), sd * 16, 0.14);
        if (bar === 0 || bar === 2) crash(d, t, 0.055, 1.4);
      }
      if (k % 4 === 0) { taiko(d, t, 0.22); timp(d, t, mf(ch[0] - 12), 0.2, 0.65); }
      if (k % 4 === 2) kick(d, t, 0.17);
      if (k === 4 || k === 12) snare(d, t, 0.11);
      if (bar === 3 && k >= 12) taiko(d, t, 0.15 + (k - 12) * 0.03);
      if (k % 2 === 0) {
        tone({ t: t, f: mf(ch[0] - 12), type: 'sawtooth', dur: sd * 1.8, vol: 0.075, a: 0.005, dest: d, lp: 480 });
      }
      each(APEX_MEL, s, function (e) {
        var f = pf(62, SC_MIN, e[1] - 5);
        brass(d, t, f, sd * e[2] * 0.92, 0.058);
        bell(d, t, f * 2, sd * e[2] * 1.1, 0.035);
      });
      if (k % 4 === 3) bell(d, t, mf(ch[k % ch.length] + 24), sd * 2.5, 0.028);
    } };

    // ---- BATTLE_SYNDICATE: Hội Hắc Long Mạch — bass dồn dập kịch tính 148 BPM
    var SYN_BASS = [40, 40, 52, 40, 43, 40, 47, 45, 40, 40, 52, 40, 48, 47, 45, 43];
    var SYN_MEL = [[0, 0, 2], [2, 1, 2], [4, 4, 2], [6, 3, 2], [8, 5, 4], [12, 4, 2], [14, 1, 2], [16, 0, 2], [18, 3, 2], [20, 4, 2], [22, 7, 2], [24, 5, 4], [28, 4, 4], [32, 7, 3], [35, 5, 1], [36, 4, 2], [38, 3, 2], [40, 1, 4], [44, 0, 4], [48, 3, 2], [50, 4, 2], [52, 5, 4], [56, 7, 4], [60, 8, 4]];
    var SC_SYN = [0, 1, 4, 5, 7, 8, 10];   // Phrygian dominant kịch tính
    function pf7(rootM, sc, idx) { var oct = Math.floor(idx / sc.length), m = ((idx % sc.length) + sc.length) % sc.length; return mf(rootM + sc[m] + 12 * oct); }
    TRACKS.battle_syndicate = { bpm: 148, spb: 4, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, k = s % 16, bar = Math.floor(s / 16) % 4;
      var rootShift = bar === 2 ? 5 : (bar === 3 ? 3 : 0);
      if (k % 4 === 0) kick(d, t, 0.24);
      if (k === 4 || k === 12) snare(d, t, 0.14);
      if (k % 2 === 1) hat(d, t, 0.045);
      tone({ t: t, f: mf(SYN_BASS[k] + rootShift), type: 'sawtooth', dur: sd * 0.85, vol: 0.11, a: 0.003, dest: d, lp: 450 + (k % 4 === 0 ? 450 : 120), q: 2.5 });
      tone({ t: t, f: mf(SYN_BASS[k] + rootShift - 12), type: 'triangle', dur: sd * 0.9, vol: 0.14, a: 0.003, dest: d, lp: 550 });
      each(SYN_MEL, s, function (e) {
        var f = pf7(64, SC_SYN, e[1]);
        dan(d, t, f, sd * e[2] * 0.9, 0.068, 1.2);
        tone({ t: t, f: f * 0.5, type: 'square', dur: sd * e[2] * 0.8, vol: 0.025, a: 0.004, dest: d, lp: 1600, detune: -5 });
      });
      if (s % 16 === 0) crash(d, t, 0.045, 0.8);
    } };

    // ---- VICTORY: khải hoàn (phát một lần)
    var MEL_VI = [[0, 0, 1], [1, 2, 1], [2, 3, 1], [3, 5, 3], [6, 3, 1], [7, 5, 1], [8, 7, 6], [14, 5, 1], [15, 7, 1], [16, 9, 3]];
    TRACKS.victory = { bpm: 132, spb: 2, len: 40, loop: false, step: function (s, t, sd, I) {
      var d = I.bus;
      if (s < 16 && s % 2 === 0) timp(d, t, mf(48), 0.16, 0.4);
      each(MEL_VI, s, function (e) { brass(d, t, pf(60, SC_VN, e[1]), sd * e[2], 0.06); });
      if (s === 16) {
        var cc = [60, 64, 67, 72];
        for (var i = 0; i < cc.length; i++) { brass(d, t, mf(cc[i]), sd * 14, 0.05); strings(d, t, mf(cc[i] + 12), sd * 16, 0.03, 1); }
        timp(d, t, mf(48), 0.25, 1.4); crash(d, t, 0.06, 1.8);
      }
      if (s >= 18 && s % 3 === 0) bell(d, t, pf(84, SC_VN, (s * 7) % 7 - 2), sd * 3, 0.03);
    } };

    // ---- CHAMPION: lễ đăng quang hoành tráng
    var MEL_CH = [[0, 5, 4], [4, 7, 2], [6, 8, 2], [8, 9, 6], [14, 8, 2], [16, 7, 4], [20, 5, 2], [22, 7, 2], [24, 8, 8],
      [32, 5, 3], [35, 7, 1], [36, 9, 4], [40, 10, 4], [44, 9, 2], [46, 8, 2], [48, 9, 4], [52, 12, 4], [56, 10, 4], [60, 12, 4]];
    var CH_CH = [[48, 55, 60, 64], [45, 52, 57, 60], [43, 50, 55, 59], [48, 55, 60, 67]];
    TRACKS.champion = { bpm: 108, spb: 2, len: 64, loop: true, step: function (s, t, sd, I) {
      var d = I.bus, bar = Math.floor(s / 16) % 4, k = s % 16, ch = CH_CH[bar];
      if (k === 0) {
        for (var i = 0; i < ch.length; i++) strings(d, t, mf(ch[i] + 12), sd * 16, 0.035, 1);
        for (i = 0; i < ch.length; i++) brass(d, t, mf(ch[i]), sd * 4, 0.03);
        tone({ t: t, f: mf(ch[0] - 12), type: 'sine', dur: sd * 16, vol: 0.12, a: 0.02, sus: 0.8, dest: d });
        if (bar === 0) crash(d, t, 0.06, 2);
        if (bar === 2) crash(d, t, 0.04, 1.2);
      }
      if (s >= 56 && s % 1 === 0) timp(d, t, mf(48), 0.06 + (s - 56) * 0.02, 0.3);   // trống dồn
      else if (k % 4 === 0) timp(d, t, mf(48), 0.18, 0.7);
      if (k % 4 === 2) hat(d, t, 0.03);
      each(MEL_CH, s, function (e) { var f = pf(60, SC_VN, e[1]); brass(d, t, f, sd * e[2] * 0.95, 0.065); sao(d, t, f * 2, sd * e[2], 0.04, 1); });
      if (s >= 32 && k % 2 === 1) bell(d, t, pf(84, SC_VN, (k * 3 + bar) % 6 - 1), sd * 2, 0.025);
    } };
  })();

  // ------------------------------------------------------- Bộ lập lịch nhạc
  function stepDur(I) {
    var def = I.def, tm = (I.name === 'explore' || I.name === 'night') ? tempoOf() : 1;
    var bpm = (I.name === 'explore' && I.regionCfg && I.regionCfg.bpm) ? I.regionCfg.bpm : def.bpm;
    if (I.name.indexOf('battle') === 0) tm *= 1 + heat * .035;
    return 60 / (bpm * tm) / def.spb;
  }

  // V10 — lớp nhạc bổ sung: sắc vùng miền trong trận và cao trào Thủ lĩnh, Thần Thú, giải đấu.
  var heat = 0;
  function setIntensity(n) { heat = clamp(Math.round(+n || 0), 0, 2); return heat; }
  function layer10(I, s, t, sd) {
    var fight = I.name.indexOf('battle') === 0; if (!fight) return;
    var d = I.bus, beat = I.def.spb, cfg = I.regionCfg;
    if (cfg && s % (beat * 8) === beat * 6) {
      var sc = cfg.scale || SC_VN, rt = cfg.root || 60, k = Math.floor(s / beat / 8) % 3;
      [0, 2, 4].forEach(function (n, i) { voice10(cfg.leadA, d, t + i * sd * beat * .5, pf(rt + 12, sc, n + k), sd * beat, .05); });
    }
    if (!heat) return;
    if (s % beat === 0) taiko(d, t, .07 + heat * .035);
    if (s % (beat * 2) === beat) hat(d, t, .03 * heat);
    if (s % (beat * 4) === 0) strings(d, t, mf(62 + [0, 3, -2, 5][Math.floor(s / beat / 4) % 4]), sd * beat * 4, .016 * heat, 1);
    if (heat > 1 && s % (beat * 8) === beat * 7) for (var i = 0; i < 4; i++) taiko(d, t + i * sd * beat / 4, .08 + i * .03);
  }
  function voice10(kind, d, t, f, dur, vol) {
    if (kind === 'bau' || kind === 'dan') bau(d, t, f, dur, vol, 1);
    else if (kind === 'sao') sao(d, t, f, dur, vol, 1);
    else if (kind === 'saoMeo') saoMeo(d, t, f, dur, vol, 1);
    else if (kind === 'tinh') tinh(d, t, f, dur, vol, 1);
    else if (kind === 'trung') trung(d, t, f, dur, vol);
    else if (kind === 'gong') congChieng(d, t, f * .5, dur * 1.4, vol * 1.1);
    else tranh(d, t, f, dur, vol, 1);
  }

  function tick() {
    if (!ctx || !inst) return;
    try {
      var I = inst, lim = ctx.currentTime + LOOKAHEAD;
      if (I.next < ctx.currentTime - 0.3) I.next = ctx.currentTime + 0.05;   // tab bị treo: bỏ qua đoạn trễ
      while (I.next < lim && !I.finished) {
        var sd = stepDur(I);
        try { I.def.step(I.step % I.def.len, I.next, sd, I); layer10(I, I.step % I.def.len, I.next, sd); } catch (e) { /* nuốt lỗi */ }
        I.step++; I.next += sd;
        if (!I.def.loop && I.step >= I.def.len) I.finished = true;
      }
    } catch (e2) { /* */ }
  }

  function startTimer() {
    if (timer || typeof setInterval !== 'function') return;
    timer = setInterval(tick, TICK_MS);
    if (timer && timer.unref) timer.unref();
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }

  function fadeOutInst(I, secs) {
    if (!I || I.fading) return;
    I.fading = true;
    try {
      var now = ctx.currentTime;
      I.bus.gain.cancelScheduledValues(now);
      I.bus.gain.setValueAtTime(I.bus.gain.value, now);
      I.bus.gain.linearRampToValueAtTime(0.0001, now + secs);
    } catch (e) { /* */ }
    var h = setTimeout(function () {
      try { I.bus.disconnect(); } catch (e) { /* */ }
      var ix = fadingInsts.indexOf(I); if (ix >= 0) fadingInsts.splice(ix, 1);
    }, secs * 1000 + 1400);
    if (h && h.unref) h.unref();
    fadingInsts.push(I);
  }

  function effectiveTrack() {
    if (!wanted) return null;
    if (wanted === 'explore' && tod === 3) return 'night';
    return wanted;
  }

  function applyMusic() {
    if (!ctx || !unlocked) return;
    var eff = effectiveTrack();
    if (!eff || !TRACKS[eff]) {
      if (inst) { fadeOutInst(inst, XFADE); inst = null; }
      stopTimer();
      return;
    }
    var effReg = (eff === 'explore') ? (wantedRegion || detectCurrentRegion() || 'dong_bang_song_hong') : null;
    if (inst && inst.name === eff && (!effReg || inst.regionId === effReg)) return;
    try {
      var now = ctx.currentTime;
      if (inst) fadeOutInst(inst, XFADE);
      var bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(1, now + (inst ? XFADE : 0.25));
      bus.connect(musicBus);
      inst = {
        name: eff,
        def: TRACKS[eff],
        regionId: effReg,
        regionCfg: effReg || eff === 'battle_local' || eff === 'battle_wild' ? resolveRegionProfile(effReg || detectCurrentRegion() || 'dong_bang_song_hong') : null,
        bus: bus,
        step: 0,
        next: now + 0.08,
        finished: false,
        fading: false
      };
      startTimer();
      tick();
    } catch (e) { /* */ }
  }

  function playMusic(track, opts) {
    try {
      if (typeof track !== 'string' || !TRACKS[track]) return false;
      var reg = (track === 'explore') ? ((opts && opts.regionId) || detectCurrentRegion() || 'dong_bang_song_hong') : null;
      if (wanted === track && (!reg || wantedRegion === reg) && (inst || !unlocked)) return true;   // cùng bài & vùng: bỏ qua
      wanted = track;
      wantedRegion = reg;
      if (!unlocked) { addListeners(); return true; }   // nhớ bài, tự phát khi unlock
      applyMusic();
      return true;
    } catch (e) { return false; }
  }
  function stopMusic() {
    try {
      wanted = null; wantedRegion = null;
      if (inst && ctx) { fadeOutInst(inst, 0.5); inst = null; }
      stopTimer();
    } catch (e) { /* */ }
  }
  function getCurrentTrack() { return wanted; }

  function setTimeOfDay(n) {
    n = clamp(Math.round(+n || 0), 0, 3);
    tod = n;
    try { applyMusic(); } catch (e) { /* */ }
    return tod;
  }

  // ------------------------------------------------------------- Âm lượng/mute
  function applyGain() {
    if (!ctx || !master) return;
    try {
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(muted ? 0 : volume, now, 0.03);
    } catch (e) { /* */ }
  }
  function updateButton() {
    if (!btn) return;
    try {
      btn.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
      btn.setAttribute('aria-label', muted ? 'Bật âm thanh' : 'Tắt âm thanh');
      btn.setAttribute('title', muted ? 'Bật âm thanh' : 'Tắt âm thanh');
      btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    } catch (e) { /* */ }
  }
  function setMuted(b) {
    muted = !!b;
    try { if (root.localStorage) root.localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* */ }
    if (muted && root.PKVN_VOICE && typeof root.PKVN_VOICE.stop === 'function') {
      try { root.PKVN_VOICE.stop(); } catch (eV) { /* */ }
    }
    applyGain();
    updateButton();
    return muted;
  }
  function setDucking(active) {
    ducked = !!active;
    if (!ctx || !musicBus) return ducked;
    try {
      var now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setTargetAtTime(ducked ? 0.24 : 0.7, now, ducked ? 0.08 : 0.22);
    } catch (e) { /* */ }
    return ducked;
  }
  function toggleMute() { setMuted(!muted); return muted; }
  function isMuted() { return muted; }
  function setVolume(v) {
    v = +v; if (isNaN(v)) return volume;
    volume = clamp(v, 0, 1);
    applyGain();
    return volume;
  }
  function getVolume() { return volume; }

  function createMuteButton() {
    try {
      var doc = root.document;
      if (!doc || !doc.createElement) return null;
      if (btn) return btn;
      var existing = doc.getElementById && doc.getElementById('pkvn-audio-toggle');
      btn = existing || doc.createElement('button');
      btn.id = 'pkvn-audio-toggle';
      btn.type = 'button';
      btn.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9999;width:36px;height:36px;border-radius:50%;' +
        'border:2px solid rgba(255,255,255,0.7);background:rgba(20,24,40,0.75);color:#fff;font-size:18px;line-height:1;' +
        'cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.4);';
      btn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        unlock();
        toggleMute();
      });
      updateButton();
      return btn;
    } catch (e) { return null; }
  }
  function attachButton() {
    try {
      if (root.PKVN_AUDIO_NO_BUTTON === true) return;
      var b = createMuteButton();
      if (b && !b.parentNode && root.document.body) root.document.body.appendChild(b);
    } catch (e) { /* */ }
  }

  // ------------------------------------------------------------------- SFX
  var SFX = {};
  function arp(t, notes, gap, o) {
    o = o || {};
    for (var i = 0; i < notes.length; i++) {
      var f = mf(notes[i]);
      tone({ t: t + i * gap, f: f, type: o.type || 'triangle', dur: o.dur || 0.2, vol: o.vol || 0.14, a: 0.004, lp: f * 4 });
      tone({ t: t + i * gap, f: f * 2, type: 'sine', dur: (o.dur || 0.2) * 0.6, vol: (o.vol || 0.14) * 0.3, a: 0.003 });
    }
  }
  function fanfareBrass(t, notes, gap, dur, vol) {
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      if (n.length) { for (var j = 0; j < n.length; j++) brass(sfxBus, t + i * gap, mf(n[j]), dur[i] || gap, vol); }
      else brass(sfxBus, t + i * gap, mf(n), dur[i] || gap, vol);
    }
  }

  SFX.click = function (t) {
    tone({ t: t, f: 1900, f2: 1100, glideT: 0.03, type: 'square', dur: 0.04, vol: 0.08, lp: 5000 });
    noise({ t: t, dur: 0.015, vol: 0.05, f: 6000, ft: 'highpass' });
  };
  SFX.confirm = function (t) {
    tone({ t: t, f: 660, type: 'triangle', dur: 0.09, vol: 0.15, lp: 3000 });
    tone({ t: t + 0.07, f: 990, type: 'triangle', dur: 0.16, vol: 0.15, lp: 4000 });
    tone({ t: t + 0.07, f: 1980, type: 'sine', dur: 0.1, vol: 0.04 });
  };
  SFX.cancel = function (t) {
    tone({ t: t, f: 520, type: 'triangle', dur: 0.08, vol: 0.13, lp: 2500 });
    tone({ t: t + 0.07, f: 390, type: 'triangle', dur: 0.14, vol: 0.13, lp: 2000 });
  };
  SFX.step = function (t, o) {
    var surf = (o && o.surface) || 'stone', r = 0.85 + Math.random() * 0.3;
    if (surf === 'water') { noise({ t: t, dur: 0.12, vol: 0.07, f: 900 * r, f2: 1800, q: 4 }); tone({ t: t, f: 500 * r, f2: 900 * r, glideT: 0.08, dur: 0.09, vol: 0.03 }); }
    else if (surf === 'grass') noise({ t: t, dur: 0.07, vol: 0.05, f: 2400 * r, q: 0.8 });
    else if (surf === 'leaf') { noise({ t: t, dur: 0.06, vol: 0.05, f: 3300 * r, q: 0.7 }); noise({ t: t + 0.035, dur: 0.04, vol: 0.035, f: 4700 * r, q: 1.4 }); }
    else if (surf === 'mud') { noise({ t: t, dur: 0.1, vol: 0.06, f: 520 * r, f2: 260, q: 1.6 }); tone({ t: t + 0.03, f: 210 * r, f2: 120, glideT: 0.05, dur: 0.06, vol: 0.025 }); }
    else if (surf === 'sand') { noise({ t: t, dur: 0.08, vol: 0.045, f: 1600 * r, f2: 1100 * r, q: 0.6 }); }
    else { noise({ t: t, dur: 0.05, vol: 0.07, f: 320 * r, q: 1.2 }); tone({ t: t, f: 90 * r, f2: 60, glideT: 0.04, dur: 0.05, vol: 0.05 }); }
  };
  SFX.bump = function (t) {
    tone({ t: t, f: 140, f2: 65, glideT: 0.1, type: 'sine', dur: 0.14, vol: 0.2 });
    noise({ t: t, dur: 0.06, vol: 0.08, f: 250, ft: 'lowpass' });
  };
  SFX.encounter = function (t) {
    var ns = [64, 67, 71, 76];
    for (var i = 0; i < ns.length; i++) tone({ t: t + i * 0.07, f: mf(ns[i]), type: 'sawtooth', dur: 0.1, vol: 0.1, lp: 2500, q: 2 });
    tone({ t: t + 0.3, f: mf(76), type: 'sawtooth', dur: 0.4, vol: 0.12, sus: 0.8, lp: 3000, vib: [9, 20] });
    noise({ t: t, dur: 0.45, vol: 0.1, f: 300, f2: 3500, q: 1.2, a: 0.1 });
    tone({ t: t, f: 90, f2: 50, glideT: 0.3, dur: 0.45, vol: 0.18 });
  };
  SFX.heal = function (t) {
    var ns = [72, 76, 79, 84, 88, 91];
    for (var i = 0; i < ns.length; i++) bell(sfxBus, t + i * 0.1, mf(ns[i]), 0.55, 0.1);
    pad(sfxBus, t, mf(60), 0.9, 0.06);
  };
  SFX.levelup = function (t) {
    arp(t, [60, 64, 67, 72, 76, 79], 0.075, { type: 'square', dur: 0.14, vol: 0.09 });
    var ch = [72, 76, 79, 84];
    for (var i = 0; i < ch.length; i++) tone({ t: t + 0.5, f: mf(ch[i]), type: 'triangle', dur: 0.6, vol: 0.1, sus: 0.8, lp: 4000 });
    bell(sfxBus, t + 0.5, mf(96), 0.8, 0.05);
  };
  SFX.quest_complete = function (t) {
    fanfareBrass(t, [67, 72, 76, [72, 76, 79, 84]], 0.13, [0.12, 0.12, 0.12, 0.9], 0.07);
    bell(sfxBus, t + 0.4, mf(88), 1, 0.05); bell(sfxBus, t + 0.55, mf(91), 1, 0.04);
    timp(sfxBus, t + 0.39, mf(48), 0.18, 0.8);
  };
  SFX.quest_accept = function (t) {
    tranh(sfxBus, t, mf(62), 0.5, 0.15, 1); tranh(sfxBus, t + 0.12, mf(69), 0.6, 0.15, 1);
    tranh(sfxBus, t + 0.24, mf(74), 0.7, 0.13, 1);
    tone({ t: t + 0.24, f: mf(38), type: 'sine', dur: 0.9, vol: 0.12, a: 0.01 });
  };
  SFX.pokeball_throw = function (t) {
    noise({ t: t, dur: 0.28, vol: 0.12, f: 400, f2: 2800, q: 1.5, a: 0.05 });
    tone({ t: t, f: 300, f2: 950, glideT: 0.22, type: 'sine', dur: 0.26, vol: 0.07 });
  };
  SFX.hover = function (t) { tone({ t: t, f: 1500, type: 'sine', dur: 0.03, vol: 0.018 }); };
  SFX.guard = function (t) {
    tone({ t: t, f: 330, f2: 220, glideT: 0.18, type: 'triangle', dur: 0.3, vol: 0.13 });
    tone({ t: t + 0.02, f: 990, type: 'sine', dur: 0.36, vol: 0.045 });
    noise({ t: t, dur: 0.12, vol: 0.05, f: 900, q: 2 });
  };
  SFX.burst = function (t) {
    tone({ t: t, f: 110, f2: 520, glideT: 0.3, type: 'sawtooth', dur: 0.34, vol: 0.1, lp: 2400 });
    noise({ t: t, dur: 0.34, vol: 0.09, f: 700, f2: 4200, q: 1 });
    tone({ t: t + 0.27, f: 70, f2: 38, glideT: 0.2, type: 'sine', dur: 0.32, vol: 0.24 });
  };
  SFX.combo = function (t) {
    tone({ t: t, f: 660, type: 'triangle', dur: 0.12, vol: 0.09 });
    tone({ t: t + 0.07, f: 990, type: 'triangle', dur: 0.2, vol: 0.09 });
  };
  SFX.stagger = function (t) {
    tone({ t: t, f: 520, f2: 180, glideT: 0.4, type: 'triangle', dur: 0.45, vol: 0.12 });
    tone({ t: t + 0.12, f: 1180, f2: 980, glideT: 0.3, type: 'sine', dur: 0.4, vol: 0.04 });
  };
  SFX.trail_ok = function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone({ t: t + i * 0.055, f: f, type: 'triangle', dur: 0.2, vol: 0.075 }); }); };
  SFX.trail_bad = function (t) {
    tone({ t: t, f: 262, f2: 196, glideT: 0.2, type: 'triangle', dur: 0.3, vol: 0.12 });
    tone({ t: t + 0.12, f: 185, f2: 131, glideT: 0.25, type: 'triangle', dur: 0.36, vol: 0.12 });
  };
  SFX.pokeball_shake = function (t, o) {
    var beat = (o && o.beat) || 0;
    tone({ t: t + 0.3, f: 62, f2: 44, glideT: 0.09, type: 'sine', dur: 0.14, vol: 0.12 + beat * 0.05 });
    tone({ t: t + 0.46, f: 58, f2: 40, glideT: 0.09, type: 'sine', dur: 0.14, vol: 0.09 + beat * 0.05 });
    tone({ t: t, f: 190, f2: 130, glideT: 0.16, type: 'sine', dur: 0.2, vol: 0.18 });
    noise({ t: t, dur: 0.06, vol: 0.1, f: 1300, q: 3 });
    tone({ t: t + 0.04, f: 520, type: 'square', dur: 0.04, vol: 0.04, lp: 1800 });
  };
  SFX.pokeball_click = function (t) {
    tone({ t: t, f: 2400, type: 'square', dur: 0.03, vol: 0.09, lp: 6000 });
    tone({ t: t + 0.01, f: 1200, type: 'sine', dur: 0.1, vol: 0.12 });
    noise({ t: t, dur: 0.03, vol: 0.06, f: 5000, ft: 'highpass' });
  };
  SFX.pokeball_catch = function (t) {
    SFX.pokeball_click(t);
    var ns = [72, 76, 79, 84, 88];
    for (var i = 0; i < ns.length; i++) tone({ t: t + 0.25 + i * 0.09, f: mf(ns[i]), type: 'triangle', dur: i === ns.length - 1 ? 0.7 : 0.14, vol: 0.12, lp: 4500 });
    bell(sfxBus, t + 0.7, mf(96), 0.8, 0.05);
  };
  SFX.pokeball_fail = function (t) {
    noise({ t: t, dur: 0.15, vol: 0.18, f: 1200, f2: 600, q: 1 });
    tone({ t: t, f: 600, f2: 150, glideT: 0.35, type: 'triangle', dur: 0.4, vol: 0.14 });
    noise({ t: t + 0.08, dur: 0.3, vol: 0.07, f: 3500, f2: 500, q: 1.5 });
  };
  SFX.evolve = function (t) {
    tone({ t: t, f: 300, f2: 2400, glideT: 2, type: 'sine', dur: 2.1, vol: 0.1, a: 0.3, sus: 0.9, vib: [8, 25] });
    tone({ t: t, f: 450, f2: 3600, glideT: 2, type: 'triangle', dur: 2.1, vol: 0.04, a: 0.3, sus: 0.9 });
    noise({ t: t, dur: 2.0, vol: 0.05, f: 800, f2: 6000, q: 3, a: 1.5 });
    for (var i = 0; i < 9; i++) bell(sfxBus, t + 0.2 + i * 0.2, mf(84 + [0, 4, 7, 9, 12][i % 5]), 0.4, 0.04);
    var ch = [60, 64, 67, 72, 76];
    for (i = 0; i < ch.length; i++) { brass(sfxBus, t + 2.1, mf(ch[i]), 0.9, 0.045); }
    bell(sfxBus, t + 2.1, mf(96), 1.2, 0.06); crash(sfxBus, t + 2.1, 0.04, 1);
  };
  SFX.faint = function (t) {
    tone({ t: t, f: 520, f2: 70, glideT: 0.9, type: 'triangle', dur: 1, vol: 0.18, vib: [6, 30], lp: 2000, lpTo: 200 });
    tone({ t: t, f: 260, f2: 35, glideT: 0.9, type: 'sine', dur: 1, vol: 0.15 });
    noise({ t: t + 0.7, dur: 0.25, vol: 0.06, f: 200, ft: 'lowpass' });
  };
  SFX.victory = function (t) {
    fanfareBrass(t, [60, 60, 60, 64, 67, [67, 72, 76]], 0.11, [0.09, 0.09, 0.09, 0.15, 0.15, 0.8], 0.07);
    timp(sfxBus, t, mf(48), 0.16, 0.5); timp(sfxBus, t + 0.55, mf(48), 0.2, 0.9);
    bell(sfxBus, t + 0.66, mf(91), 0.9, 0.04);
  };
  SFX.hit = function (t) {
    noise({ t: t, dur: 0.1, vol: 0.2, f: 900, f2: 400, q: 0.8 });
    tone({ t: t, f: 210, f2: 60, glideT: 0.1, type: 'sine', dur: 0.14, vol: 0.22 });
  };
  SFX.crit = function (t) {
    SFX.hit(t);
    noise({ t: t, dur: 0.08, vol: 0.14, f: 5500, ft: 'highpass' });
    tone({ t: t, f: 1760, type: 'square', dur: 0.2, vol: 0.06, lp: 5000 });
    tone({ t: t + 0.05, f: 2349, type: 'sine', dur: 0.4, vol: 0.06 });
  };
  SFX.super_effective = function (t) {
    SFX.hit(t);
    tone({ t: t, f: 300, f2: 1100, glideT: 0.18, type: 'sawtooth', dur: 0.22, vol: 0.08, lp: 3000 });
    tone({ t: t + 0.02, f: 120, f2: 35, glideT: 0.4, type: 'sine', dur: 0.5, vol: 0.25 });
    noise({ t: t, dur: 0.1, vol: 0.12, f: 2800, q: 1 });
  };
  SFX.not_effective = function (t) {
    noise({ t: t, dur: 0.1, vol: 0.08, f: 350, ft: 'lowpass' });
    tone({ t: t, f: 240, f2: 130, glideT: 0.18, type: 'triangle', dur: 0.22, vol: 0.12, lp: 800 });
  };
  SFX.buy = function (t) {
    tone({ t: t, f: 1319, type: 'square', dur: 0.06, vol: 0.07, lp: 5000 });
    tone({ t: t + 0.06, f: 1976, type: 'square', dur: 0.3, vol: 0.07, lp: 6000 });
    tone({ t: t + 0.06, f: 3951, type: 'sine', dur: 0.2, vol: 0.03 });
  };
  SFX.error = function (t) {
    tone({ t: t, f: 160, type: 'square', dur: 0.11, vol: 0.1, lp: 900 });
    tone({ t: t + 0.14, f: 140, type: 'square', dur: 0.16, vol: 0.1, lp: 800 });
  };
  SFX.tournament_register = function (t) {
    tone({ t: t, f: 85, f2: 50, glideT: 0.15, dur: 0.3, vol: 0.25 });
    noise({ t: t, dur: 0.08, vol: 0.12, f: 300, ft: 'lowpass' });
    fanfareBrass(t + 0.2, [62, 66, 69, [62, 69, 74]], 0.13, [0.12, 0.12, 0.12, 0.8], 0.06);
    tone({ t: t + 0.55, f: 110, type: 'sine', dur: 1.8, vol: 0.12, a: 0.005 });
    tone({ t: t + 0.55, f: 110 * 2.76, type: 'sine', dur: 1.2, vol: 0.04 });
    tone({ t: t + 0.55, f: 110 * 5.4, type: 'sine', dur: 0.8, vol: 0.02 });
  };
  SFX.fanfare_world = function (t) {
    for (var i = 0; i < 16; i++) timp(sfxBus, t + i * 0.06, mf(48), 0.05 + i * 0.01, 0.2);
    var prog = [[60, 67, 72, 76], [57, 64, 69, 72], [55, 62, 67, 71], [60, 67, 72, 79]];
    for (var p = 0; p < prog.length; p++) {
      for (var j = 0; j < prog[p].length; j++) {
        brass(sfxBus, t + 0.9 + p * 0.55, mf(prog[p][j]), p === 3 ? 1.6 : 0.5, 0.05);
        strings(sfxBus, t + 0.9 + p * 0.55, mf(prog[p][j] + 12), p === 3 ? 1.8 : 0.55, 0.025, 1);
      }
    }
    timp(sfxBus, t + 2.5, mf(36), 0.3, 1.5); crash(sfxBus, t + 2.5, 0.07, 2);
    for (i = 0; i < 6; i++) bell(sfxBus, t + 2.6 + i * 0.1, mf(84 + [0, 4, 7, 12, 16, 19][i]), 1, 0.04);
  };

  var SFX_NAMES = [];
  for (var sk in SFX) if (Object.prototype.hasOwnProperty.call(SFX, sk)) SFX_NAMES.push(sk);

  function playSfx(name, opts) {
    try {
      var fn = SFX[name];
      if (!fn) return false;
      return voiced(opts, function (t) { fn(t, opts || {}); });
    } catch (e) { return false; }
  }

  // ----------------------------------------------------- Tiếng kêu Pokémon
  function cryStyle(style, t, f0, f1, dur, vol, K) {
    var br = K.br, d = K.dest;
    switch (style) {
      case 'electric':
        tone({ t: t, f: f0, f2: f1, type: 'sawtooth', dur: dur, vol: vol * 0.7, a: 0.004, lp: f0 * 5 * br, q: 2, trem: [38, 0.7], dest: d });
        tone({ t: t, f: f0 * 2, f2: f1 * 2.1, type: 'square', dur: dur * 0.6, vol: vol * 0.2, a: 0.003, lp: 6000, dest: d }); break;
      case 'water':
        tone({ t: t, f: f0, f2: f1 * 1.4, type: 'sine', dur: dur, vol: vol, a: 0.01, vib: [14, 30], dest: d });
        tone({ t: t + dur * 0.2, f: f0 * 1.5, f2: f0 * 2.4, glideT: dur * 0.4, type: 'sine', dur: dur * 0.5, vol: vol * 0.35, dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.12, f: 2000, f2: 3200, q: 3, dest: d }); break;
      case 'fire':
        tone({ t: t, f: f0 * 0.7, f2: f1 * 0.6, type: 'sawtooth', dur: dur, vol: vol * 0.6, a: 0.03, lp: 900 * br, q: 1.5, dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.7, a: 0.03, f: 700, f2: 300, q: 0.8, dest: d }); break;
      case 'ghost':
        tone({ t: t, f: f0, f2: f1, type: 'sine', dur: dur, vol: vol * 0.8, a: 0.05, vib: [7, 90, 0.05], dest: d });
        tone({ t: t, f: f0 * 1.01, f2: f1 * 1.01, type: 'sine', dur: dur, vol: vol * 0.6, a: 0.07, vib: [6.3, 110, 0.1], dest: d });
        tone({ t: t, f: f0 * 0.5, type: 'triangle', dur: dur, vol: vol * 0.25, a: 0.08, dest: d }); break;
      case 'dragon':
        tone({ t: t, f: f0 * 0.5, f2: f1 * 0.45, type: 'sawtooth', dur: dur * 1.1, vol: vol * 0.8, a: 0.02, trem: [28, 0.8], lp: f0 * 3, q: 1.5, dest: d });
        tone({ t: t, f: f0 * 0.25, type: 'sine', dur: dur, vol: vol * 0.5, a: 0.03, dest: d }); break;
      case 'fairy':
        tone({ t: t, f: f0 * 1.6, type: 'sine', dur: dur * 0.9, vol: vol * 0.8, a: 0.002, dest: d });
        tone({ t: t, f: f0 * 3.2, type: 'sine', dur: dur * 0.6, vol: vol * 0.3, a: 0.002, dest: d });
        tone({ t: t, f: f0 * 1.6 * 3.01, type: 'sine', dur: dur * 0.4, vol: vol * 0.2, a: 0.002, dest: d }); break;
      case 'steel':
        tone({ t: t, f: f0, f2: f1, type: 'square', dur: dur, vol: vol * 0.5, a: 0.003, fm: [1.414, f0 * 1.6], lp: f0 * 6, dest: d });
        noise({ t: t, dur: 0.04, vol: vol * 0.15, f: 6000, ft: 'highpass', dest: d }); break;
      case 'grass':
        tone({ t: t, f: f0, f2: f1, type: 'triangle', dur: dur, vol: vol, a: 0.02, vib: [6, 40], dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.25, f: f0 * 3, q: 4, dest: d }); break;
      case 'ice':
        tone({ t: t, f: f0 * 1.4, type: 'sine', dur: dur, vol: vol * 0.7, a: 0.002, dest: d });
        tone({ t: t, f: f0 * 1.4 * 2.76, type: 'sine', dur: dur * 0.6, vol: vol * 0.25, a: 0.002, dest: d });
        tone({ t: t, f: f0 * 1.4 * 5.4, type: 'sine', dur: dur * 0.3, vol: vol * 0.1, a: 0.002, dest: d }); break;
      case 'fighting':
        tone({ t: t, f: f0 * 0.8, f2: f1 * 0.6, type: 'square', dur: dur * 0.7, vol: vol * 0.55, a: 0.003, lp: 1500 * br, dest: d });
        noise({ t: t, dur: dur * 0.4, vol: vol * 0.3, f: 1000, q: 1, dest: d }); break;
      case 'poison':
        tone({ t: t, f: f0, f2: f1, type: 'sawtooth', dur: dur, vol: vol * 0.6, a: 0.02, vib: [13, 120], lp: f0 * 3, dest: d }); break;
      case 'ground':
        tone({ t: t, f: f0 * 0.5, f2: f1 * 0.4, type: 'square', dur: dur, vol: vol * 0.6, a: 0.02, lp: 600, dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.7, f: 200, ft: 'lowpass', dest: d }); break;
      case 'flying':
        tone({ t: t, f: f0 * 1.3, f2: f1 * 1.6, type: 'triangle', dur: dur, vol: vol * 0.8, a: 0.01, vib: [20, 60], dest: d });
        tone({ t: t + dur * 0.3, f: f0 * 1.9, f2: f1 * 2.4, type: 'sine', dur: dur * 0.5, vol: vol * 0.3, vib: [24, 50], dest: d }); break;
      case 'psychic':
        tone({ t: t, f: f0, f2: f1, type: 'sine', dur: dur, vol: vol * 0.7, a: 0.05, fm: [1.5, f0 * 2], dest: d });
        tone({ t: t, f: f0 * 2.01, type: 'sine', dur: dur, vol: vol * 0.25, a: 0.06, vib: [5, 60], dest: d }); break;
      case 'bug':
        tone({ t: t, f: f0 * 1.2, f2: f1 * 1.2, type: 'sawtooth', dur: dur, vol: vol * 0.55, a: 0.01, trem: [55, 0.9], lp: f0 * 4, dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.15, f: 4000, q: 2, trem: [55, 0.9], dest: d }); break;
      case 'rock':
        tone({ t: t, f: f0 * 0.6, f2: f1 * 0.5, type: 'square', dur: dur, vol: vol * 0.55, a: 0.01, lp: 800, dest: d });
        noise({ t: t, dur: dur, vol: vol * 0.5, f: 400, q: 1, trem: [30, 1], dest: d }); break;
      case 'dark':
        tone({ t: t, f: f0 * 0.6, f2: f1 * 0.35, type: 'sawtooth', dur: dur * 1.1, vol: vol * 0.6, a: 0.03, lp: f0 * 1.8 * br, q: 1.2, dest: d }); break;
      default: // normal
        tone({ t: t, f: f0, f2: f1, type: 'triangle', dur: dur, vol: vol, a: 0.008, dest: d });
        tone({ t: t, f: f0 * 0.5, f2: f1 * 0.5, type: 'square', dur: dur, vol: vol * 0.3, a: 0.01, lp: 1200, dest: d });
    }
  }

  function lookupSpecies(sp) {
    var id = 0, mon = null;
    if (sp && typeof sp === 'object') {
      mon = sp; id = +sp.id || 0;
      if (id && (!sp.stats || !sp.types) && root.PKVN_POKEMON_BY_ID && root.PKVN_POKEMON_BY_ID[id]) {
        var base = root.PKVN_POKEMON_BY_ID[id];
        mon = { id: id, stats: sp.stats || base.stats, types: sp.types || base.types, heightDm: sp.heightDm || base.heightDm, weightHg: sp.weightHg || base.weightHg };
      }
    } else {
      id = Math.floor(+sp) || 0;
      mon = (root.PKVN_POKEMON_BY_ID && root.PKVN_POKEMON_BY_ID[id]) || { id: id };
    }
    return { id: id, mon: mon || {} };
  }

  function playCry(sp, opts) {
    try {
      var L = lookupSpecies(sp), id = L.id, m = L.mon;
      var stats = (m.stats && m.stats.length >= 6) ? m.stats : [60, 60, 60, 60, 60, 60];
      var types = (m.types && m.types.length) ? m.types : ['normal'];
      var h = +m.heightDm || 10, w = +m.weightHg || 100;
      return voiced(opts, function (t) {
        var r = mulberry32(((id * 2654435761) ^ 0x9E3779B9) >>> 0);
        var sz = clamp(Math.log(h + 1) / Math.LN2 * 0.6 + Math.log(w + 10) / Math.LN2 * 0.25, 1, 8);
        var base = 1000 * Math.pow(2, -(sz - 2) * 0.45) * (0.88 + r() * 0.24);
        var spe = stats[5] / 255, atk = Math.max(stats[1], stats[3]) / 255;
        var n = sz > 5.5 ? 1 + Math.floor(r() * 2) : 1 + Math.floor(r() * 3);
        var syl = clamp(0.3 - spe * 0.1 + sz * 0.012, 0.14, 0.4) * (0.9 + r() * 0.3);
        var gap = 0.03 + r() * 0.05;
        var K = { br: 1 + atk * 1.5, dest: sfxBus };
        var vol = 0.3, style = types[0];
        var tt = t;
        for (var i = 0; i < n; i++) {
          var f0 = base * (0.8 + r() * 0.5) * (i % 2 ? 1.12 : 1);
          var f1 = f0 * (1 + (r() - 0.45) * 0.7);
          cryStyle(style, tt, f0, Math.max(60, f1), syl, vol * (i === 0 ? 1 : 0.85), K);
          tt += syl + gap;
        }
        if (types[1] && types[1] !== types[0]) {
          cryStyle(types[1], t + 0.02, base * 0.95, base * 1.05, Math.max(0.12, (tt - t) * 0.6), vol * 0.3, K);
        }
      });
    } catch (e) { return false; }
  }

  // ------------------------------------------------ Âm thanh chiêu thức 18 hệ
  var MV = {};
  MV.normal = function (t) {
    noise({ t: t, dur: 0.12, vol: 0.2, f: 900, f2: 450, q: 0.8 });
    tone({ t: t, f: 190, f2: 60, glideT: 0.12, dur: 0.16, vol: 0.22 });
  };
  MV.fire = function (t) {
    noise({ t: t, dur: 0.7, vol: 0.22, f: 3000, f2: 600, q: 1, a: 0.06 });
    noise({ t: t, dur: 0.7, vol: 0.12, f: 1500, q: 0.8, trem: [26, 0.9], a: 0.05 });
    tone({ t: t, f: 110, f2: 70, type: 'sawtooth', dur: 0.7, vol: 0.1, lp: 400, a: 0.05 });
  };
  MV.water = function (t) {
    noise({ t: t, dur: 0.75, vol: 0.2, f: 400, f2: 2200, q: 1.2, a: 0.25 });
    noise({ t: t + 0.3, dur: 0.4, vol: 0.12, f: 2200, f2: 900, q: 1 });
    for (var i = 0; i < 4; i++) tone({ t: t + 0.1 + i * 0.12, f: 500 + i * 120, f2: 1000 + i * 200, glideT: 0.08, dur: 0.1, vol: 0.06 });
  };
  MV.grass = function (t) {
    for (var i = 0; i < 4; i++) noise({ t: t + i * 0.09, dur: 0.1, vol: 0.12, f: 3800 - i * 400, f2: 2500, ft: 'bandpass', q: 1.5 });
    tone({ t: t, f: 800, f2: 500, glideT: 0.3, type: 'triangle', dur: 0.35, vol: 0.08, lp: 2500 });
    tone({ t: t + 0.15, f: 600, f2: 1000, glideT: 0.2, type: 'triangle', dur: 0.2, vol: 0.06 });
  };
  MV.electric = function (t) {
    for (var i = 0; i < 6; i++) {
      var tt = t + i * 0.07 + Math.random() * 0.02;
      tone({ t: tt, f: 2400 - Math.random() * 600, f2: 180, glideT: 0.05, type: 'sawtooth', dur: 0.06, vol: 0.1, lp: 6000 });
      noise({ t: tt, dur: 0.05, vol: 0.12, f: 5500, ft: 'highpass' });
    }
    tone({ t: t, f: 60, type: 'sawtooth', dur: 0.5, vol: 0.06, trem: [60, 1], lp: 300 });
  };
  MV.ice = function (t) {
    var ns = [96, 100, 103, 108];
    for (var i = 0; i < ns.length; i++) bell(sfxBus, t + i * 0.06, mf(ns[i]), 0.5, 0.07);
    noise({ t: t + 0.25, dur: 0.18, vol: 0.18, f: 7000, ft: 'highpass' });
    noise({ t: t + 0.25, dur: 0.12, vol: 0.1, f: 2500, q: 2 });
  };
  MV.fighting = function (t) {
    for (var i = 0; i < 3; i++) {
      noise({ t: t + i * 0.09, dur: 0.07, vol: 0.2, f: 800, q: 1 });
      tone({ t: t + i * 0.09, f: 180 - i * 15, f2: 55, glideT: 0.07, dur: 0.1, vol: 0.2 });
    }
  };
  MV.poison = function (t) {
    tone({ t: t, f: 300, f2: 180, glideT: 0.5, type: 'sawtooth', dur: 0.6, vol: 0.09, vib: [12, 120], lp: 800, a: 0.05 });
    for (var i = 0; i < 5; i++) tone({ t: t + 0.05 + i * 0.1, f: 200 + i * 60, f2: 500 + i * 80, glideT: 0.06, dur: 0.08, vol: 0.07 });
    noise({ t: t, dur: 0.5, vol: 0.08, f: 500, ft: 'lowpass', a: 0.1 });
  };
  MV.ground = function (t) {
    noise({ t: t, dur: 0.85, vol: 0.28, f: 160, ft: 'lowpass', trem: [14, 0.8], a: 0.08 });
    tone({ t: t, f: 55, f2: 40, type: 'sine', dur: 0.8, vol: 0.25, trem: [10, 0.8] });
    noise({ t: t + 0.3, dur: 0.4, vol: 0.1, f: 700, q: 0.7, trem: [25, 1] });
  };
  MV.flying = function (t) {
    noise({ t: t, dur: 0.3, vol: 0.15, f: 800, f2: 3200, q: 1.5, a: 0.1 });
    noise({ t: t + 0.25, dur: 0.3, vol: 0.12, f: 3200, f2: 900, q: 1.5, a: 0.05 });
    tone({ t: t + 0.1, f: 1500, f2: 2300, glideT: 0.12, type: 'triangle', dur: 0.15, vol: 0.06, vib: [22, 60] });
  };
  MV.psychic = function (t) {
    tone({ t: t, f: 700, type: 'sine', dur: 0.8, vol: 0.1, vib: [6, 250], a: 0.1, sus: 0.8 });
    tone({ t: t, f: 400, f2: 1600, glideT: 0.7, type: 'sine', dur: 0.8, vol: 0.07, fm: [1.5, 400], a: 0.1 });
    tone({ t: t + 0.25, f: 520, f2: 2000, glideT: 0.5, type: 'sine', dur: 0.5, vol: 0.05, vib: [9, 100] });
  };
  MV.bug = function (t) {
    for (var i = 0; i < 3; i++) {
      tone({ t: t + i * 0.14, f: 180 + i * 20, type: 'sawtooth', dur: 0.12, vol: 0.09, trem: [50, 0.9], lp: 1200 });
      noise({ t: t + i * 0.14, dur: 0.11, vol: 0.06, f: 4200, q: 2, trem: [50, 0.9] });
    }
  };
  MV.rock = function (t) {
    for (var i = 0; i < 3; i++) {
      noise({ t: t + i * 0.1, dur: 0.13, vol: 0.25, f: 500 - i * 80, q: 0.7 });
      tone({ t: t + i * 0.1, f: 100 - i * 10, f2: 45, glideT: 0.1, dur: 0.15, vol: 0.2 });
    }
    noise({ t: t + 0.3, dur: 0.3, vol: 0.1, f: 1800, q: 1, trem: [30, 1] });
  };
  MV.ghost = function (t) {
    tone({ t: t, f: 500, f2: 300, glideT: 0.8, type: 'sine', dur: 0.9, vol: 0.1, vib: [6, 160], a: 0.2, sus: 0.8 });
    tone({ t: t, f: 250, f2: 150, glideT: 0.8, type: 'triangle', dur: 0.9, vol: 0.07, vib: [4.5, 120], a: 0.25 });
    noise({ t: t, dur: 0.9, vol: 0.07, f: 600, f2: 2000, q: 5, a: 0.4 });
  };
  MV.dragon = function (t) {
    tone({ t: t, f: 120, f2: 210, glideT: 0.25, type: 'sawtooth', dur: 0.7, vol: 0.16, trem: [25, 0.8], lp: 900, a: 0.03, sus: 0.8 });
    tone({ t: t + 0.25, f: 210, f2: 80, glideT: 0.4, type: 'sawtooth', dur: 0.5, vol: 0.12, lp: 700 });
    noise({ t: t, dur: 0.7, vol: 0.12, f: 400, q: 0.8 });
    tone({ t: t, f: 70, f2: 35, type: 'sine', dur: 0.6, vol: 0.2 });
  };
  MV.dark = function (t) {
    noise({ t: t, dur: 0.45, vol: 0.2, f: 200, f2: 1600, q: 1.2, a: 0.35 });
    tone({ t: t + 0.35, f: 110, f2: 45, glideT: 0.4, type: 'sawtooth', dur: 0.5, vol: 0.13, lp: 500 });
  };
  MV.steel = function (t) {
    tone({ t: t, f: 800, type: 'square', dur: 0.55, vol: 0.09, fm: [1.414, 900], lp: 5000 });
    noise({ t: t, dur: 0.04, vol: 0.14, f: 6500, ft: 'highpass' });
    tone({ t: t + 0.12, f: 1100, type: 'square', dur: 0.45, vol: 0.07, fm: [1.414, 1100], lp: 6000 });
  };
  MV.fairy = function (t) {
    var ns = [84, 86, 88, 91, 93, 96, 98];
    for (var i = 0; i < ns.length; i++) bell(sfxBus, t + i * 0.055, mf(ns[i]), 0.35, 0.06);
    noise({ t: t, dur: 0.45, vol: 0.04, f: 8000, ft: 'highpass', a: 0.1 });
  };

  var MOVE_TYPES = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];

  function playMoveSfx(type, opts) {
    try {
      opts = opts || {};
      var fn = MV[type] || MV.normal;
      var e = (typeof opts.effectiveness === 'number') ? opts.effectiveness : 1;
      var o2 = { volume: (opts.volume == null ? 1 : opts.volume) * (e === 0 ? 0.35 : (e < 1 ? 0.65 : 1)), pitch: opts.pitch };
      return voiced(o2, function (t) {
        fn(t);
        if (e >= 2) {
          var d = 0.12;
          tone({ t: t + d, f: 120, f2: 35, glideT: 0.4, dur: 0.5, vol: 0.25 });
          noise({ t: t + d, dur: 0.12, vol: 0.16, f: 2600, q: 1 });
          tone({ t: t + d, f: 300, f2: 1200, glideT: 0.18, type: 'sawtooth', dur: 0.22, vol: 0.07, lp: 3200 });
          if (e >= 4) {
            tone({ t: t + d + 0.14, f: 95, f2: 28, glideT: 0.5, dur: 0.6, vol: 0.28 });
            noise({ t: t + d + 0.14, dur: 0.15, vol: 0.18, f: 1800, q: 0.8 });
            bell(sfxBus, t + d + 0.2, mf(96), 0.8, 0.06);
          }
        } else if (e > 0 && e < 1) {
          tone({ t: t + 0.1, f: 230, f2: 120, glideT: 0.15, type: 'triangle', dur: 0.2, vol: 0.09, lp: 700 });
        } else if (e === 0) {
          tone({ t: t + 0.08, f: 300, f2: 120, glideT: 0.25, type: 'triangle', dur: 0.3, vol: 0.12, lp: 600 });
          tone({ t: t + 0.3, f: 220, f2: 90, glideT: 0.3, type: 'triangle', dur: 0.35, vol: 0.12, lp: 500 });
        }
      });
    } catch (e2) { return false; }
  }

  // ------------------------------------------------------------- Xuất API
  var API = {
    version: '2.0.0',
    TRACKS: ['menu', 'explore', 'night', 'battle_local', 'battle_wild', 'battle_world', 'battle_apex', 'battle_syndicate', 'victory', 'champion'],
    SFX_NAMES: SFX_NAMES,
    MOVE_TYPES: MOVE_TYPES,
    unlock: unlock,
    setMuted: setMuted,
    toggleMute: toggleMute,
    isMuted: isMuted,
    setVolume: setVolume,
    getVolume: getVolume,
    setDucking: setDucking,
    setIntensity: setIntensity, playMusic: playMusic,
    stopMusic: stopMusic,
    getCurrentTrack: getCurrentTrack,
    setTimeOfDay: setTimeOfDay,
    playSfx: playSfx,
    playCry: playCry,
    playMoveSfx: playMoveSfx,
    createMuteButton: createMuteButton,
    isSupported: function () { return !!AC; },
    _debug: function () { var nv = 0; for (var i = 0; i < voiceEnds.length; i++) if (ctx && voiceEnds[i] > ctx.currentTime) nv++; return { voices: nv, unlocked: unlocked, track: inst && inst.name, wanted: wanted, tod: tod }; }
  };
  root.PKVN_AUDIO = API;

  // Tự lắng nghe cử chỉ đầu tiên + gắn nút
  try {
    if (AC && root.document) addListeners();
    if (root.document && root.document.addEventListener && root.PKVN_AUDIO_NO_BUTTON !== true) {
      if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', attachButton);
      else attachButton();
    }
  } catch (eInit) { /* */ }

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
