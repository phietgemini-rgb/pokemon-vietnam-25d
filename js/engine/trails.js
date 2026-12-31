/* Thám hiểm • 5 chặng, 64 tỉnh thành. */
(function (g) {
  'use strict';

  const game = g.PKVN_GAME, ui = g.PKVN_UI;
  const STEPS = 5;
  const TYPES = {
    rhythm: ['Đón luồng gió', 'Canh đúng lúc', 'wind'],
    recall: ['Lời vọng núi', 'Nhớ chuỗi ký hiệu', 'echo'],
    quiz: ['Dấu xưa', 'Đoán địa danh', 'gate'],
    shadow: ['Bóng trong sương', 'Nhận diện loài', 'tracks'],
    match: ['Thế trận khắc hệ', 'Chọn hệ khắc chế', 'shield'],
    cliff: ['Vách đá mạo hiểm', 'Sai mất 2 tim', 'peak'],
    camp: ['Trại nghỉ', 'Hồi sức an toàn', 'fire'],
    finish: ['Cổng cuối', 'Mở khóa kho báu', 'gem']
  };
  const SYMBOLS = ['sun', 'peak', 'leaf', 'water'];
  const NAMES = ['Nắng', 'Núi', 'Lá', 'Sóng'];
  const LOCKS = [2, 7, 11];
  const ICONS = {
    shield: '<path d="m3 6 9-4 9 4v5q0 7-9 11-9-4-9-11ZM8 11l3 3 5-6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m17 7-3 7-7 3 3-7zM12 1v2m0 18v2M1 12h2m18 0h2"/>',
    wind: '<path d="M2 8h10a3 3 0 1 0-3-3M4 12h15a3 3 0 1 0-3-3M2 16h10a3 3 0 1 1-3 3"/>',
    echo: '<path d="M3 9v6m4-11v16m5-13v10m5-14v18m4-13v8"/>',
    gate: '<path d="M12 2c-1 3-5 6-10 6h20c-5 0-9-3-10-6ZM4 12h16M6 9v11m12-11v11M9 20v-4a3 3 0 1 1 6 0v4M3 20h18"/>',
    tracks: '<g fill="currentColor" stroke="none"><ellipse cx="4" cy="10" rx="2.2" ry="3"/><ellipse cx="20" cy="10" rx="2.2" ry="3"/><ellipse cx="9" cy="6" rx="2.2" ry="3.3"/><ellipse cx="15" cy="6" rx="2.2" ry="3.3"/><path d="M12 10C9 10 4 16 5 19c1 4 5 1 7 1s6 3 7-1c1-3-4-9-7-9Z"/></g>',
    fire: '<path d="M12 2c2 7-8 9-5 16-2-1-3-4-3-4-1 4 2 8 8 8 8 0 10-8 6-13 0 2-1 3-2 4 1-3 0-8-4-11Z"/><path d="M12 21c-4 0-1-5 1-7 0 3 4 7-1 7Z"/>',
    gem: '<path d="M7 4h10l5 6-10 11L2 10zM2 10h20M12 21 8 10l4-6 4 6z"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    peak: '<path d="m2 19 9-15 4 7 2-3 6 11zM8 10l3 2 3-2"/>',
    leaf: '<path d="M5 19C-3 6 16 6 20 3c2 12-3 20-15 16Zm-2 3 12-11"/>',
    water: '<path d="M2 9c6-5 8 5 14 0 2-2 4-2 6-1M2 14c6-5 8 5 14 0 2-2 4-2 6-1M2 19c6-5 8 5 14 0 2-2 4-2 6-1"/>',
    heart: '<path fill="currentColor" d="M12 21C0 13 0 6 6 4q3-1 6 3 3-4 6-3c6 2 6 9-6 17Z"/>',
    medal: '<path d="m7 14-2 8 7-3 7 3-2-8"/><circle cx="12" cy="9" r="7"/><path d="M12 6v6m-3-3h6"/>',
    chest: '<path d="M3 10V8q0-4 4-4h10q4 0 4 4v12H3zM3 11h7m4 0h7M8 4v7m8-7v7M10 10h4v5h-4z"/>',
    tick: '<path d="m4 12 5 5L20 6"/>',
    cross: '<path d="M5 5l14 14M5 19 19 5"/>',
    arrow: '<path d="M3 12h18M14 5l7 7-7 7"/>',
    flag: '<path d="M5 22V4c6-4 9 3 16 0l-3 5 3 5c-8 3-9-4-16 0"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" class="tr-icon" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const esc = str => String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  function sound(name) { if (g.PKVN_AUDIO) g.PKVN_AUDIO.playSfx(name); }
  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function shuffled(values, rnd) {
    const out = [...values];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function getRecord(s) {
    return s?.trails?.[s.provinceId] || { runs: 0, best: 0, day: -1, unlocked: 0 };
  }
  function summary() {
    const s = game.state;
    const {run} = getRecord(s);
    const active = !!run && !run.end;
    const completed = run?.end === 'win';
    const step = completed ? STEPS : active ? run.path.length + 1 : 0;
    return { active, step, total: STEPS, completed,
      text: active ? `Chặng ${step}/${STEPS}` : completed ? 'Đã về đích' : 'Lên đường' };
  }
  // Đường đi được tạo lại từ mã lượt, kể cả sau khi nạp hồ sơ.
  function makeRun(province, index) {
    const seed = (Number(province.id.slice(1)) * 99071 + index * 8081) >>> 0;
    const lead = game.state.party[0];
    const shield = lead?.currentHp > 0 && game.monTypes(lead).some(t=>province.primaryTypes.includes(t));
    return { v: 10, seed, stamina: 3, gems: 0, path: [], branch: null, retries: 0, shield,
      guide: shield ? game.species(lead.speciesId)?.name : null };
  }
  function routeFor(run) {
    const rnd = random(run.seed);
    // Lượt đang dở từ V9 giữ nguyên lộ trình cũ.
    const kinds = shuffled(run.v ? ['rhythm', 'recall', 'quiz', 'shadow', 'match'] : ['rhythm', 'recall', 'quiz', 'shadow'], rnd).slice(0, 4);
    return kinds.map((t, i) => [
      {kind: t, gems: 3},
      {kind: i === 2 ? 'camp' : kinds[(i + 2) % kinds.length], gems: i === 2 ? 0 : 1}
    ].concat(run.v && i % 2 ? [{kind: 'cliff', gems: 6, risk: 2}] : [])).concat([[{kind: 'finish', gems: 2}]]);
  }
  const maxGems = route => route.reduce((n, step) => n + Math.max(...step.map(o => o.gems)), 0);
  function rewardsFor(province) {
    return [
      {id: province.cuisineItem.id, label: province.cuisineItem.name},
      {id: 'great_ball', label: 'Great Ball'},
      {id: 'ultra_ball', label: 'Ultra Ball'}
    ];
  }
  function today(record, s) {
    return record.day === game.totalDays(s) ? record.unlocked : 0;
  }
  // Ghi thưởng cùng tiến độ trong một lần lưu. Chỉ bổ sung các mốc chưa nhận.
  function reward(record, province, s) {
    const run = record.run;
    const from = today(record, s);
    const to = LOCKS.filter(n => n <= run.gems).length;
    const extra = rewardsFor(province).slice(from, to);
    extra.forEach(item => game.addItem(s, item.id, 1));
    run.earned = extra.map(it => it.label).join(' · ');
    record.day = game.totalDays(s);
    record.unlocked = Math.max(from, to);
    record.best = Math.max(record.best, run.gems);
  }


  // Phong cảnh nhiều lớp. Màu nước, mái đình, thuyền và sườn núi đổi theo vùng.
  function panorama(p) {
    const coast = ['karst_bay', 'coastal_sand_island', 'metropolis_port'].includes(p.biome);
    const delta = p.biome === 'mekong_floating_wetland';
    const hills = ['terraced_highland', 'basalt_pine_plateau', 'limestone_cave_forest'].includes(p.biome);
    const rnd = random(+p.id.slice(1) * 373);
    const repeat = (n, cb) => Array.from({length:n}, (_, i) => cb(i)).join('');
    const row = (depth, color) => {
      const amp = (delta ? 36 : hills ? 95 : 70) - depth * 10;
      const width = 52 + depth * 10;
      const y = 140 + depth * 22;
      let d = `M-100 260L-100 ${y}`;
      for (let x = -100; x < 1000; x += width) {
        const h = Math.round(amp * rnd() + Math.min(50, Math.abs(x-440) / 7) + depth * 4);
        if (coast && depth === 2) {
          d += `q18 0 22 -${h - 6}q17 -25 30 0q6 ${h - 6} ${width - 52} ${h - 6}`;
        } else {
          d += `l${width * .6} -${h/2}l${width * .4} ${h/2}`;
        }
      }
      return `<path d="${d}V250H-100Z" fill="${color}"/>`;
    };
    const boat = (x,y,k) => `<g transform="translate(${x} ${y}) scale(${k})">
      <path d="M-54-8Q-7 1 53-8L39 3H-38Z" fill="#102e3b"/>
      <path d="M-5-82V-3M25-61V-4" stroke="#173244" stroke-width="3"/>
      <path d="M-7-80Q-45-53-42-12L-6-14ZM24-60Q2-42 2-16L24-13Z" fill="#c75734"/>
      <path d="M-9-76Q-41-45-41-14M-26-56L-7-61M-36-40L-7-43M-41-26L-8-29M7-38L24-42M3-27L24-28" fill="none" stroke="#ffb870" stroke-width="2"/>
    </g>`;
    const pagoda = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
      <path d="M-48 1H48V-6H35V-14H28V-46H20V-65H14V-92H0V-106H-2V-92H-15V-65H-23V-46H-29V-14H-36V-6H-48Z" fill="#272d3b"/>
      ${repeat(3, i=>`<g transform="translate(0 ${i*24-80}) scale(${.6+.21*i})">
        <path d="M-44-7Q-25 0 0-23Q26 0 44-7L36 2H-36Z" fill="#793b33"/>
        <path d="M-44-8Q-26 0 0-23Q23 0 44-8" fill="none" stroke="#f39159" stroke-width="3"/>
        <path d="M-15 14V7M0 14V7M15 14V7" stroke="#ffdd95" stroke-width="5"/>
      </g>`)}
      <path d="M-7-8V-19q7-15 14 0V-8" fill="#e18046"/>
    </g>`;
    const pine = (x,y,k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-3 0v-20l-26 5 17-23-11 1 16-23-10 3L0-100l16 43-9-3 16 23-11-1 17 23-26-5V0Z"/>`;
    const bank = (x, dir) => `<g transform="translate(${x},0) scale(${dir} 1)" fill="#062637">
      <path d="M0 192 Q80 203 132 247 Q163 276 383 280L425 286H0Z"/>
      ${repeat(12, i=>pine(i*18, 210+i*6, (rnd()*.8+.4)*(1-i/15)))}
      <path d="M14 236Q144 264 320 281M3 258L170 276" fill="none" stroke="#204955" stroke-width="3"/>
    </g>`;
    return `<svg class="tr-land" viewBox="0 0 920 286" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="tr-sky" x2="0" y2="1">
          <stop stop-color="${coast ? '#085970' : '#194859'}"/><stop offset=".32" stop-color="${hills ? '#e69367' : '#eaac79'}"/>
          <stop offset=".57" stop-color="#ffe4a1"/><stop offset="1" stop-color="#209395"/>
        </linearGradient>
        <linearGradient id="tr-river" x2="0" y2="1">
          <stop stop-color="${hills ? '#83a16f' : '#5caca3'}"/><stop offset="1" stop-color="#104758"/>
        </linearGradient>
        <radialGradient id="tr-sun"><stop stop-color="#ffdf93"/><stop offset="1" stop-color="#ffb858" stop-opacity="0"/></radialGradient>
        <linearGradient id="tr-fade" x2="0" y2="1"><stop stop-color="#08283d" stop-opacity=".45"/><stop offset=".5" stop-color="#08283d" stop-opacity="0"/><stop offset="1" stop-color="#061c30" stop-opacity=".68"/></linearGradient>
      </defs>
      <path fill="url(#tr-sky)" d="M0 0h920v286H0z"/>
      <circle cx="443" cy="97" r="145" fill="url(#tr-sun)"/>
      <circle cx="443" cy="97" r="49" fill="#fff0b8"/>
      <circle cx="443" cy="97" r="56" fill="none" stroke="#fff4c7" opacity=".58"/>
      <g stroke="#fff4c7" stroke-linecap="round">${repeat(29,()=>`<path d="M${Math.floor(rnd()*920)} ${Math.floor(rnd()*123)}h${Math.floor(rnd()*130)}" opacity="${Math.round(12+rnd()*45)/100}" stroke-width="${1+Math.floor(rnd()*2)}"/>`)}</g>
      ${row(0,'#c39272')}${row(1,'#697f78')}${row(2,'#305d63')}
      <path fill="#2d625e" d="M0 120Q172 112 293 158T518 170T797 136L920 90V198H0Z"/>
      <path d="M0 175h920v111H0z" fill="url(#tr-river)"/>
      <g stroke="#ffc886" opacity=".72" stroke-linecap="round">${repeat(38, i=>`<path d="M${Math.round(443+(rnd()-.5)*(135+i*2))} ${176+i*2}h${Math.round(3+rnd()*40)}" opacity="${(1-i/46).toFixed(2)}" stroke-width="${i%3+1}"/>`)}</g>
      <g stroke="#9fdfc5" opacity=".5">${repeat(62,()=>`<path d="M${~~(rnd()*920)} ${~~(rnd()*102+178)}h${~~(rnd()*63+4)}"/>`)}</g>
      ${hills ? `<g fill="#376c55">${repeat(8, i=>`<path d="M${i*13} ${127+i*19}Q320 ${150+i*12} 430 ${176+i*11}T930 ${110+i*19}V286H0Z" stroke="#bcba68" stroke-width="5"/>`)}</g>` : ''}
      <path fill="#174453" d="M0 110Q56 118 122 167L311 196H0ZM584 190Q742 184 798 136T921 92V190Z"/>
      ${coast ? boat(530,187,.75)+boat(640,232,.45) : pagoda(143,182,1.1)+pagoda(753,174,.63)}
      ${delta ? boat(421,215,.6) : ''}
      <g fill="#0b3644"><path d="M0 187Q284 210 416 226L435 241H0ZM920 130L668 197L655 208H920Z"/>
      ${repeat(35,i=>pine(i*12,205+i,.41+rnd()*.22))}${repeat(22,i=>pine(920-i*11,162+i*2,.56+rnd()*.55))}</g>
      <path d="M130 241H435M875 208H655" stroke="#9ccbb9" stroke-width="1.5" opacity=".54"/>
      ${bank(0, 1)}${bank(920,-1)}
      <g fill="none" stroke="#2e4246" stroke-linecap="round" stroke-width="2">${repeat(7, i=>`<path d="M${382+i*17} ${48+~~(rnd()*48)}q6 1 8 6q1-5 7-7"/>`)}</g>
      <path fill="url(#tr-fade)" d="M0 0h920v286H0z"/>
    </svg>`;
  }

  const MAP = [[[6,53]], [[22,29],[22,73]], [[40,16],[40,80],[40,48]], [[58,31],[58,78]], [[76,14],[76,80],[76,47]], [[94,43]]];
  function mapHTML(run, route) {
    const step = run.path.length, done = !!run.end;
    const from = i => i ? run.path[i-1]?.branch : 0;
    let links = '', nodes = '';
    MAP.forEach((col, i) => {
      const selected = from(i);
      const choice = !done && i === step+1 && run.branch == null;
      col.forEach(([x,y], branch) => {
        if (i && !route[i-1][branch]) return;
        const pos = `style="left:${x}%;top:${y}%"`;
        if (i) MAP[i-1].forEach(([px,py], prev) => {
          if (i > 1 && !route[i-2][prev]) return;
          const visited = prev === from(i-1) && selected === branch;
          const next = choice && prev === from(i-1);
          const line = `M${px*10} ${py*3} C${px*10+99} ${py*3} ${x*10-99} ${y*3} ${x*10} ${y*3}`;
          links += `<g class="${visited ? 'tr-past' : next ? 'tr-next' : ''}"><path d="${line}" stroke-width="7" stroke="#092837"/><path d="${line}" class="tr-dash"/></g>`;
        });
        const mark = run.path[i-1];
        const kind = i ? route[i-1][branch].kind : '';
        const sym = !i ? 'flag' : selected === branch ? (mark.ok ? 'tick' : 'cross') : TYPES[kind][2];
        const cls = `${i===step && branch===selected ? 'tr-here ' : ''}${selected===branch ? (mark && !mark.ok ? 'tr-miss' : 'tr-hit') : i<=step ? 'tr-passed' : i===STEPS ? 'tr-final' : ''}`;
        const tag = choice ? 'button' : 'span';
        const label = i ? TYPES[kind][0] : 'Xuất phát';
        const attrs = choice ? `data-tr="go" data-index="${branch}" aria-label="${label}"` : '';
        nodes += `<${tag} class="tr-node ${cls} ${choice ? 'tr-open' : ''} ${branch===0 ? 'tr-top' : ''} ${branch===2 ? 'tr-risk' : ''}" ${pos} ${attrs} title="${label}">${icon(sym)}</${tag}>`;
      });
    });
    return `<svg class="tr-lines" viewBox="0 0 1000 300" preserveAspectRatio="none" fill="none" stroke-linecap="round" aria-hidden="true">${links}</svg>${nodes}`;
  }


  function open() {
    const app = g.PKVN_APP.M;
    const s = game.state, previous = ui.modalById('trails');
    if (previous) { previous.close(); return; }
    if (!s || !app.started || app.battle || app.mode !== 'OVERWORLD' ||
      ui.topModal() || document.getElementById('dialog-root')?.firstElementChild) return;
    const p = game.province(s.provinceId), record = getRecord(s);
    const preview = makeRun(p, record.runs + 1);
    let run = record.run || preview;
    let route = routeFor(run);
    let answer = null, frame = 0;
    const oldFocus = document.activeElement;
    const h = ui.openModal({
      id: 'trails', title: '', size: 'tr-dialog',
      onClose() {
        stop();
        document.removeEventListener('keydown', key, true);
        if (oldFocus?.isConnected) oldFocus.focus({preventScroll:true});
      }
    });
    h.el.classList.add('tr-screen');
    h.el.querySelector('.modal').setAttribute('aria-label', `Thám hiểm ${p.name}`);
    h.setBody(`<div class="tr-view trails">
      <div class="tr-stats"></div>
      <div class="tr-shield-help" id="tr-shield-help" hidden></div>
      <div class="tr-map"><div class="tr-crop">${panorama(p)}</div><div class="tr-path"></div><div class="tr-test" hidden></div></div>
      <div class="tr-actions"></div><div class="tr-rewards"></div>
      <div class="tr-alert" role="status"></div>
    </div>`);
    const find = sel => h.el.querySelector(sel);
    const view = find('.tr-view'), test = find('.tr-test'), actions = find('.tr-actions');
    const valid = () => h.el.isConnected && game.state === s && p.id === s.provinceId && ui.topModal() === h;
    function stop() {
      answer = null;
      cancelAnimationFrame(frame);
    }
    function save() {
      if (!s.trails) s.trails = {};
      s.trails[p.id] = record;
      if (record.run !== run) {
        record.runs++;
        record.run = run;
      }
      find('.tr-alert').textContent = game.save() ? '' : 'Máy chưa lưu được. Hãy xuất hồ sơ trước khi thoát.';
      ui.refreshHUD();
    }
    function stats() {
      const count = Object.values(s.trails || {}).filter(r => r?.best > 0).length;
      h.setTitle(`<span class="tr-rose">${icon('compass')}</span><span><small>Thám hiểm</small>${esc(p.name)}</span>
        <span class="tr-record">${icon('medal')} ${count}/${g.PKVN_PROVINCES.length}<small>tỉnh đã qua</small></span>`);
      const passed = run.path.length;
      const score = `<span class="tr-score">${icon('gem')} ${run.gems}<small>/ ${maxGems(route)}</small></span>`;
      const hearts = Array.from({length:3}, (_, i) =>
        `<span class="${i<run.stamina ? '' : 'tr-empty'}">${icon('heart')}</span>`).join('');
      const help = find('.tr-shield-help');
      help.hidden = true;
      const types = p.primaryTypes.map(t => g.PKVN_BATTLE.TYPES_META[t]?.name).join(', ');
      help.textContent = run.shield ? `${run.guide} sẽ đỡ một lần mất tim nhờ cùng hệ với địa phương.`
        : run.guide ? `${run.guide} đã đỡ một lần mất tim trong lượt này.`
        : `Để có lá chắn đỡ một lần mất tim, hãy xuất phát cùng Pokémon dẫn đầu còn sức và thuộc một trong các hệ ${types}.`;
      find('.tr-stats').innerHTML = `<b>Chặng ${Math.min(STEPS,passed+1)} / ${STEPS}</b>
        <span class="tr-ruler">${Array.from({length:STEPS}, (_,i)=>`<i class="${i<passed ? 'tr-full' : ''}"></i>`).join('')}</span>
        <button class="tr-shield ${run.shield?'tr-active':''}" data-tr="info" aria-expanded="false" aria-controls="tr-shield-help" aria-label="Lá chắn đồng hành" title="Lá chắn đồng hành">
          ${icon('shield')}<span>${run.shield?esc(run.guide):'Lá chắn'}</span>
        </button>
        <span class="tr-life" aria-label="Sức bền ${run.stamina} trên 3" title="Sức bền">${hearts}</span>${score}`;
      const unlocked = today(record, s);
      find('.tr-rewards').innerHTML = `<span class="tr-loot">${icon('chest')} Quà về đích</span>` +
        rewardsFor(p).map((r,i) => `<span class="tr-item ${i<unlocked ? 'tr-collected' : run.gems>=LOCKS[i] ? 'tr-lit' : ''}">
        <b>${i<unlocked ? icon('tick') : LOCKS[i]+icon('gem')}</b> ${esc(r.label)}</span>`).join('')+
        `<span class="tr-limit">Mỗi mốc nhận một lần mỗi ngày ở từng tỉnh.</span>`;
    }
    function card(opt, i) {
      const [name, tip, symbol] = TYPES[opt.kind];
      const rest = opt.kind === 'camp';
      return `<button class="tr-card ${opt.risk ? 'tr-danger' : i ? 'tr-safe' : ''}" data-tr="go" data-index="${i}">
        <span class="tr-badge">${icon(symbol)}</span>
        <span class="tr-word"><strong>${name}</strong><small>${tip}</small></span>
        <b>${rest ? (run.stamina === 3 ? 'Đầy' : '+1') + icon('heart') : `+${opt.gems}${icon('gem')}`}</b>
        <kbd>${i+1}</kbd></button>`;
    }
    function draw() {
      stop();
      stats();
      actions.innerHTML = '';
      const step = run.path.length;
      view.classList.toggle('tr-playing', run.branch != null);
      test.hidden = run.branch == null;
      test.innerHTML = '';
      const path = find('.tr-path');
      path.hidden = !test.hidden;
      path.innerHTML = test.hidden ? mapHTML(run, route) : '';
      if (run.end) {
        const win = run.end === 'win';
        const detail = win ? record.day !== game.totalDays(s) ? 'Đã sang ngày mới. Chơi lại để nhận thưởng hôm nay.' : run.earned ? `Đã nhận ${esc(run.earned)}` : 'Bạn đã nhận các mốc này hôm nay.'
          : 'Đã hết sức bền. Thử lại với lộ trình mới và đủ ba tim.';
        actions.innerHTML = `<div class="tr-row tr-result" role="status">
          ${icon(win?'medal':'flag')}
          <div><strong>${win ? 'Đã về đích!' : 'Dừng chân'} <small>· Kỷ lục ${record.best}/${Math.max(record.best, maxGems(route))}</small></strong>
          <p>${detail}</p></div><button class="tr-alt" data-tr="close">Về thực địa</button>
          <button class="tr-primary" data-tr="new">Thử lại ${icon('arrow')}</button></div>`;
      } else if (run.branch != null) challenge(step,run.branch);
      else {
        const final = step === STEPS - 1;
        const note = run.note ? `<span class="tr-note ${run.miss?'tr-bad':''}" role="status">${icon(run.miss?'cross':'tick')} ${esc(run.note)}</span>` :
          `<span class="tr-note">${route[step].length > 2 ? 'Lối đỏ mạo hiểm: được 6 ngọc, sai mất 2 tim.' : 'Lối vàng khó hơn, nhiều ngọc hơn. Sai mất 1 tim.'}</span>`;
        actions.innerHTML = `<div class="tr-row tr-prompt"><strong>${final?'Mở cổng cuối':'Chọn một lối đi'}</strong>${note}</div>
          <div class="tr-cards">${route[step].map(card).join('')}</div>`;
      }
    }
    function go(i) {
      if (run.end || run.branch != null || !route[run.path.length][i]) return;
      run.branch = i;
      if (route[run.path.length][i].kind === 'camp') resolve(true);
      else { save(); sound('click'); draw(); }
    }
    function resolve(ok, correction = '') {
      if (!valid() || run.branch == null || run.end) return;
      stop();
      const branch = run.branch, step = run.path.length;
      const opt = route[step][branch], final = step === STEPS-1;
      const camp = opt.kind === 'camp';
      run.branch = null;
      run.miss = !ok;
      if (ok) {
        run.gems += opt.gems;
        run.stamina = Math.min(3,run.stamina + (camp?1:0));
        run.note = camp ? 'Bạn đã nghỉ ngơi bên lửa trại.' : `Thành công! +${opt.gems} ngọc.`;
      } else {
        const shield = run.shield;
        run.shield = false;
        const cost = opt.risk || 1;
        if (!shield) run.stamina = Math.max(0, run.stamina - cost);
        run.note = `${correction || 'Chưa chính xác.'} ${shield ? 'Lá chắn đã đỡ!' : `−${cost} tim.`}`;
      }
      if (!ok && final && run.stamina > 0) run.retries++;
      else run.path.push({branch, ok});
      if (run.stamina <= 0) run.end = 'lost';
      if (final && ok) {
        run.end = 'win';
        reward(record, p, s);
      }
      save();
      sound(!ok?'trail_bad':final?'quest_complete':camp?'heal':'trail_ok');
      draw();
      celebrate(ok, camp ? '+1 tim' : ok ? `+${opt.gems} ngọc` : 'Hụt mất rồi');
    }
    // Hiệu ứng đúng/sai tại chỗ, tự gỡ khỏi trang khi phát xong.
    function celebrate(ok, text) {
      const layer = document.createElement('div');
      layer.className = 'tr-burst ' + (ok ? 'ok' : 'no');
      layer.setAttribute('aria-hidden', 'true');
      layer.innerHTML = `<b>${text}</b>` + (ok ? Array.from({length:16}, (_, i) => `<i style="--a:${i*22.5}deg;--r:${70+i%3*28}px;--d:${i%4*30}ms"></i>`).join('') : '');
      find('.tr-map').append(layer);
      if (!ok) { view.classList.add('tr-shake'); setTimeout(() => view.classList.remove('tr-shake'), 420); }
      setTimeout(() => layer.remove(), 1150);
    }
    function challenge(step,branch) {
      const choice = route[step][branch];
      const hard = branch !== 1;
      const rnd = random(run.seed + 2141*step + 471*branch + 9923*run.retries);
      const [name, , glyph] = TYPES[choice.kind];
      const header = tip => `<div class="tr-row tr-question">
        <strong>${icon(glyph)} ${name}</strong><span>${tip}</span>
        <b>+${choice.gems}${icon('gem')}</b></div>`;
      const options = (labels, extra='')=>`<div class="tr-options ${extra}">${labels.map((l,i) =>
        `<button class="tr-option" data-tr="answer" data-index="${i}"><kbd>${i+1}</kbd>${l}</button>`).join('')}</div>`;
      if (choice.kind === 'quiz' || choice.kind === 'finish') {
        const spots = shuffled(p.landmarks, rnd).slice(0, choice.kind === 'finish'?3:hard?4:2);
        const target = Math.floor(spots.length*rnd());
        test.innerHTML = `<div class="tr-quote">${icon('gate')}<p>${esc(spots[target].desc)}</p></div>`;
        actions.innerHTML = header(choice.kind==='finish'?'Đoán địa danh để về đích. Sai phải thử lại.':'Đây là địa danh nào?') +
          options(spots.map(q=>esc(q.name)), 'tr-places');
        answer = i => resolve(i===target, `Đáp án là ${spots[target].name}.`);
      } else if (choice.kind === 'shadow') {
        const pool = shuffled(p.wildPool.common.concat(p.wildPool.uncommon), rnd);
        const ids = [...new Set(pool)].slice(0,hard?4:2);
        const target = Math.floor(ids.length*rnd());
        const species = game.species(ids[target]);
        test.innerHTML = `<div class="tr-shadow">${g.renderPokemonSpriteHTML(species.id,160)}</div>`;
        const sprite = test.querySelector('.pk-sprite');
        sprite.setAttribute('aria-label', 'Bóng một loài sống ở đây');
        actions.innerHTML = header('Bóng này thuộc về loài nào?') + options(ids.map(id=>esc(game.species(id).name)));
        answer = i => resolve(i===target, `Đó là ${species.name}.`);
      } else if (choice.kind === 'match') {
        const B = g.PKVN_BATTLE, all = Object.keys(B.TYPES_META);
        const wild = game.species(shuffled(p.wildPool.common.concat(p.wildPool.uncommon), rnd)[0]);
        const eff = t => B.getTypeEffectiveness(t, wild.types);
        const good = shuffled(all.filter(t => eff(t) >= 2), rnd)[0], bad = shuffled(all.filter(t => eff(t) < 2), rnd);
        const picks = shuffled([good, ...bad.slice(0, hard ? 3 : 1)], rnd), target = picks.indexOf(good);
        test.innerHTML = `<div class="tr-shadow tr-foe">${g.renderPokemonSpriteHTML(wild.id,150)}<p><b>${esc(wild.name)}</b>${wild.types.map(t=>`<span style="--c:${B.TYPES_META[t].color}">${B.TYPES_META[t].name}</span>`).join('')}</p></div>`;
        actions.innerHTML = header('Hệ nào đánh mạnh nhất?') + options(picks.map(t=>`<span class="tr-type" style="--c:${B.TYPES_META[t].color}">${B.TYPES_META[t].name}</span>`));
        answer = i => resolve(i===target, `Hệ ${B.TYPES_META[good].name} khắc chế ${wild.name}.`);
      } else if (choice.kind === 'cliff') {
        let hold = 0, start, pos = 0, zone, left;
        test.innerHTML = `<div class="tr-meter tr-cliff"><div class="tr-holds">${icon('peak')}<i></i><i></i><i></i></div><div class="tr-track"><span></span><i></i></div></div>`;
        actions.innerHTML = header('Bám đúng ba mấu đá liên tiếp.') +
          `<button data-tr="answer" data-index="0" class="tr-primary tr-stop">Bám đá <kbd>Space</kbd></button>`;
        const band = find('.tr-track span'), pin = find('.tr-track i');
        const place = () => { zone = .3 - hold * .055; left = .06 + rnd()*(.88-zone); band.style.left = 100*left+'%'; band.style.width = 100*zone+'%'; };
        place();
        const move = time => {
          if (start == null) start = time;
          pos = 1 - Math.abs(1-((time-start)/(1450-hold*170))%2);
          pin.style.left = (100*pos)+'%';
          frame = requestAnimationFrame(move);
        };
        frame = requestAnimationFrame(move);
        answer = () => {
          if (pos < left || pos > left+zone) { resolve(false, 'Trượt tay khỏi mấu đá.'); return; }
          find('.tr-holds').querySelectorAll('i')[hold].className = 'on';
          if (++hold === 3) resolve(true); else { sound('confirm'); start = null; place(); }
        };
      } else if (choice.kind === 'rhythm') {
        const zone = hard ? .21 : .36;
        const left = .12 + rnd()*(.76-zone);
        test.innerHTML = `<div class="tr-meter"><div class="tr-wind">${icon('wind')}</div>
          <div class="tr-track"><span style="left:${100*left}%;width:${100*zone}%"></span><i></i></div></div>`;
        actions.innerHTML = header('Dừng kim khi vào vùng vàng.') +
          `<button data-tr="answer" data-index="0" class="tr-primary tr-stop">Dừng kim <kbd>Space</kbd></button>`;
        const pin = find('.tr-track i');
        const duration = hard ? 1180 : 1630;
        let start, pos = 0;
        function animate(time) {
          if (start == null) start = time;
          pos = 1 - Math.abs(1-((time-start)/duration)%2);
          pin.style.left = (100*pos)+'%';
          frame = requestAnimationFrame(animate);
        }
        frame = requestAnimationFrame(animate);
        // Xét theo khung hình vừa hiển thị, kể cả khi máy đang chạy chậm.
        answer = () => resolve(pos>=left && pos<=left+zone, 'Kim nằm ngoài vùng vàng.');
      } else {
        const order = Array.from({length:hard?5:3},()=>Math.floor(4*rnd()));
        let cursor = 0, ready = false;
        test.innerHTML = `<div class="tr-memory">${order.map(i=>`<span>${icon(SYMBOLS[i])}<small>${NAMES[i]}</small></span>`).join('')}</div>`;
        actions.innerHTML = header('Ghi nhớ từ trái sang phải.') +
          `<button class="tr-primary tr-stop" data-tr="answer" data-index="0">Đã nhớ ${icon('arrow')}</button>`;
        answer = i => {
          if (!ready) {
            ready = true;
            find('.tr-memory').innerHTML = order.map(()=>'<span class="tr-slot">?</span>').join('');
            actions.innerHTML = header('Chọn lại đúng thứ tự.') +
              options(SYMBOLS.map((key,j)=>`${icon(key)}${NAMES[j]}`), 'tr-symbols');
          } else {
            if (order[cursor] !== i) { resolve(false,`Ký hiệu đúng là ${NAMES[order[cursor]]}.`); return; }
            const slot = find('.tr-slot');
            slot.innerHTML = icon(SYMBOLS[i]);
            slot.className = 'tr-filled';
            if (++cursor === order.length) resolve(true);
            else sound('click');
          }
        };
      }
    }
    function key(e) {
      if (!valid() || e.ctrlKey || e.metaKey || e.altKey) return;
      let action;
      if (/^[1-4]$/.test(e.key)) action = find(`.tr-actions [data-index="${+e.key-1}"]`);
      if (e.key === ' ') action = find('.tr-stop');
      if (action) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) action.click();
      }
    }
    h.body.addEventListener('click', e => {
      const b = e.target.closest('[data-tr]');
      if (!b || !valid() || !h.body.contains(b)) return;
      const i = Number(b.dataset.index);
      switch (b.dataset.tr) {
        case 'info': {
          const help = find('.tr-shield-help');
          help.hidden = !help.hidden;
          b.setAttribute('aria-expanded', String(!help.hidden));
          break;
        }
        case 'go': go(i); break;
        case 'answer': if (answer) answer(i); break;
        case 'close': h.close(); break;
        case 'new':
          if (run.end) {
            run = makeRun(p,record.runs+1);
            route = routeFor(run);
            save();
            draw();
          }
          break;
      }
    });
    document.addEventListener('keydown', key, true);
    draw();
    find('.modal').tabIndex = -1;
    find('.modal').focus({preventScroll:true});
  }
  g.PKVN_TRAILS = {open, summary};

})(window);
