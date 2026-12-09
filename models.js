// KTModels – 8 mô hình dự báo xác suất "giá sau H phiên cao hơn hôm nay" + backtest walk-forward.
// Không nhìn trước tương lai: mọi tham số chỉ ước lượng bằng dữ liệu có kết quả đã biết tại thời điểm dự báo.
(function (root) {
  'use strict';
  const MODELS = [
    { id: 'm1', ten: 'Tung đồng xu (50%)', mo_ta: 'Luôn dự báo 50%. Mốc so sánh: mô hình nào không thắng được nó là vô dụng.' },
    { id: 'm2', ten: 'Tỷ lệ nền 60 phiên', mo_ta: 'Xác suất = tỷ lệ số lần giá tăng sau 5 phiên trong 60 lần gần nhất.' },
    { id: 'm3', ten: 'Đà tăng/giảm 20 phiên (momentum)', mo_ta: 'Giá đang lên mạnh thì đoán còn lên. Độ mạnh được hiệu chỉnh bằng dữ liệu quá khứ.' },
    { id: 'm4', ten: 'Chỉ báo RSI 14 (quá mua/quá bán)', mo_ta: 'Dựa vào RSI; dữ liệu quá khứ tự quyết định RSI cao là tín hiệu tiếp diễn hay đảo chiều.' },
    { id: 'm5', ten: 'Đường trung bình MA20/MA50', mo_ta: 'MA20 nằm trên MA50 (xu hướng tăng) thì nghiêng về tăng, và ngược lại.' },
    { id: 'm6', ten: 'Bước ngẫu nhiên có xu hướng', mo_ta: 'Mô hình thống kê: xu hướng trung bình 60 phiên so với độ biến động 20 phiên, không cần huấn luyện.' },
    { id: 'm7', ten: 'Hồi quy logistic 5 yếu tố (máy học)', mo_ta: 'Kết hợp đà 5 và 20 phiên, RSI, khoảng cách MA, biến động; học lại mỗi tuần trên 250 phiên gần nhất.' },
    { id: 'm8', ten: 'Tổ hợp (trung bình m2–m7)', mo_ta: 'Lấy trung bình xác suất của 6 mô hình trên để giảm sai số của từng mô hình.' }
  ];
  const H = 5, MIN_TRAIN = 40, WINDOW = 250, REFIT = 5;

  function parseSeries(str) {
    return String(str || '').split(';').map((s) => {
      const [d, v] = s.split(':');
      if (!d || v === undefined) return null;
      const c = Number(v);
      if (!isFinite(c) || c <= 0) return null;
      return { d: '20' + d.slice(0, 2) + '-' + d.slice(2, 4) + '-' + d.slice(4, 6), c };
    }).filter(Boolean).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }

  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const std = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
  const clip = (p) => Math.min(0.98, Math.max(0.02, p));
  function normCdf(z) { // Abramowitz–Stegun
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));

  // Hồi quy logistic có chặn + phạt L2 (không phạt hệ số chặn), giải bằng Newton.
  function fitLogit(X, y, lambda) {
    const k = X[0].length + 1;
    let w = new Array(k).fill(0);
    for (let it = 0; it < 25; it++) {
      const g = new Array(k).fill(0);
      const Hm = Array.from({ length: k }, () => new Array(k).fill(0));
      for (let n = 0; n < X.length; n++) {
        const x = [1, ...X[n]];
        const p = sigmoid(x.reduce((s, xi, i) => s + xi * w[i], 0));
        const e = p - y[n], v = p * (1 - p);
        for (let i = 0; i < k; i++) { g[i] += e * x[i]; for (let j = 0; j < k; j++) Hm[i][j] += v * x[i] * x[j]; }
      }
      for (let i = 1; i < k; i++) { g[i] += lambda * w[i]; Hm[i][i] += lambda; }
      Hm[0][0] += 1e-6;
      const step = solve(Hm, g);
      if (!step) break;
      let mx = 0;
      for (let i = 0; i < k; i++) { w[i] -= step[i]; mx = Math.max(mx, Math.abs(step[i])); }
      if (mx < 1e-6) break;
    }
    return w;
  }
  function solve(A, b) { // Gauss có chọn trụ
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  const predLogit = (w, x) => sigmoid([1, ...x].reduce((s, xi, i) => s + xi * w[i], 0));

  function features(c) {
    const n = c.length, r = new Array(n).fill(null), F = new Array(n).fill(null);
    for (let i = 1; i < n; i++) r[i] = Math.log(c[i] / c[i - 1]);
    for (let i = 60; i < n; i++) {
      const r20 = r.slice(i - 19, i + 1), r60 = r.slice(i - 59, i + 1);
      const vol20 = Math.max(std(r20), 1e-4), vol60 = Math.max(std(r60), 1e-4);
      let up = 0, dn = 0;
      for (let j = i - 13; j <= i; j++) { if (r[j] > 0) up += r[j]; else dn -= r[j]; }
      const rsi = dn === 0 ? 100 : 100 - 100 / (1 + up / dn);
      const ma20 = mean(c.slice(i - 19, i + 1)), ma50 = mean(c.slice(i - 49, i + 1));
      const ret5 = Math.log(c[i] / c[i - 5]), ret20 = Math.log(c[i] / c[i - 20]);
      F[i] = {
        mom: ret20 / (vol20 * Math.sqrt(20)),
        rsi: (rsi - 50) / 10,
        ma: (ma20 / ma50 - 1) / (vol20 * Math.sqrt(20)),
        mom5: ret5 / (vol20 * Math.sqrt(5)),
        volr: vol20 / vol60 - 1,
        mu60: mean(r60),
        vol20
      };
    }
    return { r, F };
  }

  function runAsset(series, opts) {
    opts = opts || {};
    const start = opts.start || '2026-01-01';
    const dates = series.map((s) => s.d), c = series.map((s) => s.c), n = c.length;
    const { r, F } = features(c);
    const y = c.map((_, i) => (i + H < n ? (c[i + H] > c[i] ? 1 : 0) : null));
    const singles = { m3: 'mom', m4: 'rsi', m5: 'ma' };
    let fits = {}, lastFit = -1e9;
    const out = [];
    const firstEval = dates.findIndex((d) => d >= start);
    if (firstEval < 0) return { rows: [], dates, c };
    for (let i = Math.max(firstEval, 61); i < n; i++) {
      if (!F[i]) continue;
      // tập huấn luyện: j có kết quả đã biết tại i (j + H <= i)
      if (i - lastFit >= REFIT) {
        const idx = [];
        for (let j = Math.max(61, i - H - WINDOW + 1); j <= i - H; j++) if (F[j]) idx.push(j);
        fits = {};
        if (idx.length >= MIN_TRAIN) {
          const Y = idx.map((j) => y[j]);
          for (const [m, key] of Object.entries(singles)) fits[m] = fitLogit(idx.map((j) => [F[j][key]]), Y, 0.5);
          fits.m7 = fitLogit(idx.map((j) => [F[j].mom5, F[j].mom, F[j].rsi, F[j].ma, F[j].volr]), Y, 2);
        }
        lastFit = i;
      }
      const f = F[i], p = {};
      p.m1 = 0.5;
      let k = 0, m = 0;
      for (let j = Math.max(0, i - H - 59); j <= i - H; j++) if (y[j] !== null) { k += y[j]; m++; }
      p.m2 = clip((k + 5) / (m + 10));
      for (const [mm, key] of Object.entries(singles)) p[mm] = fits[mm] ? clip(predLogit(fits[mm], [f[key]])) : 0.5;
      p.m6 = clip(normCdf((f.mu60 * H) / (f.vol20 * Math.sqrt(H))));
      p.m7 = fits.m7 ? clip(predLogit(fits.m7, [f.mom5, f.mom, f.rsi, f.ma, f.volr])) : 0.5;
      p.m8 = mean(['m2', 'm3', 'm4', 'm5', 'm6', 'm7'].map((q) => p[q]));
      out.push({ i, d: dates[i], c: c[i], y: y[i], next: i + 1 < n ? r[i + 1] : null, p });
    }
    return { rows: out, dates, c };
  }

  function metrics(rows, mid) {
    const done = rows.filter((x) => x.y !== null);
    let acc = 0, br = 0, ll = 0;
    done.forEach((x) => {
      const p = x.p[mid];
      acc += p === 0.5 ? 0.5 : ((p > 0.5) === (x.y === 1) ? 1 : 0);
      br += (p - x.y) ** 2;
      ll += -(x.y ? Math.log(p) : Math.log(1 - p));
    });
    const N = done.length;
    // chiến lược: nắm giữ phiên kế tiếp nếu xác suất > 0,5, đứng ngoài nếu không
    let strat = 0, bh = 0, inMkt = 0, cnt = 0;
    rows.forEach((x) => { if (x.next === null) return; cnt++; bh += x.next; if (x.p[mid] > 0.5) { strat += x.next; inMkt++; } });
    return {
      n: N,
      acc: N ? acc / N : null,
      brier: N ? br / N : null,
      bss: N ? 1 - (br / N) / 0.25 : null,
      logloss: N ? ll / N : null,
      strat: Math.exp(strat) - 1,
      bh: Math.exp(bh) - 1,
      exposure: cnt ? inMkt / cnt : null
    };
  }

  function calibration(rows, mid) {
    const bins = [[0, 0.4], [0.4, 0.47], [0.47, 0.53], [0.53, 0.6], [0.6, 1.01]];
    return bins.map(([a, b]) => {
      const s = rows.filter((x) => x.y !== null && x.p[mid] >= a && x.p[mid] < b);
      return { tu: a, den: Math.min(b, 1), n: s.length, p_tb: s.length ? mean(s.map((x) => x.p[mid])) : null, tan_suat: s.length ? mean(s.map((x) => x.y)) : null };
    });
  }

  function monthly(allRows, mid) {
    const g = {};
    allRows.forEach((x) => {
      if (x.y === null) return;
      const k = x.d.slice(0, 7);
      g[k] = g[k] || { n: 0, acc: 0, br: 0 };
      const p = x.p[mid];
      g[k].n++; g[k].acc += p === 0.5 ? 0.5 : ((p > 0.5) === (x.y === 1) ? 1 : 0); g[k].br += (p - x.y) ** 2;
    });
    return Object.keys(g).sort().map((k) => ({ thang: k, n: g[k].n, acc: g[k].acc / g[k].n, brier: g[k].br / g[k].n }));
  }

  // assets: [{id, ten, str}] -> kết quả đầy đủ
  function runAll(assets, opts) {
    const res = { models: MODELS, assets: [], tong: [], thang: {}, hieu_chinh: {} };
    const all = [];
    assets.forEach((a) => {
      const s = parseSeries(a.str);
      const { rows } = runAsset(s, opts);
      all.push(...rows);
      const last = rows[rows.length - 1];
      res.assets.push({
        id: a.id, ten: a.ten, n: rows.filter((x) => x.y !== null).length,
        tu: rows.length ? rows[0].d : null, den: last ? last.d : null, gia_cuoi: last ? last.c : null,
        theo_mo_hinh: MODELS.map((m) => ({ id: m.id, ...metrics(rows, m.id) })),
        hien_tai: last ? Object.fromEntries(MODELS.map((m) => [m.id, last.p[m.id]])) : null
      });
    });
    MODELS.forEach((m) => {
      const mm = metrics(all, m.id);
      delete mm.strat; delete mm.bh; delete mm.exposure;
      // lợi nhuận chiến lược: trung bình cộng các tài sản (danh mục chia đều)
      const per = res.assets.map((a) => a.theo_mo_hinh.find((x) => x.id === m.id));
      mm.strat_tb = mean(per.map((x) => x.strat));
      mm.bh_tb = mean(per.map((x) => x.bh));
      mm.so_tai_san_thang = per.filter((x) => x.acc !== null && x.acc > 0.5).length;
      res.tong.push({ id: m.id, ...mm });
      res.thang[m.id] = monthly(all, m.id);
      res.hieu_chinh[m.id] = calibration(all, m.id);
    });
    return res;
  }

  const api = { MODELS, H, parseSeries, runAsset, runAll, metrics };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KTModels = api;
})(typeof window !== 'undefined' ? window : this);
