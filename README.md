# Bản tin kinh tế – bantinkinhte.pages.dev

Web tối giản (nền sáng mặc định, có nền tối), 5 trang:

- **Hôm nay**: bản tin 1 phút, đối chiếu bản tin trước với giá thật (kèm dự báo vừa chấm), cảnh báo giá của tôi, nhiệt kế tâm lý, đếm ngược sự kiện lớn, đèn theo 4 nhóm tài sản (Cổ phiếu VN, Tiền gửi & USD, Vàng, Crypto & CK Mỹ) kết hợp nhận định bản tin với xu hướng giá thật, danh sách "việc cần để ý hôm nay" tự tạo, sự kiện sắp diễn ra, điểm nhấn thị trường.
- **Thị trường**: 8 mục con (Toàn cảnh, Việt Nam, Chứng khoán thế giới, Hàng hóa, Tiền tệ & lãi suất, Crypto, Năm nay, Công cụ). Hơn 100 thị trường thế giới (chỉ số, hàng hóa, tiền tệ, lợi suất, crypto, cổ phiếu lớn) và toàn bộ cổ phiếu 3 sàn VN (bản đồ nhiệt theo ngành, xếp hạng, khối ngoại, tìm mã). Bấm vào tài sản bất kỳ để mở hồ sơ: biểu đồ có MA50/MA200, chỉ báo kỹ thuật, tính mùa vụ, tương quan, giới thiệu. Ngoài ra: bảng giá trực tiếp (cập nhật mỗi phút), biểu đồ lịch sử 5 năm và so sánh %, thống kê năm nay (lời/lỗ, sụt giảm lớn nhất, biến động, lời/lỗ từng tháng, có quy ra VND), độ rộng và khối ngoại sàn HOSE, vàng SJC/nhẫn và chênh với thế giới, rổ VN30 trực tiếp, lãi suất tiết kiệm các ngân hàng, công cụ tính.
- **Chiến lược**: chạy thử 9 phương pháp đầu tư nổi tiếng (mua và nắm giữ, DCA, MA200, giao cắt vàng, mua khi hoảng loạn, 60/40, danh mục vĩnh cửu, động lượng kép, so với gửi tiết kiệm) trên giá thật, tính bằng VND, có phí giao dịch.
- **Sự kiện** (thay Tin tức, `#tin-tuc` cũ vẫn chuyển tới đây): lịch kinh tế thế giới có mức độ quan trọng, sự kiện Việt Nam, lịch doanh nghiệp (cổ tức, họp ĐHCĐ…), thêm được vào lịch điện thoại; nhận định chi tiết, "vì sao", kịch bản, sổ chấm dự báo công khai (bỏ các dòng `Demo`), kiểm thử dự báo cả năm (`kiemthu.js`: mô hình xác suất theo trạng thái MA50 × đà tuần, học trên 3 năm trước ngày dự báo, chạy mỗi thứ Sáu cho 6 tài sản, chấm bằng giá thật, tính trong trình duyệt từ `/api/history`), lưu trữ bản tin.
- **Học**: bài học 1 phút chọn theo tin trong ngày kèm ví dụ bằng số thật, sơ đồ nhân quả có mô phỏng tình huống, 5 câu ôn, từ điển.

## Cách hoạt động

- Trang tĩnh, không cần build: `index.html`, `style.css`, và các script dùng chung biến `BT`: `core.js` (định dạng, trạng thái, lịch sử giá), `market.js` (trang Thị trường), `strategy.js` (chạy thử phương pháp), `learn.js` (trang Học), `profiles.js` (giới thiệu từng tài sản), `events.js` (lịch sự kiện hợp nhất), `world.js` (bảng tài sản, điểm nhấn, hồ sơ tài sản), `vietnam.js` (cổ phiếu 3 sàn), `tienich.js` (ô tìm nhanh phím `/` hoặc Ctrl+K, cảnh báo giá lưu trên máy, khối "Bản tin trước nói gì"), `app.js` (điều hướng, tải dữ liệu, Hôm nay, nhận định). `strategy.js`, `learn.js` và `kiemthu.js` không nằm trong `index.html`: `app.js` tải khi mở trang Chiến lược/Học/Sự kiện hoặc khi trình duyệt rảnh (`BT.need`), số `?v=` của 3 file này nằm trong `app.js`. Đổi file CSS/JS thì tăng số `?v=` trong `index.html` để trình duyệt không dùng bản cũ.
- `functions/index.js`: chèn tiêu đề và 3 điểm chính của bản tin mới nhất vào `og:title`/`og:description` của trang chủ để link chia sẻ qua Zalo, Facebook hiện đúng nội dung hôm nay. Ảnh xem trước là `og.png` (cố định). `_headers`: cache 1 giờ cho JS/CSS.
- Cloudflare Pages Functions (`functions/api/`), có cache ở edge:
  - `sheet.js`: đọc Google Sheet **"Sổ dự báo kinh tế"** (tab `Trang` ô A2 = JSON bản tin chi tiết, `Dự báo`, `Bản tin`), cache 5 phút.
  - Danh mục tài sản dùng chung ở `functions/_lib/danh-muc.js`.
  - `live.js`: giá trực tiếp (kèm đỉnh/đáy 52 tuần, MA, RSI) từ Yahoo Finance, SSI iBoard (VN-Index, VN30), PNJ (vàng SJC, nhẫn), Vietcombank (USD), CafeF (lãi suất). Cache 60 giây. Nguồn nào lỗi thì ghi vào `loi`, các nguồn khác vẫn chạy.
  - `history.js`: giá đóng cửa 6 năm (Yahoo, VNDirect). Cache 6 giờ.
  - `vn.js`: giá toàn bộ cổ phiếu HOSE, HNX, UPCoM từ SSI iBoard. Cache 60 giây.
  - `lich.js`: lịch kinh tế thế giới (Forex Factory) và lịch doanh nghiệp (SSI). Cache 30 phút.
- Dữ liệu KHÔNG nằm trong repo. Bản tin tự động (Claude, chạy 6h23 và 20h41 giờ VN) ghi vào Sheet → web tự cập nhật sau tối đa ~5 phút.

## Triển khai trên Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → chọn repo này → Project name `bantinkinhte` → Framework preset: None, Build command: (để trống), Build output directory: `/` → Save and Deploy.

## Chạy thử ở máy

```
npx wrangler pages dev .
```

## Mô hình dự báo (cuối trang Chiến lược, `/#mo-hinh`)

8 mô hình (tung đồng xu, tỷ lệ nền, đà 20 phiên, RSI, MA20/MA50, bước ngẫu nhiên có xu hướng, hồi quy logistic, tổ hợp) dự báo xác suất giá sau 5 phiên cao hơn hôm nay cho vàng (GLD), bạc (SLV), Bitcoin, Ethereum, S&P 500, Nasdaq, Nvidia, chứng khoán Việt Nam (VNM ETF). Kiểm định walk-forward từ 01/01/2026, không nhìn trước tương lai; tính lại trong trình duyệt mỗi lần mở trang từ tab "Giá lịch sử" của Sheet.
