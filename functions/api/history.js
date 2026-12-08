// Cloudflare Pages Function: GET /api/history
// Giá đóng cửa theo ngày khoảng 6 năm gần nhất, dùng cho biểu đồ, thống kê năm, chạy thử phương pháp đầu tư và hồ sơ từng thị trường.
// Không có tham số: trả bộ tài sản chính. ?k=khóa: một tài sản trong danh mục, hoặc mã cổ phiếu Việt Nam (vd ?k=FPT, giá tính bằng đồng).
// Trả về { t: thời điểm, s: { khóa: { d: [số ngày kể từ 1/1/1970], c: [giá đóng cửa] } } }. Cache 6 giờ ở edge.
import { YAHOO, VN, yahooChart, vndirect } from '../_lib/danh-muc.js';

const CORE = ['spx', 'ndx', 'dji', 'n225', 'hsi', 'xau', 'xag', 'wti', 'dxy', 'us10y', 'tlt', 'nvda', 'btc', 'eth', 'usdvnd', 'vnindex', 'vn30'];
const YEARS = 6;

const known = (k) => YAHOO.some((x) => x[0] === k) || VN.some((x) => x[0] === k) || /^[A-Z0-9]{3,4}$/.test(k);
function job(k, from, to) {
  const y = YAHOO.find((x) => x[0] === k); if (y) return yahooChart(y[1], from, to);
  const v = VN.find((x) => x[0] === k); if (v) return vndirect(v[2], from, to);
  // cổ phiếu Việt Nam: VNDirect trả giá theo nghìn đồng
  if (/^[A-Z0-9]{3,4}$/.test(k)) return vndirect(k, from, to).then((s) => ({ d: s.d, c: s.c.map((x) => Math.round(x * 1000)) }));
  return null;
}

export async function onRequestGet({ request, waitUntil }) {
  const u = new URL(request.url); const one = u.searchParams.get('k');
  const keys = one ? [one] : CORE;
  if (one && !known(one)) return new Response(JSON.stringify({ loi: ['không có ' + one] }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8' } });
  const cache = caches.default; const key = new Request(new URL('/api/history?v=2' + (one ? '&k=' + one : ''), request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const to = Math.floor(Date.now() / 1000); const from = to - Math.round(YEARS * 365.25 * 86400);
  const res = await Promise.allSettled(keys.map((k) => job(k, from, to)));
  const s = {}; const loi = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled' && r.value.d.length) s[keys[i]] = r.value; else loi.push(keys[i]); });
  const out = new Response(JSON.stringify({ t: Date.now(), s, loi }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  if (loi.length < Math.max(1, keys.length / 4)) waitUntil(cache.put(key, new Response(out.clone().body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=21600' } })));
  return out;
}
