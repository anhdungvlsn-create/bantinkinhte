// Cloudflare Pages Function: GET /api/live
// Giá trực tiếp từ nguồn công khai: Yahoo Finance (khoảng 80 thị trường thế giới), SSI iBoard (chỉ số và ngành Việt Nam, rổ VN30),
// PNJ (vàng trong nước), Vietcombank (tỷ giá), CafeF (lãi suất tiết kiệm). Mỗi tài sản kèm chỉ số tóm tắt 1 năm (lời/lỗ theo kỳ,
// đỉnh/đáy 52 tuần, MA50/MA200, RSI, biến động, đường giá 3 tháng). Cache 60 giây ở edge. Nguồn nào lỗi thì bỏ qua nguồn đó.
import { UA, YAHOO, VN, j, cached, pack, stats, withLive, dayOf, vndirect } from '../_lib/danh-muc.js';

const meta = (g, n, s, unit, usd) => ({ g, n, s, unit, usd: !!usd });

async function yahooBatch(list) {
  const syms = list.map((x) => encodeURIComponent(x[1])).join(',');
  const d = await j(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${syms}&range=1y&interval=1d`);
  const out = [];
  for (const r of d.spark.result || []) {
    const def = list.find((x) => x[1] === r.symbol); const x = r.response && r.response[0]; const m = x && x.meta;
    if (!def || !m || typeof m.regularMarketPrice !== 'number') continue;
    const off = m.gmtoffset || 0; const h = pack(x.timestamp || [], ((x.indicators || {}).quote || [{}])[0].close || [], off);
    let day = dayOf(m.regularMarketTime, off), price = m.regularMarketPrice, t = m.regularMarketTime * 1000;
    // giá "trực tiếp" cũ hơn phiên cuối của lịch sử (Yahoo ngừng cập nhật hoặc đổi hợp đồng, như quặng sắt TIO=F trả giá năm 2021)
    // thì bỏ, dùng giá đóng cửa phiên cuối để không tạo cú nhảy giả trên đồ thị
    const ld = h.d.length ? h.d[h.d.length - 1] : null;
    if (ld !== null && day < ld) { day = ld; price = h.c[h.c.length - 1]; t = Math.max(...(x.timestamp || [0])) * 1000; }
    const s = withLive(h, price, day);
    // giá đóng cửa phiên trước = phiên cuối cùng có ngày nhỏ hơn ngày giao dịch hiện tại
    let prev = null; for (let i = s.d.length - 1; i >= 0; i--) if (s.d[i] < day) { prev = s.c[i]; break; }
    out.push({ k: def[0], ...meta(def[4], def[2], def[3], def[5], def[6]), name: def[2], price, prev, chg: prev ? price / prev - 1 : null,
      t, src: 'Yahoo Finance', ...stats(s.d, s.c) });
  }
  return out;
}
async function yahoo() {
  const parts = []; for (let i = 0; i < YAHOO.length; i += 20) parts.push(YAHOO.slice(i, i + 20));
  const res = await Promise.allSettled(parts.map(yahooBatch));
  const out = res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!out.length) throw new Error('yahoo');
  return out;
}

// lịch sử 400 ngày của chỉ số Việt Nam, cache 1 giờ
const vnHist = () => cached('vnhist-v1', 3600, async () => {
  const to = Math.floor(Date.now() / 1000), from = to - 400 * 86400;
  const res = await Promise.allSettled(VN.map((x) => vndirect(x[2], from, to)));
  return Object.fromEntries(res.map((r, i) => [VN[i][0], r.status === 'fulfilled' ? r.value : null]));
});
async function vnIndex() {
  const H = await vnHist().catch(() => ({}));
  const one = async ([k, id, , name, s, g]) => {
    const d = (await j(`https://iboard-query.ssi.com.vn/exchange-index/${id}?hasHistory=false`)).data;
    const price = d.indexValue, prev = d.prevIndexValue;
    const h = H[k]; const st = h && h.d.length ? withLive(h, price, dayOf(Date.now() / 1000)) : null;
    return { k, ...meta(g, name, s, 'điểm'), name, price, prev, chg: prev ? price / prev - 1 : null, t: d.time, src: 'SSI iBoard',
      breadth: { up: d.advances, down: d.declines, flat: d.nochanges, ceil: d.ceiling, floor: d.floor }, value: d.totalValue, ...(st ? stats(st.d, st.c) : {}) };
  };
  const res = await Promise.allSettled(VN.map(one));
  const out = res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!out.length) throw new Error('ssi');
  return out;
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
  const row = (masp, k, name, s) => {
    const x = (d.data || []).find((r) => r.masp === masp); if (!x || !+x.giaban) return null;
    return { k, ...meta('vang', name, s, 'triệu/lượng'), name, price: x.giaban / 100, buy: x.giamua / 100, sell: x.giaban / 100, chg: null, t, src: 'PNJ' };
  };
  return [row('SJC', 'sjc', 'Vàng SJC', 'SJC'), row('N24K', 'nhan', 'Vàng nhẫn 999.9', 'Nhẫn')].filter(Boolean);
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

// Tỷ giá Vietcombank: USD vào bảng giá, mọi ngoại tệ vào bảng tỷ giá
async function vcb() {
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const d = await j('https://www.vietcombank.com.vn/api/exchangerates?date=' + now);
  const all = (d.Data || []).map((x) => ({ ma: x.currencyCode, ten: x.currencyName, tm: +x.cash || null, ck: +x.transfer || null, ban: +x.sell || null })).filter((x) => x.ban);
  const u = all.find((x) => x.ma === 'USD'); if (!u) throw new Error('vcb');
  return { items: [{ k: 'vcb', ...meta('vang', 'USD Vietcombank', 'USD', 'VND'), name: 'USD Vietcombank', price: u.ban, buy: u.ck, sell: u.ban, cash: u.tm, chg: null, t: Date.parse(d.UpdatedDate), src: 'Vietcombank' }], tygia: all };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default; const key = new Request(new URL('/api/live?v=2', request.url).toString());
  const hit = await cache.match(key); if (hit) return hit;
  const jobs = { yahoo: yahoo(), vn: vnIndex(), gold: gold(), vcb: vcb(), stocks: vn30Stocks(), rates: rates() };
  const res = await Promise.allSettled(Object.values(jobs));
  const names = Object.keys(jobs); const err = [];
  const got = Object.fromEntries(res.map((r, i) => { if (r.status === 'rejected') err.push(names[i]); return [names[i], r.status === 'fulfilled' ? r.value : null]; }));
  const body = JSON.stringify({ t: Date.now(), items: [...(got.vn || []), ...(got.gold || []), ...((got.vcb && got.vcb.items) || []), ...(got.yahoo || [])],
    tygia: (got.vcb && got.vcb.tygia) || [], stocks: got.stocks || [], laisuat: got.rates || [], loi: err });
  const out = new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' } });
  if (!err.length || got.yahoo) waitUntil(cache.put(key, out.clone()));
  return out;
}
