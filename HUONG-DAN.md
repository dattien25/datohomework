# BTVN Listening – Hướng dẫn triển khai (bản 2)

## Trong gói có gì
| File | Đưa lên đâu |
|---|---|
| `index.html`, `app.js`, `config.js`, `fonts/`, `audio/` | GitHub (repo Public) |
| `Code.gs` | Apps Script gắn với Google Sheet (riêng tư) |

Không có email hay mật khẩu học sinh nào trong các file. Học sinh được thêm từ trang quản trị và lưu trong Google Sheet của thầy.
`config.js` để trống `API_URL` = **chế độ demo** (dữ liệu chỉ lưu trên máy): quản trị `Chủ trang Demo` / `demo1234`, học sinh thử `hs@demo.vn` / `demo-1234`.

## 1. Google Sheet + Apps Script
1. Mở sheets.new → **Tiện ích mở rộng → Apps Script** → xoá code mẫu → dán toàn bộ `Code.gs` → Lưu.
2. Chọn hàm `setup` → **Chạy** → cấp quyền. Mở **Nhật ký thực thi**, chép **Mã thiết lập chủ trang** (dạng `LIS-XXXX-XXXX`). Các tab được tạo: Students, Responses, Dictation, Practice, Events, Tags.
3. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web** · Thực thi: **Tôi** · Truy cập: **Bất kỳ ai** → copy URL kết thúc bằng `/exec`. Mở thử link thấy `{"ok":true,...}` là được.

## 2. GitHub Pages
1. Tạo repo **Public** → **Add file → Upload files** → kéo `index.html, app.js, config.js` và 2 thư mục `fonts`, `audio`.
2. Sửa `config.js` trên GitHub: dán URL `/exec` vào `API_URL` → Commit.
3. **Settings → Pages** → Deploy from a branch → `main` / `root` → Save. Sau ~1 phút có link `https://<tên>.github.io/<repo>/`.

## 3. Tạo chủ trang & thêm học sinh
1. Mở link → bấm **Đăng nhập quản trị** (cuối trang, hoặc thêm `#admin` vào link) → nhập mã thiết lập, tên và mật khẩu (≥ 8 ký tự) → **Tạo chủ trang**.
2. Tab **Học sinh**: dán mỗi dòng `Họ tên, email` (hoặc 2 cột từ Excel), điền lớp → **Thêm & tạo mật khẩu**. Bấm **Sao chép tin nhắn** để gửi link + email + mật khẩu cho từng em (Zalo/Messenger).
3. Tab **Cài đặt**: dán link audio (nếu để audio ở nơi khác), số lần rời trang tối đa (mặc định 3), cho làm lại hay không, lời nhắn.
4. Tab **Quản trị viên** (chỉ chủ trang): thêm người cùng quản trị, hệ thống cấp mật khẩu tạm, lần đầu đăng nhập phải đổi.

Quên mật khẩu chủ trang: trong Google Sheet, menu **Listening → Đặt lại chủ trang** → lấy mã mới → tạo lại.

## Audio để ở nền tảng khác
Phần chính tả phát đúng đoạn của câu nên link audio phải **tua được**:
- Nên dùng: archive.org, Cloudinary, Dropbox (dán link chia sẻ, site tự đổi sang `raw=1`), hoặc giữ nguyên thư mục `audio/` trên GitHub (4 file ~4.4MB, chỉ tải khi học sinh bấm nghe).
- Google Drive: thường phát được nhưng hay **không tua được** và có thể bị chặn khi nhiều người nghe – không khuyên dùng.
Sau khi dán link, bấm **▶ Thử** trong tab Cài đặt để kiểm tra.

## Luật làm bài
- 4 đoạn trắc nghiệm (chọn 2) → xong cả 4 mới mở **chính tả**; đã sang chính tả thì không sửa trắc nghiệm.
- Rời trang (chuyển tab, mở app khác, khoá màn hình, tải lại/đóng trang) = 1 lần; đủ số lần tối đa → bài bị huỷ, xoá đáp án, phải làm lại từ đầu. Mọi lần rời trang và huỷ hiện ở tab **Đang làm & vi phạm** và sheet **Events**.
- Lưu ý: trên điện thoại, cuộc gọi đến hoặc kéo thanh thông báo cũng có thể bị tính. Dặn học sinh bật chế độ không làm phiền.
- Phân tích tính theo lần nộp gần nhất của mỗi em.

## Sửa sau này
- Sửa `Code.gs`: dán lại → **Quản lý bản triển khai → ✏ → Phiên bản mới** (URL giữ nguyên).
- Sửa web: tải đè file lên GitHub → Ctrl+F5.
- Mốc thời gian câu chính tả (`start`, `end`) nằm trong `app.js` (phần `HW_DATA`), là số ước lượng – nghe thử và chỉnh nếu lệch.

## Lỗi kết nối thường gặp
| Thông báo | Cách sửa |
|---|---|
| "Apps Script chưa có code mới" | Dán lại Code.gs → Phiên bản mới |
| "chưa được cấp quyền" | Chạy `setup` → Cho phép → Phiên bản mới |
| "chưa để Bất kỳ ai truy cập" | Triển khai: Truy cập = Bất kỳ ai (tài khoản trường có thể không có lựa chọn này → dùng Gmail cá nhân) |
| Dải vàng "Chế độ demo" vẫn hiện | `config.js` trên GitHub chưa có URL, hoặc trình duyệt còn cache → Ctrl+F5 |
