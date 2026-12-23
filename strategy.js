// Trang Chiến lược: chạy thử các phương pháp đầu tư nổi tiếng trên giá đóng cửa thật, tính bằng VND.
(() => {
  const { $, mk, empty, css, store, fmtPct, fmtTr, fmtDay, updown, A, S, today, dayDate, monthOf, yearOf, yearStart, series, seriesVnd, idxAt, priceAt, mean, PAL } = BT;
  const ASSETS = ['vnindex', 'vn30', 'xau', 'spx', 'ndx', 'btc', 'nvda'];

  // step(ctx, api): ctx.i chỉ số phiên, ctx.first, ctx.newMonth, ctx.newQuarter, ctx.newYear; api.target([tỷ trọng]), api.buy(j, tiền)
  const STRATS = [
    {
      id: 'sav', name: 'Gửi tiết kiệm', who: 'Mốc so sánh',
      idea: 'Không đầu tư gì, để toàn bộ tiền trong ngân hàng nhận lãi.',
      rule: 'Giữ 100% tiền gửi với lãi suất ở ô "Lãi tiết kiệm".',
      pro: 'Không bao giờ lỗ tiền gốc, không cần theo dõi.', con: 'Lợi nhuận thấp, có thể thua lạm phát.', fit: 'Tiền cần dùng trong 1–2 năm, người không chịu được lỗ.',
      step: () => {},
    },
    {
      id: 'hold', name: 'Mua và nắm giữ', who: 'Warren Buffett, John Bogle',
      idea: '"Thời gian trên thị trường quan trọng hơn canh thời điểm thị trường." Mua một lần rồi giữ lâu dài, bỏ qua dao động ngắn hạn.',
      rule: 'Ngày đầu tiên dùng toàn bộ vốn mua tài sản, giữ tới cuối kỳ.',
      pro: 'Đơn giản, ít phí, thường thắng khi thị trường tăng dài hạn.', con: 'Chịu toàn bộ cú giảm lớn; dễ hoảng loạn bán đáy nếu không vững tâm lý.', fit: 'Người có tiền nhàn rỗi trên 5 năm, đầu tư vào chỉ số cả thị trường.',
      step: (c, api) => { if (c.first) api.target([1]); },
    },
    {
      id: 'dca', name: 'Chia đều mỗi tháng (DCA)', who: 'Benjamin Graham',
      idea: 'Chia vốn thành nhiều phần bằng nhau, mua đều đặn mỗi tháng bất kể giá. Giá thấp thì mua được nhiều hơn, giá cao mua ít hơn.',
      rule: 'Chia vốn đều cho số tháng trong kỳ, mua vào phiên đầu mỗi tháng. Tiền chưa mua vẫn gửi tiết kiệm.',
      pro: 'Không cần đoán đỉnh đáy, giảm rủi ro mua hết ở đỉnh, tạo kỷ luật.', con: 'Khi thị trường tăng đều, thường lời ít hơn mua một lần.', fit: 'Người đi làm có thu nhập hằng tháng, người mới bắt đầu.',
      step: (c, api) => { if (c.newMonth) api.buy(0, c.C / c.nMonths); },
    },
    {
      id: 'ma200', name: 'Theo đường trung bình 200 phiên', who: 'Meb Faber (quy tắc 10 tháng)',
      idea: 'Chỉ cầm tài sản khi giá còn trên đường trung bình dài hạn, tức thị trường đang trong xu hướng tăng. Rơi xuống dưới thì rút ra gửi tiết kiệm.',
      rule: 'Phiên đầu mỗi tháng: giá trên trung bình 200 phiên thì mua hết, dưới thì bán hết.',
      pro: 'Thường né được phần lớn các đợt sập mạnh kéo dài.', con: 'Bị "cưa" khi thị trường đi ngang: mua cao bán thấp liên tục, tốn phí.', fit: 'Người muốn giới hạn lỗ lớn và chịu khó kiểm tra mỗi tháng.',
      step: (c, api) => { if (c.newMonth) { const m = c.ma(0, 200); if (m) api.target([c.px[0] > m ? 1 : 0]); } },
    },
    {
      id: 'cross', name: 'Giao cắt vàng MA50/MA200', who: 'Trường phái phân tích kỹ thuật theo xu hướng',
      idea: 'Khi trung bình 50 phiên cắt lên trên trung bình 200 phiên ("giao cắt vàng") là tín hiệu xu hướng tăng; cắt xuống ("giao cắt tử thần") là tín hiệu giảm.',
      rule: 'Mỗi phiên: MA50 trên MA200 thì cầm tài sản, ngược lại bán hết và gửi tiết kiệm.',
      pro: 'Ăn được phần giữa của các xu hướng lớn.', con: 'Tín hiệu chậm: thường mua sau khi giá đã tăng nhiều và bán sau khi đã giảm sâu.', fit: 'Người thích quy tắc rõ ràng, không muốn ra quyết định cảm tính.',
      step: (c, api) => { const a = c.ma(0, 50), b = c.ma(0, 200); if (a && b) api.target([a > b ? 1 : 0]); },
    },
    {
      id: 'dip', name: 'Mua khi thị trường hoảng loạn', who: '"Hãy tham lam khi người khác sợ hãi" – Warren Buffett',
      idea: 'Giữ tiền chờ thị trường giảm mạnh rồi mới mua từng phần, để có giá rẻ hơn số đông.',
      rule: 'Mỗi khi giá thấp hơn đỉnh 3 tháng gần nhất từ 10% trở lên, mua 25% vốn (cách nhau ít nhất 20 phiên). Không bán.',
      pro: 'Mua được giá tốt trong các đợt điều chỉnh.', con: 'Nếu thị trường tăng mãi không giảm, tiền nằm chờ và bỏ lỡ cả đợt tăng.', fit: 'Người kiên nhẫn, có sẵn tiền mặt và dám mua khi tin xấu tràn ngập.',
      step: (c, api) => {
        const hi = c.maxBack(0, 63); if (!hi || c.cash < 1e-6) return;
        if (c.px[0] <= hi * 0.9 && c.i - (c.st.last ?? -1e9) >= 20) { api.buy(0, Math.min(c.cash, c.C * 0.25)); c.st.last = c.i; }
      },
    },
    {
      id: 'rsi', name: 'Mua khi có tín hiệu Mua mạnh', who: 'Luật tín hiệu ở đầu trang này (RSI dưới 30)',
      idea: 'Để tiền gửi tiết kiệm, chỉ mua khi tài sản bị bán quá mức, tức RSI 14 phiên xuống dưới 30, rồi giữ 3 tháng.',
      rule: 'Mỗi phiên: RSI dưới 30 thì dùng hết tiền mua. Giữ tới 91 ngày sau lần gần nhất RSI dưới 30, hết hạn thì bán hết về tiết kiệm.',
      pro: 'Chỉ mua lúc giá đang rẻ tương đối, phần lớn thời gian tiền nằm an toàn.', con: 'Tín hiệu hiếm, có năm không có lần nào; khi thị trường giảm kéo dài có thể mua sớm rồi lỗ tiếp.', fit: 'Người kiên nhẫn, muốn thử luật tín hiệu của trang trước khi tin nó.',
      step: (c, api) => {
        const r = c.rsi(0); if (r === null || r === undefined) return;
        if (r < 30) { c.st.until = c.d + 91; api.target([1]); } else if (c.st.until && c.d >= c.st.until) { c.st.until = 0; api.target([0]); }
      },
    },
    {
      id: '6040', name: 'Danh mục 60/40', who: 'Harry Markowitz, John Bogle',
      idea: 'Không bỏ hết trứng vào một giỏ: 60% vào tài sản tăng trưởng, 40% vào kênh an toàn, định kỳ cân bằng lại.',
      rule: '60% tài sản + 40% tiết kiệm, cân bằng lại về đúng 60/40 vào đầu mỗi quý.',
      pro: 'Giảm mạnh biến động; cân bằng lại tự động "bán cao mua thấp".', con: 'Lời ít hơn khi tài sản tăng mạnh.', fit: 'Người muốn tăng trưởng vừa phải nhưng ngủ ngon.',
      step: (c, api) => { if (c.first || c.newQuarter) api.target([0.6]); },
    },
    {
      id: 'perm', name: 'Danh mục vĩnh cửu', who: 'Harry Browne', multi: ['vnindex', 'xau', 'tlt'],
      idea: 'Chia đều cho 4 tài sản thắng trong 4 hoàn cảnh: cổ phiếu (kinh tế tốt), vàng (lạm phát, khủng hoảng), trái phiếu dài hạn (giảm phát), tiền gửi (suy thoái).',
      rule: '25% VN-Index, 25% vàng thế giới, 25% trái phiếu Mỹ dài hạn (TLT), 25% tiết kiệm; cân bằng lại đầu mỗi năm. Không phụ thuộc tài sản đã chọn.',
      pro: 'Rất ổn định qua mọi chu kỳ.', con: 'Hiếm khi đứng đầu bảng xếp hạng lời.', fit: 'Người ưu tiên giữ tài sản an toàn trong dài hạn.',
      step: (c, api) => { if (c.first || c.newYear) api.target([0.25, 0.25, 0.25]); },
    },
    {
      id: 'mom', name: 'Động lượng kép', who: 'Gary Antonacci', multi: ['vnindex', 'spx', 'xau'],
      idea: 'Tiền chảy về nơi đang mạnh nhất: chọn tài sản tăng tốt nhất gần đây, nhưng chỉ đầu tư nếu nó còn thắng lãi tiết kiệm.',
      rule: 'Đầu mỗi tháng so lời 6 tháng qua của VN-Index, S&P 500 và vàng (tính bằng VND). Dồn hết vào tài sản mạnh nhất nếu lời hơn lãi tiết kiệm, không thì gửi tiết kiệm.',
      pro: 'Bắt được các con sóng lớn và né được thị trường giảm kéo dài.', con: 'Đổi hướng chậm khi thị trường đảo chiều đột ngột.', fit: 'Người chịu khó kiểm tra mỗi tháng và chấp nhận đổi tài sản.',
      step: (c, api) => {
        if (!c.newMonth) return;
        const r = c.px.map((p, j) => { const b = c.back(j, 126); return b ? p / b - 1 : null; });
        if (r.some((v) => v === null)) return;
        const j = d3.maxIndex(r); const w = [0, 0, 0]; if (r[j] > c.r / 2) w[j] = 1; api.target(w);
      },
    },
  ];

  // ---------- bộ chạy thử ----------
  function run(st, k, start, C, r, fee) {
    const keys = st.multi || [k];
    const P = keys.map((x) => seriesVnd(x)); if (P.some((p) => !p)) return null;
    const cal = (st.multi ? series('vnindex') : P[0]).d; let i0 = idxAt(cal, start - 1) + 1; if (i0 < 1) i0 = cal.findIndex((d) => d >= start);
    if (i0 < 0 || i0 >= cal.length - 1) return null;
    const ix = (j, d) => idxAt(P[j].d, d);
    // RSI tính trên giá gốc (không quy VND) để khớp với tín hiệu ở đầu trang
    const R = keys.map((x) => { const s0 = series(x); return { s: s0, r: s0 && window.KTTinHieu ? KTTinHieu.rsi(s0.c) : null }; });
    let cash = C; const units = keys.map(() => 0); let trades = 0, inDays = 0; const eq = []; const stt = {};
    let nMonths = 0; for (let i = i0; i < cal.length; i++) if (i === i0 || monthOf(cal[i]) !== monthOf(cal[i - 1])) nMonths++;
    for (let i = i0; i < cal.length; i++) {
      const d = cal[i];
      if (i > i0) cash *= Math.pow(1 + r, (d - cal[i - 1]) / 365);
      const px = keys.map((x, j) => priceAt(P[j], d));
      const val = () => cash + units.reduce((t, u, j) => t + u * px[j], 0);
      const first = i === i0; const pm = first ? -1 : monthOf(cal[i - 1]); const m = monthOf(d);
      const c = {
        i, d, px, first, C, r, nMonths, st: stt, get cash() { return cash; },
        newMonth: first || m !== pm, newQuarter: !first && m !== pm && m % 3 === 0, newYear: !first && yearOf(d) !== yearOf(cal[i - 1]),
        ma: (j, n) => mean(P[j].c, ix(j, d), n),
        rsi: (j) => { const q = R[j]; if (!q.r) return null; const t = idxAt(q.s.d, d); return t >= 0 ? q.r[t] : null; },
        back: (j, n) => { const q = ix(j, d) - n; return q >= 0 ? P[j].c[q] : null; },
        maxBack: (j, n) => { const q = ix(j, d); return q - n < 0 ? null : d3.max(P[j].c.slice(q - n, q + 1)); },
      };
      const api = {
        buy: (j, amt) => { amt = Math.min(amt, cash); if (amt <= C * 1e-6 || !px[j]) return; units[j] += amt * (1 - fee) / px[j]; cash -= amt; trades++; },
        target: (w) => {
          const tot = val(); let traded = false;
          w.forEach((wj, j) => {
            const diff = tot * wj - units[j] * px[j]; if (Math.abs(diff) < tot * 0.002 || !px[j]) return;
            if (diff > 0) { units[j] += diff * (1 - fee) / px[j]; cash -= diff; } else { units[j] += diff / px[j]; cash += -diff * (1 - fee); }
            traded = true;
          });
          if (traded) trades++;
        },
      };
      st.step(c, api);
      const v = val(); if (v - cash > v * 0.05) inDays++;
      eq.push({ x: dayDate(d), v, y: v });
    }
    const fin = eq[eq.length - 1].v; const days = cal[cal.length - 1] - cal[i0];
    let peak = -Infinity, mdd = 0; eq.forEach((p) => { peak = Math.max(peak, p.v); mdd = Math.min(mdd, p.v / peak - 1); });
    return { st, eq, fin, ret: fin / C - 1, cagr: days >= 330 ? Math.pow(fin / C, 365 / days) - 1 : null, mdd, trades, inPct: inDays / eq.length, days, from: cal[i0] };
  }

  let hidden = new Set(store.get('bt.hide', []));
  function render() {
    const k = $('bt-asset').value; if (!k || !S.hist[k]) return;
    const per = $('bt-period').value; const C = Math.max(1, +$('bt-cap').value || 100);
    const r = (+$('bt-rate').value || 0) / 100; const fee = Math.max(0, (+$('bt-fee').value || 0) / 100);
    const start = per === 'ytd' ? yearStart(yearOf(today())) : today() - Math.round(+per * 365.25);
    const res = STRATS.map((st) => run(st, k, start, C, r, fee)).filter(Boolean);
    if (!res.length) { empty($('bt-body'), 'Chưa đủ dữ liệu.'); return; }
    res.forEach((x, i) => { x.col = css(PAL[i % PAL.length]); });
    const sorted = res.slice().sort((a, b) => b.fin - a.fin);
    const sav = res.find((x) => x.st.id === 'sav'); const best = sorted[0];
    const safe = sorted.filter((x) => x.st.id !== 'sav' && x.fin > sav.fin).sort((a, b) => b.mdd - a.mdd)[0];
    const hold = res.find((x) => x.st.id === 'hold');
    const win = $('bt-win'); const card = (l, big, cls, note) => { const d = mk('div', 'card kpi'); d.append(mk('div', 'label', l), mk('div', 'big ' + (cls || ''), big), mk('div', 'note', note)); return d; };
    const label = A[k].n + ', ' + fmtDay(best.from) + ' → nay';
    win.replaceChildren(
      card('Lời nhiều nhất', best.st.name, '', (best.fin >= C ? '+' : '') + fmtTr(best.fin - C) + ' (' + fmtPct(best.ret, 1) + ') · ' + label),
      card('Mua và nắm giữ ' + A[k].n, fmtPct(hold.ret, 1), updown(hold.ret), 'Có lúc đang lỗ tạm thời ' + fmtPct(hold.mdd, 1) + ' so với đỉnh. Bạn có chịu nổi không?'),
      card('Gửi tiết kiệm cả kỳ', '+' + fmtTr(sav.fin - C), 'up', 'Mốc an toàn: phương pháp nào thua dòng này là không đáng rủi ro.'),
      card('Thắng tiết kiệm mà ít sụt nhất', safe ? safe.st.name : 'Không có', '', safe ? 'Sụt giảm lớn nhất chỉ ' + fmtPct(safe.mdd, 1) + ', lời ' + fmtPct(safe.ret, 1) : 'Trong kỳ này không phương pháp nào thắng gửi tiết kiệm.'),
    );
    $('bt-body').replaceChildren(...sorted.map((x, i) => {
      const tr = mk('tr', x.st.id === 'sav' ? 'sav' : ''); const nm = mk('td', 'ma'); const sw = mk('i', 'sw'); sw.style.background = x.col; nm.append(sw, document.createTextNode((i === 0 ? '' : '') + x.st.name));
      tr.append(nm, mk('td', 'num', fmtTr(x.fin)), mk('td', 'num ' + updown(x.ret), (x.fin >= C ? '+' : '') + fmtTr(x.fin - C) + ' (' + fmtPct(x.ret, 1) + ')'), mk('td', 'num ' + updown(x.cagr), x.cagr === null ? '—' : fmtPct(x.cagr, 1)),
        mk('td', 'num down', fmtPct(x.mdd, 1)), mk('td', 'num', String(x.trades)), mk('td', 'num', d3.format('.0%')(x.inPct)));
      return tr;
    }));
    // biểu đồ + chú thích bật tắt
    $('bt-legend').replaceChildren(...res.map((x) => {
      const b = mk('button', 'lg' + (hidden.has(x.st.id) ? ' off' : '')); b.type = 'button'; const i = mk('i'); i.style.background = x.col; b.append(i, document.createTextNode(x.st.name));
      b.onclick = () => { if (hidden.has(x.st.id)) hidden.delete(x.st.id); else hidden.add(x.st.id); store.set('bt.hide', [...hidden]); render(); };
      return b;
    }));
    const ser = res.filter((x) => !hidden.has(x.st.id)).map((x) => ({ n: x.st.name, c: x.col, pts: x.eq, dash: x.st.id === 'sav' ? '5 4' : null, w: x === best ? 3 : 1.8 }));
    if (ser.length) BT.lineChart($('bt-chart'), ser, { yfmt: (v) => d3.format(',.0f')(v), tipFmt: (p) => fmtTr(p.v) }); else empty($('bt-chart'), 'Bật ít nhất một phương pháp ở chú thích phía trên.');
    renderMethods(res, C);
  }
  function renderMethods(res, C) {
    $('methods').replaceChildren(...STRATS.map((st) => {
      const x = res && res.find((y) => y.st === st);
      const c = mk('article', 'card method');
      const h = mk('div', 'm-head'); h.append(mk('h3', '', st.name)); if (x) h.append(mk('span', 'pchip ' + updown(x.ret), fmtPct(x.ret, 1)));
      c.append(h, mk('div', 'm-who', st.who), mk('p', 'm-idea', st.idea));
      const dl = mk('dl', 'kv'); [['Quy tắc chạy thử', st.rule], ['Điểm mạnh', st.pro], ['Điểm yếu', st.con], ['Hợp với', st.fit]].forEach(([a, b]) => dl.append(mk('dt', '', a), mk('dd', '', b)));
      c.appendChild(dl); return c;
    }));
  }
  function init() {
    const sel = $('bt-asset'); const cur = sel.value || store.get('bt.asset', 'vnindex');
    const keys = ASSETS.filter((k) => S.hist[k]);
    sel.replaceChildren(...keys.map((k) => { const o = mk('option', '', A[k].n + (A[k].usd ? ' (quy VND)' : '')); o.value = k; return o; }));
    if (keys.includes(cur)) sel.value = cur;
    if (!$('bt-rate').dataset.touched) $('bt-rate').value = +(BT.savingsRate() * 100).toFixed(2);
    render();
  }
  ['bt-asset', 'bt-period'].forEach((id) => $(id).addEventListener('change', () => { store.set('bt.asset', $('bt-asset').value); render(); }));
  ['bt-cap', 'bt-rate', 'bt-fee'].forEach((id) => $(id).addEventListener('input', () => { $(id).dataset.touched = 1; clearTimeout(init.h); init.h = setTimeout(render, 250); }));
  renderMethods(null);
  BT.on('hist', init);
  BT.on('live', () => { if (Object.keys(S.hist).length && !$('bt-rate').dataset.touched) init(); });
  BT.on('resize', () => { if (Object.keys(S.hist).length && BT.view === 'chien-luoc') render(); });
  BT.on('view', () => { if (BT.view === 'chien-luoc' && Object.keys(S.hist).length) render(); });
  BT.on('theme', () => { if (Object.keys(S.hist).length) render(); });
  // file này có thể tải sau khi dữ liệu đã có
  if (Object.keys(S.hist).length) init();
})();
