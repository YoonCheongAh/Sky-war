# Sky War

Không chiến pixel 2–4 người ngay trên trình duyệt. Đấu đơn hoặc chia hai phe, có phòng tập một mình.

Tách ra từ PIXEL ARENA. Bản trong PIXEL ARENA vẫn giữ nguyên và không tự cập nhật theo repo này.

## Cách chơi

1. Tạo phòng, gửi mã 6 ký tự hoặc link mời cho bạn bè. Link có dạng `/?room=ABC234` và điền sẵn mã phòng.
2. Chủ phòng chọn bản đồ, chế độ (đấu đơn hoặc chia phe) và chỉnh chỉ số như máu, tốc độ bắn, sát thương, vòng bo.
3. Mỗi ván một mạng. Thắng đủ số ván đặt trước là vô địch. Hết trận, cả phòng cùng xác nhận thì chơi lại.

Vào chơi ngay kiểu khách, chỉ cần đặt tên. Muốn lưu thành tích và lịch sử trận thì đăng ký bằng tên đăng nhập + mật khẩu hoặc đăng nhập Gmail. Một tài khoản có thể gắn cả hai cách.

### Điều khiển

- **Bay:** WASD hoặc phím mũi tên.
- **Ngắm:** di chuột.
- **Bắn:** chuột trái hoặc phím cách.
- **Phóng tên lửa (sau khi nhặt được):** chuột phải hoặc phím E.
- **Biểu cảm:** phím 1 cười, 2 khóc, 3 trêu.
- **Khoá chuột trong khung game:** mặc định tắt, bật bằng nút trên thanh đầu màn hình, bấm Esc để nhả.
- **Phòng tập:** phím 4–9 và 0 thả vật phẩm để thử.

## Chạy trên máy

Cần Node.js bản 20 (từ 20.19) hoặc từ 22.12 trở lên. Có hai phần: máy chủ game (`server/`) và trang web.

```bash
# cửa sổ 1: máy chủ game, cổng 2567
cd server
npm install
npm start

# cửa sổ 2: trang web
npm install
npm run dev
```

Mở địa chỉ Vite in ra, thường là `http://localhost:5173`. Trang tự nối tới `ws://<máy này>:2567/ws`.

Không đặt `MONGODB_URI` thì máy chủ vẫn chạy, chỉ là không có tài khoản (mọi người chơi kiểu khách). Muốn thử tài khoản trên máy thì đặt biến môi trường theo `server/.env.example`.

| Lệnh | Việc làm |
| --- | --- |
| `npm run dev` | Chạy bản phát triển |
| `npm run build` | Build ra thư mục `dist` |
| `npm run preview` | Xem thử bản đã build |
| `npm run lint` | Kiểm tra code |

## Máy chủ game

Sky War không còn dùng Firebase. Máy chủ riêng (`server/`, Node.js + WebSocket) giữ toàn bộ luật chơi:

- Trình duyệt chỉ gửi phím bấm, vị trí và lệnh bắn; máy chủ tính đạn trúng, máu, va chạm, vòng bo, vật phẩm, điểm. Sửa code trên trình duyệt không gian lận được.
- Luật dùng chung một file với trang web (`src/SkyWar/skyWarPhysics.js` và các file luật khác), nên hai bên luôn khớp.
- Phòng, phòng chờ, chọn màu, chia phe, chơi lại giữ như cũ. Phòng của Sky War và PIXEL ARENA giờ tách hẳn, không vào chéo mã phòng được nữa.
- Tài khoản và lịch sử trận lưu ở MongoDB Atlas. Cơ sở dữ liệu lỗi thì game vẫn chơi được kiểu khách.

| Biến môi trường (máy chủ) | Ý nghĩa |
| --- | --- |
| `PORT` | Cổng, Render tự đặt. Mặc định 2567 |
| `MONGODB_URI` | Chuỗi kết nối MongoDB Atlas |
| `MONGODB_DB` | Tên cơ sở dữ liệu, mặc định `skywar` |
| `JWT_SECRET` | Khoá ký vé đăng nhập. Bắt buộc khi `NODE_ENV=production` |
| `GOOGLE_CLIENT_ID` | Client id OAuth của Google. Bỏ trống thì không hiện nút Gmail |
| `ALLOWED_ORIGINS` | Các trang được phép kết nối, cách nhau dấu phẩy. Bỏ trống thì cho tất cả |

| Biến môi trường (trang web, Vercel) | Ý nghĩa |
| --- | --- |
| `VITE_SKYWAR_SERVER` | Địa chỉ WebSocket của máy chủ, vd. `wss://sky-war-server.onrender.com/ws` |

API của máy chủ: `GET /health`, `GET /config`, `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `POST /auth/password`, `GET /me`, `PATCH /me`, `GET /me/matches`, và WebSocket ở `/ws`.

## Cấu trúc thư mục

```
src/
  main.jsx            điểm vào, chỉ mở Sky War
  SkyWar/             toàn bộ game: giao diện, luật chơi, đồ hoạ, âm thanh, đồng bộ phòng
    skyWarNet.js      kết nối WebSocket tới máy chủ, giờ theo máy chủ
    skyWarPhysics.js  luật dùng chung với máy chủ (va chạm, đạn, vật phẩm)
    AccountPanel.jsx  thanh tài khoản, đăng nhập / đăng ký, lịch sử trận
  auth/               tài khoản: khách, mật khẩu, Gmail
  components/         avatar (ảnh hoặc mặt pixel)
  shared/gameUi.js    tải font, chèn CSS, giảm chuyển động
  router.js           link mời ?room=
public/none.png       avatar mặc định
server/
  src/index.js        HTTP + WebSocket, đọc vé đăng nhập
  src/rooms.js        phòng, phòng chờ, gửi trạng thái cho trình duyệt
  src/match.js        luật trong trận: bắn, trúng, máu, va chạm, bo, vật phẩm
  src/auth.js         mật khẩu (scrypt), vé JWT, kiểm tra token Google
  src/api.js          các đường dẫn /auth, /me
  src/db.js           kết nối MongoDB
  src/history.js      lưu trận đã xong, cộng thành tích
render.yaml           cấu hình máy chủ trên Render
.github/workflows/keepalive.yml   gọi /health mỗi ngày
```

## Đưa lên mạng

Trang web ở Vercel, máy chủ game ở Render (gói miễn phí, Singapore), cơ sở dữ liệu ở MongoDB Atlas (gói M0 miễn phí).

1. **MongoDB Atlas:** tạo cluster M0 ở Singapore. *Database Access* tạo một user; *Network Access* thêm `0.0.0.0/0` (Render gói miễn phí không có IP cố định). Bấm *Connect → Drivers* để lấy chuỗi `mongodb+srv://…`.
2. **Google (đăng nhập Gmail):** Google Cloud Console → *APIs & Services → Credentials → Create credentials → OAuth client ID*, loại *Web application*. Ở *Authorized JavaScript origins* thêm `https://skywar.io.vn`, `https://www.skywar.io.vn`, `http://localhost:5173`. Chép *Client ID*.
3. **Render:** *New → Blueprint*, chọn repo này. Render đọc `render.yaml`, hỏi `MONGODB_URI` và `GOOGLE_CLIENT_ID`; `JWT_SECRET` tự tạo. Deploy xong, mở `https://<tên-dịch-vụ>.onrender.com/health` phải thấy `"db":true`.
4. **Vercel:** *Settings → Environment Variables* thêm `VITE_SKYWAR_SERVER = wss://<tên-dịch-vụ>.onrender.com/ws`, rồi *Redeploy*. `vercel.json` đã chuyển mọi đường dẫn về `index.html`.
5. **Ping hằng ngày:** GitHub repo → *Settings → Secrets and variables → Actions → Variables* thêm `SKYWAR_HEALTH_URL = https://<tên-dịch-vụ>.onrender.com/health`. Workflow `keepalive` gọi mỗi sáng để Atlas không tạm dừng.

Lưu ý gói miễn phí:

- Render cho máy chủ ngủ sau 15 phút không ai vào; người đầu tiên vào sau đó chờ khoảng một phút để nó dậy.
- GitHub tự tắt lịch chạy của workflow nếu repo 60 ngày không có commit; khi đó vào tab *Actions* bật lại (hoặc dùng cron-job.org gọi `/health`).
- Thêm tên miền mới thì nhớ thêm vào `ALLOWED_ORIGINS` trên Render và vào *Authorized JavaScript origins* của Google.

## Nguồn tài nguyên

- Máy bay và ô bản đồ: Kenney, *Pixel Shmup* (CC0).
- Nhạc nền: Juhani Junkala, *5 Chiptunes (Action)* trên OpenGameArt (CC0).
