// Cloudflare Pages Function: GET /api/lich
// Lịch sự kiện: lịch kinh tế thế giới tuần này và tuần sau (Forex Factory, chỉ giữ tin tác động lớn và tin vừa của Mỹ, Trung Quốc),
// sự kiện doanh nghiệp Việt Nam sắp tới (ngày giao dịch không hưởng quyền: cổ tức, phát hành thêm...) từ SSI iBoard. Cache 30 phút.
import { j, cached } from '../_lib/danh-muc.js';

const FF = ['https://nfs.faireconomy.media/ff_calendar_thisweek.json', 'https://nfs.faireconomy.media/ff_calendar_nextweek.json'];
const EX = ['hose', 'hnx', 'upcom'];

async function world() {
  const res = await Promise.allSettled(FF.map((u) => cached('ff-' + u.slice(-13), 3600, () => j(u))));
  const seen = new Set(); const out = [];
  res.forEach((r) => {
    if (r.status !== 'fulfilled') return;
    for (const x of r.value || []) {
      const keep = x.impact === 'High' || (x.impact === 'Medium' && ['USD', 'CNY'].includes(x.country));
      const id = x.country + x.date + x.title; if (!keep || seen.has(id)) continue; seen.add(id);
      out.push({ qg: x.country, ten: x.title, t: Date.parse(x.date), muc: x.impact === 'High' ? 2 : 1, dubao: x.forecast || '', truoc: x.previous || '' });
    }
  });
  if (!res.some((r) => r.status === 'fulfilled')) throw new Error(String(res[0].reason && res[0].reason.message || 'ff'));
  return out.sort((a, b) => a.t - b.t);
}

async function corp() {
  const res = await Promise.allSettled(EX.map((e) => j('https://iboard-query.ssi.com.vn/stock/exchange/' + e)));
  const seen = new Set(); const out = [];
  const today = Math.floor((Date.now() + 7 * 3600e3) / 864e5);
  res.forEach((r, i) => {
    if (r.status !== 'fulfilled') return;
    for (const s of r.value.data || []) {
      for (const e of s.corporateEvents || []) {
        const m = String(e.exrightDate || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); if (!m || seen.has(e._id)) continue; seen.add(e._id);
        const t = Date.parse(`${m[3]}-${m[2]}-${m[1]}T09:00:00+07:00`); if (Math.floor((t + 7 * 3600e3) / 864e5) < today - 1) continue;
        out.push({ ma: s.stockSymbol, san: i, ten: String(e.eventTitle || '').replace(new RegExp('^' + s.stockSymbol + '\\s*-\\s*'), ''), loai: e.eventListCode || '', t, gt: s.nmTotalTradedValue || 0 });
      }
    }
  });
  return out.sort((a, b) => a.t - b.t);
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/lich?v=1', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const [w, c] = await Promise.allSettled([world(), corp()]);
  const loi = [w.status === 'rejected' && 'the_gioi', c.status === 'rejected' && 'doanh_nghiep'].filter(Boolean);
  // ghi lý do lỗi để dễ dò nguồn nào bị chặn
  const ly_do = [w, c].filter((r) => r.status === 'rejected').map((r) => String(r.reason && r.reason.message || r.reason).slice(0, 160));
  const out = new Response(JSON.stringify({ t: Date.now(), the_gioi: w.status === 'fulfilled' ? w.value : [], doanh_nghiep: c.status === 'fulfilled' ? c.value : [], loi, ly_do }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=1800' } });
  if (!loi.length) waitUntil(cache.put(key, out.clone()));
  return out;
}
