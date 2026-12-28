// Cloudflare Pages Function: GET /api/fund?k=FPT,HPG,...
// Chỉ số tài chính theo quý (tính 4 quý gần nhất) của cổ phiếu Việt Nam từ Vietcap IQ, từ 2018.
// Tối đa 20 mã mỗi lần, mỗi mã cache riêng 1 ngày ở edge (báo cáo tài chính chỉ đổi theo quý).
// Trả về { t, s: { MÃ: { q: [năm*10+quý], cap (tỷ đồng), sh (số cổ phiếu), pe, pb, roe, roic, de, gm, nm, dy, nim, npl, casa, car } }, loi: [mã lỗi] }.
// Dòng quý gần nhất được Vietcap tính lại theo giá hằng ngày.
import { UA } from '../_lib/danh-muc.js';

const MAX = 20;
const F = { cap: 'marketCap', pe: 'pe', pb: 'pb', roe: 'roe', roic: 'roic', de: 'debtToEquity', gm: 'grossMargin', nm: 'afterTaxProfitMargin', dy: 'dividendYield', nim: 'netInterestMargin', npl: 'npl', casa: 'casaRatio', car: 'car' };
const r4 = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 1e4) / 1e4 : null);

async function one(sym, origin, waitUntil) {
  const cache = caches.default; const key = new Request(origin + '/api/fund1?k=' + sym + '&v=1');
  const hit = await cache.match(key); if (hit) return hit.json();
  const r = await fetch('https://iq.vietcap.com.vn/api/iq-insight-service/v1/company/' + sym + '/statistics-financial', { headers: { 'User-Agent': UA, accept: 'application/json' } });
  if (!r.ok) throw new Error(sym + ' ' + r.status);
  const d = ((await r.json()).data || []).filter((x) => x.ratioType === 'RATIO_TTM').sort((a, b) => a.yearReport - b.yearReport || a.quarter - b.quarter);
  if (!d.length) throw new Error('không có ' + sym);
  const out = { q: d.map((x) => x.yearReport * 10 + x.quarter) };
  Object.entries(F).forEach(([k, f]) => { out[k] = d.map((x) => (k === 'cap' ? Math.round(x[f] / 1e9) : r4(x[f]))); });
  out.sh = d.map((x) => x.numberOfSharesMktCap || null);
  waitUntil(cache.put(key, new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } })));
  return out;
}

export async function onRequestGet({ request, waitUntil }) {
  const u = new URL(request.url);
  const ks = [...new Set((u.searchParams.get('k') || '').toUpperCase().split(',').map((s) => s.trim()).filter((s) => /^[A-Z0-9]{3,4}$/.test(s)))].slice(0, MAX);
  if (!ks.length) return new Response(JSON.stringify({ loi: ['thiếu mã'] }), { status: 400, headers: { 'content-type': 'application/json; charset=utf-8' } });
  const res = await Promise.allSettled(ks.map((k) => one(k, u.origin, waitUntil)));
  const s = {}; const loi = [];
  res.forEach((r, i) => { if (r.status === 'fulfilled') s[ks[i]] = r.value; else loi.push(ks[i]); });
  return new Response(JSON.stringify({ t: Date.now(), s, loi }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
