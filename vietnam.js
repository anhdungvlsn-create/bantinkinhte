// Thị trường > Việt Nam: các chỉ số, độ rộng 3 sàn, dòng tiền khối ngoại, ngành, bản đồ cổ phiếu, bảng xếp hạng và tìm mã.
// Tự tải /api/vn (toàn bộ cổ phiếu 3 sàn) mỗi phút, cung cấp BT.stock(mã) cho hồ sơ cổ phiếu.
(() => {
  const { $, mk, empty, css, chips, fmtNum, fmtVnd, fmtPct, fmtHM, updown, arrow, S } = BT;
  const SAN = ['HOSE', 'HNX', 'UPCoM'];
  const NG = { vnfin: 'Tài chính', vnreal: 'Bất động sản', vnmat: 'Nguyên vật liệu', vnind: 'Công nghiệp', vncons: 'Tiêu dùng thiết yếu', vncond: 'Bán lẻ, tiêu dùng', vnene: 'Năng lượng', vnuti: 'Điện, nước, khí', vnit: 'Công nghệ', vnheal: 'Y tế', '': 'Khác' };
  const ty = (v) => d3.format(',.1f')(v / 1e9).replace(/,0$/, '') + ' tỷ';
  const pct1 = (v) => (typeof v === 'number' && isFinite(v) ? fmtPct(v, 1) : '—');
  let map = new Map();

  // ---------- tải dữ liệu ----------
  async function load() {
    try {
      const r = await fetch('/api/vn', { cache: 'no-store' }); if (!r.ok) throw new Error('vn ' + r.status);
      const j = await r.json(); S.vnData = j;
      const L = (j.s || []).map(([ma, san, ng, gia, tc, tran, sanp, gt, nm, nb, kl, ten]) => ({ ma, san, ng, gia, tc, tran, sanp, gt, nm, nb, kl, ten, chg: tc ? gia / tc - 1 : null, nn: nm - nb }));
      map = new Map(L.map((x) => [x.ma, x])); S.vnList = L;
      const byNn = L.filter((x) => x.nn).sort((a, b) => b.nn - a.nn);
      S.vnSum = { nn: d3.sum(L, (x) => x.nn), top: byNn.slice(0, 3).filter((x) => x.nn > 0).map((x) => x.ma + ' ' + ty(x.nn)), bot: byNn.slice(-3).reverse().filter((x) => x.nn < 0).map((x) => x.ma + ' ' + ty(-x.nn)) };
      BT.emit('vn');
    } catch (e) { console.error(e); if (!S.vnData) ['vn-map', 'vn-top', 'vn-3san'].forEach((id) => empty($(id), 'Chưa tải được dữ liệu cổ phiếu, thử lại sau ít phút.')); }
  }
  BT.stock = (m) => map.get(m) || null;
  BT.loadVn = load; // app.js gọi lần đầu trong loadAll
  setInterval(() => { if (!document.hidden || (BT.alertsOn && BT.alertsOn(true))) load(); }, 60000);

  // ---------- các chỉ số ----------
  function renderIdx() {
    const L = Object.values(S.L).filter((x) => x.g === 'vn' && typeof x.price === 'number');
    if (!L.length) return empty($('vn-idx'), 'Đang tải…');
    $('vn-idx').replaceChildren(...L.map((x) => {
      const c = mk('button', 'card vi'); c.type = 'button'; c.onclick = () => BT.openAsset(x.k);
      const top = mk('div', 'vi-top'); top.append(mk('span', 'vi-n', x.n || x.name), mk('span', 'pchip ' + updown(x.chg), typeof x.chg === 'number' ? arrow(x.chg) + ' ' + fmtPct(x.chg).replace(/^[+-]/, '') : '—'));
      const sp = BT.sparkArr(x.sp, 160, 34); sp.setAttribute('preserveAspectRatio', 'none'); sp.removeAttribute('width');
      c.append(top, mk('b', 'vi-p', fmtNum(x.price)), sp, mk('div', 'vi-r muted small', 'Năm nay ' + pct1(x.r && x.r.ytd) + ' · 1 năm ' + pct1(x.r && x.r.y)));
      return c;
    }));
  }

  // ---------- độ rộng và khối ngoại 3 sàn ----------
  function renderSan() {
    const L = S.vnList; if (!L) return;
    const rows = SAN.map((n, i) => {
      const a = L.filter((x) => x.san === i && x.kl > 0);
      return { n, up: a.filter((x) => x.gia > x.tc).length, down: a.filter((x) => x.gia < x.tc).length, flat: a.filter((x) => x.gia === x.tc).length,
        ceil: a.filter((x) => x.gia >= x.tran && x.gia > x.tc).length, floor: a.filter((x) => x.gia <= x.sanp && x.gia < x.tc).length, gt: d3.sum(a, (x) => x.gt), nn: d3.sum(a, (x) => x.nn) };
    });
    $('vn-3san').replaceChildren(...rows.map((r) => {
      const c = mk('div', 'card san');
      c.appendChild(mk('h3', '', r.n));
      const bar = mk('div', 'breadth'); [['up', r.up], ['flat', r.flat], ['down', r.down]].forEach(([k, v]) => { const i = mk('i', k); i.style.flex = String(v || 0); bar.appendChild(i); });
      const lg = mk('div', 'breadth-lg'); lg.append(mk('span', 'up', '▲ ' + r.up + (r.ceil ? ' (' + r.ceil + ' trần)' : '')), mk('span', 'muted', '■ ' + r.flat), mk('span', 'down', '▼ ' + r.down + (r.floor ? ' (' + r.floor + ' sàn)' : '')));
      const kv = mk('div', 'kv2'); kv.append(mk('span', 'muted', 'Giá trị khớp lệnh'), mk('b', '', d3.format(',.0f')(r.gt / 1e9) + ' tỷ'), mk('span', 'muted', 'Khối ngoại'), mk('b', updown(r.nn), (r.nn >= 0 ? 'mua ròng ' : 'bán ròng ') + ty(Math.abs(r.nn))));
      c.append(bar, lg, kv); return c;
    }));
    const t = S.vnData && S.vnData.t; $('vn-3san-sub').textContent = 'Tính trên các mã có giao dịch, cập nhật ' + (t ? fmtHM(new Date(t)) : '—') + '. Nguồn SSI iBoard.';
  }

  // ---------- ngành ----------
  let nP = 'chg';
  const PER = [['chg', 'Hôm nay'], ['w', '1 tuần'], ['m', '1 tháng'], ['ytd', 'Năm nay'], ['y', '1 năm']];
  function renderNganh() {
    chips($('vn-nganh-per'), PER, nP, (v) => { nP = v; renderNganh(); });
    const v = (x) => (nP === 'chg' ? x.chg : x.r && x.r[nP]);
    const L = Object.values(S.L).filter((x) => x.g === 'nganh' && typeof v(x) === 'number').sort((a, b) => v(b) - v(a));
    if (!L.length) return empty($('vn-nganh'), 'Đang tải…');
    const mx = d3.max(L, (x) => Math.abs(v(x))) || 0.01;
    // dòng tiền hôm nay theo ngành, từ dữ liệu từng mã
    const flow = d3.rollup(S.vnList || [], (a) => ({ gt: d3.sum(a, (x) => x.gt), nn: d3.sum(a, (x) => x.nn) }), (x) => x.ng);
    $('vn-nganh').replaceChildren(...L.map((x) => {
      const row = mk('button', 'yb ng'); row.type = 'button'; row.onclick = () => BT.openAsset(x.k);
      const bar = mk('div', 'yb-track'); const f = mk('i', updown(v(x))); f.style.width = (Math.abs(v(x)) / mx * 50) + '%'; f.style[v(x) >= 0 ? 'left' : 'right'] = '50%'; bar.appendChild(f);
      const fl = flow.get(x.k); const sub = fl ? 'GD ' + d3.format(',.0f')(fl.gt / 1e9) + ' tỷ · ngoại ' + (fl.nn >= 0 ? '+' : '−') + ty(Math.abs(fl.nn)) : '';
      const nm = mk('span', 'yb-name'); nm.append(mk('b', '', NG[x.k] || x.n), mk('small', 'muted', sub));
      row.append(nm, bar, mk('b', 'num ' + updown(v(x)), pct1(v(x))));
      return row;
    }));
  }

  // ---------- bản đồ cổ phiếu (treemap) ----------
  let mS = 0;
  function renderMap() {
    chips($('vn-map-san'), SAN.map((n, i) => [i, n]), mS, (v) => { mS = v; renderMap(); });
    const host = $('vn-map'); const L = (S.vnList || []).filter((x) => x.san === mS && x.gt > 0).sort((a, b) => b.gt - a.gt).slice(0, mS === 0 ? 160 : 80);
    if (!L.length) return empty(host, S.vnData ? 'Chưa có giao dịch.' : 'Đang tải…');
    const w = host.clientWidth; if (!w) return;
    const h = Math.max(360, Math.min(620, Math.round(w * 0.62)));
    const root = d3.hierarchy({ children: d3.groups(L, (x) => x.ng).map(([ng, a]) => ({ ng, children: a })) }).sum((d) => d.gt || 0).sort((a, b) => b.value - a.value);
    d3.treemap().size([w, h]).paddingOuter(1).paddingTop((n) => (n.depth === 1 ? 18 : 1)).paddingInner(1).round(true)(root);
    host.replaceChildren(); host.style.height = h + 'px';
    root.children.forEach((g) => {
      const lab = mk('div', 'tm-g', (NG[g.data.ng] || 'Khác') + ' · ' + d3.format(',.0f')(g.value / 1e9) + ' tỷ');
      Object.assign(lab.style, { left: g.x0 + 'px', top: g.y0 + 'px', width: (g.x1 - g.x0) + 'px' }); host.appendChild(lab);
      g.leaves().forEach((n) => {
        const d = n.data; const tw = n.x1 - n.x0, th = n.y1 - n.y0;
        const t = mk('button', 'tm-t'); t.type = 'button';
        Object.assign(t.style, { left: n.x0 + 'px', top: n.y0 + 'px', width: tw + 'px', height: th + 'px' });
        const ceil = d.gia >= d.tran && d.gia > d.tc, floor = d.gia <= d.sanp && d.gia < d.tc;
        if (ceil) t.style.background = 'var(--ceil)'; else if (floor) t.style.background = 'var(--floor)'; else BT.tint(t, d.chg || 0, 'chg');
        if (tw > 34 && th > 22) { t.append(mk('b', '', d.ma)); if (th > 36 && tw > 44) t.append(mk('small', '', pct1(d.chg))); }
        t.title = `${d.ma} – ${d.ten}\nGiá ${fmtVnd(d.gia)} (${pct1(d.chg)})\nGiá trị GD ${ty(d.gt)} · khối ngoại ${d.nn >= 0 ? '+' : '−'}${ty(Math.abs(d.nn))}`;
        t.onclick = () => BT.openAsset(d.ma); host.appendChild(t);
      });
    });
  }

  // ---------- bảng xếp hạng ----------
  let tK = 'up', tS = 'all';
  const TOPS = [['up', 'Tăng mạnh'], ['down', 'Giảm mạnh'], ['gt', 'Giao dịch nhiều'], ['nnm', 'Ngoại mua'], ['nnb', 'Ngoại bán']];
  function renderTop() {
    chips($('vn-top-k'), TOPS, tK, (v) => { tK = v; renderTop(); });
    chips($('vn-top-san'), [['all', 'Cả 3 sàn'], ...SAN.map((n, i) => [i, n])], tS, (v) => { tS = v; renderTop(); });
    let L = (S.vnList || []).filter((x) => (tS === 'all' || x.san === tS) && x.kl > 0);
    if (!L.length) return empty($('vn-top'), S.vnData ? 'Chưa có giao dịch.' : 'Đang tải…');
    const liq = (x) => x.gt >= 1e9;
    L = tK === 'up' ? L.filter(liq).sort((a, b) => b.chg - a.chg) : tK === 'down' ? L.filter(liq).sort((a, b) => a.chg - b.chg) : tK === 'gt' ? L.sort((a, b) => b.gt - a.gt) : tK === 'nnm' ? L.filter((x) => x.nn > 0).sort((a, b) => b.nn - a.nn) : L.filter((x) => x.nn < 0).sort((a, b) => a.nn - b.nn);
    $('vn-top').replaceChildren(...L.slice(0, 20).map((x) => {
      const cls = x.gia >= x.tran && x.gia > x.tc ? 'ceil' : x.gia <= x.sanp && x.gia < x.tc ? 'floor' : updown(x.chg);
      const tr = mk('tr', 'click'); tr.onclick = () => BT.openAsset(x.ma);
      const ma = mk('td', 'ma ' + cls); ma.append(mk('b', '', x.ma), mk('small', 'muted', ' ' + SAN[x.san]));
      tr.append(ma, mk('td', 'muted small tm-name', x.ten), mk('td', 'num ' + cls, fmtVnd(x.gia)), mk('td', 'num ' + cls, pct1(x.chg)), mk('td', 'num', ty(x.gt)), mk('td', 'num ' + updown(x.nn), x.nn ? (x.nn > 0 ? '+' : '−') + ty(Math.abs(x.nn)) : '—'));
      return tr;
    }));
    $('vn-top-note').textContent = tK === 'up' || tK === 'down' ? 'Chỉ tính mã có giá trị giao dịch từ 1 tỷ đồng trở lên để loại mã ít thanh khoản.' : '';
  }

  // ---------- tìm mã ----------
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  function renderSearch() {
    const q = $('vn-q').value.trim(); const box = $('vn-q-res');
    if (!q) return box.replaceChildren();
    const Q = q.toUpperCase(), n = norm(q);
    const L = (S.vnList || []).filter((x) => x.ma.startsWith(Q) || (q.length >= 3 && norm(x.ten).includes(n))).sort((a, b) => (b.ma === Q) - (a.ma === Q) || b.gt - a.gt).slice(0, 8);
    if (!L.length) return box.replaceChildren(mk('div', 'muted small', 'Không thấy mã nào.'));
    box.replaceChildren(...L.map((x) => { const b = mk('button', 'chip stk ' + updown(x.chg)); b.type = 'button'; b.append(mk('b', '', x.ma), document.createTextNode(' ' + x.ten + ' ' + pct1(x.chg))); b.onclick = () => BT.openAsset(x.ma); return b; }));
  }
  $('vn-q').addEventListener('input', renderSearch);
  $('vn-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const m = $('vn-q').value.trim().toUpperCase(); if (map.has(m)) BT.openAsset(m); else { const f = $('vn-q-res').querySelector('button'); if (f) f.click(); } } });

  const onVn = () => { renderSan(); renderNganh(); renderTop(); renderSearch(); if (BT.view === 'thi-truong') renderMap(); };
  BT.on('vn', onVn);
  BT.on('live', () => { renderIdx(); renderNganh(); });
  BT.on('view', () => { if (S.vnList) renderMap(); });
  BT.on('resize', () => { if (S.vnList) renderMap(); });
  BT.on('theme', () => { if (S.live) renderIdx(); if (S.vnList) renderMap(); });
})();
