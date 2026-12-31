# Lộ Trình Phát Triển — Chip Journal 🐾

## ✅ Đã Hoàn Thành

### Giai đoạn 1 — Nền tảng Nhật ký & Thư viện Ảnh/Video
- **Hồ sơ thú cưng**: Ảnh đại diện, tên, biệt danh, ngày sinh, ngày đón về nhà, giống loài, màu lông, giới tính, tính cách, món ăn yêu thích.
- **Bộ đếm tự động**: Đếm số năm/tháng/ngày ở bên gia đình & đếm ngược sinh nhật tiếp theo.
- **Dòng thời gian kỷ niệm**: Đăng bài kèm nhiều ảnh/video chất lượng gốc (lưu trực tiếp lên Google Drive cá nhân theo thư mục `ChipJournal/YYYY/MM`), chọn ngày kỷ niệm cũ, gắn thẻ `#Tag`, chọn nhanh người đăng.
- **Thư viện ảnh & video**: Hiển thị dạng lưới nhóm theo tháng/năm + Lightbox phóng to & tải bản gốc.

### Giai đoạn 2 — Sổ Sức Khỏe & Theo Dõi Cân Nặng (`/health`)
- **Biểu đồ cân nặng tương tác**: Theo dõi đà phát triển cân nặng theo thời gian kèm mốc tuổi, biến động tăng/giảm và ghi chú.
- **Lịch Tiêm phòng, Tẩy giun & Nhỏ gáy**: Tạo lịch từ mẫu phổ biến, tự động tính ngày hẹn tiếp theo, nút "Đã hoàn thành" 1 chạm, và **banner nhắc lịch tự động** trên trang chủ khi sắp đến hạn (7 ngày) hoặc quá hạn.
- **Nhật ký Khám thú y**: Lưu phòng khám, chẩn đoán, đơn thuốc, chi phí VNĐ và đính kèm ảnh sổ tiêm/hóa đơn vào `ChipJournal/Health/` trên Google Drive.

### Nâng cấp 2.5 — Phân Quyền & Trình Phát Video HD
- Tinh gọn thanh lọc tab Nhật ký (chỉ giữ lọc Người đăng và Thẻ).
- Khóa chặt quyền Sửa / Xóa theo tài khoản tạo dữ liệu ở cả giao diện và Supabase RLS.
- Nâng cấp trình phát video sang HTML5 `<video>` stream trực tiếp chất lượng gốc (HTTP Range `206` + Vercel Edge Cache) kèm nút chuyển dự phòng sang Google Drive Player.

### Giai đoạn 3 — Kỷ Niệm Sống Động, Tương Tác & PWA
- **Ngày này năm xưa / tháng trước (On This Day)**: Tự động hiện banner kỷ niệm trên đầu trang chủ khi trùng ngày tháng trước (năm đầu) hoặc năm trước.
- **Cột mốc cuộc đời (`/milestones`)**: Bảng `milestones` riêng (có mẫu gợi ý, liên kết bài viết, phân quyền theo người tạo) kết hợp tự động gom bài gắn thẻ `#lan-dau-tien` & `#sinh-nhat`.
- **Tương tác cho người thân & bạn bè**: Bộ 3 biểu cảm (`🐾` Dễ thương, `❤️` Yêu thích, `😂` Mắc cười) không cần đăng nhập + Lời chúc/Bình luận tự động hiển thị, chủ bài viết có quyền **Ẩn / Hiện lại / Xóa** (bảo vệ bằng Supabase RLS).
- **Cài đặt như App (PWA)**: `manifest.webmanifest`, bộ icon chuẩn `192×192`, `512×512`, `apple-icon.png`, Service Worker nhẹ và hướng dẫn cài app trong trang Cài đặt.

### Nâng cấp 3.5 — Notification (Chuông 🔔) & Web Push Notification
- **Biểu tượng Chuông 🔔 trên Navbar**: Hiển thị số thông báo chưa đọc, xem lại lịch sử thông báo, đánh dấu đã đọc / đọc tất cả, bấm nhảy thẳng tới bài viết hoặc sổ sức khỏe.
- **Web Push Notification đẩy ra điện thoại (Android, Desktop & iOS PWA)**: Hỗ trợ nhiều thiết bị cho mỗi tài khoản gia đình, tự động dọn subscription hết hạn, kèm công tắc bật/tắt & nút **Gửi thử thông báo ngay** trong `/settings`.
- **Tự động nhắc lịch hằng ngày lúc 8:00 sáng giờ VN** (`vercel.json` Cron): Nhắc lịch sức khỏe (tiêm phòng/tẩy giun/nhỏ gáy), chúc mừng sinh nhật bé mèo và kỷ niệm *Ngày này năm xưa / tháng trước*.
- **Thông báo tức thì (Realtime)**: Báo các thành viên khác khi có bài viết mới; báo chủ bài viết khi có người thân gửi lời chúc mới.

---

## 🚀 Các Giai Đoạn Tiếp Theo

### Giai đoạn 4 — Đa Thú Cưng & Tổng Kết Năm
- **Hỗ trợ nhiều bé mèo/thú cưng**: Bật bộ chuyển đổi thú cưng trên thanh điều hướng (tận dụng sẵn bảng `pets` đã thiết kế từ Giai đoạn 1) và cho phép gắn 1 bài viết cho nhiều bé cùng lúc.
- **Tổng kết năm (Year in Review)**: Trang thống kê cuối năm dễ thương (tổng số ảnh/video đã chụp, thẻ xuất hiện nhiều nhất, thành viên "nghiện chụp mèo" nhất, biểu đồ cân nặng trong năm).
- **Xuất sách ảnh (Photobook PDF)**: Chọn khoảng thời gian hoặc thẻ để xuất file PDF bố cục tạp chí mang đi in lưu niệm.
