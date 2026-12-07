(() => {
  'use strict';
  const { species, plant, tree, rect, speciesForDate } = window.FarmPlants;
  const $ = id => document.getElementById(id);
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const short = n => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : fmt(n);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const fraction = n => 1 - Math.exp(-Math.log1p(n / 10000) / 5);
  const scale = n => .4 + .8 * fraction(n);
  const stage = n => n === 0 ? '休耕' : n < 10000 ? '嫩芽' : n < 1e6 ? '生长' : n < 1e7 ? '成熟' : '繁盛';
  const stageKey = n => n === 0 ? 'fallow' : n < 10000 ? 'sprout' : n < 1e6 ? 'growing' : n < 1e7 ? 'mature' : 'thriving';
  const stageIndex = n => n === 0 ? -1 : n < 10000 ? 0 : n < 1e6 ? 1 : n < 1e7 ? 2 : 3;
  const rate = d => d.input + d.cache > 0 ? (100 * d.cache / (d.input + d.cache)).toFixed(1) + '%' : '—';
  const rangeNames = { today: '今日用量', '7d': '近 7 天用量', '30d': '近 30 天用量', all: '累计用量' };
  const requestTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const requestDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' });
  const state = { range: '30d', data: null, page: 0, selected: null, view: 'farm', seq: 0, controller: null, loading: false, category: 'all', collectionKey: null, requestsKey: null, requestsRange: null };
  const modelTones = new Map();
  const palette = ['blue', 'violet', 'teal', 'amber', 'rose', 'olive'];
  function modelTone(name) {
    // Keep model colors consistent across filters, polling and recent requests.
    if (!modelTones.has(name)) modelTones.set(name, palette[modelTones.size % palette.length]);
    return modelTones.get(name);
  }

  function syncFilters() {
    document.querySelectorAll('[data-range]').forEach(button => {
      const active = button.dataset.range === state.range;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function day(date) {
    const raw = state.data?.days?.[date] || {};
    const count = k => Number.isFinite(raw[k]) && raw[k] >= 0 ? raw[k] : 0;
    const input = count('input'), cache = count('cache'), output = count('output');
    return { date, input, cache, output, total: input + cache + output, calls: count('calls'), plant: speciesForDate(date) };
  }

  function dates() {
    if (!state.data) return [];
    const today = state.data.today;
    const recorded = Object.keys(state.data.days).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today).sort();
    const start = state.range === 'today' ? today : state.range === '7d' ? addDays(today, -6) : state.range === '30d' ? addDays(today, -29) : recorded[0] || today;
    const result = [];
    for (let d = start; d <= today; d = addDays(d, 1)) result.push(d);
    return result;
  }

  function visibleDates() {
    const all = dates(), end = Math.max(0, all.length - state.page * 30);
    return all.slice(Math.max(0, end - 30), end);
  }

  function mix(target, d) {
    const total = d.input + d.cache + d.output;
    $(target).innerHTML = ['input', 'cache', 'output'].map(k => `<i class="${k}" style="width:${total ? d[k] / total * 100 : 0}%"></i>`).join('');
  }

  async function refresh() {
    const seq = ++state.seq;
    const range = state.range;
    state.controller?.abort();
    const controller = new AbortController();
    state.controller = controller;
    state.loading = true;
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const params = new URLSearchParams({ range, scope: 'all' });
      const hosted = !!window.sidecar?.fetch;
      const fetchUsage = hosted ? window.sidecar.fetch.bind(window.sidecar) : fetch;
      const response = await fetchUsage(hosted ? '/api/farm' : '/api/farm?' + params, hosted
        ? { method: 'POST', body: JSON.stringify({ range, scope: 'all' }), signal: controller.signal }
        : { signal: controller.signal });
      if (!response.ok) throw new Error('读取失败');
      const data = await response.json();
      if (!data.days || !data.totals || !Array.isArray(data.models) || !Array.isArray(data.recentCalls) || !/^\d{4}-\d{2}-\d{2}$/.test(data.today) || data.scope !== 'all' || data.range !== range) throw new Error('数据格式不完整');
      if (seq !== state.seq) return;
      state.data = data;
      $('error').hidden = true;
      syncFilters();
      render();
    } catch (error) {
      if (seq !== state.seq) return;
      if (state.data) {
        state.range = state.data.range;
        syncFilters();
        render();
      }
      $('error').textContent = state.data ? '暂时无法更新，当前显示上次读取的数据，稍后会自动重试。' : '暂时无法读取用量，稍后会自动重试。';
      $('error').hidden = false;
    } finally {
      clearTimeout(timer);
      if (seq === state.seq) state.loading = false;
    }
  }

  function render() {
    const all = dates(), records = all.map(day), active = records.filter(d => d.total > 0), totals = state.data.totals;
    state.page = Math.max(0, Math.min(state.page, Math.ceil(all.length / 30) - 1));
    const visible = visibleDates();
    if (!state.selected || !visible.includes(state.selected)) state.selected = [...visible].reverse().find(d => day(d).total > 0) || visible.at(-1);
    $('total-label').textContent = rangeNames[state.range];
    $('total').textContent = short(totals.totalTokens);
    $('total').title = fmt(totals.totalTokens) + ' tokens';
    $('calls').textContent = `${totals.sessionCount} 个对话 · ${fmt(totals.callCount)} 次调用`;
    $('planted').textContent = active.length;
    $('collected').textContent = new Set(active.map(d => d.plant)).size + ' 种植物';
    $('cache-summary').textContent = '缓存 ' + rate(totals);
    mix('period-mix', totals);
    renderGarden(visible);
    renderDay();
    renderModels();
    renderRequests();
    renderCollection();
  }

  function renderGarden(list) {
    $('tooltip').hidden = true;
    const all = dates(), pageCount = Math.max(1, Math.ceil(all.length / 30));
    $('period-label').textContent = list.length === 1 ? list[0].replaceAll('-', '.') : list[0].slice(5).replace('-', '.') + ' — ' + list.at(-1).slice(5).replace('-', '.');
    $('period-label').title = `${list[0]} — ${list.at(-1)}`;
    $('prev').disabled = state.page >= pageCount - 1;
    $('next').disabled = state.page === 0;
    $('page-label').textContent = pageCount > 1 ? `${pageCount - state.page} / ${pageCount} 页` : `${list.length} 天`;
    const cols = Math.min(6, Math.ceil(Math.sqrt(list.length * 1.2))), rows = Math.ceil(list.length / cols);
    const positions = list.map((date, i) => ({ date, row: Math.floor(i / cols), col: i % cols }));
    positions.sort((a, b) => (a.row + a.col) - (b.row + b.col));
    $('plots').innerHTML = positions.map(({ date, row, col }) => {
      const d = day(date);
      const x = 450 + (col - row) * 52 - (cols - rows) * 26;
      const y = 335 + (col + row) * 27 - (cols + rows - 2) * 13.5;
      const sKey = stageKey(d.total);
      const isSelected = date === state.selected;
      const isToday = date === state.data.today;
      const swayDelay = -((row * 7 + col * 3) % 11) * 0.45;
      const sparkles = d.total >= 1e7
        ? `<g class="sparkles" aria-hidden="true">${rect(-18, -56, 3, 3, '#fff6bf')}${rect(15, -62, 3, 3, '#fae078')}${rect(2, -78, 3, 3, '#fff9d6')}</g>`
        : '';
      const thrivingAura = d.total >= 1e7
        ? `<ellipse cy="-2" rx="26" ry="11" fill="url(#thrive-glow)" class="thrive-aura"/>`
        : '';
      const tileDetail = d.total
        ? `<path d="m-29 0 30-15m-16 23 30-15M0 15l30-15" stroke="#997246" stroke-width="1.8" stroke-linecap="round" opacity=".45"/><path d="m-27-1 28-14m-15 22 28-14M1 14l28-14" stroke="#dfba84" stroke-width=".8" stroke-linecap="round" opacity=".32"/>`
        : `<path d="m-8-2 2-4 2 4m12 3 2-3.5 2 3.5" fill="none" stroke="#93a56b" stroke-width="1.1" opacity=".55"/>`;
      const dateMarkup = isToday
        ? `<g class="today-pill" transform="translate(0 16)"><rect x="-13" y="-6.5" width="26" height="12" rx="4" fill="#386142"/><text text-anchor="middle" y="2.6" class="date-label is-today">今天</text></g>`
        : `<text text-anchor="middle" y="18" class="date-label">${date.slice(8)}</text>`;
      const selectRing = `<path class="select-ring" d="m-48 0 48-24 48 24-48 24Z" fill="none" stroke="#fff6b8" stroke-width="2.4"/>`;
      return `<g class="plot ${d.total ? 'active' : 'empty'} stage-${sKey} ${isSelected ? 'selected' : ''}" transform="translate(${x} ${y})" data-date="${date}" tabindex="0" role="button" aria-label="${date}，${d.total ? species[d.plant].name : '空地'}，${fmt(d.total)} tokens"><g class="plot-inner">${selectRing}<path d="m-46 0 46 23v7L-46 7Z" fill="${d.total ? '#9c7850' : '#9eae7a'}"/><path d="m0 23 46-23v7L0 30Z" fill="${d.total ? '#7f603e' : '#899a66'}"/><path class="tile-top" d="m-46 0 46-23 46 23L0 23Z" fill="${d.total ? 'url(#soil-active-top)' : 'url(#soil-empty-top)'}" stroke="${d.total ? '#a27b4f' : '#a7b780'}" stroke-width=".75"/>${tileDetail}${thrivingAura}<ellipse cy="-1" rx="${d.total ? 16 : 0}" ry="6" fill="#5b4f30" opacity=".18"/><g class="plant" transform="scale(${scale(d.total)})"><g class="plant-sway" style="--tf-sway-delay:${swayDelay}s">${plant(d.plant, d.total)}</g></g>${sparkles}${dateMarkup}</g></g>`;
    }).join('');
  }

  function renderDay() {
    if (!state.selected) return;
    const d = day(state.selected);
    const sKey = stageKey(d.total);
    const idx = stageIndex(d.total);
    $('selected-date').textContent = d.date.replaceAll('-', ' / ');
    $('today-chip').hidden = d.date !== state.data.today;
    $('plant-name').textContent = d.total ? species[d.plant].name : '尚未播种';
    $('plant-stage').textContent = stage(d.total);
    $('plant-stage').dataset.stage = sKey;
    const portraitGlow = d.total >= 1e7
      ? `<defs><radialGradient id="portrait-thrive" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fae287" stop-opacity=".72"/><stop offset="65%" stop-color="#f2cd67" stop-opacity=".22"/><stop offset="100%" stop-color="#f2cd67" stop-opacity="0"/></radialGradient></defs><ellipse cy="-4" rx="34" ry="13" fill="url(#portrait-thrive)" opacity=".9"/>`
      : '';
    const soilDisk = d.total
      ? `<ellipse cy="8" rx="26" ry="7" fill="#c7b085" opacity=".42"/><ellipse cy="6" rx="20" ry="5" fill="#b49263" opacity=".45"/>`
      : `<ellipse cy="8" rx="24" ry="6" fill="#d5dfc0" opacity=".65"/>`;
    $('portrait').innerHTML = `${portraitGlow}${soilDisk}<g transform="scale(${scale(d.total)})"><g class="plant-sway">${plant(d.plant, d.total)}</g></g>`;
    $('day-total').textContent = fmt(d.total);
    $('day-calls').textContent = fmt(d.calls) + ' 次调用';
    ['input', 'cache', 'output'].forEach(k => {
      $('day-' + k).textContent = short(d[k]);
      $('day-' + k).title = fmt(d[k]) + ' tokens';
    });
    const pct = d.total ? Math.max(8, Math.min(100, fraction(d.total) * 100)) : 0;
    $('growth-fill').style.width = pct.toFixed(1) + '%';
    $('growth-fill').dataset.stage = sKey;
    [...$('stage-steps').children].forEach((el, i) => {
      el.classList.toggle('reached', idx >= 0 && i <= idx);
      el.classList.toggle('current', i === idx);
    });
    $('back-today').classList.toggle('is-today', state.page === 0 && state.selected === state.data.today);
    $('day-hit').textContent = rate(d);
    mix('day-mix', d);
    document.querySelectorAll('.plot').forEach(el => el.classList.toggle('selected', el.dataset.date === state.selected));
  }

  function renderModels() {
    const models = state.data.models;
    $('models').innerHTML = models.length ? models.map(m => `<article class="model-row" data-tone="${modelTone(m.display)}"><div class="model-top"><span class="model-name">${escape(m.display)}</span><span class="model-number">${short(m.total)}</span></div><div class="model-meta">${fmt(m.calls)} 次调用 · 缓存 ${rate(m)} · ${state.data.totals.totalTokens ? (m.total / state.data.totals.totalTokens * 100).toFixed(1) : 0}%</div><div class="model-bar"><i style="width:${state.data.totals.totalTokens ? m.total / state.data.totals.totalTokens * 100 : 0}%"></i></div></article>`).join('') : '<div class="empty-text">当前时段暂无模型用量</div>';
  }

  function renderCollection() {
    if (!state.data) return;
    const collected = new Set(state.data.collectedDates.map(speciesForDate));
    const key = JSON.stringify([[...collected].sort((a, b) => a - b), state.category]);
    if (state.collectionKey === key) return;
    state.collectionKey = key;
    const pct = Math.round(collected.size / species.length * 100);
    $('collection-info').innerHTML = `<span>已收集</span><strong>${collected.size}<span> / ${species.length}</span></strong><span class="collection-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
    const filtered = species.map((p, i) => ({ p, i })).filter(({ p }) => state.category === 'all' || p.category === state.category);
    $('collection-results').textContent = `显示 ${filtered.length} / ${species.length} 种`;
    $('collection').innerHTML = filtered.map(({ p, i }) => {
      const unlocked = collected.has(i), status = unlocked ? '已收集' : '未收集';
      const disk = unlocked ? '<ellipse cy="8" rx="24" ry="6.5" fill="#dfe8cb"/>' : '<ellipse cy="8" rx="22" ry="5.5" fill="#e1e6d8"/>';
      return `<article class="species-card ${unlocked ? 'collected' : 'locked'}" aria-label="${p.name}，${status}"><div class="species-meta"><small class="species-id">No.${String(p.id).padStart(3, '0')}</small><span class="species-status" title="${status}" aria-hidden="true">${unlocked ? '✓' : '○'}</span></div><svg viewBox="-55 -90 110 115" aria-hidden="true">${disk}${plant(i, 5e6)}</svg><h3>${p.name}</h3></article>`;
    }).join('');
    $('collection-empty').hidden = filtered.length > 0;
  }

  function renderRequests() {
    const calls = state.data.recentCalls;
    const badge = $('requests-count');
    badge.textContent = calls.length ? `最近 ${calls.length} 条` : '';
    badge.hidden = !calls.length;
    const key = JSON.stringify([state.range, calls]);
    if (key === state.requestsKey) return;
    state.requestsKey = key;
    const list = $('requests');
    const scrollTop = state.requestsRange === state.range ? list.scrollTop : 0;
    state.requestsRange = state.range;
    list.innerHTML = calls.map(call => {
      const date = requestDate.format(call.ts), time = requestTime.format(call.ts);
      return `<li class="request-row" data-tone="${modelTone(call.display)}"><div class="request-top"><time datetime="${new Date(call.ts).toISOString()}" title="${date} ${time} · Asia/Shanghai">${date.slice(5).replace('-', '/')} <span>${time}</span></time><strong title="${fmt(call.total)} tokens">${short(call.total)} <small>tokens</small></strong></div><div class="request-model">${escape(call.display)}</div><div class="request-tokens">${['input', 'cache', 'output'].map((k, i) => `<span data-token="${k}" title="${fmt(call[k])} tokens"><i class="token-dot ${k}"></i>${['In', 'Cache', 'Out'][i]} <b>${short(call[k])}</b></span>`).join('')}</div></li>`;
    }).join('');
    list.hidden = !calls.length;
    $('requests-empty').hidden = !!calls.length;
    list.scrollTop = scrollTop;
  }

  function tip(plot, x, y) {
    if (!plot || !state.data) return;
    const d = day(plot.dataset.date);
    const sLabel = d.total ? `${species[d.plant].name} · ${stage(d.total)}` : '空地 · 休耕';
    const mixBar = ['input', 'cache', 'output'].map(k => `<i class="${k}" style="width:${d.total ? d[k] / d.total * 100 : 0}%"></i>`).join('');
    $('tooltip').innerHTML = `<div class="tip-head"><span>${d.date}</span><span>${sLabel}</span></div><b>${fmt(d.total)} <small>tokens</small></b><div class="tip-mix-bar" aria-hidden="true">${mixBar}</div>${['input', 'cache', 'output'].map((k, i) => `<div class="tip-row"><span><i class="token-dot ${k}"></i>${['In', 'Cache', 'Out'][i]}</span><span>${fmt(d[k])}</span></div>`).join('')}<div class="tip-row tip-foot"><small>缓存 ${rate(d)}</small></div>`;
    $('tooltip').hidden = false;
    const box = $('tooltip').getBoundingClientRect();
    $('tooltip').style.left = Math.max(8, Math.min(x + 12, innerWidth - box.width - 8)) + 'px';
    $('tooltip').style.top = Math.max(8, Math.min(y + 12, innerHeight - box.height - 8)) + 'px';
  }

  const flower = (x, y, c = '#f4df86') => `<g transform="translate(${x} ${y})" shape-rendering="crispEdges">${rect(-1, 0, 2, 4, '#6d9454')}${rect(-3, -3, 2, 2, c)}${rect(1, -3, 2, 2, c)}${rect(-1, -5, 2, 2, c)}${rect(-1, -3, 2, 2, '#f9f4df')}</g>`;
  const cottage = `<g transform="translate(440 151)">
    <ellipse cx="0" cy="14" rx="46" ry="16" fill="#7c9258" opacity=".28"/>
    <g shape-rendering="crispEdges">
      ${rect(12, -56, 12, 20, '#a86e54')}${rect(10, -59, 16, 4, '#87533c')}${rect(12, -55, 4, 10, '#c08265')}
    </g>
    <g class="smoke" fill="#faf9ee" opacity=".78" shape-rendering="crispEdges">
      <rect class="smoke-puff p1" x="15" y="-68" width="6" height="5" rx="1"/>
      <rect class="smoke-puff p2" x="18" y="-79" width="8" height="6" rx="1"/>
      <rect class="smoke-puff p3" x="22" y="-91" width="9" height="6" rx="1"/>
    </g>
    <path d="m-35-34 35-20 35 20v44L0 28-35 9Z" fill="#efe0b6"/>
    <path d="M0-18 35-34v44L0 28Z" fill="#cbb27c"/>
    <path d="m-35-34 35 16v46l-4-2v-42l-31-14Z" fill="#8f724d" opacity=".4"/>
    <path d="m-45-31 44-41 46 41-45 25Z" fill="#966047"/>
    <path d="m-45-31 44-41 2 41L0-6Z" fill="#bd805e"/>
    <path d="m-45-31 44-41 2 6-40 37Z" fill="#d59a74" opacity=".65"/>
    <path d="m-45-31 45 25 45-25" fill="none" stroke="#734c37" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="m-23-7 13 7v19l-13-7Z" fill="#5d452c"/>
    <path d="m-21-5 10 5v17l-10-5Z" fill="#785c3d"/>
    <circle cx="-13" cy="6" r="1.4" fill="#e8cb76"/>
    <path d="m11-11 15-8v14l-15 8Z" fill="#6f5336"/>
    <path d="m13-10 11-6v10l-11 6Z" fill="#f9e28c"/>
    <path d="M18.5-13v10m-5.5-2 11-6" stroke="#7c5e3e" stroke-width="1.3"/>
    <g shape-rendering="crispEdges">
      ${rect(12, 4, 14, 4, '#7d6140')}${rect(14, 1, 3, 3, '#e49788')}${rect(19, 0, 3, 3, '#f5dc82')}${rect(22, 1, 3, 3, '#e49788')}
      ${rect(-39, 3, 8, 10, '#9b7a4e')}${rect(-39, 5, 8, 2, '#6a5133')}${rect(-39, 10, 8, 2, '#6a5133')}
    </g>
  </g>`;

  $('scenery').innerHTML =
    tree(182, 254, .92) +
    tree(242, 214, .68) +
    tree(668, 250, .86) +
    tree(716, 282, .66) +
    flower(136, 326, '#f4df86') +
    flower(149, 333, '#e89b8d') +
    flower(292, 196, '#f7f2d2') +
    flower(582, 200, '#f4df86') +
    flower(742, 318, '#e89b8d') +
    cottage;

  const frontFenceLeft = `<g transform="translate(132 374)">
    <path d="M0 0v21m0-15 64 34m-42-22v21m22-9v21m20-10v21M0 14l64 34" stroke="#d9c89d" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M-2-1h4m18 10h4m18 9h4m18 10h4" stroke="#f7eed3" stroke-width="3.2" stroke-linecap="round"/>
  </g>`;
  const frontFenceRight = `<g transform="translate(650 426)">
    <path d="M0 0v21m0-15 56-30m-28 15v21m28-36v21M0 14l56-30" stroke="#cbb98d" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M-2-1h4m26-14h4m26-15h4" stroke="#efe4c6" stroke-width="3.2" stroke-linecap="round"/>
  </g>`;
  const steppingStones = `<g fill="#d0c39a" stroke="#b9aa7e" stroke-width=".6">
    <path d="m524 474 20-11 14 7-20 11Z"/>
    <path d="m556 458 18-10 13 7-18 10Z"/>
    <path d="m586 443 15-8 10 5-15 8Z" opacity=".85"/>
  </g>`;
  const frontSign = `<g transform="translate(262 422)" shape-rendering="crispEdges">
    ${rect(-2, -16, 4, 24, '#8d7045')}${rect(-15, -20, 30, 12, '#cbb07f')}${rect(-13, -18, 26, 2, '#e3cb9a')}
    ${rect(-8, -14, 16, 2, '#7b6343')}${rect(-6, -11, 12, 1.5, '#7b6343')}
  </g>`;

  $('front').innerHTML = tree(772, 354, .76) + frontFenceLeft + frontFenceRight + steppingStones + frontSign + flower(714, 386, '#f4df86');

  $('plots').addEventListener('pointermove', e => { const p = e.target.closest('.plot'); if (p) tip(p, e.clientX, e.clientY); else $('tooltip').hidden = true; });
  $('plots').addEventListener('pointerleave', () => { $('tooltip').hidden = true; });
  $('plots').addEventListener('click', e => { const p = e.target.closest('.plot'); if (p) { state.selected = p.dataset.date; renderDay(); } });
  $('plots').addEventListener('keydown', e => { const p = e.target.closest('.plot'); if (p && ['Enter', ' '].includes(e.key)) { e.preventDefault(); state.selected = p.dataset.date; renderDay(); } if (e.key === 'Escape') $('tooltip').hidden = true; });
  $('plots').addEventListener('focusin', e => { const p = e.target.closest('.plot'); if (p) { const r = p.getBoundingClientRect(); tip(p, r.x + r.width / 2, r.y); } });
  $('plots').addEventListener('focusout', () => { $('tooltip').hidden = true; });
  window.addEventListener('scroll', () => { $('tooltip').hidden = true; }, true);

  document.querySelectorAll('[data-range]').forEach(button => button.addEventListener('click', () => {
    if (state.range === button.dataset.range) return;
    state.range = button.dataset.range;
    state.page = 0;
    state.selected = null;
    document.querySelectorAll('[data-range]').forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
    refresh();
  }));

  $('prev').addEventListener('click', () => { if (!state.data) return; state.page++; state.selected = null; render(); });
  $('next').addEventListener('click', () => { if (!state.data) return; state.page = Math.max(0, state.page - 1); state.selected = null; render(); });
  $('back-today').addEventListener('click', () => { if (!state.data) return; state.page = 0; state.selected = state.data.today; render(); });

  ['farm', 'collection'].forEach(name => $(name + '-tab').addEventListener('click', () => {
    state.view = name;
    document.querySelector('.summary-grid').hidden = name !== 'farm';
    document.querySelector('.range-tabs').hidden = name !== 'farm';
    $('collection-info').hidden = name !== 'collection';
    document.querySelector('.app').classList.toggle('collection-mode', name === 'collection');
    ['farm', 'collection'].forEach(n => {
      $(n + '-view').hidden = n !== name;
      $(n + '-tab').classList.toggle('active', n === name);
      $(n + '-tab').setAttribute('aria-pressed', String(n === name));
    });
    $('tooltip').hidden = true;
  }));

  document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
    state.category = button.dataset.category;
    document.querySelectorAll('[data-category]').forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
    renderCollection();
  }));

  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && !state.loading) refresh(); }, 10000);
  refresh();
})();
