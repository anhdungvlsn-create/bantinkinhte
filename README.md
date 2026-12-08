# Bản tin kinh tế – bantinkinhte.pages.dev

Web công khai hiển thị bản tin kinh tế sáng/tối: đèn tín hiệu (vàng, bạc, Bitcoin, VN-Index, Mỹ & Nvidia, USD/VND), kịch bản, mã theo dõi, giá 30 ngày, lịch sự kiện, 5 câu ôn và sổ chấm dự báo công khai.

## Cách hoạt động

- Trang tĩnh (`index.html`, `style.css`, `app.js`), không cần build.
- Dữ liệu KHÔNG nằm trong repo. Trang gọi `/api/sheet?tab=...` (Cloudflare Pages Function trong `functions/api/sheet.js`), hàm này đọc Google Sheet **"Sổ dự báo kinh tế"** (chia sẻ "ai có link đều xem được") dưới dạng CSV và cache 5 phút.
- Các tab được đọc: `Trang` (ô A2 = JSON bản tin chi tiết mới nhất), `Số liệu`, `Dự báo`, `Bản tin`.
- Bản tin tự động (Claude, chạy 6h23 và 20h41 giờ VN) ghi vào Sheet → web tự cập nhật sau tối đa ~5 phút. Không cần commit hằng ngày.

## Triển khai trên Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → chọn repo này → Project name `bantinkinhte` → Framework preset: None, Build command: (để trống), Build output directory: `/` → Save and Deploy.

## Chạy thử ở máy

```
npx wrangler pages dev .
```
