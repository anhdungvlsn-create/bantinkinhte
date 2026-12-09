// Trang "Mô hình dự báo": đọc giá lịch sử từ Sổ dự báo (tab Giá lịch sử), chạy KTModels trong trình duyệt.
(() => {
  d3.formatDefaultLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['', ''] });
  const $ = (id) => document.getElementById(id);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const pct0 = d3.format('.0%'), pct1 = d3.format('.1%'), spct1 = d3.format('+.1%'), f3 = d3.format('.3f');
  const fmtD = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
  const M = window.KTModels;
  const shortName = { m1: 'Đồng xu', m2: 'Tỷ lệ nền', m3: 'Đà', m4: 'RSI', m5: 'MA20/50', m6: 'Ngẫu nhiên', m7: 'Máy học', m8: 'Tổ hợp' };

  // Ô tô màu theo khoảng cách tới 50%: xanh nếu tốt hơn, đỏ nếu tệ hơn
  const heatStyle = (td, v, scale) => {
    if (typeof v !== 'number') return;
    const d = Math.max(-1, Math.min(1, (v - 0.5) / scale));
    const col = d >= 0 ? css('--ok') : css('--bad');
    td.style.background = `color-mix(in srgb, ${col} ${Math.round(Math.abs(d) * 45)}%, transparent)`;
  };

  async function load() {
    const r = await fetch('/api/sheet?tab=gia_lich_su');
    if (!r.ok) throw new Error(await r.text());
    const rows = d3.csvParseRows(await r.text());
    const assets = [];
    for (let k = 0; k < 8; k++) {
      const name = (rows[0] || [])[2 * k];
      const str = (rows[k + 1] || [])[17];
      if (name && str) assets.push({ id: 'a' + k, ten: name, str });
    }
    if (!assets.length) throw new Error('Chưa có dữ liệu giá lịch sử.');
    return assets;
  }

  function render(res) {
    const den = d3.max(res.assets, (a) => a.den);
    $('den-ngay').textContent = fmtD(den);
    const ranked = res.tong.slice().sort((a, b) => a.brier - b.brier);
    const m1 = res.tong.find((m) => m.id === 'm1');
    const better = res.tong.filter((m) => m.id !== 'm1' && m.bss > 0);
    const bestAcc = res.tong.filter((m) => m.id !== 'm1').sort((a, b) => b.acc - a.acc)[0];
    const name = (id) => res.models.find((m) => m.id === id).ten;
    const totalN = m1.n;

    // Kết luận
    const v = $('verdict'); v.replaceChildren();
    v.append(mk('p', '', better.length
      ? `${better.length} mô hình có điểm Brier tốt hơn tung đồng xu: ${better.map((m) => name(m.id)).join(', ')}.`
      : `Chưa mô hình nào có điểm Brier tốt hơn tung đồng xu sau ${d3.format(',')(totalN)} lượt dự báo. Nghĩa là xác suất các mô hình đưa ra chưa đáng tin hơn việc nói "50/50".`));
    v.append(mk('p', '', `Đoán đúng hướng nhiều nhất: ${name(bestAcc.id)}, đúng ${pct1(bestAcc.acc)} số lần. Với số liệu này, chênh lệch vài điểm % quanh 50% vẫn có thể chỉ là may rủi.`));
    const bh = res.tong[0].bh_tb;
    const bestStrat = res.tong.filter((m) => m.id !== 'm1').sort((a, b) => b.strat_tb - a.strat_tb)[0];
    v.append(mk('p', '', `Nếu chia đều tiền vào 8 tài sản rồi mua và giữ từ đầu năm, kết quả là ${spct1(bh)}. Chiến lược tốt nhất (${name(bestStrat.id)}) đạt ${spct1(bestStrat.strat_tb)}, còn để nguyên tiền mặt là 0%. Phần lớn lợi thế đến từ việc đứng ngoài thị trường trong một năm nhiều tài sản giảm giá, không hẳn do mô hình đoán giỏi.`));

    // Bảng xếp hạng
    $('rank').replaceChildren(...ranked.map((m, i) => {
      const tr = mk('tr');
      const tdB = mk('td', 'num ' + (m.bss > 0 ? 'up' : m.bss < 0 ? 'down' : ''), m.id === 'm1' ? 'mốc' : spct1(m.bss));
      tr.append(mk('td', 'muted', String(i + 1)), mk('td', '', name(m.id)), mk('td', 'num', pct1(m.acc)), mk('td', 'num', f3(m.brier)), tdB,
        mk('td', 'num ' + (m.strat_tb > 0 ? 'up' : m.strat_tb < 0 ? 'down' : ''), spct1(m.strat_tb)), mk('td', 'num muted', spct1(m.bh_tb)));
      return tr;
    }));

    // Heatmap tài sản × mô hình
    const hh = mk('tr'); hh.append(mk('th', '', 'Tài sản'), ...res.models.map((m) => mk('th', 'num', shortName[m.id])), mk('th', 'num', 'Mua & giữ'));
    $('heat-head').replaceChildren(hh);
    $('heat').replaceChildren(...res.assets.map((a) => {
      const tr = mk('tr'); tr.append(mk('td', '', a.ten));
      a.theo_mo_hinh.forEach((m) => { const td = mk('td', 'cell', pct0(m.acc)); heatStyle(td, m.acc, 0.12); tr.appendChild(td); });
      const bhv = a.theo_mo_hinh[0].bh; tr.appendChild(mk('td', 'num ' + (bhv > 0 ? 'up' : 'down'), spct1(bhv)));
      return tr;
    }));

    // Select mô hình
    ['sel-month', 'sel-cal'].forEach((id) => {
      const s = $(id); s.replaceChildren(...res.models.filter((m) => m.id !== 'm1').map((m) => new Option(m.ten, m.id)));
      s.value = 'm8';
    });
    const drawMonth = () => monthChart($('chart-month'), res.thang[$('sel-month').value]);
    const drawCal = () => calChart($('chart-cal'), res.hieu_chinh[$('sel-cal').value]);
    $('sel-month').onchange = drawMonth; $('sel-cal').onchange = drawCal;
    drawMonth(); drawCal();
    window.__ktRedraw = () => { drawMonth(); drawCal(); };

    // Dự báo hiện tại
    const nh = mk('tr'); nh.append(mk('th', '', 'Tài sản'), mk('th', '', 'Ngày'), ...res.models.filter((m) => m.id !== 'm1').map((m) => mk('th', 'num', shortName[m.id])));
    $('now-head').replaceChildren(nh);
    $('now').replaceChildren(...res.assets.map((a) => {
      const tr = mk('tr'); tr.append(mk('td', '', a.ten), mk('td', 'muted', fmtD(a.den)));
      res.models.filter((m) => m.id !== 'm1').forEach((m) => { const p = a.hien_tai[m.id]; const td = mk('td', 'cell', pct0(p)); heatStyle(td, p, 0.3); tr.appendChild(td); });
      return tr;
    }));

    // Danh sách mô hình
    $('model-list').replaceChildren(...res.models.map((m) => { const c = mk('div', 'card'); c.append(mk('b', '', m.id.toUpperCase() + ' · ' + m.ten), mk('div', 'note', m.mo_ta)); return c; }));
  }

  function monthChart(el, data) {
    el.replaceChildren();
    if (!data || !data.length) { el.appendChild(mk('div', 'empty', 'Chưa có dữ liệu.')); return; }
    const w = el.clientWidth || 600, h = 240, m = { t: 14, r: 16, b: 28, l: 44 };
    const x = d3.scaleBand().domain(data.map((d) => d.thang)).range([m.l, w - m.r]).padding(0.25);
    const lo = Math.max(0, Math.min(0.3, d3.min(data, (d) => d.acc) - 0.08)), hi = Math.min(1, Math.max(0.7, d3.max(data, (d) => d.acc) + 0.08));
    const y = d3.scaleLinear().domain([lo, hi]).range([h - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', w).attr('height', h).attr('role', 'img').attr('aria-label', 'Tỷ lệ đúng hướng theo tháng');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (d) => x(d.thang)).attr('width', x.bandwidth())
      .attr('y', (d) => Math.min(y(d.acc), y(0.5))).attr('height', (d) => Math.abs(y(d.acc) - y(0.5)))
      .attr('fill', (d) => (d.acc >= 0.5 ? css('--ok') : css('--bad'))).attr('rx', 2);
    svg.append('line').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0.5)).attr('y2', y(0.5)).attr('stroke', css('--fg')).attr('stroke-dasharray', '4 3');
    
    const step = Math.ceil(data.length / Math.max(2, Math.floor(w / 55)));
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues(data.map((d) => d.thang).filter((_, i) => i % step === 0)).tickFormat((t) => 'T' + Number(t.slice(5))));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(pct0));
    svg.append('g').selectAll('text.v').data(data).join('text').attr('class', 'v').attr('x', (d) => x(d.thang) + x.bandwidth() / 2)
      .attr('y', (d) => (d.acc >= 0.5 ? y(d.acc) - 4 : y(d.acc) + 12)).attr('text-anchor', 'middle').text((d) => (x.bandwidth() > 26 ? pct0(d.acc) : ''));
  }

  function calChart(el, bins) {
    el.replaceChildren();
    const data = (bins || []).filter((b) => b.n > 0);
    if (!data.length) { el.appendChild(mk('div', 'empty', 'Chưa có dữ liệu.')); return; }
    const size = Math.min(el.clientWidth || 360, 420), h = size, m = { t: 12, r: 16, b: 36, l: 48 };
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, size - m.r]);
    const y = d3.scaleLinear().domain([0, 1]).range([h - m.b, m.t]);
    const r = d3.scaleSqrt().domain([0, d3.max(data, (d) => d.n)]).range([3, 16]);
    const svg = d3.select(el).append('svg').attr('width', size).attr('height', h).attr('role', 'img').attr('aria-label', 'Xác suất dự báo so với tần suất thực tế');
    svg.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('x1', m.l).attr('x2', size - m.r).attr('y1', y).attr('y2', y).attr('stroke', css('--grid'));
    svg.append('line').attr('x1', x(0)).attr('y1', y(0)).attr('x2', x(1)).attr('y2', y(1)).attr('stroke', css('--axis')).attr('stroke-dasharray', '4 3');
    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(5).tickFormat(pct0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(pct0));
    svg.append('text').attr('x', (m.l + size - m.r) / 2).attr('y', h - 4).attr('text-anchor', 'middle').text('Xác suất mô hình đưa ra');
    svg.append('text').attr('transform', `translate(12,${(h - m.b + m.t) / 2}) rotate(-90)`).attr('text-anchor', 'middle').text('Tỷ lệ giá tăng thực tế');
    svg.append('path').datum(data).attr('fill', 'none').attr('stroke', css('--c1')).attr('stroke-width', 2).attr('d', d3.line().x((d) => x(d.p_tb)).y((d) => y(d.tan_suat)));
    svg.append('g').selectAll('circle').data(data).join('circle').attr('cx', (d) => x(d.p_tb)).attr('cy', (d) => y(d.tan_suat)).attr('r', (d) => r(d.n)).attr('fill', css('--c1')).attr('fill-opacity', 0.55);
  }

  const fail = (e) => { console.error(e); $('verdict').replaceChildren(mk('p', 'empty', 'Không tải được dữ liệu giá lịch sử. Thử tải lại trang sau ít phút.')); };
  load().then((assets) => {
    setTimeout(() => {
      try { render(M.runAll(assets, { start: '2026-01-01' })); } catch (e) { fail(e); }
    }, 0);
  }).catch(fail);
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - lastW) > 40 && window.__ktRedraw) { lastW = window.innerWidth; window.__ktRedraw(); } });
})();
