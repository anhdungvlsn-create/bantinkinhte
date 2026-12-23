// Trang Thị trường: bảng giá trực tiếp, biểu đồ lịch sử, thống kê năm nay, VN30, vàng trong nước, lãi suất, công cụ tính.
(() => {
  const { $, mk, empty, css, store, fmtNum, fmtVnd, fmtPct, fmtTr, fmtDay, fmtHM, toast, updown, arrow, chips, A, S, DAY, today, dayDate, yearOf, monthOf, yearStart, series, seriesVnd, idxAt, priceAt, lastPrice, retFrom, PAL } = BT;
  const LUONG_OZ = 37.5 / 31.1034768;

  // ---------- lãi suất ----------
  const TERMS = [1, 3, 6, 12, 24];
  function rateStats(term = 12) {
    const L = (S.live && S.live.laisuat || []).map((b) => ({ ...b, v: b.ky[term] })).filter((b) => typeof b.v === 'number');
    if (!L.length) return null;
    const best = L.reduce((a, b) => (b.v > a.v ? b : a));
    const big4 = L.filter((b) => ['AGB', 'VCB', 'BID', 'CTG'].includes(String(b.ma).toUpperCase()));
    return { best, median: d3.median(L, (b) => b.v), mean: d3.mean(L, (b) => b.v), big4: big4.length ? d3.mean(big4, (b) => b.v) : null, n: L.length };
  }
  BT.rateStats = rateStats;
  BT.savingsRate = () => { const r = rateStats(12); return r ? r.median / 100 : 0.055; };

  // ---------- bảng giá ----------
  const BOARD = [['Việt Nam', ['vnindex', 'vn30', 'sjc', 'nhan', 'vcb']], ['Chứng khoán thế giới', ['spx', 'ndx', 'dji', 'nvda', 'n225', 'hsi']], ['Vàng, bạc, dầu', ['xau', 'xag', 'wti']], ['Tiền số', ['btc', 'eth']], ['Tiền tệ, lãi suất', ['usdvnd', 'dxy', 'us10y', 'tlt']]];
  const prevPrice = {};
  function renderBoard() {
    const el = $('board'); const y0 = yearStart(yearOf(today()));
    const rows = BOARD.map(([title, keys]) => {
      const g = mk('div', 'card board-g'); g.appendChild(mk('div', 'board-title', title));
      const head = mk('div', 'brow bhead'); ['Tài sản', 'Giá', 'Hôm nay', 'Năm nay', '1 năm', '3 tháng'].forEach((t, i) => head.appendChild(mk('span', i ? 'num c' + i : '', t))); g.appendChild(head);
      keys.forEach((k) => {
        const l = S.L[k]; const s = series(k); const price = lastPrice(k);
        if (price === null) return;
        const r = mk('div', 'brow click'); r.tabIndex = 0;
        const nm = mk('span', 'bname'); nm.append(mk('i', 'badge', A[k].s), mk('span', '', A[k].n));
        const pr = mk('span', 'num bprice');
        if (l && typeof l.buy === 'number') { pr.append(mk('b', '', fmtNum(l.sell)), mk('small', '', 'mua ' + fmtNum(l.buy))); } else pr.append(mk('b', '', fmtNum(price)), mk('small', '', (l && l.unit) || ''));
        const old = prevPrice[k]; prevPrice[k] = price;
        if (old !== undefined && old !== price) { pr.classList.add(price > old ? 'flash-up' : 'flash-down'); }
        const c1 = l ? l.chg : null;
        const cell = (v, cls) => { const sp = mk('span', 'num ' + cls + ' ' + updown(v), typeof v === 'number' ? fmtPct(v) : '—'); return sp; };
        const ytd = s ? retFrom(s, y0 - 1) : null; const y1 = s ? retFrom(s, today() - 365) : null;
        const sp = mk('span', 'c5'); if (s) sp.appendChild(spark(s, today() - 91));
        const chg = mk('span', 'num c2'); chg.appendChild(mk('span', 'pchip ' + updown(c1), typeof c1 === 'number' ? arrow(c1) + ' ' + fmtPct(c1).replace(/^[+-]/, '') : '—'));
        r.append(nm, pr, chg, cell(ytd, 'c3'), cell(y1, 'c4'), sp);
        { const go = () => BT.openAsset(k); r.onclick = go; r.onkeydown = (e) => { if (e.key === 'Enter') go(); }; }
        g.appendChild(r);
      });
      return g;
    });
    el.replaceChildren(...rows);
  }
  function spark(s, from) {
    const i0 = Math.max(0, idxAt(s.d, from)); const d = s.d.slice(i0), c = s.c.slice(i0); if (c.length < 2) return mk('span');
    const w = 110, h = 30; const up = c[c.length - 1] >= c[0]; const col = css(up ? '--up' : '--down');
    const x = d3.scaleLinear().domain([d[0], d[d.length - 1]]).range([1, w - 1]); const y = d3.scaleLinear().domain(d3.extent(c)).range([h - 2, 2]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', w).attr('height', h).attr('aria-hidden', 'true');
    const pts = d.map((v, i) => [x(v), y(c[i])]);
    svg.append('path').attr('d', d3.area().y0(h).x((p) => p[0]).y1((p) => p[1])(pts)).attr('fill', col).attr('opacity', 0.12);
    svg.append('path').attr('d', d3.line()(pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.5);
    return svg.node();
  }
  BT.spark = spark;

  // ---------- biểu đồ ----------
  const ch = { mode: 'gia', range: 'ytd', sel: ['vnindex'] };
  BT.chart = ch;
  const chartKeys = () => Object.keys(A).filter((k) => S.hist[k]);
  function renderChart() {
    const keys = chartKeys(); const host = $('ch-main');
    if (!keys.length) { $('ch-assets').replaceChildren(); $('ch-stats').replaceChildren(); return empty(host, 'Đang tải lịch sử giá…'); }
    ch.sel = ch.sel.filter((k) => keys.includes(k)); if (!ch.sel.length) ch.sel = [keys.includes('vnindex') ? 'vnindex' : keys[0]];
    if (ch.mode === 'gia') ch.sel = ch.sel.slice(0, 1);
    document.querySelectorAll('#ch-mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === ch.mode));
    document.querySelectorAll('#ch-range button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(ch.range)));
    $('ch-assets').replaceChildren(...keys.map((k) => {
      const b = mk('button', 'chip' + (ch.sel.includes(k) ? ' on' : '')); b.type = 'button';
      if (ch.mode === 'ss' && ch.sel.includes(k)) { const sw = mk('i', 'sw'); sw.style.background = css(PAL[ch.sel.indexOf(k) % PAL.length]); b.appendChild(sw); }
      b.appendChild(document.createTextNode(A[k].n));
      b.onclick = () => {
        if (ch.mode === 'gia') ch.sel = [k];
        else if (ch.sel.includes(k)) { if (ch.sel.length > 1) ch.sel = ch.sel.filter((x) => x !== k); }
        else if (ch.sel.length < 6) ch.sel = [...ch.sel, k]; else toast('So sánh tối đa 6 tài sản.');
        renderChart();
      };
      return b;
    }));
    const from = ch.range === 'ytd' ? yearStart(yearOf(today())) - 1 : today() - (+ch.range);
    const ser = ch.sel.map((k, i) => {
      const s = series(k); let i0 = idxAt(s.d, from); if (i0 < 0) i0 = 0;
      const base = s.c[i0];
      const pts = s.d.slice(i0).map((d, j) => ({ x: dayDate(d), y: s.c[i0 + j], v: ch.mode === 'ss' ? s.c[i0 + j] / base - 1 : s.c[i0 + j] }));
      return { k, n: A[k].n, c: css(ch.mode === 'ss' ? PAL[i % PAL.length] : '--c1'), pts };
    }).filter((s) => s.pts.length > 1);
    if (!ser.length) { $('ch-stats').replaceChildren(); return empty(host, 'Chưa đủ dữ liệu.'); }

    const stat = (label, val, cls) => { const d = mk('div', 'stat'); d.append(mk('span', '', label), mk('b', cls || '', val)); return d; };
    if (ch.mode === 'gia') {
      const s = ser[0]; const ys = s.pts.map((p) => p.y); const chg = ys[ys.length - 1] / ys[0] - 1;
      let peak = -Infinity, mdd = 0; ys.forEach((v) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
      $('ch-stats').replaceChildren(stat('Mới nhất', fmtNum(ys[ys.length - 1])), stat('Thay đổi trong kỳ', fmtPct(chg), updown(chg)), stat('Cao nhất', fmtNum(d3.max(ys))), stat('Thấp nhất', fmtNum(d3.min(ys))), stat('Sụt giảm lớn nhất', fmtPct(mdd), 'down'));
    } else {
      $('ch-stats').replaceChildren(...ser.map((s) => { const v = s.pts[s.pts.length - 1].v; const d = stat(s.n, fmtPct(v), updown(v)); d.style.borderLeft = '4px solid ' + s.c; return d; }));
    }
    lineChart(host, ser, { pct: ch.mode === 'ss', area: ch.mode === 'gia', fmt: (v) => fmtNum(v) });
  }
  // vẽ biểu đồ đường có tooltip; dùng chung cho trang Chiến lược
  function lineChart(host, ser, o) {
    host.replaceChildren();
    const w = host.clientWidth || 700, h = o.h || (w < 500 ? 250 : 330), m = { t: 14, r: 14, b: 28, l: o.pct ? 50 : 62 };
    const allP = ser.flatMap((s) => s.pts);
    const x = d3.scaleTime().domain(d3.extent(allP, (p) => p.x)).range([m.l, w - m.r]);
    const ye = d3.extent(allP, (p) => p.v); if (o.pct) { ye[0] = Math.min(0, ye[0]); ye[1] = Math.max(0, ye[1]); }
    const pad = (ye[1] - ye[0]) * 0.08 || Math.abs(ye[0]) * 0.01 || 0.01;
    const y = d3.scaleLinear().domain([ye[0] - pad, ye[1] + pad]).nice().range([h - m.b, m.t]);
    const yf = o.pct ? d3.format('+.0%') : (v) => (o.yfmt ? o.yfmt(v) : d3.format('~s')(v).replace('k', 'N').replace('G', 'T'));
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Biểu đồ ' + ser.map((s) => s.n).join(', '));
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    const span = (x.domain()[1] - x.domain()[0]) / DAY;
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(w / 100))).tickFormat(d3.timeFormat(span > 400 ? '%m/%Y' : '%d/%m')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yf).tickSize(0)).call((g) => g.select('.domain').remove());
    if (o.pct) svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', css('--axis'));
    if (o.area) {
      const id = 'g' + Math.random().toString(36).slice(2);
      const gr = svg.append('defs').append('linearGradient').attr('id', id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      gr.append('stop').attr('offset', 0).attr('stop-color', ser[0].c).attr('stop-opacity', 0.3); gr.append('stop').attr('offset', 1).attr('stop-color', ser[0].c).attr('stop-opacity', 0);
      svg.append('path').datum(ser[0].pts).attr('fill', `url(#${id})`).attr('d', d3.area().x((p) => x(p.x)).y0(h - m.b).y1((p) => y(p.v)));
    }
    ser.forEach((s) => svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke', s.c).attr('stroke-width', s.w || 2).attr('stroke-dasharray', s.dash || null).attr('stroke-linejoin', 'round').attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p.v))));
    // chấm đánh dấu (ví dụ ngày có tín hiệu mua): o.marks = [{ x, v, c }]
    if (o.marks && o.marks.length) svg.append('g').selectAll('circle').data(o.marks).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.v)).attr('r', 4).attr('fill', (p) => p.c).attr('stroke', css('--panel')).attr('stroke-width', 1.5);
    const vline = svg.append('line').attr('y1', m.t).attr('y2', h - m.b).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').style('display', 'none');
    const dots = svg.append('g').selectAll('circle').data(ser).join('circle').attr('r', 4.5).attr('fill', (s) => s.c).attr('stroke', css('--panel')).attr('stroke-width', 2).style('display', 'none');
    const tip = mk('div', 'tip'); tip.hidden = true; host.appendChild(tip);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [mx] = d3.pointer(ev); const t0 = x.invert(mx);
        const near = ser.map((s) => s.pts[d3.leastIndex(s.pts, (p) => Math.abs(p.x - t0))]);
        const ref = near[0];
        vline.attr('x1', x(ref.x)).attr('x2', x(ref.x)).style('display', null);
        dots.attr('cx', (s, i) => x(near[i].x)).attr('cy', (s, i) => y(near[i].v)).style('display', null);
        const p = BT.vnParts(ref.x);
        tip.replaceChildren(mk('b', '', `${p.day}/${p.month}/${p.year}`), ...ser.map((s, i) => {
          const r = mk('div'); const dot = mk('i'); dot.style.background = s.c;
          r.append(dot, document.createTextNode((ser.length > 1 ? s.n + ': ' : '') + (o.tipFmt ? o.tipFmt(near[i], s) : o.pct ? fmtPct(near[i].v) + ' (' + fmtNum(near[i].y) + ')' : fmtNum(near[i].y)))); return r;
        }));
        tip.hidden = false; const tw = tip.offsetWidth;
        tip.style.left = (x(ref.x) + 14 + tw > w ? x(ref.x) - tw - 14 : x(ref.x) + 14) + 'px'; tip.style.top = (m.t + 4) + 'px';
      })
      .on('pointerleave', () => { tip.hidden = true; vline.style('display', 'none'); dots.style('display', 'none'); });
  }
  BT.lineChart = lineChart;
  const seg = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v); renderChart(); } });
  seg('ch-mode', (v) => { ch.mode = v; if (v === 'ss' && ch.sel.length < 2) ch.sel = [...new Set([...ch.sel, 'vnindex', 'xau', 'spx', 'btc'])].slice(0, 4); });
  seg('ch-range', (v) => { ch.range = v === 'ytd' ? 'ytd' : +v; });

  // ---------- năm nay ----------
  function ytdStats(k, vnd) {
    const s = vnd ? seriesVnd(k) : series(k); if (!s) return null;
    const y0 = yearStart(yearOf(today())); let i0 = idxAt(s.d, y0 - 1); if (i0 < 0) return null;
    const c = s.c.slice(i0), d = s.d.slice(i0); if (c.length < 5) return null;
    const ret = c[c.length - 1] / c[0] - 1;
    let peak = c[0], mdd = 0; c.forEach((v) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
    const lr = []; for (let i = 1; i < c.length; i++) lr.push(Math.log(c[i] / c[i - 1]));
    const per = k === 'btc' || k === 'eth' ? 365 : 252;
    const vol = d3.deviation(lr) * Math.sqrt(per);
    const months = []; let prev = c[0];
    for (let m = 0; m <= monthOf(today()); m++) {
      const end = Math.floor(Date.UTC(yearOf(today()), m + 1, 1) / DAY) - 1; const j = idxAt(d, end);
      if (j < 0) { months.push(null); continue; }
      months.push(c[j] / prev - 1); prev = c[j];
    }
    const valid = months.filter((v) => typeof v === 'number');
    return { k, ret, mdd, vol, months, best: d3.max(valid), worst: d3.min(valid), fromHigh: c[c.length - 1] / d3.max(c) - 1 };
  }
  BT.ytdStats = ytdStats;
  function renderYtd() {
    const vnd = $('ytd-vnd').checked; const yr = yearOf(today());
    $('ytd-title').textContent = 'Năm ' + yr + ' đến hôm nay';
    const keys = Object.keys(A).filter((k) => A[k].inv && S.hist[k] && (!vnd || k !== 'usdvnd') && (!vnd || A[k].usd || ['vnindex', 'vn30'].includes(k)));
    const rows = keys.map((k) => ytdStats(k, vnd)).filter(Boolean);
    const r12 = BT.savingsRate(); const days = today() - yearStart(yr) + 1;
    const sav = { k: 'sav', ret: r12 * days / 365, mdd: 0, vol: 0, months: [], best: null, worst: null, fromHigh: 0 };
    const all = [...rows, sav].sort((a, b) => b.ret - a.ret);
    const nm = (k) => (k === 'sav' ? 'Gửi tiết kiệm 12 tháng' : A[k].n);
    $('ytd-note').textContent = vnd ? 'Chỉ gồm tài sản quy được ra VND. Lãi tiết kiệm theo mức trung vị ' + d3.format('.2f')(r12 * 100).replace('.', ',') + '%/năm.' : 'Tính theo đơn vị gốc của từng tài sản.';
    if (!rows.length) { empty($('ytd-bars'), 'Đang tải lịch sử giá…'); $('ytd-body').replaceChildren(); $('heat').replaceChildren(); return; }
    const mx = d3.max(all, (r) => Math.abs(r.ret)) || 0.01;
    $('ytd-bars').replaceChildren(...all.map((r) => {
      const row = mk('div', 'yb' + (r.k === 'sav' ? ' sav' : ''));
      const bar = mk('div', 'yb-track'); const fill = mk('i', updown(r.ret)); fill.style.width = (Math.abs(r.ret) / mx * 50) + '%'; fill.style[r.ret >= 0 ? 'left' : 'right'] = '50%'; bar.appendChild(fill);
      row.append(mk('span', 'yb-name', nm(r.k)), bar, mk('b', 'num ' + updown(r.ret), fmtPct(r.ret, 1)));
      return row;
    }));
    const pc = (v, cls) => mk('td', 'num ' + (cls || updown(v)), typeof v === 'number' ? fmtPct(v, 1) : '—');
    $('ytd-body').replaceChildren(...all.map((r) => {
      const tr = mk('tr', r.k === 'sav' ? 'sav' : ''); tr.append(mk('td', 'ma', nm(r.k)), pc(r.ret), pc(r.mdd, 'down'), mk('td', 'num', r.k === 'sav' ? '0%' : d3.format('.0%')(r.vol)), pc(r.best), pc(r.worst), pc(r.fromHigh, r.fromHigh < -0.001 ? 'down' : '')); return tr;
    }));
    // bản đồ nhiệt theo tháng
    const nM = monthOf(today()) + 1; const heat = $('heat'); heat.style.setProperty('--m', nM);
    const head = [mk('span', 'hh', ''), ...d3.range(nM).map((m) => mk('span', 'hh', 'T' + (m + 1)))];
    const cells = rows.sort((a, b) => b.ret - a.ret).flatMap((r) => [mk('span', 'hn', nm(r.k)), ...d3.range(nM).map((m) => {
      const v = r.months[m]; const c = mk('span', 'hc', typeof v === 'number' ? d3.format('+.1%')(v).replace('.', ',') : '');
      if (typeof v === 'number') { const a = Math.min(1, Math.abs(v) / 0.12); c.style.background = `color-mix(in srgb, var(${v >= 0 ? '--up' : '--down'}) ${Math.round(12 + a * 70)}%, transparent)`; }
      return c;
    })]);
    heat.replaceChildren(...head, ...cells);
  }
  $('ytd-vnd').addEventListener('change', renderYtd);

  // ---------- Việt Nam: độ rộng, khối ngoại ----------
  function renderVn() {
    const el = $('vn-breadth'); const v = S.L.vnindex;
    if (!v) return empty(el, 'Chưa có dữ liệu sàn HOSE.');
    const b = v.breadth || {}; const tot = (b.up || 0) + (b.down || 0) + (b.flat || 0) || 1;
    const top = mk('div', 'vn-top'); top.append(mk('b', 'vn-idx', fmtNum(v.price)), mk('span', 'pchip ' + updown(v.chg), arrow(v.chg) + ' ' + fmtPct(v.chg).replace(/^[+-]/, '')), mk('span', 'muted', 'lúc ' + fmtHM(new Date(v.t))));
    const bar = mk('div', 'breadth'); [['up', b.up], ['flat', b.flat], ['down', b.down]].forEach(([c, n]) => { const i = mk('i', c); i.style.flex = String(n || 0); i.title = n + ' mã'; bar.appendChild(i); });
    const lg = mk('div', 'breadth-lg'); lg.append(mk('span', 'up', '▲ ' + (b.up || 0) + ' tăng' + (b.ceil ? ' (' + b.ceil + ' trần)' : '')), mk('span', 'muted', '■ ' + (b.flat || 0) + ' đứng'), mk('span', 'down', '▼ ' + (b.down || 0) + ' giảm' + (b.floor ? ' (' + b.floor + ' sàn)' : '')));
    const st = S.live.stocks || [];
    const net = st.map((s) => ({ ma: s.ma, v: ((s.nn_mua || 0) - (s.nn_ban || 0)) / 1e9 })).sort((a, b2) => b2.v - a.v);
    const sum = d3.sum(net, (x) => x.v);
    const kv = mk('div', 'kv2');
    const add = (k, val, cls) => kv.append(mk('span', 'muted', k), mk('b', cls || '', val));
    add('Giá trị khớp lệnh', v.value ? d3.format(',.0f')(v.value / 1e9) + ' tỷ đồng' : '—');
    add('Khối ngoại ròng (rổ VN30)', (sum >= 0 ? 'Mua ròng ' : 'Bán ròng ') + d3.format(',.0f')(Math.abs(sum)) + ' tỷ', sum >= 0 ? 'up' : 'down');
    if (net.length) {
      add('Ngoại mua ròng nhiều', net.slice(0, 3).filter((x) => x.v > 0).map((x) => x.ma + ' ' + d3.format(',.0f')(x.v)).join(' · ') || '—', 'up');
      add('Ngoại bán ròng nhiều', net.slice(-3).reverse().filter((x) => x.v < 0).map((x) => x.ma + ' ' + d3.format(',.0f')(-x.v)).join(' · ') || '—', 'down');
    }
    el.replaceChildren(top, bar, lg, kv);
    $('vn-sub').textContent = 'Độ rộng sàn HOSE và dòng tiền khối ngoại, cập nhật ' + fmtHM(new Date(v.t)) + '.';
  }

  // ---------- vàng trong nước ----------
  function goldPremium() {
    const sjc = S.L.sjc, xau = lastPrice('xau'), fx = S.L.vcb ? S.L.vcb.sell : lastPrice('usdvnd');
    if (!sjc || !xau || !fx) return null;
    const world = xau * LUONG_OZ * fx / 1e6;
    return { world, sjc: sjc.sell, diff: sjc.sell - world, pct: sjc.sell / world - 1 };
  }
  BT.goldPremium = goldPremium;
  function renderGold() {
    const el = $('gold-box'); const rows = ['sjc', 'nhan'].map((k) => S.L[k]).filter(Boolean);
    if (!rows.length) return empty(el, 'Chưa lấy được giá vàng trong nước.');
    const tb = mk('div', 'gold-rows');
    rows.forEach((r) => {
      const it = mk('div', 'gold-row'); it.append(mk('span', 'gname', r.name),
        (() => { const d = mk('div'); d.append(mk('small', 'muted', 'Mua vào'), mk('b', '', fmtNum(r.buy))); return d; })(),
        (() => { const d = mk('div'); d.append(mk('small', 'muted', 'Bán ra'), mk('b', '', fmtNum(r.sell))); return d; })(),
        (() => { const d = mk('div'); d.append(mk('small', 'muted', 'Chênh mua–bán'), mk('b', 'down', fmtNum(r.sell - r.buy))); return d; })());
      tb.appendChild(it);
    });
    const p = goldPremium(); const kv = mk('div', 'kv2');
    if (p) {
      kv.append(mk('span', 'muted', 'Thế giới quy đổi'), mk('b', '', fmtNum(p.world) + ' tr/lượng'),
        mk('span', 'muted', 'SJC đắt hơn thế giới'), mk('b', p.diff > 0 ? 'down' : 'up', fmtNum(p.diff) + ' tr (' + fmtPct(p.pct, 1) + ')'));
    }
    const note = mk('p', 'note', 'Đơn vị triệu đồng/lượng, cập nhật ' + fmtHM(new Date(rows[0].t)) + ' ngày ' + BT.fmtDM(new Date(rows[0].t)) + '. Mua xong bán lại ngay sẽ lỗ khoản chênh mua–bán.');
    el.replaceChildren(tb, kv, note);
  }

  // ---------- VN30 ----------
  let vF = 'all', vSort = { k: 'gt', dir: -1 };
  function renderVn30() {
    const st = (S.live && S.live.stocks || []).map((s) => ({ ...s, nn: ((s.nn_mua || 0) - (s.nn_ban || 0)) / 1e9 }));
    const watch = new Map(((S.brief && S.brief.ma_theo_doi) || []).map((w) => [w.ma, w]));
    chips($('vn30-filter'), [['all', 'Tất cả'], ['watch', '★ Bản tin theo dõi'], ['up', 'Tăng'], ['down', 'Giảm'], ['nnmua', 'Ngoại mua ròng'], ['nnban', 'Ngoại bán ròng']], vF, (v) => { vF = v; renderVn30(); });
    if (!st.length) return empty($('vn30'), 'Chưa có dữ liệu VN30.');
    let L = st.filter((s) => vF === 'all' || (vF === 'watch' && watch.has(s.ma)) || (vF === 'up' && s.chg > 0) || (vF === 'down' && s.chg < 0) || (vF === 'nnmua' && s.nn > 0) || (vF === 'nnban' && s.nn < 0));
    L = L.sort((a, b) => { const x = a[vSort.k], y = b[vSort.k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * vSort.dir; });
    document.querySelectorAll('#vn30-tbl th[data-k]').forEach((th) => { if (th.dataset.k === vSort.k) th.setAttribute('aria-sort', vSort.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    $('vn30').replaceChildren(...L.map((s) => {
      const cls = s.gia >= s.tran ? 'ceil' : s.gia <= s.san ? 'floor' : updown(s.chg);
      const tr = mk('tr'); const w = watch.get(s.ma);
      const ma = mk('td', 'ma ' + cls); ma.append(document.createTextNode((w ? '★ ' : '') + s.ma)); ma.title = s.ten || ''; ma.classList.add('click'); ma.onclick = () => BT.openAsset(s.ma);
      tr.append(ma, mk('td', 'num ' + cls, fmtVnd(s.gia)), mk('td', 'num ' + cls, fmtPct(s.chg)), mk('td', 'num', d3.format(',.0f')((s.gt || 0) / 1e9) + ' tỷ'),
        mk('td', 'num ' + updown(s.nn), (s.nn > 0 ? '+' : '') + d3.format(',.1f')(s.nn) + ' tỷ'), mk('td', 'muted small', w ? w.ghi_chu || '' : ''));
      return tr;
    }));
  }
  document.querySelectorAll('#vn30-tbl th[data-k]').forEach((th) => th.addEventListener('click', () => { const k = th.dataset.k; vSort = { k, dir: vSort.k === k ? -vSort.dir : (k === 'ma' ? 1 : -1) }; renderVn30(); }));

  // ---------- lãi suất ----------
  let rSort = 12;
  function renderRates() {
    const L = (S.live && S.live.laisuat) || [];
    const head = $('rate-head'); head.replaceChildren(mk('th', '', 'Ngân hàng'), ...TERMS.map((t) => { const th = mk('th', 'num sortable', t + ' tháng'); if (t === rSort) th.setAttribute('aria-sort', 'descending'); th.onclick = () => { rSort = t; renderRates(); }; return th; }));
    if (!L.length) { empty($('rate-sum'), ''); return empty($('rates'), 'Chưa lấy được bảng lãi suất.'); }
    const mx = Object.fromEntries(TERMS.map((t) => [t, d3.max(L, (b) => b.ky[t])]));
    const rows = L.slice().sort((a, b) => (b.ky[rSort] || 0) - (a.ky[rSort] || 0));
    $('rates').replaceChildren(...rows.map((b) => { const tr = mk('tr'); tr.append(mk('td', 'ma', b.ten), ...TERMS.map((t) => mk('td', 'num' + (b.ky[t] && b.ky[t] === mx[t] ? ' best' : ''), typeof b.ky[t] === 'number' ? d3.format('.2f')(b.ky[t]).replace('.', ',') : '—'))); return tr; }));
    const s = rateStats(12); const s6 = rateStats(6);
    const card = (l, v, n) => { const d = mk('div', 'card kpi'); d.append(mk('div', 'label', l), mk('div', 'big', v), mk('div', 'note', n)); return d; };
    const f = (v) => d3.format('.2f')(v).replace('.', ',') + '%';
    $('rate-sum').replaceChildren(card('Cao nhất kỳ 12 tháng', f(s.best.v), s.best.ten), card('Trung vị kỳ 12 tháng', f(s.median), s.n + ' ngân hàng'), card('Nhóm Big4 kỳ 12 tháng', s.big4 ? f(s.big4) : '—', 'Agribank, Vietcombank, BIDV, VietinBank'), card('Cao nhất kỳ 6 tháng', s6 ? f(s6.best.v) : '—', s6 ? s6.best.ten : ''));
  }

  // ---------- công cụ ----------
  function result(el, big, cls, rest) { const b = mk('b', cls || '', big); el.replaceChildren(b, ...rest.map((r) => mk('div', '', r))); }
  function initTools() {
    const setIf = (id, v) => { if (typeof v === 'number' && !$(id).dataset.touched) $(id).value = +v.toFixed(2); };
    setIf('t-xau', lastPrice('xau')); setIf('t-fx', S.L.vcb ? S.L.vcb.sell : lastPrice('usdvnd')); setIf('t-sjc', S.L.sjc ? S.L.sjc.sell : null);
    setRate(); calcGold(); calcDep(); calcFx('usd');
  }
  function setRate() { const s = rateStats(+$('t-term').value); if (s && !$('t-rate').dataset.touched) $('t-rate').value = s.best.v; }
  function calcGold() {
    const xau = +$('t-xau').value, fx = +$('t-fx').value, sjc = +$('t-sjc').value;
    if (!xau || !fx) return empty($('t-gold-out'), 'Nhập giá vàng và tỷ giá.');
    const qd = xau * LUONG_OZ * fx / 1e6;
    if (!sjc) return result($('t-gold-out'), d3.format(',.2f')(qd) + ' tr/lượng', '', ['Giá thế giới quy đổi.']);
    const diff = sjc - qd;
    result($('t-gold-out'), (diff >= 0 ? 'Đắt hơn ' : 'Rẻ hơn ') + d3.format(',.2f')(Math.abs(diff)) + ' tr/lượng', diff > 0 ? 'down' : 'up', ['Thế giới quy đổi: ' + d3.format(',.2f')(qd) + ' tr/lượng', 'Chênh lệch ' + d3.format('.1%')(diff / qd) + ' so với giá thế giới']);
  }
  function calcDep() {
    const amt = +$('t-dep').value, term = +$('t-term').value, r = +$('t-rate').value;
    if (!amt || !r) return empty($('t-dep-out'), 'Nhập số tiền và lãi suất.');
    const lai = amt * r / 100 * term / 12; const s = rateStats(term);
    result($('t-dep-out'), '+' + fmtTr(lai), 'up', ['Nhận về ' + fmtTr(amt + lai) + ' sau ' + term + ' tháng', 'Mỗi tháng khoảng ' + fmtTr(lai / term) + (s ? ' · cao nhất kỳ này: ' + s.best.ten : '')]);
  }
  function calcFx(from) {
    const fx = +$('t-fx').value; if (!fx) return empty($('t-fx-out'), 'Nhập tỷ giá ở ô vàng.');
    if (from === 'usd') $('t-vnd').value = Math.round((+$('t-usd').value || 0) * fx); else $('t-usd').value = +((+$('t-vnd').value || 0) / fx).toFixed(2);
    result($('t-fx-out'), d3.format(',.2f')(+$('t-usd').value || 0) + ' USD = ' + fmtVnd(+$('t-vnd').value || 0) + ' ₫', '', ['Tỷ giá: ' + fmtVnd(fx) + ' ₫/USD']);
  }
  ['t-xau', 't-sjc'].forEach((id) => $(id).addEventListener('input', () => { $(id).dataset.touched = 1; calcGold(); }));
  $('t-fx').addEventListener('input', () => { $('t-fx').dataset.touched = 1; calcGold(); calcFx('usd'); });
  $('t-usd').addEventListener('input', () => calcFx('usd')); $('t-vnd').addEventListener('input', () => calcFx('vnd'));
  $('t-dep').addEventListener('input', calcDep); $('t-rate').addEventListener('input', () => { $('t-rate').dataset.touched = 1; calcDep(); });
  $('t-term').addEventListener('change', () => { delete $('t-rate').dataset.touched; setRate(); calcDep(); });

  BT.on('live', () => { renderBoard(); renderVn(); renderGold(); renderVn30(); renderRates(); initTools(); });
  BT.on('hist', () => { renderBoard(); renderChart(); renderYtd(); });
  BT.on('brief', renderVn30);
  BT.on('resize', () => { if (Object.keys(S.hist).length) renderChart(); });
  BT.on('theme', () => { renderBoard(); renderChart(); renderYtd(); });
  BT.renderChart = renderChart;
})();
