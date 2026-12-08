// Bản tin kinh tế – điều hướng, tải dữ liệu, trang Hôm nay và Tin tức.
(() => {
  const { $, mk, empty, css, store, num, dt, fmtNum, fmtVnd, fmtPct, fmtP, fmtTr, vnParts, THU, THU_NGAN, fmtDT, fmtD, fmtDM, fmtHM, ago, until, toast,
    updown, arrow, chips, hl, link, A, SHEET_KEY, S, today, series, trend } = BT;

  // ---------- điều hướng theo #hash ----------
  const VIEWS = ['hom-nay', 'thi-truong', 'chien-luoc', 'tin-tuc', 'hoc'];
  function route() {
    const h = location.hash.slice(1); let v = VIEWS.includes(h) ? h : null; let target = null;
    if (!v && h) { const el = document.getElementById(h); const sec = el && el.closest('.view'); if (sec) { v = sec.dataset.v; target = el; } }
    v = v || 'hom-nay';
    const changed = BT.view !== v; BT.view = v;
    document.querySelectorAll('.view').forEach((s) => { s.hidden = s.dataset.v !== v; });
    document.querySelectorAll('#tabs a').forEach((a) => { const on = a.dataset.v === v; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (target) target.scrollIntoView(); else if (changed) scrollTo(0, 0);
    if (changed) { BT.emit('view'); BT.emit('resize'); }
  }
  addEventListener('hashchange', route);

  // ---------- tải dữ liệu ----------
  const getJson = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
  const getTab = async (tab) => {
    const r = await fetch('/api/sheet?tab=' + tab, { cache: 'no-store' });
    if (!r.ok) throw new Error(await r.text());
    return d3.csvParseRows(await r.text());
  };
  const toRows = (values) => {
    if (!values.length) return [];
    const cols = values[0];
    return values.slice(1).filter((r) => r.some((c) => c !== '')).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? ''])));
  };

  async function loadLive() {
    try {
      const j = await getJson('/api/live');
      S.live = j; S.L = Object.fromEntries((j.items || []).map((x) => [x.k, x]));
      $('live-dot').className = 'live-dot on'; $('live-txt').textContent = 'Trực tiếp ' + fmtHM(new Date(j.t || Date.now()));
      $('live-dot').title = (j.loi && j.loi.length) ? 'Một số nguồn chưa tải được: ' + j.loi.join('; ') : 'Giá cập nhật mỗi phút';
      BT.emit('live');
    } catch (e) {
      console.error(e); $('live-dot').className = 'live-dot off'; $('live-txt').textContent = 'Mất kết nối';
    }
  }
  async function loadHist() {
    try { const j = await getJson('/api/history'); S.hist = j.s || {}; BT.emit('hist'); } catch (e) { console.error(e); }
  }
  async function loadNews() {
    try { const j = await getJson('/api/news'); S.rss = (j.items || []).map((x) => ({ ...x, d: x.t ? new Date(x.t) : null })); BT.emit('rss'); } catch (e) { console.error(e); empty($('feed'), 'Không tải được tin, thử lại sau ít phút.'); empty($('mini-news'), 'Không tải được tin.'); }
  }
  async function loadSheet() {
    const fail = (ids) => (e) => { console.error(e); ids.forEach((id) => empty($(id), 'Không tải được dữ liệu, thử tải lại trang sau ít phút.')); };
    await Promise.allSettled([
      getTab('trang').then((v) => {
        const raw = v[1] && v[1][0];
        if (!raw) { $('lead').textContent = 'Chưa có bản tin chi tiết. Bản tin tiếp theo sẽ cập nhật lúc 6h30 hoặc 20h45.'; return; }
        S.brief = JSON.parse(raw); BT.emit('brief');
      }).catch(fail(['points', 'signals', 'why', 'scenarios', 'events'])),
      getTab('du_bao').then((v) => { S.fc = toRows(v); renderForecasts(); renderChecklist(); }).catch(fail(['track', 'pending'])),
      getTab('ban_tin').then((v) => { S.news = toRows(v); renderMood(); renderArchive(); }).catch(fail(['archive', 'mood-chart'])),
    ]);
  }
  async function loadAll() {
    $('btn-refresh').classList.add('spin');
    await Promise.allSettled([loadLive().then(loadHist), loadNews(), loadSheet()]);
    $('btn-refresh').classList.remove('spin');
  }

  // ---------- dải giá chạy ----------
  const TICK = ['vnindex', 'vn30', 'sjc', 'nhan', 'vcb', 'xau', 'btc', 'eth', 'spx', 'ndx', 'dji', 'nvda', 'wti', 'dxy', 'us10y', 'n225', 'hsi'];
  function renderTicker() {
    const tk = TICK.map((k) => S.L[k]).filter((x) => x && typeof x.price === 'number');
    if (!tk.length) return;
    const item = (a) => { const s = mk('span', 'tk'); s.append(mk('b', '', A[a.k] ? A[a.k].n : a.name), mk('span', '', fmtNum(a.price)), mk('span', updown(a.chg), typeof a.chg === 'number' ? arrow(a.chg) + fmtPct(a.chg) : '')); return s; };
    $('ticker-track').replaceChildren(...tk.map(item), ...tk.map(item));
    $('ticker-track').style.animationDuration = Math.max(40, tk.length * 5) + 's';
  }

  // ---------- Hôm nay: phần đầu ----------
  function hello() {
    const h = +vnParts(new Date()).hour;
    const p = vnParts(new Date());
    $('hello').textContent = (h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối') + ' · ' + THU[p.weekday] + ', ' + p.day + '/' + p.month + '/' + p.year;
  }
  function renderBrief() {
    const v = S.brief; const t = dt(v.thoi_diem);
    $('lead').textContent = v.tieu_de || '—';
    $('lead-session').textContent = 'Bản tin ' + String(v.phien || '').toLowerCase();
    $('lead-time').textContent = t ? (THU[vnParts(t).weekday] || '') + ', ' + fmtHM(t) + ' ngày ' + fmtD(t) : '—';
    $('lead-ago').textContent = t ? '· ' + ago(t) : '';
    document.title = 'Bản tin kinh tế · ' + (v.tieu_de || '');
    $('points').replaceChildren(...(v.ba_diem || []).map((x) => mk('li', '', x)));
    $('sources').replaceChildren(...(v.nguon || []).map((s) => (/^https?:\/\//.test(String(s.u || '')) ? link(s.n, s.u) : mk('span', '', s.n))));
  }

  // ---------- đèn theo nhóm tài sản ----------
  const LIGHT = { xanh: 'Thuận lợi', vang: 'Thận trọng', do: 'Rủi ro cao' };
  const SIG_KEY = { 'Vàng': 'xau', 'Bạc': 'xag', Bitcoin: 'btc', 'VN-Index': 'vnindex', 'Mỹ & Nvidia': 'spx', 'USD/VND': 'usdvnd' };
  const sigOf = (name) => (S.brief && S.brief.tin_hieu || []).find((s) => s.nhom === name);
  // đèn tự tính từ xu hướng khi bản tin không có
  const lightOfTrend = (t, inverse) => !t ? null : t.t === 'ngang' ? 'vang' : (t.t === 'tang') !== !!inverse ? 'xanh' : 'do';
  function row(k, label, extra) {
    const l = S.L[k]; const r = mk('div', 'g-row');
    const name = mk('span', 'g-name', label || (A[k] ? A[k].n : k));
    const price = mk('b', 'g-price', l ? fmtNum(l.price) : '—');
    const chg = mk('span', 'pchip ' + updown(l && l.chg), l && typeof l.chg === 'number' ? arrow(l.chg) + ' ' + fmtPct(l.chg) : (extra || ''));
    r.append(name, price, chg); return r;
  }
  function groupCard(o) {
    const c = mk('article', 'card group ' + (o.den || 'none'));
    const head = mk('div', 'g-head');
    head.append(mk('span', 'g-ico', o.ico), mk('h3', '', o.t), mk('span', 'g-light ' + (o.den || 'none'), o.den ? LIGHT[o.den] : 'Chưa rõ'));
    c.append(head, ...o.rows);
    if (o.spark) { const sp = BT.spark && BT.spark(o.spark.s, o.spark.from); if (sp) { sp.setAttribute('preserveAspectRatio', 'none'); sp.removeAttribute('width'); sp.removeAttribute('height'); const w = mk('div', 'g-spark'); w.appendChild(sp); c.appendChild(w); } }
    if (o.why) c.appendChild(mk('p', 'g-why', o.why));
    if (o.facts && o.facts.length) { const ul = mk('ul', 'g-facts'); o.facts.forEach((f) => ul.appendChild(mk('li', '', f))); c.appendChild(ul); }
    if (o.watch) c.appendChild(mk('div', 'g-watch', '👀 ' + o.watch));
    return c;
  }
  const trendTxt = (k) => { const t = trend(k); return t ? t.txt + ' (20 phiên ' + fmtPct(t.r20, 1) + ')' : null; };
  function renderGroups() {
    if (!S.live && !S.brief) return;
    const from = today() - 30; const cards = [];
    // cổ phiếu VN
    { const s = sigOf('VN-Index'); const v = S.L.vnindex; const f = [];
      if (v && v.breadth) f.push(`${v.breadth.up} mã tăng · ${v.breadth.down} mã giảm`);
      const st = S.live && S.live.stocks;
      if (st && st.length) { const n = d3.sum(st, (x) => (x.nn_mua || 0) - (x.nn_ban || 0)) / 1e9; if (Math.abs(n) >= 0.5) f.push('Khối ngoại ' + (n >= 0 ? 'mua' : 'bán') + ' ròng ' + d3.format(',.0f')(Math.abs(n)) + ' tỷ trong rổ VN30'); }
      if (trendTxt('vnindex')) f.push(trendTxt('vnindex'));
      cards.push({ ico: '🇻🇳', t: 'Cổ phiếu Việt Nam', den: s ? s.den : lightOfTrend(trend('vnindex')), rows: [row('vnindex'), row('vn30')], spark: series('vnindex') && { s: series('vnindex'), from }, why: s ? s.ly_do : null, facts: f, watch: s && s.doi_nhan_dinh !== '—' ? s.doi_nhan_dinh : null }); }
    // tiền gửi & USD
    { const s = sigOf('USD/VND'); const r = BT.rateStats && BT.rateStats(12); const f = [];
      if (r) f.push(`Lãi 12 tháng: cao nhất ${d3.format('.2f')(r.best.v).replace('.', ',')}% (${r.best.ten}), trung vị ${d3.format('.2f')(r.median).replace('.', ',')}%`);
      if (r && r.big4) f.push(`Nhóm Big4 trung bình ${d3.format('.2f')(r.big4).replace('.', ',')}%`);
      if (trendTxt('usdvnd')) f.push('Tỷ giá: ' + trendTxt('usdvnd').toLowerCase());
      const vcb = S.L.vcb;
      cards.push({ ico: '🏦', t: 'Tiền gửi & USD', den: s ? s.den : lightOfTrend(trend('usdvnd'), true), rows: [row('vcb', 'USD Vietcombank (bán)'), row('usdvnd', 'USD/VND liên ngân hàng')], spark: series('usdvnd') && { s: series('usdvnd'), from }, why: s ? s.ly_do : (vcb ? 'Đèn tính theo xu hướng tỷ giá: USD tăng là bất lợi cho người giữ VND.' : null), facts: f, watch: s && s.doi_nhan_dinh !== '—' ? s.doi_nhan_dinh : null }); }
    // vàng
    { const s = sigOf('Vàng'); const p = BT.goldPremium && BT.goldPremium(); const f = [];
      if (p) f.push(`SJC đắt hơn thế giới ${fmtTr(p.diff)}/lượng (${fmtPct(p.pct, 1)})`);
      if (S.L.sjc && S.L.sjc.buy) f.push(`Mua–bán SJC chênh ${fmtTr(S.L.sjc.sell - S.L.sjc.buy)}`);
      if (trendTxt('xau')) f.push('Thế giới: ' + trendTxt('xau').toLowerCase());
      cards.push({ ico: '🥇', t: 'Vàng', den: s ? s.den : lightOfTrend(trend('xau')), rows: [row('sjc', 'SJC bán ra (tr/lượng)'), row('nhan', 'Nhẫn 999.9 (tr/lượng)'), row('xau', 'Thế giới (USD/oz)')], spark: series('xau') && { s: series('xau'), from }, why: s ? s.ly_do : null, facts: f, watch: s && s.doi_nhan_dinh !== '—' ? s.doi_nhan_dinh : null }); }
    // crypto & Mỹ
    { const s1 = sigOf('Bitcoin'), s2 = sigOf('Mỹ & Nvidia'); const f = [];
      const rank = { do: 2, vang: 1, xanh: 0 };
      const dens = [s1 && s1.den, s2 && s2.den].filter(Boolean);
      const den = dens.length ? dens.sort((a, b) => rank[b] - rank[a])[0] : lightOfTrend(trend('btc'));
      if (trendTxt('btc')) f.push('Bitcoin: ' + trendTxt('btc').toLowerCase());
      if (trendTxt('spx')) f.push('S&P 500: ' + trendTxt('spx').toLowerCase());
      cards.push({ ico: '🌐', t: 'Crypto & chứng khoán Mỹ', den, rows: [row('btc', 'Bitcoin (USD)'), row('spx'), row('ndx'), row('nvda')], spark: series('btc') && { s: series('btc'), from }, why: [s1 && 'Bitcoin: ' + s1.ly_do, s2 && 'Mỹ: ' + s2.ly_do].filter(Boolean).join(' ') || null, facts: f, watch: [s1, s2].filter((x) => x && x.doi_nhan_dinh && x.doi_nhan_dinh !== '—').map((x) => x.nhom + ': ' + x.doi_nhan_dinh).join(' · ') || null }); }
    $('groups').replaceChildren(...cards.map(groupCard));
  }

  // ---------- việc cần để ý hôm nay ----------
  const evList = () => (S.brief && S.brief.su_kien || []).map((e) => ({ ...e, d: dt(e.thoi_gian) })).sort((a, b) => (a.d || 0) - (b.d || 0));
  // tách các con số trong chuỗi mốc giá, vd "4.150–4.180 USD" → [4150, 4180]
  const nums = (s) => (String(s || '').match(/\d[\d.,]*/g) || []).map((x) => {
    let t = x.replace(/[.,]$/, '');
    if (/^\d{1,3}([.]\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
    else t = t.replace(',', '.');
    return +t;
  }).filter((n) => isFinite(n) && n > 0);
  function checkItems() {
    const out = []; const now = Date.now();
    evList().filter((e) => e.d && +e.d > now && +e.d - now < 72 * 3600e3).forEach((e) => out.push({ id: 'ev' + e.ten, lv: e.canh_bao ? 'hot' : 'info', ico: '📅', t: e.ten + ' · ' + THU_NGAN[vnParts(e.d).weekday] + ' ' + fmtHM(e.d), s: (e.vi_sao || '') + ' ' + until(e.d) + '.' }));
    Object.values(S.L).filter((l) => typeof l.chg === 'number' && Math.abs(l.chg) >= (l.k === 'btc' || l.k === 'eth' ? 0.05 : 0.025) && A[l.k]).forEach((l) => out.push({ id: 'mv' + l.k, lv: 'hot', ico: l.chg > 0 ? '🚀' : '⚠️', t: A[l.k].n + ' ' + (l.chg > 0 ? 'tăng mạnh ' : 'giảm mạnh ') + fmtPct(l.chg), s: 'Biến động lớn trong phiên. Đừng vội mua đuổi hay bán tháo, xem nguyên nhân ở mục Tin tức.' }));
    (S.brief && S.brief.tin_hieu || []).forEach((s) => {
      const k = SIG_KEY[s.nhom]; const p = k && BT.lastPrice(k); if (!p) return;
      const sup = nums(s.ho_tro), res = nums(s.khang_cu);
      const near = (arr) => arr.filter((x) => x > p * 0.5 && x < p * 2).map((x) => [x, Math.abs(p / x - 1)]).sort((a, b) => a[1] - b[1])[0];
      const ns = near(sup), nr = near(res);
      if (ns && ns[1] <= 0.03) out.push({ id: 'sp' + k, lv: p < ns[0] ? 'hot' : 'info', ico: '🛟', t: `${s.nhom} ${p < ns[0] ? 'đã xuống dưới' : 'gần'} vùng hỗ trợ ${fmtNum(ns[0])}`, s: `Giá hiện ${fmtNum(p)}. ${p < ns[0] ? 'Thủng hỗ trợ là tín hiệu yếu theo bản tin.' : 'Nếu giữ được vùng này, đà giảm có thể chậm lại.'}` });
      if (nr && nr[1] <= 0.03) out.push({ id: 'rs' + k, lv: 'info', ico: '🧱', t: `${s.nhom} ${p > nr[0] ? 'đã vượt' : 'sát'} kháng cự ${fmtNum(nr[0])}`, s: `Giá hiện ${fmtNum(p)}. ${p > nr[0] ? 'Vượt kháng cự là tín hiệu mạnh nếu giữ được vài phiên.' : 'Vùng giá dễ gặp lực bán.'}` });
    });
    const gp = BT.goldPremium && BT.goldPremium();
    if (gp && gp.pct > 0.08) out.push({ id: 'gp', lv: 'info', ico: '🥇', t: `Vàng SJC đắt hơn thế giới ${fmtPct(gp.pct, 1)}`, s: `Mua 1 lượng là trả thêm khoảng ${fmtTr(gp.diff)} so với giá quốc tế. Chênh này có thể co lại khi tăng nguồn cung.` });
    const r = BT.rateStats && BT.rateStats(12);
    if (r) out.push({ id: 'rt', lv: 'ok', ico: '🏦', t: `Lãi tiết kiệm 12 tháng cao nhất ${d3.format('.2f')(r.best.v).replace('.', ',')}% tại ${r.best.ten}`, s: `Trung vị thị trường ${d3.format('.2f')(r.median).replace('.', ',')}%. Tiền nhàn rỗi để không là đang mất lãi.` });
    const base = S.brief && (S.brief.kich_ban || []).find((k) => k.ten === 'Cơ sở');
    if (base && base.dau_hieu) out.push({ id: 'kb', lv: 'info', ico: '🔭', t: 'Dấu hiệu kịch bản cơ sở', s: base.dau_hieu });
    const due = S.fc.map((x) => ({ t: x['Dự báo'], h: dt(x['Hạn kiểm tra']), kq: x['Kết quả'] })).filter((x) => (!x.kq || x.kq === 'Chưa đến hạn') && x.h && +x.h - now < 48 * 3600e3 && +x.h > now - 864e5);
    due.slice(0, 2).forEach((x, i) => out.push({ id: 'fc' + i + x.t, lv: 'info', ico: '🎯', t: 'Dự báo sắp đến hạn chấm (' + fmtDM(x.h) + ')', s: x.t }));
    const ord = { hot: 0, info: 1, ok: 2 };
    return out.sort((a, b) => ord[a.lv] - ord[b.lv]).slice(0, 9);
  }
  function renderChecklist() {
    const items = checkItems(); const key = 'check.' + today(); const done = store.get(key, []);
    if (!items.length) return empty($('checklist'), 'Đang chờ dữ liệu…');
    $('checklist').replaceChildren(...items.map((it) => {
      const on = done.includes(it.id);
      const l = mk('label', 'ck ' + it.lv + (on ? ' done' : ''));
      const cb = mk('input'); cb.type = 'checkbox'; cb.checked = on;
      cb.onchange = () => { const d = store.get(key, []); const i = d.indexOf(it.id); if (cb.checked && i < 0) d.push(it.id); if (!cb.checked && i >= 0) d.splice(i, 1); store.set(key, d); l.classList.toggle('done', cb.checked); };
      const body = mk('div', 'ck-body'); body.append(mk('b', '', it.ico + ' ' + it.t), mk('span', '', it.s));
      l.append(cb, body); return l;
    }));
  }

  // ---------- tin tức RSS ----------
  const NG = [['all', 'Tất cả'], ['vn', 'Chứng khoán VN'], ['vang', 'Vàng'], ['tien', 'Lãi suất, tỷ giá'], ['my', 'Mỹ & thế giới'], ['crypto', 'Crypto']];
  let rF = 'all', rN = 24;
  function newsItem(n, q, small) {
    const a = mk('article', 'nw' + (small ? ' small' : ''));
    if (n.img && !small) { const im = mk('img'); im.src = n.img; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.remove(); a.appendChild(im); }
    const b = mk('div', 'nw-body'); const h = link('', n.link, 'nw-t'); hl(h, n.title, q); b.appendChild(h);
    if (n.desc && !small) { const p = mk('p'); hl(p, n.desc, q); b.appendChild(p); }
    const m = mk('div', 'nw-meta'); m.append(mk('span', 'src-tag', n.src), mk('span', '', n.d ? ago(n.d) : ''));
    (n.g || []).forEach((g) => { const x = NG.find((y) => y[0] === g); if (x) m.appendChild(mk('span', 'tag', x[1])); });
    b.appendChild(m); a.appendChild(b); return a;
  }
  function renderFeed() {
    const q = $('rss-q').value.trim().toLowerCase();
    chips($('rss-filter'), NG.map(([v, l]) => [v, l + (v === 'all' ? '' : ' (' + S.rss.filter((n) => (n.g || []).includes(v)).length + ')')]), rF, (v) => { rF = v; rN = 24; renderFeed(); });
    const list = S.rss.filter((n) => (rF === 'all' || (n.g || []).includes(rF)) && (!q || (n.title + ' ' + (n.desc || '')).toLowerCase().includes(q)));
    if (!list.length) { empty($('feed'), q ? 'Không có tin nào có "' + q + '".' : 'Chưa có tin.'); $('rss-more').hidden = true; }
    else { $('feed').replaceChildren(...list.slice(0, rN).map((n) => newsItem(n, q))); $('rss-more').hidden = list.length <= rN; }
    const srcs = [...new Set(S.rss.map((n) => n.src))];
    $('rss-sub').textContent = S.rss.length + ' tin mới từ ' + srcs.join(', ') + '. Bấm tiêu đề để đọc bài gốc.';
    $('mini-news').replaceChildren(...S.rss.slice(0, 7).map((n) => newsItem(n, '', true)));
  }
  $('rss-q').addEventListener('input', () => { rN = 24; renderFeed(); });
  $('rss-more').addEventListener('click', () => { rN += 24; renderFeed(); });

  // ---------- nhận định chi tiết ----------
  let sigF = 'all';
  function renderSignals() {
    const list = (S.brief.tin_hieu || []).filter((s) => sigF === 'all' || (LIGHT[s.den] ? s.den : 'vang') === sigF);
    if (!list.length) return empty($('signals'), 'Không có tài sản nào ở mức này.');
    $('signals').replaceChildren(...list.map((s) => {
      const den = LIGHT[s.den] ? s.den : 'vang'; const k = SIG_KEY[s.nhom]; const l = k && S.L[k];
      const c = mk('article', 'card sig ' + den);
      const top = mk('div', 'sig-top'); top.append(mk('span', 'dot ' + den), mk('span', 'sig-name', s.nhom), mk('span', 'g-light ' + den, LIGHT[den]));
      c.append(top, mk('div', 'sig-price', l ? fmtNum(l.price) : s.gia));
      c.appendChild(mk('div', 'sig-chg ' + (l ? updown(l.chg) : ''), l ? 'Trực tiếp ' + arrow(l.chg) + ' ' + fmtPct(l.chg) + ' · lúc bản tin: ' + s.gia : (s.thay_doi || '') + (s.luc ? ' · lúc ' + s.luc : '')));
      c.appendChild(mk('p', 'sig-why', s.ly_do));
      const rows = [['Hỗ trợ', s.ho_tro], ['Kháng cự', s.khang_cu], ['Đổi nhận định khi', s.doi_nhan_dinh]].filter(([, x]) => x && x !== '—');
      if (rows.length) { const dl = mk('dl', 'kv'); rows.forEach(([kk, x]) => dl.append(mk('dt', '', kk), mk('dd', '', x))); c.appendChild(dl); }
      return c;
    }));
  }
  let whyF = 'all';
  const CH = { tang: '↑ Có lợi cho giá', giam: '↓ Bất lợi cho giá', trung_tinh: '↔ Trung tính' };
  function renderWhy() {
    const list = (S.brief.vi_sao || []).filter((w) => whyF === 'all' || (CH[w.chieu] ? w.chieu : 'trung_tinh') === whyF);
    if (!list.length) return empty($('why'), 'Không có tin nào theo chiều này.');
    $('why').replaceChildren(...list.map((w) => {
      const ch = CH[w.chieu] ? w.chieu : 'trung_tinh';
      const it = mk('div', 'card why-item ' + ch);
      const tags = mk('div', 'why-tags'); tags.appendChild(mk('span', 'tag ' + ch, CH[ch]));
      String(w.tai_san || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => tags.appendChild(mk('span', 'tag', x)));
      it.append(mk('div', 'why-tin', w.tin), mk('div', 'why-body', w.anh_huong), tags);
      if (w.link) it.appendChild(link('Đọc bài gốc →', w.link, 'more-link'));
      return it;
    }));
  }
  function renderScenarios() {
    const ks = S.brief.kich_ban || [];
    const col = { 'Cơ sở': '--warn', 'Tiêu cực': '--bad', 'Tích cực': '--ok' };
    const c = (k) => 'var(' + (col[k.ten] || '--c1') + ')';
    $('sc-stack').replaceChildren(...ks.filter((k) => typeof k.xac_suat === 'number' && k.xac_suat > 0).map((k) => {
      const d = mk('div', '', k.ten + ' ' + fmtP(k.xac_suat)); d.style.flex = String(k.xac_suat); d.style.background = c(k); d.title = k.ten + ': ' + fmtP(k.xac_suat); return d;
    }));
    if (!ks.length) return empty($('scenarios'));
    $('scenarios').replaceChildren(...ks.map((k) => {
      const card = mk('div', 'card sc-card'); card.style.borderTopColor = c(k);
      const h = mk('div', 'sc-head'); const p = mk('span', 'sc-p', fmtP(k.xac_suat)); p.style.color = c(k);
      h.append(mk('span', '', 'Kịch bản ' + String(k.ten || '').toLowerCase()), p);
      card.append(h, mk('p', '', k.mo_ta), mk('div', 'sc-sig', 'Dấu hiệu theo dõi: ' + (k.dau_hieu || '—')));
      return card;
    }));
  }
  const filterGroup = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; $(id).querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); fn(b.dataset.v); });
  filterGroup('sig-filter', (v) => { sigF = v; if (S.brief) renderSignals(); });
  filterGroup('why-filter', (v) => { whyF = v; if (S.brief) renderWhy(); });

  // ---------- lịch sự kiện ----------
  function renderEvents() {
    const big = $('ev-big').checked;
    const list = evList().filter((e) => !big || e.canh_bao);
    if (!list.length) empty($('events'), 'Chưa có sự kiện.');
    else $('events').replaceChildren(...list.map((e) => {
      const past = e.d && +e.d < Date.now();
      const it = mk('div', 'ev-item' + (e.canh_bao ? ' hot' : '') + (past ? ' qua' : ''));
      const dbox = mk('div', 'ev-date'); dbox.append(mk('b', '', e.d ? fmtHM(e.d) : '—'), mk('small', '', e.d ? (THU_NGAN[vnParts(e.d).weekday] || '') + ' · ' + fmtDM(e.d) : ''));
      const body = mk('div'); body.append(mk('div', 'ev-name', e.ten));
      if (e.vi_sao) body.append(mk('div', 'ev-why', e.vi_sao));
      if (e.d) { const cd = mk('div', 'ev-cd', until(e.d)); cd.dataset.t = +e.d; body.appendChild(cd); }
      it.append(dbox, body);
      if (e.d && !past) { const b = mk('button', 'ev-add', '📅'); b.type = 'button'; b.title = 'Thêm vào lịch'; b.setAttribute('aria-label', 'Thêm "' + e.ten + '" vào lịch'); b.onclick = () => ics([e]); it.appendChild(b); } else it.appendChild(mk('span'));
      return it;
    }));
    const next = evList().find((e) => e.d && +e.d > Date.now() && e.canh_bao) || evList().find((e) => e.d && +e.d > Date.now());
    $('countdown-box').hidden = !next;
    if (next) { $('cd-name').textContent = next.ten; $('cd-when').textContent = (THU[vnParts(next.d).weekday] || '') + ', ' + fmtHM(next.d) + ' ngày ' + fmtD(next.d) + ' (giờ VN)'; $('cd-clock').dataset.t = +next.d; }
    tickClock();
  }
  function tickClock() {
    const el = $('cd-clock'); const t = +el.dataset.t; if (!t) return;
    const s = Math.max(0, Math.round((t - Date.now()) / 1000));
    const parts = [[Math.floor(s / 86400), 'ngày'], [Math.floor(s % 86400 / 3600), 'giờ'], [Math.floor(s % 3600 / 60), 'phút'], [s % 60, 'giây']];
    if (el.children.length !== 4) el.replaceChildren(...parts.map(() => { const d = mk('div'); d.append(mk('b'), mk('small')); return d; }));
    parts.forEach(([v, l], i) => { el.children[i].firstChild.textContent = String(v).padStart(2, '0'); el.children[i].lastChild.textContent = l; });
    if (s === 0 && S.brief) renderEvents();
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
  $('ev-big').addEventListener('change', () => S.brief && renderEvents());
  $('ev-all').addEventListener('click', () => { const e = evList().filter((x) => x.d && +x.d > Date.now() && (!$('ev-big').checked || x.canh_bao)); if (e.length) ics(e); else toast('Không còn sự kiện sắp tới.'); });

  // ---------- sổ dự báo ----------
  let fcF = 'all', fcN = 10;
  function renderForecasts() {
    const f = S.fc.map((r) => ({ chu_de: r['Chủ đề'], du_bao: r['Dự báo'], p: num(r['Xác suất']), han: dt(r['Hạn kiểm tra']), kq: r['Kết quả'], cham: dt(r['Ngày chấm']), gc: r['Ghi chú khi chấm'] }));
    const graded = f.filter((r) => (r.kq === 'Đúng' || r.kq === 'Sai') && typeof r.p === 'number');
    const right = graded.filter((r) => r.kq === 'Đúng').length;
    const pending = f.filter((r) => r.kq === 'Chưa đến hạn' || !r.kq);
    const brier = graded.length ? d3.mean(graded, (r) => (r.p - (r.kq === 'Đúng' ? 1 : 0)) ** 2) : null;
    $('k-rate').textContent = graded.length ? fmtP(right / graded.length) : '—';
    $('k-rate-note').textContent = `${right} đúng / ${graded.length} đã chấm`;
    $('k-brier').textContent = brier === null ? '—' : d3.format('.3f')(brier);
    const bk = brier === null ? null : brier < 0.24 ? 'tot' : brier <= 0.26 ? 'ngang' : 'kem';
    $('k-brier').className = 'big ' + ({ tot: 'up', kem: 'down' }[bk] || '');
    $('k-brier-note').textContent = { tot: 'Tốt hơn đoán mò (0,25)', ngang: 'Xấp xỉ đoán mò (0,25)', kem: 'Kém hơn đoán mò (0,25)' }[bk] || 'Càng thấp càng tốt';
    $('k-wait').textContent = pending.length;
    const nx = pending.filter((r) => r.han).sort((a, b) => a.han - b.han)[0];
    $('k-wait-note').textContent = nx ? 'Gần nhất: ' + fmtD(nx.han) : 'Chấm khi đến hạn';
    if (!pending.length) empty($('pending'), 'Không có dự báo nào đang chờ.');
    else $('pending').replaceChildren(...pending.slice().sort((a, b) => (a.han || 0) - (b.han || 0)).map((r) => {
      const it = mk('div', 'card pend-item'); const top = mk('div', 'pend-top');
      const days = r.han ? Math.ceil((r.han - Date.now()) / 864e5) : null;
      top.append(mk('span', 'tag', r.chu_de || '—'), mk('span', '', 'Hạn ' + fmtD(r.han) + (days !== null ? (days > 0 ? ' · còn ' + days + ' ngày' : ' · đến hạn') : '')));
      const bar = mk('div', 'pbar'); const s = mk('span'); s.style.width = ((r.p || 0) * 100) + '%'; bar.appendChild(s);
      it.append(top, mk('div', 'pend-txt', r.du_bao), bar, mk('div', 'pend-p', 'Xác suất bản tin đưa ra: ' + fmtP(r.p)));
      return it;
    }));
    const by = d3.rollups(graded, (a) => [a.filter((r) => r.kq === 'Đúng').length, a.length], (r) => r.chu_de || 'Khác').sort((a, b) => b[1][1] - a[1][1]);
    if (!by.length) empty($('by-asset')); else $('by-asset').replaceChildren(...by.map(([n, [ok, all]]) => {
      const r = mk('div', 'ba-row'); const bar = mk('div', 'ba-bar'); const s = mk('span'); s.style.width = (ok / all * 100) + '%'; bar.appendChild(s);
      r.append(mk('span', '', n), bar, mk('span', 'num', ok + '/' + all)); r.title = n + ': đúng ' + fmtP(ok / all); return r;
    }));
    const gs = graded.filter((r) => r.cham).sort((a, b) => a.cham - b.cham);
    $('streak').replaceChildren(...gs.map((r) => { const i = mk('i', r.kq === 'Đúng' ? 'ok' : ''); i.title = fmtD(r.cham) + ' · ' + r.chu_de + ' · ' + r.kq; return i; }));
    const done = f.filter((r) => r.kq && r.kq !== 'Chưa đến hạn').reverse();
    const topics = [...new Set(done.map((r) => r.chu_de).filter(Boolean))];
    chips($('fc-filter'), [['all', 'Tất cả'], ...topics.map((t) => [t, t])], fcF, (v) => { fcF = v; fcN = 10; renderForecasts(); });
    const fl = done.filter((r) => fcF === 'all' || r.chu_de === fcF);
    $('graded').replaceChildren(...fl.slice(0, fcN).map((r) => {
      const tr = mk('tr'); const td = mk('td'); td.appendChild(document.createTextNode(r.du_bao)); if (r.gc) td.appendChild(mk('div', 'note', r.gc));
      const kq = mk('td'); kq.appendChild(mk('span', 'res ' + (r.kq === 'Đúng' ? 'up' : r.kq === 'Sai' ? 'down' : ''), r.kq));
      tr.append(mk('td', '', fmtD(r.cham)), td, mk('td', 'num', fmtP(r.p)), kq); return tr;
    }));
    $('fc-more').hidden = fl.length <= fcN;
    const el = $('track');
    if (!gs.length) return empty(el);
    const pts = []; let n = 0, ok = 0, b = 0;
    gs.forEach((r) => { const yv = r.kq === 'Đúng' ? 1 : 0; n++; ok += yv; b += (r.p - yv) ** 2; const key = fmtD(r.cham); const p = { key, x: r.cham, a: ok / n, b: b / n, n }; if (pts.length && pts.at(-1).key === key) pts[pts.length - 1] = p; else pts.push(p); });
    if (!el.clientWidth) return;
    el.replaceChildren();
    const w = el.clientWidth, h = 230, m = { t: 12, r: 16, b: 28, l: 44 };
    const x = d3.scaleTime().domain(pts.length > 1 ? d3.extent(pts, (p) => p.x) : [new Date(+pts[0].x - 864e5), new Date(+pts[0].x + 864e5)]).range([m.l, w - m.r]);
    const y = d3.scaleLinear().domain([0, 1]).range([h - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Tỷ lệ đúng và điểm Brier tích lũy');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0.25)).attr('y2', y(0.25)).attr('stroke', css('--axis')).attr('stroke-dasharray', '4 3');
    svg.append('text').attr('x', w - m.r).attr('y', y(0.25) - 4).attr('text-anchor', 'end').text('0,25 = đoán mò');
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(w / 110))).tickFormat(d3.timeFormat('%d/%m')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('.0%')).tickSize(0)).call((g) => g.select('.domain').remove());
    [['a', '--c1'], ['b', '--c2']].forEach(([k, c]) => {
      svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css(c)).attr('stroke-width', 2).attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p[k])));
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p[k])).attr('r', 3).attr('fill', css(c));
    });
  }
  $('fc-more').addEventListener('click', () => { fcN += 15; renderForecasts(); });

  // ---------- tâm lý + lưu trữ ----------
  const MOODS = [['all', 'Tất cả'], ['pos', 'Tích cực'], ['neu', 'Trung tính'], ['neg', 'Tiêu cực']];
  const moodK = (s) => (s > 0 ? 'pos' : s < 0 ? 'neg' : 'neu');
  let aF = 'all';
  const newsList = () => S.news.map((r, i) => ({ i, d: dt(r['Thời điểm']), phien: r['Phiên'], tl: r['Tâm lý thị trường'], s: num(r['Điểm tâm lý (-2 đến 2)']), pts: String(r['Điểm chính'] || '').split(' | ').filter(Boolean), sk: r['Sự kiện sắp tới'] }));
  function renderMood() {
    const L = newsList(); const last = L.at(-1);
    gauge(last && typeof last.s === 'number' ? last.s : null);
    $('mood-text').textContent = last ? (last.tl || '—') : '—';
    if (last && typeof last.s === 'number') $('mood-text').style.color = css(last.s > 0 ? '--up' : last.s < 0 ? '--down' : '--warn');
    const el = $('mood-chart'); const data = L.filter((r) => typeof r.s === 'number' && r.d);
    if (!data.length) return empty(el);
    if (!el.clientWidth) return;
    el.replaceChildren();
    const w = el.clientWidth, h = 200, m = { t: 10, r: 8, b: 26, l: 30 };
    const x = d3.scaleBand().domain(data.map((r) => r.i)).range([m.l, w - m.r]).padding(0.25);
    const y = d3.scaleLinear().domain([-2, 2]).range([h - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Điểm tâm lý các bản tin');
    svg.append('g').selectAll('line').data([-2, -1, 0, 1, 2]).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', (v) => css(v === 0 ? '--axis' : '--grid'));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('+d')).tickSize(0)).call((g) => g.select('.domain').remove());
    const every = Math.ceil(data.length / Math.max(2, Math.floor(w / 60)));
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(data.filter((r, i) => i % every === 0).map((r) => r.i)).tickFormat((i) => fmtDM(L[i].d)).tickSize(0)).call((g) => g.select('.domain').remove());
    const tip = mk('div', 'tip'); tip.hidden = true; el.appendChild(tip);
    svg.append('g').selectAll('rect').data(data).join('rect')
      .attr('x', (r) => x(r.i)).attr('width', x.bandwidth()).attr('rx', 3)
      .attr('y', (r) => (r.s === 0 ? y(0) - 2 : y(Math.max(0, r.s)))).attr('height', (r) => (r.s === 0 ? 4 : Math.abs(y(r.s) - y(0))))
      .attr('fill', (r) => css(r.s > 0 ? '--up' : r.s < 0 ? '--down' : '--warn')).style('cursor', 'pointer')
      .on('pointerenter', (ev, r) => { tip.replaceChildren(mk('b', '', fmtDT(r.d) + ' · ' + (r.phien || '')), mk('div', '', (r.tl || '') + ' (' + d3.format('+d')(r.s) + ')')); tip.hidden = false; tip.style.left = Math.min(Math.max(0, x(r.i) - 60), w - tip.offsetWidth) + 'px'; tip.style.top = '0px'; })
      .on('pointerleave', () => { tip.hidden = true; })
      .on('click', (ev, r) => { aF = 'all'; $('arch-q').value = ''; renderArchive(); const t = $('bt-' + r.i); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } });
  }
  function gauge(s) {
    const el = $('gauge'); el.replaceChildren();
    const w = 220, h = 120, r = 92, cx = w / 2, cy = 108;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Điểm tâm lý ' + (s === null ? 'chưa có' : s));
    const ang = (v) => -Math.PI / 2 + (v + 2) / 4 * Math.PI;
    const cols = ['--down', '--down', '--warn', '--up', '--up'];
    [-2, -1.2, -0.4, 0.4, 1.2].forEach((a, i) => svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('fill', css(cols[i])).attr('opacity', i === 0 || i === 4 ? 1 : 0.5)
      .attr('d', d3.arc().innerRadius(r - 16).outerRadius(r).cornerRadius(3).startAngle(ang(a) + 0.02).endAngle(ang(a + 0.8) - 0.02)()));
    [['−2', -2], ['0', 0], ['+2', 2]].forEach(([t, v]) => { const a = ang(v); svg.append('text').attr('x', cx + Math.sin(a) * (r - 30)).attr('y', cy - Math.cos(a) * (r - 30) + 4).attr('text-anchor', 'middle').text(t); });
    if (s === null) return;
    const a = ang(Math.max(-2, Math.min(2, s)));
    svg.append('line').attr('x1', cx).attr('y1', cy).attr('x2', cx + Math.sin(a) * (r - 24)).attr('y2', cy - Math.cos(a) * (r - 24)).attr('stroke', css('--fg')).attr('stroke-width', 3).attr('stroke-linecap', 'round');
    svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 6).attr('fill', css('--fg'));
  }
  function renderArchive() {
    const q = $('arch-q').value.trim().toLowerCase();
    chips($('arch-filter'), MOODS, aF, (v) => { aF = v; renderArchive(); });
    const L = newsList().reverse().filter((r) => (aF === 'all' || (typeof r.s === 'number' && moodK(r.s) === aF)) && (!q || (r.pts.join(' ') + ' ' + (r.sk || '')).toLowerCase().includes(q)));
    const el = $('archive');
    if (!L.length) return empty(el, q ? 'Không tìm thấy bản tin nào có "' + q + '".' : 'Chưa có bản tin.');
    el.replaceChildren(...L.slice(0, 40).map((r) => {
      const it = mk('article', 'card news-item' + (typeof r.s === 'number' ? ' m-' + moodK(r.s) : '')); it.id = 'bt-' + r.i;
      const t = mk('div', 'news-time'); t.append(mk('span', '', fmtDT(r.d))); if (r.phien) t.append(mk('span', 'tag', r.phien)); if (r.tl) t.append(mk('span', 'tag ' + (r.s > 0 ? 'tang' : r.s < 0 ? 'giam' : ''), r.tl));
      const ul = mk('ul', 'news-text'); r.pts.forEach((p) => { const li = mk('li'); hl(li, p, q); ul.appendChild(li); });
      it.append(t, ul);
      if (r.sk) { const s = mk('div', 'news-time'); hl(s, 'Sắp tới: ' + r.sk, q); it.appendChild(s); }
      return it;
    }));
  }
  $('arch-q').addEventListener('input', renderArchive);

  // ---------- gắn sự kiện ----------
  BT.on('live', () => { renderTicker(); renderGroups(); renderChecklist(); if (S.brief) renderSignals(); });
  BT.on('hist', () => { renderGroups(); });
  BT.on('rss', renderFeed);
  BT.on('brief', () => { renderBrief(); renderGroups(); renderChecklist(); renderSignals(); renderWhy(); renderScenarios(); renderEvents(); });
  BT.on('resize', () => { if (S.fc.length) renderForecasts(); if (S.news.length) renderMood(); });
  BT.on('theme', () => { renderGroups(); if (S.news.length) renderMood(); if (S.fc.length) renderForecasts(); });

  // giá trực tiếp mỗi phút khi đang xem; tin mỗi 10 phút; kiểm tra bản tin mới mỗi 5 phút
  setInterval(() => { if (!document.hidden) loadLive(); }, 60000);
  setInterval(() => { if (!document.hidden) loadNews(); }, 10 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.live && Date.now() - (S.live.t || 0) > 90000) loadLive(); });
  setInterval(async () => {
    try {
      const v = await getTab('trang'); const raw = v[1] && v[1][0]; if (!raw) return;
      const nb = JSON.parse(raw);
      if (S.brief && nb.thoi_diem !== S.brief.thoi_diem) toast('Đã có bản tin mới.', 'Xem ngay', () => { loadSheet(); scrollTo(0, 0); });
    } catch (e) { /* bỏ qua */ }
    if (S.brief) $('lead-ago').textContent = '· ' + ago(dt(S.brief.thoi_diem));
    hello();
  }, 5 * 60000);

  $('btn-refresh').addEventListener('click', () => loadAll().then(() => toast('Đã tải dữ liệu mới nhất.')));
  $('btn-theme').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || 'dark';
    document.documentElement.dataset.theme = cur === 'dark' ? 'light' : 'dark';
    store.set('theme', document.documentElement.dataset.theme);
    try { localStorage.setItem('bt.theme', document.documentElement.dataset.theme); } catch (e) { /* bỏ qua */ }
    BT.emit('theme');
  });
  $('btn-share').addEventListener('click', async () => {
    const text = S.brief ? S.brief.tieu_de : 'Bản tin kinh tế';
    const data = { title: 'Bản tin kinh tế', text, url: location.origin + location.pathname + location.hash };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(text + '\n' + data.url); toast('Đã sao chép tiêu đề và đường dẫn.'); }
    } catch (e) { if (e.name !== 'AbortError') toast('Không chia sẻ được, hãy sao chép đường dẫn trên thanh địa chỉ.'); }
  });
  addEventListener('scroll', () => { $('to-top').hidden = document.documentElement.scrollTop < 900; }, { passive: true });
  $('to-top').addEventListener('click', () => scrollTo({ top: 0 }));
  let lastW = innerWidth;
  addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) < 40) return; lastW = innerWidth; BT.emit('resize'); });

  hello(); route(); loadAll();
})();
