/* ==========================================================================
   PKVN_SCENE — Engine Đồ Họa Thế Giới 2.5D (Three.js HD-2D) cho Pokémon Việt Nam 2.5D
   Worker: world-25d
   --------------------------------------------------------------------------
   3 chế độ cảnh:
     "VIETNAM_MAP_25D"        Bản đồ chiến lược chữ S 64 tỉnh (kéo/pan/zoom/hover/click)
     "PROVINCE_OVERWORLD_25D" Phiêu lưu thực địa HD-2D từng tỉnh (WASD / click-to-move / D-Pad)
     "BATTLE_ARENA_25D"       Sàn đấu 2.5D + Sân vận động Vô Địch Thế Giới + hiệu ứng 18 hệ
   Tự động WebGL; nếu thiếu GPU / WebGL lỗi → fallback Canvas 2.5D (renderer phần mềm
   vẽ chính scene graph Three.js bằng thuật toán họa sĩ) — luôn ra hình, không crash.
   Ép renderer: ?renderer=canvas  hoặc  ?renderer=webgl
   ========================================================================== */
(function (global) {
  'use strict';
  var THREE = global.THREE, doc = global.document;
  function noop() {}
  if (!THREE || !doc) {
    global.PKVN_SCENE = {
      init: function () { if (global.console) console.error('[PKVN_SCENE] Thiếu THREE hoặc document'); return false; },
      setQuality: noop, setMode: noop, setTimeOfDay: noop, setWeather: noop, setQuestMarkers: noop, setTournamentProvinces: noop,
      moveInput: noop, interact: noop, resume: noop, getPlayerPos: function () { return { x: 0, z: 0 }; },
      setBattleSpecies: noop, playBattleEvent: function () { return Promise.resolve(); }, playBattleAnim: function () { return Promise.resolve(); },
      resize: noop, setPaused: noop, getRendererType: function () { return 'none'; }, focusProvince: noop,
      setFollower: noop, setMapHighlights: noop
    };
    return;
  }

  /* ------------------------------------------------------------------ */
  /* 1. TIỆN ÍCH TOÁN HỌC / MÀU / NHIỄU TẤT ĐỊNH                         */
  /* ------------------------------------------------------------------ */
  var PI = Math.PI, TAU = PI * 2;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function hashStr(s) { s = String(s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 16777619); } return h >>> 0; }
  function rng(seed) {
    var a = seed | 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function h2(ix, iz, s) {
    var h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967295;
  }
  function vnoise(x, z, s) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    var a = h2(ix, iz, s), b = h2(ix + 1, iz, s), c = h2(ix, iz + 1, s), d = h2(ix + 1, iz + 1, s);
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fz);
  }
  function fbm(x, z, s, oct) {
    var v = 0, a = 0.5, f = 1, sum = 0;
    for (var i = 0; i < (oct || 3); i++) { v += a * vnoise(x * f, z * f, s + i * 17); sum += a; a *= 0.5; f *= 2; }
    return v / sum;
  }
  var _cc = {};
  function rgb(h) {
    if (typeof h !== 'number') return h;
    var c = _cc[h]; if (!c) { c = _cc[h] = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; } return c;
  }
  function mixc(a, b, t) { a = rgb(a); b = rgb(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function shadec(c, f) { c = rgb(c); return [clamp(c[0] * f, 0, 1), clamp(c[1] * f, 0, 1), clamp(c[2] * f, 0, 1)]; }
  function toHexInt(c) { return ((clamp(Math.round(c[0] * 255), 0, 255) << 16) | (clamp(Math.round(c[1] * 255), 0, 255) << 8) | clamp(Math.round(c[2] * 255), 0, 255)); }
  function cssOf(h) { var s = (typeof h === 'number' ? h : toHexInt(h)).toString(16); while (s.length < 6) s = '0' + s; return '#' + s; }
  function easeOut(t) { return 1 - (1 - t) * (1 - t); }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length) % arr.length]; }

  /* ------------------------------------------------------------------ */
  /* 2. HÌNH KHỐI 1.025 LOÀI, HAI MẶT VÀ BIẾN THỂ MÀU                 */
  /* ------------------------------------------------------------------ */
  var ATLAS_FALLBACK = {
    cellSize: 128, cols: 20, rows: 18, perSheet: 360,
    sheets: ['assets/sprites/atlas_0.png', 'assets/sprites/atlas_1.png', 'assets/sprites/atlas_2.png'],
    backSheets: ['assets/sprites/atlas_back_0.png', 'assets/sprites/atlas_back_1.png', 'assets/sprites/atlas_back_2.png'],
    totalSpecies: 1025
  };
  function atlasMeta() { return global.PKVN_ATLAS_META || ATLAS_FALLBACK; }
  function speciesOf(id) {
    var m = global.PKVN_POKEMON_BY_ID;
    if (m && m[id]) return m[id];
    var arr = global.PKVN_POKEMON_1025;
    if (arr) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; }
    return null;
  }
  function speciesOfAny(v) { if (v && typeof v === 'object') return v.id ? (speciesOf(v.id) || v) : v; return speciesOf(v | 0); }
  var UNIT_QUAD = new THREE.PlaneGeometry(1, 1); UNIT_QUAD.userData = { shared: true };
  // Mỗi cá thể chỉ giữ ảnh, lưới và bóng của chính nó. Không đẩy cả sáu
  // bảng hình lên bộ nhớ đồ họa khi người chơi mới mở trò chơi.
  var TINT_MATS = [];
  function loadFormImage(src, done) {
    var image = new Image();
    image.onload = function () { done(image); };
    image.onerror = function () { done(null); };
    image.src = src;
  }
  function backupForm(id, back, done) {
    var meta = atlasMeta(), p = speciesOf(id), a = p && p.atlas;
    if (!a) return;
    var sheets = (back && meta.backSheets) || meta.sheets;
    loadFormImage(sheets[a[0]], function (img) {
      if (!img) {
        if (back) backupForm(id, false, done);
        return;
      }
      var w = img.naturalWidth / meta.cols, h = img.naturalHeight / meta.rows;
      var c = doc.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, a[1] * w, a[2] * h, w, h, 0, 0, w, h);
      done(c);
    });
  }

  // Giữ bảng màu biến thể trên toàn bộ hình lớn kể cả mặt sau.
  function shinyForm(img) {
    var c = doc.createElement('canvas'), w = c.width = img.width, hgt = c.height = img.height;
    var x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    try {
      var imd = x.getImageData(0, 0, w, hgt), d = imd.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 10) continue;
        var r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) * 0.5, df = mx - mn;
        var h = 0, s = 0;
        if (df > 0.0001) {
          s = l > 0.5 ? df / (2 - mx - mn) : df / (mx + mn);
          if (mx === r) h = (g - b) / df + (g < b ? 6 : 0);
          else if (mx === g) h = (b - r) / df + 2;
          else h = (r - g) / df + 4;
          h /= 6;
        }
        if (s > 0.08) {
          h = (h + 55 / 360) % 1;
          s = Math.min(1, s * 1.18 + 0.08);
          l = clamp(l * 1.07 + 0.02, 0, 0.96);
        } else if (l > 0.28) {
          h = 46 / 360; s = 0.24; l = Math.min(0.96, l * 1.04);
        }
        if (s === 0) {
          d[i] = d[i + 1] = d[i + 2] = Math.round(l * 255);
        } else {
          var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p2 = 2 * l - q;
          var hr = h + 1 / 3, hg = h, hb = h - 1 / 3;
          var chn = function (t2) {
            if (t2 < 0) t2 += 1; if (t2 > 1) t2 -= 1;
            if (t2 < 1 / 6) return p2 + (q - p2) * 6 * t2;
            if (t2 < 1 / 2) return q;
            if (t2 < 2 / 3) return p2 + (q - p2) * (2 / 3 - t2) * 6;
            return p2;
          };
          d[i] = Math.round(chn(hr) * 255); d[i + 1] = Math.round(chn(hg) * 255); d[i + 2] = Math.round(chn(hb) * 255);
        }
      }
      x.putImageData(imd, 0, 0);
    } catch (e) {
      x.clearRect(0, 0, w, hgt);
      x.filter = 'hue-rotate(55deg) saturate(1.35) brightness(1.06)';
      x.drawImage(img, 0, 0);
    }
    return c;
  }

  // Bản độ cao dùng chung hệ tọa độ với ảnh màu. Mép lưới nằm trên
  // mặt phẳng chân, khối bên trong hướng ra phía người xem.
  function sculptForm(img, arena) {
    var n = arena ? 96 : 32;
    if (S.quality === 'eco') n /= 2;
    var c = doc.createElement('canvas'); c.width = c.height = n;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, n, n);
    var data;
    try { data = ctx.getImageData(0, 0, n, n).data; }
    catch (e) { return null; }
    var geo = new THREE.PlaneGeometry(1, 1, n, n), pos = geo.attributes.position;
    geo.translate(0, 0.5, 0);
    // Trung bình các ô kề đỉnh để không lệch nửa ô. Làm dịu các đỉnh dốc
    // sát viền giúp bề mặt không bị gập khi chuyển góc máy.
    var row = new Float32Array(n * (n + 1));
    var x, y, a;
    for (y = 0; y < n; y++) {
      for (x = 2; x < n - 1; x++) {
        a = (y * n + x) * 4;
        row[y * (n + 1) + x] = (data[a-8] + 3*data[a-4] + 3*data[a] + data[a+4]) / (8 * 255);
      }
    }
    var step = n + 1;
    for (y = 2; y < n - 1; y++) {
      for (x = 2; x < n - 1; x++) {
        a = y * step + x;
        var z = (row[a-step*2] + 3*row[a-step] + 3*row[a] + row[a+step]) / 8;
        pos.setZ(a, z * .135);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }
  // Tô 2.5D theo từng điểm ảnh: dịch thị sai, pháp tuyến từ ảnh nổi, bóng tự đổ và ánh viền khớp hướng nắng.
  function lightForm(u, relief) {
    return function (sh) {
      Object.assign(sh.uniforms, u); sh.uniforms.relief10 = relief;
      sh.vertexShader = 'uniform vec4 poseA,poseB,poseD;varying vec3 tan10,bit10,nor10,eye10;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
        '#include <begin_vertex>',
        'float y10=clamp(uv.y,0.,1.),x10=uv.x-.5,chest10=smoothstep(.2,.5,y10)*(1.-smoothstep(.6,.95,y10));',
        'transformed.x*=1.+.012*sin(poseB.x*2.25)*chest10*poseB.z;',
        'transformed.y+=sin(poseB.x*(poseB.w==1.?5.2:2.4)-abs(x10)*3.)*smoothstep(.26,.5,abs(x10))*smoothstep(.25,.5,y10)*poseB.y*.045;',
        'transformed.x+=sin(poseB.x*1.13)*.007*smoothstep(.55,1.,y10)*poseB.z+(poseA.x+poseA.y*.5)*poseD.z*y10*y10*.62;',
        'transformed.x+=sin(poseB.x*21.+y10*5.)*poseA.w*.018*(1.-y10);',
        'transformed.y*=(1.-poseA.z)*(1.-.16*poseA.x*poseA.x);transformed.x*=1.+.42*poseA.z;',
        'tan10=normalize(mat3(modelViewMatrix)*vec3(1.,0.,0.));bit10=normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.));nor10=normalize(mat3(modelViewMatrix)*vec3(0.,0.,1.));',
        'eye10=-(modelViewMatrix*vec4(transformed,1.)).xyz;'
      ].join('\n'));
      sh.fragmentShader = 'uniform sampler2D relief10;uniform vec4 poseB,poseC,poseD;uniform vec3 rimColor,auraColor,sunView;varying vec3 tan10,bit10,nor10,eye10;\n' + MOTION10.NOISE + sh.fragmentShader
      .replace('#include <map_fragment>', [
        'vec3 E10=normalize(vec3(dot(eye10,tan10),dot(eye10,bit10),max(.35,dot(eye10,nor10))));',
        'float h0=texture2D(relief10,vUv).r;vec2 uv10=vUv+E10.xy/E10.z*(h0-.34)*.026;',
        'float cut10=1.;if(poseC.x>.001){cut10=np(vec3(vUv*13.,poseB.w))-(poseC.x*1.08-.04);if(cut10<0.)discard;}',
        'vec4 texelColor=mapTexelToLinear(texture2D(map,uv10));diffuseColor*=texelColor;'
      ].join('\n'))
      .replace('#include <envmap_fragment>', [
        'const float e10=1./128.;',
        'vec2 g10=vec2(texture2D(relief10,uv10+vec2(e10,0.)).r-texture2D(relief10,uv10-vec2(e10,0.)).r,texture2D(relief10,uv10+vec2(0.,e10)).r-texture2D(relief10,uv10-vec2(0.,e10)).r)*2.+',
        ' vec2(texture2D(relief10,uv10+vec2(e10*3.,0.)).r-texture2D(relief10,uv10-vec2(e10*3.,0.)).r,texture2D(relief10,uv10+vec2(0.,e10*3.)).r-texture2D(relief10,uv10-vec2(0.,e10*3.)).r);',
        'vec3 n10=normalize(vec3(-g10*1.7,1.));',
        'vec3 L10=normalize(vec3(dot(sunView,tan10),dot(sunView,bit10),max(.32,dot(sunView,nor10))));',
        'float lam=dot(n10,L10),hh=texture2D(relief10,uv10).r,occ=0.;',
        'if(poseD.w>.5)for(int i=1;i<=8;i++){float f=float(i)/8.;float q=texture2D(relief10,uv10+L10.xy*f*.15).r;occ=max(occ,(q-hh-f*.2*L10.z)*(1.-f*.55));}',
        'float shade10=1.-smoothstep(.015,.17,occ)*.34;',
        'float ndv10=clamp(dot(n10,E10),0.,1.),spec10=pow(max(0.,dot(n10,normalize(L10+E10))),26.);',
        'outgoingLight*=mix(vec3(.8,.83,.94),vec3(1.12,1.09,1.02),smoothstep(-.05,.95,lam))*shade10;',
        'outgoingLight+=rimColor*(spec10*.13+pow(1.-ndv10,2.4)*(.14+.5*smoothstep(-.1,.7,dot(normalize(n10.xy+1e-4),L10.xy)))*.62);',
        // Viền alpha phía nắng cho dáng tách khỏi nền.
        'float side10=texture2D(map,uv10+L10.xy*.022).a;outgoingLight+=rimColor*(1.-side10)*.36;',
        'float wave10=.6+.4*sin(vUv.y*15.-poseB.x*13.);outgoingLight+=auraColor*poseC.y*((1.-side10)*1.3+pow(1.-ndv10,1.6)*1.1)*wave10;',
        'float gl10=pow(max(0.,np(vec3(vUv*23.,poseB.x*.35))),13.);outgoingLight+=poseC.w*vec3(1.,.86,.5)*gl10*4.;',
        'outgoingLight=mix(outgoingLight,vec3(1.35,1.3,1.18),poseC.z*.68);',
        'if(poseC.x>.001)outgoingLight+=auraColor*(1.-smoothstep(0.,.13,cut10))*3.2;'
      ].join('\n'));
    };
  }
  var FLAT10 = null;
  function flatRelief() {
    if (FLAT10) return FLAT10;
    FLAT10 = new THREE.DataTexture(new Uint8Array([90,90,90,255]), 1, 1, THREE.RGBAFormat); FLAT10.needsUpdate = true; return FLAT10;
  }
  function bindForm(spr, id, back, shiny) {
    var variant = (back ? 'b/' : 'f/') + id + '.png';
    var mat = spr.material, arena = !!S.bs, dead = false, fallbackStarted = false;
    var tint = TODS[S.tod].tint;
    mat.color.setRGB(tint[0], tint[1], tint[2]);
    mat.visible = false;
    var motion = spr.userData.motion = MOTION10.create(id, (speciesOf(id) || {}).types, shiny), relief = { value: flatRelief() };
    motion.u.poseD.value.set(1, .5, back ? 1 : -1, arena && S.quality !== 'eco' && S.quality !== 'auto' ? 1 : 0);
    mat.onBeforeCompile = lightForm(motion.u, relief);
    mat.customProgramCacheKey = function () { return 'form10'; };
    TINT_MATS.push(mat);
    function setImage(img) {
      var tex = new THREE.Texture(shiny ? shinyForm(img) : img);
      var mips = S.renderer.type === 'webgl' && S.renderer.capabilities.isWebGL2;
      tex.encoding=S.quality==="eco"?THREE.LinearEncoding:THREE.sRGBEncoding;tex.magFilter = THREE.LinearFilter;
      tex.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      tex.generateMipmaps = mips;
      tex.needsUpdate = true;
      if (mat.map) mat.map.dispose();
      mat.map = tex; mat.visible = true;
      if (S.renderer.type === 'webgl') {
        if (!spr.customDepthMaterial) {
          spr.customDepthMaterial = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking, alphaTest: .46, side: THREE.DoubleSide
          });
        }
        spr.customDepthMaterial.map = tex;
        spr.castShadow = true;
      }
    }
    function fallback() {
      if (dead || mat.map || fallbackStarted) return;
      fallbackStarted = true;
      backupForm(id, back, function (img) { if (!dead && !mat.map) setImage(img); });
    }
    var timer = setTimeout(fallback, 150);
    loadFormImage('assets/forms/' + variant, function (img) {
      clearTimeout(timer);
      if (!dead) {
        if (img) setImage(img);
        else fallback();
      }
    });
    if (S.renderer.type === 'webgl') {
      loadFormImage('assets/relief/' + variant, function (img) {
        if (!dead && img && S.renderer.type === 'webgl') {
          var geo = sculptForm(img, arena);
          if (geo) spr.geometry = geo;
          var rt = new THREE.Texture(img); rt.minFilter = rt.magFilter = THREE.LinearFilter; rt.generateMipmaps = false; rt.needsUpdate = true;
          relief.value = rt;
        }
      });
    }
    // Các yêu cầu ảnh có thể hoàn tất sau khi đổi đội hoặc chuyển vùng.
    // Bỏ qua chúng để không gắn nhầm loài và không tạo lại tài nguyên đã nhả.
    spr.userData.releaseForm = function () {
      dead = true; clearTimeout(timer);
      var index = TINT_MATS.indexOf(mat);
      if (index !== -1) TINT_MATS.splice(index, 1);
      if (mat.map) mat.map.dispose();
      if (relief.value !== FLAT10) relief.value.dispose();
      if (spr.customDepthMaterial) spr.customDepthMaterial.dispose();
      spr.userData.releaseForm = null;
    };
  }

  /* ------------------------------------------------------------------ */
  /* 3. TEXTURE CANVAS: glow / bóng / sao / nhãn / nhân vật             */
  /* ------------------------------------------------------------------ */
  var texCache = {};
  function canvasTex(key, w, h, draw, linear) {
    var t = texCache[key]; if (t) return t;
    var c = doc.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    t = new THREE.CanvasTexture(c);
    t.minFilter = linear === false ? THREE.NearestFilter : THREE.LinearFilter; t.magFilter = linear === false ? THREE.NearestFilter : THREE.LinearFilter; t.generateMipmaps = false;
    t.userData = { shared: true };
    texCache[key] = t; return t;
  }
  function glowTex() {
    return canvasTex('glow', 64, 64, function (x, w, h) {
      var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.65)'); g.addColorStop(0.6, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  function discTex() {
    return canvasTex('disc', 32, 32, function (x, w, h) {
      x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 1, 0, TAU); x.fill();
    });
  }
  function shadowTex() {
    return canvasTex('shadow', 64, 64, function (x, w, h) {
      var g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  function starTex() {
    return canvasTex('star', 64, 64, function (x, w, h) {
      var g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff'; x.beginPath();
      for (var i = 0; i < 10; i++) { var r = i % 2 ? 7 : 22, a = -PI / 2 + i * PI / 5; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
      x.closePath(); x.fill();
    });
  }
  function heartTex() {
    return canvasTex('heart', 64, 64, function (x, w, h) {
      var g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(255,130,170,0.85)'); g.addColorStop(1, 'rgba(255,130,170,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#ff6b9d'; x.beginPath();
      x.moveTo(32, 48); x.bezierCurveTo(10, 34, 12, 16, 24, 16); x.bezierCurveTo(30, 16, 32, 22, 32, 22);
      x.bezierCurveTo(32, 22, 34, 16, 40, 16); x.bezierCurveTo(52, 16, 54, 34, 32, 48);
      x.closePath(); x.fill();
    });
  }
  function terrainTileTex(biome, pal) {
    var key = 'tile_' + biome;
    var t = texCache[key]; if (t) return t;
    t = canvasTex(key, 256, 256, function (x, w, h) {
      var r = rng(hashStr('tile|' + biome));
      x.fillStyle = '#f4f3ef'; x.fillRect(0, 0, w, h);
      var i, px, py, sz;
      // Nền gợn vân mịn hòa sắc với vertexColors
      for (i = 0; i < 420; i++) {
        px = r() * w; py = r() * h; sz = 4 + r() * 14;
        x.fillStyle = r() < 0.5 ? 'rgba(218,224,205,0.22)' : 'rgba(255,255,250,0.22)';
        x.beginPath(); x.arc(px, py, sz, 0, TAU); x.fill();
      }
      if (biome === 'coastal_sand_island') {
        for (i = 0; i < 900; i++) {
          px = r() * w; py = r() * h;
          x.fillStyle = r() < 0.55 ? 'rgba(210,192,146,0.32)' : 'rgba(255,252,235,0.35)';
          x.fillRect(px, py, 2 + (r() * 2) | 0, 2);
        }
      } else if (biome === 'metropolis_port' || biome === 'imperial_citadel') {
        x.strokeStyle = 'rgba(180,175,165,0.22)'; x.lineWidth = 1;
        for (i = 0; i < 256; i += 32) {
          x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke();
          x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke();
        }
        for (i = 0; i < 360; i++) { x.fillStyle = 'rgba(165,165,160,0.25)'; x.fillRect(r() * w, r() * h, 2, 2); }
      } else {
        // Lá cỏ nhỏ + sỏi đá cuội
        for (i = 0; i < 520; i++) {
          px = r() * w; py = r() * h;
          x.strokeStyle = r() < 0.6 ? 'rgba(160,198,132,0.34)' : 'rgba(188,215,155,0.35)';
          x.lineWidth = 1.4;
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 4, py - 4 - r() * 4); x.stroke();
        }
        for (i = 0; i < 140; i++) {
          px = r() * w; py = r() * h;
          x.fillStyle = 'rgba(170,164,148,0.3)';
          x.beginPath(); x.ellipse(px, py, 2 + r() * 3, 1.5 + r() * 2, r() * PI, 0, TAU); x.fill();
        }
      }
    });
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function waterTileTex(biome) {
    var key = 'wtile_' + biome;
    var t = texCache[key]; if (t) return t;
    t = canvasTex(key, 256, 256, function (x, w, h) {
      var r = rng(hashStr('wtile|' + biome));
      x.fillStyle = '#effcff'; x.fillRect(0, 0, w, h);
      var i, px, py;
      for (i = 0; i < 110; i++) {
        px = r() * w; py = r() * h;
        x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(170,228,242,0.35)';
        x.lineWidth = 1.5 + r() * 1.5;
        x.beginPath();
        x.moveTo(px - 10, py); x.quadraticCurveTo(px, py - 4, px + 10, py);
        x.stroke();
      }
      for (i = 0; i < 80; i++) {
        x.fillStyle = 'rgba(255,255,255,0.4)';
        x.beginPath(); x.arc(r() * w, r() * h, 1.5 + r() * 2.5, 0, TAU); x.fill();
      }
    });
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function arenaFloorTex(biome, isSanctum, pal) {
    var key = 'arena_' + biome + (isSanctum ? '_sanctum' : '');
    var t = texCache[key]; if (t) return t;
    var ARENA_STYLES = {
      ancient_capital:         { bg1: '#dfd0a8', bg2: '#b89f6d', rim: '#8f6b3a', gold: '#e5b93b', lotus: '#fff0b8', accent: '#b8252a' },
      ancient_pagoda_mountain: { bg1: '#b8b4a6', bg2: '#8d887a', rim: '#5e584e', gold: '#d4a634', lotus: '#f6df98', accent: '#8c3b28' },
      karst_bay:               { bg1: '#e6d8a6', bg2: '#7dc7bf', rim: '#267896', gold: '#f0cf58', lotus: '#fff7d6', accent: '#1e90a8' },
      terraced_highland:       { bg1: '#b7bf8a', bg2: '#7e9158', rim: '#5c4e38', gold: '#e2bd4a', lotus: '#f8e9a0', accent: '#c97828' },
      limestone_cave_forest:   { bg1: '#9ca89a', bg2: '#6b7e72', rim: '#425952', gold: '#94e6c8', lotus: '#d9fff0', accent: '#3cb896' },
      imperial_citadel:        { bg1: '#cbb896', bg2: '#9d7d56', rim: '#7b2226', gold: '#f2c63d', lotus: '#ffe998', accent: '#b81d24' },
      coastal_sand_island:     { bg1: '#f4e6b4', bg2: '#72d4d2', rim: '#2983b2', gold: '#ffda59', lotus: '#fff8db', accent: '#1ba3c6' },
      basalt_pine_plateau:     { bg1: '#6c686e', bg2: '#46434c', rim: '#8a4a2b', gold: '#ebaa38', lotus: '#ffd778', accent: '#c94c24' },
      metropolis_port:         { bg1: '#bcc6d0', bg2: '#7a8c9e', rim: '#335a80', gold: '#58d8ff', lotus: '#dff8ff', accent: '#2b78b8' },
      mekong_floating_wetland: { bg1: '#bfa068', bg2: '#8a6638', rim: '#5e4222', gold: '#f0c646', lotus: '#ffb5d0', accent: '#e0588c' }
    };
    var st = isSanctum
      ? { bg1: '#2e3354', bg2: '#1a203b', rim: '#4b5c94', gold: '#ffd85c', lotus: '#66f2ff', accent: '#7ce8ff' }
      : (ARENA_STYLES[biome] || ARENA_STYLES.ancient_capital);
    return canvasTex(key, 512, 512, function (x, w, h) {
      var cx = w / 2, cy = h / 2, R = 248, i;
      x.clearRect(0, 0, w, h);
      x.save();
      x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
      var g = x.createRadialGradient(cx, cy, 12, cx, cy, R);
      g.addColorStop(0, st.bg1); g.addColorStop(0.72, st.bg2); g.addColorStop(1, st.rim);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      // Vân đá / gỗ nhẹ
      var rr = rng(hashStr(key));
      for (i = 0; i < 360; i++) {
        x.fillStyle = rr() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        x.beginPath(); x.arc(rr() * w, rr() * h, 3 + rr() * 16, 0, TAU); x.fill();
      }
      // Các vòng tròn đồng tâm Trống Đồng Đông Sơn
      [234, 212, 178, 132, 82, 46].forEach(function (rad, idx) {
        x.strokeStyle = idx % 2 === 0 ? st.gold : st.accent;
        x.globalAlpha = idx === 0 ? 0.88 : 0.6;
        x.lineWidth = idx === 0 ? 5 : (idx === 2 ? 3 : 2);
        x.beginPath(); x.arc(cx, cy, rad, 0, TAU); x.stroke();
      });
      x.globalAlpha = 0.72;
      // Vành răng cưa / hoa văn hình học trống đồng
      for (i = 0; i < 48; i++) {
        var a = i / 48 * TAU;
        x.strokeStyle = st.gold; x.lineWidth = 2;
        x.beginPath();
        x.moveTo(cx + Math.cos(a) * 182, cy + Math.sin(a) * 182);
        x.lineTo(cx + Math.cos(a + 0.04) * 208, cy + Math.sin(a + 0.04) * 208);
        x.stroke();
      }
      x.globalAlpha=.77;x.lineWidth=1;x.fillStyle=st.gold;
      [218,229,139,169].forEach(function(rad){x.beginPath();x.arc(cx,cy,rad,0,TAU);x.stroke();});
      for(i=0;i<48;i++){x.beginPath();x.arc(cx+223.5*Math.cos(i*TAU/48),cy+223.5*Math.sin(i*TAU/48),2.4,0,TAU);x.fill();}
      // 12 Cánh Hoa Sen Vàng tỏa quanh tâm
      for (i = 0; i < 12; i++) {
        var ang = i / 12 * TAU;
        x.save(); x.translate(cx, cy); x.rotate(ang);
        x.fillStyle = i % 2 === 0 ? st.lotus : st.gold;
        x.globalAlpha = i % 2 === 0 ? 0.42 : 0.34;
        x.beginPath();
        x.moveTo(0, -48);
        x.quadraticCurveTo(22, -92, 0, -126);
        x.quadraticCurveTo(-22, -92, 0, -48);
        x.fill();
        x.strokeStyle = st.gold; x.globalAlpha = 0.75; x.lineWidth = 1.6; x.stroke();
        x.restore();
      }
      // Mặt Trời Đông Sơn 14 tia ở tâm
      x.globalAlpha = 0.85;
      x.fillStyle = st.gold;
      for (i = 0; i < 14; i++) {
        var ta = i / 14 * TAU;
        x.save(); x.translate(cx, cy); x.rotate(ta);
        x.beginPath(); x.moveTo(-5, -16); x.lineTo(0, -42); x.lineTo(5, -16); x.closePath(); x.fill();
        x.restore();
      }
      x.beginPath(); x.arc(cx, cy, 18, 0, TAU); x.fillStyle = st.gold; x.fill();
      x.beginPath(); x.arc(cx, cy, 10, 0, TAU); x.fillStyle = st.accent; x.fill();
      // Nếu là Bí Cảnh Thần Thú: vẽ thêm vòng cổ ngữ vàng-lam
      if (isSanctum) {
        x.globalAlpha = 0.92;
        for (i = 0; i < 24; i++) {
          var ra = i / 24 * TAU;
          x.save(); x.translate(cx + Math.cos(ra) * 155, cy + Math.sin(ra) * 155); x.rotate(ra + PI / 2);
          x.strokeStyle = i % 2 ? '#ffe47a' : '#70f0ff'; x.lineWidth = 2.4;
          x.beginPath(); x.moveTo(-6, -6); x.lineTo(6, -6); x.lineTo(0, 7); x.closePath(); x.stroke();
          x.restore();
        }
      }
      x.restore();
    });
  }
  function sanctumRuneGlowTex() {
    return canvasTex('sanctum_rune_glow', 512, 512, function (x, w, h) {
      var cx = w / 2, cy = h / 2;
      x.clearRect(0, 0, w, h);
      x.strokeStyle = 'rgba(110,240,255,0.65)'; x.lineWidth = 4;
      x.beginPath(); x.arc(cx, cy, 165, 0, TAU); x.stroke();
      x.strokeStyle = 'rgba(255,216,74,0.75)'; x.lineWidth = 3;
      x.beginPath(); x.arc(cx, cy, 224, 0, TAU); x.stroke();
      for (var i = 0; i < 16; i++) {
        var a = i / 16 * TAU;
        x.save(); x.translate(cx + Math.cos(a) * 195, cy + Math.sin(a) * 195); x.rotate(a);
        x.fillStyle = i % 2 ? 'rgba(255,222,90,0.85)' : 'rgba(100,245,255,0.85)';
        x.fillRect(-5, -5, 10, 10);
        x.restore();
      }
    });
  }
  function textTex(text, o) {
    o = o || {};
    var key = 'txt|' + text + '|' + (o.color || '') + '|' + (o.bg || '') + '|' + (o.size || '') + '|' + (o.border || '');
    var t = texCache[key]; if (t) return t;
    var size = o.size || 30, font = (o.bold === false ? '' : 'bold ') + size + 'px "Segoe UI",Roboto,Arial,sans-serif';
    var c = doc.createElement('canvas'), x = c.getContext('2d');
    x.font = font; var tw = Math.ceil(x.measureText(text).width), padX = o.pad === undefined ? 14 : o.pad, w = tw + padX * 2 + 4, h = Math.round(size * 1.6);
    c.width = w; c.height = h; x = c.getContext('2d'); x.font = font; x.textBaseline = 'middle'; x.textAlign = 'center';
    if (o.bg !== null) {
      x.fillStyle = o.bg || 'rgba(6,34,47,0.91)'; var r = h / 2;
      x.beginPath(); x.moveTo(r, 1); x.lineTo(w - r, 1); x.arc(w - r, h / 2, r - 1, -PI / 2, PI / 2); x.lineTo(r, h - 1); x.arc(r, h / 2, r - 1, PI / 2, PI * 1.5); x.closePath(); x.fill();
      x.lineWidth = 2; x.strokeStyle = o.border || 'rgba(157,232,212,0.92)'; x.stroke();
    }
    x.lineWidth = 4; x.strokeStyle = 'rgba(0,0,0,0.75)'; x.lineJoin = 'round';
    if (o.bg === null) x.strokeText(text, w / 2, h / 2 + 1);
    x.fillStyle = o.color || '#fff4d6'; x.fillText(text, w / 2, h / 2 + 1);
    t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.userData = { shared: true, aspect: w / h };
    texCache[key] = t; return t;
  }
  function makeLabel(text, o) {
    o = o || {};
    var tex = textTex(text, o), hgt = o.height || 0.55;
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });
    var m = new THREE.Mesh(UNIT_QUAD, mat); m.scale.set(hgt * tex.userData.aspect, hgt, 1);
    m.renderOrder = 999; m.userData.zBias = -60; m.userData.billboard = true; m.userData.label = true;
    return m;
  }
  // Nhân vật chibi vẽ bằng đường cong. Ba dáng bước chân dùng chung tỉ lệ đầu và điểm chạm đất.
  function trainerTex(seed, o) {
    o = o || {};
    var dir = o.dir || 'down', frame = o.frame | 0, r = rng(hashStr(String(seed)));
    var skin = pick(['#f2c9a0','#e8b58a','#f6d7b4','#d99f74'],r);
    var shirt = o.shirt || pick(['#c4262e','#2f7fd1','#2e9f6b','#e8a317','#8b4fc0','#e05d8c','#2fb8b0','#f2f0e6'],r);
    var pants = o.pants || (r() < .5 ? '#2a2a38' : '#f2f0e6');
    var kind = o.kind || pick(['non','khan','non','none'],r);
    var pack = !!o.pack, dress = !!o.dress, side = dir === 'side', back = dir === 'up';
    var key = ['trn7',kind,skin,shirt,pants,+pack,+dress,+!!o.animated,dir,frame].join('|');
    var size = pack ? 256 : 128;
    var tex = canvasTex(key, size, size, function (c) {
      c.scale(size / 100, size / 100);
      c.lineJoin = c.lineCap = 'round';
      var ink = '#232039', gold = '#ffbd33', cream = '#fff4bf';
      var stride = frame === 1 ? 1 : frame === 2 ? -1 : 0;
      function tint(hex, color, amount) {
        var n = parseInt(hex.slice(1), 16), m = parseInt(color.slice(1), 16);
        function ch(s) { return Math.round(((n>>s)&255)*(1-amount)+((m>>s)&255)*amount); }
        return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
      }
      function shade(base) { return tint(base, '#251738', .56); }
      function stops(g,a) {
        for (var i=0; i<a.length; i++) g.addColorStop(i/(a.length-1),a[i]);
        return g;
      }
      function lit(x,y,r,a) { return stops(c.createRadialGradient(x,y,0,x,y,r),a); }
      function grad(x,y,u,v,a) { return stops(c.createLinearGradient(x,y,u,v),a); }
      function volume(base,x,y,r) {
        return lit(x,y,r,[tint(base,'#fff6e0',.37),base,tint(base,'#332042',.43)]);
      }
      function paint(path,fill,outline,width) {
        if (fill) { c.fillStyle=fill; c.fill(path); }
        if (outline) { c.lineWidth=width||1.65; c.strokeStyle=outline; c.stroke(path); }
      }
      function shape(d,fill,edge,width) { paint(new Path2D(d),fill,edge,width); }
      function line(d,col,w) { shape(d,null,col,w); }
      function oval(x,y,w,h,col,edge,width) {
        var p=new Path2D(); p.ellipse(x,y,w,h,0,0,Math.PI*2); paint(p,col,edge,width);
      }
      function pill(x,y,w,h,r,col,edge,width) {
        var p = new Path2D();
        p.moveTo(x+r,y); p.arcTo(x+w,y,x+w,y+h,r); p.arcTo(x+w,y+h,x,y+h,r);
        p.arcTo(x,y+h,x,y,r); p.arcTo(x,y,x+w,y,r); p.closePath();
        paint(p,col,edge,width);
      }
      function star(x,y,r) {
        var p=new Path2D();
        for (var j=0; j<10; j++) {
          var a=j*Math.PI/5-Math.PI/2, b=j%2 ? .45*r : r;
          p.lineTo(x+Math.cos(a)*b,y+Math.sin(a)*b);
        }
        p.closePath(); paint(p,cream,'#b45525',.64);
      }
      // Mũi giày, gấu quần và một chân khuất sau khi đi nghiêng.
      function leg(f) {
        var lift = stride === f ? -4 : 0;
        c.save();
        c.translate(side ? 49 : 50+f*9,73);
        if (side) c.rotate(.51*stride*f);
        c.translate(0,side?0:lift);
        if (!side && f<0) c.scale(-1,1);
        var trouser = side && f < 0 ? shade(pants) : pants;
        pill(-6.6,-5,13.2,23,5,volume(trouser,0,10,10),ink);
        line('M-5 12 Q0 14 5 12',tint(trouser,'#fffef8',.39),1.8);
        c.translate(side?1:0,0);
        var sole=back?'M-6 17 Q-6 14 -1 14 Q6 13 7 17 L7 21 Q7 24 0 24 Q-6 24 -6 21Z':
          'M-6 16 Q-2 14 4 14 Q11 16 10 21 Q9 25 -5 23 Q-8 22 -6 16Z';
        shape(sole,grad(0,15,0,25,['#704333','#43263c','#261f39']),ink);
        line(back?'M-5 20 Q0 22 6 20':'M-5 20 Q4 22 9 20','#ffdda5',2.1);
        if (!back) line('M-1 17 L3 17','#f0a664',1.35);
        if (side && f < 0) shape(sole,'rgba(25,16,46,.28)');
        c.restore();
      }
      // Vung tay theo chân đối diện, bàn tay luôn lộ dưới viền tay áo.
      function arm(f) {
        c.save();
        c.translate(side?48:50+f*15,54);
        if (side) c.rotate(-stride*f*.66);
        else { c.scale(f,1); c.rotate(-.23-.13*stride*f); c.translate(0,Math.min(0,-stride*f*2)); }
        oval(0,19,5.2,5.9,volume(skin,-1,17,7),ink);
        pill(-5.6,-2.5,11.2,20,5,volume(shirt,-2,2,15),ink);
        pill(-5.4,12.5,10.8,4.6,2,grad(-6,0,6,0,[gold,cream,'#d47537']),shade(shirt),1);
        c.restore();
      }
      leg(-1); leg(1); arm(-1);
      if (!side) arm(1);
      if (side && pack) {
        pill(23,50,17,28,7,volume('#14a099',25,55,20),ink);
        line('M25 61 L36 61',gold,2);
        pill(23,64,10,10,3,'#225573',ink,1);
      }
      c.save();
      if (side) { c.translate(50,0); c.scale(.78,1); c.translate(-50,0); }
      if (dress) {
        shape('M35 64 Q34 75 27 86 Q43 90 50 85 Q56 90 73 86 Q66 75 65 64Z',volume(shirt,39,72,29),ink);
        line('M31 84 Q42 87 48 82 M53 82 Q60 87 69 84',gold,1.8);
      }
      shape('M40 48 Q29 49 32 63 L31 74 Q49 80 69 74 L68 62 Q71 49 60 48Z',volume(shirt,39,60,26),ink);
      shape('M33 55 Q39 66 68 59 L66 49 L35 48Z','rgba(67,20,41,.22)');
      if (!back) {
        if (pack) {
          line('M39 51 Q34 59 39 72 M61 51 Q66 59 61 72','#11344c',5.8);
          line('M38 53 Q34 59 38 66 M61 53 Q65 59 62 66','#33b2a3',2.4);
          line('M36 63 L39 63 M61 63 L64 63','#ffde7b',2.5);
        }
        shape('M37 51 Q51 58 63 51 Q58 57 48 62Z',grad(40,52,50,61,[cream,gold,'#ec7935']),'#9f472e',1.35);
        oval(50,64,1.5,1.4,cream);
      }
      line('M33 71 Q51 75 67 71',ink,5.4);
      if (!back && !side) pill(46,70,8,6,1.8,gold,ink,1);
      c.restore();
      if (back && pack) {
        pill(34,49,32,29,9,volume('#11958a',41,54,24),ink,2.1);
        pill(34,50,32,12,6,grad(36,50,39,63,['#7fe3c3','#31b3a2','#137574']),'#18374b');
        pill(38,64,24,11,4,volume('#265e74',44,64,14),'#19334e',1.5);
        line('M41 68 L59 68','#46b4b5',1.2);
        pill(47,58,6,7,1.8,gold,ink,1.3);
        oval(48.9,59.9,1.35,.75,cream);
      }
      if (side && pack) line('M29 53 Q40 48 47 53','#143649',4.2);
      if (side) arm(1);
      // Các bước dùng một lớp đầu chung, giữ màu và vị trí nét mặt đồng nhất.
      var body = c, headKey = key.slice(0,key.lastIndexOf('|')) + '|head', head = texCache[headKey];
      function drawHead() {
        body.save(); body.setTransform(1,0,0,1,0,0);
        body.drawImage(head,0,0); body.restore();
      }
      if (head) { drawHead(); return; }
      if (o.animated || frame) {
        head = texCache[headKey] = doc.createElement('canvas');
        head.width = size; head.height = Math.ceil(size*.62);
        c = head.getContext('2d');
        c.scale(size/100,size/100); c.lineJoin=c.lineCap='round';
      }
      // Tóc có viền phản quang, má và tròng mắt nhận ánh sáng từ góc trên trái.
      var hair=lit(40,14,36,['#75504b','#432835','#221b33','#18182e']);
      var longHair=dress || kind==='crown';
      if (longHair) {
        shape('M28 27 Q20 38 24 46 Q26 55 21 59 Q28 60 33 53 L36 57 L40 39 L63 39 L65 57 L68 53 Q72 59 79 58 C70 46 85 35 70 25Z',hair,ink);
      }
      oval(50,30,25,22,hair,ink);
      if (!back) {
        var cx=side?57:50;
        oval(cx,34,side?17.5:21.8,18.3,lit(cx-6,32,25,['#fff4d7',skin,tint(skin,'#a02a31',.51)]),'#452333',1.55);
        if (side) {
          shape('M27 30 Q26 45 36 49 L36 45 L41 48 L42 42 L46 43 Q44 33 53 25 L66 31 Q65 26 63 24 L73 30 Q73 13 52 11 Q32 12 27 30Z',hair);
          oval(42.5,38.5,4.8,5.2,volume(skin,41,37,6),'#763a40',1.4);
          line('M41 39 Q42 36 44 39','#b96f54',1);
        } else {
          oval(27,37,4,5,volume(skin,26,36,6),'#5f2a32',1.5);
          oval(73,37,4,5,volume(skin,72,36,6),'#5f2a32',1.5);
          shape('M25 33 Q28 5 51 9 Q73 11 75 31 L69 40 L66 30 Q58 28 55 22 Q54 27 57 30 Q52 30 46 24 Q39 31 33 30 L31 40Z',hair);
        }
        function eye(x,y) {
          oval(x,y+4.6,4.8,2.1,'rgba(235,93,75,.35)');
          oval(x,y,3.4,4.6,'#fffbea');
          oval(x,y,3.1,4.4,grad(x,y-2,x,y+4.5,['#181932','#372039','#bf692d']),'#2e1c29',.95);
          oval(x-.85,y-1.8,1.42,1.48,'#fff');
          oval(x+1,y+1.8,.69,.63,'#ffe4aa');
          c.save(); c.translate(x,y); line('M-3 -6.2 Q-.2 -8 2.4 -6.8','#503032',1.2); c.restore();
        }
        if (side) {
          eye(65,37.4);
          line('M65 45 Q68 47.4 70 44.2','#773137',1.48);
        } else {
          eye(40.7,37); eye(59.3,37);
          line('M46.5 44 Q50 47.9 53.5 44','#792533',1.55);
        }
      } else {
        shape('M27 33 Q26 46 36 51 L36 48 L46 53 L48 50 Q59 54 65 49 L64 52 Q73 46 73 33 Q48 34 27 33Z',hair);
        line('M32 33 Q36 43 44 43 M45 36 Q49 44 55 44','rgba(219,158,118,.15)',2.2);
      }
      if (kind==='non') {
        if (!back) {
          if (side) line('M44 28 Q47 44 61 51','#b52b35',1.85);
          else line('M30 28 Q29 48 49 52 Q70 47 70 28','#b32b37',1.55);
        }
        // Nón lá, quai lụa, vành đan và vải quấn nhận diện nhân vật chính.
        oval(50,23.3,44.4,5.7,grad(5,20,94,24,['#d58637','#5a3431','#783e2b','#e2a14e']),ink,1.6);
        if (!back) shape('M27 25 Q50 30 73 25 L71 33 Q51 31 29 33Z','rgba(71,25,34,.17)');
        var brim=back ? 33 : 26;
        var cone='M6 22 L47 2.8 Q50 1 53 2.8 L94 22 Q96 24 92 24.5 Q50 '+(brim*2-24.5)+' 8 24.5 Q4 24 6 22Z';
        shape(cone,grad(10,18,86,22,['#e6a746','#fff3b3','#ffcf60','#db8b35','#b95822']),ink,1.7);
        for(var n=1;n<10;n++) {
          var x=7+n*8.6, y=24.3+(brim-24.5)*(1-Math.pow((x-50)/43,2));
          line('M50 4 L'+x+' '+(y-1.2),'rgba(143,77,24,.27)',.86);
        }
        line('M11 21 Q50 '+(brim*2-27)+' 89 21','#fff1a6',1.8);
        line('M28 14 Q50 17 72 14','#b5662d',.97);
        if (pack) {
          shape('M21 15.3 L34.5 9 Q50 11.5 65.5 9 L79 15.3 Q50 20.8 21 15.3Z',
            grad(22,13,78,13,['#ba292d','#fa5141','#d22131','#951f35']),'#953534',1);
          star(50,13.5,4.65);
        }
      } else if (kind==='khan') {
        oval(30,11,6.4,6.4,volume('#3f3964',27,9,9),ink);
        shape('M25 23 C21 1 39 3 52 3 Q79 3 75 23 Q48 17 25 23Z',volume('#3f3964',35,6,35),ink);
        line('M26 19 Q51 14 74 19',gold,3.5);
        line('M30 12 Q52 6 70 11','#8780a3',1.3);
        if (!back) oval(side?65:50,17,3.5,3.5,cream,'#bd7622',1);
      } else if (kind==='cap') {
        shape('M24 24 Q23 4 50 4 Q75 4 76 24 Q50 18 24 24Z',volume('#d32336',39,9,33),ink);
        line('M48 5 Q32 11 35 21 M50 5 Q66 11 65 20','#972438',1.15);
        oval(50,4.1,3.8,1.9,'#9e1f2b',ink,1);
        if (back) {
          pill(39,16,22,6,3,'#221b34',ink,1);
          line('M39 21 L61 21','#fbad66',2.1);
        } else {
          shape(side?'M51 21 Q87 16 89 23 Q70 28 51 21Z':'M25 23 Q48 13 75 23 Q65 27 50 26 Q34 27 25 23Z',
            grad(30,17,60,26,['#ff6548','#c81c28','#7e192a']),ink,1.5);
          star(side?64:50,13,5.6);
        }
      } else if (kind==='crown') {
        shape('M29 6 L41 14 L50 2 L59 14 L71 6 L68 23 Q50 19 32 23Z',
          grad(29,2,72,8,['#e98f31','#ffe78c','#ffba2f','#d37820']),ink);
        line('M33 20 Q50 15 67 20','#963d37',1.8);
        oval(50,15,4,5,volume('#b53e8e',48,12,8),'#fff19b',1.4);
      } else {
        shape('M30 19 Q29 13 36 11 L31 7 Q40 5 48 10 Q56 4 64 8 L60 11 Q71 14 72 22 Q53 18 30 19Z',hair);
        line('M34 18 Q42 11 50 14 M55 12 Q62 13 65 17','#865042',2.3);
      }
      if (head) drawHead();
    }, true);
    // Tránh nhấp nháy viền khi nhân vật lùi xa trên bản đồ.
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }

  /* ------------------------------------------------------------------ */
  /* 4. BUILDER HÌNH KHỐI LOW-POLY (gộp 1 mesh, màu đỉnh)                */
  /* ------------------------------------------------------------------ */

  var MAT = {}, v9Wind = {value:0};
  function v9Rich(){return S.renderer && S.renderer.type==='webgl' && S.quality!=='eco';}
  // Một bộ bản đồ nổi và độ nhám dùng chung, không nhân bản theo số cảnh.
  function v9Surface(drum) {
    var key=drum?'drum9':'stone9';
    if(MAT[key])return MAT[key];
    var n=512,c=doc.createElement('canvas'); c.width=c.height=n;
    var ctx=c.getContext('2d'),r=rng(722),x,y,i,j,a,b,h=new Float32Array(n*n);
    if(drum){
      ctx.translate(256,256);ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.fillStyle='#fff';
      [234,212,178,132,82,46,218,229,139,169].forEach(function(rad,k){
        ctx.lineWidth=k===0?5:k>5?1:k===2?3:2;
        ctx.beginPath();ctx.arc(0,0,rad,0,TAU);ctx.stroke();
      });
      for(i=0;i<48;i++){
        ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(182,0);ctx.lineTo(208*Math.cos(.04),208*Math.sin(.04));ctx.stroke();
        ctx.beginPath();ctx.arc(223.5,0,2.4,0,TAU);ctx.fill();ctx.rotate(TAU/48);
      }
      for(i=0;i<12;i++){
        ctx.beginPath();ctx.moveTo(0,-48);ctx.quadraticCurveTo(22,-92,0,-126);ctx.quadraticCurveTo(-22,-92,0,-48);ctx.stroke();
        ctx.rotate(TAU/12);
      }
      var mask=ctx.getImageData(0,0,n,n).data;
    }
    var pack=ctx.createImageData(n,n),norm=ctx.createImageData(n,n);
    for(y=0;y<n;y++)for(x=0;x<n;x++){
      i=y*n+x; a=(x%256)/256; b=(y%256)/256;
      var zone=(x>=256?1:0)+(y>=256?2:0), metal=0,noise=r()-.5;
      if(drum){
        metal=mask[i*4+3]/255;
        h[i]=metal*.58+noise*.057+.012*Math.sin(x*.61+y*.5);
      }else{
        if(zone===0)h[i]=noise*.11+.026*Math.sin(31*a+Math.sin(55*b));
        if(zone===1)h[i]=noise*.056+.078*Math.sin(TAU*a*21+2*Math.cos(TAU*b)+Math.sin(12*b));
        if(zone===2)h[i]=noise*.04+.45*Math.cos(TAU*a*12)+.19*((b*7)%1);
        if(zone===3)h[i]=noise*.06+(((a*4+(Math.floor(b*8)%2)*.5)%1<.034||(b*8)%1<.075)?-.25:0);
      }
      j=i*4; pack.data[j]=255;pack.data[j+1]=222-128*metal+noise*26;
      pack.data[j+2]=12+156*metal;pack.data[j+3]=255;
    }
    for(y=0;y<n;y++)for(x=0;x<n;x++){
      i=y*n+x;j=i*4;
      var dx=h[y*n+(x+511)%512]-h[y*n+(x+1)%512],dy=h[((y+1)%512)*n+x]-h[((y+511)%512)*n+x],q=127/Math.sqrt(1+dx*dx+dy*dy);
      norm.data[j]=128+q*dx;norm.data[j+1]=128+q*dy;norm.data[j+2]=128+q;norm.data[j+3]=255;
    }
    function make(data,id){
      var t=canvasTex(key+id,n,n,function(x){x.putImageData(data,0,0);});
      t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;
      return t;
    }
    return MAT[key]={normalMap:make(norm,'n'),roughnessMap:make(pack,'r')};
  }
  function v9Stone(options,built){
    if(!v9Rich())return new THREE.MeshLambertMaterial(options);
    var m=new THREE.MeshStandardMaterial(Object.assign({roughness:.98,envMapIntensity:.38},v9Surface(false),options));
    m.normalScale.setScalar(.61);
    m.customProgramCacheKey=function(){return 'v10stone'+built;};
    m.onBeforeCompile=function(sh){
      sh.uniforms.wind9=v9Wind;
      if(built){
        sh.vertexShader='attribute vec2 surface9; varying float zone9,leaf10; varying vec3 at10; uniform float wind9;\n'+sh.vertexShader.replace('#include <begin_vertex>',[
          '#include <begin_vertex>','zone9=surface9.x;leaf10=surface9.y;at10=position;',
          'transformed.xz+=surface9.y*vec2(.058,.029)*sin(1.69*wind9+position.x*.83+position.z*.42+position.y*.31);'
        ].join('\n'));
        sh.fragmentShader='varying float zone9,leaf10;varying vec3 at10;\n'+MOTION10.NOISE+sh.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(leaf10>.02){vec3 q=at10*5.2;float e=.2;normal=normalize(normal+mat3(viewMatrix)*(vec3(np(q+vec3(e,0.,0.)),np(q+vec3(0.,e,0.)),np(q+vec3(0.,0.,e)))-np(q))*1.5);}');
      }
      sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>','diffuseColor.rgb=pow(max(diffuseColor.rgb,vec3(0.)),vec3(1.85));',
        built?'if(leaf10>.02)diffuseColor.rgb*=.62+.62*np(at10*4.1)*.6+.5*np(at10*11.)*.62;':'',
        'float kind9='+(built?'floor(zone9+.5)':'0.')+';',
        'vec2 detail9=(vec2(mod(kind9,2.),1.-floor(kind9*.5))+.012+.976*fract(vUv))*.5;'
      ].join('\n'));
      ['normal_fragment_maps','roughnessmap_fragment'].forEach(function(k){
        sh.fragmentShader=sh.fragmentShader.replace('#include <'+k+'>', THREE.ShaderChunk[k].replace(/\bvUv\b/g,'detail9'));
      });
    };
    return m;
  }
  function v9Deck(t){
    var o={map:t,transparent:true,alphaTest:.04,side:THREE.DoubleSide};
    if(!v9Rich())return new THREE.MeshLambertMaterial(o);o.transparent=false;
    t.encoding=THREE.sRGBEncoding;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=8;
    var detail=v9Surface(true);
    return new THREE.MeshStandardMaterial(Object.assign(o,detail,{metalnessMap:detail.roughnessMap,metalness:1,roughness:.96,envMapIntensity:.64,normalScale:new THREE.Vector2(.83,.83)}));
  }

  function lambertMat() { if(v9Rich())return MAT.v9a||(MAT.v9a=mk(v9Stone({vertexColors:true},true))); return MAT.l || (MAT.l = mk(new THREE.MeshLambertMaterial({ vertexColors: true }))); }
  function basicMat() { return MAT.b || (MAT.b = mk(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))); }
  function lambert2Mat() { if(v9Rich())return MAT.v9b||(MAT.v9b=mk(v9Stone({vertexColors:true,side:THREE.DoubleSide},true))); return MAT.l2 || (MAT.l2 = mk(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); }
  function mk(m) { m.userData = { shared: true }; return m; }

  function Builder() { this.pos = []; this.surface9=[]; this.col = []; this.nor = []; this.m = new THREE.Matrix4(); this.stack = []; this.tmp = new THREE.Matrix4(); }
  Builder.prototype.push = function () { this.stack.push(this.m.clone()); return this; };
  Builder.prototype.pop = function () { this.m = this.stack.pop(); return this; };
  Builder.prototype.at = function (x, y, z) { this.m.multiply(this.tmp.makeTranslation(x, y, z)); return this; };
  Builder.prototype.ry = function (a) { this.m.multiply(this.tmp.makeRotationY(a)); return this; };
  Builder.prototype.rx = function (a) { this.m.multiply(this.tmp.makeRotationX(a)); return this; };
  Builder.prototype.rz = function (a) { this.m.multiply(this.tmp.makeRotationZ(a)); return this; };
  Builder.prototype.sc = function (x, y, z) { this.m.multiply(this.tmp.makeScale(x, y === undefined ? x : y, z === undefined ? x : z)); return this; };
  Builder.prototype.v = function (x, y, z) {
    var e = this.m.elements;
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
  };
  Builder.prototype.tri = function (a, b, c, ca, cb, cc) {
    var A = this.v(a[0], a[1], a[2]), B = this.v(b[0], b[1], b[2]), C = this.v(c[0], c[1], c[2]);
    var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l;
    ca = rgb(ca); cb = cb ? rgb(cb) : ca; cc = cc ? rgb(cc) : ca;
    this.pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
    this.col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
    if(v9Rich()){
      var zone=this.roof9?2:this.wall9?(ca[0]>ca[1]*1.18?1:3):0;
      var w=this.leaf9;
      this.surface9.push(zone,w?clamp((A[1]-w.y)/w.s,0,1):0,zone,w?clamp((B[1]-w.y)/w.s,0,1):0,zone,w?clamp((C[1]-w.y)/w.s,0,1):0);
    }
    if(this.ln&&v9Rich()){ // Pháp tuyến mượt cho khối tròn.
      var e=this.m.elements;
      for(var q=0;q<3;q++){var o=this.ln[q],X=e[0]*o[0]+e[4]*o[1]+e[8]*o[2],Y=e[1]*o[0]+e[5]*o[1]+e[9]*o[2],Z=e[2]*o[0]+e[6]*o[1]+e[10]*o[2],L=Math.hypot(X,Y,Z)||1;this.nor.push(X/L,Y/L,Z/L);}
    }else this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    return this;
  };
  Builder.prototype.quad = function (a, b, c, d, ca, cb, cc, cd) {
    cb = cb || ca; cc = cc || ca; cd = cd || ca;
    var n=this.ln;
    this.tri(a, b, c, ca, cb, cc); if(n)this.ln=[n[0],n[2],n[3]]; this.tri(a, c, d, ca, cc, cd); this.ln=n; return this;
  };
  /* hộp: đáy y=0, đỉnh y=h; c = màu thân (dưới), c2 = màu mặt trên/đỉnh */
  Builder.prototype.box = function (w, h, d, c, c2) {
    this.wall9=true;
    c2 = c2 || shadec(c, 1.18); var x = w / 2, z = d / 2;
    var a = [-x, 0, -z], b = [x, 0, -z], cc = [x, 0, z], dd = [-x, 0, z], e = [-x, h, -z], f = [x, h, -z], g = [x, h, z], hh = [-x, h, z];
    this.quad(dd, cc, g, hh, c, c, c2, c2);   // +z
    this.quad(b, a, e, f, c, c, c2, c2);      // -z
    this.quad(cc, b, f, g, c, c, c2, c2);     // +x
    this.quad(a, dd, hh, e, c, c, c2, c2);    // -x
    this.quad(hh, g, f, e, c2);               // top
    this.quad(a, b, cc, dd, shadec(c, 0.6));  // bottom
    this.wall9=false;
    return this;
  };
  /* khối thon (frustum chữ nhật) */
  Builder.prototype.frus = function (w, d, tw, td, h, c, c2) {
    c2 = c2 || shadec(c, 1.2); var x = w / 2, z = d / 2, tx = tw / 2, tz = td / 2;
    var a = [-x, 0, -z], b = [x, 0, -z], cc = [x, 0, z], dd = [-x, 0, z], e = [-tx, h, -tz], f = [tx, h, -tz], g = [tx, h, tz], hh = [-tx, h, tz];
    this.quad(dd, cc, g, hh, c, c, c2, c2); this.quad(b, a, e, f, c, c, c2, c2);
    this.quad(cc, b, f, g, c, c, c2, c2); this.quad(a, dd, hh, e, c, c, c2, c2);
    if (tw > 0.001) this.quad(hh, g, f, e, c2);
    return this;
  };
  Builder.prototype.cyl = function (rb, rt, h, seg, c, c2, noCap) {
    this.wall9=true;
    seg = seg || 8; c2 = c2 || shadec(c, 1.18);
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * TAU, a1 = (i + 1) / seg * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      var b0 = [c0 * rb, 0, s0 * rb], b1 = [c1 * rb, 0, s1 * rb], t0 = [c0 * rt, h, s0 * rt], t1 = [c1 * rt, h, s1 * rt];
      var sl=(rb-rt)/h,n0=[c0,sl,s0],n1=[c1,sl,s1];if(seg>5)this.ln=rt<.002?[n1,n0,[(c0+c1)/2,sl,(s0+s1)/2]]:[n1,n0,n0,n1];
      if (rt < 0.002) this.tri(b1, b0, [0, h, 0], c, c, c2); else this.quad(b1, b0, t0, t1, c, c, c2, c2);
      this.ln=null;
      if (!noCap && rt > 0.001) this.tri([0, h, 0], t1, t0, c2);
    }
    this.wall9=false;
    return this;
  };
  Builder.prototype.cone = function (r, h, seg, c, c2) { return this.cyl(r, 0.0001, h, seg, c, c2, true); };
  Builder.prototype.sphere = function (r, ws, hs, c, c2) {
    ws = ws || 7; hs = hs || 5; c2 = c2 || shadec(c, 1.25);
    for (var j = 0; j < hs; j++) {
      var p0 = j / hs * PI, p1 = (j + 1) / hs * PI, y0 = Math.cos(p0) * r, y1 = Math.cos(p1) * r, r0 = Math.sin(p0) * r, r1 = Math.sin(p1) * r;
      var k0 = mixc(c, c2, 1 - j / hs), k1 = mixc(c, c2, 1 - (j + 1) / hs);
      for (var i = 0; i < ws; i++) {
        var a0 = i / ws * TAU, a1 = (i + 1) / ws * TAU;
        var A = [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], B = [Math.cos(a1) * r0, y0, Math.sin(a1) * r0], C = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], D = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1];
        this.ln=j===0?[A,C,D]:j===hs-1?[A,B,D]:[A,B,C,D];
        if (j === 0) this.tri(A, C, D, k0, k1, k1); else if (j === hs - 1) this.tri(A, B, D, k0, k0, k1); else this.quad(A, B, C, D, k0, k0, k1, k1);
        this.ln=null;
      }
    }
    return this;
  };
  /* Mái đao cong (đình chùa): rộng w, sâu d, cao h, đầu đao nhô lên "lift" */
  Builder.prototype.roof = function (w, d, h, lift, c, c2, ridge) {
    this.roof9=true;
    c2 = c2 || shadec(c, 1.25); var x = w / 2, z = d / 2, rl = (ridge === undefined ? 0.5 : ridge) * w / 2;
    var P = [[-x, lift, -z], [0, 0, -z * 1.02], [x, lift, -z], [x * 1.02, 0, 0], [x, lift, z], [0, 0, z * 1.02], [-x, lift, z], [-x * 1.02, 0, 0]];
    var T0 = [-rl, h, 0], T1 = [rl, h, 0], cd = shadec(c, 0.88), t = this;
    function f(a, b, cc, col) { t.tri(a, b, cc, col, col, col === c2 ? c2 : c2); }
    t.tri(P[1], P[0], T0, c, c, c2); t.tri(P[1], T0, T1, c, c2, c2); t.tri(P[2], P[1], T1, c, c, c2);        // mặt sau
    t.tri(P[6], P[5], T0, c, c, c2); t.tri(P[5], T1, T0, c, c2, c2); t.tri(P[5], P[4], T1, c, c, c2);        // mặt trước
    t.tri(P[3], P[2], T1, cd, cd, c2); t.tri(P[4], P[3], T1, cd, cd, c2);                                     // đầu hồi phải
    t.tri(P[0], P[7], T0, cd, cd, c2); t.tri(P[7], P[6], T0, cd, cd, c2);                                     // đầu hồi trái
    this.roof9=false;
    return this;
  };
  /* Pokéball (nửa đỏ nửa trắng + đai đen + nút) */
  Builder.prototype.ball = function (r) {
    var hs = 6, ws = 8, red = 0xe0302a, wh = 0xf4f4f4, i, j;
    for (j = 0; j < hs; j++) {
      var p0 = j / hs * PI, p1 = (j + 1) / hs * PI, y0 = Math.cos(p0) * r, y1 = Math.cos(p1) * r, r0 = Math.sin(p0) * r, r1 = Math.sin(p1) * r, col = j < 3 ? red : wh;
      if (j === 2 || j === 3) col = j === 2 ? 0xb82420 : 0xdcdcdc;
      for (i = 0; i < ws; i++) {
        var a0 = i / ws * TAU, a1 = (i + 1) / ws * TAU, A = [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], B = [Math.cos(a1) * r0, y0, Math.sin(a1) * r0], C = [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], D = [Math.cos(a0) * r1, y1, Math.sin(a0) * r1];
        if (j === 0) this.tri(A, C, D, col); else if (j === hs - 1) this.tri(A, B, D, col); else this.quad(A, B, C, D, col);
      }
    }
    this.push().at(0, -r * 0.07, 0).cyl(r * 1.015, r * 1.015, r * 0.14, ws, 0x1a1a1a, 0x1a1a1a, true).pop();
    this.push().at(0, 0, r * 0.96).rx(PI / 2).cyl(r * 0.24, r * 0.24, r * 0.12, 8, 0xffffff, 0xffffff).pop();
    return this;
  };
  /* mặt phẳng ngang (y = 0) */
  Builder.prototype.flat = function (w, d, c) { var x = w / 2, z = d / 2; return this.quad([-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], c); };
  /* dải phẳng nối 2 điểm */
  Builder.prototype.strip = function (x0, y0, z0, x1, y1, z1, w, c) {
    var dx = x1 - x0, dz = z1 - z0, l = Math.sqrt(dx * dx + dz * dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    return this.quad([x0 + nx, y0, z0 + nz], [x0 - nx, y0, z0 - nz], [x1 - nx, y1, z1 - nz], [x1 + nx, y1, z1 + nz], c);
  };
  Builder.prototype.geometry = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if(v9Rich()){
      var p=this.pos,n=this.nor,uv9=new Float32Array(p.length/3*2);
      for(var i=0,k=0;i<p.length;i+=3,k+=2){
        var a=Math.abs(n[i]),b=Math.abs(n[i+1]),c=Math.abs(n[i+2]);
        uv9[k]=(a>c&&a>b?p[i+2]:p[i])*.51;uv9[k+1]=(b>c&&b>a?-p[i+2]:p[i+1])*.51;
      }
      g.setAttribute('uv',new THREE.BufferAttribute(uv9,2));
      g.setAttribute('surface9',new THREE.Float32BufferAttribute(this.surface9,2));
    }
    g.computeBoundingSphere(); return g;
  };
  Builder.prototype.mesh = function (kind, opts) {
    opts = opts || {};
    var m = new THREE.Mesh(this.geometry(), kind === 'basic' ? basicMat() : (kind === 'l2' ? lambert2Mat() : lambertMat()));
    m.frustumCulled = false; if (opts.bias) m.userData.zBias = opts.bias; return m;
  };
  Builder.prototype.count = function () { return this.pos.length / 9; };

  /* Cờ đỏ sao vàng Việt Nam (vẫy được) */
  function makeFlag(w, h, o) {
    o = o || {}; var nx = 8, panel = [], star = [], red = 0xda251d, gold = 0xffde00, i;
    function wavePos(u, v, t, ph) { return [u * w, v * h, Math.sin(u * 5 - t * 4 + ph) * 0.09 * w * u]; }
    var g1 = new THREE.BufferGeometry(), g2 = new THREE.BufferGeometry();
    var p1 = new Float32Array(nx * 6 * 3), c1 = new Float32Array(nx * 6 * 3), p2 = new Float32Array(10 * 3 * 3), c2 = new Float32Array(10 * 3 * 3);
    var rr = rgb(red), gg = rgb(gold);
    for (i = 0; i < p1.length / 3; i++) { c1[i * 3] = rr[0]; c1[i * 3 + 1] = rr[1]; c1[i * 3 + 2] = rr[2]; }
    for (i = 0; i < p2.length / 3; i++) { c2[i * 3] = gg[0]; c2[i * 3 + 1] = gg[1]; c2[i * 3 + 2] = gg[2]; }
    g1.setAttribute('position', new THREE.BufferAttribute(p1, 3)); g1.setAttribute('color', new THREE.BufferAttribute(c1, 3));
    g2.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(c2, 3));
    var starPts = []; for (i = 0; i < 10; i++) { var r = i % 2 ? 0.1 : 0.26, a = -PI / 2 + i * PI / 5; starPts.push([0.5 + Math.cos(a) * r * (h / w), 0.5 - Math.sin(a) * r]); }
    var phase = o.phase || 0;
    function update(t) {
      var k = 0, u0, u1, a, b, c, d;
      for (var s = 0; s < nx; s++) {
        u0 = s / nx; u1 = (s + 1) / nx;
        a = wavePos(u0, 0, t, phase); b = wavePos(u1, 0, t, phase); c = wavePos(u1, 1, t, phase); d = wavePos(u0, 1, t, phase);
        [a, b, c, a, c, d].forEach(function (p) { p1[k++] = p[0]; p1[k++] = p[1]; p1[k++] = p[2]; });
      }
      k = 0; var cen = wavePos(0.5, 0.5, t, phase);
      for (var j = 0; j < 10; j++) {
        var q0 = starPts[j], q1 = starPts[(j + 1) % 10];
        var A = wavePos(q0[0], q0[1], t, phase), B = wavePos(q1[0], q1[1], t, phase);
        [cen, A, B].forEach(function (p) { p2[k++] = p[0]; p2[k++] = p[1]; p2[k++] = p[2] + 0.012; });
      }
      g1.attributes.position.needsUpdate = true; g2.attributes.position.needsUpdate = true;
    }
    update(0);
    var grp = new THREE.Group();
    var m1 = new THREE.Mesh(g1, basicMat()), m2 = new THREE.Mesh(g2, basicMat());
    m1.frustumCulled = m2.frustumCulled = false; m2.userData.zBias = -0.08;
    grp.add(m1, m2); grp.userData.update = update; grp.userData.flag = true;
    return grp;
  }

  /* ------------------------------------------------------------------ */
  /* 5. HẠT (Points) — pool dùng chung                                   */
  /* ------------------------------------------------------------------ */
  function ParticlePool(max, size, additive, tex, opacity) {
    this.max = max; this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.base = new Float32Array(max * 3); this.grav = new Float32Array(max); this.next = 0;
    for (var i = 0; i < max; i++) this.pos[i * 3 + 1] = -9999;
    var g = new THREE.BufferGeometry();
    this.pa = new THREE.BufferAttribute(this.pos, 3); this.ca = new THREE.BufferAttribute(this.col, 3);
    g.setAttribute('position', this.pa); g.setAttribute('color', this.ca);
    var m = new THREE.PointsMaterial({ size: size, vertexColors: true, transparent: true, depthWrite: false, map: tex, opacity: opacity === undefined ? 1 : opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, fog: false });
    this.additive = additive;
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 500;
    this.points.userData.zBias = -1;
    this.drag = 0.5;
  }
  ParticlePool.prototype.emit = function (x, y, z, vx, vy, vz, life, color, grav) {
    var i = this.next; this.next = (this.next + 1) % this.max;
    var c = rgb(color), j = i * 3;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life; this.base[j] = c[0]; this.base[j + 1] = c[1]; this.base[j + 2] = c[2];
    this.grav[i] = grav === undefined ? 0 : grav;
  };
  ParticlePool.prototype.update = function (dt) {
    var dr = Math.exp(-this.drag * dt), add = this.additive;
    for (var i = 0; i < this.max; i++) {
      var l = this.life[i]; if (l <= 0) continue;
      l -= dt; this.life[i] = l; var j = i * 3;
      if (l <= 0) { this.pos[j + 1] = -9999; this.col[j] = this.col[j + 1] = this.col[j + 2] = 0; continue; }
      this.vel[j + 1] -= this.grav[i] * dt;
      this.vel[j] *= dr; this.vel[j + 2] *= dr;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      var f = add ? clamp(l / this.maxLife[i] * 1.6, 0, 1) : 1;
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    this.pa.needsUpdate = true; this.ca.needsUpdate = true;
  };
  ParticlePool.prototype.clear = function () { for (var i = 0; i < this.max; i++) { this.life[i] = 0; this.pos[i * 3 + 1] = -9999; this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; } };

  /* ------------------------------------------------------------------ */
  /* 6. RENDERER CANVAS 2.5D (fallback không cần WebGL)                  */
  /* ------------------------------------------------------------------ */
  function SoftRenderer() {
    this.type = 'canvas';
    var c = doc.createElement('canvas'); c.style.display = 'block'; c.style.width = '100%'; c.style.height = '100%';
    this.domElement = c; this.ctx = c.getContext('2d'); if (!this.ctx) throw new Error('Canvas2D không khả dụng');
    this.W = 1; this.H = 1; this.pr = 1; this.vp = new THREE.Matrix4();
    this.capV = 0; this.capT = 0; this.capP = 0; this.capD = 0;
    this.quads = []; this.nQuad = 0; this.nTri = 0; this.nPt = 0; this.nItem = 0;
    this.growT(30000); this.growP(4000); this.growD(40000); this.growV(20000);
    this.lights = { amb: [0, 0, 0], dir: [], hemi: [] };
    this.tintCache = new WeakMap();
  }
  SoftRenderer.prototype.growV = function (n) { this.capV = n; this.wx = new Float32Array(n); this.wy = new Float32Array(n); this.wz = new Float32Array(n); this.sx = new Float32Array(n); this.sy = new Float32Array(n); this.sw = new Float32Array(n); };
  SoftRenderer.prototype.growT = function (n) { this.capT = n; this.tri = new Float32Array(n * 6); this.triC = new Uint32Array(n); this.triA = new Uint8Array(n); this.triB = new Uint8Array(n); };
  SoftRenderer.prototype.growP = function (n) { this.capP = n; this.ptX = new Float32Array(n); this.ptY = new Float32Array(n); this.ptR = new Float32Array(n); this.ptC = new Uint32Array(n); this.ptA = new Float32Array(n); this.ptB = new Uint8Array(n); };
  SoftRenderer.prototype.growD = function (n) { this.capD = n; this.depth = new Float32Array(n); this.ref = new Int32Array(n); this.order = new Int32Array(n); };
  SoftRenderer.prototype.setPixelRatio = function (p) { this.pr = clamp(p, 0.5, 1.5); };
  SoftRenderer.prototype.setSize = function (w, h) {
    this.W = Math.max(2, w); this.H = Math.max(2, h);
    this.domElement.width = Math.floor(this.W * this.pr); this.domElement.height = Math.floor(this.H * this.pr);
  };
  SoftRenderer.prototype.dispose = function () {};
  SoftRenderer.prototype.item = function (depth, ref) {
    if (this.nItem >= this.capD) { var d = this.depth, r = this.ref, cap = this.capD; this.growD(cap * 2); this.depth.set(d); this.ref.set(r); }
    this.depth[this.nItem] = depth; this.ref[this.nItem++] = ref;
  };
  SoftRenderer.prototype.collectLights = function (scene) {
    var L = this.lights; L.amb = [0, 0, 0]; L.dir.length = 0; L.hemi.length = 0;
    scene.traverse(function (o) {
      if (!o.isLight || o.visible === false) return;
      var c = o.color, k = o.intensity;
      if (o.isAmbientLight) { L.amb[0] += c.r * k; L.amb[1] += c.g * k; L.amb[2] += c.b * k; }
      else if (o.isHemisphereLight) { L.hemi.push([c.r * k, c.g * k, c.b * k, o.groundColor.r * k, o.groundColor.g * k, o.groundColor.b * k]); }
      else if (o.isDirectionalLight) {
        var p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), t = new THREE.Vector3();
        if (o.target) t.setFromMatrixPosition(o.target.matrixWorld);
        p.sub(t).normalize(); L.dir.push([p.x, p.y, p.z, c.r * k, c.g * k, c.b * k]);
      }
    });
  };
  SoftRenderer.prototype.render = function (scene, camera) {
    var self = this, ctx = this.ctx;
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.collectLights(scene);
    this.fog = scene.fog && scene.fog.isFog ? scene.fog : null;
    this.nTri = 0; this.nQuad = 0; this.nPt = 0; this.nItem = 0;
    scene.traverseVisible(function (o) {
      if (o.isMesh) self.addMesh(o); else if (o.isPoints) self.addPoints(o);
    });
    this.draw();
  };
  SoftRenderer.prototype.addMesh = function (mesh) {
    // Dùng mặt màu đã chiếu sáng sẵn khi mất tăng tốc đồ họa giữa trận.
    var g = mesh.userData.releaseForm ? FIG_GEO : mesh.geometry, mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!g || !mat || mat.visible === false) return;
    var pa = g.attributes.position; if (!pa) return;
    var n = pa.count, P = pa.array, mw = mesh.matrixWorld.elements, V = this.vp.elements, i;
    if (n > this.capV) this.growV(n * 2);
    var wx = this.wx, wy = this.wy, wz = this.wz, sx = this.sx, sy = this.sy, sw = this.sw, W = this.W, H = this.H;
    for (i = 0; i < n; i++) {
      var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      var X = mw[0] * x + mw[4] * y + mw[8] * z + mw[12], Y = mw[1] * x + mw[5] * y + mw[9] * z + mw[13], Z = mw[2] * x + mw[6] * y + mw[10] * z + mw[14];
      wx[i] = X; wy[i] = Y; wz[i] = Z;
      var cx = V[0] * X + V[4] * Y + V[8] * Z + V[12], cy = V[1] * X + V[5] * Y + V[9] * Z + V[13], cw = V[3] * X + V[7] * Y + V[11] * Z + V[15];
      sw[i] = cw;
      if (cw > 0.05) { sx[i] = (cx / cw * 0.5 + 0.5) * W; sy[i] = (1 - (cy / cw * 0.5 + 0.5)) * H; } else { sx[i] = 0; sy[i] = 0; }
    }
    var bias = mesh.userData.zBias || 0, opacity = mat.transparent ? mat.opacity : 1, add = mat.blending === THREE.AdditiveBlending ? 1 : 0;
    if (opacity <= 0.005) return;
    /* --- quad có texture (sprite / nhãn / bóng) --- */
    var map = mat.map, img = map && map.image;
    if (img && n === 4 && g.attributes.uv && (img.complete !== false) && (img.width || img.naturalWidth)) {
      var uv = g.attributes.uv.array, tl = -1, tr = -1, bl = -1, umin = 9, umax = -9, vmin = 9, vmax = -9;
      for (i = 0; i < 4; i++) { var u = uv[i * 2], v = uv[i * 2 + 1]; if (u < umin) umin = u; if (u > umax) umax = u; if (v < vmin) vmin = v; if (v > vmax) vmax = v; }
      for (i = 0; i < 4; i++) {
        var uu = uv[i * 2], vv = uv[i * 2 + 1], eu = Math.abs(uu - umin) < 1e-6, ev = Math.abs(vv - vmax) < 1e-6;
        if (eu && ev) tl = i; else if (!eu && ev) tr = i; else if (eu && !ev) bl = i;
      }
      if (tl < 0 || tr < 0 || bl < 0) return;
      if (sw[tl] <= 0.05 || sw[tr] <= 0.05 || sw[bl] <= 0.05) return;
      var q = this.quads[this.nQuad]; if (!q) q = this.quads[this.nQuad] = {};
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      q.img = img; q.sx = umin * iw; q.sw = (umax - umin) * iw; q.sy = (1 - vmax) * ih; q.sh = (vmax - vmin) * ih;
      q.x0 = sx[tl]; q.y0 = sy[tl]; q.x1 = sx[tr]; q.y1 = sy[tr]; q.x2 = sx[bl]; q.y2 = sy[bl];
      if (mesh.userData.arenaDisc) {
        // Với góc máy thấp, chiếu cả đĩa tròn theo biên của nó. Suy ra góc
        // thứ tư từ ba góc hình vuông dễ đẩy phần nền đè lên chân nhân vật.
        var left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
        for (var j = 0; j < 48; j++) {
          var angle = TAU * j / 48, dx = .5 * Math.cos(angle), dy = .5 * Math.sin(angle);
          var px = mw[0] * dx + mw[4] * dy + mw[12];
          var py = mw[1] * dx + mw[5] * dy + mw[13];
          var pz = mw[2] * dx + mw[6] * dy + mw[14];
          var w = V[3]*px + V[7]*py + V[11]*pz + V[15];
          if (w <= .05) return;
          var u2 = (.5 + .5*(V[0]*px + V[4]*py + V[8]*pz + V[12])/w)*W;
          var v2 = (.5 - .5*(V[1]*px + V[5]*py + V[9]*pz + V[13])/w)*H;
          left = Math.min(left, u2); right = Math.max(right, u2);
          top = Math.min(top, v2); bottom = Math.max(bottom, v2);
        }
        q.x0 = q.x2 = left; q.x1 = right;
        q.y0 = q.y1 = top; q.y2 = bottom;
      }
      var xmin = Math.min(q.x0, q.x1, q.x2), xmax = Math.max(q.x0, q.x1, q.x2, q.x1 + q.x2 - q.x0), ymin = Math.min(q.y0, q.y1, q.y2), ymax = Math.max(q.y0, q.y1, q.y2, q.y1 + q.y2 - q.y0);
      if (xmax < 0 || xmin > W || ymax < 0 || ymin > H) return;
      q.alpha = opacity; q.add = add; q.tint = mat.color && (mat.color.r < 0.97 || mat.color.g < 0.97 || mat.color.b < 0.97) ? mat.color : null;
      q.smooth = !(map.magFilter === THREE.NearestFilter);
      q.form = !!mesh.userData.releaseForm;
      var dd = (sw[tl] + sw[tr] + sw[bl] + (sw[tr] + sw[bl] - sw[tl])) / 4 + bias;
      if (mesh.userData.footDepth) dd = (sw[bl] + sw[bl] + sw[tr]) / 3 + bias;
      if (mesh.userData.floorLayer) dd = V[15] + mesh.userData.floorLayer;
      this.item(dd, (this.nQuad++ << 2) | 1);
      return;
    }
    /* --- tam giác tô phẳng --- */
    var idx = g.index ? g.index.array : null, nt = idx ? idx.length / 3 : n / 3;
    var ca = g.attributes.color, cs = ca ? ca.itemSize : 3, CA = ca ? ca.array : null, useVC = !!(mat.vertexColors && CA);
    var mr = mat.color ? mat.color.r : 1, mg = mat.color ? mat.color.g : 1, mb = mat.color ? mat.color.b : 1;
    var lit = !mat.isMeshBasicMaterial, em = mat.emissive, ei = mat.emissiveIntensity === undefined ? 1 : mat.emissiveIntensity;
    var er = em ? em.r * ei : 0, eg = em ? em.g * ei : 0, eb = em ? em.b * ei : 0;
    var side = mat.side, L = this.lights, fog = (mat.fog !== false) ? this.fog : null, fn = fog ? fog.near : 0, ff = fog ? fog.far : 1, fcr = fog ? fog.color.r : 0, fcg = fog ? fog.color.g : 0, fcb = fog ? fog.color.b : 0;
    var amb = L.amb, dirs = L.dir, hemis = L.hemi;
    for (var t = 0; t < nt; t++) {
      var a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
      if (sw[a] <= 0.05 || sw[b] <= 0.05 || sw[c] <= 0.05) continue;
      var ax = sx[a], ay = sy[a], bx = sx[b], by = sy[b], cx2 = sx[c], cy2 = sy[c];
      if ((ax < 0 && bx < 0 && cx2 < 0) || (ax > W && bx > W && cx2 > W) || (ay < 0 && by < 0 && cy2 < 0) || (ay > H && by > H && cy2 > H)) continue;
      var area = (bx - ax) * (cy2 - ay) - (cx2 - ax) * (by - ay);
      if (side === THREE.FrontSide && area >= 0) continue;
      if (side === THREE.BackSide && area <= 0) continue;
      if (area > -0.02 && area < 0.02) continue;
      var r, gg, bb;
      if (useVC) {
        r = (CA[a * cs] + CA[b * cs] + CA[c * cs]) / 3 * mr; gg = (CA[a * cs + 1] + CA[b * cs + 1] + CA[c * cs + 1]) / 3 * mg; bb = (CA[a * cs + 2] + CA[b * cs + 2] + CA[c * cs + 2]) / 3 * mb;
      } else { r = mr; gg = mg; bb = mb; }
      if (lit) {
        var ux = wx[b] - wx[a], uy = wy[b] - wy[a], uz = wz[b] - wz[a], vx = wx[c] - wx[a], vy = wy[c] - wy[a], vz = wz[c] - wz[a];
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (nl < 1e-9) continue; nx /= nl; ny /= nl; nz /= nl;
        if (area > 0) { nx = -nx; ny = -ny; nz = -nz; }
        var lr = amb[0] + er, lg = amb[1] + eg, lb = amb[2] + eb, k;
        for (k = 0; k < hemis.length; k++) { var hm = hemis[k], hf = ny * 0.5 + 0.5; lr += hm[3] + (hm[0] - hm[3]) * hf; lg += hm[4] + (hm[1] - hm[4]) * hf; lb += hm[5] + (hm[2] - hm[5]) * hf; }
        for (k = 0; k < dirs.length; k++) { var d = dirs[k], dp = nx * d[0] + ny * d[1] + nz * d[2]; if (dp > 0) { lr += d[3] * dp; lg += d[4] * dp; lb += d[5] * dp; } }
        r *= lr; gg *= lg; bb *= lb;
      }
      var dep = (sw[a] + sw[b] + sw[c]) / 3;
      if (fog) { var ft = clamp((dep - fn) / (ff - fn), 0, 1); r += (fcr - r) * ft; gg += (fcg - gg) * ft; bb += (fcb - bb) * ft; }
      if (this.nTri >= this.capT) { var o1 = this.tri, o2 = this.triC, o3 = this.triA, o4 = this.triB; this.growT(this.capT * 2); this.tri.set(o1); this.triC.set(o2); this.triA.set(o3); this.triB.set(o4); }
      var ti = this.nTri++, tb = ti * 6;
      this.tri[tb] = ax; this.tri[tb + 1] = ay; this.tri[tb + 2] = bx; this.tri[tb + 3] = by; this.tri[tb + 4] = cx2; this.tri[tb + 5] = cy2;
      this.triC[ti] = (clamp((r * 255 + 0.5) | 0, 0, 255) << 16) | (clamp((gg * 255 + 0.5) | 0, 0, 255) << 8) | clamp((bb * 255 + 0.5) | 0, 0, 255);
      this.triA[ti] = (opacity * 255) | 0; this.triB[ti] = mat.wireframe ? (add ? 3 : 2) : add;
      // Sàn, vòng chân, bóng và nhân vật phải được xếp theo từng lớp.
      // Giữ thứ tự xa gần giữa các tam giác trong cùng một lớp.
      var layer = mesh.userData.floorLayer;
      if (mesh.userData.arenaGround) dep = Math.max(dep, V[15] + 7.6);
      this.item(layer ? V[15] + layer + (dep - V[15]) * .022 : dep + bias, ti << 2);
    }
  };
  SoftRenderer.prototype.addPoints = function (pts) {
    var g = pts.geometry, mat = pts.material, pa = g.attributes.position; if (!pa) return;
    var P = pa.array, n = pa.count, mw = pts.matrixWorld.elements, V = this.vp.elements, W = this.W, H = this.H;
    var ca = g.attributes.color, CA = ca && mat.vertexColors ? ca.array : null, bias = pts.userData.zBias || 0;
    var add = mat.blending === THREE.AdditiveBlending ? 1 : (mat.map && mat.map === texCache.glow ? 2 : 0), op = mat.opacity === undefined ? 1 : mat.opacity, size = mat.size || 1, mr = mat.color.r, mg = mat.color.g, mb = mat.color.b, halfH = H / 2;
    for (var i = 0; i < n; i++) {
      var x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (y < -5000) continue;
      var X = mw[0] * x + mw[4] * y + mw[8] * z + mw[12], Y = mw[1] * x + mw[5] * y + mw[9] * z + mw[13], Z = mw[2] * x + mw[6] * y + mw[10] * z + mw[14];
      var cw = V[3] * X + V[7] * Y + V[11] * Z + V[15]; if (cw < 0.1) continue;
      var px = ((V[0] * X + V[4] * Y + V[8] * Z + V[12]) / cw * 0.5 + 0.5) * W, py = (1 - ((V[1] * X + V[5] * Y + V[9] * Z + V[13]) / cw * 0.5 + 0.5)) * H;
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      var r = mr, gg = mg, bb = mb;
      if (CA) { r *= CA[i * 3]; gg *= CA[i * 3 + 1]; bb *= CA[i * 3 + 2]; }
      if (add === 1 && r + gg + bb < 0.02) continue;
      if (this.nPt >= this.capP) { var o = [this.ptX, this.ptY, this.ptR, this.ptC, this.ptA, this.ptB]; this.growP(this.capP * 2); this.ptX.set(o[0]); this.ptY.set(o[1]); this.ptR.set(o[2]); this.ptC.set(o[3]); this.ptA.set(o[4]); this.ptB.set(o[5]); }
      var k = this.nPt++;
      this.ptX[k] = px; this.ptY[k] = py; this.ptR[k] = Math.max(0.8, size * halfH / cw * 0.5);
      this.ptC[k] = (clamp((r * 255) | 0, 0, 255) << 16) | (clamp((gg * 255) | 0, 0, 255) << 8) | clamp((bb * 255) | 0, 0, 255);
      this.ptA[k] = op; this.ptB[k] = add;
      this.item(cw + bias, (k << 2) | 2);
    }
  };
  SoftRenderer.prototype.tinted = function (img, col) {
    // Tách riêng từng ảnh. Các ảnh biến thể, nhãn và người đi đường đều
    // được vẽ vào canvas, không có thuộc tính src để làm khóa chung.
    var key = col.getHex(), entry = this.tintCache.get(img), c;
    if (entry && entry.key === key) return entry.canvas;
    c = doc.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
    var x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'multiply';
    x.fillStyle = 'rgb(' + ((col.r * 255) | 0) + ',' + ((col.g * 255) | 0) + ',' + ((col.b * 255) | 0) + ')'; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(img, 0, 0);
    this.tintCache.set(img, { key: key, canvas: c });
    return c;
  };
  SoftRenderer.prototype.draw = function () {
    var ctx = this.ctx, n = this.nItem, i, B = 8192;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.domElement.width, this.domElement.height);
    ctx.setTransform(this.pr, 0, 0, this.pr, 0, 0);
    if (!n) return;
    var depth = this.depth, mn = 1e9, mx = -1e9;
    for (i = 0; i < n; i++) { var d = depth[i]; if (d < mn) mn = d; if (d > mx) mx = d; }
    var counts = this._cnt || (this._cnt = new Int32Array(B + 1)); counts.fill(0);
    var sc = (B - 1) / Math.max(1e-6, mx - mn), bk = this._bk && this._bk.length >= n ? this._bk : (this._bk = new Int32Array(Math.max(n, 1024)));
    for (i = 0; i < n; i++) { var b = ((mx - depth[i]) * sc) | 0; bk[i] = b; counts[b + 1]++; }
    for (i = 0; i < B; i++) counts[i + 1] += counts[i];
    var order = this.order, ref = this.ref;
    for (i = 0; i < n; i++) order[counts[bk[i]]++] = ref[i];
    var tri = this.tri, triC = this.triC, triA = this.triA, triB = this.triB, curA = 1, curB = 0;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    var lastCol = -1, lastStyle = '';
    for (i = 0; i < n; i++) {
      var r = order[i], kind = r & 3, k = r >> 2;
      if (kind === 0) {
        var a = triA[k] / 255, bm = triB[k], isWire = bm >= 2, bmBlend = isWire ? (bm - 2) : bm;
        if (a !== curA) { ctx.globalAlpha = a; curA = a; }
        if (bmBlend !== curB) { ctx.globalCompositeOperation = bmBlend ? 'lighter' : 'source-over'; curB = bmBlend; }
        var c = triC[k]; if (c !== lastCol) { lastCol = c; lastStyle = 'rgb(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ')'; ctx.fillStyle = lastStyle; ctx.strokeStyle = lastStyle; }
        var o = k * 6, x0 = tri[o], y0 = tri[o + 1], x1 = tri[o + 2], y1 = tri[o + 3], x2 = tri[o + 4], y2 = tri[o + 5];
        if (isWire) {
          ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.stroke();
        } else {
          var mx2 = (x0 + x1 + x2) / 3, my2 = (y0 + y1 + y2) / 3, e = 0.55, dx, dy, l;
          dx = x0 - mx2; dy = y0 - my2; l = Math.sqrt(dx * dx + dy * dy) || 1; x0 += dx / l * e; y0 += dy / l * e;
          dx = x1 - mx2; dy = y1 - my2; l = Math.sqrt(dx * dx + dy * dy) || 1; x1 += dx / l * e; y1 += dy / l * e;
          dx = x2 - mx2; dy = y2 - my2; l = Math.sqrt(dx * dx + dy * dy) || 1; x2 += dx / l * e; y2 += dy / l * e;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
        }
      } else if (kind === 1) {
        var q = this.quads[k];
        if (q.alpha !== curA) { ctx.globalAlpha = q.alpha; curA = q.alpha; }
        if (q.add !== curB) { ctx.globalCompositeOperation = q.add ? 'lighter' : 'source-over'; curB = q.add; }
        var im = q.tint ? this.tinted(q.img, q.tint) : q.img;
        ctx.save();
        ctx.transform((q.x1 - q.x0) / q.sw, (q.y1 - q.y0) / q.sw, (q.x2 - q.x0) / q.sh, (q.y2 - q.y0) / q.sh, q.x0, q.y0);
        ctx.imageSmoothingEnabled = q.smooth;
        if (q.form) ctx.imageSmoothingQuality = 'high';
        try { ctx.drawImage(im, q.sx, q.sy, q.sw, q.sh, 0, 0, q.sw, q.sh); } catch (err) { /* ảnh chưa sẵn sàng */ }
        ctx.restore();
        ctx.globalAlpha = curA;
      } else {
        var pa = this.ptA[k], pb = this.ptB[k];
        if (pb !== curB) { ctx.globalCompositeOperation = pb === 1 ? 'lighter' : 'source-over'; curB = pb; }
        var pc = this.ptC[k], pr = this.ptR[k], px = this.ptX[k], py = this.ptY[k], cs = 'rgb(' + ((pc >> 16) & 255) + ',' + ((pc >> 8) & 255) + ',' + (pc & 255) + ')';
        ctx.fillStyle = cs;
        if (pb === 2) { for (var gl = 0; gl < 4; gl++) { ctx.globalAlpha = pa * 0.28; ctx.beginPath(); ctx.arc(px, py, pr * (1 - gl * 0.24), 0, TAU); ctx.fill(); } }
        else if (pb) {
          ctx.globalAlpha = pa * 0.22; ctx.beginPath(); ctx.arc(px, py, pr * 1.9, 0, TAU); ctx.fill();
          ctx.globalAlpha = pa * 0.8; ctx.beginPath(); ctx.arc(px, py, pr * 0.8, 0, TAU); ctx.fill();
        } else { ctx.globalAlpha = pa; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill(); }
        curA = -1; lastCol = -1;
      }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  };

  /* ------------------------------------------------------------------ */
  /* 7. TRẠNG THÁI ENGINE, ÁNH SÁNG 4 BUỔI, SPRITE POKÉMON/NHÂN VẬT      */
  /* ------------------------------------------------------------------ */
  var S = {
    inited: false, container: null, root: null, sky: null, vignette: null, dof: null, sunRay: null, bloomOv: null, flash: null, tip: null, hint: null,
    cb: {}, renderer: null, scene: null, camera: null, group: null, mode: null, cur: null, payload: {},
    tod: 0, weather: 'clear', time: 0, last: 0, ticks: [], billboards: [], tintMats: [], paused: false,
    keys: {}, moveIn: { x: 0, z: 0 }, camYaw: 0, w: 1, h: 1, fogRange: [60, 160], audio: false, rendererFailed: 0,
    tournamentIds: [], tournamentTiers: {}, worldId: null, mapHighlights: {}, tickLoad: 0
  };
  var TODS = [
    { name: 'Sáng', top: 0x5db8f0, hor: 0xfff0d2, sun: 0xfff1cc, sunI: 0.7, dir: [-0.6, 0.85, 0.45], amb: 0xd6e9ff, ambI: 0.42, hs: 0xbfe3ff, hg: 0xb4a272, hi: 0.24, tint: [1, 1, 1], lantern: 0 },
    { name: 'Chiều', top: 0x4a9fe6, hor: 0xffdc96, sun: 0xffd07a, sunI: 0.82, dir: [-0.85, 0.65, 0.4], amb: 0xffeccc, ambI: 0.40, hs: 0xffe6b0, hg: 0xa8905a, hi: 0.24, tint: [1, 0.96, 0.88], lantern: 0 },
    { name: 'Hoàng Hôn', top: 0x57307f, hor: 0xff9254, sun: 0xff8a4a, sunI: 0.68, dir: [-0.96, 0.28, 0.35], amb: 0xc59ad0, ambI: 0.46, hs: 0xffa77a, hg: 0x6d4a6a, hi: 0.26, tint: [1, 0.82, 0.78], lantern: 0.6 },
    { name: 'Đêm', top: 0x070d2c, hor: 0x23386a, sun: 0x9db9ff, sunI: 0.42, dir: [0.55, 0.78, 0.48], amb: 0x6076b8, ambI: 0.5, hs: 0x5a70c0, hg: 0x1a2240, hi: 0.26, tint: [0.62, 0.7, 0.96], lantern: 1 }
  ];
  function css3(c) { return 'rgb(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ')'; }
  function applyTOD(n) {
    n = clamp(n | 0, 0, 3); S.tod = n; var p = TODS[n];
    if (!S.scene) return;
    S.amb.color.setHex(p.amb); S.amb.intensity = p.ambI * (n === 3 ? 1.24 : 1);
    S.hemi.color.setHex(p.hs); S.hemi.groundColor.setHex(p.hg); S.hemi.intensity = p.hi;
    S.sun.color.setHex(p.sun); S.sun.intensity = p.sunI; S.sunDir = p.dir;
    S.sun.position.set(p.dir[0] * 56, p.dir[1] * 56, p.dir[2] * 56);
    S.sun.target.position.set(0, 0, 0);
    if (S.sun.target.updateMatrixWorld) S.sun.target.updateMatrixWorld();
    if (S.renderer && S.renderer.type === 'webgl') {
      S.sun.castShadow = (S.mode !== 'VIETNAM_MAP_25D' && S.quality!=='eco');
    } else {
      S.sun.castShadow = false;
    }
    light9(); S.scene.fog = new THREE.Fog(p.hor, S.fogRange[0], S.fogRange[1]);
    if(S.mode==='PROVINCE_OVERWORLD_25D'){
      S.scene.fog.color.setHex([0xadd9dd,0xe0c38c,0xe5928c,0x284471][n]);
      S.amb.color.setHex([0xb4d9fa,0xcdddfa,0xc9bcf2,0x7793c9][n]);
      S.amb.intensity=[.40,.43,.49,.63][n];
      S.hemi.intensity=.25; S.hemi.groundColor.setHex([0xb8c7aa,0xc7b399,0xcc8e9f,0x567080][n]);
      S.sun.intensity=[.75,.8,.8,.48][n];
      S.sun.position.z=[-19,-16,-15,19][n];
      if(fx10()){S.sun.intensity*=1.42;S.amb.intensity*=.72;}
    }
    if(S.mode==='VIETNAM_MAP_25D'){
      S.amb.color.setHex(0xc5ebff); S.amb.intensity=.49;
      S.sun.color.setHex(0xfff2ce); S.sun.intensity=.64;
    }
    if (S.sky) S.sky.style.background = 'linear-gradient(180deg,' + css3(p.top) + ' 0%,' + css3(p.hor) + ' 72%,' + css3(p.hor) + ' 100%)';
    if (S.sunRay) {
      if (n === 0) {
        S.sunRay.style.opacity = '0.52';
        S.sunRay.style.background = 'radial-gradient(ellipse at 12% 8%, rgba(255,244,198,0.38) 0%, rgba(255,232,165,0.12) 38%, rgba(255,232,165,0) 68%), linear-gradient(135deg, rgba(255,246,204,0.18) 0%, rgba(255,246,204,0) 48%)';
      } else if (n === 1) {
        S.sunRay.style.opacity = '0.36';
        S.sunRay.style.background = 'radial-gradient(ellipse at 10% 10%, rgba(255,222,140,0.28) 0%, rgba(255,205,110,0) 60%)';
      } else if (n === 2) {
        S.sunRay.style.opacity = '0.68';
        S.sunRay.style.background = 'radial-gradient(ellipse at 8% 12%, rgba(255,152,74,0.45) 0%, rgba(255,110,56,0.16) 40%, rgba(255,110,56,0) 72%), linear-gradient(132deg, rgba(255,168,88,0.22) 0%, rgba(255,120,60,0) 52%)';
      } else {
        S.sunRay.style.opacity = '0.18';
        S.sunRay.style.background = 'radial-gradient(ellipse at 85% 12%, rgba(160,192,255,0.22) 0%, rgba(120,160,255,0) 55%)';
      }
    }
    if(S.sunRay && S.map)S.sunRay.style.opacity='.1';
    if (S.bloomOv) {
      S.bloomOv.style.opacity = n === 3 ? '0.65' : (n === 2 ? '0.35' : '0');
    }
    if (S.dof) {
      S.dof.style.opacity = S.mode === 'VIETNAM_MAP_25D' ? '0' : '0.67';
    }
    for (var i = 0; i < S.tintMats.length; i++) S.tintMats[i].color.setRGB(p.tint[0], p.tint[1], p.tint[2]);
    for (i = 0; i < TINT_MATS.length; i++) TINT_MATS[i].color.setRGB(p.tint[0], p.tint[1], p.tint[2]);
    S.lantern = p.lantern;
    if (S.cur && S.cur.onTOD) S.cur.onTOD(n);
    if (global.PKVN_AUDIO && S.audio) { try { global.PKVN_AUDIO.setTimeOfDay(n); } catch (e) {} }
  }
  function sfx(name, opts) { if (S.audio && global.PKVN_AUDIO && global.PKVN_AUDIO.playSfx) { try { global.PKVN_AUDIO.playSfx(name, opts); } catch (e) {} } }
  function cry(id) { if (S.audio && global.PKVN_AUDIO && global.PKVN_AUDIO.playCry) { try { global.PKVN_AUDIO.playCry(id); } catch (e) {} } }
  function moveSfx(type, eff) { if (S.audio && global.PKVN_AUDIO && global.PKVN_AUDIO.playMoveSfx) { try { global.PKVN_AUDIO.playMoveSfx(type, { effectiveness: eff }); } catch (e) {} } }
  function emitCb(name, a, b, c) { var f = S.cb && S.cb[name]; if (typeof f === 'function') { try { return f(a, b, c); } catch (e) { if (global.console) console.error('[PKVN_SCENE] callback ' + name, e); } } }

  var SHADOW_GEO = new THREE.PlaneGeometry(1, 1); SHADOW_GEO.rotateX(-PI / 2); SHADOW_GEO.userData = { shared: true };
  var FIG_GEO = new THREE.PlaneGeometry(1, 1); FIG_GEO.translate(0, 0.5, 0); FIG_GEO.userData = { shared: true };
  function shadowMat() { return MAT.sh || (MAT.sh = mk(new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0.6, fog: false }))); }
  function monSize(p) { var h = (p && p.heightDm) || 8; return clamp(0.95 + 0.27 * Math.sqrt(h), 1.0, 3.6); }
  function isSpecial(p) { return !!(p && (p.tier === 'legendary' || p.tier === 'mythical')); }

  // Quái thú nhìn về phía máy quay, neo tại chân và đổ bóng theo dáng thân.
  function makeMon(id, o) {
    o = o || {}; var p = speciesOf(id), size = monSize(p) * (o.scale || 1), grp = new THREE.Group();
    var back = !!o.back, shiny = !!o.shiny;
    var spr = new THREE.Mesh(FIG_GEO, new THREE.MeshBasicMaterial({
      transparent: true, alphaTest: .035, side: THREE.DoubleSide, fog: false
    }));
    spr.scale.setScalar(size); spr.userData.billboard = true; spr.userData.footDepth = true;
    spr.userData.zBias = -1.4; spr.frustumCulled = false;
    bindForm(spr, id, back, shiny);
    var sh = new THREE.Mesh(SHADOW_GEO, shadowMat()); sh.scale.set(size * 0.8, 1, size * 0.45); sh.position.y = 0.04; sh.renderOrder=2; sh.userData.zBias = -0.9;
    if (S.bs && !S.bs.stadium) sh.userData.floorLayer = 5.4;
    grp.add(sh, spr);
    var u = grp.userData; u.id = id; u.size = size; u.spr = spr; u.shadow = sh; u.phase = Math.random() * 6; u.isMon = true; u.back = back;
    u.special = !!(shiny || isSpecial(p)); u.shiny = shiny; u.flying = !!(p && p.types && (p.types.indexOf('flying') >= 0)) || !!(p && p.types && p.types.indexOf('ghost') >= 0);
    if (u.special) {
      var N = 14, g = new THREE.BufferGeometry(), arr = new Float32Array(N * 3); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      if (!MAT.spark) MAT.spark = mk(new THREE.PointsMaterial({ size: 0.16, map: starTex(), color: 0xffd84a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
      var pts = new THREE.Points(g, MAT.spark); pts.frustumCulled = false; pts.userData.zBias = -1; grp.add(pts); u.spark = pts; u.sparkR = size * 0.7;
    }
    S.billboards.push(spr);
    return grp;
  }
  // Hướng nắng, màu viền theo buổi, cập nhật cho mọi cá thể.
  var RIM10=[[.86,.94,1.05],[1.08,.94,.68],[1.2,.62,.4],[.5,.7,1.25]],sun10=new THREE.Vector3(),sunAt=-1;
  function light10(u){
    if(sunAt!==S.time){sunAt=S.time;sun10.copy(S.sun.position).normalize().transformDirection(S.camera.matrixWorldInverse);}
    u.sunView.value.copy(sun10);var c=RIM10[S.tod];
    if(S.bs&&S.bs.sanctum)c=[.55,.85,1.3];
    u.rimColor.value.setRGB(c[0],c[1],c[2]);
  }
  function act10(sd,name,power,dur){
    if(!sd||!sd.g)return;
    sd.g.userData.spr.userData.motion.play(name,power,dur);
    if(sd.live)sd.live.userData.motion.play(name,power,dur);
  }
  function aura10(sd,hex){
    if(!sd||!sd.g)return;
    [sd.g.userData.spr,sd.live].forEach(function(o){if(o)o.userData.motion.u.auraColor.value.setHex(hex).convertSRGBToLinear();});
  }
  function fx10(){return S.quality!=='eco'&&S.renderer.type==='webgl';}
  global.speciesTypes10=function(id){return (speciesOf(id)||{}).types||[];};
  function tickMon(grp, t, dt, hover) {
    var u = grp.userData; if (!u.spr || u.frozen) return;
    var b = Math.sin(t * 2.3 + u.phase), k = u.size, mo = u.spr.userData.motion, q = mo.step(dt);
    var sx = (u.sx === undefined ? 1 : u.sx) * q.grow, sy = (u.sy === undefined ? 1 : u.sy) * q.grow;
    light10(mo.u);
    u.spr.scale.set((u.flip ? -1 : 1) * k * (1 - .008 * b) * sx, k * (1 + .018 * b) * sy,
      k * (1 + .025 * b) * Math.min(sx, sy));
    u.spr.userData.turn = Math.sin(t * 1.45 + u.phase) * (S.bs ? .056 : .04);
    u.spr.userData.roll = q.topple * (u.back ? 1 : -1);
    var lift = (hover || 0) + (u.flying ? 0.5 + 0.18 * Math.sin(t * 2 + u.phase) : 0) * (1 - Math.min(1, q.topple)) + (u.hop || 0) + q.hop * k + Math.sin(Math.min(1.5, q.topple)) * k * .2;
    u.spr.position.x = q.fwd * k * .5 * (u.back ? 1 : -1);
    u.spr.position.y = lift - .023 * u.spr.scale.y;
    var s = 1 - Math.min(0.48, lift * .22);
    u.shadow.scale.set(k * .84 * s * sx, 1, k * .46 * s * sx);
    if (u.spark) {
      var a = u.spark.geometry.attributes.position, N = a.count;
      for (var i = 0; i < N; i++) {
        var ph = i / N * TAU + t * (0.7 + (i % 3) * 0.2), rr = u.sparkR * (0.7 + 0.4 * ((i * 37) % 10) / 10);
        a.setXYZ(i, Math.cos(ph) * rr, lift + k * (0.5 + 0.5 * Math.sin(t * 1.5 + i * 1.7)), Math.sin(ph) * rr * 0.5);
      }
      a.needsUpdate = true;
    }
  }
  /* Nhân vật 2.5D (huấn luyện viên / NPC; hỗ trợ 4 hướng x 3 khung bước đi) */
  function makeFigure(seed, o) {
    o = o || {}; var key = 'fig|' + seed + '|' + (o.kind || '') + (o.shirt || ''), tex = trainerTex(seed, o), grp = new THREE.Group();
    var mat, frames = null;
    if (o.animated) {
      frames = {
        down: [trainerTex(seed, Object.assign({}, o, { dir: 'down', frame: 0 })), trainerTex(seed, Object.assign({}, o, { dir: 'down', frame: 1 })), trainerTex(seed, Object.assign({}, o, { dir: 'down', frame: 2 }))],
        up:   [trainerTex(seed, Object.assign({}, o, { dir: 'up',   frame: 0 })), trainerTex(seed, Object.assign({}, o, { dir: 'up',   frame: 1 })), trainerTex(seed, Object.assign({}, o, { dir: 'up',   frame: 2 }))],
        side: [trainerTex(seed, Object.assign({}, o, { dir: 'side', frame: 0 })), trainerTex(seed, Object.assign({}, o, { dir: 'side', frame: 1 })), trainerTex(seed, Object.assign({}, o, { dir: 'side', frame: 2 }))]
      };
      mat = new THREE.MeshBasicMaterial({ map: frames.down[0], transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false });
      if (TODS[S.tod]) { var tc = TODS[S.tod].tint; mat.color.setRGB(tc[0], tc[1], tc[2]); }
      S.tintMats.push(mat);
    } else {
      mat = texCache[key + '|mat'];
      if (!mat) {
        mat = texCache[key + '|mat'] = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false });
        mat.userData = { shared: true }; TINT_MATS.push(mat);
        if (TODS[S.tod]) { var tc2 = TODS[S.tod].tint; mat.color.setRGB(tc2[0], tc2[1], tc2[2]); }
      }
    }
    var h = o.height || 1.9, spr = new THREE.Mesh(FIG_GEO, mat); spr.scale.set(h * 0.87, h, 1); spr.userData.billboard = true; spr.userData.footDepth = true; spr.userData.zBias = -1.4; spr.frustumCulled = false;
    var sh = new THREE.Mesh(SHADOW_GEO, shadowMat()); sh.scale.set(h * 0.5, 1, h * 0.28); sh.position.y = 0.04; sh.renderOrder=2; sh.userData.zBias = -0.9;
    grp.add(sh, spr); grp.userData = { isFig: true, spr: spr, shadow: sh, h: h, phase: Math.random() * 6, walk: 0, flip: false, frames: frames, dir: 'down' };
    S.billboards.push(spr); return grp;
  }
  function tickFigure(grp, t, dt, moving) {
    var u = grp.userData, w = moving ? 1 : 0; u.walk = lerp(u.walk, w, Math.min(1, dt * 8));
    if (u.frames) {
      var d = u.dir || 'down', kd = (d === 'left' || d === 'right') ? 'side' : d;
      var seq = [1, 0, 2, 0], fr = moving ? seq[Math.floor(t * 9) % 4] : 0;
      var targetTex = u.frames[kd][fr];
      if (u.spr.material.map !== targetTex) { u.spr.material.map = targetTex; u.spr.material.needsUpdate = true; }
      u.flip = (d === 'left');
    }
    var bob = Math.abs(Math.sin(t * 11 + u.phase)) * 0.12 * u.walk, br = Math.sin(t * 2 + u.phase) * 0.02 * (1 - u.walk);
    u.spr.rotation.z = Math.sin(t*14)*.045*u.walk;
    u.shadow.scale.x=u.h*(.5-bob*.5);
    u.spr.position.y = bob; u.spr.scale.y = u.h * (1 + br - 0.03 * u.walk * Math.sin(t * 22));
    u.spr.scale.x = (u.flip ? -1 : 1) * u.h * 0.87 * (1 + 0.03 * u.walk * Math.sin(t * 22));
  }
  function addAnim(fn) { S.ticks.push(fn); }

  /* Vầng hào quang / cột sáng dạng additive */
  function glowQuad(color, size, opacity, flat) {
    var m = new THREE.Mesh(UNIT_QUAD, new THREE.MeshBasicMaterial({ map: glowTex(), color: color, transparent: true, opacity: opacity === undefined ? 0.8 : opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.scale.set(size, size, 1);
    if (flat) m.rotation.x = -PI / 2; else { m.userData.billboard = true; S.billboards.push(m); }
    m.userData.zBias = flat ? -0.8 : -0.5; return m;
  }
  function beam(color, r, hgt, opacity) {
    var g = new THREE.CylinderGeometry(r, r * 1.5, hgt, 10, 1, true); g.translate(0, hgt / 2, 0);
    var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: opacity || 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.userData.zBias = -0.2; return m;
  }
  function addBillboardYaw() {
    var y = S.camYaw;
    for (var i = 0; i < S.billboards.length; i++) {
      var b=S.billboards[i];
      if(b.userData.label || S.map && b.userData.footDepth)b.quaternion.copy(S.camera.quaternion);
      else if (b.userData.releaseForm && b.parent) {
        // Căn trục nhìn từng cá thể để phần nổi không làm lệch khuôn mặt
        // ở rìa khung hình, kể cả khi máy quay tiến gần trong trận.
        var at = b.parent.position, cp = S.camera.position;
        var dx = cp.x - at.x, dz = cp.z - at.z, dy = cp.y - at.y - b.position.y - b.scale.y * .5;
        var pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.25, .76);
        b.rotation.set(-pitch * .88, Math.atan2(dx, dz) + (b.userData.turn || 0), b.userData.roll || 0, 'YXZ');
      } else b.rotation.y=y;
    }
  }

  /* ------------------------------------------------------------------ */
  /* 8. CHẾ ĐỘ 1 — BẢN ĐỒ CHỮ S 64 TỈNH (VIETNAM_MAP_25D)                */
  /* ------------------------------------------------------------------ */
  var MODES = {};
  var MAPK = 6;
  var REGION_COL = { dong_bang_song_hong: 0x93d46a, dong_bac_bo: 0x58a867, tay_bac_bo: 0x7d9a6a, bac_trung_bo: 0xa8c768, nam_trung_bo: 0xd2b25e, tay_nguyen: 0x6aa656, dong_nam_bo: 0xc9b56a, dong_bang_song_cuu_long: 0x66d68e };
  var ELEV_BY_BIOME = { terraced_highland: 2.6, limestone_cave_forest: 1.8, basalt_pine_plateau: 2.2, ancient_pagoda_mountain: 1.4, karst_bay: 1.0, imperial_citadel: 0.6, coastal_sand_island: 0.35, metropolis_port: 0.4, mekong_floating_wetland: 0.2, ancient_capital: 0.35 };
  function provList() { return global.PKVN_PROVINCES || []; }
  function provById(id) { return (global.PKVN_PROVINCE_BY_ID && global.PKVN_PROVINCE_BY_ID[id]) || provList().filter(function (p) { return p.id === id; })[0] || null; }
  function pXZ(p) { return [(p.lng - 105.8) * MAPK, -(p.lat - 16) * MAPK]; }
  function elevOf(p) {
    var e = ELEV_BY_BIOME[p.biome]; if (e === undefined) e = 0.6;
    if (p.regionId === 'tay_bac_bo') e += 1.2; else if (p.regionId === 'tay_nguyen') e += 0.5; else if (p.regionId === 'dong_bac_bo') e += 0.3; else if (p.regionId === 'bac_trung_bo') e += 0.15;
    return e;
  }
  var SEA_SHELF = 0x308998, SEA_DEEP = 0x1565a6, SEA_NEAR = 0x69b5b1;

  MODES.VIETNAM_MAP_25D = {
    enter: function (pl) {
      var P = provList(), n = P.length, g = S.group, i, j, MS = S.map = {
        pl: pl || {}, provs: P, xz: [], rad: [], top: [], elev: [], idx: {}, labels: [], hover: -1, sel: -1, selRing: null,
        cam: { tx: 8, tz: 4.5, dist: 166, yaw: 0, pitch: 1.12, gx: 8, gz: 4.5, gd: 166, gyaw: 0, gp: 1.12 }, drag: null, dyn: null, sea: null, flags: [], t0: 0
      };
      S.fogRange = [220, 340]; applyTOD(pl && pl.timeOfDay !== undefined ? pl.timeOfDay : S.tod);
      for (i = 0; i < n; i++) { MS.xz[i] = pXZ(P[i]); MS.idx[P[i].id] = i; MS.elev[i] = elevOf(P[i]); }
      for (i = 0; i < n; i++) {
        var nn = 1e9; for (j = 0; j < n; j++) if (j !== i) { var dx = MS.xz[i][0] - MS.xz[j][0], dz = MS.xz[i][1] - MS.xz[j][1], d = Math.sqrt(dx * dx + dz * dz); if (d < nn) nn = d; }
        MS.rad[i] = clamp(nn * 0.5, 0.42, 1.5); MS.top[i] = 0.3 + MS.elev[i] * 0.55;
      }
      /* --- nền đất liền (metaball theo 64 tỉnh) --- */
      var R2 = 2.5 * 2.5, x0 = -22, x1 = 40, z0 = -46, z1 = 50, cs = 0.65, nx = Math.ceil((x1 - x0) / cs), nz = Math.ceil((z1 - z0) / cs);
      var px = MS.xz.map(function (q) { return q[0]; }), pz = MS.xz.map(function (q) { return q[1]; }), regC = P.map(function (p) { return rgb(REGION_COL[p.regionId] || 0x8cc66a); });
      function fieldAt(x, z, wantCol) {
        var F = 0, E = 0, cr = 0, cg = 0, cb = 0;
        for (var k = 0; k < n; k++) {
          var ddx = x - px[k], ddz = z - pz[k], d2 = ddx * ddx + ddz * ddz; if (d2 > R2 * 9) continue;
          var w = Math.exp(-d2 / R2); F += w; E += w * MS.elev[k]; if (wantCol) { cr += w * regC[k][0]; cg += w * regC[k][1]; cb += w * regC[k][2]; }
        }
        return wantCol ? [F, F > 1e-6 ? E / F : 0, F > 1e-6 ? cr / F : 0.5, F > 1e-6 ? cg / F : 0.6, F > 1e-6 ? cb / F : 0.5] : F;
      }
      var vN = (nx + 1) * (nz + 1), LP = new Float32Array(vN * 3), LC = new Float32Array(vN * 3), LF = new Float32Array(vN), vi = 0, ix, iz;
      for (iz = 0; iz <= nz; iz++) for (ix = 0; ix <= nx; ix++) {
        var x = x0 + ix * cs, z = z0 + iz * cs, f = fieldAt(x, z, true), F = f[0], land = smooth(0.12, 0.55, F);
        var hgt = land * (0.18 + 0.12 * f[1]) - (1 - smooth(0.12, 0.4, F)) * 0.3;
        var base = [f[2] * (0.92 + 0.12 * vnoise(x * 0.7, z * 0.7, 5)), f[3] * (0.92 + 0.12 * vnoise(x * 0.7, z * 0.7, 6)), f[4] * 0.95];
        var col = mixc(base, 0xe9dba4, 1 - smooth(0.3, 0.5, F)); col = mixc(col, SEA_SHELF, 1 - smooth(0.1, 0.3, F));
        LP[vi * 3] = x; LP[vi * 3 + 1] = hgt; LP[vi * 3 + 2] = z; LC[vi * 3] = col[0]; LC[vi * 3 + 1] = col[1]; LC[vi * 3 + 2] = col[2]; LF[vi] = F; vi++;
      }
      var LI = [];
      for (iz = 0; iz < nz; iz++) for (ix = 0; ix < nx; ix++) {
        var a = iz * (nx + 1) + ix, b = a + 1, c = a + nx + 1, d = c + 1;
        if (Math.max(LF[a], LF[b], LF[c], LF[d]) < 0.15) continue;
        LI.push(a, c, b, b, c, d);
      }
      var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(LP, 3)); lg.setAttribute('color', new THREE.BufferAttribute(LC, 3)); lg.setIndex(LI); lg.computeVertexNormals();
      lg = lg.toNonIndexed(); lg.computeVertexNormals(); var land = new THREE.Mesh(lg, v9Stone({vertexColors:true},false)); land.frustumCulled = false; g.add(land);
      /* --- biển Đông (gợn sóng) --- */
      var sx0 = -170, sx1 = 190, sz0 = -155, sz1 = 155, sc = 3, snx = Math.ceil((sx1 - sx0) / sc), snz = Math.ceil((sz1 - sz0) / sc), sN = (snx + 1) * (snz + 1);
      var SP = new Float32Array(sN * 3), SC = new Float32Array(sN * 3), SB = new Float32Array(sN * 3), SF = new Float32Array(sN); vi = 0;
      for (iz = 0; iz <= snz; iz++) for (ix = 0; ix <= snx; ix++) {
        var xx = sx0 + ix * sc, zz = sz0 + iz * sc, ff = fieldAt(xx, zz, false), sc2 = mixc(mixc(0x052544,0x126f86,0.18 + 0.66 * vnoise(xx*0.035,zz*0.035,27)), SEA_SHELF, smooth(0.01, 0.2, ff)); sc2 = mixc(sc2, SEA_NEAR, smooth(0.2, 0.5, ff));
        SP[vi * 3] = xx; SP[vi * 3 + 1] = -0.05; SP[vi * 3 + 2] = zz; SB[vi * 3] = sc2[0]; SB[vi * 3 + 1] = sc2[1]; SB[vi * 3 + 2] = sc2[2]; SC[vi * 3] = sc2[0]; SC[vi * 3 + 1] = sc2[1]; SC[vi * 3 + 2] = sc2[2]; SF[vi] = ff; vi++;
      }
      var SI = [];
      for (iz = 0; iz < snz; iz++) for (ix = 0; ix < snx; ix++) {
        var sa = iz * (snx + 1) + ix, sb = sa + 1, sc3 = sa + snx + 1, sd = sc3 + 1;
        
        SI.push(sa, sc3, sb, sb, sc3, sd);
      }
      var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(SP, 3)); sg.setAttribute('color', new THREE.BufferAttribute(SC, 3)); var SN = new Float32Array(sN * 3); for (var kn = 0; kn < sN; kn++) SN[kn * 3 + 1] = 1; sg.setAttribute('normal', new THREE.BufferAttribute(SN, 3)); sg.setIndex(SI);
      var sea = new THREE.Mesh(sg,v9Water({vertexColors:true}));
      shimmer(MS,sea.material,sg,function(i){return 1.07-4.3*SF[i];},.79); sea.frustumCulled = false; sea.userData.seaMat = true; g.add(sea);
      // Lưới hải đồ và hoa gió phía đông, nằm dưới các đảo.
      var chart = new Builder(), ink = 0x23617b;
      for (var mer = -140; mer <= 140; mer += 12) {
        chart.strip(mer,0.012,-145,mer,0.012,145,0.045,ink);
        chart.strip(-150,0.012,mer,150,0.012,mer,0.045,ink);
      }
      for (var bearing=0; bearing<64; bearing++) {
        var rad=bearing*TAU/64, nextRad=(bearing+1)*TAU/64;
        function compass(a,r){return [60+Math.sin(a)*r,-24-Math.cos(a)*r];}
        var ca=compass(rad,8), cb=compass(nextRad,8), cc2=compass(rad,bearing%8?7.6:0);
        chart.strip(ca[0],0.04,ca[1],cb[0],0.04,cb[1],0.09,0x568e95);
        chart.strip(cc2[0],0.05,cc2[1],ca[0],0.05,ca[1],bearing%8?0.08:0.16,bearing===0?0xffd386:0x639ba2);
      }
      g.add(chart.mesh('basic'));
      MS.sea = { geo: sg, P: SP, C: SC, B: SB, n: sN };
      /* --- 64 khối tỉnh extruded + núi / cây trang trí --- */
      var B = new Builder(), B2 = new Builder(), BR = new Builder(), r = rng(7);
      for (i = 0; i < n; i++) {
        var p = P[i], e = MS.elev[i], rc = REGION_COL[p.regionId] || 0x8cc66a, rad = MS.rad[i], top = MS.top[i];
        var side = mixc(shadec(rc, 0.66), 0x6a5a48, clamp((e - 1.2) * 0.18, 0, 0.5)), topc = mixc(shadec(rc, 1.08), 0xeff2f5, clamp((e - 2.7) * 0.5, 0, 0.45));
        B.push().at(MS.xz[i][0], -0.18, MS.xz[i][1]).ry(PI / 6).cyl(rad * 1.12, rad * 1.1, 0.2, 6, 0x3b3a30, 0x4d4b3e); B.pop(); B.push().at(MS.xz[i][0], -0.14, MS.xz[i][1]).ry(PI / 6).cyl(rad, rad * 0.86, top + 0.14, 6, side, topc);
        B.pop();
        B.push().at(MS.xz[i][0], top, MS.xz[i][1]);
        // Viền ngọc mỏng và cột mốc sân bay
        B.push().ry(PI / 6).cyl(rad*.875,rad*.859,.055,6,0x95e9ca,topc).pop();
        if(p.hasAirport){
          B.push().at(rad*.55,.055,0).cyl(.13,.12,.56,6,0x215173,0xffffff)
            .at(0,.56,0).cyl(.2,.19,.13,6,0xf17b42,0xffdf82)
            .at(0,.13,0).cone(.17,.19,6,0xffbb45,0xffeaab).pop();
        }
        if (e >= 1.2) {
          var np = e > 2.2 ? 3 : 2;
          for (j = 0; j < np; j++) { var an = r() * TAU, dd = rad * 0.35 * r(), ph = (0.5 + e * 0.3) * (0.7 + r() * 0.6); B.push().at(Math.cos(an) * dd, 0, Math.sin(an) * dd).cone(rad * (0.28 + r() * 0.1), ph, 5, 0x7b6d5d, e > 2.2 ? 0xf3f6fa : 0x9b8a72).pop(); }
        } else {
          var nt = 2 + ((r() * 2) | 0);
          for (j = 0; j < nt; j++) { var an2 = r() * TAU, d2 = rad * (0.2 + 0.5 * r()); B.push().at(Math.cos(an2) * d2, 0, Math.sin(an2) * d2).cyl(0.04, 0.04, 0.12, 4, 0x6b4a2b).at(0, 0.1, 0).cone(0.16, 0.38, 5, 0x2d8a4a, 0x4fb862).pop(); }
          if (p.biome === 'metropolis_port' || p.biome === 'ancient_capital') { for (j = 0; j < 3; j++) B.push().at((r() - 0.5) * rad, 0, (r() - 0.5) * rad).box(0.18, 0.3 + r() * 0.5, 0.18, 0xd8d2c4, 0xf4efe4).pop(); }
          if (p.biome === 'coastal_sand_island' || p.biome === 'karst_bay') { B.push().at(rad * 0.3, 0, rad * 0.2).cone(0.25, 0.7, 4, 0x7a8a6a, 0x9fb489).pop(); }
        }
        B.pop();
        (p.neighbors || []).forEach(function (nid) {
          var jj = MS.idx[nid]; if (jj === undefined || jj < i) return;
          B2.strip(MS.xz[i][0], 0.1, MS.xz[i][1], MS.xz[jj][0], 0.1, MS.xz[jj][1], 0.14, 0xf0d28a);
          if (p.hasRailway && P[jj].hasRailway) {
            var rx0 = MS.xz[i][0], rz0 = MS.xz[i][1], rx1 = MS.xz[jj][0], rz1 = MS.xz[jj][1];
            var rdx = rx1 - rx0, rdz = rz1 - rz0, rlen = Math.hypot(rdx, rdz) || 1;
            var nxr = -rdz / rlen, nzr = rdx / rlen, ry = 0.39;
            BR.strip(rx0 + nxr * 0.06, ry, rz0 + nzr * 0.06, rx1 + nxr * 0.06, ry, rz1 + nzr * 0.06, 0.052, 0x573824);
            BR.strip(rx0 - nxr * 0.06, ry, rz0 - nzr * 0.06, rx1 - nxr * 0.06, ry, rz1 - nzr * 0.06, 0.052, 0x573824);
            var nTies = Math.max(3, Math.floor(rlen / 0.26));
            for (var ti = 1; ti < nTies; ti++) {
              var u = ti / nTies, tx = lerp(rx0, rx1, u), tz = lerp(rz0, rz1, u);
              BR.strip(tx - nxr * 0.11, ry - 0.01, tz - nzr * 0.11, tx + nxr * 0.11, ry - 0.01, tz + nzr * 0.11, 0.055, 0x6b4a2b);
            }
          }
        });
      }
      g.add(B.mesh('l')); g.add(B2.mesh('basic', { bias: 0.1 }));
      if (BR.count()) g.add(BR.mesh('basic', { bias: -0.15 }));
      /* --- Hoàng Sa, Trường Sa, Phú Quốc, Côn Đảo --- */
      var BI = new Builder(), flagGrp = new THREE.Group(); g.add(flagGrp);
      function archipelago(cx, cz, count, spread, seed, name) {
        var rr = rng(seed), main = null;
        for (var k = 0; k < count; k++) {
          var an = k / count * TAU + rr(), dd = k === 0 ? 0 : spread * (0.4 + 0.6 * rr()), ix2 = cx + Math.cos(an) * dd, iz2 = cz + Math.sin(an) * dd * 0.8, rd = k === 0 ? 1.3 : 0.5 + rr() * 0.5;
          BI.push().at(ix2, -0.15, iz2).cyl(rd, rd * 0.85, 0.3, 8, 0xdcc88a, 0xf2e3a8);
          BI.at(0, 0.3, 0).cyl(rd * 0.72, rd * 0.62, 0.1, 8, 0x5fae52, 0x7fcf6a).pop();
          if (k === 0) main = [ix2, iz2];
          for (var q = 0; q < 2; q++) BI.push().at(ix2 + (rr() - 0.5) * rd, 0.15, iz2 + (rr() - 0.5) * rd).ry(rr() * TAU).cyl(0.035, 0.03, 0.55, 4, 0x7a5a38).at(0, 0.55, 0).cone(0.28, 0.14, 6, 0x2f9a4a, 0x56c466).pop();
        }
        var pole = [[main[0] + 0.2, main[1] - 0.1], [main[0] - 0.7, main[1] + 0.3]];
        pole.forEach(function (pp, kk) {
          BI.push().at(pp[0], 0.15, pp[1]).cyl(0.03, 0.03, 2.6, 5, 0xe8e8e8).at(0, 2.45, 0).sphere(0.07, 5, 3, 0xffd23a).pop();
          var f = makeFlag(1.25, 0.84, { phase: kk * 1.3 + seed }); f.position.set(pp[0] + 0.03, 1.7, pp[1]); flagGrp.add(f); MS.flags.push(f);
        });
        var gl = glowQuad(0xffd23a, 7.5, 0.55, true); gl.position.set(cx, 0.22, cz); g.add(gl); MS.glows = (MS.glows || []).concat([gl]);
        var lb = makeLabel(name, { height: 0.9, color: '#ffe27a', border: 'rgba(218,37,29,0.95)' }); lb.position.set(cx, 3.6, cz); g.add(lb); S.billboards.push(lb);
        MS.archipelagos=MS.archipelagos||[];
        var mk2 = makeLabel('★ Chủ quyền Việt Nam', { height: 0.5, color: '#ffffff', bg: 'rgba(218,37,29,0.85)', border: '#ffde00' }); mk2.position.set(cx, 2.7, cz); g.add(mk2); S.billboards.push(mk2);
        MS.archipelagos.push({name:lb,sub:mk2});
      }
      archipelago(27, -5, 8, 3.6, 11, 'Quần đảo Hoàng Sa');
      archipelago(32, 34, 11, 5.2, 29, 'Quần đảo Trường Sa');
      [[-11, 34.8, 1.5, 'Phú Quốc'], [4.8, 44, 0.6, 'Côn Đảo'], [8.2, -14.6, 0.5, 'Cát Bà'], [7.2, 9.6, 0.5, 'Lý Sơn']].forEach(function (o2) {
        BI.push().at(o2[0], -0.15, o2[1]).cyl(o2[2], o2[2] * 0.85, 0.34, 8, 0xdcc88a, 0x6fbf5c).pop();
        BI.push().at(o2[0], 0.19, o2[1]).cone(o2[2] * 0.45, o2[2] * 0.7, 5, 0x3b8f4f, 0x5fbf6a).pop();
        var l2 = makeLabel(o2[3], { height: 0.42, size: 26 }); l2.position.set(o2[0], 1.6, o2[1]); l2.userData.zoomLabel = true; g.add(l2); S.billboards.push(l2); MS.labels.push({ m: l2, x: o2[0], z: o2[1] });
      });
      g.add(BI.mesh('l'));
      var sl = makeLabel('BIỂN ĐÔNG', { height: 2.0, size: 40, bg: null, color: 'rgba(235,250,255,0.85)' }); sl.position.set(38, 0.8, 12); g.add(sl); S.billboards.push(sl); MS.seaText=sl;
      /* --- nhãn tỉnh (hiện khi zoom gần) --- */
      for (i = 0; i < n; i++) {
        var lm = makeLabel(P[i].name.replace(/\s*\(kèm.*$/i,''), { height: 0.52, size: 28, bg: 'rgba(5,31,49,.93)', border: P[i].hasAirport ? '#ffc268' : '#64dbcb', color: P[i].hasAirport ? '#ffe79e' : '#ecffff' }); lm.position.set(MS.xz[i][0], MS.top[i] + 1.0, MS.xz[i][1]); lm.visible = false; g.add(lm); S.billboards.push(lm); MS.labels.push({ m: lm, x: MS.xz[i][0], z: MS.xz[i][1], i: i });
      }
      MS.dyn = new THREE.Group(); g.add(MS.dyn);
      MODES.VIETNAM_MAP_25D.rebuildDyn();
      var cp = MS.idx[MS.pl.currentProvinceId];
      
      this.camUpdate(0, true);
    },
    /* phần động: huấn luyện viên, cột sáng cúp vàng, cầu vồng Vô Địch Thế Giới */
    rebuildDyn: function () {
      var MS = S.map; if (!MS) return;
      disposeObj(MS.dyn); while (MS.dyn.children.length) MS.dyn.remove(MS.dyn.children[0]);
      S.billboards = S.billboards.filter(function (b) { return !b.userData.dynMap; });
      MS.cups = []; MS.rings = []; MS.rainbow = null; MS.trainer = null;
      var d = MS.dyn, pl = MS.pl, i;
      var cur = MS.idx[pl.currentProvinceId];
      if (cur !== undefined) {
        var tr = makeFigure('player', { kind: 'non', height: 2.6, pack: true, shirt: '#c4262e' }); tr.position.set(MS.xz[cur][0], MS.top[cur], MS.xz[cur][1]); d.add(tr); tr.userData.spr.userData.dynMap = true; MS.trainer = tr; MS.trainerPos = tr.position.clone();
        var ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 28), new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        ring.rotation.x = -PI / 2; ring.position.set(MS.xz[cur][0], MS.top[cur] + 0.06, MS.xz[cur][1]); ring.userData.zBias = -0.3; d.add(ring); MS.rings.push(ring); MS.curRing = ring;
        var lbl = makeLabel('📍 ' + (pl.trainerName || 'Bạn') + ' • ' + provList()[cur].name, { height: 0.5, size: 26, color: '#fff2a8' }); lbl.position.set(MS.xz[cur][0], MS.top[cur] + 3.6, MS.xz[cur][1]); lbl.userData.dynMap = true; d.add(lbl); S.billboards.push(lbl);
      }
      var tids = (pl.tournamentProvinceIds || S.tournamentIds || []).slice();
      tids.forEach(function (t, k) {
        var pid = typeof t === 'object' ? (t.provinceId || t.id) : t, tier = (typeof t === 'object' && t.tier) || (S.tournamentTiers && S.tournamentTiers[pid]) || 'C', ii = MS.idx[pid]; if (ii === undefined) return;
        var hi = tier === 'S' || tier === 'A', col = hi ? 0xc77dff : 0xffd23a, cb = new Builder();
        cb.cyl(0.32, 0.16, 0.18, 8, 0xb8860b, 0xffe27a); cb.at(0, 0.18, 0).cyl(0.07, 0.07, 0.35, 6, 0xdaa520);
        cb.at(0, 0.35, 0).cyl(0.16, 0.5, 0.2, 8, 0xdaa520, 0xffe27a, true); cb.at(0, 0.2, 0).cyl(0.5, 0.58, 0.55, 10, 0xf2c230, 0xffe98a);
        cb.push().at(0.58, 0.28, 0).cyl(0.16, 0.16, 0.08, 6, 0xdaa520).pop(); cb.push().at(-0.58, 0.28, 0).cyl(0.16, 0.16, 0.08, 6, 0xdaa520).pop();
        var cup = cb.mesh('basic'), cg = new THREE.Group(); cup.scale.set(1.4, 1.4, 1.4); cg.add(cup);
        var bm = beam(col, 0.42, 14, 0.3); cg.add(bm); var gq = glowQuad(col, 3.4, 0.7, false); gq.position.y = 1.3; gq.userData.dynMap = true; cg.add(gq);
        cg.position.set(MS.xz[ii][0], MS.top[ii] + 2.6, MS.xz[ii][1]); d.add(cg); MS.cups.push({ g: cg, cup: cup, beam: bm, ph: k * 1.7, y0: cg.position.y, glow: gq });
        var lb2 = makeLabel('🏆 Giải ' + tier, { height: 0.46, size: 24, color: hi ? '#e8c8ff' : '#ffe9a0' }); lb2.position.set(MS.xz[ii][0], MS.top[ii] + 5.0, MS.xz[ii][1]); lb2.userData.dynMap = true; d.add(lb2); S.billboards.push(lb2);
      });
      var wid = pl.worldChampionshipProvinceId || S.worldId, wi = MS.idx[wid];
      if (wi !== undefined) {
        var rb = new THREE.Group(), cols = [0xff3b30, 0xff9500, 0xffd60a, 0x34c759, 0x32ade6, 0x5856d6, 0xaf52de];
        cols.forEach(function (c, k) {
          var arc = new THREE.Mesh(new THREE.TorusGeometry(5.2 + k * 0.28, 0.14, 4, 28, PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, fog: false })); arc.userData.zBias = -0.4; rb.add(arc);
        });
        rb.position.set(MS.xz[wi][0], MS.top[wi] + 0.2, MS.xz[wi][1]); d.add(rb); MS.rainbow = rb;
        cols.forEach(function (c, k) { var b2 = beam(c, 0.18 + k * 0.1, 18, 0.22); b2.position.set(MS.xz[wi][0], MS.top[wi], MS.xz[wi][1]); b2.userData.wc = k; d.add(b2); });
        var wb = new Builder(); wb.cyl(0.4, 0.2, 0.25, 8, 0xb8860b, 0xffe27a); wb.at(0, 0.25, 0).cyl(0.1, 0.1, 0.5, 6, 0xdaa520); wb.at(0, 0.5, 0).cyl(0.7, 0.95, 0.95, 10, 0xf2c230, 0xfff0a0); wb.push().at(0.95, 0.5, 0).cyl(0.22, 0.22, 0.12, 6, 0xdaa520).pop(); wb.push().at(-0.95, 0.5, 0).cyl(0.22, 0.22, 0.12, 6, 0xdaa520).pop();
        var wcup = wb.mesh('basic'); wcup.scale.set(2.2, 2.2, 2.2); var wg = new THREE.Group(); wg.add(wcup); wg.position.set(MS.xz[wi][0], MS.top[wi] + 3.4, MS.xz[wi][1]); d.add(wg); MS.cups.push({ g: wg, cup: wcup, ph: 0, y0: wg.position.y, big: true });
        var gl2 = glowQuad(0xfff2a0, 9, 0.8, false); gl2.position.set(MS.xz[wi][0], MS.top[wi] + 4.2, MS.xz[wi][1]); gl2.userData.dynMap = true; d.add(gl2);
        var lb3 = makeLabel('🌏 GIẢI VÔ ĐỊCH THẾ GIỚI', { height: 0.8, size: 30, color: '#fff0a8', border: '#ff3b30' }); lb3.position.set(MS.xz[wi][0], MS.top[wi] + 8.6, MS.xz[wi][1]); lb3.userData.dynMap = true; d.add(lb3); S.billboards.push(lb3);
        MS.stars = new ParticlePool(160, 0.35, true, starTex()); d.add(MS.stars.points); MS.starPos = [MS.xz[wi][0], MS.top[wi], MS.xz[wi][1]];
      }
      /* tuyến đường từ tỉnh đang đứng tới các tỉnh lân cận */
      if (cur !== undefined) {
        var HB = new Builder(), cp = provList()[cur];
        (cp.neighbors || []).forEach(function (nid) { var jj = MS.idx[nid]; if (jj === undefined) return; HB.strip(MS.xz[cur][0], MS.top[cur] * 0.5 + 0.2, MS.xz[cur][1], MS.xz[jj][0], MS.top[jj] * 0.5 + 0.2, MS.xz[jj][1], 0.3, 0xffe066); });
        if (HB.count()) { var hm = HB.mesh('basic', { bias: -0.6 }); hm.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, side: THREE.DoubleSide, fog: false }); d.add(hm); }
      }
      /* Điểm nhấn bổ sung: Đàn Di Cư (cam-ngọc), Hắc Long Mạch (tím-đỏ), Chương Long Mạch (Rồng Vàng) */
      MS.outbreaks = []; MS.syndicates = []; MS.storyCol = null;
      var hl = S.mapHighlights || {};
      var obIds = pl.outbreakProvinceIds || hl.outbreakProvinceIds || [];
      obIds.forEach(function (pid, k) {
        var ii = MS.idx[pid]; if (ii === undefined) return;
        var ox = MS.xz[ii][0], oy = MS.top[ii] + 0.16, oz = MS.xz[ii][1];
        var og = new THREE.Group(); og.position.set(ox, oy, oz);
        var r1 = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.32, 24, 1, 0, PI * 1.45), new THREE.MeshBasicMaterial({ color: 0xff8c2a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        r1.rotation.x = -PI / 2; r1.userData.zBias = -0.35;
        var r2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.9, 20, 1, 0.4, PI * 1.35), new THREE.MeshBasicMaterial({ color: 0x2ee6b8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        r2.rotation.x = -PI / 2; r2.userData.zBias = -0.4;
        var gq = glowQuad(0xffaa44, 2.8, 0.55, true); gq.userData.dynMap = true;
        og.add(r1, r2, gq); d.add(og); MS.outbreaks.push({ r1: r1, r2: r2, gq: gq, ph: k * 1.3 });
        var lbo = makeLabel('🐾 Đàn Di Cư', { height: 0.42, size: 22, color: '#ffe0a8', border: '#ff8c2a' });
        lbo.position.set(ox, MS.top[ii] + 2.3, oz); lbo.userData.dynMap = true; d.add(lbo); S.billboards.push(lbo);
      });
      var syIds = pl.syndicateProvinceIds || hl.syndicateProvinceIds || [];
      syIds.forEach(function (pid, k) {
        var ii = MS.idx[pid]; if (ii === undefined) return;
        var sx = MS.xz[ii][0], sy = MS.top[ii], sz = MS.xz[ii][1];
        var bm1 = beam(0x9b30ff, 0.38, 12.5, 0.36); bm1.position.set(sx, sy, sz); d.add(bm1);
        var bm2 = beam(0xff2a4a, 0.18, 13.5, 0.32); bm2.position.set(sx, sy, sz); d.add(bm2);
        var gqs = glowQuad(0xb84dff, 3.4, 0.7, false); gqs.position.set(sx, sy + 2.2, sz); gqs.userData.dynMap = true; d.add(gqs);
        MS.syndicates.push({ b1: bm1, b2: bm2, gq: gqs, ph: k * 1.1 });
        var lbs = makeLabel('⚡ Hắc Long Mạch', { height: 0.44, size: 23, color: '#ffd0e8', border: '#c430ff' });
        lbs.position.set(sx, sy + 4.4, sz); lbs.userData.dynMap = true; d.add(lbs); S.billboards.push(lbs);
      });
      var stId = pl.storyProvinceId || hl.storyProvinceId;
      if (stId && MS.idx[stId] !== undefined) {
        var si = MS.idx[stId], stx = MS.xz[si][0], sty = MS.top[si], stz = MS.xz[si][1];
        var bms = beam(0xffd23a, 0.5, 16.5, 0.42); bms.position.set(stx, sty, stz); d.add(bms);
        var dRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffe46b, transparent: true, opacity: 0.9, fog: false }));
        dRing.position.set(stx, sty + 2.4, stz); dRing.rotation.x = 0.65; d.add(dRing);
        var gqd = glowQuad(0xffe87a, 4.4, 0.78, false); gqd.position.set(stx, sty + 2.6, stz); gqd.userData.dynMap = true; d.add(gqd);
        MS.storyCol = { bm: bms, ring: dRing, gq: gqd, y0: sty + 2.4 };
        var lbd = makeLabel('🐉 Chương Long Mạch', { height: 0.5, size: 25, color: '#fff3ad', border: '#ffd23a' });
        lbd.position.set(stx, sty + 5.4, stz); lbd.userData.dynMap = true; d.add(lbd); S.billboards.push(lbd);
      }
    },
    update: function (t, dt) {
      var MS = S.map; if (!MS) return;
      var sea = MS.sea, P = sea.P, C = sea.C, B = sea.B, a = sea.geo.attributes, k;
      for (k = 0; k < sea.n; k++) {
        var x = P[k * 3], z = P[k * 3 + 2], w = Math.sin(x * 0.45 + t * 1.3) * 0.5 + Math.cos(z * 0.38 + t * 1.0) * 0.5;
        P[k * 3 + 1] = -0.05 + w * 0.05; var sh = 1 + w * 0.035;
        C[k * 3] = B[k * 3] * sh; C[k * 3 + 1] = B[k * 3 + 1] * sh; C[k * 3 + 2] = B[k * 3 + 2] * sh;
      }
      a.position.needsUpdate = true; a.color.needsUpdate = true;
      for (k = 0; k < MS.flags.length; k++) MS.flags[k].userData.update(t);
      if (MS.glows) MS.glows.forEach(function (gq, i) { gq.material.opacity = 0.45 + 0.2 * Math.sin(t * 2 + i); });
      if (MS.curRing) { var s = 1 + 0.25 * Math.sin(t * 3); MS.curRing.scale.set(s, s, 1); MS.curRing.material.opacity = 0.55 + 0.35 * Math.sin(t * 3); }
      if (MS.trainer) tickFigure(MS.trainer, t, dt, false);
      if (MS.trainer && MS.trainerPos) MS.trainer.userData.spr.position.y += Math.max(0, Math.sin(t * 2.2)) * 0.15;
      (MS.cups || []).forEach(function (c) { c.g.rotation.y = t * 1.2 + c.ph; c.g.position.y = c.y0 + Math.sin(t * 1.8 + c.ph) * 0.25; if (c.beam) c.beam.material.opacity = 0.22 + 0.1 * Math.sin(t * 4 + c.ph); if (c.glow) c.glow.scale.setScalar(3.2 + 0.4 * Math.sin(t * 3 + c.ph)); });
      (MS.outbreaks || []).forEach(function (ob) { ob.r1.rotation.z = t * 1.8 + ob.ph; ob.r2.rotation.z = -t * 2.4 - ob.ph; ob.gq.scale.setScalar(2.6 + 0.4 * Math.sin(t * 3 + ob.ph)); });
      (MS.syndicates || []).forEach(function (sy) { sy.b1.material.opacity = 0.28 + 0.14 * Math.sin(t * 4.2 + sy.ph); sy.b2.material.opacity = 0.24 + 0.14 * Math.cos(t * 5 + sy.ph); sy.gq.scale.setScalar(3.2 + 0.5 * Math.sin(t * 3.5 + sy.ph)); });
      if (MS.storyCol) { MS.storyCol.ring.rotation.y = t * 1.6; MS.storyCol.ring.rotation.z = Math.sin(t * 1.3) * 0.35; MS.storyCol.ring.position.y = MS.storyCol.y0 + Math.sin(t * 2.2) * 0.35; MS.storyCol.bm.material.opacity = 0.34 + 0.12 * Math.sin(t * 3.2); }
      if (MS.rainbow) { MS.rainbow.children.forEach(function (ch, i) { ch.material.opacity = 0.7 + 0.2 * Math.sin(t * 2 + i * 0.5); }); }
      if (MS.stars) {
        if (Math.random() < 0.7) { var sp = MS.starPos, an = Math.random() * TAU, rr = 0.5 + Math.random() * 2.6, cc = [0xffe066, 0xff9ad8, 0x9ad8ff, 0xb6ff9a][(Math.random() * 4) | 0]; MS.stars.emit(sp[0] + Math.cos(an) * rr, sp[1] + 0.5, sp[2] + Math.sin(an) * rr, 0, 1.6 + Math.random() * 1.8, 0, 2.2 + Math.random(), cc, 0); }
        MS.stars.update(dt);
      }
      this.camUpdate(dt);
      // Ưu tiên vị trí hiện tại, điểm chọn, sự kiện, sân bay rồi các tỉnh khác.
      var cam = S.camera, v = new THREE.Vector3(), taken = [], cur = MS.idx[MS.pl.currentProvinceId];
      cam.updateMatrixWorld();
      var unit = 2 * Math.tan(cam.fov * PI / 360) / Math.max(S.h,1);
      function place(m,h,idx) {
        m.visible=false;
        v.copy(m.position).applyMatrix4(cam.matrixWorldInverse);
        var depth=-v.z;
        if(depth<=0)return;
        v.applyMatrix4(cam.projectionMatrix);
        var x=(1+v.x)*S.w*.5,y=(1-v.y)*S.h*.5;
        var w=h*m.material.map.userData.aspect;
        if(x<w*.5 || x>S.w-w*.5 || y<h*.5 || y>S.h-h*.5)return;
        for(var j=0;j<taken.length;j++){
          var r=taken[j];
          if(Math.abs(r.x-x)<(w+r.w)*.5+5 && Math.abs(r.y-y)<(h+r.h)*.5+4)return;
        }
        m.scale.set(w*unit*depth,h*unit*depth,1);
        m.visible=true; taken.push({x:x,y:y,w:w,h:h,i:idx});
      }
      function pinned(m,h,y) {
        var point=m.userData.origin||(m.userData.origin=m.position.clone());
        m.position.copy(point).addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion),unit*cam.position.distanceTo(point)*y);
        place(m,h);
      }
      var events = S.billboards.filter(function(m){return m.userData.dynMap && m.userData.label;});
      if(cur!==undefined && events.length)pinnedCurrent(events.shift());
      function pinnedCurrent(m){
        var old=taken.length;
        pinned(m,24,18);
        if(taken.length>old)taken[old].i=cur;
      }
      MS.archipelagos.forEach(function(a){
        var far=MS.cam.dist>85;
        pinned(a.name,far?18:22,far?32:21);
        pinned(a.sub,far?15:18,far?11:-3);
      });
      if(MS.seaText)pinned(MS.seaText,22,0);
      function rank(l){
        if(l.i===undefined)return 2;
        if(l.i===MS.sel)return 0;
        return MS.provs[l.i].hasAirport?1:3;
      }
      MS.labels.sort(function(a,b){return rank(a)-rank(b) || (a.i||0)-(b.i||0);});
      MS.labels.forEach(function(l){if(rank(l)===0 && l.i!==cur)place(l.m,26,l.i);});
      events.forEach(function(m){place(m,22);});
      MS.labels.forEach(function(l){
        if(l.i===cur && cur!==undefined){l.m.visible=false;return;}
        if(rank(l)!==0)place(l.m,rank(l)===1?21:19,l.i);
      });
      MS.hitLabels=taken;
    },
    camUpdate: function (dt, snap) {
      var MS = S.map, c = MS.cam, k = snap ? 1 : 1 - Math.exp(-dt * 9);
      c.tx = lerp(c.tx, c.gx, k); c.tz = lerp(c.tz, c.gz, k); c.dist = lerp(c.dist, c.gd, k); c.yaw = lerp(c.yaw, c.gyaw, k); c.pitch = lerp(c.pitch, c.gp, k);
      var cp = Math.cos(c.pitch), cam = S.camera;
      cam.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist, Math.sin(c.pitch) * c.dist + 0.3, c.tz + Math.cos(c.yaw) * cp * c.dist);
      cam.lookAt(c.tx, 0.3, c.tz); S.camYaw = c.yaw;
    },
    pickProvince: function (mx, my) {
      var MS = S.map, best = -1, bd = 1e9, v = new THREE.Vector3(), W = S.w, H = S.h;
      var marks=MS.hitLabels||[];
      for(var h=0;h<marks.length;h++){
        var mark=marks[h];
        if(mark.i!==undefined && Math.abs(mark.x-mx)<mark.w/2 && Math.abs(mark.y-my)<mark.h/2)return mark.i;
      }
      for (var i = 0; i < MS.provs.length; i++) {
        v.set(MS.xz[i][0], MS.top[i] * 0.8, MS.xz[i][1]).project(S.camera);
        if (v.z > 1) continue;
        var sx = (v.x * 0.5 + 0.5) * W, sy = (1 - (v.y * 0.5 + 0.5)) * H, dx = sx - mx, dy = sy - my, d = Math.sqrt(dx * dx + dy * dy);
        var pr = MS.rad[i] * H / (2 * Math.tan(S.camera.fov * PI / 360) * MS.cam.dist) * 1.1, lim = Math.max(13, pr);
        if (d < lim && d < bd) { bd = d; best = i; }
      }
      return best;
    },
    pointer: function (kind, x, y, ev) {
      var MS = S.map, c = MS.cam;
      if (kind === 'down') { MS.drag = { x: x, y: y, sx: x, sy: y, rot: ev.button === 2 || ev.shiftKey, moved: 0 }; return; }
      if (kind === 'move') {
        var d = MS.drag;
        if (d && (ev.buttons & 3)) {
          var dx = x - d.x, dy = y - d.y; d.x = x; d.y = y; d.moved += Math.abs(dx) + Math.abs(dy);
          if (d.rot) { c.gyaw = clamp(c.gyaw - dx * 0.004, -0.8, 0.8); c.gp = clamp(c.gp + dy * 0.004, 0.55, 1.3); }
          else {
            var wpp = 2 * Math.tan(S.camera.fov * PI / 360) * c.gd / S.h, sp = Math.sin(c.gp);
            var rx = Math.cos(c.gyaw), rz = -Math.sin(c.gyaw), fx = -Math.sin(c.gyaw), fz = -Math.cos(c.gyaw);
            c.gx = clamp(c.gx - (dx * rx) * wpp + (dy * fx) * wpp / sp, -16, 40); c.gz = clamp(c.gz - (dx * rz) * wpp + (dy * fz) * wpp / sp, -46, 48);
          }
          this.setHover(-1, x, y); return;
        }
        this.setHover(this.pickProvince(x, y), x, y); return;
      }
      if (kind === 'up') {
        var dr = MS.drag; MS.drag = null;
        if (dr && dr.moved < 6 && ev.button !== 2) { var i = this.pickProvince(x, y); if (i >= 0) this.select(i); }
        return;
      }
      if (kind === 'leave') { MS.drag = null; this.setHover(-1, 0, 0); }
    },
    wheel: function (dy, x, y) {
      var c = S.map.cam; c.gd = clamp(c.gd * Math.exp(dy * 0.0012), 14, 195);
      if (dy < 0 && x !== undefined) { // zoom về phía con trỏ
        var v = this.groundAt(x, y); if (v) { var k = 0.18; c.gx = clamp(lerp(c.gx, v.x, k), -16, 40); c.gz = clamp(lerp(c.gz, v.z, k), -46, 48); }
      }
    },
    groundAt: function (mx, my) {
      var rc = new THREE.Raycaster(), nd = new THREE.Vector2(mx / S.w * 2 - 1, -(my / S.h) * 2 + 1); rc.setFromCamera(nd, S.camera);
      var o = rc.ray.origin, d = rc.ray.direction; if (Math.abs(d.y) < 1e-4) return null; var t = (0.3 - o.y) / d.y; if (t < 0) return null;
      return { x: o.x + d.x * t, z: o.z + d.z * t };
    },
    setHover: function (i, x, y) {
      var MS = S.map; if (i !== MS.hover) {
        MS.hover = i; var p = i >= 0 ? MS.provs[i] : null;
        emitCb('onProvinceHover', p ? p.id : null, p, { x: x, y: y });
      }
      var tip = S.tip;
      if (MS.hover >= 0 && tip) {
        var pp = MS.provs[MS.hover], st = [], hl2 = S.mapHighlights || {};
        if (pp.id === MS.pl.currentProvinceId) st.push('📍 Bạn đang ở đây');
        if ((MS.pl.tournamentProvinceIds || S.tournamentIds || []).some(function (t) { return (typeof t === 'object' ? (t.provinceId || t.id) : t) === pp.id; })) st.push('🏆 Đang mở giải đấu hôm nay');
        if ((MS.pl.worldChampionshipProvinceId || S.worldId) === pp.id) st.push('🌏 Đăng cai Giải Vô Địch Thế Giới');
        if ((MS.pl.outbreakProvinceIds || hl2.outbreakProvinceIds || []).indexOf(pp.id) >= 0) st.push('🐾 Đàn Di Cư đang xuất hiện');
        if ((MS.pl.syndicateProvinceIds || hl2.syndicateProvinceIds || []).indexOf(pp.id) >= 0) st.push('⚡ Hắc Long Mạch đang hoạt động');
        if ((MS.pl.storyProvinceId || hl2.storyProvinceId) === pp.id) st.push('🐉 Chương Long Mạch');
        var transit=[];
        if(pp.hasAirport)transit.push('Sân bay');
        if(pp.hasRailway)transit.push('Đường sắt');
        if(transit.length)st.push('◆ '+transit.join(' · '));
        var origin=provById(MS.pl.currentProvinceId);
        if(origin && (origin.neighbors||[]).indexOf(pp.id)>=0)st.push('↗ Giáp tỉnh hiện tại');
        tip.innerHTML = '<b>' + pp.name + '</b><br><span style="opacity:.8">' + (pp.regionName || '') + (pp.capital ? ' • ' + pp.capital : '') + '</span>' + (st.length ? '<br>' + st.join('<br>') : '');
        tip.style.display = 'block'; tip.style.left = Math.min(S.w - 190, x + 16) + 'px'; tip.style.top = Math.max(4, y - 10) + 'px';
        S.root.style.cursor = 'pointer';
        tip.style.left = Math.max(4,Math.min(S.w-tip.offsetWidth-6,x+16))+'px';
        tip.style.top = Math.max(4,Math.min(S.h-tip.offsetHeight-6,y-10))+'px';
      } else if (tip) { tip.style.display = 'none'; S.root.style.cursor = 'grab'; }
    },
    select: function (i) {
      var MS = S.map, p = MS.provs[i]; MS.sel = i;
      if (!MS.selRing) {
        MS.selRing = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 30), new THREE.MeshBasicMaterial({ color: 0x7ff0ff, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        MS.selRing.rotation.x = -PI / 2; S.group.add(MS.selRing);
      }
      MS.selRing.position.set(MS.xz[i][0], MS.top[i] + 0.08, MS.xz[i][1]); MS.selRing.scale.setScalar(MS.rad[i] / 1.0 * 1.15);
      sfx('click'); emitCb('onProvinceClick', p.id, p); emitCb('onProvinceSelect', p);
    },
    focus: function (id, zoom) {
      var MS = S.map, i = MS.idx[id]; if (i === undefined) return;
      MS.cam.gx = MS.xz[i][0]; MS.cam.gz = MS.xz[i][1]; MS.cam.gd = zoom || 30;
    },
    exit: function () { S.map = null; }
  };

  function disposeObj(o) {
    if (!o) return;
    o.traverse(function (c) {
      if (c.userData.releaseForm) c.userData.releaseForm();
      if (c.geometry && !(c.geometry.userData && c.geometry.userData.shared)) c.geometry.dispose();
      var m = c.material; if (m) (Array.isArray(m) ? m : [m]).forEach(function (mm) { if (!(mm.userData && mm.userData.shared)) mm.dispose(); });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 9. CHẾ ĐỘ 2 — PHIÊU LƯU THỰC ĐỊA HD-2D TỪNG TỈNH                     */
  /* ------------------------------------------------------------------ */
  var BIOME_PAL = {
    ancient_capital:         { g1: 0xa5c958, g2: 0x529f5f, dirt: 0xb59a6a, sand: 0xe6d8a4, rock: 0x9a9a92, path: 0xcfae80, wS: 0x6eceb0, wD: 0x187789, tree: 0x3f9a47, tree2: 0x66c35c, trunk: 0x6b4a2b },
    ancient_pagoda_mountain: { g1: 0x84c25a, g2: 0x5a9a48, dirt: 0x9a8062, sand: 0xdccf9c, rock: 0x8a8f94, path: 0xbfa070, wS: 0x66cdd0, wD: 0x2f88b0, tree: 0x2f7d44, tree2: 0x4aa357, trunk: 0x5e4026 },
    karst_bay:               { g1: 0x8ccb6e, g2: 0x5aa04e, dirt: 0xa8946a, sand: 0xf0e3b2, rock: 0xbab5a4, path: 0xb48a58, wS: 0x6fe6c9, wD: 0x0d738f, tree: 0x378f4a, tree2: 0x5fbf63, trunk: 0x6b4a2b },
    terraced_highland:       { g1: 0x9ed25c, g2: 0xe0cd5e, dirt: 0x8b6a45, sand: 0xd8c690, rock: 0x8f8a7a, path: 0xb89a6a, wS: 0x86dccc, wD: 0x3d9ab8, tree: 0x3a8b4b, tree2: 0x66b65a, trunk: 0x6b4a2b },
    limestone_cave_forest:   { g1: 0x4f9c4c, g2: 0x2f7a3c, dirt: 0x7a6548, sand: 0xcfc392, rock: 0xc9c4b2, path: 0x9a7e56, wS: 0x5cc8b8, wD: 0x246f8f, tree: 0x1f6b36, tree2: 0x3f9b49, trunk: 0x5a3d24 },
    imperial_citadel:        { g1: 0xa2cb68, g2: 0x82b256, dirt: 0xb9a37a, sand: 0xe4d6a4, rock: 0xc9b79a, path: 0xdac7a2, wS: 0x66c7c0, wD: 0x2d7aa0, tree: 0x3a8e44, tree2: 0xe0603a, trunk: 0x6b4a2b },
    coastal_sand_island:     { g1: 0xc2d676, g2: 0xa4c864, dirt: 0xc9b27a, sand: 0xf4e6b2, rock: 0x9c9a90, path: 0xe2cf9a, wS: 0x72e4c7, wD: 0x15749a, tree: 0x3a9a4a, tree2: 0x6ac665, trunk: 0x8a6a3a },
    basalt_pine_plateau:     { g1: 0x729d5a, g2: 0x5a8248, dirt: 0xa5593a, sand: 0xc9b184, rock: 0x4c4c56, path: 0xb27a52, wS: 0x72c8c8, wD: 0x2c6e8e, tree: 0x24673a, tree2: 0x3b8a4e, trunk: 0x5a3a24 },
    metropolis_port:         { g1: 0x93c46e, g2: 0x7aab5a, dirt: 0xa0a09a, sand: 0xdcd2b0, rock: 0x9a9aa2, path: 0x5f5f6a, wS: 0x52b7d8, wD: 0x1f6aa0, tree: 0x3a9a48, tree2: 0x66c05c, trunk: 0x5a4028 },
    mekong_floating_wetland: { g1: 0x7ad16c, g2: 0x4fb85a, dirt: 0x9a7a4a, sand: 0xcdb678, rock: 0x8a8a78, path: 0xb89560, wS: 0xb2c180, wD: 0x507f6a, tree: 0x2f8f44, tree2: 0x5fc060, trunk: 0x7a5a30 }
  };
  var BIOME_EDGE = { ancient_capital: 0.35, ancient_pagoda_mountain: 1.4, karst_bay: -1.1, terraced_highland: 2.2, limestone_cave_forest: 1.0, imperial_citadel: 0.35, coastal_sand_island: 0.3, basalt_pine_plateau: 1.2, metropolis_port: 0.35, mekong_floating_wetland: 0.2 };
  var BIOME_RISE = { ancient_capital: 2.5, ancient_pagoda_mountain: 7, karst_bay: 0, terraced_highland: 5, limestone_cave_forest: 5.5, imperial_citadel: 2.2, coastal_sand_island: 1.4, basalt_pine_plateau: 4, metropolis_port: 2.5, mekong_floating_wetland: 1.4 };
  var WL = -0.04, GRID = 48, HALF = 24;

  /* các hàm dựng cây / đá / nhà / công trình */
  function treeRound(B, x, y, z, s, pal, r) {
    s *= 1.4;
    var c1 = mixc(pal.tree, pal.tree2, r()), h = 0.9 * s;
    leafyCrown(B,x,y,z,s,c1,pal.trunk);
  }
  function leafyCrown(B,x,y,z,s,c,wood) {
    B.push().at(x,y,z).ry(x*3+z).sc(s,s,s);
    B.cyl(.16,.085,1.25,6,wood,shadec(wood,1.3),true);
    B.leaf9={y:y+.7*s,s:s*1.45};
    var rich9=v9Rich()&&S.quality==='ultra';
    if(rich9)for(var j=0;j<3;j++){
      B.push().ry(j*TAU/3+.53).at(.51,1.53+.078*j,0).sc(1,.82,1.06)
        .sphere(.434,9,6,shadec(c,.53),mixc(c,0xfff6ae,.31)).pop();
    }
    for(var k=0;k<4;k++){
      B.push().ry(k*1.57).at(0,.54,0).rz(-.72).cyl(.08,.04,.76,4,wood,wood,true).pop();
      B.push().ry(k*1.57).at(.49,1.08+.09*k,0).sc(1,.86,1.08)
        .sphere(.57,rich9?11:5,rich9?7:3,shadec(c,.49),shadec(c,1.19)).pop();
    }
    B.at(.08,1.65,-.05).sphere(.65,rich9?12:6,rich9?7:3,shadec(c,.84),mixc(c,0xfff7bd,.34)).pop();B.leaf9=null;
  }
  function treePine(B, x, y, z, s, pal, r) {
    s *= 1.4;
    B.leaf9={y:y+.7*s,s:s*1.85};
    var c = mixc(pal.tree, 0x14402a, 0.25 + r() * 0.3);
    B.push().at(x, y, z).cyl(0.1 * s, 0.13 * s, 0.7 * s, 5, pal.trunk, pal.trunk, true).at(0, 0.5 * s, 0).cone(0.95 * s, 1.4 * s, 6, c, shadec(c, 1.35)).at(0, 0.8 * s, 0).ry(.52).cone(0.72 * s, 1.2 * s, 6, shadec(c, 1.05), shadec(c, 1.4)).at(0, 0.7 * s, 0).cone(0.5 * s, 1.0 * s, 6, shadec(c, 1.12), shadec(c, 1.5)).pop();
    B.leaf9=null;
  }
  function treePalm(B, x, y, z, s, pal, r) {
    s *= 1.4;
    B.leaf9={y:y+.7*s,s:s*1.85};
    var lean = (r() - 0.5) * 0.5, ang = r() * TAU; B.push().at(x, y, z).ry(ang).rz(lean);
    B.cyl(0.1 * s, 0.07 * s, 1.3 * s, 5, pal.trunk, shadec(pal.trunk, 1.15), true).at(0, 1.3 * s, 0).rz(-lean * 0.6).cyl(0.07 * s, 0.05 * s, 1.1 * s, 5, shadec(pal.trunk, 1.1), shadec(pal.trunk, 1.2), true).at(0, 1.1 * s, 0);
    var lc = mixc(pal.tree, pal.tree2, 0.5);
    for (var i = 0; i < 6; i++) {
      B.push().ry(i / 6 * TAU).rz(-0.55);
      B.tri([0, 0, -0.14 * s], [0, 0, 0.14 * s], [1.35 * s, -0.25 * s, 0], lc, lc, shadec(lc, 1.4)).tri([0, 0, 0.14 * s], [0, 0, -0.14 * s], [1.35 * s, -0.25 * s, 0], shadec(lc, 0.8), shadec(lc, 0.8), shadec(lc, 1.1));
      B.pop();
    }
    B.pop();
    B.leaf9=null;
  }
  function treeBlossom(B, x, y, z, s, pal, r, col) {
    s *= 1.4;
    var c = col || (r() < 0.5 ? 0xf7a8c4 : 0xffc2d6); leafyCrown(B,x,y,z,s,c,0x614231);
  }
  function treeWillow(B, x, y, z, s, pal, r) {
    s *= 1.4;
    B.leaf9={y:y+.7*s,s:s*1.85};
    B.push().at(x, y, z).cyl(0.12 * s, 0.16 * s, 1.2 * s, 5, 0x5a4630, 0x6e5a3e, true).at(0, 1.1 * s, 0).sphere(0.8 * s, 5, 3, 0x7fc06a, 0xa6dc84);
    for(var i=0;i<13;i++){
      B.push().ry(i*TAU/13).at(.88*s,-.85*s,0).sc(s,s,s).rz(.16)
        .cyl(.028,.19,.86+.22*Math.sin(i*4),5,0x50934e,0xaedc73,true).pop();
    }
    B.pop();
    B.leaf9=null;
  }
  function bamboo(B, x, y, z, s, pal, r) {
    for (var i = 0; i < 6; i++) { var h = (1.9 + r() * 1.6) * s; B.push().at(x + (r() - 0.5) * 0.7, y, z + (r() - 0.5) * 0.7).rz((r() - 0.5) * 0.18).cyl(0.045, 0.035, h, 4, 0x6fae3a, 0x9ad04a, true).at(0, h * 0.85, 0).sphere(0.28 * s, 4, 2, 0x7ec24a, 0xa8e062).pop(); }
  }
  function rockB(B, x, y, z, s, pal, r) { var c = mixc(pal.rock, 0x6f6f6f, r() * 0.4); B.push().at(x, y - 0.05, z).ry(r() * TAU).sc(1, 0.7 + r() * 0.4, 0.8 + r() * 0.3).sphere(0.55 * s, 5, 3, shadec(c, 0.9), shadec(c, 1.25)).pop(); }
  function karstPillar(B, x, y, z, s, pal, r) {
    var h = (3 + r() * 4.5) * s, w = (0.9 + r() * 0.7) * s, c = mixc(pal.rock, 0xcfc7b0, 0.4);
    // Vỉa đá gãy, khe xói dọc và các cụm cây trên đỉnh.
    B.push().at(x,y-0.62,z);
    for(var j=0;j<8;j++){
      var a=j*TAU/8, off=.64+.13*Math.cos(5*a+x), rise=h*(.56+.38*Math.abs(Math.sin(a*2+z)));
      B.push().ry(a).at(0,0,w*off).rz(.06*Math.sin(a+x))
        .cyl(w*.42,w*.22,rise,5,shadec(c,.54),shadec(c,.92))
        .at(0,rise,0).sc(1,.63,1).sphere(w*.31,6,3,0x214630,0x62904b).pop();
    }
    B.pop();
    B.push().at(x, y - 0.6, z).ry(r() * TAU).frus(w * 2.1, w * 1.8, w * 1.2, w * 1.0, h * 0.55, shadec(c, 0.82), c).at(0, h * 0.55, 0).frus(w * 1.2, w * 1.0, w * 0.8, w * 0.7, h * 0.45, c, shadec(c, 1.15)).at(0, h * 0.45, 0).cone(w * 0.55, w * 0.55, 5, 0x3f8f4a, 0x5fb85a).pop();
  }
  function houseTrad(B, x, y, z, s, pal, r, rot) {   // nhà ngói truyền thống / nhà ống phố cổ
    s *= 1.3;
    var wall = pick([0xe7c15a, 0xf2ead8, 0xe9d49a, 0xd9b25a], r), w = (1.8 + r() * 0.8) * s, d = (1.6 + r() * 0.6) * s, h = (1.2 + r() * 0.5) * s;
    B.push().at(x, y, z).ry(rot || 0).box(w, h, d, wall, shadec(wall, 1.1)).push().at(0, h, 0).roof(w * 1.25, d * 1.3, 0.8 * s, 0.14 * s, 0xa8452c, 0xc8683f, 0.55).pop();
    // Mái ngói có bờ nóc, cửa chớp và đèn treo hai bên hiên.
    B.push().at(0,-.18*s,0).box(w+.12*s,.29*s,d+.12*s,0x655452,0xb3aaa0).pop();
    B.push().at(0,h-.08*s,0).box(w*1.19,.09*s,d*1.23,0x632f27).at(0,.85*s,0).box(w*.77,.12*s,.12*s,0x78312d,0xf39757).pop();
    [-1,1].forEach(function(k){
      B.push().at(k*w*.29,.34*s,d*.5+.04*s).box(.41*s,.54*s,.06*s,0x2a5152,0x366963)
        .at(0,.06*s,.035*s).box(.29*s,.39*s,.02*s,0x6fa5ae,0xffeaaf)
        .at(0,0,.015*s).box(.035*s,.39*s,.03*s,0x473c2d).pop();
      B.push().at(k*w*.46,0,d*.54).box(.09*s,h,.09*s,0x682f22).pop();
      B.push().at(k*w*.43,h-.32*s,d*.61).sphere(.128*s,6,4,0xb11924,0xff913c)
        .at(0,-.24*s,0).cyl(.035*s,.025*s,.14*s,4,0xe04c22,0xffdf63).pop();
      B.push().ry(k*1.5707963).at(0,.38*s,w*.5).box(d*.48,.46*s,.04*s,0x254a4d,0x6da7ab)
        .at(0,-.05*s,0).box(d*.56,.08*s,.16*s,0x82422a).pop();
    });
    B.push().at(0, 0, d / 2 + 0.01).box(0.45 * s, 0.85 * s, 0.05, 0x5a3a24).pop().push().at(-w * 0.28, 0.45 * s, d / 2 + 0.01).box(0.3 * s, 0.3 * s, 0.05, 0x3a6a8a).pop().pop();
  }
  function stiltHouse(B, x, y, z, s, pal, r, rot) {   // nhà sàn
    s *= 1.5;
    var w = 2.2 * s, d = 1.6 * s;
    B.push().at(x, y, z).ry(rot || 0);
    B.push().at(0,.85*s,d*.448).box(.58*s,.82*s,.08*s,0x472b23).pop();
    [-1,1].forEach(function(k){
      B.push().at(k*.64*s,1.15*s,d*.45).box(.36*s,.36*s,.065*s,0x27535a,0xffdc83).pop();
      B.push().at(k*.65*s,.81*s,d*.55).box(.76*s,.08*s,.5*s,0xba7447)
        .at(0,.36*s,.21*s).box(.76*s,.05*s,.055*s,0x71442a).pop();
      for(var j=0;j<4;j++) B.push().at(k*(.32+j*.22)*s,.85*s,d*.68).box(.04*s,.34*s,.04*s,0x78432c).pop();
    });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { B.push().at(q[0] * w * 0.42, 0, q[1] * d * 0.42).cyl(0.07, 0.07, 0.85 * s, 5, 0x6b4a2b, 0x7a5a38, true).pop(); });
    B.at(0, 0.85 * s, 0).box(w, 0.1, d, 0x8a6a3a).box(w * 0.88, 0.95 * s, d * 0.88, 0xb48a52, 0xc79a60).at(0, 0.95 * s, 0).roof(w * 1.35, d * 1.3, 0.85 * s, 0.1 * s, 0xc9a24a, 0xe3c46a, 0.35).pop();
    B.push().at(x, y, z).ry(rot || 0).at(0, 0.4 * s, d * 0.75).rx(-0.5).box(0.5 * s, 0.9 * s, 0.05, 0x8a6a3a).pop();
  }
  function lanternPost(B, BL, x, y, z, list, s) {
    s = s || 1; B.push().at(x, y, z).cyl(0.05, 0.06, 1.9 * s, 4, 0x4a2f1c, 0x5a3a22, true).pop();
    BL.push().at(x, y + 1.7 * s, z).box(0.34 * s, 0.42 * s, 0.34 * s, 0xff7a2a, 0xffc060).pop(); list.push([x, y + 1.9 * s, z]);
  }
  function stairs(B, x, y, z, n, w, rot, c) { B.push().at(x, y, z).ry(rot || 0); for (var i = 0; i < n; i++) B.push().at(0, 0, i * 0.35).box(w, 0.18 * (i + 1), 0.35, c).pop(); B.pop(); }

  /* ---- công trình địa danh ---- */
  function lmMountain(B, BL, c) { var rk = 0x8a7f72; B.cone(4.4, 3.6, 7, shadec(rk, 0.8), rk).at(0.4, 2.8, -0.3).cone(3.0, 3.6, 6, rk, 0xa89c8c).at(-0.2, 2.6, 0.1).cone(1.7, 2.6, 6, 0xaaa090, 0xf4f6fa); B.at(1.2, -4.8, 3.0).box(1.2, 0.8, 1.0, 0xe9d9b0).at(0, 0.8, 0).roof(1.8, 1.6, 0.7, 0.14, 0x8a4a2e, 0xb26a44); }
  function lmPagoda(B, BL, c) {
    B.box(4.2, 0.35, 4.2, 0xcfc7b4).at(0, 0.35, 0).box(3.2, 0.25, 3.2, 0xdad2bd);
    var w = 2.2, y = 0; B.at(0, 0.25, 0);
    for (var i = 0; i < 5; i++) { B.box(w * 0.78, 0.85, w * 0.78, 0xe9d9b0, 0xf4ead0).at(0, 0.85, 0).roof(w * 1.18, w * 1.18, 0.5, 0.2, 0x8a4a2e, 0xb26a44, 0.25).at(0, 0.45, 0); w *= 0.82; }
    B.cyl(0.05, 0.05, 1.6, 5, 0xd4a82b, 0xffe27a, true).at(0, 1.2, 0).sphere(0.16, 5, 3, 0xffd23a); BL.push().at(0, 0.5, 2.0).box(0.4, 0.5, 0.4, 0xff7a2a, 0xffc060).pop();
  }
  function lmTamQuan(B, BL, c) {
    B.box(8.4, 0.25, 3.0, 0xc9c0ac);
    [[-3, 0], [3, 0]].forEach(function (p) { B.push().at(p[0], 0.25, p[1]).box(1.5, 3.6, 1.5, 0xf2ead8, 0xfff6e2).at(0, 3.6, 0).roof(2.4, 2.4, 0.9, 0.3, 0x8a4a2e, 0xb26a44).pop(); });
    [[-1.4, 0], [1.4, 0]].forEach(function (p) { B.push().at(p[0], 0.25, p[1]).cyl(0.26, 0.26, 3.2, 6, 0xb81d24, 0xd8323a, true).pop(); });
    B.push().at(0, 3.4, 0).box(3.5, 0.5, 1.1, 0xb81d24, 0xd8323a).at(0, 0.5, 0).roof(5.0, 2.6, 1.1, 0.4, 0x8a4a2e, 0xb26a44).pop();
    B.push().at(0, 4.3, 1.1).box(1.7, 0.45, 0.08, 0x2a1a10, 0x3a2a1a).pop(); BL.push().at(0, 4.35, 1.17).box(1.4, 0.28, 0.03, 0xffd23a, 0xffe680).pop();
    BL.push().at(-2.1, 2.2, 0.8).box(0.4, 0.5, 0.4, 0xff7a2a, 0xffc060).pop(); BL.push().at(2.1, 2.2, 0.8).box(0.4, 0.5, 0.4, 0xff7a2a, 0xffc060).pop();
  }
  function lmCitadel(B, BL, c) {
    var wc = 0xb4825a, wc2 = 0xcf9a6e;
    B.box(10, 2.6, 1.3, wc, wc2).push().at(0, 2.6, 0);
    for (var i = -4; i <= 4; i++) B.push().at(i * 1.1, 0, 0).box(0.6, 0.45, 1.3, wc2, 0xdcab80).pop();
    B.pop();
    B.push().at(0, 0, 0.1).box(3.4, 4.4, 2.0, wc, wc2).at(0, 4.4, 0).roof(4.6, 3.0, 1.3, 0.4, 0xa8452c, 0xc8683f, 0.4).pop();
    B.push().at(0, 0, 1.12).box(1.7, 2.4, 0.15, 0x1a1a1a, 0x1a1a1a).pop();
    [[-5, 0], [5, 0]].forEach(function (p) { B.push().at(p[0], 0, p[1]).box(1.8, 3.4, 1.8, wc, wc2).at(0, 3.4, 0).roof(2.6, 2.6, 0.9, 0.3, 0xa8452c, 0xc8683f).pop(); });
    var f = makeFlag(1.6, 1.05, { phase: 1 }); f.position.set(0, 5.9, 0); c.dyn.add(f); c.flags.push(f);
    B.push().at(0, 5.5, 0).cyl(0.04, 0.04, 2.2, 5, 0xeeeeee, 0xeeeeee, true).pop();
  }
  function lmBridge(B, BL, c) {
    B.box(8.0, 0.3, 2.0, 0x7a5430, 0x93673a);
    for (var i = -3; i <= 3; i++) B.push().at(i * 1.2, -0.1, 0.9).cyl(0.14, 0.14, 1.6, 5, 0x5a3a22, 0x6b4a2b, true).pop();
    for (i = -3; i <= 3; i += 3) { B.push().at(i * 1.3, 0.3, 0).cyl(0.14, 0.14, 2.4, 5, 0xb81d24, 0xd8323a, true).at(0, 2.4, 0).pop(); }
    B.push().at(0, 2.5, 0).roof(8.6, 2.8, 1.5, 0.35, 0x8a4a2e, 0xb26a44, 0.8).pop();
    BL.push().at(-3.4, 1.6, 0.9).box(0.3, 0.4, 0.3, 0xff7a2a, 0xffc060).pop(); BL.push().at(3.4, 1.6, 0.9).box(0.3, 0.4, 0.3, 0xff7a2a, 0xffc060).pop();
  }
  function lmLighthouse(B, BL, c) {
    B.cyl(1.6, 1.4, 0.4, 8, 0xb8b0a0, 0xcfc7b4).at(0, 0.4, 0).cyl(1.1, 0.7, 2.6, 8, 0xf4f4f4, 0xffffff).at(0, 2.6, 0).cyl(0.9, 0.62, 1.2, 8, 0xd8323a, 0xe8584f).at(0, 1.2, 0).cyl(0.7, 0.5, 1.4, 8, 0xf4f4f4, 0xffffff).at(0, 1.4, 0).cyl(0.62, 0.62, 0.15, 8, 0x333333, 0x333333).at(0, 0.15, 0).cyl(0.4, 0.4, 0.8, 8, 0xfff0a0, 0xfff0a0, true).at(0, 0.8, 0).cone(0.62, 0.7, 8, 0xd8323a, 0xe8584f);
    c.glowAt.push([0, 7.9, 0, 5.5]);
  }
  function lmBoats(B, BL, c, r) {
    B.box(8.5, 0.18, 6, 0x7a5430, 0x93673a);
    [[-2.2, -1.4, 0.3], [2.1, 1.2, -0.4], [-1.5, 1.8, 0.1]].forEach(function (p, k) {
      B.push().at(p[0], 0.18, p[1]).ry(p[2]).frus(2.6, 0.95, 3.1, 1.3, 0.5, 0x7a4a2a, 0xa86a3a).at(0, 0.5, 0).frus(1.4, 0.7, 1.7, 0.9, 0.12, 0x8a5a32).at(0, 0.12, 0).roof(1.7, 1.1, 0.5, 0.08, k === 1 ? 0xf2c230 : 0xc9a24a, 0xe3c46a, 0.7);
      var gc = [0xff6a3a, 0xf2c230, 0x4ac26a, 0xd84a8a][k % 4]; for (var q = 0; q < 4; q++) B.push().at(-0.5 + q * 0.35, 0.45, 0.9 - q * 0.05).sphere(0.16, 4, 3, [0xff6a3a, 0xf2c230, 0x4ac26a, 0xd84a8a][(q + k) % 4]).pop();
      B.pop();
    });
    B.push().at(3.4, 0, -2.6).cyl(0.06, 0.06, 2.6, 4, 0x6b4a2b, 0x6b4a2b, true).at(0, 2.5, 0).box(0.1, 0.3, 0.1, 0xd8323a).pop();
    BL.push().at(3.4, 2.4, -2.6).box(0.3, 0.4, 0.3, 0xff7a2a, 0xffc060).pop(); c.lanterns.push([3.4, 2.7, -2.6]);
  }
  function lmCave(B, BL, c) {
    var rk = 0xb9b4a2;
    B.push().sc(1, 0.8, 0.9).sphere(3.8, 7, 4, shadec(rk, 0.8), shadec(rk, 1.2)).pop();
    B.push().at(0, 0, 3.2).box(1.9, 2.3, 0.4, 0x1a1a1f, 0x1a1a1f).pop();
    B.push().at(-1.4, 0, 3.0).box(0.5, 2.6, 0.6, shadec(rk, 0.85)).pop().push().at(1.4, 0, 3.0).box(0.5, 2.6, 0.6, shadec(rk, 0.85)).pop().push().at(0, 2.3, 3.0).box(3.4, 0.5, 0.7, rk).pop();
    for (var i = 0; i < 5; i++) B.push().at(-0.8 + i * 0.4, 2.3, 3.4).rx(PI).cone(0.12, 0.5 + (i % 2) * 0.3, 4, 0xd8d2c0, 0xf0ead8).pop();
    B.push().at(2.2, 3.0, 1.0).cone(1.0, 1.4, 5, 0x3f8f4a, 0x5fb85a).pop();
    BL.push().at(0, 0.4, 3.3).box(0.9, 0.9, 0.05, 0xffb04a, 0xffd88a).pop();
  }
  function lmKarst(B, BL, c, r) { B.cyl(3.4, 3.0, 0.3, 9, 0xe6d8a4, 0xf0e3b2); karstPillar(B, -0.6, 0.2, 0, 1.15, c.pal, r); karstPillar(B, 1.6, 0.2, 0.8, 0.75, c.pal, r); karstPillar(B, -2.0, 0.2, 1.2, 0.6, c.pal, r); }
  function lmTerraces(B, BL, c) {
    var cols = [0xa3d25a, 0xe0cd5e, 0x8fc650, 0xd8c457, 0x7fba48];
    for (var i = 0; i < 5; i++) { var rd = 3.8 - i * 0.62; B.cyl(rd, rd * 0.96, 0.42, 9, 0x7a5a38, cols[i]); B.at(0, 0.42, 0); }
    B.cyl(0.9, 0.9, 0.9, 6, 0xb48a52, 0xc79a60).at(0, 0.9, 0).roof(1.6, 1.6, 0.8, 0.1, 0xc9a24a, 0xe3c46a);
  }
  function lmRong(B, BL, c) {
    [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8], [0, 0]].forEach(function (p) { B.push().at(p[0], 0, p[1]).cyl(0.14, 0.14, 1.5, 5, 0x6b4a2b, 0x7a5a38, true).pop(); });
    B.at(0, 1.5, 0).box(3.2, 0.14, 2.2, 0x8a6a3a).box(2.7, 1.0, 1.9, 0xb48a52, 0xc79a60).at(0, 1.0, 0).roof(3.9, 2.8, 5.2, 0, 0xc8a24a, 0xe8cc7a, 0.12);
    B.push().at(0, 5.2, 0).box(0.14, 1.8, 0.14, 0x4a2f1c).rz(0.6).box(0.12, 0.9, 0.12, 0x4a2f1c).pop().push().at(0, 5.2, 0).rz(-0.6).box(0.12, 0.9, 0.12, 0x4a2f1c).pop();
    stairs(B, -0.4, 0, 1.2, 4, 0.8, 0, 0x8a6a3a);
  }
  function lmWaterfall(B, BL, c) {
    var rk = 0x7d786d;
    B.push().at(0, 0, -1.4).box(6, 3.0, 1.4, rk, 0x9a9486).at(1.4, 3.0, 0).box(3.4, 2.0, 1.2, shadec(rk, 0.9), 0xa8a290).pop();
    B.push().at(-0.3, 0.2, -0.65).box(1.1, 3.8, 0.06, 0xbfe9ff, 0xffffff).pop().push().at(0.1, 0.2, -0.62).box(0.5, 3.6, 0.05, 0xe8f8ff, 0xffffff).pop();
    B.push().at(-0.3, 0.05, 0.1).cyl(2.2, 2.2, 0.06, 10, 0x62c8dc, 0x8fe0ec).pop();
    rockB(B, 2.6, 0, 0.4, 1.0, c.pal, c.r); rockB(B, -2.8, 0, 0.8, 1.2, c.pal, c.r);
  }
  function lmMonument(B, BL, c) {   // Cột cờ + đài
    B.box(5.2, 0.4, 5.2, 0xcfc7b4).at(0, 0.4, 0).box(4.0, 0.4, 4.0, 0xdad2bd).at(0, 0.4, 0).box(2.8, 0.4, 2.8, 0xe4dcc8).at(0, 0.4, 0).frus(1.6, 1.6, 1.0, 1.0, 3.4, 0xd8d0bc, 0xece4d0).at(0, 3.4, 0).cyl(0.5, 0.55, 0.5, 8, 0xc8c0aa, 0xdad2bd).at(0, 0.5, 0).cyl(0.04, 0.04, 3.4, 5, 0xeeeeee, 0xeeeeee, true);
    var f = makeFlag(1.8, 1.2, { phase: 0.5 }); f.position.set(0.03, 6.6, 0); c.dyn.add(f); c.flags.push(f); f.userData.offY = 6.6;
  }
  function lmPalace(B, BL, c) {
    B.box(9.5, 0.4, 6.5, 0xcfc7b4).at(0, 0.4, 0).box(8.5, 0.35, 5.6, 0xdad2bd).at(0, 0.35, 0);
    B.box(6.4, 2.6, 3.4, 0xb81d24, 0xd8323a).at(0, 2.6, 0).roof(8.2, 5.0, 1.5, 0.5, 0xe2a72c, 0xf6cc58, 0.5).at(0, 1.2, 0).box(3.6, 1.2, 2.2, 0xb81d24, 0xd8323a).at(0, 1.2, 0).roof(5.2, 3.5, 1.4, 0.4, 0xe2a72c, 0xf6cc58, 0.45);
    for (var i = -2; i <= 2; i++) B.push().at(i * 1.2, -4.15, 1.95).cyl(0.18, 0.18, 2.6, 6, 0xd8323a, 0xf2564a, true).pop();
    stairs(B, -0.6, -5.6, 2.4, 3, 1.2, 0, 0xc9c0ac); c.glowAt.push([0, 4.4, 2.2, 3.2]);
  }
  function lmBasalt(B, BL, c, r) { for (var i = 0; i < 11; i++) { var a = r() * TAU, d = 0.3 + r() * 2.3, h = 1.2 + r() * 3.2; B.push().at(Math.cos(a) * d, 0, Math.sin(a) * d).cyl(0.42, 0.38, h, 6, 0x3d3d46, 0x66666f).pop(); } }
  function lmCraftVillage(B, BL, c, r) {
    houseTrad(B, -1.8, 0, -0.8, 1.0, c.pal, r, 0.2); houseTrad(B, 1.9, 0, -0.5, 1.0, c.pal, r, -0.25); houseTrad(B, 0.1, 0, 2.2, 0.9, c.pal, r, 0);
    var cols = [0xd8323a, 0x2f7fd1, 0xf2c230, 0x4ac26a, 0xaf52de];
    for (var k = 0; k < 2; k++) { B.push().at(-3.6 + k * 7.2, 0, 0.6).box(0.1, 2.2, 0.1, 0x6b4a2b).at(1.4, 0, 0).box(0.1, 2.2, 0.1, 0x6b4a2b).pop(); for (var q = 0; q < 5; q++) B.push().at(-3.55 + k * 7.2 + q * 0.28, 0.9, 0.6).box(0.22, 1.2, 0.04, cols[(q + k) % 5], shadec(cols[(q + k) % 5], 1.2)).pop(); }
  }
  function lmLake(B, BL, c) { B.cyl(1.5, 1.3, 0.3, 8, 0xb9b09a, 0xd4ccb4).at(0, 0.3, 0).box(1.2, 0.9, 1.2, 0xe9d9b0).at(0, 0.9, 0).roof(1.7, 1.7, 0.55, 0.18, 0x8a4a2e, 0xb26a44, 0.3).at(0, 0.55, 0).box(0.8, 0.6, 0.8, 0xe9d9b0).at(0, 0.6, 0).roof(1.2, 1.2, 0.5, 0.14, 0x8a4a2e, 0xb26a44, 0.3); }
  function lmShrine(B, BL, c) {
    B.box(3.6, 0.3, 3.0, 0xcfc7b4).at(0, 0.3, 0).push().at(-1.1, 0, -0.6).cyl(0.16, 0.16, 2.0, 6, 0xb81d24, 0xd8323a, true).pop().push().at(1.1, 0, -0.6).cyl(0.16, 0.16, 2.0, 6, 0xb81d24, 0xd8323a, true).pop();
    B.at(0, 0, -0.6).push().at(0, 0, 0).box(2.6, 2.0, 1.4, 0xe9d9b0, 0xf4ead0).at(0, 2.0, 0).roof(3.8, 2.4, 1.1, 0.34, 0x8a4a2e, 0xb26a44).pop();
    BL.push().at(-1.6, 0.3, 1.0).box(0.28, 0.36, 0.28, 0xff7a2a, 0xffc060).pop(); BL.push().at(1.6, 0.3, 1.0).box(0.28, 0.36, 0.28, 0xff7a2a, 0xffc060).pop();
  }
  /* ---- 10 Kỳ quan Kiến trúc Việt Nam Độc bản ---- */
  function lmThapRuaTheHuc(B, BL, c) {
    B.push().at(-1.2,.75,-.6);
    [[0,2,1.6,3],[1.27,1.4,1.15,3],[2.32,.9,.8,1]].forEach(function(t){
      var w=t[1],d=t[2],n=t[3];
      B.push().at(0,t[0]+(n===1?.54:w===2?.94:.74),0).box(w+.15,.09,d+.15,0xa59270).pop();
      for(var k=0;k<4;k++){
        B.push().ry(k*PI/2).at(0,t[0],(k%2?w:d)/2+.024);
        var count=k%2&&n>1?2:n;
        for(var j=0;j<count;j++){
          var h=w===2?.64:n===1?.38:.49, radius=w===2?.164:.119;
          B.push().at((j-(count-1)/2)*(w===2?.55:.39),0,0)
            .box(radius*2,h,.055,0x292325).at(0,h,0).rx(PI/2).cyl(radius,radius,.034,10,0x292325).pop();
        }
        B.pop();
      }
    });
    B.pop();
    for(var m=0;m<8;m++){
      var u0=m*PI/8,u1=(m+1)*PI/8,dy=Math.sin(u1)-Math.sin(u0);
      [-1,1].forEach(function(side){
        B.push().at(.8+.55*m,.65+.85*Math.sin(u0),.4+.48*side+.6*Math.sin(u0))
          .ry(-Math.atan2(.6*dy,.55)).rz(Math.atan2(.85*dy,Math.hypot(.55,.6*dy)));
        var len=Math.hypot(.55,.85*dy,.6*dy);
        B.at(len/2,0,0).box(len+.05,.075,.085,0xc62119).at(0,-.24,0).box(len+.03,.045,.05,0xe63c25).pop();
      });
    }
    // Gò đảo & Tháp Rùa 3 tầng cổ kính
    for(var u=0;u<23;u++){
      var d=u*TAU/23, stone=u%2?0x928670:0x768678;
      B.push().at(-1.2,-.22,-.6).ry(d).at(2.15,0,0).sc(1,.92,1.04)
        .sphere(.51+.15*Math.sin(u*2),6,3,0x41564a,stone).pop();
      if(u%3!==0)B.push().at(-1.2,.38,-.6).ry(d).at(1.93,0,0).sc(1,.8,1.2)
        .sphere(.39,5,3,0x266144,0x87ba51).pop();
    }
    B.push().at(-1.2,-.51,-.6).cyl(2.47,2.24,.91,19,0x435741,0x95b455)
      .at(0,.4+.51,0).cyl(2.2,1.9,.35,17,0x5c9e44,0x88bb54).at(0,.35,0);
    B.box(2.0, 1.05, 1.6, 0xd8c89e, 0xe9dcb8);
    [-0.55, 0, 0.55].forEach(function (ox) { B.push().at(ox, 0, 0.81).box(0.32, 0.65, 0.06, 0x1e1a18).pop(); B.push().at(ox, 0, -0.81).box(0.32, 0.65, 0.06, 0x1e1a18).pop(); });
    B.at(0, 1.05, 0).roof(2.5, 2.1, 0.4, 0.14, 0x8a4a2e, 0xb26a44, 0.5).at(0, 0.22, 0);
    B.box(1.4, 0.85, 1.15, 0xd8c89e, 0xe9dcb8).at(0, 0.85, 0).roof(1.85, 1.6, 0.35, 0.12, 0x8a4a2e, 0xb26a44, 0.45).at(0, 0.2, 0);
    B.box(0.9, 0.65, 0.8, 0xdfd0a8, 0xf2e6c8).at(0, 0.65, 0).roof(1.25, 1.15, 0.48, 0.12, 0x985234, 0xc0724c, 0.25).at(0, 0.48, 0).sphere(0.14, 5, 3, 0xffd23a);
    B.pop();
    // Cầu Thê Húc cong sơn đỏ son rực rỡ nối vào bờ
    for (var i = 0; i < 9; i++) {
      var u = i / 8, x = 0.8 + u * 4.4, arch = Math.sin(u * PI) * 0.85, z = 0.4 + Math.sin(u * PI) * 0.6;
      B.push().at(x, arch, z).ry(-0.15).box(0.66, 0.16, 1.05, 0xd8251f, 0xf0483e).pop();
      B.push().at(x, arch + 0.16, z + 0.48).cyl(0.05, 0.05, 0.52, 4, 0xd8251f, 0xf0483e, true).pop();
      B.push().at(x, arch + 0.16, z - 0.48).cyl(0.05, 0.05, 0.52, 4, 0xd8251f, 0xf0483e, true).pop();
      B.push().at(x, 0, z + 0.44).cyl(0.06, 0.06, Math.max(0.2, arch), 4, 0xb81d24, 0xd8323a, true).pop();
    }
    BL.push().at(3.0, 1.35, 1.48).box(0.22, 0.28, 0.22, 0xff7a2a, 0xffd24a).pop();
    c.lanterns.push([3.0, 1.6, 1.48]);
  }
  function lmKhueVanCac(B, BL, c) {
    // Sân gạch đỏ & 4 trụ vuông trắng đỡ Khuê Văn Các 8 mái + cửa tròn mặt trời
    B.box(5.6, 0.25, 5.6, 0x9b4838, 0xb85846).at(0, 0.25, 0);
    [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]].forEach(function (p) {
      B.push().at(p[0], 0, p[1]).box(0.54, 0.2, 0.54, 0xc8c2b4).at(0, 0.2, 0).box(0.42, 2.0, 0.42, 0xf2eee2, 0xffffff).pop();
    });
    B.push().at(0, 2.2, 0).box(3.4, 0.22, 3.4, 0x8f221d, 0xb8322a).at(0, 0.22, 0);
    // Tầng gác gỗ son + mái tầng 1
    B.roof(4.3, 4.3, 0.65, 0.28, 0x9e3d24, 0xc45638, 0.5).at(0, 0.2, 0);
    B.box(2.3, 1.55, 2.3, 0xb81d24, 0xd8323a);
    // 4 cửa sổ tròn mặt trời tỏa tia vàng
    [0, PI / 2, PI, PI * 1.5].forEach(function (ang) {
      B.push().at(0, 0.8, 0).ry(ang).at(0, 0, 1.17).rx(PI / 2).cyl(0.44, 0.44, 0.08, 10, 0xe8b82e, 0xffe46b).pop();
      BL.push().at(0, 0.8, 0).ry(ang).at(0, 0, 1.22).rx(PI / 2).cyl(0.3, 0.3, 0.04, 10, 0xffd84a, 0xfff6b0).pop();
    });
    // Mái tầng 2 (8 mái đao cong)
    B.at(0, 1.55, 0).roof(3.4, 3.4, 1.15, 0.38, 0x9e3d24, 0xc45638, 0.35).at(0, 1.15, 0).sphere(0.16, 5, 3, 0xffd23a);
    c.glowAt.push([0, 3.2, 0, 3.4]);
  }
  function lmChuaMotCot(B, BL, c) {
    // Hồ vuông & Liên Hoa Đài trên 1 trụ đá + sen hồng nở rộ
    B.box(6.4, 0.22, 6.4, 0xbab2a0, 0xd2cab8);
    B.push().at(0, 0.22, 0).box(5.6, 0.06, 5.6, 0x3b9aa0, 0x56c6c4).pop();
    // Lá sen và hoa sen hồng trên mặt hồ
    [[-1.8, -1.6], [1.7, -1.5], [-1.9, 1.5], [1.8, 1.7], [-0.8, 2.0], [1.1, -2.0]].forEach(function (sp, idx) {
      B.push().at(sp[0], 0.29, sp[1]).cyl(0.36, 0.36, 0.03, 7, 0x3fa35a, 0x5cc276, true).pop();
      if (idx % 2 === 0) B.push().at(sp[0] + 0.08, 0.32, sp[1]).sphere(0.14, 5, 3, 0xff7fb8, 0xffcae2).pop();
    });
    // Trụ đá tròn duy nhất & hệ kèo gỗ
    B.push().at(0, 0.25, 0).cyl(0.55, 0.48, 2.1, 10, 0xc7c2b6, 0xe0dcd0).at(0, 1.9, 0);
    [0, PI / 2, PI, PI * 1.5].forEach(function (an) {
      B.push().ry(an).at(0.55, 0.2, 0).rz(-0.55).box(0.14, 0.9, 0.14, 0x6b3a24, 0x8a4d32).pop();
    });
    // Liên Hoa Đài gỗ son mái đao cong
    B.at(0, 0.55, 0).box(2.3, 0.25, 2.3, 0x8a3a22, 0xa84c2e).at(0, 0.25, 0).box(1.9, 1.25, 1.9, 0xa82422, 0xd43832).at(0, 1.25, 0).roof(3.1, 3.1, 1.1, 0.42, 0x8a4a2e, 0xb86a42, 0.25).at(0, 1.1, 0).sphere(0.16, 5, 3, 0xffd23a);
    B.pop();
    stairs(B, -0.45, 0.25, 1.3, 4, 0.9, 0, 0xb9b09a);
    BL.push().at(0, 3.1, 1.0).box(0.24, 0.3, 0.24, 0xff7a2a, 0xffd24a).pop();
  }
  function lmNgoMonHue(B, BL, c) {
    [-1,1].forEach(function(side){
      B.push().at(side*4.48,2.5,1.85).box(1.68,.16,1.98,0xd5b77a);
      for(var j=-1;j<=1;j+=2) B.push().at(j*.55,.15,.65).cyl(.09,.09,.99,6,0xa52418).pop();
      B.at(0,1.1,0).roof(2.15,2.35,.73,.22,0x166454,0x56b699,.48).pop();
    });
    for(var i=-3;i<=3;i++){
      var upper=Math.abs(i)<2;
      B.push().at(i*1.13,3.03,.93).box(.82,.81,.065,0x542523).pop();
      for(var j=-1;j<=1;j++){
        BL.push().at(i*1.13+j*.22,3.16,.98).box(.15,.55,.035,0xff923b,0xffdc89).pop();
        if(upper) BL.push().at(i*1.13+j*.22,5.01,.73).box(.14,.43,.04,0xffaa43,0xffe498).pop();
      }
      BL.push().at(i*1.13,3.83,1.24).sphere(.135,6,4,0xf23813,0xffba36).pop();
    }
    // Tường thành đá thanh 5 cửa vòm + Lầu Ngũ Phụng hoàng lưu ly
    var stone = 0x7c7b74, brick = 0xa85844;
    B.box(10.6, 2.5, 2.6, stone, 0x9b9990);
    B.push().at(-4.5, 0, 1.4).box(1.6, 2.5, 2.8, stone, 0x9b9990).pop();
    B.push().at(4.5, 0, 1.4).box(1.6, 2.5, 2.8, stone, 0x9b9990).pop();
    // 5 cửa vòm cuốn
    [-3.2, -1.6, 0, 1.6, 3.2].forEach(function (ox, idx) {
      var h = idx === 2 ? 1.85 : 1.45, w = idx === 2 ? 1.05 : 0.72;
      B.push().at(ox, 0, 1.32).box(w, h, 0.14, 0x1a1618, 0x1a1618).pop();
      B.push().at(ox,h-w*.31,1.41).rx(PI/2).cyl(w*.5,w*.5,.07,16,0x1a1618).pop();
      B.push().at(ox, h+.25, 1.33).box(w * 1.18, 0.15, 0.14, 0xd8a842, 0xf2ca62).pop();
    });
    // Lầu Ngũ Phụng 2 tầng mái hoàng lưu ly (vàng-xanh ngọc)
    B.push().at(0, 2.5, 0).box(8.8, 0.25, 2.2, brick, 0xc47058).at(0, 0.25, 0);
    for (var k = -3; k <= 3; k++) B.push().at(k * 1.25, 0, 0.9).cyl(0.12, 0.12, 1.4, 5, 0xb81d24, 0xd8323a, true).pop();
    B.box(7.8, 1.35, 1.8, 0xb81d24, 0xd8323a).at(0, 1.35, 0).roof(9.2, 2.8, 0.9, 0.35, 0x2e8a78, 0xe8b932, 0.75).at(0, 0.45, 0);
    B.box(3.8, 1.05, 1.4, 0xb81d24, 0xd8323a).at(0, 1.05, 0).roof(5.0, 2.2, 1.05, 0.38, 0xdca428, 0xffe066, 0.5).pop();
    // 2 cánh Lầu Ngũ Phụng
    [-3.6, 3.6].forEach(function (cx) {
      B.push().at(cx, 2.75, 0.4).box(1.7, 1.1, 1.4, 0xb81d24, 0xd8323a).at(0, 1.1, 0).roof(2.3, 2.0, 0.75, 0.25, 0x2e8a78, 0xe8b932, 0.4).pop();
    });
    c.glowAt.push([0, 4.6, 1.4, 3.5]);
  }
  function lmCauRongDaNang(B, BL, c) {
    // Nước sông Hàn + mặt cầu hiện đại + thân rồng vàng uốn 4 nhịp + đầu rồng vươn ra biển
    B.box(10.8, 0.12, 4.4, 0x2b8db8, 0x4bc8dc);
    B.push().at(0, 0.85, 0).box(10.4, 0.28, 2.1, 0xd8dce2, 0xf2f5f8).pop();
    [-3.4, 0, 3.4].forEach(function (px) { B.push().at(px, 0.12, 0).box(0.55, 0.75, 1.6, 0x9aa2aa, 0xb8c0c8).pop(); });
    function yAt(u){return 1.35+1.56*Math.pow(Math.sin(PI*2.5*u),2);}
    for(var i=0;i<60;i++){
      var u=i/60, rx=-4.6+8.73*u, y0=yAt(u), dy=yAt((i+1)/60)-y0, width=8.73/60;
      B.push().at(rx,y0,0).rz(-Math.atan2(width,dy)).cyl(.155,.152,Math.hypot(width,dy)+.044,8,0xe5a422,0xffdb55).pop();
      if(i%2===0)B.push().at(rx,1.13,0).cyl(.024,.018,y0-1.13,5,0xb28f3a,0xf8c938).pop();
      if(i%5===0)B.push().at(rx,y0+.06,0).rz(.28).cone(.11,.32,6,0xb1770e,0xffd536).pop();
    }
    [-1,1].forEach(function(k){
      B.push().at(0,1.125,k*.55).box(10.18,.042,.68,0x526375,0x768a97).pop();
      B.push().at(0,1.23,k*.98).box(10.34,.064,.053,0x4e6274,0x88a6b4).pop();
      for(var i=0;i<14;i++)B.push().at(-4.94+.74*i,1.11,k*.98).box(.046,.16,.046,0xa6b8bd).pop();
      BL.push().at(4.44,2.61,k*.39).sphere(.096,5,3,0x2a2c42,0xee5624).pop();
    });
    // Đầu Rồng vàng uy nghi + ngọc phát sáng
    B.push().at(4.3, 2.15, 0).box(0.95, 0.7, 0.75, 0xe8ab22, 0xffe66b).at(0.45, 0.15, 0).box(0.55, 0.35, 0.5, 0xf2bc30, 0xfff08a).pop();
    B.push().at(4.1, 2.85, -0.22).rz(-0.4).cone(0.1, 0.6, 4, 0xffe27a).pop();
    B.push().at(4.1, 2.85, 0.22).rz(-0.4).cone(0.1, 0.6, 4, 0xffe27a).pop();
    BL.push().at(4.95, 2.25, 0).sphere(0.24, 5, 4, 0xff9a2a, 0xfff2a0).pop();
    c.glowAt.push([4.95, 2.25, 0, 3.6]);
  }
  function lmHonTrongMai(B, BL, c) {
    [-1,1].forEach(function(side){
      B.push().at(side*1.25,.16,side>0?.1:0).rz(side*.19).sc(1,side>0?.89:1,1);
      for(var k=0;k<7;k++){
        var x=(k-3)*.216,h=1.18+.41*Math.cos(k*3+side);
        B.push().at(x,1.55+.29*Math.sin(k*4),.52).rz(.1*Math.sin(k)).cyl(.18,.12,h,5,0x746f63,k%2?0xc6b998:0xe2d6bc)
          .at(0,h,0).sphere(.21,5,3,0x325c38,0x82aa47).pop();
        B.push().at(x,.02,.82+.11*Math.sin(k)).box(.32,.018,.09,0xb4f4dc).pop();
      }
      B.at(.12,4.27,0).sc(1,.64,1).sphere(.46,6,3,0x315e37,0x84bb53).pop();
    });
    B.push().at(-2.3,.56,2).ry(.35);
    for(var j=1;j<=5;j++){
      var width=.95-j*.147;
      B.push().at(width/2,.256*j,0).box(width,.034,.047,0x653520).pop();
    }
    B.pop();
    // Mặt nước vịnh ngọc lục bảo + 2 khối đá vôi Trống - Mái chụm đầu + thuyền buồm đỏ
    for(var ix=0;ix<14;ix++){
      var a=TAU*ix/14;
      B.push().at(Math.cos(a)*1.95,.13,Math.sin(a)*.92).sc(1,.26,.8)
        .sphere(.17+.09*Math.cos(ix*3),5,3,0x485258,0x968d7a).pop();
    }
    // Hòn Trống (trái, cao vạm vỡ nghiêng vào)
    B.push().at(-1.25, 0.16, 0).rz(-0.18).frus(1.9, 1.5, 0.9, 0.75, 1.8, 0x8f8a7c, 0xb8b2a2).at(0, 1.8, 0).frus(1.4, 1.2, 1.55, 1.25, 1.6, 0xa8a292, 0xd8d2c0).at(0, 1.6, 0).frus(1.4, 1.1, 0.55, 0.45, 1.1, 0xbab4a4, 0xe8e2d0).at(0, 1.05, 0).cone(0.45, 0.5, 5, 0x3b8f4a, 0x5cc26a).pop();
    // Hòn Mái (phải, thanh mảnh nghiêng chụm đầu)
    B.push().at(1.25, 0.16, 0.1).rz(0.2).frus(1.7, 1.4, 0.8, 0.7, 1.6, 0x8f8a7c, 0xb8b2a2).at(0, 1.6, 0).frus(1.2, 1.0, 1.35, 1.1, 1.5, 0xa8a292, 0xd8d2c0).at(0, 1.5, 0).frus(1.2, 0.95, 0.45, 0.4, 0.9, 0xbab4a4, 0xe8e2d0).at(0, 0.85, 0).cone(0.38, 0.45, 5, 0x3b8f4a, 0x5cc26a).pop();
    // Thuyền buồm cánh dơi đỏ
    B.push().at(-2.3, 0.16, 2.0).ry(0.35).frus(1.5, 0.6, 2.0, 0.8, 0.35, 0x6b3e22, 0x9c5e34).at(0, 0.25, 0).cyl(0.04, 0.04, 1.8, 4, 0x5a3a22, 0x5a3a22, true).at(0, 0.15, 0).tri([0, 0, 0], [0.95, 0.12, 0], [0.05, 1.55, 0], 0xd8323a).tri([0.95, 0.12, 0], [0, 0, 0], [0.05, 1.55, 0], 0xb81d24).pop();
  }
  function lmCotCoLungCu(B, BL, c) {
    for(var i=0;i<12;i++){
      var h=(i+1)*.13;
      B.push().at(0,0,4.5-i*.214).box(1.14,h,.25,0x797974,0xd1cabb).pop();
    }
    for(var k=0;k<16;k++){
      B.push().ry(k*TAU/16).at(0,3.4,1.52).cyl(.046,.046,.42,5,0xdedbcf)
        .at(.29,.38,-.058).ry(PI/16).box(.61,.064,.075,0xf5e9cc).pop();
      if(k>1&&k<15) B.push().ry(k*TAU/16).at(0,.85,3.14).sc(1,.6,1)
        .sphere(.43+.1*Math.cos(k*4),5,3,0x39643e,0x95ae45).pop();
    }
    B.push();
    // Núi Rồng + bậc thang + đài kỳ đài bát giác ốp đá xanh + đại kỳ Tổ quốc
    B.cyl(4.4, 3.6, 0.9, 8, 0x5e6964, 0x7c8a84).at(0, 0.9, 0).cyl(3.0, 2.6, 0.65, 8, 0x78827e, 0x9ba6a0).at(0, 0.65, 0);
    B.cyl(1.8, 1.5, 1.6, 8, 0x4e666e, 0x739098).at(0, 1.6, 0).cyl(1.7, 1.7, 0.25, 8, 0xc9c2b2, 0xe8e0d0);
    // Mặt trống đồng phù điêu trang trí trên đài
    B.push().at(0, -0.8, 1.58).rx(PI / 2).cyl(0.45, 0.45, 0.08, 10, 0xd4a428, 0xffe066).pop();
    B.at(0, 0.25, 0).cyl(0.1, 0.07, 4.4, 6, 0xeef2f6, 0xffffff, true);
    B.pop();
    var f = makeFlag(2.5, 1.65, { phase: 0.4 }); f.position.set(0.05, 6.1, 0); c.dyn.add(f); c.flags.push(f);
  }
  function lmChoBenThanh(B, BL, c) {
    // Chợ Bến Thành tường kem mái ngói đỏ + tháp đồng hồ 4 mặt + cụm tháp kính phía xa
    B.box(7.6, 0.25, 4.6, 0xc9c2b4);
    B.push().at(0, 0.25, 0).box(6.8, 1.9, 3.6, 0xf2e3b8, 0xfff0cc).at(0, 1.9, 0).roof(7.4, 4.2, 1.1, 0.15, 0xb83a2a, 0xd8523e, 0.85).pop();
    // Tháp đồng hồ trung tâm
    B.push().at(0, 0.25, 1.55).box(1.7, 4.2, 1.4, 0xf4e6be, 0xfff4d4).at(0, 4.2, 0).roof(2.1, 1.8, 0.9, 0.12, 0xb83a2a, 0xd8523e, 0.2).pop();
    B.push().at(0, 1.0, 2.28).box(0.85, 1.45, 0.08, 0x3b2418).pop();
    for(var bay=-2;bay<=2;bay++){
      var pos=bay*1.33;
      if(!bay)continue;
      B.push().at(pos,.29,1.815).box(.81,.88,.06,0x2e3034,0x726546)
        .at(0,.88,0).rx(PI/2).cyl(.405,.405,.047,12,0x726546,0x71563e).pop();
      B.push().at(pos,1.63,1.84).box(1.31,.09,.12,0xba5a32).pop();
      for(var f=-1;f<=1;f++)B.push().at(pos+f*.245,1.74,1.85).box(.144,.28,.04,0x425453,0x636144).pop();
    }
    B.push().at(0,.22,2.28).box(.85,.835,.1,0x301d14).pop();
    B.push().at(0,2.66,2.28).box(1.91,.135,.2,0xa14d2f,0xe19259).pop();
    B.push().at(0,3.45,2.26).rx(PI/2).cyl(.536,.536,.055,24,0x75362c,0x75362c).pop();
    // Mặt đồng hồ
    BL.push().at(0, 3.45, 2.28).rx(PI / 2).cyl(0.45, 0.45, 0.06, 12, 0xffffff, 0xfff8dc).pop();
    B.push().at(0, 3.45, 2.33).box(0.06, 0.32, 0.04, 0x1a1a1a).pop();
    B.push().at(0.12, 3.45, 2.33).box(0.24, 0.05, 0.04, 0x1a1a1a).pop();
    // Cụm tháp kính hiện đại phía xa
    B.push().at(-3.2, 0.25, -2.5).box(1.5, 5.4, 1.5, 0x4b89ad, 0x8ad6f5).pop();
    B.push().at(3.1, 0.25, -2.7).cyl(0.85, 0.65, 6.2, 10, 0x3c7ca2, 0x9ae4ff).pop();
    BL.push().at(3.1, 6.45, -2.7).cyl(0.6, 0.1, 0.6, 8, 0x9ae4ff, 0xffffff).pop();
  }
  function lmChoNoiCaiRang(B, BL, c) {
    // Mặt sông phù sa + cầu bến gỗ + đoàn ghe bầu miền Tây cắm cây bẹo treo trái cây rực rỡ
    B.box(8.8, 0.12, 6.4, 0x94794a, 0xb89658);
    B.push().at(-3.3, 0.12, 0).box(1.6, 0.25, 4.4, 0x7a522c, 0x9a6b3c).pop();
    var boats = [[-1.3, -1.3, 0.25], [1.6, -0.9, -0.35], [-0.4, 1.1, 0.08], [2.4, 1.5, -0.2]];
    var fruits = [0xd8323a, 0xff9a2a, 0xf2d02a, 0x4ac26a, 0xc84ad8];
    boats.forEach(function (bp, k) {
      B.push().at(bp[0], 0.12, bp[1]).ry(bp[2]).frus(2.5, 0.85, 3.0, 1.15, 0.45, 0x6f4324, 0x9c6238);
      B.at(0, 0.45, -0.15).roof(1.4, 0.95, 0.48, 0.08, k % 2 ? 0xd8a836 : 0xb89248, 0xf2d06b, 0.65);
      // Cây bẹo sào tre cao treo trái cây nhiều màu
      B.at(0.9, 0.2, 0.1).cyl(0.035, 0.025, 2.3, 4, 0x8fb048, 0xc2d86a, true);
      for (var q = 0; q < 4; q++) {
        B.push().at((q % 2 ? 0.18 : -0.18), 1.3 + q * 0.24, 0).sphere(0.14, 4, 3, fruits[(q + k) % fruits.length]).pop();
      }
      B.pop();
    });
    BL.push().at(-3.3, 1.4, 1.8).box(0.28, 0.35, 0.28, 0xff7a2a, 0xffc060).pop();
    c.lanterns.push([-3.3, 1.5, 1.8]);
  }
  function lmCotMocChuQuyen(B, BL, c) {
    // Đảo san hô + Bia Chủ Quyền đá hoa cương khắc sao vàng + Hải đăng biển đảo + Cột cờ Tổ quốc
    B.cyl(4.6, 4.2, 0.32, 12, 0xe8d99a, 0xf6ebc0).at(0, 0.32, 0);
    // Bia Chủ quyền đá hoa cương ở phía trước
    B.push().at(-1.3, 0, 0.9).box(1.9, 0.35, 1.5, 0x9a9aa4, 0xb8b8c2).at(0, 0.35, 0).frus(1.0, 0.7, 0.72, 0.55, 2.2, 0x5c626e, 0x888f9e).at(0, 2.2, 0).cone(0.55, 0.5, 4, 0x7a808d, 0x9aa0ad).pop();
    BL.push().at(-1.3, 1.75, 1.3).box(0.45, 0.45, 0.08, 0xffde00, 0xfff080).pop();
    // Hải đăng biển đảo sọc đỏ-trắng
    B.push().at(1.7, 0, -0.7).cyl(1.1, 0.9, 0.35, 8, 0xb8b0a0, 0xd8d0c0).at(0, 0.35, 0).cyl(0.8, 0.65, 1.6, 8, 0xf4f4f4, 0xffffff).at(0, 1.6, 0).cyl(0.65, 0.55, 1.0, 8, 0xd8323a, 0xee4c42).at(0, 1.0, 0).cyl(0.55, 0.44, 1.1, 8, 0xf4f4f4, 0xffffff).at(0, 1.1, 0).cyl(0.44, 0.44, 0.6, 8, 0xfff0a0, 0xffffff, true).at(0, 0.6, 0).cone(0.55, 0.55, 8, 0xd8323a, 0xee4c42).pop();
    c.glowAt.push([1.7, 5.1, -0.7, 5.2]);
    // Cột cờ Tổ quốc hiên ngang
    B.push().at(-0.1, 0, -0.9).box(1.3, 0.35, 1.3, 0xc9c2b2, 0xe8e0d0).at(0, 0.35, 0).cyl(0.05, 0.04, 4.2, 5, 0xf0f0f0, 0xffffff, true).pop();
    var f = makeFlag(1.85, 1.22, { phase: 0.9 }); f.position.set(-0.05, 3.6, -0.9); c.dyn.add(f); c.flags.push(f);
  }
  function lmTower(B,BL,c) {
    var brick=0xa34429, edge=0xe08443, gold=0xffbc61;
    function shrine(x,z,scale){
      B.push().at(x,0,z).sc(scale,scale,scale)
        .box(2.52,.24,2.52,0x904c34,edge).at(0,.24,0)
        .box(2.32,.35,2.32,brick,edge).at(0,.35,0)
        .frus(2.09,2.09,1.94,1.94,2.6,brick,edge);
      for(var i=0;i<4;i++){
        B.push().ry(PI*.5*i).at(0,0,1.05);
        [-1,1].forEach(function(k){
          B.push().at(.89*k,0,0).box(.19,2.52,.15,0xbb5b36,edge).pop();
          B.push().at(.54*k,0,0).box(.16,1.75,.36,0x873222,0xe48d44)
            .at(0,1.7,0).box(.22,.14,.42,0x883427,edge).pop();
        });
        B.box(.74,1.45,.26,0x471c1a,0x371f21).at(0,1.45,0)
          .frus(.74,.26,.13,.21,.5,0x371f21,0x58261c)
          .at(0,.33,0).frus(1.34,.43,.28,.27,.58,0x912e25,gold).pop();
      }
      B.at(0,2.60,0);
      for(var j=0;j<3;j++){
        var w=2.32-j*.51;
        B.box(w,.16,w,brick,gold).at(0,.16,0)
          .frus(w*.88,w*.88,w*.68,w*.68,.49,brick,edge);
        for(i=0;i<4;i++)B.push().ry(PI*.5*i).at(w*.37,0,w*.37)
          .frus(.29,.29,.13,.13,.47,brick,edge).at(0,.47,0)
          .cone(.13,.28,4,edge,gold).pop();
        B.at(0,.49,0);
      }
      B.cyl(.4,.25,.34,8,edge,gold).at(0,.34,0).cone(.3,.47,8,edge,gold).pop();
    }
    shrine(0,-.58,1);shrine(-2.35,.58,.64);shrine(2.35,.58,.72);
    c.glowAt.push([0,1.4,.65]);
  }
  function lmCoveredBridge(B,BL,c){
    B.push().at(0,-.03,0).box(8.45,.19,3.6,0x266787,0x57b9ae).pop();
    for(var i=-4;i<=4;i++){
      var rise=.8-.029*i*i;
      B.push().at(.83*i,.14,0).box(.47,rise,1.74,0x75634c,0xad9480).at(0,rise,0)
        .box(.86,.16,1.95,0x61382c,0xaf6745)
        .at(0,.16,0).box(.86,.33,1.76,0x8d422d,0xbd7a4d);
      [-1,1].forEach(function(k){
        B.push().at(-.38,0,k*.85).box(.15,1.53,.13,0x6b2d21,0xcc4f2a).pop();
        B.push().at(0,.55,k*.85).box(.87,.075,.1,0xe05523).pop();
        for(var j=0;j<3;j++)B.push().at(-.19+j*.24,.32,k*.85).box(.05,.24,.05,0x93402a).pop();
      });
      B.at(0,1.55,0).box(.94,.15,2.09,0x93402a,0xf0ac49).at(0,.15,0)
        .roof(.96,2.55,.53,.08,0x416268,0x799b80,.88).pop();
      if(!(i%2)){
        BL.push().at(.08*i*10,1.29+rise,1.03).sc(.86,1.17,.86).sphere(.19,7,4,0xdb2025,0xffc548).pop();
        c.lanterns.push([.8*i,1.29+rise,1.05]);
      }
    }
    B.push().at(0,2.56,0).roof(3.13,2.8,.83,.39,0x304955,0x91aea3,.48)
      .at(0,.74,0).box(1.62,.11,.11,0xdcc488).pop();
  }
  function lmCape(B,BL,c){
    B.box(6.3,.21,3.5,0x9f8265,0xe5c397).at(0,.21,0).box(5.42,.18,2.83,0xbe9b73,0xf7ce8c)
      .at(0,.18,0).frus(3.95,1.08,5.83,1.47,1.14,0x202d4a,0x235d86).at(0,1.14,0)
      .box(5.89,.18,1.54,0xd5e0e0,0xf9f0d4);
    B.push().at(.23,0,0).cyl(.075,.067,3.96,6,0xb0252b,0xf75639).pop();
    B.tri([.36,.27,.02],[2.58,.27,.02],[.36,3.61,.02],0xf4aa5b,0xffca67,0xfce5ab);
    B.tri([.13,.27,.02],[.13,3.52,.02],[-2.23,.27,.02],0xd63225,0xf68b4f,0xf45b2a);
    BL.push().at(-.6,1.6,.784).sphere(.14,6,4,0xffc748,0xffe69a).pop();
    var flag=makeFlag(1.56,1.02,{phase:.3});flag.position.set(.25,4.41,0);c.dyn.add(flag);c.flags.push(flag);
  }
  var LM_RULES = [
    [/tháp rùa|thap_rua|thê húc|the_huc|hoàn kiếm|hoan_kiem/, 'thap_rua_the_huc', 4.6],
    [/khuê văn|khue_van|văn miếu|van_mieu/, 'khue_van_cac', 3.4],
    [/một cột|mot_cot|liên hoa đài/, 'chua_mot_cot', 3.6],
    [/ngọ môn|ngo_mon|ngũ phụng|ngu_phung|đại nội|dai_noi/, 'ngo_mon_hue', 5.2],
    [/cầu rồng|cau_rong|sông hàn|song_han/, 'cau_rong_da_nang', 4.8],
    [/trống mái|trong_mai|gà chọi|ga_choi/, 'hon_trong_mai', 3.8],
    [/lũng cú|lung_cu|cột cờ lũng/, 'cot_co_lung_cu', 4.2],
    [/bến thành|ben_thanh/, 'cho_ben_thanh', 4.2],
    [/cái răng|cai_rang|chợ nổi/, 'cho_noi_cai_rang', 4.4],
    [/chủ quyền|chu_quyen|cột mốc|cot_moc|hoàng sa|trường sa|hoang_sa|truong_sa/, 'cot_moc_chu_quyen', 4.2],
    [/rong|rông|nha_rong|longhouse/, 'rong', 2.8], [/tam_?quan|tam quan/, 'tamquan', 3.4], [/terrace|ruộng|bậc thang|rice|ruong/, 'terraces', 3.8],
    [/lighthouse|hải đăng|hai_dang|beacon/, 'lighthouse', 1.8], [/float|chợ nổi|cho_noi|boat|ghe|port|harbor|harbour|wharf|bến|market|chợ/, 'boats', 4.0],
    [/cave|động|dong_|hang_|grotto/, 'cave', 3.8], [/waterfall|thác|thac|stream|suối|suoi|spring/, 'waterfall', 3.4],
    [/bridge|cầu|cau_/, 'bridge', 3.6], [/basalt|volcano|núi lửa|columnar|bazan/, 'basalt', 3.0],
    [/bay|vịnh|karst|đảo|island|pillar|hòn|hon_/, 'karst', 3.6], [/peak|mountain|núi|nui|đỉnh|đèo|pass|sacred|mount|hill|sơn|son_/, 'mountain', 4.4],
    [/palace|imperial|cung|điện|hoàng thành|hue|kinh thành/, 'palace', 4.8], [/citadel|thành|gate|cổng|fort|wall|rampart|thanh_/, 'citadel', 5.2],
    [/pagoda|chùa|chua|tháp|stupa|temple|tower|đền/, 'pagoda', 2.8], [/monument|tượng đài|cột cờ|flag|statue|memorial|lăng|mausoleum|đài/, 'monument', 2.8],
    [/village|làng|lang_|craft|nghề|house|phố|pho_/, 'craft_village', 4.2], [/lake|hồ|ho_|đầm|lagoon/, 'lake', 2.2]
  ];
  var LM_BUILD = {
    thap_cham_ponagar:lmTower, chua_cau_hoi_an:lmCoveredBridge, mui_ca_mau_tau:lmCape,
    hang_son_doong:lmCave, nha_rong_tay_nguyen:lmRong,
    thap_rua_the_huc: lmThapRuaTheHuc, khue_van_cac: lmKhueVanCac, chua_mot_cot: lmChuaMotCot, ngo_mon_hue: lmNgoMonHue,
    cau_rong_da_nang: lmCauRongDaNang, hon_trong_mai: lmHonTrongMai, cot_co_lung_cu: lmCotCoLungCu, cho_ben_thanh: lmChoBenThanh,
    cho_noi_cai_rang: lmChoNoiCaiRang, cot_moc_chu_quyen: lmCotMocChuQuyen,
    mountain: lmMountain, pagoda: lmPagoda, tamquan: lmTamQuan, citadel: lmCitadel, bridge: lmBridge, lighthouse: lmLighthouse, boats: lmBoats, cave: lmCave, karst: lmKarst, terraces: lmTerraces, rong: lmRong, waterfall: lmWaterfall, monument: lmMonument, palace: lmPalace, basalt: lmBasalt, craft_village: lmCraftVillage, lake: lmLake, shrine: lmShrine
  };
  var LM_DEFAULT = { ancient_capital: ['tamquan', 'craft_village'], ancient_pagoda_mountain: ['pagoda', 'mountain'], karst_bay: ['karst', 'boats'], terraced_highland: ['terraces', 'rong'], limestone_cave_forest: ['cave', 'waterfall'], imperial_citadel: ['palace', 'citadel'], coastal_sand_island: ['lighthouse', 'boats'], basalt_pine_plateau: ['basalt', 'rong'], metropolis_port: ['monument', 'boats'], mekong_floating_wetland: ['boats', 'craft_village'] };
  var LM_R = {
    thap_cham_ponagar:3.85,chua_cau_hoi_an:4.12,mui_ca_mau_tau:3.45,hang_son_doong:3.8,nha_rong_tay_nguyen:2.8,
    thap_rua_the_huc: 4.6, khue_van_cac: 3.4, chua_mot_cot: 3.6, ngo_mon_hue: 5.2, cau_rong_da_nang: 4.8,
    hon_trong_mai: 3.8, cot_co_lung_cu: 4.2, cho_ben_thanh: 4.2, cho_noi_cai_rang: 4.4, cot_moc_chu_quyen: 4.2,
    mountain: 4.4, pagoda: 2.8, tamquan: 3.4, citadel: 5.2, bridge: 3.6, lighthouse: 1.8, boats: 4.0, cave: 3.8, karst: 3.6, terraces: 3.8, rong: 2.8, waterfall: 3.4, monument: 2.8, palace: 4.8, basalt: 3.0, craft_village: 4.2, lake: 2.2, shrine: 2.6
  };
  function lmKind(lm, biome, k) {
    // Các tỉnh miền núi dùng chung mã mô hình cột cờ trong dữ liệu cũ.
    if(lm.uniqueModel==='cot_co_lung_cu' && !/lũng cú/i.test(lm.name))return /đền/i.test(lm.name)?'pagoda':'mountain';
    if(lm.uniqueModel==='cho_ben_thanh' && /nhà hát/i.test(lm.name))return 'palace';
    if(lm.uniqueModel==='chua_mot_cot' && !/một cột/i.test(lm.name))return 'pagoda';
    if(lm.uniqueModel==='hang_son_doong' && /hương tích/i.test(lm.name))return 'pagoda';
    if(lm.uniqueModel==='hon_trong_mai' && /tà đùng/i.test(lm.name))return 'lake';
    if (lm.uniqueModel && LM_BUILD[lm.uniqueModel]) return lm.uniqueModel;
    if(lm.propType==='citadel_gate') return 'citadel';
    if(lm.propType==='ancient_temple' || lm.propType==='pagoda_stream') return 'pagoda';
    var s = ((lm.uniqueModel || '') + ' ' + (lm.propType || '') + ' ' + (lm.name || '') + ' ' + (lm.id || '')).toLowerCase();
    for (var i = 0; i < LM_RULES.length; i++) if (LM_RULES[i][0].test(s)) return LM_RULES[i][1];
    var d = LM_DEFAULT[biome] || ['shrine', 'pagoda']; return k % 3 === 2 ? 'shrine' : d[k % 2];
  }

  /* Trung tâm Pokémon mái đỏ Việt Nam */
  function buildPokeCenter(B, BL, c) {
    B.box(8.2, 0.3, 6.0, 0xd9d2c0, 0xe8e2d2).at(0, 0.3, 0);
    [-1,1].forEach(function(k){
      B.push().at(k*3.05,0,0).box(.19,2.5,4.15,0xb54531,0xff9250).pop();
      B.push().at(k*3.16,.68,0).box(.06,1.26,3.4,0x195568,0xa3edff).pop();
      for(var j=-2;j<=2;j++) B.push().at(k*3.2,.65,j*.79).box(.09,1.34,.08,0xffedcf).pop();
      B.push().at(k*3.24,.5,0).box(.42,.14,3.7,0x844332).pop();
      B.push().at(k*3.46,0,2).cyl(.29,.42,.53,7,0x8b4829,0xf28d4a).at(0,.84,0)
        .sphere(.48,7,4,0x20513b,0x99d74e).at(0,.45,0).sphere(.32,6,4,0x457643,0xc7e479).pop();
    });
    B.box(6.0, 2.5, 4.0, 0xf6f1e6, 0xffffff).push().at(0, 1.4, 2.01).box(6.04, 0.35, 0.05, 0xd8323a, 0xe8584f).pop();
    B.push().at(0, 2.5, 0).roof(7.4, 5.2, 2.0, 0.6, 0xd8322b, 0xf26a4a, 0.55).pop();
    B.push().at(0, 0, 2.0).box(5.0, 2.0, 0.9, 0xf6f1e6, 0xffffff).at(0, 2.0, 0).roof(5.8, 1.9, 1.1, 0.4, 0xd8322b, 0xf26a4a, 0.5).pop();
    [-2.3, -0.8, 0.8, 2.3].forEach(function (x) { B.push().at(x, 0, 2.55).cyl(0.17, 0.17, 2.1, 6, 0xb81d24, 0xd8323a, true).pop(); });
    B.push().at(0, 3.6, 2.05).ball(0.62).pop();
    B.push().at(0, 0, 2.46).box(2.0, 1.6, 0.06, 0x3a2a1a).pop();
    BL.push().at(0, 0.05, 2.5).box(1.8, 1.5, 0.05, 0xfff0a0, 0xffe27a).pop();
    BL.push().at(-3.4, 0.3, 2.6).box(0.3, 0.4, 0.3, 0xff7a2a, 0xffc060).pop(); BL.push().at(3.4, 0.3, 2.6).box(0.3, 0.4, 0.3, 0xff7a2a, 0xffc060).pop();
    c.lanterns.push([-3.4, 0.9, 2.6], [3.4, 0.9, 2.6]); c.glowAt.push([-0.1, 1.0, 3.1, 4.0]);
    B.push().at(0,-.17,3.12).box(2.8,.18,.41,0x786456,0xe5ceae).pop();
  }
  /* Cổng Đấu Trường Giải Đấu Tỉnh (cờ hội) */
  function buildArena(B, BL, c, open) {
    var red = 0xb81d24, gold = 0xe2a72c;
    B.push().at(0, 0, -3.6).cyl(5.4, 5.6, 0.3, 14, 0xb99a5a, 0xe9d6a8).at(0, 0.3, 0).cyl(4.7, 4.7, 0.05, 14, 0x9a2a2a, 0xc94a3a).pop();
    B.box(10, 0.3, 3.0, 0xcfc7b4, 0xe4dcc8).at(0, 0.3, 0);
    [-4, 4].forEach(function (x) { B.push().at(x, 0, 0).box(1.2, 5.4, 1.2, red, 0xd8323a).at(0, 5.4, 0).box(1.6, 0.4, 1.6, gold, 0xf6cc58).pop(); });
    B.push().at(0, 4.6, 0).box(8.8, 0.9, 1.0, red, 0xd8323a).pop().push().at(0, 5.5, 0).roof(11.4, 3.8, 2.6, 0.9, gold, 0xf6cc58, 0.55).pop();
    [-1.7, 1.7].forEach(function (x) { B.push().at(x, 0, 0.2).cyl(0.2, 0.2, 4.6, 6, red, 0xd8323a, true).pop(); });
    BL.push().at(0, 4.7, 0.52).box(5.4, 0.55, 0.04, 0xffd23a, 0xffe680).pop();
    [-5.2, -3.2, 3.2, 5.2].forEach(function (x, k) {
      B.push().at(x, 0, 1.8).cyl(0.05, 0.05, 4.2, 5, 0xeeeeee, 0xeeeeee, true).pop();
      var f = makeFlag(1.5, 1.0, { phase: k * 0.9 }); f.position.set(x + 0.04, 3.1, 1.8); c.dyn.add(f); c.flags.push(f);
    });
    var pc = [0xd8323a, 0xf2c230, 0x2f7fd1, 0x4ac26a, 0xaf52de];
    for (var i = 0; i < 14; i++) { var x = -4.6 + i * 0.7, y = 4.25 - Math.sin(i / 13 * PI) * 0.5; BL.tri([x, y, 1.0], [x + 0.5, y, 1.0], [x + 0.25, y - 0.55, 1.0], pc[i % 5]); BL.tri([x + 0.5, y, 1.0], [x, y, 1.0], [x + 0.25, y - 0.55, 1.0], pc[i % 5]); }
    BL.push().at(-4.9, 5.7, 0).box(0.4, 0.5, 0.4, 0xff7a2a, 0xffc060).pop(); BL.push().at(4.9, 5.7, 0).box(0.4, 0.5, 0.4, 0xff7a2a, 0xffc060).pop();
    c.lanterns.push([-4.9, 6.0, 0], [4.9, 6.0, 0]);
    B.push().at(-3.2, 0, -3.4).cyl(0.25, 0.2, 1.3, 6, 0x5a3a24).pop().push().at(3.2, 0, -3.4).cyl(0.25, 0.2, 1.3, 6, 0x5a3a24).pop();
    BL.push().at(-3.2, 1.3, -3.4).cone(0.3, 0.7, 5, 0xff6a1a, 0xffd23a).pop(); BL.push().at(3.2, 1.3, -3.4).cone(0.3, 0.7, 5, 0xff6a1a, 0xffd23a).pop();
    c.glowAt.push([-3.2, 1.9, -3.4, 3], [3.2, 1.9, -3.4, 3]);
    if (!open) { c.arenaClosed = true; }
  }
  function buildMarket(B, BL, c, r) {
    B.box(3.0, 0.1, 2.2, 0xa88a58).at(0, 0.1, 0);
    [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]].forEach(function (p) { B.push().at(p[0], 0, p[1]).cyl(0.06, 0.06, 2.0, 4, 0x6b4a2b, 0x6b4a2b, true).pop(); });
    for (var i = 0; i < 6; i++) B.push().at(-1.25 + i * 0.5, 2.0, 0).box(0.5, 0.06, 2.4, i % 2 ? 0xf6f1e6 : 0xd8323a).pop();
    B.push().at(0, 0.1, -0.4).box(2.4, 0.7, 0.8, 0x8a6a3a, 0xa88a58).pop();
    for (i = 0; i < 6; i++) B.push().at(-1.0 + i * 0.4, 0.8, -0.4).sphere(0.15, 4, 3, [0xd8323a, 0xf2c230, 0x4ac26a, 0xff8a3a, 0xaf52de, 0x2f7fd1][i]).pop();
  }

  /* ---- khởi tạo cảnh thực địa ---- */
  /* Đường đi tự động dùng cùng kiểm tra mặt nước, cầu và vật cản với bước đi tay.
     Chấm tròn là các điểm trên đường thật. Người chơi vẫn gặp thú khi băng qua cỏ. */
  function deepWater(ow,x,z) {
    return Math.abs(x)>22.8 || Math.abs(z)>22.8 ||
      (ow.groundY(x,z)<-.32 && !(ow.biome==='karst_bay' && ow.pathDist(x,z)<.76));
  }
  function canStep(ow,x,z,pad) {
    if(deepWater(ow,x,z)) return false;
    for(var i=0;i<ow.colliders.length;i++){
      var c=ow.colliders[i], dx=c.x-x,dz=c.z-z,r=c.r+pad;
      if(dx*dx+dz*dz<r*r) return false;
    }
    return true;
  }
  function onFoot(ow,x1,z1,x2,z2,pad) {
    var n=Math.ceil(Math.hypot(x2-x1,z2-z1)/.115);
    for(var j=1;j<=n;j++)
      if(!canStep(ow,lerp(x1,x2,j/n),lerp(z1,z2,j/n),pad)) return false;
    return true;
  }
  function navigateTo(x,z,openTarget) {
    var ow=S.ow; if(!ow || ow.locked || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    var pl=ow.player, target=ow.inter.find(function(i){return Math.hypot(i.x-x,i.z-z)<.02;});
    var radius=target?target.r-.22:.39, step=.375, dim=123, half=(dim-1)/2;
    // Lưới chỉ tạo khi người chơi dùng chỉ đường, dùng lại giữa các hành trình.
    if(!ow.navGrid){
      var grid=ow.navGrid=new Uint8Array(dim*dim);
      for(var v=0;v<grid.length;v++){
        var xx=(v%dim-half)*step,zz=(Math.floor(v/dim)-half)*step;
        grid[v]=canStep(ow,xx,zz,.375)?(ow.nearGrass(xx,zz)?5:ow.pathDist(xx,zz)<.86?1:2):0;
      }
    }
    var nav=ow.navGrid, result=[], start=-1, best=Infinity;
    var sx=Math.round(pl.x/step)+half, sz=Math.round(pl.z/step)+half;
    function node(i){return {x:(i%dim-half)*step,z:(Math.floor(i/dim)-half)*step};}
    for(var u=-3;u<=3;u++)for(var w=-3;w<=3;w++){
      var ni=sx+u+(sz+w)*dim;
      if(!nav[ni]) continue;
      var at=node(ni),gap=Math.hypot(at.x-pl.x,at.z-pl.z);
      if(gap<best && onFoot(ow,pl.x,pl.z,at.x,at.z,.319)){
        start=ni;best=gap;
      }
    }
    if(start<0)return false;
    var from=new Int32Array(nav.length).fill(-1), cost=new Float32Array(nav.length).fill(Infinity);
    var heap=[], end=-1;
    function push(i,f){
      var j=heap.length;
      while(j && heap[(j-1)>>1].f>f){heap[j]=heap[(j-1)>>1];j=(j-1)>>1;}
      heap[j]={i:i,f:f,g:cost[i]};
    }
    function pop(){
      var a=heap[0],b=heap.pop();
      if(heap.length){
        var j=0;
        while(j*2+1<heap.length){
          var k=j*2+1;
          if(k+1<heap.length && heap[k+1].f<heap[k].f)k++;
          if(heap[k].f>=b.f)break;
          heap[j]=heap[k];j=k;
        }
        heap[j]=b;
      }
      return a;
    }
    cost[start]=0; push(start,0);
    while(heap.length){
      var cur=pop(),id=cur.i;
      if(cur.g>cost[id])continue;
      var p=node(id);
      if(Math.hypot(p.x-x,p.z-z)<radius){
        var wrong=target && !openTarget && ow.inter.some(function(q){
          var d=Math.hypot(q.x-p.x,q.z-p.z);
          return q!==target && d<q.r && d<Math.hypot(p.x-x,p.z-z)+.06;
        });
        if(!wrong){ end=id; break; }
      }
      for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){
        var next=id+i+j*dim;
        if((!i&&!j)||!nav[next] || (i&&j && (!nav[id+i]||!nav[id+j*dim])))continue;
        var nextCost=cur.g+(i&&j?1.4142:1)*(1+.23*(nav[next]-1));
        if(nextCost>=cost[next])continue;
        if(!onFoot(ow,p.x,p.z,p.x+i*step,p.z+j*step,.345))continue;
        from[next]=id; cost[next]=nextCost;
        push(next,nextCost+Math.hypot(x-p.x-i*step,z-p.z-j*step)/step);
      }
    }
    if(end<0)return false;
    for(var l=end;l>=0;l=from[l])result.push(node(l));
    result.reverse();
    // Rút gọn trên đoạn thẳng, không cắt góc qua hàng rào hay bờ hồ.
    var points=[], here=pl;
    for(var idx=0;idx<result.length;idx++){
      var last=Math.min(result.length-1,idx+7);
      while(last>idx && !onFoot(ow,here.x,here.z,result[last].x,result[last].z,.345))last--;
      points.push(result[last]);here=result[last];idx=last;
    }
    pl.dest={x:here.x,z:here.z,route:points,index:0,stop:.015,target:openTarget?target:null,near:target};
    return true;
  }
  function showRoute(ow,t) {
    var d=ow.player.dest;
    if(!d || !d.route){if(ow.routeDots)ow.routeDots.visible=false;return;}
    if(!ow.routeDots){
      var g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(64*3),3));
      ow.routeDots=new THREE.Points(g,new THREE.PointsMaterial({
        size:.24,map:discTex(),color:0xfff3ad,transparent:true,depthWrite:false,fog:false
      }));
      ow.routeDots.frustumCulled=false;S.group.add(ow.routeDots);
    }
    var dots=ow.routeDots;dots.visible=true;
    var pts=dots.geometry.attributes.position, n=0, a=ow.player, along=.5+t*.75%.55;
    for(var i=d.index;i<d.route.length && n<64;i++){
      var b=d.route[i], len=Math.hypot(b.x-a.x,b.z-a.z);
      while(along<=len && n<64 && len>0){
        var x=lerp(a.x,b.x,along/len),z=lerp(a.z,b.z,along/len);
        pts.setXYZ(n++,x,Math.max(ow.groundY(x,z)+.24,WL+.31),z);
        along+=.55;
      }
      along-=len; a=b;
    }
    dots.geometry.setDrawRange(0,n);pts.needsUpdate=true;
  }

  // Đèn lụa có khung tre và tua dưới đáy. Các quầng màu dùng chung một vật liệu.
  function lightFestival(ow,b,lit,group,urban) {
    var x=ow.start[0],z=ow.start[1],y=ow.plazaY;
    var sea=ow.biome==='karst_bay', lamps=[];
    var glow=ow.groundLightMat=new THREE.MeshBasicMaterial({
      map:glowTex(),color:0xff932e,transparent:true,opacity:0,depthWrite:false,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false
    });
    function lantern(cx,cy,cz,k,short){
      var base=short?1.52:2.16;
      b.push().at(cx,cy-.26,cz).cyl(.16,.14,.45,7,0x514044,0x977738)
        .at(0,.45,0).cyl(.071,.054,base+.27,7,0x5a3927,0x954431)
        .at(0,base+.09,0).box(.94,.086,.084,0x954431,0xd58a40)
        .at(0,.18,0).cyl(.104,.104,.06,8,0x753227,0xe8ad49)
        .at(0,.06,0).cone(.094,.155,6,0xad591e,0xffcf5c).pop();
      var sx=cx+.32*k,sy=cy+base-.19;
      b.push().at(sx,sy-.59,cz).cyl(.032,.011,.29,6,0xbf1522,0xffb23a).at(0,.29,0)
        .cyl(.11,.12,.044,8,0x592e22,0xffcc67).at(0,.49,0)
        .cyl(.12,.11,.044,8,0xba622a,0xffbe54).at(0,.045,0)
        .cyl(.014,.014,.24,4,0x4a3227,0x743925).pop();
      var silk=k<0?0xff6b2a:0xf05b21;
      lit.push().at(sx,sy-.03,cz).sc(.93,1.13,.93).sphere(.238,10,6,0xbe162e,silk)
        .at(0,-.057,0).cyl(.245,.245,.11,10,0xff952a,0xffda5c).pop();
      ow.lanterns.push([sx,sy,cz]);
      var pool=new THREE.Mesh(SHADOW_GEO,glow);
      pool.position.set(cx,cy+.12,cz);pool.scale.set(4.4,1,4.4);
      group.add(pool); lamps.push([cx,cz]);
    }
    [-1,1].forEach(function(k){
      lantern(x+k*1.79,y,z-.96,k,true);
      if(urban || sea)lantern(x+k*1.62,y,z+1.18,k,true);
    });
    ow.paths.forEach(function(seg,i){
      var len=Math.hypot(seg[2]-x,seg[3]-z);
      if(seg[0]!==x || seg[1]!==z ||len<6 || (!urban && !sea && i%2))return;
      for(var l=4.8;l<len-2;l+=6.8){
        var k=i%2?-1:1, offset=sea?.77:1.14;
        var cx=x+((seg[2]-x)*l+k*(seg[3]-z)*offset)/len;
        var cz=z+((seg[3]-z)*l-k*(seg[2]-x)*offset)/len;
        var cy=ow.groundY(cx,cz);
        if((!sea && cy<.11) || !canStep(ow,cx,cz,.12) && !sea ||
          Math.abs(cx-x)<1.48 && cz>z || lamps.some(function(a){return Math.hypot(a[0]-cx,a[1]-cz)<3.8;})) continue;
        lantern(cx,Math.max(cy,WL+.19),cz,-k,sea);
      }
    });
  }

  function lotusLake(b,x,y,z,r,count){
    for(var i=0;i<count;i++){
      var s=.13+.18*r(), dx=(r()-.5)*1.65,dz=(r()-.5)*1.4;
      b.push().at(x+dx,y+.015+r()*.024,z+dz).ry(r()*TAU).sc(s,s,s);
      var leaf=pick([0x568c43,0x489c69,0x76be65],r);
      for(var j=0;j<8;j++){
        var a=j*.72,an=a+.72;
        b.tri([0,0,0],[Math.cos(an),.1,Math.sin(an)],[Math.cos(a),.1,Math.sin(a)],leaf,shadec(leaf,1.12),shadec(leaf,1.16));
      }
      if(i===1 || r()<.095){
        for(j=0;j<6;j++){
          b.push().ry(j*TAU/6).rz(-.67).cyl(.08,.24,.54,4,0xd94d81,0xff9ec3)
            .at(0,.54,0).cone(.24,.28,4,0xff9ec3,0xffedf7).pop();
        }
        b.cyl(.22,.29,.53,6,0xd55a83,0xffdf74);
      }
      b.pop();
    }
  }

  function botanics(ow,B) {
    var r=rng(ow.seed^0x516bb025), ground=ow.groundY, pal=ow.pal;
    var dense=S.renderer.type==='webgl', extra=[], bushes=[], shore=[];
    var trees=0, ponds=0,grass=0;
    var coast=/karst|coastal/.test(ow.biome), pine=/mountain|pine|terraced/.test(ow.biome);
    function flower(x,y,z,color,s){
      B.push().at(x,y,z).ry(r()*TAU).sc(s,s,s);
      B.cone(.08,.26,4,0x235342,0xabdd4f).at(0,.22,0);
      for(var i=0;i<5;i++)B.push().ry(i*TAU/5).at(.078,.03,0).rz(-.9).cone(.069,.092,4,color,0xfff4dc).pop();
      B.cyl(.056,.059,.097,5,0xff853c,0xffdc53).pop();
    }
    function bush(x,y,z,scale){
      var leaf=mixc(0x398664,0x80b745,r());
      for(var j=-1;j<2;j++){
        var rad=scale*(.28+.13*r());
        B.push().at(x+j*.35*scale,y+rad*.25,z+r()*.27).ry(r()*PI)
          .sc(1,.89,1).sphere(rad,5,3,shadec(leaf,.49),shadec(leaf,1.27)).pop();
      }
      if(r()<.87){
        var bloom=pick([0xff5870,0xffb442,0xfffbeb,0xed7288,0xf7c4dc],r);
        for(j=0;j<4;j++)flower(x+(r()-.5)*.82*scale,y+.15*scale,z+r()*.37,bloom,.72+r()*.48);
      }
      bushes.push([x,z,scale]);
    }
    // Lẻ tẻ những hòn cuội và lá trên bờ.
    for(var i=0;i<(dense?1780:350);i++){
      var x=(r()-.5)*45,z=(r()-.5)*45,y=ground(x,z),d=ow.pathDist(x,z);
      if(d<1.04 || Math.hypot(x-ow.start[0],z-ow.start[1])<2.41)continue;
      if(y<WL-.08){
        if(!coast && ponds<(dense?16:4) && y>-.96 && r()<.26){
          lotusLake(B,x,WL,z,r,6);ponds++;
        }
        continue;
      }
      if(y<.13 && shore.length<(dense?95:20)){
        var rock=mixc(pal.rock,0x8e8371,r());
        B.push().at(x,y-.02,z).ry(r()*PI).sc(1,.48,.66)
          .sphere(.16+r()*.28,5,3,shadec(rock,.73),shadec(rock,1.37)).pop();
        shore.push([x,z]);
      }
      if(y<.12)continue;
      // Tránh để tán cây chắn công trình và điểm xuất phát.
      if(ow.pois.some(function(p){return Math.hypot(p.x-x,p.z-z)<p.r*.85;}))continue;
      var open=canStep(ow,x,z,.48);
      if(!open)continue;
      var canPlant= d>1.84 && (Math.abs(x-ow.start[0])>2.95 || z<ow.start[1]-4 || z>ow.start[1]+9)
        && !ow.pois.some(function(p){return z>p.z-2 && z<p.z+6.4 && Math.abs(x-p.x)<2.1;})
        && !extra.some(function(p){return Math.hypot(x-p[0],z-p[1])<2.72;});
      if(canPlant && trees<(dense?48:15) && r()<.32){
        var plant=coast || ow.biome==='mekong_floating_wetland'?treePalm:
          pine?(r()<.67?treePine:treeBlossom):(r()<.24?treeBlossom:treeRound);
        plant(B,x,y,z,.74+r()*.5,pal,r);
        extra.push([x,z]);trees++;
        ow.colliders.push({x:x,z:z,r:.23});
        continue;
      }
      if(d>1.12 && bushes.length<(dense?68:14) && (r()<.135 || d<1.57 && r()<.45)
        && !bushes.some(function(b){return Math.hypot(b[0]-x,b[1]-z)<.92;})){
        bush(x,y,z,.8+r()*.67);
        continue;
      }
      if(grass<(dense?780:100)){
        var tint=mixc(pal.g2,0x2d9b5c,r()*.65);
        var sc=.88+r()*.9,tip=shadec(tint,1.39);
        for(var j=-1;j<2;j++){
          var h=(.08+r()*.18)*sc;
          B.tri([x+j*.092-.058,y-.023,z],[x+j*.092+.058,y-.023,z],[x+j*.21,y+h,z-.048],shadec(tint,.57),tint,tip);
        }
        grass++;
      }
    }
    if(ow.prov.layoutArchetype==='hoan_kiem_lake_island'){
      [[-1,4],[1.2,3.5],[-3.4,3.1],[-4.6,1.1],[4,3.25],[-3.9,-2.7],[2.35,-2.9]].forEach(function(p){lotusLake(B,p[0],WL,p[1],r,8);});
      [[-4.8,-4],[-6.3,.78],[-3.7,-6.3],[5.8,-4.45],[6.98,-1.4]].forEach(function(p,i){
        var x=p[0],z=p[1],y=ground(x,z);
        if(y>.03&&ow.pathDist(x,z)>1.05&&canStep(ow,x,z,.35)){
          (i%2?treeWillow:treeBlossom)(B,x,y,z,1.12,pal,r);
          ow.colliders.push({x:x,z:z,r:.26});
        }
      });
    }
    // Bóng tiếp xúc dưới chân cây và công trình chỉ tính một lần.
    var attr=ow.terrain.geometry.attributes, coords=attr.position, cols=attr.color;
    var shades=ow.colliders.map(function(c){return [c.x,c.z,c.r+1.6];}).concat(bushes);
    var shadeAt=new Map();
    for(i=0;i<coords.count;i++){
      var tx=coords.getX(i),tz=coords.getZ(i),key=tx*101+tz;
      var darkness=shadeAt.get(key);
      if(darkness===undefined){
        darkness=0;
        for(j=0;j<shades.length;j++){
          var v=shades[j],rx=tx-v[0],rz=tz-v[1],rr=v[2];
          if(Math.abs(rx)>rr||Math.abs(rz)>rr)continue;
          darkness+=Math.max(0,1-(rx*rx+rz*rz)/(rr*rr))*.37;
        }
        darkness=clamp(darkness,0,.56);shadeAt.set(key,darkness);
      }
      cols.setXYZ(i,cols.getX(i)*(1-darkness),cols.getY(i)*(1-darkness*.76),cols.getZ(i)*(1-darkness*.35));
    }
    cols.needsUpdate=true;
  }
  function plaza(g,ow,urban,harbour) {
    var x=ow.start[0],z=ow.start[1],y=ow.groundY(x,z);
    var B=new Builder(), side=harbour?0x55372a:0x775540;
    B.push().at(x,y-.5,z).cyl(2.34,2.26,.53,48,side,0xab794b)
      .at(0,.53,0).cyl(2.28,2.19,.085,48,0x79533d,0xffd394)
      .at(0,.084,0).cyl(2.12,2.09,.02,48,0x94603d,0x4b7977).pop();
    var base=B.mesh('l');base.receiveShadow=true;g.add(base);
    var tex=canvasTex('dongson_'+(harbour?'sea':urban?'city':'village'),768,768,function(c,w,h){
      c.translate(w/2,h/2);
      var ink=harbour?'#214e58':urban?'#28605b':'#80543a',pale='#f9d293',warm='#c78850';
      function ring(r,f,l){
        c.beginPath();c.arc(0,0,r,0,TAU);
        if(l){c.strokeStyle=f;c.lineWidth=l;c.stroke();}
        else{c.fillStyle=f;c.fill();}
      }
      function poly(coords,col) {
        c.beginPath();coords.forEach(function(p){c.lineTo(p[0],p[1]);});c.closePath();c.fillStyle=col;c.fill();
      }
      ring(380,ink);ring(369,pale,5);ring(355,warm,8);ring(302,pale,5);ring(290,warm,3);
      for(var i=0;i<48;i++){
        c.rotate(TAU/48);
        poly([[311,0],[347,-19],[347,19]],pale);
        poly([[323,0],[341,-10],[341,10]],warm);
      }
      ring(197,warm,5);ring(185,pale,5);ring(174,warm);
      for(i=0;i<12;i++){
        c.rotate(TAU/12);
        // Chim Lạc, đuôi xòe và mỏ hướng theo vòng tròn.
        poly([[-59,-249],[-10,-242],[7,-267],[55,-243],[11,-249],[0,-221],[-22,-213]],pale);
        poly([[-59,-237],[-22,-209],[-41,-214]],warm);
        poly([[-25,-242],[-49,-274],[1,-249]],warm);
        poly([[0,-174],[-31,-71],[31,-71]],pale);
        poly([[0,-148],[-14,-81],[14,-81]],ink);
      }
      ring(80,pale);ring(63,ink);ring(50,warm);ring(42,pale);
      var rr=rng(128);
      for(i=0;i<6200;i++){
        var a=rr()*TAU,r=rr()*377;
        c.fillStyle=rr()>.5?'#4c2f2222':'#fffdef2e';
        c.fillRect(Math.cos(a)*r,Math.sin(a)*r,1+rr()*4,1+rr()*3);
      }
    });
    tex.generateMipmaps=true; tex.minFilter=THREE.LinearMipmapLinearFilter;
    var seal=new THREE.Mesh(SHADOW_GEO,new THREE.MeshLambertMaterial({map:tex,alphaTest:.4}));
    seal.scale.set(4.26,1,4.26); seal.position.set(x,y+.148,z);
    seal.receiveShadow=true;seal.userData.zBias=-.24;g.add(seal);
    ow.plazaY=y+.15;
  }


  function v9Water(opt){
    if(!v9Rich())return new THREE.MeshLambertMaterial(opt);
    return new THREE.MeshStandardMaterial(Object.assign({roughness:.37,envMapIntensity:.48},opt));
  }
  function shimmer(ow,mat,geo,depthAt,scale){
    if(!v9Rich())return;
    ow.waveTime={value:0};ow.sunWater={value:new THREE.Vector3(.94,.88,.76)};
    var p=geo.attributes.position,shallow=new Float32Array(p.count);
    for(var i=0;i<p.count;i++)shallow[i]=clamp(depthAt(i,p.getX(i),p.getZ(i)),0,1.4);
    geo.setAttribute('depth9',new THREE.BufferAttribute(shallow,1));
    var sky={value:new THREE.Color()};
    addAnim(function(t){
      sky.value.setHex(TODS[S.tod].hor).convertSRGBToLinear();
      ow.waveTime.value=t;
    });
    mat.customProgramCacheKey=function(){return 'water10'+scale;};
    mat.onBeforeCompile=function(sh){
      sh.uniforms.clock9=ow.waveTime;sh.uniforms.sunWater=ow.sunWater;sh.uniforms.v9Sky=sky;
      sh.vertexShader='attribute float depth9; varying vec3 wave9;\n'+sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nwave9=vec3(position.xz*'+scale.toFixed(3)+',depth9);');
      sh.fragmentShader='varying vec3 wave9; uniform float clock9; uniform vec3 sunWater,v9Sky;\n'+sh.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=pow(max(diffuseColor.rgb,vec3(0.)),vec3(1.72));')
      .replace('#include <normal_fragment_maps>',[
        '#include <normal_fragment_maps>',
        'vec2 w9=wave9.xy; float t9=clock9*1.37;',
        'float fold9=sin(dot(w9,vec2(1.7,.63))+.76*t9)+cos(w9.y*2.37-t9);',
        'float f9=sin(w9.y*8.3+fold9+t9)+sin(w9.y*11.7+w9.x*2.1-fold9-t9*.73)+cos(w9.x*5.1-w9.y*4.2+t9*.8);',
        'normal=normalize(mat3(viewMatrix)*vec3(.062*fold9,1.,.053*f9));'
      ].join('\n'))
      .replace('#include <tonemapping_fragment>',[
        'float fres9=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);',
        'float foam9=1.-smoothstep(.025,.15,abs(wave9.z-.13-.055*fold9-.028*f9));',
        'float lum9=dot(gl_FragColor.rgb,vec3(.3,.59,.11));gl_FragColor.rgb=max(mix(vec3(lum9),gl_FragColor.rgb,1.42),vec3(0.));',
        'gl_FragColor.rgb=mix(gl_FragColor.rgb,v9Sky,.02+.62*fres9);',
        '#if NUM_DIR_LIGHTS > 0',
        'vec3 half9=normalize(directionalLights[0].direction+normalize(vViewPosition));',
        'vec3 rip9=normalize(normal+mat3(viewMatrix)*vec3(.05*sin(w9.x*23.+t9*3.1+f9),0.,.05*cos(w9.y*27.-t9*2.7+fold9)));',
        'gl_FragColor.rgb+=directionalLights[0].color*(.34*pow(max(dot(rip9,half9),0.),210.)+.045*pow(max(dot(normal,half9),0.),14.));',
        '#endif',
        'gl_FragColor.rgb+=sunWater*(smoothstep(2.55,3.,f9)*.27+foam9*.48);',
        '#include <tonemapping_fragment>'
      ].join('\n'));
    };
  }
  // Khiên lục giác: viền sáng theo góc nhìn, ô lục giác mảnh và vệt năng lượng chạy dọc thân cầu.
  function shieldMat10() {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { opacity: { value: .13 }, time: { value: 0 } },
      vertexShader: 'varying vec3 n,v,o;void main(){o=normalize(position);vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float opacity,time;varying vec3 n,v,o;float hx(vec2 p){p=abs(p);return max(dot(p,vec2(.5,.8660254)),p.x);}void main(){vec2 q=vec2(atan(o.z,o.x)*3.8197,asin(clamp(o.y,-1.,1.))*4.6),s=vec2(1.,1.7320508),h=s*.5,a=mod(q,s)-h,b=mod(q-h,s)-h,c=dot(a,a)<dot(b,b)?a:b;float edge=smoothstep(.43,.49,hx(c))*smoothstep(.98,.7,abs(o.y)),f=pow(1.-abs(dot(normalize(n),normalize(v))),2.6),w=smoothstep(.12,0.,abs(fract(o.y*.5-time*.22)-.5));vec3 k=mix(vec3(.3,.85,1.),vec3(1.,.82,.4),smoothstep(-.4,.9,o.y));gl_FragColor=vec4(k*(f*1.05+edge*(.2+.75*w+.5*f)+w*.05)*(opacity*6.),1.);}' });
  }
  function waterBiome(b) { return b === 'karst_bay' || b === 'mekong_floating_wetland'; }
  // Nhút nhát thì lùi xa, tò mò thì lại gần rồi đứng nhìn, hung hăng thì đuổi một đoạn ngắn.
  function mood10(OW, m, dt, foot) {
    var pl = OW.player, dx = pl.x - m.x, dz = pl.z - m.z, d = Math.hypot(dx, dz) || 1;
    m.rest -= dt;
    if (m.mood > 0) {
      m.mood -= dt;
      if (m.mood <= 0) { m.pace = 1; m.rest = 6 + Math.random() * 4; m.tx = m.x; m.tz = m.z; m.wait = .8; if (m.emote) { m.emote.visible = false; } return; }
      var sg = m.temper === 'shy' ? -1 : 1, stop = m.temper === 'curious' && d < 2.15;
      if (stop) { m.tx = m.x; m.tz = m.z; m.wait = .3; m.g.userData.hop = Math.abs(Math.sin(OW.beat = S.time * 5)) * .16; }
      else {
        var L = 1.3, nx = clamp(m.x + sg * dx / d * L, -22, 22), nz = clamp(m.z + sg * dz / d * L, -22, 22);
        if (OW.groundY(nx, nz) > .12 && foot(OW, m.x, m.z, nx, nz, .28)) { m.tx = nx; m.tz = nz; m.wait = 0; } else if (m.temper !== 'shy') m.mood = Math.min(m.mood, .2);
      }
      if (m.emote) { m.emote.position.y = m.g.userData.size * 1.02 + .35 + .06 * Math.sin(S.time * 7); }
      return;
    }
    if (m.temper === 'calm' || m.rest > 0 || pl.cool > 0 || d > (m.temper === 'bold' ? 4.6 : 5.4)) return;
    m.mood = m.temper === 'bold' ? 3.2 : m.temper === 'shy' ? 2.2 : 5; m.pace = m.temper === 'bold' ? 2.3 : m.temper === 'shy' ? 2.6 : 1.5;
    if (!m.emote) {
      m.emote = makeLabel(m.temper === 'bold' ? '!' : m.temper === 'shy' ? '~' : '?', { height: .62, size: 46, bg: null, color: m.temper === 'bold' ? '#ff6b4a' : m.temper === 'shy' ? '#bfe6ff' : '#ffe27a' });
      m.g.add(m.emote); m.emote.position.y = m.g.userData.size + .4; S.billboards.push(m.emote);
    }
    m.emote.visible = true;
    if (m.temper === 'bold') cry(m.id);
  }
  MODES.PROVINCE_OVERWORLD_25D = {
    enter: function (pl) {
      pl = pl || {}; var prov = pl.province || provById(pl.provinceId) || provList()[0] || { id: 'P00', name: 'Vô Danh', biome: 'ancient_capital', landmarks: [], wildPool: { common: [16, 19, 21, 25], uncommon: [], rare: [], apex: [] }, recommendedLv: [5, 12] };
      var biome = BIOME_PAL[prov.biome] ? prov.biome : 'ancient_capital', pal = BIOME_PAL[biome], seed = hashStr(prov.id), r = rng(seed ^ 0x9e3779b9), g = S.group;
      var OW = S.ow = {
        prov: prov, biome: biome, pal: pal, seed: seed, r: r, H: null, grid: new Float32Array((GRID + 1) * (GRID + 1)), pois: [], paths: [], colliders: [], inter: [], mons: [], npcs: [], grass: [], lanterns: [], glowAt: [], flags: [], fadeLabels: [], trail: [], follower: null, dyn: new THREE.Group(),
        player: { x: 0, z: 2, face: 1, dir: 'down', moving: false, dest: null, grassAcc: 0, cool: 1.5, step: 0 }, locked: false, camDist: 20.5, camPitch: 38 * PI / 180, camX: 0, camZ: 0, nearest: null, markers: pl.questMarkers || {}, tournamentOpen: !!pl.tournamentOpen, t0: 0, pal2: pal
      };
      g.add(OW.dyn);
      S.fogRange = [24, 54]; S.overworldTOD = pl.timeOfDay !== undefined ? pl.timeOfDay : S.tod; applyTOD(S.overworldTOD);
      /* --- đặc trưng ngẫu nhiên theo tỉnh --- */
      var dirA = r() * TAU, f = OW.f = { lx: (r() - 0.5) * 8, lz: (r() - 0.5) * 8, lr: 5.5 + r() * 2, rz: (r() - 0.5) * 12, dir: [Math.cos(dirA), Math.sin(dirA)], cd: 8 + r() * 3, cr: 12 + r() * 2, cz: [(r() - 0.5) * 20, (r() - 0.5) * 20, (r() - 0.5) * 20], cph: [r() * 6, r() * 6, r() * 6], cx: [(r() - 0.5) * 20, (r() - 0.5) * 20] };
      /* --- POI: địa danh, trung tâm, đấu trường, thủ lĩnh, chợ --- */
      var lms = (prov.landmarks || []).slice(0, 4), pois = OW.pois, k;
      lms.forEach(function (lm, i) {
        var kind = lmKind(lm, biome, i), rr = LM_R[kind] || 3, x = clamp(lm.x === undefined ? (r() - 0.5) * 30 : lm.x, -19, 19), z = clamp(lm.z === undefined ? (r() - 0.5) * 30 : lm.z, -19, 19);
        pois.push({ kind: 'landmark', sub: kind, id: lm.id, name: lm.name, x: x, z: z, r: rr, lm: lm, idx: i });
      });
      function farthest(rad, minGap, forbidNearStart) {
        var best = null, bd = -Infinity;
        for (var q = 0; q < 160; q++) {
          var x = (r() - 0.5) * 32, z = (r() - 0.5) * 32, md = 99;
          for (var j = 0; j < pois.length; j++) { var d = Math.hypot(pois[j].x - x, pois[j].z - z) - pois[j].r - rad; if (d < md) md = d; }
          if (rad > 5 && pois.some(function(p){ return p.kind==="landmark" && Math.abs(p.x-x)<8 && z>p.z && z-p.z<21; })) md-=18;
          if (forbidNearStart && Math.hypot(x, z - 2) < 5) continue;
          if (md > bd) { bd = md; best = [x, z]; }
        }
        return best;
      }
      var pc = farthest(4.2); pois.push({ kind: 'pokecenter', id: 'pokecenter', name: 'Trung Tâm Pokémon', x: pc[0], z: pc[1], r: 4.2 });
      var ar = farthest(5.4); pois.push({ kind: 'arena', id: 'arena', name: 'Đấu Trường Giải Đấu ' + prov.name, x: ar[0], z: ar[1], r: 6.0 });
      var gd = [ar[0] + (ar[0] > 0 ? -5.6 : 5.6), ar[1] + 5.2]; gd = [clamp(gd[0], -20, 20), clamp(gd[1], -20, 20)];
      pois.push({ kind: 'guardian', id: 'guardian', name: (prov.guardianTrainer && prov.guardianTrainer.name) || 'Thủ Lĩnh Hộ Vệ', x: gd[0], z: gd[1], r: 1.6, small: true });
      var mk0 = farthest(2.4); pois.push({ kind: 'market', id: 'market', name: 'Chợ Đặc Sản ' + prov.name, x: mk0[0], z: mk0[1], r: 2.6 });
      if (biome === 'ancient_capital' && prov.layoutArchetype !== 'hoan_kiem_lake_island') pois.push({ kind: 'islet', x: f.lx, z: f.lz, r: 2.2, h: 0.5 });
      var arch = prov.layoutArchetype || '';
      OW.start = (function () {
        var best = [0, 2], bd = -1;
        var cands = [[0, 2], [0, -3], [3, 6], [-3, 6], [6, 2], [-6, 2], [0, 9], [8, -4], [-8, -4], [0, -8], [-8, 8], [8, 8]];
        cands.forEach(function (c2) {
          var md = 99;
          pois.forEach(function (p) { var d = Math.hypot(p.x - c2[0], p.z - c2[1]) - p.r; if (d < md) md = d; });
          if (arch === 'hoan_kiem_lake_island' && Math.hypot(c2[0], c2[1]) < 7.2) md -= 10;
          if (md > bd) { bd = md; best = c2; }
        });
        return best;
      })();
      /* --- đường: hub xuất phát → từng POI --- */
      pois.forEach(function (p) { if (p.kind !== 'islet') OW.paths.push([OW.start[0], OW.start[1], p.x, p.z]); });
      // Nối cầu gỗ Cô Tô từ bến Thủ lĩnh, không xuyên qua Hòn Trống Mái.
      if(prov.id==='P19'){
        var ha=pois.find(function(p){return p.id==='qn_halong';});
        var co=pois.find(function(p){return p.id==='qn_coto';});
        OW.paths.forEach(function(seg){
          if(co && seg[2]===co.x && seg[3]===co.z){
            seg[0]=gd[0]; seg[1]=gd[1];
          }
          if(ha && seg[2]===ha.x && seg[3]===ha.z){
            var d=Math.hypot(ha.x-seg[0],ha.z-seg[1]);
            seg[2]=ha.x+3.23*(seg[0]-ha.x)/d;
            seg[3]=ha.z+3.23*(seg[1]-ha.z)/d;
          }
        });
      }
      /* --- hàm độ cao (hỗ trợ 16 bố cục tỉnh layoutArchetype) --- */
      function Efun(x, z) {
        if (arch === 'phu_quoc_emerald_peninsula' || arch === 'chu_quyen_coral_atoll') return -1.3;
        if (arch === 'dragon_bridge_coast' || arch === 'cham_coastal_dunes') return x > 8 ? -1.2 : BIOME_EDGE[biome];
        if (biome === 'coastal_sand_island') { var sd = x * f.dir[0] + z * f.dir[1]; return lerp(0.3, -1.2, smooth(f.cd + 6, f.cd + 10, sd)); }
        if (biome === 'metropolis_port') { var sd2 = x * f.dir[0] + z * f.dir[1]; return lerp(0.35, -1.4, smooth(f.cd + 2, f.cd + 5, sd2)); }
        return BIOME_EDGE[biome];
      }
      function baseH(x, z) {
        var s = seed, n1 = fbm(x * 0.06, z * 0.06, s, 3), n2 = fbm(x * 0.16, z * 0.16, s + 7, 2), h, d;
        switch (arch) {
          case 'hoan_kiem_lake_island':
            d = Math.hypot(x, z);
            h = 0.42 + n2 * 0.2 - (1 - smooth(4.7, 7.4, d)) * 1.45;
            if (d < 2.2) h = lerp(0.45, h, smooth(1.2, 2.2, d));
            if (x > 1 && Math.abs(z - x * 0.18) < 1.0 && d < 6.4) h = Math.max(h, 0.24);
            return h;
          case 'imperial_perfume_river':
            d = Math.abs(z - (5.2 + Math.sin(x * 0.16) * 2.3));
            h = 0.42 + n2 * 0.18 - (1 - smooth(1.6, 3.3, d)) * 1.55;
            if (z < -10) h += smooth(-10, -18, z) * 0.9 * n1;
            return h;
          case 'dragon_bridge_coast':
            d = Math.abs(x - (2.2 + Math.sin(z * 0.14) * 1.9));
            h = 0.44 + n2 * 0.16 - (1 - smooth(1.6, 3.4, d)) * 1.65;
            if (x > 11.5) h -= smooth(11.5, 16, x) * 1.7;
            return h;
          case 'lungcu_canyon_terraces':
            d = Math.abs(z - (-7.0 + Math.sin(x * 0.18) * 2.6));
            h = 0.55 + n1 * 4.5 * smooth(2, 16, Math.max(0, z + 5)) + n2 * 0.4;
            var ql = h / 0.65, fl2 = Math.floor(ql); h = (fl2 + smooth(0.65, 1.0, ql - fl2)) * 0.65;
            if (d < 3.4) h = lerp(-1.45, h, smooth(1.4, 3.4, d));
            return h;
          case 'mekong_floating_crossroads':
            h = 0.28 + n2 * 0.12;
            var k1 = Math.abs(z - (Math.sin(x * 0.17) * 2.5));
            var k2 = Math.abs(x - (Math.sin(z * 0.18) * 2.2));
            var k3 = Math.abs((x + z) * 0.7 - 2.0);
            h -= (1 - smooth(1.2, 2.7, Math.min(k1, k2))) * 1.35;
            h -= (1 - smooth(0.8, 2.1, k3)) * 0.95;
            return h;
          case 'ha_long_karst_archipelago':
            d = Math.hypot(x - OW.start[0], z - OW.start[1]);
            h = -0.95 + n1 * 1.35 + (1 - smooth(4, 10, d)) * 1.25;
            return h;
          case 'sapa_cloud_valley':
            d = Math.abs(z - Math.sin(x * 0.2) * 2.2);
            h = 0.35 + smooth(2.5, 15, d) * (3.2 + n1 * 1.6);
            var qs = h / 0.58, fls = Math.floor(qs); h = (fls + smooth(0.65, 1.0, qs - fls)) * 0.58;
            if (d < 1.8) h -= (1 - smooth(0.5, 1.8, d)) * 0.95;
            return h;
          case 'phong_nha_river_grotto':
            d = Math.abs(z - (3.5 + Math.sin(x * 0.2) * 2.5));
            h = 0.36 + smooth(-2, -16, z) * (2.6 + n1 * 1.6) - (1 - smooth(1.2, 2.8, d)) * 1.45;
            return h;
          case 'tay_nguyen_crater_lake':
            d = Math.hypot(x + 4.5, z + 4.5);
            h = 0.95 + n1 * 1.4 + n2 * 0.35;
            if (d < 6.5) h += Math.exp(-Math.pow((d - 5.2) / 1.4, 2)) * 0.95 - (1 - smooth(2.8, 5.0, d)) * 2.1;
            return h;
          case 'saigon_river_bend':
            d = Math.abs(x - (-4 + Math.sin(z * 0.16) * 5.2));
            return 0.4 + n2 * 0.12 - (1 - smooth(1.6, 3.2, d)) * 1.65;
          case 'phu_quoc_emerald_peninsula':
            d = Math.hypot(x * 0.85, (z + 2) * 0.72);
            return 1.05 * (1 - smooth(7, 17, d)) + n1 * 0.95 * (1 - smooth(8, 16, d)) - smooth(12, 19, d) * 1.3;
          case 'chu_quyen_coral_atoll':
            d = Math.hypot(x, z);
            if (d < 3.6) return 0.42 + n2 * 0.15;
            if (d < 6.8) return -0.65 + n2 * 0.2;
            if (d < 13.5) return 0.35 + n2 * 0.25 - Math.abs(d - 10) * 0.12;
            return -1.45 + n1 * 0.3;
          case 'tam_coc_limestone_river':
            d = Math.abs(x - Math.sin(z * 0.22) * 3.8);
            h = 0.34 + n2 * 0.18 - (1 - smooth(1.2, 2.6, d)) * 1.35;
            if (Math.abs(x) > 8.5) h += smooth(8.5, 16, Math.abs(x)) * 2.6 * n1;
            return h;
          case 'dalat_pine_lake_hills':
            d = Math.hypot(x * 0.65 - 1.0, z + Math.sin(x * 0.25) * 1.6);
            return 0.75 + n1 * 2.4 * smooth(3.5, 12, d) - (1 - smooth(2.2, 4.4, d)) * 1.5;
          case 'cham_coastal_dunes':
            return 0.45 + n1 * 1.6 + Math.sin(x * 0.35 + z * 0.2) * 0.35 - smooth(8, 15, x) * 2.2;
          case 'red_river_delta_citadel':
            d = Math.abs((x + z * 0.45) - 10.5);
            return 0.38 + n2 * 0.14 - (1 - smooth(1.4, 3.0, d)) * 1.4;
        }
        switch (biome) {
          case 'ancient_capital': d = Math.hypot(x - f.lx, z - f.lz); h = 0.4 + n1 * 0.5 - (1 - smooth(f.lr * 0.6, f.lr * 1.1, d)) * 1.5; break;
          case 'ancient_pagoda_mountain': d = Math.abs(z - (f.rz + Math.sin(x * 0.22) * 3)); h = -0.3 + n1 * 5.2 * (0.35 + 0.65 * smooth(4, 16, Math.hypot(x * 0.8, z))) - (1 - smooth(0.9, 2.4, d)) * 1.5; break;
          case 'karst_bay': h = -1.1 + n1 * 0.7; break;
          case 'terraced_highland': h = 0.4 + n1 * 4.8 * smooth(2, 16, Math.hypot(x, z * 0.9)) + n2 * 0.5; var q = h / 0.6, fl = Math.floor(q); h = (fl + smooth(0.65, 1.0, q - fl)) * 0.6; break;
          case 'limestone_cave_forest': h = 0.3 + n1 * 2.6 + n2 * 0.7; break;
          case 'imperial_citadel': d = Math.hypot(x, z); h = 0.36 + n2 * 0.14 - (1 - smooth(0.7, 2.0, Math.abs(d - f.cr))) * 1.1; break;
          case 'coastal_sand_island': var sd3 = x * f.dir[0] + z * f.dir[1]; h = 0.35 + n1 * 1.0 + n2 * 0.25 - smooth(f.cd, f.cd + 5, sd3) * 2.6; break;
          case 'basalt_pine_plateau': h = 1.1 + n1 * 1.8 + n2 * 0.4; break;
          case 'metropolis_port': var sd4 = x * f.dir[0] + z * f.dir[1]; h = 0.38 + n2 * 0.1 - smooth(f.cd - 1, f.cd + 1.5, sd4) * 2.2; break;
          default: h = 0.24 + n2 * 0.1;
            for (var c3 = 0; c3 < 3; c3++) { var dd = Math.abs(z - (f.cz[c3] + Math.sin(x * (0.18 + c3 * 0.07) + f.cph[c3]) * 3.2)); h -= (1 - smooth(0.9, 2.5, dd)) * 1.2; }
            var dd2 = Math.abs(x - (f.cx[0] + Math.sin(z * 0.2 + f.cph[0]) * 2.5)); h -= (1 - smooth(0.8, 2.2, dd2)) * 1.1;
        }
        return h;
      }
      function distSeg(px, pz, s) { var ax = s[0], az = s[1], bx = s[2], bz = s[3], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1); return Math.hypot(px - (ax + dx * t), pz - (az + dz * t)); }
      function pathW(x, z) { var m = 99; for (var i = 0; i < OW.paths.length; i++) { var d = distSeg(x, z, OW.paths[i]); if (d < m) m = d; } return m; }
      OW.pathDist = pathW;
      OW.Hfun = function (x, z) {
        var h = baseH(x, z), m = Math.max(Math.abs(x), Math.abs(z)), E = Efun(x, z);
        if (m > 19) h = lerp(h, E, smooth(19, 24, m));
        if (m > 24) { var rise = (E > 0 ? BIOME_RISE[biome] : 0) * smooth(24, 36, m) * (0.5 + 0.9 * fbm(x * 0.1, z * 0.1, seed + 9, 2)); h = E + rise; }
        else {
          var hp = h;
          for (var i = 0; i < pois.length; i++) { var p = pois[i], d = Math.hypot(x - p.x, z - p.z), w = 1 - smooth(p.r * 0.75, p.r * 1.35 + 1, d); if (p.sub==="thap_rua_the_huc") w = 1-smooth(1,2,d); if(p.sub==="hon_trong_mai"){hp=lerp(hp,-.54,1-smooth(2.6,4.2,d));w=0;} if (w > 0) hp = lerp(hp, p.h !== undefined ? p.h : 0.4, w); }
          var pd = pathW(x, z), pw = 1 - smooth(0.55, 1.7, pd);
          if (pw > 0 && biome !== 'karst_bay' && !(arch==='hoan_kiem_lake_island' && Math.hypot(x,z)<5.1)) { var target = hp > 0.05 ? hp * 0.5 + 0.12 : 0.16; hp = lerp(hp, Math.max(target, hp > 0.05 ? 0.12 : target), pw * 0.85); }
          var homeDist=Math.hypot(x-OW.start[0],z-OW.start[1]);
          // Mặt sân trung tâm phẳng, dốc nhẹ theo vành ngoài.
          h = lerp(OW.hubY,hp,smooth(2.35,3.65,homeDist));
        }
        return h;
      };
      OW.hubY=biome==='karst_bay'?WL+.13:Math.max(.23,.5*baseH(OW.start[0],OW.start[1])+.13);
      /* --- lưới độ cao 48x48 --- */
      var NV = GRID + 1, ix, iz;
      for (iz = 0; iz < NV; iz++) for (ix = 0; ix < NV; ix++) OW.grid[iz * NV + ix] = OW.Hfun(ix - HALF, iz - HALF);
      OW.groundY = function (x, z) {
        var gx = x + HALF, gz = z + HALF;
        if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return OW.Hfun(x, z);
        var i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, G = OW.grid;
        return lerp(lerp(G[j0 * NV + i0], G[j0 * NV + i0 + 1], fx), lerp(G[(j0 + 1) * NV + i0], G[(j0 + 1) * NV + i0 + 1], fx), fz);
      };
      var gY = OW.groundY;
      /* --- mảng cỏ cao --- */
      var nGrass = waterBiome(biome) ? 4 : 6, tries = 0;
      while (OW.grass.length < nGrass && tries++ < 300) {
        var gx2 = (r() - 0.5) * 40, gz2 = (r() - 0.5) * 40, rad2 = 2.0 + r() * 1.8, hh = gY(gx2, gz2), ok = hh > 0.12 && hh < 2.6 && pathW(gx2, gz2) > rad2 + 0.8 && Math.hypot(gx2 - OW.start[0], gz2 - OW.start[1]) > rad2 + 3;
        for (k = 0; ok && k < pois.length; k++) if (Math.hypot(gx2 - pois[k].x, gz2 - pois[k].z) < pois[k].r + rad2 + 0.5) ok = false;
        for (k = 0; ok && k < OW.grass.length; k++) if (Math.hypot(gx2 - OW.grass[k].x, gz2 - OW.grass[k].z) < OW.grass[k].r + rad2 + 1) ok = false;
        for (k = 0; ok && k < 8; k++) { if (gY(gx2 + Math.cos(k) * rad2 * 0.8, gz2 + Math.sin(k) * rad2 * 0.8) < 0.05) ok = false; }
        if (ok) OW.grass.push({ x: gx2, z: gz2, r: rad2 });
      }
      /* --- terrain mesh 48x48 (+ tường núi/biển bao quanh) --- */
      var P3 = new Float32Array(NV * NV * 3), C3 = new Float32Array(NV * NV * 3), UV3 = new Float32Array(NV * NV * 2), I3 = [], WP = [], vi2 = 0, slopeAt, patchAt, colorAt;
      colorAt = function (x, z, h) {
        var n = vnoise(x * 0.35, z * 0.35, seed) * 0.6 + vnoise(x * 1.3, z * 1.3, seed + 4) * 0.4, c = mixc(pal.g1, pal.g2, n);
        var e = 0.7, sl = Math.max(Math.abs(OW.Hfun(x + e, z) - h), Math.abs(OW.Hfun(x, z + e) - h)) / e;
        if (biome === 'terraced_highland') { var band = Math.floor(h / 0.6); c = mixc(band % 2 ? pal.g1 : pal.g2, pal.g2, n * 0.4); }
        if (biome === 'basalt_pine_plateau') c = mixc(c, pal.dirt, smooth(0.45, 0.75, vnoise(x * 0.2, z * 0.2, seed + 2)) * 0.6);
        if (biome === 'coastal_sand_island') c = mixc(pal.sand, c, 0.35 + 0.4 * n);
        if (biome === 'metropolis_port') c = mixc(c, pal.dirt, 0.35);
        if (sl > 0.8) c = mixc(c, pal.rock, smooth(0.8, 1.5, sl));
        if (h < 0.25) c = mixc(c, pal.sand, 1 - smooth(0.0, 0.25, h));
        if (h < 0) { var t = smooth(0, 1.2, -h); c = mixc(mixc(pal.sand, pal.wS, 0.55), pal.wD, t); }
        var pd = OW.pathDist(x, z), pw = 1 - smooth(0.45, 1.15, pd);
        if (pw > 0 && biome !== 'karst_bay' && h>0 && Math.max(Math.abs(x), Math.abs(z)) < 23.5) {
          var bridge = h < 0.2 && baseH(x, z) < 0.0;
          c = mixc(c, bridge ? 0x8a6a3a : mixc(pal.path, n > 0.5 ? 0xffffff : pal.dirt, 0.12), pw);
        }
        for (var j = 0; j < pois.length; j++) { var pp = pois[j]; if (pp.kind === 'islet' || pp.small) continue; var dd = Math.hypot(x - pp.x, z - pp.z); if (dd < pp.r * 0.85) c = mixc(c, (biome === 'metropolis_port' || biome === 'imperial_citadel' || biome === 'ancient_capital') ? 0xc9bc9e : pal.path, (1 - smooth(pp.r * 0.55, pp.r * 0.85, dd)) * 0.7); }
        for (j = 0; j < OW.grass.length; j++) { var gp = OW.grass[j], gd = Math.hypot(x - gp.x, z - gp.z); if (gd < gp.r) c = mixc(c, shadec(pal.g2, 0.72), (1 - smooth(gp.r * 0.6, gp.r, gd)) * 0.6); }
        return c;
      };
      OW.colorAt = colorAt;
      for (iz = 0; iz < NV; iz++) for (ix = 0; ix < NV; ix++) {
        var xx = ix - HALF, zz = iz - HALF, hh2 = OW.grid[iz * NV + ix], cc = colorAt(xx, zz, hh2);
        P3[vi2 * 3] = xx; P3[vi2 * 3 + 1] = hh2; P3[vi2 * 3 + 2] = zz; C3[vi2 * 3] = cc[0]; C3[vi2 * 3 + 1] = cc[1]; C3[vi2 * 3 + 2] = cc[2];
        UV3[vi2 * 2] = xx * 0.28; UV3[vi2 * 2 + 1] = zz * 0.28; vi2++;
      }
      var wxs = [], wzs = [];
      for (iz = 0; iz < GRID; iz++) for (ix = 0; ix < GRID; ix++) {
        var a = iz * NV + ix, b = a + 1, cI = a + NV, d = cI + 1, H = OW.grid;
        var hmax = Math.max(H[a], H[b], H[cI], H[d]), hmin = Math.min(H[a], H[b], H[cI], H[d]);
        if (hmax < -0.3) { wxs.push(ix - HALF); wzs.push(iz - HALF); continue; }
        I3.push(a, cI, b, b, cI, d);
        if (hmin < 0.0) { wxs.push(ix - HALF); wzs.push(iz - HALF); }
      }
      var tTile = terrainTileTex(biome, pal);
      var tMat = v9Stone({ vertexColors:true,map:tTile },false);
      if (TODS[S.tod]) { var ttc = TODS[S.tod].tint; tMat.color.setRGB(ttc[0], ttc[1], ttc[2]); }
      S.tintMats.push(tMat);
      var tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(P3, 3)); tg.setAttribute('color', new THREE.BufferAttribute(C3, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(UV3, 2)); tg.setIndex(I3); tg = tg.toNonIndexed(); tg.computeVertexNormals();
      var terrain = new THREE.Mesh(tg, tMat); terrain.frustumCulled = false; terrain.receiveShadow = true; g.add(terrain); OW.terrain = terrain;
      /* skirt */
      var SB = new Builder(), cs4 = 4, sx, sz;
      for (sz = -40; sz < 40; sz += cs4) for (sx = -40; sx < 40; sx += cs4) {
        if (sx >= -24 && sx + cs4 <= 24 && sz >= -24 && sz + cs4 <= 24) continue;
        var h00 = OW.Hfun(sx, sz), h10 = OW.Hfun(sx + cs4, sz), h01 = OW.Hfun(sx, sz + cs4), h11 = OW.Hfun(sx + cs4, sz + cs4);
        if (Math.max(h00, h10, h01, h11) < -0.3) { wxs.push(sx); wzs.push(-9999 - sz); continue; }
        var k00 = colorAt(sx, sz, h00), k10 = colorAt(sx + cs4, sz, h10), k01 = colorAt(sx, sz + cs4, h01), k11 = colorAt(sx + cs4, sz + cs4, h11);
        var hi = Math.max(h00, h10, h01, h11); if (hi > 3) { var rk = mixc(pal.rock, 0xffffff, clamp((hi - 5) * 0.12, 0, 0.6)); k00 = mixc(k00, rk, 0.5); k10 = mixc(k10, rk, 0.5); k01 = mixc(k01, rk, 0.5); k11 = mixc(k11, rk, 0.5); }
        SB.quad([sx, h00, sz], [sx, h01, sz + cs4], [sx + cs4, h11, sz + cs4], [sx + cs4, h10, sz], k00, k01, k11, k10);
        if (Math.min(h00, h10, h01, h11) < 0) { wxs.push(sx); wzs.push(-9999 - sz); }
      }
      var skMesh = SB.mesh('l');
      var skPos = skMesh.geometry.attributes.position.array, skUV = new Float32Array(skPos.length / 3 * 2);
      for (var si2 = 0; si2 < skPos.length / 3; si2++) { skUV[si2 * 2] = skPos[si2 * 3] * 0.28; skUV[si2 * 2 + 1] = skPos[si2 * 3 + 2] * 0.28; }
      skMesh.geometry.setAttribute('uv', new THREE.BufferAttribute(skUV, 2));
      skMesh.material = tMat; skMesh.receiveShadow = true; g.add(skMesh);
      /* nước: ô nhỏ 1x1 trong sân chơi, ô 4x4 ngoài rìa */
      var WB = new Builder(), wcols = [pal.wS, pal.wD];
      for (k = 0; k < wxs.length; k++) {
        var wxx = wxs[k], wzz = wzs[k], big = wzz < -5000, cz2 = big ? -9999 - wzz : wzz, sz2 = big ? cs4 : 1, hdepth = Math.max(0, -OW.Hfun(wxx + sz2 / 2, cz2 + sz2 / 2)), wc = mixc(pal.wS, pal.wD, smooth(0, 1.2, hdepth));
        WB.quad([wxx, WL, cz2 + sz2], [wxx + sz2, WL, cz2 + sz2], [wxx + sz2, WL, cz2], [wxx, WL, cz2], wc);
      }
      var wm = WB.mesh('l'), wTex = waterTileTex(biome);
      var wPos=wm.geometry.attributes.position, wCol=wm.geometry.attributes.color;
      for(var wi=0;wi<wPos.count;wi++){
        var depth=-OW.Hfun(wPos.getX(wi),wPos.getZ(wi));
        var tint=mixc(pal.wS,pal.wD,smooth(0,1.2,depth));
        wCol.setXYZ(wi,tint[0],tint[1],tint[2]);
      }
      var wmPos = wm.geometry.attributes.position.array, wmUV = new Float32Array(wmPos.length / 3 * 2);
      for (var wi2 = 0; wi2 < wmPos.length / 3; wi2++) { wmUV[wi2 * 2] = wmPos[wi2 * 3] * 0.36; wmUV[wi2 * 2 + 1] = wmPos[wi2 * 3 + 2] * 0.36; }
      wm.geometry.setAttribute('uv', new THREE.BufferAttribute(wmUV, 2));
      wm.material = v9Water({vertexColors:true,map:wTex});
      shimmer(OW,wm.material,wm.geometry,function(i,x,z){return WL-OW.Hfun(x,z);},1);
      if (TODS[S.tod]) { var wtc = TODS[S.tod].tint; wm.material.color.setRGB(wtc[0], wtc[1], wtc[2]); }
      S.tintMats.push(wm.material);
      wm.userData.zBias = 0.6; wm.receiveShadow = true; OW.water = wm; OW.waterTex = wTex; OW.waterBase = Float32Array.from(wm.geometry.attributes.color.array); g.add(wm);
      OW.waterN = wm.geometry.attributes.position.count;
      /* --- cỏ cao (mỗi mảng 1 mesh, lắc theo gió) --- */
      OW.grass.forEach(function (gp,patchIndex) {
        var r=rng(seed ^ (patchIndex+6)*99991);
        var GB = new Builder(), cnt = Math.round(gp.r * gp.r * 7.5), j;
        for (j = 0; j < cnt; j++) {
          var a2 = r() * TAU, d2 = Math.sqrt(r()) * gp.r * 0.95, tx = Math.cos(a2) * d2, tz = Math.sin(a2) * d2, ty = gY(gp.x + tx, gp.z + tz) - gY(gp.x, gp.z), hh3 = 0.55 + r() * 0.35, cg = mixc(pal.g2, 0x2e8a3a, 0.4 + r() * 0.3), ct = mixc(cg, 0xd5ff7a, 0.45);
          for (var bl = 0; bl < 3; bl++) { var ang = bl * PI / 3 + r(); GB.push().at(tx, ty-.03, tz).ry(ang);
            var lean=(bl-1)*.28;
            GB.quad([-.13,0,0],[.13,0,0],[lean*.35+.08,hh3*.67,.08],[lean*.35-.08,hh3*.67,.08],shadec(cg,.6),shadec(cg,.6),cg,cg);
            GB.tri([lean*.35-.08,hh3*.67,.08],[lean*.35+.08,hh3*.67,.08],[lean,hh3,.16],cg,cg,ct);
            GB.pop(); }
        }
        var gm = GB.mesh('l2'); gm.matrixAutoUpdate = false; gm.castShadow = true; gm.receiveShadow = true; gm.userData.gx = gp.x; gm.userData.gz = gp.z; gm.userData.gy = gY(gp.x, gp.z); gm.userData.ph = r() * 6;
        gm.matrix.set(1, 0, 0, gp.x, 0, 1, 0, gm.userData.gy, 0, 0, 1, gp.z, 0, 0, 0, 1); gm.matrixWorldNeedsUpdate = true; g.add(gm); gp.mesh = gm;
      });
      OW.nearGrass = function (x, z) { for (var i = 0; i < OW.grass.length; i++) { var gp = OW.grass[i]; if (Math.hypot(x - gp.x, z - gp.z) < gp.r * 0.8) return true; } return false; };
      /* --- công trình (gộp batch) --- */
      var B = new Builder(), BL = new Builder(), ctx = { dyn: OW.dyn, flags: OW.flags, lanterns: OW.lanterns, glowAt: OW.glowAt, pal: pal, r: r };
      var colliders = OW.colliders;
      function placed(x, z, fn, rot, ycfg) { var y = gY(x, z); B.push().at(x, y, z); BL.push().at(x, y, z); if (rot) { B.ry(rot); BL.ry(rot); } fn(); B.pop(); BL.pop(); }
      pois.forEach(function (p) {
        var y = p.sub==='hon_trong_mai'?WL-.16:gY(p.x, p.z);
        if (p.kind === 'landmark') {
          ctx.glowAt = OW.glowAt; var rot = (p.idx % 2 ? 1 : -1) * 0.12; var fx = LM_BUILD[p.sub] || lmShrine;
          var bL0 = OW.lanterns.length; B.m.identity(); BL.m.identity();
          B.push().at(p.x, y, p.z).ry(rot); BL.push().at(p.x, y, p.z).ry(rot); var before = OW.glowAt.length; fx(B, BL, ctx, r); B.pop(); BL.pop();
          var cr = Math.cos(rot), sr = Math.sin(rot);
          OW.flags.forEach(function (fl) {
            if (!fl.userData.placed) {
              fl.userData.placed = true;
              var fx0 = fl.position.x, fz0 = fl.position.z;
              fl.position.x = p.x + fx0 * cr + fz0 * sr;
              fl.position.y += y;
              fl.position.z = p.z - fx0 * sr + fz0 * cr;
              fl.rotation.y += rot;
            }
          });
          for (var gi = before; gi < OW.glowAt.length; gi++) {
            var gx0 = OW.glowAt[gi][0], gz0 = OW.glowAt[gi][2];
            OW.glowAt[gi][0] = p.x + gx0 * cr + gz0 * sr; OW.glowAt[gi][1] += y; OW.glowAt[gi][2] = p.z - gx0 * sr + gz0 * cr;
          }
          for (var li = bL0; li < OW.lanterns.length; li++) {
            var lx0 = OW.lanterns[li][0], lz0 = OW.lanterns[li][2];
            OW.lanterns[li][0] = p.x + lx0 * cr + lz0 * sr; OW.lanterns[li][1] += y; OW.lanterns[li][2] = p.z - lx0 * sr + lz0 * cr;
          }
          colliders.push({ x: p.x, z: p.z, r: p.r * 0.72 });
        } else if (p.kind === 'pokecenter') {
          var b0 = OW.glowAt.length, l0 = OW.lanterns.length; B.push().at(p.x, y, p.z); BL.push().at(p.x, y, p.z); buildPokeCenter(B, BL, ctx); B.pop(); BL.pop();
          for (var q1 = b0; q1 < OW.glowAt.length; q1++) { OW.glowAt[q1][0] += p.x; OW.glowAt[q1][1] += y; OW.glowAt[q1][2] += p.z; } for (q1 = l0; q1 < OW.lanterns.length; q1++) { OW.lanterns[q1][0] += p.x; OW.lanterns[q1][1] += y; OW.lanterns[q1][2] += p.z; }
          colliders.push({ x: p.x, z: p.z - 0.6, r: 3.0 });
        } else if (p.kind === 'arena') {
          var b1 = OW.glowAt.length, l1 = OW.lanterns.length, f0 = OW.flags.length; B.push().at(p.x, y, p.z); BL.push().at(p.x, y, p.z); buildArena(B, BL, ctx, OW.tournamentOpen); B.pop(); BL.pop();
          for (q1 = b1; q1 < OW.glowAt.length; q1++) { OW.glowAt[q1][0] += p.x; OW.glowAt[q1][1] += y; OW.glowAt[q1][2] += p.z; } for (q1 = l1; q1 < OW.lanterns.length; q1++) { OW.lanterns[q1][0] += p.x; OW.lanterns[q1][1] += y; OW.lanterns[q1][2] += p.z; }
          for (q1 = f0; q1 < OW.flags.length; q1++) { OW.flags[q1].position.x += p.x; OW.flags[q1].position.y += y; OW.flags[q1].position.z += p.z; }
          colliders.push({ x: p.x - 4, z: p.z, r: 1.2 }, { x: p.x + 4, z: p.z, r: 1.2 });
        } else if (p.kind === 'market') {
          B.push().at(p.x, y, p.z); BL.push().at(p.x, y, p.z); buildMarket(B, BL, ctx, r); B.pop(); BL.pop(); colliders.push({ x: p.x, z: p.z - 0.4, r: 1.5 });
        } else if (p.kind === 'islet') {
          B.push().at(p.x, gY(p.x, p.z), p.z); BL.push(); lmLake(B, BL, ctx); B.pop(); BL.pop();
        }
      });
      OW.scatter = function (count, minD, accept, place) {
        var done = 0, tr = 0, placedPts = OW.placedPts || (OW.placedPts = []);
        while (done < count && tr++ < count * 14) {
          var x = (r() - 0.5) * 46, z = (r() - 0.5) * 46, h = gY(x, z);
          if (!accept(x, z, h)) continue;
          if(Math.abs(x-OW.start[0])<2.7 && z>OW.start[1] && z-OW.start[1]<8.6)continue;
          // Giữ lối nhìn từ đường chính tới các di tích.
          if (pois.some(function(p){ return p.kind === 'landmark' && z > p.z && z < p.z + 11 && Math.abs(x-p.x) < 4.5; })) continue;
          var ok = true, i;
          if(arch==="hoan_kiem_lake_island" && Math.hypot(x,z)<8.3) continue;
          for (i = 0; i < pois.length; i++) if (Math.hypot(x - pois[i].x, z - pois[i].z) < pois[i].r + 0.9) { ok = false; break; }
          if (!ok || pathW(x, z) < 1.3) continue;
          for (i = 0; i < placedPts.length; i++) if (Math.hypot(x - placedPts[i][0], z - placedPts[i][1]) < Math.max(minD, placedPts[i][2] || 0)) { ok = false; break; }
          if (!ok) continue;
          placedPts.push([x, z, minD * 0.5]); place(x, z, h); done++;
        }
        return done;
      };
      var land = function (x, z, h) { return h > 0.2 && h < 3.2; }, shore = function (x, z, h) { return h > 0.1 && h < 0.7; };
      var addTree = function (fn, s0, collide) { return function (x, z, h) { fn(B, x, h, z, s0 * (0.8 + r() * 0.5), pal, r); if (collide) colliders.push({ x: x, z: z, r: 0.32 * s0 }); }; };
      B.m.identity(); BL.m.identity();
      if(biome==='karst_bay') OW.paths.forEach(function(seg){
        var dx=seg[2]-seg[0], dz=seg[3]-seg[1], n=Math.ceil(Math.hypot(dx,dz)/.42);
        for(var i=0;i<n;i++){
          var x=seg[0]+dx*(i+.5)/n,z=seg[1]+dz*(i+.5)/n;
          if(Math.hypot(x-OW.start[0],z-OW.start[1])<2.1)continue;
          if(gY(x,z)>WL+.18) continue;
          B.push().at(x,WL+.09,z).ry(Math.atan2(dx,dz))
            .box(1.65,.12,.414,0x61412e,i%2?0xcb975f:0xba8659);
          if(i%5===0) [-1,1].forEach(function(k){
            B.push().at(k*.79,-.45,0).cyl(.084,.072,1.09,6,0x523127,0xffd88e).pop();
          });
          B.pop();
        }
      });
      var NT = 1;
      switch (biome) {
        case 'ancient_capital':
          OW.scatter(14, 1.8, function (x, z, h) { return h > 0.15 && Math.abs(Math.hypot(x - f.lx, z - f.lz) - (f.lr + 0.8)) < 1.5; }, addTree(treeWillow, 1.1, true));
          OW.scatter(10, 2.4, land, function (x, z, h) { if (r() < 0.5) treeBlossom(B, x, h, z, 1.0 + r() * 0.3, pal, r); else treeRound(B, x, h, z, 1.1 + r() * 0.3, pal, r); colliders.push({ x: x, z: z, r: 0.35 }); });
          OW.scatter(9, 3.2, function (x, z, h) { return h > 0.2 && OW.pathDist(x, z) < 6 && OW.pathDist(x, z) > 2.0; }, function (x, z, h) { houseTrad(B, x, h, z, 1.0, pal, r, Math.atan2(OW.start[0] - x, OW.start[1] - z)); colliders.push({ x: x, z: z, r: 1.3 }); });
          OW.scatter(10, 3, function (x, z, h) { return h > 0.15 && OW.pathDist(x, z) < 2.0 && OW.pathDist(x, z) > 1.35; }, function (x, z, h) { lanternPost(B, BL, x, h, z, OW.lanterns, 1); });
          break;
        case 'ancient_pagoda_mountain':
          OW.scatter(44, 1.5, function (x, z, h) { return h > 0.3; }, addTree(treePine, 1.15, true));
          OW.scatter(12, 2.2, function (x, z, h) { return h > 0.2; }, function (x, z, h) { rockB(B, x, h, z, 0.9 + r() * 0.8, pal, r); colliders.push({ x: x, z: z, r: 0.5 }); });
          OW.scatter(8, 3, function (x, z, h) { return h > 0.2 && OW.pathDist(x, z) < 3; }, function (x, z, h) { lanternPost(B, BL, x, h, z, OW.lanterns, 0.9); });
          break;
        case 'karst_bay':
          OW.scatter(15, 4.2, function (x, z, h) { return h < -0.55 && Math.max(Math.abs(x), Math.abs(z)) < 31; }, function (x, z, h) { karstPillar(B, x, h + 0.3, z, 0.8 + r() * 0.9, pal, r); colliders.push({ x: x, z: z, r: 1.8 }); });
          OW.scatter(24, 1.8, function (x, z, h) { return h > 0.15; }, addTree(treePalm, 1.0, true));
          OW.scatter(10, 3.6, function (x, z, h) { return h > -0.8 && h < -0.2; }, function (x, z, h) {
            var ang = r() * TAU; B.push().at(x, WL, z).ry(ang).frus(2.2, 0.9, 2.8, 1.2, 0.5, 0x7a4a2a, 0xa86a3a).at(0, 0.3, 0.2).cyl(0.05, 0.05, 2.6, 4, 0x6b4a2b, 0x6b4a2b, true).at(0, 0.3, 0).tri([0, 0, 0], [1.1, 0.1, 0], [0.05, 2.1, 0], 0xd8323a).tri([1.1, 0.1, 0], [0, 0, 0], [0.05, 2.1, 0], 0xd8323a).pop();
          });
          break;
        case 'terraced_highland':
          OW.scatter(14, 2.0, function (x, z, h) { return h > 0.3; }, function (x, z, h) { bamboo(B, x, h, z, 1, pal, r); colliders.push({ x: x, z: z, r: 0.6 }); });
          OW.scatter(6, 4.5, function (x, z, h) { return h > 0.4 && h < 4; }, function (x, z, h) { stiltHouse(B, x, h, z, 1.0, pal, r, r() * TAU); colliders.push({ x: x, z: z, r: 1.4 }); });
          OW.scatter(14, 1.8, function (x, z, h) { return h > 0.6; }, addTree(treePine, 1.0, true));
          break;
        case 'limestone_cave_forest':
          OW.scatter(30, 1.5, land, addTree(treeRound, 1.35, true)); OW.scatter(18, 1.8, land, addTree(treePalm, 1.0, true)); OW.scatter(10, 2.4, land, addTree(treePine, 1.2, true));
          OW.scatter(10, 3.4, land, function (x, z, h) { karstPillar(B, x, h, z, 0.8 + r() * 0.5, pal, r); colliders.push({ x: x, z: z, r: 1.4 }); });
          break;
        case 'imperial_citadel':
          OW.scatter(14, 2.4, land, function (x, z, h) { treeBlossom(B, x, h, z, 1.2, pal, r, r() < 0.7 ? 0xe8503a : 0xf08a3a); colliders.push({ x: x, z: z, r: 0.35 }); });
          OW.scatter(10, 2.6, land, addTree(treeRound, 1.2, true));
          for (var wi = -1; wi <= 1; wi += 2) { for (var wk = -17; wk <= 17; wk += 4) { [[wk, wi * 20], [wi * 20, wk]].forEach(function (pp) { if (pathW(pp[0], pp[1]) < 2.6) return; var bad = false; pois.forEach(function (q) { if (Math.hypot(q.x - pp[0], q.z - pp[1]) < q.r + 1.5) bad = true; }); if (bad) return; var yy = gY(pp[0], pp[1]); B.push().at(pp[0], yy, pp[1]).ry(Math.abs(pp[0]) > 19 ? PI / 2 : 0).box(4.2, 2.0, 0.9, 0xc9b79a, 0xdccbae).at(0, 2.0, 0); for (var mm = -1; mm <= 1; mm++) B.push().at(mm * 1.4, 0, 0).box(0.7, 0.4, 0.9, 0xdccbae, 0xe8dbc0).pop(); B.pop(); colliders.push({ x: pp[0], z: pp[1], r: 1.6 }); }); } }
          OW.scatter(12, 3, function (x, z, h) { return h > 0.15 && OW.pathDist(x, z) < 2.0 && OW.pathDist(x, z) > 1.35; }, function (x, z, h) { lanternPost(B, BL, x, h, z, OW.lanterns, 1); });
          break;
        case 'coastal_sand_island':
          OW.scatter(34, 1.6, function (x, z, h) { return h > 0.2; }, addTree(treePalm, 1.1, true));
          OW.scatter(9, 2.5, function (x, z, h) { return h > 0.15; }, function (x, z, h) { rockB(B, x, h, z, 0.8, pal, r); colliders.push({ x: x, z: z, r: 0.45 }); });
          OW.scatter(6, 3.4, function (x, z, h) { return h > -0.8 && h < -0.2; }, function (x, z, h) { B.push().at(x, WL, z).ry(r() * TAU).frus(2.0, 0.8, 2.6, 1.1, 0.45, 0x2f6fa8, 0x4a8fd0).at(0, 0.3, 0).cyl(0.04, 0.04, 1.8, 4, 0xdddddd, 0xdddddd, true).pop(); });
          OW.scatter(6, 3, function (x, z, h) { return h > 0.2 && h < 0.7; }, function (x, z, h) { B.push().at(x, h, z).cyl(0.04, 0.04, 1.6, 4, 0xeeeeee, 0xeeeeee, true).at(0, 1.6, 0).cone(0.8, 0.45, 8, [0xd8323a, 0xf2c230, 0x2f7fd1][(r() * 3) | 0], 0xffffff).pop(); });
          break;
        case 'basalt_pine_plateau':
          OW.scatter(36, 1.5, function (x, z, h) { return h > 0.5; }, addTree(treePine, 1.2, true));
          OW.scatter(7, 3.2, function (x, z, h) { return h > 0.5; }, function (x, z, h) { for (var q = 0; q < 6; q++) { var a3 = r() * TAU, d3 = r() * 1.2; B.push().at(x + Math.cos(a3) * d3, h, z + Math.sin(a3) * d3).cyl(0.36, 0.34, 0.9 + r() * 2.2, 6, 0x3d3d46, 0x6a6a74).pop(); } colliders.push({ x: x, z: z, r: 1.4 }); });
          OW.scatter(3, 6, function (x, z, h) { return h > 0.5; }, function (x, z, h) { B.push().at(x,h,z); lmRong(B, BL, ctx); B.pop(); colliders.push({x:x,z:z,r:1.5}); });
          break;
        case 'metropolis_port':
          OW.scatter(16, 4.2, function (x, z, h) { return h > 0.2 && OW.pathDist(x, z) > 2.2; }, function (x, z, h) {
            var bh = 3 + r() * 7, bw = 2.2 + r() * 1.6, cb = pick([0x9fb4c8, 0xb7c2cc, 0xc9b79a, 0x8fa6b8, 0xd8d2c4], r);
            B.push().at(x, h, z).box(bw, bh, bw, cb, shadec(cb, 1.15));
            for (var fl = 0; fl < bh - 0.8; fl += 0.9) { BL.push().at(x, h + 0.7 + fl, z).box(bw * 1.01, 0.38, bw * 1.01, 0x6fa6c9, 0x9fd0ee).pop(); }
            B.pop(); colliders.push({ x: x, z: z, r: bw * 0.75 });
          });
          OW.scatter(10, 2.4, function (x, z, h) { return h > 0.15 && h < 0.7 && (x * f.dir[0] + z * f.dir[1]) > f.cd - 5; }, function (x, z, h) { var cc2 = pick([0xd8323a, 0x2f7fd1, 0xf2c230, 0x4ac26a, 0xff8a3a], r); B.push().at(x, h, z).ry(r() * 0.4).box(2.4, 0.9, 1.0, cc2, shadec(cc2, 1.2)).at(0, 0.9, 0).box(2.3, 0.9, 1.0, pick([0xd8323a, 0x2f7fd1, 0xf2c230], r)).pop(); colliders.push({ x: x, z: z, r: 1.2 }); });
          OW.scatter(2, 8, function (x, z, h) { return h > 0.15 && (x * f.dir[0] + z * f.dir[1]) > f.cd - 3; }, function (x, z, h) { B.push().at(x, h, z).ry(r() * TAU).box(0.3, 6, 0.3, 0xd8323a).at(0, 6, 0).box(5, 0.3, 0.3, 0xd8323a).at(1.6, -2.2, 0).box(0.05, 2.2, 0.05, 0x333333).pop(); colliders.push({ x: x, z: z, r: 0.6 }); });
          OW.scatter(10, 3, function (x, z, h) { return h > 0.15 && OW.pathDist(x, z) < 2.0 && OW.pathDist(x, z) > 1.3; }, function (x, z, h) { lanternPost(B, BL, x, h, z, OW.lanterns, 1); });
          OW.scatter(8, 2.4, land, addTree(treeRound, 0.9, true));
          break;
        default:   // mekong
          OW.scatter(26, 1.7, function (x, z, h) { return h > 0.15; }, addTree(treePalm, 1.0, true));
          OW.scatter(8, 4.5, function (x, z, h) { return h > 0.15 && OW.pathDist(x, z) > 2.4; }, function (x, z, h) { stiltHouse(B, x, h, z, 1.0, pal, r, r() * TAU); colliders.push({ x: x, z: z, r: 1.4 }); });
          OW.scatter(10, 3.4, function (x, z, h) { return h < -0.1 && h > -1.0; }, function (x, z, h) { var ang = r() * TAU; B.push().at(x, WL, z).ry(ang).frus(2.0, 0.7, 2.5, 1.0, 0.35, 0x7a5a30, 0xa07a40).at(0, 0.35, -0.1).roof(1.2, 0.8, 0.45, 0.06, 0xc9a24a, 0xe3c46a, 0.6).pop(); B.push().at(x + 0.6, WL + 0.4, z + 0.3).cone(0.38, 0.2, 7, 0xe6c680, 0xf2dc9a).pop(); });
          OW.scatter(16, 1.5, function (x, z, h) { return h < -0.1 && h > -0.9; }, function (x, z, h) { B.push().at(x, WL + 0.02, z).cyl(0.5, 0.5, 0.03, 7, 0x4aa060, 0x6ac078, true).pop(); if (r() < 0.5) B.push().at(x + 0.1, WL + 0.03, z).sphere(0.12, 4, 3, 0xff8ac8, 0xffc2e0).pop(); });
      }
      /* cây rải rìa ngoài (viền) */
      var outerN = 0; while (outerN < 40) { var ox = (r() - 0.5) * 78, oz = (r() - 0.5) * 78, mo = Math.max(Math.abs(ox), Math.abs(oz)); if (mo < 24.5 || mo > 38) { outerN += 0; if (mo < 24.5) { outerN++; continue; } if (mo > 38) { outerN++; continue; } } var oh = OW.Hfun(ox, oz); outerN++; if (oh < 0.3) continue; if (biome === 'karst_bay') continue; (biome === 'coastal_sand_island' || biome === 'mekong_floating_wetland' ? treePalm : (biome === 'ancient_pagoda_mountain' || biome === 'basalt_pine_plateau' || biome === 'terraced_highland' ? treePine : treeRound))(B, ox, oh, oz, 1.6 + r() * 1.0, pal, r); }
      if (biome === 'karst_bay') { for (k = 0; k < 14; k++) { var kx = (r() - 0.5) * 70, kz = (r() - 0.5) * 70; if (Math.max(Math.abs(kx), Math.abs(kz)) < 27) continue; karstPillar(B, kx, -1.0, kz, 1.2 + r() * 1.3, pal, r); } }
      // Lát đường theo độ cao địa hình, tách hạt giống để không đổi vị trí gặp thú.
      var ornament = rng(seed ^ 0x65a2b), urban = /capital|metropolis|citadel/.test(biome);
      var wildColors = {
        ancient_capital:[0xff7297,0xfff0ce], ancient_pagoda_mountain:[0xffb84d,0xfcf5d3],
        karst_bay:[0x82e6f8,0xffecb3], terraced_highland:[0xff9dc4,0xfff5e8],
        limestone_cave_forest:[0xbb94ff,0xffcf4a], imperial_citadel:[0xdc5aff,0xf55138],
        coastal_sand_island:[0xfd576c,0xfffaf3], basalt_pine_plateau:[0xffac1a,0xffde37],
        metropolis_port:[0xff504b,0xffda8f], mekong_floating_wetland:[0xda87ff,0xffc2f4]
      }[biome] || [0xffca57,0xf65062];
      B.m.identity();
      plaza(g,OW,urban,biome==='karst_bay');
      var paving = urban ? [0xd9b789,0xd1a176,0xe2be91] : [0xe1c193,0xcfa57c,0xdbba92];
      var tilesLeft=520, flowersLeft=125;
      OW.paths.forEach(function(seg){
        var dx=seg[2]-seg[0], dz=seg[3]-seg[1], len=Math.hypot(dx,dz);
        if(len<.3) return;
        var ux=dx/len,uz=dz/len,steps=Math.ceil(len/.56),stride=len/steps;
        function spot(t,side,raise){
          var x=seg[0]+ux*t+uz*side,z=seg[1]+uz*t-ux*side;
          return [x,gY(x,z)+raise,z];
        }
        for(var j=0;j<steps;j++){
          var t=(j+.5)*stride,p=spot(t,0,0);
          if(t<2.25 || OW.paths.some(function(s){
            return s!==seg && (s[2]<seg[2] || s[2]===seg[2]&&s[3]<seg[3]) && distSeg(p[0],p[2],s)<1.28;
          })) continue;
          if(p[1]<WL+.11 || pois.some(function(q){return Math.hypot(q.x-p[0],q.z-p[2])<q.r*.78;})) continue;
          for(var k=-1;k<=1;k+=2){
            if(tilesLeft>0 && (urban || ornament()<.49)){
              var offset=k*(urban ? .337:.18+ornament()*.34),w=urban ? .32:.12+ornament()*.14,l=stride*(urban ? .46:.34);
              var a=spot(t-l,offset-w,.034),b=spot(t+l,offset-w,.034),c=spot(t+l,offset+w,.034),d=spot(t-l,offset+w,.034);
              if(Math.max(a[1],b[1],c[1],d[1])-Math.min(a[1],b[1],c[1],d[1])<.14){
                B.quad(a,b,c,d,pick(paving,ornament));tilesLeft--;
              }
            }
            if(flowersLeft<=0 || ornament()>.24) continue;
            var q=spot(t,k*(1.04+ornament()*.4),0);
            if(q[1]<WL+.14 || pathW(q[0],q[2])<.94) continue;
            flowersLeft--;
            B.push().at(q[0],q[1]-.035,q[2]).ry(ornament()*6.28);
            for(var n=-1;n<=1;n++){
              var size=.16+ornament()*.17;
              B.push().at(n*.135,0,n*n*.09).cone(.103,size,4,0x266439,0xbce74c)
                .at(0,size,0).sphere(.079,4,2,pick(wildColors,ornament),0xffeb9d).pop();
            }
            B.pop();
          }
        }
      });
      botanics(OW,B);
      lightFestival(OW,B,BL,g,urban);
      var bMesh = B.mesh('l'); bMesh.castShadow = true; bMesh.receiveShadow = true; g.add(bMesh); g.add(BL.mesh('basic'));
      OW.propTris = B.count();
      /* --- ánh sáng đèn lồng ban đêm (Soft Bloom 2 lớp) --- */
      var lp = OW.lanterns.concat(OW.glowAt.map(function (a) { return [a[0], a[1], a[2], a[3]]; }));
      var lg2 = new THREE.BufferGeometry(), la = new Float32Array(Math.max(1, lp.length) * 3), lcol = new Float32Array(Math.max(1, lp.length) * 3);
      lp.forEach(function (p, i) { la[i * 3] = p[0]; la[i * 3 + 1] = p[1]; la[i * 3 + 2] = p[2]; lcol[i * 3] = 1; lcol[i * 3 + 1] = 0.65; lcol[i * 3 + 2] = 0.28; });
      lg2.setAttribute('position', new THREE.BufferAttribute(la, 3)); lg2.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
      OW.lampGlow = new THREE.Points(lg2, new THREE.PointsMaterial({ size: 3.45, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75, fog: false }));
      OW.lampGlow.frustumCulled = false; OW.lampGlow.userData.zBias = -2; g.add(OW.lampGlow);
      OW.lampCore = new THREE.Points(lg2, new THREE.PointsMaterial({ size: 0.85, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.92, fog: false }));
      OW.lampCore.frustumCulled = false; OW.lampCore.userData.zBias = -2.2; g.add(OW.lampCore);
      /* --- nhãn địa danh thu gọn thông minh + NPC + thủ lĩnh --- */
      var qs = (global.PKVN_QUESTS_BY_PROVINCE && global.PKVN_QUESTS_BY_PROVINCE[prov.id]) || [], givers = [];
      qs.forEach(function (q) { if (q.giverNpc && givers.indexOf(q.giverNpc) < 0) givers.push(q.giverNpc); });
      var npcCount = 0;
      function prepFadeLabel(m, wx, wy, wz) {
        m.userData.altitude=m.scale.y;
        OW.fadeLabels.push({ m: m, x: wx, y: wy, z: wz });
      }
      pois.forEach(function (p) {
        var y = gY(p.x, p.z), it = { kind: p.kind, id: p.id, name: p.name, x: p.x, z: p.z, r: Math.min(p.r + 1.8, 6.5), poi: p, hintY: 3.6 };
        if (p.kind === 'landmark') {
          var lOff = p.sub==='thap_cham_ponagar'||p.sub==='mui_ca_mau_tau'?6.85:p.sub==='hon_trong_mai'?5.95:p.sub==='thap_rua_the_huc'?5.3:(p.sub === 'mountain' ? 6.8 : p.sub === 'pagoda' ? 6.5 : p.sub === 'rong' ? 6.3 : p.sub === 'lighthouse' || p.sub === 'cot_co_lung_cu' ? 8.65 : p.sub === 'cho_ben_thanh' ? 6.6 : p.sub === 'tamquan' || p.sub === 'palace' || p.sub === 'ngo_mon_hue' ? 5.6 : 4.4);
          var lab = makeLabel(p.name, { height: 0.40, size: 24 }); lab.position.set(p.x, y + lOff, p.z); g.add(lab); S.billboards.push(lab); prepFadeLabel(lab, p.x, y + lOff, p.z); it.hintY = lOff + 0.55; it.label = lab;
          var ang = 0.35 + p.idx * 0.55, nx = p.x + Math.cos(ang) * (p.r + 0.2), nz = p.z + Math.sin(ang) * (p.r + 0.4) + 0.6;
          if (gY(nx,nz)<.12 || !canStep(OW,nx,nz,.68) || Math.max(Math.abs(nx),Math.abs(nz))>21.4) {
            var preferred=Infinity;
            for(var ai=0;ai<48;ai++)for(var di=0;di<16;di++){
              var an=ai*TAU/48,dist=p.r*.72+.69+di*.32;
              var nx2=p.x+Math.cos(an)*dist,nz2=p.z+Math.sin(an)*dist;
              if(Math.max(Math.abs(nx2),Math.abs(nz2))>21.4 || gY(nx2,nz2)<.12 || !canStep(OW,nx2,nz2,.68))continue;
              var score=di*.35-Math.sin(an)*1.3+Math.abs(pathW(nx2,nz2)-1.4);
              if(score<preferred){preferred=score;nx=nx2;nz=nz2;}
            }
          }
          if(p.sub==='hon_trong_mai' && OW.biome==='karst_bay'){
            var gap=Math.hypot(OW.start[0]-p.x,OW.start[1]-p.z)||1;
            nx=p.x+4.15*(OW.start[0]-p.x)/gap;nz=p.z+4.15*(OW.start[1]-p.z)/gap;
          }
          var npcFloor=Math.max(gY(nx,nz),OW.biome==='karst_bay'?WL+.22:WL+.03);
          var npcName = (qs.filter(function (q) { return q.landmarkName === p.name && q.giverNpc; })[0] || {}).giverNpc || givers[p.idx % Math.max(1, givers.length)] || ('Người dân ' + p.name);
          var fig = makeFigure(prov.id + '|npc' + p.idx, { height: 1.6 }); fig.position.set(nx, npcFloor, nz); g.add(fig); fig.userData.flip = nx < p.x;
          var mkr = makeLabel('!', { height: 0.78, size: 42, bg: null, color: '#ffd84a' }); mkr.position.set(nx, npcFloor + 2.75, nz); g.add(mkr); S.billboards.push(mkr);
          var nl = makeLabel(npcName, { height: 0.38, size: 22, color: '#fff6dc' }); nl.position.set(nx, npcFloor + 2.25, nz); g.add(nl); S.billboards.push(nl); nl.visible = false;
          var npcIt = { kind: 'npc', id: 'npc_' + p.id, name: npcName, x: nx, z: nz, r: 2.6, landmarkId: p.id, landmark: p.lm, fig: fig, marker: mkr, nameLabel: nl, hintY: 3.2, ph: p.idx };
          OW.npcs.push(npcIt); OW.inter.push(npcIt);
          colliders.push({ x: nx, z: nz, r: 0.35 });
        } else if (p.kind === 'pokecenter') {
          var lab2 = makeLabel('🏥 ' + p.name, { height: 0.42, size: 24, border: 'rgba(216,50,43,0.95)' }); lab2.position.set(p.x, y + 4.7, p.z); g.add(lab2); S.billboards.push(lab2); prepFadeLabel(lab2, p.x, y + 4.7, p.z); it.label = lab2; it.hintY = 5.3; it.x = p.x; it.z = p.z + 3.4;
        } else if (p.kind === 'arena') {
          var open = OW.tournamentOpen, lab3 = makeLabel((open ? '🏆 ' : '🏟️ ') + p.name + (open ? ' — ĐANG MỞ' : ' — nghỉ'), { height: 0.44, size: 24, border: open ? '#ffd23a' : 'rgba(150,150,150,0.8)', color: open ? '#fff0a0' : '#d8d8d8' });
          lab3.position.set(p.x, y + 7.1, p.z); g.add(lab3); S.billboards.push(lab3); prepFadeLabel(lab3, p.x, y + 7.1, p.z); it.label = lab3; it.hintY = 7.7; it.z = p.z + 2.5; it.tournamentOpen = open;
          if (open) { var bm2 = beam(0xffd23a, 0.4, 22, 0.2); bm2.position.set(p.x, y, p.z - 3.6); g.add(bm2); OW.arenaBeam = bm2; var gl3 = glowQuad(0xffd23a, 5, 0.6, false); gl3.position.set(p.x, y + 6.8, p.z); g.add(gl3); OW.arenaGlow = gl3; }
        } else if (p.kind === 'guardian') {
          var gt = prov.guardianTrainer || {}, gf = makeFigure(prov.id + '|guardian', { kind: 'crown', shirt: '#7a3fb8', height: 2.3, dress: true }); gf.position.set(p.x, y, p.z); g.add(gf);
          var aura = glowQuad(0xb86bff, 3.6, 0.6, false); aura.position.set(p.x, y + 1.1, p.z); g.add(aura); var ring2 = glowQuad(0xffd23a, 3.0, 0.55, true); ring2.position.set(p.x, y + 0.08, p.z); g.add(ring2);
          var st = makeLabel('★', { height: 0.95, size: 48, bg: null, color: '#ffd84a' }); st.position.set(p.x, y + 3.4, p.z); g.add(st); S.billboards.push(st);
          var gl4 = makeLabel('★ ' + (gt.title || 'Thủ Lĩnh Hộ Vệ Tỉnh'), { height: 0.38, size: 22, color: '#f0d8ff', border: '#b86bff' }); gl4.position.set(p.x, y + 2.85, p.z); g.add(gl4); S.billboards.push(gl4); prepFadeLabel(gl4, p.x, y + 2.85, p.z);
          it.fig = gf; it.aura = aura; it.star = st; it.hintY = 4.0; it.r = 2.8; it.guardian = gt; it.ring = ring2; colliders.push({ x: p.x, z: p.z, r: 0.4 });
        } else if (p.kind === 'market') {
          var lab4 = makeLabel('🛍️ ' + p.name, { height: 0.38, size: 22 }); lab4.position.set(p.x, y + 3.0, p.z); g.add(lab4); S.billboards.push(lab4); prepFadeLabel(lab4, p.x, y + 3.0, p.z); it.label = lab4; it.hintY = 3.5; it.z = p.z + 1.8;
        } else return;
        OW.inter.push(it);
      });
      /* --- nhân vật (4 hướng x 3 khung) + Pokémon đồng hành đi theo sau --- */
      var player = makeFigure('player', { kind: 'non', pack: true, shirt: '#c4262e', height: 2.05, animated: true }); OW.playerFig = player; g.add(player);
      // Bóng mờ của người chơi chỉ vẽ ở vùng bị cành lá, công trình chắn.
      if(S.renderer.type==='webgl'){
        var through=new THREE.Mesh(FIG_GEO, new THREE.MeshBasicMaterial({
          map:player.userData.spr.material.map,transparent:true,alphaTest:.2,depthFunc:THREE.GreaterDepth,polygonOffset:true,polygonOffsetUnits:-5,
          depthWrite:false,side:THREE.DoubleSide,fog:false,opacity:.73,color:0xc4ffff
        }));
        through.renderOrder=16;player.add(through);OW.through=through;
      } else player.userData.spr.userData.zBias=-35;
      // Gắn vị trí theo từng tỉnh với hồ sơ đang chơi, tránh dùng nhầm điểm dừng của hồ sơ khác.
      if (pl.positions) S.lastPos = pl.positions;
      var pp0 = pl.playerPos || (S.lastPos && S.lastPos[prov.id]);
      if (pp0 && (!Number.isFinite(pp0.x) || !Number.isFinite(pp0.z) ||
          Math.abs(pp0.x) > 22 || Math.abs(pp0.z) > 22 || !canStep(OW, pp0.x, pp0.z, .31))) pp0 = null;
      OW.player.x = pp0 ? clamp(pp0.x, -22, 22) : OW.start[0]; OW.player.z = pp0 ? clamp(pp0.z, -22, 22) : OW.start[1];
      OW.trail = [{ x: OW.player.x, z: OW.player.z }, { x: OW.player.x, z: OW.player.z + 1.4 }];
      OW.setFollower = function (speciesId, isShiny) {
        if (OW.follower && OW.follower.g) {
          g.remove(OW.follower.g); disposeObj(OW.follower.g);
          S.billboards = S.billboards.filter(function (b) { return b !== OW.follower.g.userData.spr; });
          OW.follower = null;
        }
        var sid = speciesId | 0; if (!sid) return;
        var fx0 = OW.trail.length ? OW.trail[OW.trail.length - 1].x : OW.player.x;
        var fz0 = OW.trail.length ? OW.trail[OW.trail.length - 1].z : OW.player.z + 1.4;
        var fg = makeMon(sid, { scale: 0.72, shiny: !!isShiny });
        fg.position.set(fx0, gY(fx0, fz0), fz0);
        g.add(fg);
        OW.follower = { g: fg, id: sid, shiny: !!isShiny, x: fx0, z: fz0, hopT: 0 };
      };
      var fId = pl.followerSpeciesId, fShiny = !!(pl.followerIsShiny || pl.followerShiny);
      if (!fId && global.PKVN_GAME && global.PKVN_GAME.state && global.PKVN_GAME.state.party && global.PKVN_GAME.state.party[0]) {
        var lead = global.PKVN_GAME.state.party[0];
        fId = lead.speciesId || lead.id;
        fShiny = !!lead.isShiny;
      }
      if (fId) OW.setFollower(fId, fShiny);
      OW.camX = OW.player.x; OW.camZ = OW.player.z;
      OW.destMark = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 18), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, fog: false })); OW.destMark.rotation.x = -PI / 2; OW.destMark.visible = false; OW.destMark.userData.zBias = -0.3; g.add(OW.destMark);
      OW.hint = makeLabel('[E] / Space', { height: 0.38, size: 22, color: '#ffffff', border: '#7ff0ff' }); OW.hint.visible = false; g.add(OW.hint); S.billboards.push(OW.hint);
      /* --- Pokémon hoang dã theo wildPool --- */
      var wp = prov.wildPool || {}, rl = prov.recommendedLv || [5, 12];
      var tot = function (a) { return a && a.length ? a : []; };
      OW.pool = { common: tot(wp.common), uncommon: tot(wp.uncommon), rare: tot(wp.rare), apex: tot(wp.apex) };
      if (!OW.pool.common.length && !OW.pool.uncommon.length) OW.pool.common = [16, 19, 21, 25, 39, 52, 54, 60, 129];
      OW.rollSpecies = function (rr) {
        var q = rr(), pl2 = OW.pool, lst, rar;
        if (q < 0.7 || (!pl2.uncommon.length && !pl2.rare.length)) { lst = pl2.common; rar = 'common'; } else if (q < 0.92 && pl2.uncommon.length) { lst = pl2.uncommon; rar = 'uncommon'; } else if (q < 0.985 && pl2.rare.length) { lst = pl2.rare; rar = 'rare'; } else if (pl2.apex.length && q > 0.994) { lst = pl2.apex; rar = 'apex'; } else { lst = pl2.uncommon.length ? pl2.uncommon : pl2.common; rar = 'uncommon'; }
        if (!lst.length) { lst = pl2.common.length ? pl2.common : [25]; rar = 'common'; }
        var lure = OW.localWild && OW.localWild.lure;
        if (lure && rr() < .45) { var wl = lst.filter(function (id) { var sp = speciesOf(id); return sp && (sp.types || []).some(function (t) { return lure.indexOf(t) >= 0; }); }); if (wl.length) lst = wl; }
        return { id: lst[Math.floor(rr() * lst.length) % lst.length], rarity: rar };
      };
      OW.makeInfo = function (id, rar, src, shiny) {
        var sp = speciesOf(id) || { id: id, name: '#' + id, types: [] }, lv = Math.round(lerp(rl[0], rl[1], r())) + (rar === 'apex' ? 6 : rar === 'rare' ? 2 : 0), info = {};
        for (var kk in sp) info[kk] = sp[kk];
        info.speciesId = id; info.level = lv; info.rarity = rar; info.source = src; info.isShiny = !!shiny; info.isOutbreak = id === OW.localWild.migration; info.provinceId = prov.id; return info;
      };
      OW.localWild = pl.localWild || {};
      // Thay đàn theo buổi, giữ địa hình và đường đi cố định.
      if (OW.localWild.period != null) r = rng(hashStr(prov.id + '/wild/' + OW.localWild.period));
      var used = {}, want = 9, nApex = OW.pool.apex.length && r() < 0.5 ? 1 : 0, spawned = 0, guard = 0;
      while (spawned < want && guard++ < 80) {
        var rs = (OW.localWild.migration && !spawned) ? {id:OW.localWild.migration, rarity:'rare'} : (OW.localWild.chain && spawned === 1 && !used[OW.localWild.chain.id]) ? {id:OW.localWild.chain.id, rarity:'common'} : (nApex && spawned === want - 1) ? { id: OW.pool.apex[Math.floor(r() * OW.pool.apex.length)], rarity: 'apex' } : OW.rollSpecies(r);
        if (used[rs.id] && guard < 60) continue; used[rs.id] = 1;
        var hx, hz, ok2 = false, tr2 = 0;
        while (!ok2 && tr2++ < 140) { if (tr2 < 40) { hx = (r() - 0.5) * 40; hz = (r() - 0.5) * 40; } else { var pp2 = pois[Math.floor(r() * pois.length)], aa2 = r() * TAU, dd3 = pp2.r * (0.8 + 0.18 * r()); hx = clamp(pp2.x + Math.cos(aa2) * dd3, -21, 21); hz = clamp(pp2.z + Math.sin(aa2) * dd3, -21, 21); } ok2 = gY(hx, hz) > 0.2 && Math.hypot(hx - OW.start[0], hz - OW.start[1]) > (tr2 < 40 ? 6 : 3); for (k = 0; ok2 && tr2 < 40 && k < pois.length; k++) if (Math.hypot(hx - pois[k].x, hz - pois[k].z) < pois[k].r + 0.8) ok2 = false; if (ok2) for (k = 0; ok2 && k < OW.colliders.length; k++) if (Math.hypot(hx - OW.colliders[k].x, hz - OW.colliders[k].z) < OW.colliders[k].r + 0.5) ok2 = false; }
        if (!ok2) continue;
        var link = OW.localWild.chain && OW.localWild.chain.id === rs.id ? OW.localWild.chain.n : 0, shiny = r() < (rs.id === OW.localWild.migration ? .05 : .015) * (1 + Math.min(20, link) * .2), mon = makeMon(rs.id, { scale: 0.9, shiny: shiny }); mon.position.set(hx, gY(hx, hz), hz); g.add(mon);
        OW.mons.push({ g: mon, id: rs.id, rarity: rs.rarity, shiny: shiny, hx: hx, hz: hz, x: hx, z: hz, tx: hx, tz: hz, wait: r() * 3, speed: 0.7 + r() * 0.8, info: OW.makeInfo(rs.id, rs.rarity, 'roaming', shiny) }); spawned++;
        var mm = OW.mons[OW.mons.length - 1], tq = (rs.id * 7 + hashStr(prov.id)) % 10;
        mm.temper = rs.rarity === 'apex' || tq > 7 ? 'bold' : tq < 4 ? 'shy' : tq < 7 ? 'curious' : 'calm'; mm.info.temper = mm.temper; mm.mood = 0; mm.rest = 2 + r() * 2;
      }
      /* --- thời tiết / hạt --- */
      OW.setWeather = function (w) {
        if (OW.wx) { g.remove(OW.wx.pts); OW.wx.pts.geometry.dispose(); OW.wx.pts.material.dispose(); OW.wx = null; }
        var defaultW = { terraced_highland: 'mist', ancient_capital: 'petals', imperial_citadel: 'petals', limestone_cave_forest: 'mist', basalt_pine_plateau: 'mist', mekong_floating_wetland: 'drift', coastal_sand_island: 'sun' }[biome] || 'clear';
        if (biome === 'terraced_highland' && S.tod === 1) defaultW = 'drizzle';
        w = (!w || w === 'default') ? defaultW : w; S.weather = w; OW.weatherKind = w;
        var N, size, add, tex, col, op;
        if(w==='rain'){N=360;size=.46;add=false;col=[.63,.85,1];op=.65;tex=canvasTex('v9rain',32,32,function(c){
          c.strokeStyle='#fff';c.lineWidth=2.7;c.beginPath();c.moveTo(21,0);c.lineTo(11,32);c.stroke();
        });}
        else if(w==='drizzle'){N=300;size=.27;add=false;col=[.82,.93,1];op=.42;tex=canvasTex('v9rain',32,32,function(c){c.strokeStyle='#fff';c.lineWidth=2.7;c.beginPath();c.moveTo(21,0);c.lineTo(11,32);c.stroke();});}
        else if(w==='drift'&&S.tod!==3){N=95;size=.1;add=false;tex=discTex();col=[.93,.8,.5];op=.62;}
        else if(w==='sun'&&S.tod<2){N=80;size=.17;add=true;tex=glowTex();col=[1,.88,.5];op=.75;}
        else if(w==='snow'){N=148;size=.116;tex=discTex();col=[.96,.98,1];add=false;op=.86;}
        else if (w === 'petals') { N = 90; size = 0.13; add = false; tex = discTex(); col = [1, 0.72, 0.8]; op = 0.95; }
        else if (w === 'mist') { N = 34; size = 3.2; add = false; tex = glowTex(); col = [1, 1, 1]; op = 0.2; }
        else if (w === 'stars') { N = 80; size = 0.3; add = true; tex = starTex(); col = [1, 0.85, 0.35]; op = 1; }
        else { N = 60; size = S.tod === 3 ? 0.2 : 0.1; add = true; tex = glowTex(); col = S.tod === 3 ? [0.8, 1, 0.4] : [1, 0.96, 0.8]; op = S.tod === 3 ? 1 : 0.6; }
        if(v9Rich() && S.quality==='ultra')N=Math.ceil(N*1.52);
        var geo = new THREE.BufferGeometry(), pa = new Float32Array(N * 3), cl = new Float32Array(N * 3), ph = new Float32Array(N);
        for (var i = 0; i < N; i++) { pa[i * 3] = (Math.random() - 0.5) * 36; pa[i * 3 + 1] = Math.random() * 12; pa[i * 3 + 2] = (Math.random() - 0.5) * 36; ph[i] = Math.random() * 6.28; cl[i * 3] = col[0]; cl[i * 3 + 1] = col[1]; cl[i * 3 + 2] = col[2]; }
        geo.setAttribute('position', new THREE.BufferAttribute(pa, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
        var pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: size, map: tex, vertexColors: true, transparent: true, depthWrite: false, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, fog: false }));
        pts.frustumCulled = false; pts.userData.zBias = w === 'mist' ? -3 : -1; g.add(pts); OW.wx = { pts: pts, kind: w, N: N, ph: ph, base: col };
      };
      OW.setWeather(pl.weather);
      OW.fx = new ParticlePool(160, 0.22, true, glowTex()); g.add(OW.fx.points); OW.fxS = new ParticlePool(80, 0.12, false, discTex()); g.add(OW.fxS.points);
      OW.fxHeart = new ParticlePool(40, 0.38, false, heartTex()); g.add(OW.fxHeart.points);
      this.onTOD(S.tod);
      emitCb('onReady', S.renderer.type);
    },
    onTOD: function (n) {
      var OW = S.ow; if (!OW || !OW.lampGlow) return;
      if(OW.sunWater)OW.sunWater.value.fromArray([[.91,.97,.95],[1,.85,.61],[.87,.55,.32],[.32,.51,.68]][n]);
      var lv = TODS[n].lantern;
      OW.lampGlow.visible = lv > 0; OW.lampGlow.material.opacity = 0.38 + 0.60 * lv;
      if (OW.lampCore) { OW.lampCore.visible = lv > 0; OW.lampCore.material.opacity = 0.5 + 0.45 * lv; }
      OW.lamp = lv;
      if(OW.groundLightMat){OW.groundLightMat.visible=lv>0;OW.groundLightMat.opacity=.39*lv;}
      if (OW.wx && OW.weatherKind === 'clear') OW.setWeather('clear');
    },
    interactables: function () { return S.ow ? S.ow.inter : []; },
    update: function (t, dt) {
      var OW = S.ow; if (!OW) return; var pl = OW.player, gY = OW.groundY, i, k;
      /* nước lấp lánh + trượt gợn sóng procedural */
      if (OW.waterTex) { OW.waterTex.offset.x = t * 0.013; OW.waterTex.offset.y = t * 0.009; }
      if(OW.waveTime)OW.waveTime.value=t;
      /* cỏ lắc */
      OW.grass.forEach(function (gp) {
        var m = gp.mesh, near = Math.hypot(pl.x - gp.x, pl.z - gp.z) < gp.r + 1 ? (pl.moving ? 0.22 : 0.1) : 0.07, sw = Math.sin(t * 2.2 + m.userData.ph) * near;
        m.matrix.set(1, sw, 0, gp.x, 0, 1, 0, m.userData.gy, 0, 0, 1, gp.z, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true;
      });
      for (i = 0; i < OW.flags.length; i++) OW.flags[i].userData.update(t);
      /* --- điều khiển --- */
      if (!OW.locked) {
        var kx = (S.keys.ArrowRight || S.keys.d || S.keys.D ? 1 : 0) - (S.keys.ArrowLeft || S.keys.a || S.keys.A ? 1 : 0), kz = (S.keys.ArrowDown || S.keys.s || S.keys.S ? 1 : 0) - (S.keys.ArrowUp || S.keys.w || S.keys.W ? 1 : 0);
        var ix = kx + S.moveIn.x, iz = kz + S.moveIn.z, il = Math.hypot(ix, iz), vx = 0, vz = 0, spd = 4.4 * Math.max(S.keys.Shift ? 1.6 : 1, S.moveIn.speed || 1);
        if (il > 0.05) { vx = ix / Math.max(1, il) * spd; vz = iz / Math.max(1, il) * spd; pl.dest = null; if (il < 1) { vx = ix * spd; vz = iz * spd; } }
        else if (pl.dest) {
          var dest=pl.dest;
          if(dest.follow){dest.x=dest.follow.x; dest.z=dest.follow.z;}
          var next=dest.route?dest.route[dest.index]:dest;
          var dx=next.x-pl.x, dz=next.z-pl.z, dd=Math.hypot(dx,dz), stop=dest.stop||.2;
          if(dd<=stop){
            if(dest.route && dest.index+1<dest.route.length)dest.index++;
            else {
              pl.dest=null;
              if(dest.target){ this.interact(dest.target); if(S.ow!==OW)return; }
              else if(dest.follow && !OW.locked && pl.cool>0){pl.cool=0;}
            }
          } else {
            spd=Math.min(spd,dd/Math.max(.001,dt));vx=dx/dd*spd;vz=dz/dd*spd;
          }
        }
        pl.moving = Math.hypot(vx, vz) > 0.1;
        if (pl.moving) {
          if (vx > 0.2) pl.face = 1; else if (vx < -0.2) pl.face = -1;
          if (Math.abs(vx) > Math.abs(vz) * 1.12) pl.dir = vx > 0 ? 'right' : 'left';
          else pl.dir = vz < 0 ? 'up' : 'down';
          var nx = pl.x + vx * dt, nz = pl.z + vz * dt, moved = 0;
          var blocked = function (x,z) {return deepWater(OW,x,z);};
          function resolve(x, z) { for (var c = 0; c < OW.colliders.length; c++) { var cc = OW.colliders[c], d = Math.hypot(x - cc.x, z - cc.z), rr = cc.r + 0.32; if (d < rr && d > 1e-4) { x = cc.x + (x - cc.x) / d * rr; z = cc.z + (z - cc.z) / d * rr; } } return [x, z]; }
          var rs = resolve(nx, nz);
          if (!blocked(rs[0], rs[1])) { moved = Math.hypot(rs[0] - pl.x, rs[1] - pl.z); pl.x = rs[0]; pl.z = rs[1]; }
          else if (!blocked(rs[0], pl.z)) { moved = Math.abs(rs[0] - pl.x); pl.x = rs[0]; } else if (!blocked(pl.x, rs[1])) { moved = Math.abs(rs[1] - pl.z); pl.z = rs[1]; } else pl.dest = null;
          if (moved < 0.0001 && pl.dest && Math.hypot(vx, vz) > 0.1) { pl.stuck = (pl.stuck || 0) + dt; if (pl.stuck > 0.6) { pl.dest = null; pl.stuck = 0; } } else pl.stuck = 0;
          pl.step += moved;
          if (pl.step > 1.25) {
            pl.step = 0;
            var sgy = gY(pl.x, pl.z);
            var surf = sgy < 0.08 ? 'water' : (OW.pathDist(pl.x, pl.z) < 1.3 ? 'stone' : ({ coastal_sand_island: 'sand', basalt_pine_plateau: 'leaf', limestone_cave_forest: 'leaf', mekong_floating_wetland: 'mud', metropolis_port: 'stone' }[OW.biome] || 'grass'));
            sfx('step', { surface: surf });
          }
          pl.cool -= dt;
          if (OW.nearGrass(pl.x, pl.z)) {
            pl.grassAcc += moved;
            if (Math.random() < 0.5) OW.fxS.emit(pl.x + (Math.random() - 0.5) * 0.6, gY(pl.x, pl.z) + 0.2, pl.z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, 1.2 + Math.random(), (Math.random() - 0.5) * 0.8, 0.6, 0x7fcf6a, 3);
            if (pl.grassAcc > 1.5) { pl.grassAcc = 0; if (pl.cool <= 0 && Math.random() < 0.3) { if (OW.localWild.grass) {
              var wild = OW.localWild.grass();
              wild.source = 'grass'; this.trigger(wild);
            } else {
              var rs2 = OW.rollSpecies(Math.random);
              this.trigger(OW.makeInfo(rs2.id, rs2.rarity, 'grass', Math.random() < 0.02));
            } } }
          } else pl.grassAcc = 0;
        }
      } else pl.moving = false;
      function walkHeight(x,z){
        var floor=gY(x,z), p=OW.pois[0];
        if(Math.hypot(x-OW.start[0],z-OW.start[1])<2.26)floor=OW.plazaY; if(OW.prov.biome==='karst_bay' && OW.pathDist(x,z)<0.85) floor=Math.max(floor,WL+.21);
        if(p && p.sub==='cot_co_lung_cu'){
          var d=Math.hypot(x-p.x,z-p.z), base=gY(p.x,p.z);
          if(d<4.4) floor=Math.max(floor,base+(d<2.95?1.56:.92));
          if(Math.abs(x-p.x)<1 && z>p.z+2 && z<p.z+4.7)
            floor=Math.max(floor,base+.15+.61*(4.5-z+p.z));
        }
        return floor;
      }
      var gy = walkHeight(pl.x, pl.z), pf = OW.playerFig; pf.position.set(pl.x, Math.max(gy, WL + 0.05), pl.z); pf.userData.dir = pl.dir || 'down'; pf.userData.flip = pl.face < 0; tickFigure(pf, t, dt, pl.moving);
      if(OW.through){
        var body=pf.userData.spr;
        OW.through.visible=S.renderer.type==='webgl';
        OW.through.material.map=body.material.map;OW.through.position.copy(body.position);
        OW.through.scale.copy(body.scale);OW.through.rotation.copy(body.rotation);
      }
      S.lastPos = S.lastPos || {}; S.lastPos[OW.prov.id] = { x: pl.x, z: pl.z };
      /* --- cập nhật quỹ đạo & Pokémon đồng hành đi theo sau (~1.4 đơn vị) --- */
      if (!OW.trail.length || Math.hypot(pl.x - OW.trail[0].x, pl.z - OW.trail[0].z) >= 0.14) {
        OW.trail.unshift({ x: pl.x, z: pl.z });
        if (OW.trail.length > 48) OW.trail.pop();
      }
      if (OW.follower && OW.follower.g) {
        var fw = OW.follower, tx = pl.x - 1.25, tz = pl.z + 0.45, acc = 0, targetDist = 1.25;
        for (i = 0; i < OW.trail.length - 1; i++) {
          var pA = OW.trail[i], pB = OW.trail[i + 1], seg = Math.hypot(pB.x - pA.x, pB.z - pA.z);
          if (acc + seg >= targetDist) {
            var frac = seg > 1e-4 ? (targetDist - acc) / seg : 0;
            tx = lerp(pA.x, pB.x, frac); tz = lerp(pA.z, pB.z, frac);
            break;
          }
          acc += seg; tx = pB.x; tz = pB.z;
        }
        var fdx = tx - fw.x, fdz = tz - fw.z, fd = Math.hypot(fdx, fdz), fk = Math.min(1, dt * 10);
        fw.x = lerp(fw.x, tx, fk); fw.z = lerp(fw.z, tz, fk);
        var fgy = walkHeight(fw.x, fw.z);
        fw.g.position.set(fw.x, Math.max(fgy, WL + 0.05), fw.z);
        if (Math.abs(fdx) > 0.02) fw.g.userData.flip = fdx < 0;
        var walkHop = (pl.moving || fd > 0.08) ? Math.abs(Math.sin(t * 9.5)) * 0.18 : 0;
        var happyHop = 0;
        if (fw.hopT > 0) { fw.hopT = Math.max(0, fw.hopT - dt); happyHop = Math.sin((1 - fw.hopT / 0.5) * PI) * 0.72; }
        fw.g.userData.hop = walkHop + happyHop;
        tickMon(fw.g, t, dt, 0);
      }
      /* --- Pokémon hoang dã đi tuần --- */
      OW.mons.forEach(function (m) {
        var u = m.g.userData; m.wait -= dt; if (!OW.locked) mood10(OW, m, dt, onFoot);
        if (m.wait <= 0) {
          var dxm = m.tx - m.x, dzm = m.tz - m.z, dm = Math.hypot(dxm, dzm);
          if (dm < 0.2) { m.wait = 1 + Math.random() * 3; var a = Math.random() * TAU, rr = 1 + Math.random() * 4, nx2 = clamp(m.hx + Math.cos(a) * rr, -22, 22), nz2 = clamp(m.hz + Math.sin(a) * rr, -22, 22); if (gY(nx2, nz2) > 0.15 && onFoot(OW,m.x,m.z,nx2,nz2,.28)) { m.tx = nx2; m.tz = nz2; } u.hop = 0; }
          else { var sp = m.speed * (m.pace || 1) * dt; m.x += dxm / dm * sp; m.z += dzm / dm * sp; u.flip = dxm < 0; u.hop = u.flying ? 0 : Math.abs(Math.sin(t * 8 + u.phase)) * 0.22; }
        }
        m.g.position.set(m.x, gY(m.x, m.z), m.z); tickMon(m.g, t, dt, 0);
        if (!OW.locked && Math.hypot(m.x - pl.x, m.z - pl.z) < 1.15 && pl.cool <= 0) { OW.pendingInfo = m.info; }
      });
      if (OW.pendingInfo) { var inf = OW.pendingInfo; OW.pendingInfo = null; this.trigger(inf); }
      /* --- NPC, dấu !, thủ lĩnh --- */
      OW.npcs.forEach(function (n) {
        tickFigure(n.fig, t, dt, false); n.marker.position.y = n.fig.position.y + 2.9 + Math.sin(t * 3 + n.ph) * 0.14;
        var st = OW.markers[n.landmarkId] || 'available'; n.marker.visible = st !== 'none';
        if (n.shown !== st && st !== 'none') { n.shown = st; var tx2 = st === 'available' ? '!' : st === 'complete' ? '?' : '…'; n.marker.material.map = textTex(tx2, { height: 0.9, size: 46, bg: null, color: st === 'available' ? '#ffd84a' : st === 'complete' ? '#7dffa0' : '#9ad0ff' }); }
      });
      OW.inter.forEach(function (it) { if (it.kind === 'guardian') { it.aura.material.opacity = 0.45 + 0.2 * Math.sin(t * 2.4); it.star.position.y = gY(it.x, it.z) + 3.6 + Math.sin(t * 2.5) * 0.15; it.ring.scale.setScalar(3.0 + 0.4 * Math.sin(t * 2)); tickFigure(it.fig, t, dt, false); } });
      if (OW.arenaBeam) { OW.arenaBeam.material.opacity = 0.13 + 0.06 * Math.sin(t * 3); OW.arenaGlow.material.opacity = 0.5 + 0.2 * Math.sin(t * 2.5); }
      /* --- gợi ý tương tác --- */
      var near = null, nd = 99; OW.inter.forEach(function (it) { var d = Math.hypot(it.x - pl.x, it.z - pl.z); if (d < it.r && d < nd) { nd = d; near = it; } });
      OW.nearest = near;
      if (near && !OW.locked) { OW.hint.visible = false; OW.hint.position.set(near.x, gY(near.x, near.z) + near.hintY, near.z); if (near.nameLabel) near.nameLabel.visible = true; }
      else OW.hint.visible = false;
      OW.npcs.forEach(function (n) { if (n !== near && n.nameLabel) n.nameLabel.visible = false; });
      showRoute(OW,t);
      if (OW.destMark) { OW.destMark.visible = !!pl.dest && !pl.dest.follow; if (pl.dest) { OW.destMark.position.set(pl.dest.x, Math.max(gY(pl.dest.x, pl.dest.z) + .12,WL+.27), pl.dest.z); OW.destMark.scale.setScalar(1 + 0.25 * Math.sin(t * 8)); } }
      /* --- hạt thời tiết --- */
      var wx = OW.wx; if (wx) {
        var a2 = wx.pts.geometry.attributes.position, A = a2.array, cx = OW.camX, cz = OW.camZ, kind = wx.kind, ca = wx.pts.geometry.attributes.color;
        for (i = 0; i < wx.N; i++) {
          var o3 = i * 3, ph = wx.ph[i];
          if(kind==='rain'||kind==='drizzle'){if(kind==='drizzle')A[o3+1]+=dt*4.6;A[o3+1]-=dt*(9+ph);A[o3]-=dt*3.5;}
          else if(kind==='snow'){A[o3+1]-=dt*(.7+.09*ph);A[o3]+=dt*(.37+.52*Math.sin(t+ph));}
          else if (kind === 'petals') { A[o3 + 1] -= dt * (0.9 + ph * 0.05); A[o3] += Math.sin(t * 1.3 + ph) * dt * 0.9; A[o3 + 2] += Math.cos(t * 1.1 + ph) * dt * 0.5; }
          else if (kind === 'mist') { A[o3] += dt * 0.35; A[o3 + 1] = 0.8 + 1.4 * Math.sin(ph + t * 0.2); }
          else if (kind === 'stars') { A[o3 + 1] += dt * (0.5 + ph * 0.05); A[o3] += Math.sin(t + ph) * dt * 0.5; var tw = 0.5 + 0.5 * Math.sin(t * 4 + ph * 3); ca.array[o3] = 1 * tw; ca.array[o3 + 1] = 0.85 * tw; ca.array[o3 + 2] = 0.35 * tw; }
          else { A[o3 + 1] += dt * 0.25; A[o3] += Math.sin(t * 0.8 + ph) * dt * 0.6; A[o3 + 2] += Math.cos(t * 0.7 + ph) * dt * 0.6; var tw2 = 0.55 + 0.45 * Math.sin(t * 3 + ph * 4); ca.array[o3] = wx.base[0] * tw2; ca.array[o3 + 1] = wx.base[1] * tw2; ca.array[o3 + 2] = wx.base[2] * tw2; }
          if (A[o3 + 1] < 0.1) A[o3 + 1] = 10; if (A[o3 + 1] > 12) A[o3 + 1] = 0.3;
          if (A[o3] - cx > 18) A[o3] -= 36; if (A[o3] - cx < -18) A[o3] += 36; if (A[o3 + 2] - cz > 18) A[o3 + 2] -= 36; if (A[o3 + 2] - cz < -18) A[o3 + 2] += 36;
        }
        a2.needsUpdate = true; ca.needsUpdate = true;
      }
      OW.fx.update(dt); OW.fxS.update(dt); if (OW.fxHeart) OW.fxHeart.update(dt);
      /* --- camera HD-2D ~40° bám mượt --- */
      var kk = 1 - Math.exp(-dt * 6); OW.camX = lerp(OW.camX, pl.x, kk); OW.camZ = lerp(OW.camZ, pl.z, kk); var cy = lerp(OW.camY === undefined ? gy : OW.camY, gy, kk); OW.camY = cy;
      var cd = OW.camDist + (OW.pois[0] && OW.pois[0].sub==="cot_co_lung_cu" ? 2.4 : 0), cam = S.camera, pitch = OW.camPitch + (OW.pois[0] && OW.pois[0].sub==="hon_trong_mai" ? 0.11 : 0);
      cam.position.set(OW.camX, cy + 1.2 + Math.sin(pitch) * cd, OW.camZ + Math.cos(pitch) * cd + 0.0); cam.lookAt(OW.camX, cy + 1.55, OW.camZ - 1.35); S.camYaw = 0;
      cam.updateMatrixWorld();
      /* --- thu gọn & làm mờ nhãn địa danh theo khoảng cách / mép ống kính --- */
      if (OW.fadeLabels.length) {
        var lv = new THREE.Vector3(), usedSlots=[];
        var unit=2*Math.tan(cam.fov*PI/360)/Math.max(S.h,1);
        for (i = 0; i < OW.fadeLabels.length; i++) {
          var fl = OW.fadeLabels[i];
          var dpl = Math.hypot(fl.x - pl.x, fl.z - pl.z);
          fl.m.visible=false;
          lv.set(fl.x,fl.y,fl.z).applyMatrix4(cam.matrixWorldInverse);
          var depth=-lv.z;
          if(depth<=0 || dpl>24)continue;
          lv.applyMatrix4(cam.projectionMatrix);
          var h=clamp(Math.round(S.h*.029),18,26), width=h*fl.m.material.map.userData.aspect;
          var mx=(lv.x+1)*S.w*.5, my=(1-lv.y)*S.h*.5;
          if(mx<width*.5 || mx>S.w-width*.5 || my<h*.5 || my>S.h-h*.5)continue;
          if(usedSlots.some(function(a){return Math.abs(mx-a.x)<(width+a.w)*.5+6 && Math.abs(my-a.y)<h+4;}))continue;
          var edge=Math.max(Math.abs(lv.x), Math.abs(lv.y));
          fl.m.material.opacity=Math.min(1-smooth(13,24,dpl),1-smooth(.76,1,edge));
          fl.m.visible=fl.m.material.opacity>.15;
          if(fl.m.visible)usedSlots.push({x:mx,y:my,w:width});
          fl.m.scale.set(width*unit*depth,h*unit*depth,1);
        }
      }
    },
    trigger: function (info) {
      var OW = S.ow; if (!OW || OW.locked) return; OW.locked = true; OW.player.dest = null; OW.player.moving = false; OW.player.cool = 2.0; OW.player.grassAcc = 0;
      sfx('encounter'); cry(info.speciesId);
      var pl = OW.player, gy = OW.groundY(pl.x, pl.z); for (var i = 0; i < 20; i++) OW.fx.emit(pl.x, gy + 1.8, pl.z, (Math.random() - 0.5) * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.9, 0xffe27a, 2);
      var lab = makeLabel('❗', { height: 1.0, size: 50, bg: null, color: '#ff5a3a' }); lab.position.set(pl.x, gy + 3.2, pl.z); S.group.add(lab); S.billboards.push(lab); setTimeout(function () { if (lab.parent) lab.parent.remove(lab); }, 900);
      emitCb('onWildEncounter', info, info.level);
    },
    interact: function (it) {
      var OW = S.ow; if (!OW || OW.locked) return false; it = it || OW.nearest; if (!it) return false;
      var p = it.poi, target = { kind: it.kind, type: it.kind, id: it.id, name: it.name, provinceId: OW.prov.id, x: it.x, z: it.z };
      if (it.landmarkId) { target.landmarkId = it.landmarkId; target.landmark = it.landmark; target.npcName = it.name; }
      if (it.kind === 'landmark') { target.landmarkId = it.id; target.landmark = p.lm; }
      if (it.kind === 'guardian') { target.guardian = it.guardian; target.guardianTrainer = it.guardian; }
      if (it.kind === 'arena') target.tournamentOpen = !!OW.tournamentOpen;
      sfx('confirm'); emitCb('onInteract', target); return true;
    },
    pointer: function (kind, x, y, ev) {
      var OW = S.ow; if (!OW || OW.locked) return;
      if (kind === 'down') { OW.down = { x: x, y: y, moved: 0 }; return; }
      if (kind === 'move') { if (OW.down) OW.down.moved += Math.abs(x - OW.down.x) + Math.abs(y - OW.down.y); return; }
      if (kind !== 'up') return;
      var d = OW.down; OW.down = null; if (!d || d.moved > 12) return;
      var v = new THREE.Vector3(), W = S.w, H = S.h, best = null, bd = 1e9, scr = function (px, py, pz) { v.set(px, py, pz).project(S.camera); return [(v.x * 0.5 + 0.5) * W, (1 - (v.y * 0.5 + 0.5)) * H, v.z]; }, pl = OW.player;
      if (OW.follower && OW.follower.g) {
        var fw = OW.follower, sf = scr(fw.x, fw.g.position.y + fw.g.userData.size * 0.5, fw.z), df = Math.hypot(sf[0] - x, sf[1] - y);
        var flim = Math.max(26, fw.g.userData.size * 0.55 * H / (2 * Math.tan(S.camera.fov * PI / 360) * OW.camDist));
        if (df < flim) {
          fw.hopT = 0.5; cry(fw.id); sfx('confirm');
          var fy = fw.g.position.y + 0.7;
          for (var hi = 0; hi < 8; hi++) {
            if (OW.fxHeart) OW.fxHeart.emit(fw.x + (Math.random() - 0.5) * 0.8, fy, fw.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.1, 1.3 + Math.random() * 1.1, (Math.random() - 0.5) * 0.8, 0.9, 0xff78a8, 0.4);
            OW.fx.emit(fw.x + (Math.random() - 0.5) * 0.7, fy, fw.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.5, 1.5 + Math.random(), (Math.random() - 0.5) * 1.5, 0.7, 0xffe46b, 1.2);
          }
          return;
        }
      }
      OW.mons.forEach(function (m) { var s = scr(m.x, m.g.position.y + m.g.userData.size * 0.5, m.z), dd = Math.hypot(s[0] - x, s[1] - y), lim = Math.max(30, m.g.userData.size * 0.5 * H / (2 * Math.tan(S.camera.fov * PI / 360) * OW.camDist)); if (dd < lim && dd < bd) { bd = dd; best = { m: m }; } });
      OW.inter.forEach(function (it) { var yy = OW.groundY(it.x, it.z) + (it.kind === 'npc' || it.kind === 'guardian' ? 1.0 : 1.8), s = scr(it.x, yy, it.z), dd = Math.hypot(s[0] - x, s[1] - y), lim = (it.kind === 'npc' || it.kind === 'guardian') ? 44 : 90; if (dd < lim && dd < bd * 0.9) { bd = dd; best = { it: it }; } });
      if (best && best.m) { pl.dest = { x: best.m.x, z: best.m.z, follow: best.m, stop: 0.9 }; return; }
      if (best && best.it) {
        var it2 = best.it; if (Math.hypot(it2.x - pl.x, it2.z - pl.z) < it2.r) { this.interact(it2); return; }
        navigateTo(it2.x,it2.z,true); return;
      }
      var g = this.groundAt(x, y); if(g) navigateTo(clamp(g.x,-22,22),clamp(g.z,-22,22));
    },
    groundAt: function (mx, my) {
      var OW = S.ow, rc = new THREE.Raycaster(), nd = new THREE.Vector2(mx / S.w * 2 - 1, -(my / S.h) * 2 + 1); rc.setFromCamera(nd, S.camera);
      var o = rc.ray.origin, d = rc.ray.direction; if (d.y > -1e-4) return null; var h = 0.3, px = 0, pz = 0;
      for (var i = 0; i < 5; i++) { var t = (h - o.y) / d.y; px = o.x + d.x * t; pz = o.z + d.z * t; h = OW.groundY(px, pz); }
      return { x: px, z: pz };
    },
    wheel: function (dy) { var OW = S.ow; if (OW) OW.camDist = clamp(OW.camDist * Math.exp(dy * 0.001), 10, 44); },
    exit: function () { if (S.ow) S.lastPos = S.lastPos || {}; S.ow = null; }
  };

  /* ------------------------------------------------------------------ */
  /* 10. CHẾ ĐỘ 3 — SÀN ĐẤU 2.5D / SÂN VẬN ĐỘNG VÔ ĐỊCH THẾ GIỚI         */
  /* ------------------------------------------------------------------ */
  var TYPE_FX = {
    fire: { c: [0xff5a1f, 0xffb21f, 0xffe680], path: 'stream', impact: 'pillar' },
    water: { c: [0x2a8cff, 0x7fd0ff, 0xe8f8ff], path: 'lob', impact: 'splash' },
    electric: { c: [0xffe51f, 0xfff7a0, 0xffffff], path: 'bolt', impact: 'burst' },
    grass: { c: [0x3fbf3f, 0x8be04f, 0xd9ff8a], path: 'swirl', impact: 'burst', solid: true },
    ice: { c: [0xa8f0ff, 0xe0ffff, 0x7ac8ff], path: 'stream', impact: 'shards' },
    fighting: { c: [0xe0602a, 0xffb347, 0xfff2cc], path: 'rush', impact: 'burst' },
    poison: { c: [0xa03fd0, 0xd68cff, 0x7a2aa8], path: 'lob', impact: 'bubbles' },
    ground: { c: [0xb08850, 0x8a6a3a, 0xd8c08a], path: 'ground', impact: 'dust', solid: true },
    flying: { c: [0xe8f4ff, 0xbfe3ff, 0xffffff], path: 'slash', impact: 'burst' },
    psychic: { c: [0xff5ad2, 0xffa6ec, 0xc27bff], path: 'rings', impact: 'rings' },
    bug: { c: [0xa8c820, 0xe0f050, 0x7a9a18], path: 'orbit', impact: 'burst' },
    rock: { c: [0x9a8a78, 0x7a6e60, 0xc8bca8], path: 'rain', impact: 'dust', solid: true },
    ghost: { c: [0x7a4fb0, 0xc8a0ff, 0x4a2a80], path: 'orbit', impact: 'burst' },
    dragon: { c: [0x4a5fff, 0x20e0ff, 0xffd23a], path: 'helix', impact: 'pillar' },
    dark: { c: [0x3a2a52, 0x7a4ab0, 0x1a1028], path: 'orbit', impact: 'burst', solid: true },
    steel: { c: [0xc8d4e0, 0xffffff, 0x8a98a8], path: 'slash', impact: 'shards' },
    fairy: { c: [0xff9ad8, 0xffffff, 0xffe6a0], path: 'stream', impact: 'stars' },
    normal: { c: [0xffffff, 0xe0e0e0, 0xffe9b0], path: 'rush', impact: 'burst' }
  };
  var PHYS = { normal: 1, fighting: 1, rock: 1, ground: 1, bug: 1, steel: 1, flying: 1, poison: 0 };
  var STATUS_COL = { burn: 0xff6a2a, paralyze: 0xffe51f, poison: 0xb04ad0, sleep: 0x9ab0ff, freeze: 0xa8f0ff };

  // Nhiều sống núi lùi dần theo khoảng cách. Chân núi nhạt hơn đỉnh như trong sương.
  function highlands(g,BS,az,cat) {
    var schemes=[
      [0xf8efce,0xb9d6d5,0x78aeb4,0x408780,0x296a61,'#4d9dd3','#ffefca'],
      [0xffdfaa,0xe9c18c,0xb1907b,0x677c75,0x45655a,'#619dc7','#ffe0ad'],
      [0xffae81,0xd4827a,0x965579,0x65496c,0x363d59,'#634984','#ff9963'],
      [0x3b537f,0x304675,0x253e63,0x1d3550,0x102839,'#09172f','#3f5986']
    ],pal=schemes[S.tod],r=rng(BS.seed ^ 0x28a3631);
    var night=S.tod===3;
    if(S.sky)S.sky.style.background='radial-gradient(ellipse at 35% 10%,'+
      (night?'#e5fbff42':'#ffedbaad')+' 0%, transparent 32%),linear-gradient(180deg,'+pal[5]+' 0%,'+pal[6]+' 21%,'+pal[6]+' 100%)';
    var crest=new Builder();
    for(var layer=0;layer<4;layer++){
      var dist=[70,50,35,26][layer],center=[6.5,5.7,4.35,2.4][layer];
      if(cat==='water' && layer===3)center=1.3;
      var z=BS.seed%61+layer*21,steps=212;
      var low=mixc(pal[0],pal[layer+1],.16+layer*.072);
      var prev=null;
      for(var i=0;i<=steps;i++){
        var f=(i/steps-.5)*2.45,a=az+f;
        var rough=fbm((3+f)*(5+layer*1.4),z,BS.seed+layer,5);
        var peak=1-Math.abs(Math.sin((4.35+layer*.62)*f+z));
        var width=1+(rough-.54)*1.16+.41*peak;
        var h=center*width*(cat==='mount'?1.22:1);
        var rd=dist;
        var top=[Math.sin(a)*rd,h,-Math.cos(a)*rd],
            foot=[Math.sin(a)*(rd-2),-.69,-Math.cos(a)*(rd-2)];
        var color=mixc(pal[layer+1],pal[0],clamp((rough-.33)*.24,0,.21));
        if(prev){
          crest.quad(prev.foot,foot,top,prev.top,low,low,color,prev.color);
        }
        prev={foot:foot,top:top,color:color};
      }
    }
    var ridge=crest.mesh('basic');
    ridge.material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});g.add(ridge);
    if(v9Rich()){
      // Mây xốp nhiều lớp, giữ độ trong ở chân núi.
      var mist9=canvasTex('v9mist',512,128,function(ctx,w,h){
        var r=rng(692);
        for(var k=0;k<69;k++){
          var x=52+r()*(w-104),y=62+25*(r()-.5),rad=21+r()*31;
          var grad=ctx.createRadialGradient(x,y,0,x,y,rad);
          grad.addColorStop(0,'rgba(255,255,255,.27)');grad.addColorStop(1,'rgba(255,255,255,0)');
          ctx.fillStyle=grad;ctx.fillRect(x-rad,y-rad,2*rad,2*rad);
        }
      });
      var cm=new THREE.MeshBasicMaterial({map:mist9,color:pal[0],transparent:true,opacity:night ? .27:.52,depthWrite:false,fog:false,side:THREE.DoubleSide});
      for(var j9=0;j9<7;j9++)(function(j){
        var cloud=new THREE.Mesh(UNIT_QUAD,cm),dist=39+(j%3)*12,a=az+(j-3)*.27;
        cloud.scale.set(17+j,2.15+(j%3)*.85,1);cloud.rotation.y=-a;g.add(cloud);
        addAnim(function(t){
          cloud.position.set(Math.sin(a)*dist+Math.sin(.042*t+j)*3.8,4.9+(j%3)*1.15,-Math.cos(a)*dist);
        });
      })(j9);
    }
    // Đàn chim lượn là những cánh mảnh ở xa ngoài sân.
    var birds=new Builder();
    for(var j=0;j<7;j++){
      var size=.26+.14*r(),h=4.25+r()*1.8;
      var ink=night?0xb3ccdf:0x43586b;
      var angle=(j-3)*.06+az-.22;
      birds.push().at(Math.sin(angle)*32,h,-Math.cos(angle)*32).ry(-az).sc(size,size,size);
      [-1,1].forEach(function(k){
        var up=r()*.33+.22;
        birds.tri([0,0,0],[k*.45,up,0],[k*.98,.19,0],ink)
          .tri([0,0,0],[k*.26,.04,0],[k*.58,up*.93,0],ink);
      });
      birds.pop();
    }
    var flock=birds.mesh('basic');
    flock.material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
    g.add(flock);
    addAnim(function(t){flock.rotation.y=Math.sin(t*.094)*.31;flock.position.y=.25*Math.sin(t*.76);});
  }

  function streamers(B,BL,az) {
    var colors=[0xffcd59,0xf95b43,0x269a92,0xe45738,0xffd771,0x6384bd];
    [-1,1].forEach(function(side){
      var x0=side*4.1, x1=side*15.9, z=-12.8;
      B.push().ry(-az); BL.push().ry(-az);
      function y(t){return 4.78+t*1.4-Math.sin(t*PI)*1.22;}
      [0,1].forEach(function(k){
        var x=lerp(x0,x1,k),h=y(k);
        B.push().at(x,-.18,z).cyl(.083,.056,h+.26,7,0x643823,0x943c28)
         .at(0,h+.25,0).cyl(.16,.16,.08,8,0xc2984a,0xffdd72)
         .at(0,.08,0).cone(.105,.27,7,0xb33d2f,0xe56733).pop();
        // Cờ hội lồng ba lớp màu, viền răng cưa.
        var f=x+side*.29;
        for(var j=0;j<3;j++){
          var width=1.04-j*.235,center=f+side*.3;
          BL.push().at(center,h-1.23+j*.117,z+j*.035)
            .box(width,width,.039,[0xd84233,0xffc13e,0x116468][j],[0xf16638,0xffda61,0x27a68c][j]).pop();
        }
        BL.push().at(f+side*.3,h-.74,z+.14).rz(PI/4).box(.21,.21,.06,0xffcd56).pop();
        for(var tooth=0;tooth<6;tooth++){
          var xx=f+side*.3-.52+tooth*.17;
          B.tri([xx,h-1.21,z],[xx+.09,h-1.44,z],[xx+.165,h-1.21,z],0xb82d25,0xff7048,0xb82d25);
        }
      });
      for(var i=0;i<17;i++){
        var a=i/17,b=(i+1)/17,xy=lerp(x0,x1,a),next=lerp(x0,x1,b),y0=y(a),y1=y(b);
        var slope=Math.atan2((y1-y0)*side,Math.abs(next-xy)),len=Math.hypot(y1-y0,next-xy);
        B.push().at((xy+next)/2,(y0+y1)/2,z+.38).rz(slope).box(len+.04,.034,.04,0x6f5034).pop();
        if(i>1 && i<15){
          var c=colors[(i+(side>0?2:0))%colors.length];
          B.push().at((xy+next)/2,(y0+y1)/2,z+.38).rz(slope)
            .tri([-.24,0,0],[.06,-.61,.12],[.24,0,0],c,shadec(c,.85),c).pop();
        }
      }
      B.pop();BL.pop();
    });
  }
  function silkLamp(B,BL,list,x,y,z,s) {
    B.push().at(x,y,z).sc(s,s,s).cyl(.054,.043,1.72,7,0x5d3829,0x7f4223)
      .at(0,1.72,0).cyl(.168,.152,.08,8,0x6b3526,0xdd9035)
      .at(0,.56,0).cyl(.161,.13,.08,8,0x572820,0xffc244)
      .at(0,.08,0).cone(.111,.18,6,0xc84b29,0xffc943).pop();
    BL.push().at(x,y+2.04*s,z).sc(s,s,s).sphere(.298,12,6,0xcc2634,0xff932f)
      .at(0,-.048,0).cyl(.302,.3,.095,12,0xff8923,0xffc349).pop();
    if(v9Rich()){
      B.push().at(x,y+1.66*s,z).sc(s,s,s).cyl(.081,.082,.082,10,0x843427,0xfcba4f).pop();
      for(var j=0;j<8;j++)B.push().at(x,y+2.04*s,z).ry(j*TAU/8)
        .at(.297,-.049,0).box(.017,.101,.022,0x8d3426,0xffcc67).pop();
    }
    list.push([x,y+2.04*s,z]);
  }
  function bdBackdrop(g, BS, B, BL, pal, biome, r, wild) {
    var cat = (biome === 'ancient_pagoda_mountain' || biome === 'terraced_highland' || biome === 'limestone_cave_forest' || biome === 'basalt_pine_plateau') ? 'mount' : (biome === 'karst_bay' || biome === 'coastal_sand_island' || biome === 'mekong_floating_wetland') ? 'water' : 'city';
    var i, a, d, x, z, rad = 0;
    /* nền: vành đất / nước quanh sàn */
    var GB = new Builder(), segs = 28, rings = [7.4, 9, 12, 16, 22, 32, 48], wcol = mixc(pal.wS, pal.wD, 0.4);
    for (var ri = 0; ri < rings.length - 1; ri++) for (i = 0; i < segs; i++) {
      var a0 = i / segs * TAU, a1 = (i + 1) / segs * TAU, r0 = rings[ri], r1 = rings[ri + 1], c;
      var nn = vnoise(Math.cos(a0) * r0 * 0.2 + 5, Math.sin(a0) * r0 * 0.2, BS.seed) ;
      c = cat === 'water' && ri >= 1 ? mixc(wcol, pal.wS, nn * 0.5) : (cat === 'city' ? mixc(pal.dirt, pal.g1, 0.3 + nn * 0.4) : mixc(pal.g1, pal.g2, nn));
      if (cat === 'water' && ri === 0) c = pal.sand;
      var y = cat === 'water' && ri >= 1 ? -0.1 : (ri > 3 && cat === 'mount' ? (ri - 3) * 0.5 * (0.5 + nn) : 0);
      GB.quad([Math.cos(a0) * r0, ri === 0 ? 0 : y, Math.sin(a0) * r0], [Math.cos(a1) * r0, ri === 0 ? 0 : y, Math.sin(a1) * r0], [Math.cos(a1) * r1, y + (ri > 3 && cat === 'mount' ? 0.4 : 0), Math.sin(a1) * r1], [Math.cos(a0) * r1, y + (ri > 3 && cat === 'mount' ? 0.4 : 0), Math.sin(a0) * r1], c);
    }
    var gm = GB.mesh('l');
    var attr=gm.geometry.attributes.position,uv=new Float32Array(attr.count*2);
    for(i=0;i<attr.count;i++){
      uv[i*2]=attr.getX(i)*.19;uv[i*2+1]=attr.getZ(i)*.19;
    }
    gm.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    gm.material=cat==='water'?v9Water({vertexColors:true,map:waterTileTex(biome)}):v9Stone({vertexColors:true,map:terrainTileTex(biome,pal)},false);
    if(cat==='water'){
      shimmer(BS,gm.material,gm.geometry,function(i,x,z){return Math.abs(Math.hypot(x,z)-9)*.4;},.82);
      if(BS.sunWater){
        BS.sunWater.value.set(.61,.73,.69).multiplyScalar(S.tod===3 ? .38 : .84);
        addAnim(function(t){BS.waveTime.value=t;});
      }
    }
    gm.userData.arenaGround = true;
    gm.receiveShadow=true;g.add(gm);
    var scenic=rng(BS.seed ^ 0x54b91),az=.64;
    highlands(g,BS,az,cat);
    if(!BS.sanctum)streamers(B,BL,az);
    // Trục nhìn chính để thoáng, hai bên có cảnh vật đặc trưng từng vùng.
    for(i=0;i<54;i++){
      a=az+(i-27)*.054;
      d=(i%2===0?20:13)+scenic()*3;
      x=Math.sin(a)*d;z=-Math.cos(a)*d;
      var hs=.48+scenic()*.59;
      if(cat==='water'){
        for(var w=0;w<5;w++)BL.push().at(x+scenic()*2,-.06,z+scenic()*2).ry(-az)
          .flat(.25+scenic()*1.22,.036,w%2?0x8ceadb:0xc7f5ee).pop();
        if(i%8===0 && Math.abs(i-27)>4 && biome==='karst_bay'){
          karstPillar(B,x,-.32,z,.75+scenic()*.32,pal,scenic);
        }
        if(i%12===1 && Math.abs(i-27)>3){
          B.push().at(x,-.04,z).ry(-az).frus(1.9,.72,2.6,.92,.45,0x592e20,0xc18047)
            .at(0,.45,0).cyl(.032,.032,2.02,5,0x643f2f,0x906645)
            .tri([.05,.11,0],[1.06,.17,0],[.05,1.94,0],0xab2b29,0xf57d45,0xffac54).pop();
        }
      } else if(cat==='mount'){
        treePine(B,x,0,z,hs,pal,scenic);
      } else if(i%3===1)treeBlossom(B,x,0,z,hs,pal,scenic,0xff928e);
      else treeRound(B,x,0,z,hs,pal,scenic);
    }
    if(cat!=='water'){
      B.push().ry(-az);BL.push().ry(-az);
      for(var k=-3;k<=3;k++){
        if(k===-1 || k===2)continue;
        houseTrad(B,k*4,0,-18.7+scenic()*.9,.94,pal,scenic,(scenic()-.5)*.66);
      }
      B.push().at(-5.9,.01,-19).sc(.79,.79,.79);BL.push().at(-5.9,.01,-19).sc(.79,.79,.79);
      lmPagoda(B,BL,{});B.pop();BL.pop();
      B.push().at(9.25,.01,-18).sc(.93,.93,.93);BL.push().at(9.25,.01,-18).sc(.93,.93,.93);
      lmTamQuan(B,BL,{});B.pop();BL.pop();
      B.pop();BL.pop();
    }
    // Bụi cây, hoa và đá cuội thấp để giữ rõ viền sàn.
    for(i=0;i<89;i++){
      a=az+(i-44)*.027;
      d=cat==='water'?8.83:9.3+scenic()*1.74;
      x=Math.sin(a)*d;z=-Math.cos(a)*d;
      var leaf=mixc(0x237158,0x8fc95a,scenic()),rad=.27+scenic()*.39;
      B.push().at(x,.03,z).ry(a).sc(1,.92,1.28)
        .sphere(rad,6,3,shadec(leaf,.6),shadec(leaf,1.15)).pop();
      if(i%2===0){
        var petals=pick([0xffb06a,0xff8681,0xffe8a4],scenic);
        for(var j=0;j<4;j++)B.push().at(x+(scenic()-.5)*.42,rad*.81,z+(scenic()-.5)*.56)
          .sphere(.094,5,3,petals,0xffefd1).pop();
      }
    }
    var lacquer=cat==='water'?0x135667:cat==='mount'?0x764833:0x92292e;
    for(i=0;i<=24;i++){
      a=az+(i-12)*.106;
      x=Math.sin(a)*8.3; z=-Math.cos(a)*8.3;
      B.push().at(x,-.15,z).ry(-a).box(.17,1.34,.17,lacquer)
        .at(0,1.34,0).frus(.26,.26,.12,.12,.15,0xc28a39,0xffdc75).pop();
      if(v9Rich())B.push().at(x,.46,z).ry(-a).box(.202,.056,.202,0x986236,0xeeba55)
        .at(0,.58,0).box(.202,.055,.202,0x986236,0xf1bd58).pop();
      if(i%4===0 && i!==12)silkLamp(B,BL,BS.lanterns,x,.2,z,1);
      if(i===24) break;
      a+=.053;
      B.push().at(Math.sin(a)*8.29,.52,-Math.cos(a)*8.29).ry(-a)
        .box(.9,.09,.09,lacquer).at(0,.41,0).box(.9,.115,.12,lacquer,0xc79450).pop();
    }
    if (!wild) {
      for (i = 0; i < 8; i++) { a = i / 8 * TAU + 0.2; x = Math.cos(a) * 7.0; z = Math.sin(a) * 7.0; if (z > 1.5 && x < 2) continue; B.push().at(x, 0.35, z).cyl(0.06, 0.06, 3.4, 8, 0x946239, 0xffdc7a, true).at(0,3.4,0).sphere(.108,8,4,0xac6418,0xffdf76).pop(); var f = makeFlag(1.3, 0.87, { phase: i }); f.position.set(x + 0.04, 2.5, z); g.add(f); BS.flags.push(f); }
      for (i = 0; i < 6; i++) { a = i / 6 * TAU + 0.5; x = Math.cos(a) * 7.4; z = Math.sin(a) * 7.4; if (z > 1.5 && x < 2) continue; lanternPost(B, BL, x, 0.35, z, BS.lanterns, 1.0); }
    } else {
      for (i = 0; i < 14; i++) { a = r() * TAU; d = 7.5 + r() * 5; x = Math.cos(a) * d; z = Math.sin(a) * d; if (z > 8) continue; if (cat === 'water' || d<8.65 || z>0)continue; if (r() < 0.5) rockB(B, x, 0, z, 0.8, pal, r); }
    }
  }

  function bdStadium(g, BS, B, BL, r) {
    var i, t, segs = 48, SB = B;
    /* sân cỏ elip kẻ sọc */
    var PB = new Builder(), nx = 26, nz = 20;
    for (var iz = 0; iz < nz; iz++) for (var ix = 0; ix < nx; ix++) {
      var x0 = -13 + ix, z0 = -10 + iz, cx = x0 + 0.5, cz = z0 + 0.5, e = Math.sqrt((cx * cx) / 169 + (cz * cz) / 100);
      if (e > 1.04) continue;
      var c = (ix % 2) ? 0x3f9a44 : 0x4aaa4e, rim = Math.abs(e - 0.94) < 0.045, ctr = Math.abs(Math.hypot(cx, cz) - 3.3) < 0.35 || Math.abs(cx) < 0.3;

      PB.quad([x0, 0, z0 + 1], [x0 + 1, 0, z0 + 1], [x0 + 1, 0, z0], [x0, 0, z0], c);
    }
    var stGrass = PB.mesh('l'); stGrass.receiveShadow = true; g.add(stGrass);
    var LB = new Builder(), lk;
    for (lk = 0; lk < 64; lk++) { var l0 = lk / 64 * TAU, l1 = (lk + 1) / 64 * TAU; LB.strip(Math.cos(l0) * 12.2, 0.03, Math.sin(l0) * 9.4, Math.cos(l1) * 12.2, 0.03, Math.sin(l1) * 9.4, 0.16, 0xf4f4f0); }
    for (lk = 0; lk < 32; lk++) { var m0 = lk / 32 * TAU, m1 = (lk + 1) / 32 * TAU; LB.strip(Math.cos(m0) * 3.3, 0.03, Math.sin(m0) * 3.3, Math.cos(m1) * 3.3, 0.03, Math.sin(m1) * 3.3, 0.14, 0xf4f4f0); }
    LB.strip(0, 0.03, -9.4, 0, 0.03, 9.4, 0.14, 0xf4f4f0); LB.strip(-12.2, 0.03, 0, 12.2, 0.03, 0, 0.0001, 0xf4f4f0);
    g.add(LB.mesh('basic', { bias: -0.7 }));
    var TB = new Builder();
    for (i = 0; i < segs; i++) {
      var a0 = i / segs * TAU, a1 = (i + 1) / segs * TAU, ca0 = Math.cos(a0), sa0 = Math.sin(a0), ca1 = Math.cos(a1), sa1 = Math.sin(a1);
      TB.quad([ca0 * 12.4, 0, sa0 * 9.6], [ca1 * 12.4, 0, sa1 * 9.6], [ca1 * 15, 0.01, sa1 * 15], [ca0 * 15, 0.01, sa0 * 15], 0xb5452d);
    }
    for (t = 0; t < 5; t++) {
      var ri = 15 + t * 2.3, ro = ri + 2.3, h0 = 0.6 + t * 1.5, h1 = h0 + 1.4;
      for (i = 0; i < segs; i++) {
        var b0 = i / segs * TAU, b1 = (i + 1) / segs * TAU, sec = Math.floor(i / 4) % 3, col = [0xc4262e, 0xf2c230, 0xc4262e][sec], dk = shadec(col, 0.95 + (t % 2) * 0.12); col = shadec(col, 1.2);
        var p0 = [Math.cos(b0) * ri, h0, Math.sin(b0) * ri], p1 = [Math.cos(b1) * ri, h0, Math.sin(b1) * ri], q0 = [Math.cos(b0) * ro, h1, Math.sin(b0) * ro], q1 = [Math.cos(b1) * ro, h1, Math.sin(b1) * ro];
        TB.quad(p0, p1, q1, q0, dk, dk, col, col);
        var f0 = [Math.cos(b0) * ri, h0 - 1.5 + 1.4 - 0.001, Math.sin(b0) * ri], f1 = [Math.cos(b1) * ri, h0 - 0.1, Math.sin(b1) * ri];
        TB.quad([Math.cos(b0) * ri, h0 - 0.1 - (t === 0 ? 0.5 : 0), Math.sin(b0) * ri], [Math.cos(b1) * ri, h0 - 0.1 - (t === 0 ? 0.5 : 0), Math.sin(b1) * ri], p1, p0, 0x4a4a52, 0x4a4a52, 0x6a6a72, 0x6a6a72);
      }
    }
    for (i = 0; i < segs; i++) { var d0 = i / segs * TAU, d1 = (i + 1) / segs * TAU; TB.quad([Math.cos(d0) * 26.6, 7.9, Math.sin(d0) * 26.6], [Math.cos(d1) * 26.6, 7.9, Math.sin(d1) * 26.6], [Math.cos(d1) * 28.8, 6.9, Math.sin(d1) * 28.8], [Math.cos(d0) * 28.8, 6.9, Math.sin(d0) * 28.8], 0x3a3a46); }
    g.add(TB.mesh('l'));
    /* cột đèn pha + chùm sáng */
    [PI * 0.25, PI * 0.75, PI * 1.25, PI * 1.75].forEach(function (an, k) {
      var x = Math.cos(an) * 25, z = Math.sin(an) * 25;
      B.push().at(x, 0, z).cyl(0.35, 0.45, 15, 6, 0x6a6a72, 0x8a8a94, true).pop();
      BL.push().at(x, 15, z).ry(-an + PI / 2).box(4.2, 1.8, 0.6, 0xffffff, 0xffffff).pop();
      BS.lamps.push([x, 15.5, z]);
      var bm = beam(0xfff4cc, 0.6, 1, 0.1); bm.geometry.dispose(); var dx = -x, dz = -z, dy = -15, len = Math.hypot(dx, dy, dz), cg = new THREE.CylinderGeometry(0.6, 6.5, len, 10, 1, true); cg.translate(0, -len / 2, 0);
      bm.geometry = cg; bm.position.set(x, 15, z); bm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(dx, dy, dz).normalize()); bm.material.opacity = 0.035; bm.userData.floodBeam = k; g.add(bm); BS.beams.push(bm);
    });
    /* cờ Việt Nam quanh vành khán đài + biểu ngữ */
    for (i = 0; i < 16; i++) { var fa = i / 16 * TAU + 0.1, fx = Math.cos(fa) * 26.2, fz = Math.sin(fa) * 26.2; B.push().at(fx, 7.6, fz).cyl(0.06, 0.06, 4.0, 4, 0xeeeeee, 0xeeeeee, true).pop(); var fl = makeFlag(2.2, 1.46, { phase: i * 0.7 }); fl.position.set(fx + 0.05, 9.8, fz); fl.rotation.y = -fa + PI / 2 * 0; g.add(fl); BS.flags.push(fl); }
    var ban = makeLabel('GIẢI VÔ ĐỊCH POKÉMON THẾ GIỚI  •  VIỆT NAM  •  🇻🇳', { height: 1.65, size: 40, color: '#fff0a8', border: '#ff3b30', bg: 'rgba(120,10,16,0.88)' }); ban.position.set(0, 7.2, -18.2); ban.userData.zBias = -0.5; g.add(ban); S.billboards.push(ban); BS.banner = ban;
    /* hàng nghìn ánh đèn cổ vũ */
    var N = S.renderer.type === 'canvas' ? 1050 : 3400, geo = new THREE.BufferGeometry(), pa = new Float32Array(N * 3), cl = new Float32Array(N * 3), pal = [[1, 1, 1], [1, 0.85, 0.3], [1, 0.3, 0.3], [0.4, 0.9, 1], [1, 0.5, 0.9], [0.6, 1, 0.5]];
    BS.crowdBase = new Float32Array(N * 3);
    for (i = 0; i < N; i++) {
      var tt = Math.floor(r() * 5), rad = 15.3 + tt * 2.3 + r() * 1.9, an2 = r() * TAU, hh = 0.6 + tt * 1.5 + (rad - (15 + tt * 2.3)) / 2.3 * 1.4 + 0.67, cc = pal[Math.floor(r() * pal.length)];
      pa[i * 3] = Math.cos(an2) * rad; pa[i * 3 + 1] = hh; pa[i * 3 + 2] = Math.sin(an2) * rad;
      BS.crowdBase[i * 3] = cc[0]; BS.crowdBase[i * 3 + 1] = cc[1]; BS.crowdBase[i * 3 + 2] = cc[2]; cl[i * 3] = cc[0]; cl[i * 3 + 1] = cc[1]; cl[i * 3 + 2] = cc[2];
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pa, 3)); geo.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    BS.crowd = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.38, map: discTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); BS.crowd.frustumCulled = false; BS.crowd.userData.zBias = -1; BS.crowdN = N; g.add(BS.crowd);
    BS.stadium = true;
  }

  // Khi màn hẹp, vùng trống trên bảng lệnh thay đổi theo số hàng chữ.
  // Căn khung theo hai vị trí đứng, không đuổi theo từng nhịp bay hoặc ra đòn.
  try{S.flats9=(localStorage.getItem('pkvn_battle_art_v10')||localStorage.getItem('pkvn_battle_art_v9'))==='flat'}catch(_){}
  global.changeBattleArt9=function(value){
    S.flats9=value==='flat';
    try{localStorage.setItem('pkvn_battle_art_v10',value)}catch(_){}
    if(S.bs)Object.values(S.bs.sides).forEach(live9);
  };
  function unmount9(sd){
    sd.ticket=(sd.ticket||0)+1;
    if(sd.live)PBR9.release(sd.live);
    sd.live=null;
    if(sd.g){const spr=sd.g.userData.spr;spr.visible=true;spr.material.opacity=1;spr.castShadow=!!spr.material.map}
  }
  function live9(sd){
    const image=sd.g.userData.spr.material.map;
    if(image){image.encoding=S.quality==='eco'?THREE.LinearEncoding:THREE.sRGBEncoding;image.needsUpdate=true;sd.g.userData.spr.material.needsUpdate=true}
    const allowed=!S.flats9&&S.renderer.type==='webgl'&&S.quality!=='eco'&&PKVN_MODELS_3D.has(sd.id);
    if(!allowed){unmount9(sd);return}
    if(sd.live)return;
    const ticket=sd.ticket=(sd.ticket||0)+1, battle=S.bs,u=sd.g.userData;
    PBR9.acquire(sd.id,sd.shiny).then(obj=>{
      if(sd.ticket!==ticket||S.bs!==battle){PBR9.release(obj);return}
      sd.live=obj;sd.fade=0;sd.doneFade=false;sd.synced=false;sd.g.add(obj);
      sd.height=u.size*Math.min(.98,1.15/obj.userData.span);
      obj.scale.setScalar(sd.height);obj.rotation.y=sd.name==='player'?1.72:-1.37;
      battle.fitW=0;
    }).catch(()=>{if(sd.ticket===ticket)unmount9(sd)});
  }
  function animate9(sd,t,dt){
    const obj=sd.live;if(!obj)return;
    const u=sd.g.userData,s=u.spr,phase=t*2.3+u.phase,b=Math.sin(phase);
    sd.fade=Math.min(1,sd.fade+dt*6);
    s.material.opacity=1-sd.fade;
    if(sd.fade<1||!sd.doneFade){
      for(const m of obj.userData.materials){
        if(m.userData.alpha9===undefined){m.userData.alpha9=m.opacity;m.userData.clear9=m.transparent}
        m.transparent=sd.fade<1||m.userData.clear9;m.opacity=m.userData.alpha9*sd.fade;
      }
      sd.doneFade=sd.fade===1;
    }
    s.visible=sd.fade<1;s.castShadow=false;
    const mo=obj.userData.motion,q=mo.step(dt),dir=sd.name==='player'?1:-1;
    if(!sd.synced){sd.synced=true;const o=s.userData.motion;mo.state=o.state;mo.t=o.t;mo.dur=o.dur;mo.hold=o.hold;mo.u.auraColor.value.copy(o.u.auraColor.value)}
    light10(mo.u);
    const size=sd.height*Math.min(u.sx??1,u.sy??1)*(0.78+.22*easeOut(sd.fade))*q.grow,fall=Math.min(1.5,q.topple);
    obj.scale.setScalar(Math.max(.0001,size));
    const fly=mo.style===1&&obj.userData.width>1.05?.2+.07*Math.sin(phase):mo.style===2?.24:0;
    obj.position.set(q.fwd*sd.height*.5*dir,.012+Math.max(0,sd.off.y)+(u.hop||0)+q.hop*sd.height+fly*(1-Math.min(1,fall))+Math.sin(fall)*(obj.userData.width||1)*sd.height*.24,0);
    obj.rotation.order='YXZ';
    obj.rotation.y=(sd.id===11&&sd.name==='enemy'?.72:0)+(sd.name==='player'?1.72:-1.37)+.043*Math.sin(phase*.62);
    obj.rotation.x=-.06*q.lean;
    obj.rotation.z=fall*(sd.name==='player'?1:-1);
    mo.bind(obj);
  }
  function launch9(sd){
    if(S.quality==='eco'||S.renderer.type!=='webgl')return;
    const b=new Builder();b.ball(.29);
    const ball=b.mesh('l'),bs=S.bs,dir=sd.name==='player'?-1:1;
    S.group.add(ball);
    bs.vfx3d.push({mesh:ball,age:0,dur:.49,update(k){
      ball.position.copy(sd.home);ball.position.x+=dir*(1-k)*3.4;ball.position.y+=1+Math.sin(k*PI)*1.9;
      ball.rotation.z=dir*k*8;ball.scale.setScalar(Math.min(1,(1-k)*6));
      if(k>=1){
        MODES.BATTLE_ARENA_25D.spawnShockRing(sd.home,0x8cffff,2.4,.41);
        MODES.BATTLE_ARENA_25D.emitBurst(ball.position,[0xffffff,0x66efff],26,4,.43,'large');
      }
    }});
  }
  function castFx(type,from,to,dur,power){
    const bs=S.bs;if(!bs||!fx10())return;
    const fx=VFX10.cast(type,from,to,{dur,power,ground:bs.stadium?0:.372,linear:S.renderer.outputEncoding===THREE.sRGBEncoding});
    S.group.add(fx.mesh);bs.vfx3d.push(fx);
    const key=bs.key9;if(!key)return;
    key.color.setHex(VFX10.LOOK[type][1]);
    tween(dur,k=>{
      const f=clamp((k-.12)/(VFX10.HIT-.12),0,1);key.position.lerpVectors(from,to,f);
      key.intensity=k<VFX10.HIT?.5+f*1.7:5.2*power*Math.pow(1-(k-VFX10.HIT)/(1-VFX10.HIT),2);
    });
  }
  function light9(){
    const r=S.renderer,web=r.type==='webgl',q=S.quality,active=web&&q!=='eco';
    const env=active&&q!=='auto'&&S.mode;
    const region=S.bs?.stadium?'stadium':S.bs?.biome||S.payload?.province?.biome||S.mode;
    const key=env?S.tod+'_'+region:'';
    if(S.iblKey!==key){
      S.iblKey=key;S.scene.environment=null;S.ibl?.dispose();S.ibl=null;
      if(env)S.ibl=PBR9.environment(r,S.scene,S.tod,region);
    }
    if(!web)return;
    r.outputEncoding=active?THREE.sRGBEncoding:THREE.LinearEncoding;
    // Mức Ultra giữ ánh sáng tuyến tính tới bước ghép cuối, nơi áp ACES một lần.
    var tone10=active&&q!=='ultra'?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;
    if(r.toneMapping!==tone10){
      r.toneMapping=tone10;
      var stale=function(m){if(m&&m.isMaterial)m.needsUpdate=true;};
      S.scene.traverse(function(o){[].concat(o.material||[]).forEach(stale);});
      [MAT,texCache].forEach(function(b){Object.keys(b).forEach(function(k){stale(b[k]);});});
    }
    [S.sunRay,S.bloomOv,S.dof,S.vignette].forEach(function(o){if(o)o.style.display=q==='ultra'?'none':'';});
    r.toneMappingExposure=[.79,.78,.88,1.04][S.tod]||.86;
    const sh=S.sun.shadow,res=q==='ultra'?2048:q==='high'?1024:512,span=S.bs?9:28;
    if(sh.mapSize.x!==res){sh.map?.dispose();sh.map=null;sh.mapSize.set(res,res)}
    Object.assign(sh.camera,{left:-span,right:span,top:span,bottom:-span});sh.camera.updateProjectionMatrix();
    sh.bias=-.00021;sh.normalBias=.022;
    if(q!=='ultra'&&S.post){S.post.dispose();S.post=null}
  }
  function draw9(){
    const r=S.renderer;
    if(r.type==='webgl'&&S.quality==='ultra'){
      if(!S.post)S.post=post10(r);
      S.post.render(S);
    }else r.render(S.scene,S.camera);
    S.frames9=(S.frames9||0)+1;
  }
  global.graphics9=()=>({quality:S.quality,live:Object.values(S.bs?.sides||{}).map(sd=>sd.live?sd.id:0),
    memory:{...S.renderer?.info?.memory},cache:PBR9.count,pool:VFX10.stats,post:S.post?.allocations||0,frames:S.frames9,fx:S.bs?.vfx3d.length||0});


  function fitBattleView(bs, cam) {
    var w = S.w, h = S.h;
    if (bs.fitW === w && bs.fitH === h) return;
    if (bs.retryView > S.time) return;
    var dock = doc.querySelector('#battle-overlay .b-bottom');
    var left = doc.querySelector('#battle-overlay .b-info.enemy');
    var right = doc.querySelector('#battle-overlay .b-info.player');
    if (!dock || !left || !right || !dock.offsetHeight) {
      bs.retryView = S.time + .12;
      return;
    }
    bs.fitW = w; bs.fitH = h;
    var a = left.getBoundingClientRect(), b = right.getBoundingClientRect();
    var onTop = Math.abs(a.top - b.top) < 20, end = dock.getBoundingClientRect().top - 6;
    cam.zoom = 1; cam.clearViewOffset(); cam.updateMatrixWorld();
    function box(sd) {
      var foot = sd.home.clone().project(cam), u = sd.g.userData;
      var x = (.5 + foot.x * .5) * w, y = (.5 - foot.y * .5) * h;
      var unit = .5 * h * cam.projectionMatrix.elements[5] / -sd.home.clone().applyMatrix4(cam.matrixWorldInverse).z;
      var size = u.size * unit;
      return { left: x - .51*size, right: x + .51*size, top: y - .97*size - (u.flying ? .7*unit : 0), bottom: y - (u.flying ? .26*unit : 0) };
    }
    var p = box(bs.sides.player), e = box(bs.sides.enemy);
    var start = onTop ? Math.max(a.bottom,b.bottom) + 5 : 50;
    var top = Math.min(p.top, e.top), bottom = Math.max(p.bottom, e.bottom);
    var zoom = Math.min(cam.aspect < .85 ? 1.4 : 1, (w - 22) / (e.right - p.left), (end - start) / (bottom - top));
    zoom = Math.max(.36, zoom);
    function scaleY(y) { return (y - h/2) * zoom + h/2; }
    function scaleX(x) { return (x - w/2) * zoom + w/2; }
    var dx = 0, dy = clamp(0, scaleY(bottom) - end, scaleY(top) - start);
    if (onTop) {
      dx = (scaleX(p.left) + scaleX(e.right) - w) / 2;
      dy = (scaleY(top) + scaleY(bottom) - end - start) / 2;
    } else if (scaleY(e.bottom) - dy > b.top - 6 && scaleX(e.right) > b.left - 6) {
      // Các thẻ thông tin đặt chéo góc. Lùi sang trái vừa đủ để thấy
      // đối thủ, giữ khoảng cách với thẻ ở góc trên trái.
      dx = Math.min(scaleX(p.left) - 12, scaleX(e.right) - b.left + 7);
      if (scaleX(p.left) - dx < a.right + 6) dy = Math.min(dy, scaleY(p.top) - a.bottom - 6);
    }
    cam.zoom = zoom;
    cam.setViewOffset(w, h, Math.round(dx), Math.round(dy), w, h);
  }

  MODES.BATTLE_ARENA_25D = {
    enter: function (pl) {
      pl = pl || {}; var prov = pl.province || provById(pl.provinceId) || S.lastProv || provList()[0] || { id: 'P00', biome: 'ancient_capital' };
      S.lastProv = prov; var biome = BIOME_PAL[prov.biome] ? prov.biome : 'ancient_capital', pal = BIOME_PAL[biome], tier = String(pl.tournamentTier || pl.tier || '').toUpperCase().replace('TIER_', '').replace('WORLD_', '');
      var world = !!(pl.isWorldChampionship || pl.isWorld || tier === 'S'), stadium = world || tier === 'A';
      var sanctum = !!(pl.isApexSanctum || pl.isApexBoss), apexBoss = !!pl.isApexBoss;
      var g = S.group, r = rng(hashStr(prov.id + 'battle')), BS = S.bs = {
        prov: prov, biome: biome, pal: pal, seed: hashStr(prov.id), world: world, stadium: stadium, sanctum: sanctum, apexBoss: apexBoss, tier: tier,
        wild: !!pl.isWild || (!tier && pl.isWild !== false && !pl.isTournament), tw: [], flags: [], lanterns: [], lamps: [], beams: [],
        vfx3d: [], rate: S.rate10 || 1, shake: 0, chain: Promise.resolve(), rockets: [], celebrate: 0, confetti: 0, t: 0,
        sides: {}, camBase: [0, 0, 0], camFocus: { weight: 0, pos: new THREE.Vector3(), look: new THREE.Vector3() }, intro: 0
      };
      S.fogRange = stadium ? [46, 120] : [21, 54];
      var tod = pl.timeOfDay !== undefined ? pl.timeOfDay : S.tod;
      if (world || sanctum) tod = 3;
      applyTOD(tod);
      if(!stadium){
        S.scene.fog.color.setHex([0xb9dad7,0xffd19b,0xe29486,0x435581][tod]);
        S.amb.color.setHex([0xc2e4fb,0xeddbca,0xe9c6f1,0x8597d7][tod]);
        S.sun.position.set([-24,-30,-40,22][tod],[44,40,24,40][tod],[-18,-16,-12,18][tod]);
        if(fx10()){S.sun.intensity*=1.5;S.amb.intensity*=.66;S.hemi.intensity*=.8;S.fogRange=[34,96];S.scene.fog.near=34;S.scene.fog.far=96;}
      }
      if (sanctum && S.scene) { S.scene.fog = new THREE.Fog(0x161c3d, 34, 105); }
      var B = new Builder(), BL = new Builder();
      if (stadium) bdStadium(g, BS, B, BL, r);
      else {
        /* Đế sàn đấu 10 biome + mặt Trống Đồng Đông Sơn / Hoa Sen Vàng 512x512 (tương thích WebGL + SoftRenderer) */
        var PB = new Builder(), nseg = 32;
        var rimCol = sanctum ? 0x3b4876 : (biome === 'karst_bay' || biome === 'coastal_sand_island' ? 0x2983b2 : (biome === 'mekong_floating_wetland' ? 0x6b4a2b : (biome === 'basalt_pine_plateau' ? 0x45434c : (biome === 'imperial_citadel' ? 0x8c2328 : mixc(pal.rock, 0x9b8d72, 0.45)))));
        var trimCol = sanctum ? 0x66e6ff : (biome === 'metropolis_port' ? 0x58d8ff : 0xe2a72c);
        for (var i = 0; i < nseg; i++) {
          var a0 = i / nseg * TAU, a1 = (i + 1) / nseg * TAU;
          var ca0 = Math.cos(a0), sa0 = Math.sin(a0), ca1 = Math.cos(a1), sa1 = Math.sin(a1);
          PB.tri([0, 0.35, 0], [ca1 * 7.55, 0.35, sa1 * 7.55], [ca0 * 7.55, 0.35, sa0 * 7.55], shadec(rimCol, 0.92));
          PB.quad([ca0 * 7.7, 0.36, sa0 * 7.7], [ca1 * 7.7, 0.36, sa1 * 7.7], [ca1 * 7.95, 0.0, sa1 * 7.95], [ca0 * 7.95, 0.0, sa0 * 7.95], shadec(rimCol, 0.65));
          PB.quad([ca0 * 7.5, 0.37, sa0 * 7.5], [ca1 * 7.5, 0.37, sa1 * 7.5], [ca1 * 7.7, 0.37, sa1 * 7.7], [ca0 * 7.7, 0.37, sa0 * 7.7], trimCol);
        }
        var baseMesh = PB.mesh('l'); baseMesh.receiveShadow = true; baseMesh.userData.floorLayer = 7; g.add(baseMesh);
        var floorTex = arenaFloorTex(biome, sanctum, pal);
        var floorMat = v9Deck(floorTex);
        if (TODS[S.tod]) { var ftc = TODS[S.tod].tint; floorMat.color.setRGB(ftc[0], ftc[1], ftc[2]); }
        S.tintMats.push(floorMat);
        var floorQuad = new THREE.Mesh(UNIT_QUAD, floorMat);
        floorQuad.rotation.x = -PI / 2; floorQuad.scale.set(15.1, 15.1, 1); floorQuad.position.set(0, 0.372, 0);
        floorQuad.userData.arenaDisc = true; floorQuad.userData.floorLayer = 6.5; floorQuad.receiveShadow = true; g.add(floorQuad);
        if (sanctum) {
          /* Đấu Trường Bí Cảnh Thần Thú Huyền Ảo: vòng cổ ngữ + 6 trụ linh khí + bầu trời đêm đầy sao */
          var runeMat = new THREE.MeshBasicMaterial({ map: sanctumRuneGlowTex(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
          var runeQuad = new THREE.Mesh(UNIT_QUAD, runeMat);
          runeQuad.rotation.x = -PI / 2; runeQuad.scale.set(14.8, 14.8, 1); runeQuad.position.set(0, 0.382, 0);
          runeQuad.userData.arenaDisc = true; runeQuad.userData.floorLayer = 6.35; g.add(runeQuad); BS.runeGlow = runeQuad;
          for (i = 0; i < 6; i++) {
            var pa = (i + 0.5) / 6 * TAU, px = Math.cos(pa) * 8.9, pz = Math.sin(pa) * 8.9;
            B.push().at(px, 0, pz).ry(-pa).cyl(0.68, 0.58, 0.45, 6, 0x2f3659, 0x454f80).at(0, 0.45, 0).cyl(0.48, 0.42, 4.4, 6, 0x384166, 0x566494).at(0, 4.4, 0).cyl(0.55, 0.55, 0.25, 6, 0xd4a836, 0xffe47a).pop();
            BL.push().at(px, 2.5, pz).box(0.24, 2.4, 0.24, 0x5ae8ff, 0xffe27a).pop();
            BL.push().at(px, 5.45, pz).cone(0.32, 0.75, 5, 0x70f2ff, 0xffe47a).pop();
            var sbm = beam(i % 2 ? 0x62e8ff : 0xffd24a, 0.34, 20, 0.26);
            sbm.position.set(px, 5.2, pz); g.add(sbm); BS.beams.push(sbm);
            BS.lanterns.push([px, 5.45, pz]);
          }
          // Vòm sao đêm huyền ảo
          var sn = 260, sGeo = new THREE.BufferGeometry(), sPos = new Float32Array(sn * 3), sCol = new Float32Array(sn * 3);
          for (i = 0; i < sn; i++) {
            var sa = r() * TAU, sd = 12 + r() * 34;
            sPos[i * 3] = Math.cos(sa) * sd; sPos[i * 3 + 1] = 10 + r() * 18; sPos[i * 3 + 2] = Math.sin(sa) * sd - 6;
            var sc2 = i % 3 === 0 ? [1, 0.9, 0.55] : (i % 3 === 1 ? [0.6, 0.92, 1] : [1, 1, 1]);
            sCol[i * 3] = sc2[0]; sCol[i * 3 + 1] = sc2[1]; sCol[i * 3 + 2] = sc2[2];
          }
          sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
          BS.sanctumStars = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.38, map: starTex(), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
          BS.sanctumStars.frustumCulled = false; g.add(BS.sanctumStars);
        }
        bdBackdrop(g, BS, B, BL, pal, biome, r, BS.wild && !sanctum);
        if (!BS.wild && !sanctum) { var tl = makeLabel('🏆 ' + (pl.arenaName || ('Đấu Trường Giải ' + prov.name)) + (tier ? ' • Hạng ' + tier : ''), { height: 0.65, size: 28, border: '#ffd23a' }); tl.position.set(0, 4.35, -8); g.add(tl); S.billboards.push(tl); }
        else if (sanctum && !apexBoss) { var tls = makeLabel('✨ BÍ CẢNH THẦN THÚ • ' + (prov.name || 'LINH ĐỊA'), { height: 0.62, size: 28, color: '#fff2a8', border: '#66f2ff', bg: 'rgba(18,22,52,0.85)' }); tls.position.set(0, 4.3, -8.2); g.add(tls); S.billboards.push(tls); }
      }
      var abm = B.mesh('l'); abm.castShadow = true; abm.receiveShadow = true; g.add(abm); g.add(BL.mesh('basic'));
      var lp = BS.lanterns.concat(BS.lamps.map(function (a) { return [a[0], a[1], a[2]]; }));
      if (lp.length) { var lg = new THREE.BufferGeometry(), la = new Float32Array(lp.length * 3), lc = new Float32Array(lp.length * 3); lp.forEach(function (p, i) { la[i * 3] = p[0]; la[i * 3 + 1] = p[1]; la[i * 3 + 2] = p[2]; lc[i * 3] = 1; lc[i * 3 + 1] = 0.75; lc[i * 3 + 2] = 0.4; }); lg.setAttribute('position', new THREE.BufferAttribute(la, 3)); lg.setAttribute('color', new THREE.BufferAttribute(lc, 3)); var gp = new THREE.Points(lg, new THREE.PointsMaterial({ size: stadium ? .45 : 3.8, map: glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: tod >= 2 ? 0.82 : 0.23, fog: false })); gp.frustumCulled = false; g.add(gp); }
      BS.fxA = new ParticlePool(900, 0.3, true, glowTex()); BS.fxL = new ParticlePool(160, 1.0, true, glowTex()); BS.fxS = new ParticlePool(300, 0.17, false, discTex()); BS.fxS.drag = 0.9;
      g.add(BS.fxA.points, BS.fxL.points, BS.fxS.points);
      /* Pokémon hai bên (tọa độ chuẩn chéo thông thoáng, phe ta quay lưng back:true) */
      var py = stadium ? 0.0 : 0.36;
      var pData = typeof pl.player === 'object' && pl.player ? pl.player : { speciesId: pl.playerSpeciesId || pl.player }, eData = typeof pl.enemy === 'object' && pl.enemy ? pl.enemy : { speciesId: pl.enemySpeciesId || pl.enemy };
      var pId = pData.speciesId || pData.id || 25, eId = eData.speciesId || eData.id || 16;
      // Chừa khoảng trống giữa hai thân, kể cả các loài sải cánh rộng.
      BS.sides.player = { name: 'player', home: new THREE.Vector3(-4, py, 1.15), off: new THREE.Vector3(), id: 0, scale: stadium ? 1.48 : 1.39, shiny: !!pData.isShiny, g: null };
      BS.sides.enemy = { name: 'enemy', home: new THREE.Vector3(4, py, -.65), off: new THREE.Vector3(), id: 0, scale: 1.81, shiny: !!eData.isShiny, g: null };
      this.setSpecies('player', pId, !!pData.isShiny, true); this.setSpecies('enemy', eId, !!eData.isShiny, true);
      [BS.sides.player, BS.sides.enemy].forEach(function (sd) {
        var padc = glowQuad(sd.name === 'player' ? 0x7ff0ff : (sanctum ? 0xffd24a : 0xff9a7a), 4.0, 0.13, true); padc.position.set(sd.home.x, sd.home.y + 0.06, sd.home.z); g.add(padc);
        if (!stadium) { padc.userData.arenaDisc = true; padc.userData.floorLayer = 6; }
        // Hai vòng định vị bằng men màu, chừa khoảng hở ở bốn hướng.
        var crest = new Builder(), enamel = sd.name === 'player' ? 0x2ccfc8 : 0xf07c52;
        for(var arc=0;arc<48;arc++){
          var theta=arc*TAU/48;
          crest.push().ry(theta).at(0,0,1.52);
          if(arc%12) crest.flat(.202,.095,enamel);
          else crest.ry(PI/4).flat(.22,.22,0xffedab);
          crest.pop();
        }
        var marker=crest.mesh('basic');
        if (!stadium) marker.userData.floorLayer = 5.7;
        marker.position.set(sd.home.x,sd.home.y+.04,sd.home.z);
        g.add(marker);
      });
      /* Quả Cầu Khiên Lục Giác Linh Khí cho Boss Thần Thú 2 Pha */
      if (apexBoss && pl.bossShieldActive !== false) {
        var eMon = BS.sides.enemy.g, shieldR = Math.max(1.85, (eMon ? eMon.userData.size : 2.2) * 0.78);
        var sg = new THREE.Group();
        sg.position.set(BS.sides.enemy.home.x, BS.sides.enemy.home.y + shieldR * 0.85, BS.sides.enemy.home.z);
        var shGeo = new THREE.IcosahedronGeometry(shieldR, 4);
        var shOuter = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ color: 0xffcf42, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        var shWire = new THREE.Mesh(shGeo, shieldMat10());
        sg.add(shOuter, shWire); g.add(sg);
        BS.bossShield = { grp: sg, outer: shOuter, wire: shWire, r: shieldR, active: true };
      }
      BS.intro = 0.0; BS.tintLights = tod >= 2;
      this.camUpdate(0);
      var anyIntro = pl.intro !== false;
      if(S.renderer.type==='webgl'&&S.quality!=='eco'){
        BS.key9=new THREE.PointLight(0xffffff,0,8,2);g.add(BS.key9);
        if(fx10()){const hot=VFX10.warm(new THREE.Vector3(0,.5,0),S.renderer.outputEncoding===THREE.sRGBEncoding);g.add(hot.mesh);BS.vfx3d.push(hot);}
        if(anyIntro)for(const sd of Object.values(BS.sides)){
          launch9(sd);cry(sd.id);sd.g.userData.sx=sd.g.userData.sy=.001;tween(.47).then(()=>{if(S.bs===BS&&sd.g){sd.g.userData.sx=sd.g.userData.sy=1;act10(sd,'entry')}});
        }
        if(anyIntro&&!MOTION10.reduced()){BS.sweep=1;tween(1.5,k=>{BS.sweep=1-easeOut(k)*(2-easeOut(k))})}
      }else if(anyIntro)this.playIntro();
      if (global.PKVN_AUDIO && S.audio && pl.music !== false) {
        try {
          var trk = (apexBoss || sanctum) ? 'battle_apex' : (pl.isSyndicate ? 'battle_syndicate' : (world ? 'battle_world' : (BS.wild ? 'battle_wild' : 'battle_local')));
          global.PKVN_AUDIO.playMusic(trk);
        } catch (e) {}
      }
      emitCb('onReady', S.renderer.type);
    },
    setSpecies: function (side, id, shiny, immediate) {
      var BS = S.bs; if (!BS) return; var sd = BS.sides[side]; id = id | 0 || 25;
      BS.fitW = 0;
      unmount9(sd); if (sd.g) { S.group.remove(sd.g); disposeObj(sd.g); S.billboards = S.billboards.filter(function (b) { return b !== sd.g.userData.spr; }); }
      var m = makeMon(id, { scale: Math.min(sd.scale, (side==='enemy'?4.2:3.9)/monSize(speciesOf(id))), shiny: !!shiny, back: side === 'player' }); m.position.copy(sd.home); S.group.add(m); sd.g = m; sd.id = id; sd.shiny = !!shiny; sd.gone = false;live9(sd);
      if (!immediate) act10(sd, 'entry');
      return m;
    },
    playIntro: function () {
      var BS = S.bs, p = BS.sides.player, e = BS.sides.enemy;
      p.off.x = -8; e.off.x = 9; p.g.userData.sx = 1; p.g.userData.sy = 1;
      tween(0.9, function (k) { var s = easeOut(k); p.off.x = -8 * (1 - s); e.off.x = 9 * (1 - s); p.off.y = Math.sin(k * PI) * 0.8; });
      cry(e.id); setTimeout(function () { cry(p.id); }, 450);
    },
    update: function (t, dt) {
      var BS = S.bs; if (!BS) return; BS.t = t; var i; dt *= BS.rate || 1;
      for (i = BS.tw.length - 1; i >= 0; i--) { var w = BS.tw[i]; w.t += dt; var k = Math.min(1, w.t / w.dur); try { w.fn(k, dt, w.t); } catch (e) { if (global.console) console.error(e); } if (k >= 1) { BS.tw.splice(i, 1); w.res(); } }
      var P = BS.sides.player, E = BS.sides.enemy;
      [P, E].forEach(function (sd) {
        if (!sd.g) return; sd.g.position.set(sd.home.x + sd.off.x, sd.home.y + sd.off.y * 0 + (sd.off.z2 || 0), sd.home.z + sd.off.z); tickMon(sd.g, t, dt, Math.max(0, sd.off.y));
        sd.g.visible = !sd.gone;animate9(sd,t,dt);
      });
      for (i = 0; i < BS.flags.length; i++) BS.flags[i].userData.update(t);
      if (BS.runeGlow) { BS.runeGlow.rotation.z = t * 0.16; BS.runeGlow.material.opacity = 0.65 + 0.25 * Math.sin(t * 2.2); }
      if (BS.bossShield && BS.bossShield.active) {
        BS.bossShield.grp.rotation.y = t * 0.55;
        BS.bossShield.grp.rotation.x = Math.sin(t * 0.7) * 0.15;
        BS.bossShield.outer.material.opacity = 0.04 + 0.018 * Math.sin(t * 3.1);
        BS.bossShield.wire.material.uniforms.opacity.value = 0.13 + 0.03 * Math.sin(t * 2.4); BS.bossShield.wire.material.uniforms.time.value = t;
      }
      /* Cập nhật các 3D Mesh VFX tạm thời */
      for (i = BS.vfx3d.length - 1; i >= 0; i--) {
        var v = BS.vfx3d[i]; v.age += dt;
        var vk = Math.min(1, v.age / v.dur);
        if (v.update) v.update(vk, dt, t);
        if (vk >= 1) {
          S.group.remove(v.mesh);
          if (v.release) v.release(); else disposeObj(v.mesh);
          BS.vfx3d.splice(i, 1);
        }
      }
      BS.fxA.update(dt); BS.fxL.update(dt); BS.fxS.update(dt);
      if (BS.crowd) {
        var ca = BS.crowd.geometry.attributes.color, A = ca.array, N = BS.crowdN, off = (Math.floor(t * 20) * 97) % N;
        for (i = 0; i < N; i++) { var tw2 = 0.55 + 0.45 * Math.sin(t * (2 + (i % 7) * 0.6) + i * 1.7); A[i * 3] = BS.crowdBase[i * 3] * tw2; A[i * 3 + 1] = BS.crowdBase[i * 3 + 1] * tw2; A[i * 3 + 2] = BS.crowdBase[i * 3 + 2] * tw2; }
        ca.needsUpdate = true;
        BS.beams.forEach(function (b, k) { b.material.opacity = (BS.sanctum ? 0.22 : 0.03) + 0.04 * Math.sin(t * 1.5 + k); });
      } else if (BS.beams.length) {
        BS.beams.forEach(function (b, k) { b.material.opacity = 0.2 + 0.08 * Math.sin(t * 1.8 + k); });
      }
      if (BS.celebrate > 0) {
        BS.celebrate -= dt; BS.fwT = (BS.fwT || 0) - dt;
        if (BS.fwT <= 0) { BS.fwT = 0.28 + Math.random() * 0.25; this.rocket(); }
        for (i = 0; i < 2; i++) { var cc = [0xff3b30, 0xffd60a, 0x34c759, 0x32ade6, 0xaf52de, 0xffffff][(Math.random() * 6) | 0]; BS.fxS.emit((Math.random() - 0.5) * 24, 12 + Math.random() * 2, -4 + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 1.5, -1.5 - Math.random(), (Math.random() - 0.5) * 1.5, 4, cc, 0.4); }
      }
      for (i = BS.rockets.length - 1; i >= 0; i--) {
        var ro = BS.rockets[i]; ro.vy -= 4 * dt; ro.y += ro.vy * dt; ro.x += ro.vx * dt;
        BS.fxA.emit(ro.x, ro.y, ro.z, (Math.random() - 0.5) * 0.4, -1, (Math.random() - 0.5) * 0.4, 0.5, 0xffe9a0, 0);
        if (ro.vy < 1.5 || ro.y > ro.top) {
          BS.rockets.splice(i, 1); var cols = [[ro.c1, ro.c2]][0], n = 70, sph = Math.random() < 0.5;
          for (var q = 0; q < n; q++) { var th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), sp = 3.5 + Math.random() * 3.5; (q % 4 === 0 ? BS.fxL : BS.fxA).emit(ro.x, ro.y, ro.z, Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp * (sph ? 1 : 0.7), Math.sin(ph) * Math.sin(th) * sp, 1.4 + Math.random() * 0.8, q % 3 ? ro.c1 : ro.c2, 2.4); }
          BS.fxL.emit(ro.x, ro.y, ro.z, 0, 0, 0, 0.35, 0xffffff, 0);
          if (BS.celebrate > 0 || true) sfx('hit');
        }
      }
      this.camUpdate(dt);
      if (BS.trophy) { BS.trophy.rotation.y = t * 1.4; }
    },
    camUpdate: function (dt) {
      var BS = S.bs, cam = S.camera, t = BS.t, st = BS.stadium, sway = Math.sin(t * 0.35) * 0.37;
      var cx = (st ? -8.1 : -7.9) + sway, cy = st ? 4.25 : 4.45, cz = (st ? 10.9 : 10.85)+sway*.63;
      var lx = -.38, ly = st ? 1.55 : 1.32, lz = st ? -.25 : -.14;
      BS.shake = Math.max(0, BS.shake - dt * 1.8); var sh = BS.shake;
      var camPos = new THREE.Vector3(cx, cy, cz);
      var lookTgt = new THREE.Vector3(lx, ly, lz);
      if(!st && S.scene.fog){
        var offset=Math.max(0,Math.min(3.6,1.42/cam.aspect)-1.08)*15.65;
        var deep=fx10();S.scene.fog.near=(BS.sanctum||deep?31:21)+offset;S.scene.fog.far=(BS.sanctum||deep?90:54)+offset;
      }
      if (BS.camFocus && BS.camFocus.weight > 0.001) {
        // Giới hạn cú lia để cả hai phía ở trong vùng trống phía trên bảng lệnh.
        var actionMix = BS.camFocus.weight * (MOTION10.reduced()?0:cam.aspect<.8?.09:.2);
        camPos.lerp(BS.camFocus.pos, actionMix);
        lookTgt.lerp(BS.camFocus.look, actionMix);
      }
      var framing = Math.max(1.08, Math.min(3.6, 1.42 / cam.aspect));
      lookTgt.y -= st ? 0.88 : 0.12;
      if (!st) framing *= 1.16;
      camPos.sub(lookTgt).multiplyScalar(framing).add(lookTgt);
      var cm = BS.camMix || 0;
      if (cm > 0.001) {
        camPos.lerp(new THREE.Vector3(-5.5 + sway, 3.6, 18.5), cm);
        lookTgt.lerp(new THREE.Vector3(0.3, 5.0, -6.0), cm);
      }
      camPos.x += (Math.random() - 0.5) * sh;
      camPos.y += (Math.random() - 0.5) * sh * 0.8;
      camPos.z += (Math.random() - 0.5) * sh;
      cam.position.copy(camPos);
      cam.lookAt(lookTgt);
      if (dt && cm < .01 && (!BS.camFocus || BS.camFocus.weight < .01)) fitBattleView(BS, cam);
      if (BS.sweep > .001) { // Lướt vào sân từ thấp và lệch trái, giữ nguyên bố cục đích.
        cam.position.add(new THREE.Vector3(-4.6, -1.5, -3.4).multiplyScalar(BS.sweep)); cam.lookAt(lookTgt);
      }
      if (BS.punch > .001) {
        var pw = BS.punch * (cam.aspect < .8 ? .1 : .19);
        cam.position.lerp(BS.punchAt, pw); lookTgt.lerp(BS.punchAt, pw * .62); cam.lookAt(lookTgt);
      }
      S.camYaw = Math.atan2(camPos.x - lookTgt.x, camPos.z - lookTgt.z);
    },
    focusCam: function (posVec, lookVec, dur, toW) {
      var BS = S.bs; if (!BS || !BS.camFocus) return Promise.resolve();
      var cf = BS.camFocus, startW = cf.weight, startPos = cf.pos.clone(), startLook = cf.look.clone();
      if (startW < 0.02) { startPos.copy(S.camera.position); startLook.set(0.15, BS.stadium ? 1.55 : 1.35, BS.stadium ? -0.15 : 0.35); }
      return tween(dur || 0.25, function (k) {
        var e = easeInOut(k);
        cf.weight = lerp(startW, toW === undefined ? 1 : toW, e);
        cf.pos.lerpVectors(startPos, posVec, e);
        cf.look.lerpVectors(startLook, lookVec, e);
      });
    },
    resetCam: function (dur) {
      var BS = S.bs; if (!BS || !BS.camFocus) return Promise.resolve();
      var cf = BS.camFocus, w0 = cf.weight;
      if (w0 < 0.001) return Promise.resolve();
      return tween(dur || 0.32, function (k) { cf.weight = w0 * (1 - easeInOut(k)); });
    },
    spawnShockRing: function (pos, color, maxR, dur) {
      var BS = S.bs; if (!BS) return;
      var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      var mesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 28), mat);
      mesh.rotation.x = -PI / 2; mesh.position.set(pos.x, (BS.stadium ? 0 : 0.36) + 0.09, pos.z);
      mesh.userData.zBias = -0.6; S.group.add(mesh);
      BS.vfx3d.push({ mesh: mesh, age: 0, dur: dur || 0.45, update: function (k) { var sc = lerp(0.4, maxR || 4.2, easeOut(k)); mesh.scale.set(sc, sc, 1); mat.opacity = 0.9 * (1 - k); } });
    },
    spawnSlashArc: function (pos, color, tilt) {
      var BS = S.bs; if (!BS) return;
      var mat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      var mesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.55, 18, 1, 0, PI * 1.15), mat);
      mesh.position.set(pos.x, pos.y + 0.2, pos.z + 0.15);
      mesh.rotation.set(0.25, 0.35, tilt || 0.5);
      mesh.userData.zBias = -1.2; S.group.add(mesh);
      BS.vfx3d.push({ mesh: mesh, age: 0, dur: 0.32, update: function (k) { mesh.rotation.z = (tilt || 0.5) - k * 2.6; var sc = 0.9 + k * 0.85; mesh.scale.set(sc, sc, 1); mat.opacity = 0.95 * (1 - k * k); } });
    },
    spawnEnergyPillar: function (pos, color, rad, hgt, dur) {
      var BS = S.bs; if (!BS) return;
      var grp = new THREE.Group();
      var m1 = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      var c1 = new THREE.CylinderGeometry((rad || 0.6) * 0.55, (rad || 0.6) * 1.25, hgt || 5.8, 14, 1, true); c1.translate(0, (hgt || 5.8) / 2, 0);
      var m2 = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      var c2 = new THREE.CylinderGeometry((rad || 0.6) * 0.2, (rad || 0.6) * 0.45, hgt || 5.8, 10, 1, true); c2.translate(0, (hgt || 5.8) / 2, 0);
      grp.add(new THREE.Mesh(c1, m1), new THREE.Mesh(c2, m2));
      grp.position.set(pos.x, BS.stadium ? 0 : 0.36, pos.z); grp.userData.zBias = -0.8; S.group.add(grp);
      BS.vfx3d.push({ mesh: grp, age: 0, dur: dur || 0.65, update: function (k) { grp.rotation.y += 0.22; var sc = Math.sin(Math.min(1, k * 1.5) * PI * 0.5) * (1 + k * 0.35); grp.scale.set(sc, 0.7 + k * 0.6, sc); m1.opacity = 0.19 * (1 - k); m2.opacity = 0.24 * (1 - k); } });
    },
    rocket: function () {
      var BS = S.bs, cols = [0xff3b30, 0xffd60a, 0x34c759, 0x32ade6, 0xaf52de, 0xff9ad8, 0xffffff];
      BS.rockets.push({ x: (Math.random() - 0.5) * 18, y: 0.5, z: -6 - Math.random() * 6, vy: 13 + Math.random() * 3, vx: (Math.random() - 0.5) * 1.5, top: 11 + Math.random() * 4, c1: cols[(Math.random() * 7) | 0], c2: cols[(Math.random() * 7) | 0] });
    },
    exit: function () { var BS = S.bs; if(BS)Object.values(BS.sides).forEach(unmount9);if (BS) BS.tw.forEach(function (w) { w.res(); }); S.bs = null; if (S.flash) S.flash.style.opacity = 0; },
    /* ---------------- diễn hoạt sự kiện chiến đấu ---------------- */
    emitBurst: function (p, colors, n, spd, life, kind, grav) {
      var BS = S.bs, pool = kind === 'solid' ? BS.fxS : (kind === 'large' ? BS.fxL : BS.fxA);
      for (var i = 0; i < n; i++) { var th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), sp = spd * (0.4 + Math.random() * 0.8); pool.emit(p.x, p.y, p.z, Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp * 0.9, Math.sin(ph) * Math.sin(th) * sp, life * (0.6 + Math.random() * 0.7), colors[i % colors.length], grav || 0); }
    },
    impact: function (spec, p, eff, mtype, isPhys) {
      var BS = S.bs, c = spec.c, i, n = eff >= 2 ? 1.6 : 1, th, sp;
      if (fx10()) {
        if (eff > 0) this.emitBurst(p, [c[1], c[0], 0xffffff], eff >= 2 ? 26 : 13, eff >= 2 ? 5 : 3.4, .46, 'add');
        for (i = 0; i < 12; i++) { th = i / 12 * TAU; BS.fxS.emit(p.x + Math.cos(th) * .5, (BS.stadium ? 0 : .37) + .1, p.z + Math.sin(th) * .5, Math.cos(th) * 2.1, .5 + Math.random(), Math.sin(th) * 2.1, .55, 0xd9cdb4, 1); }
        return;
      }
      // Mảnh năng lượng có hình dạng, màu và quỹ đạo theo hệ chiêu.
      if(eff>0){
        var shards=new Builder(), sharp=/^(ice|rock|steel|ground|electric)$/.test(mtype);
        var spin=/^(psychic|ghost|fairy|flying|water|dark)$/.test(mtype);
        var count=eff>=2?16:10;
        for(var ray=0;ray<count;ray++){
          var ink=c[ray%c.length], h=(sharp?1.32:.93)*(.72+.15*(ray%4));
          shards.push().ry(ray*TAU/count).at(0,0,.35).rx(.75+.29*(ray%5))
            .at(0,.36,0).cyl(.035,.11,h*.38,4,0xfffbde,ink)
            .at(0,h*.38,0).cone(.11,h*.62,4,ink,c[0]).pop();
        }
        var fan=new THREE.Mesh(shards.geometry(), new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
        fan.material.transparent=true; fan.material.depthWrite=false;
        fan.position.copy(p); S.group.add(fan);
        BS.vfx3d.push({mesh:fan,age:0,dur:spin ? .61:.44,update:function(k){
          fan.rotation.y=(spin?3.4:.42)*easeOut(k);
          fan.scale.setScalar((eff>=2?1.55:1.1)*(.18+easeOut(k)));
          fan.position.y=p.y+(spin?1.4*k:.44*Math.sin(k*PI));
          fan.material.opacity=Math.min(1,(1-k)*1.8);
        }});
      }
      this.spawnShockRing(p, c[1] || c[0], eff >= 2 ? 4.8 : 3.4, 0.45);
      if (isPhys || spec.path === 'slash') {
        this.spawnSlashArc(p, c[0], 0.65);
        if (eff >= 2) this.spawnSlashArc(p, c[2] || 0xffffff, -0.65);
      }
      if (spec.impact === 'pillar' || mtype === 'fire' || mtype === 'water' || mtype === 'dragon' || mtype === 'electric') {
        this.spawnEnergyPillar(p, c[0], eff >= 2 ? 0.85 : 0.6, 5.4, 0.58);
      }
      switch (spec.impact) {
        case 'pillar': for (i = 0; i < 46 * n; i++) { th = Math.random() * TAU; var rr = Math.random() * 0.7; BS.fxA.emit(p.x + Math.cos(th) * rr, p.y - 0.8 + Math.random() * 0.5, p.z + Math.sin(th) * rr, (Math.random() - 0.5) * 0.6, 3 + Math.random() * 4, (Math.random() - 0.5) * 0.6, 0.9 + Math.random() * 0.6, c[i % 3], -1.2); } BS.fxL.emit(p.x, p.y, p.z, 0, 0.5, 0, 0.5, c[0], 0); break;
        case 'splash': for (i = 0; i < 40 * n; i++) { th = Math.random() * TAU; sp = 1.5 + Math.random() * 2.4; BS.fxA.emit(p.x, p.y - 0.6, p.z, Math.cos(th) * sp, 2 + Math.random() * 3, Math.sin(th) * sp, 0.9, c[i % 3], 8); } for (i = 0; i < 24; i++) { th = i / 24 * TAU; BS.fxA.emit(p.x + Math.cos(th) * 0.4, p.y - 0.85, p.z + Math.sin(th) * 0.4, Math.cos(th) * 3.2, 0.1, Math.sin(th) * 3.2, 0.6, c[1], 0); } break;
        case 'shards': for (i = 0; i < 34 * n; i++) { th = Math.random() * TAU; sp = 2 + Math.random() * 3.5; BS.fxS.emit(p.x, p.y, p.z, Math.cos(th) * sp, 1 + Math.random() * 4, Math.sin(th) * sp, 1.1, c[i % 3], 7); } this.emitBurst(p, c, 18, 3, 0.5, 'add'); break;
        case 'dust': for (i = 0; i < 40 * n; i++) { th = Math.random() * TAU; sp = 1.5 + Math.random() * 2.5; BS.fxS.emit(p.x + Math.cos(th) * 0.3, p.y - 0.9, p.z + Math.sin(th) * 0.3, Math.cos(th) * sp, 0.5 + Math.random() * 2.2, Math.sin(th) * sp, 1.0, c[i % 3], 2); } break;
        case 'rings': for (var rr2 = 0; rr2 < 3; rr2++) for (i = 0; i < 26; i++) { th = i / 26 * TAU; BS.fxA.emit(p.x, p.y - 0.2 + rr2 * 0.25, p.z, Math.cos(th) * (2.2 + rr2), 0, Math.sin(th) * (2.2 + rr2), 0.7, c[rr2], 0); } break;
        case 'stars': for (i = 0; i < 38 * n; i++) { th = Math.random() * TAU; sp = 1 + Math.random() * 3; BS.fxL.emit(p.x, p.y, p.z, Math.cos(th) * sp, 1 + Math.random() * 3, Math.sin(th) * sp, 0.9, c[i % 3], -1); } break;
        case 'bubbles': for (i = 0; i < 22 * n; i++) { th = Math.random() * TAU; BS.fxS.emit(p.x + Math.cos(th) * 0.5, p.y - 0.8, p.z + Math.sin(th) * 0.5, (Math.random() - 0.5) * 0.6, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 0.6, 1.3, c[i % 3], -0.5); } this.emitBurst(p, c, 14, 2, 0.6, 'add'); break;
        default: this.emitBurst(p, c, 44 * n, 4.5, 0.7, 'add'); this.emitBurst(p, [0xffffff], 8, 2, 0.35, 'large');
      }
    },
    attack: async function (sideName, type, eff, crit, cat) {
      var BS = S.bs; if (!BS) return; var self = this, A = BS.sides[sideName], D = BS.sides[sideName === 'player' ? 'enemy' : 'player'], spec = TYPE_FX[type] || TYPE_FX.normal;
      if (!A.g || !D.g) return;
      var hot = BS.burst9 || crit || eff >= 2, power = (eff === 0 ? .7 : eff < 1 ? .82 : eff >= 2 ? 1.28 : 1) * (BS.burst9 ? 1.18 : 1), rich = fx10();
      var from = A.home.clone(); from.y += .55 + (A.g.userData.size || 1) * .36; var to = D.home.clone(); to.y += .55 + (D.g.userData.size || 1) * .36;
      var rush = cat ? cat === 'physical' : (spec.path === 'rush' || (PHYS[type] === 1 && spec.path !== 'slash')), dir = new THREE.Vector3().subVectors(to, from), hue = spec.c[0];
      moveSfx(type, eff);
      aura10(A, BS.burst9 ? 0xffc23c : hue); aura10(D, hue);
      if (!rich) for (var q = 0; q < 12; q++) { var an = TAU * q / 12; BS.fxA.emit(from.x + Math.sin(an) * 1.5, from.y + Math.cos(an) * 1.4, from.z, -Math.sin(an) * 7, -Math.cos(an) * 7, 0, .22, q % 3 ? hue : 0xfff8dd, 0); }
      if (BS.burst9 || crit) this.spawnShockRing(A.home, BS.burst9 ? 0xffb52e : 0xffdb68, BS.burst9 ? 3.4 : 2.3, .4);
      var atkCam = new THREE.Vector3(A.home.x * .65 - 3.6, 3.1, A.home.z + 5.8), tgtCam = new THREE.Vector3(D.home.x - 4.4, 2.8, D.home.z + 6.2);
      if (hot) this.zoomCam(.26 + (rush ? .2 : .55), .62, to);
      if (rush) {
        castFx(type, from, to, 1, power);
        self.focusCam(atkCam, from, .18, hot ? .7 : .45);
        act10(A, 'windup'); await tween(.2);
        var reach = Math.max(.4, 1 - 1.75 / Math.max(2, Math.hypot(dir.x, dir.z))), lx = dir.x * reach, lz = dir.z * reach;
        act10(A, 'lunge'); self.focusCam(tgtCam, to, .24, hot ? .85 : .55);
        await tween(.24, function (k) { var e = k * k * (3 - 2 * k); A.off.x = lx * e; A.off.z = lz * e; A.off.y = Math.sin(k * PI) * .34; });
        self.impact(spec, to, eff, type, true); this.hitReact(D, eff, crit);
        self.resetCam(.4); act10(A, 'recover');
        await tween(.3, function (k) { var e = 1 - easeInOut(k); A.off.x = lx * e; A.off.z = lz * e; A.off.y = Math.sin(k * PI) * .2; });
      } else {
        act10(A, 'cast', power); self.focusCam(atkCam, from, .24, hot ? .7 : .45);
        await tween(.27); castFx(type, from, to, 1.2, power); self.focusCam(tgtCam, to, .5, hot ? .85 : .55);
        if (rich) await tween(1.2 * VFX10.HIT); else await self.travel(spec, from, to, eff, .53);
        self.impact(spec, to, eff, type, false); this.hitReact(D, eff, crit);
        await self.resetCam(.42);
      }
      if (S.bs === BS) A.off.set(0, 0, 0);
    },
    // Kéo khung hình lại gần mục tiêu rồi trả về mượt; hệ thống giảm chuyển động thì bỏ qua.
    zoomCam: function (rise, amount, at) {
      var BS = S.bs; if (!BS || MOTION10.reduced()) return;
      BS.punchAt = at.clone();
      return tween(rise + .62, function (k) { var t = k * (rise + .62); BS.punch = amount * (t < rise ? easeInOut(t / rise) : 1 - easeInOut((t - rise) / .62)); if (k >= 1) BS.punch = 0; });
    },
    hitReact: function (D, eff, crit) {
      var BS = S.bs; if (!BS || !D.g) return; if (eff === 0) { act10(D, 'brace', .6); this.floatText('Miễn nhiễm', D, '#cfd8e0'); return; }
      var strong = crit || eff >= 2, burst = BS.burst9; BS.burst9 = false;
      BS.hold9 = performance.now() + (burst && strong ? 85 : strong || burst ? 70 : 50) / (BS.rate || 1);
      act10(D, 'hurt', eff < 1 ? .55 : strong ? 1.35 : 1);
      if (!MOTION10.reduced()) BS.shake = Math.max(BS.shake, crit ? .34 : eff >= 2 ? .27 : burst ? .3 : .1);
      if (eff >= 2) this.floatText(eff >= 4 ? 'Khắc hệ ×4!' : 'Khắc hệ ×2!', D, '#ffd84a');
      else if (eff < 1) this.floatText('Kháng hệ', D, '#a8c0d8');
      if (crit) this.floatText('Chí mạng!', D, '#ff8b66', eff === 1 ? 0 : -0.5);
    },
    travel: function (spec, from, to, eff, dur) {
      var BS = S.bs, self = this, c = spec.c, path = spec.path, last = 0, dir = new THREE.Vector3().subVectors(to, from), len = dir.length(), nrm = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      if (path === 'rush') return Promise.resolve();
      return tween(dur, function (k, dt, tt) {
        var p = new THREE.Vector3().lerpVectors(from, to, k), i, ph;
        if (path === 'stream') { for (i = 0; i < 7; i++) { var kk = Math.max(0, k - Math.random() * 0.12), q = new THREE.Vector3().lerpVectors(from, to, kk); BS.fxA.emit(q.x + (Math.random() - 0.5) * 0.4, q.y + (Math.random() - 0.5) * 0.4 + Math.sin(kk * PI) * 0.4, q.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.8, 0.5 + Math.random(), (Math.random() - 0.5) * 0.8, 0.45, c[(Math.random() * 3) | 0], 0); } BS.fxL.emit(p.x, p.y, p.z, 0, 0, 0, 0.18, c[1], 0); }
        else if (path === 'lob') { var hp = p.clone(); hp.y += Math.sin(k * PI) * 2.0; BS.fxL.emit(hp.x, hp.y, hp.z, 0, 0, 0, 0.12, c[1], 0); for (i = 0; i < 5; i++) BS.fxA.emit(hp.x + (Math.random() - 0.5) * 0.3, hp.y + (Math.random() - 0.5) * 0.3, hp.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5), -Math.random() * 1.5, (Math.random() - 0.5), 0.5, c[(Math.random() * 3) | 0], 4); }
        else if (path === 'bolt') { if (tt - last > 0.05) { last = tt; var pts = [from.clone()], seg = 9; for (i = 1; i < seg; i++) { var q2 = new THREE.Vector3().lerpVectors(from, to, i / seg); q2.x += (Math.random() - 0.5) * 1.1; q2.y += (Math.random() - 0.5) * 1.1; q2.z += (Math.random() - 0.5) * 1.1; pts.push(q2); } pts.push(to.clone()); for (var s2 = 0; s2 < pts.length - 1; s2++) { var n2 = Math.ceil(pts[s2].distanceTo(pts[s2 + 1]) * 9); for (var m = 0; m < n2; m++) { var q3 = new THREE.Vector3().lerpVectors(pts[s2], pts[s2 + 1], m / n2); BS.fxA.emit(q3.x, q3.y, q3.z, 0, 0, 0, 0.16, c[m % 3 === 0 ? 2 : 1], 0); if (m % 3 === 0) BS.fxL.emit(q3.x, q3.y, q3.z, 0, 0, 0, 0.1, c[0], 0); } } BS.fxL.emit(to.x, to.y, to.z, 0, 0, 0, 0.1, c[0], 0); BS.fxL.emit(from.x, from.y, from.z, 0, 0, 0, 0.1, c[0], 0); } }
        else if (path === 'helix') { for (i = 0; i < 12; i++) { var kk2 = Math.max(0, k - i * 0.02), q4 = new THREE.Vector3().lerpVectors(from, to, kk2), a4 = kk2 * 26 + i * 0.5, rr = 0.5 + 0.35 * Math.sin(kk2 * 9); q4.x += nrm.x * Math.cos(a4) * rr; q4.z += nrm.z * Math.cos(a4) * rr; q4.y += Math.sin(a4) * rr + Math.sin(kk2 * PI) * 0.8; BS.fxA.emit(q4.x, q4.y, q4.z, 0, 0, 0, 0.35, c[i % 3], 0); if (i === 0) BS.fxL.emit(q4.x, q4.y, q4.z, 0, 0, 0, 0.14, c[2], 0); } }
        else if (path === 'swirl') { for (i = 0; i < 6; i++) { var a5 = tt * 14 + i * 1.05, rr3 = (1 - k) * 1.1 + 0.2, q5 = p.clone(); q5.x += nrm.x * Math.cos(a5) * rr3; q5.z += nrm.z * Math.cos(a5) * rr3; q5.y += Math.sin(a5) * rr3; (i % 2 ? BS.fxS : BS.fxA).emit(q5.x, q5.y, q5.z, 0, 0.3, 0, 0.4, c[i % 3], 0); } }
        else if (path === 'rings') { if (tt - last > 0.09) { last = tt; var rad = 2.6 * (1 - k) + 0.4; for (i = 0; i < 24; i++) { var a6 = i / 24 * TAU; BS.fxA.emit(to.x + Math.cos(a6) * rad, to.y - 0.1 + Math.sin(a6) * rad * 0.0, to.z + Math.sin(a6) * rad, -Math.cos(a6) * 1.5, 0.5, -Math.sin(a6) * 1.5, 0.45, c[i % 3], 0); } } }
        else if (path === 'slash') { if (tt - last > 0.07) { last = tt; for (var sl = 0; sl < 2; sl++) { var sgn = sl ? 1 : -1; for (i = 0; i < 18; i++) { var s3 = i / 17 - 0.5, q6 = to.clone(); q6.x += s3 * 2.6 * sgn; q6.y += s3 * 2.6 * (sl ? -1 : 1) + 0.2; q6.z += 0.2; BS.fxA.emit(q6.x, q6.y, q6.z, 0, 0, 0, 0.25, c[i % 3], 0); } } } }
        else if (path === 'orbit') { for (i = 0; i < 6; i++) { var a7 = tt * 12 + i * 1.05, rr4 = (1 - k) * 2.1 + 0.15, q7 = to.clone(); q7.x += Math.cos(a7) * rr4; q7.z += Math.sin(a7) * rr4 * 0.6; q7.y += (Math.sin(a7 * 1.3) * 0.6); (spec.solid && i % 2 ? BS.fxS : BS.fxA).emit(q7.x, q7.y, q7.z, 0, 0, 0, 0.35, c[i % 3], 0); } BS.fxL.emit(to.x, to.y, to.z, 0, 0, 0, 0.12, c[1], 0); }
        else if (path === 'rain') { for (i = 0; i < 5; i++) BS.fxS.emit(to.x + (Math.random() - 0.5) * 3, to.y + 7 + Math.random() * 2, to.z + (Math.random() - 0.5) * 3, 0, -9, 0, 0.9, c[i % 3], 4); if (k > 0.55 && Math.random() < 0.3) BS.shake = Math.max(BS.shake, 0.12); }
        else if (path === 'ground') { for (i = 0; i < 6; i++) { var a8 = Math.random() * TAU, rr5 = Math.random() * 2.0; BS.fxS.emit(to.x + Math.cos(a8) * rr5, to.y - 0.9, to.z + Math.sin(a8) * rr5, 0, 3 + Math.random() * 3, 0, 0.8, c[i % 3], 8); } BS.shake = Math.max(BS.shake, 0.14); }
      });
    },
    floatText: function (text, sd, color, dy) {
      var BS = S.bs; if (!BS) return; var m = makeLabel(text, { height: 0.42, size: 32, color: color || '#fff' }); m.material = m.material.clone(); m.material.transparent = true;
      var base = new THREE.Vector3(sd.home.x, sd.home.y + 0.55 + (sd.g ? sd.g.userData.size * 0.91 : 1) + (dy || 0), sd.home.z); m.position.copy(base); S.group.add(m); S.billboards.push(m);
      tween(1.3, function (k) { m.position.y = base.y + k * 0.34; m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; if (k >= 1) { S.group.remove(m); S.billboards = S.billboards.filter(function (b) { return b !== m; }); m.material.dispose(); } });
    },
    throwBall: async function (shakes, success) {
      var BS = S.bs, E = BS.sides.enemy, P = BS.sides.player, self = this; shakes = shakes === undefined ? 3 : clamp(shakes | 0, 0, 3);
      var bb = new Builder(); bb.ball(0.32); var ball = bb.mesh('l'); var bg = new THREE.Group(); bg.add(ball); S.group.add(bg);
      var s0 = new THREE.Vector3(-5.8, 1.35, 6.2), e0 = E.home.clone().add(new THREE.Vector3(0, 1.0 + (E.g.userData.size || 1) * 0.35, 0)); sfx('pokeball_throw');
      var ballCam = new THREE.Vector3(E.home.x - 2.9, E.home.y + 1.55, E.home.z + 3.8), ballLook = new THREE.Vector3(E.home.x, E.home.y + 0.55, E.home.z);
      self.focusCam(ballCam, ballLook, 0.75, 0.88);
      await tween(0.85, function (k) { var p = new THREE.Vector3().lerpVectors(s0, e0, k); p.y += Math.sin(k * PI) * 3.4; bg.position.copy(p); bg.rotation.x = k * 14; bg.rotation.z = k * 4; self.emitBurst(p, [0xffffff, 0xffe27a], 1, 0.4, 0.3, 'add'); });
      self.emitBurst(e0, [0xffffff, 0xff5a4a], 30, 4, 0.5, 'large');
      await tween(0.4, function (k) { var s = 1 - easeInOut(k); E.g.userData.sx = Math.max(0.001, s); E.g.userData.sy = Math.max(0.001, s); E.off.y = 0.4 * k; if (k > 0.2) self.emitBurst(E.g.position.clone().add(new THREE.Vector3(0, 1, 0)), [0xff4a3a, 0xffffff], 1, 0.5, 0.3, 'add'); if (k >= 1) E.gone = true; });
      var gy = E.home.y + 0.32; var cur = bg.position.clone();
      await tween(0.55, function (k) { var by = Math.abs(Math.cos(k * PI * 2.2)) * (1 - k) * 1.2; bg.position.set(lerp(cur.x, E.home.x, easeOut(k)), lerp(cur.y, gy, easeOut(k)) + Math.max(0, by) * (k < 0.9 ? 1 : 0), lerp(cur.z, E.home.z, easeOut(k))); bg.rotation.x = lerp(bg.rotation.x, 0, k); });
      bg.position.set(E.home.x, gy, E.home.z);
      for (var s = 0; s < shakes; s++) {
        await tween(0.35, function (k) { bg.rotation.z = Math.sin(k * PI * 2) * 0.45 * (1 - 0.2 * k); });
        sfx('pokeball_shake', { pitch: 1 + s * .13, beat: s }); await tween(0.5 + s * .14, function (k) { BS.punch = 0; ball.scale.setScalar(1 + Math.sin(k * PI) * .05 * (s + 1)); });
      }
      if (success) {
        sfx('pokeball_click'); bg.rotation.z = 0; await tween(0.3, function () {});
        sfx('pokeball_catch'); var cp = bg.position.clone().add(new THREE.Vector3(0, 0.4, 0));
        self.spawnShockRing(bg.position, 0xffd84a, 3.6, 0.5);
        for (var i = 0; i < 60; i++) { var th = Math.random() * TAU, sp = 2 + Math.random() * 4; BS.fxL.emit(cp.x, cp.y, cp.z, Math.cos(th) * sp, 2 + Math.random() * 4, Math.sin(th) * sp, 1.1, [0xffd84a, 0xfff2a0, 0xffffff][i % 3], 4); }
        self.floatText('Thu phục thành công!', E, '#7dffa0'); await tween(0.9, function (k) { bg.rotation.y = k * 8; });
        await self.resetCam(0.4);
        E.caught = true; return;
      }
      sfx('pokeball_fail'); self.emitBurst(bg.position.clone().add(new THREE.Vector3(0, 0.4, 0)), [0xff4a3a, 0xffffff], 26, 4, 0.5, 'large'); S.group.remove(bg);
      E.gone = false; E.off.y = 0; await tween(0.35, function (k) { var s2 = easeOut(k); E.g.userData.sx = s2; E.g.userData.sy = s2; });
      self.floatText('Nó đã thoát ra!', E, '#ffb08a');
      await self.resetCam(0.35);
    },
    evolve: async function (sideName, toId) {
      var BS = S.bs, sd = BS.sides[sideName], self = this, c = sd.g.position.clone().add(new THREE.Vector3(0, 1.4, 0)), gq = glowQuad(0xffffff, 1, 0.9, false); gq.position.copy(c); S.group.add(gq);
      self.focusCam(new THREE.Vector3(sd.home.x - 3.6, sd.home.y + 2.2, sd.home.z + 5.2), c, 0.45, 0.85);
      sfx('evolve'); cry(sd.id);
      await tween(2.0, function (k, dt, t) { var s = 1 + k * 6 + Math.sin(t * 14) * 0.3 * k; gq.scale.set(s, s, 1); gq.material.opacity = 0.4 + 0.5 * k; var sh = Math.sin(t * 30) * 0.08 * k; sd.off.x = sh; if (S.flash) { S.flash.style.opacity = String(Math.max(0, (k - 0.55) / 0.45)); } for (var i = 0; i < 3; i++) { var a = t * 7 + i * 2.1, rr = 2.6 * (1 - k) + 0.3; BS.fxA.emit(c.x + Math.cos(a) * rr, c.y + (Math.random() - 0.5) * 1.6, c.z + Math.sin(a) * rr * 0.6, 0, 0.8, 0, 0.5, i % 2 ? 0xffffff : 0xffe27a, 0); } });
      sd.off.x = 0; self.setSpecies(sideName, toId || sd.id, sd.shiny, true); sd.g.userData.sx = 1.25; sd.g.userData.sy = 1.25;
      cry(toId || sd.id);
      self.spawnShockRing(sd.home, 0xffe27a, 4.6, 0.55);
      await tween(1.2, function (k) { if (S.flash) S.flash.style.opacity = String(1 - easeOut(k)); var s = 1.25 - 0.25 * easeOut(k); sd.g.userData.sx = s; sd.g.userData.sy = s; var s2 = 7 + k * 8; gq.scale.set(s2, s2, 1); gq.material.opacity = 0.9 * (1 - k); if (k < 0.4) for (var i = 0; i < 4; i++) { var th = Math.random() * TAU; BS.fxL.emit(c.x, c.y, c.z, Math.cos(th) * 5, 2 + Math.random() * 4, Math.sin(th) * 5, 1.0, [0xffd84a, 0xffffff, 0xfff2a0][i % 3], 2); } });
      S.group.remove(gq); if (S.flash) S.flash.style.opacity = 0; self.floatText('Tiến hóa!', sd, '#fff2a0');
      await self.resetCam(0.45);
    },
    bossShieldBreak: async function () {
      var BS = S.bs; if (!BS) return;
      var E = BS.sides.enemy, self = this, c = E.home.clone().add(new THREE.Vector3(0, 1.4, 0));
      await self.focusCam(new THREE.Vector3(E.home.x - 4.0, E.home.y + 2.5, E.home.z + 5.6), c, 0.25, 0.85);
      sfx('super_effective');
      if (BS.bossShield && BS.bossShield.active) {
        var sg = BS.bossShield.grp;
        await tween(0.24, function (k) {
          var s = 1 + k * 0.45; sg.scale.setScalar(s); sg.rotation.y += 0.35;
          BS.bossShield.outer.material.opacity = 0.25 + 0.55 * k;
        });
        BS.bossShield.active = false;
        S.group.remove(sg); disposeObj(sg);
      }
      if (S.flash) S.flash.style.opacity = '0.7';
      BS.shake = 0.72;
      self.spawnShockRing(E.home, 0xffd24a, 5.6, 0.55);
      self.spawnEnergyPillar(E.home, 0xffe47a, 1.05, 6.2, 0.55);
      // Hàng chục mảnh hạt pha lê bay tứ phía
      for (var i = 0; i < 64; i++) {
        var th = Math.random() * TAU, sp = 3 + Math.random() * 5.2;
        BS.fxS.emit(c.x, c.y, c.z, Math.cos(th) * sp, 2 + Math.random() * 5, Math.sin(th) * sp, 1.25, [0xffd84a, 0x70f2ff, 0xffffff][i % 3], 7.5);
        BS.fxA.emit(c.x, c.y, c.z, Math.cos(th) * sp * 0.8, 1 + Math.random() * 3.5, Math.sin(th) * sp * 0.8, 0.8, [0xffe885, 0xffffff][i % 2], 1.5);
      }
      self.floatText('VỠ KHIÊN LINH KHÍ!', E, '#ffe47a');
      await tween(0.55, function (k) { if (S.flash) S.flash.style.opacity = String(0.7 * (1 - easeOut(k))); });
      if (S.flash) S.flash.style.opacity = 0;
      await self.resetCam(0.35);
    },
    spiritResonance: async function (sideName) {
      var BS = S.bs; if (!BS) return;
      var sd = BS.sides[sideName || 'player'] || BS.sides.player, self = this;
      var c = sd.home.clone().add(new THREE.Vector3(0, 1.4, 0));
      self.focusCam(new THREE.Vector3(sd.home.x + 2.8, sd.home.y + 2.4, sd.home.z + 4.8), c, 0.3, 0.85);
      sfx('levelup'); cry(sd.id);
      self.spawnShockRing(sd.home, 0xffd23a, 5.2, 0.7);
      self.spawnEnergyPillar(sd.home, 0xffd84a, 0.95, 7.2, 1.15);
      self.spawnEnergyPillar(sd.home, 0xd82820, 0.65, 7.8, 1.15);
      self.floatText('CỘNG HƯỞNG LONG TIÊN!', sd, '#ffe46b');
      aura10(sd, 0xffb52e); act10(sd, 'resonance'); castFx('dragon', c, c, 1.3, 1.1);
      await tween(1.15, function (k, dt, t) {
        sd.off.y = Math.sin(k * PI) * 0.45;
        for (var i = 0; i < 6; i++) {
          var a = t * 11 + i * (TAU / 6), rr = 1.6 * (1 - 0.3 * k);
          BS.fxA.emit(sd.home.x + Math.cos(a) * rr, sd.home.y + 0.3 + k * 2.8, sd.home.z + Math.sin(a) * rr, 0, 2.2, 0, 0.6, i % 2 ? 0xffd84a : 0xff3b30, 0);
        }
        if (k > 0.25 && Math.random() < 0.4) BS.fxL.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.6, 0xffe47a, 0);
      });
      sd.off.y = 0;
      await self.resetCam(0.38);
    },
    faint: async function (sideName) {
      var BS = S.bs, sd = BS.sides[sideName], self = this; cry(sd.id); sfx('faint');
      aura10(sd, (TYPE_FX[(speciesTypes10(sd.id)[0])] || TYPE_FX.normal).c[1]); act10(sd, 'faint');
      await tween(1.12, function (k) {
        if (k > .4) for (var i = 0; i < 2; i++) { var a = Math.random() * TAU, rr = Math.random() * sd.g.userData.size * .42; BS.fxA.emit(sd.g.position.x + Math.cos(a) * rr, sd.g.position.y + .15 + Math.random() * .7, sd.g.position.z + Math.sin(a) * rr, (Math.random() - .5) * .5, 1 + Math.random() * 1.6, (Math.random() - .5) * .5, .8, i ? 0xfff0b8 : 0x9fe8ff, -.4); }
      });
      sd.gone = true; sd.off.x = 0;
    },
    switchTo: async function (sideName, id, shiny) {
      var BS = S.bs, sd = BS.sides[sideName]; if (sd.g && !sd.gone && (sd.id !== (id | 0) || sd.shiny !== !!shiny)) { await tween(0.3, function (k) { sd.g.userData.sx = 1 - k; sd.g.userData.sy = 1 - k; }); }
      if(S.quality!=='eco'&&S.renderer.type==='webgl'){launch9(sd);await tween(.45);if(S.bs!==BS)return} this.emitBurst(sd.home.clone().add(new THREE.Vector3(0, 1.2, 0)), [0xff5a4a, 0xffffff], 28, 4, 0.5, 'large'); if (sd.id !== (id | 0) || sd.shiny !== !!shiny || sd.gone) this.setSpecies(sideName, id, shiny, false); else { sd.gone = false; sd.g.userData.sx = sd.g.userData.sy = 1; act10(sd, 'entry'); } sfx('pokeball_throw'); cry(id);
      await tween(0.45, function () {});
    },
    celebrate: async function (world) {
      var BS = S.bs, self = this; act10(BS.sides.player, 'victory'); BS.celebrate = world ? 14 : 4; sfx(world ? 'fanfare_world' : 'victory'); tween(1.4, function (k) { BS.camMix = easeInOut(k) * (world ? 1 : 0.6); });
      if (global.PKVN_AUDIO && S.audio) { try { global.PKVN_AUDIO.playMusic(world ? 'champion' : 'victory'); } catch (e) {} }
      if (world) {
        var tb = new Builder(); tb.cyl(0.5, 0.25, 0.3, 8, 0xb8860b, 0xffe27a); tb.at(0, 0.3, 0).cyl(0.12, 0.12, 0.6, 6, 0xdaa520); tb.at(0, 0.6, 0).cyl(0.85, 1.15, 1.1, 10, 0xf2c230, 0xfff0a0); tb.push().at(1.15, 0.6, 0).cyl(0.28, 0.28, 0.14, 6, 0xdaa520).pop(); tb.push().at(-1.15, 0.6, 0).cyl(0.28, 0.28, 0.14, 6, 0xdaa520).pop();
        var tm = tb.mesh('basic'), tg = new THREE.Group(); tm.scale.setScalar(1.6); tg.add(tm); var bm = beam(0xffe27a, 0.9, 16, 0.3); tg.add(bm); var gq = glowQuad(0xfff2a0, 8, 0.8, false); gq.position.y = 2.2; tg.add(gq); S.group.add(tg); BS.trophy = tg;
        var lab = makeLabel('🏆 NHÀ VÔ ĐỊCH POKÉMON THẾ GIỚI!', { height: 1.3, size: 42, color: '#fff0a8', border: '#ff3b30' }); lab.position.set(0, 6.6, -1); S.group.add(lab); S.billboards.push(lab);
        await tween(2.4, function (k) { tg.position.set(0, -2 + easeOut(k) * 5.0, -1.5); gq.scale.setScalar(8 + Math.sin(k * 20) * 0.6); });
        BS.celebrate = Math.max(BS.celebrate, 10);
        await tween(5.5, function (k, dt, t) { tg.position.y = 3.0 + Math.sin(t * 2) * 0.2; });
      } else { await tween(2.5, function () {}); }
    },
    status: async function (sideName, st, buffColor) {
      var BS = S.bs, sd = BS.sides[sideName], col = STATUS_COL[st] || buffColor || 0xffffff, c = sd.g.position.clone();
      await tween(0.8, function (k) { for (var i = 0; i < 3; i++) { var a = Math.random() * TAU, rr = Math.random() * 0.8; BS.fxA.emit(c.x + Math.cos(a) * rr, c.y + 0.2 + Math.random() * 1.6, c.z + Math.sin(a) * rr, 0, 1 + Math.random(), 0, 0.7, col, 0); } });
      var stTxt = { burn: 'Bị bỏng!', paralyze: 'Bị tê liệt!', poison: 'Bị nhiễm độc!', sleep: 'Ngủ say…', freeze: 'Bị đóng băng!' }[st]; if (stTxt) this.floatText(stTxt, sd, '#' + col.toString(16).padStart(6, '0'));
    },
    heal: async function (sideName) { var BS = S.bs, sd = BS.sides[sideName], c = sd.g.position.clone(); sfx('heal'); await tween(0.9, function (k) { for (var i = 0; i < 3; i++) { var a = Math.random() * TAU, rr = 0.3 + Math.random() * 0.8; BS.fxA.emit(c.x + Math.cos(a) * rr, c.y + Math.random() * 0.4, c.z + Math.sin(a) * rr, 0, 1.6 + Math.random(), 0, 0.9, [0x7dffa0, 0xffffff, 0xb8ffd0][i], 0); } }); },
    levelUp: async function (sideName) { var BS = S.bs, sd = BS.sides[sideName], c = sd.g.position.clone(); sfx('levelup'); this.floatText('Lên cấp!', sd, '#ffe27a'); await tween(1.0, function (k) { for (var i = 0; i < 4; i++) { var a = Math.random() * TAU, rr = 0.9 * (1 - k) + 0.2; BS.fxA.emit(c.x + Math.cos(a) * rr, c.y + k * 2.2, c.z + Math.sin(a) * rr, 0, 1.2, 0, 0.7, [0xffe27a, 0xffffff][i % 2], 0); } }); }
  };

  function tween(dur, fn) {
    var BS = S.bs; if (!BS) return Promise.resolve();
    return new Promise(function (res) { BS.tw.push({ t: 0, dur: Math.max(0.001, dur), fn: fn || noop, res: res }); });
  }
  /* chuẩn hóa sự kiện chiến đấu từ battle_system (đa dạng tên trường) */
  function normSide(v, dflt) {
    if (v === undefined || v === null) return dflt; var s = String(v && v.side !== undefined ? v.side : v).toLowerCase();
    if (/^(player|p|p1|ally|you|user|self|0|me|team1)$/.test(s)) return 'player'; if (/^(enemy|e|p2|foe|opponent|opp|cpu|1|them|team2)$/.test(s)) return 'enemy'; return dflt;
  }
  function runBattleEvent(ev) {
    var BS = S.bs, M = MODES.BATTLE_ARENA_25D; if (!BS || !ev) return Promise.resolve();
    var type = String(ev.type || ev.kind || ev.event || '').toUpperCase().replace(/[\s-]+/g, '_'), side = normSide(ev.side !== undefined ? ev.side : (ev.attacker !== undefined ? ev.attacker : (ev.actor !== undefined ? ev.actor : (ev.source !== undefined ? ev.source : ev.user))), 'player');
    var tgtSide = normSide(ev.target !== undefined ? ev.target : ev.defender, side === 'player' ? 'enemy' : 'player');
    var mv = ev.move && typeof ev.move === 'object' ? ev.move : null, mtype = String(ev.moveType || ev.element || (mv && mv.type) || ev.typeName || (ev.type && TYPE_FX[String(ev.type).toLowerCase()] ? ev.type : '') || 'normal').toLowerCase();
    if (!TYPE_FX[mtype]) mtype = 'normal';
    var eff = ev.effectiveness !== undefined ? +ev.effectiveness : (ev.multiplier !== undefined ? +ev.multiplier : (ev.eff !== undefined ? +ev.eff : 1)); if (isNaN(eff)) eff = 1;
    var cat = ev.category || (mv && mv.category) || null, crit = !!(ev.crit || ev.critical || ev.isCrit);
    switch (type) {
      case 'MOVE': case 'ATTACK': case 'USE_MOVE': case 'MOVE_USED': case 'SKILL': case 'ACTION_MOVE': if (cat === 'status' || ev.status === true) return M.status(side, 'buff', TYPE_FX[mtype].c[1]); BS.burst9=!!ev.breakthrough;return M.attack(side, mtype, eff, crit, cat);
      case 'DAMAGE': case 'HIT': case 'HURT': return Promise.resolve(M.hitReact(BS.sides[tgtSide === side && ev.target === undefined ? (side === 'player' ? 'enemy' : 'player') : tgtSide], eff, crit));
      case 'MISS': case 'DODGE': M.floatText('Trượt!', BS.sides[tgtSide], '#c0c8d0'); return tween(0.5);
      case 'THROW_BALL': case 'BALL': case 'CATCH': case 'CATCH_ATTEMPT': case 'THROW': BS.lastThrow = Date.now(); return M.throwBall(ev.shakes !== undefined ? ev.shakes : (ev.shakeCount !== undefined ? ev.shakeCount : 3), !!(ev.success || ev.caught));
      case 'CATCH_SUCCESS': case 'CAUGHT': if (BS.sides.enemy.caught || (BS.lastThrow && Date.now() - BS.lastThrow < 9000)) return Promise.resolve(); BS.lastThrow = Date.now(); return M.throwBall(3, true);
      case 'CATCH_FAIL': case 'BREAK_FREE': case 'ESCAPED': if (BS.lastThrow && Date.now() - BS.lastThrow < 9000) return Promise.resolve(); BS.lastThrow = Date.now(); return M.throwBall(ev.shakes !== undefined ? ev.shakes : 2, false);
      case 'EVOLVE': case 'EVOLUTION': return M.evolve(side, ev.toSpeciesId || ev.toId || ev.to || ev.speciesId || ev.newSpeciesId);
      case 'FAINT': case 'FAINTED': case 'KO': case 'DEFEATED': return M.faint(normSide(ev.side !== undefined ? ev.side : ev.target, 'enemy'));
      case 'SWITCH': case 'SEND_OUT': case 'SWAP': return M.switchTo(side, ev.speciesId || ev.toSpeciesId || ev.id, !!ev.isShiny);
      case 'LEVEL_UP': case 'LEVELUP': return M.levelUp(side);
      case 'STATUS': case 'STATUS_APPLIED': return M.status(normSide(ev.target !== undefined ? ev.target : ev.side, 'enemy'), ev.status || ev.name || 'burn');
      case 'HEAL': case 'RECOVER': return M.heal(side);
      case 'STANCE': { var sq = BS.sides[side], br = ev.stance === 'burst'; if (!sq || !sq.g) return Promise.resolve(); aura10(sq, br ? 0xffb52e : 0x6fe9ff); act10(sq, br ? 'resonance' : 'brace', br ? .7 : 1); M.spawnShockRing(sq.home, br ? 0xffb52e : 0x6fe9ff, br ? 3.2 : 2.4, .42); M.floatText(br ? 'Bứt phá!' : 'Thủ thế', sq, br ? '#ffd070' : '#9befff'); return tween(.26); }
      case 'BREAK_CHAIN': M.floatText('Chuỗi ×' + ev.chain, BS.sides.enemy, '#ffe27a', .55); M.spawnShockRing(BS.sides.enemy.home, 0xffd84a, 1.8 + ev.chain * .5, .4); return tween(.12);
      case 'STAGGER': act10(BS.sides.enemy, 'hurt', 1.4); M.floatText('Choáng!', BS.sides.enemy, '#ffd070'); return tween(.4);
      case 'BOSS_SHIELD_BREAK': case 'SHIELD_BREAK': return M.bossShieldBreak();
      case 'SPIRIT_RESONANCE': case 'RESONANCE': return M.spiritResonance(side);
      case 'VICTORY': case 'WIN': case 'CHAMPION': case 'WORLD_CHAMPION': case 'CHAMPIONSHIP_WIN': return M.celebrate(type === 'CHAMPION' || type === 'WORLD_CHAMPION' || !!ev.world || (type === 'VICTORY' && BS.world && ev.world !== false));
      case 'STOP_CELEBRATION': BS.celebrate = 0; tween(0.9, function (k) { BS.camMix = (BS.camMix || 0) * (1 - k); }); if (BS.trophy) { S.group.remove(BS.trophy); BS.trophy = null; } return Promise.resolve();
      default: return Promise.resolve();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 11. KHỞI TẠO, ĐIỀU KHIỂN, VÒNG LẶP, API CÔNG KHAI                    */
  /* ------------------------------------------------------------------ */
  function normMode(m) {
    m = String(m || '').toUpperCase();
    if (m.indexOf('MAP') >= 0) return 'VIETNAM_MAP_25D';
    if (m.indexOf('OVERWORLD') >= 0 || m.indexOf('PROVINCE') >= 0 || m.indexOf('FIELD') >= 0) return 'PROVINCE_OVERWORLD_25D';
    if (m.indexOf('BATTLE') >= 0 || m.indexOf('ARENA') >= 0) return 'BATTLE_ARENA_25D';
    return m;
  }
  var MODE_FOV = { VIETNAM_MAP_25D: 34, PROVINCE_OVERWORLD_25D: 38, BATTLE_ARENA_25D: 38 };

  function makeWebGL(strict) {
    var canvas = doc.createElement('canvas');
    var r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true, failIfMajorPerformanceCaveat: !!strict });
    var gl = r.getContext(); if (!gl || (gl.isContextLost && gl.isContextLost())) throw new Error('WebGL không khả dụng');
    r.setClearColor(0x000000, 0); r.type = 'webgl'; return r;
  }
  function pickRenderer() {
    var q = (global.location && global.location.search) || '', force = /[?&]renderer=(canvas|webgl)/.exec(q); force = force ? force[1] : '';
    if (force === 'canvas') return new SoftRenderer();
    try { return makeWebGL(force !== 'webgl'); } catch (e) { if (global.console) console.warn('[PKVN_SCENE] WebGL không dùng được → Canvas 2.5D:', e && e.message); }
    return new SoftRenderer();
  }
  function mountRenderer(r) {
    var c = r.domElement; c.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;';
    if (S.canvas && S.canvas.parentNode) S.canvas.parentNode.replaceChild(c, S.canvas); else S.root.insertBefore(c, S.vignette);
    S.canvas = c; S.renderer = r; S.root.setAttribute('data-renderer', r.type);
    if (r.type === 'webgl') {
      r.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); switchToSoft('context lost'); });
    } else r.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.25));
    setQuality(S.quality);
  }
  function switchToSoft(why) {
    if (S.renderer && S.renderer.type === 'canvas') return;
    if (global.console) console.warn('[PKVN_SCENE] chuyển sang Canvas 2.5D:', why);
    try { if (S.renderer && S.renderer.dispose) S.renderer.dispose(); } catch (e) {}
    mountRenderer(new SoftRenderer());
  }
  function setQuality(mode) {
    S.quality=['eco','high','auto','ultra'].includes(mode)?mode:'ultra';
    if(!S.renderer || !S.root)return S.quality;
    var eco=S.quality==='eco';
    if(S.renderer.type==='webgl'){
      S.renderer.shadowMap.enabled=!eco;
      S.sun.castShadow=!eco && S.mode!=='VIETNAM_MAP_25D';
    }
    light9();
    if(S.bs){
      if(S.renderer.type==='webgl'&&!eco&&!S.bs.key9){S.bs.key9=new THREE.PointLight(0xffffff,0,8,2);S.group.add(S.bs.key9)}
      Object.values(S.bs.sides).forEach(live9);
    }
    S.root.setAttribute('data-quality',S.quality);
    if(S.dof)S.dof.style.display=eco||S.quality==='ultra'&&S.renderer.type==='webgl'?'none':'block';
    doResize(true);
    return S.quality;
  }
  function doResize(force) {
    if (!S.root) return;
    var w=S.container.clientWidth || S.root.clientWidth || 2;
    var h=S.container.clientHeight || S.root.clientHeight || 2;
    var dpr=global.devicePixelRatio || 1;
    if(!force && w===S.w && h===S.h && S.dpr===dpr)return;
    S.w=w; S.h=h; S.dpr=dpr;
    if(S.renderer){
      var soft=S.renderer.type==='canvas';
      var ratio=Math.min(dpr,soft?1.25:1.75);
      if(S.quality==='eco')ratio=Math.min(.84,dpr,Math.sqrt(1050000/(w*h)));
      else if(!soft)ratio=Math.min(S.quality==='ultra'?2:S.quality==='high'?1.5:1.25,Math.max(1,dpr),Math.sqrt(5900000/(w*h)));
      ratio=Math.max(.25,ratio);
      if(soft)S.renderer.setPixelRatio(ratio);
      else if(Math.abs(S.renderer.getPixelRatio()-ratio)>.0001)S.renderer.setPixelRatio(ratio);
      S.renderer.setSize(w,h,false);
      S.canvas.style.width='100%'; S.canvas.style.height='100%';
    }
    if(S.camera){S.camera.aspect=w/h;S.camera.updateProjectionMatrix();}
    // Vẽ lại đúng vị trí cũ, không tính bước đi hoặc lượt đấu mới khi đang tạm dừng.
    if(S.paused && S.cur && S.renderer && S.group && S.group.children.length && S.scene){
      addBillboardYaw();
      draw9();
    }
  }
  function relXY(e) { var rc = S.root.getBoundingClientRect(); return [e.clientX - rc.left, e.clientY - rc.top]; }
  function typing(e) { var t = e.target; if (!t || !t.tagName) return false; var n = t.tagName.toLowerCase(); return n === 'input' || n === 'textarea' || n === 'select' || t.isContentEditable; }
  function resetKeys(){
    S.keys={}; S.moveIn.x=S.moveIn.z=0; S.moveIn.speed=1;
    if(S.ow)S.ow.down=null;
    if(S.map)S.map.drag=null;
  }
  function sceneActive() { return S.inited && S.root && S.root.offsetWidth > 2 && !S.paused; }

  function bindInput() {
    var root = S.root, ptrs = {}, pinch = 0;
    root.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    root.addEventListener('pointerdown', function (e) {
      if(!sceneActive())return;
      try { root.setPointerCapture(e.pointerId); } catch (err) {}
      var p = relXY(e); ptrs[e.pointerId] = p; var ids = Object.keys(ptrs);
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
      if (e.pointerType === 'mouse' || ids.length === 1) { if (S.cur && S.cur.pointer) S.cur.pointer('down', p[0], p[1], e); }
      if (S.root) S.root.style.cursor = 'grabbing';
      if (global.PKVN_AUDIO && global.PKVN_AUDIO.unlock) { try { global.PKVN_AUDIO.unlock(); } catch (er) {} }
    });
    root.addEventListener('pointermove', function (e) {
      if(!sceneActive())return;
      var p = relXY(e); if (ptrs[e.pointerId]) ptrs[e.pointerId] = p; var ids = Object.keys(ptrs);
      if (ids.length >= 2 && S.cur && S.cur.wheel) { var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); S.cur.wheel(-(d - pinch) * 2.2, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; return; }
      if (S.cur && S.cur.pointer) S.cur.pointer('move', p[0], p[1], e);
    });
    function up(e) {
      var p = relXY(e); var had = ptrs[e.pointerId]; delete ptrs[e.pointerId]; try { root.releasePointerCapture(e.pointerId); } catch (err) {}
      if (had && !pinch && e.type==='pointerup' && sceneActive() && Object.keys(ptrs).length === 0 && S.cur && S.cur.pointer) S.cur.pointer('up', p[0], p[1], e);
      if (!Object.keys(ptrs).length) pinch=0;
      if (S.root) S.root.style.cursor = S.mode === 'PROVINCE_OVERWORLD_25D' ? 'pointer' : 'grab';
    }
    root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
    root.addEventListener('pointerleave', function (e) { if (!ptrs[e.pointerId] && S.cur && S.cur.pointer) S.cur.pointer('leave', 0, 0, e); });
    root.addEventListener('wheel', function (e) { if(!sceneActive())return;e.preventDefault(); var p = relXY(e); if (S.cur && S.cur.wheel) S.cur.wheel(e.deltaY, p[0], p[1]); }, { passive: false });
    global.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || typing(e) || !sceneActive()) return; S.keys[e.key] = true;
      var nav = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
      if (S.mode === 'PROVINCE_OVERWORLD_25D') {
        if (nav.indexOf(e.key) >= 0) e.preventDefault();
        if ((e.key === 'e' || e.key === 'E' || e.key === ' ' || e.key === 'Enter') && !e.repeat) { if (API.interact()) e.preventDefault(); }
      } else if (S.mode === 'VIETNAM_MAP_25D' && nav.slice(0, 4).indexOf(e.key) >= 0) e.preventDefault();
    });
    global.addEventListener('keyup', function (e) { delete S.keys[e.key]; if (e.key === 'Shift') delete S.keys.Shift; });
    global.addEventListener('blur', resetKeys);
    if (global.ResizeObserver) { try { new ResizeObserver(function () { doResize(false); }).observe(S.container); } catch (e) { global.addEventListener('resize', function () { doResize(false); }); } }
    else global.addEventListener('resize', function () { doResize(false); });
  }

  function teardownMode() {
    if (S.bs) S.bs.vfx3d.forEach(function (v) { if (v.release) v.release(); });
    if (S.bs && S.camera) { S.camera.zoom = 1; S.camera.clearViewOffset(); }
    if (S.cur && S.cur.exit) { try { S.cur.exit(); } catch (e) {} }
    if (S.group) { S.scene.remove(S.group); disposeObj(S.group); }
    S.group = null; S.ticks = []; S.billboards = []; S.tintMats = []; S.cur = null; S.map = null; S.ow = null; S.bs = null; S.moveIn = { x: 0, z: 0 };
    if (S.tip) S.tip.style.display = 'none'; if (S.flash) S.flash.style.opacity = 0;
  }
  function frame(ts) {
    S.raf = global.requestAnimationFrame(frame);
    if (S.paused || !S.cur) return;if(S.bs?.hold9>ts){S.last=ts/1000;return}
    if (S.root.offsetWidth < 2 || S.root.offsetHeight < 2) return;
    var now = ts / 1000, dt = Math.min(0.05, S.last ? Math.max(0.001, now - S.last) : 0.016); S.last = now; S.time += dt;
    doResize(false);
    if (S.mode === 'VIETNAM_MAP_25D' && S.map) {
      var c = S.map.cam, kx = (S.keys.ArrowRight || S.keys.d || S.keys.D ? 1 : 0) - (S.keys.ArrowLeft || S.keys.a || S.keys.A ? 1 : 0), kz = (S.keys.ArrowDown || S.keys.s || S.keys.S ? 1 : 0) - (S.keys.ArrowUp || S.keys.w || S.keys.W ? 1 : 0);
      if (kx || kz) { var sp = dt * c.gd * 0.7; c.gx = clamp(c.gx + kx * sp, -16, 40); c.gz = clamp(c.gz + kz * sp, -46, 48); }
      if (S.keys['+'] || S.keys['=']) c.gd = clamp(c.gd * (1 - dt * 1.2), 14, 150); if (S.keys['-'] || S.keys['_']) c.gd = clamp(c.gd * (1 + dt * 1.2), 14, 150);
    }
    try { S.cur.update(S.time, dt); } catch (e) { if (global.console && !S.errLogged) { S.errLogged = 1; console.error('[PKVN_SCENE] update lỗi:', e); } }
    v9Wind.value=S.time;
    for (var i = 0; i < S.ticks.length; i++) { try { S.ticks[i](S.time, dt); } catch (e2) {} }
    addBillboardYaw();
    var skip = S.renderer.type === 'canvas' && S.softSlow && (S.frameNo++ % 2);
    if (!skip) {
      var t0 = global.performance ? global.performance.now() : 0;
      try { draw9(); }
      catch (e3) { if (global.console) console.error('[PKVN_SCENE] render lỗi:', e3); if (S.renderer.type === 'webgl' && ++S.rendererFailed < 3) { switchToSoft('render error'); } }
      if (S.renderer.type === 'canvas' && global.performance) { var ms = global.performance.now() - t0; S.softMs = lerp(S.softMs || ms, ms, 0.1); S.softSlow = S.softMs > 30; }
    }
  }
  S.frameNo = 0;

  var API = {
    version: '2.0.0',
    init: function (container, callbacks, opts) {
      if (typeof container === 'string') container = doc.querySelector(container) || doc.getElementById(container);
      if (!container) { if (global.console) console.error('[PKVN_SCENE] container không tồn tại'); return false; }
      S.cb = callbacks || {}; opts = opts || {};
      if (S.inited && S.container === container) { return true; }
      if (S.inited) { try { global.cancelAnimationFrame(S.raf); } catch (e) {} if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root); S.inited = false; S.canvas = null; }
      S.container = container;
      var cs = global.getComputedStyle ? global.getComputedStyle(container) : null; if (cs && cs.position === 'static') container.style.position = 'relative';
      var root = doc.createElement('div'); root.className = 'pkvn-scene-root'; root.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;';
      S.sky = doc.createElement('div'); S.sky.style.cssText = 'position:absolute;inset:0;'; root.appendChild(S.sky);
      S.vignette = doc.createElement('div'); S.vignette.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 58%,rgba(8,4,18,0.34) 100%),linear-gradient(180deg,rgba(10,6,24,0.28) 0%,rgba(0,0,0,0) 14%,rgba(0,0,0,0) 86%,rgba(10,6,24,0.30) 100%);'; root.appendChild(S.vignette);
      S.dof = doc.createElement('div'); S.dof.style.cssText = 'position:absolute;inset:0;pointer-events:none;backdrop-filter:blur(2.2px);-webkit-backdrop-filter:blur(2.2px);mask-image:linear-gradient(180deg,rgba(0,0,0,0.88) 0%,rgba(0,0,0,0.4) 12%,rgba(0,0,0,0) 24%,rgba(0,0,0,0) 87%,rgba(0,0,0,0.35) 100%);-webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,0.88) 0%,rgba(0,0,0,0.4) 12%,rgba(0,0,0,0) 24%,rgba(0,0,0,0) 87%,rgba(0,0,0,0.35) 100%);'; root.appendChild(S.dof);
      S.sunRay = doc.createElement('div'); S.sunRay.style.cssText = 'position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;opacity:0.4;transition:opacity 0.6s ease;'; root.appendChild(S.sunRay);
      S.bloomOv = doc.createElement('div'); S.bloomOv.style.cssText = 'position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;opacity:0;transition:opacity 0.6s ease;background:radial-gradient(ellipse at 50% 62%,rgba(255,172,72,0.22) 0%,rgba(255,140,48,0.08) 46%,rgba(0,0,0,0) 76%);'; root.appendChild(S.bloomOv);
      S.flash = doc.createElement('div'); S.flash.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:#fff;opacity:0;'; root.appendChild(S.flash);
      S.tip = doc.createElement('div'); S.tip.className = 'pkvn-scene-tip'; S.tip.style.cssText = 'position:absolute;display:none;pointer-events:none;z-index:5;max-width:190px;padding:7px 11px;border-radius:10px;font:600 13px/1.35 "Segoe UI",Roboto,Arial,sans-serif;color:#fff4d6;background:rgba(28,14,12,0.88);border:1px solid rgba(230,184,76,0.85);box-shadow:0 4px 18px rgba(0,0,0,0.45);'; if (opts.tooltip === false) S.tip.className += ' pkvn-off'; root.appendChild(S.tip);
      container.appendChild(root); S.root = root;
      S.scene = new THREE.Scene(); S.camera = new THREE.PerspectiveCamera(36, 1, 0.5, 600);
      S.amb = new THREE.AmbientLight(0xffffff, 0.6); S.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.3); S.sun = new THREE.DirectionalLight(0xffffff, 0.8);
      S.dir = S.sun;
      S.sun.shadow.mapSize.width = 2048; S.sun.shadow.mapSize.height = 2048;
      S.sun.shadow.camera.left = -28; S.sun.shadow.camera.right = 28; S.sun.shadow.camera.top = 28; S.sun.shadow.camera.bottom = -28;
      S.sun.shadow.camera.near = 4; S.sun.shadow.camera.far = 150;
      S.sun.shadow.bias = -0.0007;
      S.scene.add(S.amb, S.hemi, S.sun, S.sun.target, S.camera);
      mountRenderer(pickRenderer());
      bindInput(); applyTOD(opts.timeOfDay || 0);
      S.inited = true; S.last = 0; S.raf = global.requestAnimationFrame(frame);
      if (global.PKVN_AUDIO && global.PKVN_AUDIO.unlock === undefined) { /* audio tự gắn listener */ }
      if (S.pending) { var pd = S.pending; S.pending = null; API.setMode(pd[0], pd[1]); }
      return true;
    },
    setMode: function (mode, payload) {
      if (!S.inited) { S.pending = [mode, payload]; return false; }
      var key = normMode(mode); if (!MODES[key]) key = 'VIETNAM_MAP_25D';
      teardownMode(); payload = payload || {};
      S.mode = key; S.payload = payload; S.group = new THREE.Group(); S.scene.add(S.group); S.cur = MODES[key]; S.errLogged = 0;
      S.camera.fov = MODE_FOV[key] || 36; S.camera.updateProjectionMatrix(); doResize(true);
      S.root.setAttribute('data-mode', key); S.root.style.cursor = key === 'PROVINCE_OVERWORLD_25D' ? 'pointer' : 'grab';
      try { S.cur.enter(payload); }
      catch (e) { if (global.console) console.error('[PKVN_SCENE] lỗi dựng cảnh ' + key, e); }
      if (global.PKVN_AUDIO && S.audio && payload.music !== false && key !== 'BATTLE_ARENA_25D') {
        try {
          var regId = (S.ow && S.ow.prov && S.ow.prov.regionId) || (payload.province && payload.province.regionId) || (payload.provinceId && provById(payload.provinceId) && provById(payload.provinceId).regionId) || null;
          global.PKVN_AUDIO.playMusic(S.tod === 3 ? 'night' : 'explore', regId ? { regionId: regId } : undefined);
        } catch (e2) {}
      }
      emitCb('onModeChanged', key);
      if (key !== 'BATTLE_ARENA_25D') emitCb('onReady', S.renderer.type);
      return true;
    },
    getMode: function () { return S.mode; },
    setTimeOfDay: function (n) { applyTOD(n); if (S.ow) S.ow.setWeather(S.ow.weatherKind === 'clear' ? 'clear' : S.ow.weatherKind); },
    setWeather: function (w) { if (S.ow) S.ow.setWeather(w); else S.weather = w; },
    setQuestMarkers: function (m) { if (S.ow) { S.ow.markers = m || {}; S.ow.npcs.forEach(function (n) { n.shown = null; }); } },
    setTournamentProvinces: function (ids, worldId, tiers) {
      S.tournamentIds = ids || []; S.worldId = worldId || null; if (tiers) S.tournamentTiers = tiers;
      if (S.map) { S.map.pl.tournamentProvinceIds = S.tournamentIds; S.map.pl.worldChampionshipProvinceId = S.worldId; MODES.VIETNAM_MAP_25D.rebuildDyn(); }
    },
    setMapHighlights: function (opts) {
      opts = opts || {};
      S.mapHighlights = {
        outbreakProvinceIds: opts.outbreakProvinceIds || [],
        syndicateProvinceIds: opts.syndicateProvinceIds || [],
        storyProvinceId: opts.storyProvinceId || null
      };
      if (S.map) {
        S.map.pl.outbreakProvinceIds = S.mapHighlights.outbreakProvinceIds;
        S.map.pl.syndicateProvinceIds = S.mapHighlights.syndicateProvinceIds;
        S.map.pl.storyProvinceId = S.mapHighlights.storyProvinceId;
        MODES.VIETNAM_MAP_25D.rebuildDyn();
      }
    },
    setFollower: function (speciesId, isShiny) {
      if (S.ow && S.ow.setFollower) S.ow.setFollower(speciesId, isShiny);
    },
    setCurrentProvince: function (id) { if (S.map) { S.map.pl.currentProvinceId = id; MODES.VIETNAM_MAP_25D.rebuildDyn(); } },
    focusProvince: function (id, zoom) { if (S.map) MODES.VIETNAM_MAP_25D.focus(id, zoom); },
    moveInput: function (dx, dz, speed) { if(S.paused && (dx || dz))return; S.moveIn.x = clamp(+dx || 0, -1, 1); S.moveIn.z = clamp(+dz || 0, -1, 1); S.moveIn.speed = (dx || dz) ? clamp(+speed || 1, 1, 1.6) : 1; },
    interact: function () { return S.ow && !S.paused ? MODES.PROVINCE_OVERWORLD_25D.interact() : false; },
    resume: function () { if (S.ow) { S.ow.locked = false; S.ow.player.cool = 2.5; S.ow.pendingInfo = null; } },
    lock: function () { if (S.ow) S.ow.locked = true; },
    getNearest: function(){
      var q=S.ow && !S.ow.locked && S.ow.nearest;
      return q ? {id:q.id,kind:q.kind,name:q.name} : null;
    },
    navigateTo: navigateTo,
    isNavigating: function(){return !!(S.ow && S.ow.player.dest);},
    getPlayerPos: function () { return S.ow ? { x: S.ow.player.x, z: S.ow.player.z } : { x: 0, z: 0 }; },
    teleportPlayer: function (x, z) { if (S.ow) { S.ow.player.x = clamp(x, -22, 22); S.ow.player.z = clamp(z, -22, 22); S.ow.player.dest = null; } },
    getInteractables: function () { return S.ow ? S.ow.inter.map(function (i) { return { kind: i.kind, id: i.id, name: i.name, x: i.x, z: i.z, r:i.r, landmarkId:i.landmarkId }; }) : []; },
    getWildMons: function () { return S.ow ? S.ow.mons.map(function (m) { return { speciesId: m.id, x: m.x, z: m.z, rarity: m.rarity, shiny: m.shiny, migration: !!m.info.isOutbreak }; }) : []; },
    setBattleSpecies: function (side, id, shiny) { if (S.bs) MODES.BATTLE_ARENA_25D.setSpecies(side === 'enemy' ? 'enemy' : 'player', id, shiny); },
    playBattleEvent: function (ev) {
      var BS = S.bs; if (!BS) return Promise.resolve();
      if (Array.isArray(ev)) { var p = Promise.resolve(); ev.forEach(function (e) { p = API.playBattleEvent(e); }); return p; }
      BS.chain = BS.chain.then(function () { return runBattleEvent(ev); }).catch(function (e) { if (global.console) console.error('[PKVN_SCENE] battle event', e); });
      return BS.chain;
    },
    setBattleSpeed: function (n) { S.rate10 = clamp(+n || 1, 1, 3); if (S.bs) S.bs.rate = S.rate10; },
    battlePose: function (side, name) { if (S.bs) act10(S.bs.sides[side], name); },
    stopCelebration: function () { if (S.bs) runBattleEvent({ type: 'STOP_CELEBRATION' }); },
    setAudioEnabled: function (b) { S.audio = !!b; },
    resize: function () { doResize(true); },
    setPaused: function (b) { S.paused = !!b; S.last=0; if(b)resetKeys(); },
    setQuality: setQuality,
    getRendererType: function () { return S.renderer ? S.renderer.type : 'none'; },
    forceCanvasRenderer: function () { switchToSoft('yêu cầu'); },
    renderOnce: function () { if (S.cur) { S.cur.update(S.time, 0.016); addBillboardYaw(); draw9(); } },
    screenshot: function (type) { try { return S.canvas.toDataURL(type || 'image/png'); } catch (e) { return null; } },
    getStats: function () { return { mode: S.mode, renderer: S.renderer && S.renderer.type, tod: S.tod, tris: S.renderer && S.renderer.nTri, items: S.renderer && S.renderer.nItem, softMs: S.softMs, propTris: S.ow && S.ow.propTris, wild: S.ow && S.ow.mons.length }; },
    dispose: function () { try { global.cancelAnimationFrame(S.raf); } catch (e) {} teardownMode(); if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root); S.inited = false; },
    _debug: { S: S, MODES: MODES }
  };
  API.playBattleAnim = API.playBattleEvent;
  global.PKVN_SCENE = API;
})(typeof window !== 'undefined' ? window : this);

