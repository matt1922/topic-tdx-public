/* core.js — 三个方向共用：数据读取、路由、语义 DOM。外观差异只落在各方向的 CSS 与 DESIGN 钩子。 */
(function () {
  'use strict';
  const D = window.__D__, DOCS = window.__DOCS__, DESIGN = window.DESIGN = window.DESIGN || {};   // 方向脚本往后同一个对象上挂钩子
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = s => { const m = String(s == null ? '' : s).replace('+', '').match(/^-?\d+(\.\d+)?$/); return m ? parseFloat(m[0]) : null; };
  const sgn = v => v === null ? 'na' : v > 0 ? 'up' : v < 0 ? 'dn' : 'flat';
  const N = v => `<span class="num ${sgn(num(v))}">${esc(v)}</span>`;
  const md = d => String(d || '').slice(5).replace('-', '.');
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
  const T = {}; D.topics.forEach(t => { T[t.name] = t; });
  const HIST = {}; D.history.forEach(h => { HIST[h.date] = h; });
  const LATEST = D.meta.data_date;
  function pickSkin() { try { const s = localStorage.getItem('topic_skin'); return 'abc'.includes(s) ? s : 'a'; } catch (e) { return 'a'; } }
  const state = { asOf: LATEST, cluster: 'all', src: 'idx', q: '', sk: 'day', sd: -1, open: null, skin: pickSkin() };
  const COLS = {
    idx: [['day', '收盘日%'], ['d5', '近5日%'], ['d20', '近20日%'], ['ytd', '年内%'], ['hi', '距年内高%']],
    pool: [['p.day', '池·收盘日%'], ['p.d3', '近3日%'], ['p.d5', '近5日%'], ['p.d10', '近10日%'], ['p.d20', '近20日%'], ['p.ytd', '年内%']]
  };

  /* 某题材在某数据日的记录；那天还没建档或快照里没有就返回 null / 标 missing */
  function at(name, date) {
    const t = T[name]; if (!t) return null;
    if (!date || date === LATEST || !HIST[date]) return t;
    if (t.created && t.created > date) return null;
    const h = HIST[date], r = h.topics[name], p = (h.pool || {})[name];
    return Object.assign({}, t, r || { day: '—', d5: '—', d20: '—', ytd: '—', hi: '—' },
      { p: p || null, stage: (h.stages || {})[name] || null, missing: !r });
  }
  function marketAt(date) {
    if (date === LATEST || !HIST[date] || !HIST[date].market) return D.market;
    return Object.assign({ pos: '', head: '', note: '', text: '', segs: [], source: '' }, HIST[date].market);
  }
  function groups(st) {
    const out = [], q = st.q.toLowerCase();
    D.clusters.forEach(c => {
      if (st.cluster !== 'all' && st.cluster !== c.name) return;
      const list = [];
      D.topics.forEach(t => {
        if (t.cluster !== c.name) return;
        if (q && !(t.name + t.liner + (t.idx ? t.idx.name : '')).toLowerCase().includes(q)) return;
        const r = at(t.name, st.asOf); if (r) list.push({ t, r });
      });
      if (list.length) out.push({ c: c.name, list });
    });
    return out;
  }

  /* ---------- 市况 ---------- */
  function renderMarket() {
    const m = marketAt(state.asOf), st = state;
    const fact = re => { const s = (m.segs || []).find(x => re.test(x)) || ''; return s.replace(/[（(].*$/, '').replace(/^(主线|次线|付酬)=/, ''); };
    const mmdd = st.asOf.slice(5, 7) + st.asOf.slice(8, 10), stale = m.source && m.source !== mmdd;
    $('#market').innerHTML = `
      <div class="mk-pos"><small>市况定位</small><b>${esc(m.head || m.pos || '—')}</b></div>
      <ul class="mk-facts">
        <li><small>量能</small><span>${esc(fact(/量能/)) || '—'}</span></li>
        <li><small>主线</small><span>${esc(fact(/^主线=/)) || '—'}</span></li>
        <li><small>次线</small><span>${esc(fact(/^次线=/)) || '—'}</span></li>
        <li><small>广度</small><span>${esc(fact(/红盘/)) || '—'}</span></li>
      </ul>
      <div class="mk-right">
        ${m.text && (m.segs || []).length > 5 ? `<details class="mk-more"><summary>市况全文</summary><p>${esc(m.text)}</p></details>` : ''}
        <span class="mk-age">判断源 ${esc(m.source || '—')}${stale ? `，已 ${mmdd > m.source ? '早于' : '晚于'}数据日 ${md(st.asOf)}` : ''}</span>
      </div>`;
    $('#top-date').textContent = `${st.asOf} 收盘${st.asOf === LATEST ? '' : '（回看）'}`;
  }

  /* ---------- 新增与变化 ---------- */
  const evHTML = e => `<li class="ev ev-${e.type}" data-topic="${esc(e.topic)}" data-hl="${esc(e.topic)}"><time>${md(e.date)}</time><span class="ev-tag">${e.type}</span><span class="ev-b"><a href="t/${encodeURIComponent(T[e.topic] ? T[e.topic].slug : '')}.html">${esc(e.topic)}</a>${e.type === '入池' || e.type === '出池' ? `<b class="num ${e.type === '入池' ? 'up' : 'dn'}">${e.type === '入池' ? '+' : '−'}${e.n}</b>` : ''}<small>${esc(e.text)}</small></span></li>`;
  function renderEvents() {
    const st = state, evs = D.events.filter(e => e.seen <= st.asOf);
    const rec = evs.filter(e => e.date >= addDays(st.asOf, -14));
    const cnt = k => rec.filter(e => e.type === k).length, sum = k => rec.filter(e => e.type === k).reduce((a, e) => a + (e.n || 0), 0);
    const today = evs.filter(e => e.seen === st.asOf && e.date === st.asOf);
    const list = DESIGN.eventsHTML ? DESIGN.eventsHTML(evs, st) : evs.slice(0, DESIGN.evLimit || 10).map(evHTML).join('');
    $('#events').innerHTML = `<div class="ev-h"><h2>新增与变化</h2><span class="ev-sum">近 14 日：建档 ${cnt('建档')} 档，入池 ${sum('入池')} 票，复审 ${cnt('复审')} 次</span></div>
      <p class="ev-today${today.length ? ' has' : ''}">${md(st.asOf)} 当日：${today.length ? today.map(e => e.type + ' ' + e.topic).join('、') : '无新增建档、入池或复审'}</p>
      <ul class="ev-list">${list}</ul>`;
  }

  /* ---------- 总表 ---------- */
  function val(r, k) {
    if (!r) return null;
    if (k === 'name') return r.name;
    if (k === 'core') return r.core;
    if (k.startsWith('p.')) return num((r.p || {})[k.slice(2)]);
    return num(r[k]);
  }
  function visibleTopics() {
    return groups(state).reduce((a, g) => a.concat(g.list), [])
      .sort((a, b) => {
        const va = val(a.r, state.sk), vb = val(b.r, state.sk);
        if (va === null && vb === null) return a.t.name.localeCompare(b.t.name, 'zh');
        if (va === null) return 1;
        if (vb === null) return -1;
        return va === vb ? a.t.name.localeCompare(b.t.name, 'zh') : (va > vb ? 1 : -1) * state.sd;
      });
  }
  const stageHTML = st => !st ? '<span class="mut">未复审</span>' : `<span class="stage" title="${esc(st.text)}"><b>${esc(st.head)}</b>${st.date ? `<time>${esc(st.date)}</time>` : ''}</span>`;
  function stocksHTML(name, split) {
    const rows = D.stocks[name] || [];
    if (!rows.length) return '<p class="mut" style="margin:0">该快照没有个股数据。</p>';
    const one = list => `<div class="stocks"><table><thead><tr><th>代码</th><th>名称</th><th>细分/角色</th><th>收盘日%</th><th>近5日%</th><th>近20日%</th><th>年内%</th><th>距年内高%</th><th>量比5/20</th><th>★</th></tr></thead><tbody>${list.map(s => `<tr><td class="code">${esc(s.code)}</td><td><a href="#/s/${esc(s.code)}">${esc(s.name)}</a></td><td class="role">${esc(s.role)}</td><td>${N(s.day)}</td><td>${N(s.d5)}</td><td>${N(s.d20)}</td><td>${N(s.ytd)}</td><td>${N(s.hi)}</td><td class="num">${esc(s.vol)}</td><td>${esc(s.star)}</td></tr>`).join('')}</tbody></table></div>`;
    const half = Math.ceil(rows.length / 2);
    return split && rows.length > 6 ? one(rows.slice(0, half)) + one(rows.slice(half)) : one(rows);
  }
  function rowHTML(t, r) {
    const open = state.open === t.name && state.asOf === LATEST, pool = state.src === 'pool';
    const fresh = t.created && t.created <= state.asOf && days(t.created, state.asOf) <= 10;
    return `<tr class="row${open ? ' is-open' : ''}${r.missing ? ' is-missing' : ''}" data-topic="${esc(t.name)}" data-hl="${esc(t.name)}">
      <td class="c-name">${state.asOf === LATEST ? `<button class="xbtn" data-x="${esc(t.name)}" aria-label="展开 ${esc(t.name)} 的核心个股">${open ? '▾' : '▸'}</button>` : ''}${fresh ? '<i class="slip-new">新</i>' : ''}<a class="tlink" href="t/${encodeURIComponent(t.slug)}.html">${esc(t.name)}</a></td>
      <td class="c-cluster">${esc(t.cluster)}</td>
      ${pool ? '' : `<td class="c-idx">${t.idx ? `${esc(t.idx.name)} <span class="code">${esc(t.idx.code)}</span>` : '<span class="mut">无概念锚</span>'}</td>`}
      ${COLS[state.src].map(c => `<td>${N(c[0].startsWith('p.') ? (r.p || {})[c[0].slice(2)] : r[c[0]])}</td>`).join('')}   /* 显示用源字符串（带正负号）；val 只管排序 */
      <td class="c-stage">${stageHTML(r.stage)}</td>
      <td class="num c-core">${r.core == null ? '—' : r.core}</td>
      <td class="c-liner" title="${esc(t.liner)}">${esc(t.liner)}</td></tr>${open ? `<tr class="xrow"><td colspan="11">${stocksHTML(t.name)}</td></tr>` : ''}`;
  }
  function renderTable() {
    const rows = visibleTopics(), pool = state.src === 'pool';
    const arrow = k => state.sk === k ? (state.sd > 0 ? ' ↑' : ' ↓') : '';
    $('#thead').innerHTML = `<tr><th data-k="name">题材${arrow('name')}</th><th>簇</th>${pool ? '' : '<th>主指数</th>'}${COLS[state.src].map(c => `<th class="num" data-k="${c[0]}">${c[1]}${arrow(c[0])}</th>`).join('')}<th>周期位置</th><th class="num" data-k="core">核心股${arrow('core')}</th><th>一句话</th></tr>`;
    $('#tbody').innerHTML = rows.length ? rows.map(x => rowHTML(x.t, x.r)).join('') : '<tr><td class="empty" colspan="11">没有匹配的题材</td></tr>';
    $('#count').textContent = `${rows.length} 档`;
  }
  function renderChips() {
    const cs = D.clusters.slice().sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
    $('#chips').innerHTML = `<button class="chip${state.cluster === 'all' ? ' is-on' : ''}" data-c="all">全部题材<i>${D.topics.length}</i></button>` +
      cs.map(c => `<button class="chip${state.cluster === c.name ? ' is-on' : ''}" data-c="${esc(c.name)}">${esc(c.name)}<i>${c.count}</i></button>`).join('');
  }
  function renderIndices() {
    $('#indices').innerHTML = `<div class="sec-h"><h2>概念指数层</h2><span>${D.meta.indices} 指数 × ${D.meta.clusters} 簇，点标题展开</span></div><div class="idx-grid">` + D.indices.map(g =>
      `<details class="idx"><summary><b>${esc(g.cluster)}</b><span>${g.items.length} 指数</span></summary><div class="tw"><table><thead><tr><th>代码</th><th>指数</th><th>覆盖简介</th><th>收盘日%</th><th>近5日%</th><th>近20日%</th><th>年内%</th><th>距年内高%</th></tr></thead><tbody>${
        g.items.map(x => `<tr><td class="code">${esc(x.code)}</td><td>${esc(x.name)}</td><td class="intro">${esc(x.intro)}</td><td>${N(x.day)}</td><td>${N(x.d5)}</td><td>${N(x.d20)}</td><td>${N(x.ytd)}</td><td>${N(x.hi)}</td></tr>`).join('')}</tbody></table></div></details>`).join('') + '</div>';
  }
  function renderStars() {
    $('#stars').innerHTML = `<div class="sec-h"><h2>跨题材 ★ 名单</h2><span>${D.meta.stars} 只被 ≥2 篇深读档同时列为核心；★ 反映题材切面重叠，不是推荐</span></div><div class="star-grid">` + D.stars.map(s =>
      `<a class="star" href="#/s/${esc(s.code)}"><span class="code">${esc(s.code)}</span><b>${esc(s.name)}</b><i>${esc(s.star)}</i><small>${s.topics.map(t => T[t] ? `<span data-topic="${esc(t)}" data-hl="${esc(t)}">${esc(t)}</span>` : esc(t)).join('、')}</small></a>`).join('') + '</div>';
  }
  function renderHome() {
    $('#doc').hidden = true; $('#app').hidden = false; document.body.classList.remove('view-doc'); document.body.dataset.skin = state.skin; markSkin();
    renderMarket(); renderEvents(); DESIGN.hero($('#hero'), state); renderTable();
    if (DESIGN.after) DESIGN.after();
  }

  /* ---------- 阅读页 ---------- */
  let lastY = 0;
  const PH = `<div class="ph"><b>这份初稿只内嵌了 8 份样例档的全文</b><p>机器人、国产链-昇腾、国产链-光刻机、白酒、海外链-光通信、核电、AI 应用-智能体、端侧 这 8 份可以读到全文；其余 56 份在正式版逐份生成，版式相同。上方的读数与核心池是这一档的真实数据。</p></div>`;
  function renderDoc(slug) {
    const t = D.topics.find(x => x.slug === slug), box = $('#doc');
    if (!t) { location.hash = '#/'; return; }
    if (!$('#app').hidden) lastY = scrollY;
    $('#app').hidden = true; box.hidden = false; document.body.classList.add('view-doc');
    const r = at(t.name, LATEST), d = DOCS[slug] || {}, p = r.p || {};
    const sub = (String(d.title || '').match(/[（(](.+)[）)]\s*$/) || [])[1] || '';
    const kpi = (k, v) => `<div><small>${k}</small><b class="num ${sgn(num(v))}">${esc(v)}</b></div>`;
    box.innerHTML = `<div class="doc-bar"><a class="back" href="#/">全部题材</a><span class="doc-crumb">${esc(t.cluster)}${t.idx ? '｜' + esc(t.idx.name) + ' ' + esc(t.idx.code) : ''}</span><span class="doc-crumb" style="margin-left:auto">建档 ${esc(t.created || '—')}，行情 ${md(LATEST)} 收盘</span></div>
      <header class="doc-head"><h1>${esc(t.name)}</h1>${sub ? `<p class="doc-sub">${esc(sub)}</p>` : ''}
        <div class="doc-kpis">${kpi('收盘日%', r.day)}${kpi('近5日%', r.d5)}${kpi('近20日%', r.d20)}${kpi('年内%', r.ytd)}${kpi('距年内高%', r.hi)}${kpi('池等权·收盘日%', p.day)}${kpi('池等权·近20日%', p.d20)}</div>
        ${r.stage ? `<p class="doc-stage"><small>周期位置</small><b>${esc(r.stage.head)}</b>${r.stage.note ? `<span>${esc(r.stage.note)}</span>` : ''}${r.stage.date ? `<time>复审 ${esc(r.stage.date)}</time>` : ''}</p>` : ''}
        <p class="doc-liner"><small>一句话</small> ${esc(t.liner)}</p>
        ${d.description ? `<details class="doc-desc"><summary>档内摘要</summary><p>${esc(d.description)}</p></details>` : ''}
      </header>
      <div class="doc-body"><nav class="toc" aria-label="本页目录"><h3>目录</h3>${(d.toc || []).map(h => `<button class="l${h.level}" data-to="${h.id}">${esc(h.text)}</button>`).join('')}</nav>
        <div class="doc-main"><section class="doc-pool"><div class="sec-h"><h2>核心池 ${r.core == null ? '' : r.core + ' 只'}</h2><span>名单来自深读档；五列行情与总表同一次装配</span></div>${stocksHTML(t.name, false)}</section>
        <div class="doc-html">${d.html || PH}</div></div></div>`;
  }
  function renderStock(code) {
    const box = $('#doc');
    if (!$('#app').hidden) lastY = scrollY;
    $('#app').hidden = true; box.hidden = false; document.body.classList.add('view-doc');
    const rows = []; D.topics.forEach(t => (D.stocks[t.name] || []).forEach(s => { if (s.code === code) rows.push({ t, s }); }));
    box.innerHTML = `<div class="doc-bar"><a class="back" href="#/">全部题材</a><span class="doc-crumb">个股 · 被 ${rows.length} 个题材列为核心</span></div>
      <div class="spage"><h1>${esc(rows[0] ? rows[0].s.name : code)}<span class="code">${esc(code)}</span></h1>
      <div class="tw"><table><thead><tr><th>所在题材</th><th>细分/角色</th><th>收盘日%</th><th>近5日%</th><th>近20日%</th><th>年内%</th><th>距年内高%</th><th>量比5/20</th><th>★</th></tr></thead><tbody>${
        rows.map(({ t, s }) => `<tr><td style="white-space:nowrap"><a class="tlink" href="t/${encodeURIComponent(t.slug)}.html" style="font-weight:600">${esc(t.name)}</a><small class="mut">（${esc(t.cluster)}）</small></td><td style="min-width:16em">${esc(s.role)}</td><td>${N(s.day)}</td><td>${N(s.d5)}</td><td>${N(s.d20)}</td><td>${N(s.ytd)}</td><td>${N(s.hi)}</td><td class="num">${esc(s.vol)}</td><td>${esc(s.star)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  function route() {
    const h = location.hash || '#/';
    if (!h.startsWith('#/')) return;                       // 目录锚点等不走路由
    const m1 = h.match(/^#\/t\/(.+)$/), m2 = h.match(/^#\/s\/(\d+)$/);
    if (m1) { location.replace('t/' + encodeURIComponent(decodeURIComponent(m1[1])) + '.html'); return; }   // 详情页是独立文件
    else if (m2) { renderStock(m2[1]); scrollTo(0, 0); }
    else { const back = $('#app').hidden; renderHome(); if (back) scrollTo(0, lastY); }
  }

  /* ---------- 交互 ---------- */
  let tip = null;
  const canHover = matchMedia('(hover:hover)').matches;
  function showTip(el) {
    const r = at(el.dataset.topic, state.asOf); if (!r) return;
    tip = tip || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tip' }));
    tip.innerHTML = `<b>${esc(r.name)}</b><span class="mut">${esc(r.cluster)}${r.idx ? ' · ' + esc(r.idx.name) : ''}</span><div class="tip-k">${[['收盘日', r.day], ['近5日', r.d5], ['近20日', r.d20], ['年内', r.ytd], ['距年内高', r.hi]].map(x => `<span><small>${x[0]}</small>${N(x[1])}</span>`).join('')}</div>${r.stage ? `<div class="tip-st">周期位置：${esc(r.stage.head)}${r.stage.date ? ' 〔' + esc(r.stage.date) + '〕' : ''}</div>` : ''}<p>${esc(r.liner)}</p>`;
    tip.hidden = false; tip.style.left = '0px'; tip.style.top = '0px';
    const b = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let x = b.left + b.width / 2 - w / 2, y = b.bottom + 8;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    if (y + h > innerHeight - 8) y = b.top - h - 8;
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  function bind() {
    document.addEventListener('click', e => {
      const sk = e.target.closest('.tsw [data-skin]');
      if (sk) { setSkin(sk.dataset.skin); return; }
      const x = e.target.closest('[data-x]');
      if (x) { state.open = state.open === x.dataset.x ? null : x.dataset.x; renderTable(); return; }
      const to = e.target.closest('[data-to]');
      if (to) { const el = document.getElementById(to.dataset.to); if (el) el.scrollIntoView({ block: 'start' }); return; }
      const chip = e.target.closest('.chip');
      if (chip) { state.cluster = chip.dataset.c; state.open = null; renderChips(); DESIGN.hero($('#hero'), state); renderTable(); if (DESIGN.after) DESIGN.after(); return; }
      const sg = e.target.closest('[data-src]');
      if (sg) { state.src = sg.dataset.src; $$('.seg button').forEach(b => b.classList.toggle('is-on', b === sg)); renderTable(); return; }
      const th = e.target.closest('th[data-k]');
      if (th) { const k = th.dataset.k; if (state.sk === k) state.sd = -state.sd; else { state.sk = k; state.sd = -1; } renderTable(); }
    });
    document.addEventListener('input', e => {
      if (e.target.id !== 'q') return;
      state.q = e.target.value.trim(); DESIGN.hero($('#hero'), state); renderTable(); if (DESIGN.after) DESIGN.after();
    });
    const hl = (e, on) => {
      const el = e.target.closest('[data-hl]'); if (!el) return;
      $$('[data-hl]').forEach(x => x.classList.toggle('is-hl', on && x.dataset.hl === el.dataset.hl));
    };
    document.addEventListener('pointerover', e => {
      hl(e, true);
      const el = e.target.closest('#hero [data-topic],#callouts [data-topic]');
      if (canHover && el && !e.target.closest('.no-tip')) showTip(el); else if (tip) tip.hidden = true;
    });
    document.addEventListener('pointerout', e => { hl(e, false); if (tip) tip.hidden = true; });
    document.addEventListener('scroll', () => { if (tip) tip.hidden = true; }, { passive: true });
    window.addEventListener('hashchange', route);
  }
  function markSkin() { $$('[data-skin]').forEach(b => b.classList.toggle('is-on', b.dataset.skin === state.skin)); }
  function setSkin(s) {
    if (!'abc'.includes(s)) return;
    state.skin = s; try { localStorage.setItem('topic_skin', s); } catch (e) {}
    document.body.dataset.skin = s; markSkin();
    if (!$('#app').hidden) { DESIGN.hero($('#hero'), state); if (DESIGN.after) DESIGN.after(); }
  }
  function setDate(d) { if (d === state.asOf || !HIST[d] && d !== LATEST) return; state.asOf = d; state.open = null; renderHome(); }

  /* 页面在方向脚本就位后调用：先登记钩子，再画首屏 */
  window.CORE = { D, DOCS, T, HIST, LATEST, state, at, marketAt, groups, num, esc, N, md, days, addDays, evHTML, renderHome, setDate, setSkin };
  window.CORE.boot = function () { document.body.dataset.skin = state.skin; markSkin(); renderChips(); renderIndices(); renderStars(); bind(); route(); };
})();
