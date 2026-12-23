// Mục "Tín hiệu mua" trong trang Chiến lược: dò 5 tín hiệu kỹ thuật kinh điển trên giá đóng cửa hằng ngày,
// rồi kiểm lại trong 6 năm: mỗi lần tín hiệu xuất hiện, sau 30 ngày giá lên hay xuống, so với mua vào một ngày bất kỳ.
// Phần tính toán (TH) không cần trình duyệt để chạy thử bằng Node; phần giao diện chỉ chạy khi có BT.
(function (root) {
  'use strict';
  let HOLD = 30; // số ngày giữ sau tín hiệu, đổi được ở giao diện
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

  // ---------- nhãn theo luật cố định, giống nhau cho mọi tài sản ----------
  // Đã thử chấm theo tín hiệu "từng hiệu quả" riêng từng tài sản: kiểm đi tới từng ngày thì không hơn mua bừa, nên bỏ.
  // Giữ luật đơn giản, kiểm trên 22 tài sản, 6 năm: RSI dưới 30 thì 30 ngày sau giá cao hơn ~61% số lần (mua bừa ~53%).
  const LABELS = [
    { id: 'manh', ten: 'Tín hiệu mua mạnh', cls: 'up', luat: 'RSI 14 phiên dưới 30: bị bán quá mức' },
    { id: 'mua', ten: 'Tín hiệu mua', cls: 'up', luat: 'Giá trên đường MA200: đang trong xu hướng tăng' },
    { id: 'cho', ten: 'Chờ', cls: 'muted', luat: 'Giá dưới MA200 và chưa bị bán quá mức' }
  ];

  function rate(h) {
    const { d, c } = h, n = c.length; if (n < 260) return null;
    const m200 = sma(c, 200), r = rsi(c);
    const lab = c.map((x, i) => (m200[i] === null || r[i] === null ? null : r[i] < 30 ? 'manh' : x > m200[i] ? 'mua' : 'cho'));
    const raw = {}; LABELS.forEach((l) => { raw[l.id] = []; }); const all = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      if (j < i) j = i; while (j < n && d[j] < d[i] + HOLD) j++;
      if (j >= n) break; if (!lab[i]) continue;
      const x = c[j] / c[i] - 1; raw[lab[i]].push(x); all.push(x);
    }
    const sum = (a) => ({ n: a.length, win: avg(a.map((x) => (x > 0 ? 1 : 0))), ret: avg(a) });
    const perf = {}; LABELS.forEach((l) => { perf[l.id] = sum(raw[l.id]); });
    return { now: lab[n - 1], rsi: r[n - 1], ma: m200[n - 1], price: c[n - 1], perf, base: sum(all), raw, rawAll: all, lab, d };
  }

  const TH = { SIGNALS, LABELS, sma, rsi, events, analyze, verdict, rate, setHold: (h) => { HOLD = h; } };
  if (typeof module !== 'undefined' && module.exports) { module.exports = TH; return; }
  root.KTTinHieu = TH;
  if (!root.BT) return;

  // ---------- giao diện ----------
  const BT = root.BT;
  const { $, mk, fmtPct, fmtDay, fmtNum, fmtVnd, store, A, S, DAY } = BT;
  const KEYS = ['vnindex', 'vn30', 'spx', 'ndx', 'dji', 'n225', 'hsi', 'xau', 'xag', 'wti', 'tlt', 'nvda', 'btc', 'eth'];
  // rổ VN30
  const STOCKS = ['ACB', 'BCM', 'BID', 'BVH', 'CTG', 'FPT', 'GAS', 'GVR', 'HDB', 'HPG', 'LPB', 'MBB', 'MSN', 'MWG', 'PLX', 'SAB', 'SHB', 'SSB', 'SSI', 'STB', 'TCB', 'TPB', 'VCB', 'VHM', 'VIB', 'VIC', 'VJC', 'VNM', 'VPB', 'VRE'];
  const HOLDS = { 30: '30 ngày', 91: '3 tháng', 182: '6 tháng' };
  const setH = (h) => { HOLD = HOLDS[h] ? +h : 91; };
  setH(store.get('th.hold', 91));
  const holdTxt = () => HOLDS[HOLD];
  const VERD = { tot: ['Từng hiệu quả', 'up'], kem: ['Từng kém hơn', 'down'], thuong: ['Không hơn mua bừa', 'muted'], it: ['Quá ít lần', 'muted'] };
  const sname = (id) => SIGNALS.find((s) => s.id === id).ten;
  const stockHist = {}, stockP = {};
  const name = (k) => (A[k] && A[k].n) || k;
  const pct0 = (x) => d3.format('.0%')(x);
  const LB = Object.fromEntries(LABELS.map((l) => [l.id, l]));
  // ô bảng kèm tên cột để hiện dạng thẻ trên điện thoại
  const td = (cls, text, l) => { const e = mk('td', cls, text); if (l) e.dataset.l = l; return e; };

  // lịch sử kèm giá hôm nay (bỏ qua nếu giá hiện tại cũ hơn lịch sử)
  function seriesOf(k) {
    const h = S.hist && S.hist[k] ? S.hist[k] : stockHist[k]; if (!h || !h.d.length) return null;
    const d = h.d.slice(), c = h.c.slice(); const l = S.L && S.L[k];
    const st = !l && BT.stock ? BT.stock(k) : null;
    const p = l && typeof l.price === 'number' ? l.price : st && st.gia > 0 ? st.gia : null;
    const t = l ? l.t : st ? S.vnData && S.vnData.t : null;
    if (p && typeof t === 'number') {
      const ld = Math.floor(t / DAY);
      if (ld > d[d.length - 1]) { d.push(ld); c.push(p); } else if (ld === d[d.length - 1]) c[c.length - 1] = p;
    }
    return { d, c };
  }

  // tải lịch sử một mã cổ phiếu (mỗi mã một lần)
  function loadOne(k) {
    if (S.hist && S.hist[k]) return Promise.resolve();
    return stockP[k] || (stockP[k] = fetch('/api/history?k=' + k).then((r) => r.json()).then((j) => { if (j.s && j.s[k]) stockHist[k] = j.s[k]; }).catch(() => { delete stockP[k]; }));
  }
  // tải rổ VN30, mỗi lúc 6 mã cho nhẹ
  let allP = null;
  function loadStocks() {
    if (allP) return allP;
    const q = STOCKS.slice(); const worker = () => (q.length ? loadOne(q.shift()).then(worker) : Promise.resolve());
    allP = Promise.all([1, 2, 3, 4, 5, 6].map(worker));
    return allP;
  }

  // dùng chung cho hồ sơ tài sản và cảnh báo
  BT.thRate = (k, h) => {
    const s = seriesOf(k);
    if (!s) { if (/^[A-Z0-9]{3,4}$/.test(k)) loadOne(k).then(() => { if (stockHist[k]) BT.emit('th'); }); return null; }
    const o = HOLD; if (h) HOLD = h; const r = rate(s); HOLD = o; return r;
  };
  BT.thHold = () => HOLD;
  BT.thSeries = seriesOf;
  BT.thKeys = () => [...KEYS, ...STOCKS];
  BT.thStocks = loadStocks;
  BT.thHoldTxt = holdTxt;

  // bảng dài: hiện n dòng đầu, nút Xem thêm / Thu gọn (nhớ trên máy này)
  const full = new Set(store.get('th.full', []));
  function limit(tb, n) {
    if (!tb) return;
    const id = tb.id, rows = [...tb.children], wrap = tb.closest('.tablewrap'); let b = $(id + '-more');
    rows.forEach((r, i) => { r.hidden = !full.has(id) && i >= n; });
    if (rows.length <= n) { if (b) b.remove(); return; }
    if (!b) {
      b = mk('button', 'linkish more-rows'); b.type = 'button'; b.id = id + '-more'; wrap.after(b);
      b.onclick = () => { if (full.has(id)) full.delete(id); else full.add(id); store.set('th.full', [...full]); limit(tb, n); if (!full.has(id)) wrap.scrollIntoView({ block: 'nearest' }); };
    }
    b.textContent = full.has(id) ? 'Thu gọn bảng' : 'Xem thêm ' + (rows.length - n) + ' dòng';
  }

  function renderRate(rated) {
    // thành tích chung của luật, gộp mọi tài sản
    const pool = { all: [] }; LABELS.forEach((l) => { pool[l.id] = []; });
    rated.forEach(({ r }) => { LABELS.forEach((l) => pool[l.id].push(...r.raw[l.id])); pool.all.push(...r.rawAll); });
    const st = (a) => ({ n: a.length, win: avg(a.map((x) => (x > 0 ? 1 : 0))), ret: avg(a) });
    const box = $('nh-perf');
    if (box) {
      const b = st(pool.all);
      box.replaceChildren(...LABELS.map((l) => {
        const p = st(pool[l.id]); const c = mk('div', 'nh-stat');
        c.append(mk('div', 'nh-lab ' + l.cls, l.ten), mk('div', 'nh-big', p.n ? pct0(p.win) : '—'),
          mk('div', 'note', `số lần giá cao hơn sau ${holdTxt()} (mua bừa ${pct0(b.win)}). Lời TB ${fmtPct(p.ret, 1)}, mua bừa ${fmtPct(b.ret, 1)}.`), mk('div', 'note', l.luat + '.'));
        return c;
      }));
    }
    const ord = { manh: 0, mua: 1, cho: 2 };
    const list = rated.slice().sort((x, y) => ord[x.r.now] - ord[y.r.now] || x.r.rsi - y.r.rsi);
    const tb = $('nh-tbl');
    if (tb) tb.replaceChildren(...list.map(({ k, r }) => {
      const l = LB[r.now], p = r.perf[r.now], gap = r.price / r.ma - 1;
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openAsset(k);
      tr.append(td('ma', name(k)), td('nh-lab ' + l.cls, l.ten),
        td('num', d3.format('.0f')(r.rsi), 'RSI'), td('num ' + (gap >= 0 ? 'up' : 'down'), fmtPct(gap, 1), 'So với MA200'),
        td('num', p.n ? pct0(p.win) : '—', 'Nhãn này từng lời'), td('num ' + (p.ret > 0 ? 'up' : p.ret < 0 ? 'down' : ''), p.n ? fmtPct(p.ret, 1) : '—', 'Lời TB'),
        td('num muted', p.n ? String(p.n) : '0', 'Số ngày có nhãn'), td('num muted', pct0(r.base.win) + ' · ' + fmtPct(r.base.ret, 1), 'Mua ngày bất kỳ'));
      return tr;
    }));
    limit(tb, 12);
    const cnt = $('nh-count'); if (cnt) cnt.textContent = String(list.length);
    // dòng tóm tắt ở trang Hôm nay
    const home = $('nh-home');
    if (home) {
      const by = (id) => list.filter((x) => x.r.now === id).map((x) => name(x.k));
      const m = by('manh'), u = by('mua');
      home.replaceChildren(mk('div', 'label', 'Tín hiệu mua theo luật'),
        mk('div', 'nh-home-main ' + (m.length ? 'up' : 'muted'), m.length ? 'Mua mạnh: ' + m.join(', ') : 'Chưa có tín hiệu mua mạnh'),
        mk('div', 'note', `Tín hiệu mua: ${u.length} trên ${list.length} tài sản. Chờ: ${list.length - m.length - u.length}.`));
      const a = mk('a', 'linkish', 'Xem chi tiết và thành tích của luật'); a.href = '#chien-luoc'; home.appendChild(a); home.hidden = false;
    }
  }

  // ---------- nhật ký: chấm thật từ ngày chốt luật ----------
  // Luật RSI<30 chốt ngày 09/12/2026, thời gian giữ 3 tháng chốt 23/12/2026. Mọi tín hiệu từ 09/12/2026 trở đi là dữ liệu
  // luật chưa từng thấy khi được chọn, nên kết quả ở đây là kiểm thật, không phải kiểm lại quá khứ. Không đổi START.
  const START = Date.UTC(2026, 11, 9) / DAY, KEEP = 91;
  function renderJournal(rated) {
    const tb = $('nk-tbl'); if (!tb) return;
    const now = Math.floor(Date.now() / DAY), out = [];
    rated.forEach(({ k }) => {
      // chỉ dùng giá đóng cửa đã chốt, không dùng giá đang chạy trong phiên
      const s = S.hist[k] || stockHist[k]; const r = s && rate(s); if (!r) return;
      let lastM = -1e9;
      r.lab.forEach((l, i) => {
        if (l !== 'manh') return;
        const fresh = i - lastM > 10; lastM = i; // cách lần Mua mạnh trước hơn 10 phiên mới là tín hiệu mới
        if (!fresh || r.d[i] < START) return;
        const p0 = s.c[i], due = r.d[i] + KEEP; let j = i; while (j < s.d.length && s.d[j] < due) j++;
        const done = j < s.d.length, p1 = done ? s.c[j] : s.c[s.c.length - 1];
        out.push({ k, d0: r.d[i], p0, p1, ret: p1 / p0 - 1, done, left: due - now, stock: !!stockHist[k] });
      });
    });
    out.sort((a, b) => b.d0 - a.d0);
    const done = out.filter((x) => x.done), ok = done.filter((x) => x.ret > 0);
    const avgAll = avg(out.map((x) => x.ret));
    $('nk-sum').replaceChildren(
      mk('div', 'nh-stat', ''), mk('div', 'nh-stat', ''), mk('div', 'nh-stat', ''));
    const [a, b, c] = $('nk-sum').children;
    a.append(mk('div', 'nh-lab', 'Tín hiệu đã ghi'), mk('div', 'nh-big', String(out.length)), mk('div', 'note', 'Từ ngày chốt luật 09/12/2026.'));
    b.append(mk('div', 'nh-lab', 'Đã đủ 3 tháng để chấm'), mk('div', 'nh-big', done.length ? ok.length + '/' + done.length + ' đúng' : '0'),
      mk('div', 'note', done.length ? 'Đúng nghĩa là giá sau 3 tháng cao hơn giá lúc có tín hiệu.' : 'Lần chấm đầu tiên: ' + (out.length ? fmtDay(d3.min(out, (x) => x.d0) + KEEP) : 'khi có tín hiệu đầu tiên') + '.'));
    c.append(mk('div', 'nh-lab', 'Lời/lỗ trung bình tới nay'), mk('div', 'nh-big ' + (avgAll > 0 ? 'up' : avgAll < 0 ? 'down' : ''), out.length ? fmtPct(avgAll, 1) : '—'),
      mk('div', 'note', 'Gồm cả tín hiệu chưa đủ 3 tháng, tính tới giá mới nhất.'));
    if (!out.length) { const tr = mk('tr'); const e = mk('td', 'muted', 'Chưa có tín hiệu Mua mạnh nào từ 09/12/2026.'); e.colSpan = 6; tr.appendChild(e); tb.replaceChildren(tr); return; }
    tb.replaceChildren(...out.map((x) => {
      const f = x.stock ? fmtVnd : fmtNum;
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openAsset(x.k);
      tr.append(td('ma', name(x.k)), td('', fmtDay(x.d0), 'Ngày có tín hiệu'), td('num', f(x.p0), 'Giá lúc đó'), td('num', f(x.p1), x.done ? 'Giá sau 3 tháng' : 'Giá đóng cửa mới nhất'),
        td('num ' + (x.ret > 0 ? 'up' : x.ret < 0 ? 'down' : ''), fmtPct(x.ret, 1), 'Lời/lỗ'),
        td('num ' + (x.done ? (x.ret > 0 ? 'up' : 'down') : 'muted'), x.done ? (x.ret > 0 ? 'Đúng' : 'Sai') : 'Chấm sau ' + Math.max(0, x.left) + ' ngày', 'Kết quả'));
      return tr;
    }));
    limit(tb, 10);
  }

  function render() {
    if (!S.hist || !$('th-now')) return;
    document.querySelectorAll('[data-hold]').forEach((e) => { e.textContent = holdTxt(); });
    const sel = $('nh-hold'); if (sel && +sel.value !== HOLD) sel.value = String(HOLD);
    const rows = [], rated = [];
    [...KEYS, ...STOCKS].forEach((k) => { const s = seriesOf(k); const a = s && analyze(s); if (a) rows.push({ k, a }); const r = s && rate(s); if (r && r.now) rated.push({ k, r }); });
    if (!rows.length) return;
    renderRate(rated); renderJournal(rated);

    // đang có tín hiệu
    const act = []; rows.forEach(({ k, a }) => a.sig.filter((s) => s.active).forEach((s) => act.push({ k, a, s, v: verdict(s, a.base) })));
    const ord = { tot: 0, thuong: 1, it: 2, kem: 3 }; act.sort((x, y) => ord[x.v] - ord[y.v] || (y.s.win || 0) - (x.s.win || 0));
    const tb = $('th-now');
    if (!act.length) tb.replaceChildren((() => { const tr = mk('tr'); const c = mk('td', 'muted', 'Hôm nay chưa tài sản nào có tín hiệu mua trong 10 phiên gần nhất (khoảng 2 tuần).'); c.colSpan = 8; tr.appendChild(c); return tr; })());
    else tb.replaceChildren(...act.map(({ k, a, s, v }) => {
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openAsset(k);
      tr.append(td('ma', name(k)), td('th-sig', sname(s.id)), td('muted', s.age === 0 ? 'Hôm nay' : s.age + ' phiên trước', 'Xuất hiện'),
        td('num', String(s.n), 'Số lần trong 6 năm'), td('num', s.n ? pct0(s.win) : '—', 'Lời sau ' + holdTxt()), td('num ' + (s.ret > 0 ? 'up' : s.ret < 0 ? 'down' : ''), s.n ? fmtPct(s.ret, 1) : '—', 'Lời TB'),
        td('num muted', pct0(a.base.win) + ' · ' + fmtPct(a.base.ret, 1), 'Mua ngày bất kỳ'), td('num ' + VERD[v][1], VERD[v][0], 'Đánh giá'));
      return tr;
    }));

    limit(tb, 10);

    // bảng tổng: mỗi tín hiệu từng đúng bao nhiêu với từng tài sản
    const hh = mk('tr'); hh.append(mk('th', '', 'Tài sản'), mk('th', 'num', 'Mua ngày bất kỳ'), ...SIGNALS.map((s) => mk('th', 'num', s.ten)));
    $('th-all-head').replaceChildren(hh);
    $('th-all').replaceChildren(...rows.map(({ k, a }) => {
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openAsset(k);
      tr.append(mk('td', 'ma', name(k)), mk('td', 'num muted', pct0(a.base.win)));
      a.sig.forEach((s) => {
        const v = verdict(s, a.base); const c = mk('td', 'num cell th-' + v);
        c.textContent = s.n ? pct0(s.win) : '—'; c.appendChild(mk('small', '', s.n ? ' ' + s.n + ' lần' : ''));
        c.title = s.n ? `${s.n} lần, sau ${holdTxt()} lời trung bình ${fmtPct(s.ret, 1)}` + (s.lastDay ? `. Lần gần nhất ${fmtDay(s.lastDay)}` : '') : 'Chưa xuất hiện';
        if (s.active) c.classList.add('on'); tr.appendChild(c);
      });
      return tr;
    }));
    limit($('th-all'), 12);
    $('th-list').replaceChildren(...SIGNALS.map((s) => { const c = mk('div', 'card'); c.append(mk('b', '', s.ten), mk('div', 'note', s.mo_ta)); return c; }));
  }

  const hs = $('nh-hold');
  if (hs) hs.addEventListener('change', () => { setH(hs.value); store.set('th.hold', HOLD); render(); BT.emit('th'); });
  BT.on('hist', render); BT.on('th', render); BT.on('live', () => { if (BT.view === 'chien-luoc') render(); });
  render(); loadStocks().then(() => { render(); BT.emit('th'); });
})(typeof window !== 'undefined' ? window : this);
