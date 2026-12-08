# Ghi chú cho Claude

- Đây là web tĩnh, triển khai bằng Cloudflare Pages (project `bantinkinhte`, nhánh `main`). Không có bước build.
- Dữ liệu đến từ Google Sheet "Sổ dự báo kinh tế" (id 16qlaGM7msjkN6KF34A2c2lnCk3U7SKvlfLtdotnR_bw) qua `functions/api/sheet.js`. Không commit dữ liệu vào repo.
- Tab `Trang`, ô A2 chứa JSON bản tin chi tiết. Cấu trúc JSON xem ở project doc `claude/quy-trinh-ban-tin-kinh-te.md` (Project "Kinh Tế") hoặc suy ra từ `renderBrief` trong `app.js`. Đổi cấu trúc thì phải sửa cả quy trình bản tin.
- Giao diện tiếng Việt, dễ hiểu cho người mới. Số định dạng kiểu Việt Nam (1.650,07). Luôn giữ dòng "Thông tin tham khảo, không phải khuyến nghị đầu tư."
- d3 tải từ cdn.jsdelivr.net (d3@7.9.0).
