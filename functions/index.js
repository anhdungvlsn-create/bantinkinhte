// Cloudflare Pages Function cho trang chủ "/": chèn tiêu đề và 3 điểm chính của bản tin mới nhất vào thẻ chia sẻ
// (og:title, og:description) để link gửi qua Zalo, Facebook, Messenger hiện đúng nội dung hôm nay.
// Đọc tab "Trang" ô A2 của Google Sheet (cache 5 phút ở edge). Lỗi hoặc chậm quá 2,5 giây thì trả trang gốc.
const SHEET_ID = '16qlaGM7msjkN6KF34A2c2lnCk3U7SKvlfLtdotnR_bw';
const GID_TRANG = 4;

// ô đầu tiên của dòng thứ 2 trong CSV (ô có thể chứa dấu phẩy, xuống dòng, ngoặc kép)
function a2(csv) {
  let i = 0, row = 0; const n = csv.length;
  while (i < n) {
    let cell = '';
    if (csv[i] === '"') {
      i++;
      while (i < n) { if (csv[i] === '"') { if (csv[i + 1] === '"') { cell += '"'; i += 2; continue; } i++; break; } cell += csv[i++]; }
    } else { while (i < n && csv[i] !== ',' && csv[i] !== '\n' && csv[i] !== '\r') cell += csv[i++]; }
    if (row === 1) return cell;
    // bỏ qua phần còn lại của dòng
    while (i < n && csv[i] !== '\n') { if (csv[i] === '"') { i++; while (i < n && !(csv[i] === '"' && csv[i + 1] !== '"')) i += csv[i] === '"' ? 2 : 1; } i++; }
    i++; row++;
  }
  return '';
}

const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

async function brief() {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID_TRANG}`, { redirect: 'follow', signal: ctl.signal, cf: { cacheTtl: 300, cacheEverything: true } });
    if (!r.ok) return null;
    const raw = a2(await r.text()); if (!raw || raw[0] !== '{') return null;
    return JSON.parse(raw);
  } catch (e) { return null; } finally { clearTimeout(t); }
}

export async function onRequestGet(ctx) {
  const res = await ctx.next();
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
  const b = await brief();
  if (!b || !b.tieu_de) return res;
  const title = cut(String(b.tieu_de), 110);
  const desc = cut((b.ba_diem || []).map(String).join(' · ') || 'Giá trực tiếp, đèn tín hiệu và lịch sự kiện kinh tế trong 1 phút.', 280);
  const set = (v) => ({ element(e) { e.setAttribute('content', v); } });
  return new HTMLRewriter()
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[name="description"]', set(desc))
    .on('title', { element(e) { e.setInnerContent('Bản tin kinh tế · ' + title); } })
    .transform(new Response(res.body, { status: res.status, headers: { ...Object.fromEntries(res.headers), 'cache-control': 'public, max-age=0, must-revalidate' } }));
}
