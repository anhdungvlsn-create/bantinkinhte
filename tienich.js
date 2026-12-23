// Bản tin kinh tế – tiện ích dùng chung: cảnh báo giá, ô tìm nhanh, đối chiếu bản tin trước với giá thật.
(() => {
  const { $, mk, empty, store, num, dt, fmtNum, fmtVnd, fmtPct, fmtP, fmtD, fmtDM, fmtHM, vnParts, THU_NGAN, toast, updown, arrow, A, S, DAY, today, series, priceAt, lastPrice } = BT;

  const bo = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  // đọc số kiểu Việt Nam lẫn kiểu Anh: 1.650,07 · 1650,07 · 1650.07 · 4.150
  function parseSo(s) {
    let t = String(s || '').trim().replace(/\s/g, ''); if (!t) return null;
    const c = t.lastIndexOf(','), d = t.lastIndexOf('.');
    if (c >= 0 && d >= 0) t = c > d ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (c >= 0) t = /^\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, '') : t.replace(',', '.');
    else if (d >= 0 && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = Number(t); return isFinite(n) ? n : null;
  }
  const soVN = (v) => (Math.abs(v) >= 1000 ? d3.format(',.2~f')(v) : d3.format(',.4~f')(v));

  // giá hiện tại của một tài sản (khóa trong S.L) hoặc mã cổ phiếu Việt Nam
  function cur(k) {
    const l = S.L[k];
    if (l && typeof l.price === 'number') return { p: l.price, c: l.chg, n: (A[k] && A[k].n) || l.n || k, f: fmtNum, unit: l.unit || '' };
    const st = BT.stock && BT.stock(k);
    if (st && typeof st.gia === 'number' && st.gia > 0) return { p: st.gia, c: st.chg, n: k + (st.ten && st.ten !== k ? ' – ' + st.ten : ''), f: fmtVnd, unit: 'đồng', stock: true };
    return null;
  }

  // ======================= CẢNH BÁO GIÁ =======================
  // { id, k, n, kieu: 'tren' | 'duoi' | 'bien' | 'tin' | 'mh', v, on, luc (lúc báo), ngay (ngày đã báo, kiểu 'bien'), tao (ngày đặt, kiểu 'mh') }
  const KIEU = { tren: 'Giá lên tới', duoi: 'Giá xuống tới', bien: 'Biến động trong ngày quá', tin: 'Có tín hiệu Mua mạnh', mh: 'Có điểm mua theo mẫu hình' };
  // trạng thái mẫu hình của cổ phiếu (nen-gia.js), null khi chưa tải xong
  const ngOf = (k) => (BT.ngState ? BT.ngState(k) : null);
  const dayNow = () => Math.floor((Date.now() / 1000 + 7 * 3600) / 86400);
  // nhãn theo luật ở trang Chiến lược (tin-hieu.js), null khi chưa tải xong
  const thOf = (k) => (BT.thRate ? BT.thRate(k) : null);
  const isStock = (k) => /^[A-Z0-9]{3,4}$/.test(k) && !S.L[k];
  const getAl = () => store.get('canhbao', []);
  const setAl = (a) => { store.set('canhbao', a); renderAlerts(); };
  BT.alertsOn = (vnOnly) => getAl().some((a) => a.on && (!vnOnly || isStock(a.k)));
  const coTB = () => 'Notification' in window;

  function notify(title, body, k) {
    toast(title + '. ' + body, 'Xem', () => BT.openAsset(k));
    if (coTB() && Notification.permission === 'granted') {
      try { const n = new Notification(title, { body, tag: 'bt-' + k }); n.onclick = () => { focus(); BT.openAsset(k); n.close(); }; } catch (e) { /* điện thoại cần service worker, đã có thông báo trên trang */ }
    }
  }
  function checkAlerts() {
    const al = getAl(); let changed = false;
    al.forEach((a) => {
      if (!a.on) return; const c = cur(a.k); if (!c) return;
      const ten = a.n || c.n;
      if (a.kieu === 'tren' && c.p >= a.v) { a.on = false; a.luc = Date.now(); changed = true; notify(ten + ' đã lên ' + c.f(c.p), 'Chạm mốc bạn đặt: ' + c.f(a.v) + (c.unit ? ' ' + c.unit : '') + '.', a.k); }
      else if (a.kieu === 'duoi' && c.p <= a.v) { a.on = false; a.luc = Date.now(); changed = true; notify(ten + ' đã xuống ' + c.f(c.p), 'Chạm mốc bạn đặt: ' + c.f(a.v) + (c.unit ? ' ' + c.unit : '') + '.', a.k); }
      else if (a.kieu === 'tin') { const r = thOf(a.k); if (r && r.now === 'manh') { a.on = false; a.luc = Date.now(); changed = true; notify(ten + ' có tín hiệu Mua mạnh', 'RSI ' + Math.round(r.rsi) + ', dưới 30: bị bán quá mức. Mở hồ sơ để xem tín hiệu này từng đúng bao nhiêu.', a.k); } }
      else if (a.kieu === 'mh') { const g = ngOf(a.k); const e = g && g.moi.filter((m) => m.d >= (a.tao || 0)).pop(); if (e) { a.on = false; a.luc = Date.now(); changed = true; notify(ten + ': ' + BT.ngLoai[e.loai], 'Mở mục Nền giá ở trang Chiến lược để xem biểu đồ, điểm mua và mức cắt lỗ.', a.k); } }
      else if (a.kieu === 'bien' && typeof c.c === 'number' && Math.abs(c.c) >= a.v / 100 && a.ngay !== today()) { a.ngay = today(); a.luc = Date.now(); changed = true; notify(ten + (c.c > 0 ? ' tăng ' : ' giảm ') + fmtPct(c.c, 1) + ' hôm nay', 'Vượt ngưỡng biến động ' + soVN(a.v) + '% bạn đặt.', a.k); }
    });
    if (changed) setAl(al); else renderAlerts();
  }

  // hộp thoại đặt cảnh báo
  const dlg = $('al-dlg');
  function openAlert(k) {
    const c = cur(k); if (!c) return toast('Chưa có giá của ' + k + ', thử lại sau ít phút.');
    let kieu = 'tren';
    const body = $('al-body'); body.replaceChildren();
    body.append(mk('h2', '', 'Cảnh báo giá: ' + c.n), mk('p', 'muted', 'Giá hiện tại ' + c.f(c.p) + (c.unit ? ' ' + c.unit : '') + (typeof c.c === 'number' ? ' (' + fmtPct(c.c) + ' hôm nay)' : '') + '.'));
    const seg = mk('div', 'seg al-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Loại cảnh báo');
    const lab = mk('label', 'al-lab'); const lt = mk('span', '', ''); const inp = mk('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off'; lab.append(lt, inp);
    const hint = mk('p', 'note', '');
    const goi = (v) => {
      kieu = v; seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
      lab.hidden = v === 'tin' || v === 'mh';
      if (v === 'tin' || v === 'mh') { ghi(); return; }
      if (v === 'bien') { lt.textContent = 'Báo khi tăng hoặc giảm quá (%)'; inp.value = '3'; }
      else { lt.textContent = (v === 'tren' ? 'Báo khi giá lên tới' : 'Báo khi giá xuống tới') + (c.unit ? ' (' + c.unit + ')' : ''); const t = c.p * (v === 'tren' ? 1.03 : 0.97); const r = c.stock ? Math.round(t / 100) * 100 : +t.toPrecision(4); inp.value = soVN(r); }
      ghi();
    };
    const ghi = () => {
      if (kieu === 'mh') { hint.textContent = 'Báo một lần khi cổ phiếu có điểm mua mới: bùng nổ khỏi nền, bật lên sau test, vượt điểm mua VCP hoặc cốc tay cầm, phá hộp Darvas, hoặc pocket pivot (mục Nền giá ở trang Chiến lược). Trang kiểm tra mỗi 30 phút, theo giá đóng cửa của phiên.'; return; }
      if (kieu === 'tin') { const r = thOf(k); hint.textContent = 'Báo một lần khi RSI 14 phiên xuống dưới 30 (luật tín hiệu Mua mạnh ở trang Chiến lược), rồi tự tắt.' + (r ? ' RSI hiện tại ' + Math.round(r.rsi) + '.' : ''); return; }
      const v = parseSo(inp.value);
      if (v === null || v <= 0) { hint.textContent = 'Nhập một số lớn hơn 0, ví dụ 1.650,5.'; return; }
      hint.textContent = kieu === 'bien' ? 'Mỗi ngày báo tối đa một lần.' : 'Cách giá hiện tại ' + fmtPct(v / c.p - 1, 1) + '. Báo một lần rồi tự tắt.';
      if (kieu === 'tren' && v <= c.p) hint.textContent = 'Mốc này thấp hơn giá hiện tại nên sẽ báo ngay. Bạn có muốn chọn "Giá xuống tới"?';
      if (kieu === 'duoi' && v >= c.p) hint.textContent = 'Mốc này cao hơn giá hiện tại nên sẽ báo ngay. Bạn có muốn chọn "Giá lên tới"?';
    };
    Object.entries(KIEU).filter(([v]) => v !== 'mh' || c.stock).forEach(([v, l]) => { const b = mk('button', '', l.replace(' trong ngày quá', ' trong ngày').replace('Có tín hiệu', 'Tín hiệu').replace('Có điểm mua theo mẫu hình', 'Mẫu hình')); b.type = 'button'; b.dataset.v = v; b.onclick = () => goi(v); seg.appendChild(b); });
    inp.addEventListener('input', ghi);
    const act = mk('div', 'al-act'); const ok = mk('button', 'btn', 'Lưu cảnh báo'); ok.type = 'submit'; const huy = mk('button', 'btn ghost', 'Hủy'); huy.type = 'button'; huy.onclick = () => dlg.close();
    act.append(huy, ok);
    body.append(seg, lab, hint, act, mk('p', 'note', 'Trang kiểm tra giá mỗi phút khi đang mở, kể cả khi bạn chuyển sang tab khác. Đóng hẳn trang thì không báo được. Cảnh báo lưu trên máy này.'));
    $('al-form').onsubmit = (e) => {
      const noV = kieu === 'tin' || kieu === 'mh';
      e.preventDefault(); const v = noV ? 0 : parseSo(inp.value); if (!noV && (v === null || v <= 0)) { inp.focus(); return; }
      const al = getAl(); al.push(Object.assign({ id: Date.now().toString(36), k, n: c.n, kieu, v, on: true }, kieu === 'mh' ? { tao: dayNow() } : {})); setAl(al); dlg.close();
      if (kieu === 'mh') BT.need('hom-nay').then(() => BT.ngRefresh && BT.ngRefresh()).catch(() => {});
      toast('Đã lưu cảnh báo cho ' + c.n + '.');
      if (coTB() && Notification.permission === 'default') Notification.requestPermission().then(renderAlerts);
      checkAlerts();
    };
    goi(kieu); dlg.showModal(); inp.focus(); inp.select();
  }
  BT.openAlert = openAlert;
  // nút trong hồ sơ tài sản
  BT.alertBtn = (k) => { const b = mk('button', 'btn ghost small al-btn', 'Đặt cảnh báo giá'); b.type = 'button'; b.onclick = () => openAlert(k); return b; };

  function renderAlerts() {
    const el = $('alerts'); if (!el) return;
    const al = getAl();
    $('al-note').replaceChildren();
    if (!al.length) {
      el.replaceChildren(mk('div', 'empty', 'Chưa có cảnh báo nào. Bấm "+ Thêm" rồi chọn tài sản hoặc mã cổ phiếu, ví dụ: báo khi vàng SJC xuống dưới một mức giá, hoặc khi VN-Index giảm quá 2% trong ngày.'));
      return;
    }
    el.replaceChildren(...al.map((a) => {
      const c = cur(a.k); const r = mk('div', 'al-row' + (a.on ? '' : ' off'));
      const f = c ? c.f : fmtNum;
      const left = mk('div', 'al-main');
      const nm = mk('button', 'al-name', a.n || a.k); nm.type = 'button'; nm.onclick = () => BT.openAsset(a.k);
      const dk = a.kieu === 'mh' ? 'Khi có điểm mua theo mẫu hình (bùng nổ, test, VCP, cốc, Darvas, pocket pivot)' : a.kieu === 'tin' ? 'Khi có tín hiệu Mua mạnh (RSI dưới 30)' : a.kieu === 'bien' ? 'Biến động trong ngày quá ' + soVN(a.v) + '%' : KIEU[a.kieu] + ' ' + f(a.v);
      left.append(nm, mk('span', 'muted small', dk));
      const st = mk('div', 'al-st');
      if (c) {
        st.append(mk('b', '', f(c.p)));
        if (a.kieu === 'bien') st.append(mk('span', 'small ' + updown(c.c), typeof c.c === 'number' ? arrow(c.c) + ' ' + fmtPct(c.c, 1) + ' hôm nay' : ''));
        else if (a.kieu === 'tin') { const r = thOf(a.k); if (r) st.append(mk('span', 'muted small', 'RSI hiện ' + Math.round(r.rsi))); }
        else if (a.kieu === 'mh') { const g = ngOf(a.k); if (g) st.append(mk('span', 'muted small', g.out.length ? BT.ngStage[g.out[0].st] : 'Chưa có mẫu hình')); }
        else if (a.on) st.append(mk('span', 'muted small', 'còn cách ' + fmtPct(a.v / c.p - 1, 1)));
      }
      if (a.luc) st.append(mk('span', 'small al-fired', 'Đã báo ' + fmtHM(new Date(a.luc)) + ' ' + fmtDM(new Date(a.luc))));
      const tools = mk('div', 'al-tools');
      if (!a.on) { const b = mk('button', 'chip', 'Bật lại'); b.type = 'button'; b.onclick = () => { const L = getAl(); const x = L.find((y) => y.id === a.id); if (x) { x.on = true; x.luc = null; } setAl(L); checkAlerts(); }; tools.appendChild(b); }
      const del = mk('button', 'icon-btn al-del', '✕'); del.type = 'button'; del.title = 'Xóa cảnh báo'; del.setAttribute('aria-label', 'Xóa cảnh báo ' + (a.n || a.k));
      del.onclick = () => setAl(getAl().filter((y) => y.id !== a.id)); tools.appendChild(del);
      r.append(left, st, tools); return r;
    }));
    if (coTB() && Notification.permission === 'default') {
      const b = mk('button', 'btn ghost small', 'Bật thông báo của trình duyệt'); b.type = 'button'; b.onclick = () => Notification.requestPermission().then(renderAlerts);
      $('al-note').append(mk('span', '', 'Bật thông báo để được báo cả khi đang mở tab khác. '), b);
    } else if (coTB() && Notification.permission === 'denied') $('al-note').textContent = 'Trình duyệt đang chặn thông báo của trang này, cảnh báo chỉ hiện trong trang. Mở cài đặt trang web (biểu tượng ổ khóa) để cho phép.';
    else $('al-note').textContent = 'Kiểm tra mỗi phút khi trang đang mở. Cảnh báo lưu trên máy này.';
  }
  $('al-add').addEventListener('click', () => openSearch('alert'));

  // ======================= DANH MỤC THEO DÕI =======================
  // danh sách khóa tài sản hoặc mã cổ phiếu, lưu trên máy này
  const getW = () => store.get('theodoi', []);
  const setW = (w) => { store.set('theodoi', w); renderWatch(); document.querySelectorAll('.w-btn').forEach((b) => wBtnText(b)); };
  BT.watchHas = (k) => getW().includes(k);
  BT.watchAdd = (k) => { const w = getW(); if (!w.includes(k)) { w.push(k); setW(w); toast('Đã thêm ' + ((cur(k) || {}).n || k) + ' vào danh mục theo dõi.'); } };
  const watchDel = (k) => setW(getW().filter((x) => x !== k));
  const wBtnText = (b) => { const on = BT.watchHas(b.dataset.k); b.textContent = on ? '★ Đang theo dõi' : '☆ Theo dõi'; b.classList.toggle('on', on); };
  BT.watchBtn = (k) => { const b = mk('button', 'btn ghost small w-btn'); b.type = 'button'; b.dataset.k = k; b.onclick = () => (BT.watchHas(k) ? watchDel(k) : BT.watchAdd(k)); wBtnText(b); return b; };
  const GOI_Y = ['vnindex', 'sjc', 'btc', 'FPT', 'VCB'];
  function renderWatch() {
    const el = $('watch'); if (!el) return;
    const w = getW();
    if (!w.length) {
      const box = mk('div', 'empty w-empty'); box.append(mk('span', '', 'Chưa theo dõi gì. Bấm "+ Thêm", hoặc thêm nhanh: '));
      GOI_Y.forEach((k) => { const c = cur(k); const b = mk('button', 'chip', c ? c.n.split(' – ')[0] : k); b.type = 'button'; b.onclick = () => BT.watchAdd(k); box.appendChild(b); });
      el.replaceChildren(box); return;
    }
    const LB = window.KTTinHieu ? Object.fromEntries(KTTinHieu.LABELS.map((l) => [l.id, l])) : {};
    el.replaceChildren(...w.map((k, i) => {
      const c = cur(k); const r = BT.thRate ? BT.thRate(k) : null;
      const row = mk('div', 'al-row w-row');
      const left = mk('div', 'al-main');
      const nm = mk('button', 'al-name', c && !c.stock ? c.n : k); nm.type = 'button'; nm.onclick = () => BT.openAsset(k); if (c) nm.title = c.n;
      const sig = mk('span', 'small');
      if (r && r.now && LB[r.now]) sig.append(mk('b', LB[r.now].cls, LB[r.now].ten), document.createTextNode(' · RSI ' + Math.round(r.rsi)));
      else sig.append(mk('span', 'muted', !BT.thRate ? '' : isStock(k) ? 'Đang tính tín hiệu…' : 'Không có lịch sử giá để tính tín hiệu'));
      const g = isStock(k) ? ngOf(k) : null;
      if (g && g.out.length) { const o = g.out[0]; sig.append(document.createTextNode(' · '), mk('span', o.st === 'nen' || o.st === 'vcp' || o.st === 'coc' || o.st === 'hop' ? 'muted' : 'up', BT.ngStage[o.st])); sig.title = BT.ngDetail(o); }
      left.append(nm, sig);
      const st = mk('div', 'al-st');
      if (c) st.append(mk('b', '', c.f(c.p)), mk('span', 'small ' + updown(c.c), typeof c.c === 'number' ? arrow(c.c) + ' ' + fmtPct(c.c, 1) + ' hôm nay' : ''));
      else st.append(mk('span', 'muted small', 'Chưa có giá'));
      const tools = mk('div', 'al-tools');
      const up = mk('button', 'icon-btn al-del', '↑'); up.type = 'button'; up.title = 'Đưa lên trên'; up.disabled = i === 0;
      up.onclick = () => { const L = getW(); [L[i - 1], L[i]] = [L[i], L[i - 1]]; setW(L); };
      const del = mk('button', 'icon-btn al-del', '✕'); del.type = 'button'; del.title = 'Bỏ theo dõi'; del.setAttribute('aria-label', 'Bỏ theo dõi ' + (c ? c.n : k)); del.onclick = () => watchDel(k);
      tools.append(up, del); row.append(left, st, tools); return row;
    }));
  }
  if ($('w-add')) $('w-add').addEventListener('click', () => openSearch('watch'));

  // ======================= Ô TÌM NHANH =======================
  const pal = $('pal'), pq = $('pal-q'), pres = $('pal-res');
  let mode = 'go', items = [], shown = [], sel = 0;
  const NHOM = ['Trang', 'Tài sản', 'Cổ phiếu', 'Sự kiện', 'Thuật ngữ'];
  const PHO_BIEN = ['vnindex', 'sjc', 'xau', 'usdvnd', 'btc', 'spx'];
  const goHash = (h) => { if (BT.unfold) BT.unfold(document.getElementById(h)); if (location.hash === '#' + h) { const e = document.getElementById(h); if (e) e.scrollIntoView(); else scrollTo(0, 0); } else location.hash = h; };

  const chon = (k) => (mode === 'alert' ? openAlert(k) : mode === 'watch' ? BT.watchAdd(k) : BT.openAsset(k));
  const TITLE = { alert: ['Thêm cảnh báo giá', 'Chọn tài sản hoặc mã cổ phiếu để đặt cảnh báo…'], watch: ['Thêm vào danh mục theo dõi', 'Chọn tài sản hoặc mã cổ phiếu để theo dõi…'], go: ['Tìm nhanh', 'Tìm tài sản, mã cổ phiếu, sự kiện, thuật ngữ…'] };

  function buildIndex() {
    const out = [];
    const asset = (k, x) => {
      const n = (A[k] && A[k].n) || x.n || k; const pf = BT.PROF && BT.PROF[k];
      out.push({ g: 'Tài sản', k, t: n, s: [BT.GNAME && BT.GNAME[x.g], typeof x.price === 'number' ? fmtNum(x.price) + (typeof x.chg === 'number' ? ' · ' + fmtPct(x.chg) : '') : ''].filter(Boolean).join(' · '),
        code: bo((A[k] && A[k].s) || x.s || k), key: bo([n, k, x.s, x.n, pf && (pf.kw || []).join(' ')].join(' ')), pop: PHO_BIEN.indexOf(k), go: () => chon(k) });
    };
    Object.entries(S.L).forEach(([k, x]) => { if (typeof x.price === 'number') asset(k, x); });
    (S.vnList || []).forEach((x) => {
      if (!x.gia) return;
      out.push({ g: 'Cổ phiếu', k: x.ma, t: x.ma + (x.ten && x.ten !== x.ma ? ' – ' + x.ten : ''), s: ['HOSE', 'HNX', 'UPCoM'][x.san] + ' · ' + fmtVnd(x.gia) + (typeof x.chg === 'number' ? ' · ' + fmtPct(x.chg) : ''),
        code: bo(x.ma), key: bo(x.ma + ' ' + (x.ten || '')), vol: x.gt || 0, go: () => chon(x.ma) });
    });
    if (mode !== 'go') return out;
    document.querySelectorAll('#tabs a').forEach((a) => out.push({ g: 'Trang', t: a.textContent.trim(), s: 'Trang', key: bo(a.textContent), pop: 0, go: () => goHash(a.getAttribute('href').slice(1)) }));
    document.querySelectorAll('#subtabs a').forEach((a) => out.push({ g: 'Trang', t: 'Thị trường › ' + a.textContent.trim(), s: 'Mục', key: bo('thi truong ' + a.textContent), go: () => goHash(a.getAttribute('href').slice(1)) }));
    const VT = { 'hom-nay': 'Hôm nay', 'thi-truong': 'Thị trường', 'chien-luoc': 'Chiến lược', 'su-kien': 'Sự kiện', hoc: 'Học' };
    document.querySelectorAll('.view .block-head h2').forEach((h, i) => {
      const t = h.textContent.trim(); if (!t) return;
      if (!h.id) h.id = 'muc-' + bo(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + i;
      const v = h.closest('.view').dataset.v; const pane = h.closest('.pane'); const sb = pane && document.querySelector('#subtabs a[data-s="' + pane.dataset.s + '"]');
      out.push({ g: 'Trang', t, s: VT[v] + (sb ? ' › ' + sb.textContent.trim() : ''), key: bo(t), go: () => goHash(h.id) });
    });
    const now = Date.now();
    (BT.events ? BT.events() : []).filter((e) => +e.d > now - 6 * 3600e3 && +e.d < now + 45 * DAY).forEach((e) => {
      out.push({ g: 'Sự kiện', t: e.ten, s: THU_NGAN[vnParts(e.d).weekday] + ' ' + fmtHM(e.d) + ' ' + fmtDM(e.d) + (e.lon ? ' · quan trọng' : ''), key: bo(e.ten + ' ' + (e.ma || '')), go: () => goHash('su-kien') });
    });
    (BT.GLOSS || []).forEach(([t, d]) => out.push({ g: 'Thuật ngữ', t, s: d.length > 90 ? d.slice(0, 88) + '…' : d, key: bo(t), key2: bo(d), go: () => BT.need('hoc').then(() => { goHash('hoc'); const q = $('gl-q'); q.value = t; q.dispatchEvent(new Event('input')); setTimeout(() => q.scrollIntoView({ block: 'start' }), 60); }) }));
    return out;
  }

  function score(it, q) {
    if (!q) return it.g === 'Trang' && it.pop === 0 ? 50 : it.pop >= 0 ? 40 - it.pop : 0;
    let s = 0;
    if (it.code && it.code === q) s = 100;
    else if (bo(it.t).startsWith(q)) s = 70;
    else if (it.code && it.code.startsWith(q)) s = 65;
    else if ((' ' + bo(it.t)).includes(' ' + q)) s = 50;
    else if (bo(it.t).includes(q)) s = 35;
    else if (it.key.includes(q)) s = 20;
    else if (it.key2 && q.length >= 3 && it.key2.includes(q)) s = 8;
    if (s && it.vol) s += Math.min(9, Math.log10(1 + it.vol / 1e9) * 3); // cổ phiếu giao dịch nhiều xếp trước
    if (s && it.pop >= 0) s += 6;
    return s;
  }
  function renderRes() {
    const q = bo(pq.value.trim());
    const sc = items.map((it) => [it, score(it, q)]).filter((x) => x[1] > 0);
    const per = q ? (mode === 'alert' ? 10 : 6) : 8;
    shown = [];
    NHOM.forEach((g) => { sc.filter((x) => x[0].g === g).sort((a, b) => b[1] - a[1]).slice(0, per).forEach((x) => shown.push(x[0])); });
    if (q) shown.sort((a, b) => score(b, q) - score(a, q) || NHOM.indexOf(a.g) - NHOM.indexOf(b.g));
    sel = 0;
    if (!shown.length) { pres.replaceChildren(mk('div', 'empty', q ? 'Không thấy kết quả cho "' + pq.value.trim() + '".' : 'Đang chờ dữ liệu…')); return; }
    let lastG = null; const nodes = [];
    shown.forEach((it, i) => {
      if (!q && it.g !== lastG) { nodes.push(mk('div', 'pal-g', it.g)); lastG = it.g; }
      const b = mk('button', 'pal-it' + (i === sel ? ' on' : '')); b.type = 'button'; b.id = 'pal-o' + i; b.setAttribute('role', 'option');
      b.append(mk('span', 'pal-t', it.t), mk('span', 'pal-s', (q ? it.g + ' · ' : '') + (it.s || '')));
      b.onclick = () => pick(i); b.onpointermove = () => mark(i);
      nodes.push(b);
    });
    pres.replaceChildren(...nodes); mark(0);
  }
  function mark(i) {
    sel = i; pres.querySelectorAll('.pal-it').forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
    const b = $('pal-o' + i); if (b) { b.scrollIntoView({ block: 'nearest' }); pq.setAttribute('aria-activedescendant', b.id); }
  }
  function pick(i) { const it = shown[i]; if (!it) return; pal.close(); it.go(); }
  function openSearch(m) {
    mode = m || 'go';
    pq.placeholder = (TITLE[mode] || TITLE.go)[1];
    $('pal-title').textContent = (TITLE[mode] || TITLE.go)[0];
    pq.value = ''; items = buildIndex(); renderRes();
    if (!pal.open) pal.showModal(); pq.focus();
    if (mode === 'go' && !BT.GLOSS) BT.need('hoc').then(() => { if (pal.open && mode === 'go') { items = buildIndex(); renderRes(); } }).catch(() => {});
  }
  BT.openSearch = openSearch;
  pq.addEventListener('input', renderRes);
  pq.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(shown.length - 1, sel + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, sel - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); pal.close(); }
  });
  pal.addEventListener('click', (e) => { if (e.target === pal) pal.close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  $('btn-search').addEventListener('click', () => openSearch('go'));
  addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) {
      if (pal.open || dlg.open) return; e.preventDefault(); openSearch('go');
    }
  });

  // ======================= BẢN TIN TRƯỚC NÓI GÌ, GIÁ ĐI RA SAO =======================
  const SIG_KEY = { 'VN-Index': 'vnindex', 'Vàng': 'xau', 'Bạc': 'xag', Bitcoin: 'btc', 'Mỹ & Nvidia': 'spx', 'USD/VND': 'usdvnd' };
  const LIGHT = { xanh: 'Thuận lợi', vang: 'Thận trọng', do: 'Rủi ro cao' };
  const VN_K = ['vnindex', 'vn30', 'usdvnd'];
  // lưu đèn của từng bản tin trên máy để lần sau đối chiếu (bản tin chỉ có bản mới nhất)
  function saveSnap() {
    const b = S.brief; if (!b || !b.thoi_diem || !b.tin_hieu) return;
    const sn = store.get('den_cu', {});
    sn[b.thoi_diem] = Object.fromEntries(b.tin_hieu.map((s) => [s.nhom, s.den]));
    const keys = Object.keys(sn).sort((a, c) => (dt(a) || 0) - (dt(c) || 0));
    keys.slice(0, Math.max(0, keys.length - 6)).forEach((k) => delete sn[k]);
    store.set('den_cu', sn);
  }
  function snapAt(d) {
    const sn = store.get('den_cu', {});
    const hit = Object.keys(sn).map((k) => [k, dt(k)]).filter((x) => x[1] && Math.abs(x[1] - d) < 3 * 3600e3).sort((a, b) => Math.abs(a[1] - d) - Math.abs(b[1] - d))[0];
    return hit ? sn[hit[0]] : null;
  }
  function renderRecap() {
    const el = $('recap'); if (!el) return;
    if (!S.news.length) return;
    const L = S.news.map((r) => ({ d: dt(r['Thời điểm']), phien: r['Phiên'], tl: r['Tâm lý thị trường'], s: num(r['Điểm tâm lý (-2 đến 2)']), pts: String(r['Điểm chính'] || '').split(' | ').filter(Boolean) })).filter((r) => r.d).sort((a, b) => a.d - b.d);
    const curT = S.brief && dt(S.brief.thoi_diem);
    const prev = curT ? [...L].reverse().find((r) => +r.d < +curT - 3600e3) : L.at(-2);
    if (!prev) return empty(el, 'Chưa có bản tin trước để đối chiếu.');
    const snap = snapAt(prev.d);
    const P = vnParts(prev.d); const D = Math.floor((+prev.d + 7 * 3600e3) / DAY);
    const out = [];
    const top = mk('div', 'rc-top');
    top.append(mk('span', 'tag', 'Bản tin ' + String(prev.phien || '').toLowerCase() + ' ' + fmtHM(prev.d) + ' ' + fmtDM(prev.d)));
    if (prev.tl) top.append(mk('span', 'tag ' + (prev.s > 0 ? 'tang' : prev.s < 0 ? 'giam' : ''), 'Tâm lý: ' + prev.tl + (typeof prev.s === 'number' ? ' (' + d3.format('+d')(prev.s).replace('-', '−') + ')' : '')));
    out.push(top);
    if (prev.pts[0]) out.push(mk('p', 'rc-say', '“' + prev.pts[0] + '”'));
    // giá từ đó đến nay, so với giá đóng cửa gần nhất trước giờ ra bản tin
    const rows = [];
    Object.entries(SIG_KEY).forEach(([nhom, k]) => {
      const s = series(k); const now = lastPrice(k); if (!s || !now) return;
      const ref = priceAt(s, VN_K.includes(k) && +P.hour >= 15 ? D : D - 1); if (!ref) return;
      const m = now / ref - 1; const den = snap && snap[nhom];
      let kq = null;
      if (den && k !== 'usdvnd' && Math.abs(m) >= 0.003) kq = (den === 'xanh' && m > 0) || (den === 'do' && m < 0) ? 'khop' : den === 'vang' ? null : 'nguoc';
      rows.push({ nhom, k, m, den, kq });
    });
    if (rows.length) {
      const tb = mk('table', 'tbl rc-tbl'); const th = mk('thead'); const hr = mk('tr');
      hr.append(mk('th', '', 'Tài sản')); if (snap) hr.append(mk('th', '', 'Đèn lúc đó')); hr.append(mk('th', 'num', 'Giá từ đó đến nay')); th.appendChild(hr);
      const tbd = mk('tbody');
      rows.forEach((r) => {
        const tr = mk('tr'); const nm = mk('td'); const a = mk('button', 'linkish', r.nhom === 'Mỹ & Nvidia' ? 'S&P 500' : r.nhom); a.type = 'button'; a.onclick = () => BT.openAsset(r.k); nm.appendChild(a); tr.appendChild(nm);
        if (snap) { const td = mk('td', 'rc-den'); if (r.den) { td.append(mk('i', 'dot ' + r.den), document.createTextNode(' ' + (LIGHT[r.den] || '—'))); if (r.kq) td.append(mk('span', 'rc-kq ' + r.kq, r.kq === 'khop' ? 'đúng hướng' : 'ngược hướng')); } else td.textContent = '—'; tr.appendChild(td); }
        tr.appendChild(mk('td', 'num ' + updown(r.m), arrow(r.m) + ' ' + fmtPct(r.m, Math.abs(r.m) < 0.001 ? 2 : 1))); tbd.appendChild(tr);
      });
      tb.append(th, tbd); const w = mk('div', 'tablewrap'); w.appendChild(tb); out.push(w);
      const up = rows.filter((r) => r.k !== 'usdvnd' && r.m > 0.002).length, dn = rows.filter((r) => r.k !== 'usdvnd' && r.m < -0.002).length;
      if (typeof prev.s === 'number' && prev.s !== 0 && up + dn >= 3) {
        const hop = prev.s > 0 ? up > dn : dn > up; const nguoc = prev.s > 0 ? dn > up : up > dn;
        out.push(mk('p', 'rc-sum', hop ? 'Phần lớn thị trường đi đúng tâm lý ' + (prev.s > 0 ? 'tích cực' : 'thận trọng') + ' của bản tin trước.' : nguoc ? 'Phần lớn thị trường đi ngược tâm lý ' + (prev.s > 0 ? 'tích cực' : 'thận trọng') + ' của bản tin trước.' : 'Thị trường chia đôi, chưa rõ đúng hay sai.'));
      }
    }
    // dự báo vừa chấm
    const g = S.fc.map((r) => ({ t: r['Dự báo'], p: num(r['Xác suất']), kq: r['Kết quả'], c: dt(r['Ngày chấm']) })).filter((r) => (r.kq === 'Đúng' || r.kq === 'Sai') && r.c && Date.now() - r.c < 4 * DAY).sort((a, b) => b.c - a.c);
    if (g.length) {
      const ok = g.filter((r) => r.kq === 'Đúng').length;
      out.push(mk('h3', 'rc-h', 'Dự báo vừa chấm: ' + ok + ' đúng, ' + (g.length - ok) + ' sai'));
      const ul = mk('ul', 'rc-fc');
      g.slice(0, 4).forEach((r) => { const li = mk('li'); li.append(mk('span', 'res ' + (r.kq === 'Đúng' ? 'up' : 'down'), r.kq), mk('span', '', r.t + (typeof r.p === 'number' ? ' (xác suất ' + fmtP(r.p) + ')' : ''))); ul.appendChild(li); });
      out.push(ul);
      if (g.length > 4) { const a = mk('a', 'more-link', 'Cả sổ dự báo →'); a.href = '#su-kien'; out.push(a); }
    }
    out.push(mk('p', 'note', 'So với giá đóng cửa gần nhất trước giờ ra bản tin.' + (snap ? '' : ' Cột "đèn lúc đó" sẽ hiện từ lần bạn ghé sau, vì trang ghi nhớ đèn của mỗi bản tin trên máy bạn.')));
    el.replaceChildren(...out);
  }

  // ---------- gắn sự kiện ----------
  BT.on('live', () => { checkAlerts(); renderRecap(); renderWatch(); });
  BT.on('vn', () => { checkAlerts(); renderWatch(); });
  BT.on('th', () => { checkAlerts(); renderWatch(); });
  BT.on('ng', () => { checkAlerts(); renderWatch(); });
  // có cảnh báo mẫu hình hoặc đang theo dõi cổ phiếu thì tải bộ dò mẫu hình dù đang ở trang nào
  setTimeout(() => { if (BT.need && (getAl().some((a) => a.on && a.kieu === 'mh') || getW().some(isStock))) BT.need('hom-nay').catch(() => {}); }, 4000);
  BT.on('hist', renderRecap);
  BT.on('brief', () => { saveSnap(); renderRecap(); });
  BT.on('news', renderRecap);
  BT.on('fc', renderRecap);
  renderAlerts(); renderWatch();
})();
