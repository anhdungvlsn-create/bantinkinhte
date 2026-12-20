// Bản tin kinh tế – Dòng vốn toàn cầu: radar "tháo carry trade" bằng giá thật và bảng luận điểm đón đầu (tab "Luận điểm" của Google Sheet).
// Luận điểm ghi điều kiện dạng "usdjpy.w<-0.02; vix>20": khóa tài sản, tùy chọn .w/.m/.m3/.ytd/.y (lời/lỗ theo kỳ), so sánh, ngưỡng.
(() => {
  const { $, mk, empty, fmtNum, fmtPct, updown, arrow, A, S } = BT;
  const nm = (k) => (A[k] && A[k].n) || (S.L[k] && S.L[k].n) || k;

  // giá trị của một vế điều kiện: giá hiện tại, hoặc lời/lỗ theo kỳ
  const KY = { w: '1 tuần', m: '1 tháng', m3: '3 tháng', ytd: 'từ đầu năm', y: '1 năm' };
  function val(k, f) {
    const l = S.L[k]; if (!l) return null;
    if (!f) return typeof l.price === 'number' ? l.price : null;
    const v = l.r && l.r[f]; return typeof v === 'number' ? v : null;
  }
  function parseCond(s) {
    const m = String(s).trim().match(/^([a-z0-9]+)(?:\.([a-z0-9]+))?\s*(<=|>=|<|>)\s*(-?[\d.,]+)$/i);
    if (!m) return null;
    return { k: m[1].toLowerCase(), f: m[2] ? m[2].toLowerCase() : '', op: m[3], x: parseFloat(m[4].replace(',', '.')) };
  }
  function test(c) {
    const v = val(c.k, c.f); if (v === null) return { v, ok: null };
    const ok = c.op === '<' ? v < c.x : c.op === '<=' ? v <= c.x : c.op === '>' ? v > c.x : v >= c.x;
    return { v, ok };
  }
  // câu tiếng Việt cho điều kiện: "USD/JPY 1 tuần dưới −2,00%"
  function say(c) {
    const cmp = c.op[0] === '<' ? 'dưới' : 'trên';
    return nm(c.k) + (c.f ? ' ' + (KY[c.f] || c.f) : '') + ' ' + cmp + ' ' + (c.f ? fmtPct(c.x).replace(/^\+/, '') : fmtNum(c.x));
  }
  const show = (c, v) => (v === null ? 'chưa có số' : c.f ? fmtPct(v) : fmtNum(v));

  // ---------- radar tháo carry trade ----------
  // mỗi tín hiệu: chú ý (1 điểm) hoặc căng (2 điểm). Mốc dựa trên các đợt tháo carry trade trước, nhất là tháng 8/2024.
  const RADAR = [
    { k: 'usdjpy', f: 'w', ten: 'Yên Nhật tăng giá nhanh', y: 'Người vay yên phải mua lại yên để trả nợ: dấu hiệu sớm nhất của tháo carry trade.', chu: -0.01, cang: -0.02 },
    { k: 'usdcnh', f: 'w', ten: 'Nhân dân tệ ngoài lãnh thổ tăng giá nhanh', y: 'Nhóm vay nhân dân tệ (trái phiếu dim sum) bị ép trả nợ đắt hơn.', chu: -0.005, cang: -0.01 },
    { k: 'vix', f: '', ten: 'Chỉ số sợ hãi VIX cao', y: 'Biến động cao làm quỹ phải giảm đòn bẩy, đóng lệnh vay rẻ.', chu: 20, cang: 25, len: true },
    { k: 'n225', f: 'w', ten: 'Chứng khoán Nhật giảm mạnh', y: 'Nikkei là nơi chịu trận đầu tiên khi yên tăng giá.', chu: -0.025, cang: -0.05 },
    { k: 'ndx', f: 'w', ten: 'Cổ phiếu công nghệ Mỹ bị bán', y: 'Tài sản được mua bằng tiền vay rẻ nhiều nhất.', chu: -0.02, cang: -0.04 },
    { k: 'us10y', f: 'w', ten: 'Lợi suất Mỹ giảm nhanh', y: 'Chênh lệch lãi suất Mỹ với Nhật, Trung Quốc thu hẹp: vay rẻ đầu tư Mỹ bớt lời.', chu: -0.03, cang: -0.06 },
  ];
  const VN_CHAIN = ['dxy', 'usdvnd', 'eem', 'vnm', 'vnindex', 'xau'];

  function renderRadar(box) {
    let diem = 0, co = 0;
    const rows = RADAR.map((r) => {
      const v = val(r.k, r.f);
      let lv = 0;
      if (v !== null) { co++; const hit = (x) => (r.len ? v >= x : v <= x); lv = hit(r.cang) ? 2 : hit(r.chu) ? 1 : 0; diem += lv; }
      const row = mk('button', 'dv-row'); row.type = 'button'; row.onclick = () => BT.openAsset(r.k);
      const dot = mk('i', 'dot ' + (v === null ? '' : ['xanh', 'vang', 'do'][lv]));
      const t = mk('div', 'dv-t'); t.append(mk('b', '', r.ten), mk('span', 'muted', r.y), mk('span', 'dv-m', (r.f ? nm(r.k) + ', 1 tuần' : nm(r.k)) + ' · ngưỡng căng: ' + (r.f ? fmtPct(r.cang).replace(/^\+/, '') : fmtNum(r.cang))));
      const num = mk('div', 'dv-v');
      num.append(mk('b', r.f ? updown(v) : '', show(r, v)));
      row.append(dot, t, num); return row;
    });
    const muc = co < 3 ? null : diem >= 6 ? ['do', 'Căng thẳng', 'Nhiều dấu hiệu vốn vay rẻ đang bị rút cùng lúc. Lần gần nhất như vậy là tháng 8/2024.'] : diem >= 3 ? ['vang', 'Cần chú ý', 'Đã có vài dấu hiệu lệch. Theo dõi sát yên Nhật và VIX trong vài phiên tới.'] : ['xanh', 'Bình thường', 'Dòng vốn vay rẻ chưa có dấu hiệu bị rút ồ ạt.'];
    const head = mk('div', 'dv-head');
    if (muc) {
      const g = mk('div', 'dv-score ' + muc[0]); g.append(mk('span', 'label', 'Áp lực tháo carry trade'), mk('b', '', muc[1]), mk('span', 'dv-pts', diem + '/' + RADAR.length * 2 + ' điểm'));
      head.append(g, mk('p', 'dv-say', muc[2]));
    } else head.append(mk('p', 'dv-say', 'Đang chờ giá trực tiếp…'));
    const chain = mk('div', 'dv-chain'); chain.append(mk('span', 'label', 'Lan về Việt Nam (1 tuần)'));
    VN_CHAIN.forEach((k) => {
      const v = val(k, 'w'); if (v === null) return;
      const b = mk('button', 'dv-chip'); b.type = 'button'; b.onclick = () => BT.openAsset(k);
      b.append(mk('span', '', nm(k)), mk('b', updown(v), arrow(v) + fmtPct(v))); chain.append(b);
    });
    const ref = mk('p', 'note', 'Mốc so sánh: ngày 5/8/2024 khi giới đầu tư đồng loạt đóng lệnh vay yên, Nikkei giảm 12,4% trong một phiên, VIX đóng cửa 38,6.');
    box.replaceChildren(head, ...rows, chain, ref);
  }

  // ---------- luận điểm đón đầu ----------
  function renderTheses(box) {
    const list = (S.theses || []).filter((r) => r['Tiêu đề'] || r['Luận điểm']).reverse();
    if (!list.length) { empty(box, S.theses ? 'Chưa có luận điểm nào. Thêm dòng vào tab "Luận điểm" của Sổ dự báo.' : 'Đang tải luận điểm…'); return; }
    box.replaceChildren(...list.map((r) => {
      const xn = String(r['Xác nhận khi'] || '').split(/[;\n]/).map(parseCond).filter(Boolean);
      const bb = String(r['Bác bỏ khi'] || '').split(/[;\n]/).map(parseCond).filter(Boolean);
      const tx = xn.map(test), tb = bb.map(test);
      const nX = tx.filter((t) => t.ok).length, nB = tb.filter((t) => t.ok).length, du = tx.filter((t) => t.ok !== null).length;
      const st = !du ? ['', 'Chưa có số'] : nX >= 2 || (xn.length && nX === xn.length) ? ['do', 'Đang xảy ra'] : nX === 1 ? ['vang', 'Có dấu hiệu'] : bb.length && nB === bb.length ? ['xanh', 'Thị trường đang đi ngược'] : ['', 'Chưa thấy dấu hiệu'];
      const c = mk('article', 'card th');
      const top = mk('div', 'th-top');
      top.append(mk('span', 'th-st ' + st[0], st[1]), mk('span', 'muted small', [r['Ngày'], r['Trạng thái']].filter(Boolean).join(' · ')));
      c.append(top, mk('h3', '', r['Tiêu đề'] || 'Luận điểm'));
      if (r['Luận điểm']) c.append(mk('p', 'th-p', r['Luận điểm']));
      if (r['Tác động tới Việt Nam']) { const p = mk('p', 'th-vn'); p.append(mk('b', '', 'Với Việt Nam: '), document.createTextNode(r['Tác động tới Việt Nam'])); c.append(p); }
      const cond = (cs, ts, title) => {
        if (!cs.length) return null;
        const w = mk('div', 'th-cond'); w.append(mk('span', 'label', title));
        cs.forEach((x, i) => {
          const li = mk('button', 'th-c ' + (ts[i].ok === null ? '' : ts[i].ok ? 'hit' : 'miss')); li.type = 'button'; li.onclick = () => BT.openAsset(x.k);
          li.append(mk('span', 'th-ic', ts[i].ok === null ? '·' : ts[i].ok ? '✓' : '○'), mk('span', '', say(x)), mk('b', '', show(x, ts[i].v)));
          w.append(li);
        });
        return w;
      };
      const g = mk('div', 'th-grid'); [cond(xn, tx, 'Xác nhận khi'), cond(bb, tb, 'Bác bỏ khi')].forEach((x) => x && g.append(x)); c.append(g);
      const keys = String(r['Theo dõi'] || '').split(/[,;\s]+/).map((s) => s.trim().toLowerCase()).filter((k) => S.L[k]);
      if (keys.length) {
        const w = mk('div', 'dv-chain'); w.append(mk('span', 'label', 'Theo dõi (1 tuần)'));
        keys.forEach((k) => { const v = val(k, 'w'); const b = mk('button', 'dv-chip'); b.type = 'button'; b.onclick = () => BT.openAsset(k); b.append(mk('span', '', nm(k)), mk('b', updown(v), v === null ? fmtNum(val(k)) : arrow(v) + fmtPct(v))); w.append(b); });
        c.append(w);
      }
      if (r['Nguồn']) c.append(mk('p', 'note', 'Nguồn: ' + r['Nguồn']));
      return c;
    }));
  }

  function render() {
    const rb = $('dv-radar'), tb = $('dv-theses');
    if (rb) renderRadar(rb);
    if (tb) renderTheses(tb);
  }
  ['live', 'theses'].forEach((e) => BT.on(e, render));
  if (Object.keys(S.L || {}).length) render();
})();
