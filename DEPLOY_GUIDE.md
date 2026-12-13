# Hướng Dẫn Cập Nhật Web GitHub Pages

Bạn đang gặp tình trạng "Vẫn thấy 1177 nghề" trên Web GitHub, lý do là vì code mới chưa được đẩy lên để GitHub cập nhật.

Hãy làm theo các bước sau:

## 1. Mở Terminal (Command Prompt hoặc Git Bash)
Tại thư mục dự án `myAIchatbotProject`:

```bash
# 1. Thêm tất cả các file đã sửa (bao gồm offlineStore.js mới)
git add .

# 2. Lưu thay đổi
git commit -m "Fix data: Update offline career list to 238 items"

# 3. Đẩy lên GitHub
git push origin main
```

## 2. Kiểm Tra GitHub Actions
1.  Truy cập repository của bạn trên GitHub.
2.  Bấm vào tab **Actions**.
3.  Bạn sẽ thấy một workflow đang chạy (màu vàng). Chờ nó chuyển sang màu xanh (Success).

## 3. Xóa Cache Trình Duyệt
Sau khi GitHub build xong (khoảng 2-3 phút):
1.  Vào trang Web GitHub Pages của bạn.
2.  Nhấn tổ hợp phím **Ctrl + Shift + R** (hoặc Cmd + Shift + R trên Mac) để tải lại trang và xóa dữ liệu cũ.

---
**Giải thích:**
- File `offlineStore.js` trên máy bạn ĐÃ SỬA (chứa 238 nghề).
- Web GitHub đang chạy phiên bản CŨ (chứa 1177 nghề).
- Bạn phải `git push` để GitHub lấy code mới của bạn và đưa lên Web.

---

# Deploy Backend trên Render + MongoDB Atlas

## Lỗi thường gặp: `SSL routines:ssl3_read_bytes:tlsv1 alert internal error` (alert 80) lúc "DB init failed"

Đây **không phải lỗi SSL/code**. Atlas đứng sau proxy TLS: khi IP nguồn không nằm trong
**IP Access List** của cluster, proxy sẽ ngắt handshake với alert 80 — bề ngoài trông như lỗi SSL.

Trên Render, egress IP là **động và thay đổi theo mỗi lần deploy/restart**, nên IP nhà bạn
đã whitelist (để chạy local) sẽ không khớp với IP của service. Cách khắc phục:

1. Vào [MongoDB Atlas](https://cloud.mongodb.com) → chọn cluster → **Security → Network Access**.
2. **Add IP Address → Allow access from anywhere → `0.0.0.0/0`** (đặt Comment tùy ý, vd `render-deploy`).
   Vẫn an toàn vì kết nối còn cần username/password trong `MONGODB_URI` (xác thực SCRAM).
3. Đợi vài phút cho Atlas áp dụng, rồi vào Render → **Manual Deploy → Deploy latest commit**
   (hoặc restart service).

Dấu hiệu nhận biết: chạy local kết nối bình thường nhưng trên Render fail đúng lỗi trên;
log backend (bản đã sửa) sẽ in rõ hướng dẫn này kèm host đích (đã che mật khẩu).

## Ghi chú cấu hình Render

- Build: `npm --prefix frontend install && npm --prefix backend install && npm --prefix frontend run build && node scripts/publishRoot.js`
- Start: `npm --prefix backend run start`
- Biến môi trường bắt buộc: `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY` (tùy chọn), `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
- Runtime Node: khai báo `engines.node >= 20` trong `package.json` gốc (tránh trôi phiên bản mặc định của Render).
