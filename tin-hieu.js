// Mục "Tín hiệu mua" trong trang Chiến lược: dò 5 tín hiệu kỹ thuật kinh điển trên giá đóng cửa hằng ngày,
// rồi kiểm lại trong 6 năm: mỗi lần tín hiệu xuất hiện, sau 30 ngày giá lên hay xuống, so với mua vào một ngày bất kỳ.
// Phần tính toán (TH) không cần trình duyệt để chạy thử bằng Node; phần giao diện chỉ chạy khi có BT.
(function (root) {
  'use strict';
  const HOLD = 30; // số ngày giữ sau tín hiệu
  const GAP = 10; // hai lần cùng tín hiệu phải cách nhau ít nhất 10 phiên mới tính là lần mới
  const NOW = 10; // tín hiệu xuất hiện trong 10 phiên gần nhất thì coi là "đang có"
  const SIGNALS = [
    { id: 'ma200', ten: 'Vượt lên đường MA200', mo_ta: 'Giá đóng cửa vượt từ dưới lên trên đường trung bình 200 phiên: thường coi là bắt đầu xu hướng tăng dài.' },
    { id: 'gold', ten: 'Giao cắt vàng', mo_ta: 'Đường MA50 cắt lên trên MA200: xu hướng trung hạn chuyển sang tăng.' },
    { id: 'rsi', ten: 'RSI bật lên từ vùng quá bán', mo_ta: 'RSI 14 phiên từng xuống dưới 30 rồi vượt lại lên trên 30: bị bán quá mức và bắt đầu hồi.' },
    { id: 'hi52', ten: 'Lập đỉnh 52 tuần', mo_ta: 'Giá đóng cửa cao nhất 1 năm: theo trường phái đà tăng, giá mạnh thường còn mạnh.' },
    { id: 'dip', ten: 'Giảm 20% từ đỉnh', mo_ta: 'Lần đầu giá rơi quá 20% so với đỉnh 1 năm: kiểu "mua khi người khác sợ hãi".' }
  ];

  const sma = (c, n) => { const o = new Array(c.length).fill(null); let s = 0; for (let i = 0; i < c.length; i++) { s += c[i]; if (i >= n) s -= c[i - n]; if (i >= n - 1) o[i] = s / n; } return o; };
  function rsi(c, n = 14) { // RSI kiểu Wilder
    const o = new Array(c.length).fill(null); let g = 0, l = 0;
    for (let i = 1; i < c.length; i++) {
      const ch = c[i] - c[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0);
      if (i <= n) { g += up / n; l += dn / n; if (i === n) o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l); continue; }
      g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return o;
  }

  // các ngày (chỉ số) mà từng tín hiệu xuất hiện
  function events(c) {
    const n = c.length, m50 = sma(c, 50), m200 = sma(c, 200), r = rsi(c), ev = {};
    SIGNALS.forEach((s) => { ev[s.id] = []; });
    let wasLow = false, armed = true;
    for (let i = 1; i < n; i++) {
      if (m200[i - 1] !== null && c[i - 1] < m200[i - 1] && c[i] > m200[i]) ev.ma200.push(i);
      if (m200[i - 1] !== null && m50[i - 1] < m200[i - 1] && m50[i] > m200[i]) ev.gold.push(i);
      if (r[i] !== null && r[i] < 30) wasLow = true;
      if (r[i - 1] !== null && wasLow && r[i - 1] <= 30 && r[i] > 30) { ev.rsi.push(i); wasLow = false; }
      if (i >= 250) {
        let top = -Infinity; for (let j = i - 250; j < i; j++) if (c[j] > top) top = c[j];
        if (c[i] > top) ev.hi52.push(i);
        const dd = c[i] / Math.max(top, c[i]) - 1;
        if (dd <= -0.2 && armed) { ev.dip.push(i); armed = false; }
        if (dd > -0.1) armed = true; // hồi lại gần đỉnh thì lần giảm 20% sau mới tính là lần mới
      }
    }
    // gộp các lần quá sát nhau thành một
    for (const k in ev) { const out = []; ev[k].forEach((i) => { if (!out.length || i - out[out.length - 1] >= GAP) out.push(i); }); ev[k] = out; }
    return ev;
  }

  // lời/lỗ sau HOLD ngày kể từ ngày chỉ số i (null nếu chưa đủ thời gian)
  function fwd(d, c, i) {
    const target = d[i] + HOLD; let j = i; while (j < d.length && d[j] < target) j++;
    return j < d.length ? c[j] / c[i] - 1 : null;
  }
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

  // h = { d: [ngày], c: [giá] } -> thống kê từng tín hiệu + mốc "mua ngày bất kỳ"
  function analyze(h) {
    const { d, c } = h, n = c.length; if (n < 260) return null;
    const ev = events(c);
    const all = []; for (let i = 200; i < n; i++) { const r = fwd(d, c, i); if (r !== null) all.push(r); }
    const base = { n: all.length, win: avg(all.map((r) => (r > 0 ? 1 : 0))), ret: avg(all) };
    const sig = SIGNALS.map((s) => {
      const rs = ev[s.id].map((i) => fwd(d, c, i)).filter((r) => r !== null);
      const last = ev[s.id][ev[s.id].length - 1];
      return { id: s.id, n: rs.length, win: avg(rs.map((r) => (r > 0 ? 1 : 0))), ret: avg(rs), last: last === undefined ? null : last,
        active: last !== undefined && last >= n - NOW, lastDay: last === undefined ? null : d[last], age: last === undefined ? null : n - 1 - last };
    });
    return { base, sig };
  }

  // so với mua ngày bất kỳ: 'tot' từng hiệu quả, 'kem' từng kém, 'thuong' không hơn, 'it' quá ít lần để kết luận
  function verdict(s, base) {
    if (!s.n || s.n < 5) return 'it';
    if (s.win - base.win >= 0.1 && s.ret > base.ret) return 'tot';
    if (s.win - base.win <= -0.1 || s.ret < base.ret - 0.02) return 'kem';
    return 'thuong';
  }

  const TH = { SIGNALS, HOLD, sma, rsi, events, analyze, verdict };
  if (typeof module !== 'undefined' && module.exports) { module.exports = TH; return; }
  root.KTTinHieu = TH;
  if (!root.BT) return;

  // ---------- giao diện ----------
  const { $, mk, fmtPct, fmtDay, A, S, DAY } = root.BT;
  const KEYS = ['vnindex', 'vn30', 'spx', 'ndx', 'dji', 'n225', 'hsi', 'xau', 'xag', 'wti', 'tlt', 'nvda', 'btc', 'eth'];
  const STOCKS = ['FPT', 'VCB', 'HPG', 'MWG', 'VNM', 'SSI', 'MBB', 'TCB'];
  const VERD = { tot: ['Từng hiệu quả', 'up'], kem: ['Từng kém hơn', 'down'], thuong: ['Không hơn mua bừa', 'muted'], it: ['Quá ít lần', 'muted'] };
  const sname = (id) => SIGNALS.find((s) => s.id === id).ten;
  const stockHist = {}; let stockReq = null;
  const name = (k) => (A[k] && A[k].n) || k;

  // lịch sử kèm giá hôm nay (bỏ qua nếu giá hiện tại cũ hơn lịch sử)
  function seriesOf(k) {
    const h = S.hist && S.hist[k] ? S.hist[k] : stockHist[k]; if (!h || !h.d.length) return null;
    const d = h.d.slice(), c = h.c.slice(); const l = S.L && S.L[k];
    if (l && typeof l.price === 'number' && l.t) {
      const ld = Math.floor(l.t / DAY);
      if (ld > d[d.length - 1]) { d.push(ld); c.push(l.price); } else if (ld === d[d.length - 1]) c[c.length - 1] = l.price;
    }
    return { d, c };
  }

  function loadStocks() {
    if (stockReq) return stockReq;
    stockReq = Promise.allSettled(STOCKS.map((k) => fetch('/api/history?k=' + k).then((r) => r.json()).then((j) => { if (j.s && j.s[k]) stockHist[k] = j.s[k]; })));
    return stockReq;
  }

  function render() {
    if (!S.hist || !$('th-now')) return;
    const rows = [];
    [...KEYS, ...STOCKS].forEach((k) => { const s = seriesOf(k); const a = s && analyze(s); if (a) rows.push({ k, a }); });
    if (!rows.length) return;

    // đang có tín hiệu
    const act = []; rows.forEach(({ k, a }) => a.sig.filter((s) => s.active).forEach((s) => act.push({ k, a, s, v: verdict(s, a.base) })));
    const ord = { tot: 0, thuong: 1, it: 2, kem: 3 }; act.sort((x, y) => ord[x.v] - ord[y.v] || (y.s.win || 0) - (x.s.win || 0));
    const tb = $('th-now');
    if (!act.length) tb.replaceChildren((() => { const tr = mk('tr'); const td = mk('td', 'muted', 'Hôm nay chưa tài sản nào có tín hiệu mua trong 10 phiên gần nhất (khoảng 2 tuần).'); td.colSpan = 8; tr.appendChild(td); return tr; })());
    else tb.replaceChildren(...act.map(({ k, a, s, v }) => {
      const tr = mk('tr', 'click'); tr.onclick = () => root.BT.openAsset(k);
      tr.append(mk('td', 'ma', name(k)), mk('td', '', sname(s.id)), mk('td', 'muted', s.age === 0 ? 'Hôm nay' : s.age + ' phiên trước'),
        mk('td', 'num', String(s.n)), mk('td', 'num', s.n ? d3.format('.0%')(s.win) : '—'), mk('td', 'num ' + (s.ret > 0 ? 'up' : s.ret < 0 ? 'down' : ''), s.n ? fmtPct(s.ret, 1) : '—'),
        mk('td', 'num muted', d3.format('.0%')(a.base.win) + ' · ' + fmtPct(a.base.ret, 1)), mk('td', 'num ' + VERD[v][1], VERD[v][0]));
      return tr;
    }));

    // bảng tổng: mỗi tín hiệu từng đúng bao nhiêu với từng tài sản
    const hh = mk('tr'); hh.append(mk('th', '', 'Tài sản'), mk('th', 'num', 'Mua ngày bất kỳ'), ...SIGNALS.map((s) => mk('th', 'num', s.ten)));
    $('th-all-head').replaceChildren(hh);
    $('th-all').replaceChildren(...rows.map(({ k, a }) => {
      const tr = mk('tr', 'click'); tr.onclick = () => root.BT.openAsset(k);
      tr.append(mk('td', 'ma', name(k)), mk('td', 'num muted', d3.format('.0%')(a.base.win)));
      a.sig.forEach((s) => {
        const v = verdict(s, a.base); const td = mk('td', 'num cell th-' + v);
        td.textContent = s.n ? d3.format('.0%')(s.win) : '—'; td.appendChild(mk('small', '', s.n ? ' ' + s.n + ' lần' : ''));
        td.title = s.n ? `${s.n} lần, sau ${HOLD} ngày lời trung bình ${fmtPct(s.ret, 1)}` + (s.lastDay ? `. Lần gần nhất ${fmtDay(s.lastDay)}` : '') : 'Chưa xuất hiện';
        if (s.active) td.classList.add('on'); tr.appendChild(td);
      });
      return tr;
    }));
    $('th-list').replaceChildren(...SIGNALS.map((s) => { const c = mk('div', 'card'); c.append(mk('b', '', s.ten), mk('div', 'note', s.mo_ta)); return c; }));
  }

  root.BT.on('hist', render); root.BT.on('live', () => { if (root.BT.view === 'chien-luoc') render(); });
  render(); loadStocks().then(render);
})(typeof window !== 'undefined' ? window : this);
