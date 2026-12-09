# Ghi chú cho Claude

- Đây là web tĩnh, triển khai bằng Cloudflare Pages (project `bantinkinhte`, nhánh `main`). Không có bước build.
- Dữ liệu đến từ Google Sheet "Sổ dự báo kinh tế" (id 16qlaGM7msjkN6KF34A2c2lnCk3U7SKvlfLtdotnR_bw) qua `functions/api/sheet.js`. Không commit dữ liệu vào repo.
- Tab `Trang`, ô A2 chứa JSON bản tin chi tiết. Cấu trúc JSON xem ở project doc `claude/quy-trinh-ban-tin-kinh-te.md` (Project "Kinh Tế") hoặc suy ra từ `renderBrief` trong `app.js`. Đổi cấu trúc thì phải sửa cả quy trình bản tin.
- Giao diện tiếng Việt, dễ hiểu cho người mới. Số định dạng kiểu Việt Nam (1.650,07). Luôn giữ dòng "Thông tin tham khảo, không phải khuyến nghị đầu tư."
- d3 tải từ cdn.jsdelivr.net (d3@7.9.0).
- Mục Mô hình dự báo (`#mo-hinh`, cuối trang Chiến lược; `mo-hinh.html` chỉ chuyển hướng tới đó), code ở `mo-hinh.js` + `models.js`, tải cùng `strategy.js` khi mở trang Chiến lược: 8 mô hình dự báo xác suất tăng giá sau 5 phiên, backtest walk-forward từ 01/01/2026, chạy hoàn toàn trong trình duyệt. Dữ liệu: tab `Giá lịch sử` (gid 5) của Sheet — hàng 1 tên tài sản ở cột A,C,E,…,O; cột R hàng 2–9 là chuỗi "yymmdd:giá;…" do công thức GOOGLEFINANCE + TEXTJOIN tạo, tự cập nhật hằng ngày. Đừng đổi bố cục tab này nếu không sửa `mo-hinh.js`.
