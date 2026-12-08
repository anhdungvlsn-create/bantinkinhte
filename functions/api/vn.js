// Cloudflare Pages Function: GET /api/vn
// Toàn bộ cổ phiếu 3 sàn HOSE, HNX, UPCoM từ SSI iBoard, kèm ngành (theo các rổ chỉ số ngành của HOSE). Cache 60 giây ở edge.
// Mỗi mã là một mảng gọn: [mã, sàn, ngành, giá, tham chiếu, trần, sàn giá, giá trị GD (đồng), khối ngoại mua, khối ngoại bán, khối lượng, tên]
import { SECTOR_GROUPS, j, cached } from '../_lib/danh-muc.js';

const EX = ['hose', 'hnx', 'upcom'];
// danh sách mã theo ngành ít đổi, nhớ 1 ngày
const sectors = () => cached('nganh-v1', 86400, async () => {
  const res = await Promise.allSettled(SECTOR_GROUPS.map(([, id]) => j('https://iboard-query.ssi.com.vn/stock/group/' + id)));
  const m = {};
  res.forEach((r, i) => { if (r.status === 'fulfilled') (r.value.data || []).forEach((s) => { m[s.stockSymbol] = SECTOR_GROUPS[i][0]; }); });
  return m;
});
const shortName = (s) => String(s || '').replace(/^(Cổ phiếu\s+)?(Công ty\s+)?(Cổ phần|CTCP)\s+/i, '').replace(/^Tổng Công ty\s+/i, 'TCT ').trim();

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/vn?v=1', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const [sec, ...lists] = await Promise.allSettled([sectors(), ...EX.map((e) => j('https://iboard-query.ssi.com.vn/stock/exchange/' + e))]);
  const ng = sec.status === 'fulfilled' ? sec.value : {}; const loi = [];
  const s = [];
  lists.forEach((r, i) => {
    if (r.status !== 'fulfilled') { loi.push(EX[i]); return; }
    for (const x of r.value.data || []) {
      if (x.stockType !== 's' || !x.refPrice) continue;
      s.push([x.stockSymbol, i, ng[x.stockSymbol] || '', x.matchedPrice || x.refPrice, x.refPrice, x.ceiling, x.floor, x.nmTotalTradedValue || 0,
        x.buyForeignValue || 0, x.sellForeignValue || 0, x.nmTotalTradedQty || 0, shortName(x.companyNameVi)]);
    }
  });
  const out = new Response(JSON.stringify({ t: Date.now(), s, loi }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' } });
  if (s.length) waitUntil(cache.put(key, out.clone()));
  return out;
}
