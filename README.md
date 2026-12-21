# Sky War

Không chiến pixel 2–4 người ngay trên trình duyệt. Đấu đơn hoặc chia hai phe, có phòng tập một mình.

Tách ra từ PIXEL ARENA. Bản trong PIXEL ARENA vẫn giữ nguyên và không tự cập nhật theo repo này.

## Cách chơi

1. Tạo phòng, gửi mã 6 ký tự hoặc link mời cho bạn bè. Link có dạng `/?room=ABC234` và điền sẵn mã phòng.
2. Chủ phòng chọn bản đồ, chế độ (đấu đơn hoặc chia phe) và chỉnh chỉ số như máu, tốc độ bắn, sát thương, vòng bo.
3. Mỗi ván một mạng. Thắng đủ số ván đặt trước là vô địch. Hết trận, cả phòng cùng xác nhận thì chơi lại.

Người chơi mặc định vào bằng tài khoản ẩn danh. Đăng nhập Google là tuỳ chọn.

### Điều khiển

- **Bay:** WASD hoặc phím mũi tên.
- **Ngắm:** di chuột.
- **Bắn:** chuột trái hoặc phím cách.
- **Phóng tên lửa (sau khi nhặt được):** chuột phải hoặc phím E.
- **Biểu cảm:** phím 1 cười, 2 khóc, 3 trêu.
- **Khoá chuột trong khung game:** mặc định tắt, bật bằng nút trên thanh đầu màn hình, bấm Esc để nhả.
- **Phòng tập:** phím 4–9 và 0 thả vật phẩm để thử.

## Chạy trên máy

Cần Node.js bản 20 (từ 20.19) hoặc từ 22.12 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra, thường là `http://localhost:5173`.

| Lệnh | Việc làm |
| --- | --- |
| `npm run dev` | Chạy bản phát triển |
| `npm run build` | Build ra thư mục `dist` |
| `npm run preview` | Xem thử bản đã build |
| `npm run lint` | Kiểm tra code |

## Firebase

Hiện vẫn dùng chung dự án Firebase với PIXEL ARENA (cấu hình ở `src/firebase.js`):

- Phòng tạo ở đây và ở PIXEL ARENA nằm chung một chỗ, nên vào chéo mã phòng giữa hai trang được.
- Luật bảo mật của cơ sở dữ liệu (`database.rules.json`) vẫn nằm và được triển khai từ repo PIXEL ARENA.
- Muốn đăng nhập Google trên tên miền mới, thêm tên miền đó vào *Authentication → Settings → Authorized domains* trong Firebase Console.

## Cấu trúc thư mục

```
src/
  main.jsx            điểm vào, chỉ mở Sky War
  SkyWar/             toàn bộ game: giao diện, luật chơi, đồ hoạ, âm thanh, đồng bộ phòng
  auth/               đăng nhập ẩn danh / Google, tên và avatar người chơi
  components/         avatar (ảnh hoặc mặt pixel)
  shared/gameUi.js    tải font, chèn CSS, giảm chuyển động
  router.js           link mời ?room=
  firebase.js         kết nối Firebase, giờ theo máy chủ
public/none.png       avatar mặc định
```

## Đưa lên mạng

Dự án là trang tĩnh build bằng Vite. Trên Vercel chỉ cần trỏ vào repo; `vercel.json` đã chuyển mọi đường dẫn về `index.html`.

## Nguồn tài nguyên

- Máy bay và ô bản đồ: Kenney, *Pixel Shmup* (CC0).
- Nhạc nền: Juhani Junkala, *5 Chiptunes (Action)* trên OpenGameArt (CC0).
