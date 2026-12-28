// Mục "Doanh nghiệp tốt, giá rẻ hơn lịch sử" (kiểu Buffett) ở trang Chiến lược.
// Chỉ số tài chính theo quý từ /api/fund (Vietcap, từ 2018), giá hôm nay từ /api/vn. Luật cố định, không chỉnh theo kết quả:
// chất lượng = ROE ≥15% ở ít nhất 4/5 năm gần nhất và hiện tại, lợi nhuận 4 quý gần nhất cao hơn 5 năm trước, không năm nào lỗ,
// nợ/vốn ≤1 (ngân hàng: nợ xấu ≤2%, công ty tài chính khác bỏ qua tiêu chí nợ);
// giá = P/E hôm nay (ngân hàng: P/B) thấp hơn trung vị 5 năm của chính nó.
(() => {
  const { $, mk, store, fmtPct, S } = BT;
  const pc0 = (v) => (v === null || !isFinite(v) ? '—' : d3.format('.0%')(v));
  const n1 = (v) => (v === null || !isFinite(v) ? '—' : d3.format('.1f')(v).replace('.', ','));
  const ty = (v) => d3.format(',.0f')(v).replace(/,/g, '.') + ' tỷ';
  const med = (a) => { const b = a.filter((v) => v !== null && isFinite(v)).sort((p, q) => p - q); return b.length ? b[b.length >> 1] : null; };
  const tenNganh = (c) => { const a = c && ((BT.A && BT.A[c]) || (S.L && S.L[c])); return a && a.n ? a.n.split(' (')[0] : ''; };
  const st = { f: store.get('gt.f', 're'), show: 30 };
  let rows = null, running = false, loi = [];

  // tính các tiêu chí của một mã từ chuỗi quý
  function eval1(k, x, v) {
    // Vietcap thiếu vài quý, nên tìm mốc theo mã quý (năm*10+quý), không theo vị trí
    const n = x.q.length - 1; if (n < 12 || x.q[n] < 20262) return null;
    const at = (code) => { let j = -1; x.q.forEach((c, i) => { if (c <= code) j = i; }); return j; };
    const qi = (c) => Math.floor(c / 10) * 4 + (c % 10);
    const Y = [5, 4, 3, 2, 1, 0].map((y) => at(x.q[n] - 10 * y));
    if (Y[0] < 0 || x.q[n] - x.q[Y[0]] > 60 || new Set(Y).size < 6) return null;
    const prof = (i) => (x.pe[i] > 0 ? x.cap[i] / x.pe[i] : x.pe[i] < 0 ? -1 : null);
    const eq = (i) => (x.pb[i] > 0 ? x.cap[i] / x.pb[i] : null);
    const roe5 = Y.slice(1).map((i) => x.roe[i]);
    const bank = x.nim[n] > 0, tc = v.ng === 'vnfin';
    const p0 = prof(Y[0]), p1 = prof(n);
    const cagr = p0 > 0 && p1 > 0 ? (p1 / p0) ** (4 / (qi(x.q[n]) - qi(x.q[Y[0]]))) - 1 : null;
    const lo = Y.some((i) => prof(i) !== null && prof(i) <= 0);
    const cap = x.sh[n] * v.gia / 1e9;
    const peNow = p1 > 0 ? cap / p1 : null, pbNow = eq(n) ? cap / eq(n) : null;
    const rng = d3.range(Y[0], n + 1);
    const peMed = med(rng.map((i) => x.pe[i]).filter((z) => z > 0 && z < 100)), pbMed = med(rng.map((i) => x.pb[i]).filter((z) => z > 0));
    const c = {
      roe: roe5.filter((z) => z >= 0.15).length >= 4 && x.roe[n] >= 0.15,
      ln: cagr !== null && cagr > 0 && !lo,
      no: bank ? x.npl[n] !== null && x.npl[n] <= 0.02 : tc || (x.de[n] !== null && x.de[n] <= 1),
    };
    const now = bank ? pbNow : peNow, hist = bank ? pbMed : peMed;
    return { k, ten: v.ten, ng: v.ng, bank, tc, roeNow: x.roe[n], roeMin: Math.min(...roe5), roeOk: roe5.filter((z) => z >= 0.15).length, cagr, lo, de: x.de[n], npl: x.npl[n], now, hist, giam: now && hist ? now / hist - 1 : null, dy: x.dy[n], cap, c, tot: c.roe && c.ln && c.no, re: now !== null && hist !== null && now < hist };
  }

  async function run() {
    if (running) return; const host = $('gt-list'); if (!host) return;
    const U = (S.vnList || []).filter((v) => v.gt >= 1e9 && v.gia > 0);
    if (!U.length) return;
    running = true; rows = []; loi = []; const prog = $('gt-prog'); let done = 0;
    const info = {}; U.forEach((v) => { info[v.ma] = v; });
    const B = []; for (let i = 0; i < U.length; i += 15) B.push(U.slice(i, i + 15).map((v) => v.ma));
    const work = async () => {
      while (B.length) {
        const b = B.shift(); let s = {};
        try { const j = await fetch('/api/fund?k=' + b.join(',')).then((r) => r.json()); s = j.s || {}; } catch (e) { /* lô lỗi */ }
        b.forEach((k) => { const x = s[k]; if (!x) { loi.push(k); return; } const r = eval1(k, x, info[k]); if (r) rows.push(r); });
        done += b.length; prog.textContent = 'Đã đọc báo cáo ' + done + '/' + U.length + ' mã…';
      }
    };
    await Promise.all([work(), work(), work()]);
    running = false; rows.sort((a, b) => (a.k < b.k ? -1 : 1));
    const tot = rows.filter((r) => r.tot).length;
    prog.textContent = 'Đã xét ' + rows.length + ' mã có đủ 5 năm số liệu (giao dịch từ 1 tỷ đồng/phiên): ' + tot + ' mã đạt cả 3 tiêu chí chất lượng.' + (loi.length ? ' Chưa tải được ' + loi.length + ' mã.' : '');
    render(); BT.emit('gt');
  }

  const MA27 = () => (BT.vimo && BT.vimo.ma) || {};
  const tot27 = (k) => (MA27()[k] || []).filter((e) => e.dg !== 'rui_ro');
  function render() {
    const host = $('gt-list'); if (!host || !rows) return;
    const tot = rows.filter((r) => r.tot);
    BT.gtTot = {}; tot.forEach((r) => { BT.gtTot[r.k] = 1; });
    const F = [['re', 'Tốt và rẻ hơn lịch sử'], ['tot', 'Tất cả mã đạt chất lượng'], ['nh', 'Ngân hàng'], ['khac', 'Doanh nghiệp khác']];
    if (BT.vimo) F.push(['n27', 'Được công ty chứng khoán nêu tên cho 2027']);
    const cnt = { re: tot.filter((r) => r.re).length, tot: tot.length, nh: tot.filter((r) => r.bank).length, khac: tot.filter((r) => !r.bank).length, n27: tot.filter((r) => tot27(r.k).length).length };
    $('gt-f').replaceChildren(...F.map(([v, t]) => { const b = mk('button', 'chip' + (st.f === v ? ' on' : ''), t + ' (' + cnt[v] + ')'); b.type = 'button'; b.onclick = () => { st.f = v; st.show = 30; store.set('gt.f', v); render(); }; return b; }));
    const L = tot.filter((r) => (st.f === 're' ? r.re : st.f === 'nh' ? r.bank : st.f === 'khac' ? !r.bank : st.f === 'n27' ? tot27(r.k).length : true))
      .sort((a, b) => (a.giam === null) - (b.giam === null) || a.giam - b.giam);
    host.replaceChildren(...L.slice(0, st.show).map((r) => {
      const c = mk('article', 'card gt-card');
      const h = mk('div', 'gt-h'); const a = mk('button', 'linkish', r.k); a.type = 'button'; a.title = 'Xem biểu đồ giá'; a.onclick = () => BT.openNenGia && BT.openNenGia(r.k);
      h.append(a, mk('span', 'muted small', [(r.ten || '').replace(/^[-\s]+/, '').replace(/^Ngân hàng Thương mại Cổ phần /i, 'Ngân hàng ').replace(/^(TCT|Tổng Công ty) /i, '').replace(/ - Công ty Cổ phần$/i, '').replace(/^./, (z) => z.toUpperCase()), tenNganh(r.ng)].filter(Boolean).join(' · ')));
      if (r.giam !== null) h.appendChild(mk('b', r.re ? 'up' : 'muted', r.re ? 'Rẻ hơn ' + pc0(-r.giam) : 'Đắt hơn ' + pc0(r.giam)));
      c.appendChild(h);
      const ul = mk('ul', 'tt-list');
      const li = (t, v, cls) => { const e = mk('li'); e.append(mk('span', 'muted', t), mk('b', cls || '', v)); return e; };
      ul.append(
        li('ROE hiện tại', pc0(r.roeNow)),
        li('ROE thấp nhất 5 năm', pc0(r.roeMin) + ' (' + r.roeOk + '/5 năm ≥15%)'),
        li('Lợi nhuận tăng mỗi năm', fmtPct(r.cagr, 1) + ' (5 năm)', r.cagr > 0 ? 'up' : 'down'),
        r.bank ? li('Nợ xấu', d3.format('.2%')(r.npl).replace('.', ',')) : r.tc ? li('Nợ/vốn', 'không xét (tài chính)') : li('Nợ/vốn', n1(r.de)),
        li(r.bank ? 'P/B hôm nay / TB 5 năm' : 'P/E hôm nay / TB 5 năm', n1(r.now) + ' / ' + n1(r.hist)),
        li('Vốn hóa', ty(r.cap)));
      if (r.dy > 0) ul.appendChild(li('Cổ tức tiền mặt', pc0(r.dy) + '/năm'));
      tot27(r.k).forEach((e) => ul.appendChild(li('Năm 2027', e.n + (e.dg === 'trung_tinh' ? ', trung tính' : '') + ' (' + e.ai.join(', ') + ')', e.dg === 'tich_cuc' ? 'up' : '')));
      c.appendChild(ul); return c;
    }));
    if (!L.length) host.replaceChildren(mk('div', 'empty', 'Không có mã nào trong nhóm này.'));
    const more = $('gt-more'); more.hidden = L.length <= st.show; more.textContent = 'Xem thêm (còn ' + (L.length - st.show) + ' mã)';
    // gần đạt: hụt đúng một tiêu chí
    const gan = rows.filter((r) => !r.tot && [r.c.roe, r.c.ln, r.c.no].filter(Boolean).length === 2 && r.re).sort((a, b) => b.roeNow - a.roeNow).slice(0, 12);
    const why = (r) => (!r.c.roe ? 'ROE chưa đều' : !r.c.ln ? 'lợi nhuận chưa tăng đều' : r.bank ? 'nợ xấu cao' : 'nợ cao');
    $('gt-gan').replaceChildren(...gan.map((r) => { const e = mk('li'); const a = mk('button', 'linkish', r.k); a.type = 'button'; a.onclick = () => BT.openNenGia && BT.openNenGia(r.k); e.append(a, mk('span', 'muted', ' hụt: ' + why(r) + ', ROE ' + pc0(r.roeNow) + ', rẻ hơn lịch sử ' + pc0(-r.giam))); return e; }));
  }

  $('gt-more').addEventListener('click', () => { st.show += 30; render(); });
  $('gt-run').addEventListener('click', () => run());
  const go = () => { if (BT.view === 'chien-luoc' && !rows && S.vnList) run(); };
  BT.on('view', go); BT.on('vn', go); BT.on('vimo', render); go();
})();
