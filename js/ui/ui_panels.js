/* ==========================================================================
   ui_panels.js — Toàn bộ giao diện người chơi Pokémon Việt Nam 2.5D (V2.0)
   Màn khởi đầu (5 Hồ sơ) • HUD V2 (Đàn Di Cư & Long Mạch) • Pokédex 1.025 (Đặc tính & 8 Tiến hóa) •
   Sổ Nhiệm vụ 768 + Biên Niên Sử 8 Chương Long Mạch + Vấn Đáp Văn Hóa + Bí Cảnh Thần Thú 2 Pha •
   Lịch Giải Đấu + Tháp Thử Thách Đại Việt • Đội hình/PC/Võ Đường EV/Bí Kíp TM/Ẩm Thực • Chiến đấu V2
   ========================================================================== */
(function (global) {
  'use strict';

  var G = function () { return global.PKVN_GAME; };
  var S = function () { return global.PKVN_GAME && global.PKVN_GAME.state; };
  var doc = global.document;

  var UI = {
    act: {},
    mode: 'TITLE',
    modals: [],
    battle: {}
  };
  global.PKVN_UI = UI;

  /* ------------------------------ tiện ích ------------------------------ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Math.round(n || 0).toLocaleString('vi-VN'); }
  function $(sel, root) { return (root || doc).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function byId(id) { return doc.getElementById(id); }
  function SP(id) { return (global.PKVN_POKEMON_BY_ID || {})[id] || null; }
  function PV(id) { return (global.PKVN_PROVINCE_BY_ID || {})[id] || null; }
  function pvName(id) { var p = PV(id); return p ? p.name : id; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function TOUR() { return global.PKVN_TOURNAMENTS || null; }
  function BAT() { return global.PKVN_BATTLE || null; }
  function audio(fn) { try { var a = global.PKVN_AUDIO; if (a && typeof a[fn] === 'function') return a[fn].apply(a, Array.prototype.slice.call(arguments, 1)); } catch (e) { /* bỏ qua */ } return null; }
  function sfx(name, o) { audio('playSfx', name, o); }
  function voice(fn) { try { var v = global.PKVN_VOICE; if (v && typeof v[fn] === 'function') return v[fn].apply(v, Array.prototype.slice.call(arguments, 1)); } catch (e) { /* bỏ qua */ } return null; }
  function voiceChipsHTML(curMode, fullText) {
    var modes = [
      ['auto', fullText ? '✨ Tự động theo bối cảnh' : '✨ Tự động'],
      ['female', fullText ? '👩 Giọng Nữ' : '👩 Nữ'],
      ['male', fullText ? '👨 Giọng Nam' : '👨 Nam'],
      ['off', '🔇 Tắt']
    ];
    return modes.map(function (m) {
      return '<button class="voice-chip' + (curMode === m[0] ? ' on' : '') + '" data-a="v_mode" data-m="' + m[0] + '">' + m[1] + '</button>';
    }).join('');
  }
  function syncVoiceUI() {
    var vm = voice('getMode') || 'auto';
    var meta = voice('getModeMeta', vm) || { icon: '🎙️', shortLabel: 'Tự động', hint: '' };
    var spk = !!voice('isSpeaking');
    $$('[data-a="v_mode"]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === vm); });
    var setHint = byId('set-voice-hint'); if (setHint) setHint.textContent = meta.hint || '';
    var bBtn = byId('b-voice-btn');
    if (bBtn) { bBtn.innerHTML = meta.icon + ' ' + esc(meta.shortLabel); bBtn.classList.toggle('speaking', spk); }
    var db = byId('dialog-voice-badge'); if (db) db.classList.toggle('speaking', spk);
    if (UI.mode !== 'TITLE' && S()) renderToolbar();
  }

  var TYPE_FALLBACK = {
    normal: ['Thường', '#A8A77A'], fire: ['Lửa', '#EE8130'], water: ['Nước', '#6390F0'], grass: ['Cỏ', '#7AC74C'], electric: ['Điện', '#F7D02C'],
    ice: ['Băng', '#96D9D6'], fighting: ['Giác Đấu', '#C22E28'], poison: ['Độc', '#A33EA1'], ground: ['Đất', '#E2BF65'], flying: ['Bay', '#A98FF3'],
    psychic: ['Tâm Linh', '#F95587'], bug: ['Côn Trùng', '#A6B91A'], rock: ['Đá', '#B6A136'], ghost: ['Ma', '#735797'], dragon: ['Rồng', '#6F35FC'],
    dark: ['Bóng Tối', '#705746'], steel: ['Thép', '#B7B7CE'], fairy: ['Tiên', '#D685AD']
  };
  var TYPE_ORDER = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
  function TM(t) {
    var b = BAT(), m = b && b.TYPES_META && b.TYPES_META[t], f = TYPE_FALLBACK[t] || ['???', '#777'];
    return { id: t, name: (m && m.name) || f[0], color: (m && m.color) || f[1], icon: (m && m.icon) || '' };
  }
  function typeChip(t) { var m = TM(t); return '<span class="type-chip" style="background:' + m.color + '">' + (m.icon ? m.icon + ' ' : '') + esc(m.name) + '</span>'; }
  function typeChips(arr) { return (arr || []).map(typeChip).join(' '); }
  function tierChip(t) { return '<span class="tier-chip tier-' + esc(t) + '">Hạng ' + esc(t) + '</span>'; }
  function hpCls(p) { return p <= 0.2 ? 'low' : p <= 0.5 ? 'mid' : ''; }

  function abilityMeta(slug) {
    if (!slug) return { id: 'keen-eye', name: 'Tinh Mắt', desc: 'Giữ sự nhạy bén trong chiến đấu.' };
    var b = BAT();
    if (b && typeof b.getAbilityInfo === 'function') {
      var inf = b.getAbilityInfo(slug);
      if (inf) return inf;
    }
    if (b && b.ABILITIES && b.ABILITIES[slug]) return b.ABILITIES[slug];
    var pretty = String(slug).replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    return { id: slug, name: pretty, desc: 'Đặc tính bẩm sinh hỗ trợ chiến đấu.' };
  }
  function abilityBadge(slug) {
    var ab = abilityMeta(slug);
    return '<span class="ability-tag" title="' + esc(ab.desc || '') + '">✦ ' + esc(ab.name) + '</span>';
  }

  // Hình thu nhỏ dùng chung 3 bảng. Chỉ tải ảnh riêng cho thẻ lớn và màn xem hai mặt.
  function renderPokemonSpriteHTML(speciesId, sizePx, extraClass, back, atlasOnly) {
    var sp = SP(speciesId), meta = global.PKVN_ATLAS_META || { cols: 20, rows: 18, sheets: [] };
    var s = sizePx || 64, cls = 'pk-sprite' + (extraClass ? ' ' + extraClass : '');
    if (!sp || !sp.atlas) return '<span class="' + cls + '" style="width:' + s + 'px;height:' + s + 'px"></span>';
    var label = esc(sp.name + (back ? ' · Mặt sau' : ''));
    if (!atlasOnly && s > 68 && extraClass !== 'unknown') {
      return '<img class="' + cls + '" data-form="' + sp.id + '" data-face="' + (back ? 'b' : 'f') +
        '" alt="' + label + '" width="' + s + '" height="' + s + '" draggable="false" decoding="async" src="assets/forms/' +
        (back ? 'b' : 'f') + '/' + sp.id + '.png">';
    }
    var sheet = (back ? meta.backSheets : meta.sheets)[sp.atlas[0]] || '';
    return '<span class="' + cls + '" role="img" aria-label="' + label + '" style="width:' + s + 'px;height:' + s + 'px;background-image:url(\'' + sheet + '\');background-size:' + (meta.cols * 100) + '% ' + (meta.rows * 100) + '%;background-position:' + (sp.atlas[1] * 100 / (meta.cols - 1)) + '% ' + (sp.atlas[2] * 100 / (meta.rows - 1)) + '%"></span>';
  }
  // Nếu thiếu ảnh rời, dùng đúng ô và đúng mặt đã dựng sẵn trong bảng.
  doc.addEventListener('error', function (e) {
    var img = e.target;
    if (img.matches && img.matches('img.pk-sprite[data-form]')) {
      img.outerHTML = renderPokemonSpriteHTML(+img.dataset.form, +img.getAttribute('width'),
        img.className.replace('pk-sprite', '').trim(), img.dataset.face === 'b', true);
    }
  }, true);
  global.renderPokemonSpriteHTML = renderPokemonSpriteHTML;
  function spr(id, size, extra) { return renderPokemonSpriteHTML(id, size, extra); }
  function monSpr(mon, size, extra) { return renderPokemonSpriteHTML(mon.speciesId, size, (extra || '') + (mon.isShiny ? ' shiny' : '')); }
  function monName(mon) { var sp = SP(mon.speciesId); return mon.nickname || mon.name || (sp ? sp.name : '???'); }
  function monTypes(mon) { var sp = SP(mon.speciesId); return (mon.types && mon.types.length ? mon.types : (sp ? sp.types : ['normal'])); }
  function pad4(n) { return ('000' + n).slice(-4); }
  function barHTML(p, cls, extra) { return '<div class="bar ' + (cls || '') + ' ' + (extra || '') + '"><i style="width:' + clamp(p * 100, 0, 100).toFixed(1) + '%"></i></div>'; }
  function itemInfo(id) { return G().itemInfo(id); }

  /* ------------------------------- toast -------------------------------- */
  function toast(msg, kind) {
    var root = byId('toast-root');
    if (!root) return;
    var d = doc.createElement('div');
    d.className = 'toast ' + (kind || '') + (UI.modals.length ? ' in-panel' : '');
    d.innerHTML = msg;
    root.appendChild(d);
    while (root.children.length > 4) root.removeChild(root.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 3800);
  }
  UI.toast = toast;

  /* ------------------------------- modal -------------------------------- */
  function openModal(opts) {
    var root = byId('modal-root');
    if (opts.id) { for (var i = UI.modals.length - 1; i >= 0; i--) if (UI.modals[i].id === opts.id) closeModal(UI.modals[i]); }
    var back = doc.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML =
      '<div class="modal ' + (opts.size || 'lg') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h2 class="modal-title">' + (opts.title || '') + '</h2>' +
      (opts.headExtra || '') +
      '<button class="modal-close" data-a="modal_close" aria-label="Đóng">✕</button></div>' +
      (opts.tabs ? '<div class="tabs"></div>' : '') +
      '<div class="modal-body' + (opts.nopad ? ' nopad' : '') + '"></div>' +
      (opts.foot ? '<div class="modal-foot"></div>' : '') +
      '</div>';
    root.appendChild(back);
    var h = {
      id: opts.id || ('m' + Date.now()), el: back, onClose: opts.onClose, persistent: !!opts.persistent,
      body: $('.modal-body', back), tabsEl: $('.tabs', back), footEl: $('.modal-foot', back), titleEl: $('.modal-title', back),
      setBody: function (html) { this.body.innerHTML = html; },
      setTitle: function (t) { this.titleEl.innerHTML = t; },
      setFoot: function (html) { if (this.footEl) this.footEl.innerHTML = html; },
      close: function () { closeModal(this); }
    };
    back.__h = h; back.dataset.panel=h.id;
    back.addEventListener('mousedown', function (e) { if (e.target === back && !h.persistent) closeModal(h); });
    UI.modals.push(h); if (h.persistent) $('.modal-close',back).hidden = true;
    sfx('confirm');
    return h;
  }
  function closeModal(h) {
    if (!h || !h.el || !h.el.parentNode) return;
    h.el.parentNode.removeChild(h.el);
    var i = UI.modals.indexOf(h);
    if (i >= 0) UI.modals.splice(i, 1);
    if (typeof h.onClose === 'function') { try { h.onClose(); } catch (e) { if (global.console) console.error(e); } }
    sfx('cancel');
  }
  function topModal() { return UI.modals[UI.modals.length - 1] || null; }
  function closeAllModals() { while (UI.modals.length) closeModal(UI.modals[UI.modals.length - 1]); }
  function modalById(id) { for (var i = 0; i < UI.modals.length; i++) if (UI.modals[i].id === id) return UI.modals[i]; return null; }
  UI.openModal = openModal; UI.closeModal = closeModal; UI.closeAllModals = closeAllModals; UI.topModal = topModal; UI.modalById = modalById;

  function confirmBox(opts) {
    var h = openModal({ id: opts.id || 'confirm', title: opts.title || 'Xác nhận', size: 'sm', body: '', foot: true });
    h.setBody('<div style="white-space:pre-line">' + (opts.html || esc(opts.text || '')) + '</div>');
    h.setFoot('<button class="btn" data-a="modal_close">' + esc(opts.cancelLabel || 'Hủy') + '</button><button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-a="confirm_ok">' + esc(opts.okLabel || 'Đồng ý') + '</button>');
    h._ok = opts.onOk;
    return h;
  }
  UI.confirm = confirmBox;
  function infoBoxModal(title, html, okLabel) {
    var h = openModal({ id: 'info', title: title, size: 'sm', foot: true });
    h.setBody(html);
    h.setFoot('<button class="btn btn-primary" data-a="modal_close">' + esc(okLabel || 'Đã hiểu') + '</button>');
    return h;
  }
  UI.info = infoBoxModal;

  /* ----------------------------- hộp thoại NPC --------------------------- */
  var dialogActs = [];
  function showDialog(o) {
    var root = byId('dialog-root');
    dialogActs = o.actions || [{ label: 'Đóng', cls: 'btn-primary' }];
    var vr = null;
    if (o.voiceCue) {
      var vctx = { speaker: o.who || '', source: 'dialog', priority: 'high' };
      if (o.voiceCtx) {
        for (var vk in o.voiceCtx) if (Object.prototype.hasOwnProperty.call(o.voiceCtx, vk)) vctx[vk] = o.voiceCtx[vk];
      }
      vr = voice('speak', o.voiceCue, vctx);
    }
    var vMetaHTML = '';
    if (vr && vr.ok) {
      vMetaHTML = '<span class="dialog-voice-meta"><span class="dialog-voice-badge speaking" id="dialog-voice-badge">🎙️ ' + esc(vr.label) + '</span>' +
        '<button class="btn btn-sm" data-a="dialog_replay" title="Nghe lại câu thoại AI">🔊 Nghe lại</button></span>';
    } else if (o.voiceCue && voice('getMode') !== 'off' && !audio('isMuted')) {
      vMetaHTML = '<span class="dialog-voice-meta"><button class="btn btn-sm" data-a="dialog_replay" title="Nghe câu thoại AI">🔊 Nghe</button></span>';
    }
    root.innerHTML = '<div class="dialog-box glass"><div class="who"><span>' + esc(o.who || '') + (o.title ? '<small>' + esc(o.title) + '</small>' : '') + '</span>' + vMetaHTML + '</div>' +
      '<div class="say">' + (o.html || esc(o.say || '')) + '</div><div class="acts">' +
      dialogActs.map(function (a, i) { return '<button class="btn ' + (a.cls || '') + '" data-a="dialog_act" data-i="' + i + '"' + (a.disabled ? ' disabled' : '') + '>' + esc(a.label) + '</button>'; }).join('') +
      '</div></div>';
    sfx('click');
  }
  function closeDialog() { voice('stopIfSource', 'dialog'); var r = byId('dialog-root'); if (r) r.innerHTML = ''; dialogActs = []; }
  UI.showDialog = showDialog; UI.closeDialog = closeDialog;

  /* ======================================================================
     ĐĂNG KÝ HÀNH ĐỘNG (delegation toàn cục)
     ====================================================================== */
  var A = {}, I = {};
  UI.A = A; UI.I = I;

  doc.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!t || t.disabled) return;
    var fn = A[t.getAttribute('data-a')];
    if (typeof fn === 'function') {
      try { fn(t, e); } catch (err) { if (global.console) console.error('[PKVN_UI action ' + t.getAttribute('data-a') + ']', err); toast('Lỗi giao diện: ' + esc(err.message), 'bad'); }
    }
  });
  function onInputEvt(e) {
    var t = e.target.closest ? e.target.closest('[data-i]') : null;
    if (!t) return;
    // Đổi tiêu điểm sau khi nhập chữ không được vẽ lại danh sách ngay dưới tay người chơi.
    if (t.type === 'file' ? e.type !== 'change' : e.type !== 'input') return;
    var fn = I[t.getAttribute('data-i')];
    if (typeof fn === 'function') { try { fn(t, e); } catch (err) { if (global.console) console.error(err); } }
  }
  doc.addEventListener('input', onInputEvt);
  doc.addEventListener('change', onInputEvt);

  A.modal_close = function () { var m = topModal(); if (m && !m.persistent) closeModal(m); };
  A.confirm_ok = function () { var m = modalById('confirm'); if (m) { var f = m._ok; closeModal(m); if (f) f(); } };
  A.dialog_act = function (el) {
    var a = dialogActs[+el.getAttribute('data-i')];
    if (!a) return;
    if (a.keepOpen !== true) closeDialog();
    if (typeof a.fn === 'function') a.fn();
  };

  /* ======================================================================
     MÀN HÌNH KHỞI TẠO HÀNH TRÌNH (5 HỒ SƠ LƯU TRỮ)
     ====================================================================== */
  var T = { name: '', prov: 'P01', starter: 25, region: 'all', q: '', gen: 0 };
  var STARTER_GEN = {};
  (function () {
    var ids = [1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912];
    for (var i = 0; i < ids.length; i++) STARTER_GEN[ids[i]] = Math.floor(i / 3) + 1;
    STARTER_GEN[25] = 1;
  })();

  var hideBattleUI = function () { var b = byId('battle-overlay'); if (b) { b.classList.remove('show'); b.innerHTML = ''; } };
  UI.hideBattleUI = hideBattleUI;

  function showTitle() {
    UI.mode = 'TITLE';
    closeAllModals(); closeDialog();
    hideBattleUI();
    byId('hud').classList.add('hidden');
    byId('toast-root').replaceChildren();
    var el = byId('title-screen');
    el.classList.remove('hidden','setup'); T.region='all';
    var curSlot = G().getActiveSlot ? G().getActiveSlot() : 1;
    var sum = G().saveSummary(curSlot);
    var regions = global.PKVN_REGIONS || [];
    var v = global.Voyage, ic = v.icon;
    el.innerHTML = `<div class="title-wrap">
      ${v.cover(curSlot,sum)}
      <div class="setupbar">
        <button class="v-quiet" data-a="t_back">${ic('back')} Quay lại</button>
        <strong>Chuẩn bị khởi hành</strong>
        <button class="v-quiet" data-a="v_slots">${ic('save')} Hồ sơ ${curSlot} ${ic('down')}</button>
      </div>
      <div class="title-grid">
        <div class="panel">
          <h2>${ic('pin')} Nơi bắt đầu</h2>
          <div class="field"><label for="t-name">Tên huấn luyện viên</label><input id="t-name" class="input" data-i="t_name" maxlength="24" placeholder="Nhập tên của bạn" value="${esc(T.name)}" autocomplete="off"></div>
          <div class="v-filter">
            <input class="input" aria-label="Tìm tỉnh thành" data-i="t_search" placeholder="Tìm trong 64 tỉnh thành" value="${esc(T.q)}">
            <select class="input" id="t-regions" data-i="t_area" aria-label="Lọc theo vùng">
              <option value="all">Cả nước</option>
              ${regions.map(r=>`<option value="${r.id}">${esc(r.name)}</option>`).join('')}
            </select>
          </div>
          <div class="province-grid" id="t-provs"></div>
          <div class="prov-preview" id="t-prov-preview"></div>
        </div>
        <div class="panel">
          <h2>${ic('paw')} Bạn đồng hành</h2>
          <div class="starter-gens" id="t-gens"></div>
          <div class="starter-grid" id="t-starters"></div>
          <div class="prov-preview" id="t-starter-preview"></div>
        </div>
      </div>
      <div class="title-actions">
        <div class="voice-bar" id="t-voice-bar"><span class="vb-lbl">Thuyết minh</span>
          <div class="voice-chips">${voiceChipsHTML(voice('getMode') || 'auto', false)}</div>
          <button class="btn btn-sm" data-a="v_preview">Nghe thử</button>
        </div>
        <button class="btn qa-btn" data-a="t_qa" title="Bắt đầu với đội mạnh để tham gia giải thế giới">Chơi ở cấp Đại Sư</button>
        <button class="btn btn-primary btn-lg" data-a="t_start">Khởi hành ${ic('arrow')}</button>
      </div>
    </div>`;
    renderTitleParts();
    audio('playMusic', 'menu');
  }
  A.t_setup = function () {
    var page=byId('title-screen');
    page.classList.add('setup'); page.scrollTop=0;
    byId('t-name').focus({preventScroll:true});
  };
  A.t_back = function () { var t=byId('title-screen'); t.classList.remove('setup'); t.scrollTop=0; };
  function protectSlot(action) {
    return function () {
      var slot=G().getActiveSlot();
      if (!G().saveSummary(slot)) return action();
      confirmBox({title:'Ghi đè hồ sơ ' + slot + '?',text:'Tiến độ cũ sẽ mất. Bạn có thể quay lại để chọn hồ sơ trống.',danger:true,okLabel:'Ghi đè và chơi',onOk:action});
    };
  }
  A.t_slot = function (el) {
    var setup=byId('title-screen').classList.contains('setup');
    G().setActiveSlot(+el.getAttribute('data-s')); showTitle();
    if (setup) A.t_setup();
  };

  function renderTitleParts() { renderProvGrid(); renderProvPreview(); renderStarterGens(); renderStarterGrid(); renderStarterPreview(); }
  function renderProvGrid() {
    function fold(v){return v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');}
    var q = fold(T.q.trim()), list = (global.PKVN_PROVINCES || []).filter(function (p) {
      return (T.region === 'all' || p.regionId === T.region) && (!q || fold(p.name + ' ' + p.capital + ' ' + p.id).indexOf(q) >= 0);
    });
    var box = byId('t-provs'); if (!box) return;
    box.innerHTML = list.length ? list.map(p=>`<button class="prov-card${p.id===T.prov?' on':''}" data-a="t_prov" data-id="${p.id}">${esc(p.name)}${p.id===T.prov?global.Voyage.icon('tick'):''}</button>`).join('') : '<div class="empty">Không tìm thấy tỉnh phù hợp.</div>';
  }
  var BIOMES = { ancient_capital: 'Kinh Đô Cổ Kính', ancient_pagoda_mountain: 'Núi Chùa Linh Thiêng', karst_bay: 'Vịnh Đảo Đá Vôi', terraced_highland: 'Cao Nguyên Ruộng Bậc Thang', limestone_cave_forest: 'Rừng Đại Hang Động', imperial_citadel: 'Cố Đô Hoàng Thành', coastal_sand_island: 'Biển Đảo Cát Trắng', basalt_pine_plateau: 'Cao Nguyên Thông Đá Đỏ', metropolis_port: 'Đô Thị Cảng Biển', mekong_floating_wetland: 'Sông Nước Chợ Nổi Miền Tây' };
  function biomeName(b) { return BIOMES[b] || b || '—'; }

  function renderProvPreview() {
    var p = PV(T.prov), box = byId('t-prov-preview');
    if (!box || !p) return;
    var cups = (TOUR() && TOUR().getProvinceTournaments) ? TOUR().getProvinceTournaments(p.id) : [];
    var wp = p.wildPool || {};
    var nSp = ((wp.common || []).length + (wp.uncommon || []).length + (wp.rare || []).length + (wp.apex || []).length);
    box.innerHTML = `<h3>${esc(p.name)} <small>${esc(p.regionName)}</small></h3>
      <div class="row wrap">${typeChips(p.primaryTypes)} <b>${nSp} loài</b></div>
      <div>${esc((p.landmarks||[]).map(l=>l.name).join(' · '))}</div>
      <details><summary>Đặc sản và giải đấu</summary>${esc(biomeName(p.biome))} · ${esc(p.specialtyItem?.name)} · ${esc(p.cuisineItem?.name)}<br>${esc(cups.map(c=>c.name).join(' · '))}</details>`;
  }
  function renderStarterGens() {
    var box = byId('t-gens'); if (!box) return;
    var html = '<button class="region-tab' + (T.gen === 0 ? ' on' : '') + '" data-a="t_gen" data-g="0">Tất cả (28)</button>';
    for (var g = 1; g <= 9; g++) html += '<button class="region-tab' + (T.gen === g ? ' on' : '') + '" data-a="t_gen" data-g="' + g + '">Thế hệ ' + g + '</button>';
    box.innerHTML = html;
  }
  function renderStarterGrid() {
    var ids = [25].concat(G().STARTER_IDS.filter(id=>id!==25)).filter(function (id) { return !T.gen || STARTER_GEN[id] === T.gen; });
    var box = byId('t-starters'); if (!box) return;
    box.innerHTML = ids.map(function (id) {
      var sp = SP(id);
      return '<button class="starter-card' + (id === T.starter ? ' on' : '') + '" data-a="t_starter" data-id="' + id + '">' + spr(id, 68) + '<b>' + esc(sp.name) + '</b></button>';
    }).join('');
  }
  function renderStarterPreview() {
    var sp = SP(T.starter), box = byId('t-starter-preview'); if (!box || !sp) return;
    var abs = (sp.abilities || []).slice(0, 2).map(abilityBadge).join(' ');
    var stat=['Máu','Tấn công','Phòng thủ','Đặc công','Đặc thủ','Tốc độ'];
    box.innerHTML = `<div class="v-choice">${portraitButton(sp.id, 102)}
       <div><h3>${esc(sp.name)} <small>Cấp 5</small></h3><div class="row wrap">${typeChips(sp.types)}</div>
       <div class="row wrap">${abs}</div></div></div>
       <div class="v-stats">${sp.stats.map((n,i)=>`<span>${stat[i]} <b>${n}</b><i style="--n:${Math.min(n,100)}%"></i></span>`).join('')}</div>`;
  }
  I.t_area = function(el){T.region=el.value;renderProvGrid();};
  I.t_name = function (el) { T.name = el.value; };
  I.t_search = function (el) { T.q = el.value; renderProvGrid(); byId('t-provs').scrollTop=0; };
  A.t_prov = function (el) { T.prov = el.getAttribute('data-id'); sfx('click'); renderProvGrid(); renderProvPreview(); };
  A.t_gen = function (el) { T.gen = +el.getAttribute('data-g'); renderStarterGens(); renderStarterGrid(); };
  A.t_starter = function (el) { T.starter = +el.getAttribute('data-id'); sfx('click'); audio('playCry', T.starter); renderStarterGrid(); renderStarterPreview(); };
  A.t_start = function () {
    var nm = (byId('t-name') ? byId('t-name').value : T.name).trim();
    UI.act.startNewGame({ name: nm || 'Huấn Luyện Viên', provinceId: T.prov, starterId: T.starter });
  };
  A.t_qa = function () { UI.act.startQaDemo({ name: (byId('t-name') ? byId('t-name').value : T.name).trim() || 'Đại Sư Lạc Long', provinceId: T.prov }); };
  A.t_start=protectSlot(A.t_start); A.t_qa=protectSlot(A.t_qa);
  A.t_continue = function () { UI.act.continueGame(); };
  A.t_wipe = function () {
    var sl = G().getActiveSlot ? G().getActiveSlot() : 1;
    confirmBox({ title: 'Xóa Hồ sơ ' + sl + '?', text: 'Tiến trình ở Hồ sơ ' + sl + ' sẽ bị xóa vĩnh viễn (các hồ sơ khác giữ nguyên). Chắc chắn xóa?', danger: true, okLabel: 'Xóa hồ sơ ' + sl, onOk: function () { G().wipe(sl); showTitle(); toast('Đã xóa Hồ sơ ' + sl + '.', 'good'); } });
  };
  function hideTitle() { var el = byId('title-screen'); el.classList.add('hidden'); el.innerHTML = ''; }
  UI.showTitle = showTitle; UI.hideTitle = hideTitle;

  /* ======================================================================
     HUD CHÍNH V2.0 (Kèm Đàn Di Cư & Chỉ Dẫn Long Mạch)
     ====================================================================== */
  var WX_LABEL = { clear: '', rain: '🌧️ Mưa Rào', sun: '☀️ Nắng Gắt', sandstorm: '🌪️ Gió Cát', snow: '❄️ Sương Tuyết' };
  function showHUD() { byId('hud').classList.remove('hidden'); refreshHUD(); }
  function setMode(mode) {
    UI.mode = mode; if (mode === 'MAP') mapHover=null;
    var hud = byId('hud'), map = byId('map-panel'), hint = byId('hint-bar'), dpad = byId('dpad'), strip = byId('party-strip');
    if (mode === 'BATTLE') hud.classList.add('hidden');
    else if (mode !== 'TITLE') hud.classList.remove('hidden');
    map.classList.toggle('hidden', mode !== 'MAP');
    hint.classList.toggle('hidden', mode !== 'OVERWORLD');
    dpad.style.visibility = mode === 'OVERWORLD' ? 'visible' : 'hidden';
    strip.style.display = mode === 'MAP' ? 'none' : '';
    refreshHUD();
  }
  UI.setMode = setMode; UI.showHUD = showHUD;

  function refreshHUD() {
    var s = S();
    if (!s || UI.mode === 'TITLE') return;
    var g = G(), pv = PV(s.provinceId) || {};
    var bwx = g.getProvinceBattleWeather ? g.getProvinceBattleWeather(s, s.provinceId) : 'clear';
    global.Voyage.hud(s,pv,WX_LABEL[bwx]||'');
    var strip = byId('party-strip');
    strip.innerHTML = s.party.map(function (m, i) {
      var p = m.maxHp ? m.currentHp / m.maxHp : 0, held = m.heldItem ? itemInfo(m.heldItem).icon : '';
      return '<button class="party-card' + (i === 0 ? ' lead' : '') + (m.currentHp <= 0 ? ' fainted' : '') + '" data-a="open_team_mon" data-uid="' + esc(m.uid) + '" title="' + esc(monName(m)) + (i === 0 ? ' • Đang đi theo sau bạn' : '') + '">' +
        monSpr(m, 44) + '<div class="meta"><div class="nm">' + esc(monName(m)) + '</div><div class="row" style="gap:4px"><span class="lv">Cấp ' + m.level + '</span>' +
        '<span style="font-size:10.5px" class="dim tabnum">' + m.currentHp + '/' + m.maxHp + '</span></div>' + barHTML(p, hpCls(p), 'thin') + '</div>' +
        (held ? '<span class="held">' + held + '</span>' : '') + '</button>';
    }).join('');
    renderToolbar();
    if (UI.mode === 'MAP') renderMapPanel();
  }

  function renderToolbar() {
    var s = S(), qdone = 0; if(!s)return;
    try {
      var qs = G().questsOf(s.provinceId);
      for (var i = 0; i < qs.length; i++) { var pr = G().questProgress(s, qs[i]); if (pr.done && !pr.claimed) qdone++; }
    } catch (e) { /* bỏ qua */ }
    global.Voyage.toolbar(s,qdone);
  }
  UI.refreshHUD = refreshHUD;
  UI.renderToolbar = renderToolbar;

  A.hud_rest = function () { UI.act.rest(); };
  A.hud_quickheal = function () { UI.act.quickHeal(); };
  A.hud_sanctum = function () { if (UI.act.startApexSanctum) UI.act.startApexSanctum(S().provinceId); };
  A.hud_tour = function () { UI.openTournaments('open'); };
  A.tb_map = function () { UI.act.toggleMap(); };
  A.tb_sound = function () { var m = audio('toggleMute'); toast(m ? '🔇 Đã tắt âm thanh' : '🔊 Đã bật âm thanh'); refreshHUD(); };
  A.tb_voice = function () {
    audio('unlock');
    var nm = voice('cycleMode') || 'auto';
    var mt = voice('getModeMeta', nm) || { icon: '🎙️', fullLabel: nm };
    toast(mt.icon + ' Giọng lồng tiếng AI: <b>' + esc(mt.fullLabel) + '</b>', nm === 'off' ? '' : 'gold');
    syncVoiceUI();
  };
  A.v_mode = function (el) {
    audio('unlock');
    var m = el.getAttribute('data-m');
    voice('setMode', m);
    if (m !== 'off') voice('preview', m);
    syncVoiceUI();
  };
  A.v_preview = function () {
    audio('unlock');
    if (voice('getMode') === 'off') { toast('Đang tắt lồng tiếng — hãy chọn Tự động, Nữ hoặc Nam để nghe thử.', ''); return; }
    var r = voice('preview');
    if (r && r.ok) toast('🎙️ Đang phát thử: <b>' + esc(r.label) + '</b>', 'gold');
  };
  A.dialog_replay = function () { audio('unlock'); voice('replay'); };
  A.b_voice_cycle = function () { A.tb_voice(); };
  A.open_dex = function () { UI.openDex(); };
  A.open_quests = function () { UI.openQuests(); };
  A.open_story = function () { UI.openQuests(null, 'story'); };
  A.open_tour = function () { UI.openTournaments(); };
  A.open_team = function () { UI.openTeam('party'); };
  A.open_bag = function () { UI.openTeam('bag'); };
  A.open_shop_btn = function () { UI.openTeam('shop'); };
  A.open_team_mon = function (el) { UI.openTeam('party', el.getAttribute('data-uid')); };
  A.open_settings = function () { UI.openSettings(); };

  var mapHover = null;
  function renderMapPanel() {
    var s = S(), box = byId('map-panel'), pid = mapHover || s.provinceId, p = PV(pid);
    if (!p) return;
    var open = TOUR() && TOUR().getProvinceOpenStatus ? TOUR().getProvinceOpenStatus(pid, s.clock) : null;
    var km = pid === s.provinceId ? 0 : G().haversine(PV(s.provinceId), p);
    var obs = (G().getDailyOutbreaks ? G().getDailyOutbreaks(s) : []).filter(function (o) { return o.provinceId === pid; })[0];
    box.innerHTML = '<b>' + esc(p.name) + '</b> • ' + esc(p.regionName) + (p.hasAirport ? ' ✈️' : '') + (p.hasRailway ? ' 🚆' : '') +
      (pid === s.provinceId ? ' • <span class="green">📍 Bạn đang ở đây</span>' : ' • ≈ ' + km + ' km') +
      (open && open.hasOpenToday ? ' • <span class="gold">🏆 Đang mở giải</span>' : '') +
      (obs ? ' • <span class="cyan">🐾 Đàn di cư: ' + esc(obs.speciesName) + '</span>' : '') +
      (p.isSyndicateTarget && !(s.clearedSyndicate && s.clearedSyndicate[pid]) ? ' • <span class="red">⚡ Trụ Hắc Long Mạch</span>' : '') +
      '<div class="dim" style="font-size:11.8px">Nhấp vào tỉnh để chọn Đường bộ • Tàu hỏa Thống Nhất • Máy bay Nội địa</div>';
  }
  UI.setMapHover = function (pid) { mapHover = pid || null; if (UI.mode === 'MAP') renderMapPanel(); };

  /* ======================================================================
     DI CHUYỂN GIỮA CÁC TỈNH (Cân bằng Đường bộ • Tàu hỏa • Sân bay thật)
     ====================================================================== */
  function openTravel(pid) {
    var s = S(), g = G(), p = PV(pid);
    if (!p) return;
    var h = openModal({ id: 'travel', title: '🧭 Hành Trình tới ' + esc(p.name), size: 'md', foot: true });
    var lock = g.canTravel(s);
    var opts = pid === s.provinceId ? [] : g.travelOptions(s, s.provinceId, pid);
    var tours = TOUR() && TOUR().getProvinceTournaments ? TOUR().getProvinceTournaments(pid) : [];
    var openNow = TOUR() && TOUR().getProvinceOpenStatus ? TOUR().getProvinceOpenStatus(pid, s.clock) : null;
    var obs = (g.getDailyOutbreaks ? g.getDailyOutbreaks(s) : []).filter(function (o) { return o.provinceId === pid; })[0];
    var html = '<div class="row wrap">' + typeChips(p.primaryTypes) + '<span class="chip">Cấp ' + (p.recommendedLv ? p.recommendedLv.join('–') : '?') + '</span><span class="chip">' + esc(p.regionName) + '</span>' +
      (p.hasAirport ? '<span class="chip chip-cyan">✈️ Có Sân bay</span>' : '') + (p.hasRailway ? '<span class="chip chip-gold">🚆 Có Ga đường sắt</span>' : '') + '</div>' +
      '<p class="dim" style="margin:6px 0">🏛 ' + esc((p.landmarks || []).map(function (l) { return l.name; }).join(' • ')) + '<br>🍜 Ẩm thực: <b>' + esc(p.cuisineItem ? p.cuisineItem.name : '—') + '</b> • 🏺 Bảo vật: <b>' + esc(p.specialtyItem ? p.specialtyItem.name : '—') + '</b></p>';
    if (obs) html += '<div class="ok-green" style="margin-bottom:6px">🐾 Hôm nay có Đàn Di Cư <b>' + esc(obs.speciesName) + '</b> (tỷ lệ Shiny ×3) tại ' + esc(p.name) + '!</div>';
    if (openNow) html += openNow.hasOpenToday ? '<div class="ok-green">🏆 Hôm nay tỉnh này có giải đấu đang mở đăng ký!</div>' : '<div class="wait-amber">⏳ Giải đấu kế tiếp tại ' + esc(p.name) + ' sau ' + openNow.daysUntilNext + ' ngày.</div>';
    if (pid === s.provinceId) html += '<div class="empty">Bạn đang đứng tại tỉnh này rồi.</div>';
    else if (!lock.ok) html += '<div class="lock-red" style="margin:8px 0">🔒 ' + esc(lock.reason) + '</div>';
    else html += '<div class="section-title">Chọn phương tiện di chuyển</div>' + opts.map(function (o) {
      var can = s.money >= o.cost;
      return '<div class="route-card"><span class="ic">' + o.icon + '</span><div class="grow"><b>' + esc(o.label) + '</b><div class="dim" style="font-size:12.5px">' + esc(o.desc) + (o.mode === 'road' && o.path.length > 2 ? '<br>Lộ trình: ' + o.path.map(pvName).map(esc).join(' → ') : '') + '</div></div>' +
        '<div class="col" style="align-items:flex-end;gap:4px"><span class="chip">⏱ ' + o.slots + ' buổi</span><span class="chip">' + (o.cost ? '₫ ' + fmt(o.cost) : 'Miễn phí') + '</span>' +
        '<button class="btn btn-sm btn-primary" data-a="travel_go" data-id="' + pid + '" data-m="' + o.mode + '"' + (can ? '' : ' disabled') + '>' + (can ? 'Khởi hành' : 'Thiếu tiền') + '</button></div></div>';
    }).join('');
    html += (tours.length ? '<div class="section-title">Giải đấu tại ' + esc(p.name) + '</div>' + tours.map(function (t) { return '<div class="row" style="margin:3px 0">' + tierChip(t.tier) + '<span class="grow">' + esc(t.name) + '</span>' + typeChips(t.allowedTypes && t.allowedTypes.length < 18 ? t.allowedTypes : []) + '</div>'; }).join('') : '');
    h.setBody(html);
    h.setFoot('<button class="btn" data-a="travel_target" data-id="' + pid + '">🎯 Đặt làm mục tiêu</button><button class="btn" data-a="modal_close">Đóng</button>');
  }
  UI.openTravel = openTravel;
  A.open_travel = function (el) { openTravel(el.getAttribute('data-id')); };
  A.travel_go = function (el) { var id = el.getAttribute('data-id'), m = el.getAttribute('data-m'); closeAllModals(); UI.act.travel(id, m); };
  A.travel_target = function (el) { var s = S(); s.targetProvinceId = el.getAttribute('data-id'); toast('🎯 Đã đặt mục tiêu: ' + esc(pvName(s.targetProvinceId)), 'gold'); refreshHUD(); };

  /* ======================================================================
     MODAL 1 — POKÉDEX QUỐC GIA 1.025 LOÀI (Kèm Đặc tính & 8 Tiến hóa)
     ====================================================================== */
  var D = { q: '', type: '', gen: '', prov: '', status: '', rarity: '', sel: null, list: [], shown: 0, chunk: 120 };
  var STAT_NAMES = ['HP', 'Công', 'Thủ', 'Công ĐB', 'Thủ ĐB', 'Tốc Độ'];
  var TIER_VI = { common: 'Phổ Biến', rare: 'Hiếm', starter: 'Khởi Đầu', pseudo: 'Á Thần', legendary: 'Huyền Thoại', mythical: 'Thần Thoại' };
  var STONE_NAMES = {
    evo_stone: 'Đá Ngũ Hành', fire_stone: '🔥 Đá Hỏa Linh', water_stone: '💧 Đá Thủy Linh',
    thunder_stone: '⚡ Đá Lôi Linh', leaf_stone: '🍃 Đá Mộc Linh', ice_stone: '❄️ Đá Băng Linh',
    moon_stone: '🌙 Đá Nguyệt Quang', sun_stone: '☀️ Đá Nhật Quang', dawn_dusk_stone: '🔮 Đá Huyền Quang',
    link_cord: '🔗 Dây Liên Kết'
  };
  function statColor(v) { return v < 50 ? '#d9534f' : v < 80 ? '#e0812a' : v < 110 ? '#e0c030' : v < 140 ? '#5cb85c' : '#2bc4d9'; }

  function evoLabel(e) {
    if (STONE_NAMES[e.trigger]) return STONE_NAMES[e.trigger];
    if (e.trigger === 'friendship') {
      var tod = e.timeOfDay === 'day' ? ' (Ban ngày)' : (e.timeOfDay === 'night' ? ' (Ban đêm)' : '');
      var mv = e.requireMoveType ? ' + Chiêu Tiên' : '';
      return '❤ Thân mật ≥ ' + (e.minFriendship || 160) + tod + mv;
    }
    if (e.trigger === 'level') {
      var tod2 = e.timeOfDay === 'day' ? ' • Ngày' : (e.timeOfDay === 'night' ? ' • Đêm' : '');
      return 'Lv ' + (e.minLv || '?') + tod2;
    }
    return e.trigger;
  }

  UI.openDex = function (id) {
    D.sel = id || D.sel || S().party[0]?.speciesId || 1;
    var h = openModal({ id: 'dex', title: '📖 Pokédex Quốc Gia Việt Nam — <span class="gold tabnum" id="dex-title-count"></span>', size: 'lg', nopad: true });
    var provOpts = '<option value="">Mọi tỉnh thành</option>' + (global.PKVN_PROVINCES || []).map(function (p) { return '<option value="' + p.id + '">' + p.id + ' • ' + esc(p.name) + '</option>'; }).join('');
    var typeOpts = '<option value="">Mọi hệ (18)</option>' + TYPE_ORDER.map(function (t) { return '<option value="' + t + '">' + esc(TM(t).name) + '</option>'; }).join('');
    var genOpts = '<option value="">Mọi thế hệ</option>' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (g) { return '<option value="' + g + '">Thế hệ ' + g + '</option>'; }).join('');
    h.setBody(
      '<div class="dex-layout" id="dex-layout"><div class="dex-left">' +
      '<div class="dex-filters">' +
      '<input class="input" id="dex-q" data-i="dex_f" data-k="q" placeholder="🔍 Tên hoặc số (vd: Eevee, 133)" value="' + esc(D.q) + '">' +
      '<select class="input" data-i="dex_f" data-k="type">' + typeOpts + '</select>' +
      '<select class="input" data-i="dex_f" data-k="gen">' + genOpts + '</select>' +
      '<select class="input" data-i="dex_f" data-k="prov">' + provOpts + '</select>' +
      '<select class="input" data-i="dex_f" data-k="status"><option value="">Mọi trạng thái</option><option value="caught">✅ Đã thu phục</option><option value="seen">👁 Đã chạm trán</option><option value="unknown">❔ Chưa gặp</option></select>' +
      '<select class="input" data-i="dex_f" data-k="rarity"><option value="">Mọi bậc hiếm</option><option value="legendary">Huyền Thoại</option><option value="mythical">Thần Thoại</option><option value="lm">Huyền Thoại + Thần Thoại</option><option value="pseudo">Á Thần</option><option value="starter">Khởi Đầu</option><option value="rare">Hiếm</option></select>' +
      '</div><div class="dex-summary" id="dex-sum"></div><div class="dex-grid" id="dex-grid"></div></div>' +
      '<div class="dex-detail" id="dex-detail"></div></div>');
    ['type', 'gen', 'prov', 'status', 'rarity'].forEach(function (k) { var el = $('[data-k="' + k + '"]', h.el); if (el) el.value = D[k]; });
    var grid = byId('dex-grid');
    grid.addEventListener('scroll', function () { if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 400) dexAppend(); });
    dexFilter();
    dexDetail(D.sel);
  };
  I.dex_f = function (el) { D[el.getAttribute('data-k')] = el.value; dexFilter(); };
  A.dex_reset = function () { D.q = D.type = D.gen = D.prov = D.status = D.rarity = ''; var h = modalById('dex'); if (h) { $$('.dex-filters .input', h.el).forEach(function (e) { e.value = ''; }); } dexFilter(); };

  function dexFilter() {
    var s = S(), list = global.PKVN_POKEMON_1025 || [], q = D.q.trim().toLowerCase(), qn = /^#?\d+$/.test(q) ? parseInt(q.replace('#', ''), 10) : null;
    var hab = global.PKVN_SPECIES_HABITATS || {}, provSet = null;
    if (D.prov) { provSet = {}; for (var k in hab) { if (hab[k].indexOf(D.prov) >= 0) provSet[k] = true; } }
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (qn != null) { if (p.id !== qn) continue; } else if (q && (p.name + ' ' + p.slug + ' ' + p.jaName).toLowerCase().indexOf(q) < 0) continue;
      if (D.type && p.types.indexOf(D.type) < 0) continue;
      if (D.gen && p.gen !== +D.gen) continue;
      if (provSet && !provSet[p.id]) continue;
      if (D.status && G().dexStatus(s, p.id) !== D.status) continue;
      if (D.rarity === 'lm') { if (p.tier !== 'legendary' && p.tier !== 'mythical') continue; }
      else if (D.rarity && p.tier !== D.rarity) continue;
      out.push(p);
    }
    D.list = out; D.shown = 0;
    var grid = byId('dex-grid'); if (!grid) return;
    grid.innerHTML = ''; grid.scrollTop = 0;
    dexAppend();
    var caught = s.caughtCount, seen = 0;
    for (var kk in s.pokedex.seen) seen++;
    var sum = byId('dex-sum'), tc = byId('dex-title-count');
    if (tc) tc.textContent = caught + ' / 1.025';
    if (sum) sum.innerHTML = '<span>Hiển thị <b class="tabnum">' + fmt(out.length) + '</b> loài</span><span>✅ <b class="tabnum">' + caught + '</b> thu phục</span><span>👁 <b class="tabnum">' + seen + '</b> đã gặp</span><span class="gold">' + esc(G().dexTitle(caught)) + '</span>' +
      '<button class="btn btn-sm btn-ghost right" data-a="dex_reset">Xóa bộ lọc</button>';
  }
  function dexAppend() {
    var grid = byId('dex-grid'); if (!grid) return;
    var s = S(), from = D.shown, to = Math.min(D.list.length, from + D.chunk);
    if (from >= to) { if (!D.list.length) grid.innerHTML = '<div class="empty" style="grid-column:1/-1">Không có loài nào khớp bộ lọc.</div>'; return; }
    var old = $('.dex-more', grid); if (old) old.parentNode.removeChild(old);
    var html = '';
    for (var i = from; i < to; i++) {
      var p = D.list[i], st = G().dexStatus(s, p.id);
      html += '<button class="dex-cell' + (p.id === D.sel ? ' sel' : '') + (p.tier === 'legendary' || p.tier === 'mythical' ? ' legend' : '') + '" data-a="dex_sel" data-id="' + p.id + '">' +
        '<span class="st">' + (st === 'caught' ? '✅' : st === 'seen' ? '👁' : '') + '</span>' + spr(p.id, 64, st === 'unknown' ? 'unknown' : '') +
        '<span class="no">#' + pad4(p.id) + '</span><span class="nm">' + esc(p.name) + '</span></button>';
    }
    D.shown = to;
    var tmp = doc.createElement('div'); tmp.innerHTML = html;
    while (tmp.firstChild) grid.appendChild(tmp.firstChild);
    if (to < D.list.length) { var more = doc.createElement('div'); more.className = 'dex-more'; more.textContent = 'Cuộn xuống để xem thêm (' + (D.list.length - to) + ' loài nữa)…'; grid.appendChild(more); }
  }
  A.dex_sel = function (el) {
    var id = +el.getAttribute('data-id');
    sfx('click'); audio('playCry', id);
    D.sel = id;
    $$('.dex-cell.sel').forEach(function (c) { c.classList.remove('sel'); });
    var c = $('.dex-cell[data-id="' + id + '"]'); if (c) c.classList.add('sel');
    dexDetail(id);
    byId('dex-detail').scrollTop = 0;
    var lay = byId('dex-layout'); if (lay) lay.classList.add('show-detail');
  };
  A.dex_back = function () { var lay = byId('dex-layout'); if (lay) lay.classList.remove('show-detail'); };
  function evoNode(id, cur) {
    var sp = SP(id), st = G().dexStatus(S(), id);
    return '<button class="evo-node' + (id === cur ? ' cur' : '') + '" data-a="dex_sel" data-id="' + id + '">' + spr(id, 50, st === 'unknown' ? 'unknown' : '') + '<div>' + esc(sp.name) + '</div></button>';
  }
  function evoTree(id, cur, depth) {
    var sp = SP(id), html = '<div class="evo-tree">' + evoNode(id, cur);
    if (sp.evoTo && sp.evoTo.length && depth < 6) {
      html += '<div class="evo-branches">' + sp.evoTo.map(function (e) { return '<div class="evo-branch"><div class="evo-arrow">➜<br>' + esc(evoLabel(e)) + '</div>' + evoTree(e.id, cur, depth + 1) + '</div>'; }).join('') + '</div>';
    }
    return html + '</div>';
  }
  function portraitButton(id, size, shiny) {
    var p = SP(id);
    if (!p) return spr(id, size);
    var title = 'Phóng to ' + esc(p.name);
    return `<button type="button" class="pk-lens" data-a="pk_show" data-id="${id}" aria-label="${title}" title="${title}" aria-haspopup="dialog">
      ${spr(id, size, shiny ? 'shiny' : '')}
      <span>${global.Voyage.icon('seek')}${size >= 140 ? 'Phóng to' : ''}</span>
    </button>`;
  }

  // Tính hướng bề mặt một lần cho mỗi mặt. Vẽ lại theo vị trí nguồn sáng khi người chơi tương tác.
  async function portraitLight(stage, img) {
    if (location.protocol === 'file:' || !img || !img.decode) return;
    const depth = new Image();
    depth.src = 'assets/relief/' + img.dataset.face + '/' + img.dataset.form + '.png';
    try { await Promise.all([img.decode(), depth.decode()]); } catch (_) { return; }
    if (!stage.isConnected || !img.isConnected) return;
    const canvas = doc.createElement('canvas'), n = img.naturalWidth;
    canvas.width = canvas.height = n;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(depth, 0, 0, n, n);
    const d = ctx.getImageData(0, 0, n, n).data;
    ctx.clearRect(0, 0, n, n);
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, n, n), out = pixels.data, base = out.slice();
    const nx = new Float32Array(n*n), ny = new Float32Array(n*n);
    for (let i = 2*n; i < n*n - 2*n; i++) {
      const k = i*4;
      if (!out[k+3]) continue;
      const dx = (d[k-8] - d[k+8]) * .043, dy = (d[k-8*n] - d[k+8*n]) * .043;
      const inv = 1 / Math.sqrt(1 + dx*dx + dy*dy);
      nx[i] = dx * inv;
      ny[i] = dy * inv;
    }
    canvas.className = img.className;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', img.alt);
    img.replaceWith(canvas);
    return (x, y) => {
      for (let i = 0, k = 0; i < n*n; i++, k += 4) {
        if (!out[k+3]) continue;
        const diffuse = nx[i] * x + ny[i] * y, gloss = Math.max(diffuse, 0);
        const gain = 1 + diffuse * .19, glint = gloss * gloss * 20;
        out[k]   = base[k]   * gain + glint;
        out[k+1] = base[k+1] * gain + glint;
        out[k+2] = base[k+2] * gain + glint;
      }
      ctx.putImageData(pixels, 0, 0);
    };
  }

  A.pk_show = function (el) {
    const id = +el.dataset.id, p = SP(id);
    const choosing = el.closest('#t-starter-preview') && T.starter === id;
    if (!p || (!choosing && (!S() || G().dexStatus(S(), id) === 'unknown'))) return;
    let raf = 0, face = 'f', x = 0, y = 0, startX = null, viewer3d = null;
    const has3d = !!(global.PKVN_MODELS_3D && global.PKVN_MODELS_3D.has(id) && global.PKVN_GLB_VIEWER);
    const shiny = !!$('.shiny', el), title = esc(p.name) + (shiny ? ' ✦' : '');
    const h = openModal({
      id: 'portrait', size: 'sm',
      title: `<small class="tabnum">#${pad4(id)}</small> ${title}`,
      onClose() {
        cancelAnimationFrame(raf);
        if (viewer3d) { viewer3d.destroy(); viewer3d = null; }
        if (el.isConnected) el.focus({preventScroll:true});
      }
    });
    h.el.style.setProperty('--pk-tone', TM(p.types[0]).color);
    $('.modal', h.el).setAttribute('aria-label', p.name);
    const dimensions = [(p.heightDm / 10).toLocaleString('vi-VN') + ' m', (p.weightHg / 10).toLocaleString('vi-VN') + ' kg'].join('  ·  ');
    h.setBody(`<div class="pk-stage" title="Rê để đổi hướng chiếu sáng, vuốt ngang để đổi mặt">
        <div class="pk-podium">
          <div data-view="f">${spr(id,384,shiny ? 'shiny' : '')}</div>
          <div data-view="b" hidden>${renderPokemonSpriteHTML(id,384,shiny ? 'shiny' : '',true)}</div>
          ${has3d ? '<div data-view="3d" class="pk-3d-host" hidden></div>' : ''}
        </div>
      </div>
      <div class="pk-tag">${typeChips(p.types)}<span>${dimensions}</span></div>
      <div class="pk-controls">
        <div role="group" aria-label="Góc nhìn">
          <button data-side="f" aria-pressed="true">Mặt trước</button>
          <button data-side="b" aria-pressed="false">Mặt sau</button>
          ${has3d ? '<button data-side="3d" aria-pressed="false">3D 360°</button>' : ''}
        </div>
        <button class="pk-cry" aria-label="Nghe tiếng kêu" title="Nghe tiếng kêu">${global.Voyage.icon('sound')}</button>
      </div>`);
    const stage = $('.pk-stage', h.body), sides = $$('[data-side]', h.body), views = $$('[data-view]', h.body);
    const host3d = has3d ? $('[data-view="3d"]', h.body) : null;
    const lights = {};
    function draw() {
      raf = 0;
      stage.style.setProperty('--light-x', (50 + x*18) + '%');
      stage.style.setProperty('--light-y', (46 + y*18) + '%');
      if (face !== '3d' && lights[face]) lights[face](x, y);
    }
    function light(dx, dy) {
      const den = Math.max(1, Math.hypot(dx, dy));
      x = dx / den;
      y = dy / den;
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function show(side) {
      if (side === face) return;
      if (side === '3d' && !has3d) return;
      face = side;
      views.forEach(view => {view.hidden = view.dataset.view !== side;});
      sides.forEach(btn => btn.setAttribute('aria-pressed', btn.dataset.side === side));
      stage.classList.toggle('is-3d', side === '3d');
      if (side === '3d') {
        if (!viewer3d && host3d) {
          viewer3d = global.PKVN_GLB_VIEWER.mount(host3d, id, { shiny: shiny });
        }
      } else if (viewer3d) {
        viewer3d.destroy();
        viewer3d = null;
      }
      light(0, 0);
      sfx('click');
    }
    for (const view of views) {
      if (view.dataset.view === '3d') continue;
      portraitLight(stage, $('img', view)).then(fn => {
        if (fn && stage.isConnected) {
          lights[view.dataset.view] = fn;
          if (view.dataset.view === face) light(x, y);
        }
      });
    }
    $('.pk-cry', h.body).onclick = () => audio('playCry', id);
    sides.forEach(btn => {btn.onclick = () => show(btn.dataset.side);});
    stage.onpointerdown = e => {
      if (face === '3d') return;
      startX = e.clientX; stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove = e => {
      if (face === '3d') return;
      const r = stage.getBoundingClientRect();
      light((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    };
    stage.onpointerup = e => {
      if (face === '3d') return;
      if (startX !== null && Math.abs(e.clientX - startX) > 48) show(face === 'f' ? 'b' : 'f');
      startX = null; light(0, 0);
    };
    stage.onpointerleave = stage.onpointercancel = () => {startX = null; light(0, 0);};
    // Danh sách nút đổi theo góc xem.
    h.el.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const order = has3d ? ['f', 'b', '3d'] : ['f', 'b'];
        const curIdx = order.indexOf(face);
        const nxt = order[(curIdx + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length];
        show(nxt);
        const nb = sides.find(b => b.dataset.side === nxt);
        if (nb) nb.focus();
        e.preventDefault();
      } else if (e.key === 'Tab') {
        const buttons = $$('button',h.el).filter(b=>!b.disabled&&b.getClientRects().length);
        const index = buttons.indexOf(doc.activeElement) + (e.shiftKey ? -1 : 1);
        buttons[(index + buttons.length) % buttons.length].focus();
        e.preventDefault();
      }
    };
    sides[0].focus({preventScroll:true});
  };

  function dexDetail(id) {
    var box = byId('dex-detail'), p = SP(id), s = S(); if (!box || !p) return;
    var st = G().dexStatus(s, id), root = id, guard = 0;
    while (SP(root).evoFrom && guard++ < 6) root = SP(root).evoFrom;
    var hab = (global.PKVN_SPECIES_HABITATS || {})[id] || [];
    var bars = p.stats.map(function (v, i) {
      return '<div class="stat-line"><span>' + STAT_NAMES[i] + '</span><div class="bar thin"><i style="width:' + clamp(v / 255 * 100, 2, 100).toFixed(1) + '%;background:' + statColor(v) + '"></i></div><span>' + v + '</span></div>';
    }).join('');
    var absHtml = (p.abilities || []).map(function (a) {
      var ab = abilityMeta(a);
      return '<div class="chip chip-violet" style="white-space:normal;border-radius:8px;padding:4px 8px"><b>✦ ' + esc(ab.name) + ':</b> ' + esc(ab.desc || '') + '</div>';
    }).join('');
    box.innerHTML =
      '<button class="btn btn-sm dex-back" data-a="dex_back" style="margin-bottom:8px">◀ Về danh sách</button>' +
      '<div class="dex-hero">' + (st === 'unknown' ? spr(id, 140, 'unknown') : portraitButton(id, 140)) + '<div><div class="dim tabnum">#' + pad4(id) + ' • Thế hệ ' + p.gen + '</div><h3>' + esc(p.name) + '</h3>' +
      '<div class="dim" style="font-size:12.5px">' + esc(p.genus) + ' • ' + esc(p.jaName) + '</div>' +
      '<div class="row wrap" style="margin-top:6px">' + typeChips(p.types) + '<span class="chip">' + esc(TIER_VI[p.tier] || p.tier) + '</span>' +
      '<span class="chip">' + (st === 'caught' ? '✅ Đã thu phục' : st === 'seen' ? '👁 Đã chạm trán' : '❔ Chưa gặp') + '</span></div></div></div>' +
      '<div class="section-title">Đặc Tính Bẩm Sinh (Abilities)</div><div class="col" style="gap:4px">' + absHtml + '</div>' +
      '<div class="section-title">Chỉ số gốc • BST <span class="gold tabnum">' + p.bst + '</span></div>' + bars +
      '<div class="row wrap dim" style="font-size:12px;margin-top:6px"><span class="chip">Tỷ lệ bắt ' + p.catchRate + '/255</span><span class="chip">Cao ' + (p.heightDm / 10).toFixed(1) + ' m</span><span class="chip">Nặng ' + (p.weightHg / 10).toFixed(1) + ' kg</span></div>' +
      '<div class="section-title">Chuỗi tiến hóa chuẩn nguyên bản</div>' + evoTree(root, id, 0) +
      '<div class="section-title">Phân bố tại Việt Nam (' + hab.length + ' tỉnh)</div>' +
      (hab.length ? '<div class="habitat-list">' + hab.map(function (pid) {
        return '<button class="habitat-chip' + (pid === s.provinceId || pid === s.targetProvinceId ? ' here' : '') + '" data-a="dex_target" data-id="' + pid + '">' + (pid === s.targetProvinceId ? '🎯 ' : '') + esc(pvName(pid)) + (pid === s.provinceId ? ' • ở đây' : '') + '</button>';
      }).join('') + '</div>' +
        (s.targetProvinceId && hab.indexOf(s.targetProvinceId) >= 0 ? '<div class="row" style="margin-top:6px"><button class="btn btn-sm btn-primary" data-a="open_travel" data-id="' + s.targetProvinceId + '">🧭 Lộ trình tới ' + esc(pvName(s.targetProvinceId)) + '</button></div>' : '')
        : '<div class="muted">Chưa ghi nhận nơi sinh sống.</div>');
  }
  A.dex_target = function (el) { var s = S(), pid = el.getAttribute('data-id'); s.targetProvinceId = pid; toast('🎯 Đã đặt mục tiêu đến <b>' + esc(pvName(pid)) + '</b>', 'gold'); refreshHUD(); dexDetail(D.sel); };

  /* ======================================================================
     MODAL 2 — SỔ NHIỆM VỤ 768 + BIÊN NIÊN SỬ 8 CHƯƠNG LONG MẠCH + BÍ CẢNH
     ====================================================================== */
  var QS = { tab: 'prov', pid: null, filter: 'all' };
  var QTYPE_VI = {
    VISIT_LANDMARK: 'Khảo sát địa danh', CULTURE_QUIZ: 'Vấn đáp văn hóa', CAPTURE_TYPE: 'Sinh thái làng nghề',
    CAPTURE_SPECIES: 'Săn tìm loài quý', WIN_WILD_BATTLES: 'Tuần tra thực địa', NIGHT_INVESTIGATION: 'Điều tra bóng đêm',
    WEATHER_EXPEDITION: 'Thám hiểm mùa vụ', RELIC_PUZZLE: 'Giải ấn cổ tự', SURVEY_TEAM_TYPE: 'Đội hình bản địa',
    COOK_SPECIALTY: 'Ẩm thực gắn kết', EVOLVE_OR_TRAIN: 'Tôi luyện ý chí', TEACH_TM_OR_DOJO: 'Võ đường & Bí kíp',
    LOCAL_TRAINER_DUEL: 'Tỉ thí cao thủ', RIVAL_ENCOUNTER: 'Hội ngộ đồng hành', DARK_SYNDICATE_BATTLE: 'Phá trụ Hắc Long Mạch',
    ENTER_PROVINCE_TOURNAMENT: 'Ghi danh võ đài', WIN_PROVINCE_TOURNAMENT: 'Đăng quang cúp tỉnh',
    GUARDIAN_BOSS_DUEL: 'Thủ Lĩnh Hộ Vệ Tỉnh', APEX_SANCTUM_SEAL: 'Bí Cảnh Thần Thú 2 Pha'
  };
  function questGoal(q) {
    var t = q.target || {}, n = t.count || 1, ty = t.pokemonType ? TM(t.pokemonType).name : '';
    switch (q.type) {
      case 'CULTURE_QUIZ': return 'Trả lời đúng câu hỏi Vấn đáp Văn hóa – Lịch sử ' + pvName(q.provinceId);
      case 'CAPTURE_TYPE': return 'Thu phục ' + n + ' Pokémon hệ ' + ty;
      case 'CAPTURE_SPECIES': var sp = SP(t.speciesId); return 'Thu phục ' + n + ' cá thể ' + (sp ? sp.name : '#' + t.speciesId);
      case 'WIN_WILD_BATTLES':
      case 'WEATHER_EXPEDITION': return 'Thắng ' + n + ' trận thực địa dưới khí hậu vùng miền';
      case 'NIGHT_INVESTIGATION': return 'Tuần tra thắng ' + n + ' điểm hoang dã (Hoàng hôn/Đêm tính ×2)';
      case 'VISIT_LANDMARK': return 'Ghé thăm ' + (q.landmarkName || 'địa danh') + ' trên Thực Địa 2.5D';
      case 'RELIC_PUZZLE': return 'Đến ' + (q.landmarkName || 'cổ tự') + ' kích hoạt bia cổ cộng hưởng';
      case 'COOK_SPECIALTY': return 'Thưởng thức món Đặc sản tỉnh hoặc mang ' + n + ' Pokémon hệ ' + ty;
      case 'SURVEY_TEAM_TYPE': return 'Mang ' + n + ' Pokémon hệ ' + ty + ' trong đội hình';
      case 'EVOLVE_OR_TRAIN':
      case 'TEACH_TM_OR_DOJO': return 'Lên cấp, tiến hóa, học Bí kíp TM hoặc bồi dưỡng Võ đường EV';
      case 'LOCAL_TRAINER_DUEL':
      case 'RIVAL_ENCOUNTER':
      case 'DARK_SYNDICATE_BATTLE': return 'Đánh bại ' + (t.duelOpponent ? t.duelOpponent.name : 'đối thủ') + (t.duelOpponent ? ' (Lv ' + t.duelOpponent.level + ')' : '');
      case 'ENTER_PROVINCE_TOURNAMENT': return 'Ghi danh dự kỳ giải đấu tại ' + pvName(t.provinceId || q.provinceId);
      case 'WIN_PROVINCE_TOURNAMENT': return 'Giành ngôi Vô địch giải đấu tại ' + pvName(t.provinceId || q.provinceId);
      case 'GUARDIAN_BOSS_DUEL': return 'Đánh bại Thủ Lĩnh ' + (t.duelOpponent ? t.duelOpponent.name : '') + ' nhận Ấn Chương & Tín Vật Địa Linh';
      case 'APEX_SANCTUM_SEAL': var ap = SP(t.apexSpeciesId); return 'Khai mở Bí Cảnh 2 Pha: Phá Khiên Linh Khí & chinh phục Thần Thú ' + (ap ? ap.name : '');
      default: return q.title;
    }
  }
  function rewardChips(rw) {
    var out = [];
    if (rw.money) out.push('<span class="chip">₫ ' + fmt(rw.money) + '</span>');
    if (rw.ratingPts) out.push('<span class="chip">⭐ +' + rw.ratingPts + '</span>');
    (rw.items || []).forEach(function (i) { var it = itemInfo(i.id); out.push('<span class="chip">' + esc(it.icon || '📦') + ' ' + esc(it.name) + ' ×' + (i.qty || 1) + '</span>'); });
    if (rw.bonusPokemonId) { var sp = SP(rw.bonusPokemonId); out.push('<span class="chip chip-gold">🎁 ' + (sp ? esc(sp.name) : '#' + rw.bonusPokemonId) + '</span>'); }
    if (rw.badgeProvinceId) out.push('<span class="chip chip-violet">🏅 Ấn Chương ' + esc(pvName(rw.badgeProvinceId)) + '</span>');
    return out.join('');
  }

  UI.openQuests = function (pid, tab) {
    var s = S();
    QS.pid = pid || s.provinceId;
    if (tab) QS.tab = tab;
    openModal({ id: 'quests', title: '📜 Sổ Nhiệm Vụ 64 Tỉnh & Biên Niên Sử Long Mạch Đất Việt', size: 'lg', nopad: true });
    renderQuests();
  };

  function renderStoryChaptersHTML() {
    var s = S(), g = G(), spg = g.getStoryProgress(s);
    var spirits = global.PKVN_SPIRIT_RESONANCE || {};
    return '<div class="world-hero" style="margin-bottom:12px"><h2>🐉 Thiên Sử Thi 8 Chương: Hành Trình Long Mạch & Tứ Bất Tử</h2>' +
      '<div class="dim" style="margin-top:4px">Hội Hắc Long Mạch đang âm mưu cắm Trụ Nhiễu Loạn tại 8 huyệt đạo lớn từ Đỉnh Tản Viên, Vịnh Hạ Long, Hang Sơn Đoòng tới Quần đảo Hoàng Sa – Trường Sa và Đất Mũi Cà Mau. Hoàn thành nhiệm vụ từng vùng để mở khóa <b>Ấn Cộng Hưởng Linh Khí</b> dùng trong chiến đấu!</div></div>' +
      '<div class="chapter-grid">' + spg.chapters.map(function (it) {
        var ch = it.chapter, spInfo = spirits[ch.regionId] || {};
        return '<div class="chapter-card' + (it.completed ? ' done' : '') + '">' +
          '<div class="row wrap"><span class="chip chip-gold">Chương ' + ch.chapter + '/8</span><span class="chip">' + esc(ch.regionName) + '</span>' +
          (it.completed ? '<span class="ok-green right">✔ Đã khôi phục Long Mạch</span>' : '<span class="wait-amber right">Đang diễn ra</span>') + '</div>' +
          '<h3>' + esc(ch.title) + '</h3>' +
          '<div class="gold" style="font-size:12.2px">✦ ' + esc(ch.mythTheme) + '</div>' +
          '<div class="dim" style="font-size:12.8px">' + esc(ch.synopsis) + '</div>' +
          '<div class="row wrap"><span class="chip">🏅 Ấn Chương vùng trọng điểm: <b>' + it.badgesInKey + '/' + it.keyTotal + '</b></span>' +
          '<span class="chip">⚡ Đã phá Trụ Hắc Long: <b>' + it.syndicateDone + '/' + it.syndicateTotal + '</b></span></div>' +
          '<div class="' + (it.spiritUnlocked ? 'ok-green' : 'muted') + '" style="font-size:12px">🐉 <b>' + esc(spInfo.name || ch.rewardSpiritName) + ':</b> ' + esc(spInfo.desc || '') + (it.spiritUnlocked ? ' <b>(ĐÃ MỞ KHÓA TRONG TRẬN)</b>' : ' (Cần 1 Ấn Chương hoặc phá 1 Trụ Hắc Long trong vùng)') + '</div>' +
          '<div class="row wrap" style="margin-top:2px">' + (ch.keyProvinces || []).map(function (kp) {
            var hasB = s.badges.indexOf(kp) >= 0;
            return '<button class="btn btn-sm' + (kp === ch.syndicateTargetProvince && !s.clearedSyndicate[kp] ? ' btn-danger' : '') + '" data-a="q_jump_prov" data-id="' + kp + '">' + (hasB ? '🏅 ' : '📍 ') + esc(pvName(kp)) + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
  }

  function renderQuests() {
    var h = modalById('quests'); if (!h) return;
    var s = S(), g = G(), pid = QS.pid, pv = PV(pid) || {}, list = g.questsOf(pid), st = g.questStats(s);
    var tabsHTML = '<div class="tabs"><button class="tab' + (QS.tab === 'prov' ? ' on' : '') + '" data-a="q_tab" data-t="prov">📜 Nhiệm Vụ Tỉnh & Bí Cảnh (' + list.length + ')</button>' +
      '<button class="tab' + (QS.tab === 'story' ? ' on' : '') + '" data-a="q_tab" data-t="story">🐉 Biên Niên Sử 8 Chương Long Mạch</button></div>';

    if (QS.tab === 'story') {
      h.body.innerHTML = tabsHTML + '<div class="modal-body" style="padding:12px 16px;overflow-y:auto">' + renderStoryChaptersHTML() + '</div>';
      return;
    }

    var done = 0, claimed = 0;
    list.forEach(function (q) { var pr = g.questProgress(s, q); if (pr.done) done++; if (pr.claimed) claimed++; });
    var opts = (global.PKVN_PROVINCES || []).map(function (p) {
      var n = 0, l = g.questsOf(p.id); l.forEach(function (q) { if (g.questProgress(s, q).claimed) n++; });
      return '<option value="' + p.id + '"' + (p.id === pid ? ' selected' : '') + '>' + p.id + ' • ' + esc(p.name) + ' (' + n + '/' + l.length + ')' + (p.id === s.provinceId ? ' ★' : '') + '</option>';
    }).join('');
    var filters = [['all', 'Tất cả (' + list.length + ')'], ['active', 'Đang làm'], ['ready', 'Chờ nhận thưởng'], ['claimed', 'Đã xong']].map(function (f) {
      return '<button class="region-tab' + (QS.filter === f[0] ? ' on' : '') + '" data-a="q_filter" data-f="' + f[0] + '">' + f[1] + '</button>';
    }).join('');

    /* Banner Bí Cảnh Thần Thú 2 Pha của tỉnh đang xem */
    var sanc = pv.apexSanctum, sancState = g.canOpenApexSanctum(s, pid), here = (pid === s.provinceId);
    var sancHTML = '';
    if (sanc) {
      var apId = sanc.apexSpeciesIds[0], apSp = SP(apId);
      sancHTML = '<div class="sanctum-banner">' + spr(apId, 76, sancState.conquered ? '' : (g.dexStatus(s, apId) === 'unknown' ? '' : '')) +
        '<div class="grow"><div class="cyan" style="font-size:12px;font-weight:800">🔱 BÍ CẢNH ĐỊA LINH 2 PHA • THẦN THÚ HỘ QUỐC</div>' +
        '<h3 class="gold" style="font-size:18px">' + esc(sanc.name) + ' — ' + esc(apSp ? apSp.name : '') + ' (Lv ' + sanc.bossLevel + ')</h3>' +
        '<div class="dim" style="font-size:12.5px">' + esc(sanc.hint) + '</div></div>' +
        '<div>' + (sancState.conquered ? '<span class="ok-green">✔ Đã chinh phục Bí Cảnh</span> ' : '') +
        (sancState.ok
          ? (here ? '<button class="btn btn-violet" data-a="q_sanctum" data-id="' + pid + '">⚡ Khai Mở Đấu Boss 2 Pha</button>'
            : '<button class="btn btn-sm" data-a="open_travel" data-id="' + pid + '">🧭 Đến ' + esc(pv.name) + ' mở Bí Cảnh</button>')
          : '<span class="lock-red">🔒 Cần Ấn Chương ' + esc(pv.name) + '</span>') + '</div></div>';
    }

    var cards = list.filter(function (q) {
      var pr = g.questProgress(s, q);
      if (QS.filter === 'active') return !pr.done && !pr.claimed;
      if (QS.filter === 'ready') return pr.done && !pr.claimed;
      if (QS.filter === 'claimed') return pr.claimed;
      return true;
    }).map(function (q) {
      var pr = g.questProgress(s, q);
      var isDuel = ['LOCAL_TRAINER_DUEL', 'RIVAL_ENCOUNTER', 'DARK_SYNDICATE_BATTLE', 'GUARDIAN_BOSS_DUEL'].indexOf(q.type) >= 0;
      var btns = '';
      if (pr.claimed) btns = '<span class="ok-green">✔ Đã nhận thưởng</span>';
      else if (pr.done) btns = '<button class="btn btn-primary btn-sm" data-a="q_claim" data-id="' + q.id + '">🎁 Nhận Thưởng</button>';
      else if (q.type === 'CULTURE_QUIZ') btns = '<button class="btn btn-primary btn-sm" data-a="q_quiz" data-id="' + q.id + '">❓ Trả Lời Vấn Đáp Văn Hóa</button>';
      else if (q.type === 'APEX_SANCTUM_SEAL') {
        btns = sancState.ok
          ? (here ? '<button class="btn btn-violet btn-sm" data-a="q_sanctum" data-id="' + pid + '">⚡ Tiến Vào Bí Cảnh 2 Pha</button>' : '<button class="btn btn-sm" data-a="open_travel" data-id="' + pid + '">🧭 Đến ' + esc(pvName(pid)) + '</button>')
          : '<span class="muted" style="font-size:12px">🔒 Hoàn thành Nhiệm vụ #11 lấy Ấn Chương trước</span>';
      } else if (isDuel) {
        btns = here ? '<button class="btn btn-danger btn-sm" data-a="q_duel" data-id="' + q.id + '">⚔️ Khiêu Chiến Ngay</button>' : '<button class="btn btn-sm" data-a="open_travel" data-id="' + pid + '">🧭 Đến ' + esc(pvName(pid)) + ' để đấu</button>';
      } else if (q.type === 'VISIT_LANDMARK' || q.type === 'RELIC_PUZZLE') {
        btns = here ? '<button class="btn btn-sm" data-a="q_goto" data-id="' + q.id + '">📍 Đi tới địa danh</button>' : '<button class="btn btn-sm" data-a="open_travel" data-id="' + pid + '">🧭 Đến ' + esc(pvName(pid)) + '</button>';
      } else if (q.type === 'ENTER_PROVINCE_TOURNAMENT' || q.type === 'WIN_PROVINCE_TOURNAMENT') {
        btns = '<button class="btn btn-sm" data-a="q_tour">🏆 Mở Lịch Giải Đấu</button>';
      } else if (q.type === 'COOK_SPECIALTY' || q.type === 'TEACH_TM_OR_DOJO') {
        btns = '<button class="btn btn-sm" data-a="open_bag">🎒 Mở Túi Ẩm Thực / Bí Kíp</button>';
      } else if (!here) {
        btns = '<button class="btn btn-sm" data-a="open_travel" data-id="' + pid + '">🧭 Đến ' + esc(pvName(pid)) + '</button>';
      }
      var pct = pr.need ? pr.cur / pr.need : 0;
      var extraCls = q.type === 'APEX_SANCTUM_SEAL' ? ' sanctum' : (q.type === 'DARK_SYNDICATE_BATTLE' ? ' syndicate' : (q.type === 'GUARDIAN_BOSS_DUEL' ? ' boss' : ''));
      return '<div class="quest-card' + (pr.claimed ? ' claimed' : pr.done ? ' done' : '') + extraCls + '">' +
        '<div class="row"><span class="chip">#' + q.order + '</span><span class="chip">' + esc(QTYPE_VI[q.type] || q.type) + '</span><span class="right muted tabnum" style="font-size:12px">' + pr.cur + '/' + pr.need + '</span></div>' +
        '<h4>' + esc(q.title) + '</h4><div class="giver">🗣 ' + esc(q.giverNpc) + ' • 📍 ' + esc(q.landmarkName) + '</div>' +
        '<div class="story">' + esc(q.story) + '</div>' +
        '<div><b style="font-size:12.8px">🎯 ' + esc(questGoal(q)) + '</b></div>' + barHTML(pct, pr.done ? '' : 'exp', 'thin') +
        '<div class="rw">' + rewardChips(q.rewards || {}) + '</div><div class="row wrap">' + btns + '</div></div>';
    }).join('');

    var oldInner = $('.q-scroll', h.body), nowH = oldInner ? oldInner.scrollTop : 0;
    h.body.innerHTML = tabsHTML +
      '<div class="quest-head"><label class="dim" for="q-prov">Tỉnh thành:</label><select id="q-prov" class="input" data-i="q_prov" style="max-width:290px">' + opts + '</select>' +
      '<button class="btn btn-sm" data-a="q_here">📍 Tỉnh đang đứng</button>' +
      '<span class="chip">Tỉnh này: <b class="tabnum">' + claimed + '/' + list.length + '</b>' + (done > claimed ? ' • <b class="gold">' + (done - claimed) + ' chờ nhận</b>' : '') + '</span>' +
      '<span class="chip">Toàn quốc: <b class="tabnum">' + st.claimed + '/' + st.total + '</b></span></div>' +
      '<div style="padding:8px 16px 0" class="region-tabs">' + filters + '</div>' +
      '<div class="modal-body q-scroll" style="padding:10px 16px;overflow-y:auto">' + sancHTML + '<div class="quest-list">' + (cards || '<div class="empty">Không có nhiệm vụ nào ở bộ lọc này.</div>') + '</div></div>';
    var inner = $('.q-scroll', h.body); if (inner) inner.scrollTop = nowH;
  }

  A.q_tab = function (el) { QS.tab = el.getAttribute('data-t'); renderQuests(); };
  A.q_jump_prov = function (el) { QS.pid = el.getAttribute('data-id'); QS.tab = 'prov'; renderQuests(); };
  I.q_prov = function (el) { QS.pid = el.value; renderQuests(); };
  A.q_here = function () { QS.pid = S().provinceId; renderQuests(); };
  A.q_filter = function (el) { QS.filter = el.getAttribute('data-f'); renderQuests(); };
  A.q_sanctum = function (el) {
    var pid = el.getAttribute('data-id');
    var m = modalById('quests'); if (m) closeModal(m);
    if (UI.act.startApexSanctum) UI.act.startApexSanctum(pid);
  };
  A.q_quiz = function (el) {
    var qid = el.getAttribute('data-id'), all = G().allQuests(), q = null;
    for (var i = 0; i < all.length; i++) if (all[i].id === qid) { q = all[i]; break; }
    if (!q || !q.target || !q.target.quiz) return;
    var qz = q.target.quiz;
    var h = openModal({ id: 'quiz', title: '❓ Vấn Đáp Văn Hóa — ' + esc(pvName(q.provinceId)), size: 'md', foot: true });
    h.setBody('<div class="dim" style="margin-bottom:6px">🗣 <b>' + esc(q.giverNpc) + '</b> tại <b>' + esc(q.landmarkName) + '</b> hỏi bạn:</div>' +
      '<h3 class="gold" style="font-size:17.5px;margin-bottom:10px">' + esc(qz.question) + '</h3>' +
      qz.options.map(function (opt, idx) {
        return '<button class="btn quiz-opt" data-a="quiz_ans" data-qid="' + esc(q.id) + '" data-idx="' + idx + '"><b>' + ['A', 'B', 'C'][idx] + '.</b>&nbsp; ' + esc(opt) + '</button>';
      }).join('') + '<div id="quiz-feedback" style="margin-top:8px"></div>');
    h.setFoot('<button class="btn" data-a="modal_close">Đóng</button>');
  };
  A.quiz_ans = function (el) {
    var qid = el.getAttribute('data-qid'), idx = +el.getAttribute('data-idx');
    var r = G().answerCultureQuiz(S(), qid, idx);
    var fb = byId('quiz-feedback');
    if (r.correct) {
      sfx('quest_complete');
    voice('speak', 'npc_quest_done', { context: 'quest', priority: 'normal' });
      if (fb) fb.innerHTML = '<div class="ok-green">🎉 ' + esc(r.explanation) + '</div>';
      UI.act.afterStateChange();
      setTimeout(function () { var m = modalById('quiz'); if (m) closeModal(m); if (modalById('quests')) renderQuests(); }, 900);
    } else {
      sfx('error');
      if (fb) fb.innerHTML = '<div class="lock-red">💡 ' + esc(r.explanation) + '</div>';
    }
  };
  A.q_claim = function (el) {
    var r = G().claimQuest(S(), el.getAttribute('data-id'));
    if (!r.ok) { toast(esc(r.reason), 'bad'); return; }
    sfx('quest_complete');
    voice('speak', 'npc_quest_done', { context: 'quest', priority: 'normal' });
    infoBoxModal('🎁 Nhận thưởng nhiệm vụ', '<h3 class="gold" style="margin-bottom:6px">' + esc(r.quest.title) + '</h3><ul style="padding-left:18px;margin:0">' + r.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      (r.bonus ? '<div class="row" style="margin-top:8px">' + monSpr(r.bonus, 72) + '<b>' + esc(monName(r.bonus)) + ' Lv ' + r.bonus.level + ' đã gia nhập đội của bạn!</b></div>' : ''));
    UI.act.afterStateChange();
    renderQuests();
  };
  A.q_duel = function (el) { var id = el.getAttribute('data-id'); var m = modalById('quests'); if (m) closeModal(m); UI.act.questDuel(id); };
  A.q_goto = function (el) {
    var id = el.getAttribute('data-id'), q = null, all = G().allQuests();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) q = all[i];
    closeAllModals();
    UI.act.gotoLandmark(q);
  };
  A.q_tour = function () { var m = modalById('quests'); if (m) closeModal(m); UI.openTournaments(); };

  /* ======================================================================
     MODAL 3 — LỊCH THI ĐẤU, THÁP THỬ THÁCH & VÔ ĐỊCH THẾ GIỚI
     ====================================================================== */
  var TS = { tab: 'open', q: '', tier: '', region: '', pick: [], pickT: null };
  function tourClock() { return S().clock; }
  function tourStatus(t) { return TOUR().getStatus(t, tourClock()); }
  function tourReq(t) {
    var chips = ['<span class="chip">👥 ' + t.teamSize + ' vs ' + t.teamSize + '</span>', '<span class="chip">Trần Lv ' + t.levelCap + '</span>'];
    if (t.minRating) chips.push('<span class="chip">⭐ ≥ ' + fmt(t.minRating) + '</span>');
    if (t.minPokedexCaught) chips.push('<span class="chip">📖 ≥ ' + t.minPokedexCaught + ' loài</span>');
    if (t.entryFee) chips.push('<span class="chip">Lệ phí ₫ ' + fmt(t.entryFee) + '</span>');
    return chips.join('');
  }
  function tourRewards(t) {
    var rw = t.rewards || { money: t.prizeMoney, ratingPts: t.ratingReward, items: t.rewardItems };
    return rewardChips(rw || {});
  }
  function tourTypes(t) {
    if (t.allowAnyType || (t.allowedTypes && t.allowedTypes.length >= 18)) return '<span class="chip">Mọi hệ tự do</span>';
    return '<span class="dim" style="font-size:12px">Hệ yêu cầu:</span> ' + typeChips(t.allowedTypes);
  }
  UI.openTournaments = function (tab) {
    if (!TOUR()) { toast('Chưa nạp được hệ thống giải đấu.', 'bad'); return; }
    TS.tab = (tab === 'sched' || tab === 'world' || tab === 'tower') ? tab : 'open';
    openModal({ id: 'tour', title: '🏆 Trung Tâm Giải Đấu Toàn Quốc, Tháp Đại Việt & Vô Địch Thế Giới', size: 'lg', nopad: true });
    renderTour();
  };
  function renderTour() {
    var h = modalById('tour'); if (!h) return;
    var tabs = [['open', '🏟 Giải Đang Mở Hôm Nay'], ['sched', '📅 Lịch 64 Tỉnh'], ['tower', '🏯 Tháp Thử Thách Đại Việt'], ['world', '🌏 VÔ ĐỊCH THẾ GIỚI — VN']];
    var keep = $('.tour-scroll', h.body), sc = keep ? keep.scrollTop : 0;
    var body = TS.tab === 'sched' ? tourSched() : TS.tab === 'world' ? tourWorld() : TS.tab === 'tower' ? tourTower() : tourOpen();
    h.body.innerHTML = '<div class="tabs">' + tabs.map(function (t) { return '<button class="tab' + (TS.tab === t[0] ? ' on' : '') + '" data-a="tour_tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tour-scroll" style="overflow-y:auto;flex:1;padding:12px 16px">' + body + '</div>';
    var ns = $('.tour-scroll', h.body); if (ns) ns.scrollTop = sc;
  }
  A.tour_tab = function (el) { TS.tab = el.getAttribute('data-t'); renderTour(); };

  function tourTower() {
    var s = S(), T0 = TOUR(), st = (T0 && T0.getBattleTowerStatus) ? T0.getBattleTowerStatus(s) : { streak: s.battleTowerStreak || 0, best: s.battleTowerBest || 0 };
    return '<div class="world-hero"><h2>🏯 Tháp Thử Thách Đại Việt — Chuỗi Đấu Đỉnh Cao (3v3 • Đồng Bộ Lv 50)</h2>' +
      '<div class="dim" style="margin-top:6px">Đấu trường huấn luyện bất tận không bị giới hạn ngày mở cửa! Đội hình 3 Pokémon đầu tiên của bạn sẽ tự động chuẩn hóa về Cấp 50 (giữ nguyên 100% IV, EV, Đặc tính, Tính cách, Trang bị & 4 Chiêu). Càng lên tầng cao, AI càng sắc bén và thưởng Bí Kíp Võ Học <b>TM</b>, Thảo Dược <b>Mint</b>, Linh Đan <b>EV</b>!</div>' +
      '<div class="row wrap" style="margin-top:10px"><span class="chip chip-gold">🔥 Chuỗi thắng hiện tại: <b>' + (st.streak || 0) + ' tầng</b></span>' +
      '<span class="chip chip-cyan">🏆 Kỷ lục cao nhất: <b>' + (st.best || 0) + ' tầng</b></span></div>' +
      '<div class="row wrap" style="margin-top:12px">' +
      (s.activeTournament ? '<span class="lock-red">🔒 Hãy hoàn tất giải đấu đang ghi danh trước khi leo Tháp.</span>'
        : '<button class="btn btn-primary btn-lg" data-a="tower_fight">⚔️ Khiêu Chiến Tầng ' + ((st.streak || 0) + 1) + ' Ngay (Dùng 3 Pokémon đầu đội)</button>') +
      '</div></div>';
  }
  A.tower_fight = function () {
    var m = modalById('tour'); if (m) closeModal(m);
    if (UI.act.fightBattleTower) UI.act.fightBattleTower();
  };

  function tourCard(t) {
    var s = S(), st = tourStatus(t), act = s.activeTournament, here = (t.provinceId === s.provinceId);
    var status = '', btn = '';
    if (act) {
      status = st.open ? '<div class="lock-red">🔒 Đang bận thi đấu giải khác cùng thời điểm (' + esc(act.tournamentName) + ')</div>' : '<div class="wait-amber">⏳ Chưa tới kỳ mở giải — Mở lại sau ' + st.daysUntilOpen + ' ngày</div>';
    } else if (!st.open) {
      status = '<div class="wait-amber">⏳ Chưa tới kỳ mở giải — Mở lại sau <b>' + st.daysUntilOpen + ' ngày</b> (Ngày ' + st.nextOpenDay + ' Mùa ' + esc(st.nextOpenSeasonName) + ')</div>';
    } else if (!here) {
      status = '<div class="ok-green">🟢 Đang mở đăng ký hôm nay — cần có mặt tại ' + esc(pvName(t.provinceId)) + '</div>';
      btn = '<button class="btn btn-sm" data-a="open_travel" data-id="' + t.provinceId + '">🧭 Lộ trình tới ' + esc(pvName(t.provinceId)) + '</button>';
    } else {
      var cr = TOUR().canRegister(s, t.id);
      if (cr.ok) { status = '<div class="ok-green">🟢 Đang mở đăng ký — bạn đủ điều kiện!</div>'; btn = '<button class="btn btn-primary btn-sm" data-a="tour_reg" data-id="' + t.id + '">📝 Ghi Danh Dự Giải</button>'; }
      else status = '<div class="lock-red">🚫 ' + esc(cr.reason) + '</div>';
    }
    return '<div class="tour-card' + (st.open ? ' open' : '') + '"><div class="row">' + tierChip(t.tier) + '<h4 class="grow">' + esc(t.name) + '</h4></div>' +
      '<div class="dim" style="font-size:12.5px">📍 ' + esc(t.provinceName || pvName(t.provinceId)) + (t.venue ? ' • ' + esc(t.venue) : '') + '</div>' +
      '<div class="row wrap">' + tourTypes(t) + '</div><div class="row wrap">' + tourReq(t) + '</div>' +
      '<div class="row wrap"><span class="dim" style="font-size:12px">🎁 Thưởng:</span>' + tourRewards(t) + '</div>' + status + (btn ? '<div class="row wrap">' + btn + '</div>' : '') + '</div>';
  }

  function bracketHTML(brk) {
    if (!brk || !brk.length) return '<div class="muted">Chưa có nhánh đấu.</div>';
    return '<div class="bracket">' + brk.map(function (r) {
      return '<div class="bracket-col"><h5>' + esc(r.name) + (r.isCurrent ? ' ⚑' : '') + '</h5>' + r.matches.map(function (m) {
        function row(p) {
          if (!p) return '<div class="muted">— chờ kết quả —</div>';
          var cls = (m.winner ? (m.winner.id === p.id ? 'win' : 'lose') : '') + (p.isPlayer ? ' me' : '');
          return '<div class="' + cls + '">' + esc(p.flag || '') + ' ' + esc(p.isPlayer ? 'Bạn (' + p.name + ')' : p.name) + '</div>';
        }
        return '<div class="bracket-match' + (m.isPlayerMatch && r.isCurrent && !m.winner ? ' cur' : '') + '">' + row(m.a) + row(m.b) + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }

  function activePanel() {
    var s = S(), T0 = TOUR(), act = s.activeTournament, nm = T0.getNextMatch(s), brk = T0.getBracket(s);
    var html = '<div class="world-hero" style="margin-bottom:12px"><div class="row wrap">' + tierChip(act.tier) + '<h2 class="grow" style="font-size:20px">' + esc(act.tournamentName) + '</h2>' +
      '<span class="chip">📍 ' + esc(act.provinceName || pvName(act.provinceId)) + '</span></div>' +
      '<div class="dim" style="font-size:13px;margin:4px 0">Đội hình niêm phong ' + act.teamSize + ' Pokémon (Giữ nguyên 100% IV/EV/Đặc tính/Chiêu) • Trần Lv ' + act.levelCap + ' • <b class="red">🔒 Khóa độc quyền 1 giải</b></div>';
    if (nm) {
      html += '<div class="section-title">Trận kế tiếp — ' + esc(nm.roundName) + '</div>' +
        '<div class="row wrap" style="align-items:flex-start"><div class="rival-card" style="flex:1 1 300px"><div class="row"><span class="flag">' + esc(nm.opponent.flag || '🇻🇳') + '</span><div><b>' + esc(nm.opponent.name) + '</b><div class="dim" style="font-size:12px">' + esc(nm.opponent.title || '') + '</div></div></div>' +
        (nm.opponent.quote ? '<div class="dim" style="font-style:italic;margin-top:4px">“' + esc(nm.opponent.quote) + '”</div>' : '') +
        '<div class="team">' + nm.team.map(function (m) { return '<span title="' + esc((SP(m.speciesId) || {}).name) + ' Lv ' + m.level + '">' + spr(m.speciesId, 44) + '</span>'; }).join('') + '</div></div>' +
        '<div class="rival-card" style="flex:1 1 260px"><b>Đội hình của bạn</b><div class="team">' + (act.teamUids || []).map(function (u) { var f = G().findMon(s, u); return f ? '<span title="' + esc(monName(f.mon)) + ' Lv ' + f.mon.level + '">' + monSpr(f.mon, 44) + '</span>' : ''; }).join('') + '</div></div></div>' +
        '<div class="row wrap" style="margin-top:8px"><button class="btn btn-danger btn-lg" data-a="tour_fight">⚔️ Bước Vào Trận — ' + esc(nm.roundName) + '</button><button class="btn" data-a="tour_withdraw">🚪 Rút lui khỏi giải</button></div>';
    }
    html += '<div class="section-title">Sơ Đồ Nhánh Đấu Loại Trực Tiếp (Phân Hạt Giống Chuẩn)</div>' + bracketHTML(brk) + '</div>';
    return html;
  }

  function tourOpen() {
    var s = S(), T0 = TOUR(), html = '';
    html += '<div class="row wrap" style="margin-bottom:10px"><span class="chip">🗓 ' + esc(G().clockText(s)) + '</span><span class="chip">📍 ' + esc(pvName(s.provinceId)) + '</span>' +
      (s.activeTournament ? '<span class="chip" style="border-color:var(--red-2)">🔒 Đang khóa độc quyền 1 giải</span>' : '<span class="chip">Mỗi thời điểm chỉ dự được <b>1</b> cuộc thi</span>') + '</div>';
    if (s.activeTournament) html += activePanel();
    var mine = T0.getProvinceTournaments(s.provinceId);
    html += '<div class="section-title">Giải đấu tại ' + esc(pvName(s.provinceId)) + '</div><div class="tour-list">' + (mine.length ? mine.map(tourCard).join('') : '<div class="empty">Tỉnh này chưa có giải đấu.</div>') + '</div>';
    var open = T0.getOpenTournaments(s.clock).filter(function (t) { return t.provinceId !== s.provinceId; });
    html += '<div class="section-title">Các tỉnh khác đang mở giải hôm nay (' + open.length + ')</div><div class="tour-list">' + (open.length ? open.map(tourCard).join('') : '<div class="empty">Hôm nay không có giải nào ở các tỉnh khác.</div>') + '</div>';
    return html;
  }

  function tourSchedRowsHTML() {
    var s = S(), T0 = TOUR(), list = (T0.PROVINCE_TOURNAMENTS || []).slice(), q = TS.q.trim().toLowerCase();
    var rows = list.map(function (t) { return { t: t, st: T0.getStatus(t, s.clock) }; }).filter(function (r) {
      var t = r.t;
      if (TS.tier && t.tier !== TS.tier) return false;
      if (TS.region) { var p = PV(t.provinceId); if (!p || p.regionId !== TS.region) return false; }
      if (q && (t.name + ' ' + (t.provinceName || pvName(t.provinceId))).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    rows.sort(function (a, b) { return (a.st.open ? -1 : 0) - (b.st.open ? -1 : 0) || a.st.daysUntilOpen - b.st.daysUntilOpen; });
    return rows.map(function (r) {
      var t = r.t, st = r.st;
      return '<tr><td>' + (st.open ? '<span class="ok-green">Mở hôm nay</span>' : '<span class="dim">Sau <b class="tabnum">' + st.daysUntilOpen + '</b> ngày</span>') + '</td><td>' + esc(t.provinceName || pvName(t.provinceId)) + '</td><td><b>' + esc(t.name) + '</b></td><td>' + tierChip(t.tier) + '</td>' +
        '<td>' + (t.allowedTypes ? typeChips(t.allowedTypes) : '') + '</td><td class="tabnum">Ngày ' + (t.openDaysOfSeason || []).join(' & ') + '</td><td><button class="btn btn-sm" data-a="open_travel" data-id="' + t.provinceId + '">🧭</button></td></tr>';
    }).join('') || '<tr><td colspan="7" class="empty">Không có giải nào khớp bộ lọc.</td></tr>';
  }
  function tourSched() {
    var s = S(), T0 = TOUR(), list = (T0.PROVINCE_TOURNAMENTS || []);
    var openN = list.filter(function (t) { return T0.getStatus(t, s.clock).open; }).length;
    var regions = (global.PKVN_REGIONS || []).map(function (r) { return '<option value="' + r.id + '"' + (TS.region === r.id ? ' selected' : '') + '>' + esc(r.name) + '</option>'; }).join('');
    return '<div class="row wrap" style="margin-bottom:8px"><span class="chip">Hôm nay: <b class="gold">' + openN + '</b> giải đang mở / ' + list.length + ' giải</span>' +
      '<input class="input" style="max-width:240px" data-i="ts_q" placeholder="🔍 Tên giải / tỉnh" value="' + esc(TS.q) + '">' +
      '<select class="input" style="max-width:170px" data-i="ts_region"><option value="">Mọi vùng miền</option>' + regions + '</select>' +
      '<select class="input" style="max-width:130px" data-i="ts_tier"><option value="">Mọi hạng</option>' + ['D', 'C', 'B', 'A'].map(function (x) { return '<option value="' + x + '"' + (TS.tier === x ? ' selected' : '') + '>Hạng ' + x + '</option>'; }).join('') + '</select></div>' +
      '<div style="overflow-x:auto"><table class="sched-table"><thead><tr><th>Trạng thái</th><th>Tỉnh</th><th>Giải đấu</th><th>Hạng</th><th>Hệ yêu cầu</th><th>Kỳ mở</th><th></th></tr></thead><tbody id="ts-tbody">' + tourSchedRowsHTML() + '</tbody></table></div>';
  }
  /* Đã vá lỗi giật DOM khi gõ tìm kiếm lịch giải! */
  I.ts_q = function (el) { TS.q = el.value; var tb = byId('ts-tbody'); if (tb) tb.innerHTML = tourSchedRowsHTML(); else renderTour(); };
  I.ts_region = function (el) { TS.region = el.value; var tb = byId('ts-tbody'); if (tb) tb.innerHTML = tourSchedRowsHTML(); else renderTour(); };
  I.ts_tier = function (el) { TS.tier = el.value; var tb = byId('ts-tbody'); if (tb) tb.innerHTML = tourSchedRowsHTML(); else renderTour(); };

  function tourWorld() {
    var s = S(), T0 = TOUR(), wi = T0.getWorldChampionshipInfo(s.clock), el = T0.checkWorldChampionshipEligibility(s);
    var act = s.activeTournament && s.activeTournament.isWorld, wc = T0.WORLD_CHAMPIONSHIP || {};
    var html = '<div class="world-hero"><div class="gold" style="letter-spacing:2px;font-size:12px;font-weight:800">THE POKÉMON WORLD CHAMPIONSHIP • VIETNAM</div><h2>🌏 ' + esc(wi.name) + '</h2>' +
      '<div class="row wrap" style="margin-top:6px"><span class="chip chip-gold">📍 Đăng cai mùa ' + esc(wi.seasonName) + ': <b>' + esc(wi.hostProvinceName) + '</b></span><span class="chip">🏟 ' + esc(wi.venueName) + '</span>' +
      '<span class="chip">🗓 Ngày ' + wi.openDays.join(' & ') + ' mỗi mùa</span>' + (wi.isOpenToday ? '<span class="chip" style="background:var(--red)">🎆 ĐANG KHAI MẠC HÔM NAY</span>' : '<span class="chip">Còn <b>' + wi.daysUntil + '</b> ngày</span>') +
      '<span class="chip">6 vs 6 • Lv 88–100 • AI Tầng 5</span></div>' +
      '<div class="row wrap" style="margin-top:6px">' + rewardChips(wc.rewards || {}) + '</div></div>';
    html += '<div class="section-title">Bảng Kiểm Tra 4 Điều Kiện Đại Sư</div><div class="cond-list">' +
      el.conditions.map(function (c) { return '<div class="cond' + (c.ok ? ' ok' : '') + '"><span class="mk">' + (c.ok ? '✅' : '❌') + '</span><div><b>' + esc(c.label) + '</b><div class="dim" style="font-size:12px">' + esc(c.detail || '') + '</div></div><span class="chip">' + esc(String(c.current)) + '</span></div>'; }).join('') + '</div>';
    if (el.collectorBonus && el.collectorBonus.tier !== 'none') html += '<div class="ok-green" style="margin-top:6px">🌟 Hào quang sưu tập Pokédex: ' + esc(el.collectorBonus.title) + ' (+' + el.collectorBonus.bonusPct + '% sức mạnh thực chiến!)</div>';
    html += '<div class="row wrap" style="margin:10px 0">' +
      (act ? '<button class="btn btn-primary" data-a="tour_tab" data-t="open">▶ Đang thi đấu — mở nhánh đấu</button>'
        : (el.eligible ? '<button class="btn btn-primary btn-lg" data-a="tour_reg" data-id="VIETNAM_WORLD_CHAMPIONSHIP">📝 Ghi Danh Dự Giải Vô Địch Thế Giới</button>'
          : '<button class="btn btn-lg" disabled>🔒 Chưa đủ điều kiện ghi danh</button>' + (s.provinceId !== wi.hostProvinceId ? '<button class="btn" data-a="open_travel" data-id="' + wi.hostProvinceId + '">🧭 Tới ' + esc(wi.hostProvinceName) + '</button>' : ''))) + '</div>';
    html += '<div class="section-title">16 Đấu Thủ Quốc Tế & Quán Quân Chủ Nhà</div><div class="rival-grid">' + (T0.WORLD_OPPONENTS || []).map(function (o) {
      return '<div class="rival-card"><div class="row"><span class="flag">' + esc(o.flag) + '</span><div class="grow"><b>' + esc(o.name) + '</b><div class="dim" style="font-size:12px">' + esc(o.title) + ' • ' + esc(o.country) + '</div></div><span class="chip tabnum">#' + o.seed + '</span></div>' +
        '<div class="team">' + o.team.map(function (m) { return '<span title="' + esc((SP(m.speciesId) || {}).name) + ' Lv ' + m.level + '">' + spr(m.speciesId, 42) + '</span>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
    return html;
  }

  A.tour_reg = function (el) {
    var s = S(), T0 = TOUR(), id = el.getAttribute('data-id'), t = T0.getTournamentById(id);
    if (!t) return;
    var cr = T0.canRegister(s, id);
    if (!cr.ok) { toast('🚫 ' + esc(cr.reason), 'bad'); return; }
    TS.pickT = id;
    TS.pick = (cr.suggestedTeamUids || []).map(function (u) { return typeof u === 'number' ? (s.party[u] && s.party[u].uid) : u; }).filter(Boolean);
    openModal({ id: 'tourteam', title: '📝 Ghi Danh: ' + esc(t.name), size: 'md', foot: true });
    renderTourTeam();
  };
  function renderTourTeam() {
    var h = modalById('tourteam'); if (!h) return;
    var s = S(), T0 = TOUR(), t = T0.getTournamentById(TS.pickT);
    var allowed = (t.allowAnyType || !t.allowedTypes) ? null : t.allowedTypes;
    var picked = TS.pick.map(function (u) { var f = G().findMon(s, u); return f ? f.mon : null; }).filter(Boolean);
    var v = T0.validateTeam(t, picked);
    h.setBody('<div class="row wrap">' + tierChip(t.tier) + tourTypes(t) + tourReq(t) + '</div>' +
      '<div class="section-title">Chọn đúng ' + t.teamSize + ' Pokémon (' + picked.length + '/' + t.teamSize + ')</div><div class="team-pick">' +
      s.party.map(function (m) {
        var tps = monTypes(m), okType = !allowed || tps.some(function (x) { return allowed.indexOf(x) >= 0; }), on = TS.pick.indexOf(m.uid) >= 0;
        return '<button class="pick-card' + (on ? ' on' : '') + (okType ? '' : ' bad') + '" data-a="tour_pick" data-uid="' + esc(m.uid) + '">' + monSpr(m, 44) + '<div style="font-size:12px"><b>' + esc(monName(m)) + '</b><br>Lv ' + m.level + (m.level > t.levelCap ? ' <span class="gold">→ ' + t.levelCap + '</span>' : '') + '<br>' + typeChips(tps) + '</div></button>';
      }).join('') + '</div>' +
      '<div style="margin-top:10px" class="' + (v.ok ? 'ok-green' : (picked.length ? 'lock-red' : 'wait-amber')) + '">' + (picked.length ? esc(v.reason) : 'Hãy chọn đội hình thi đấu.') + '</div>');
    h.setFoot('<button class="btn" data-a="tour_auto">✨ Tự chọn đội hợp lệ</button><button class="btn" data-a="modal_close">Hủy</button><button class="btn btn-primary" data-a="tour_go"' + (v.ok ? '' : ' disabled') + '>✅ Ghi Danh & Thi Đấu</button>');
  }
  A.tour_pick = function (el) {
    var uid = el.getAttribute('data-uid'), t = TOUR().getTournamentById(TS.pickT), i = TS.pick.indexOf(uid);
    if (i >= 0) TS.pick.splice(i, 1); else { if (TS.pick.length >= t.teamSize) TS.pick.shift(); TS.pick.push(uid); }
    renderTourTeam();
  };
  A.tour_auto = function () {
    var s = S(), cr = TOUR().canRegister(s, TS.pickT);
    TS.pick = (cr.suggestedTeamUids || []).map(function (u) { return typeof u === 'number' ? (s.party[u] && s.party[u].uid) : u; }).filter(Boolean);
    renderTourTeam();
  };
  A.tour_go = function () {
    var s = S(), res = TOUR().startTournament(s, TS.pickT, TS.pick.slice());
    if (!res.ok) { toast('🚫 ' + esc(res.reason), 'bad'); return; }
    var m = modalById('tourteam'); if (m) closeModal(m);
    sfx('tournament_register');
    voice('speak', 'tour_register', { context: 'tournament', speaker: 'Ban Tổ Chức', priority: 'high' });
    G().notify('ENTER_TOURNAMENT', { tournamentId: TS.pickT, isWorld: !!(s.activeTournament && s.activeTournament.isWorld) });
    toast('🏆 Đã ghi danh <b>' + esc(s.activeTournament.tournamentName) + '</b>!', 'gold');
    UI.act.afterStateChange();
    TS.tab = 'open'; renderTour();
  };
  A.tour_fight = function () { var m = modalById('tour'); if (m) closeModal(m); UI.act.fightTournamentRound(); };
  A.tour_withdraw = function () {
    confirmBox({ title: 'Rút lui khỏi giải?', text: 'Bạn sẽ bị loại và mất lượt kỳ giải này (trôi 1 buổi). Chắc chắn?', danger: true, okLabel: 'Rút lui', onOk: function () {
      var r = TOUR().withdraw(S()); toast(esc(r.reason || 'Đã rút lui.'), r.ok ? '' : 'bad'); UI.act.afterStateChange(); renderTour();
    } });
  };
  UI.refreshTour = function () { if (modalById('tour')) renderTour(); };

  /* ======================================================================
     MODAL 4 — ĐỘI HÌNH • KHO PC • VÕ ĐƯỜNG EV • BÍ KÍP TM • TÚI & CỬA HÀNG
     ====================================================================== */
  var TM4 = { tab: 'party', sel: null, pcQ: '', pcType: '', pcSort: 'lv', shopCat: 'all' };
  var KIND_VI = {
    cuisine: '🍜 Ẩm Thực Đặc Sản 64 Tỉnh', tm: '📘 Bí Kíp Võ Học (TM)', vitamin: '🏺 Võ Đường Bồi Dưỡng EV',
    mint: '🌿 Thảo Dược Tính Cách', evo: '💎 Đá Tiến Hóa Ngũ Hành', ball: '⚪ Bóng Thu Phục',
    heal: '🧪 Thuốc Hồi Phục', revive: '💫 Thảo Dược Hồi Sinh', status: '💊 Trị Trạng Thái',
    candy: '🍬 Kẹo Kinh Nghiệm', held: '🎁 Trang Bị Chiến Thuật & Bảo Vật Làng Nghề', relic: '🔱 Tín Vật Địa Linh Bí Cảnh', misc: '📦 Vật Phẩm Khác'
  };
  function expRatio(m) {
    var B = BAT(), lo = B && B.calcExpForLevel ? B.calcExpForLevel(m.level) : 0, hi = m.nextLevelExp || lo + 1;
    if (m.level >= 100) return 1;
    return clamp(((m.exp || 0) - lo) / Math.max(1, hi - lo), 0, 1);
  }
  function statusTag(st) {
    if (!st) return '';
    var n = { burn: 'Bỏng', paralyze: 'Tê Liệt', poison: 'Độc', bad_poison: 'Độc Kịch', sleep: 'Ngủ', freeze: 'Đóng Băng' };
    return '<span class="status-tag st-' + esc(st) + '">' + esc(n[st] || st) + '</span>';
  }
  function movePills(m) {
    return '<div class="move-list">' + (m.moves || []).map(function (mv) {
      return '<span class="move-pill" style="border-left-color:' + TM(mv.type).color + '" title="' + esc((mv.name || '') + ' • ' + (mv.desc || '')) + '">' + esc(mv.shortName || mv.name || mv.id) + ' <span class="muted">' + (mv.power ? mv.power : '—') + '</span></span>';
    }).join('') + '</div>';
  }

  UI.openTeam = function (tab, uid) {
    TM4.tab = tab || TM4.tab || 'party';
    if (uid) TM4.sel = uid;
    else if (TM4.tab === 'party' && !TM4.sel && S().party[0]) TM4.sel = S().party[0].uid;
    openModal({ id: 'team', title: '⚔️ Đội Hình, Võ Đường Huấn Luyện, Kho PC, Túi & Cửa Hàng', size: 'lg', nopad: true });
    renderTeam();
  };
  function renderTeam() {
    var h = modalById('team'); if (!h) return;
    var s = S(), keep = $('.team-scroll', h.body), sc = keep ? keep.scrollTop : 0;
    var tabs = [['party', '⚔️ Đội Hình & Võ Đường (' + s.party.length + '/6)'], ['pc', '🗄 Kho PC (' + s.pc.length + ')'], ['bag', '🎒 Túi Đồ & Bí Kíp TM'], ['shop', '🏪 Chợ & Ẩm Thực ' + esc(pvName(s.provinceId))]];
    var body = TM4.tab === 'pc' ? teamPC() : TM4.tab === 'bag' ? teamBag() : TM4.tab === 'shop' ? teamShop() : teamParty();
    var lock = s.activeTournament ? '<div class="lock-red" style="margin-bottom:10px">🔒 Đang dự giải <b>' + esc(s.activeTournament.tournamentName) + '</b> — đội hình đã niêm phong.</div>' : '';
    h.body.innerHTML = '<div class="tabs">' + tabs.map(function (t) { return '<button class="tab' + (TM4.tab === t[0] ? ' on' : '') + '" data-a="team_tab" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="team-scroll" style="overflow-y:auto;flex:1;padding:12px 16px"><div class="row wrap" style="margin-bottom:8px"><span class="chip">₫ <b class="tabnum">' + fmt(s.money) + '</b></span><span class="chip">⭐ ' + fmt(s.rating) + '</span></div>' + lock + body + '</div>';
    var ns = $('.team-scroll', h.body); if (ns) ns.scrollTop = sc;
  }
  A.team_tab = function (el) { TM4.tab = el.getAttribute('data-t'); renderTeam(); };

  function monCard(m, idx, where) {
    var s = S(), p = m.maxHp ? m.currentHp / m.maxHp : 0, held = m.heldItem ? itemInfo(m.heldItem) : null, locked = !!s.activeTournament;
    return '<div class="mon-card' + (TM4.sel === m.uid ? ' sel' : '') + '">' + portraitButton(m.speciesId, 78, m.isShiny) + '<div class="info"><div class="nm">' + (where === 'party' && idx === 0 ? '👣 ' : '') + esc(monName(m)) + ' <span class="gold">Lv ' + m.level + '</span> ' + statusTag(m.status) + '</div>' +
      '<div class="row wrap" style="gap:4px;margin:2px 0">' + typeChips(monTypes(m)) + abilityBadge(m.ability) + (m.isShiny ? '<span class="chip chip-gold">✨ Shiny</span>' : '') + '</div>' +
      '<div class="row" style="gap:6px"><span class="tabnum" style="font-size:11.5px">HP ' + m.currentHp + '/' + m.maxHp + '</span><div class="grow">' + barHTML(p, hpCls(p)) + '</div></div>' +
      movePills(m) + '<div style="margin-top:3px;font-size:11.8px">' + (held ? esc(held.icon || '🎁') + ' ' + esc(held.name) : '<span class="muted">Chưa trang bị</span>') + ' • <span class="dim">❤ ' + (m.friendship || 80) + '</span></div>' +
      '<div class="row wrap" style="margin-top:5px;gap:4px"><button class="btn btn-sm btn-primary" data-a="mon_detail" data-uid="' + esc(m.uid) + '">⚙️ Huấn luyện</button>' +
      (where === 'party' ? '<button class="btn btn-sm" data-a="mon_up" data-i="' + idx + '"' + (idx === 0 || locked ? ' disabled' : '') + ' title="Đưa lên dẫn đầu đi theo sau">▲</button><button class="btn btn-sm" data-a="mon_down" data-i="' + idx + '"' + (idx >= s.party.length - 1 || locked ? ' disabled' : '') + '>▼</button><button class="btn btn-sm" data-a="mon_to_pc" data-uid="' + esc(m.uid) + '"' + (locked ? ' disabled' : '') + '>→ PC</button>'
        : '<button class="btn btn-sm btn-jade" data-a="mon_to_party" data-uid="' + esc(m.uid) + '"' + (locked ? ' disabled' : '') + '>→ Vào Đội</button><button class="btn btn-sm btn-danger" data-a="mon_release" data-uid="' + esc(m.uid) + '"' + (locked ? ' disabled' : '') + '>Thả</button>') +
      '<button class="btn btn-sm" data-a="mon_held" data-uid="' + esc(m.uid) + '"' + (locked ? ' disabled' : '') + '>🎁 Trang bị</button></div></div></div>';
  }

  function monDetailHTML(m) {
    var s = S(), g = G(), cs = m.computedStats || {}, sp = SP(m.speciesId), ab = abilityMeta(m.ability);
    var evs = m.evs || {}, ivs = m.ivs || {};
    var stats = [['HP', m.maxHp, 'hp'], ['Công', cs.atk, 'atk'], ['Thủ', cs.def, 'def'], ['Công ĐB', cs.spa, 'spa'], ['Thủ ĐB', cs.spd, 'spd'], ['Tốc Độ', cs.spe, 'spe']];

    /* Kiểm tra mọi nhánh tiến hóa khả dụng (Cấp/Thân mật + 8 Đá Ngũ hành + Dây liên kết) */
    var btns = '';
    g.evoOptionsFor(m, null).forEach(function (e) {
      btns += '<button class="btn btn-sm btn-primary" data-a="mon_evolve" data-uid="' + esc(m.uid) + '" data-to="' + e.id + '" data-item="">✨ Tiến hóa → ' + esc((SP(e.id) || {}).name) + '</button>';
    });
    ['fire_stone', 'water_stone', 'thunder_stone', 'leaf_stone', 'ice_stone', 'moon_stone', 'sun_stone', 'dawn_dusk_stone', 'evo_stone', 'link_cord'].forEach(function (stId) {
      if (g.itemCount(s, stId) > 0) {
        g.evoOptionsFor(m, stId).forEach(function (e) {
          btns += '<button class="btn btn-sm" data-a="mon_evolve" data-uid="' + esc(m.uid) + '" data-to="' + e.id + '" data-item="' + stId + '">' + esc(itemInfo(stId).icon) + ' Dùng ' + esc(itemInfo(stId).name) + ' → ' + esc((SP(e.id) || {}).name) + '</button>';
        });
      }
    });
    if (g.itemCount(s, 'rare_candy') && m.level < 100) btns += '<button class="btn btn-sm" data-a="mon_candy" data-uid="' + esc(m.uid) + '">🍬 Kẹo Kinh Nghiệm (' + g.itemCount(s, 'rare_candy') + ')</button>';
    btns += '<button class="btn btn-sm btn-jade" data-a="mon_moves_mgr" data-uid="' + esc(m.uid) + '">📘 Học Bí Kíp TM / Đổi Chiêu</button>';
    btns += '<button class="btn btn-sm" data-a="mon_dojo" data-uid="' + esc(m.uid) + '">🏺 Võ Đường EV & Tính Cách</button>';
    btns += '<button class="btn btn-sm" data-a="mon_rename" data-uid="' + esc(m.uid) + '">✏️ Biệt danh</button>';
    if (sp && sp.abilities && sp.abilities.length > 1) btns += '<button class="btn btn-sm btn-violet" data-a="mon_swap_ab" data-uid="' + esc(m.uid) + '">✦ Đổi Đặc Tính (' + sp.abilities.length + ')</button>';

    return '<div class="detail-drawer"><div class="row" style="align-items:flex-start;flex-wrap:wrap">' + portraitButton(m.speciesId, 104, m.isShiny) + '<div class="grow" style="min-width:240px"><h3 class="gold">' + esc(monName(m)) + ' <small class="dim" style="font-family:var(--font)">#' + pad4(m.speciesId) + ' • Lv ' + m.level + '</small></h3>' +
      '<div class="row wrap" style="margin:4px 0">' + typeChips(monTypes(m)) + '<span class="chip">Tính cách: <b>' + esc((m.nature || 'hardy').toUpperCase()) + '</b></span><span class="chip">❤ Thân mật: <b>' + (m.friendship || 80) + '/255</b></span></div>' +
      '<div class="chip chip-violet" style="white-space:normal;border-radius:8px;padding:4px 8px;margin-bottom:6px"><b>✦ Đặc tính ' + esc(ab.name) + ':</b> ' + esc(ab.desc || '') + '</div>' +
      '<div>' + stats.map(function (x) {
        return '<div class="stat-line"><span>' + x[0] + '</span><div class="bar thin"><i style="width:' + clamp((x[1] || 0) / 380 * 100, 3, 100) + '%;background:' + statColor((x[1] || 0) / 2.2) + '"></i></div><span title="IV ' + (ivs[x[2]] || 0) + ' • EV ' + (evs[x[2]] || 0) + '">' + (x[1] || 0) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="ev-grid">' + stats.map(function (x) { return '<div class="ev-box"><span class="dim">' + x[0] + '</span><span>IV <b>' + (ivs[x[2]] != null ? ivs[x[2]] : 15) + '</b> • EV <b class="gold">' + (evs[x[2]] || 0) + '</b></span></div>'; }).join('') + '</div></div>' +
      '<div style="flex:1 1 250px"><b class="gold" style="font-size:13px">4 Chiêu Thức Thực Chiến</b>' + (m.moves || []).map(function (mv) {
        return '<div class="move-pill" style="border-left-color:' + TM(mv.type).color + ';margin:4px 0;white-space:normal">' + typeChip(mv.type) + ' <b>' + esc(mv.name || mv.id) + '</b> • ' + esc({ physical: 'Vật lý', special: 'Đặc biệt', status: 'Chiến thuật' }[mv.category] || '') + ' • Uy lực <b>' + (mv.power || '—') + '</b> • PP ' + mv.pp + '/' + (mv.maxPp || mv.pp) + '</div>';
      }).join('') +
      ((sp && sp.evoTo && sp.evoTo.length) ? '<div class="dim" style="font-size:11.8px;margin-top:6px">Tiến hóa: ' + sp.evoTo.map(function (e) { return esc(evoLabel(e)) + ' → <b>' + esc((SP(e.id) || {}).name) + '</b>'; }).join(' • ') + '</div>' : '') +
      '</div></div><div class="row wrap" style="margin-top:8px">' + btns + '</div></div>';
  }

  function teamParty() {
    var s = S(), html = '';
    if (TM4.sel) { var f = G().findMon(s, TM4.sel); if (f) html += monDetailHTML(f.mon); }
    html += '<div class="team-grid">' + s.party.map(function (m, i) { return monCard(m, i, 'party'); }).join('') + '</div>';
    return html;
  }

  function pcGridCellsHTML() {
    var s = S(), q = TM4.pcQ.trim().toLowerCase();
    var list = s.pc.filter(function (m) {
      if (TM4.pcType && monTypes(m).indexOf(TM4.pcType) < 0) return false;
      if (q && (monName(m) + ' ' + ((SP(m.speciesId) || {}).name || '') + ' ' + (m.ability || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).slice();
    if (TM4.pcSort === 'lv') list.sort(function (a, b) { return b.level - a.level; });
    else if (TM4.pcSort === 'bst') list.sort(function (a, b) { return ((SP(b.speciesId) || {}).bst || 0) - ((SP(a.speciesId) || {}).bst || 0); });
    else list.sort(function (a, b) { return a.speciesId - b.speciesId; });
    return list.length ? '<div class="pc-grid">' + list.map(function (m) {
      return '<button class="pc-cell' + (TM4.sel === m.uid ? ' sel' : '') + '" data-a="mon_detail" data-uid="' + esc(m.uid) + '">' + monSpr(m, 56) + '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(monName(m)) + '</div><div class="gold">Lv ' + m.level + '</div></button>';
    }).join('') + '</div>' : '<div class="empty">Không có Pokémon khớp bộ lọc trong Kho PC.</div>';
  }

  function teamPC() {
    var s = S(), html = '', sel = TM4.sel ? G().findMon(s, TM4.sel) : null;
    if (sel && sel.where === 'pc') html += monDetailHTML(sel.mon) + '<div class="team-grid" style="margin-bottom:10px">' + monCard(sel.mon, sel.index, 'pc') + '</div>';
    var typeOpts = '<option value="">Mọi hệ (18)</option>' + TYPE_ORDER.map(function (t) { return '<option value="' + t + '"' + (TM4.pcType === t ? ' selected' : '') + '>' + esc(TM(t).name) + '</option>'; }).join('');
    html += '<div class="row wrap" style="margin-bottom:8px">' +
      '<input class="input" style="max-width:250px" data-i="pc_q" placeholder="🔍 Tìm tên / đặc tính trong PC" value="' + esc(TM4.pcQ) + '">' +
      '<select class="input" style="max-width:160px" data-i="pc_type">' + typeOpts + '</select>' +
      '<select class="input" style="max-width:170px" data-i="pc_sort"><option value="lv"' + (TM4.pcSort === 'lv' ? ' selected' : '') + '>Sắp xếp: Cấp giảm dần</option><option value="bst"' + (TM4.pcSort === 'bst' ? ' selected' : '') + '>Sắp xếp: BST mạnh nhất</option><option value="id"' + (TM4.pcSort === 'id' ? ' selected' : '') + '>Sắp xếp: Số Pokédex</option></select></div>' +
      '<div id="pc-grid-wrap">' + pcGridCellsHTML() + '</div>';
    return html;
  }
  I.pc_q = function (el) { TM4.pcQ = el.value; var w = byId('pc-grid-wrap'); if (w) w.innerHTML = pcGridCellsHTML(); };
  I.pc_type = function (el) { TM4.pcType = el.value; var w = byId('pc-grid-wrap'); if (w) w.innerHTML = pcGridCellsHTML(); };
  I.pc_sort = function (el) { TM4.pcSort = el.value; var w = byId('pc-grid-wrap'); if (w) w.innerHTML = pcGridCellsHTML(); };

  A.mon_detail = function (el) { var u = el.getAttribute('data-uid'); TM4.sel = u; renderTeam(); };
  A.mon_up = function (el) { var i = +el.getAttribute('data-i'); G().swapParty(S(), i, i - 1); UI.act.afterStateChange(); renderTeam(); };
  A.mon_down = function (el) { var i = +el.getAttribute('data-i'); G().swapParty(S(), i, i + 1); UI.act.afterStateChange(); renderTeam(); };
  A.mon_to_pc = function (el) { var r = G().moveMon(S(), el.getAttribute('data-uid'), 'pc'); if (!r.ok) toast(esc(r.reason), 'bad'); else sfx('confirm'); UI.act.afterStateChange(); renderTeam(); };
  A.mon_to_party = function (el) { var r = G().moveMon(S(), el.getAttribute('data-uid'), 'party'); if (!r.ok) toast(esc(r.reason), 'bad'); else { sfx('confirm'); TM4.tab = 'party'; } UI.act.afterStateChange(); renderTeam(); };
  A.mon_release = function (el) {
    var uid = el.getAttribute('data-uid'), f = G().findMon(S(), uid); if (!f) return;
    confirmBox({ title: 'Thả Pokémon?', text: 'Thả ' + monName(f.mon) + ' (Lv ' + f.mon.level + ') về tự nhiên?', danger: true, okLabel: 'Thả đi', onOk: function () { var r = G().releaseMon(S(), uid); if (!r.ok) toast(esc(r.reason), 'bad'); TM4.sel = null; UI.act.afterStateChange(); renderTeam(); } });
  };
  A.mon_rename = function (el) {
    var uid = el.getAttribute('data-uid'), f = G().findMon(S(), uid); if (!f) return;
    var h = openModal({ id: 'rename', title: '✏️ Đặt biệt danh cho ' + esc(monName(f.mon)), size: 'sm', foot: true });
    h.setBody('<input id="rn-inp" class="input" maxlength="20" value="' + esc(monName(f.mon)) + '">');
    h.setFoot('<button class="btn" data-a="modal_close">Hủy</button><button class="btn btn-primary" data-a="rn_save" data-uid="' + esc(uid) + '">Lưu tên</button>');
  };
  A.rn_save = function (el) {
    var f = G().findMon(S(), el.getAttribute('data-uid')), inp = byId('rn-inp');
    if (f && inp) { f.mon.nickname = inp.value.trim() || (SP(f.mon.speciesId) || {}).name; UI.act.afterStateChange(); renderTeam(); }
    var m = modalById('rename'); if (m) closeModal(m);
  };
  A.mon_swap_ab = function (el) {
    var f = G().findMon(S(), el.getAttribute('data-uid')); if (!f) return;
    var sp = SP(f.mon.speciesId), list = (sp && sp.abilities) || [];
    if (list.length < 2) return;
    var idx = (list.indexOf(f.mon.ability) + 1) % list.length;
    f.mon.ability = list[idx];
    sfx('confirm');
    toast('✦ Đã chuyển Đặc tính sang <b>' + esc(abilityMeta(f.mon.ability).name) + '</b>!', 'gold');
    UI.act.afterStateChange(); renderTeam();
  };

  /* Quản lý Học Bí Kíp TM & Kho Chiêu Thức Loài */
  A.mon_moves_mgr = function (el) {
    var uid = el.getAttribute('data-uid'), s = S(), f = G().findMon(s, uid), B = BAT();
    if (!f || !B) return;
    var m = f.mon;
    var pool = B.getLearnableMovePool ? B.getLearnableMovePool(m.speciesId, m.level) : (B.getMovesForSpecies ? B.getMovesForSpecies(m.speciesId, 100, { isCompetitive: true }) : []);
    var tms = Object.keys(s.bag).filter(function (k) { return /^tm_\d+$/.test(k) && s.bag[k] > 0; });
    var h = openModal({ id: 'movemgr', title: '📘 Lĩnh Hội Bí Kíp TM & Tùy Chỉnh Chiêu — ' + esc(monName(m)), size: 'md', foot: true });
    var curIds = (m.moves || []).map(function (x) { return x.id; });
    var html = '<div class="dim" style="margin-bottom:8px">Chọn một chiêu thức mới từ <b>Bí Kíp TM trong túi</b> hoặc <b>Võ học bản năng</b> để truyền thụ cho ' + esc(monName(m)) + ':</div>';
    if (tms.length) {
      html += '<div class="section-title">📘 Bí Kíp Võ Học (TM) đang sở hữu</div><div class="shop-grid">';
      tms.forEach(function (tid) {
        var inf = itemInfo(tid), mvId = inf.moveId || (B.getTMInfo && B.getTMInfo(tid) && B.getTMInfo(tid).moveId);
        var mv = mvId && B.MOVES && B.MOVES[mvId];
        if (!mv) return;
        var can = B.canPokemonLearnTM ? B.canPokemonLearnTM(m, tid) : true;
        var known = curIds.indexOf(mv.id) >= 0;
        html += '<div class="item-card"><div class="ic">📘</div><div class="info"><b>' + esc(inf.name) + '</b> ' + typeChip(mv.type) + '<div class="dim">Uy lực ' + (mv.power || '—') + ' • ' + esc(mv.desc || '') + '</div></div>' +
          '<button class="btn btn-sm btn-primary" data-a="mgr_pick_mv" data-uid="' + esc(uid) + '" data-mv="' + esc(mv.id) + '"' + (!can || known ? ' disabled' : '') + '>' + (known ? 'Đã biết' : (can ? 'Truyền thụ' : 'Khác hệ')) + '</button></div>';
      });
      html += '</div>';
    }
    html += '<div class="section-title">⚡ Võ Học Bản Năng Loài</div><div class="shop-grid">' + (pool || []).map(function (mv) {
      if (typeof mv === 'string') mv = B.MOVES && B.MOVES[mv];
      if (!mv) return '';
      var known = curIds.indexOf(mv.id) >= 0;
      return '<div class="item-card"><div class="info"><b>' + esc(mv.name) + '</b> ' + typeChip(mv.type) + '<div class="dim">' + esc({ physical: 'Vật lý', special: 'Đặc biệt', status: 'Chiến thuật' }[mv.category] || '') + ' • Uy lực ' + (mv.power || '—') + '</div></div>' +
        '<button class="btn btn-sm" data-a="mgr_pick_mv" data-uid="' + esc(uid) + '" data-mv="' + esc(mv.id) + '"' + (known ? ' disabled' : '') + '>' + (known ? 'Đã có' : 'Học chiêu') + '</button></div>';
    }).join('') + '</div>';
    h.setBody(html);
    h.setFoot('<button class="btn" data-a="modal_close">Đóng</button>');
  };
  A.mgr_pick_mv = function (el) {
    var uid = el.getAttribute('data-uid'), mvId = el.getAttribute('data-mv'), f = G().findMon(S(), uid), B = BAT();
    if (!f || !B || !B.MOVES || !B.MOVES[mvId]) return;
    var mm = modalById('movemgr'); if (mm) closeModal(mm);
    UI.promptLearnMove(f.mon, B.MOVES[mvId], function () { G().notify('DOJO_TRAIN', { moveId: mvId }); UI.act.afterStateChange(); if (modalById('team')) renderTeam(); });
  };

  /* Hộp thoại Chọn Giữ / Thay Chiêu Mới khi lên cấp hoặc học TM */
  UI.promptLearnMove = function (mon, newMove, cb) {
    if (!mon || !newMove) { if (cb) cb(false); return; }
    var B = BAT();
    if ((mon.moves || []).some(function (x) { return x.id === newMove.id; })) { if (cb) cb(false); return; }
    if (!mon.moves || mon.moves.length < 4) {
      if (B && B.teachMoveToPokemon) B.teachMoveToPokemon(mon, newMove.id, (mon.moves || []).length);
      else mon.moves.push(Object.assign({ maxPp: newMove.pp }, newMove));
      toast('📘 ' + esc(monName(mon)) + ' đã lĩnh hội <b>' + esc(newMove.name) + '</b>!', 'good');
      if (cb) cb(true);
      return;
    }
    var h = openModal({ id: 'learnmv', title: '📘 Lĩnh Hội Chiêu Mới — ' + esc(monName(mon)), size: 'md', foot: true });
    h._ctx = { mon: mon, move: newMove, cb: cb };
    h.setBody('<div class="ok-green" style="margin-bottom:8px"><b>' + esc(monName(mon)) + '</b> muốn học chiêu mới: ' + typeChip(newMove.type) + ' <b>' + esc(newMove.name) + '</b> (Uy lực: ' + (newMove.power || '—') + ' • PP: ' + newMove.pp + ') — ' + esc(newMove.desc || '') + '</div>' +
      '<div class="dim" style="margin-bottom:6px">Hãy chọn 1 trong 4 chiêu hiện tại để thay thế:</div>' +
      mon.moves.map(function (mv, idx) {
        return '<button class="btn quiz-opt" data-a="learnmv_slot" data-i="' + idx + '">Thay ô ' + (idx + 1) + ': &nbsp;' + typeChip(mv.type) + ' <b>' + esc(mv.name) + '</b> <span class="dim">(Uy lực ' + (mv.power || '—') + ')</span></button>';
      }).join(''));
    h.setFoot('<button class="btn" data-a="learnmv_skip">Giữ nguyên 4 chiêu cũ</button>');
  };
  A.learnmv_slot = function (el) {
    var h = modalById('learnmv'); if (!h) return;
    var idx = +el.getAttribute('data-i'), c = h._ctx, B = BAT();
    if (B && B.teachMoveToPokemon) B.teachMoveToPokemon(c.mon, c.move.id, idx);
    else c.mon.moves[idx] = Object.assign({ maxPp: c.move.pp }, c.move);
    sfx('levelup');
    toast('📘 ' + esc(monName(c.mon)) + ' đã học <b>' + esc(c.move.name) + '</b>!', 'gold');
    var cb = c.cb; closeModal(h); if (cb) cb(true);
  };
  A.learnmv_skip = function () { var h = modalById('learnmv'); if (h) { var cb = h._ctx.cb; closeModal(h); if (cb) cb(false); } };

  /* Võ đường EV & Thảo dược Tính cách nhanh */
  A.mon_dojo = function (el) {
    var uid = el.getAttribute('data-uid'), s = S(), f = G().findMon(s, uid); if (!f) return;
    var items = Object.keys(s.bag).filter(function (id) { var it = itemInfo(id); return s.bag[id] > 0 && (it.kind === 'vitamin' || it.kind === 'mint' || it.kind === 'cuisine'); });
    var h = openModal({ id: 'dojo', title: '🏺 Võ Đường Bồi Dưỡng EV, Tính Cách & Ẩm Thực — ' + esc(monName(f.mon)), size: 'md', foot: true });
    h.setBody(items.length ? '<div class="shop-grid">' + items.map(function (id) {
      var it = itemInfo(id);
      return '<div class="item-card"><div class="ic">' + esc(it.icon) + '</div><div class="info"><b>' + esc(it.name) + '</b> ×' + s.bag[id] + '<div class="dim">' + esc(it.desc || '') + '</div></div>' +
        '<button class="btn btn-sm btn-primary" data-a="bag_apply" data-uid="' + esc(uid) + '" data-id="' + id + '">Sử dụng</button></div>';
    }).join('') + '</div>' : '<div class="empty">Túi chưa có Linh đan EV, Thảo dược Mint hay Ẩm thực đặc sản. Hãy ghé Chợ & Ẩm Thực để mua nhé!</div>');
    h.setFoot('<button class="btn" data-a="open_shop_btn">🏪 Tới Cửa Hàng mua Linh đan / Thảo dược</button><button class="btn" data-a="modal_close">Đóng</button>');
  };

  /* Vật phẩm giữ */
  A.mon_held = function (el) {
    var uid = el.getAttribute('data-uid'), s = S(), f = G().findMon(s, uid); if (!f) return;
    var helds = Object.keys(s.bag).filter(function (id) { var it = itemInfo(id); return s.bag[id] > 0 && (it.kind === 'held' || /^spec_P/.test(id)); });
    var h = openModal({ id: 'held', title: '🎁 Trang bị chiến thuật cho ' + esc(monName(f.mon)), size: 'sm', foot: true });
    h.setBody((f.mon.heldItem ? '<div class="ok-green" style="margin-bottom:8px">Đang giữ: <b>' + esc(itemInfo(f.mon.heldItem).name) + '</b> — ' + esc(itemInfo(f.mon.heldItem).desc || '') + '</div>' : '') +
      (helds.length ? helds.map(function (id) { var it = itemInfo(id); return '<div class="item-card" style="margin:5px 0"><div class="ic">' + esc(it.icon || '🎁') + '</div><div class="info"><b>' + esc(it.name) + '</b> ×' + s.bag[id] + '<div class="dim">' + esc(it.desc || '') + '</div></div><button class="btn btn-sm btn-primary" data-a="held_set" data-uid="' + esc(uid) + '" data-id="' + id + '">Trang bị</button></div>'; }).join('') : '<div class="empty">Túi chưa có trang bị giữ.</div>'));
    h.setFoot((f.mon.heldItem ? '<button class="btn" data-a="held_set" data-uid="' + esc(uid) + '" data-id="">Gỡ trang bị</button>' : '') + '<button class="btn" data-a="modal_close">Đóng</button>');
  };
  A.held_set = function (el) {
    var r = G().giveHeldItem(S(), el.getAttribute('data-uid'), el.getAttribute('data-id') || null);
    if (!r.ok) { toast(esc(r.reason), 'bad'); return; }
    sfx('confirm'); var m = modalById('held'); if (m) closeModal(m); UI.act.afterStateChange(); renderTeam();
  };

  /* Tiến hóa (hỗ trợ chọn nhiều nhánh như Eevee!) */
  UI.promptEvolution = function (uid, toIdOrOptions, itemId, cb) {
    var s = S(), f = G().findMon(s, uid); if (!f) { if (cb) cb(false); return; }
    var m = f.mon, from = m.speciesId, fromName = (SP(from) || {}).name;
    var options = Array.isArray(toIdOrOptions) ? toIdOrOptions : [{ id: toIdOrOptions }];
    if (!options.length) { if (cb) cb(false); return; }
    var h = openModal({ id: 'evo', title: '✨ Ánh Sáng Tiến Hóa!', size: 'sm', foot: true, persistent: true });
    var btnsHTML = options.map(function (opt) {
      var tid = opt.id || opt, tName = (SP(tid) || {}).name;
      return '<button class="btn btn-primary" data-a="evo_go" data-to="' + tid + '">✨ Tiến hóa → ' + esc(tName) + '</button>';
    }).join('');
    h.setBody('<div class="evo-stage"><div class="evo-glow">' + spr(from, 128) + '</div><h3 class="gold" style="margin-top:8px">' + esc(monName(m)) + ' đang cộng hưởng linh khí!</h3>' +
      '<p class="dim">Chọn hình thái tiến hóa mới cho <b>' + esc(fromName) + '</b>' + (itemId ? ' (' + esc(itemInfo(itemId).name) + ')' : '') + ':</p></div>');
    h.setFoot('<button class="btn" data-a="evo_cancel">Để sau</button>' + btnsHTML);
    h._ctx = { uid: uid, item: itemId, cb: cb, from: from };
    h.onClose = function () { if (h._ctx && !h._done && cb) cb(false); };
    sfx('evolve');
  };
  A.evo_cancel = function () { var h = modalById('evo'); if (h) { h._done = true; var cb = h._ctx.cb; closeModal(h); if (cb) cb(false); } };
  A.evo_go = function (el) {
    var h = modalById('evo'); if (!h) return;
    var c = h._ctx, s = S(), toId = +el.getAttribute('data-to');
    if (c.item && !G().removeItem(s, c.item, 1)) { toast('Hết vật phẩm!', 'bad'); return; }
    G().evolve(s, c.uid, toId);
    h._done = true;
    var f = G().findMon(s, c.uid);
    h.setBody('<div class="evo-stage"><div class="evo-glow">' + spr(toId, 128) + '</div><h3 class="gold" style="margin-top:8px">🎉 Chúc mừng!</h3><p><b>' + esc((SP(c.from) || {}).name) + '</b> đã tiến hóa thành <b class="gold">' + esc((SP(toId) || {}).name) + '</b>!</p>' +
      (f ? '<div class="row wrap" style="justify-content:center">' + typeChips(monTypes(f.mon)) + abilityBadge(f.mon.ability) + '</div>' : '') + '</div>');
    h.setFoot('<button class="btn btn-primary" data-a="evo_done">Tuyệt vời!</button>');
    sfx('levelup'); audio('playCry', toId);
    voice('speak', 'evo_done', { context: 'evolution', priority: 'high' });
    UI.act.afterStateChange();
    if (modalById('team')) renderTeam();
  };
  A.evo_done = function () { var h = modalById('evo'); if (h) { var cb = h._ctx.cb; h._done = true; closeModal(h); if (cb) cb(true); } };
  A.mon_evolve = function (el) { UI.promptEvolution(el.getAttribute('data-uid'), +el.getAttribute('data-to'), el.getAttribute('data-item') || null); };
  A.mon_candy = function (el) {
    var uid = el.getAttribute('data-uid'), r = G().useRareCandy(S(), uid);
    if (!r.ok) { toast(esc(r.reason), 'bad'); return; }
    sfx('levelup');
    var f = G().findMon(S(), uid);
    toast('🍬 ' + esc(monName(f.mon)) + ' tăng lên <b>Lv ' + f.mon.level + '</b>!', 'good');
    UI.act.afterStateChange(); renderTeam();
    var afterLearn = function () {
      if (r.evolveOptions && r.evolveOptions.length) setTimeout(function () { UI.promptEvolution(uid, r.evolveOptions, null); }, 250);
    };
    if (r.pendingLearnMoves && r.pendingLearnMoves.length) UI.promptLearnMove(f.mon, r.pendingLearnMoves[0], afterLearn);
    else afterLearn();
  };

  /* Túi đồ V2 (Bán 1 / Bán 5, hỗ trợ TM, Ẩm thực, Võ đường EV, Mint, Đá Ngũ hành) */
  function teamBag() {
    var s = S(), ids = Object.keys(s.bag).filter(function (id) { return s.bag[id] > 0; });
    if (!ids.length) return '<div class="empty">Túi đồ trống.</div>';
    var groups = {};
    ids.forEach(function (id) { var it = itemInfo(id), k = /^spec_P/.test(id) ? 'held' : (it.kind || 'misc'); (groups[k] = groups[k] || []).push(id); });
    var order = ['cuisine', 'tm', 'vitamin', 'mint', 'evo', 'ball', 'heal', 'revive', 'status', 'candy', 'held', 'relic', 'misc'];
    return order.filter(function (k) { return groups[k]; }).map(function (k) {
      return '<div class="section-title">' + esc(KIND_VI[k] || k) + '</div><div class="shop-grid">' + groups[k].map(function (id) {
        var it = itemInfo(id), qty = s.bag[id];
        var usable = ['heal', 'revive', 'status', 'candy', 'evo', 'held', 'cuisine', 'vitamin', 'mint', 'tm'].indexOf(it.kind) >= 0 || /^spec_P/.test(id);
        var canSell = it.price > 0 && it.kind !== 'relic' && it.kind !== 'tm';
        return '<div class="item-card"><div class="ic">' + esc(it.icon || '📦') + '</div><div class="info"><b>' + esc(it.name) + '</b> <span class="gold tabnum">×' + qty + '</span><div class="dim">' + esc(it.desc || '') + '</div></div>' +
          '<div class="col" style="gap:4px">' + (usable ? '<button class="btn btn-sm btn-primary" data-a="bag_use" data-id="' + id + '">' + (it.kind === 'held' || /^spec_P/.test(id) ? 'Trang bị' : (it.kind === 'tm' ? 'Truyền thụ' : 'Dùng')) + '</button>' : '') +
          (canSell ? '<div class="row" style="gap:3px"><button class="btn btn-sm" data-a="bag_sell" data-id="' + id + '" data-q="1">Bán 1</button>' + (qty >= 5 ? '<button class="btn btn-sm" data-a="bag_sell" data-id="' + id + '" data-q="5">×5</button>' : '') + '</div>' : '') + '</div></div>';
      }).join('') + '</div>';
    }).join('');
  }
  A.bag_sell = function (el) {
    var r = G().sell(S(), el.getAttribute('data-id'), +(el.getAttribute('data-q') || 1));
    if (r.ok) { sfx('buy'); toast('Đã bán ×' + r.qty + ', nhận ₫ ' + fmt(r.gain), 'good'); } else toast(esc(r.reason), 'bad');
    UI.act.afterStateChange(); renderTeam();
  };
  A.bag_use = function (el) {
    var id = el.getAttribute('data-id'), s = S(), it = itemInfo(id), kind = /^spec_P/.test(id) ? 'held' : it.kind, B = BAT();
    var h = openModal({ id: 'useitem', title: esc((it.icon || '') + ' ' + it.name) + ' — chọn Pokémon', size: 'sm', foot: true });
    var mons = s.party.concat(['held', 'evo', 'tm', 'vitamin', 'mint', 'cuisine'].indexOf(kind) >= 0 ? s.pc.slice(0, 60) : []);
    h.setBody('<div class="dim" style="margin-bottom:6px">' + esc(it.desc || '') + '</div>' + mons.map(function (m) {
      var p = m.maxHp ? m.currentHp / m.maxHp : 0, ok = true, note = '';
      if (kind === 'heal') { ok = m.currentHp > 0 && (m.currentHp < m.maxHp || (it.cureStatus && m.status)); note = m.currentHp <= 0 ? 'đã gục' : (!ok ? 'đầy HP' : ''); }
      else if (kind === 'revive') { ok = m.currentHp <= 0; note = ok ? '' : 'còn khỏe'; }
      else if (kind === 'status') { ok = !!m.status; note = ok ? '' : 'bình thường'; }
      else if (kind === 'candy') { ok = m.level < 100; }
      else if (kind === 'evo') { ok = G().evoOptionsFor(m, id).length > 0; note = ok ? 'có thể tiến hóa!' : 'không hợp'; }
      else if (kind === 'tm') { ok = B && B.canPokemonLearnTM ? B.canPokemonLearnTM(m, id) : true; note = ok ? 'tương thích' : 'khác hệ'; }
      else if (kind === 'held') { ok = !s.activeTournament || s.pc.indexOf(m) >= 0; }
      return '<button class="pick-card' + (ok ? '' : ' bad') + '" style="width:100%;margin:4px 0" data-a="bag_apply" data-uid="' + esc(m.uid) + '" data-id="' + id + '"' + (ok ? '' : ' disabled') + '>' + monSpr(m, 44) + '<div class="grow" style="font-size:12.5px"><b>' + esc(monName(m)) + '</b> Lv ' + m.level + '<div class="tabnum">HP ' + m.currentHp + '/' + m.maxHp + ' • ❤ ' + (m.friendship || 80) + '</div>' + barHTML(p, hpCls(p), 'thin') + '</div><span class="gold" style="font-size:11px">' + esc(note) + '</span></button>';
    }).join(''));
    h.setFoot('<button class="btn" data-a="modal_close">Đóng</button>');
  };
  A.bag_apply = function (el) {
    var id = el.getAttribute('data-id'), uid = el.getAttribute('data-uid'), s = S(), it = itemInfo(id), kind = /^spec_P/.test(id) ? 'held' : it.kind, g = G(), B = BAT(), r;
    var closeSub = function () { var m1 = modalById('useitem'); if (m1) closeModal(m1); var m2 = modalById('dojo'); if (m2) closeModal(m2); };
    if (kind === 'held') { r = g.giveHeldItem(s, uid, id); if (!r.ok) { toast(esc(r.reason), 'bad'); return; } sfx('confirm'); closeSub(); }
    else if (kind === 'candy') { closeSub(); A.mon_candy({ getAttribute: function () { return uid; } }); return; }
    else if (kind === 'evo') { var o = g.evoOptionsFor(g.findMon(s, uid).mon, id); closeSub(); if (o.length) UI.promptEvolution(uid, o, id); return; }
    else if (kind === 'tm') {
      var tmInfo = B && B.getTMInfo ? B.getTMInfo(id) : null;
      var mv = tmInfo && B.MOVES && B.MOVES[tmInfo.moveId];
      closeSub();
      if (mv) UI.promptLearnMove(g.findMon(s, uid).mon, mv, function (ok) { if (ok) g.notify('DOJO_TRAIN', { tmId: id }); UI.act.afterStateChange(); if (modalById('team')) renderTeam(); });
      return;
    } else {
      r = g.useHealItem(s, uid, id);
      if (!r.ok) { toast(esc(r.reason), 'bad'); return; }
      sfx('heal'); toast('✨ ' + esc(r.message || ('Đã dùng ' + it.name)), 'good');
      closeSub();
      if (r.evolveTo) setTimeout(function () { UI.promptEvolution(uid, r.evolveTo, null); }, 250);
    }
    UI.act.afterStateChange(); if (modalById('team')) renderTeam();
  };

  /* Cửa hàng & Ẩm thực V2 (Mua 1 / 5 / 10) */
  function teamShop() {
    var s = S(), stock = G().shopStock(s.provinceId);
    var cats = [['all', 'Tất cả'], ['local', '🍜 Đặc sản & Bí kíp Tỉnh'], ['ball', 'Bóng'], ['heal', 'Thuốc'], ['evo', 'Đá Ngũ Hành & Kẹo'], ['dojo', '🏺 Võ Đường EV & Mint'], ['held', 'Trang bị Chiến thuật']];
    var filt = stock.filter(function (it) {
      if (TM4.shopCat === 'all') return true;
      if (TM4.shopCat === 'local') return it.specialty || it.cuisine || it.kind === 'tm';
      if (TM4.shopCat === 'heal') return ['heal', 'revive', 'status'].indexOf(it.kind) >= 0;
      if (TM4.shopCat === 'evo') return it.kind === 'evo' || it.kind === 'candy';
      if (TM4.shopCat === 'dojo') return it.kind === 'vitamin' || it.kind === 'mint';
      return it.kind === TM4.shopCat;
    });
    var p = PV(s.provinceId);
    return '<div class="dim" style="margin-bottom:6px">🏪 Chợ Đặc Sản & Võ Học <b>' + esc(p ? p.name : '') + '</b> — Ẩm thực: <b class="gold">' + esc(p && p.cuisineItem ? p.cuisineItem.name : '—') + '</b> • Bảo vật: <b class="gold">' + esc(p && p.specialtyItem ? p.specialtyItem.name : '—') + '</b></div>' +
      '<div class="region-tabs">' + cats.map(function (c) { return '<button class="region-tab' + (TM4.shopCat === c[0] ? ' on' : '') + '" data-a="shop_cat" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="shop-grid">' + filt.map(function (it) {
        var isHi = it.specialty || it.cuisine || it.kind === 'tm';
        return '<div class="item-card"' + (isHi ? ' style="border-color:var(--gold)"' : '') + '><div class="ic">' + esc(it.icon || '📦') + '</div><div class="info"><b>' + esc(it.name) + '</b> <span class="muted">(có ' + G().itemCount(s, it.id) + ')</span><div class="dim">' + esc(it.desc || '') + '</div><div class="gold tabnum">₫ ' + fmt(it.price) + '</div></div>' +
          '<div class="col" style="gap:3px"><button class="btn btn-sm btn-primary" data-a="shop_buy" data-id="' + it.id + '" data-q="1">Mua 1</button>' +
          (it.kind !== 'tm' ? '<div class="row" style="gap:3px"><button class="btn btn-sm" data-a="shop_buy" data-id="' + it.id + '" data-q="5">×5</button><button class="btn btn-sm" data-a="shop_buy" data-id="' + it.id + '" data-q="10">×10</button></div>' : '') + '</div></div>';
      }).join('') + '</div>';
  }
  A.shop_cat = function (el) { TM4.shopCat = el.getAttribute('data-c'); renderTeam(); };
  A.shop_buy = function (el) {
    var r = G().buy(S(), el.getAttribute('data-id'), +el.getAttribute('data-q'), S().provinceId);
    if (!r.ok) { toast(esc(r.reason), 'bad'); sfx('error'); return; }
    sfx('buy'); toast('🛒 Đã mua ×' + r.qty + ' ' + esc(r.item.name) + ' (−₫ ' + fmt(r.cost) + ')', 'good');
    voice('speak', 'shop_buy', { context: 'market', speaker: 'Chủ Tiệm Tạp Hóa', priority: 'normal' });
    UI.act.afterStateChange(); renderTeam();
  };
  UI.openShop = function () { TM4.tab = 'shop'; UI.openTeam('shop'); };

  /* ======================================================================
     LƯU 5 HỒ SƠ / CÀI ĐẶT
     ====================================================================== */
  UI.openSettings = function () {
    var s = S(), muted = audio('isMuted'), vol = audio('getVolume');
    var vMode = voice('getMode') || 'auto', vVol = voice('getVolume'), vMeta = voice('getModeMeta', vMode) || { hint: '' };
    var slots = G().listSaveSlots ? G().listSaveSlots() : [];
    var curSlot = G().getActiveSlot ? G().getActiveSlot() : 1;
    var displayOptions=global.Voyage.displayOptions();
    var qa = global.PKVN_QA && global.PKVN_QA.enabled;
    var h = openModal({ id: 'settings', title: 'Hồ sơ và cài đặt', size: 'md', foot: true });
    var slotsHTML = '<div class="section-title">5 hồ sơ độc lập</div><div class="slot-grid">' + slots.map(function (sl) {
      var sm = sl.summary;
      return '<div class="slot-card' + (sl.slot === curSlot ? ' active' : '') + '"><div class="row"><b>Hồ sơ ' + sl.slot + '</b>' + (sl.slot === curSlot ? '<span class="chip chip-gold right">Đang dùng</span>' : '') + '</div>' +
        (sm ? '<div class="dim">' + esc(sm.name) + ' • ' + esc(sm.provinceName) + '<br>📖 ' + sm.caught + '/1.025 • 🏅 ' + sm.badges + '/64</div>' : '<div class="muted">Trống — Sẵn sàng lưu bản sao</div>') +
        '<div class="row wrap" style="margin-top:4px"><button class="btn btn-sm btn-primary" data-a="slot_save" data-s="' + sl.slot + '">Lưu vào đây</button>' +
        (!sl.empty ? '<button class="btn btn-sm" data-a="slot_load" data-s="' + sl.slot + '">Tải</button>' : '') + '</div></div>';
    }).join('') + '</div>';

    h.setBody('<div class="row wrap"><button class="btn" data-a="v_help">Cách chơi</button><button class="btn" data-a="v_full">Toàn màn hình</button></div>'+displayOptions+slotsHTML +
      '<div class="setting-row"><div class="lbl"><b>Âm thanh Ngũ cung 8 Vùng miền</b><small>Hòa tấu sáo trúc, đàn tranh, đàn bầu, cồng chiêng có vang không gian.</small></div><button class="btn" data-a="set_mute">' + (muted ? '🔇 Đang tắt — bật lại' : '🔊 Đang bật — tắt') + '</button>' +
      '<input type="range" min="0" max="100" value="' + Math.round((vol == null ? 0.5 : vol) * 100) + '" data-i="set_vol" style="width:120px"></div>' +
      '<div class="setting-row"><div class="lbl"><b>🎙️ Giọng Lồng Tiếng AI</b><small id="set-voice-hint">' + esc(vMeta.hint) + '</small></div>' +
      '<div class="voice-chips">' + voiceChipsHTML(vMode, false) + '</div>' +
      '<div class="row wrap"><input type="range" min="0" max="100" value="' + Math.round((vVol == null ? 0.92 : vVol) * 100) + '" data-i="set_voice_vol" aria-label="Âm lượng giọng AI" style="width:110px">' +
      '<button class="btn btn-sm" data-a="v_preview">▶ Nghe thử</button></div></div>' +
      '<div class="setting-row"><div class="lbl"><b>Sao lưu và chuyển máy</b><small>Bạn có thể nhập hồ sơ từ các bản cũ.</small></div><button class="btn" data-a="set_export">⬇ Tải tệp .json</button><button class="btn" data-a="set_copy">📋 Sao chép</button></div>' +
      '<textarea id="set-json" class="input" placeholder="Dán nội dung JSON bản lưu vào đây nếu muốn nhập…"></textarea><div class="row wrap" style="margin-top:6px"><input type="file" accept=".json,application/json" data-i="set_file" style="max-width:220px"><button class="btn btn-sm" data-a="set_import">⬆ Nhập JSON</button></div>' +
      '<div class="setting-row"><div class="lbl"><b>Phím tắt nhanh</b><small><span class="kbd">WASD</span> di chuyển • <span class="kbd">Shift</span> chạy • <span class="kbd">E</span> tương tác • <span class="kbd">M</span> bản đồ • <span class="kbd">P</span> Pokédex • <span class="kbd">Q</span> nhiệm vụ • <span class="kbd">T</span> giải đấu • <span class="kbd">B</span> đội hình • <span class="kbd">I</span> túi đồ • <span class="kbd">O</span> cửa hàng • <span class="kbd">V</span> đổi giọng AI • <span class="kbd">1–4</span> chọn chiêu trong trận</small></div></div>' +
      (qa ? '<div class="section-title">⚡ Công cụ Kiểm định (QA)</div><div class="row wrap"><select class="input" id="qa-prov" style="max-width:220px">' + (global.PKVN_PROVINCES || []).map(function (p) { return '<option value="' + p.id + '">' + p.id + ' • ' + esc(p.name) + '</option>'; }).join('') + '</select><button class="btn btn-sm" data-a="qa_tp">Dịch chuyển</button><button class="btn btn-sm" data-a="qa_master">Hồ sơ Đại Sư</button><button class="btn btn-sm" data-a="qa_world">Giải Thế Giới</button><button class="btn btn-sm" data-a="qa_battle">Trận hoang dã</button></div>' : '') +
      '<div class="setting-row"><div class="lbl"><b>Màn hình chính</b><small>Quay về màn hình khởi tạo.</small></div><button class="btn" data-a="set_title">🏠 Về màn hình chính</button></div>');
    h.setFoot('<button class="btn" data-a="modal_close">Đóng</button>');
  };
  A.slot_save = function(el){
    var n=+el.dataset.s;
    if (n!==G().getActiveSlot() && G().saveSummary(n)) {
      confirmBox({title:'Thay hồ sơ '+n+'?', text:'Tiến trình trong hồ sơ này sẽ được thay bằng bản sao của đội hiện tại.',okLabel:'Thay hồ sơ',danger:true,onOk:function(){saveAs(el);}});
    } else saveAs(el);
  };
  function saveAs(el) { var n = +el.getAttribute('data-s'); var ok = G().save(n); toast(ok ? '💾 Đã lưu vào Hồ sơ ' + n + '!' : 'Không lưu được.', ok ? 'good' : 'bad'); if (ok) voice('speak', 'save_ok', { context: 'system', priority: 'normal' }); UI.openSettings(); };
  A.slot_load = function (el) { var n = +el.getAttribute('data-s'); if (G().load(n)) { closeAllModals(); toast('✅ Đã tải Hồ sơ ' + n + '!', 'good'); UI.act.continueGame(true); } };
  A.set_mute = function () { audio('toggleMute'); refreshHUD(); UI.openSettings(); };
  I.set_vol = function (el) { audio('setVolume', (+el.value) / 100); };
  I.set_voice_vol = function (el) { voice('setVolume', (+el.value) / 100); };
  A.set_export = function () {
    var blob = new Blob([G().exportJSON()], { type: 'application/json' }), a = doc.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'pokemon_vietnam_V10_ho_so_'+G().getActiveSlot()+'.json'; doc.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('⬇ Đã xuất tệp lưu.', 'good');
  };
  A.set_copy = function () {
    var txt = G().exportJSON(), ta = byId('set-json'); if (ta) { ta.value = txt; ta.select(); }
    try { if (global.navigator.clipboard) global.navigator.clipboard.writeText(txt); toast('📋 Đã sao chép JSON.', 'good'); } catch (e) { /* bỏ qua */ }
  };
  I.set_file = function (el) {
    var f = el.files && el.files[0]; if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { var ta = byId('set-json'); if (ta) ta.value = String(fr.result); toast('Đã đọc tệp — bấm Nhập JSON.', 'gold'); };
    fr.readAsText(f);
  };
  A.set_import = function () {
    var ta = byId('set-json'), txt = ta ? ta.value.trim() : '';
    if (!txt) { toast('Chưa có nội dung JSON.', 'bad'); return; }
    confirmBox({title:'Nhập hồ sơ?', text:'Tệp này sẽ thay thế hồ sơ '+G().getActiveSlot()+' của bản V10.', okLabel:'Nhập hồ sơ', danger:true, onOk:function(){applySave(txt);}});
  };
  function applySave(txt){
    var r = G().importJSON(txt); if (!r.ok) { toast(esc(r.reason), 'bad'); return; }
    closeAllModals(); toast('✅ Đã nhập bản lưu!', 'good'); UI.act.continueGame(true);
  };
  A.set_title = function () { G().save(); closeAllModals(); UI.act.toTitle(); };
  A.qa_tp = function () { var v = byId('qa-prov').value; global.PKVN_QA.teleport(v); closeAllModals(); };
  A.qa_master = function () { global.PKVN_QA.masterPreset(); closeAllModals(); };
  A.qa_world = function () { global.PKVN_QA.gotoWorldChampionship(); closeAllModals(); };
  A.qa_battle = function () { closeAllModals(); global.PKVN_QA.wildBattle(); };

  /* ======================================================================
     GIAO DIỆN CHIẾN ĐẤU 2.5D V2.0
     (Đặc tính • Thời tiết & Địa hình • Khiên Thần Thú 2 Pha • Linh Khí Đất Việt • Phím tắt 1-4)
     ====================================================================== */
  var BT = { el: null, view: null, tab: 'fight', itemPick: null, busy: false, handlers: null };
  var B = UI.battle;
  var STATUS_VI = { burn: 'Bỏng', paralyze: 'Tê Liệt', poison: 'Độc', bad_poison: 'Độc Kịch', sleep: 'Ngủ', freeze: 'Đóng Băng' };
  var DEX_ICON = { caught: '<span class="green">⬤ Đã thu phục</span>', seen: '<span class="gold">◐ Đã gặp</span>', unknown: '<span class="cyan">○ Loài mới!</span>' };
  var WX_PILL = {
    rain: ['wx-rain', '🌧️ Mưa Rào (Nước ×1.5 • Lửa ×0.5)'],
    sun: ['wx-sun', '☀️ Nắng Gắt (Lửa ×1.5 • Nước ×0.5)'],
    sandstorm: ['wx-sandstorm', '🌪️ Bão Cát (Đá +50% Thủ ĐB)'],
    snow: ['wx-snow', '❄️ Tuyết Sương (Băng +50% Thủ)']
  };
  var TR_PILL = {
    electric: '⚡ Điện Trường', grassy: '🌿 Thảo Trường', psychic: '🔮 Linh Trường', misty: '🌸 Sương Tiên'
  };

  B.open = function (ctx) {
    BT.view = null; BT.tab = 'fight'; BT.itemPick = null; BT.busy = false; BT.handlers = ctx.handlers || {};
    var el = byId('battle-overlay');
    BT.el = el;
    el.classList.add('show');
    var vm = voice('getModeMeta') || { icon: '🎙️', shortLabel: 'Tự động' };
    el.innerHTML = '<div class="b-topbar"><div class="b-banner' + (ctx.world ? ' world' : '') + '" id="b-banner">' + esc(ctx.banner || '') + '</div><div class="b-fieldbar" id="b-fieldbar"></div></div><button class="b-voice-pill" id="b-voice-btn" data-a="b_voice_cycle" title="Đổi chế độ giọng lồng tiếng AI (V)">' + vm.icon + ' ' + esc(vm.shortLabel) + '</button>' +
      '<div class="b-info enemy" id="b-enemy"></div><div class="b-info player" id="b-player"></div>' +
      '<div class="b-bottom"><div class="b-log" id="b-log" aria-live="polite"></div><div class="b-panel"><div class="b-tabs" id="b-tabs"></div><div class="b-content" id="b-content"></div></div></div>';
    byId('hud').classList.add('hidden');
  };
  B.banner = function (txt, world) { var b = byId('b-banner'); if (b) { b.textContent = txt; b.classList.toggle('world', !!world); } };
  B.log = function (text, cls) {
    var box = byId('b-log'); if (!box) return;
    var p = doc.createElement('p'); p.className = cls || ''; p.innerHTML = text;
    box.appendChild(p);
    while (box.children.length > 120) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  };
  B.clearLog = function () { var box = byId('b-log'); if (box) box.innerHTML = ''; };
  B.setBusy = function (b) {
    BT.busy = !!b;
    var c = byId('b-content'), t = byId('b-tabs');
    if (c) { c.inert = !!b; c.style.opacity = b ? 0.45 : 1; c.style.pointerEvents = b ? 'none' : ''; }
    if (t) { t.inert = !!b; t.style.pointerEvents = b ? 'none' : ''; t.style.opacity = b ? 0.6 : 1; }
  };
  B.view = function (v) {
    BT.view = v;
    if (v.forceSwitch) BT.tab = 'team';
    renderBattle();
  };

  function battleSideBox(side, d, field) {
    if (!d) return '';
    var p = d.maxHp ? d.hp / d.maxHp : 0;
    var balls = '';
    if (d.ballsTotal > 1) { for (var i = 0; i < d.ballsTotal; i++) balls += '<span class="ball' + (i < d.ballsAlive ? '' : ' out') + '"></span>'; }
    var shieldHTML = '';
    if (side === 'enemy' && field && field.bossPhase === 1 && field.bossShieldMax > 0) {
      var spct = clamp((field.bossShieldHp || 0) / field.bossShieldMax, 0, 1);
      shieldHTML = '<div class="hpline" style="margin-bottom:3px"><b class="cyan">🛡️ Khiên</b>' + barHTML(spct, 'shield') + '<span class="cyan tabnum">' + Math.ceil(spct * 100) + '%</span></div>';
    }
    return '<div class="nm">' + esc(d.name) + (d.isShiny ? ' ✨' : '') + (d.status ? '<span class="status-tag st-' + esc(d.status) + '">' + esc(STATUS_VI[d.status] || d.status) + '</span>' : '') + '<span class="lvl">Lv ' + d.level + '</span></div>' +
      (d.trainerName ? '<div class="dim" style="font-size:11.8px">' + esc(d.trainerName) + '</div>' : '') +
      '<div class="row wrap typerow" style="gap:4px;margin:3px 0">' + typeChips(d.types) + (d.ability ? abilityBadge(d.ability) : '') + (d.heldItem && side === 'player' ? '<span class="chip" style="font-size:10.5px">' + esc(itemInfo(d.heldItem).icon) + ' ' + esc(itemInfo(d.heldItem).name) + '</span>' : '') + '</div>' +
      shieldHTML +
      '<div class="hpline"><b>HP</b>' + barHTML(p, hpCls(p)) + '<span class="tabnum">' + (side === 'player' ? d.hp + '/' + d.maxHp : Math.ceil(p * 100) + '%') + '</span></div>' +
      (side === 'enemy' && d.dex ? '<div class="dexline" style="font-size:11px;margin-top:2px">' + (DEX_ICON[d.dex] || '') + (field && field.bossPhase === 2 ? ' • <b class="cyan">Đã vỡ Khiên — Có thể thu phục!</b>' : '') + '</div>' : '') +
      (side === 'player' && d.expRatio != null ? '<div class="hpline"><b>EXP</b>' + barHTML(d.expRatio, 'exp', 'thin') + '</div>' : '') +
      (balls ? '<div class="balls" title="Số Pokémon còn sức chiến đấu">' + balls + '</div>' : '');
  }
  function effTag(e) {
    if (e == null || e === 1) return '';
    if (e >= 4) return '<span class="eff-tag eff-x4">Siêu hiệu quả ×4</span>';
    if (e >= 2) return '<span class="eff-tag eff-x2">Siêu hiệu quả ×2</span>';
    if (e === 0) return '<span class="eff-tag eff-zero">Vô hiệu</span>';
    if (e <= 0.25) return '<span class="eff-tag eff-quarter">Ít hiệu quả ×¼</span>';
    return '<span class="eff-tag eff-half">Ít hiệu quả ×½</span>';
  }
  function renderFieldBar(f) {
    var box = byId('b-fieldbar'); if (!box) return;
    if (!f) { box.innerHTML = ''; return; }
    var pills = [];
    if (f.weather && f.weather !== 'clear' && WX_PILL[f.weather]) {
      pills.push('<span class="field-pill ' + WX_PILL[f.weather][0] + '">' + WX_PILL[f.weather][1] + (f.weatherTurns ? ' (' + f.weatherTurns + ')' : '') + '</span>');
    }
    if (f.terrain && f.terrain !== 'none' && TR_PILL[f.terrain]) {
      pills.push('<span class="field-pill">' + TR_PILL[f.terrain] + (f.terrainTurns ? ' (' + f.terrainTurns + ')' : '') + '</span>');
    }
    if (f.spiritActiveTurns > 0) {
      pills.push('<span class="field-pill spirit">🐉 ' + esc(f.spiritName || 'Linh Khí Đất Việt') + ' (' + f.spiritActiveTurns + ' lượt)</span>');
    }
    if (f.bossPhase === 1) pills.push('<span class="field-pill" style="border-color:var(--cyan);color:var(--cyan)">🔱 Bí Cảnh Pha 1: Phá Khiên Linh Khí</span>');
    else if (f.bossPhase === 2) pills.push('<span class="field-pill" style="border-color:var(--jade);color:#a6f0cd">🔱 Bí Cảnh Pha 2: Mở khóa Thu Phục!</span>');
    if (f.collectorBonusPct > 0) pills.push('<span class="field-pill">📖 Hào quang Pokédex +' + f.collectorBonusPct + '%</span>');
    box.innerHTML = pills.join('');
  }

  function renderBattle() {
    var v = BT.view; if (!v) return;
    var en = byId('b-enemy'), pl = byId('b-player'), tabs = byId('b-tabs'), content = byId('b-content');
    if (!en) return;
    renderFieldBar(v.field);
    en.innerHTML = battleSideBox('enemy', v.enemy, v.field);
    pl.innerHTML = battleSideBox('player', v.player, v.field);

    var T = [['fight', 'Chiêu thức <kbd>F</kbd>'], ['bag', 'Bóng & túi <kbd>I</kbd>'], ['team', 'Đổi quân <kbd>B</kbd>'], ['run', v.canRun ? '🏃 Rút Lui' : '🚪 Đầu Hàng']];
    var spBtn = '';
    if (v.spirit && v.spirit.unlocked) {
      spBtn = '<button class="btn spirit-btn' + (v.spirit.used || v.forceSwitch ? ' used' : '') + '" data-a="b_spirit"' + (v.spirit.used || v.forceSwitch ? ' disabled' : '') + ' title="Kích hoạt 1 lần/trận: Hồi 20% HP & Cường hóa đồng đội 3 lượt">🐉 ' + (v.spirit.used ? 'Đã Cộng Hưởng' : esc(v.spirit.shortName || 'Linh Khí [5]')) + '</button>';
    }
    tabs.innerHTML = T.map(function (t) { return '<button class="btn' + (BT.tab === t[0] ? ' on' : '') + '" data-a="b_tab" data-t="' + t[0] + '"' + (v.forceSwitch && t[0] !== 'team' ? ' disabled' : '') + '>' + t[1] + '</button>'; }).join('') + spBtn;

    var html = '';
    if (BT.tab === 'fight') {
      // Chỉ so sánh uy lực theo hệ và thời tiết, chưa tính chỉ số hai bên.
      var weather = v.field && v.field.weather;
      var scores = v.moves.map(function (m) {
        if (m.disabled || !m.pp || !m.power || !m.eff) return 0;
        var factor = (v.player.types || []).indexOf(m.type) >= 0 ? 1.5 : 1;
        if (weather === 'rain' || weather === 'sun') {
          if (m.type === 'water') factor *= weather === 'rain' ? 1.5 : 0.5;
          if (m.type === 'fire') factor *= weather === 'sun' ? 1.5 : 0.5;
        }
        return m.power * m.eff * factor;
      });
      var best = Math.max.apply(null, scores);
      var catchNow = v.canBall && v.bag && v.bag.balls && v.bag.balls.length && v.enemy.hp > 0 && v.enemy.hp <= v.enemy.maxHp / 4;
      if (catchNow) tabs.querySelector('[data-t="bag"]').classList.add('catch-ready');
      html = '<div class="move-grid">' + v.moves.map(function (m, i) {
        var pick = !catchNow && best > 0 && scores[i] === best;
        var note = pick ? 'Uy lực cao nhất sau khi tính hệ, cùng hệ và thời tiết. Sát thương còn tùy chỉ số, đặc tính và độ chính xác.' : '';
        return '<button class="move-btn' + (pick ? ' suggested' : '') + '" title="' + note + '" style="border-left-color:' + TM(m.type).color + '" data-a="b_move" data-i="' + m.index + '"' + (m.disabled ? ' disabled' : '') + '><span class="mn"><span class="hk">' + (m.index + 1) + '</span>' + esc(m.name) + '</span>' +
          '<span class="mi">' + typeChip(m.type) + '<span>' + esc({ physical: 'Vật lý', special: 'Đặc biệt', status: 'Chiến thuật' }[m.category] || '') + '</span>' + (m.power ? '<span>Uy lực <b>' + m.power + '</b></span>' : '') + '<span class="tabnum">PP ' + m.pp + '/' + m.maxPp + '</span></span>' +
          '<span class="tactic">' + effTag(m.eff) + (pick ? '<b>◆ Gợi ý</b>' : '') + '</span>' +
          (m.reason ? '<span class="red" style="font-size:11px">' + esc(m.reason) + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    } else if (BT.tab === 'bag') {
      if (BT.itemPick) {
        var itp = itemInfo(BT.itemPick);
        html = '<div class="row" style="margin-bottom:6px"><b>' + esc(itp.icon || '') + ' ' + esc(itp.name) + '</b> — chọn Pokémon:<button class="btn btn-sm right" data-a="b_item_cancel">Hủy</button></div><div class="b-team">' + v.team.map(function (m) {
          return '<button class="pick-card" data-a="b_item_use" data-i="' + m.index + '">' + spr(m.speciesId, 36) + '<div style="font-size:12px"><b>' + esc(m.name) + '</b> Lv ' + m.level + '<div class="tabnum">' + m.hp + '/' + m.maxHp + '</div></div></button>';
        }).join('') + '</div>';
      } else {
        var balls = v.bag.balls || [], items = v.bag.items || [];
        var ballNote = !v.canBall ? (v.field && v.field.bossPhase === 1 ? '<span class="cyan" style="font-size:12px">(Phá Khiên Pha 1 để mở khóa thu phục Thần Thú!)</span>' : '<span class="muted" style="font-size:12px">(Chỉ bắt Pokémon hoang dã / Bí cảnh)</span>') : '';
        html = '<div class="section-title" style="margin:0 0 4px">Pokéball ' + ballNote + '</div><div class="b-bag">' +
          (balls.length ? balls.map(function (b) { return '<button class="btn" data-a="b_ball" data-id="' + b.id + '"' + (v.canBall ? '' : ' disabled') + ' title="' + esc(b.desc || '') + '">' + esc(b.icon || '⚪') + ' ' + esc(b.name) + ' <b class="gold">×' + b.qty + '</b></button>'; }).join('') : '<span class="muted">Hết bóng!</span>') + '</div>' +
          '<div class="section-title" style="margin:8px 0 4px">Thuốc & Vật phẩm ' + (v.canItems ? '' : '<span class="red" style="font-size:12px">⚖️ Cấm dùng trong giải đấu</span>') + '</div><div class="b-bag">' +
          (items.length ? items.map(function (b) { return '<button class="btn" data-a="b_item" data-id="' + b.id + '"' + (v.canItems ? '' : ' disabled') + '>' + esc(b.icon || '🧪') + ' ' + esc(b.name) + ' <b class="gold">×' + b.qty + '</b></button>'; }).join('') : '<span class="muted">Không có thuốc.</span>') + '</div>';
      }
    } else if (BT.tab === 'team') {
      html = (v.forceSwitch ? '<div class="lock-red" style="margin-bottom:6px">' + esc(v.switchPrompt || 'Hãy chọn Pokémon tiếp theo ra sân!') + '</div>' : '') + '<div class="b-team">' + v.team.map(function (m) {
        var p = m.maxHp ? m.hp / m.maxHp : 0, dis = m.active || m.fainted;
        return '<button class="pick-card' + (dis ? ' bad' : '') + '" data-a="b_switch" data-i="' + m.index + '"' + (dis ? ' disabled' : '') + '>' + spr(m.speciesId, 40, m.fainted ? 'faded' : '') + '<div class="grow" style="font-size:12px"><b>' + esc(m.name) + '</b> Lv ' + m.level + (m.active ? ' <span class="gold">(đang đấu)</span>' : '') + (m.fainted ? ' <span class="red">(gục)</span>' : '') + '<div class="tabnum">' + m.hp + '/' + m.maxHp + '</div>' + barHTML(p, hpCls(p), 'thin') + '</div></button>';
      }).join('') + '</div>';
    } else {
      html = v.canRun ? '<div class="col"><p class="dim">Rút lui khỏi trận chiến hiện tại?</p><button class="btn btn-primary btn-lg" data-a="b_run">🏃 Thử rút lui</button></div>'
        : '<div class="col"><p class="dim">Không thể bỏ chạy khỏi trận đấu Huấn Luyện Viên hoặc Giải đấu. Bạn có thể <b class="red">đầu hàng</b>.</p><button class="btn btn-danger" data-a="b_forfeit">🚪 Đầu hàng trận này</button></div>';
    }
    content.innerHTML = html;
    B.setBusy(BT.busy);
  }

  A.b_tab = function (el) { BT.tab = el.getAttribute('data-t'); BT.itemPick = null; renderBattle(); };
  A.b_move = function (el) { if (BT.handlers.move) BT.handlers.move(+el.getAttribute('data-i')); };
  A.b_spirit = function () { if (BT.handlers.spirit) BT.handlers.spirit(); };
  A.b_ball = function (el) { if (BT.handlers.ball) BT.handlers.ball(el.getAttribute('data-id')); };
  A.b_item = function (el) { BT.itemPick = el.getAttribute('data-id'); renderBattle(); };
  A.b_item_cancel = function () { BT.itemPick = null; renderBattle(); };
  A.b_item_use = function (el) { var id = BT.itemPick; BT.itemPick = null; BT.tab = 'fight'; if (BT.handlers.item) BT.handlers.item(id, +el.getAttribute('data-i')); };
  A.b_switch = function (el) { BT.tab = 'fight'; if (BT.handlers.switchTo) BT.handlers.switchTo(+el.getAttribute('data-i')); };
  A.b_run = function () { BT.tab = 'fight'; if (BT.handlers.run) BT.handlers.run(); };
  A.b_forfeit = function () { confirmBox({ title: 'Đầu hàng?', text: 'Bạn sẽ thua trận này. Chắc chắn?', danger: true, okLabel: 'Đầu hàng', onOk: function () { BT.tab = 'fight'; if (BT.handlers.forfeit) BT.handlers.forfeit(); } }); };
  B.setTab = function (t) { BT.tab = t; renderBattle(); };
  doc.addEventListener('keydown', function (e) {
    if (B.isOpen() && /^(?:[1-5rfib]|Escape)$/i.test(e.key) &&
        (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing)) {
      e.stopPropagation();
    }
  }, true);
  B.triggerHotkey = function (key) {
    if (UI.modals.length || $('#battle-overlay .b-result')) return false;
    if (!B.isOpen() || BT.busy || !BT.view || BT.view.forceSwitch) return false;
    var tab = { f: 'fight', i: 'bag', b: 'team', escape: 'fight' }[key.toLowerCase()];
    if (tab) { BT.itemPick = null; B.setTab(tab); return true; }
    if (BT.tab !== 'fight') return false;
    if (['1', '2', '3', '4'].indexOf(key) >= 0) {
      var idx = +key - 1, mv = BT.view.moves && BT.view.moves[idx];
      if (mv && !mv.disabled && BT.handlers.move) { BT.handlers.move(idx); return true; }
    } else if ((key === '5' || key === 'r' || key === 'R') && BT.view.spirit && BT.view.spirit.unlocked && !BT.view.spirit.used && BT.handlers.spirit) {
      BT.handlers.spirit(); return true;
    }
    return false;
  };

  B.result = function (o) {
    var el = BT.el || byId('battle-overlay'); if (!el) return;
    var old = $('.b-result', el); if (old) old.remove();
    var d = doc.createElement('div'); d.className = 'b-result';
    d.innerHTML = '<div class="result-card' + (o.win ? '' : ' lose') + '"><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<div class="dim">' + o.sub + '</div>' : '') +
      (o.sprite ? '<div style="margin:6px 0">' + o.sprite + '</div>' : '') +
      '<ul>' + (o.lines || []).map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      '<div class="row wrap" style="justify-content:center">' + (o.buttons || [{ label: 'Tiếp tục', cls: 'btn-primary' }]).map(function (b, i) { return '<button class="btn btn-lg ' + (b.cls || '') + '" data-a="b_res" data-i="' + i + '">' + esc(b.label) + '</button>'; }).join('') + '</div></div>';
    el.appendChild(d);
    BT.resBtns = o.buttons || [{ label: 'Tiếp tục', cls: 'btn-primary' }];
  };
  A.b_res = function (el) {
    var b = BT.resBtns && BT.resBtns[+el.getAttribute('data-i')];
    var r = $('#battle-overlay .b-result'); if (r) r.remove();
    if (b && b.fn) b.fn();
  };
  B.close = function () { var el = byId('battle-overlay'); if (el) { el.classList.remove('show'); el.innerHTML = ''; } BT.view = null; BT.handlers = null; };
  B.isOpen = function () { var el = byId('battle-overlay'); return !!(el && el.classList.contains('show')); };

  if (global.PKVN_VOICE && typeof global.PKVN_VOICE.onChange === 'function') global.PKVN_VOICE.onChange(syncVoiceUI);
  UI.helpers = { esc: esc, fmt: fmt, spr: spr, monSpr: monSpr, monName: monName, monTypes: monTypes, typeChip: typeChip, typeChips: typeChips, TM: TM, barHTML: barHTML, itemInfo: itemInfo, SP: SP, PV: PV, pvName: pvName, rewardChips: rewardChips, questGoal: questGoal, audio: audio, sfx: sfx, voice: voice, expRatio: expRatio, abilityMeta: abilityMeta };

})(typeof window !== 'undefined' ? window : globalThis);

