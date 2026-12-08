// Cloudflare Pages Function: GET /api/live
// Giá trực tiếp từ nguồn công khai: Yahoo Finance (Mỹ, vàng, dầu, crypto…), SSI iBoard (VN-Index, VN30),
// PNJ (vàng trong nước), Vietcombank (tỷ giá), CafeF (lãi suất tiết kiệm). Cache 60 giây ở edge. Nguồn nào lỗi thì bỏ qua nguồn đó.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

// k: khóa dùng chung với /api/history; name trùng tên tài sản trong Sheet để ghép với bản tin
const YAHOO = [
  ['spx', '^GSPC', 'S&P 500', 'điểm'], ['ndx', '^IXIC', 'Nasdaq', 'điểm'], ['dji', '^DJI', 'Dow Jones', 'điểm'],
  ['n225', '^N225', 'Nikkei 225', 'điểm'], ['hsi', '^HSI', 'Hang Seng', 'điểm'],
  ['xau', 'GC=F', 'Vàng thế giới', 'USD/oz'], ['xag', 'SI=F', 'Bạc thế giới', 'USD/oz'], ['wti', 'CL=F', 'Dầu WTI', 'USD/thùng'],
  ['dxy', 'DX-Y.NYB', 'DXY', 'điểm'], ['us10y', '^TNX', 'Lợi suất 10 năm Mỹ', '%'], ['tlt', 'TLT', 'Trái phiếu Mỹ dài hạn (TLT)', 'USD'],
  ['nvda', 'NVDA', 'Nvidia', 'USD'], ['btc', 'BTC-USD', 'Bitcoin', 'USD'], ['eth', 'ETH-USD', 'Ethereum', 'USD'],
  ['usdvnd', 'VND=X', 'USD/VND', 'VND'],
];

const j = async (url, init) => {
  const r = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init && init.headers) } });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
};

async function yahoo() {
  const syms = YAHOO.map((x) => encodeURIComponent(x[1])).join(',');
  const d = await j(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${syms}&range=1d&interval=1d`);
  const out = [];
  for (const r of d.spark.result || []) {
    const def = YAHOO.find((x) => x[1] === r.symbol); const m = r.response && r.response[0] && r.response[0].meta;
    if (!def || !m || typeof m.regularMarketPrice !== 'number') continue;
    const prev = m.chartPreviousClose ?? m.previousClose;
    out.push({ k: def[0], name: def[2], unit: def[3], price: m.regularMarketPrice, prev, chg: prev ? m.regularMarketPrice / prev - 1 : null,
      hi52: m.fiftyTwoWeekHigh, lo52: m.fiftyTwoWeekLow, t: m.regularMarketTime * 1000, src: 'Yahoo Finance' });
  }
  return out;
}

async function vnIndex() {
  const one = async (id, k, name) => {
    const d = (await j(`https://iboard-query.ssi.com.vn/exchange-index/${id}?hasHistory=false`)).data;
    return { k, name, unit: 'điểm', price: d.indexValue, prev: d.prevIndexValue, chg: d.prevIndexValue ? d.indexValue / d.prevIndexValue - 1 : null, t: d.time, src: 'SSI iBoard',
      breadth: { up: d.advances, down: d.declines, flat: d.nochanges, ceil: d.ceiling, floor: d.floor },
      value: d.totalValue, foreign: { buy: d.totalBuyForeignQtty, sell: d.totalSellForeignQtty } };
  };
  return Promise.all([one('VNINDEX', 'vnindex', 'VN-Index'), one('VN30', 'vn30', 'VN30')]);
}

async function vn30Stocks() {
  const d = (await j('https://iboard-query.ssi.com.vn/stock/group/VN30')).data || [];
  return d.map((s) => ({ ma: s.stockSymbol, ten: s.companyNameVi, gia: s.matchedPrice || s.refPrice, tc: s.refPrice,
    chg: s.refPrice ? (s.matchedPrice || s.refPrice) / s.refPrice - 1 : null, kl: s.nmTotalTradedQty, gt: s.nmTotalTradedValue,
    nn_mua: s.buyForeignValue, nn_ban: s.sellForeignValue, cao: s.highest, thap: s.lowest, tran: s.ceiling, san: s.floor }));
}

// Vàng trong nước theo bảng giá PNJ (TP.HCM), đơn vị gốc nghìn đồng/chỉ
async function gold() {
  const d = await j('https://edge-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00');
  const m = String(d.updateDate || '').match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);
  const t = m ? Date.parse(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00+07:00`) : Date.now();
  const row = (masp, k, name) => {
    const x = (d.data || []).find((r) => r.masp === masp); if (!x || !+x.giaban) return null;
    return { k, name, unit: 'triệu/lượng', price: x.giaban / 100, buy: x.giamua / 100, sell: x.giaban / 100, chg: null, t, src: 'PNJ' };
  };
  return [row('SJC', 'sjc', 'Vàng SJC'), row('N24K', 'nhan', 'Vàng nhẫn 999.9')].filter(Boolean);
}

// Lãi suất tiết kiệm online các ngân hàng, lấy từ dữ liệu có sẵn trong trang CafeF
async function rates() {
  const r = await fetch('https://cafef.vn/du-lieu/lai-suat-ngan-hang.chn', { headers: { 'user-agent': UA } });
  const h = await r.text(); const i = h.indexOf('"interestRates"'); if (i < 0) throw new Error('laisuat');
  const s = h.lastIndexOf('"data":[', i) + 7; let dep = 0, e = s;
  for (; e < h.length; e++) { const c = h[e]; if (c === '[') dep++; else if (c === ']' && --dep === 0) break; }
  const arr = JSON.parse(h.slice(s, e + 1));
  return arr.map((b) => ({ ten: b.name, ma: b.symbol, ky: Object.fromEntries((b.interestRates || []).filter((x) => typeof x.value === 'number' && x.value > 0).map((x) => [x.deposit, x.value])) }))
    .filter((b) => Object.keys(b.ky).length);
}

async function vcb() {
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const d = await j('https://www.vietcombank.com.vn/api/exchangerates?date=' + now);
  const u = (d.Data || []).find((x) => x.currencyCode === 'USD'); if (!u) throw new Error('vcb');
  return [{ k: 'vcb', name: 'USD Vietcombank', unit: 'VND', price: +u.sell, buy: +u.transfer, sell: +u.sell, cash: +u.cash, chg: null, t: Date.parse(d.UpdatedDate), src: 'Vietcombank' }];
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/live', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const jobs = { yahoo: yahoo(), vn: vnIndex(), gold: gold(), vcb: vcb(), stocks: vn30Stocks(), rates: rates() };
  const res = await Promise.allSettled(Object.values(jobs));
  const names = Object.keys(jobs); const err = [];
  const got = Object.fromEntries(res.map((r, i) => { if (r.status === 'rejected') err.push(names[i]); return [names[i], r.status === 'fulfilled' ? r.value : []]; }));
  const body = JSON.stringify({ t: Date.now(), items: [...got.vn, ...got.gold, ...got.vcb, ...got.yahoo], stocks: got.stocks, laisuat: got.rates, loi: err });
  const out = new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' } });
  if (!err.length || got.yahoo.length) waitUntil(cache.put(key, out.clone()));
  return out;
}
