// Bản tin kinh tế – phần dùng chung: định dạng, trạng thái, danh mục tài sản, lịch sử giá.
// Các file market.js, strategy.js, learn.js, app.js dùng qua biến toàn cục BT.
(() => {
  d3.formatDefaultLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ' ₫'] });
  const $ = (id) => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const empty = (el, msg) => el.replaceChildren(mk('div', 'empty', msg || 'Chưa có dữ liệu.'));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('bt.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('bt.' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } },
  };

  const num = (s) => {
    if (s === undefined || s === null || s === '') return null;
    if (typeof s === 'number') return s;
    const t = String(s).trim(); const pct = t.endsWith('%');
    const n = Number(t.replace(/[%,\s]/g, ''));
    if (!isFinite(n)) return null;
    return pct ? n / 100 : n;
  };
  const dt = (s) => {
    const t = String(s || '').trim();
    let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (m) return new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T${(m[4] || '12').padStart(2, '0')}:${m[5] || '00'}:00+07:00`);
    m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4] || '12'}:${m[5] || '00'}:00+07:00`);
    return null;
  };
  const fmtNum = (v) => typeof v !== 'number' || !isFinite(v) ? '—' : (Math.abs(v) >= 1000 ? d3.format(',.2f')(v).replace(/,00$/, '') : d3.format(',.4~f')(Math.abs(v) >= 10 ? Math.round(v * 100) / 100 : v));
  const fmtVnd = (v) => typeof v === 'number' && isFinite(v) ? d3.format(',.0f')(v) : '—';
  const fmtPct = (v, p = 2) => typeof v === 'number' && isFinite(v) ? d3.format('+.' + p + '%')(v).replace('+0,00%', '0,00%') : '—';
  const fmtP = (v) => typeof v === 'number' ? d3.format('.0%')(v) : '—';
  const fmtTr = (v) => typeof v === 'number' && isFinite(v) ? d3.format(',.' + (Math.abs(v) >= 100 ? 1 : 2) + 'f')(v).replace(/,0+$/, '') + ' tr' : '—';
  const vnParts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const THU = { Mon: 'Thứ Hai', Tue: 'Thứ Ba', Wed: 'Thứ Tư', Thu: 'Thứ Năm', Fri: 'Thứ Sáu', Sat: 'Thứ Bảy', Sun: 'Chủ Nhật' };
  const THU_NGAN = { Mon: 'T2', Tue: 'T3', Wed: 'T4', Thu: 'T5', Fri: 'T6', Sat: 'T7', Sun: 'CN' };
  const fmtDT = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.hour}:${p.minute} ${p.day}/${p.month}`; };
  const fmtD = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.day}/${p.month}/${p.year}`; };
  const fmtDM = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.day}/${p.month}`; };
  const fmtHM = (d) => { const p = vnParts(d); return `${p.hour}:${p.minute}`; };
  const ago = (d) => {
    const s = (Date.now() - d) / 1000; if (s < 0) return 'vừa xong';
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' phút trước';
    if (s < 86400) return Math.round(s / 3600) + ' giờ trước';
    return Math.round(s / 86400) + ' ngày trước';
  };
  const until = (d) => {
    let s = Math.round((d - Date.now()) / 1000); if (s <= 0) return 'Đã diễn ra';
    const dd = Math.floor(s / 86400); s -= dd * 86400; const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60);
    return 'Còn ' + (dd ? dd + ' ngày ' + hh + ' giờ' : hh ? hh + ' giờ ' + mm + ' phút' : mm + ' phút');
  };
  const toast = (msg, btn, fn) => {
    const t = $('toast'); t.replaceChildren(mk('span', '', msg));
    if (btn) { const b = mk('button', '', btn); b.type = 'button'; b.onclick = () => { t.hidden = true; fn(); }; t.appendChild(b); }
    t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, btn ? 15000 : 3000);
  };
  const updown = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
  const arrow = (v) => (v > 0 ? '▲' : v < 0 ? '▼' : '');
  function chips(el, items, cur, fn) {
    el.replaceChildren(...items.map(([v, l]) => { const b = mk('button', 'chip' + (v === cur ? ' on' : ''), l); b.type = 'button'; b.onclick = () => fn(v); return b; }));
  }
  function hl(el, text, q) {
    if (!q) { el.textContent = text; return; }
    const low = text.toLowerCase(); let i = 0, j;
    while ((j = low.indexOf(q, i)) >= 0) { el.append(document.createTextNode(text.slice(i, j)), mk('mark', '', text.slice(j, j + q.length))); i = j + q.length; }
    el.append(document.createTextNode(text.slice(i)));
  }
  function link(text, url, cls) { const a = mk('a', cls || '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; }

  // ---------- danh mục tài sản ----------
  // g: nhóm hiển thị; usd: định giá bằng USD (quy được ra VND); inv: có thể đầu tư (dùng cho thống kê năm, chiến lược)
  const A = {
    vnindex: { n: 'VN-Index', s: 'VNI', g: 'vn', inv: true },
    vn30: { n: 'VN30', s: 'VN30', g: 'vn', inv: true },
    sjc: { n: 'Vàng SJC', s: 'SJC', g: 'vn' },
    nhan: { n: 'Vàng nhẫn 999.9', s: 'Nhẫn', g: 'vn' },
    vcb: { n: 'USD Vietcombank', s: 'USD', g: 'vn' },
    spx: { n: 'S&P 500', s: 'SPX', g: 'world', usd: true, inv: true },
    ndx: { n: 'Nasdaq', s: 'NDX', g: 'world', usd: true, inv: true },
    dji: { n: 'Dow Jones', s: 'DJI', g: 'world', usd: true, inv: true },
    n225: { n: 'Nikkei 225', s: 'JP', g: 'world', inv: true },
    hsi: { n: 'Hang Seng', s: 'HK', g: 'world', inv: true },
    nvda: { n: 'Nvidia', s: 'NVDA', g: 'world', usd: true, inv: true },
    xau: { n: 'Vàng thế giới', s: 'Au', g: 'hh', usd: true, inv: true },
    xag: { n: 'Bạc thế giới', s: 'Ag', g: 'hh', usd: true, inv: true },
    wti: { n: 'Dầu WTI', s: 'WTI', g: 'hh', usd: true, inv: true },
    btc: { n: 'Bitcoin', s: '₿', g: 'crypto', usd: true, inv: true },
    eth: { n: 'Ethereum', s: 'ETH', g: 'crypto', usd: true, inv: true },
    usdvnd: { n: 'USD/VND (liên NH)', s: '₫', g: 'fx', inv: true },
    dxy: { n: 'DXY (sức mạnh USD)', s: 'DXY', g: 'fx' },
    us10y: { n: 'Lợi suất 10 năm Mỹ', s: '10Y', g: 'fx' },
    tlt: { n: 'Trái phiếu Mỹ dài hạn', s: 'TLT', g: 'fx', usd: true, inv: true },
  };
  // tên trong Google Sheet → khóa
  const SHEET_KEY = { 'VN-Index': 'vnindex', 'Vàng thế giới': 'xau', 'Vàng SJC': 'sjc', 'Bạc thế giới': 'xag', Bitcoin: 'btc', Ethereum: 'eth', 'S&P 500': 'spx', Nasdaq: 'ndx', 'Dow Jones': 'dji', Nvidia: 'nvda', 'Nikkei 225': 'n225', 'Hang Seng': 'hsi', 'USD/VND': 'usdvnd', DXY: 'dxy', 'Lợi suất 10 năm Mỹ': 'us10y', 'Dầu WTI': 'wti' };

  const S = { brief: null, live: null, L: {}, hist: {}, fc: [], news: [], rss: [], sheetLatest: [] };

  // ---------- lịch sử giá: ngày = số ngày kể từ 1/1/1970 theo giờ VN ----------
  const DAY = 864e5;
  const today = () => Math.floor((Date.now() + 7 * 3600e3) / DAY);
  const dayDate = (d) => new Date(d * DAY);
  const fmtDay = (d) => { const x = dayDate(d); return String(x.getUTCDate()).padStart(2, '0') + '/' + String(x.getUTCMonth() + 1).padStart(2, '0') + '/' + x.getUTCFullYear(); };
  const yearOf = (d) => dayDate(d).getUTCFullYear();
  const monthOf = (d) => dayDate(d).getUTCMonth();
  const yearStart = (y) => Math.floor(Date.UTC(y, 0, 1) / DAY);

  // chuỗi giá có thêm giá trực tiếp của hôm nay ở cuối (nếu mới hơn)
  function series(k) {
    const h = S.hist[k]; if (!h) return null;
    const d = h.d.slice(), c = h.c.slice();
    const lv = S.L[k];
    if (lv && typeof lv.price === 'number' && lv.t) {
      const ld = Math.floor((lv.t + 7 * 3600e3) / DAY);
      if (ld > d[d.length - 1]) { d.push(ld); c.push(lv.price); } else if (ld === d[d.length - 1]) c[c.length - 1] = lv.price;
    }
    return { d, c };
  }
  // chỉ số phần tử cuối có ngày <= x
  const idxAt = (d, x) => { let lo = 0, hi = d.length - 1; if (x < d[0]) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d[m] <= x) lo = m; else hi = m - 1; } return lo; };
  const priceAt = (s, x) => { const i = idxAt(s.d, x); return i < 0 ? null : s.c[i]; };
  // chuỗi quy ra VND theo tỷ giá liên ngân hàng cùng ngày (tài sản USD)
  function seriesVnd(k) {
    const s = series(k); if (!s) return null;
    if (!A[k] || !A[k].usd) return s;
    const fx = series('usdvnd'); if (!fx) return null;
    const d = [], c = [];
    s.d.forEach((x, i) => { const f = priceAt(fx, x); if (f) { d.push(x); c.push(s.c[i] * f); } });
    return { d, c };
  }
  const lastPrice = (k) => { const l = S.L[k]; if (l && typeof l.price === 'number') return l.price; const h = S.hist[k]; return h ? h.c[h.c.length - 1] : null; };
  // lợi nhuận từ ngày x tới giá cuối
  const retFrom = (s, x) => { if (!s) return null; const i = idxAt(s.d, x); if (i < 0) return null; return s.c[s.c.length - 1] / s.c[i] - 1; };
  const mean = (a, i, n) => { if (i - n + 1 < 0) return null; let t = 0; for (let j = i - n + 1; j <= i; j++) t += a[j]; return t / n; };
  function trend(k) {
    const s = series(k); if (!s || s.c.length < 60) return null;
    const i = s.c.length - 1; const p = s.c[i]; const m20 = mean(s.c, i, 20), m50 = mean(s.c, i, 50);
    const r20 = p / s.c[i - 20] - 1;
    const t = p > m20 && m20 > m50 ? 'tang' : p < m20 && m20 < m50 ? 'giam' : 'ngang';
    return { t, r20, m20, m50, p, txt: { tang: 'Xu hướng tăng', giam: 'Xu hướng giảm', ngang: 'Đi ngang' }[t] };
  }

  // ---------- sự kiện giữa các file ----------
  const bus = {};
  const on = (ev, fn) => { (bus[ev] = bus[ev] || []).push(fn); };
  const emit = (ev) => (bus[ev] || []).forEach((fn) => { try { fn(); } catch (e) { console.error(ev, e); } });

  window.BT = {
    $, mk, empty, css, store, num, dt, fmtNum, fmtVnd, fmtPct, fmtP, fmtTr, vnParts, THU, THU_NGAN, fmtDT, fmtD, fmtDM, fmtHM, ago, until, toast,
    updown, arrow, chips, hl, link, A, SHEET_KEY, S, DAY, today, dayDate, fmtDay, yearOf, monthOf, yearStart, series, seriesVnd, idxAt, priceAt,
    lastPrice, retFrom, mean, trend, on, emit, PAL: ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7', '--c8', '--c9'],
  };
})();
