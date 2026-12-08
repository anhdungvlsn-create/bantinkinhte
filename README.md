# Bản tin kinh tế – bantinkinhte.pages.dev

Web dạng app tài chính (nền tối mặc định, có nền sáng), 5 trang:

- **Hôm nay**: bản tin 1 phút, nhiệt kế tâm lý, đếm ngược sự kiện lớn, đèn theo 4 nhóm tài sản (Cổ phiếu VN, Tiền gửi & USD, Vàng, Crypto & CK Mỹ) kết hợp nhận định bản tin với xu hướng giá thật, danh sách "việc cần để ý hôm nay" tự tạo, tin mới nhất, lịch sự kiện thêm được vào lịch điện thoại.
- **Thị trường**: bảng giá trực tiếp (cập nhật mỗi phút), biểu đồ lịch sử 5 năm và so sánh %, thống kê năm nay (lời/lỗ, sụt giảm lớn nhất, biến động, lời/lỗ từng tháng, có quy ra VND), độ rộng và khối ngoại sàn HOSE, vàng SJC/nhẫn và chênh với thế giới, rổ VN30 trực tiếp, lãi suất tiết kiệm các ngân hàng, công cụ tính.
- **Chiến lược**: chạy thử 9 phương pháp đầu tư nổi tiếng (mua và nắm giữ, DCA, MA200, giao cắt vàng, mua khi hoảng loạn, 60/40, danh mục vĩnh cửu, động lượng kép, so với gửi tiết kiệm) trên giá thật, tính bằng VND, có phí giao dịch.
- **Tin tức**: tin RSS trực tiếp có lọc theo nhóm và tìm kiếm, nhận định chi tiết, "vì sao", kịch bản, sổ chấm dự báo công khai, lưu trữ bản tin.
- **Học**: bài học 1 phút chọn theo tin trong ngày kèm ví dụ bằng số thật, sơ đồ nhân quả có mô phỏng tình huống, 5 câu ôn, từ điển.

## Cách hoạt động

- Trang tĩnh, không cần build: `index.html`, `style.css`, và các script dùng chung biến `BT`: `core.js` (định dạng, trạng thái, lịch sử giá), `market.js` (trang Thị trường), `strategy.js` (chạy thử phương pháp), `learn.js` (trang Học), `app.js` (điều hướng, tải dữ liệu, Hôm nay, Tin tức). Đổi file CSS/JS thì tăng số `?v=` trong `index.html` để trình duyệt không dùng bản cũ.
- Cloudflare Pages Functions (`functions/api/`), có cache ở edge:
  - `sheet.js`: đọc Google Sheet **"Sổ dự báo kinh tế"** (tab `Trang` ô A2 = JSON bản tin chi tiết, `Dự báo`, `Bản tin`), cache 5 phút.
  - `live.js`: giá trực tiếp từ Yahoo Finance, SSI iBoard (VN-Index, VN30), PNJ (vàng SJC, nhẫn), Vietcombank (USD), CafeF (lãi suất). Cache 60 giây. Nguồn nào lỗi thì ghi vào `loi`, các nguồn khác vẫn chạy.
  - `history.js`: giá đóng cửa 6 năm (Yahoo, VNDirect). Cache 6 giờ.
  - `news.js`: tin RSS từ VnExpress, CafeF, VnEconomy, Vietstock, Tuổi Trẻ. Cache 10 phút.
- Dữ liệu KHÔNG nằm trong repo. Bản tin tự động (Claude, chạy 6h23 và 20h41 giờ VN) ghi vào Sheet → web tự cập nhật sau tối đa ~5 phút.

## Triển khai trên Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → chọn repo này → Project name `bantinkinhte` → Framework preset: None, Build command: (để trống), Build output directory: `/` → Save and Deploy.

## Chạy thử ở máy

```
npx wrangler pages dev .
```
