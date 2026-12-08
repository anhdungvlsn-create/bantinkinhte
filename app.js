// Bản tin kinh tế – trang tĩnh đọc dữ liệu từ Google Sheet "Sổ dự báo kinh tế" qua /api/sheet
(() => {
  d3.formatDefaultLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ' ₫'] });
  const $ = (id) => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const empty = (el, msg) => el.replaceChildren(mk('div', 'empty', msg || 'Chưa có dữ liệu.'));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const store = {
    get: (k, d) => { try { const v = localStorage.getItem('bt.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem('bt.' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } },
  };

  const num = (s) => {
    if (s === undefined || s === null || s === '') return null;
    if (typeof s === 'number') return s;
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
  const fmtPct = (v, p = 2) => typeof v === 'number' ? d3.format('+.' + p + '%')(v) : '—';
  const fmtP = (v) => typeof v === 'number' ? d3.format('.0%')(v) : '—';
  const vnParts = (d) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const THU = { Mon: 'Thứ Hai', Tue: 'Thứ Ba', Wed: 'Thứ Tư', Thu: 'Thứ Năm', Fri: 'Thứ Sáu', Sat: 'Thứ Bảy', Sun: 'Chủ Nhật' };
  const THU_NGAN = { Mon: 'T2', Tue: 'T3', Wed: 'T4', Thu: 'T5', Fri: 'T6', Sat: 'T7', Sun: 'CN' };
  const fmtDT = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.hour}:${p.minute} ${p.day}/${p.month}`; };
  const fmtD = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.day}/${p.month}/${p.year}`; };
  const fmtDM = (d) => { if (!d) return '—'; const p = vnParts(d); return `${p.day}/${p.month}`; };
  const fmtHM = (d) => { const p = vnParts(d); return `${p.hour}:${p.minute}`; };
  const ago = (d) => {
    const s = (Date.now() - d) / 1000; if (s < 0) return '';
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + ' phút trước';
    if (s < 86400) return Math.round(s / 3600) + ' giờ trước';
    return Math.round(s / 86400) + ' ngày trước';
  };
  const until = (d) => {
    let s = Math.round((d - Date.now()) / 1000); if (s <= 0) return 'Đã diễn ra';
    const dd = Math.floor(s / 86400); s -= dd * 86400; const hh = Math.floor(s / 3600); const mm = Math.floor((s % 3600) / 60);
    return 'Còn ' + (dd ? dd + ' ngày ' + hh + ' giờ' : hh ? hh + ' giờ ' + mm + ' phút' : mm + ' phút');
  };
  const toast = (msg, btn, fn) => {
    const t = $('toast'); t.replaceChildren(mk('span', '', msg));
    if (btn) { const b = mk('button', '', btn); b.type = 'button'; b.onclick = () => { t.hidden = true; fn(); }; t.appendChild(b); }
    t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, btn ? 15000 : 3000);
  };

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

  const ORDER = ['VN-Index', 'Vàng thế giới', 'Vàng SJC', 'Bạc thế giới', 'Bitcoin', 'Ethereum', 'S&P 500', 'Nasdaq', 'Dow Jones', 'Nvidia', 'Nikkei 225', 'Hang Seng', 'USD/VND', 'DXY', 'Lợi suất 10 năm Mỹ', 'Dầu WTI'];
  const BADGE = { 'Vàng thế giới': 'Au', 'Vàng SJC': 'SJC', 'Bạc thế giới': 'Ag', Bitcoin: '₿', Ethereum: 'ETH', 'VN-Index': 'VN', 'S&P 500': 'SPX', Nasdaq: 'NDX', 'Dow Jones': 'DJI', 'Nikkei 225': 'JP', 'Hang Seng': 'HK', 'Dầu WTI': 'WTI', DXY: 'DXY', 'Lợi suất 10 năm Mỹ': '10Y', 'USD/VND': '₫', Nvidia: 'NVDA' };
  const rank = (n) => { const i = ORDER.indexOf(n); return i < 0 ? 99 : i; };
  const PAL = ['--c1', '--c2', '--c3', '--c4', '--c5'];

  const S = { brief: null, prices: [], series: new Map(), latest: [], fc: [], news: [] };

  // ---------- Bản tin chi tiết (tab Trang, ô A2) ----------
  const LIGHT = { xanh: 'Thuận lợi', vang: 'Thận trọng', do: 'Rủi ro cao' };
  function renderBrief(v) {
    const t = dt(v.thoi_diem);
    $('lead').textContent = v.tieu_de || '—';
    $('lead-session').textContent = 'Bản tin ' + String(v.phien || '').toLowerCase();
    $('lead-time').textContent = t ? (THU[vnParts(t).weekday] || '') + ', ' + fmtHM(t) + ' ngày ' + fmtD(t) : '—';
    $('lead-ago').textContent = t ? '· ' + ago(t) : '';
    document.title = 'Bản tin kinh tế · ' + (v.tieu_de || '');
    $('points').replaceChildren(...(v.ba_diem || []).map((x) => mk('li', '', x)));

    const sig = v.tin_hieu || [];
    const cnt = d3.rollup(sig, (a) => a.length, (s) => LIGHT[s.den] ? s.den : 'vang');
    $('lights-sum').replaceChildren(...['do', 'vang', 'xanh'].filter((k) => cnt.get(k)).map((k) => { const s = mk('span'); s.append(mk('i', 'dot ' + k), document.createTextNode(cnt.get(k) + ' ' + LIGHT[k].toLowerCase())); return s; }));
    renderSignals();
    renderWhy();
    renderScenarios(v.kich_ban || []);
    renderWatch();
    renderEvents();
    renderQuiz();

    $('sources').replaceChildren(...(v.nguon || []).map((s, i) => {
      const span = mk('span'); if (i) span.appendChild(document.createTextNode(' · '));
      const u = String(s.u || '');
      if (/^https?:\/\//.test(u)) { const a = mk('a', '', s.n); a.href = u; a.target = '_blank'; a.rel = 'noopener'; span.appendChild(a); } else span.appendChild(document.createTextNode(s.n));
      return span;
    }));
  }

  let sigF = 'all';
  function renderSignals() {
    const list = (S.brief.tin_hieu || []).filter((s) => sigF === 'all' || (LIGHT[s.den] ? s.den : 'vang') === sigF);
    if (!list.length) return empty($('signals'), 'Không có tài sản nào ở mức này.');
    $('signals').replaceChildren(...list.map((s) => {
      const den = LIGHT[s.den] ? s.den : 'vang';
      const c = mk('article', 'panel sig ' + den);
      const top = mk('div', 'sig-top');
      top.append(mk('span', 'dot ' + den), mk('span', 'sig-name', s.nhom), mk('span', 'sig-tag', LIGHT[den]));
      c.append(top, mk('div', 'sig-price', s.gia), mk('div', 'sig-chg', (s.thay_doi || '') + (s.luc ? ' · lúc ' + s.luc : '')), mk('p', 'sig-why', s.ly_do));
      const rows = [['Hỗ trợ', s.ho_tro], ['Kháng cự', s.khang_cu], ['Đổi nhận định khi', s.doi_nhan_dinh]].filter(([, x]) => x && x !== '—');
      if (rows.length) {
        const det = mk('details'); det.appendChild(mk('summary', '', 'Mốc giá và điều kiện đổi nhận định'));
        const dl = mk('dl', 'kv'); rows.forEach(([k, x]) => dl.append(mk('dt', '', k), mk('dd', '', x)));
        det.appendChild(dl); c.appendChild(det);
      }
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
      const it = mk('div', 'why-item ' + ch);
      const tags = mk('div', 'why-tags'); tags.appendChild(mk('span', 'tag ' + ch, CH[ch]));
      String(w.tai_san || '').split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => tags.appendChild(mk('span', 'tag', x)));
      it.append(mk('div', 'why-tin', w.tin), mk('div', 'why-body', w.anh_huong), tags);
      return it;
    }));
  }

  function renderScenarios(ks) {
    const col = { 'Cơ sở': '--warn', 'Tiêu cực': '--bad', 'Tích cực': '--ok' };
    const c = (k) => 'var(' + (col[k.ten] || '--c1') + ')';
    $('sc-stack').replaceChildren(...ks.filter((k) => typeof k.xac_suat === 'number' && k.xac_suat > 0).map((k) => {
      const d = mk('div', '', k.ten + ' ' + fmtP(k.xac_suat)); d.style.flex = String(k.xac_suat); d.style.background = c(k); d.title = k.ten + ': ' + fmtP(k.xac_suat); return d;
    }));
    if (!ks.length) return empty($('scenarios'));
    $('scenarios').replaceChildren(...ks.map((k) => {
      const card = mk('div', 'panel sc-card'); card.style.borderTopColor = c(k);
      const h = mk('div', 'sc-head'); const p = mk('span', 'sc-p', fmtP(k.xac_suat)); p.style.color = c(k);
      h.append(mk('span', '', 'Kịch bản ' + String(k.ten || '').toLowerCase()), p);
      card.append(h, mk('p', '', k.mo_ta), mk('div', 'sc-sig', 'Dấu hiệu theo dõi: ' + (k.dau_hieu || '—')));
      return card;
    }));
  }

  // ---------- Cổ phiếu theo dõi ----------
  let wGroup = 'all'; let wSort = { k: null, dir: 1 };
  function renderWatch() {
    const all = S.brief.ma_theo_doi || [];
    const groups = [...new Set(all.map((r) => r.nhom).filter(Boolean))];
    chips($('watch-filter'), [['all', 'Tất cả'], ...groups.map((g) => [g, g])], wGroup, (v) => { wGroup = v; renderWatch(); });
    let rows = all.filter((r) => wGroup === 'all' || r.nhom === wGroup);
    if (wSort.k) rows = rows.slice().sort((a, b) => {
      const x = a[wSort.k], y = b[wSort.k];
      if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1;
      return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'vi')) * wSort.dir;
    });
    document.querySelectorAll('#watch-tbl th[data-k]').forEach((th) => { if (th.dataset.k === wSort.k) th.setAttribute('aria-sort', wSort.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort'); });
    const maxAbs = d3.max(all, (r) => typeof r.thay_doi === 'number' ? Math.abs(r.thay_doi) : 0) || 0.01;
    $('watch').replaceChildren(...rows.map((r) => {
      const has = typeof r.gia === 'number';
      const tr = mk('tr', has ? '' : 'dim');
      const chg = mk('td', 'num');
      if (typeof r.thay_doi === 'number') {
        const w = mk('span', 'chgbar ' + (r.thay_doi > 0 ? 'up' : r.thay_doi < 0 ? 'down' : ''));
        const bar = mk('i'); bar.style.width = Math.max(3, Math.abs(r.thay_doi) / maxAbs * 46) + 'px'; bar.style.background = r.thay_doi >= 0 ? 'var(--ok)' : 'var(--bad)';
        w.append(bar, document.createTextNode(fmtPct(r.thay_doi, 1))); chg.appendChild(w);
      } else chg.textContent = '—';
      tr.append(mk('td', 'ma', r.ma), mk('td', 'muted', r.nhom || ''), mk('td', 'num', fmtVnd(r.gia)), chg, mk('td', '', (r.ghi_chu || '') + (r.luc ? ' (' + r.luc + ')' : '')));
      return tr;
    }));
  }
  document.querySelectorAll('#watch-tbl th[data-k]').forEach((th) => th.addEventListener('click', () => {
    const k = th.dataset.k; wSort = { k, dir: wSort.k === k ? -wSort.dir : (k === 'thay_doi' || k === 'gia' ? -1 : 1) }; if (S.brief) renderWatch();
  }));

  // ---------- Lịch sự kiện ----------
  const evList = () => (S.brief && S.brief.su_kien || []).map((e) => ({ ...e, d: dt(e.thoi_gian) })).sort((a, b) => (a.d || 0) - (b.d || 0));
  function renderEvents() {
    const big = $('ev-big').checked;
    const list = evList().filter((e) => !big || e.canh_bao);
    if (!list.length) { empty($('events'), 'Chưa có sự kiện.'); } else {
      $('events').replaceChildren(...list.map((e) => {
        const past = e.d && +e.d < Date.now();
        const it = mk('div', 'ev-item' + (e.canh_bao ? ' hot' : '') + (past ? ' qua' : ''));
        const dbox = mk('div', 'ev-date');
        dbox.append(mk('b', '', e.d ? fmtHM(e.d) : '—'), mk('small', '', e.d ? (THU_NGAN[vnParts(e.d).weekday] || '') + ' · ' + fmtDM(e.d) : ''));
        const body = mk('div'); body.append(mk('div', 'ev-name', e.ten));
        if (e.vi_sao) body.append(mk('div', 'ev-why', e.vi_sao));
        if (e.d) { const cd = mk('div', 'ev-cd', until(e.d)); cd.dataset.t = +e.d; body.appendChild(cd); }
        it.append(dbox, body);
        if (e.d && !past) { const b = mk('button', 'ev-add', '📅'); b.type = 'button'; b.title = 'Thêm vào lịch'; b.setAttribute('aria-label', 'Thêm "' + e.ten + '" vào lịch'); b.onclick = () => ics([e]); it.appendChild(b); } else it.appendChild(mk('span'));
        return it;
      }));
    }
    const next = evList().find((e) => e.d && +e.d > Date.now() && e.canh_bao) || evList().find((e) => e.d && +e.d > Date.now());
    $('countdown-box').hidden = !next;
    if (next) { $('cd-name').textContent = next.ten; $('cd-when').textContent = (THU[vnParts(next.d).weekday] || '') + ', ' + fmtHM(next.d) + ' ngày ' + fmtD(next.d) + ' (giờ VN)'; $('cd-clock').dataset.t = +next.d; }
    tickClock();
  }
  function tickClock() {
    const el = $('cd-clock'); const t = +el.dataset.t; if (!t) return;
    let s = Math.max(0, Math.round((t - Date.now()) / 1000));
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

  // ---------- Câu ôn ----------
  function renderQuiz() {
    const qs = (S.brief.cau_hoi || []).slice(0, 5); const el = $('quiz');
    const key = 'quiz.' + (S.brief.thoi_diem || '');
    const picked = store.get(key, {});
    if (!qs.length) { $('q-score').textContent = ''; $('q-prog').style.width = '0'; return empty(el); }
    const draw = () => {
      const done = Object.keys(picked).length; const right = qs.filter((q, i) => picked[i] === q.a).length;
      $('q-prog').style.width = (done / qs.length * 100) + '%';
      $('q-score').textContent = done === qs.length ? `🎯 ${right}/${qs.length} câu đúng` : `Đã làm ${done}/${qs.length} · đúng ${right}`;
      el.replaceChildren(...qs.map((q, i) => {
        const c = mk('div', 'panel'); c.appendChild(mk('div', 'q-text', (i + 1) + '. ' + q.q));
        const opts = mk('div', 'q-opts');
        (q.o || []).forEach((o, j) => {
          const b = mk('button', 'q-opt', 'ABCD'[j] + '. ' + o); b.type = 'button';
          if (picked[i] !== undefined) { b.disabled = true; if (j === q.a) b.classList.add('dung'); else if (j === picked[i]) b.classList.add('sai'); }
          b.addEventListener('click', () => { if (picked[i] === undefined) { picked[i] = j; store.set(key, picked); draw(); } });
          opts.appendChild(b);
        });
        c.appendChild(opts);
        if (picked[i] !== undefined) c.appendChild(mk('div', 'q-exp', (picked[i] === q.a ? '✅ Đúng. ' : '❌ Chưa đúng. ') + (q.e || '')));
        return c;
      }));
    };
    $('q-reset').onclick = () => { Object.keys(picked).forEach((k) => delete picked[k]); store.set(key, picked); draw(); };
    draw();
  }

  // ---------- Bảng giá nhanh + dải chạy (tab Tổng kết, Số liệu) ----------
  function buildSeries(rows) {
    S.series = new Map();
    rows.map((r) => ({ name: r['Tài sản'], x: dt(r['Thời điểm']), y: num(r['Giá']), u: r['Đơn vị'] || '', c: num(r['Thay đổi 1 ngày']) }))
      .filter((p) => p.name && p.x && typeof p.y === 'number')
      .forEach((p) => { if (!S.series.has(p.name)) S.series.set(p.name, []); S.series.get(p.name).push(p); });
    S.series.forEach((a) => a.sort((p, q) => p.x - q.x));
  }
  function latestFromSeries() {
    return [...S.series].map(([name, a]) => { const l = a[a.length - 1]; return { name, y: l.y, u: l.u, c: l.c }; });
  }
  function parseLatest(values) {
    const i = values.findIndex((r) => r[0] === 'Tài sản' && r[1] === 'Giá'); if (i < 0) return [];
    const out = [];
    for (const r of values.slice(i + 1)) { if (!r[0]) break; const y = num(r[1]); if (typeof y === 'number') out.push({ name: r[0], y, u: r[2] || '', c: num(r[3]) }); }
    return out;
  }
  const pins = () => store.get('pins', []);
  function renderTiles() {
    const list = (S.latest.length ? S.latest : latestFromSeries()).slice();
    if (!list.length) return empty($('tiles'));
    const pin = pins();
    list.sort((a, b) => (pin.includes(b.name) - pin.includes(a.name)) || (rank(a.name) - rank(b.name)));
    $('tiles').replaceChildren(...list.map((a) => {
      const t = mk('div', 'tile' + (pin.includes(a.name) ? ' pinned' : '')); t.tabIndex = 0; t.setAttribute('role', 'button');
      t.setAttribute('aria-label', a.name + ' ' + fmtNum(a.y) + ' ' + a.u + ', xem biểu đồ');
      const nm = mk('div', 'tile-name'); nm.append(mk('span', 'badge', BADGE[a.name] || a.name.slice(0, 3)), document.createTextNode(a.name));
      const val = mk('div', 'tile-val', fmtNum(a.y)); val.appendChild(mk('span', 'tile-unit', a.u));
      const chg = mk('div', 'tile-chg ' + (a.c > 0 ? 'up' : a.c < 0 ? 'down' : 'muted'), typeof a.c === 'number' ? (a.c > 0 ? '▲ ' : a.c < 0 ? '▼ ' : '') + fmtPct(a.c) + ' trong ngày' : 'chưa có thay đổi');
      const star = mk('button', 'star' + (pin.includes(a.name) ? ' on' : ''), pin.includes(a.name) ? '★' : '☆'); star.type = 'button';
      star.setAttribute('aria-label', (pin.includes(a.name) ? 'Bỏ ghim ' : 'Ghim ') + a.name);
      star.onclick = (ev) => { ev.stopPropagation(); const p = pins(); const i = p.indexOf(a.name); if (i >= 0) p.splice(i, 1); else p.push(a.name); store.set('pins', p); renderTiles(); };
      t.append(nm, val, chg, star);
      const pts = (S.series.get(a.name) || []).filter((p) => p.x >= new Date(Date.now() - 30 * 864e5));
      if (pts.length >= 2) t.appendChild(spark(pts));
      const go = () => { if ((S.series.get(a.name) || []).length >= 2) { ch.mode = 'gia'; ch.sel = [a.name]; renderChart(); $('bieu-do').scrollIntoView(); } else toast('Chưa đủ dữ liệu để vẽ biểu đồ ' + a.name + '.'); };
      t.onclick = go; t.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
      return t;
    }));
    const tk = list.filter((a) => typeof a.y === 'number');
    const item = (a) => { const s = mk('span', 'tk'); s.append(mk('b', '', a.name), mk('span', '', fmtNum(a.y)), mk('span', a.c > 0 ? 'up' : a.c < 0 ? 'down' : 'muted', typeof a.c === 'number' ? (a.c > 0 ? '▲' : a.c < 0 ? '▼' : '') + fmtPct(a.c) : '')); return s; };
    $('ticker-track').replaceChildren(...tk.map(item), ...tk.map(item));
    $('ticker-track').style.animationDuration = Math.max(30, tk.length * 5) + 's';
  }
  function spark(pts) {
    const w = 180, h = 34; const up = pts[pts.length - 1].y >= pts[0].y; const c = css(up ? '--ok' : '--bad');
    const x = d3.scaleTime().domain(d3.extent(pts, (p) => p.x)).range([1, w - 1]);
    const y = d3.scaleLinear().domain(d3.extent(pts, (p) => p.y)).range([h - 3, 3]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${w} ${h}`).attr('width', '100%').attr('height', h).attr('preserveAspectRatio', 'none').attr('aria-hidden', 'true');
    svg.append('path').datum(pts).attr('fill', c).attr('fill-opacity', 0.1).attr('d', d3.area().x((p) => x(p.x)).y0(h).y1((p) => y(p.y)));
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke', c).attr('stroke-width', 1.6).attr('vector-effect', 'non-scaling-stroke').attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p.y)));
    return svg.node();
  }

  // ---------- Biểu đồ giá ----------
  const ch = { mode: 'gia', range: 30, sel: [] };
  const chartAssets = () => [...S.series.keys()].filter((n) => S.series.get(n).length >= 2).sort((a, b) => rank(a) - rank(b));
  function renderChart() {
    const names = chartAssets(); const host = $('ch-main');
    if (!names.length) { $('ch-assets').replaceChildren(); $('ch-stats').replaceChildren(); return empty(host, 'Chưa đủ dữ liệu để vẽ biểu đồ.'); }
    ch.sel = ch.sel.filter((n) => names.includes(n)); if (!ch.sel.length) ch.sel = [names.includes('VN-Index') ? 'VN-Index' : names[0]];
    if (ch.mode === 'gia') ch.sel = ch.sel.slice(0, 1);
    document.querySelectorAll('#ch-mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === ch.mode));
    document.querySelectorAll('#ch-range button').forEach((b) => b.classList.toggle('on', +b.dataset.v === ch.range));
    $('ch-assets').replaceChildren(...names.map((n) => {
      const b = mk('button', 'chip' + (ch.sel.includes(n) ? ' on' : '')); b.type = 'button';
      if (ch.mode === 'ss' && ch.sel.includes(n)) { const sw = mk('i', 'sw'); sw.style.background = css(PAL[ch.sel.indexOf(n) % PAL.length]); b.appendChild(sw); }
      b.appendChild(document.createTextNode(n));
      b.onclick = () => {
        if (ch.mode === 'gia') ch.sel = [n];
        else if (ch.sel.includes(n)) { if (ch.sel.length > 1) ch.sel = ch.sel.filter((x) => x !== n); }
        else if (ch.sel.length < 5) ch.sel = [...ch.sel, n]; else toast('So sánh tối đa 5 tài sản.');
        renderChart();
      };
      return b;
    }));
    const last = d3.max(ch.sel, (n) => S.series.get(n).at(-1).x);
    const from = ch.range ? new Date(+last - ch.range * 864e5) : new Date(0);
    const ser = ch.sel.map((n, i) => {
      const pts = S.series.get(n).filter((p) => p.x >= from); const b = pts[0];
      return { n, c: css(ch.mode === 'ss' ? PAL[i % PAL.length] : '--c1'), pts: pts.map((p) => ({ ...p, v: ch.mode === 'ss' ? p.y / b.y - 1 : p.y })) };
    }).filter((s) => s.pts.length);
    if (!ser.length || ser.every((s) => s.pts.length < 2)) { $('ch-stats').replaceChildren(); return empty(host, 'Khoảng thời gian này chưa đủ điểm dữ liệu. Thử chọn "Tất cả".'); }

    const stat = (label, val, cls) => { const d = mk('div', 'stat'); d.append(mk('span', '', label), mk('b', cls || '', val)); return d; };
    if (ch.mode === 'gia') {
      const s = ser[0]; const ys = s.pts.map((p) => p.y); const chg = ys.at(-1) / ys[0] - 1; const u = s.pts[0].u;
      $('ch-stats').replaceChildren(stat('Mới nhất (' + u + ')', fmtNum(ys.at(-1))), stat('Thay đổi trong kỳ', fmtPct(chg), chg > 0 ? 'up' : chg < 0 ? 'down' : ''), stat('Cao nhất', fmtNum(d3.max(ys))), stat('Thấp nhất', fmtNum(d3.min(ys))), stat('Số lần ghi', String(ys.length)));
    } else {
      $('ch-stats').replaceChildren(...ser.map((s) => { const v = s.pts.at(-1).v; const d = stat(s.n, fmtPct(v), v > 0 ? 'up' : v < 0 ? 'down' : ''); d.style.borderLeft = '4px solid ' + s.c; return d; }));
    }

    host.replaceChildren();
    const w = host.clientWidth || 700, h = w < 500 ? 260 : 320, m = { t: 14, r: 16, b: 28, l: ch.mode === 'ss' ? 52 : 64 };
    const allP = ser.flatMap((s) => s.pts);
    const xd = d3.extent(allP, (p) => p.x); if (+xd[0] === +xd[1]) xd[1] = new Date(+xd[0] + 864e5);
    const x = d3.scaleTime().domain(xd).range([m.l, w - m.r]);
    const ye = d3.extent(allP, (p) => p.v); if (ch.mode === 'ss') { ye[0] = Math.min(0, ye[0]); ye[1] = Math.max(0, ye[1]); }
    const pad = (ye[1] - ye[0]) * 0.08 || Math.abs(ye[0]) * 0.01 || 0.01;
    const y = d3.scaleLinear().domain([ye[0] - pad, ye[1] + pad]).nice().range([h - m.b, m.t]);
    const yf = ch.mode === 'ss' ? d3.format('+.0%') : (v) => fmtNum(v).replace(/,00$/, '');
    const svg = d3.select(host).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Biểu đồ ' + ser.map((s) => s.n).join(', '));
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(w / 100))).tickFormat(d3.timeFormat('%d/%m')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(yf).tickSize(0)).call((g) => g.select('.domain').remove());
    if (ch.mode === 'ss') svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', css('--axis'));
    if (ch.mode === 'gia') {
      const id = 'g' + Math.random().toString(36).slice(2);
      const gr = svg.append('defs').append('linearGradient').attr('id', id).attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      gr.append('stop').attr('offset', 0).attr('stop-color', ser[0].c).attr('stop-opacity', 0.25); gr.append('stop').attr('offset', 1).attr('stop-color', ser[0].c).attr('stop-opacity', 0);
      svg.append('path').datum(ser[0].pts).attr('fill', `url(#${id})`).attr('d', d3.area().x((p) => x(p.x)).y0(h - m.b).y1((p) => y(p.v)));
    }
    ser.forEach((s) => {
      svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke', s.c).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('d', d3.line().x((p) => x(p.x)).y((p) => y(p.v)));
      if (s.pts.length <= 60) svg.append('g').selectAll('circle').data(s.pts).join('circle').attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.v)).attr('r', 2.4).attr('fill', s.c);
    });
    const vline = svg.append('line').attr('y1', m.t).attr('y2', h - m.b).attr('stroke', css('--axis')).attr('stroke-dasharray', '3 3').style('display', 'none');
    const dots = svg.append('g').selectAll('circle').data(ser).join('circle').attr('r', 5).attr('fill', (s) => s.c).attr('stroke', css('--panel')).attr('stroke-width', 2).style('display', 'none');
    const tip = mk('div', 'tip'); tip.hidden = true; host.appendChild(tip);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', w - m.l - m.r).attr('height', h - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (ev) => {
        const [mx] = d3.pointer(ev); const t0 = x.invert(mx);
        const near = ser.map((s) => s.pts[d3.leastIndex(s.pts, (p) => Math.abs(p.x - t0))]);
        const ref = near.reduce((a, b) => (Math.abs(b.x - t0) < Math.abs(a.x - t0) ? b : a));
        vline.attr('x1', x(ref.x)).attr('x2', x(ref.x)).style('display', null);
        dots.attr('cx', (s, i) => x(near[i].x)).attr('cy', (s, i) => y(near[i].v)).style('display', null);
        tip.replaceChildren(mk('b', '', fmtDT(ref.x)), ...ser.map((s, i) => {
          const r = mk('div'); const dot = mk('i'); dot.style.background = s.c;
          r.append(dot, document.createTextNode(ch.mode === 'ss' ? s.n + ': ' + fmtPct(near[i].v) + ' (' + fmtNum(near[i].y) + ')' : fmtNum(near[i].y) + ' ' + near[i].u)); return r;
        }));
        tip.hidden = false; const tw = tip.offsetWidth;
        tip.style.left = (x(ref.x) + 14 + tw > w ? x(ref.x) - tw - 14 : x(ref.x) + 14) + 'px'; tip.style.top = (m.t + 4) + 'px';
      })
      .on('pointerleave', () => { tip.hidden = true; vline.style('display', 'none'); dots.style('display', 'none'); });
  }
  const seg = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { fn(b.dataset.v); renderChart(); } });
  seg('ch-mode', (v) => { ch.mode = v; if (v === 'ss' && ch.sel.length < 2) { const n = chartAssets().filter((a) => !ch.sel.includes(a) && S.series.get(a).length >= 5).slice(0, 2); ch.sel = [...ch.sel, ...n]; } });
  seg('ch-range', (v) => { ch.range = +v; });

  // ---------- Công cụ ----------
  const LUONG_OZ = 37.5 / 31.1034768;
  const latestOf = (n) => { const a = S.latest.find((x) => x.name === n); if (a) return a.y; const s = S.series.get(n); return s ? s.at(-1).y : null; };
  function initTools() {
    const setIf = (id, v) => { if (typeof v === 'number' && !$(id).dataset.touched) $(id).value = +v.toFixed(2); };
    setIf('t-xau', latestOf('Vàng thế giới')); setIf('t-fx', latestOf('USD/VND')); setIf('t-sjc', latestOf('Vàng SJC'));
    const names = chartAssets(); const cur = $('t-asset').value;
    $('t-asset').replaceChildren(...names.map((n) => { const o = mk('option', '', n); o.value = n; return o; }));
    if (names.includes(cur)) $('t-asset').value = cur; else if (names.includes('VN-Index')) $('t-asset').value = 'VN-Index';
    fillDates(); calcGold(); calcWhat(); calcFx('usd');
  }
  function fillDates() {
    const s = S.series.get($('t-asset').value) || [];
    const seen = new Map(); s.forEach((p) => { const k = fmtD(p.x); if (!seen.has(k)) seen.set(k, p); });
    const opts = [...seen.entries()].slice(0, -1);
    $('t-date').replaceChildren(...opts.map(([k], i) => { const o = mk('option', '', k); o.value = i; return o; }));
    $('t-date')._pts = opts.map(([, p]) => p);
  }
  function result(el, big, cls, rest) { const b = mk('b', cls || '', big); el.replaceChildren(b, ...rest.map((r) => mk('div', '', r))); }
  function calcGold() {
    const xau = +$('t-xau').value, fx = +$('t-fx').value, sjc = +$('t-sjc').value;
    if (!xau || !fx) return empty($('t-gold-out'), 'Nhập giá vàng và tỷ giá.');
    const qd = xau * LUONG_OZ * fx / 1e6;
    if (!sjc) return result($('t-gold-out'), d3.format(',.2f')(qd) + ' tr/lượng', '', ['Giá thế giới quy đổi.']);
    const diff = sjc - qd;
    result($('t-gold-out'), (diff >= 0 ? 'Đắt hơn ' : 'Rẻ hơn ') + d3.format(',.2f')(Math.abs(diff)) + ' tr/lượng', diff > 0 ? 'down' : 'up',
      ['Thế giới quy đổi: ' + d3.format(',.2f')(qd) + ' tr/lượng', 'Chênh lệch ' + d3.format('.1%')(diff / qd) + ' so với giá thế giới']);
  }
  function calcWhat() {
    const pts = $('t-date')._pts || []; const p0 = pts[+$('t-date').value]; const s = S.series.get($('t-asset').value);
    const amt = +$('t-amt').value;
    if (!p0 || !s || !amt) return empty($('t-what-out'), 'Chưa đủ dữ liệu cho tài sản này.');
    const p1 = s.at(-1); const r = p1.y / p0.y - 1; const val = amt * (1 + r);
    result($('t-what-out'), d3.format(',.2f')(val) + ' triệu đồng', r > 0 ? 'up' : r < 0 ? 'down' : '',
      [(r >= 0 ? 'Lãi ' : 'Lỗ ') + d3.format(',.2f')(Math.abs(val - amt)) + ' triệu (' + fmtPct(r) + ')', 'Giá ' + fmtNum(p0.y) + ' → ' + fmtNum(p1.y) + ' ' + p1.u + ' (' + fmtD(p1.x) + ')']);
  }
  function calcFx(from) {
    const fx = +$('t-fx').value; if (!fx) return empty($('t-fx-out'), 'Nhập tỷ giá ở ô vàng.');
    if (from === 'usd') $('t-vnd').value = Math.round((+$('t-usd').value || 0) * fx); else $('t-usd').value = +((+$('t-vnd').value || 0) / fx).toFixed(2);
    result($('t-fx-out'), d3.format(',.2f')(+$('t-usd').value || 0) + ' USD = ' + fmtVnd(+$('t-vnd').value || 0) + ' ₫', '', ['Tỷ giá: ' + fmtVnd(fx) + ' ₫/USD']);
  }
  ['t-xau', 't-sjc'].forEach((id) => $(id).addEventListener('input', () => { $(id).dataset.touched = 1; calcGold(); }));
  $('t-fx').addEventListener('input', () => { $('t-fx').dataset.touched = 1; calcGold(); calcFx('usd'); });
  $('t-asset').addEventListener('change', () => { fillDates(); calcWhat(); });
  $('t-date').addEventListener('change', calcWhat); $('t-amt').addEventListener('input', calcWhat);
  $('t-usd').addEventListener('input', () => calcFx('usd')); $('t-vnd').addEventListener('input', () => calcFx('vnd'));

  // ---------- Sổ dự báo (tab Dự báo) ----------
  let fcF = 'all', fcN = 10;
  function renderForecasts() {
    const f = S.fc.map((r) => ({ ma: r['Mã'], chu_de: r['Chủ đề'], du_bao: r['Dự báo'], p: num(r['Xác suất']), han: dt(r['Hạn kiểm tra']), kq: r['Kết quả'], cham: dt(r['Ngày chấm']), gc: r['Ghi chú khi chấm'] }));
    const graded = f.filter((r) => (r.kq === 'Đúng' || r.kq === 'Sai') && typeof r.p === 'number');
    const right = graded.filter((r) => r.kq === 'Đúng').length;
    const pending = f.filter((r) => r.kq === 'Chưa đến hạn' || !r.kq);
    const brier = graded.length ? d3.mean(graded, (r) => (r.p - (r.kq === 'Đúng' ? 1 : 0)) ** 2) : null;
    $('k-rate').textContent = graded.length ? fmtP(right / graded.length) : '—';
    $('k-rate-note').textContent = `${right} đúng / ${graded.length} đã chấm (gồm dự báo thử nghiệm)`;
    $('k-brier').textContent = brier === null ? '—' : d3.format('.3f')(brier);
    const bk = brier === null ? null : brier < 0.24 ? 'tot' : brier <= 0.26 ? 'ngang' : 'kem';
    $('k-brier').className = 'big ' + ({ tot: 'up', kem: 'down' }[bk] || '');
    $('k-brier-note').textContent = { tot: 'Tốt hơn đoán mò (0,25)', ngang: 'Xấp xỉ đoán mò (0,25)', kem: 'Kém hơn đoán mò (0,25)' }[bk] || 'Càng thấp càng tốt';
    $('k-wait').textContent = pending.length;
    const nx = pending.filter((r) => r.han).sort((a, b) => a.han - b.han)[0];
    $('k-wait-note').textContent = nx ? 'Gần nhất: ' + fmtD(nx.han) : 'Chấm khi đến hạn';

    // chờ chấm
    if (!pending.length) empty($('pending'), 'Không có dự báo nào đang chờ.');
    else $('pending').replaceChildren(...pending.slice().sort((a, b) => (a.han || 0) - (b.han || 0)).map((r) => {
      const it = mk('div', 'pend-item'); const top = mk('div', 'pend-top');
      const days = r.han ? Math.ceil((r.han - Date.now()) / 864e5) : null;
      top.append(mk('span', 'tag', r.chu_de || '—'), mk('span', '', 'Hạn ' + fmtD(r.han) + (days !== null ? (days > 0 ? ' · còn ' + days + ' ngày' : ' · đến hạn') : '')));
      const bar = mk('div', 'pbar'); const s = mk('span'); s.style.width = ((r.p || 0) * 100) + '%'; bar.appendChild(s);
      it.append(top, mk('div', 'pend-txt', r.du_bao), bar, mk('div', 'pend-p', 'Xác suất bản tin đưa ra: ' + fmtP(r.p)));
      return it;
    }));

    // theo tài sản
    const by = d3.rollups(graded, (a) => [a.filter((r) => r.kq === 'Đúng').length, a.length], (r) => r.chu_de || 'Khác').sort((a, b) => b[1][1] - a[1][1]);
    if (!by.length) empty($('by-asset')); else $('by-asset').replaceChildren(...by.map(([n, [ok, all]]) => {
      const row = mk('div', 'ba-row'); const bar = mk('div', 'ba-bar'); const s = mk('span'); s.style.width = (ok / all * 100) + '%'; bar.appendChild(s);
      row.append(mk('span', '', n), bar, mk('span', 'num', ok + '/' + all)); row.title = n + ': đúng ' + fmtP(ok / all); return row;
    }));
    const gs = graded.filter((r) => r.cham).sort((a, b) => a.cham - b.cham);
    $('streak').replaceChildren(...gs.map((r) => { const i = mk('i', r.kq === 'Đúng' ? 'ok' : ''); i.title = fmtD(r.cham) + ' · ' + r.chu_de + ' · ' + r.kq; return i; }));

    // đã chấm
    const done = f.filter((r) => r.kq && r.kq !== 'Chưa đến hạn').reverse();
    const topics = [...new Set(done.map((r) => r.chu_de).filter(Boolean))];
    chips($('fc-filter'), [['all', 'Tất cả'], ...topics.map((t) => [t, t])], fcF, (v) => { fcF = v; fcN = 10; renderForecasts(); });
    const fl = done.filter((r) => fcF === 'all' || r.chu_de === fcF);
    $('graded').replaceChildren(...fl.slice(0, fcN).map((r) => {
      const tr = mk('tr'); const td = mk('td'); td.appendChild(document.createTextNode(r.du_bao)); if (r.gc) td.appendChild(mk('div', 'note', r.gc));
      tr.append(mk('td', '', fmtD(r.cham)), td, mk('td', 'num', fmtP(r.p)), (() => { const c = mk('td'); c.appendChild(mk('span', 'res ' + (r.kq === 'Đúng' ? 'up' : r.kq === 'Sai' ? 'down' : ''), r.kq)); return c; })());
      return tr;
    }));
    $('fc-more').hidden = fl.length <= fcN;

    // diễn biến tích lũy
    const el = $('track');
    if (!gs.length) return empty(el);
    const pts = []; let n = 0, ok = 0, b = 0;
    gs.forEach((r) => { const yv = r.kq === 'Đúng' ? 1 : 0; n++; ok += yv; b += (r.p - yv) ** 2; const key = fmtD(r.cham); const row = { key, x: r.cham, a: ok / n, b: b / n, n }; if (pts.length && pts.at(-1).key === key) pts[pts.length - 1] = row; else pts.push(row); });
    el.replaceChildren();
    const w = el.clientWidth || 600, h = 240, m = { t: 12, r: 16, b: 28, l: 44 };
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
    const tip = mk('div', 'tip'); tip.hidden = true; el.appendChild(tip);
    svg.on('pointermove', (ev) => {
      const [mx] = d3.pointer(ev); const p = pts[d3.leastIndex(pts, (q) => Math.abs(x(q.x) - mx))]; if (!p) return;
      tip.replaceChildren(mk('b', '', p.key), mk('div', '', p.n + ' dự báo · đúng ' + fmtP(p.a)), mk('div', '', 'Brier ' + d3.format('.3f')(p.b)));
      tip.hidden = false; tip.style.left = Math.min(Math.max(0, x(p.x) - 70), w - tip.offsetWidth) + 'px'; tip.style.top = Math.max(0, y(p.a) - 70) + 'px';
    }).on('pointerleave', () => { tip.hidden = true; });
  }
  $('fc-more').addEventListener('click', () => { fcN += 15; renderForecasts(); });

  // ---------- Tâm lý + lưu trữ (tab Bản tin) ----------
  const MOODS = [['all', 'Tất cả'], ['pos', 'Tích cực'], ['neu', 'Trung tính'], ['neg', 'Tiêu cực']];
  const moodK = (s) => (s > 0 ? 'pos' : s < 0 ? 'neg' : 'neu');
  let aF = 'all';
  const newsList = () => S.news.map((r, i) => ({ i, d: dt(r['Thời điểm']), phien: r['Phiên'], tl: r['Tâm lý thị trường'], s: num(r['Điểm tâm lý (-2 đến 2)']), pts: String(r['Điểm chính'] || '').split(' | ').filter(Boolean), sk: r['Sự kiện sắp tới'] }));
  function renderMoodAndGauge() {
    const L = newsList(); const last = L.at(-1);
    gauge(last && typeof last.s === 'number' ? last.s : null);
    $('mood-text').textContent = last ? (last.tl || '—') : '—';
    if (last && typeof last.s === 'number') $('mood-text').style.color = css(last.s > 0 ? '--ok' : last.s < 0 ? '--bad' : '--warn');
    const el = $('mood-chart'); const data = L.filter((r) => typeof r.s === 'number' && r.d);
    if (!data.length) return empty(el);
    el.replaceChildren();
    const w = el.clientWidth || 600, h = 200, m = { t: 10, r: 8, b: 26, l: 30 };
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
      .attr('fill', (r) => css(r.s > 0 ? '--ok' : r.s < 0 ? '--bad' : '--warn')).style('cursor', 'pointer')
      .on('pointerenter', (ev, r) => { tip.replaceChildren(mk('b', '', fmtDT(r.d) + ' · ' + (r.phien || '')), mk('div', '', (r.tl || '') + ' (' + d3.format('+d')(r.s) + ')')); tip.hidden = false; tip.style.left = Math.min(Math.max(0, x(r.i) - 60), w - tip.offsetWidth) + 'px'; tip.style.top = '0px'; })
      .on('pointerleave', () => { tip.hidden = true; })
      .on('click', (ev, r) => { aF = 'all'; $('arch-q').value = ''; renderArchive(); const t = $('bt-' + r.i); if (t) { t.scrollIntoView({ block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } });
  }
  function gauge(s) {
    const el = $('gauge'); el.replaceChildren();
    const w = 220, h = 120, r = 92, cx = w / 2, cy = 108;
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Điểm tâm lý ' + (s === null ? 'chưa có' : s));
    const ang = (v) => -Math.PI / 2 + (v + 2) / 4 * Math.PI;
    const cols = ['--bad', '--bad', '--warn', '--ok', '--ok'];
    [-2, -1.2, -0.4, 0.4, 1.2].forEach((a, i) => svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('fill', css(cols[i])).attr('opacity', i === 0 || i === 4 ? 1 : 0.55)
      .attr('d', d3.arc().innerRadius(r - 16).outerRadius(r).startAngle(ang(a) + 0.02).endAngle(ang(a + 0.8) - 0.02)()));
    [['−2', -2], ['0', 0], ['+2', 2]].forEach(([t, v]) => { const a = ang(v); svg.append('text').attr('x', cx + Math.sin(a) * (r - 28)).attr('y', cy - Math.cos(a) * (r - 28) + 4).attr('text-anchor', 'middle').text(t); });
    if (s === null) return;
    const a = ang(Math.max(-2, Math.min(2, s)));
    svg.append('line').attr('x1', cx).attr('y1', cy).attr('x2', cx + Math.sin(a) * (r - 22)).attr('y2', cy - Math.cos(a) * (r - 22)).attr('stroke', css('--fg')).attr('stroke-width', 3).attr('stroke-linecap', 'round');
    svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 6).attr('fill', css('--fg'));
  }
  function renderArchive() {
    const q = $('arch-q').value.trim().toLowerCase();
    chips($('arch-filter'), MOODS, aF, (v) => { aF = v; renderArchive(); });
    const L = newsList().reverse().filter((r) => (aF === 'all' || (typeof r.s === 'number' && moodK(r.s) === aF)) && (!q || (r.pts.join(' ') + ' ' + (r.sk || '')).toLowerCase().includes(q)));
    const el = $('archive');
    if (!L.length) return empty(el, q ? 'Không tìm thấy bản tin nào có "' + q + '".' : 'Chưa có bản tin.');
    el.replaceChildren(...L.map((r) => {
      const it = mk('article', 'news-item' + (typeof r.s === 'number' ? ' m-' + moodK(r.s) : '')); it.id = 'bt-' + r.i;
      const t = mk('div', 'news-time'); t.append(mk('span', '', fmtDT(r.d))); if (r.phien) t.append(mk('span', 'tag', r.phien)); if (r.tl) t.append(mk('span', 'tag ' + (r.s > 0 ? 'tang' : r.s < 0 ? 'giam' : ''), r.tl));
      const ul = mk('ul', 'news-text'); r.pts.forEach((p) => { const li = mk('li'); hl(li, p, q); ul.appendChild(li); });
      it.append(t, ul);
      if (r.sk) { const s = mk('div', 'news-time'); hl(s, 'Sắp tới: ' + r.sk, q); it.appendChild(s); }
      return it;
    }));
  }
  function hl(el, text, q) {
    if (!q) { el.textContent = text; return; }
    const low = text.toLowerCase(); let i = 0, j;
    while ((j = low.indexOf(q, i)) >= 0) { el.append(document.createTextNode(text.slice(i, j)), mk('mark', '', text.slice(j, j + q.length))); i = j + q.length; }
    el.append(document.createTextNode(text.slice(i)));
  }
  $('arch-q').addEventListener('input', () => renderArchive());

  // ---------- Từ điển ----------
  const GLOSS = [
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
    ['Cổ phiếu trụ', 'Cổ phiếu có vốn hóa lớn, tăng hay giảm sẽ kéo cả chỉ số theo.'],
    ['Khối ngoại mua/bán ròng', 'Chênh lệch giữa tiền nhà đầu tư nước ngoài mua và bán. Mua ròng thường là tín hiệu tích cực.'],
    ['Thanh khoản', 'Lượng tiền giao dịch trong phiên. Giá tăng với thanh khoản lớn đáng tin hơn giá tăng khi ít người giao dịch.'],
    ['Giao dịch thỏa thuận', 'Giao dịch khối lớn giữa hai bên đã thống nhất giá từ trước, không phản ánh tâm lý số đông.'],
    ['ETF', 'Quỹ mô phỏng một chỉ số hoặc tài sản, mua bán như cổ phiếu. Dòng tiền vào/ra ETF Bitcoin là chỉ báo quan trọng.'],
    ['Chỉ số Sợ hãi – Tham lam', 'Thang 0–100 đo tâm lý thị trường tiền số. Dưới 25 là sợ hãi tột độ, trên 75 là tham lam tột độ.'],
    ['Chênh lệch giá vàng SJC', 'Khoản SJC đắt hơn giá vàng thế giới quy đổi. Chênh càng lớn, người mua SJC càng chịu rủi ro khi chênh lệch thu hẹp.'],
    ['Tỷ giá trung tâm', 'Mức tỷ giá USD/VND do Ngân hàng Nhà nước công bố mỗi ngày, làm gốc cho ngân hàng niêm yết giá.'],
    ['Điểm Brier', 'Thước đo độ chính xác của dự báo có xác suất. 0 là hoàn hảo, 0,25 tương đương đoán mò 50/50, càng thấp càng tốt.'],
    ['Kịch bản cơ sở', 'Kịch bản bản tin cho là dễ xảy ra nhất, kèm các dấu hiệu để biết khi nào nên đổi sang kịch bản khác.'],
  ];
  function renderGloss() {
    const q = $('gl-q').value.trim().toLowerCase();
    const L = GLOSS.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().includes(q));
    if (!L.length) return empty($('gloss'), 'Không có thuật ngữ phù hợp.');
    $('gloss').replaceChildren(...L.map(([t, d]) => { const g = mk('div', 'gl'); const p = mk('p'); hl(p, d, q); const b = mk('b'); hl(b, t, q); g.append(b, p); return g; }));
  }
  $('gl-q').addEventListener('input', renderGloss); renderGloss();

  // ---------- Chung ----------
  function chips(el, items, cur, fn) {
    el.replaceChildren(...items.map(([v, l]) => { const b = mk('button', 'chip' + (v === cur ? ' on' : ''), l); b.type = 'button'; b.onclick = () => fn(v); return b; }));
  }
  const filterGroup = (id, fn) => $(id).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; $(id).querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); fn(b.dataset.v); });
  filterGroup('sig-filter', (v) => { sigF = v; if (S.brief) renderSignals(); });
  filterGroup('why-filter', (v) => { whyF = v; if (S.brief) renderWhy(); });

  const fail = (ids) => (e) => { console.error(e); ids.forEach((id) => empty($(id), 'Không tải được dữ liệu, thử tải lại trang sau ít phút.')); };
  function renderPrices() { renderTiles(); renderChart(); initTools(); }
  function renderAll() {
    if (S.brief) renderBrief(S.brief);
    renderPrices(); if (S.fc.length) renderForecasts(); renderMoodAndGauge(); renderArchive();
  }
  async function load() {
    $('btn-refresh').classList.add('spin');
    const jobs = [
      getTab('trang').then((v) => {
        const raw = v[1] && v[1][0];
        if (!raw) { $('lead').textContent = 'Chưa có bản tin chi tiết. Bản tin tiếp theo sẽ cập nhật lúc 6h30 hoặc 20h45.'; return; }
        S.brief = JSON.parse(raw); renderBrief(S.brief);
      }).catch(fail(['points', 'signals', 'why', 'scenarios', 'events', 'quiz'])),
      Promise.all([getTab('so_lieu'), getTab('tong_ket').catch(() => [])]).then(([v, t]) => {
        S.prices = toRows(v); buildSeries(S.prices); S.latest = parseLatest(t); renderPrices();
      }).catch(fail(['tiles', 'ch-main'])),
      getTab('du_bao').then((v) => { S.fc = toRows(v); renderForecasts(); }).catch(fail(['track', 'pending'])),
      getTab('ban_tin').then((v) => { S.news = toRows(v); renderMoodAndGauge(); renderArchive(); }).catch(fail(['archive', 'mood-chart'])),
    ];
    await Promise.allSettled(jobs);
    $('btn-refresh').classList.remove('spin');
    $('fresh').textContent = 'Cập nhật ' + fmtHM(new Date());
  }
  load();

  // tự kiểm tra bản tin mới mỗi 5 phút
  setInterval(async () => {
    try {
      const v = await getTab('trang'); const raw = v[1] && v[1][0]; if (!raw) return;
      const nb = JSON.parse(raw);
      if (S.brief && nb.thoi_diem !== S.brief.thoi_diem) toast('Đã có bản tin mới.', 'Xem ngay', () => { load(); scrollTo(0, 0); });
    } catch (e) { /* bỏ qua */ }
    if (S.brief) $('lead-ago').textContent = '· ' + ago(dt(S.brief.thoi_diem));
  }, 5 * 60000);

  $('btn-refresh').addEventListener('click', () => load().then(() => toast('Đã tải dữ liệu mới nhất.')));
  $('btn-theme').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('bt.theme', document.documentElement.dataset.theme); } catch (e) { /* bỏ qua */ }
    renderAll();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!document.documentElement.dataset.theme) renderAll(); });
  $('btn-share').addEventListener('click', async () => {
    const text = S.brief ? S.brief.tieu_de : 'Bản tin kinh tế';
    const data = { title: 'Bản tin kinh tế', text, url: location.origin + location.pathname };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(text + '\n' + data.url); toast('Đã sao chép tiêu đề và đường dẫn.'); }
    } catch (e) { if (e.name !== 'AbortError') toast('Không chia sẻ được, hãy sao chép đường dẫn trên thanh địa chỉ.'); }
  });

  // thanh tiến độ, nút lên đầu, mục đang xem
  const onScroll = () => {
    const h = document.documentElement; const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
    $('progress').style.width = (p * 100) + '%'; $('to-top').hidden = h.scrollTop < 900;
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  $('to-top').addEventListener('click', () => scrollTo({ top: 0 }));
  const links = [...document.querySelectorAll('#nav a')];
  const secs = [...document.querySelectorAll('main section[id]')];
  let curSec = null, raf = 0;
  const spy = () => {
    raf = 0; const lim = innerHeight * 0.35;
    const s = secs.filter((x) => x.getBoundingClientRect().top < lim).pop(); const id = s ? s.id : null;
    if (id === curSec) return; curSec = id;
    links.forEach((a) => {
      const on = a.getAttribute('href') === '#' + id; a.classList.toggle('on', on);
      if (on) { const nav = $('nav'); nav.scrollTo({ left: a.offsetLeft - nav.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' }); }
    });
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(spy); }, { passive: true }); spy();

  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (Math.abs(window.innerWidth - lastW) < 40) return; lastW = window.innerWidth;
    if (S.series.size) renderChart(); if (S.fc.length) renderForecasts(); if (S.news.length) renderMoodAndGauge();
  });
})();
