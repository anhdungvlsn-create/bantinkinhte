// Trang Học: bài học 1 phút theo tin trong ngày, sơ đồ nhân quả có mô phỏng, câu ôn, từ điển.
(() => {
  const { $, mk, empty, css, store, fmtNum, fmtPct, fmtTr, updown, arrow, chips, hl, A, S, today, lastPrice, series, retFrom, yearStart, yearOf } = BT;
  const L = (k) => S.L[k];
  const pct = (v, p = 1) => fmtPct(v, p);
  const f2 = (v) => d3.format('.2f')(v).replace('.', ',');

  // ---------- bài học 1 phút ----------
  // ex(): câu ví dụ dùng số liệu thật đang có, trả về null nếu thiếu dữ liệu
  const LESSONS = [
    { id: 'fed', t: 'Fed tăng lãi suất thì chuyện gì xảy ra?', k: ['fed', 'lãi suất', 'dot plot', 'họp'],
      b: ['Fed là ngân hàng trung ương Mỹ. Khi tăng lãi suất, vay tiền đắt hơn và gửi tiền bằng USD có lãi cao hơn.', 'Tiền có xu hướng rời tài sản không trả lãi hoặc rủi ro (vàng, Bitcoin, cổ phiếu công nghệ) để chuyển sang gửi USD, trái phiếu. USD thường mạnh lên, kéo tỷ giá USD/VND tăng.'],
      ex: () => L('us10y') && L('dxy') ? `Hiện lợi suất trái phiếu Mỹ 10 năm là ${f2(L('us10y').price)}%, chỉ số USD (DXY) ${fmtNum(L('dxy').price)} (${pct(L('dxy').chg, 2)} hôm nay).` : null,
      n: 'Điều quan trọng không chỉ là Fed tăng hay giảm, mà là Fed nói gì về các lần tiếp theo.' },
    { id: 'loisuat', t: 'Lợi suất trái phiếu Mỹ: "giá của tiền" toàn cầu', k: ['lợi suất', 'trái phiếu'],
      b: ['Cho chính phủ Mỹ vay 10 năm được trả một mức lãi gọi là lợi suất. Đây được xem là mức lãi "gần như không rủi ro".', 'Khi mức lãi an toàn này cao, nhà đầu tư đòi cổ phiếu phải rẻ hơn mới chịu mua, nên lợi suất tăng thường làm cổ phiếu, nhất là cổ phiếu công nghệ, chịu áp lực.'],
      ex: () => L('us10y') && L('ndx') ? `Hôm nay lợi suất 10 năm ${f2(L('us10y').price)}%, Nasdaq ${pct(L('ndx').chg)}.` : null,
      n: 'Lợi suất trên 4–5% là mức "tiền an toàn có giá", cổ phiếu khó tăng nóng.' },
    { id: 'usd', t: 'Vì sao USD mạnh thì vàng thường yếu?', k: ['dxy', 'usd', 'đô la', 'tỷ giá'],
      b: ['Vàng thế giới được định giá bằng USD. Khi USD mạnh lên, người dùng đồng tiền khác phải bỏ ra nhiều tiền hơn để mua cùng một ounce vàng, nên cầu giảm.', 'Ngoài ra USD mạnh thường đi cùng lãi suất Mỹ cao, khiến giữ vàng (không có lãi) kém hấp dẫn.'],
      ex: () => L('dxy') && L('xau') ? `Hôm nay DXY ${pct(L('dxy').chg, 2)}, vàng thế giới ${pct(L('xau').chg, 2)}. ${Math.sign(L('dxy').chg) !== Math.sign(L('xau').chg) ? 'Hai chiều ngược nhau đúng như lý thuyết.' : 'Hôm nay hai bên lại cùng chiều: quy luật không đúng mọi ngày.'}` : null,
      n: 'Đây là xu hướng, không phải định luật. Khi có khủng hoảng, USD và vàng có thể cùng tăng.' },
    { id: 'sjc', t: 'Chênh lệch vàng SJC: rủi ro người mua hay quên', k: ['sjc', 'vàng miếng', 'chênh'],
      b: ['Vàng SJC thường đắt hơn giá thế giới quy đổi vì nguồn cung trong nước bị kiểm soát.', 'Khi Nhà nước tăng nguồn cung hoặc cho nhập khẩu, khoản chênh có thể co lại rất nhanh: giá thế giới đứng yên nhưng giá SJC vẫn giảm.'],
      ex: () => { const p = BT.goldPremium && BT.goldPremium(); return p ? `Hiện SJC bán ${fmtNum(p.sjc)} tr/lượng, thế giới quy đổi ${fmtNum(p.world)} tr: chênh ${fmtNum(p.diff)} tr (${pct(p.pct)}). Mua 1 lượng là đang trả thêm khoản này.` : null; },
      n: 'Chênh càng cao, rủi ro mua vàng miếng càng lớn.' },
    { id: 'spread', t: 'Chênh mua–bán: khoản lỗ ngay khi vừa mua', k: ['vàng nhẫn', 'mua vào', 'bán ra'],
      b: ['Cửa hàng bán cho bạn giá "bán ra" nhưng mua lại của bạn giá "mua vào" thấp hơn. Khoảng cách đó là lợi nhuận của cửa hàng.', 'Vừa mua xong bán lại ngay thì bạn lỗ đúng khoản chênh. Giá phải tăng hơn khoản này bạn mới bắt đầu có lời.'],
      ex: () => L('sjc') ? `SJC đang mua ${fmtNum(L('sjc').buy)}, bán ${fmtNum(L('sjc').sell)}: lỗ ngay ${fmtNum(L('sjc').sell - L('sjc').buy)} tr/lượng (${pct((L('sjc').sell - L('sjc').buy) / L('sjc').sell)}) nếu bán lại liền.` : null,
      n: 'Với vàng, đừng lướt sóng ngắn: chênh mua–bán ăn hết lời.' },
    { id: 'cpi', t: 'Lạm phát và chỉ số CPI', k: ['cpi', 'lạm phát'],
      b: ['CPI đo giá một rổ hàng hóa, dịch vụ. CPI tăng 3% nghĩa là cùng một rổ hàng đắt hơn 3% so với năm trước.', 'CPI cao hơn dự báo khiến Fed dễ tăng lãi suất, nên ngày công bố CPI thường làm giá vàng, chứng khoán, Bitcoin biến động mạnh.'],
      ex: () => { const ev = (S.brief && S.brief.su_kien || []).find((e) => /cpi/i.test(e.ten)); return ev ? `Lịch sắp tới: ${ev.ten} lúc ${ev.thoi_gian}.` : null; },
      n: 'Thị trường phản ứng với chênh lệch giữa số thực tế và số dự báo, không phải với con số tuyệt đối.' },
    { id: 'ngoai', t: 'Khối ngoại mua ròng, bán ròng', k: ['khối ngoại', 'nước ngoài', 'bán ròng', 'mua ròng'],
      b: ['Mua ròng nghĩa là nhà đầu tư nước ngoài mua nhiều hơn bán. Họ thường tập trung vào cổ phiếu lớn như VCB, FPT, HPG.', 'Khi USD mạnh hoặc tỷ giá tăng, khối ngoại hay bán ròng vì lo lỗ khi đổi tiền về.'],
      ex: () => { const st = S.live && S.live.stocks; if (!st || !st.length) return null; const net = d3.sum(st, (s) => (s.nn_mua || 0) - (s.nn_ban || 0)) / 1e9; return `Hôm nay khối ngoại ${net >= 0 ? 'mua' : 'bán'} ròng khoảng ${d3.format(',.0f')(Math.abs(net))} tỷ đồng trong rổ VN30.`; },
      n: 'Một phiên không nói lên nhiều; chuỗi nhiều tuần mua hay bán ròng mới đáng chú ý.' },
    { id: 'dorong', t: 'Độ rộng thị trường: chỉ số tăng mà đa số cổ phiếu giảm?', k: ['vn-index', 'độ rộng', 'trụ'],
      b: ['VN-Index tính theo vốn hóa, nên vài cổ phiếu rất lớn có thể kéo cả chỉ số dù đa số mã khác giảm.', 'Độ rộng là số mã tăng so với số mã giảm. Chỉ số tăng nhưng độ rộng xấu là dấu hiệu sức khỏe thật của thị trường yếu.'],
      ex: () => { const v = L('vnindex'); return v && v.breadth ? `Phiên gần nhất VN-Index ${pct(v.chg, 2)}, có ${v.breadth.up} mã tăng và ${v.breadth.down} mã giảm.` : null; },
      n: 'Hãy nhìn cả chỉ số lẫn số mã tăng/giảm.' },
    { id: 'kyvong', t: '"Mua tin đồn, bán sự thật"', k: ['dự đoán trước', 'kỳ vọng', 'đã được dự đoán', 'chắc chắn'],
      b: ['Giá phản ánh những gì mọi người đã đoán trước. Khi tin được chờ đợi từ lâu cuối cùng xảy ra, giá thường ít phản ứng, thậm chí đi ngược.', 'Thứ làm giá biến động mạnh là bất ngờ: tin tốt hơn hoặc xấu hơn dự đoán.'],
      ex: () => (S.brief && S.brief.kich_ban && S.brief.kich_ban[0]) ? `Kịch bản cơ sở của bản tin (${d3.format('.0%')(S.brief.kich_ban[0].xac_suat)}): ${S.brief.kich_ban[0].mo_ta}` : null,
      n: 'Trước sự kiện lớn, hỏi: thị trường đang chờ điều gì, và nếu khác đi thì sao?' },
    { id: 'laikep', t: 'Lãi kép: kỳ quan thứ 8', k: ['tiết kiệm', 'lãi kép', 'gửi'],
      b: ['Lãi kép là lãi sinh ra lãi: tiền lãi năm nay được cộng vào gốc để năm sau tiếp tục sinh lãi.', 'Thời gian là yếu tố mạnh nhất: bắt đầu sớm 5 năm thường quan trọng hơn chọn được kênh lãi cao hơn 1%.'],
      ex: () => { const r = BT.savingsRate(); return `Với lãi ${f2(r * 100)}%/năm (trung vị 12 tháng hiện nay), 100 triệu gửi liên tục 10 năm thành khoảng ${fmtTr(100 * Math.pow(1 + r, 10))}, 20 năm thành ${fmtTr(100 * Math.pow(1 + r, 20))}.`; },
      n: 'Tiền nhàn rỗi nên luôn được "làm việc", ít nhất là gửi tiết kiệm.' },
    { id: 'btc', t: 'Vì sao Bitcoin lên xuống dữ dội?', k: ['bitcoin', 'crypto', 'etf', 'tiền số'],
      b: ['Bitcoin không có lợi nhuận hay cổ tức làm "neo" giá trị; giá phụ thuộc gần như hoàn toàn vào niềm tin và dòng tiền.', 'Khi tiền rẻ, nó tăng rất mạnh; khi lãi suất cao, dòng tiền rút ra và giá có thể giảm 50–70%.'],
      ex: () => { const a = BT.ytdStats && BT.ytdStats('btc'), b = BT.ytdStats && BT.ytdStats('vnindex'); return a && b ? `Năm nay Bitcoin biến động ${d3.format('.0%')(a.vol)}/năm, gấp ${d3.format('.1f')(a.vol / b.vol).replace('.', ',')} lần VN-Index; có lúc giảm ${pct(a.mdd)} so với đỉnh năm.` : null; },
      n: 'Chỉ dùng số tiền mất hết vẫn không ảnh hưởng cuộc sống.' },
    { id: 'mdd', t: 'Sụt giảm tối đa: thước đo nỗi đau', k: ['giảm mạnh', 'đáy', 'sụt', 'thủng'],
      b: ['Sụt giảm tối đa là mức giảm lớn nhất từ đỉnh xuống đáy trong một giai đoạn.', 'Nó cho biết nếu mua đúng đỉnh, bạn đã phải chịu lỗ tạm thời bao nhiêu. Phần lớn nhà đầu tư thua lỗ vì bán ra đúng lúc sụt sâu nhất.'],
      ex: () => { const a = BT.ytdStats && BT.ytdStats('vnindex'); return a ? `Năm nay VN-Index có lúc giảm ${pct(a.mdd)} từ đỉnh, hiện cách đỉnh năm ${pct(a.fromHigh)}.` : null; },
      n: 'Trước khi mua, hỏi: nếu tài sản này giảm 30%, mình có ngủ được không?' },
    { id: 'ai', t: 'Cổ phiếu AI và "kỳ vọng tương lai"', k: ['nvidia', 'ai', 'chip', 'công nghệ', 'broadcom'],
      b: ['Giá cổ phiếu công nghệ phần lớn dựa vào lợi nhuận được kỳ vọng trong nhiều năm tới, nên rất nhạy với lãi suất và với các tin làm lung lay kỳ vọng.', 'Một báo cáo lợi nhuận kém hơn dự đoán có thể làm cổ phiếu giảm 10–20% trong một ngày.'],
      ex: () => L('nvda') ? `Nvidia hôm nay ${pct(L('nvda').chg)}, năm nay ${pct(retFrom(series('nvda'), yearStart(yearOf(today())) - 1))}.` : null,
      n: 'Tăng trưởng nhanh đi kèm biến động lớn.' },
    { id: 'dau', t: 'Giá dầu ảnh hưởng tới túi tiền thế nào?', k: ['dầu', 'opec', 'hormuz', 'xăng'],
      b: ['Dầu là chi phí đầu vào của vận tải, sản xuất. Dầu tăng kéo giá xăng và nhiều hàng hóa tăng theo, đẩy lạm phát lên.', 'Lạm phát cao khiến ngân hàng trung ương khó giảm lãi suất.'],
      ex: () => L('wti') ? `Dầu WTI hiện ${fmtNum(L('wti').price)} USD/thùng (${pct(L('wti').chg)} hôm nay).` : null,
      n: 'Dầu tăng tốt cho cổ phiếu dầu khí (GAS, PLX) nhưng xấu cho hãng bay, vận tải.' },
    { id: 'dadang', t: 'Đa dạng hóa: đừng bỏ hết trứng vào một giỏ', k: ['danh mục', 'phân bổ', 'rủi ro'],
      b: ['Các tài sản thường không giảm cùng lúc: năm cổ phiếu xấu, vàng có thể tốt và ngược lại.', 'Chia tiền ra nhiều kênh giúp tổng tài sản ít dao động hơn, dù hiếm khi lời nhiều nhất.'],
      ex: () => null,
      n: 'Xem mục Chiến lược để so "Danh mục vĩnh cửu" và "60/40" với việc dồn hết vào một tài sản.' },
  ];
  const briefText = () => { const b = S.brief; if (!b) return ''; return [b.tieu_de, ...(b.ba_diem || []), ...(b.vi_sao || []).map((w) => w.tin + ' ' + w.anh_huong)].join(' ').toLowerCase(); };
  let curLesson = null;
  function pickLesson() {
    const txt = briefText(); const learned = store.get('learned', []);
    const sc = LESSONS.map((l, i) => ({ l, s: l.k.filter((w) => txt.includes(w)).length * 10 - (learned.includes(l.id) ? 25 : 0) + ((today() + i) % LESSONS.length) / 100 }));
    return sc.sort((a, b) => b.s - a.s)[0].l;
  }
  function renderLesson() {
    if (!curLesson) curLesson = pickLesson();
    const l = curLesson; const learned = store.get('learned', []);
    const el = $('lesson'); const c = mk('article', 'card lesson-card');
    const tags = l.k.filter((w) => briefText().includes(w));
    c.append(mk('div', 'label', tags.length ? 'Liên quan tin hôm nay: ' + tags.join(', ') : 'Kiến thức nền'), mk('h3', 'lesson-t', l.t), ...l.b.map((p) => mk('p', '', p)));
    let ex = null; try { ex = l.ex(); } catch (e) { ex = null; }
    if (ex) { const e = mk('div', 'lesson-ex'); e.append(mk('b', '', 'Ví dụ thật hôm nay: '), document.createTextNode(ex)); c.appendChild(e); }
    c.appendChild(mk('div', 'lesson-n', '' + l.n));
    const bar = mk('div', 'lesson-bar');
    const done = mk('button', 'btn' + (learned.includes(l.id) ? ' on' : ''), learned.includes(l.id) ? '✓ Đã hiểu' : 'Đánh dấu đã hiểu'); done.type = 'button';
    done.onclick = () => { const a = store.get('learned', []); if (!a.includes(l.id)) a.push(l.id); store.set('learned', a); renderLesson(); };
    const next = mk('button', 'btn ghost', 'Bài khác →'); next.type = 'button';
    next.onclick = () => { const i = LESSONS.indexOf(l); curLesson = LESSONS[(i + 1) % LESSONS.length]; renderLesson(); };
    bar.append(done, next, mk('span', 'muted small', learned.length + '/' + LESSONS.length + ' bài đã hiểu'));
    c.appendChild(bar); el.replaceChildren(c);
    chips($('lesson-list'), LESSONS.map((x) => [x.id, (learned.includes(x.id) ? '✓ ' : '') + x.t]), l.id, (v) => { curLesson = LESSONS.find((x) => x.id === v); renderLesson(); });
  }

  // ---------- sơ đồ nhân quả ----------
  const NODES = {
    lp: { n: 'Lạm phát Mỹ (CPI)', x: 95, y: 70 },
    dau: { n: 'Giá dầu', x: 95, y: 215, k: 'wti' },
    ls: { n: 'Lãi suất Fed', x: 275, y: 70 },
    usd: { n: 'Đồng USD (DXY)', x: 275, y: 235, k: 'dxy' },
    ly: { n: 'Lợi suất Mỹ 10 năm', x: 455, y: 70, k: 'us10y' },
    vang: { n: 'Vàng thế giới', x: 455, y: 195, k: 'xau' },
    tg: { n: 'Tỷ giá USD/VND', x: 455, y: 330, k: 'usdvnd' },
    cn: { n: 'Cổ phiếu công nghệ', x: 640, y: 45, k: 'ndx' },
    my: { n: 'Chứng khoán Mỹ', x: 640, y: 135, k: 'spx' },
    sjc: { n: 'Vàng SJC', x: 640, y: 235, k: 'sjc' },
    nn: { n: 'Khối ngoại ở VN', x: 640, y: 335 },
    lsvn: { n: 'Lãi suất trong nước', x: 640, y: 430 },
    btc: { n: 'Bitcoin', x: 820, y: 90, k: 'btc' },
    vni: { n: 'VN-Index', x: 820, y: 335, k: 'vnindex' },
  };
  const EDGES = [
    ['dau', 'lp', 1, 'Dầu đắt làm chi phí vận tải, sản xuất tăng, giá cả tăng theo.'],
    ['lp', 'ls', 1, 'Lạm phát cao buộc Fed giữ hoặc tăng lãi suất để hạ nhiệt.'],
    ['ls', 'ly', 1, 'Lãi suất Fed cao kéo lợi suất trái phiếu đi lên.'],
    ['ls', 'usd', 1, 'Lãi suất Mỹ cao hút tiền vào USD.'],
    ['ly', 'vang', -1, 'Giữ vàng không có lãi; lợi suất cao làm vàng kém hấp dẫn.'],
    ['usd', 'vang', -1, 'Vàng tính bằng USD; USD mạnh khiến vàng đắt hơn với người mua dùng tiền khác.'],
    ['ly', 'cn', -1, 'Cổ phiếu tăng trưởng nhạy nhất với lãi suất vì giá dựa vào lợi nhuận tương lai.'],
    ['ly', 'my', -1, 'Tiền an toàn cho lãi cao thì cổ phiếu kém hấp dẫn hơn.'],
    ['cn', 'my', 1, 'Nhóm công nghệ chiếm tỷ trọng lớn trong chỉ số Mỹ.'],
    ['ls', 'btc', -1, 'Tiền rẻ cạn dần, tài sản rủi ro như Bitcoin bị bán.'],
    ['cn', 'btc', 1, 'Bitcoin và cổ phiếu công nghệ cùng nhóm "ưa rủi ro", hay đi cùng chiều.'],
    ['usd', 'tg', 1, 'USD mạnh lên toàn cầu thì USD/VND cũng tăng.'],
    ['vang', 'sjc', 1, 'Giá thế giới kéo giá SJC theo (nhưng còn khoản chênh).'],
    ['tg', 'sjc', 1, 'Giá quy đổi tăng khi tỷ giá tăng.'],
    ['tg', 'nn', -1, 'Tỷ giá tăng làm nhà đầu tư nước ngoài lỗ khi đổi tiền, dễ bán ròng.'],
    ['tg', 'lsvn', 1, 'Để giữ tỷ giá, Ngân hàng Nhà nước có thể hút tiền về, lãi suất trong nước nhích lên.'],
    ['my', 'vni', 1, 'Tâm lý từ Phố Wall lan sang châu Á và Việt Nam.'],
    ['nn', 'vni', 1, 'Khối ngoại mua ròng đỡ giá các cổ phiếu lớn.'],
    ['lsvn', 'vni', -1, 'Lãi tiết kiệm cao kéo tiền rời chứng khoán.'],
  ];
  const SHOCKS = [
    ['ls', 1, 'Fed tăng lãi suất'], ['ls', -1, 'Fed giảm lãi suất'], ['lp', 1, 'Lạm phát Mỹ cao hơn dự báo'],
    ['dau', 1, 'Giá dầu tăng vọt'], ['usd', 1, 'USD mạnh lên'], ['nn', -1, 'Khối ngoại bán ròng mạnh'],
  ];
  const NW = 150, NH = 46;
  let czSel = null, czShock = null, czTimer = 0;
  function renderCz() {
    const host = $('cz-graph'); host.replaceChildren();
    const svg = d3.select(host).append('svg').attr('viewBox', '0 0 910 480').attr('class', 'cz-svg').attr('role', 'img').attr('aria-label', 'Sơ đồ nhân quả giữa các thị trường');
    const defs = svg.append('defs');
    [['p', '--c1'], ['m', '--c4'], ['h', '--fg']].forEach(([id, c]) => defs.append('marker').attr('id', 'ar-' + id).attr('viewBox', '0 0 10 10').attr('refX', 9).attr('refY', 5).attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto-start-reverse').append('path').attr('d', 'M0,0 L10,5 L0,10 z').attr('fill', css(c)));
    const eff = czShock ? czShock.eff : {}; const shown = czShock ? czShock.shown : new Set();
    const edgeOn = (e) => (czSel && (e[0] === czSel || e[1] === czSel)) || (czShock && shown.has(e[1]) && czShock.via[e[1]] === e[0]);
    const anchor = (a, b) => {
      const A1 = NODES[a], B1 = NODES[b]; const dx = B1.x - A1.x, dy = B1.y - A1.y;
      const sx = Math.abs(dx) * NH > Math.abs(dy) * NW ? NW / 2 / Math.abs(dx) : NH / 2 / Math.abs(dy || 1);
      const ex = Math.abs(dx) * NH > Math.abs(dy) * NW ? NW / 2 / Math.abs(dx) : NH / 2 / Math.abs(dy || 1);
      return [A1.x + dx * sx, A1.y + dy * sx, B1.x - dx * ex, B1.y - dy * ex];
    };
    svg.append('g').selectAll('path').data(EDGES).join('path')
      .attr('d', (e) => { const [x1, y1, x2, y2] = anchor(e[0], e[1]); const mx = (x1 + x2) / 2 + (y2 - y1) * 0.08, my = (y1 + y2) / 2 - (x2 - x1) * 0.08; return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`; })
      .attr('fill', 'none').attr('stroke', (e) => css(e[2] > 0 ? '--c1' : '--c4')).attr('stroke-dasharray', (e) => (e[2] > 0 ? null : '6 4'))
      .attr('stroke-width', (e) => (edgeOn(e) ? 3 : 1.4)).attr('opacity', (e) => (czSel || czShock ? (edgeOn(e) ? 1 : 0.15) : 0.55))
      .attr('marker-end', (e) => `url(#ar-${e[2] > 0 ? 'p' : 'm'})`);
    const g = svg.append('g').selectAll('g').data(Object.entries(NODES)).join('g').attr('class', 'cz-node').attr('tabindex', 0).attr('role', 'button')
      .attr('aria-label', ([id, n]) => n.n).attr('transform', ([, n]) => `translate(${n.x - NW / 2},${n.y - NH / 2})`)
      .style('cursor', 'pointer').on('click', (ev, [id]) => { czSel = czSel === id ? null : id; czShock = null; clearTimeout(czTimer); renderCz(); renderCzSteps(); })
      .on('keydown', (ev, [id]) => { if (ev.key === 'Enter') { czSel = czSel === id ? null : id; czShock = null; renderCz(); renderCzSteps(); } });
    g.append('rect').attr('width', NW).attr('height', NH).attr('rx', 12)
      .attr('fill', ([id]) => (shown.has(id) ? css(eff[id] > 0 ? '--up-soft' : '--down-soft') : css('--panel-2')))
      .attr('stroke', ([id]) => (czSel === id ? css('--accent') : shown.has(id) ? css(eff[id] > 0 ? '--up' : '--down') : css('--line'))).attr('stroke-width', ([id]) => (czSel === id || shown.has(id) ? 2.5 : 1));
    g.append('text').attr('x', NW / 2).attr('y', ([, n]) => (n.k && S.L[n.k] ? 19 : 28)).attr('text-anchor', 'middle').attr('class', 'cz-label')
      .text(([id, n]) => (shown.has(id) ? (eff[id] > 0 ? '▲ ' : '▼ ') : '') + n.n);
    g.filter(([, n]) => n.k && S.L[n.k] && typeof S.L[n.k].chg === 'number').append('text').attr('x', NW / 2).attr('y', 36).attr('text-anchor', 'middle')
      .attr('class', ([, n]) => 'cz-live ' + updown(S.L[n.k].chg)).text(([, n]) => 'Hôm nay ' + fmtPct(S.L[n.k].chg));
  }
  function renderCzSteps() {
    const el = $('cz-steps');
    if (czShock) {
      el.replaceChildren(mk('h3', '', 'Tình huống: ' + czShock.label), ...czShock.order.filter((id) => czShock.shown.has(id)).map((id, i) => {
        const r = mk('div', 'cz-step ' + (czShock.eff[id] > 0 ? 'up' : 'down'));
        if (i === 0) { r.append(mk('b', '', (czShock.eff[id] > 0 ? '▲ ' : '▼ ') + NODES[id].n), mk('div', 'muted small', 'Điểm khởi đầu')); return r; }
        const e = EDGES.find((x) => x[0] === czShock.via[id] && x[1] === id);
        r.append(mk('b', '', (czShock.eff[id] > 0 ? '▲ ' : '▼ ') + NODES[id].n), mk('div', 'small', 'Vì ' + NODES[e[0]].n.toLowerCase() + ' ' + (czShock.eff[e[0]] > 0 ? 'tăng' : 'giảm') + ': ' + e[3]));
        return r;
      }));
      return;
    }
    if (czSel) {
      const inn = EDGES.filter((e) => e[1] === czSel), out = EDGES.filter((e) => e[0] === czSel);
      const li = (e, from) => { const r = mk('div', 'cz-step'); r.append(mk('b', '', (from ? NODES[e[0]].n : NODES[e[1]].n) + (e[2] > 0 ? ' (cùng chiều)' : ' (ngược chiều)')), mk('div', 'small', e[3])); return r; };
      el.replaceChildren(mk('h3', '', NODES[czSel].n), mk('div', 'label', 'Chịu tác động từ'), ...(inn.length ? inn.map((e) => li(e, true)) : [mk('div', 'muted small', 'Điểm khởi đầu của chuỗi.')]), mk('div', 'label', 'Tác động tới'), ...(out.length ? out.map((e) => li(e, false)) : [mk('div', 'muted small', 'Điểm cuối của chuỗi.')]));
      return;
    }
    el.replaceChildren(mk('h3', '', 'Cách đọc sơ đồ'), mk('p', 'small', 'Mũi tên liền màu xanh: cùng chiều (cái này tăng thì cái kia thường tăng). Mũi tên đứt màu cam: ngược chiều.'), mk('p', 'small', 'Chọn một tình huống phía trên để xem tác động lan ra từng bước, hoặc bấm vào một ô.'));
  }
  function shock(id, sign, label) {
    clearTimeout(czTimer); czSel = null;
    const eff = { [id]: sign }, via = {}, order = [id]; const q = [id];
    while (q.length) { const a = q.shift(); EDGES.filter((e) => e[0] === a).forEach((e) => { if (eff[e[1]] === undefined) { eff[e[1]] = eff[a] * e[2]; via[e[1]] = a; order.push(e[1]); q.push(e[1]); } }); }
    czShock = { eff, via, order, label, shown: new Set() };
    let i = 0; const stepf = () => { czShock.shown.add(order[i]); renderCz(); renderCzSteps(); i++; if (i < order.length) czTimer = setTimeout(stepf, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550); };
    stepf();
  }
  function initCz() {
    $('cz-shock').replaceChildren(...SHOCKS.map(([id, s, l]) => { const b = mk('button', 'chip', (s > 0 ? '▲ ' : '▼ ') + l); b.type = 'button'; b.onclick = () => { $('cz-shock').querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); shock(id, s, l); }; return b; }),
      (() => { const b = mk('button', 'chip ghost', 'Xóa'); b.type = 'button'; b.onclick = () => { clearTimeout(czTimer); czShock = null; czSel = null; $('cz-shock').querySelectorAll('.chip').forEach((c) => c.classList.remove('on')); renderCz(); renderCzSteps(); }; return b; })());
    renderCz(); renderCzSteps();
  }

  // ---------- câu ôn ----------
  function renderQuiz() {
    const qs = (S.brief && S.brief.cau_hoi || []).slice(0, 5); const el = $('quiz');
    const key = 'quiz.' + (S.brief && S.brief.thoi_diem || '');
    const picked = store.get(key, {});
    if (!qs.length) { $('q-score').textContent = ''; $('q-prog').style.width = '0'; return empty(el); }
    const draw = () => {
      const done = Object.keys(picked).length; const right = qs.filter((q, i) => picked[i] === q.a).length;
      $('q-prog').style.width = (done / qs.length * 100) + '%';
      $('q-score').textContent = done === qs.length ? `${right}/${qs.length} câu đúng` : `Đã làm ${done}/${qs.length} · đúng ${right}`;
      el.replaceChildren(...qs.map((q, i) => {
        const c = mk('div', 'card'); c.appendChild(mk('div', 'q-text', (i + 1) + '. ' + q.q));
        const opts = mk('div', 'q-opts');
        (q.o || []).forEach((o, j) => {
          const b = mk('button', 'q-opt', 'ABCD'[j] + '. ' + o); b.type = 'button';
          if (picked[i] !== undefined) { b.disabled = true; if (j === q.a) b.classList.add('dung'); else if (j === picked[i]) b.classList.add('sai'); }
          b.addEventListener('click', () => { if (picked[i] === undefined) { picked[i] = j; store.set(key, picked); draw(); } });
          opts.appendChild(b);
        });
        c.appendChild(opts);
        if (picked[i] !== undefined) c.appendChild(mk('div', 'q-exp', (picked[i] === q.a ? 'Đúng. ' : 'Chưa đúng. ') + (q.e || '')));
        return c;
      }));
    };
    $('q-reset').onclick = () => { Object.keys(picked).forEach((k) => delete picked[k]); store.set(key, picked); draw(); };
    draw();
  }

  // ---------- từ điển ----------
  const GLOSS = BT.GLOSS = [
    ['Fed', 'Ngân hàng trung ương Mỹ. Quyết định lãi suất của Fed ảnh hưởng tới giá USD, vàng, Bitcoin và chứng khoán toàn cầu.'],
    ['Lãi suất', 'Giá của việc vay tiền. Lãi suất cao thì gửi tiết kiệm hấp dẫn hơn, tiền rời khỏi tài sản rủi ro như cổ phiếu, Bitcoin.'],
    ['Lợi suất trái phiếu 10 năm', 'Mức lãi nhà đầu tư nhận khi cho chính phủ Mỹ vay 10 năm. Được xem là mức lãi "an toàn" để so sánh với mọi tài sản khác.'],
    ['DXY', 'Chỉ số đo sức mạnh đồng USD so với 6 đồng tiền lớn. DXY tăng thường gây áp lực lên vàng và tỷ giá USD/VND.'],
    ['CPI', 'Chỉ số giá tiêu dùng, thước đo lạm phát. CPI cao hơn dự báo khiến Fed dễ tăng lãi suất.'],
    ['Lạm phát lõi', 'Lạm phát sau khi bỏ giá thực phẩm và năng lượng (hay biến động). Fed theo dõi chỉ số này sát hơn.'],
    ['Dot plot', 'Biểu đồ chấm thể hiện dự báo lãi suất của từng thành viên Fed. Cho biết Fed định tăng hay giảm lãi suất tiếp.'],
    ['Hỗ trợ', 'Vùng giá mà trước đây người mua thường xuất hiện, giúp giá ngừng giảm. Thủng hỗ trợ là tín hiệu yếu.'],
    ['Kháng cự', 'Vùng giá mà trước đây người bán thường xuất hiện, khiến giá khó tăng tiếp. Vượt kháng cự là tín hiệu mạnh.'],
    ['VN-Index', 'Chỉ số đại diện cho toàn bộ cổ phiếu trên sàn HOSE. Cổ phiếu vốn hóa lớn (VCB, VIC, VHM…) ảnh hưởng nhiều nhất.'],
    ['VN30', '30 cổ phiếu lớn và thanh khoản tốt nhất sàn HOSE. Là rổ cơ sở cho hợp đồng tương lai và nhiều quỹ ETF.'],
    ['Cổ phiếu trụ', 'Cổ phiếu có vốn hóa lớn, tăng hay giảm sẽ kéo cả chỉ số theo.'],
    ['Khối ngoại mua/bán ròng', 'Chênh lệch giữa tiền nhà đầu tư nước ngoài mua và bán. Mua ròng thường là tín hiệu tích cực.'],
    ['Độ rộng thị trường', 'Số mã tăng so với số mã giảm trong phiên. Cho biết đà tăng/giảm lan rộng hay chỉ do vài cổ phiếu lớn.'],
    ['Giá trần, giá sàn', 'Mức giá cao nhất và thấp nhất được phép trong phiên (sàn HOSE ±7% so với giá tham chiếu).'],
    ['Thanh khoản', 'Lượng tiền giao dịch trong phiên. Giá tăng với thanh khoản lớn đáng tin hơn giá tăng khi ít người giao dịch.'],
    ['ETF', 'Quỹ mô phỏng một chỉ số hoặc tài sản, mua bán như cổ phiếu. Dòng tiền vào/ra ETF Bitcoin là chỉ báo quan trọng.'],
    ['Chênh lệch giá vàng SJC', 'Khoản SJC đắt hơn giá vàng thế giới quy đổi. Chênh càng lớn, người mua SJC càng chịu rủi ro khi chênh lệch thu hẹp.'],
    ['Chênh lệch mua–bán', 'Khoảng cách giữa giá cửa hàng bán cho bạn và giá họ mua lại. Mua xong bán ngay sẽ lỗ đúng khoản này.'],
    ['Tỷ giá trung tâm', 'Mức tỷ giá USD/VND do Ngân hàng Nhà nước công bố mỗi ngày, làm gốc cho ngân hàng niêm yết giá.'],
    ['Đường trung bình (MA)', 'Giá trung bình của N phiên gần nhất. Giá nằm trên MA200 thường được xem là xu hướng tăng dài hạn.'],
    ['DCA', 'Chia tiền mua đều đặn theo kỳ (ví dụ mỗi tháng) bất kể giá, để không phải đoán đỉnh đáy.'],
    ['Sụt giảm tối đa', 'Mức giảm lớn nhất từ đỉnh xuống đáy trong một giai đoạn. Đo "nỗi đau" lớn nhất người nắm giữ phải chịu.'],
    ['Độ biến động', 'Mức dao động giá trung bình trong một năm. Biến động 40%/năm nghĩa là giá thường lên xuống rất mạnh.'],
    ['%/năm (CAGR)', 'Tỷ lệ lời bình quân mỗi năm nếu quy cả giai đoạn về tăng đều. Dùng để so sánh các kênh có thời gian khác nhau.'],
    ['Lãi kép', 'Lãi được cộng vào gốc để tiếp tục sinh lãi. Thời gian càng dài, hiệu ứng càng mạnh.'],
    ['Chỉ số Sợ hãi – Tham lam', 'Thang 0–100 đo tâm lý thị trường. Dưới 25 là sợ hãi tột độ, trên 75 là tham lam tột độ.'],
    ['Điểm Brier', 'Thước đo độ chính xác của dự báo có xác suất. 0 là hoàn hảo, 0,25 tương đương đoán mò 50/50, càng thấp càng tốt.'],
    ['Kịch bản cơ sở', 'Kịch bản bản tin cho là dễ xảy ra nhất, kèm các dấu hiệu để biết khi nào nên đổi sang kịch bản khác.'],
  ];
  function renderGloss() {
    const q = $('gl-q').value.trim().toLowerCase();
    const list = GLOSS.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().includes(q));
    if (!list.length) return empty($('gloss'), 'Không có thuật ngữ phù hợp.');
    $('gloss').replaceChildren(...list.map(([t, d]) => { const g = mk('div', 'gl'); const p = mk('p'); hl(p, d, q); const b = mk('b'); hl(b, t, q); g.append(b, p); return g; }));
  }
  $('gl-q').addEventListener('input', renderGloss); renderGloss();

  initCz(); renderLesson();
  BT.on('brief', () => { curLesson = null; renderLesson(); renderQuiz(); });
  BT.on('live', () => { renderLesson(); if (!czShock || czShock.shown.size === czShock.order.length) renderCz(); });
  BT.on('hist', renderLesson);
  BT.on('theme', () => { renderCz(); });
  // file này có thể tải sau khi bản tin đã có
  if (S.brief) renderQuiz();
})();
