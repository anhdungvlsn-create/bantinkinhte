// Trang Thị trường: toàn cảnh (điểm nhấn, bản đồ nhiệt), bảng giá theo nhóm, hàng hóa và Việt Nam, tiền tệ – lãi suất,
// xếp hạng năm nay, và hồ sơ chi tiết từng tài sản (mở khi bấm vào bất kỳ dòng/ô nào).
(() => {
  const { $, mk, empty, css, chips, fmtNum, fmtVnd, fmtPct, fmtHM, fmtDM, toast, updown, arrow, A, S, DAY, today, dayDate, yearOf, monthOf, yearStart, idxAt, PAL } = BT;
  const gname = (g) => BT.GNAME[g] || g;
  const items = (g) => Object.values(S.L).filter((x) => x.g === g && typeof x.price === 'number');
  const nameOf = (k) => (A[k] && A[k].n) || (S.L[k] && S.L[k].n) || k;
  const isYield = (x) => x && x.g === 'ls' && x.unit === '%';
  const f2 = (v) => d3.format('.2f')(v);
  const pct1 = (v) => (typeof v === 'number' && isFinite(v) ? fmtPct(v, 1) : '—');

  // ---------- đường giá nhỏ từ mảng giá ----------
  function sparkArr(c, w = 110, h = 30) {
    if (!c || c.length < 2) return mk('span');
    const up = c[c.length - 1] >= c[0]; const col = css(up ? '--up' : '--down');
    const x = d3.scaleLinear().domain([0, c.length - 1]).range([1, w - 1]); const y = d3.scaleLinear().domain(d3.extent(c)).range([h - 2, 2]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', w).attr('height', h).attr('aria-hidden', 'true');
    const pts = c.map((v, i) => [x(i), y(v)]);
    svg.append('path').attr('d', d3.area().y0(h).x((p) => p[0]).y1((p) => p[1])(pts)).attr('fill', col).attr('opacity', 0.12);
    svg.append('path').attr('d', d3.line()(pts)).attr('fill', 'none').attr('stroke', col).attr('stroke-width', 1.5);
    return svg.node();
  }
  BT.sparkArr = sparkArr;
  // thanh vị trí giá trong biên 52 tuần
  function range52(x) {
    const w = mk('span', 'r52'); if (typeof x.hi52 !== 'number' || x.hi52 === x.lo52) return w;
    const p = Math.max(0, Math.min(1, (x.price - x.lo52) / (x.hi52 - x.lo52)));
    const bar = mk('i'); const dot = mk('b'); dot.style.left = (p * 100) + '%'; bar.appendChild(dot); w.appendChild(bar);
    w.title = 'Đáy 52 tuần ' + fmtNum(x.lo52) + ' · đỉnh ' + fmtNum(x.hi52); return w;
  }

  // ---------- bảng giá theo nhóm ----------
  const COLS = [['n', 'Tài sản'], ['price', 'Giá'], ['chg', 'Hôm nay'], ['w', '1 tuần'], ['m', '1 tháng'], ['ytd', 'Năm nay'], ['y', '1 năm'], ['r52', 'Biên 52 tuần'], ['sp', '3 tháng']];
  const sortState = {};
  const val = (x, k) => (k === 'n' ? nameOf(x.k) : k === 'price' ? x.price : k === 'chg' ? x.chg : k === 'r52' ? (x.hi52 > x.lo52 ? (x.price - x.lo52) / (x.hi52 - x.lo52) : null) : x.r && x.r[k]);
  const prevPrice = {};
  function assetTable(host, list, id) {
    const st = sortState[id] || { k: null, dir: -1 };
    if (st.k) list = list.slice().sort((a, b) => { const x = val(a, st.k), y = val(b, st.k); if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * st.dir; });
    const tb = mk('table', 'tbl at'); const thead = mk('thead'); const hr = mk('tr');
    COLS.forEach(([k, l]) => {
      const th = mk('th', (k === 'n' ? '' : 'num ') + 'c-' + k + (k === 'sp' ? '' : ' sortable'), l);
      if (st.k === k) th.setAttribute('aria-sort', st.dir > 0 ? 'ascending' : 'descending');
      if (k !== 'sp') th.onclick = () => { sortState[id] = { k, dir: st.k === k ? -st.dir : (k === 'n' ? 1 : -1) }; assetTable(host, list, id); };
      hr.appendChild(th);
    });
    thead.appendChild(hr); tb.appendChild(thead);
    const body = mk('tbody');
    list.forEach((x) => {
      const tr = mk('tr', 'click'); tr.tabIndex = 0;
      const nm = mk('td', 'bname'); nm.append(mk('i', 'badge', (A[x.k] && A[x.k].s) || x.s || ''), (() => { const s = mk('span'); s.append(mk('b', '', nameOf(x.k)), mk('small', 'muted', x.unit || '')); return s; })());
      const pr = mk('td', 'num bprice'); pr.appendChild(mk('b', '', fmtNum(x.price)));
      const old = prevPrice[x.k]; prevPrice[x.k] = x.price; if (old !== undefined && old !== x.price) pr.classList.add(x.price > old ? 'flash-up' : 'flash-down');
      const chg = mk('td', 'num c-chg'); chg.appendChild(mk('span', 'pchip ' + updown(x.chg), typeof x.chg === 'number' ? arrow(x.chg) + ' ' + fmtPct(x.chg).replace(/^[+-]/, '') : '—'));
      const cell = (k) => { const v = x.r && x.r[k]; return mk('td', 'num c-' + k + ' ' + updown(v), pct1(v)); };
      const r52 = mk('td', 'c-r52'); r52.appendChild(range52(x));
      const sp = mk('td', 'c-sp'); sp.appendChild(sparkArr(x.sp));
      tr.append(nm, pr, chg, cell('w'), cell('m'), cell('ytd'), cell('y'), r52, sp);
      tr.onclick = () => openAsset(x.k); tr.onkeydown = (e) => { if (e.key === 'Enter') openAsset(x.k); };
      body.appendChild(tr);
    });
    tb.appendChild(body); host.replaceChildren(tb);
  }
  function renderTables() {
    document.querySelectorAll('[data-tbl]').forEach((host) => {
      const g = host.dataset.tbl; const list = items(g);
      if (!list.length) return empty(host, S.live ? 'Chưa lấy được dữ liệu nhóm này.' : 'Đang tải…');
      assetTable(host, list, g);
    });
  }

  // ---------- điểm nhấn tự động ----------
  function insights() {
    const L = S.L; const out = [];
    const all = Object.values(L).filter((x) => typeof x.chg === 'number' && !['tt', 'ls', 'vang'].includes(x.g) && x.k !== 'vix');
    const ups = all.filter((x) => x.chg > 0).sort((a, b) => b.chg - a.chg).slice(0, 3), downs = all.filter((x) => x.chg < 0).sort((a, b) => a.chg - b.chg).slice(0, 3);
    if (ups.length) out.push({ ico: '', tone: 'up', t: 'Tăng mạnh nhất hôm nay', s: ups.map((x) => nameOf(x.k) + ' ' + fmtPct(x.chg, 1)).join(' · '), k: ups[0].k });
    if (downs.length) out.push({ ico: '', tone: 'down', t: 'Giảm mạnh nhất hôm nay', s: downs.map((x) => nameOf(x.k) + ' ' + fmtPct(x.chg, 1)).join(' · '), k: downs[0].k });
    const v = L.vix;
    if (v) { const lv = v.price < 15 ? ['bình thản', 'up'] : v.price < 20 ? ['bình thường', ''] : v.price < 30 ? ['lo lắng', 'warn'] : ['hoảng loạn', 'down'];
      out.push({ ico: '', tone: lv[1], t: 'Chỉ số sợ hãi VIX: ' + fmtNum(v.price) + ' – thị trường ' + lv[0], s: v.price >= 25 ? 'Nhà đầu tư toàn cầu đang sợ rủi ro, khối ngoại thường rút vốn khỏi thị trường mới nổi như Việt Nam.' : v.price < 15 ? 'Tâm lý toàn cầu thoải mái. Lưu ý: VIX quá thấp đôi khi là lúc thị trường chủ quan.' : 'Mức dao động bình thường của thị trường Mỹ.', k: 'vix' }); }
    if (L.us10y && L.irx) { const sp = L.us10y.price - L.irx.price;
      out.push({ ico: '', tone: sp < 0 ? 'down' : '', t: 'Đường cong lợi suất Mỹ ' + (sp < 0 ? 'đang đảo ngược' : 'dốc lên bình thường'), s: `Lợi suất 10 năm ${f2(L.us10y.price)}% so với 3 tháng ${f2(L.irx.price)}% (chênh ${d3.format('+.2f')(sp)} điểm %). ` + (sp < 0 ? 'Lịch sử cho thấy đảo ngược thường báo trước suy thoái kinh tế Mỹ trong 6–18 tháng.' : 'Thị trường không lo suy thoái trong ngắn hạn.'), k: 'us10y' }); }
    if (L.dxy && L.dxy.r) { const m = L.dxy.r.m;
      if (typeof m === 'number') out.push({ ico: '', tone: m > 0.01 ? 'down' : m < -0.01 ? 'up' : '', t: 'Đồng USD ' + (m > 0.01 ? 'mạnh lên' : m < -0.01 ? 'yếu đi' : 'đi ngang') + ' trong 1 tháng (' + fmtPct(m, 1) + ')', s: m > 0.01 ? 'Áp lực lên tỷ giá USD/VND, Ngân hàng Nhà nước có thể phải bán ngoại tệ hoặc giữ lãi suất cao.' : m < -0.01 ? 'Tỷ giá VND dễ thở hơn, có lợi cho dòng vốn vào thị trường mới nổi.' : 'Tỷ giá trong nước ít chịu sức ép từ bên ngoài.', k: 'dxy' }); }
    const hi = all.filter((x) => x.hi52 && x.price >= x.hi52 * 0.995 && x.r && x.r.y > 0).map((x) => nameOf(x.k));
    if (hi.length) out.push({ ico: '', tone: 'up', t: 'Đang ở đỉnh 52 tuần', s: hi.slice(0, 8).join(', ') + (hi.length > 8 ? ' và ' + (hi.length - 8) + ' tài sản khác' : '') });
    const lo = all.filter((x) => x.lo52 && x.price <= x.lo52 * 1.005).map((x) => nameOf(x.k));
    if (lo.length) out.push({ ico: '', tone: 'down', t: 'Đang ở đáy 52 tuần', s: lo.slice(0, 8).join(', ') + (lo.length > 8 ? ' và ' + (lo.length - 8) + ' tài sản khác' : '') });
    const ob = all.filter((x) => x.rsi >= 75).map((x) => nameOf(x.k) + ' (' + Math.round(x.rsi) + ')'), os = all.filter((x) => x.rsi && x.rsi <= 25).map((x) => nameOf(x.k) + ' (' + Math.round(x.rsi) + ')');
    if (ob.length) out.push({ ico: '', tone: 'warn', t: 'Tăng quá nóng (RSI trên 75)', s: ob.slice(0, 6).join(', ') + '. Giá tăng dồn dập, dễ có nhịp điều chỉnh.' });
    if (os.length) out.push({ ico: '', tone: 'warn', t: 'Bị bán quá mức (RSI dưới 25)', s: os.slice(0, 6).join(', ') + '. Giảm sâu liên tục, có thể sắp có nhịp hồi kỹ thuật.' });
    if (L.xau && L.xag) { const r = L.xau.price / L.xag.price;
      out.push({ ico: '', tone: '', t: 'Tỷ lệ vàng/bạc: ' + d3.format('.0f')(r), s: r > 85 ? 'Bạc đang rẻ bất thường so với vàng (trung bình lịch sử khoảng 60–70).' : r < 60 ? 'Bạc đang đắt so với vàng.' : 'Quanh mức trung bình lịch sử 60–80.', k: 'xag' }); }
    if (L.hg && L.xau && L.hg.r && L.xau.r && typeof L.hg.r.m3 === 'number') { const d = L.hg.r.m3 - L.xau.r.m3;
      out.push({ ico: '', tone: d > 0 ? 'up' : 'down', t: '"Tiến sĩ Đồng" ' + (d > 0 ? 'lạc quan' : 'thận trọng') + ' về kinh tế thế giới', s: `3 tháng qua đồng ${fmtPct(L.hg.r.m3, 1)}, vàng ${fmtPct(L.xau.r.m3, 1)}. ` + (d > 0 ? 'Kim loại công nghiệp mạnh hơn vàng thường báo hiệu sản xuất toàn cầu đang khá lên.' : 'Vàng (tài sản trú ẩn) mạnh hơn đồng cho thấy giới đầu tư lo ngại tăng trưởng.'), k: 'hg' }); }
    const oil = L.brent || L.wti;
    if (oil && oil.r && typeof oil.r.m === 'number' && Math.abs(oil.r.m) >= 0.05) out.push({ ico: '', tone: oil.r.m > 0 ? 'down' : 'up', t: 'Giá dầu ' + (oil.r.m > 0 ? 'tăng' : 'giảm') + ' ' + fmtPct(Math.abs(oil.r.m), 1).replace('+', '') + ' trong 1 tháng', s: oil.r.m > 0 ? 'Giá xăng trong nước nhiều khả năng tăng ở các kỳ điều chỉnh tới, chi phí vận tải và lạm phát tăng theo.' : 'Giá xăng trong nước có dư địa giảm, tốt cho chi phí sinh hoạt và lạm phát.', k: oil.k });
    const cf = L.coffee; if (cf && cf.r && typeof cf.r.m === 'number' && Math.abs(cf.r.m) >= 0.08) out.push({ ico: '', tone: cf.r.m > 0 ? 'up' : 'down', t: 'Cà phê thế giới ' + (cf.r.m > 0 ? 'tăng' : 'giảm') + ' ' + fmtPct(Math.abs(cf.r.m), 1).replace('+', '') + ' trong 1 tháng', s: 'Ảnh hưởng trực tiếp thu nhập nông dân Tây Nguyên và kim ngạch xuất khẩu cà phê của Việt Nam.', k: 'coffee' });
    const vn = L.vnindex, em = L.eem, us = L.spx;
    if (vn && vn.r && em && em.r && us && us.r) out.push({ ico: '', tone: vn.r.ytd > em.r.ytd ? 'up' : 'down', t: 'Việt Nam so với thế giới từ đầu năm', s: `VN-Index ${pct1(vn.r.ytd)} · thị trường mới nổi (EEM) ${pct1(em.r.ytd)} · S&P 500 ${pct1(us.r.ytd)}. ` + (vn.r.ytd > em.r.ytd ? 'Chứng khoán Việt Nam đang mạnh hơn nhóm mới nổi.' : 'Chứng khoán Việt Nam đang kém hơn nhóm mới nổi, định giá có thể hấp dẫn hơn nhưng dòng tiền chưa quay lại.'), k: 'vnindex' });
    const fx = S.vnSum; if (fx) out.push({ ico: '', tone: fx.nn >= 0 ? 'up' : 'down', t: 'Khối ngoại ' + (fx.nn >= 0 ? 'mua' : 'bán') + ' ròng ' + d3.format(',.0f')(Math.abs(fx.nn / 1e9)) + ' tỷ đồng hôm nay (3 sàn)', s: 'Mua nhiều nhất: ' + fx.top.join(', ') + '. Bán nhiều nhất: ' + fx.bot.join(', ') + '.' });
    return out;
  }
  BT.insights = insights;
  function insightCard(x) {
    const c = mk(x.k ? 'button' : 'div', 'card ins ' + (x.tone || '')); if (x.k) { c.type = 'button'; c.onclick = () => openAsset(x.k); }
    c.append(mk('span', 'ins-ico', x.ico), (() => { const d = mk('div'); d.append(mk('b', '', x.t), mk('p', '', x.s)); return d; })()); return c;
  }
  BT.insightCard = insightCard;
  function renderInsights() {
    const L = insights(); if (!L.length) { empty($('home-ins'), 'Đang tải…'); return empty($('insights'), 'Đang tải…'); }
    $('insights').replaceChildren(...L.map(insightCard));
    // trang Hôm nay: các điểm nhấn có thể bấm, ưu tiên tín hiệu vĩ mô
    const pick = L.filter((x) => x.k && !/hôm nay$/.test(x.t)).slice(0, 4);
    $('home-ins').replaceChildren(...(pick.length ? pick : L.slice(0, 4)).map(insightCard));
  }

  // ---------- bản đồ nhiệt toàn thế giới ----------
  let hP = 'chg';
  const PER = [['chg', 'Hôm nay'], ['w', '1 tuần'], ['m', '1 tháng'], ['ytd', 'Năm nay'], ['y', '1 năm']];
  const SCALE = { chg: 0.03, w: 0.06, m: 0.1, ytd: 0.3, y: 0.3 };
  const pv = (x, p) => (p === 'chg' ? x.chg : x.r && x.r[p]);
  const tint = (el, v, p) => { if (typeof v !== 'number') return; const a = Math.min(1, Math.abs(v) / SCALE[p]); el.style.background = `color-mix(in srgb, var(${v >= 0 ? '--up' : '--down'}) ${Math.round(14 + a * 66)}%, var(--panel))`; };
  BT.tint = tint;
  function renderHeat() {
    chips($('heat-per'), PER, hP, (v) => { hP = v; renderHeat(); });
    const groups = BT.GROUPS.filter(([g]) => !['vang'].includes(g)).map(([g, ico, l]) => [g, ico, l, items(g)]).filter((x) => x[3].length);
    if (!groups.length) return empty($('wheat'), 'Đang tải…');
    $('wheat').replaceChildren(...groups.map(([g, ico, l, list]) => {
      const box = mk('div', 'wh-g'); box.appendChild(mk('div', 'wh-t', ico + ' ' + l));
      const grid = mk('div', 'wh-grid');
      list.forEach((x) => {
        const v = pv(x, hP); const t = mk('button', 'wh-tile'); t.type = 'button'; t.title = nameOf(x.k) + ': ' + fmtNum(x.price) + ' ' + (x.unit || '');
        t.append(mk('span', 'wh-n', (A[x.k] && A[x.k].s) || x.s), mk('b', '', pct1(v)), mk('small', '', nameOf(x.k)));
        tint(t, v, hP); t.onclick = () => openAsset(x.k); grid.appendChild(t);
      });
      box.appendChild(grid); return box;
    }));
  }

  // ---------- hàng hóa → doanh nghiệp Việt Nam ----------
  const HH_VN = ['brent', 'rb', 'ng', 'hrc', 'tio', 'hg', 'coffee', 'rice', 'sugar', 'cotton', 'corn', 'soy', 'wheat', 'xau'];
  function renderHhVn() {
    const host = $('hh-vn'); const list = HH_VN.map((k) => S.L[k]).filter((x) => x && x.r).sort((a, b) => Math.abs(b.r.m || 0) - Math.abs(a.r.m || 0));
    if (!list.length) return empty(host, 'Đang tải…');
    host.replaceChildren(...list.map((x) => {
      const p = BT.PROF[x.k] || {}; const c = mk('article', 'card hhv');
      const h = mk('button', 'hhv-h'); h.type = 'button'; h.onclick = () => openAsset(x.k);
      h.append(mk('b', '', nameOf(x.k)), mk('span', 'pchip ' + updown(x.chg), 'Hôm nay ' + pct1(x.chg)), mk('span', 'num ' + updown(x.r.m), '1 tháng ' + pct1(x.r.m)));
      c.append(h, mk('p', '', p.vn || ''));
      if (p.lq && p.lq.length) c.appendChild(stockChips(p.lq));
      return c;
    }));
  }
  function stockChips(codes) {
    const w = mk('div', 'stk-chips');
    codes.forEach((m) => { const s = BT.stock && BT.stock(m); const b = mk('button', 'chip stk ' + (s ? updown(s.chg) : '')); b.type = 'button'; b.append(mk('b', '', m), document.createTextNode(s ? ' ' + pct1(s.chg) : '')); b.onclick = () => openAsset(m); w.appendChild(b); });
    return w;
  }

  // ---------- tiền tệ: tỷ giá Vietcombank, đường cong lợi suất ----------
  function renderVcb() {
    const L = (S.live && S.live.tygia) || [];
    if (!L.length) return empty($('vcb-tbl'), 'Chưa lấy được tỷ giá Vietcombank.');
    $('vcb-tbl').replaceChildren(...L.map((x) => { const tr = mk('tr'); tr.append(mk('td', 'ma', x.ma), mk('td', 'muted small', x.ten), mk('td', 'num', x.tm ? fmtVnd(x.tm) : '—'), mk('td', 'num', x.ck ? fmtVnd(x.ck) : '—'), mk('td', 'num', fmtVnd(x.ban))); return tr; }));
  }
  function renderCurve() {
    const host = $('ycurve'); const ks = [['irx', '3 tháng', 0.25], ['fvx', '5 năm', 5], ['us10y', '10 năm', 10], ['tyx', '30 năm', 30]].filter(([k]) => S.L[k] && S.L[k].r);
    if (ks.length < 3) return empty(host, 'Đang tải…');
    const back = (x, r) => (typeof r === 'number' ? x.price / (1 + r) : null);
    const ser = [['Hiện tại', (x) => x.price, '--c1'], ['3 tháng trước', (x) => back(x, x.r.m3), '--c3'], ['1 năm trước', (x) => back(x, x.r.y), '--c5']].map(([n, f, c], i) => ({ n, c: css(c), dash: i ? '4 4' : null, pts: ks.map(([k, l, yrs]) => ({ l, yrs, v: f(S.L[k]) })).filter((p) => typeof p.v === 'number') }));
    host.replaceChildren();
    const w = host.clientWidth || 600, h = 240, m = { t: 14, r: 16, b: 30, l: 44 };
    const x = d3.scalePoint().domain(ks.map((k) => k[1])).range([m.l, w - m.r]).padding(0.3);
    const all = ser.flatMap((s) => s.pts.map((p) => p.v)); const y = d3.scaleLinear().domain([d3.min(all) - 0.2, d3.max(all) + 0.2]).nice().range([h - m.b, m.t]);
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Đường cong lợi suất trái phiếu Mỹ');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat((v) => d3.format('.1f')(v) + '%').tickSize(0)).call((g) => g.select('.domain').remove());
    ser.slice().reverse().forEach((s) => {
      svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke', s.c).attr('stroke-width', s.dash ? 1.6 : 2.6).attr('stroke-dasharray', s.dash).attr('d', d3.line().x((p) => x(p.l)).y((p) => y(p.v)));
      svg.append('g').selectAll('circle').data(s.pts).join('circle').attr('cx', (p) => x(p.l)).attr('cy', (p) => y(p.v)).attr('r', s.dash ? 3 : 4.5).attr('fill', s.c);
    });
    svg.append('g').selectAll('text').data(ser[0].pts).join('text').attr('x', (p) => x(p.l)).attr('y', (p) => y(p.v) - 10).attr('text-anchor', 'middle').attr('class', 'lbl').text((p) => d3.format('.2f')(p.v));
    $('ycurve-lg').replaceChildren(...ser.map((s) => { const sp = mk('span'); const i = mk('i'); i.style.background = s.c; sp.append(i, document.createTextNode(s.n)); return sp; }));
  }

  // ---------- năm nay: xếp hạng mọi thị trường ----------
  let rkG = 'all';
  function renderRank() {
    const L = Object.values(S.L).filter((x) => x.r && typeof x.r.ytd === 'number' && !isYield(x) && x.k !== 'vix');
    const gs = BT.GROUPS.filter(([g]) => L.some((x) => x.g === g));
    chips($('rank-g'), [['all', 'Tất cả'], ...gs.map(([g, ico, l]) => [g, ico + ' ' + l])], rkG, (v) => { rkG = v; renderRank(); });
    const list = L.filter((x) => rkG === 'all' || x.g === rkG).sort((a, b) => b.r.ytd - a.r.ytd);
    if (!list.length) return empty($('rank-ytd'), 'Đang tải…');
    const mx = d3.max(list, (x) => Math.abs(x.r.ytd)) || 0.01;
    $('rank-ytd').replaceChildren(...list.map((x, i) => {
      const row = mk('button', 'yb rk'); row.type = 'button'; row.onclick = () => openAsset(x.k);
      const bar = mk('div', 'yb-track'); const fill = mk('i', updown(x.r.ytd)); fill.style.width = (Math.abs(x.r.ytd) / mx * 50) + '%'; fill.style[x.r.ytd >= 0 ? 'left' : 'right'] = '50%'; bar.appendChild(fill);
      row.append(mk('span', 'yb-name', (i + 1) + '. ' + nameOf(x.k)), bar, mk('b', 'num ' + updown(x.r.ytd), fmtPct(x.r.ytd, 1)));
      return row;
    }));
  }

  // ======================= HỒ SƠ TÀI SẢN =======================
  const hx = {}; // lịch sử đã tải thêm
  async function histOf(k) {
    if (S.hist[k]) return S.hist[k];
    if (hx[k]) return hx[k];
    const r = await fetch('/api/history?k=' + encodeURIComponent(k)); if (!r.ok) throw new Error('history ' + k);
    const j = await r.json(); hx[k] = j.s[k] || null; return hx[k];
  }
  // giá đóng cửa kèm giá hiện tại ở cuối
  function withNow(h, price, t) {
    const d = h.d.slice(), c = h.c.slice(); if (typeof price !== 'number') return { d, c };
    const ld = Math.floor(((t || Date.now()) + 7 * 3600e3) / DAY);
    if (ld < d[d.length - 1]) return { d, c }; // giá hiện tại cũ hơn lịch sử: không ghép để tránh cú nhảy giả
    if (ld > d[d.length - 1]) { if (price !== c[c.length - 1]) { d.push(ld); c.push(price); } } else c[c.length - 1] = price;
    return { d, c };
  }
  const at = (s, x) => { const i = idxAt(s.d, x); return i < 0 ? null : s.c[i]; };
  function techOf(s) {
    const n = s.c.length; const p = s.c[n - 1], last = s.d[n - 1];
    const ret = (x) => { const v = at(s, x); return v && x >= s.d[0] ? p / v - 1 : null; };
    const i1 = Math.max(0, idxAt(s.d, last - 365)); const yr = s.c.slice(i1);
    let peak = yr[0], mdd = 0; yr.forEach((v) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
    const lr = d3.range(1, yr.length).map((i) => Math.log(yr[i] / yr[i - 1]));
    const vol = (d3.deviation(lr) || 0) * Math.sqrt(lr.length * 365 / Math.max(1, last - s.d[i1]));
    let rsi = null;
    if (n > 15) { let g = 0, l = 0; for (let i = 1; i <= 14; i++) { const x = s.c[i] - s.c[i - 1]; if (x > 0) g += x; else l -= x; } g /= 14; l /= 14;
      for (let i = 15; i < n; i++) { const x = s.c[i] - s.c[i - 1]; g = (g * 13 + Math.max(0, x)) / 14; l = (l * 13 + Math.max(0, -x)) / 14; } rsi = l === 0 ? 100 : 100 - 100 / (1 + g / l); }
    const ma = (k) => (n >= k ? d3.mean(s.c.slice(n - k)) : null);
    return { price: p, r: { w: ret(last - 7), m: ret(last - 30), m3: ret(last - 91), ytd: ret(yearStart(yearOf(last)) - 1), y: ret(last - 365), y3: ret(last - 1096), y5: ret(last - 1826) },
      hi52: d3.max(yr), lo52: d3.min(yr), ma50: ma(50), ma200: ma(200), rsi, vol, mdd };
  }
  function season(s) {
    // lời/lỗ từng tháng dương lịch đã kết thúc
    const by = d3.range(12).map(() => []); let prevEnd = null, prevKey = null;
    s.d.forEach((d, i) => { const key = yearOf(d) * 12 + monthOf(d); if (prevKey !== null && key !== prevKey) { by[prevKey % 12].push({ end: s.c[i - 1] }); } prevKey = key; });
    const months = []; let lastClose = null, lastKey = null;
    s.d.forEach((d, i) => { const key = yearOf(d) * 12 + monthOf(d); if (lastKey !== null && key !== lastKey) { months.push({ key: lastKey, c: s.c[i - 1] }); } lastKey = key; lastClose = s.c[i]; });
    const out = d3.range(12).map(() => []);
    for (let i = 1; i < months.length; i++) if (months[i].key === months[i - 1].key + 1) out[months[i].key % 12].push(months[i].c / months[i - 1].c - 1);
    return out.map((a, m) => ({ m, avg: a.length ? d3.mean(a) : null, up: a.length ? a.filter((v) => v > 0).length / a.length : null, n: a.length }));
  }
  // tương quan theo tuần trong 2 năm gần nhất
  function corr(a, b) {
    const end = Math.min(a.d[a.d.length - 1], b.d[b.d.length - 1]); const xs = [], ys = [];
    let pa = null, pb = null;
    for (let x = end - 730; x <= end; x += 7) { const va = at(a, x), vb = at(b, x); if (va && vb && pa && pb) { xs.push(Math.log(va / pa)); ys.push(Math.log(vb / pb)); } pa = va; pb = vb; }
    if (xs.length < 20) return null;
    const mx = d3.mean(xs), my = d3.mean(ys); let sxy = 0, sxx = 0, syy = 0;
    xs.forEach((v, i) => { sxy += (v - mx) * (ys[i] - my); sxx += (v - mx) ** 2; syy += (ys[i] - my) ** 2; });
    return sxy / Math.sqrt(sxx * syy);
  }

  let dr = null; // trạng thái hồ sơ đang mở
  function openAsset(k) {
    const stock = /^[A-Z0-9]{3,4}$/.test(k) && !S.L[k];
    const live = stock ? null : S.L[k];
    if (!stock && !live) return toast('Chưa có dữ liệu ' + k + '.');
    dr = { k, stock, range: 365, ma: true, h: null };
    $('drawer').hidden = false; document.body.classList.add('noscroll');
    renderDrawer();
    $('dr-close').focus();
    if (location.hash.indexOf('?') < 0) history.replaceState(null, '', location.hash.split('?')[0] + '?xem=' + k);
    histOf(k).then((h) => { if (dr && dr.k === k) { dr.h = h; renderDrawer(); } }).catch((e) => { console.error(e); if (dr && dr.k === k) { dr.h = false; renderDrawer(); } });
  }
  BT.openAsset = openAsset;
  BT.on('th', () => { if (dr && dr.h) renderDrawer(); });
  function closeDrawer() { $('drawer').hidden = true; document.body.classList.remove('noscroll'); dr = null; history.replaceState(null, '', location.hash.split('?')[0]); }
  $('dr-close').onclick = closeDrawer; $('drawer').querySelector('.drawer-bg').onclick = closeDrawer;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && dr) closeDrawer(); });

  function renderDrawer() {
    const { k, stock } = dr; const body = $('dr-body');
    const st = stock ? BT.stock(k) : null; const live = stock ? null : S.L[k];
    const price = stock ? (st && st.gia) : live.price; const chg = stock ? (st && st.chg) : live.chg; const t = stock ? (S.vnData && S.vnData.t) : live.t;
    const s = dr.h ? withNow(dr.h, price, t) : null; const tech = s && s.c.length > 20 ? techOf(s) : null;
    const T = { r: { ...(live && live.r), ...(tech && tech.r) }, hi52: (live && live.hi52) || (tech && tech.hi52), lo52: (live && live.lo52) || (tech && tech.lo52), ma50: (live && live.ma50) || (tech && tech.ma50), ma200: (live && live.ma200) || (tech && tech.ma200), rsi: (live && live.rsi) || (tech && tech.rsi), vol: (live && live.vol) || (tech && tech.vol), mdd: (live && live.mdd) || (tech && tech.mdd) };
    const grp = stock ? (st && st.ng ? 'nganh' : 'vn') : live.g;
    const fp = stock ? fmtVnd : fmtNum;
    const prof = stock ? (st && st.ng ? BT.PROF[st.ng] : null) : BT.PROF[k] || BT.GPROF[grp];
    const out = [];

    // đầu hồ sơ
    const head = mk('div', 'dr-head');
    const tl = mk('div'); tl.append(mk('div', 'eyebrow', stock ? 'Cổ phiếu ' + (st ? ['HOSE', 'HNX', 'UPCoM'][st.san] + (st.ng ? ' · ' + nameOf(st.ng) : '') : '') : (BT.GROUPS.find((g) => g[0] === grp) || ['', ''])[1] + ' ' + gname(grp)),
      mk('h2', '', stock ? k + (st && st.ten && st.ten !== k ? ' – ' + st.ten : '') : nameOf(k)));
    const pr = mk('div', 'dr-price'); pr.append(mk('b', '', typeof price === 'number' ? (stock ? fmtVnd(price) : fmtNum(price)) : '—'), mk('small', 'muted', stock ? 'đồng/cổ phiếu' : live.unit || ''), mk('span', 'pchip ' + updown(chg), typeof chg === 'number' ? arrow(chg) + ' ' + fmtPct(chg).replace(/^[+-]/, '') : '—'));
    tl.appendChild(pr); if (t) tl.appendChild(mk('div', 'muted small', 'Cập nhật ' + fmtHM(new Date(t)) + ' ' + fmtDM(new Date(t)) + ((live && live.src) ? ' · ' + live.src : stock ? ' · SSI iBoard, VNDirect' : '')));
    if (BT.alertBtn || BT.watchBtn) { const bt = mk('div', 'dr-btns'); if (BT.watchBtn) bt.appendChild(BT.watchBtn(k)); if (BT.alertBtn) bt.appendChild(BT.alertBtn(k)); tl.appendChild(bt); }
    head.appendChild(tl); out.push(head);

    // lời/lỗ theo kỳ
    const rets = mk('div', 'dr-rets');
    [['Hôm nay', chg], ['1 tuần', T.r.w], ['1 tháng', T.r.m], ['3 tháng', T.r.m3], ['Năm nay', T.r.ytd], ['1 năm', T.r.y], ['3 năm', T.r.y3], ['5 năm', T.r.y5]].forEach(([l, v]) => { const d = mk('div', 'stat'); d.append(mk('span', '', l), mk('b', updown(v), typeof v === 'number' ? fmtPct(v, 1) : dr.h === null ? '…' : '—')); rets.appendChild(d); });
    out.push(rets);

    // cổ phiếu: thông tin phiên
    if (stock && st) {
      const kv = mk('div', 'kv2 dr-kv'); const add = (a, b, c) => kv.append(mk('span', 'muted', a), mk('b', c || '', b));
      add('Tham chiếu · Trần · Sàn', fmtVnd(st.tc) + ' · ' + fmtVnd(st.tran) + ' · ' + fmtVnd(st.sanp));
      add('Giá trị giao dịch', d3.format(',.1f')(st.gt / 1e9) + ' tỷ đồng (' + d3.format(',.0f')(st.kl) + ' cp)');
      const nn = (st.nm - st.nb) / 1e9; add('Khối ngoại', 'mua ' + d3.format(',.1f')(st.nm / 1e9) + ' · bán ' + d3.format(',.1f')(st.nb / 1e9) + ' · ròng ' + d3.format('+,.1f')(nn) + ' tỷ', updown(nn));
      out.push(kv);
      const ce = ((S.lich && S.lich.doanh_nghiep) || []).filter((e) => e.ma === k);
      if (ce.length) { const b = mk('div', 'card dr-note'); b.appendChild(mk('b', '', 'Sự kiện sắp tới')); ce.forEach((e) => b.appendChild(mk('div', '', fmtDM(new Date(e.t)) + ': ' + e.ten))); out.push(b); }
    }

    // biểu đồ
    const cb = mk('div', 'dr-chart');
    const tools = mk('div', 'chart-tools'); const seg = mk('div', 'seg');
    [[91, '3T'], ['ytd', 'Năm nay'], [365, '1N'], [1096, '3N'], [1826, '5N']].forEach(([v, l]) => { const b = mk('button', String(dr.range) === String(v) ? 'on' : '', l); b.type = 'button'; b.onclick = () => { dr.range = v; renderDrawer(); }; seg.appendChild(b); });
    const sw = mk('label', 'switch'); const inp = mk('input'); inp.type = 'checkbox'; inp.checked = dr.ma; inp.onchange = () => { dr.ma = inp.checked; renderDrawer(); }; sw.append(inp, document.createTextNode(' Đường MA50, MA200'));
    const sw2 = mk('label', 'switch'); const inp2 = mk('input'); inp2.type = 'checkbox'; inp2.checked = dr.sig !== false; inp2.onchange = () => { dr.sig = inp2.checked; renderDrawer(); }; sw2.append(inp2, document.createTextNode(' Tín hiệu Mua mạnh'));
    const sigNote = mk('p', 'note dr-sig');
    const toTH = mk('button', 'linkish dr-th3', 'Xem trên biểu đồ nhiều phương pháp →'); toTH.type = 'button';
    toTH.onclick = () => { closeDrawer(); location.hash = 'chien-luoc'; BT.need('chien-luoc').then(() => setTimeout(() => BT.openTongHop && BT.openTongHop(k), 300)).catch(() => {}); };
    const toNG = mk('button', 'linkish dr-th3', 'Xem nền giá, khối lượng và pocket pivot →'); toNG.type = 'button';
    toNG.onclick = () => { closeDrawer(); location.hash = 'chien-luoc'; BT.need('chien-luoc').then(() => setTimeout(() => BT.openNenGia && BT.openNenGia(k), 300)).catch(() => {}); };
    const isVn = (S.vnList || []).some((x) => x.ma === k);
    tools.append(seg, sw, sw2); const host = mk('div', 'chart'); cb.append(tools, host, sigNote, toTH); if (isVn) cb.appendChild(toNG); out.push(cb);

    // đọc nhanh tình hình
    const rd = mk('div', 'card dr-read'); rd.appendChild(mk('h3', '', 'Đọc nhanh tình hình'));
    const ul = mk('ul', 'g-facts');
    if (typeof T.hi52 === 'number' && T.hi52 > T.lo52 && typeof price === 'number') {
      const p = (price - T.lo52) / (T.hi52 - T.lo52);
      const li = mk('li'); li.append(document.createTextNode(`Trong 52 tuần: đáy ${fp(T.lo52)}, đỉnh ${fp(T.hi52)}. Giá đang ở ${Math.round(p * 100)}% quãng đường từ đáy lên đỉnh, cách đỉnh ${fmtPct(price / T.hi52 - 1, 1)}.`));
      const bar = range52({ price, hi52: T.hi52, lo52: T.lo52 }); bar.classList.add('wide'); li.appendChild(bar); ul.appendChild(li);
    }
    if (T.ma50 && T.ma200 && typeof price === 'number') {
      const a = price > T.ma50, b = price > T.ma200;
      ul.appendChild(mk('li', '', (a && b ? 'Giá nằm trên cả đường trung bình 50 và 200 phiên: xu hướng tăng.' : !a && !b ? 'Giá nằm dưới cả đường trung bình 50 và 200 phiên: xu hướng giảm.' : a ? '↗️ Giá trên đường 50 phiên nhưng dưới đường 200 phiên: đang hồi phục trong xu hướng dài hạn còn yếu.' : '↘️ Giá dưới đường 50 phiên nhưng trên đường 200 phiên: điều chỉnh ngắn hạn trong xu hướng dài hạn còn tốt.') + ` (MA50 ${fp(T.ma50)}, MA200 ${fp(T.ma200)})`));
    }
    if (typeof T.rsi === 'number') ul.appendChild(mk('li', '', `RSI 14 phiên: ${Math.round(T.rsi)}. ` + (T.rsi >= 70 ? 'Tăng quá nóng, dễ có nhịp điều chỉnh.' : T.rsi <= 30 ? 'Bị bán quá mức, có thể sắp có nhịp hồi.' : 'Trung tính, chưa quá nóng hay quá lạnh.')));
    if (typeof T.vol === 'number' && T.vol > 0) ul.appendChild(mk('li', '', `Độ biến động ${d3.format('.0%')(T.vol)}/năm: một tháng bình thường giá có thể lên xuống khoảng ±${d3.format('.1%')(T.vol / Math.sqrt(12))}. ` + (T.vol > 0.5 ? 'Rất rủi ro.' : T.vol > 0.25 ? 'Rủi ro cao.' : T.vol > 0.12 ? 'Rủi ro vừa.' : 'Khá ổn định.')));
    if (typeof T.mdd === 'number') ul.appendChild(mk('li', '', `Lúc tệ nhất trong 1 năm qua, người mua ở đỉnh bị lỗ tạm thời ${fmtPct(T.mdd, 1)}.`));
    if (!ul.children.length) ul.appendChild(mk('li', 'muted', dr.h === null ? 'Đang tải lịch sử giá…' : 'Chưa đủ dữ liệu.'));
    rd.appendChild(ul); out.push(rd);

    // mùa vụ và tương quan
    const two = mk('div', 'two');
    const ss = mk('div', 'card'); ss.appendChild(mk('h3', '', 'Theo mùa: tháng nào thường tăng?'));
    const cc = mk('div', 'card'); cc.appendChild(mk('h3', '', 'Đi cùng chiều với thị trường nào?'));
    two.append(ss, cc); out.push(two);

    // hồ sơ
    if (prof) {
      const pc = mk('div', 'card dr-prof'); pc.appendChild(mk('h3', '', stock ? 'Về ngành ' + nameOf(st.ng) : 'Hồ sơ'));
      [['Nó là gì?', prof.la], ['Liên quan gì tới người Việt?', prof.vn], ['Cái gì làm giá lên xuống?', prof.yt]].filter(([, v]) => v).forEach(([a, b]) => pc.append(mk('h4', '', a), mk('p', '', b)));
      if (prof.lq && prof.lq.length) { pc.appendChild(mk('h4', '', stock ? 'Cổ phiếu cùng ngành' : 'Cổ phiếu Việt Nam liên quan')); pc.appendChild(stockChips(prof.lq.filter((m) => m !== k))); }
      out.push(pc);
    }
    out.push(mk('p', 'note', 'Thông tin tham khảo, không phải khuyến nghị đầu tư.'));
    body.replaceChildren(...out);

    // vẽ phần cần lịch sử
    if (!s) { empty(host, dr.h === false ? 'Không tải được lịch sử giá.' : 'Đang tải lịch sử giá…'); empty(ss, ''); ss.prepend(mk('h3', '', 'Theo mùa: tháng nào thường tăng?')); empty(cc, ''); cc.prepend(mk('h3', '', 'Đi cùng chiều với thị trường nào?')); return; }
    const from = dr.range === 'ytd' ? yearStart(yearOf(today())) - 1 : today() - dr.range;
    let i0 = idxAt(s.d, from); if (i0 < 0) i0 = 0;
    const pts = s.d.slice(i0).map((d, j) => ({ x: dayDate(d), y: s.c[i0 + j], v: s.c[i0 + j] }));
    const ser = [{ n: stock ? k : nameOf(k), c: css('--c1'), pts }];
    if (dr.ma) [[50, '--c3', 'MA50'], [200, '--c5', 'MA200']].forEach(([n, c, l]) => {
      const p2 = []; for (let i = Math.max(i0, n - 1); i < s.c.length; i++) { const v = d3.mean(s.c.slice(i - n + 1, i + 1)); p2.push({ x: dayDate(s.d[i]), y: v, v }); }
      if (p2.length > 1) ser.push({ n: l, c: css(c), pts: p2, w: 1.4, dash: '4 3' });
    });
    // tín hiệu Mua mạnh theo luật ở trang Chiến lược: chấm ngày bắt đầu mỗi đợt RSI dưới 30
    let marks = null;
    if (dr.sig !== false) {
      if (!window.KTTinHieu || !BT.thHoldTxt) { if (!dr.thLoad && BT.need) { dr.thLoad = 1; BT.need('hom-nay').then(() => { if (dr) renderDrawer(); }).catch(() => {}); } }
      else {
        const r = s.c.length > 260 ? KTTinHieu.rate(s) : null;
        if (r) {
          marks = []; const t0 = s.d[i0]; const ok = css('--up');
          r.lab.forEach((l, i) => { if (l === 'manh' && r.lab[i - 1] !== 'manh' && r.d[i] >= t0) marks.push({ x: dayDate(r.d[i]), v: s.c[idxAt(s.d, r.d[i])], c: ok }); });
          const p = r.perf.manh; const nEp = r.lab.filter((l, i) => l === 'manh' && r.lab[i - 1] !== 'manh').length;
          sigNote.textContent = 'Chấm xanh: ngày bắt đầu một đợt tín hiệu Mua mạnh (RSI dưới 30). Trong 6 năm có ' + nEp + ' đợt, ' + p.n + ' ngày'
            + (p.n ? '; sau ' + BT.thHoldTxt() + ' giá cao hơn ' + d3.format('.0%')(p.win) + ' số ngày, lời TB ' + fmtPct(p.ret, 1) + ' (mua ngày bất kỳ: ' + d3.format('.0%')(r.base.win) + ', ' + fmtPct(r.base.ret, 1) + ').' : '.')
            + (r.now === 'manh' ? ' Hôm nay đang có tín hiệu này.' : '');
        } else sigNote.textContent = 'Chưa đủ 1 năm giá để tính tín hiệu.';
      }
    }
    requestAnimationFrame(() => { if (host.isConnected) BT.lineChart(host, ser, { area: true, h: 260, marks, yfmt: (v) => (Math.abs(v) >= 100 ? d3.format(',.0f')(v) : fmtNum(v)) }); });

    const se = season(s); const valid = se.filter((x) => x.avg !== null);
    if (valid.length >= 6) {
      const bars = mk('div', 'season'); const mx = d3.max(valid, (x) => Math.abs(x.avg)) || 0.01; const cur = monthOf(today());
      se.forEach((x) => { const c = mk('div', 'sz' + (x.m === cur ? ' cur' : '')); const bw = mk('div', 'sz-bar'); const f = mk('i', updown(x.avg)); f.style.height = (x.avg === null ? 0 : Math.abs(x.avg) / mx * 50) + '%'; f.style[x.avg >= 0 ? 'bottom' : 'top'] = '50%'; bw.appendChild(f);
        c.title = 'Tháng ' + (x.m + 1) + ': trung bình ' + (x.avg === null ? '—' : fmtPct(x.avg, 1)) + ', tăng ' + (x.up === null ? '—' : Math.round(x.up * 100) + '%') + ' số năm (' + x.n + ' năm)';
        c.append(mk('small', 'num ' + updown(x.avg), x.avg === null ? '' : d3.format('+.1%')(x.avg)), bw, mk('span', '', 'T' + (x.m + 1))); bars.appendChild(c); });
      const best = valid.reduce((a, b) => (b.avg > a.avg ? b : a)), worst = valid.reduce((a, b) => (b.avg < a.avg ? b : a)); const cm = se[cur];
      ss.append(bars, mk('p', 'note', `Trung bình ${d3.max(valid, (x) => x.n)} năm gần nhất. Tốt nhất: tháng ${best.m + 1} (${fmtPct(best.avg, 1)}), tệ nhất: tháng ${worst.m + 1} (${fmtPct(worst.avg, 1)}).` + (cm.avg !== null ? ` Tháng này (T${cur + 1}) tăng ${Math.round(cm.up * 100)}% số năm.` : '') + ' Mùa vụ chỉ là xu hướng thống kê, không phải quy luật.'));
    } else ss.appendChild(mk('p', 'muted', 'Chưa đủ dữ liệu nhiều năm.'));

    const REF = ['vnindex', 'spx', 'xau', 'dxy', 'btc', 'wti', 'us10y'].filter((r) => r !== k && S.hist[r]);
    const cs = REF.map((r) => ({ r, v: corr(s, S.hist[r]) })).filter((x) => x.v !== null);
    if (cs.length) {
      const list = mk('div', 'corr');
      cs.forEach(({ r, v }) => { const row = mk('div', 'corr-r'); const bar = mk('div', 'yb-track'); const f = mk('i', v >= 0 ? 'up' : 'down'); f.style.width = Math.abs(v) * 50 + '%'; f.style[v >= 0 ? 'left' : 'right'] = '50%'; bar.appendChild(f);
        row.append(mk('span', '', nameOf(r)), bar, mk('b', 'num', d3.format('+.2f')(v)), mk('small', 'muted', v > 0.6 ? 'cùng chiều mạnh' : v > 0.3 ? 'khá cùng chiều' : v < -0.3 ? 'ngược chiều' : 'ít liên quan')); list.appendChild(row); });
      cc.append(list, mk('p', 'note', 'Hệ số tương quan theo tuần trong 2 năm: +1 là luôn đi cùng chiều, −1 là luôn ngược chiều, gần 0 là không liên quan. Tài sản ít tương quan giúp đa dạng hóa danh mục.'));
    } else cc.appendChild(mk('p', 'muted', 'Chưa đủ dữ liệu.'));
  }

  function renderAll() {
    renderTables(); renderInsights(); renderHeat(); renderHhVn(); renderVcb(); renderCurve(); renderRank();
    if (dr && !dr.h) renderDrawer();
  }
  BT.on('live', renderAll);
  BT.on('vn', () => { renderHhVn(); renderInsights(); if (dr && dr.stock) renderDrawer(); });
  BT.on('hist', () => { if (dr) renderDrawer(); });
  BT.on('resize', () => { if (S.live) renderCurve(); if (dr && dr.h) renderDrawer(); });
  BT.on('theme', () => { if (S.live) renderAll(); if (dr) renderDrawer(); });
  // mở hồ sơ từ đường dẫn chia sẻ, vd #thi-truong?xem=xau
  BT.on('live', () => { const m = location.hash.match(/\?xem=([\w]+)/); if (m && !dr) openAsset(m[1]); });
})();
