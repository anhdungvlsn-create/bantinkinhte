// Danh mục thị trường dùng chung cho /api/live và /api/history, cùng các hàm tính chỉ số.
// File này không có onRequest nên không thành đường dẫn API.
export const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

// [khóa, mã Yahoo, tên, chữ viết tắt, nhóm, đơn vị, định giá bằng USD]
// nhóm: us, asia, eu (chỉ số chứng khoán), cp (cổ phiếu lớn), kl (kim loại), nl (năng lượng), ns (nông sản),
// tt (tiền tệ), ls (lãi suất, trái phiếu), crypto, etf
export const YAHOO = [
  ['spx', '^GSPC', 'S&P 500', 'SPX', 'us', 'điểm', 1], ['ndx', '^IXIC', 'Nasdaq', 'NDX', 'us', 'điểm', 1], ['dji', '^DJI', 'Dow Jones', 'DJI', 'us', 'điểm', 1],
  ['rut', '^RUT', 'Russell 2000', 'RUT', 'us', 'điểm', 1], ['vix', '^VIX', 'VIX (chỉ số sợ hãi)', 'VIX', 'us', 'điểm', 0],
  ['n225', '^N225', 'Nikkei 225', 'JP', 'asia', 'điểm', 0], ['hsi', '^HSI', 'Hang Seng', 'HK', 'asia', 'điểm', 0], ['sse', '000001.SS', 'Shanghai Composite', 'CN', 'asia', 'điểm', 0],
  ['kospi', '^KS11', 'KOSPI', 'KR', 'asia', 'điểm', 0], ['twii', '^TWII', 'Taiex', 'TW', 'asia', 'điểm', 0], ['sensex', '^BSESN', 'Sensex', 'IN', 'asia', 'điểm', 0],
  ['sti', '^STI', 'Straits Times', 'SG', 'asia', 'điểm', 0], ['jkse', '^JKSE', 'Jakarta Composite', 'ID', 'asia', 'điểm', 0], ['klse', '^KLSE', 'FTSE Bursa Malaysia', 'MY', 'asia', 'điểm', 0],
  ['asx', '^AXJO', 'S&P/ASX 200', 'AU', 'asia', 'điểm', 0],
  ['dax', '^GDAXI', 'DAX', 'DE', 'eu', 'điểm', 0], ['ftse', '^FTSE', 'FTSE 100', 'UK', 'eu', 'điểm', 0], ['cac', '^FCHI', 'CAC 40', 'FR', 'eu', 'điểm', 0],
  ['sx5e', '^STOXX50E', 'Euro Stoxx 50', 'EU', 'eu', 'điểm', 0],
  ['aapl', 'AAPL', 'Apple', 'AAPL', 'cp', 'USD', 1], ['msft', 'MSFT', 'Microsoft', 'MSFT', 'cp', 'USD', 1], ['nvda', 'NVDA', 'Nvidia', 'NVDA', 'cp', 'USD', 1],
  ['googl', 'GOOGL', 'Alphabet (Google)', 'GOOG', 'cp', 'USD', 1], ['amzn', 'AMZN', 'Amazon', 'AMZN', 'cp', 'USD', 1], ['meta', 'META', 'Meta (Facebook)', 'META', 'cp', 'USD', 1],
  ['tsla', 'TSLA', 'Tesla', 'TSLA', 'cp', 'USD', 1], ['avgo', 'AVGO', 'Broadcom', 'AVGO', 'cp', 'USD', 1], ['tsm', 'TSM', 'TSMC', 'TSM', 'cp', 'USD', 1],
  ['brk', 'BRK-B', 'Berkshire Hathaway', 'BRK', 'cp', 'USD', 1], ['jpm', 'JPM', 'JPMorgan Chase', 'JPM', 'cp', 'USD', 1], ['ssn', '005930.KS', 'Samsung Electronics', 'SSN', 'cp', 'KRW', 0],
  ['baba', 'BABA', 'Alibaba', 'BABA', 'cp', 'USD', 1],
  ['xau', 'GC=F', 'Vàng thế giới', 'Au', 'kl', 'USD/oz', 1], ['xag', 'SI=F', 'Bạc thế giới', 'Ag', 'kl', 'USD/oz', 1], ['pl', 'PL=F', 'Bạch kim', 'Pt', 'kl', 'USD/oz', 1],
  ['pa', 'PA=F', 'Palađi', 'Pd', 'kl', 'USD/oz', 1], ['hg', 'HG=F', 'Đồng', 'Cu', 'kl', 'USD/pound', 1], ['ali', 'ALI=F', 'Nhôm', 'Al', 'kl', 'USD/tấn', 1],
  ['tio', 'TIO=F', 'Quặng sắt', 'Fe', 'kl', 'USD/tấn', 1], ['hrc', 'HRC=F', 'Thép cuộn cán nóng (Mỹ)', 'HRC', 'kl', 'USD/tấn', 1],
  ['wti', 'CL=F', 'Dầu WTI', 'WTI', 'nl', 'USD/thùng', 1], ['brent', 'BZ=F', 'Dầu Brent', 'BRN', 'nl', 'USD/thùng', 1], ['ng', 'NG=F', 'Khí tự nhiên', 'NG', 'nl', 'USD/MMBtu', 1],
  ['rb', 'RB=F', 'Xăng (RBOB)', 'RB', 'nl', 'USD/gallon', 1], ['ho', 'HO=F', 'Dầu diesel (Heating oil)', 'HO', 'nl', 'USD/gallon', 1],
  ['coffee', 'KC=F', 'Cà phê Arabica', 'CF', 'ns', 'US cent/pound', 1], ['rice', 'ZR=F', 'Gạo thô', 'RI', 'ns', 'USD/100 pound', 1], ['wheat', 'ZW=F', 'Lúa mì', 'WH', 'ns', 'US cent/giạ', 1],
  ['corn', 'ZC=F', 'Ngô', 'CN', 'ns', 'US cent/giạ', 1], ['soy', 'ZS=F', 'Đậu tương', 'SY', 'ns', 'US cent/giạ', 1], ['sugar', 'SB=F', 'Đường', 'SG', 'ns', 'US cent/pound', 1],
  ['cocoa', 'CC=F', 'Ca cao', 'CC', 'ns', 'USD/tấn', 1], ['cotton', 'CT=F', 'Bông', 'CT', 'ns', 'US cent/pound', 1], ['cattle', 'LE=F', 'Bò sống', 'LC', 'ns', 'US cent/pound', 1],
  ['dxy', 'DX-Y.NYB', 'DXY (sức mạnh USD)', 'DXY', 'tt', 'điểm', 0], ['usdvnd', 'VND=X', 'USD/VND (liên NH)', '₫', 'tt', 'VND', 0],
  ['eurusd', 'EURUSD=X', 'EUR/USD', '€', 'tt', 'USD', 0], ['usdjpy', 'JPY=X', 'USD/JPY', '¥', 'tt', 'JPY', 0], ['usdcny', 'CNY=X', 'USD/CNY', '元', 'tt', 'CNY', 0],
  ['usdcnh', 'CNH=X', 'USD/CNH (nhân dân tệ ngoài lãnh thổ)', 'CNH', 'tt', 'CNH', 0],
  ['usdkrw', 'KRW=X', 'USD/KRW', '₩', 'tt', 'KRW', 0], ['gbpusd', 'GBPUSD=X', 'GBP/USD', '£', 'tt', 'USD', 0], ['audusd', 'AUDUSD=X', 'AUD/USD', 'A$', 'tt', 'USD', 0],
  ['usdthb', 'THB=X', 'USD/THB', '฿', 'tt', 'THB', 0],
  ['irx', '^IRX', 'Lợi suất 3 tháng Mỹ', '3M', 'ls', '%', 0], ['fvx', '^FVX', 'Lợi suất 5 năm Mỹ', '5Y', 'ls', '%', 0], ['us10y', '^TNX', 'Lợi suất 10 năm Mỹ', '10Y', 'ls', '%', 0],
  ['tyx', '^TYX', 'Lợi suất 30 năm Mỹ', '30Y', 'ls', '%', 0], ['tlt', 'TLT', 'Trái phiếu Mỹ dài hạn (TLT)', 'TLT', 'ls', 'USD', 1],
  ['btc', 'BTC-USD', 'Bitcoin', '₿', 'crypto', 'USD', 1], ['eth', 'ETH-USD', 'Ethereum', 'ETH', 'crypto', 'USD', 1], ['sol', 'SOL-USD', 'Solana', 'SOL', 'crypto', 'USD', 1],
  ['bnb', 'BNB-USD', 'BNB', 'BNB', 'crypto', 'USD', 1], ['xrp', 'XRP-USD', 'XRP', 'XRP', 'crypto', 'USD', 1], ['doge', 'DOGE-USD', 'Dogecoin', 'DOGE', 'crypto', 'USD', 1],
  ['ada', 'ADA-USD', 'Cardano', 'ADA', 'crypto', 'USD', 1], ['trx', 'TRX-USD', 'TRON', 'TRX', 'crypto', 'USD', 1],
  ['vnm', 'VNM', 'Quỹ VanEck Vietnam (VNM)', 'VNM', 'etf', 'USD', 1], ['eem', 'EEM', 'Quỹ thị trường mới nổi (EEM)', 'EEM', 'etf', 'USD', 1],
  ['fxi', 'FXI', 'Quỹ cổ phiếu lớn Trung Quốc (FXI)', 'FXI', 'etf', 'USD', 1], ['gld', 'GLD', 'Quỹ vàng SPDR (GLD)', 'GLD', 'etf', 'USD', 1],
];

// [khóa, mã SSI, mã VNDirect, tên, chữ viết tắt, nhóm] – nhóm vn: chỉ số chung, nganh: chỉ số ngành sàn HOSE
export const VN = [
  ['vnindex', 'VNINDEX', 'VNINDEX', 'VN-Index', 'VNI', 'vn'], ['vn30', 'VN30', 'VN30', 'VN30', 'VN30', 'vn'], ['hnx', 'HNXIndex', 'HNX', 'HNX-Index', 'HNX', 'vn'],
  ['upcom', 'HNXUpcomIndex', 'UPCOM', 'UPCoM-Index', 'UPC', 'vn'], ['hnx30', 'HNX30', 'HNX30', 'HNX30', 'HNX30', 'vn'], ['vn100', 'VN100', 'VN100', 'VN100', 'V100', 'vn'],
  ['vnmid', 'VNMID', 'VNMID', 'VN Midcap (vừa)', 'MID', 'vn'], ['vnsml', 'VNSML', 'VNSML', 'VN Smallcap (nhỏ)', 'SML', 'vn'], ['vndiamond', 'VNDIAMOND', 'VNDIAMOND', 'VN Diamond', 'DIA', 'vn'],
  ['vnfin', 'VNFIN', 'VNFIN', 'Tài chính (ngân hàng, chứng khoán, bảo hiểm)', 'FIN', 'nganh'], ['vnreal', 'VNREAL', 'VNREAL', 'Bất động sản', 'BĐS', 'nganh'],
  ['vnmat', 'VNMAT', 'VNMAT', 'Nguyên vật liệu (thép, hóa chất)', 'MAT', 'nganh'], ['vnind', 'VNIND', 'VNIND', 'Công nghiệp (xây dựng, vận tải)', 'IND', 'nganh'],
  ['vncons', 'VNCONS', 'VNCONS', 'Tiêu dùng thiết yếu (thực phẩm)', 'CONS', 'nganh'], ['vncond', 'VNCOND', 'VNCOND', 'Tiêu dùng không thiết yếu (bán lẻ)', 'COND', 'nganh'],
  ['vnene', 'VNENE', 'VNENE', 'Năng lượng (dầu khí)', 'ENE', 'nganh'], ['vnuti', 'VNUTI', 'VNUTI', 'Tiện ích (điện, nước, khí)', 'UTI', 'nganh'],
  ['vnit', 'VNIT', 'VNIT', 'Công nghệ thông tin', 'IT', 'nganh'], ['vnheal', 'VNHEAL', 'VNHEAL', 'Y tế', 'HEAL', 'nganh'],
];
export const SECTOR_GROUPS = VN.filter((x) => x[5] === 'nganh').map((x) => [x[0], x[1]]);

export const j = async (url, init) => {
  const r = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init && init.headers) } });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return r.json();
};

// nhớ kết quả của fn trong cache edge ttl giây (dùng cho dữ liệu ít đổi như lịch sử, danh sách ngành)
export async function cached(name, ttl, fn) {
  const cache = typeof caches !== 'undefined' && caches.default; const key = new Request('https://cache.bantinkinhte/' + name);
  if (cache) { const hit = await cache.match(key); if (hit) return hit.json(); }
  const v = await fn();
  if (cache) await cache.put(key, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + ttl } }));
  return v;
}

const round = (v) => (Math.abs(v) >= 100 ? Math.round(v * 100) / 100 : Math.abs(v) >= 1 ? Math.round(v * 10000) / 10000 : +v.toPrecision(5));
export const dayOf = (t, off = 7 * 3600) => Math.floor((t + off) / 86400);

// gộp theo ngày, giữ giá cuối cùng của mỗi ngày, bỏ giá trống; ts tính bằng giây
export function pack(ts, cs, off) {
  const m = new Map();
  ts.forEach((t, i) => { const c = cs[i]; if (typeof c === 'number' && isFinite(c) && c > 0) m.set(dayOf(t, off), round(c)); });
  const d = [...m.keys()].sort((a, b) => a - b);
  return { d, c: d.map((x) => m.get(x)) };
}

const at = (d, c, x) => { let r = null; for (let i = 0; i < d.length && d[i] <= x; i++) r = c[i]; return r; };
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;

// chỉ số tóm tắt từ chuỗi giá đóng cửa ngày d/c (đã gồm giá hiện tại ở cuối)
export function stats(d, c) {
  const n = c.length; if (n < 2) return {};
  const p = c[n - 1], last = d[n - 1];
  const ret = (x) => { const v = at(d, c, x); return v ? p / v - 1 : null; };
  const y0 = Math.floor(Date.UTC(new Date(last * 864e5).getUTCFullYear(), 0, 1) / 864e5) - 1;
  const i1y = d.findIndex((x) => x >= last - 365); const yr = c.slice(Math.max(0, i1y));
  let peak = yr[0], mdd = 0; yr.forEach((v) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
  const lr = []; for (let i = 1; i < yr.length; i++) lr.push(Math.log(yr[i] / yr[i - 1]));
  const mu = avg(lr); const vol = Math.sqrt(lr.reduce((s, v) => s + (v - mu) ** 2, 0) / Math.max(1, lr.length - 1)) * Math.sqrt(lr.length * 365 / Math.max(1, last - d[Math.max(0, i1y)]));
  // RSI 14 phiên kiểu Wilder
  let rsi = null;
  if (n > 15) {
    let g = 0, l = 0;
    for (let i = 1; i <= 14; i++) { const x = c[i] - c[i - 1]; if (x > 0) g += x; else l -= x; }
    g /= 14; l /= 14;
    for (let i = 15; i < n; i++) { const x = c[i] - c[i - 1]; g = (g * 13 + Math.max(0, x)) / 14; l = (l * 13 + Math.max(0, -x)) / 14; }
    rsi = l === 0 ? 100 : Math.round((100 - 100 / (1 + g / l)) * 10) / 10;
  }
  const ma = (k) => (n >= k ? avg(c.slice(n - k)) : null);
  const r4 = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10000) / 10000 : null);
  return {
    r: { w: r4(ret(last - 7)), m: r4(ret(last - 30)), m3: r4(ret(last - 91)), ytd: r4(ret(y0)), y: r4(ret(last - 365)) },
    hi52: Math.max(...yr), lo52: Math.min(...yr), ma50: ma(50) && round(ma(50)), ma200: ma(200) && round(ma(200)), rsi, vol: r4(vol), mdd: r4(mdd),
    sp: c.slice(-66).map(round), spd: d[Math.max(0, n - 66)],
  };
}

// nối giá hiện tại vào cuối chuỗi lịch sử theo ngày giao dịch
export function withLive(h, price, day) {
  const d = h.d.slice(), c = h.c.slice();
  if (typeof price !== 'number' || !d.length) return { d, c };
  if (day > d[d.length - 1]) { if (price !== c[c.length - 1]) { d.push(day); c.push(price); } } else c[c.length - 1] = price;
  return { d, c };
}

export async function yahooChart(sym, from, to) {
  const x = (await j(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=${from}&period2=${to}&interval=1d`)).chart.result[0];
  return pack(x.timestamp || [], (x.indicators.quote[0] || {}).close || [], (x.meta && x.meta.gmtoffset) || 0);
}
export async function vndirect(sym, from, to) {
  const x = await j(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${encodeURIComponent(sym)}&from=${from}&to=${to}`);
  return pack(x.t || [], x.c || []);
}
