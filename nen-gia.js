// Mục "Nền giá, bùng nổ, test, pocket pivot" trong trang Chiến lược: dò mẫu hình trên giá + khối lượng cổ phiếu Việt Nam.
// Phần tính (NG) chạy được bằng Node để kiểm thành tích; phần giao diện chỉ chạy khi có BT.
// Dữ liệu một mã: { d: [ngày], o, h, l, c: [giá, đồng], v: [khối lượng] }.
(function (root) {
  'use strict';
  // luật cố định, chọn trên 4 năm đầu rồi kiểm trên 2 năm cuối (xem ghi chú trong CLAUDE.md)
  const P = {
    minBase: 30, maxBase: 120, // nền dài 30–120 phiên
    range: 0.2, // biên độ cao–thấp của nền tối đa 20%
    jump: 0.03, // phiên bùng nổ tăng ít nhất 3%
    volX: 1.5, // khối lượng phiên bùng nổ ít nhất 1,5 lần trung bình 50 phiên
    near: 0.03, // test: giá lùi về trong khoảng ±3% quanh đỉnh nền
    testWin: 20, // tìm test trong 20 phiên sau bùng nổ
    minValue: 1e9, // thanh khoản: giá trị giao dịch trung bình 20 phiên từ 1 tỷ đồng
  };

  const avgBack = (a, i, n) => { if (i - n < 0) return null; let s = 0; for (let j = i - n; j < i; j++) s += a[j]; return s / n; }; // trung bình n phiên trước i
  const sma = (a, i, n) => { if (i - n + 1 < 0) return null; let s = 0; for (let j = i - n + 1; j <= i; j++) s += a[j]; return s / n; };

  // nền giá dài nhất kết thúc ở phiên e: trả { L, top, low } hoặc null
  function baseAt(x, e) {
    let hi = -Infinity, lo = Infinity, best = null;
    for (let L = 1; L <= P.maxBase && e - L + 1 >= 0; L++) {
      const j = e - L + 1; hi = Math.max(hi, x.h[j]); lo = Math.min(lo, x.l[j]);
      if (hi / lo - 1 > P.range) break;
      if (L >= P.minBase) best = { L, top: hi, low: lo, from: j };
    }
    return best;
  }

  // dò mọi sự kiện trên một mã
  function scan(x) {
    const n = x.c.length, val = x.c.map((c, i) => c * x.v[i]);
    const ev = { bo: [], t1: [], t2: [], fail: [], pp: [] };
    for (let i = 60; i < n; i++) {
      const v50 = avgBack(x.v, i, 50), liq = avgBack(val, i, 20);
      if (!v50 || liq < P.minValue) continue;
      // pocket pivot: phiên tăng có khối lượng lớn hơn mọi phiên giảm trong 10 phiên trước, giá trên MA50, chưa xa MA10 quá 5%
      if (x.c[i] > x.c[i - 1]) {
        let maxDown = 0; for (let j = i - 10; j < i; j++) if (x.c[j] < x.c[j - 1]) maxDown = Math.max(maxDown, x.v[j]);
        const m50 = sma(x.c, i, 50), m10 = sma(x.c, i, 10);
        if (maxDown > 0 && x.v[i] > maxDown && x.c[i] > m50 && x.c[i] <= m10 * 1.05) ev.pp.push(i);
      }
      // bùng nổ: đóng cửa vượt đỉnh nền, tăng mạnh, khối lượng lớn
      const b = baseAt(x, i - 1);
      if (!b || x.c[i] <= b.top || x.c[i] / x.c[i - 1] - 1 < P.jump || x.v[i] < P.volX * v50) continue;
      if (ev.bo.length && i - ev.bo[ev.bo.length - 1].i < 10) continue;
      const bo = { i, top: b.top, low: b.low, L: b.L, from: b.from, volx: x.v[i] / v50, tests: [], fail: null };
      ev.bo.push(bo);
      // test: lùi về sát đỉnh nền với khối lượng thấp, không đóng cửa thủng nền; test 2 phải cách test 1 bằng một nhịp bật lên
      let bounced = true;
      for (let j = i + 1; j < n && j <= i + P.testWin; j++) {
        if (x.c[j] < bo.top * (1 - P.near)) { bo.fail = j; ev.fail.push(j); break; }
        const touch = x.l[j] <= bo.top * (1 + P.near) && x.v[j] < avgBack(x.v, j, 50);
        if (touch && bounced && bo.tests.length < 2) {
          // điểm mua: phiên sau đó đóng cửa vượt giá cao nhất của phiên test (trong 5 phiên)
          let k = j + 1; while (k < n && k <= j + 5 && x.c[k] <= x.h[j] && x.c[k] >= bo.top * (1 - P.near)) k++;
          const buy = k < n && k <= j + 5 && x.c[k] > x.h[j] ? k : null;
          bo.tests.push({ j, buy }); (bo.tests.length === 1 ? ev.t1 : ev.t2).push({ j, buy, bo });
          bounced = false;
        }
        if (x.c[j] > bo.top * (1 + 2 * P.near)) bounced = true;
      }
    }
    return ev;
  }

  // trạng thái hôm nay của một mã cho bảng quét
  function stageNow(x, ev) {
    const n = x.c.length, last = n - 1, out = [];
    const liq = avgBack(x.c.map((c, i) => c * x.v[i]), n, 20);
    if (liq < P.minValue) return { liq, out };
    const b = baseAt(x, last);
    if (b) {
      const v10 = avgBack(x.v, n, 10), vb = b.L > 10 ? (() => { let s = 0; for (let j = b.from; j <= last - 10; j++) s += x.v[j]; return s / (last - 10 - b.from + 1); })() : null;
      out.push({ st: 'nen', L: b.L, range: b.top / b.low - 1, dist: x.c[last] / b.top - 1, dry: vb ? v10 / vb : null, top: b.top });
    }
    const bo = ev.bo[ev.bo.length - 1];
    if (bo && last - bo.i <= P.testWin && !bo.fail) {
      const t = bo.tests;
      out.push({ st: t.length === 2 ? 't2' : t.length === 1 ? 't1' : 'bo', age: last - bo.i, top: bo.top, volx: bo.volx, gain: x.c[last] / bo.top - 1, buy: t.length && t[t.length - 1].buy !== null ? last - t[t.length - 1].buy : null });
    }
    const pp = ev.pp[ev.pp.length - 1];
    if (pp !== undefined && last - pp <= 2) out.push({ st: 'pp', age: last - pp });
    return { liq, out };
  }

  const NG = { P, scan, stageNow, baseAt };
  if (typeof module !== 'undefined' && module.exports) { module.exports = NG; return; }
  root.KTNenGia = NG;
  if (!root.BT) return;

  // ---------- giao diện ----------
  const BT = root.BT;
  const { $, mk, css, store, fmtVnd, fmtPct, fmtDay, dayDate, S, toast } = BT;
  const cache = {}; // mã -> dữ liệu 2 năm cho biểu đồ
  const st = { k: store.get('ng.k', 'FPT'), range: store.get('ng.r', 365), f: 'all' };
  const STAGE = { nen: 'Đang tích lũy', bo: 'Vừa bùng nổ', t1: 'Đang test lần 1', t2: 'Đang test lần 2', pp: 'Pocket pivot' };
  const ty = (v) => d3.format(',.1f')(v / 1e9) + ' tỷ';

  const get = (k, y) => fetch('/api/ohlc?k=' + k + '&y=' + y).then((r) => r.json()).then((j) => j.s || {});
  function load(k) {
    if (cache[k]) return Promise.resolve(cache[k]);
    return get(k, 2).then((s) => { if (s[k]) cache[k] = s[k]; return cache[k] || null; });
  }

  function detail(o) {
    if (o.st === 'nen') return 'Đang tích lũy ' + o.L + ' phiên, biên độ ' + d3.format('.0%')(o.range) + ', giá cách đỉnh nền ' + fmtPct(o.dist, 1)
      + (o.dry !== null ? ', khối lượng 10 phiên gần nhất bằng ' + d3.format('.0%')(o.dry) + ' trung bình nền' + (o.dry < 0.8 ? ' (đang cạn)' : '') : '') + '.';
    if (o.st === 'bo' || o.st === 't1' || o.st === 't2') return STAGE[o.st] + ': phá nền ' + (o.age === 0 ? 'hôm nay' : o.age + ' phiên trước') + ' với khối lượng gấp ' + d3.format('.1f')(o.volx)
      + ' lần trung bình, giá hiện ' + fmtPct(o.gain, 1) + ' so với đỉnh nền ' + fmtVnd(o.top) + (o.buy !== null ? ', có phiên bật lên sau test ' + (o.buy === 0 ? 'hôm nay' : o.buy + ' phiên trước') : '') + '.';
    if (o.st === 'pp') return 'Pocket pivot ' + (o.age === 0 ? 'hôm nay' : o.age + ' phiên trước') + '.';
    return '';
  }
  function describe(x, ev) {
    const { out, liq } = stageNow(x, ev);
    if (liq < P.minValue) return 'Thanh khoản 20 phiên chỉ ' + ty(liq || 0) + '/phiên, dưới mức 1 tỷ nên bộ dò bỏ qua.';
    return out.length ? out.map(detail).join(' ') : 'Hiện không ở giai đoạn nào: chưa có nền giá đủ chặt, không vừa bùng nổ, không có pocket pivot.';
  }

  // ---------- biểu đồ nến + khối lượng ----------
  function draw(host, x, ev) {
    host.replaceChildren();
    const n = x.c.length; let i0 = n - 1; while (i0 > 0 && x.d[i0 - 1] >= x.d[n - 1] - st.range) i0--;
    const I = d3.range(i0, n);
    const w = host.clientWidth || 700, m = { l: 62, r: 14 }, H1 = w < 500 ? 260 : 330, H2 = 90, gap = 16, y2t = 10 + H1 + gap, hh = y2t + H2 + 24;
    const X = d3.scaleBand().domain(I).range([m.l, w - m.r]).padding(0.25); const bw = X.bandwidth(); const cx = (i) => X(i) + bw / 2;
    const Y = d3.scaleLinear().domain([d3.min(I, (i) => x.l[i]) * 0.97, d3.max(I, (i) => x.h[i]) * 1.02]).nice().range([10 + H1, 10]);
    const Y2 = d3.scaleLinear().domain([0, d3.max(I, (i) => x.v[i]) || 1]).range([y2t + H2, y2t]);
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', hh).attr('role', 'img').attr('aria-label', 'Biểu đồ nến và khối lượng ' + st.k);
    const up = css('--up'), dn = css('--down'), grid = css('--grid'), axis = css('--axis'), muted = css('--muted'), acc = css('--c1');
    svg.append('g').selectAll('line').data(Y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', Y).attr('y2', Y).attr('stroke', grid);
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(Y).ticks(5).tickFormat((v) => d3.format(',.0f')(v)).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(Y2).ticks(2).tickFormat((v) => d3.format('.2~s')(v).replace('M', ' tr').replace('k', ' N')).tickSize(0)).call((g) => g.select('.domain').remove());
    const step = Math.max(1, Math.round(I.length / Math.max(2, Math.floor(w / 90))));
    svg.append('g').attr('transform', 'translate(0,' + (y2t + H2) + ')').call(d3.axisBottom(X).tickValues(I.filter((i, k) => k % step === 0)).tickFormat((i) => d3.timeFormat(st.range > 400 ? '%m/%Y' : '%d/%m')(dayDate(x.d[i]))).tickSizeOuter(0));
    // khung nền giá của các lần bùng nổ trong khung nhìn, và nền đang hình thành
    const boxes = ev.bo.filter((b) => b.i > i0).map((b) => ({ a: Math.max(b.from, i0), b: b.i - 1, lo: b.low, hi: b.top, done: true }));
    if (stageNow(x, ev).out.some((o) => o.st === 'nen')) { const b = baseAt(x, n - 1); if (b) boxes.push({ a: Math.max(b.from, i0), b: n - 1, lo: b.low, hi: b.top, done: false }); }
    boxes.forEach((b) => {
      svg.append('rect').attr('x', X(b.a)).attr('width', X(b.b) + bw - X(b.a)).attr('y', Y(b.hi)).attr('height', Y(b.lo) - Y(b.hi))
        .attr('fill', acc).attr('opacity', b.done ? 0.08 : 0.14).attr('stroke', acc).attr('stroke-dasharray', b.done ? null : '4 3');
    });
    // nến và cột khối lượng
    const g = svg.append('g');
    I.forEach((i) => {
      const col = x.c[i] >= x.o[i] ? up : dn;
      g.append('line').attr('x1', cx(i)).attr('x2', cx(i)).attr('y1', Y(x.h[i])).attr('y2', Y(x.l[i])).attr('stroke', col);
      g.append('rect').attr('x', X(i)).attr('width', bw).attr('y', Y(Math.max(x.o[i], x.c[i]))).attr('height', Math.max(1, Math.abs(Y(x.o[i]) - Y(x.c[i])))).attr('fill', col);
      g.append('rect').attr('x', X(i)).attr('width', bw).attr('y', Y2(x.v[i])).attr('height', y2t + H2 - Y2(x.v[i])).attr('fill', col).attr('opacity', 0.45);
    });
    // trung bình khối lượng 50 phiên
    const vm = I.filter((i) => i >= 50).map((i) => { let s = 0; for (let j = i - 50; j < i; j++) s += x.v[j]; return [cx(i), Y2(s / 50)]; });
    svg.append('path').attr('d', d3.line()(vm)).attr('fill', 'none').attr('stroke', muted).attr('stroke-width', 1.2).attr('stroke-dasharray', '4 3');
    // nhãn: B bùng nổ, T1 T2 test, × thất bại, chấm xanh bật lên sau test, hình thoi pocket pivot
    const lab = (i, t, col) => { if (i < i0) return; svg.append('text').attr('x', cx(i)).attr('y', Y(x.l[i]) + 15).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700).attr('fill', col).text(t); };
    ev.bo.forEach((b) => { lab(b.i, 'B', acc); b.tests.forEach((t, q) => lab(t.j, 'T' + (q + 1), css('--c3'))); if (b.fail) lab(b.fail, '×', dn); });
    const buys = ev.t1.concat(ev.t2).map((t) => t.buy).filter((i) => i !== null && i >= i0);
    svg.append('g').selectAll('circle').data(buys).join('circle').attr('cx', cx).attr('cy', (i) => Y(x.h[i]) - 8).attr('r', 3.5).attr('fill', up);
    svg.append('g').selectAll('path').data(ev.pp.filter((i) => i >= i0)).join('path').attr('d', d3.symbol(d3.symbolDiamond, 34)).attr('transform', (i) => 'translate(' + cx(i) + ',' + (Y2(x.v[i]) - 7) + ')').attr('fill', css('--c6'));
    // con trỏ
    const tip = mk('div', 'tip'); tip.hidden = true; host.appendChild(tip);
    const vl = svg.append('line').attr('y1', 10).attr('y2', y2t + H2).attr('stroke', axis).attr('stroke-dasharray', '3 3').style('display', 'none');
    svg.append('rect').attr('x', m.l).attr('y', 10).attr('width', w - m.l - m.r).attr('height', y2t + H2 - 10).attr('fill', 'transparent')
      .on('pointermove', (e) => {
        const [mx] = d3.pointer(e); const k = Math.max(0, Math.min(I.length - 1, Math.floor((mx - m.l) / X.step()))); const i = I[k];
        vl.attr('x1', cx(i)).attr('x2', cx(i)).style('display', null);
        let v50 = 0; if (i >= 50) { for (let j = i - 50; j < i; j++) v50 += x.v[j]; v50 /= 50; }
        const tags = [];
        ev.bo.forEach((b) => { if (b.i === i) tags.push('Bùng nổ khỏi nền ' + b.L + ' phiên'); b.tests.forEach((t, q) => { if (t.j === i) tags.push('Test lần ' + (q + 1)); if (t.buy === i) tags.push('Bật lên sau test ' + (q + 1)); }); if (b.fail === i) tags.push('Phá nền thất bại'); });
        if (ev.pp.includes(i)) tags.push('Pocket pivot');
        tip.replaceChildren(mk('b', '', fmtDay(x.d[i])), mk('div', '', 'Mở ' + fmtVnd(x.o[i]) + ' · Cao ' + fmtVnd(x.h[i])), mk('div', '', 'Thấp ' + fmtVnd(x.l[i]) + ' · Đóng ' + fmtVnd(x.c[i])),
          mk('div', '', 'Khối lượng ' + d3.format(',')(x.v[i]) + (v50 ? ' (' + d3.format('.1f')(x.v[i] / v50) + ' lần TB 50 phiên)' : '')), ...tags.map((t) => mk('div', 'up', t)));
        tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = (cx(i) + 14 + tw > w ? cx(i) - tw - 14 : cx(i) + 14) + 'px'; tip.style.top = '14px';
      })
      .on('pointerleave', () => { tip.hidden = true; vl.style('display', 'none'); });
  }

  let seq = 0;
  function render() {
    const host = $('ng-chart'); if (!host) return;
    document.querySelectorAll('#ng-range button').forEach((b) => b.classList.toggle('on', +b.dataset.v === st.range));
    $('ng-k').value = st.k;
    const my = ++seq;
    if (!cache[st.k]) host.replaceChildren(mk('div', 'empty', 'Đang tải giá và khối lượng ' + st.k + '…'));
    load(st.k).then((x) => {
      if (my !== seq) return;
      if (!x || x.c.length < 120) { host.replaceChildren(mk('div', 'empty', 'Không có đủ dữ liệu cho mã ' + st.k + '.')); $('ng-now').textContent = ''; return; }
      const ev = scan(x); draw(host, x, ev);
      $('ng-now').replaceChildren(mk('b', '', st.k + ': '), document.createTextNode(describe(x, ev)));
    }).catch(() => { if (my === seq) host.replaceChildren(mk('div', 'empty', 'Không tải được dữ liệu, thử lại sau.')); });
  }
  function show(k) { st.k = k; store.set('ng.k', k); render(); }
  BT.openNenGia = (k) => { show(k); const el = $('nen-gia'); if (el) { if (BT.unfold) BT.unfold(el); el.scrollIntoView(); setTimeout(() => el.scrollIntoView(), 900); } };

  // ---------- quét toàn sàn ----------
  let rows = null, scanning = false;
  const universe = () => (S.vnList || []).filter((x) => x.gt >= P.minValue).sort((a, b) => b.gt - a.gt).map((x) => x.ma);
  async function runScan() {
    if (scanning) return; const U = universe();
    if (!U.length) { toast('Chưa có danh sách cổ phiếu, thử lại sau ít giây.'); return; }
    scanning = true; rows = []; const btn = $('ng-scan'); btn.disabled = true;
    const batches = []; for (let i = 0; i < U.length; i += 15) batches.push(U.slice(i, i + 15)); // lô 15 mã: lô 40 bị Cloudflare cắt còn khoảng 10 mã
    let done = 0;
    const work = async () => {
      while (batches.length) {
        const b = batches.shift(); let s = {};
        try { s = await get(b.join(','), 1.2); } catch (e) { /* bỏ qua lô lỗi */ }
        b.forEach((k) => {
          const x = s[k]; if (!x || x.c.length < 120) return;
          const ev = scan(x); const { out, liq } = stageNow(x, ev);
          out.forEach((o) => rows.push({ k, o, liq, gia: x.c[x.c.length - 1] }));
        });
        done += b.length; $('ng-prog').textContent = 'Đã quét ' + done + '/' + U.length + ' mã…';
        renderRows();
      }
    };
    await Promise.all([work(), work(), work()]);
    scanning = false; btn.disabled = false; btn.textContent = 'Quét lại';
    $('ng-prog').textContent = 'Đã quét ' + U.length + ' mã có giá trị giao dịch hôm nay từ 1 tỷ đồng, lúc ' + d3.timeFormat('%H:%M')(new Date()) + '.';
    renderRows();
  }
  function renderRows() {
    const tb = $('ng-tbl'); if (!tb || !rows) return;
    const grp = (s) => (s === 't1' || s === 't2' ? 'test' : s);
    const cnt = {}; rows.forEach((r) => { cnt[grp(r.o.st)] = (cnt[grp(r.o.st)] || 0) + 1; });
    const F = [['all', 'Tất cả'], ['bo', 'Vừa bùng nổ'], ['test', 'Đang test'], ['pp', 'Pocket pivot'], ['nen', 'Đang tích lũy']];
    $('ng-filter').replaceChildren(...F.map(([v, l]) => { const b = mk('button', 'chip' + (st.f === v ? ' on' : ''), l + ' (' + (v === 'all' ? rows.length : cnt[v] || 0) + ')'); b.type = 'button'; b.onclick = () => { st.f = v; renderRows(); }; return b; }));
    const ord = { bo: 0, t1: 1, t2: 2, pp: 3, nen: 4 };
    const L = rows.filter((r) => st.f === 'all' || grp(r.o.st) === st.f)
      .sort((a, b) => ord[a.o.st] - ord[b.o.st] || (a.o.st === 'nen' ? b.o.dist - a.o.dist : b.liq - a.liq));
    if (!L.length) { const tr = mk('tr'); const c = mk('td', 'muted', scanning ? 'Đang quét…' : 'Không có mã nào ở giai đoạn này.'); c.colSpan = 5; tr.appendChild(c); tb.replaceChildren(tr); return; }
    const td = (c, t, l) => { const e = mk('td', c, t); if (l) e.dataset.l = l; return e; };
    tb.replaceChildren(...L.map((r) => {
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openNenGia(r.k);
      tr.append(td('ma', r.k), td('nh-lab ' + (r.o.st === 'nen' ? 'muted' : 'up'), STAGE[r.o.st]), td('ng-det', detail(r.o).replace(STAGE[r.o.st] + ': p', 'P')), td('num', fmtVnd(r.gia), 'Giá'), td('num muted', ty(r.liq), 'GTGD TB 20 phiên'));
      return tr;
    }));
  }

  // ---------- gắn sự kiện ----------
  const inp = $('ng-k');
  if (inp) {
    const go = () => { const k = inp.value.trim().toUpperCase(); if (/^[A-Z0-9]{3,4}$/.test(k)) show(k); };
    inp.addEventListener('change', go); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const fillList = () => { const dl = $('ng-list'); if (dl && S.vnList && !dl.children.length) dl.replaceChildren(...S.vnList.filter((x) => x.gt > 0).map((x) => { const o = mk('option'); o.value = x.ma; o.label = x.ten || ''; return o; })); };
    BT.on('vn', fillList); fillList();
    document.querySelectorAll('#ng-range button').forEach((b) => b.addEventListener('click', () => { st.range = +b.dataset.v; store.set('ng.r', st.range); render(); }));
    $('ng-scan').addEventListener('click', runScan);
    BT.on('resize', () => { if (BT.view === 'chien-luoc') render(); });
    BT.on('theme', render);
    render();
  }
})(typeof window !== 'undefined' ? window : this);
