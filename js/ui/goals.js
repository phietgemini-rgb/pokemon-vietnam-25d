/* Sổ tay hành trình V10: mục tiêu gần nhất, thành tựu và huy hiệu vùng miền. */
(function (w) {
  'use strict';
  const ui = w.PKVN_UI, game = w.PKVN_GAME, A = ui.A, esc = ui.helpers.esc;
  const provinces = w.PKVN_PROVINCES, regions = w.PKVN_REGIONS;
  const icon = n => w.Voyage.icon(n), num = n => Number(n || 0).toLocaleString('vi-VN');
  const count = o => Object.keys(o || {}).length;
  const trailWins = s => Object.values(s.trails || {}).filter(r => r && r.best > 0).length;
  const typesCaught = s => {
    const seen = new Set();
    for (const id in s.pokedex.caught) (w.PKVN_POKEMON_BY_ID[id]?.types || []).forEach(t => seen.add(t));
    return seen.size;
  };
  // [mã, nhóm, biểu tượng, tên, việc cần làm, giá trị hiện tại, các mốc, vật phẩm, số lượng ở mốc đầu]
  const TRACKS = [
    ['dex', 'Sưu tầm', 'book', 'Nhà sưu tầm', 'Thu phục {n} loài khác nhau', s => s.caughtCount, [5, 25, 75, 200, 500, 1025], 'great_ball', 2],
    ['chain', 'Sưu tầm', 'paw', 'Tay săn bền bỉ', 'Bắt cùng một loài {n} lần liên tiếp', s => s.chain?.best, [3, 6, 10, 20], 'quick_ball', 2],
    ['types', 'Sưu tầm', 'star', 'Đủ sắc mười tám hệ', 'Thu phục Pokémon thuộc {n} hệ', s => typesCaught(s), [6, 12, 18], 'ultra_ball', 2],
    ['wins', 'Đấu sĩ', 'cup', 'Chiến binh đất Việt', 'Thắng {n} trận', s => s.stats.wins, [1, 10, 50, 150, 400], 'super_potion', 1],
    ['combo', 'Đấu sĩ', 'star', 'Bậc thầy khắc hệ', 'Đạt chuỗi khắc hệ ×{n} trong một trận', s => s.stats.bestCombo, [2, 3, 4], 'rare_candy', 1],
    ['shield', 'Đấu sĩ', 'badge', 'Người phá khiên', 'Phá {n} khiên Thần Thú', s => s.stats.shieldBreaks, [1, 5, 20], 'ultra_ball', 2],
    ['tower', 'Đấu sĩ', 'cup', 'Tháp Đại Việt', 'Lên tầng {n}', s => s.battleTowerBest, [3, 7, 15, 30], 'rare_candy', 1],
    ['travel', 'Lữ khách', 'map', 'Dấu chân xuyên Việt', 'Đặt chân tới {n} tỉnh thành', s => count(s.visited), [3, 12, 32, 64], 'super_potion', 1],
    ['scenic', 'Lữ khách', 'pin', 'Người kể chuyện danh thắng', 'Ghé thăm {n} danh thắng', s => count(s.visitedLandmarks), [1, 12, 60, 150, 256], 'great_ball', 2],
    ['trail', 'Lữ khách', 'steps', 'Nhà thám hiểm', 'Về đích thám hiểm tại {n} tỉnh', s => trailWins(s), [1, 8, 24, 64], 'ultra_ball', 1],
    ['badges', 'Lữ khách', 'badge', 'Ấn chương Long Mạch', 'Giành {n} ấn chương', s => s.badges.length, [1, 8, 24, 48, 64], 'rare_candy', 2]
  ];
  function entries(s) {
    const book = s.achievements || {};
    return TRACKS.map(([id, group, ic, name, text, read, marks, item, qty]) => {
      const got = book[id] || 0, cur = +read(s) || 0, at = Math.min(got, marks.length - 1), goal = marks[at];
      return { id, group, ic, name, cur, goal, tier: got, tiers: marks.length, item, qty: qty * (at + 1),
        text: text.replace('{n}', num(goal)), full: got >= marks.length, ready: got < marks.length && cur >= goal };
    });
  }
  function regionRows(s) {
    const book = s.achievements || {};
    return regions.map(r => {
      const list = provinces.filter(p => p.regionId === r.id), have = list.filter(p => s.badges.includes(p.id)).length;
      const id = 'vung_' + r.id, claimed = !!book[id];
      return { id, name: r.name, color: r.color, list, have, claimed, ready: !claimed && have === list.length,
        next: list.find(p => !s.badges.includes(p.id)) };
    });
  }
  // Mỗi mốc chỉ ghi nhận một lần, kể cả khi nhấn hai lần liên tiếp.
  function claim(id) {
    const s = game.state, e = entries(s).find(x => x.id === id), r = regionRows(s).find(x => x.id === id);
    if (e && e.ready) {
      s.achievements[id] = e.tier + 1;
      game.addItem(s, e.item, e.qty);
      ui.toast('Nhận ' + e.qty + ' ' + esc(game.itemInfo(e.item).name) + ' • ' + e.name, 'gold');
    } else if (r && r.ready) {
      s.achievements[id] = 1;
      game.addItem(s, 'rare_candy', 8); game.addItem(s, 'master_ball', 1); game.addRating(80);
      ui.toast('Huy hiệu ' + esc(r.name) + '! Nhận 1 Master Ball và 8 Kẹo Hiếm', 'gold');
    } else return false;
    w.PKVN_AUDIO?.playSfx('quest_complete');
    ui.act.afterStateChange();
    return true;
  }
  /* Mục tiêu gần nhất. Vài phút đầu đi theo trình tự làm quen, sau đó chọn việc sắp xong nhất. */
  function nearest(s) {
    const st = s.stats, quests = game.questsOf(s.provinceId).map(q => ({ q, p: game.questProgress(s, q) }));
    const gift = quests.find(x => x.p.done && !x.p.claimed);
    if (gift) return { ic: 'quests', name: 'Nhận thưởng nhiệm vụ', text: gift.q.title, go: 'open_quests', cur: 1, goal: 1, ready: true };
    const medal = entries(s).find(e => e.ready) || regionRows(s).find(r => r.ready);
    if (medal) return { ic: 'badge', name: 'Nhận quà thành tựu', text: medal.name, go: 'open_goals', cur: 1, goal: 1, ready: true };
    const first = (ic, name, text, go) => ({ ic, name, text, go, cur: 0, goal: 1, first: true });
    if (!count(s.visitedLandmarks)) return first('pin', 'Ghé danh thắng đầu tiên', 'Chạm để tự đi tới nơi', 'goal_walk');
    if (!st.wins && !st.caught) return first('paw', 'Gặp Pokémon hoang dã', 'Đi vào bãi cỏ, dùng 1–4 để ra chiêu', 'v_atlas');
    if (!st.caught) return first('paw', 'Bắt Pokémon đầu tiên', 'Giảm máu đối thủ, mở túi rồi chọn bóng', 'v_atlas');
    if (!trailWins(s)) return first('steps', 'Thử một chuyến thám hiểm', 'Năm chặng ngắn, có quà khi về đích', 'v_trail');
    if (s.badges.length === 0 && game.partyMaxLevel(s) >= 18) return first('badge', 'Thách đấu thủ lĩnh tỉnh', 'Giành ấn chương đầu tiên', 'v_atlas');
    const jobs = quests.filter(x => !x.p.claimed && x.p.cur > 0 && x.p.cur < x.p.need)
      .map(x => ({ ic: 'quests', name: x.q.title, text: 'Nhiệm vụ tại ' + game.province(s.provinceId).name, go: 'open_quests', cur: x.p.cur, goal: x.p.need }))
      .concat(entries(s).filter(e => !e.full).map(e => ({ ic: e.ic, name: e.name, text: e.text, go: 'open_goals', cur: e.cur, goal: e.goal })));
    return jobs.sort((a, b) => b.cur / b.goal - a.cur / a.goal)[0] || null;
  }
  function chip(s) {
    const g = nearest(s);
    if (!g) return '';
    const pct = Math.min(100, Math.round(100 * g.cur / g.goal));
    return `<button class="v-goal${g.ready ? ' ready' : ''}" data-a="${g.go}" title="${esc(g.name + ' · ' + g.text)}">${icon(g.ic)}
      <span><b>${esc(g.name)}</b><small>${esc(g.text)}</small></span>${g.first || g.ready ? icon('arrow') : `<em>${num(g.cur)}/${num(g.goal)}</em>`}
      <i style="width:${g.ready ? 100 : pct}%"></i></button>`;
  }
  const known = {};
  // Báo một lần khi vừa đạt mốc, không báo lại lúc nạp hồ sơ.
  function check(s) {
    const slot = s.createdAt + '/' + s.saveSlot, ready = entries(s).filter(e => e.ready).map(e => e.id + e.tier);
    const old = known.slot === slot ? known.ready : null;
    if (old) entries(s).filter(e => e.ready && !old.includes(e.id + e.tier)).slice(0, 2)
      .forEach(e => ui.toast('Đạt thành tựu <b>' + esc(e.name) + '</b> • Nhấn G để nhận quà', 'gold'));
    known.slot = slot; known.ready = ready;
  }
  function open() {
    const s = game.state;
    if (!s || w.PKVN_APP.M.battle || document.getElementById('dialog-root').firstElementChild) return;
    const h = ui.openModal({ id: 'goals', title: 'Sổ tay hành trình', size: 'lg' });
    draw(h);
  }
  function draw(h) {
    const s = game.state, list = entries(s), rows = regionRows(s), g = nearest(s);
    const done = list.reduce((n, e) => n + e.tier, 0), all = list.reduce((n, e) => n + e.tiers, 0);
    const c = s.chain || {}, sp = c.n && w.PKVN_POKEMON_BY_ID[c.id];
    const card = e => `<article class="g-card${e.ready ? ' ready' : ''}${e.full ? ' full' : ''}">${icon(e.ic)}
      <div><b>${esc(e.name)}</b><small>${e.full ? 'Đã đạt mọi mốc' : esc(e.text)}</small>
      <progress max="${e.goal}" value="${Math.min(e.cur, e.goal)}" aria-label="${esc(e.name)}"></progress>
      <span>${e.full ? num(e.cur) : num(Math.min(e.cur, e.goal)) + '/' + num(e.goal)} · Mốc ${e.tier}/${e.tiers}</span></div>
      ${e.ready ? `<button class="btn btn-primary" data-a="goal_claim" data-id="${e.id}">Nhận ${e.qty} ${esc(game.itemInfo(e.item).name)}</button>` : ''}</article>`;
    h.setBody(`<div class="g-book">
      ${g ? `<section class="g-next">${icon(g.ic)}<div><small>Mục tiêu gần nhất</small><b>${esc(g.name)}</b><span>${esc(g.text)}</span></div>
        ${g.go !== 'open_goals' ? `<button class="btn btn-primary" data-a="goal_go" data-go="${g.go}">Tới ngay</button>` : ''}</section>` : ''}
      ${sp ? `<p class="g-chain">${icon('paw')} Đang nối chuỗi <b>${esc(sp.name)} ×${c.n}</b>. Shiny ×${game.chainBonus(s, c.id).shiny.toFixed(1).replace('.', ',')}. Bắt loài khác sẽ bắt đầu chuỗi mới.</p>` : ''}
      <h3>Thành tựu <small>${done}/${all} mốc</small></h3><div class="g-grid">${list.sort((a, b) => b.ready - a.ready).map(card).join('')}</div>
      <h3>Huy hiệu vùng miền <small>${s.badges.length}/64 ấn chương</small></h3><div class="g-grid g-regions">${rows.map(r => `
        <article class="g-card g-region${r.claimed ? ' full' : ''}${r.ready ? ' ready' : ''}">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 42 12v14c0 9-8 15-18 19C14 41 6 35 6 26V12Z"/><path d="m24 13 3.3 7 7.7.9-5.700 5.300 1.500 7.600L24 30l-6.800 3.800 1.500-7.600L13 20.900l7.700-.9Z"/></svg>
        <div><b>${esc(r.name)}</b><small>${r.claimed ? 'Đã nhận huy hiệu vùng' : r.next ? 'Tiếp theo: ' + esc(r.next.name) : 'Đủ ấn chương!'}</small>
        <progress max="${r.list.length}" value="${r.have}" aria-label="${esc(r.name)}"></progress><span>${r.have}/${r.list.length} ấn chương</span></div>
        ${r.ready ? `<button class="btn btn-primary" data-a="goal_claim" data-id="${r.id}">Nhận huy hiệu</button>` : ''}</article>`).join('')}</div>
      <p class="dim">Đủ ấn chương của một vùng nhận 1 Master Ball và 8 Kẹo Hiếm.</p></div>`);
  }
  A.open_goals = () => { if (ui.modalById('goals')) return; ui.closeAllModals(); open(); };
  A.goal_claim = el => { if (claim(el.dataset.id)) { const m = ui.modalById('goals'); if (m) draw(m); } };
  A.goal_walk = () => w.Voyage.goFirst();
  A.goal_go = el => { ui.closeAllModals(); setTimeout(() => A[el.dataset.go]?.(el), 30); };
  // Tiếng rê chuột rất nhẹ, tối đa một lần mỗi 70 ms.
  let last = 0, over = null;
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest?.('button:not(:disabled)');
    if (b && b !== over && performance.now() - last > 70) { last = performance.now(); w.PKVN_AUDIO?.playSfx('hover'); }
    over = b;
  }, { passive: true });
  w.PKVN_GOALS = { open, entries, regionRows, nearest, chip, claim, check };
})(window);
