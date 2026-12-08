// Bản tin kinh tế – trang tĩnh đọc dữ liệu từ Google Sheet "Sổ dự báo kinh tế" qua /api/sheet
(() => {
  d3.formatDefaultLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ' ₫'] });
  const $ = (id) => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const empty = (el, msg) => el.replaceChildren(mk('div', 'empty', msg || 'Chưa có dữ liệu.'));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  const num = (s) => {
    if (s === undefined || s === null || s === '') return null;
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
  const fmtNum = (v) => typeof v !== 'number' ? '—' : (Math.abs(v) >= 1000 ? d3.format(',.2f')(v) : d3.format(',.4~f')(v));
  const fmtVnd = (v) => typeof v === 'number' ? d3.format(',.0f')(v) : '—';
  const fmtPct = (v) => typeof v === 'number' ? d3.format('+.2%')(v) : '—';
  const vnParts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const fmtDT = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.hour}:${p.minute} ${p.day}/${p.month}`; };
  const fmtD = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.day}/${p.month}/${p.year}`; };

  const getTab = async (tab) => {
    const r = await fetch('/api/sheet?tab=' + tab);
    if (!r.ok) throw new Error(await r.text());
    return d3.csvParseRows(await r.text());
  };
  const toRows = (values) => {
    if (!values.length) return [];
    const cols = values[0];
    return values.slice(1).filter((r) => r.some((c) => c !== '')).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i] ?? ''])));
  };

  // ---------- Bản tin chi tiết (tab Trang, ô A2) ----------
  const LIGHT = { xanh: 'Thuận lợi', vang: 'Thận trọng', do: 'Rủi ro cao' };
  function renderBrief(v) {
    const t = dt(v.thoi_diem);
    $('lead').textContent = v.tieu_de || '—';
    $('lead-time').textContent = 'Bản tin ' + String(v.phien || '').toLowerCase() + ' ' + fmtDT(t);
    $('points').replaceChildren(...(v.ba_diem || []).map((x) => mk('li', '', x)));

    $('signals').replaceChildren(...(v.tin_hieu || []).map((s) => {
      const c = mk('article', 'card');
      const top = mk('div', 'sig-top');
      top.append(mk('span', 'light ' + (LIGHT[s.den] ? s.den : 'vang')), mk('span', 'sig-name', s.nhom), mk('span', 'sig-tag', LIGHT[s.den] || ''));
      const dl = mk('dl', 'kv');
      [['Hỗ trợ', s.ho_tro], ['Kháng cự', s.khang_cu], ['Đổi nhận định khi', s.doi_nhan_dinh]].forEach(([k, x]) => { if (x && x !== '—') dl.append(mk('dt', '', k), mk('dd', '', x)); });
      c.append(top, mk('div', 'sig-price', s.gia), mk('div', 'sig-chg', (s.thay_doi || '') + (s.luc ? ' · lúc ' + s.luc : '')), mk('p', 'sig-why', s.ly_do), dl);
      return c;
    }));

    const CH = { tang: '↑ có lợi cho giá', giam: '↓ bất lợi cho giá', trung_tinh: '↔ trung tính' };
    $('why').replaceChildren(...(v.vi_sao || []).map((w) => {
      const it = mk('div', 'why-item ' + (CH[w.chieu] ? w.chieu : 'trung_tinh'));
      it.append(mk('div', 'why-tin', w.tin), mk('div', '', w.anh_huong), mk('div', 'why-tag', (CH[w.chieu] || '') + (w.tai_san ? ' · ' + w.tai_san : '')));
      return it;
    }));

    const col = { 'Cơ sở': 'var(--warn)', 'Tiêu cực': 'var(--bad)', 'Tích cực': 'var(--ok)' };
    $('scenarios').replaceChildren(...(v.kich_ban || []).map((k) => {
      const c = mk('div', 'card'); const h = mk('div', 'sc-head');
      h.append(mk('span', '', k.ten), mk('span', '', typeof k.xac_suat === 'number' ? d3.format('.0%')(k.xac_suat) : '—'));
      const bar = mk('div', 'bar'); const f = mk('span');
      f.style.width = (typeof k.xac_suat === 'number' ? Math.max(0, Math.min(1, k.xac_suat)) * 100 : 0) + '%';
      f.style.background = col[k.ten] || 'var(--c1)'; bar.appendChild(f);
      c.append(h, bar, mk('div', '', k.mo_ta), mk('div', 'sc-sig', 'Dấu hiệu theo dõi: ' + (k.dau_hieu || '—')));
      return c;
    }));

    $('watch').replaceChildren(...(v.ma_theo_doi || []).map((r) => {
      const tr = mk('tr');
      const cls = typeof r.thay_doi === 'number' ? (r.thay_doi > 0 ? 'up' : r.thay_doi < 0 ? 'down' : '') : 'muted';
      tr.append(mk('td', '', r.ma), mk('td', 'muted', r.nhom || ''), mk('td', 'num' + (typeof r.gia === 'number' ? '' : ' muted'), fmtVnd(r.gia)), mk('td', 'num ' + cls, fmtPct(r.thay_doi)), mk('td', '', (r.ghi_chu || '') + (r.luc ? ' (' + r.luc + ')' : '')));
      return tr;
    }));

    const now = Date.now();
    $('events').replaceChildren(...(v.su_kien || []).map((e) => {
      const d = dt(e.thoi_gian); const m = String(e.thoi_gian || '').match(/(\d{2}):(\d{2})/);
      const it = mk('div', 'ev-item' + (d && +d < now ? ' qua' : ''));
      const tm = mk('div', 'ev-time'); tm.append(mk('b', '', m ? m[1] + ':' + m[2] : '—'), document.createTextNode(d ? fmtD(d).slice(0, 5) : ''));
      const body = mk('div'); body.append(mk('div', 'ev-name', e.ten));
      if (e.vi_sao) body.append(mk('div', 'ev-why', e.vi_sao));
      if (e.canh_bao) body.append(mk('div', 'ev-bell', '🔔 Sự kiện lớn'));
      it.append(tm, body); return it;
    }));

    renderQuiz((v.cau_hoi || []).slice(0, 5));

    $('sources').replaceChildren(...(v.nguon || []).map((s, i) => {
      const span = mk('span'); if (i) span.appendChild(document.createTextNode(' · '));
      const u = String(s.u || '');
      if (/^https?:\/\//.test(u)) { const a = mk('a', '', s.n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; span.appendChild(a); } else span.appendChild(document.createTextNode(s.n));
      return span;
    }));
  }

  function renderQuiz(qs) {
    const el = $('quiz'); const picked = {};
    if (!qs.length) return empty(el);
    const draw = () => {
      const done = Object.keys(picked).length; const right = qs.filter((q, i) => picked[i] === q.a).length;
      el.replaceChildren(...qs.map((q, i) => {
        const c = mk('div', 'card'); c.appendChild(mk('div', 'q-text', (i + 1) + '. ' + q.q));
        const opts = mk('div', 'q-opts');
        (q.o || []).forEach((o, j) => {
          const b = mk('button', 'q-opt', 'ABCD'[j] + '. ' + o); b.type = 'button';
          if (picked[i] !== undefined) { b.disabled = true; if (j === q.a) b.classList.add('dung'); else if (j === picked[i]) b.classList.add('sai'); }
          b.addEventListener('click', () => { if (picked[i] === undefined) { picked[i] = j; draw(); } });
          opts.appendChild(b);
        });
        c.appendChild(opts);
        if (picked[i] !== undefined) c.appendChild(mk('div', 'q-exp', (picked[i] === q.a ? '✅ Đúng. ' : '❌ Chưa đúng. ') + (q.e || '')));
        return c;
      }), mk('div', 'q-text', done === qs.length ? `Kết quả: ${right}/${qs.length} câu đúng.` : `Đã làm ${done}/${qs.length} câu.`));
    };
    draw();
  }

  // ---------- Giá 30 ngày (tab Số liệu) ----------
  const MINI = ['Vàng thế giới', 'Vàng SJC', 'Bạc thế giới', 'Bitcoin', 'VN-Index', 'S&P 500', 'Nasdaq', 'Nvidia', 'USD/VND', 'Lợi suất 10 năm Mỹ'];
  function renderMinis(rows) {
    const el = $('minis');
    const pts0 = rows.map((r) => ({ name: r['Tài sản'], x: dt(r['Thời điểm']), y: num(r['Giá']), u: r['Đơn vị'] || '' })).filter((p) => p.name && p.x && typeof p.y === 'number');
    if (!pts0.length) return empty(el);
    const last = d3.max(pts0, (p) => p.x); const from = new Date(+last - 30 * 864e5);
    const names = [...MINI, ...new Set(pts0.map((p) => p.name).filter((n) => !MINI.includes(n)))];
    const boxes = [];
    names.forEach((name) => {
      const pts = pts0.filter((p) => p.name === name && p.x >= from).sort((a, b) => a.x - b.x);
      if (!pts.length) return;
      const box = mk('div', 'card mini'); const lp = pts[pts.length - 1]; const ch = pts[0].y ? lp.y / pts[0].y - 1 : null;
      box.append(mk('div', 'mini-name', name + ' (' + lp.u + ')'), mk('div', 'mini-val', fmtNum(lp.y)),
        mk('div', 'mini-chg ' + (ch > 0 ? 'up' : ch < 0 ? 'down' : ''), (typeof ch === 'number' ? d3.format('+.1%')(ch) : '—') + ' từ ' + d3.timeFormat('%d/%m')(pts[0].x)));
      const host = mk('div'); box.appendChild(host); boxes.push({ box, host, pts, name });
    });
    el.replaceChildren(...boxes.map((b) => b.box));
    boxes.forEach(({ box, host, pts, name }) => {
      const w = host.clientWidth || 220, h = 90, m = { t: 6, r: 22, b: 18, l: 22 };
      const x = d3.scaleTime().domain(pts.length > 1 ? d3.extent(pts, (p) => p.x) : [new Date(+pts[0].x - 432e5), new Date(+pts[0].x + 432e5)]).range([m.l, w - m.r]);
      const ext = d3.extent(pts, (p) => p.y); const pad = (ext[1] - ext[0]) * 0.1 || Math.abs(ext[0]) * 0.01 || 1;
      const y = d3.scaleLinear().domain([ext[0] - pad, ext[1] + pad]).range([h - m.b, m.t]);
      const svg = d3.select(host).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Giá ' + name + ' 30 ngày');
      svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(3).tickFormat(d3.timeFormat('%d/%m')).tickSizeOuter(0));
      svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css('--c1')).attr('stroke-width', 1.6).attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p.y)));
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', 2).attr('fill', css('--c1'));
      const tip = mk('div', 'tip'); tip.hidden = true; box.appendChild(tip);
      svg.on('pointermove', (ev) => {
        const [mx] = d3.pointer(ev); const p = pts[d3.leastIndex(pts, (q) => Math.abs(x(q.x) - mx))]; if (!p) return;
        tip.hidden = false; tip.textContent = fmtDT(p.x) + ' · ' + fmtNum(p.y) + ' ' + p.u;
        tip.style.left = Math.max(0, Math.min(x(p.x) - 40, w - 150)) + 'px'; tip.style.top = (host.offsetTop + Math.max(0, y(p.y) - 34)) + 'px';
      }).on('pointerleave', () => { tip.hidden = true; });
    });
  }

  // ---------- Sổ dự báo (tab Dự báo) ----------
  function renderForecasts(rows) {
    const f = rows.map((r) => ({ ma: r['Mã'], chu_de: r['Chủ đề'], du_bao: r['Dự báo'], p: num(r['Xác suất']), han: dt(r['Hạn kiểm tra']), kq: r['Kết quả'], cham: dt(r['Ngày chấm']) }));
    const graded = f.filter((r) => (r.kq === 'Đúng' || r.kq === 'Sai') && typeof r.p === 'number');
    const right = graded.filter((r) => r.kq === 'Đúng').length;
    const pending = f.filter((r) => r.kq === 'Chưa đến hạn' || !r.kq);
    $('k-rate').textContent = graded.length ? d3.format('.0%')(right / graded.length) : '—';
    $('k-rate-note').textContent = `${right} đúng / ${graded.length} đã chấm (gồm dự báo thử nghiệm)`;
    $('k-brier').textContent = graded.length ? d3.format('.3f')(d3.mean(graded, (r) => (r.p - (r.kq === 'Đúng' ? 1 : 0)) ** 2)) : '—';
    $('k-wait').textContent = pending.length;

    const pend = pending.slice().sort((a, b) => (a.han || 0) - (b.han || 0));
    $('pending').replaceChildren(...pend.map((r) => { const tr = mk('tr'); tr.append(mk('td', '', fmtD(r.han)), mk('td', '', r.chu_de), mk('td', '', r.du_bao), mk('td', 'num', typeof r.p === 'number' ? d3.format('.0%')(r.p) : '—')); return tr; }));
    const done = f.filter((r) => r.kq && r.kq !== 'Chưa đến hạn').slice(-15).reverse();
    $('graded').replaceChildren(...done.map((r) => { const tr = mk('tr'); tr.append(mk('td', '', fmtD(r.cham)), mk('td', '', r.du_bao), mk('td', 'num', typeof r.p === 'number' ? d3.format('.0%')(r.p) : '—'), mk('td', r.kq === 'Đúng' ? 'up' : r.kq === 'Sai' ? 'down' : '', r.kq)); return tr; }));

    // diễn biến tích lũy
    const el = $('track');
    const g = graded.filter((r) => r.cham).sort((a, b) => a.cham - b.cham);
    if (!g.length) return empty(el);
    const pts = []; let n = 0, ok = 0, b = 0;
    g.forEach((r) => { const y = r.kq === 'Đúng' ? 1 : 0; n++; ok += y; b += (r.p - y) ** 2; const key = fmtD(r.cham); const row = { key, x: r.cham, a: ok / n, b: b / n, n }; if (pts.length && pts[pts.length - 1].key === key) pts[pts.length - 1] = row; else pts.push(row); });
    el.replaceChildren();
    const w = el.clientWidth || 600, h = 240, m = { t: 12, r: 16, b: 28, l: 44 };
    const x = d3.scaleTime().domain(pts.length > 1 ? d3.extent(pts, (p) => p.x) : [new Date(+pts[0].x - 864e5), new Date(+pts[0].x + 864e5)]).range([m.l, w - m.r]);
    const y = d3.scaleLinear().domain([0, 1]).range([h - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Tỷ lệ đúng và điểm Brier tích lũy');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0.25)).attr('y2', y(0.25)).attr('stroke', css('--axis')).attr('stroke-dasharray', '4 3');
    svg.append('text').attr('x', w - m.r).attr('y', y(0.25) - 4).attr('text-anchor', 'end').text('0,25 = đoán mò');
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(w / 110))).tickFormat(d3.timeFormat('%d/%m')));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('.0%')));
    [['a', '--c1'], ['b', '--c2']].forEach(([k, c]) => {
      svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', css(c)).attr('stroke-width', 2).attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p[k])));
      svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p[k])).attr('r', 3).attr('fill', css(c));
    });
    const tip = mk('div', 'tip'); tip.hidden = true; el.appendChild(tip);
    svg.on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev); const p = pts[d3.leastIndex(pts, (q) => Math.abs(x(q.x) - mx))]; if (!p) return;
      tip.hidden = false; tip.textContent = `${p.key} · ${p.n} dự báo · đúng ${d3.format('.0%')(p.a)} · Brier ${d3.format('.3f')(p.b)}`;
      tip.style.left = Math.min(Math.max(0, x(p.x) - 80), w - 270) + 'px'; tip.style.top = Math.max(0, y(p.a) - 36) + 'px';
    }).on('pointerleave', () => { tip.hidden = true; });
  }

  // ---------- Lưu trữ (tab Bản tin) ----------
  function renderArchive(rows) {
    const el = $('archive');
    const items = rows.slice(-12).reverse();
    if (!items.length) return empty(el);
    el.replaceChildren(...items.map((r) => {
      const it = mk('div', 'news-item');
      it.append(mk('div', 'news-time', fmtDT(dt(r['Thời điểm'])) + ' · ' + (r['Phiên'] || '') + (r['Tâm lý thị trường'] ? ' · ' + r['Tâm lý thị trường'] : '')), mk('div', 'news-text', String(r['Điểm chính'] || '').split(' | ').join('\n')));
      if (r['Sự kiện sắp tới']) it.appendChild(mk('div', 'news-time', 'Sắp tới: ' + r['Sự kiện sắp tới']));
      return it;
    }));
  }

  const safe = (p, fn, ids) => p.then(fn).catch((e) => { console.error(e); ids.forEach((id) => empty($(id), 'Không tải được dữ liệu, thử tải lại trang sau ít phút.')); });

  let cache = {};
  const load = () => {
    safe(getTab('trang'), (v) => {
      const raw = v[1] && v[1][0];
      if (!raw) { $('lead').textContent = 'Chưa có bản tin chi tiết. Bản tin tiếp theo sẽ cập nhật lúc 6h30 hoặc 20h45.'; return; }
      cache.brief = JSON.parse(raw); renderBrief(cache.brief);
    }, ['points', 'signals', 'why', 'scenarios', 'events', 'quiz']);
    safe(getTab('so_lieu'), (v) => { cache.prices = toRows(v); renderMinis(cache.prices); }, ['minis']);
    safe(getTab('du_bao'), (v) => { cache.fc = toRows(v); renderForecasts(cache.fc); }, ['track']);
    safe(getTab('ban_tin'), (v) => renderArchive(toRows(v)), ['archive']);
  };
  load();
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - lastW) < 40) return; lastW = window.innerWidth;
    if (cache.prices) renderMinis(cache.prices); if (cache.fc) renderForecasts(cache.fc);
  });
})();
