// Cloudflare Pages Function: GET /api/ohlc?k=FPT,HPG,...&y=1.2
// Giá mở, cao, thấp, đóng cửa (đồng) và khối lượng theo ngày của cổ phiếu Việt Nam, từ VNDirect.
// Tối đa 20 mã mỗi lần, y là số năm (0,5–10). Nhận cả chỉ số VNINDEX, VN30, HNX, UPCOM. Mỗi mã cache riêng 6 giờ ở edge nên các lô khác nhau vẫn dùng lại được.
// Trả về { t, s: { MÃ: { d: [số ngày kể từ 1/1/1970], o, h, l, c, v } }, loi: [mã lỗi] }.
import { j, dayOf } from '../_lib/danh-muc.js';

const IDX = ['VNINDEX', 'VN30', 'HNX', 'UPCOM']; // chỉ số, dữ liệu từ 8/2017
const MAX = 20; // lô lớn hơn bị giới hạn subrequest của Cloudflare cắt bớt

async function one(sym, y, origin, waitUntil) {
  const cache = caches.default; const key = new Request(origin + '/api/ohlc1?k=' + sym + '&y=' + y);
  const hit = await cache.match(key); if (hit) return hit.json();
  const to = Math.floor(Date.now() / 1000); const from = to - Math.round(y * 365.25 * 86400);
  const x = await j(`https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${encodeURIComponent(sym)}&from=${from}&to=${to}`);
  if (x.s !== 'ok' || !x.t || !x.t.length) throw new Error('không có ' + sym);
  const p = (a) => a.map((v) => Math.round(v * 1000));
  const out = { d: x.t.map((t) => dayOf(t)), o: p(x.o), h: p(x.h), l: p(x.l), c: p(x.c), v: x.v };
  waitUntil(cache.put(key, new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=21600' } })));
  return out;
}

export async function onRequestGet({ request, waitUntil }) {
  const u = new URL(request.url);
  const ks = [...new Set((u.searchParams.get('k') || '').toUpperCase().split(',').map((s) => s.trim()).filter((s) => /^[A-Z0-9]{3,4}$/.test(s) || IDX.includes(s)))].slice(0, MAX);
  const y = Math.min(10, Math.max(0.5, +u.searchParams.get('y') || 1.2));
  if (!ks.length) return new Response(JSON.stringify({ loi: ['thiếu mã'] }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8' } });
  const res = await Promise.allSettled(ks.map((k) => one(k, y, u.origin, waitUntil)));
  const s = {}; const loi = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled') s[ks[i]] = r.value; else loi.push(ks[i]); });
  return new Response(JSON.stringify({ t: Date.now(), s, loi }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
