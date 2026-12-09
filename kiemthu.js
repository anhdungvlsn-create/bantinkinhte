// Bản tin kinh tế – Sự kiện > "Kiểm thử dự báo cả năm".
// Chạy lại một mô hình xác suất đơn giản, minh bạch trên giá thật từ đầu năm: mỗi tuần đưa ra xác suất "giá cao hơn sau 1 tuần (hoặc 4 tuần)"
// cho từng tài sản, rồi chấm bằng giá thật. Mỗi dự báo chỉ dùng dữ liệu có đến ngày tạo (không nhìn trước).
// Mô hình: trong 3 năm trước ngày dự báo, đếm tỷ lệ tăng ở những lần tài sản có "trạng thái" giống hôm nay
// (giá trên/dưới đường trung bình 50 phiên × tuần qua tăng/giảm), kéo về tỷ lệ tăng chung để tránh tin quá vào mẫu nhỏ.
(() => {
  const { $, mk, empty, css, chips, fmtPct, fmtP, fmtNum, fmtDay, store, S, A, series, idxAt, yearStart, yearOf, today, DAY } = BT;
  const KEYS = ['vnindex', 'xau', 'btc', 'spx', 'ndx', 'usdvnd'];
  const HZ = { w: { d: 7, t: '1 tuần' }, m: { d: 28, t: '4 tuần' } };
  const WIN = 3 * 365; // cửa sổ học: 3 năm trước ngày dự báo
  const K = 20; // độ kéo về tỷ lệ chung
  let hz = store.get('kt.hz', 'w'); if (!HZ[hz]) hz = 'w';
  let yr = yearOf(today());
  let fA = 'all', nShow = 12;
  const nameOf = (k) => (A[k] && A[k].n) || k;
  const pctVN = (v) => d3.format('.0%')(v);
  const so3 = (v) => d3.format('.3f')(v).replace('.', ',');

  // chuẩn bị trạng thái và kết quả cho từng phiên của một chuỗi giá
  function prep(s, H) {
    const { d, c } = s; const n = c.length;
    const pre = [0]; for (let i = 0; i < n; i++) pre.push(pre[i] + c[i]);
    const st = new Array(n).fill(-1), out = new Array(n).fill(null), tgt = new Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      if (i >= 49) {
        const ma = (pre[i + 1] - pre[i - 49]) / 50; const j = idxAt(d, d[i] - 7);
        if (j >= 0 && j < i) st[i] = (c[i] > ma ? 2 : 0) + (c[i] > c[j] ? 1 : 0);
      }
      const t = idxAt(d, d[i] + H);
      if (t > i && d[i] + H <= d[n - 1]) { tgt[i] = t; out[i] = c[t] > c[i] ? 1 : 0; }
    }
    return { st, out, tgt };
  }
  // xác suất tăng tại phiên i, chỉ dùng các mẫu j đã biết kết quả trước ngày d[i]
  function prob(s, P, i, H) {
    const { d } = s; let up = 0, n = 0, us = 0, ns = 0;
    const from = idxAt(d, d[i] - WIN); if (from < 0 || P.st[i] < 0) return null;
    for (let j = from; j < i; j++) {
      if (P.out[j] === null || d[j] + H > d[i]) continue;
      up += P.out[j]; n++;
      if (P.st[j] === P.st[i]) { us += P.out[j]; ns++; }
    }
    if (n < 100) return null;
    const base = up / n; const p = (us + K * base) / (ns + K);
    return { p, base, ns };
  }
  const STATE = ['dưới MA50, tuần qua giảm', 'dưới MA50, tuần qua tăng', 'trên MA50, tuần qua giảm', 'trên MA50, tuần qua tăng'];

  function run(k) {
    const s = series(k); if (!s || s.c.length < 300) return null;
    const H = HZ[hz].d; const P = prep(s, H); const { d, c } = s;
    const rows = []; const y0 = yearStart(yr), y1 = yearStart(yr + 1);
    // dự báo mỗi thứ Sáu (phiên gần nhất trước hoặc đúng thứ Sáu)
    let x = y0; while (new Date(x * DAY).getUTCDay() !== 5) x++;
    let last = -1;
    for (; x < y1 && x <= d[d.length - 1]; x += 7) {
      const i = idxAt(d, x); if (i < 0 || i === last || d[i] < y0 - 3) continue; last = i;
      const m = prob(s, P, i, H); if (!m) continue;
      const t = P.tgt[i];
      rows.push({ k, i, day: d[i], p: m.p, base: m.base, st: P.st[i], price: c[i], han: d[i] + H, kq: t >= 0 ? P.out[i] : null, chg: t >= 0 ? c[t] / c[i] - 1 : null });
    }
    // dự báo cho kỳ tới, tính từ phiên mới nhất
    const li = d.length - 1; const nx = prob(s, P, li, H);
    return { rows, next: nx && { k, p: nx.p, base: nx.base, st: P.st[li], day: d[li], price: c[li] } };
  }

  const brier = (L, f) => d3.mean(L, (r) => (f(r) - r.kq) ** 2);
  function render() {
    const el = $('kt'); if (!el) return;
    if (!Object.keys(S.hist).length) return empty(el, 'Đang tải giá lịch sử…');
    const yrs = [yearOf(today()), yearOf(today()) - 1];
    chips($('kt-yr'), yrs.map((y) => [y, y === yrs[0] ? 'Năm nay (' + y + ')' : 'Năm ' + y]), yr, (v) => { yr = v; nShow = 12; render(); });
    chips($('kt-hz'), Object.entries(HZ).map(([v, o]) => [v, 'Dự báo ' + o.t]), hz, (v) => { hz = v; store.set('kt.hz', v); nShow = 12; render(); });
    const R = KEYS.map(run).filter(Boolean);
    const all = R.flatMap((r) => r.rows); const done = all.filter((r) => r.kq !== null);
    if (!done.length) return empty(el, 'Chưa đủ dữ liệu để kiểm thử năm ' + yr + '.');
    el.replaceChildren();

    // ---- chỉ số tổng ----
    const bM = brier(done, (r) => r.p), bB = brier(done, (r) => r.base);
    const dir = done.filter((r) => Math.abs(r.p - 0.5) > 0.005); const hit = dir.filter((r) => (r.p > 0.5) === (r.kq === 1)).length;
    const upRate = d3.mean(done, (r) => r.kq);
    const sk = 1 - bM / bB;
    const kpis = mk('div', 'cards kt-kpis');
    const kpi = (l, v, n, cls) => { const c = mk('div', 'card kpi'); c.append(mk('div', 'label', l), mk('div', 'big ' + (cls || ''), v), mk('div', 'note', n)); return c; };
    kpis.append(
      kpi('Số dự báo đã chấm', String(done.length), R.length + ' tài sản × mỗi tuần · ' + (all.length - done.length) + ' đang chờ'),
      kpi('Đúng hướng', fmtP(hit / dir.length), hit + '/' + dir.length + ' lần. Tỷ lệ tăng thực tế: ' + fmtP(upRate), hit / dir.length > 0.5 ? 'up' : 'down'),
      kpi('Điểm Brier', so3(bM), (bM < 0.25 ? 'Tốt hơn' : 'Kém hơn') + ' đoán mò 50/50 (0,25)', bM < 0.25 ? 'up' : 'down'),
      kpi('So với chỉ đoán theo tỷ lệ tăng chung', (sk >= 0 ? '+' : '') + d3.format('.1%')(sk).replace('.', ','), sk > 0 ? 'Mô hình thêm được giá trị' : 'Mô hình chưa hơn cách đoán đơn giản nhất', sk > 0 ? 'up' : 'down'),
    );
    el.appendChild(kpis);

    // ---- dự báo kỳ tới ----
    if (yr === yearOf(today())) {
      const nx = R.map((r) => r.next).filter(Boolean);
      if (nx.length) {
        el.appendChild(mk('h3', '', 'Mô hình dự báo cho ' + HZ[hz].t + ' tới'));
        const g = mk('div', 'kt-next');
        nx.forEach((n) => {
          const c = mk('button', 'card kt-n'); c.type = 'button'; c.onclick = () => BT.openAsset(n.k);
          const p = mk('div', 'kt-p ' + (n.p > 0.52 ? 'up' : n.p < 0.48 ? 'down' : 'flat'), pctVN(n.p));
          const bar = mk('div', 'pbar'); const sp = mk('span'); sp.style.width = (n.p * 100) + '%'; bar.appendChild(sp);
          c.append(mk('b', '', nameOf(n.k)), p, mk('span', 'muted small', 'khả năng cao hơn ' + fmtNum(n.price)), bar, mk('span', 'muted small', STATE[n.st] + ' · tỷ lệ tăng chung ' + pctVN(n.base)));
          g.appendChild(c);
        });
        el.appendChild(g);
      }
    }

    // ---- độ tin cậy + theo tài sản ----
    const two = mk('div', 'two');
    const cal = mk('div', 'card'); cal.append(mk('h3', '', 'Nói 60% có đúng 60%?'), mk('p', 'note kt-sub', 'Mỗi cột: các lần mô hình đưa ra mức xác suất đó, và tỷ lệ giá thật sự tăng. Chấm càng sát đường chéo càng đáng tin.'));
    const ch = mk('div', 'chart kt-cal'); cal.appendChild(ch); two.appendChild(cal);
    const tb = mk('div', 'card tablewrap'); tb.appendChild(mk('h3', '', 'Theo từng tài sản'));
    const t = mk('table', 'tbl'); const th = mk('tr'); ['Tài sản', 'Số lần', 'Đúng hướng', 'Brier', 'Hơn đoán chung'].forEach((h, i) => th.appendChild(mk('th', i ? 'num' : '', h)));
    const thead = mk('thead'); thead.appendChild(th); const tbd = mk('tbody');
    R.forEach((r) => {
      const L = r.rows.filter((x) => x.kq !== null); if (!L.length) return;
      const D = L.filter((x) => Math.abs(x.p - 0.5) > 0.005); const h = D.filter((x) => (x.p > 0.5) === (x.kq === 1)).length;
      const b = brier(L, (x) => x.p), s2 = 1 - b / brier(L, (x) => x.base);
      const tr = mk('tr'); const nm = mk('td'); const a = mk('button', 'linkish', nameOf(L[0].k)); a.type = 'button'; a.onclick = () => BT.openAsset(L[0].k); nm.appendChild(a);
      tr.append(nm, mk('td', 'num', String(L.length)), mk('td', 'num ' + (D.length && h / D.length > 0.5 ? 'up' : 'down'), D.length ? fmtP(h / D.length) : '—'), mk('td', 'num ' + (b < 0.25 ? 'up' : 'down'), so3(b)), mk('td', 'num ' + (s2 > 0 ? 'up' : 'down'), (s2 >= 0 ? '+' : '') + d3.format('.1%')(s2).replace('.', ',')));
      tbd.appendChild(tr);
    });
    t.append(thead, tbd); tb.appendChild(t); two.appendChild(tb); el.appendChild(two);
    drawCal(ch, done);

    // ---- từng dự báo ----
    el.appendChild(mk('h3', '', 'Từng dự báo'));
    const fl = mk('div', 'chips small'); el.appendChild(fl);
    chips(fl, [['all', 'Tất cả'], ...R.filter((r) => r.rows.length).map((r) => [r.rows[0].k, nameOf(r.rows[0].k)])], fA, (v) => { fA = v; nShow = 12; render(); });
    const L = all.filter((r) => fA === 'all' || r.k === fA).sort((a, b) => b.day - a.day || KEYS.indexOf(a.k) - KEYS.indexOf(b.k));
    const w = mk('div', 'card tablewrap'); const tt = mk('table', 'tbl kt-tbl'); const h2 = mk('tr');
    ['Ngày', 'Dự báo', 'Xác suất tăng', 'Thực tế', 'Kết quả'].forEach((h, i) => h2.appendChild(mk('th', i >= 2 && i < 4 ? 'num' : '', h)));
    const hd = mk('thead'); hd.appendChild(h2); const bd = mk('tbody');
    L.slice(0, nShow).forEach((r) => {
      const tr = mk('tr');
      const res = mk('td'); if (r.kq === null) res.appendChild(mk('span', 'tag', 'Chờ ' + fmtDay(r.han).slice(0, 5)));
      else if (Math.abs(r.p - 0.5) <= 0.005) res.appendChild(mk('span', 'tag', '50/50'));
      else { const ok = (r.p > 0.5) === (r.kq === 1); res.appendChild(mk('span', 'res ' + (ok ? 'up' : 'down'), ok ? 'Đúng' : 'Sai')); }
      tr.append(mk('td', '', fmtDay(r.day).slice(0, 5)), mk('td', '', nameOf(r.k) + ' cao hơn ' + fmtNum(r.price) + ' vào ' + fmtDay(r.han).slice(0, 5)), mk('td', 'num', pctVN(r.p)),
        mk('td', 'num ' + (r.chg === null ? '' : r.chg > 0 ? 'up' : 'down'), r.chg === null ? '—' : fmtPct(r.chg, 1)), res);
      bd.appendChild(tr);
    });
    tt.append(hd, bd); w.appendChild(tt); el.appendChild(w);
    if (L.length > nShow) { const b = mk('button', 'btn ghost more', 'Xem thêm (' + (L.length - nShow) + ')'); b.type = 'button'; b.onclick = () => { nShow += 30; render(); }; el.appendChild(b); }
  }

  function drawCal(el, L) {
    if (!el.isConnected) return; const w = el.clientWidth || 360, h = 240, m = { t: 12, r: 12, b: 34, l: 40 };
    const bins = d3.range(0.3, 0.71, 0.05).map((a) => ({ a, b: a + 0.05 }));
    const B = bins.map((x) => { const r = L.filter((v) => v.p >= x.a - 1e-9 && v.p < x.b - 1e-9); return { ...x, n: r.length, p: r.length ? d3.mean(r, (v) => v.p) : null, y: r.length ? d3.mean(r, (v) => v.kq) : null }; }).filter((x) => x.n >= 5); // bỏ mức quá ít lần, dễ gây hiểu lầm
    const lo = Math.min(0.3, d3.min(L, (v) => v.p)), hi = Math.max(0.7, d3.max(L, (v) => v.p));
    const x = d3.scaleLinear().domain([lo, hi]).range([m.l, w - m.r]); const y = d3.scaleLinear().domain([0, 1]).range([h - m.b, m.t]);
    const nMax = d3.max(B, (b) => b.n) || 1;
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Biểu đồ độ tin cậy của xác suất dự báo');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('line').attr('x1', x(lo)).attr('y1', y(lo)).attr('x2', x(hi)).attr('y2', y(hi)).attr('stroke', css('--axis')).attr('stroke-dasharray', '4 3');
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(d3.format('.0%')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('.0%')).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('text').attr('x', (m.l + w - m.r) / 2).attr('y', h - 2).attr('text-anchor', 'middle').text('Xác suất mô hình đưa ra');
    const tip = mk('div', 'tip'); tip.hidden = true; el.appendChild(tip);
    svg.append('g').selectAll('circle').data(B).join('circle').attr('cx', (b) => x(b.p)).attr('cy', (b) => y(b.y)).attr('r', (b) => 4 + 8 * Math.sqrt(b.n / nMax))
      .attr('fill', css('--c1')).attr('fill-opacity', 0.75).attr('stroke', css('--panel')).attr('stroke-width', 1.5)
      .on('pointerenter', (ev, b) => { tip.replaceChildren(mk('b', '', 'Mô hình nói khoảng ' + pctVN(b.p)), mk('div', '', 'Thực tế tăng ' + pctVN(b.y) + ' (' + b.n + ' lần)')); tip.hidden = false; tip.style.left = Math.max(0, Math.min(x(b.p) - 70, w - 160)) + 'px'; tip.style.top = Math.max(0, y(b.y) - 56) + 'px'; })
      .on('pointerleave', () => { tip.hidden = true; });
  }

  BT.on('hist', render);
  BT.on('live', () => { if (BT.view === 'su-kien') render(); });
  BT.on('resize', () => { if (BT.view === 'su-kien') render(); });
  BT.on('theme', render);
  BT.on('view', () => { if (BT.view === 'su-kien') render(); });
  render();
})();
