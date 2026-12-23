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
    flat: 0.15, // nền phẳng: biên độ tối đa 15%
    vcpTh: 0.03, vcpMax: 0.35, vcpLast: 0.12, // VCP: nhịp tính từ 3%, nhịp đầu ≤35%, nhịp cuối ≤12%
    cupMin: 0.12, cupMax: 0.35, handleMax: 0.15, // cốc sâu 12–35%, tay cầm lùi tối đa 15%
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

  // mảng tính sẵn: trung bình khối lượng 50 phiên trước, MA10/50/200, đỉnh 250 phiên trước, giá trị giao dịch TB 20 phiên trước
  function pre(x) {
    if (x._p) return x._p;
    const n = x.c.length, v50 = Array(n).fill(null), liq = Array(n).fill(null), hi = Array(n).fill(null), ma = {};
    let sv = 0, sl = 0;
    for (let i = 0; i < n; i++) {
      if (i >= 50) v50[i] = sv / 50; sv += x.v[i]; if (i >= 50) sv -= x.v[i - 50];
      if (i >= 20) liq[i] = sl / 20; sl += x.c[i] * x.v[i]; if (i >= 20) sl -= x.c[i - 20] * x.v[i - 20];
      if (i >= 120) { let m = 0; for (let j = Math.max(0, i - 250); j < i; j++) if (x.h[j] > m) m = x.h[j]; hi[i] = m; }
    }
    [10, 50, 200].forEach((k) => { const a = Array(n).fill(null); let s = 0; for (let i = 0; i < n; i++) { s += x.c[i]; if (i >= k) s -= x.c[i - k]; if (i >= k - 1) a[i] = s / k; } ma[k] = a; });
    const p = { v50, liq, hi, ma }; Object.defineProperty(x, '_p', { value: p, enumerable: false }); return p;
  }
  const argmax = (a, i, j) => { let b = i; for (let k = i + 1; k <= j; k++) if (a[k] > a[b]) b = k; return b; };
  const argmin = (a, i, j) => { let b = i; for (let k = i + 1; k <= j; k++) if (a[k] < a[b]) b = k; return b; };

  // VCP: từ đỉnh gần nhất, các nhịp điều chỉnh nông dần (ít nhất 2 nhịp, nhịp đầu ≤35%, nhịp cuối ≤12%),
  // xu hướng lên (giá trên MA200, MA50 trên MA200), khối lượng 10 phiên gần nhất dưới trung bình 50 phiên.
  // Trả { pivot: đỉnh của nhịp cuối, d: [độ sâu từng nhịp], from } hoặc null
  function vcpAt(x, e) {
    const p = pre(x); const m50 = p.ma[50][e], m200 = p.ma[200][e];
    if (e < 120 || !m200 || x.c[e] < m200 || m50 < m200) return null;
    const a = argmax(x.h, Math.max(0, e - 100), e - 1);
    if (e - a < 15 || x.h[a] < 0.9 * (p.hi[e] || x.h[a])) return null;
    const Z = [{ t: 'h', i: a, p: x.h[a] }]; let ex = { t: 'l', i: a + 1, p: x.l[a + 1] };
    for (let j = a + 1; j <= e; j++) {
      const last = Z[Z.length - 1];
      if (ex.t === 'l') {
        if (x.h[j] > last.p) { Z[Z.length - 1] = { t: 'h', i: j, p: x.h[j] }; ex = { t: 'l', i: j, p: x.l[j] }; continue; }
        if (x.l[j] < ex.p) ex = { t: 'l', i: j, p: x.l[j] };
        else if (x.h[j] >= ex.p * (1 + P.vcpTh)) { Z.push(ex); ex = { t: 'h', i: j, p: x.h[j] }; }
      } else {
        if (x.l[j] < last.p) { Z[Z.length - 1] = { t: 'l', i: j, p: x.l[j] }; ex = { t: 'h', i: j, p: x.h[j] }; continue; }
        if (x.h[j] > ex.p) ex = { t: 'h', i: j, p: x.h[j] };
        else if (x.l[j] <= ex.p * (1 - P.vcpTh)) { Z.push(ex); ex = { t: 'l', i: j, p: x.l[j] }; }
      }
    }
    if (ex.t === 'l') Z.push(ex);
    const d = []; let pivot = null;
    for (let k = 0; k + 1 < Z.length; k++) if (Z[k].t === 'h' && Z[k + 1].t === 'l') { d.push(1 - Z[k + 1].p / Z[k].p); pivot = Z[k].p; }
    if (d.length < 2 || d[0] > P.vcpMax || d[d.length - 1] > P.vcpLast) return null;
    for (let k = 1; k < d.length; k++) if (d[k] >= d[k - 1]) return null;
    if (x.c[e] > pivot || x.c[e] < pivot * (1 - P.vcpLast)) return null;
    let s = 0; for (let j = e - 9; j <= e; j++) s += x.v[j];
    if (!p.v50[e] || s / 10 >= p.v50[e]) return null;
    return { pivot, d, from: a };
  }

  // cốc tay cầm: đáy cốc sâu 12–35%, dài 30–150 phiên, miệng phải cao 90–105% miệng trái, sau một đợt tăng ≥25%;
  // tay cầm 3–25 phiên, lùi 3–15%, nằm ở nửa trên cốc, khối lượng tay cầm dưới trung bình 50 phiên
  function cupAt(x, e) {
    const p = pre(x);
    if (e < 200) return null;
    const b = argmax(x.h, e - 25, e - 3);
    for (let j = b + 1; j <= e; j++) if (x.h[j] > x.h[b]) return null;
    const hl = x.l[argmin(x.l, b + 1, e)], hd = 1 - hl / x.h[b];
    if (hd < 0.03 || hd > P.handleMax) return null;
    const a = argmax(x.h, Math.max(0, b - 150), b - 30);
    const r = x.h[b] / x.h[a]; if (r < 0.9 || r > 1.05) return null;
    const m = argmin(x.l, a + 1, b - 1), depth = 1 - x.l[m] / x.h[a];
    if (depth < P.cupMin || depth > P.cupMax) return null;
    if (m < a + 0.2 * (b - a) || m > b - 0.2 * (b - a)) return null;
    const top = Math.max(x.h[a], x.h[b]); for (let j = a + 1; j < b; j++) if (x.h[j] > top) return null;
    if (hl < (x.h[a] + x.l[m]) / 2) return null;
    if (x.h[a] < 1.25 * x.l[argmin(x.l, Math.max(0, a - 120), a)]) return null;
    let s = 0; for (let j = b + 1; j <= e; j++) s += x.v[j];
    if (!p.v50[e] || s / (e - b) >= p.v50[e]) return null;
    return { pivot: x.h[b], a, b, m, depth, hd };
  }

  // dò mọi sự kiện trên một mã
  function scan(x) {
    const n = x.c.length, p = pre(x);
    const ev = { bo: [], t1: [], t2: [], fail: [], pp: [], vcp: [], cup: [], dv: [] };
    let dv = null; // hộp Darvas đang theo dõi: { tc: phiên đỉnh, top, ok: đỉnh đã giữ 3 phiên, lb: phiên đáy, bot }
    for (let i = 60; i < n; i++) {
      const v50 = p.v50[i], liq = p.liq[i];
      if (!v50 || liq < P.minValue) { dv = null; continue; }
      const bigVol = x.v[i] >= P.volX * v50;
      // pocket pivot: phiên tăng có khối lượng lớn hơn mọi phiên giảm trong 10 phiên trước, giá trên MA50, chưa xa MA10 quá 5%
      if (x.c[i] > x.c[i - 1]) {
        let maxDown = 0; for (let j = i - 10; j < i; j++) if (x.c[j] < x.c[j - 1]) maxDown = Math.max(maxDown, x.v[j]);
        if (maxDown > 0 && x.v[i] > maxDown && x.c[i] > p.ma[50][i] && x.c[i] <= p.ma[10][i] * 1.05) ev.pp.push(i);
      }
      // hộp Darvas: đỉnh mới 1 năm giữ được 3 phiên thành nóc hộp, đáy giữ được 3 phiên thành đáy hộp; vượt nóc với khối lượng lớn là phá hộp
      if (dv && dv.bot !== null && x.c[i] > dv.top && bigVol) {
        if (dv.top / dv.bot - 1 <= P.range && (!ev.dv.length || i - ev.dv[ev.dv.length - 1].i >= 10)) ev.dv.push({ i, top: dv.top, bot: dv.bot, from: dv.tc });
        dv = null;
      }
      if (p.hi[i] && x.h[i] >= p.hi[i] && (!dv || x.h[i] > dv.top)) dv = { tc: i, top: x.h[i], ok: false, lb: null, bot: null };
      else if (dv) {
        if (!dv.ok && i - dv.tc >= 3) { dv.ok = true; dv.lb = argmin(x.l, dv.tc + 1, i); }
        if (dv.ok) {
          if (dv.bot !== null && x.c[i] < dv.bot) dv = null;
          else {
            if (x.l[i] < x.l[dv.lb]) { dv.lb = i; dv.bot = null; }
            if (dv.bot === null && i - dv.lb >= 3) dv.bot = x.l[dv.lb];
          }
        }
      }
      if (!bigVol) continue;
      // VCP và cốc tay cầm: phiên đóng cửa vượt điểm mua với khối lượng lớn, mẫu hình phải có sẵn ở phiên trước
      const last = (a) => (a.length ? a[a.length - 1].i : -99);
      if (i - last(ev.vcp) >= 10) { const s = vcpAt(x, i - 1); if (s && x.c[i] > s.pivot) ev.vcp.push({ i, pivot: s.pivot, d: s.d, from: s.from }); }
      if (i - last(ev.cup) >= 10) { const s = cupAt(x, i - 1); if (s && x.c[i] > s.pivot) ev.cup.push(Object.assign({ i }, s)); }
      // bùng nổ khỏi nền: đóng cửa vượt đỉnh nền, tăng mạnh, khối lượng lớn; nền biên độ ≤15% gọi là nền phẳng
      const b = baseAt(x, i - 1);
      if (!b || x.c[i] <= b.top || x.c[i] / x.c[i - 1] - 1 < P.jump) continue;
      if (i - last(ev.bo) < 10) continue;
      const bo = { i, top: b.top, low: b.low, L: b.L, from: b.from, flat: b.top / b.low - 1 <= P.flat, volx: x.v[i] / v50, tests: [], fail: null };
      ev.bo.push(bo);
      // test: lùi về sát đỉnh nền với khối lượng thấp, không đóng cửa thủng nền; test 2 phải cách test 1 bằng một nhịp bật lên
      let bounced = true;
      for (let j = i + 1; j < n && j <= i + P.testWin; j++) {
        if (x.c[j] < bo.top * (1 - P.near)) { bo.fail = j; ev.fail.push(j); break; }
        const touch = x.l[j] <= bo.top * (1 + P.near) && x.v[j] < p.v50[j];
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
    ev.box = dv && dv.bot !== null ? { top: dv.top, bot: dv.bot, from: dv.tc } : null;
    return ev;
  }

  // các phiên có điểm mua theo mẫu hình: [{ loai, i, pivot }], dùng cho nhật ký và cảnh báo
  function entries(ev) {
    const L = [];
    ev.bo.forEach((b) => L.push({ loai: b.flat ? 'phang' : 'bo', i: b.i, pivot: b.top }));
    ev.t1.forEach((t) => { if (t.buy !== null) L.push({ loai: 't1', i: t.buy, pivot: t.bo.top }); });
    ev.t2.forEach((t) => { if (t.buy !== null) L.push({ loai: 't2', i: t.buy, pivot: t.bo.top }); });
    ev.vcp.forEach((v) => L.push({ loai: 'vcp', i: v.i, pivot: v.pivot }));
    ev.cup.forEach((v) => L.push({ loai: 'coc', i: v.i, pivot: v.pivot }));
    ev.dv.forEach((v) => L.push({ loai: 'dv', i: v.i, pivot: v.top }));
    ev.pp.forEach((i) => L.push({ loai: 'pp', i, pivot: null }));
    return L.sort((a, b) => a.i - b.i);
  }

  // trạng thái hôm nay của một mã cho bảng quét
  function stageNow(x, ev) {
    const n = x.c.length, last = n - 1, out = [], p = pre(x);
    const liq = p.liq[last] !== null ? (p.liq[last] * 20 - x.c[last - 20] * x.v[last - 20] + x.c[last] * x.v[last]) / 20 : null;
    if (!(liq >= P.minValue)) return { liq, out };
    const near = (pv) => x.c[last] / pv - 1;
    const bo = ev.bo[ev.bo.length - 1];
    if (bo && last - bo.i <= P.testWin && !bo.fail) {
      const t = bo.tests;
      out.push({ st: t.length === 2 ? 't2' : t.length === 1 ? 't1' : 'bo', age: last - bo.i, pivot: bo.top, flat: bo.flat, volx: bo.volx, gain: near(bo.top), buy: t.length && t[t.length - 1].buy !== null ? last - t[t.length - 1].buy : null });
    }
    [['vcp', ev.vcp, 'pivot'], ['coc', ev.cup, 'pivot'], ['dv', ev.dv, 'top']].forEach(([kind, a, key]) => {
      const e = a[a.length - 1];
      if (e && last - e.i <= 5) out.push({ st: 'pha', kind, age: last - e.i, pivot: e[key], volx: x.v[e.i] / p.v50[e.i], gain: near(e[key]) });
    });
    const v = vcpAt(x, last); if (v) out.push({ st: 'vcp', d: v.d, pivot: v.pivot, dist: near(v.pivot) });
    const c = cupAt(x, last); if (c) out.push({ st: 'coc', depth: c.depth, hd: c.hd, pivot: c.pivot, dist: near(c.pivot) });
    if (ev.box) out.push({ st: 'hop', top: ev.box.top, bot: ev.box.bot, pivot: ev.box.top, dist: near(ev.box.top) });
    const pp = ev.pp[ev.pp.length - 1];
    if (pp !== undefined && last - pp <= 2) out.push({ st: 'pp', age: last - pp });
    const b = baseAt(x, last);
    if (b) {
      const v10 = avgBack(x.v, n, 10), vb = b.L > 10 ? (() => { let s = 0; for (let j = b.from; j <= last - 10; j++) s += x.v[j]; return s / (last - 10 - b.from + 1); })() : null;
      out.push({ st: 'nen', L: b.L, range: b.top / b.low - 1, dist: near(b.top), dry: vb ? v10 / vb : null, pivot: b.top });
    }
    return { liq, out };
  }

  const NG = { P, pre, scan, stageNow, baseAt, vcpAt, cupAt, entries };
  if (typeof module !== 'undefined' && module.exports) { module.exports = NG; return; }
  root.KTNenGia = NG;
  if (!root.BT) return;

  // ---------- giao diện ----------
  const BT = root.BT;
  const { $, mk, css, store, fmtVnd, fmtPct, fmtDay, dayDate, S, toast } = BT;
  const cache = {}; // mã -> dữ liệu 2 năm cho biểu đồ
  const st = { k: store.get('ng.k', 'FPT'), range: store.get('ng.r', 365), f: 'all', ng: null, sort: null, dir: -1, them: store.get('ng.them', false) };
  // mặc định chỉ hiện phương pháp gốc (nền giá, bùng nổ, test, pocket pivot); VCP, cốc, Darvas, MA50/MA200 bật thêm khi cần
  const okSt = (s) => st.them || !['vcp', 'coc', 'hop', 'pha'].includes(s);
  const okLoai = (l) => st.them || !['vcp', 'coc', 'dv'].includes(l);
  const STAGE = { nen: 'Đang tích lũy', bo: 'Vừa bùng nổ', t1: 'Đang test lần 1', t2: 'Đang test lần 2', pp: 'Pocket pivot', vcp: 'VCP gần điểm mua', coc: 'Cốc tay cầm', hop: 'Trong hộp Darvas', pha: 'Vượt điểm mua' };
  const KIND = { vcp: 'VCP', coc: 'cốc tay cầm', dv: 'hộp Darvas' };
  const LOAI = { bo: 'Bùng nổ khỏi nền', phang: 'Bùng nổ khỏi nền phẳng', t1: 'Bật lên sau test 1', t2: 'Bật lên sau test 2', vcp: 'Vượt điểm mua VCP', coc: 'Vượt điểm mua cốc tay cầm', dv: 'Phá hộp Darvas', pp: 'Pocket pivot' };
  const ty = (v) => d3.format(',.1f')(v / 1e9) + ' tỷ';
  const pc0 = (v) => d3.format('.0%')(v);
  const khi = (age) => (age === 0 ? 'hôm nay' : age + ' phiên trước');

  const get = (k, y) => fetch('/api/ohlc?k=' + k + '&y=' + y).then((r) => r.json()).then((j) => j.s || {});
  function load(k) {
    if (cache[k]) return Promise.resolve(cache[k]);
    return get(k, 2).then((s) => { if (s[k]) cache[k] = s[k]; return cache[k] || null; });
  }
  // lấy nhiều mã theo lô 15 (lô 40 bị Cloudflare cắt còn khoảng 10 mã), 3 lô song song
  async function getMany(U, y, each) {
    const B = []; for (let i = 0; i < U.length; i += 15) B.push(U.slice(i, i + 15));
    const work = async () => { while (B.length) { const b = B.shift(); let s = {}; try { s = await get(b.join(','), y); } catch (e) { /* bỏ qua lô lỗi */ } each(b, s); } };
    await Promise.all([work(), work(), work()]);
  }

  function detail(o) {
    if (o.st === 'nen') return 'Đang tích lũy ' + o.L + ' phiên, biên độ ' + pc0(o.range) + ', giá cách đỉnh nền ' + fmtPct(o.dist, 1)
      + (o.dry !== null ? ', khối lượng 10 phiên gần nhất bằng ' + pc0(o.dry) + ' trung bình nền' + (o.dry < 0.8 ? ' (đang cạn)' : '') : '') + '.';
    if (o.st === 'bo' || o.st === 't1' || o.st === 't2') return STAGE[o.st] + ': phá ' + (o.flat ? 'nền phẳng ' : 'nền ') + khi(o.age) + ' với khối lượng gấp ' + d3.format('.1f')(o.volx)
      + ' lần trung bình, giá hiện ' + fmtPct(o.gain, 1) + ' so với đỉnh nền ' + fmtVnd(o.pivot) + (o.buy !== null ? ', có phiên bật lên sau test ' + khi(o.buy) : '') + '.';
    if (o.st === 'pha') return 'Vượt điểm mua ' + KIND[o.kind] + ' ' + khi(o.age) + ' với khối lượng gấp ' + d3.format('.1f')(o.volx) + ' lần trung bình, giá hiện ' + fmtPct(o.gain, 1) + ' so với điểm mua ' + fmtVnd(o.pivot) + '.';
    if (o.st === 'vcp') return 'VCP: ' + o.d.length + ' nhịp điều chỉnh nông dần (' + o.d.map(pc0).join(' → ') + '), khối lượng đang cạn, giá cách điểm mua ' + fmtVnd(o.pivot) + ' ' + fmtPct(o.dist, 1) + '.';
    if (o.st === 'coc') return 'Cốc tay cầm: cốc sâu ' + pc0(o.depth) + ', tay cầm lùi ' + pc0(o.hd) + ', giá cách điểm mua ' + fmtVnd(o.pivot) + ' ' + fmtPct(o.dist, 1) + '.';
    if (o.st === 'hop') return 'Trong hộp Darvas ' + fmtVnd(o.bot) + '–' + fmtVnd(o.top) + ', giá cách nóc hộp ' + fmtPct(o.dist, 1) + '.';
    if (o.st === 'pp') return 'Pocket pivot ' + khi(o.age) + '.';
    return '';
  }
  function describe(x, ev) {
    const { out, liq } = stageNow(x, ev);
    if (!(liq >= P.minValue)) return 'Thanh khoản 20 phiên chỉ ' + ty(liq || 0) + '/phiên, dưới mức 1 tỷ nên bộ dò bỏ qua.';
    const o2 = out.filter((o) => okSt(o.st));
    return o2.length ? o2.map(detail).join(' ') : 'Hiện không ở giai đoạn nào: chưa có nền giá hay mẫu hình đủ chặt, không vừa vượt điểm mua, không có pocket pivot.';
  }

  // ---------- biểu đồ nến + khối lượng ----------
  function draw(host, x, ev, now) {
    host.replaceChildren();
    const n = x.c.length, p = pre(x); let i0 = n - 1; while (i0 > 0 && x.d[i0 - 1] >= x.d[n - 1] - st.range) i0--;
    const I = d3.range(i0, n);
    const w = host.clientWidth || 700, m = { l: 62, r: 14 }, H1 = w < 500 ? 260 : 330, H2 = 90, gap = 16, y2t = 10 + H1 + gap, hh = y2t + H2 + 24;
    const X = d3.scaleBand().domain(I).range([m.l, w - m.r]).padding(0.25); const bw = X.bandwidth(); const cx = (i) => X(i) + bw / 2;
    const Y = d3.scaleLinear().domain([d3.min(I, (i) => x.l[i]) * 0.95, d3.max(I, (i) => x.h[i]) * 1.02]).nice().range([10 + H1, 10]);
    const Y2 = d3.scaleLinear().domain([0, d3.max(I, (i) => x.v[i]) || 1]).range([y2t + H2, y2t]);
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', hh).attr('role', 'img').attr('aria-label', 'Biểu đồ nến và khối lượng ' + st.k);
    const up = css('--up'), dn = css('--down'), grid = css('--grid'), axis = css('--axis'), muted = css('--muted'), acc = css('--c1'), c5 = css('--c5'), c3 = css('--c3');
    svg.append('g').selectAll('line').data(Y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', Y).attr('y2', Y).attr('stroke', grid);
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(Y).ticks(5).tickFormat((v) => d3.format(',.0f')(v)).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(Y2).ticks(2).tickFormat((v) => d3.format('.2~s')(v).replace('M', ' tr').replace('k', ' N')).tickSize(0)).call((g) => g.select('.domain').remove());
    const step = Math.max(1, Math.round(I.length / Math.max(2, Math.floor(w / 90))));
    svg.append('g').attr('transform', 'translate(0,' + (y2t + H2) + ')').call(d3.axisBottom(X).tickValues(I.filter((i, k) => k % step === 0)).tickFormat((i) => d3.timeFormat(st.range > 400 ? '%m/%Y' : '%d/%m')(dayDate(x.d[i]))).tickSizeOuter(0));
    const clip = (i) => Math.max(i, i0);
    const box = (a, b, lo, hi, col, dash) => svg.append('rect').attr('x', X(clip(a))).attr('width', X(b) + bw - X(clip(a))).attr('y', Y(hi)).attr('height', Y(lo) - Y(hi))
      .attr('fill', col).attr('opacity', dash ? 0.14 : 0.08).attr('stroke', col).attr('stroke-dasharray', dash ? '4 3' : null);
    // nền giá (xanh), hộp Darvas (cam), đường cốc
    ev.bo.filter((b) => b.i > i0).forEach((b) => box(b.from, b.i - 1, b.low, b.top, acc));
    if (st.them) ev.dv.filter((b) => b.i > i0).forEach((b) => box(b.from, b.i - 1, b.bot, b.top, c5));
    if (st.them && ev.box && ev.box.from >= i0) box(ev.box.from, n - 1, ev.box.bot, ev.box.top, c5, true);
    const nen = now.out.find((o) => o.st === 'nen'); if (nen) { const b = baseAt(x, n - 1); box(b.from, n - 1, b.low, b.top, acc, true); }
    const cupLine = (c, dash) => { if (c.a < i0) return; svg.append('path').attr('d', d3.line().curve(d3.curveBasis)([[cx(c.a), Y(x.h[c.a])], [cx(c.m), Y(x.l[c.m])], [cx(c.b), Y(x.h[c.b])]])).attr('fill', 'none').attr('stroke', c3).attr('stroke-width', 1.5).attr('stroke-dasharray', dash ? '4 3' : null); };
    if (st.them) { ev.cup.forEach((c) => cupLine(c)); const cupNow = cupAt(x, n - 1); if (cupNow) cupLine(cupNow, true); }
    // nến và cột khối lượng
    const g = svg.append('g');
    I.forEach((i) => {
      const col = x.c[i] >= x.o[i] ? up : dn;
      g.append('line').attr('x1', cx(i)).attr('x2', cx(i)).attr('y1', Y(x.h[i])).attr('y2', Y(x.l[i])).attr('stroke', col);
      g.append('rect').attr('x', X(i)).attr('width', bw).attr('y', Y(Math.max(x.o[i], x.c[i]))).attr('height', Math.max(1, Math.abs(Y(x.o[i]) - Y(x.c[i])))).attr('fill', col);
      g.append('rect').attr('x', X(i)).attr('width', bw).attr('y', Y2(x.v[i])).attr('height', y2t + H2 - Y2(x.v[i])).attr('fill', col).attr('opacity', 0.45);
    });
    // MA50, MA200 trên giá; trung bình khối lượng 50 phiên
    (st.them ? [[50, css('--c2')], [200, css('--c4')]] : []).forEach(([k, col]) => {
      const pts = I.filter((i) => p.ma[k][i] !== null).map((i) => [cx(i), Y(p.ma[k][i])]);
      if (pts.length > 1) svg.append('path').attr('d', d3.line()(pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.3).attr('opacity', 0.85);
    });
    const vm = I.filter((i) => p.v50[i]).map((i) => [cx(i), Y2(p.v50[i])]);
    svg.append('path').attr('d', d3.line()(vm)).attr('fill', 'none').attr('stroke', muted).attr('stroke-width', 1.2).attr('stroke-dasharray', '4 3');
    // nhãn dưới nến: B bùng nổ, T1 T2 test, × thất bại, V VCP, C cốc, D Darvas; chấm xanh bật lên sau test; hình thoi pocket pivot
    const lab = (i, t, col) => { if (i < i0) return; svg.append('text').attr('x', cx(i)).attr('y', Y(x.l[i]) + 15).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 700).attr('fill', col).text(t); };
    ev.bo.forEach((b) => { lab(b.i, 'B', acc); b.tests.forEach((t, q) => lab(t.j, 'T' + (q + 1), c3)); if (b.fail) lab(b.fail, '×', dn); });
    if (st.them) ev.vcp.forEach((v) => lab(v.i, 'V', css('--c6'))); if (st.them) { ev.cup.forEach((v) => lab(v.i, 'C', c3)); ev.dv.forEach((v) => lab(v.i, 'D', c5)); }
    const buys = ev.t1.concat(ev.t2).map((t) => t.buy).filter((i) => i !== null && i >= i0);
    svg.append('g').selectAll('circle').data(buys).join('circle').attr('cx', cx).attr('cy', (i) => Y(x.h[i]) - 8).attr('r', 3.5).attr('fill', up);
    svg.append('g').selectAll('path').data(ev.pp.filter((i) => i >= i0)).join('path').attr('d', d3.symbol(d3.symbolDiamond, 34)).attr('transform', (i) => 'translate(' + cx(i) + ',' + (Y2(x.v[i]) - 7) + ')').attr('fill', css('--c6'));
    // điểm mua và mức cắt lỗ 7% của mẫu hình hiện tại
    const pv = buyPoint(now);
    if (pv) {
      const xa = X(Math.max(i0, n - 40)), xb = w - m.r;
      [[pv, 'Điểm mua ' + fmtVnd(pv), up], [pv * 0.93, 'Cắt lỗ −7% ' + fmtVnd(pv * 0.93), dn]].forEach(([v, t, col]) => {
        if (Y(v) < 10 || Y(v) > 10 + H1) return;
        svg.append('line').attr('x1', xa).attr('x2', xb).attr('y1', Y(v)).attr('y2', Y(v)).attr('stroke', col).attr('stroke-width', 1.4).attr('stroke-dasharray', '6 3');
        svg.append('text').attr('x', xa - 4).attr('y', Y(v) + 4).attr('text-anchor', 'end').attr('font-size', 11).attr('font-weight', 600).attr('fill', col).text(t);
      });
    }
    // con trỏ
    const tip = mk('div', 'tip'); tip.hidden = true; host.appendChild(tip);
    const vl = svg.append('line').attr('y1', 10).attr('y2', y2t + H2).attr('stroke', axis).attr('stroke-dasharray', '3 3').style('display', 'none');
    const tagsAt = {};
    entries(ev).filter((e) => okLoai(e.loai)).forEach((e) => (tagsAt[e.i] = tagsAt[e.i] || []).push(LOAI[e.loai]));
    ev.bo.forEach((b) => { b.tests.forEach((t, q) => (tagsAt[t.j] = tagsAt[t.j] || []).push('Test lần ' + (q + 1))); if (b.fail) (tagsAt[b.fail] = tagsAt[b.fail] || []).push('Phá nền thất bại'); });
    svg.append('rect').attr('x', m.l).attr('y', 10).attr('width', w - m.l - m.r).attr('height', y2t + H2 - 10).attr('fill', 'transparent')
      .on('pointermove', (e) => {
        const [mx] = d3.pointer(e); const k = Math.max(0, Math.min(I.length - 1, Math.floor((mx - m.l) / X.step()))); const i = I[k];
        vl.attr('x1', cx(i)).attr('x2', cx(i)).style('display', null);
        tip.replaceChildren(mk('b', '', fmtDay(x.d[i])), mk('div', '', 'Mở ' + fmtVnd(x.o[i]) + ' · Cao ' + fmtVnd(x.h[i])), mk('div', '', 'Thấp ' + fmtVnd(x.l[i]) + ' · Đóng ' + fmtVnd(x.c[i])),
          mk('div', '', 'Khối lượng ' + d3.format(',')(x.v[i]) + (p.v50[i] ? ' (' + d3.format('.1f')(x.v[i] / p.v50[i]) + ' lần TB 50 phiên)' : '')), ...(tagsAt[i] || []).map((t) => mk('div', 'up', t)));
        tip.hidden = false; const tw = tip.offsetWidth; tip.style.left = (cx(i) + 14 + tw > w ? cx(i) - tw - 14 : cx(i) + 14) + 'px'; tip.style.top = '14px';
      })
      .on('pointerleave', () => { tip.hidden = true; vl.style('display', 'none'); });
  }
  // điểm mua để vẽ và để máy tính khối lượng dùng: ưu tiên mẫu hình đang chờ, rồi lần vượt gần nhất
  const ORD = ['vcp', 'coc', 'hop', 'pha', 'bo', 't1', 't2', 'nen'];
  // chỉ dùng điểm mua khi giá chưa vượt quá 5% trên điểm mua, xa hơn thì coi như đã lỡ
  function buyPoint(now) { for (const s of ORD) { const o = okSt(s) && now.out.find((z) => z.st === s); const g = o && (o.gain !== undefined ? o.gain : o.dist); if (o && o.pivot && g <= 0.05) return o.pivot; } return null; }

  // ---------- máy tính khối lượng mua theo rủi ro ----------
  const parse = (s) => { const v = parseFloat(String(s).replace(/\s/g, '').replace(/\./g, '').replace(',', '.')); return isFinite(v) ? v : null; };
  const calc = { von: store.get('ng.von', 100e6), rr: store.get('ng.rr', 1), gia: null, cat: 7 };
  function renderCalc() {
    const out = $('ng-calc-out'); if (!out) return;
    const von = calc.von, rr = calc.rr / 100, gia = calc.gia, cat = calc.cat / 100;
    if (!(von > 0 && rr > 0 && gia > 0 && cat > 0 && cat < 1)) { out.textContent = 'Nhập đủ bốn ô, số lớn hơn 0.'; return; }
    const lo = von * rr, perSh = gia * cat; let sl = Math.floor(lo / perSh / 100) * 100;
    const capSl = Math.floor(von / gia / 100) * 100; const capped = sl > capSl; if (capped) sl = capSl;
    out.replaceChildren(
      mk('b', '', d3.format(',')(sl) + ' cổ phiếu'), document.createTextNode(' (lô 100), giá trị lệnh ' + fmtVnd(sl * gia) + ' đồng, bằng ' + d3.format('.0%')(sl * gia / von) + ' vốn. '),
      document.createTextNode('Bán khi giá xuống ' + fmtVnd(gia * (1 - cat)) + ' thì lỗ khoảng ' + fmtVnd(sl * perSh) + ' đồng (' + d3.format('.1%')(sl * perSh / von) + ' vốn), chưa tính phí và trượt giá.'),
      capped ? mk('span', 'muted', ' Đã giới hạn ở số vốn đang có.') : document.createTextNode(''));
  }
  function bindCalc() {
    const ids = [['ng-von', 'von', 'ng.von'], ['ng-rr', 'rr', 'ng.rr'], ['ng-gia', 'gia'], ['ng-cat', 'cat']];
    ids.forEach(([id, key, sk]) => { const el = $(id); if (!el) return; el.addEventListener('input', () => { calc[key] = parse(el.value); if (sk && calc[key] > 0) store.set(sk, calc[key]); renderCalc(); }); });
    const fill = () => { const f = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = d3.format(',')(v); }; f('ng-von', calc.von); f('ng-rr', calc.rr); if (calc.gia) f('ng-gia', Math.round(calc.gia)); f('ng-cat', calc.cat); };
    fill(); calc.fill = fill;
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
      const ev = scan(x), now = stageNow(x, ev); draw(host, x, ev, now);
      $('ng-now').replaceChildren(mk('b', '', st.k + ': '), document.createTextNode(describe(x, ev)));
      calc.gia = buyPoint(now) || x.c[x.c.length - 1]; calc.fill(); renderCalc(); renderHist(st.k);
      const lb = $('ng-gia-lab'); if (lb) lb.textContent = buyPoint(now) ? 'Giá mua (điểm mua của mẫu hình)' : 'Giá mua (giá đóng cửa gần nhất)';
    }).catch(() => { if (my === seq) host.replaceChildren(mk('div', 'empty', 'Không tải được dữ liệu, thử lại sau.')); });
  }
  function show(k) { st.k = k; store.set('ng.k', k); render(); }
  BT.openNenGia = (k) => { show(k); const el = $('nen-gia'); if (el) { if (BT.unfold) BT.unfold(el); el.scrollIntoView(); setTimeout(() => el.scrollIntoView(), 900); } };

  // ---------- quét toàn sàn ----------
  let rows = null, journal = null, scanning = false;
  // ngày chốt luật nhật ký: chỉ chấm các điểm mua từ ngày này, sau 60 phiên, bằng giá đóng cửa. Không đổi.
  const START = Date.UTC(2026, 11, 23) / 864e5, HOLD = 60;
  const universe = () => (S.vnList || []).filter((x) => x.gt >= 5e8).sort((a, b) => b.gt - a.gt).map((x) => x.ma);
  // sức mạnh giá kiểu IBD: lời 3 tháng tính gấp đôi, cộng lời 6, 9, 12 tháng
  function rsRaw(x) {
    const n = x.c.length - 1; let s = 0, w = 0;
    [[63, 0.4], [126, 0.2], [189, 0.2], [252, 0.2]].forEach(([k, q]) => { if (n - k >= 0) { s += q * (x.c[n] / x.c[n - k] - 1); w += q; } });
    return w ? s / w : null;
  }
  async function runScan() {
    if (scanning) return; const U = universe();
    if (!U.length) { toast('Chưa có danh sách cổ phiếu, thử lại sau ít giây.'); return; }
    scanning = true; rows = []; journal = []; const btn = $('ng-scan'); btn.disabled = true;
    const info = (S.vnList || []).reduce((o, x) => ((o[x.ma] = x), o), {}); const raw = {};
    let done = 0;
    await getMany(U, 1.2, (b, s) => {
      b.forEach((k) => {
        const x = s[k]; if (!x || x.c.length < 120) return;
        const ev = scan(x); const { out, liq } = stageNow(x, ev); raw[k] = rsRaw(x);
        out.forEach((o) => rows.push({ k, o, liq, gia: x.c[x.c.length - 1], ng: tenNganh((info[k] || {}).ng) }));
        entries(ev).forEach((e) => { if (x.d[e.i] < START) return; const j = Math.min(e.i + HOLD, x.c.length - 1); journal.push({ k, loai: e.loai, d: x.d[e.i], gia: x.c[e.i], c: x.c[j], xong: e.i + HOLD < x.c.length, con: e.i + HOLD - (x.c.length - 1) }); });
      });
      done += b.length; $('ng-prog').textContent = 'Đã quét ' + done + '/' + U.length + ' mã…';
      renderRows();
    });
    // xếp hạng RS 1–99 trong các mã đã quét
    const vals = Object.values(raw).filter((v) => v !== null).sort((a, b) => a - b);
    rows.forEach((r) => { const v = raw[r.k]; r.rs = v === null ? null : Math.max(1, Math.min(99, Math.round(d3.bisectLeft(vals, v) / vals.length * 100))); });
    scanning = false; btn.disabled = false; btn.textContent = 'Quét lại';
    $('ng-prog').textContent = 'Đã quét ' + U.length + ' mã có giá trị giao dịch hôm nay từ 500 triệu đồng, lúc ' + d3.timeFormat('%H:%M')(new Date()) + '. Bảng chỉ giữ mã có giá trị giao dịch trung bình 20 phiên từ 1 tỷ.';
    renderRows(); renderJournal();
  }
  // tên ngắn của ngành từ mã chỉ số ngành HOSE, ví dụ vnfin -> Tài chính
  const tenNganh = (c) => { const a = c && ((BT.A && BT.A[c]) || (S.L && S.L[c])); return a && a.n ? a.n.split(' (')[0] : ''; };
  const grp = (s) => (s === 't1' || s === 't2' ? 'test' : s === 'pha' ? 'bo' : s === 'vcp' || s === 'coc' || s === 'hop' ? 'mau' : s);
  const ACTIVE = { bo: 1, pha: 1, t1: 1, t2: 1, pp: 1 };
  function renderRows() {
    const tb = $('ng-tbl'); if (!tb || !rows) return;
    const R0 = rows.filter((r) => okSt(r.o.st));
    const cnt = {}; R0.forEach((r) => { cnt[grp(r.o.st)] = (cnt[grp(r.o.st)] || 0) + 1; });
    const F = [['all', 'Tất cả'], ['bo', st.them ? 'Vừa vượt điểm mua' : 'Vừa bùng nổ'], ['test', 'Đang test'], ['pp', 'Pocket pivot'], ['mau', 'VCP, cốc, Darvas đang chờ'], ['nen', 'Đang tích lũy']].filter(([v]) => st.them || v !== 'mau');
    if (!st.them && st.f === 'mau') st.f = 'all';
    $('ng-filter').replaceChildren(...F.map(([v, l]) => { const b = mk('button', 'chip' + (st.f === v ? ' on' : ''), l + ' (' + (v === 'all' ? R0.length : cnt[v] || 0) + ')'); b.type = 'button'; b.onclick = () => { st.f = v; renderRows(); }; return b; }));
    // ngành có nhiều tín hiệu mua đang xảy ra
    const byNg = d3.rollups(R0.filter((r) => ACTIVE[r.o.st] && r.ng), (a) => new Set(a.map((r) => r.k)).size, (r) => r.ng).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const sec = $('ng-nganh');
    if (sec) {
      sec.replaceChildren(...(byNg.length ? [mk('span', 'muted', 'Ngành nhiều mã đang có tín hiệu mua: ')] : []), ...byNg.map(([ng, c]) => { const b = mk('button', 'chip' + (st.ng === ng ? ' on' : ''), ng + ' ' + c); b.type = 'button'; b.onclick = () => { st.ng = st.ng === ng ? null : ng; renderRows(); }; return b; }));
    }
    const ord = { pha: 0, bo: 0, t1: 1, t2: 2, pp: 3, vcp: 4, coc: 5, hop: 6, nen: 7 };
    const key = { ma: (r) => r.k, st: (r) => ord[r.o.st], ng: (r) => r.ng, rs: (r) => (r.rs === undefined || r.rs === null ? -1 : r.rs), gia: (r) => r.gia, liq: (r) => r.liq };
    const L = R0.filter((r) => (st.f === 'all' || grp(r.o.st) === st.f) && (!st.ng || r.ng === st.ng))
      .sort(st.sort ? (a, b) => { const p = key[st.sort](a), q = key[st.sort](b); return (p < q ? -1 : p > q ? 1 : 0) * st.dir; } : (a, b) => ord[a.o.st] - ord[b.o.st] || b.liq - a.liq);
    document.querySelectorAll('#ng-head th[data-s]').forEach((th) => { th.classList.toggle('on', th.dataset.s === st.sort); th.dataset.dir = th.dataset.s === st.sort ? (st.dir > 0 ? '↑' : '↓') : ''; });
    if (!L.length) { const tr = mk('tr'); const c = mk('td', 'muted', scanning ? 'Đang quét…' : 'Không có mã nào ở giai đoạn này.'); c.colSpan = 7; tr.appendChild(c); tb.replaceChildren(tr); return; }
    const td = (c, t, l) => { const e = mk('td', c, t); if (l) e.dataset.l = l; return e; };
    tb.replaceChildren(...L.map((r) => {
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openNenGia(r.k);
      tr.append(td('ma', r.k), td('nh-lab ' + (ACTIVE[r.o.st] ? 'up' : 'muted'), STAGE[r.o.st]), td('ng-det', detail(r.o).replace(STAGE[r.o.st] + ': p', 'P')), td('muted', r.ng || '—', 'Ngành'),
        td('num', r.rs === undefined || r.rs === null ? '…' : String(r.rs), 'RS'), td('num', fmtVnd(r.gia), 'Giá'), td('num muted', ty(r.liq), 'GTGD TB 20 phiên'));
      return tr;
    }));
  }
  function renderJournal() {
    const el = $('ng-nk'), sum = $('ng-nk-sum'); if (!el || !journal) return;
    const J = journal.filter((j) => okLoai(j.loai)); const done = J.filter((j) => j.xong);
    const by = d3.rollups(done, (a) => ({ n: a.length, w: a.filter((j) => j.c > j.gia).length / a.length, avg: d3.mean(a, (j) => j.c / j.gia - 1) }), (j) => j.loai);
    sum.replaceChildren(mk('span', '', 'Từ 23/12/2026 có ' + J.length + ' điểm mua, ' + done.length + ' đã đủ 60 phiên để chấm. '),
      ...(by.length ? by.map(([l, s]) => mk('span', 'chip stk ' + (s.avg > 0 ? 'up' : 'down'), LOAI[l] + ': ' + s.n + ' lần, ' + pc0(s.w) + ' có lời, TB ' + fmtPct(s.avg, 1))) : [mk('span', 'muted', 'Chưa có điểm mua nào đủ 60 phiên.')]));
    const L = J.slice().sort((a, b) => b.d - a.d || a.k.localeCompare(b.k));
    if (!L.length) { el.replaceChildren(mk('tr', '', '')); el.firstChild.appendChild(Object.assign(mk('td', 'muted', 'Chưa có điểm mua nào từ 23/12/2026.'), { colSpan: 6 })); return; }
    const td = (c, t, l) => { const e = mk('td', c, t); if (l) e.dataset.l = l; return e; };
    const rowsEl = L.map((j) => {
      const r = j.c / j.gia - 1, tr = mk('tr', 'click'); tr.onclick = () => BT.openNenGia(j.k);
      tr.append(td('ma', j.k), td('', LOAI[j.loai], 'Điểm mua'), td('', fmtDay(j.d), 'Ngày'), td('num', fmtVnd(j.gia), 'Giá lúc đó'), td('num ' + (r > 0 ? 'up' : r < 0 ? 'down' : ''), fmtPct(r, 1), j.xong ? 'Sau 60 phiên' : 'Đến nay'),
        td('num muted', j.xong ? 'Đã chấm' : 'Còn ' + j.con + ' phiên', 'Kết quả'));
      return tr;
    });
    el.replaceChildren(...rowsEl.slice(0, 40));
    if (rowsEl.length > 40) { const tr = mk('tr'); const c = mk('td', 'muted', 'Và ' + (rowsEl.length - 40) + ' điểm mua cũ hơn.'); c.colSpan = 6; tr.appendChild(c); el.appendChild(tr); }
  }

  // ---------- chấm lại 5 năm qua ----------
  // lời sau 60 phiên theo giá đóng cửa, và lời nếu bán ngay khi đóng cửa giảm 7% trong 60 phiên đó
  function ret(x, i) {
    const g = x.c[i], r = x.c[i + HOLD] / g - 1; let r7 = r;
    for (let j = i + 1; j <= i + HOLD; j++) if (x.c[j] <= g * 0.93) { r7 = x.c[j] / g - 1; break; }
    return { r, r7 };
  }
  const from5 = () => dayNow() - Math.round(5 * 365.25);
  // các điểm mua đã đủ 60 phiên trong 5 năm, cộng mẫu "mua ngày bất kỳ" mỗi 5 phiên để so
  function grade(k, x, ev) {
    const n = x.c.length, f = from5(), p = pre(x), L = [];
    entries(ev).forEach((e) => { if (x.d[e.i] >= f && e.i + HOLD < n) L.push(Object.assign({ k, loai: e.loai, d: x.d[e.i], gia: x.c[e.i] }, ret(x, e.i))); });
    for (let i = 200; i + HOLD < n; i += 5) if (x.d[i] >= f && p.liq[i] >= P.minValue) L.push(Object.assign({ k, loai: 'bk', d: x.d[i], gia: x.c[i] }, ret(x, i)));
    return L;
  }
  const LOAI5 = Object.assign({ bk: 'Mua ngày bất kỳ (để so)' }, LOAI);
  const nam = (d) => dayDate(d).getFullYear();
  function summarize(L) {
    return d3.rollups(L, (a) => {
      const r = a.map((j) => j.r).sort(d3.ascending);
      return { n: a.length, w: r.filter((v) => v > 0).length / a.length, avg: d3.mean(r), med: d3.median(r), avg7: d3.mean(a, (j) => j.r7), y: new Map(d3.rollups(a, (b) => ({ n: b.length, avg: d3.mean(b, (j) => j.r) }), (j) => nam(j.d))) };
    }, (j) => j.loai);
  }
  const td5 = (c, t, l) => { const e = mk('td', c, t); if (l) e.dataset.l = l; return e; };
  const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');

  let all5 = null; const f5 = { loai: 'all', show: 50 };
  async function run5() {
    const U = universe(); if (!U.length) { toast('Chưa có danh sách cổ phiếu, thử lại sau ít giây.'); return; }
    const btn = $('ng-5y'); btn.disabled = true; all5 = []; let done = 0;
    await getMany(U, 6, (b, s) => {
      b.forEach((k) => { const x = s[k]; if (x && x.c.length > 260) all5.push(...grade(k, x, scan(x))); });
      done += b.length; $('ng-5y-prog').textContent = 'Đã chấm ' + done + '/' + U.length + ' mã…';
    });
    btn.disabled = false; btn.textContent = 'Chấm lại';
    const ms = new Set(all5.map((j) => j.k)).size;
    $('ng-5y-prog').textContent = 'Đã chấm ' + ms + ' mã, ' + d3.format(',')(all5.filter((j) => j.loai !== 'bk').length) + ' điểm mua từ ' + fmtDay(from5()) + ' đến phiên đủ 60 phiên gần nhất.';
    render5();
  }
  function render5() {
    const tb = $('ng-5y-tbl'); if (!tb || !all5) return;
    const A5 = all5.filter((j) => okLoai(j.loai)); const S5 = summarize(A5), yrs = [...new Set(A5.map((j) => nam(j.d)))].sort();
    $('ng-5y-head').replaceChildren(...['Điểm mua', 'Số lần', 'Tỷ lệ lời', 'Lời TB', 'Trung vị', 'Nếu cắt lỗ 7%'].concat(yrs.map((y) => 'Năm ' + y)).map((t, i) => mk('th', i ? 'num' : '', t)));
    const bk = S5.find(([l]) => l === 'bk');
    const rows = S5.slice().sort((a, b) => (a[0] === 'bk' ? -1 : b[0] === 'bk' ? 1 : b[1].avg - a[1].avg));
    tb.replaceChildren(...rows.map(([l, s]) => {
      const tr = mk('tr', l === 'bk' ? 'ng-base' : '');
      tr.append(td5('ma', LOAI5[l]), td5('num', d3.format(',')(s.n), 'Số lần'), td5('num', pc0(s.w), 'Tỷ lệ lời'), td5('num ' + cls(s.avg), fmtPct(s.avg, 1), 'Lời TB'), td5('num ' + cls(s.med), fmtPct(s.med, 1), 'Trung vị'), td5('num ' + cls(s.avg7), fmtPct(s.avg7, 1), 'Nếu cắt lỗ 7%'),
        ...yrs.map((y) => { const v = s.y.get(y); return td5('num ' + (v ? cls(v.avg - (bk ? (bk[1].y.get(y) || { avg: 0 }).avg : 0)) : ''), v ? fmtPct(v.avg, 1) + ' (' + v.n + ')' : '—', 'Năm ' + y); }));
      return tr;
    }));
    // danh sách từng lần
    const F = [['all', 'Tất cả']].concat(Object.keys(LOAI).filter((l) => S5.some(([z]) => z === l)).map((l) => [l, LOAI[l]]));
    $('ng-5y-f').replaceChildren(...F.map(([v, t]) => { const b = mk('button', 'chip' + (f5.loai === v ? ' on' : ''), t); b.type = 'button'; b.onclick = () => { f5.loai = v; f5.show = 50; render5(); }; return b; }));
    if (!okLoai(f5.loai)) f5.loai = 'all';
    const L = A5.filter((j) => j.loai !== 'bk' && (f5.loai === 'all' || j.loai === f5.loai)).sort((a, b) => b.d - a.d || a.k.localeCompare(b.k));
    $('ng-5y-list').replaceChildren(...L.slice(0, f5.show).map((j) => {
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openNenGia(j.k);
      tr.append(td5('ma', j.k), td5('', LOAI[j.loai], 'Điểm mua'), td5('', fmtDay(j.d), 'Ngày'), td5('num', fmtVnd(j.gia), 'Giá lúc đó'), td5('num ' + cls(j.r), fmtPct(j.r, 1), 'Sau 60 phiên'), td5('num ' + cls(j.r7), fmtPct(j.r7, 1), 'Nếu cắt lỗ 7%'));
      return tr;
    }));
    const more = $('ng-5y-more'); more.hidden = L.length <= f5.show; more.textContent = 'Xem thêm (còn ' + d3.format(',')(L.length - f5.show) + ' lần)';
  }

  // thành tích 5 năm của riêng mã đang xem
  const cache5 = {}; let seq5 = 0;
  function renderHist(k) {
    const el = $('ng-hist'); if (!el) return; const my = ++seq5;
    el.replaceChildren(mk('span', 'muted', 'Đang chấm các điểm mua 5 năm qua của ' + k + '…'));
    (cache5[k] ? Promise.resolve(cache5[k]) : get(k, 6).then((s) => (cache5[k] = s[k] || null))).then((x) => {
      if (my !== seq5) return;
      if (!x || x.c.length < 260) { el.replaceChildren(); return; }
      const L = grade(k, x, scan(x)), E = L.filter((j) => j.loai !== 'bk' && okLoai(j.loai)), B = L.filter((j) => j.loai === 'bk');
      const st = (a) => (a.length ? pc0(a.filter((j) => j.r > 0).length / a.length) + ' có lời, TB ' + fmtPct(d3.mean(a, (j) => j.r), 1) : '—');
      const head = mk('p', '', '');
      head.append(mk('b', '', k + ' trong 5 năm qua: '), document.createTextNode(E.length ? E.length + ' điểm mua đã đủ 60 phiên, ' + st(E) + ' sau 60 phiên (mua ngày bất kỳ: ' + st(B) + ').' : 'chưa có điểm mua nào đủ 60 phiên.'));
      const by = d3.rollups(E, (a) => a, (j) => j.loai);
      const chips = mk('div', 'chips small'); by.forEach(([l, a]) => { const v = d3.mean(a, (j) => j.r); chips.appendChild(mk('span', 'chip stk ' + cls(v), LOAI[l] + ': ' + a.length + ' lần, TB ' + fmtPct(v, 1))); });
      const det = mk('details', 'ng-hist-det'); det.appendChild(mk('summary', '', 'Xem từng lần'));
      const tbl = mk('table', 'tbl ng-tbl'); const tb = mk('tbody');
      E.slice().sort((a, b) => b.d - a.d).forEach((j) => { const tr = mk('tr'); tr.append(td5('', fmtDay(j.d), 'Ngày'), td5('', LOAI[j.loai], 'Điểm mua'), td5('num', fmtVnd(j.gia), 'Giá'), td5('num ' + cls(j.r), fmtPct(j.r, 1), 'Sau 60 phiên'), td5('num ' + cls(j.r7), fmtPct(j.r7, 1), 'Nếu cắt lỗ 7%')); tb.appendChild(tr); });
      tbl.appendChild(tb); const wrap = mk('div', 'tablewrap'); wrap.appendChild(tbl); det.appendChild(wrap);
      el.replaceChildren(head, ...(E.length ? [chips, det] : []));
    }).catch(() => { if (my === seq5) el.replaceChildren(); });
  }

  // ---------- xếp hạng phương pháp ----------
  // kiểm ngày 23/12/2026 trên 711 mã HOSE, HNX (scratch ng3.js): [mẫu hình, cách bán, số lệnh, tỷ lệ lời, lời TB, lời trung vị, số phiên giữ TB] cho 4 năm đầu, rồi [số lệnh, tỷ lệ lời, lời TB, số phiên] cho 2 năm cuối
  const RANK = [["batky","giu",78025,0.4705,0.0081,-0.0104,60,45228,0.4086,0.0008,60],["batky","cat7",78025,0.3423,0.0203,-0.0739,35,47611,0.3013,-0.0008,37],["batky","loi20",78025,0.3835,0.0118,-0.0725,28,47739,0.3271,-0.0031,31],["batky","ma50",78025,0.3664,0.0165,-0.0074,14,49544,0.3148,0.0061,11],["nen thuong","giu",1304,0.5146,0.0402,0.0078,60,668,0.4222,0.0127,60],["nen thuong","cat7",1304,0.3627,0.0346,-0.0734,36,685,0.3051,0.01,35],["nen thuong","loi20",1304,0.3842,0.0171,-0.0727,28,687,0.3479,0.011,27],["nen thuong","ma50",1304,0.3436,0.0298,-0.0459,33,686,0.3324,0.0102,31],["nen thuong","thung",1304,0.309,0.0328,-0.0519,30,686,0.2668,0.0105,30],["nen phang","giu",66,0.4242,-0.0155,-0.0184,60,44,0.3864,0.0713,60],["nen phang","cat7",66,0.3182,0.0025,-0.0714,38,45,0.3333,0.0577,38],["nen phang","loi20",66,0.3182,0.0004,-0.0714,32,45,0.3778,0.0269,28],["nen phang","ma50",66,0.2879,-0.0064,-0.0391,31,45,0.3333,0.1436,37],["nen phang","thung",66,0.2879,0.0074,-0.047,30,45,0.2889,0.0505,32],["test1","giu",399,0.4662,0.0132,-0.0088,60,191,0.3717,0.0059,60],["test1","cat7",399,0.3534,0.016,-0.0739,35,197,0.2487,-0.012,37],["test1","loi20",399,0.3659,0.0098,-0.0736,29,198,0.303,-0.0055,30],["test1","ma50",399,0.3409,0.0167,-0.0425,31,196,0.3061,0.0001,30],["test1","thung",399,0.3333,0.0167,-0.0634,33,197,0.2335,-0.0076,34],["pocket","giu",13771,0.5114,0.0309,0.0055,60,7308,0.4442,0.0199,60],["pocket","cat7",13771,0.3897,0.0339,-0.0714,39,7576,0.3398,0.0144,39],["pocket","loi20",13771,0.415,0.0202,-0.0707,32,7583,0.3636,0.0081,33],["pocket","ma50",13771,0.303,0.0246,-0.025,26,7702,0.2673,0.0194,24],["vcp","giu",162,0.5309,0.0555,0.0053,60,64,0.375,0.0381,60],["vcp","cat7",162,0.4136,0.0563,-0.0706,39,66,0.303,0.04,34],["vcp","loi20",162,0.463,0.0372,-0.0456,30,66,0.3182,-0.0056,28],["vcp","ma50",162,0.3395,0.0434,-0.0239,29,67,0.2239,0.0242,24],["vcp","thung",162,0.3765,0.0586,-0.049,34,67,0.2239,0.0287,26],["darvas","giu",438,0.5046,0.0458,0.0031,60,194,0.4278,0.0199,60],["darvas","cat7",438,0.3242,0.0289,-0.0748,32,196,0.2602,-0.005,31],["darvas","loi20",438,0.363,0.0123,-0.0738,24,196,0.3061,-0.0013,23],["darvas","ma50",438,0.3219,0.019,-0.0579,29,195,0.2513,-0.0031,28],["darvas","thung",438,0.2694,0.0284,-0.056,27,196,0.2194,-0.0003,26],["coc","giu",81,0.4321,0.0345,-0.0266,60,27,0.5926,0.0818,60],["coc","cat7",81,0.3333,0.026,-0.0736,37,27,0.4074,0.0243,38],["coc","loi20",81,0.3827,0.0151,-0.0716,29,27,0.4815,0.0302,32],["coc","ma50",81,0.3457,0.0329,-0.0408,31,27,0.4444,0.0417,50],["coc","thung",81,0.2469,0.0179,-0.0442,29,27,0.3333,0.0256,34]];
  const MH = { 'nen thuong': 'Bùng nổ khỏi nền', 'nen phang': 'Bùng nổ khỏi nền phẳng', test1: 'Bật lên sau test 1', pocket: 'Pocket pivot', vcp: 'VCP', darvas: 'Hộp Darvas', coc: 'Cốc tay cầm', batky: 'Mua ngày bất kỳ' };
  const BAN = { giu: 'Giữ 60 phiên', cat7: 'Cắt lỗ 7%, không thì giữ 60 phiên', loi20: 'Cắt lỗ 7%, chốt lời 20%', ma50: 'Cắt lỗ 7%, bán khi thủng MA50', thung: 'Cắt lỗ 7%, bán khi thủng điểm mua 3%' };
  const rk = { sort: 'a', dir: -1, all: false };
  function renderRank() {
    const tb = $('ng-rank'); if (!tb) return;
    const base = {}; RANK.filter((r) => r[0] === 'batky').forEach((r) => (base[r[1]] = r));
    const L = RANK.filter((r) => r[0] !== 'batky' && (st.them || !['vcp', 'darvas', 'coc'].includes(r[0]))).map((r) => ({ r, a: r[4], w: r[3], b: r[9], wb: r[8], n: r[2], hon: r[9] - (base[r[1]] || base.giu)[9], ngay: r[6] }));
    const ranked = L.slice().sort((p, q) => q.a - p.a); ranked.forEach((o, i) => (o.hang = i + 1));
    const S2 = L.slice().sort((p, q) => ((p[rk.sort] < q[rk.sort] ? -1 : p[rk.sort] > q[rk.sort] ? 1 : 0) * rk.dir));
    document.querySelectorAll('#ng-rank-head th[data-s]').forEach((th) => { th.classList.toggle('on', th.dataset.s === rk.sort); th.dataset.dir = th.dataset.s === rk.sort ? (rk.dir > 0 ? '↑' : '↓') : ''; });
    const td = (c, t, l) => { const e = mk('td', c, t); if (l) e.dataset.l = l; return e; };
    const show = rk.all ? S2 : S2.slice(0, 10);
    tb.replaceChildren(...show.map((o) => {
      const r = o.r, tr = mk('tr');
      tr.append(td('num muted', String(o.hang), 'Hạng'), td('ma', MH[r[0]] + (r[2] < 100 ? ' (ít mẫu)' : '')), td('', BAN[r[1]], 'Cách bán'), td('num', d3.format(',')(r[2]), 'Số lệnh 4 năm đầu'),
        td('num', pc0(r[3]), 'Tỷ lệ lời'), td('num ' + (r[4] > 0 ? 'up' : 'down'), fmtPct(r[4], 1), 'Lời TB 4 năm đầu'), td('num ' + (r[9] > 0 ? 'up' : 'down'), fmtPct(r[9], 1), 'Lời TB 2 năm cuối (' + r[7] + ' lệnh)'),
        td('num ' + (o.hon > 0 ? 'up' : 'down'), fmtPct(o.hon, 1), 'Hơn mua bừa, 2 năm cuối'), td('num muted', r[6] + ' phiên', 'Giữ TB'));
      return tr;
    }));
    const more = $('ng-rank-more'); if (more) { more.hidden = L.length <= 10; more.textContent = rk.all ? 'Thu gọn' : 'Xem cả ' + L.length + ' cách'; }
  }

  // ---------- trạng thái mẫu hình cho danh mục theo dõi và cảnh báo (tienich.js) ----------
  const ngState = {}; let watchT = 0;
  const dayNow = () => Math.floor((Date.now() / 1000 + 7 * 3600) / 86400);
  BT.ngState = (k) => ngState[k] || null;
  BT.ngGetMany = getMany;
  BT.ngStage = STAGE; BT.ngLoai = LOAI; BT.ngDetail = detail;
  async function refreshWatch() {
    const isStock = (k) => /^[A-Z0-9]{3,4}$/.test(k) && !(S.L && S.L[k]);
    const ks = [...new Set(store.get('theodoi', []).concat(store.get('canhbao', []).filter((a) => a.on && a.kieu === 'mh').map((a) => a.k)))].filter(isStock);
    if (!ks.length) return;
    await getMany(ks, 1.2, (b, s) => b.forEach((k) => {
      const x = s[k]; if (!x || x.c.length < 120) return;
      const ev = scan(x), now = stageNow(x, ev);
      ngState[k] = { out: now.out, liq: now.liq, moi: entries(ev).filter((e) => x.d[e.i] >= dayNow() - 3).map((e) => ({ loai: e.loai, d: x.d[e.i] })) };
    }));
    BT.emit('ng');
  }
  function kickWatch() { if (Date.now() - watchT < 30 * 60e3) return; watchT = Date.now(); refreshWatch().catch(() => {}); }
  BT.ngRefresh = () => { watchT = 0; kickWatch(); };

  // ---------- gắn sự kiện ----------
  kickWatch(); setInterval(kickWatch, 5 * 60e3);
  const inp = $('ng-k');
  if (inp) {
    const go = () => { const k = inp.value.trim().toUpperCase(); if (/^[A-Z0-9]{3,4}$/.test(k)) show(k); };
    inp.addEventListener('change', go); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const fillList = () => { const dl = $('ng-list'); if (dl && S.vnList && !dl.children.length) dl.replaceChildren(...S.vnList.filter((x) => x.gt > 0).map((x) => { const o = mk('option'); o.value = x.ma; o.label = x.ten || ''; return o; })); };
    BT.on('vn', fillList); fillList();
    document.querySelectorAll('#ng-range button').forEach((b) => b.addEventListener('click', () => { st.range = +b.dataset.v; store.set('ng.r', st.range); render(); }));
    $('ng-scan').addEventListener('click', runScan);
    document.querySelectorAll('#ng-head th[data-s]').forEach((th) => th.addEventListener('click', () => { const s = th.dataset.s; if (st.sort === s) st.dir = -st.dir; else { st.sort = s; st.dir = s === 'ma' || s === 'ng' || s === 'st' ? 1 : -1; } renderRows(); }));
    document.querySelectorAll('#ng-rank-head th[data-s]').forEach((th) => th.addEventListener('click', () => { const s = th.dataset.s; if (rk.sort === s) rk.dir = -rk.dir; else { rk.sort = s; rk.dir = s === 'hang' ? 1 : -1; } renderRank(); }));
    const more = $('ng-rank-more'); if (more) more.addEventListener('click', () => { rk.all = !rk.all; renderRank(); });
    const them = $('ng-them'), blk = $('nen-gia');
    const setThem = () => { if (them) them.checked = st.them; if (blk) blk.classList.toggle('them', st.them); };
    if (them) them.addEventListener('change', () => { st.them = them.checked; store.set('ng.them', st.them); setThem(); render(); renderRows(); renderJournal(); render5(); renderRank(); });
    setThem(); bindCalc(); renderRank();
    $('ng-5y').addEventListener('click', run5);
    $('ng-5y-more').addEventListener('click', () => { f5.show += 50; render5(); });
    let drawn = false;
    const onView = () => { if (BT.view === 'chien-luoc' && !drawn) { drawn = true; render(); } };
    BT.on('view', onView); onView();
    BT.on('resize', () => { if (BT.view === 'chien-luoc' && drawn) render(); });
    BT.on('theme', () => { if (drawn) render(); });
  }
})(typeof window !== 'undefined' ? window : this);
