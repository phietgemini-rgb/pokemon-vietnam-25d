/* Trận đấu V6. Bổ sung giao diện trước khi main.js đăng ký các phím điều khiển. */
(function (w) {
  'use strict';
  const ui = w.PKVN_UI, b = ui.battle, { TM, esc } = ui.helpers;
  const byId = id => document.getElementById(id);
  const session = () => w.PKVN_APP?.M.battle?.session;
  const reduced = () => w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = { open: b.open, view: b.view, setBusy: b.setBusy, close: b.close };
  const speedKey = 'pkvn.battle.delaySpeed';
  b.speed = 1;
  try {
    const saved = Number(localStorage.getItem(speedKey));
    if (saved === 2 || saved === 3) b.speed = saved;
  } catch (_) { /* Vẫn dùng được nếu trình duyệt chặn bộ nhớ cục bộ. */ }
  let view, busy, previousMoves;
  const drawings = {
    neutral: 'M2 12h20 M12 2l10 10-10 10L2 12Z',
    guard: 'M12 2L3 6v5c0 5 4 9 9 11 5-2 9-6 9-11V6z M12 6v12',
    burst: 'M14 2 4 14h7l-1 8 10-12h-7z',
    fight: 'M3 3l5 1 11 12-3 3L4 8Z M13 21l8-8 M18 18l4 4 M4 20l2-2 M3 13l7 7 M16 4l5-1-1 5-4 4 M7 17l5-5',
    bag: 'M4 8h16l2 12H2Z M9 8V6a3 3 0 0 1 6 0v2 M9 14h6 M12 11v6',
    team: 'M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M2 21a7 7 0 0 1 14 0 M16 4a4 4 0 0 1 0 7 M18 14q4 1 4 7',
    run: 'M10 3H3v18h7 M9 12h13 M16 6l6 6-6 6',
    ready: 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
    speed: 'M3 5l8 7-8 7z M13 5l8 7-8 7z',
    skip: 'M4 5l10 7-10 7z M18 5v14',
    up: 'M12 4l8 9h-5v7H9v-7H4z',
    down: 'M12 20l8-9h-5V4H9v7H4z',
    zero: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M6 6l12 12',
    skull: 'M12 3a8 8 0 0 0-5 14v4h10v-4a8 8 0 0 0-5-14 M9 11v1 M15 11v1 M11 21v-3 M13 21v-3'
  };
  const icon = id => '<svg aria-hidden="true" viewBox="0 0 24 24" class="battle-icon" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9"><path d="' + drawings[id] + '"/></svg>';
  const stances = [
    ['neutral','Cân bằng','Đánh bình thường và giữ nguyên lực.'],
    ['guard','Thủ thế','Gây ít hơn 45%, nhận ít hơn 35% sát thương và tích lực.'],
    ['burst','Bứt phá','Dùng lực để gây thêm 35% sát thương, nhận thêm 15%.']
  ];
  function speedLabel() {
    const btn = byId('b-speed');
    btn.innerHTML = icon('speed')+'×'+b.speed;
    btn.title = 'Tốc độ trận đấu ×'+b.speed+'. Nhấn để đổi tốc độ.';
    btn.setAttribute('aria-label',btn.title);
  }
  ui.A.b_speed = function () {
    b.speed = b.speed % 3 + 1;
    try { localStorage.setItem(speedKey, String(b.speed)); } catch (_) {}
    w.PKVN_SCENE?.setBattleSpeed?.(b.speed);
    speedLabel();
  };
  b.open = function (ctx) {
    view = null;
    previousMoves = null;
    busy = false;
    base.open(ctx);
    const box = byId('battle-overlay'), log = byId('b-log');
    const tools = document.createElement('div');
    tools.className = 'b-tools';
    tools.innerHTML = '<button id="b-skip" data-a="b_skip" title="Lướt nhanh lượt này (Space)" aria-label="Lướt nhanh lượt này" hidden>' + icon('skip') + '</button><button id="b-speed" data-a="b_speed"></button>';
    tools.appendChild(byId('b-voice-btn'));
    box.appendChild(tools);
    speedLabel();
    const section = document.createElement('section');
    section.className = 'b-command';
    section.setAttribute('aria-label', 'Diễn biến và thế đánh');
    log.before(section);
    section.innerHTML = '<div class="b-round"><b id="b-turn"></b><span id="b-force"></span><span id="b-chain" hidden></span></div>' +
      '<div class="b-stances" role="group" aria-label="Chọn thế trước khi chọn chiêu tấn công">' +
      stances.map(([id, name, description]) => '<button data-a="b_stance" data-stance="'+id+'" title="'+description+' Chỉ áp dụng với chiêu tấn công.">'+icon(id)+name+'</button>').join('')+
      '</div><div id="b-stance-hint" aria-live="polite"></div>';
    section.firstElementChild.after(log);
    box.querySelector('.b-panel').setAttribute('aria-label', 'Hành động');
    byId('b-content').addEventListener('pointerover', showForecast);
    byId('b-content').addEventListener('focusin', showForecast);
    byId('b-content').addEventListener('pointerleave', clearForecast);
    byId('b-content').addEventListener('focusout', clearForecast);
  };
  b.close = function () {
    view = null;
    previousMoves = null;
    busy = false;
    base.close();
  };
  b.view = function (now) {
    const before = view;
    view = now;
    base.view(now);
    if (!before) return;
    for (const side of ['enemy', 'player']) {
      const a = before[side], d = now[side];
      if (!a || !d || a.speciesId !== d.speciesId || a.maxHp !== d.maxHp) continue;
      const oldShield = before.field.bossShieldHp, shield = now.field.bossShieldHp;
      if (side === 'enemy' && oldShield > shield)
        showDelta(side, shield - oldShield, oldShield, now.field.bossShieldMax, true);
      else if (a.hp !== d.hp)
        showDelta(side, d.hp - a.hp, a.hp, d.maxHp, false);
    }
  };
  function showDelta(side, delta, previous, max, shield) {
    if (!max || !delta) return;
    const box = byId('b-'+side);
    const fill = box.querySelector(shield ? '.shield i' : '.bar:not(.shield,.exp) i');
    if (!reduced() && fill) fill.animate([{width: previous/max*100+'%'}, {width: fill.style.width}], {duration:420,easing:'ease-out'});
    const tag = document.createElement('span');
    tag.className = 'b-delta ' + (shield ? 'shield' : delta > 0 ? 'heal' : 'hit');
    tag.textContent = (delta > 0 ? '+' : '−') + Math.abs(delta) + (shield ? ' khiên' : ' HP');
    box.appendChild(tag);
    setTimeout(() => tag.remove(), 880);
  }
  function clearForecast() {
    byId('b-enemy')?.querySelector('.b-damage-region')?.remove();
  }
  function showForecast(e) {
    if (busy) return;
    const btn = e.target.closest('[data-a="b_move"]');
    clearForecast();
    if (!btn || btn.disabled || !btn.dataset.max) return;
    const shielded = view.field.bossPhase === 1;
    const remaining = shielded ? view.field.bossShieldHp : view.enemy.hp;
    const total = shielded ? view.field.bossShieldMax : view.enemy.maxHp;
    const track = byId('b-enemy').querySelector(shielded ? '.shield' : '.bar:not(.shield,.exp)');
    if (!track || !total) return;
    const region = document.createElement('span');
    region.className = 'b-damage-region';
    region.style.left = Math.max(0, remaining-Number(btn.dataset.max))/total*100+'%';
    region.style.width = Math.min(remaining,Number(btn.dataset.max))/total*100+'%';
    track.appendChild(region);
  }

  ui.A.b_skip = () => w.PKVN_APP?.skipTurn();
  // Gắn các phím vào cùng một luồng xử lý với nút trên màn hình.
  ui.A.b_stance = function (button) {
    const s = session();
    if (!s || busy || s.finished || view.forceSwitch || button.disabled) return;
    s.nextStance = button.dataset.stance;
    updateCommand(s);
    renderMoves(s);
  };
  document.addEventListener('keydown', function (e) {
    if (!b.isOpen() || busy || ui.modals.length || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing) return;
    if (!/^(?:z|x|c)$/i.test(e.key) || e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    const stance = stances['zxc'.indexOf(e.key.toLowerCase())][0];
    const btn = document.querySelector('#battle-overlay button[data-stance="'+stance+'"]');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  });

  function updateCommand(s) {
    const lock = busy || s.finished || view.forceSwitch || !byId('b-content').querySelector('.move-grid');
    const attacking = s.playerActive.moves.some(m => m.pp > 0 && m.power && m.category !== 'status');
    const stance = busy ? s.activeStance : s.nextStance;
    byId('b-turn').textContent = 'Lượt ' + Math.max(1, s.turn + (busy || s.finished || view.forceSwitch ? 0 : 1));
    const force = byId('b-force');
    force.classList.toggle('full', !!s.momentum);
    force.textContent = s.momentum ? '◆ Đã tích lực' : '◇ Chưa tích lực';
    const chain = byId('b-chain');
    chain.hidden = !s.breakChain;
    chain.textContent = 'Chuỗi ×' + s.breakChain;
    chain.title = 'Đòn khắc hệ hoặc chí mạng kế tiếp mạnh hơn ' + s.breakChain * 8 + '%';
    byId('b-enemy').classList.toggle('charged', !!s.enemyMomentum && !busy);
    byId('b-enemy').classList.toggle('staggered', s.staggerTurns > 0 && !busy);
    byId('b-player').classList.toggle('low', s.playerActive.currentHp > 0 && s.playerActive.currentHp < s.playerActive.maxHp * 0.3);
    byId('battle-overlay').querySelectorAll('[data-stance]').forEach((btn,i) => {
      const id = btn.dataset.stance;
      btn.setAttribute('aria-pressed', String(id === stance));
      btn.setAttribute('aria-keyshortcuts', 'ZXC'[i]);
      btn.disabled = lock || !attacking || (id === 'guard' && !!s.momentum) || (id === 'burst' && !s.momentum);
      btn.title = '['+'ZXC'[i]+'] ' + stances[i][2] + ' Chỉ áp dụng với chiêu tấn công.';
    });
    byId('b-stance-hint').textContent = view.forceSwitch ? 'Chọn đồng đội mới để tiếp tục.' :
      busy ? 'Đang phân định lượt đấu…' :
      lock ? 'Thế đánh chỉ áp dụng với chiêu tấn công.' :
      !attacking ? 'Cần chiêu tấn công còn lượt dùng để đổi thế.' :
      s.staggerTurns === 1 ? 'Đối thủ đang choáng! Lượt này nó mất lượt, ra đòn mạnh nhất hoặc ném bóng.' :
      stance === 'neutral' && s.enemyMomentum ? 'Đối thủ đã tích lực, sắp Bứt phá. Cân nhắc Thủ thế hoặc hạ gục ngay.' :
      stance === 'neutral' && s.playerActive.currentHp < s.playerActive.maxHp * 0.3 ? 'Máu thấp. Thủ thế, hồi máu trong túi hoặc đổi quân.' :
      stance === 'guard' ? 'Đòn đánh −45%  ·  Sát thương nhận −35%  ·  Tích lực' :
      stance === 'burst' ? 'Đòn đánh +35%  ·  Sát thương nhận +15%  ·  Dùng lực' :
      s.momentum ? 'Chọn Bứt phá trước khi đánh để tăng sát thương.' :
      'Chọn Thủ thế rồi tấn công để tích lực cho Bứt phá.';
  }

  function supportHint(m, f) {
    const effect = m.effect || {};
    if (effect.type === 'heal') return 'Hồi '+Math.round(f.healRatio*100)+'% HP';
    if (effect.type === 'status') {
      return {burn:'Gây bỏng', poison:'Gây độc', bad_poison:'Gây độc nặng', sleep:'Gây ngủ', paralyze:'Gây tê liệt'}[effect.status] || 'Gây trạng thái';
    }
    if (effect.type === 'self_stat' || effect.type === 'target_stat') {
      const statName = {atk:'Công', def:'Thủ', spa:'Công ĐB', spd:'Thủ ĐB', spe:'Tốc'};
      return Object.entries(effect.stats || {}).map(([k,v]) => (statName[k] || k)+(v>0?' +':' ')+v).join(' · ');
    }
    if (effect.turns) return effect.turns+' lượt';
    return {
      protect:'Chặn đòn', belly_drum:'Đổi HP lấy Công', leech_seed:'Hút máu', hazard:'Gài bẫy',
      clear_hazards:'Phá bẫy', pivot:'Đổi quân'
    }[effect.type] || 'Hỗ trợ';
  }
  function renderMoves(s) {
    clearForecast();
    const grid = byId('b-content').querySelector('.move-grid');
    if (!grid) return;
    if (busy) {
      // Giữ các nút cũ cho tới khi diễn biến đã phát xong. Không lộ trước lượt kế.
      if (previousMoves && grid !== previousMoves) {
        grid.replaceWith(previousMoves);
      }
      return;
    }
    previousMoves = grid;
    const moves = Array.from(grid.querySelectorAll('[data-a="b_move"]'));
    const options = moves.map((btn, i) => s.forecastMove(i, s.nextStance));
    const scores = options.map((f,i) => (!f || f.reason || moves[i].disabled) ? 0 : (f.min+f.max)*f.accuracy);
    const best = Math.max(...scores);
    const ready = !!byId('b-tabs').querySelector('.catch-ready');
    moves.forEach((btn,i) => {
      const f = options[i], m = s.playerActive.moves[i];
      if (!f || !m || !view.moves[i]) return;
      const meta = TM(f.type), suggest = !ready && best > 0 && scores[i] === best;
      const status = m.category === 'status' || !m.power;
      const label = {physical:'Vật lý', special:'Đặc biệt', status:'Hỗ trợ'}[m.category] || '';
      const eff = f.effectiveness, chip = eff === 1 || status ? '' :
        '<b class="b-mult '+(eff > 1 ? 'high' : eff ? 'low' : 'none')+'">'+icon(eff > 1 ? 'up' : eff ? 'down' : 'zero')+(eff ? '×'+String(eff).replace('.',',') : 'Miễn nhiễm')+'</b>';
      const pool = view.field.bossPhase === 1 ? view.field.bossShieldHp : view.enemy.hp, kill = !status && !f.reason && f.max >= pool;
      const forecast = f.reason || (status ? supportHint(m, f) : !f.max ? '' :
        '≈ '+(f.min===f.max ? f.min : f.min+'–'+f.max)+(view.field.bossPhase === 1 ? ' khiên' : ' HP'));
      btn.style.setProperty('--element',meta.color);
      btn.disabled = !!view.moves[i].disabled;
      btn.style.borderLeftColor = meta.color;
      btn.classList.toggle('suggested',suggest);
      btn.dataset.type = meta.name;
      btn.dataset.max = !f.reason && !status && f.max ? f.max : '';
      btn.title = [m.shortName, m.desc, f.reason, !status && 'Ước tính sát thương khi trúng đích trước khi đối thủ đổi trạng thái.',
        suggest && 'Sát thương dự kiến cao nhất khi tính cả độ chính xác.'].filter(Boolean).join('\n');
      btn.innerHTML = '<span class="b-move-title"><kbd>'+(i+1)+'</kbd><b>'+esc(m.shortName || m.name)+'</b>'+
        (suggest ? '<span class="b-best" aria-label="Gợi ý">'+icon('ready')+'<span>Gợi ý</span></span>' : '')+'</span>'+
        '<span class="b-summary"><b class="b-element">'+esc(meta.name)+'</b>'+chip+
        '<span class="b-class">'+label+'</span>'+(m.power ? '<span class="b-power">Lực '+m.power+'</span>' : '')+
        '<span class="b-acc">'+Math.round(f.accuracy)+'%</span></span>'+
        '<span class="b-row"><b class="b-forecast">'+esc(forecast)+(kill ? '<i class="b-kill'+(f.min >= pool ? ' sure' : '')+'" title="'+(f.min >= pool ? 'Chắc chắn đủ sát thương khi trúng' : 'Có thể đủ sát thương')+'">'+(view.field.bossPhase === 1 ? 'Vỡ khiên' : 'Hạ gục')+(f.min >= pool ? '' : '?')+'</i>' : '')+'</b><span>PP '+m.pp+'/'+(m.maxPp || m.pp)+'</span></span>';
    });
  }
  function renderTabs() {
    const labels = {fight:'Chiêu thức',bag:'Bóng & túi',team:'Đổi quân',run:view.canRun?'Rút lui':'Đầu hàng'};
    const compact = {fight:'Chiêu',bag:'Túi',team:'Đội',run:view.canRun?'Rút lui':'Bỏ cuộc'};
    for (const button of byId('b-tabs').querySelectorAll('[data-t]')) {
      const id = button.dataset.t, key = {fight:'F',bag:'I',team:'B'}[id];
      const ready = button.classList.contains('catch-ready');
      const name = ready ? 'Thử bắt' : labels[id];
      button.innerHTML = icon(id)+'<span class="b-full">'+name+'</span><span class="b-compact">'+(ready ? 'Bắt' : compact[id])+'</span>'+(key?'<kbd>'+key+'</kbd>':'');
      button.setAttribute('aria-label',name);
    }
    const spirit = byId('b-tabs').querySelector('.spirit-btn');
    if (spirit) spirit.innerHTML = icon('burst')+(view.spirit.used ? 'Đã dùng' : 'Linh khí <kbd>R</kbd>');
  }
  function renderBag(s) {
    if (!view.canBall || busy) return;
    const heading = byId('b-content').querySelector('.section-title');
    if (heading && byId('b-content').querySelector('[data-a=b_ball]')) heading.textContent='Bóng và tỉ lệ bắt';
    for (const btn of byId('b-content').querySelectorAll('[data-a=b_ball]')) {
      if (btn.firstChild?.nodeType === Node.TEXT_NODE) {
        btn.firstChild.textContent = btn.firstChild.textContent.replace(/\s*\([^)]*\)\s*$/, ' ');
      }
      const odds = w.PKVN_BATTLE.calculateCatchProbability(s.enemyActive, btn.dataset.id, {
        turn:s.turn+1, timeOfDay:s.timeOfDay, isCave:s.isCave, collectorAuraBonus:s.collectorAuraBonus
      });
      let tag = btn.querySelector('.b-catch-chance');
      if (!tag) { tag=document.createElement('b'); tag.className='b-catch-chance'; btn.appendChild(tag); }
      tag.textContent = Math.round(odds.probability*100)+'%';
      tag.title = 'Tỉ lệ bắt thành công trong lượt này';
    }
  }
  function renderField() {
    const f = view.field, pills = byId('b-fieldbar');
    if (!pills || !f) return;
    for (const pill of pills.children) {
      if (pill.dataset.short) continue;
      const label = pill.textContent;
      const short = label.replace(/\s*\([^)]*[×%][^)]*\)/,'')
        .replace('Hào quang Pokédex','Sưu tập').replace('Bí Cảnh Pha 1: Phá Khiên Linh Khí','Phá khiên')
        .replace('Bí Cảnh Pha 2: Mở khóa Thu Phục!','Có thể bắt').replace(' lượt)',')');
      pill.dataset.short = short;
      pill.title = label;
      pill.innerHTML = '<span>' + esc(label) + '</span>';
    }
  }
  // Hàm gốc gọi setBusy sau mỗi lần dựng lại bảng hành động, kể cả khi đổi thẻ.
  b.setBusy = function (value) {
    const s = session();
    busy = !!value;
    base.setBusy(busy || !!s?.finished);
    const skip = byId('b-skip'); if (skip) { skip.hidden = !busy; skip.disabled = false; }
    if (!s || !view || !byId('b-turn')) return;
    updateCommand(s);
    renderField();
    renderTabs();
    renderBag(s);
    renderMoves(s);
  };
})(window);

