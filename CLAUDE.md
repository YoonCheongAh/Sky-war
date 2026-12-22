# Sky War: ghi chú bàn giao cho Claude

Game bắn máy bay theo lượt thời gian thực, pixel art, kiểu Gunny/BangBang (chỉ lấy thể loại và bố cục, mọi hình/tên/logo đều tự vẽ, không chép).
Repo: https://github.com/YoonCheongAh/Sky-war (public), nhánh `main`.
Bản Sky War nằm trong `D:\Word - Chain\word-chain` (PIXEL ARENA, Firebase) là bản cũ: **không sửa**, chỉ phát triển ở đây.

## Cách làm việc với người dùng
- Trả lời bằng **tiếng Việt**. Giao diện game cũng bằng tiếng Việt.
- **Chỉ commit/push khi được bảo.** Commit dưới tên duongnd1, cuối message ghi `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Message theo kiểu `feat(sky-war): …` bằng tiếng Việt.
- Không tạo phòng hay tài khoản thử trên server/DB thật. Thử thì dựng server cục bộ (xem bên dưới).
- Chuỗi kết nối MongoDB là bí mật: không dán vào chat, không ghi vào code.
- Chỉ dừng tiến trình do mình tự mở.
- Người dùng đã **từ chối**: bot, kỹ năng lướt (dash), còi báo vùng bo, tự tải ffmpeg để nén lại nhạc.
- Chỉ nhắm máy tính (chuột + bàn phím), chưa làm cảm ứng/điện thoại.

## Kiến trúc
- **Client:** React 19 + Vite, mã chính ở `src/SkyWar/`.
  - `SkyWarShell.jsx`: tải tài nguyên (4 bước, có bước dựng sẵn bản đồ), chèn CSS một lần (id `skywar-styles`), điều hướng loading → đăng nhập → tạo phi công → hub.
  - `SkyWarApp.jsx`: phòng và trận. `SkyWarGame.jsx`: canvas trận + HUD + menu Esc.
  - `hub/`: `Stage.jsx` (sân khấu 1280×720 co giãn), Hub, đảo, màn đăng nhập, loading, `Modal.jsx` dùng chung.
  - `room/RoomScreen.jsx`; `skyWarEngine.js` / `skyWarAmbient.js` / `skyWarSprites.js` (vẽ); `skyWarPhysics.js` (luật + hằng số dùng chung với server); `skyWarMaps.js`; `skyWarNet.js` (WebSocket).
  - `src/auth/AuthContext.jsx`: đăng nhập.
- **Server:** `server/src/` (Node + `ws`, đường dẫn `/ws`), server nắm luật.
  - JWT + scrypt + Google ID token, MongoDB lưu users/matches.
  - Bắt buộc có tên phi công, không có khách.
  - Lệnh chờ `conn.authing` xong mới xử lý.
  - `match.js`: ván đầu cộng `ENTER_MS=1500` vào `startAt`.
- **Hằng số trong `skyWarPhysics.js`:** `W=1280, H=720`, `COUNTDOWN_MS=3000`, `RESTART_MS=1800`, `ROUND_END_MS=8300`.

## Quy ước giao diện
- Token màu, chữ, khoảng cách ở `src/SkyWar/skyWarTheme.js` (`--ink --bg --panel --acc --ok --bad --zone --font-ui --font-title --fs-* --sp-*`…). Không viết mã màu hex trực tiếp vào style mới.
- CSS gom ở `skyWarStyles.js`, `hub/hubStyles.js`, `accountStyles.js`.
  - Chú ý độ ưu tiên: `.sw-shell .sw-btn` của hub sẽ đè nút trong game, nên phải viết `.sw-shell .sw-btn.sw-btn-danger`.
- **Font:** 3 font tự host trong `public/fonts` (đều OFL, có file giấy phép), khai báo `@font-face` trong `index.html`, phân vai tập trung ở `src/SkyWar/fontRoles.js` (ghép CSS sau cùng). Không tải font từ Google nữa.
  - `--font-ui` **Pixelify Sans VN** (bản Việt hoá, đủ dấu): mọi chữ giao diện. Bản web đã chỉnh số đo dòng (ascent 950 / descent −300, USE_TYPO_METRICS) cho chữ nằm giữa nút; gốc ở `D:\Word - Chain\font\pixelify-sans\pixelify-sans-vn`.
  - `--font-title` **Handjet 800** (`SW Title`, có tiếng Việt): tiêu đề, nhãn in hoa, h2/h3 hộp thoại.
  - `--font-num` **Jersey 20** (`SW Num`, unicode-range chỉ chữ số và `+ - . / : % ×`): máu, đạn, giờ, vàng, cấp, chỉ số. Chữ cái trong cùng ô tự rơi về Pixelify. Lý do: chữ số Pixelify "5" giống "S", "2" giống "Z".
  - `--font-code` **Jersey 20** đủ Latin (`SW Code`): logo SKY WAR, mã phòng (không dấu).
  - `--font-title-num`: tiêu đề có chữ số ("Ván 3"): số Jersey, chữ Handjet (số 0 của Handjet có chấm, nhỏ thì giống 8).
  - Chỉ có độ đậm 400, đừng đặt bold. Cỡ chữ tối thiểu 16px (phím `kbd` 14px); thang `--fs-*` = 16/17/19/22/29. Canvas trận vẽ tên bằng `19px 'Pixelify Sans VN'`. Màn tải nạp đủ 4 mặt font (`loadAllFonts` trong SkyWarShell).
  - Đã loại: Player 2 (không có dấu tiếng Việt, giấy phép demo cấm thương mại), Press Start 2P / VT323 / Silkscreen / Bungee (vỡ dấu hoặc lệch tông pixel).
- **Stage:**
  - Hub/đăng nhập/loading truyền `safe` ({w,h}) để phủ kín cửa sổ, chỉ cắt phần biển ở rìa. Phòng chờ không truyền `safe` (giữ nguyên tỉ lệ, thừa thì hiện viền tối).
  - Trận/phòng tập dùng `MATCH_SAFE` (trong `SkyWarApp.jsx`): cắt tối đa 24px ngang / 30px dọc rồi giãn một chiều tối đa 10% (`stretch`) để lấp kín. Stage đặt `--crop-x/--crop-y`; HUD trận nằm trong `.sw-view` để lùi vào phần còn thấy, tâm ngắm khi khoá chuột cũng bị chặn trong đó.
  - Nút Google: mặt nút pixel tự vẽ, nút GIS thật nằm đè lên trong suốt (`.sw-gbtn-real`, kéo giãn bằng scale) nên bấm vẫn qua Google.
  - Thanh HUD và modal bám mép cửa sổ thì bọc trong `<Edges>` (portal của Stage). Lớp Edges có `--ek` (tỉ lệ khung); HUD sảnh dùng nó để mỗi cụm góc tự co/giãn quanh góc của mình, giữ kích thước thật ~0.85–1.1 lần thiết kế.
  - HUD sảnh: góc trên trái là thẻ phi công (tên, huy hiệu hạng dạng icon, Lv, EXP), góc trên phải là vàng.
- **Trong trận:**
  - Không có nút Menu: Esc mở menu (cách chơi, đổi máy bay, cài đặt, rời trận; rời trận phải bấm 2 lần).
  - Dải trên cùng một dòng: thẻ người chơi hai bên, giữa là "Ván N" và ô "Bo m:ss".
  - Đếm 3-2-1 trước trận. Phòng tập thả đồ bằng phím 4–0.

## Hiệu năng (đã tối ưu)
- Canvas trận vẽ cố định 1280×720 (`dpr = 1`), trình duyệt phóng lên bằng `image-rendering:pixelated`. Trước đó nhân theo devicePixelRatio, màn dpr 2 phải tô 2560×1440 và máy không GPU tụt còn ~44 fps.
- Lúc tải, `drawMap` vẽ thử mọi bản đồ lên canvas phụ để nền, sóng biển và ánh nước dựng sẵn (cache trong `mapLayer` / `skyWarAmbient`). Nhờ vậy vào trận không giật khung đầu.
- Đo bằng Chrome headless qua CDP trên bản build (`vite preview`): 60 fps, CPU khoảng 6–12%. React render HUD khoảng 7–8 lần/giây, bình thường.

## Chạy thử cục bộ
1. MongoDB trong bộ nhớ (vd. `mongodb-memory-server`) ở cổng 27999.
2. Server: `PORT=2599 MONGODB_URI=mongodb://127.0.0.1:27999/ MONGODB_DB=skywar JWT_SECRET=local-test-secret-0123456789abcdef node server/src/index.js`
3. Client: `VITE_SKYWAR_SERVER=ws://localhost:2599/ws npx vite --port 4319 --strictPort`
4. Kiểm tra: `npx eslint src server/src` và `npx vite build`.

Các script thử tự động trước đây (Chrome headless, hai người chơi FFA/đồng đội, đo khung hình) nằm trong thư mục tạm của phiên cũ, có thể đã bị xoá: cần thì viết lại.

## Triển khai
- **Server:** Render https://sky-war-server.onrender.com (free, Singapore, `/health`).
  - `ALLOWED_ORIGINS` so khớp chính xác, các origin ngăn bằng dấu phẩy.
  - Có workflow ping keepalive hằng ngày để Atlas không tạm dừng.
- **DB:** MongoDB Atlas M0. **Google OAuth:** đã publish.
- **Web:** Vercel, biến môi trường `VITE_SKYWAR_SERVER=wss://sky-war-server.onrender.com/ws`. Domain `skywar.io.vn` vẫn chờ duyệt; hiện người dùng thử qua URL `.vercel.app`.
- **Người dùng còn phải tự làm:**
  - Chuyển nhánh Blueprint trên Render từ `server` sang `main`.
  - Thêm URL `.vercel.app` vào `ALLOWED_ORIGINS` trên Render và vào Authorized JavaScript origins của Google OAuth.

## Lộ trình
1. ✅ Sân khấu toàn cửa sổ, loading, đăng nhập, phi công, hub (vẫn đang chỉnh giao diện theo góp ý).
2. ⏭ **Đấu thường:**
   - Ghép tự do, đi nhóm tối đa 4 người (mời tối đa 3 bạn).
   - Danh sách phòng, bảng tổng kết sau trận, cộng EXP/vàng.
3. Rank + bảng xếp hạng.
4. Xưởng (workshop) + chân dung.
5. Bạn bè + chat.

Việc lặt vặt còn tồn: cập nhật các test cũ đã lỗi thời.
