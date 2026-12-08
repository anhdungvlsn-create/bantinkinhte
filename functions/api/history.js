// Cloudflare Pages Function: GET /api/history
// Giá đóng cửa theo ngày khoảng 6 năm gần nhất cho mọi tài sản, dùng cho biểu đồ, thống kê năm và chạy thử phương pháp đầu tư.
// Trả về { t: thời điểm, s: { khóa: { d: [số ngày kể từ 1/1/1970], c: [giá đóng cửa] } } }. Cache 6 giờ ở edge.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const YAHOO = [
  ['spx', '^GSPC'], ['ndx', '^IXIC'], ['dji', '^DJI'], ['n225', '^N225'], ['hsi', '^HSI'], ['xau', 'GC=F'], ['xag', 'SI=F'], ['wti', 'CL=F'],
  ['dxy', 'DX-Y.NYB'], ['us10y', '^TNX'], ['tlt', 'TLT'], ['nvda', 'NVDA'], ['btc', 'BTC-USD'], ['eth', 'ETH-USD'], ['usdvnd', 'VND=X'],
];
const VN = [['vnindex', 'VNINDEX'], ['vn30', 'VN30']];
const YEARS = 6;

const round = (v) => (Math.abs(v) >= 100 ? Math.round(v * 100) / 100 : Math.round(v * 10000) / 10000);
function pack(ts, cs) {
  // gộp theo ngày (giờ VN), giữ giá cuối cùng của mỗi ngày, bỏ giá trống
  const m = new Map();
  ts.forEach((t, i) => { const c = cs[i]; if (typeof c === 'number' && isFinite(c) && c > 0) m.set(Math.floor((t + 7 * 3600) / 86400), round(c)); });
  const d = [...m.keys()].sort((a, b) => a - b);
  return { d, c: d.map((x) => m.get(x)) };
}

async function yahoo(sym, from, to) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=${from}&period2=${to}&interval=1d`, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(sym + ' ' + r.status);
  const x = (await r.json()).chart.result[0];
  return pack(x.timestamp || [], (x.indicators.quote[0] || {}).close || []);
}
async function vndirect(sym, from, to) {
  const r = await fetch(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${sym}&from=${from}&to=${to}`, { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error(sym + ' ' + r.status);
  const x = await r.json();
  return pack(x.t || [], x.c || []);
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/history', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const to = Math.floor(Date.now() / 1000); const from = to - Math.round(YEARS * 365.25 * 86400);
  const jobs = [...YAHOO.map(([k, s]) => [k, yahoo(s, from, to)]), ...VN.map(([k, s]) => [k, vndirect(s, from, to)])];
  const res = await Promise.allSettled(jobs.map((x) => x[1]));
  const s = {}; const loi = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled' && r.value.d.length) s[jobs[i][0]] = r.value; else loi.push(jobs[i][0]); });
  const out = new Response(JSON.stringify({ t: Date.now(), s, loi }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  if (loi.length < 4) waitUntil(cache.put(key, new Response(out.clone().body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=21600' } })));
  return out;
}
