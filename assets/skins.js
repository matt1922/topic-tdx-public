/* 由 derive_skins.py 从 design-demos/_prep/dir-1/2/3.js 派生 */

/* ===== 皮肤 a：dir-1 ===== */
/* 方向一 · 瓷白版图：13 簇各占一行，格色深浅＝收盘日%；族前缀（国产链-/AI 应用-…）上提到行头；
   名字放不下的长行拆成两小行；窄簇的格子宽，带一句话；行尾空位放这一簇最强的几个指数 */
(function () {
  const C = window.CORE, { D, num, esc, days, N } = C;
  function prefix(names) {
    if (names.length < 2) return '';
    let p = names[0];
    names.forEach(n => { while (n.indexOf(p) !== 0) p = p.slice(0, -1); });
    const i = p.lastIndexOf('-');
    return i > 0 ? p.slice(0, i + 1) : '';
  }
  function tile(t, r, pre, st, wide) {
    const v = num(r.day), c = v === null || v === 0 ? 'na' : v > 0 ? 'up' : 'dn';
    const fresh = t.created && t.created <= st.asOf && days(t.created, st.asOf) <= 10;
    return `<a class="tile ${c}${wide ? ' wide' : ''}${r.missing ? ' is-missing' : ''}${fresh ? ' is-new' : ''}" style="--c:var(--${c === 'na' ? 'flat' : c});--cb:var(--${c === 'na' ? 'flat-b' : c + '-b'});--t:${Math.min(1, Math.abs(v || 0) / 2).toFixed(3)}" href="t/${encodeURIComponent(t.slug)}.html" data-topic="${esc(t.name)}" data-hl="${esc(t.name)}"><span class="tw-a"><span class="tn">${esc(wide || !pre ? r.name : r.name.slice(pre.length))}</span><b class="tv">${esc(r.day)}</b></span>${wide ? `<small class="tl">${esc(t.liner)}</small>` : ''}${r.stage ? '<i class="st"></i>' : ''}</a>`;
  }
  window.SKINS = Object.assign(window.SKINS || {}, { a: {
    evLimit: 5,
    hero(mount, st) {
      const order = C.groups(st).map(g => ({ g, pre: prefix(g.list.map(x => x.t.name)), avg: g.list.reduce((a, x) => a + (num(x.r.day) || 0), 0) / g.list.length }))
        .sort((a, b) => b.avg - a.avg);
      mount.innerHTML = order.length ? `<div class="board">${order.map(({ g, pre, avg }) => {
        g.list.sort((x, y) => (num(y.r.day) ?? -99) - (num(x.r.day) ?? -99));
        const k = g.list.length, wide = k <= 4;                                    // 窄簇格子宽，放得下名字和一句话
        const longest = Math.max(...g.list.map(x => x.r.name.length - (pre ? pre.length : 0)));
        const cols = !wide && longest > 6 && k > 6 ? Math.ceil(k / 2) : k;         // 长名的稠密行拆成两小行
        const idx = (D.indices.find(x => x.cluster === g.c) || { items: [] }).items.slice().sort((x, y) => (num(y.day) ?? -99) - (num(x.day) ?? -99));
        const room = wide && 440 * k < 1100;                                       // 行尾还有空位
        return `<div class="band-l"><b>${esc(g.c)}</b><i><span class="${avg > 0 ? 'up' : avg < 0 ? 'dn' : 'mut'}">${avg >= 0 ? '+' : ''}${avg.toFixed(2)}</span>（${k} 档）</i></div>
          <div class="band-r"><div class="band-t${cols !== k ? ' two' : ''}" style="--k:${cols}">${g.list.map(({ t, r }) => tile(t, r, pre, st, wide)).join('')}</div>${
          room ? `<div class="band-x"><small>簇内指数 ${idx.length} 个，按收盘日%排</small><div>${idx.slice(0, k === 1 ? 7 : 3).map(x => `<span>${esc(x.name)} ${N(x.day)}</span>`).join('')}</div></div>` : ''}</div>`;
      }).join('')}</div>
      <p class="legend"><span><i style="background:color-mix(in oklch,var(--up-b) 37%,#fff)"></i>格色深浅＝收盘日%的幅度（±2% 满色），红涨绿跌</span><span><i class="r"></i>右上圆点＝有周期判断的档，悬停看读数</span><span>行按簇内平均涨幅自上而下排</span></p>` : '<p class="empty">没有匹配的题材</p>';
    }
  }});
})();

/* ===== 皮肤 b：dir-2 ===== */
/* 方向二 · 题材罗盘：扇区＝簇（角度按档数分），半径＝距年内高（圆心是年内高水面，外缘最深），点色＝收盘日%，点径＝核心股数；
   有周期判断的档用引线牵到外圈编号，右栏同号注记 */
(function () {
  const C = window.CORE, { num, esc, md, days } = C;
  const P = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const col = r => { const v = num(r.day); return v === null || v === 0 ? 'var(--flat)' : v > 0 ? 'var(--up)' : 'var(--dn)'; };
  const cmp = (a, b) => (b.r.stage.date || '').localeCompare(a.r.stage.date || '') || a.t.name.localeCompare(b.t.name, 'zh');
  const judged = () => C.groups(C.state).reduce((a, g) => a.concat(g.list), []).filter(o => o.r.stage).sort(cmp);

  function hero(mount, st) {
    const W = 980, cx = 490, cy = 440, r0 = 104, R = 330, DMAX = 55, pad = 1.7, TAU = Math.PI * 2;
    const pinA = [];
    const gs = C.groups(st), total = gs.reduce((a, g) => a + g.list.length + pad, 0);
    let a = -Math.PI / 2; const dots = [], arcs = [];
    gs.forEach(g => {
      const sw = (g.list.length + pad) / total * TAU, gap = pad / 2 / total * TAU, a0 = a + gap, a1 = a + sw - gap; a += sw;
      const step = (a1 - a0) / g.list.length;
      g.list.slice().sort((x, y) => (num(y.r.day) ?? -99) - (num(x.r.day) ?? -99)).forEach((o, i) => {
        const ang = a0 + step * (i + .5), h = num(o.r.hi);
        dots.push(Object.assign({ c: g.c, ang, rr: h === null ? r0 * .74 : r0 + Math.min(1, Math.abs(h) / DMAX) * (R - r0), hollow: h === null }, o));
      });
      arcs.push({ a0, a1, mid: (a0 + a1) / 2, c: g.c, k: g.list.length });
    });
    const jl = dots.filter(o => o.r.stage).sort(cmp), numOf = {}; jl.forEach((o, i) => { numOf[o.t.name] = i + 1; });
    if (!gs.length) { mount.innerHTML = '<p class="empty">没有匹配的题材</p>'; return; }
    let s = `<svg class="compass" viewBox="0 0 ${W} ${cy * 2}" role="img" aria-label="题材罗盘：扇区是簇，离圆心越远距年内高越深">`
      + `<defs><radialGradient id="depth" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${cx}"><stop offset="${(r0 / cx * 100).toFixed(1)}%" stop-color="#26424E"/><stop offset="${(R / cx * 100).toFixed(1)}%" stop-color="#0C1B22"/></radialGradient></defs>`
      + `<circle class="cp-face" cx="${cx}" cy="${cy}" r="${R + 4}" fill="url(#depth)"/>`;
    [10, 20, 30, 40, 50].forEach(d => {
      const r = r0 + d / DMAX * (R - r0), [x, y] = P(cx, cy, r, -Math.PI / 2);
      s += `<circle class="cp-ring" cx="${cx}" cy="${cy}" r="${r}"/><text class="cp-rl" x="${x - 5}" y="${y + 4}" text-anchor="end">−${d}%</text>`;
    });
    const labels = [];
    arcs.forEach(g => {
      [g.a0, g.a1].forEach(ang => { const [x1, y1] = P(cx, cy, r0 - 12, ang), [x2, y2] = P(cx, cy, R + 4, ang); s += `<line class="cp-sep" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`; });
      let la = g.mid;                                                           // 簇名让开同方向的编号引线
      pinA.forEach(pa => { if (Math.abs(pa - la) < .42) la += Math.abs(pa - g.a0) > Math.abs(g.a1 - pa) ? -.4 : .4; });
      const co = Math.cos(la), [lx, ly] = P(cx, cy, R + 22, la);
      labels.push(`<text class="cp-cl" x="${lx.toFixed(1)}" y="${(ly + 5).toFixed(1)}" text-anchor="${Math.abs(co) < .3 ? 'middle' : co > 0 ? 'start' : 'end'}">${esc(g.c)} <tspan>${g.k}</tspan></text>`);
    });
    jl.forEach(o => {
      const [x1, y1] = P(cx, cy, o.rr + 11, o.ang), [x2, y2] = P(cx, cy, R + 50, o.ang);
      pinA.push(o.ang);
      s += `<line class="cp-lead" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`
        + `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="9" style="fill:${col(o.r)}"/><text class="cp-num" x="${x2.toFixed(1)}" y="${(y2 + 4).toFixed(1)}" text-anchor="middle">${numOf[o.t.name]}</text>`;
    });
    s += labels.join('');
    dots.forEach(o => {
      const [x, y] = P(cx, cy, o.rr, o.ang), r = o.hollow ? 4 : 5.5 + ((o.r.core ?? 10) - 3) * .42;
      s += `<a href="t/${encodeURIComponent(o.t.slug)}.html"><circle class="cp-dot" data-topic="${esc(o.t.name)}" data-hl="${esc(o.t.name)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" style="fill:${col(o.r)}"${o.hollow ? ' fill-opacity=".3" stroke="var(--flat)" stroke-width="1.5"' : ''}/></a>`;
    });
    const m = C.marketAt(st.asOf), parts = String(m.head || m.pos || '—').split('·');
    s += `<circle cx="${cx}" cy="${cy}" r="${r0 - 12}" fill="var(--surface)"/><text class="cp-ctr-s" x="${cx}" y="${cy - 32}" text-anchor="middle">市况 ${md(st.asOf)} 收盘</text>`
      + parts.map((p, i) => `<text class="cp-ctr" x="${cx}" y="${cy - 6 + i * 27}" text-anchor="middle">${esc(p)}</text>`).join('')
      + `<text class="cp-ctr-s" x="${cx}" y="${cy + parts.length * 27 + 2}" text-anchor="middle">${gs.length} 簇 · ${dots.length} 档</text></svg>`;
    mount.innerHTML = s + `<p class="legend"><span><i style="background:var(--up)"></i>收涨</span><span><i style="background:var(--dn)"></i>收跌</span><span>离圆心越远＝距年内高越深</span><span>点越大＝核心股越多</span><span>带编号＝有周期判断</span></p>`;
  }

  function after() {
    const st = C.state, box = document.getElementById('callouts'), list = judged();
    if (!box) return;
    box.innerHTML = `<div class="sec-h"><h2>周期判断</h2><span>${list.length} 档有判断；数据天天刷，判断停在复审那天</span></div>` + list.map((o, i) => {
      const d = o.r.stage.date, age = d ? days(st.asOf.slice(0, 4) + '-' + d, st.asOf) : null;
      return `<a class="co" href="#/t/${esc(o.t.slug)}" data-topic="${esc(o.t.name)}" data-hl="${esc(o.t.name)}"><i style="background:${col(o.r)}">${i + 1}</i><span><b>${esc(o.t.name)}</b><small>${esc(o.r.stage.head)}</small></span><time>${d ? `${esc(d)}<br>${age} 天前` : ''}</time></a>`;
    }).join('');
  }
  window.SKINS = Object.assign(window.SKINS || {}, { b: { evLimit: 4, hero, after }});
})();

/* ===== 皮肤 c：dir-3 ===== */
/* 方向三 · 题材台账：顶部时间滑轨（一格一个数据日，格下数字＝那天的事件数），拖动即全页回到那天；
   正文每簇一块，左边竖排题签写簇名，每档一行：名称 · 从中线伸出的涨跌条 · 收盘日% */
(function () {
  const C = window.CORE, { D, num, esc, md, days } = C;
  const dates = D.history.map(h => h.date).filter(d => d !== C.LATEST).concat([C.LATEST]);
  const railBox = () => document.getElementById('rail');

  function hero(mount, st) {
    const gs = C.groups(st);
    mount.innerHTML = gs.length ? `<p class="lgd">每档一行：上方细条＝近20日%（±8% 满格），下方粗条＝收盘日%（±3% 满格）；中线是零</p><div class="ledger">${gs.map(g => `<div class="grp"><div class="grp-slip" title="${esc(g.c)}">${esc(g.c)}<i>${g.list.length}</i></div><div class="grp-t">${
      g.list.map(({ t, r }) => {
        const v = num(r.day), c = v === null ? 'flat' : v > 0 ? 'up' : v < 0 ? 'dn' : 'flat', v20 = num(r.d20);
        const fresh = t.created && t.created <= st.asOf && days(t.created, st.asOf) <= 10;
        return `<a class="lt${r.missing ? ' is-missing' : ''}${fresh ? ' is-new' : ''}" style="--c:var(--${c})" href="t/${encodeURIComponent(t.slug)}.html" data-topic="${esc(t.name)}" data-hl="${esc(t.name)}"><span class="ln">${esc(t.name)}</span><span class="bar"><i class="b20 ${v20 === null ? 'flat' : v20 > 0 ? 'up' : v < 0 ? 'dn' : 'flat'}" style="width:${(v20 === null ? 0 : Math.min(44, Math.abs(v20) / 8 * 44)).toFixed(1)}px"></i><i class="${c}" style="width:${(v === null ? 0 : Math.min(44, Math.abs(v) / 3 * 44)).toFixed(1)}px"></i></span><b class="lv">${esc(r.day)}</b></a>`;
      }).join('')}</div></div>`).join('')}</div>` : '<p class="empty">没有匹配的题材</p>';
  }

  function rail() {
    const st = C.state, box = railBox(); if (!box) return;
    const n = dates.length, cnt = {};
    D.events.forEach(e => { if (e.seen <= st.asOf) cnt[e.date] = (cnt[e.date] || 0) + 1; });
    const wk = ['日', '一', '二', '三', '四', '五', '六'][new Date(st.asOf + 'T00:00:00').getDay()];
    box.innerHTML = `<div class="rl-cur"><b>${md(st.asOf)}</b><span>周${wk}（${st.asOf === C.LATEST ? '最新' : '回看'}）</span></div>
      <div class="track" id="track" role="slider" aria-label="数据日" aria-valuemin="0" aria-valuemax="${n - 1}" aria-valuenow="${dates.indexOf(st.asOf)}" aria-valuetext="${st.asOf}" tabindex="0">${
        dates.map((d, i) => `<button class="tk${d === st.asOf ? ' is-on' : ''}" style="left:${(i / (n - 1) * 100).toFixed(2)}%" data-d="${d}" aria-label="${d}"><small>${md(d)}</small><i></i>${cnt[d] ? `<span class="mk">${cnt[d]}</span>` : ''}</button>`).join('')}</div>
      <div class="rl-ends"><b>${n} 个数据日</b>${md(dates[0])} — ${md(dates[n - 1])}<br>拖动或按左右键回看</div>`;
    const track = document.getElementById('track'), i0 = dates.indexOf(st.asOf);
    const pick = ev => { const b = track.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)); C.setDate(dates[Math.round(f * (n - 1))]); };
    let drag = false;
    track.onpointerdown = ev => { drag = true; track.setPointerCapture(ev.pointerId); pick(ev); };
    track.onpointermove = ev => { if (drag) pick(ev); };
    track.onpointerup = track.onpointercancel = () => { drag = false; };
    track.onkeydown = ev => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault(); C.setDate(dates[Math.max(0, Math.min(n - 1, i0 + (ev.key === 'ArrowRight' ? 1 : -1)))]);
    };
  }

  /* 左栏台账：按日期分组；默认显示近 21 天，不足 10 条就补到 10 条 */
  function eventsHTML(evs, st) {
    let win = evs.filter(e => e.date >= C.addDays(st.asOf, -21));
    if (win.length < 10) win = evs.slice(0, 10);
    let out = '', last = '';
    win.forEach(e => {
      if (e.date !== last) { out += `<li class="ev-day">${md(e.date)}${e.date === st.asOf ? '<em>当日</em>' : ''}</li>`; last = e.date; }
      out += C.evHTML(e);
    });
    return out;
  }
  window.SKINS = Object.assign(window.SKINS || {}, { c: { hero, after: rail, eventsHTML }});
})();

/* 三版并存：页面只认 window.DESIGN 这一个入口，这里按当前皮肤分派 */
(function () {
  const C = window.CORE, S = window.SKINS;
  const cur = () => S[C.state.skin] || S.a;
  window.DESIGN.eventsHTML = (evs, st) => {
    const k = cur();
    return k.eventsHTML ? k.eventsHTML(evs, st) : evs.slice(0, k.evLimit || 10).map(C.evHTML).join('');
  };
  window.DESIGN.hero = (mount, st) => cur().hero(mount, st);
  window.DESIGN.after = () => { if (cur().after) cur().after(); };
})();
