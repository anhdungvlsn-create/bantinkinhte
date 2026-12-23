// Mục "Biểu đồ nhiều phương pháp" trong trang Chiến lược: một biểu đồ giá kèm 6 phương pháp tìm điểm mua,
// đường RSI và dải "đồng thuận" (bao nhiêu phương pháp cùng báo mua mỗi ngày), kèm thành tích từng phương pháp.
// Cần tin-hieu.js tải trước (dùng KTTinHieu.sma, KTTinHieu.rsi và BT.thSeries).
(() => {
  const { $, mk, css, store, fmtNum, fmtVnd, fmtPct, fmtDay, dayDate, idxAt, A, S, DAY } = BT;
  const TH = window.KTTinHieu;

  const M = [
    { id: 'rsi', ten: 'Quá bán (RSI dưới 30)', c: '--c1', mo_ta: 'Bị bán dồn dập trong 14 phiên.' },
    { id: 'boll', ten: 'Dưới dải Bollinger', c: '--c2', mo_ta: 'Giá đóng cửa thấp hơn trung bình 20 phiên trừ 2 độ lệch chuẩn: rơi bất thường so với gần đây.' },
    { id: 'macd', ten: 'MACD cắt lên dưới 0', c: '--c3', mo_ta: 'Đường MACD (12, 26) vừa cắt lên đường tín hiệu 9 phiên khi còn dưới 0: đà giảm bắt đầu yếu đi. Tính trong 5 phiên.' },
    { id: 'dd', ten: 'Giảm 20% từ đỉnh', c: '--c4', mo_ta: 'Giá thấp hơn đỉnh 1 năm từ 20% trở lên.' },
    { id: 'trend', ten: 'Trên MA200', c: '--c5', mo_ta: 'Giá trên trung bình 200 phiên: đang trong xu hướng tăng dài hạn.' },
    { id: 'hi52', ten: 'Phá đỉnh 52 tuần', c: '--c6', mo_ta: 'Giá đóng cửa cao nhất 1 năm: theo trường phái đà tăng.' },
  ];

  const ema = (c, n) => { const o = new Array(c.length); const a = 2 / (n + 1); c.forEach((x, i) => { o[i] = i ? a * x + (1 - a) * o[i - 1] : x; }); return o; };
  // điều kiện mua của từng phương pháp theo từng ngày + các đường để vẽ
  function calc(c) {
    const n = c.length, m20 = TH.sma(c, 20), m50 = TH.sma(c, 50), m200 = TH.sma(c, 200), r = TH.rsi(c);
    const e12 = ema(c, 12), e26 = ema(c, 26), md = e12.map((x, i) => x - e26[i]), sg = ema(md, 9);
    const lo = new Array(n).fill(null), hi = new Array(n).fill(null);
    for (let i = 19; i < n; i++) { let v = 0; for (let j = i - 19; j <= i; j++) v += (c[j] - m20[i]) ** 2; const sd = Math.sqrt(v / 20); lo[i] = m20[i] - 2 * sd; hi[i] = m20[i] + 2 * sd; }
    const on = {}; M.forEach((m) => { on[m.id] = new Array(n).fill(false); });
    let lastX = -99, top = -Infinity;
    for (let i = 0; i < n; i++) {
      if (i > 0 && md[i - 1] < sg[i - 1] && md[i] > sg[i] && md[i] < 0) lastX = i;
      if (i >= 250) { top = -Infinity; for (let j = i - 250; j < i; j++) if (c[j] > top) top = c[j]; }
      on.rsi[i] = r[i] !== null && r[i] < 30;
      on.boll[i] = lo[i] !== null && c[i] < lo[i];
      on.macd[i] = i - lastX < 5;
      on.dd[i] = i >= 250 && c[i] <= top * 0.8;
      on.trend[i] = m200[i] !== null && c[i] > m200[i];
      on.hi52[i] = i >= 250 && c[i] >= top;
    }
    const score = c.map((_, i) => M.reduce((t, m) => t + (on[m.id][i] ? 1 : 0), 0));
    return { m50, m200, lo, hi, r, on, score };
  }

  // thống kê: những ngày có điều kiện, sau HOLD ngày giá cao hơn bao nhiêu phần trăm số ngày
  function stats(h, x, hold, acc) {
    const { d, c } = h; let j = 0;
    for (let i = 250; i < c.length; i++) {
      if (j < i) j = i; while (j < c.length && d[j] < d[i] + hold) j++;
      if (j >= c.length) break;
      const r = c[j] / c[i] - 1; const add = (k) => { const a = acc[k] || (acc[k] = { n: 0, w: 0, s: 0 }); a.n++; a.w += r > 0; a.s += r; };
      add('all'); M.forEach((m) => { if (x.on[m.id][i]) add(m.id); }); add('s' + Math.min(x.score[i], 3));
    }
    return acc;
  }

  const st = { k: store.get('th3.k', 'vnindex'), range: store.get('th3.r', 365), off: new Set(store.get('th3.off', [])) };
  const name = (k) => (A[k] && A[k].n) || k;
  const isStock = (k) => /^[A-Z0-9]{3,4}$/.test(k) && !S.L[k];
  let pool = null, poolHold = null;

  function renderPool(hold) {
    // gộp mọi tài sản, tính lại khi đổi thời gian giữ hoặc khi đủ dữ liệu cổ phiếu
    const keys = BT.thKeys(); const ready = keys.filter((k) => BT.thSeries(k));
    if (pool && poolHold === hold && pool.cnt === ready.length) return pool;
    const acc = {}; ready.forEach((k) => { const h = BT.thSeries(k); if (h.c.length > 300) stats(h, calc(h.c), hold, acc); });
    pool = { acc, cnt: ready.length }; poolHold = hold; return pool;
  }

  function render() {
    const host = $('th3-chart'); if (!host || !TH || !BT.thSeries || !S.hist) return;
    const keys = BT.thKeys(); if (isStock(st.k) && !keys.includes(st.k)) keys.push(st.k); const sel = $('th3-asset');
    if ([...sel.options].map((o) => o.value).join() !== keys.join()) {
      sel.replaceChildren(...keys.map((k) => { const o = mk('option', '', name(k)); o.value = k; return o; }));
    }
    if (!keys.includes(st.k)) st.k = 'vnindex';
    sel.value = st.k;
    document.querySelectorAll('#th3-range button').forEach((b) => b.classList.toggle('on', +b.dataset.v === st.range));
    $('th3-meth').replaceChildren(...M.map((m) => {
      const b = mk('button', 'chip' + (st.off.has(m.id) ? '' : ' on')); b.type = 'button'; const i = mk('i', 'sw'); i.style.background = css(m.c); b.append(i, document.createTextNode(m.ten)); b.title = m.mo_ta;
      b.onclick = () => { if (st.off.has(m.id)) st.off.delete(m.id); else st.off.add(m.id); store.set('th3.off', [...st.off]); render(); };
      return b;
    }));

    const h = BT.thSeries(st.k);
    if (!h || h.c.length < 300) { host.replaceChildren(mk('div', 'empty', h ? 'Chưa đủ 1 năm giá để tính.' : 'Đang tải lịch sử giá…')); if (!h && isStock(st.k)) BT.thRate(st.k); return; }
    const x = calc(h.c); const n = h.c.length;
    draw(host, h, x);

    // hôm nay
    const now = M.filter((m) => x.on[m.id][n - 1]);
    $('th3-now').replaceChildren(mk('b', '', name(st.k) + ' hôm nay: ' + now.length + '/6 phương pháp báo mua. '),
      document.createTextNode(now.length ? now.map((m) => m.ten).join(', ') + '.' : 'Không phương pháp nào báo mua.'));

    renderRank();

    // thành tích
    const hold = BT.thHold ? BT.thHold() : 91; const ht = BT.thHoldTxt ? BT.thHoldTxt() : '3 tháng';
    const one = stats(h, x, hold, {}); const all = renderPool(hold).acc;
    const cell = (a, b) => (a ? d3.format('.0%')(a.w / a.n) + (b ? '' : '') : '—');
    const rowOf = (lab, k, cls) => {
      const a = one[k], b = all[k]; const base1 = one.all, base2 = all.all;
      const tr = mk('tr', cls || '');
      const better = (p, q) => (p && q && p.n >= 20 ? (p.w / p.n - q.w / q.n >= 0.05 ? 'up' : p.w / p.n - q.w / q.n <= -0.05 ? 'down' : '') : 'muted');
      tr.append(mk('td', '', lab),
        mk('td', 'num ' + better(a, base1), cell(a)), mk('td', 'num muted', a ? String(a.n) : '0'), mk('td', 'num ' + (a && a.s > 0 ? 'up' : a && a.s < 0 ? 'down' : ''), a ? fmtPct(a.s / a.n, 1) : '—'),
        mk('td', 'num ' + better(b, base2), cell(b)), mk('td', 'num ' + (b && b.s > 0 ? 'up' : b && b.s < 0 ? 'down' : ''), b ? fmtPct(b.s / b.n, 1) : '—'));
      return tr;
    };
    document.querySelectorAll('[data-hold3]').forEach((e) => { e.textContent = ht; });
    $('th3-name').textContent = name(st.k);
    $('th3-tbl').replaceChildren(
      rowOf('Mua ngày bất kỳ (để so sánh)', 'all', 'th3-base'),
      ...M.map((m) => rowOf(m.ten, m.id)),
      rowOf('Đồng thuận: 0 phương pháp', 's0', 'th3-s'), rowOf('Đồng thuận: 1 phương pháp', 's1', 'th3-s'), rowOf('Đồng thuận: 2 phương pháp', 's2', 'th3-s'), rowOf('Đồng thuận: từ 3 phương pháp', 's3', 'th3-s'));
  }

  // xếp hạng mọi mã theo số phương pháp báo mua ở phiên gần nhất
  const DAY_M = ['rsi', 'boll', 'macd', 'dd'];
  function renderRank() {
    const el = $('th3-rank'); if (!el) return;
    const F = [['all', 'Tất cả'], ['cp', 'Cổ phiếu VN30'], ['khac', 'Chỉ số, hàng hóa, tiền số'], ['day', 'Có tín hiệu bắt đáy'], ['da', 'Có tín hiệu theo đà']];
    if (st.full) F[1] = ['cp', 'Cổ phiếu'];
    const keys = BT.thKeys(); const L = [];
    keys.forEach((k) => {
      if (st.full && isStock(k)) return;
      const h = BT.thSeries(k); if (!h || h.c.length < 300) return;
      L.push(rankRow(k, h.c, h.d));
    });
    if (st.full) L.push(...st.full);
    const f = st.rf || 'all';
    $('th3-rank-f').replaceChildren(...F.map(([v, t]) => { const b = mk('button', 'chip' + (f === v ? ' on' : ''), t); b.type = 'button'; b.onclick = () => { st.rf = v; st.rshow = 50; renderRank(); }; return b; }));
    const R = L.filter((r) => f === 'all' || (f === 'cp' ? r.cp : f === 'khac' ? !r.cp : f === 'day' ? r.day > 0 : r.on.length - r.day > 0))
      .sort((a, b) => b.on.length - a.on.length || b.day - a.day || (b.gt || 0) - (a.gt || 0) || name(a.k).localeCompare(name(b.k)));
    const more = $('th3-rank-more'); const show = st.rshow || 50;
    more.hidden = R.length <= show; more.textContent = 'Xem thêm (còn ' + (R.length - show) + ' mã)';
    el.replaceChildren(...R.slice(0, show).map((r) => {
      const it = mk('li', r.k === st.k ? 'on' : ''); const top = mk('div', 'th3-rk');
      const a = mk('button', 'link', name(r.k)); a.type = 'button'; a.onclick = () => BT.openTongHop(r.k);
      top.append(a, mk('b', r.on.length >= 2 ? 'up' : r.on.length ? '' : 'muted', r.on.length + '/6'));
      it.appendChild(top);
      if (r.on.length) {
        const ul = mk('ul', 'th3-rm');
        if (r.day) ul.appendChild(mk('li', '', 'Bắt đáy: ' + r.on.filter((m) => DAY_M.includes(m.id)).map((m) => m.ten).join(', ')));
        if (r.on.length - r.day) ul.appendChild(mk('li', '', 'Theo đà: ' + r.on.filter((m) => !DAY_M.includes(m.id)).map((m) => m.ten).join(', ')));
        it.appendChild(ul);
      }
      return it;
    }));
    if (!st.full && L.length < keys.length) el.appendChild(mk('li', 'muted', 'Đang tải giá ' + (keys.length - L.length) + ' mã còn lại…'));
    else if (!R.length) el.appendChild(mk('li', 'muted', 'Không có mã nào.'));
  }
  function rankRow(k, c, d, gt) {
    const x = calc(c), n = c.length - 1; const on = M.filter((m) => x.on[m.id][n]);
    return { k, cp: isStock(k), on, day: on.filter((m) => DAY_M.includes(m.id)).length, d: d[n], gt };
  }
  // quét toàn sàn: mã có giá trị giao dịch từ 1 tỷ/phiên, cần 1,5 năm giá
  let scanning = false;
  async function scanAll() {
    if (scanning || !BT.ngGetMany) return;
    const U = (S.vnList || []).filter((v) => v.gt >= 1e9).sort((a, b) => b.gt - a.gt);
    const prog = $('th3-full-prog'), btn = $('th3-full');
    if (!U.length) { prog.textContent = 'Chưa có danh sách cổ phiếu, thử lại sau ít giây.'; return; }
    scanning = true; btn.disabled = true; const gt = {}; U.forEach((v) => { gt[v.ma] = v.gt; });
    const out = []; let done = 0, thieu = 0;
    await BT.ngGetMany(U.map((v) => v.ma), 1.5, (b, s) => {
      b.forEach((k) => { const x = s[k]; if (x && x.c.length >= 300) out.push(rankRow(k, x.c, x.d, gt[k])); else thieu++; });
      done += b.length; prog.textContent = 'Đã quét ' + done + '/' + U.length + ' mã…';
    });
    st.full = out; st.rshow = 50; scanning = false; btn.disabled = false; btn.textContent = 'Quét lại toàn sàn';
    prog.textContent = 'Đã xếp hạng ' + out.length + ' cổ phiếu' + (thieu ? ', bỏ ' + thieu + ' mã niêm yết chưa đủ 300 phiên hoặc không tải được' : '') + '.';
    renderRank();
  }

  function draw(host, h, x) {
    host.replaceChildren();
    const from = h.d[h.d.length - 1] - st.range; let i0 = idxAt(h.d, from); if (i0 < 200) i0 = Math.min(200, h.d.length - 2);
    const I = d3.range(i0, h.d.length);
    const w = host.clientWidth || 700, m = { l: 62, r: 14 }, H1 = w < 500 ? 230 : 300, H2 = 80, H3 = 54, gap = 18;
    const top2 = 10 + H1 + gap, top3 = top2 + H2 + gap, hh = top3 + H3 + 26;
    const X = d3.scaleTime().domain([dayDate(h.d[i0]), dayDate(h.d[h.d.length - 1])]).range([m.l, w - m.r]);
    const vals = I.flatMap((i) => [h.c[i], x.lo[i], x.hi[i]]).filter((v) => v !== null);
    const Y = d3.scaleLinear().domain(d3.extent(vals)).nice().range([10 + H1, 10]);
    const Y2 = d3.scaleLinear().domain([0, 100]).range([top2 + H2, top2]);
    const Y3 = d3.scaleLinear().domain([0, 4]).range([top3 + H3, top3]);
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', hh).attr('role', 'img').attr('aria-label', 'Biểu đồ giá ' + name(st.k) + ' kèm các phương pháp tìm điểm mua');
    const span = (X.domain()[1] - X.domain()[0]) / DAY;
    const grid = css('--grid'), axis = css('--axis'), muted = css('--muted');
    svg.append('g').selectAll('line').data(Y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', Y).attr('y2', Y).attr('stroke', grid);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(Y).ticks(5).tickFormat((v) => (Math.abs(v) >= 100 ? d3.format(',.0f')(v) : fmtNum(v))).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${top3 + H3})`).call(d3.axisBottom(X).ticks(Math.max(2, Math.floor(w / 100))).tickFormat(d3.timeFormat(span > 400 ? '%m/%Y' : '%d/%m')).tickSizeOuter(0));
    const P = (arr) => I.filter((i) => arr[i] !== null).map((i) => [X(dayDate(h.d[i])), Y(arr[i])]);
    // dải Bollinger
    const band = I.filter((i) => x.lo[i] !== null);
    svg.append('path').datum(band).attr('fill', css('--c2')).attr('opacity', 0.1).attr('d', d3.area().x((i) => X(dayDate(h.d[i]))).y0((i) => Y(x.lo[i])).y1((i) => Y(x.hi[i])));
    const line = d3.line();
    svg.append('path').attr('d', line(P(x.m200))).attr('fill', 'none').attr('stroke', css('--c5')).attr('stroke-width', 1.3).attr('stroke-dasharray', '5 3');
    svg.append('path').attr('d', line(P(x.m50))).attr('fill', 'none').attr('stroke', css('--c3')).attr('stroke-width', 1.1).attr('stroke-dasharray', '3 3');
    svg.append('path').attr('d', line(P(h.c))).attr('fill', 'none').attr('stroke', css('--fg')).attr('stroke-width', 1.8).attr('stroke-linejoin', 'round');
    // chấm: ngày đầu tiên phương pháp chuyển sang báo mua
    const marks = [];
    M.forEach((m, k) => { if (st.off.has(m.id)) return; const on = x.on[m.id]; I.forEach((i) => { if (on[i] && !on[i - 1]) marks.push({ i, m, k }); }); });
    svg.append('g').selectAll('circle').data(marks).join('circle').attr('cx', (p) => X(dayDate(h.d[p.i]))).attr('cy', (p) => Y(h.c[p.i]) + (p.m.id === 'trend' || p.m.id === 'hi52' ? -10 : 10))
      .attr('r', 4).attr('fill', (p) => css(p.m.c)).attr('stroke', css('--panel')).attr('stroke-width', 1.2);
    // RSI
    svg.append('text').attr('x', m.l).attr('y', top2 - 4).attr('fill', muted).attr('font-size', 11).text('RSI 14 phiên');
    svg.append('rect').attr('x', m.l).attr('width', w - m.l - m.r).attr('y', Y2(30)).attr('height', Y2(0) - Y2(30)).attr('fill', css('--up')).attr('opacity', 0.08);
    [30, 70].forEach((v) => svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', Y2(v)).attr('y2', Y2(v)).attr('stroke', axis).attr('stroke-dasharray', '3 3'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(Y2).tickValues([30, 70]).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('path').attr('d', line(I.filter((i) => x.r[i] !== null).map((i) => [X(dayDate(h.d[i])), Y2(x.r[i])]))).attr('fill', 'none').attr('stroke', css('--c1')).attr('stroke-width', 1.3);
    // đồng thuận
    svg.append('text').attr('x', m.l).attr('y', top3 - 4).attr('fill', muted).attr('font-size', 11).text('Số phương pháp cùng báo mua (đang bật)');
    const bw = Math.max(1, (w - m.l - m.r) / I.length);
    const sc = (i) => M.reduce((t, mm) => t + (!st.off.has(mm.id) && x.on[mm.id][i] ? 1 : 0), 0);
    svg.append('g').selectAll('rect').data(I).join('rect').attr('x', (i) => X(dayDate(h.d[i])) - bw / 2).attr('width', bw + 0.3)
      .attr('y', (i) => Y3(Math.min(sc(i), 4))).attr('height', (i) => Y3(0) - Y3(Math.min(sc(i), 4)))
      .attr('fill', (i) => (sc(i) >= 3 ? css('--up') : sc(i) === 2 ? css('--c1') : muted)).attr('opacity', (i) => (sc(i) >= 2 ? 0.9 : 0.35));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(Y3).tickValues([0, 2, 4]).tickFormat(d3.format('d')).tickSize(0)).call((g) => g.select('.domain').remove());

    // con trỏ
    const fp = isStock(st.k) ? fmtVnd : fmtNum;
    const vline = svg.append('line').attr('y1', 10).attr('y2', top3 + H3).attr('stroke', axis).attr('stroke-dasharray', '3 3').style('display', 'none');
    const tip = mk('div', 'tip'); tip.hidden = true; host.appendChild(tip);
    svg.append('rect').attr('x', m.l).attr('y', 10).attr('width', w - m.l - m.r).attr('height', top3 + H3 - 10).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [mx] = d3.pointer(ev); const t = X.invert(mx) / DAY; let i = idxAt(h.d, t); if (i < i0) i = i0;
        const xx = X(dayDate(h.d[i])); vline.attr('x1', xx).attr('x2', xx).style('display', null);
        const act = M.filter((mm) => !st.off.has(mm.id) && x.on[mm.id][i]);
        tip.replaceChildren(mk('b', '', fmtDay(h.d[i])), mk('div', '', 'Giá ' + fp(h.c[i]) + (x.r[i] !== null ? ' · RSI ' + Math.round(x.r[i]) : '')),
          ...(act.length ? act.map((mm) => { const r = mk('div'); const dot = mk('i'); dot.style.background = css(mm.c); r.append(dot, document.createTextNode(mm.ten)); return r; }) : [mk('div', 'muted', 'Không phương pháp nào báo mua')]));
        tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = (xx + 14 + tw > w ? xx - tw - 14 : xx + 14) + 'px'; tip.style.top = '14px';
      })
      .on('pointerleave', () => { tip.hidden = true; vline.style('display', 'none'); });
  }

  $('th3-full').addEventListener('click', scanAll);
  $('th3-rank-more').addEventListener('click', () => { st.rshow = (st.rshow || 50) + 50; renderRank(); });
  $('th3-asset').addEventListener('change', (e) => { st.k = e.target.value; store.set('th3.k', st.k); render(); });
  document.querySelectorAll('#th3-range button').forEach((b) => b.addEventListener('click', () => { st.range = +b.dataset.v; store.set('th3.r', st.range); render(); }));
  BT.openTongHop = (k) => { st.k = k; store.set('th3.k', k); render(); const el = $('tong-hop'); if (el) { if (BT.unfold) BT.unfold(el); el.scrollIntoView(); setTimeout(() => el.scrollIntoView(), 900); } };
  BT.on('hist', render); BT.on('th', render);
  BT.on('resize', () => { if (BT.view === 'chien-luoc') render(); });
  BT.on('theme', render);
  BT.on('view', () => { if (BT.view === 'chien-luoc') render(); });
  render();
})();
