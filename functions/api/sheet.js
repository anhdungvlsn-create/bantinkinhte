// Cloudflare Pages Function: GET /api/sheet?tab=<name>
// Đọc 1 tab của "Sổ dự báo kinh tế" (Google Sheet chia sẻ "ai có link cũng xem được")
// dưới dạng CSV, cache 5 phút ở edge. Chỉ cho phép các tab trong danh sách.
const SHEET_ID = '16qlaGM7msjkN6KF34A2c2lnCk3U7SKvlfLtdotnR_bw';
const TABS = { so_lieu: 0, du_bao: 1, ban_tin: 2, tong_ket: 3, trang: 4, gia_lich_su: 5 };

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const tab = url.searchParams.get('tab');
  if (!(tab in TABS)) {
    return new Response('tab không hợp lệ', { status: 400 });
  }
  const src = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${TABS[tab]}`;
  const res = await fetch(src, { redirect: 'follow', cf: { cacheTtl: 300, cacheEverything: true } });
  if (!res.ok) {
    return new Response('Không đọc được Google Sheet (' + res.status + ')', { status: 502 });
  }
  const text = await res.text();
  if (/^\s*<!DOCTYPE html/i.test(text)) {
    return new Response('Google Sheet chưa chia sẻ công khai', { status: 502 });
  }
  return new Response(text, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
}
