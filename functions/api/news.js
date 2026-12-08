// Cloudflare Pages Function: GET /api/news
// Gom tin mới từ RSS của các báo kinh tế Việt Nam, gắn nhóm tài sản theo từ khóa. Cache 10 phút ở edge.
// Chỉ trả tiêu đề, đoạn tóm tắt ngắn của chính báo và link gốc để người đọc mở bài trên trang báo.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const FEEDS = [
  ['VnExpress', 'https://vnexpress.net/rss/kinh-doanh.rss'],
  ['CafeF', 'https://cafef.vn/thi-truong-chung-khoan.rss'],
  ['CafeF', 'https://cafef.vn/tai-chinh-ngan-hang.rss'],
  ['VnEconomy', 'https://vneconomy.vn/chung-khoan.rss'],
  ['Vietstock', 'https://vietstock.vn/830/chung-khoan/co-phieu.rss'],
  ['Tuổi Trẻ', 'https://tuoitre.vn/rss/kinh-doanh.rss'],
];
const GROUPS = {
  vn: ['vn-index', 'vnindex', 'chứng khoán', 'cổ phiếu', 'hose', 'hnx', 'khối ngoại', 'cổ tức', 'vn30', 'niêm yết', 'thanh khoản'],
  vang: ['vàng', 'sjc', 'kim loại quý', 'bạc'],
  tien: ['lãi suất', 'tiết kiệm', 'tiền gửi', 'tỷ giá', 'usd', 'đô la', 'ngân hàng nhà nước', 'tín dụng', 'trái phiếu'],
  crypto: ['bitcoin', 'crypto', 'tiền số', 'tiền mã hóa', 'tài sản số', 'ethereum', 'blockchain'],
  my: ['fed', 'mỹ', 'phố wall', 'nasdaq', 's&p', 'dow jones', 'nvidia', 'trump', 'trung quốc', 'thế giới'],
};

const ent = (s) => s.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const cdata = (s) => (s || '').replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? cdata(m[1]).trim() : ''; };

function parse(src, xml) {
  const items = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const x = m[0];
    const title = ent(ent(tag(x, 'title'))).replace(/\s+/g, ' ').trim();
    const link = ent(tag(x, 'link')).trim();
    const raw = ent(tag(x, 'description'));
    const img = (raw.match(/<img[^>]+src=["']([^"']+)/i) || x.match(/<enclosure[^>]+url=["']([^"']+)/i) || [])[1] || '';
    let desc = ent(raw.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (desc.length > 220) desc = desc.slice(0, 217).replace(/\s+\S*$/, '') + '…';
    const t = Date.parse(tag(x, 'pubDate'));
    if (!title || !/^https?:\/\//.test(link)) continue;
    const low = (title + ' ' + desc).toLowerCase();
    const g = Object.keys(GROUPS).filter((k) => GROUPS[k].some((w) => low.includes(w)));
    items.push({ title, link, desc, img: /^https?:\/\//.test(img) ? img : '', t: isFinite(t) ? t : null, src, g });
  }
  return items;
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/news', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const res = await Promise.allSettled(FEEDS.map(async ([src, u]) => {
    const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml' } });
    if (!r.ok) throw new Error(u + ' ' + r.status);
    return parse(src, await r.text());
  }));
  const seen = new Set();
  const items = res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter((x) => { const k = x.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 160);
  const out = new Response(JSON.stringify({ t: Date.now(), items, loi: FEEDS.filter((f, i) => res[i].status === 'rejected').map((f) => f[1]) }),
    { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=300' } });
  if (items.length) waitUntil(cache.put(key, new Response(out.clone().body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600' } })));
  return out;
}
