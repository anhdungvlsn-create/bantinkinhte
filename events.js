// Trang Sự kiện: gộp lịch kinh tế thế giới (dịch sang tiếng Việt), lịch định kỳ ở Việt Nam, sự kiện doanh nghiệp và sự kiện của bản tin.
// Cũng cung cấp BT.events() cho trang Hôm nay (sắp diễn ra, đếm ngược, việc cần để ý).
(() => {
  const { $, mk, empty, chips, dt, fmtHM, fmtD, fmtDM, fmtPct, vnParts, THU, THU_NGAN, until, toast, S, today, DAY } = BT;

  const QG = { USD: ['🗽', 'Mỹ', 'Fed'], EUR: ['🏰', 'châu Âu', 'ECB (châu Âu)'], JPY: ['🇯🇵', 'Nhật', 'BOJ (Nhật)'], GBP: ['🇬🇧', 'Anh', 'BOE (Anh)'],
    AUD: ['🇦🇺', 'Úc', 'RBA (Úc)'], NZD: ['🇳🇿', 'New Zealand', 'RBNZ (New Zealand)'], CAD: ['🇨🇦', 'Canada', 'BOC (Canada)'], CHF: ['🇨🇭', 'Thụy Sĩ', 'SNB (Thụy Sĩ)'],
    CNY: ['🇨🇳', 'Trung Quốc', 'PBOC (Trung Quốc)'], ALL: ['🌐', 'toàn cầu', ''] };
  const WHY_QG = { USD: 'Dữ liệu Mỹ ảnh hưởng tới kỳ vọng lãi suất Fed, đồng USD và tỷ giá VND.', CNY: 'Trung Quốc là đối tác thương mại lớn nhất của Việt Nam.', EUR: 'Ảnh hưởng tới đồng EUR và xuất khẩu của Việt Nam sang EU.', JPY: 'Ảnh hưởng tới đồng yên và dòng vốn Nhật.' };
  const FED_WHY = 'Fed giảm lãi suất thường làm USD yếu đi, tỷ giá VND dễ thở, vàng và cổ phiếu được hỗ trợ. Giữ hoặc tăng thì ngược lại.';
  const CPI_WHY = 'Lạm phát cao hơn dự báo làm Fed khó giảm lãi suất: USD tăng, vàng và cổ phiếu thường giảm. Thấp hơn dự báo thì ngược lại.';
  // [mẫu tên tiếng Anh, tên tiếng Việt (b = ngân hàng trung ương, q = tên nước), vì sao, mức quan trọng 1–10]
  const RULES = [
    [/Federal Funds Rate/, () => 'Fed công bố lãi suất điều hành', 'Sự kiện quan trọng nhất của thị trường thế giới. ' + FED_WHY, 10],
    [/FOMC Statement/, () => 'Tuyên bố chính sách của Fed', FED_WHY, 9],
    [/FOMC Press Conference/, () => 'Họp báo của Chủ tịch Fed', 'Lời Chủ tịch Fed về các lần điều chỉnh lãi suất tới thường làm thị trường biến động mạnh hơn cả con số lãi suất.', 8],
    [/FOMC Economic Projections/, () => 'Fed công bố dự báo kinh tế và "biểu đồ chấm"', 'Cho biết các quan chức Fed dự kiến lãi suất năm tới ở mức nào.', 8],
    [/FOMC Meeting Minutes/, () => 'Biên bản cuộc họp Fed', 'Hé lộ các quan chức Fed tranh luận gì, nghiêng về giảm hay giữ lãi suất.', 6],
    [/Fed Chair.*Speaks/, () => 'Chủ tịch Fed phát biểu', FED_WHY, 7],
    [/FOMC Member (\w+) Speaks/, (b, q, m) => 'Quan chức Fed ' + m[1] + ' phát biểu', 'Tín hiệu về hướng đi lãi suất sắp tới.', 3],
    [/Treasury Sec.*Speaks/, () => 'Bộ trưởng Tài chính Mỹ phát biểu', 'Có thể nói về thuế quan, đồng USD, nợ công Mỹ.', 3],
    [/Core PCE/, () => 'Lạm phát PCE lõi Mỹ (thước đo Fed ưa dùng)', CPI_WHY, 8],
    [/Core CPI/, (b, q) => 'Lạm phát lõi ' + q + ' (CPI lõi)', CPI_WHY, 9],
    [/^CPI|Consumer Price Index/, (b, q) => 'Lạm phát ' + q + ' (CPI)', CPI_WHY, 8],
    [/Non-Farm Employment Change/, () => 'Báo cáo việc làm phi nông nghiệp Mỹ', 'Một trong hai dữ liệu Fed theo dõi sát nhất. Việc làm tăng mạnh nghĩa là kinh tế khỏe, Fed ít có lý do giảm lãi suất.', 9],
    [/ADP Non-Farm/, () => 'Việc làm khu vực tư nhân Mỹ (ADP)', 'Báo trước báo cáo việc làm chính thức.', 5],
    [/Unemployment Rate/, (b, q) => 'Tỷ lệ thất nghiệp ' + q, null, 7],
    [/Average Hourly Earnings/, () => 'Tiền lương theo giờ ở Mỹ', 'Lương tăng nhanh có thể đẩy lạm phát dịch vụ.', 6],
    [/Unemployment Claims/, () => 'Số đơn xin trợ cấp thất nghiệp Mỹ', 'Dữ liệu hằng tuần, cho biết thị trường lao động Mỹ đang yếu đi hay không.', 4],
    [/JOLTS/, () => 'Số việc làm còn trống ở Mỹ (JOLTS)', null, 5],
    [/GDP/, (b, q) => 'Tăng trưởng kinh tế ' + q + ' (GDP)', null, 7],
    [/Retail Sales/, (b, q) => 'Doanh số bán lẻ ' + q, 'Người dân chi tiêu mạnh hay yếu. Tiêu dùng Mỹ quyết định đơn hàng xuất khẩu của Việt Nam.', 6],
    [/ISM Manufacturing PMI/, () => 'PMI sản xuất Mỹ (ISM)', 'Trên 50 là ngành sản xuất mở rộng, dưới 50 là thu hẹp.', 6],
    [/ISM Services PMI/, () => 'PMI dịch vụ Mỹ (ISM)', 'Trên 50 là khu vực dịch vụ mở rộng.', 6],
    [/Caixin.*Manufacturing/, () => 'PMI sản xuất Trung Quốc (Caixin)', 'Nhà máy Trung Quốc mạnh lên thì nhu cầu nguyên liệu, linh kiện từ Việt Nam tăng.', 5],
    [/Manufacturing PMI/, (b, q) => 'PMI sản xuất ' + q, 'Trên 50 là ngành sản xuất mở rộng.', 5],
    [/Services PMI/, (b, q) => 'PMI dịch vụ ' + q, null, 4],
    [/PPI/, (b, q) => 'Chỉ số giá sản xuất ' + q + ' (PPI)', 'Giá đầu vào của doanh nghiệp, thường báo trước lạm phát.', 5],
    [/Consumer Sentiment|Consumer Confidence/, (b, q) => 'Niềm tin người tiêu dùng ' + q, null, 4],
    [/Crude Oil Inventories/, () => 'Tồn kho dầu thô Mỹ', 'Tồn kho giảm thường đẩy giá dầu lên, kéo theo giá xăng trong nước.', 4],
    [/Trade Balance/, (b, q) => 'Cán cân thương mại ' + q, 'Xuất nhập khẩu yếu báo hiệu nhu cầu hàng hóa từ Việt Nam giảm.', 4],
    [/Industrial Production/, (b, q) => 'Sản xuất công nghiệp ' + q, null, 4],
    [/Loan Prime Rate/, () => 'Lãi suất cho vay cơ bản (LPR) Trung Quốc', 'Trung Quốc giảm lãi suất để kích thích kinh tế, thường hỗ trợ giá hàng hóa và chứng khoán châu Á.', 5],
    [/Cash Rate|Overnight Rate|Policy Rate|Refinancing Rate|Official Bank Rate|Deposit Facility Rate|Interest Rate Decision/, (b) => b + ' công bố lãi suất', null, 7],
    [/Rate Statement|Monetary Policy (Statement|Assessment|Report|Summary)|Policy Statement/, (b) => 'Tuyên bố chính sách của ' + b, null, 5],
    [/Press Conference/, (b) => 'Họp báo của ' + b, null, 5],
    [/(President|Governor|Chair).*Speaks/, (b) => 'Lãnh đạo ' + b + ' phát biểu', null, 3],
    [/Employment Change/, (b, q) => 'Số việc làm mới ' + q, null, 5],
    [/Bank Holiday/, (b, q) => 'Nghỉ lễ, thị trường ' + q + ' đóng cửa', 'Thanh khoản thế giới thấp hơn bình thường.', 1],
    [/(.+) Speaks/, (b, q, m) => m[1] + ' phát biểu', null, 2],
  ];
  const KY = [[/ m\/m$/, ' so với tháng trước'], [/ y\/y$/, ' so với cùng kỳ'], [/ q\/q$/, ' so với quý trước']];
  function translate(x) {
    const q = QG[x.qg] || ['🌐', x.qg, x.qg];
    for (const [re, name, why, rank] of RULES) {
      const m = x.ten.match(re); if (!m) continue;
      const ky = (KY.find(([r]) => r.test(x.ten)) || [, ''])[1];
      // dữ liệu của nước khác Mỹ kém quan trọng hơn với Việt Nam, trừ Trung Quốc
      const r = x.qg === 'USD' ? rank : x.qg === 'CNY' ? rank - 1 : rank - 2;
      return { ten: name(q[2], q[1], m), ky, why: why || WHY_QG[x.qg] || 'Ảnh hưởng chủ yếu tới đồng tiền nước đó, tác động tới Việt Nam nhỏ.', rank: r };
    }
    return { ten: x.ten, ky: '', why: WHY_QG[x.qg] || '', rank: x.muc === 2 ? 3 : 1 };
  }

  // gộp các dữ liệu cùng nước, cùng giờ thành một sự kiện có nhiều con số
  function worldEvents() {
    const L = (S.lich && S.lich.the_gioi) || []; const m = new Map();
    L.forEach((x) => {
      const tr = translate(x); const key = x.qg + x.t;
      const line = (x.dubao || x.truoc) ? [tr.ten + tr.ky, x.dubao, x.truoc] : null;
      const cur = m.get(key);
      if (!cur) m.set(key, { id: 'tg' + key, d: new Date(x.t), nguon: 'tg', qg: x.qg, co: (QG[x.qg] || ['🌐'])[0], ten: tr.ten, vi_sao: tr.why, rank: tr.rank, so: line ? [line] : [] });
      else { if (line) cur.so.push(line); if (tr.rank > cur.rank) Object.assign(cur, { ten: tr.ten, vi_sao: tr.why, rank: tr.rank }); }
    });
    return [...m.values()].map((e) => ({ ...e, lon: e.rank >= 8 }));
  }

  // lịch định kỳ ở Việt Nam trong 5 tuần tới
  const vnTime = (y, mo, d, h, mi) => new Date(Date.UTC(y, mo, d, h - 7, mi));
  const nthWeekday = (y, mo, wd, n) => { const first = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return 1 + ((wd - first + 7) % 7) + (n - 1) * 7; };
  function vnEvents() {
    const out = []; const t0 = today(); const now = new Date();
    const rb = S.L.rb && S.L.rb.r && S.L.rb.r.w;
    let firstThu = true;
    for (let x = t0; x <= t0 + 35; x++) {
      const dd = new Date(x * DAY); const y = dd.getUTCFullYear(), mo = dd.getUTCMonth(), d = dd.getUTCDate(), wd = dd.getUTCDay();
      if (wd === 4) {
        let why = 'Liên Bộ Công Thương – Tài chính điều chỉnh giá bán lẻ xăng dầu theo giá thế giới bình quân kỳ trước, áp dụng từ 15 giờ.';
        if (firstThu && typeof rb === 'number') why += ` Giá xăng thế giới (RBOB) 7 ngày qua ${fmtPct(rb, 1)}, kỳ này ${Math.abs(rb) < 0.015 ? 'nhiều khả năng ít thay đổi' : 'nghiêng về ' + (rb > 0 ? 'tăng' : 'giảm')}.`;
        out.push({ id: 'xd' + x, d: vnTime(y, mo, d, 15, 0), nguon: 'vn', co: '⛽', ten: 'Điều chỉnh giá xăng dầu', vi_sao: why, lon: firstThu && typeof rb === 'number' && Math.abs(rb) >= 0.04 });
        firstThu = false;
        if (d === nthWeekday(y, mo, 4, 3)) out.push({ id: 'ps' + x, d: vnTime(y, mo, d, 14, 45), nguon: 'vn', co: '📉', ten: 'Đáo hạn hợp đồng tương lai VN30', vi_sao: 'Phiên đáo hạn phái sinh hay biến động mạnh ở đợt khớp lệnh cuối ngày (ATC) vì các vị thế được tất toán theo giá VN30.', lon: false });
      }
      if (wd === 5 && [2, 5, 8, 11].includes(mo) && d === nthWeekday(y, mo, 5, 3)) out.push({ id: 'etf' + x, d: vnTime(y, mo, d, 14, 45), nguon: 'vn', co: '🧺', ten: 'Quỹ ETF ngoại cơ cấu danh mục (VanEck VNM, FTSE Vietnam)', vi_sao: 'Các quỹ mua bán lượng lớn cổ phiếu ở phiên ATC theo danh mục mới, có thể làm một số mã biến động đột biến.', lon: true });
      if (d === 6) {
        const q = [0, 3, 6, 9].includes(mo);
        out.push({ id: 'gso' + x, d: vnTime(y, mo, d, 10, 0), nguon: 'vn', co: '📊', ten: 'Cục Thống kê công bố số liệu kinh tế tháng ' + (mo === 0 ? 12 : mo) + (q ? ' và GDP quý ' + (mo === 0 ? 4 : mo / 3) : ''), vi_sao: 'Lạm phát (CPI), sản xuất công nghiệp, bán lẻ, xuất nhập khẩu, vốn FDI của Việt Nam' + (q ? ', cùng tăng trưởng GDP quý vừa qua.' : '.') + ' Ngày công bố có thể lệch 1–2 ngày.', lon: q });
      }
      const fbd = [1, 2, 3].find((n) => { const w = new Date(Date.UTC(y, mo, n)).getUTCDay(); return w !== 0 && w !== 6; });
      if (d === fbd) out.push({ id: 'pmi' + x, d: vnTime(y, mo, d, 7, 30), nguon: 'vn', co: '🏭', ten: 'PMI sản xuất Việt Nam (S&P Global)', vi_sao: 'Trên 50 là nhà máy Việt Nam đang mở rộng sản xuất, đơn hàng mới tăng; dưới 50 là thu hẹp.', lon: false });
    }
    return out.filter((e) => +e.d > +now - 12 * 3600e3);
  }

  const EVK = { DIV: 'Cổ tức tiền', ISS: 'Phát hành, cổ tức cổ phiếu', AIS: 'Niêm yết thêm', MEET: 'Họp cổ đông', KIND: 'Cổ tức hiện vật', RETU: 'Trả cổ tức', MOVE: 'Chuyển sàn' };
  const SAN = ['HOSE', 'HNX', 'UPCoM'];
  const corpEvents = (minGt) => ((S.lich && S.lich.doanh_nghiep) || []).filter((x) => x.gt >= minGt).map((x) => ({ id: 'dn' + x.ma + x.t + x.ten, d: new Date(x.t), nguon: 'dn', co: '🏢', ma: x.ma,
    ten: x.ma + ': ' + x.ten, vi_sao: 'Ngày giao dịch không hưởng quyền: mua từ ngày này sẽ không được nhận quyền, giá tham chiếu được điều chỉnh tương ứng.', lon: false, san: x.san, loai: x.loai, gt: x.gt }));

  const briefEvents = () => (S.brief && S.brief.su_kien || []).map((e) => ({ id: 'bt' + e.ten, d: dt(e.thoi_gian), nguon: 'bt', co: '📰', ten: e.ten, vi_sao: e.vi_sao, lon: !!e.canh_bao })).filter((e) => e.d);

  // danh sách hợp nhất, sự kiện bản tin trùng giờ với lịch thế giới thì gộp lời giải thích của bản tin vào
  function events() {
    const w = worldEvents(); const b = [];
    briefEvents().forEach((e) => {
      const m = w.find((x) => x.rank >= 5 && Math.abs(x.d - e.d) <= 3 * 3600e3);
      if (m) { m.vi_sao = e.vi_sao || m.vi_sao; m.lon = m.lon || e.lon; m.bt = true; } else b.push(e);
    });
    return [...w, ...vnEvents(), ...corpEvents(20e9), ...b].sort((a, b2) => a.d - b2.d);
  }
  BT.events = events;

  // ---------- trang Sự kiện ----------
  let evF = 'all';
  const NGUON = [['all', 'Tất cả'], ['tg', '🌐 Thế giới'], ['vn', '🏠 Việt Nam'], ['dn', '🏢 Doanh nghiệp'], ['bt', '📰 Bản tin']];
  const dayLabel = (d) => { const x = Math.floor((+d + 7 * 3600e3) / DAY) - today(); const p = vnParts(d); return (x === 0 ? 'Hôm nay, ' : x === 1 ? 'Ngày mai, ' : x === -1 ? 'Hôm qua, ' : '') + THU[p.weekday] + ' ' + p.day + '/' + p.month; };
  function evItem(e, compact) {
    const past = +e.d < Date.now() - 30 * 60000;
    const it = mk('div', 'ev-item' + (e.lon ? ' hot' : '') + (past ? ' qua' : ''));
    const dbox = mk('div', 'ev-date'); dbox.append(mk('b', '', fmtHM(e.d)), mk('small', '', compact ? THU_NGAN[vnParts(e.d).weekday] + ' · ' + fmtDM(e.d) : { tg: 'Thế giới', vn: 'Việt Nam', dn: 'Doanh nghiệp', bt: 'Bản tin' }[e.nguon]));
    const body = mk('div'); const nm = mk('div', 'ev-name'); nm.append(e.qg ? mk('span', 'qg', (QG[e.qg] || [, e.qg])[1]) : mk('span', 'ev-co', e.co), document.createTextNode(e.ten)); if (e.lon) nm.appendChild(mk('span', 'tag hot', 'Quan trọng')); body.append(nm);
    if (e.vi_sao && !compact) body.append(mk('div', 'ev-why', e.vi_sao));
    if (e.so && e.so.length && !compact) {
      const t = mk('div', 'ev-nums');
      e.so.forEach(([n, f, p]) => { const r = mk('div'); r.append(mk('span', '', n), mk('span', 'muted', 'Dự báo ' + (f || '—')), mk('span', 'muted', 'Kỳ trước ' + (p || '—'))); t.appendChild(r); });
      body.appendChild(t);
    }
    if (!past) { const cd = mk('div', 'ev-cd', until(e.d)); cd.dataset.t = +e.d; body.appendChild(cd); }
    it.append(dbox, body);
    if (!past) { const b = mk('button', 'ev-add', '📅'); b.type = 'button'; b.title = 'Thêm vào lịch'; b.setAttribute('aria-label', 'Thêm "' + e.ten + '" vào lịch'); b.onclick = () => ics([e]); it.appendChild(b); } else it.appendChild(mk('span'));
    return it;
  }
  const visible = () => {
    const big = $('ev-big').checked; const from = (today() * DAY) - 7 * 3600e3;
    return events().filter((e) => +e.d >= from && (evF === 'all' || e.nguon === evF) && (!big || e.lon));
  };
  function renderEvents() {
    const all = events().filter((e) => +e.d >= today() * DAY - 7 * 3600e3);
    chips($('ev-filter'), NGUON.map(([v, l]) => [v, l + (v === 'all' ? '' : ' (' + all.filter((e) => e.nguon === v).length + ')')]), evF, (v) => { evF = v; renderEvents(); });
    const list = visible();
    if (!list.length) empty($('events'), S.lich || S.brief ? 'Không có sự kiện nào theo bộ lọc này.' : 'Đang tải lịch…');
    else {
      const groups = d3.groups(list, (e) => dayLabel(e.d));
      $('events').replaceChildren(...groups.map(([label, evs]) => { const g = mk('div', 'ev-day'); g.append(mk('h3', 'ev-dayh', label), ...evs.map((e) => evItem(e))); return g; }));
    }
    renderCorp(); renderUpcoming();
  }

  let cF = 'big';
  function renderCorp() {
    const L = corpEvents(cF === 'big' ? 20e9 : 0).filter((e) => +e.d >= today() * DAY - 7 * 3600e3);
    chips($('corp-filter'), [['big', 'Mã thanh khoản cao (trên 20 tỷ/phiên)'], ['all', 'Tất cả mã']], cF, (v) => { cF = v; renderCorp(); });
    if (!L.length) return empty($('corp'), S.lich ? 'Không có sự kiện doanh nghiệp nào sắp tới.' : 'Đang tải…');
    $('corp').replaceChildren(...L.map((e) => {
      const tr = mk('tr'); const ma = mk('td', 'ma click', e.ma); ma.onclick = () => BT.openAsset && BT.openAsset(e.ma);
      tr.append(mk('td', 'nowrap', THU_NGAN[vnParts(e.d).weekday] + ' ' + fmtDM(e.d)), ma, mk('td', 'muted small', SAN[e.san] || ''), mk('td', '', e.ten.replace(e.ma + ': ', '')), mk('td', 'small muted', EVK[e.loai] || ''));
      return tr;
    }));
  }

  // ---------- trang Hôm nay: sắp diễn ra, đếm ngược ----------
  function renderUpcoming() {
    const now = Date.now();
    const next = events().filter((e) => +e.d > now - 15 * 60000 && (e.lon || e.nguon === 'bt' || e.nguon === 'vn' || (e.rank || 0) >= 6)).slice(0, 7);
    if (!next.length) empty($('upcoming'), S.lich || S.brief ? 'Chưa có sự kiện lớn nào sắp tới.' : 'Đang tải lịch…');
    else $('upcoming').replaceChildren(...next.map((e) => evItem(e, true)));
    const big = events().find((e) => e.lon && +e.d > now);
    $('countdown-box').hidden = !big;
    if (big) { $('cd-name').textContent = (big.qg ? '' : big.co + ' ') + big.ten; $('cd-when').textContent = THU[vnParts(big.d).weekday] + ', ' + fmtHM(big.d) + ' ngày ' + fmtD(big.d) + ' (giờ VN)'; $('cd-clock').dataset.t = +big.d; }
    tickClock();
  }
  function tickClock() {
    const el = $('cd-clock'); const t = +el.dataset.t; if (!t) return;
    const s = Math.max(0, Math.round((t - Date.now()) / 1000));
    const parts = [[Math.floor(s / 86400), 'ngày'], [Math.floor(s % 86400 / 3600), 'giờ'], [Math.floor(s % 3600 / 60), 'phút'], [s % 60, 'giây']];
    if (el.children.length !== 4) el.replaceChildren(...parts.map(() => { const d = mk('div'); d.append(mk('b'), mk('small')); return d; }));
    parts.forEach(([v, l], i) => { el.children[i].firstChild.textContent = String(v).padStart(2, '0'); el.children[i].lastChild.textContent = l; });
    if (s === 0) renderEvents();
  }
  setInterval(tickClock, 1000);
  setInterval(() => document.querySelectorAll('.ev-cd[data-t]').forEach((e) => { e.textContent = until(+e.dataset.t); }), 30000);

  function ics(evs) {
    const z = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bantinkinhte//vi', 'CALSCALE:GREGORIAN'];
    evs.filter((e) => e.d && +e.d > Date.now()).forEach((e, i) => lines.push('BEGIN:VEVENT', 'UID:' + (+e.d) + '-' + i + '@bantinkinhte.pages.dev', 'DTSTAMP:' + z(new Date()), 'DTSTART:' + z(e.d), 'DTEND:' + z(new Date(+e.d + 30 * 60000)), 'SUMMARY:' + esc(e.ten), 'DESCRIPTION:' + esc((e.vi_sao || '') + ' – bantinkinhte.pages.dev'), 'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.ten), 'END:VALARM', 'END:VEVENT'));
    lines.push('END:VCALENDAR');
    const a = mk('a'); a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' })); a.download = evs.length > 1 ? 'lich-su-kien.ics' : 'su-kien.ics';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Đã tạo file lịch, mở file để thêm vào ứng dụng Lịch.');
  }
  $('ev-big').addEventListener('change', renderEvents);
  $('ev-all').addEventListener('click', () => { const e = visible().filter((x) => +x.d > Date.now()); if (e.length) ics(e); else toast('Không còn sự kiện sắp tới.'); });

  BT.on('lich', renderEvents);
  BT.on('brief', renderEvents);
  BT.on('live', renderUpcoming);
})();
