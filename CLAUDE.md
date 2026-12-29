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
- Người dùng đã **từ chối**: bot trong trận PvP, kỹ năng lướt (dash), còi báo vùng bo, tự tải ffmpeg để nén lại nhạc.
  - Bot (quái) **chỉ có ở ải viễn chinh**, do người dùng yêu cầu ngày 22/12/2026.
- Chỉ nhắm máy tính (chuột + bàn phím), chưa làm cảm ứng/điện thoại.

## Kiến trúc
- **Client:** React 19 + Vite, mã chính ở `src/SkyWar/`.
  - `SkyWarShell.jsx`: tải tài nguyên (4 bước, có bước dựng sẵn bản đồ), chèn CSS một lần (id `skywar-styles`), điều hướng loading → đăng nhập → tạo phi công → hub.
  - `SkyWarApp.jsx`: phòng và trận. `SkyWarGame.jsx`: canvas trận + HUD + menu Esc.
  - `hub/`: `Stage.jsx` (sân khấu 1280×720 co giãn), Hub, đảo, màn đăng nhập, loading, `Modal.jsx` dùng chung.
  - `room/RoomScreen.jsx`; `skyWarEngine.js` / `skyWarAmbient.js` / `skyWarSprites.js` (vẽ); `skyWarPhysics.js` (luật + hằng số dùng chung với server); `skyWarMaps.js`; `skyWarNet.js` (WebSocket).
  - `expedition/ExpeditionApp.jsx`: bản đồ 10 ải, chọn máy bay, xin vé, kết quả. Nền bản đồ ải vẽ bằng canvas pixel trong `expedition/exMapArt.js` (đảo theo bản đồ từng cụm ải, mây che vùng chưa mở, cache theo số ải đã qua). `shop/ShopScreen.jsx`: cửa hàng trợ thủ. `shop/HangarScreen.jsx`: xưởng máy bay (toà "Xưởng máy bay" ở sảnh). `shop/HelperArt.jsx`: hình drone trong khung, mảnh sắt/mảnh trợ thủ, ví (`Wallet`).
  - Dùng chung với server (import luôn ghi đuôi `.js`): `skyWarHelpers.js` (trợ thủ: hiệu ứng theo cấp, giá `{gold, shards}`, ô), `skyWarHangar.js` (cấp máy bay, `gearOf`, `activeHelpers`, `planeCfg` = kiểu → cấp máy bay → trợ thủ đang bay theo), `skyWarExpedition.js` (ải, quái, thưởng, bảng rơi `rollLoot`, `stageMinMs`).
  - Drone: `skyWarDroneShapes.js` (dáng/màu + đội hình `droneOffset` thuần, test được), `skyWarDroneArt.js` (vẽ + bay kèm, `s.drones` trong SkyWarGame). Đội hình theo màn hình, không xoay theo máy bay: hai bên thân, thấp hơn tâm, không lên vùng tên/thanh máu, cách tâm ≥ `DRONE_GAP`; drone bám theo khoảng lệch (không đuổi vị trí) nên bay nhanh không đè lên máy bay; sát mép màn thì drone bên đó vòng qua dưới sang phía trong (`droneEdge` có khoảng trễ `DRONE_HYST` để không nhảy qua nhảy lại; có 2 chiếc thì chiếc vào nằm sát thân, chiếc sẵn có dạt ra ngoài nên không đè nhau; đổi bên thì lượn dần ra trên / dưới thân về phía còn chỗ trên màn, tối đa `DRONE_YSTEP` px/giây). **Mép trên / dưới** (người dùng báo drone ở góc màn vẫn lỗi): khoảng dọc `droneBand(p.y)` tính theo mép màn (`DRONE_VEDGE`, màn có thể bị cắt 30px) và chỗ nhãn (trên từ −25, sát mép trên nhãn xuống dưới tới +27), sát mép dưới drone nhích lên ngang thân. `stepDrones` nằm trong `skyWarDroneShapes.js` (thuần), test 4 góc trong `tests/helpers.test.js` (trong màn, không chạm thân, không đè nhau, không nhảy cóc). Lúc đổi bên ở góc trên / dưới không còn chỗ khác nên drone lướt qua mép nhãn chừng 0,1 giây (người dùng báo drone chạm máy bay và che HUD). Mảnh: `skyWarLootArt.js`. Các file có `skyWarSprites.js` không import được trong test (ảnh .png).
  - `skyWarBots.js` (AI quái, thuần) và `skyWarFoeArt.js` (hình quái/tinh anh/trùm tự vẽ).
  - `SkyWarGame.jsx` có 3 chế độ: online, `practice`, `expedition={{ stage, onResult, loot }}`. Biến `offline` = phòng tập hoặc ải; quái nằm trong `s.targets` (có `d.f`, `d.li` = ô bảng rơi, lính trùm gọi ra `-1`), đạn quái có `b.foe`. Ải tạm dừng khi mở menu Esc (đồng hồ `pause` trong vòng lặp, giữ nguyên khung cuối).
  - `src/auth/AuthContext.jsx`: đăng nhập.
- **Server:** `server/src/` (Node + `ws`, đường dẫn `/ws`), server nắm luật.
  - JWT + scrypt + Google ID token, MongoDB lưu users/matches.
  - Bắt buộc có tên phi công, không có khách.
  - Lệnh chờ `conn.authing` xong mới xử lý.
  - `match.js`: ván đầu cộng `ENTER_MS=1500` vào `startAt`. Chỉ số máy bay = `planeCfg(cfg, ship, players[role].gear)`.
  - `progress.js`: cửa hàng trợ thủ, xưởng máy bay, vé/thưởng ải. Mọi thay đổi vàng/mảnh là một `findOneAndUpdate` có điều kiện (đủ vàng, đủ mảnh, đúng cấp, đúng vé).
  - Đồ mang vào trận `gear = { p: [3 cấp máy bay], h: [{id, lv}] }` đọc từ tài khoản lúc nhận vé WS (`index.js` → `gearOf`), gửi kèm người chơi trong meta phòng. AuthContext gửi lại vé khi đổi trợ thủ / nâng cấp.
- **Hằng số trong `skyWarPhysics.js`:** `W=1280, H=720`, `COUNTDOWN_MS=3000`, `RESTART_MS=1800`, `ROUND_END_MS=8300`.

## Quy ước giao diện
- Token màu, chữ, khoảng cách ở `src/SkyWar/skyWarTheme.js` (`--ink --bg --panel --acc --ok --bad --zone --font-ui --font-title --fs-* --sp-*`…). Không viết mã màu hex trực tiếp vào style mới.
- **Dòng báo có lúc hiện lúc ẩn** (hết lượt, thiếu vàng, lỗi) không được đẩy lệch nút: luôn render thẻ và chừa sẵn chiều cao (`min-height`), hoặc bọc lỗi trong `.sw-errpop` để nó nổi phía trên nút (người dùng báo lệch ở quầy Vật phẩm).
- CSS gom ở `skyWarStyles.js`, `hub/hubStyles.js`, `accountStyles.js`.
  - Chú ý độ ưu tiên: `.sw-shell .sw-btn` của hub sẽ đè nút trong game, nên phải viết `.sw-shell .sw-btn.sw-btn-danger`.
  - Hiệu ứng nút (người dùng duyệt từ phác thảo B, C, E, F; viết ở cả `skyWarStyles.js` và `hubStyles.js`): `.sw-btn-primary` nổi khối (bậc đế mực 6px, rê nhô lên, bấm sập xuống); `.sw-btn-shine` vệt sáng lướt khi rê (nút mua / thuê / nâng); `.sw-btn-pulse` quầng vàng nhịp, mỗi màn chỉ một nút việc cần làm ngay (đang dùng cho "Lưu điểm"); `.sw-icon-btn` hình nghiêng + phóng khi rê. Đều tắt khi giảm chuyển động. Đã loại D (viền đinh tán) và G (sọc cảnh báo).
- **Font:** 3 font tự host trong `public/fonts` (đều OFL, có file giấy phép), khai báo `@font-face` trong `index.html`, phân vai tập trung ở `src/SkyWar/fontRoles.js` (ghép CSS sau cùng). Không tải font từ Google nữa.
  - `--font-ui` **Pixelify Sans VN** (bản Việt hoá, đủ dấu): mọi chữ giao diện. Bản web đã chỉnh số đo dòng (ascent 950 / descent −300, USE_TYPO_METRICS) cho chữ nằm giữa nút; gốc ở `D:\Word - Chain\font\pixelify-sans\pixelify-sans-vn`.
  - `--font-title` **Handjet 800** (`SW Title`, có tiếng Việt): tiêu đề, nhãn in hoa, h2/h3 hộp thoại.
  - Tiêu đề màn (`.sw-title`: Ải viễn chinh, Xưởng, Cửa hàng, Ghép tự do…) dùng **Pixelify**, viền mực 3px + khối nổi mực + gạch chân vàng (người dùng chê bản Handjet có bóng đỏ bị nhòe; chữ "i" của Handjet trông như "l").
  - `--font-num` **Jersey 20** (`SW Num`, unicode-range chỉ chữ số và `+ - . / : % ×`): máu, đạn, giờ, vàng, cấp, chỉ số. Chữ cái trong cùng ô tự rơi về Pixelify. Lý do: chữ số Pixelify "5" giống "S", "2" giống "Z". File riêng `public/fonts/Jersey20-num.woff2` (chỉ chữ số) có **số 2 vẽ lại đầu phẳng** vì ở cỡ nhỏ số 2 gốc trông như 8 (người dùng báo). `SW Code` vẫn dùng file gốc vì mã phòng có cả 2 lẫn Z.
  - `--font-code` **Jersey 20** đủ Latin (`SW Code`): logo SKY WAR, mã phòng (không dấu). Logo: khối nổi cam dựng bằng `LOGO_BLOCK` (`hubStyles.js`) theo điểm ảnh của font (1/34 em), cỡ chữ logo phải chia hết cho 34 (người dùng báo bản cũ bóng cam vụn dưới chân chữ).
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
  - Âm lượng (người dùng yêu cầu): menu Esc có hai thanh kéo riêng `SoundSliders.jsx` cho Nhạc (`skywar_music_vol`) và Hiệu ứng (`skywar_sfx_vol`), 0–100, 50 = mức gốc. Mọi hiệu ứng phải nối vào `out(a)` trong `skyWarSound.js`, đừng nối thẳng `a.destination`. Nút nhạc ở sảnh là 4 mức có sẵn của cùng số đó.
  - Không có nút Menu: Esc mở menu (cách chơi, đổi máy bay, cài đặt, rời trận; rời trận phải bấm 2 lần).
  - Dải trên cùng một dòng: thẻ người chơi hai bên (rộng 222px cho đủ tên, có ô ván thắng + số "2/5"), giữa là "Ván N" và ô "Bo m:ss".
  - **Panel che máy bay** (người dùng duyệt từ phác thảo): ô HUD nào đè lên máy bay thì **chỉ ô đó mờ đi**, tính cả địch; địch tàng hình thì ô đứng yên để không lộ. `skyWarHudFade.js` (thuần + `fadeHud`), ô mới trên HUD phải có `data-hud=""` và không được tự đặt `opacity`. Đấu 2 phe thì cả khối phe là một ô. Đã loại: thu gọn thành vạch máu, chừa dải riêng.
  - Ô hiệu ứng (`Effect` trong SkyWarGame) có thanh màu tụt dần, 2 giây cuối chớp đỏ. Đạn giữ ô số ở góc dưới trái (người dùng không lấy vạch đạn cạnh tâm ngắm).
  - Đếm 3-2-1 trước trận. Phòng tập thả đồ bằng phím 4–0.

## Ải viễn chinh & trợ thủ
- **Ải:** 3 chương × 10 ải (`CHAPTERS`), ký hiệu quái `b h a s m` (thường), `B H A S M` (tinh anh), `X` (trùm Thiết Ưng, chương 1), `Y` (trùm Hoả Long, chương 2), `c g` / `G` / `Z` (chương 3). Bị hạ là thua.
  - Chương 3 "Căn Cứ Lõi" (ải 21–30, map `core`, người dùng nêu ý: map công nghệ có tháp pháo + laser, tăng dần theo ải). Mỗi ải có `turrets` (1→6) và `lasers` (1→7), chữ hiện bằng `trapText(n)`. `c` drone cảm tử (lao vào nổ), `g`/`G` hộ vệ (`guard`: bật khiên cho đồng đội gần), `Z` trùm Mắt Thần (`boss3`). Từ ải 21 `stageMul` tăng chậm lại vì đã có bẫy.
  - **Tháp pháo** (`t`, `makeTurrets`): quái đứng yên (`fixed`), không nằm trong `waves`, không tính vào việc dọn đợt (`waveAlive`), không rơi mảnh, máy bay bay qua được, tên lửa không khoá vào. Bắn hỏng được, đợt sau dựng lại; giữa hai đợt ngừng bắn (`ctx.hold`). Chỉ có trong ải.
  - Hình Hoả Long (rồng 6 khung vỗ cánh, người dùng muốn hầm hố, giống rồng), Mắt Thần, tháp pháo, drone, hộ vệ: `skyWarBossArt.js` (lưới pixel thuần, test được); `skyWarFoeArt.js` dựng ảnh, `warmBosses()` gọi lúc tải.
  - Chương 2 (ải 11–20) chơi trên map `volcano` / `storm`. `s` xạ thủ: ngắm `SNIPE_CHARGE` = 1,2 giây (`d.charge`, vẽ tia đỏ; đánh cùng nhau gửi cờ 8 trong `snap.f`), khoá hướng `SNIPE_LOCK` = 0,4 giây cuối rồi bắn viên `sn` rất nhanh. `m` pháo tên lửa: tên lửa đuổi (`f.multi` quả). `Y`: lượn elip (`boss2`), xoắn ốc đạn, gọi lính theo `f.minions` (`minionOf`).
  - Bảng chọn ải phải vừa khít không cuộn với ải 3 đợt (18/20 ải), đầu trang không tràn khi ví có số lớn. Số trên bản đồ là số trong chương (2-7 → 7). Biểu tượng quái dùng chung `expedition/FoeIcon.jsx` (cả phòng ải). Thêm hộp thoại mới ở màn ải thì thêm vào điều kiện chặn Esc, nếu không Esc văng về sảnh.
  - Bản đồ chương 2 theo màu hai map thật: biển dung nham quanh đảo núi lửa, trời giông tím than quanh đảo bay (ô biển theo vùng gần hơn, `heat`), sông dung nham `rivers`, mắt bão `eye`, đồ đặt tay `props`. Ải trùm có dải đỏ + hình trùm lớn làm tiêu đề, ải có tinh anh có huy hiệu sao trên bản đồ và một dòng báo (`StageThreat`, `EliteBadge` trong `FoeIcon.jsx`).
  - **Thư viện kẻ địch** (nút quyển sách trên bản đồ ải) và nút "i" ở mỗi đợt (bảng địch của đợt, chỉ số tính theo ải bằng `foeStats`): `expedition/FoeBook.jsx`. Hình quái vẽ lại bằng `drawFoe` rồi cắt sát, cache dataURL. "Đã gặp" = có trong ải đã qua (kể cả lính trùm gọi), chưa gặp hiện bóng đen + ải sẽ gặp. Mô tả cách đánh viết tay trong `FOE_NOTES`, thêm quái mới thì thêm vào đó và `CH_FOES`.
  - Dấu ải trên bản đồ là điểm tròn pixel, ải đã qua cắm cờ (người dùng yêu cầu thay ô vuông): `expedition/MapMarks.jsx` (`StageDot`, `StageFlag`), màu theo trạng thái bằng class CSS `.sw-exdot .o/.e/.h/.f`.
  - Trùm Thiết Ưng (X) đã vẽ lại kiểu chiến hạm bọc thép cho hầm hố (người dùng yêu cầu): `BOSS_HALF` trong `skyWarFoeArt.js`. Lính (người dùng nerf 24/12/2026): từ 60% máu, **tối đa 3 con trên sân** (`minionCap`), cứ 25 giây thật (`hatchEvery`, `d.hatchT` trong `stepFoe`) gọi bù cho đủ 3, **chui ra từ thân** (`hatch`). Dùng chung `takeSummons` (trừ lính `minion` còn sống) + `hatchFrom` ở cả SkyWarGame và `coop.js`.
  - Hoả Long (Y) có chiêu riêng (người dùng muốn đạn / chiêu đặc trưng như trùm 1): đạn lửa (cờ `fl`: 1 ngọn lửa, 2 cầu lửa, vẽ `drawFlame`), **hơi thở lửa** (`d.warm` báo trước `BREATH_WARN` 0,7 giây bằng nón đỏ + miệng rực, rồi phun quét `BREATH_LEN`; đánh cùng nhau gửi cờ 16 trong `snap.f`), **cầu lửa nổ** từ giai đoạn 2 (`boom` giây rồi tách thành `boomKids`; một mình trình duyệt tách, cùng nhau máy chủ tách trong vòng đạn match.js và gửi từng mảnh, trình duyệt chỉ xoá quả cầu). Bỏ cặp tên lửa cũ.
  - Chọn chương bằng **bộ lọc xổ xuống** (`ChapterFilter`, `.sw-exmenu` cuộn được; người dùng yêu cầu để nhiều chương không tràn, không làm dãy nút ngang), mỗi dòng hiện số ải đã qua hoặc ổ khoá; bản đồ ải mỗi chương ở `exMapArt.js` (`LAYOUTS`, `nodesOf`, `regionsOf`, `mapArtUrl(ch, cleared)`).
  - Trận chạy trên trình duyệt; server cấp vé (`expRun`), chỉ nhận thắng khi qua ải không nhanh hơn `stageMinMs` và vé chưa dùng.
  - Thưởng: lần đầu đủ, chơi lại 40% vàng / 50% EXP, tối đa `REPLAY_CAP = 20` lượt mỗi ngày (ngày giờ VN).
  - Mảnh: server gieo bảng rơi lúc cấp vé (`expRun.loot`, mỗi quái một ô theo thứ tự đợt), chỉ cộng khi thắng; hết lượt thưởng thì không rơi. Hai loại riêng (người dùng yêu cầu): sắt phổ thông (thường 2–3, tinh anh 5–8, trùm 20–30), mảnh trợ thủ hiếm (thường 3% do người dùng chọn, tinh anh 8%, trùm đúng 1). Bảng chọn ải hiện dự kiến rơi riêng từng loại (`lootPreview`), trong trận chữ bay lên và ô HUD cũng tách riêng.
  - Esc tạm dừng ải (người dùng yêu cầu); vé hạn `RUN_MAX_MS` = 60 phút.
  - Hitbox quái to theo `p.scale` (trong `hitShapes` của physics).
  - **Khiên với cú đâm trong ải** (người dùng báo ăn khiên lao vào quái vẫn mất máu): đâm vào quái thì khiên **đỡ trọn** cú đâm, trừ độ bền `collideDmg`, hết thì vỡ (khiên 30 đỡ 2 cú 25). Một mình: `applyCrash` (`who === "target"`); cùng nhau: `damage` trong match.js (cú đâm có mã quái), trước đây máy chủ bỏ qua khiên. Quái có khiên bị đâm cũng vậy (`foeAbsorb(d, amt, now, true)`). PvP giữ luật cũ (khiên vỡ, không mất máu).
  - Quái thường / tinh anh nhặt được vật phẩm (máu, khiên, bắn nhanh, ba tia, tên lửa, tàng hình); trùm không nhặt (người dùng yêu cầu).
  - Quái **biết đi nhặt và dùng đồ** (người dùng yêu cầu): `itemWorth` chấm điểm theo tình trạng (máu thấp → bình máu), bay tới món đáng nhất (`d.chase`, cần `ctx.items` khi gọi `stepFoe`); món mới rơi 0,7 giây sau mới để ý, người chơi gần hơn hẳn thì nhường. Nhặt thì cất túi `d.bag` (2 món), `foeUseItems` dùng đúng lúc (máu < 45% uống máu, trúng đạn thì bật khiên, người chơi trong tầm thì bắn nhanh / ba tia / tên lửa, máu rất thấp thì tàng hình), giữ quá 15 giây thì dùng luôn. Quái tàng hình mờ dần tới mất hẳn như người chơi địch (`d.vis` trong SkyWarGame, ẩn cả thanh máu, bóng, khói, mũi tên; người dùng báo vẫn thấy). Thanh máu máy bay địch (quái, mục tiêu tập, người chơi phe kia) luôn đỏ: tham số `enemy` của `drawPlaneLabel`. Dùng xong ghi `d.used` (trình duyệt toé màu; đánh cùng nhau thì máy chủ gửi `fuse`). Quái rơi vật phẩm: tinh anh luôn rơi, quái thường 15%, trùm không (`dropsItem`). Luật chung ở `skyWarBots.js` (`foeTakeItem`, `foeAbsorb`…).
  - **Mũi tên cảnh báo** (người dùng yêu cầu): đợt sau được tạo sẵn ngay khi dọn xong đợt trước (và lúc đếm ngược cho đợt đầu): `s.exp.next` ở trình duyệt, `co.next` + `sky.exp.warn` (`[x,y,a,elite,boss]`) ở máy chủ. Mũi tên chớp ở mép màn chỉ chỗ quái sẽ bay vào, và cả quái đang bay vào mà còn ngoài màn (`drawIncoming`, `incomingOf` trong `skyWarFoeArt.js`, lùi khỏi dải HUD trên/dưới). Ký hiệu đợt trong `stage.waves` là **chuỗi** (`"bbh"`), muốn `map` phải trải `[...w]`.
- **Đánh ải cùng nhau** (tối đa `COOP_MAX` = 3, mời bằng mã phòng): phòng có `room.exped = n`, mở từ khu ải (nút "Tạo phòng" / ô nhập mã), giao diện `expedition/CoopRoom.jsx`.
  - Khác ải một mình: **server chạy quái** (`server/src/coop.js`, gọi từ `fight` trong `match.js`), trình duyệt chỉ vẽ theo `snap.f`. Cả nhóm chung phe `left`, `mode` vẫn `solo` để giữ màu máy bay.
  - Cả nhóm phải đã mở ải (`coopProblem`, kiểm cả lúc vào phòng / đổi ải / xuất kích). Người đã qua ải nhận thưởng mức chơi lại (người dùng chọn). Thưởng cộng thẳng ở server (`grantCoop`), mỗi người nhận đủ mảnh cả nhóm nhặt.
  - Đông người: **số quái giữ nguyên** (người dùng chỉ muốn quái mạnh lên, không đông hơn; `coopWaves` trả nguyên đợt), mỗi người thêm: máu quái thường +50%, tinh anh +60%, trùm +70%, sát thương +10%, tốc bắn +5% (trùm +12%) (`coopMul`).
  - Xuất phát ở ải (một mình và cùng nhau) quanh giữa màn, không ở góc: `expSpots` tính sẵn vào `sky.spots`, `spawnOf` ưu tiên đọc (tránh núi, miệng núi lửa, tia laser 3 giây đầu, chỗ tháp pháo; test `tests/spawn.test.js`). Người dùng báo xuất phát ở mép bị quái ập vào.
  - Mũi tên cảnh báo khi đánh cùng nhau vẽ theo `exped || coop` (trước chỉ `exped` nên không hiện); máy chủ tạo sẵn đợt đầu lúc đếm ngược (`coopPrep` gọi từ `tick` trong match.js) để mũi tên đợt đầu cũng hiện. Chữ "+N mảnh" khi đánh cùng nhau cũng vẽ theo `exped || coop`. Thẻ lời mời nằm trong `.sw-edges` (pointer-events none) nên phải bật `.sw-edges .sw-invites{pointer-events:auto}`.
  - Hết ải: thắng thì có nút "Ải tiếp theo" cạnh "Chơi lại" (người dùng yêu cầu, khỏi về phòng chỉnh ải). `sky.again[ghế]` = `true` (chơi lại) hoặc `"next"`; cả nhóm chọn giống nhau thì vào luôn (`coopAgain` trong match.js), nút sáng khi thưởng của cả nhóm đã cộng xong.
  - Bị hạ thì xem tiếp; nhóm quét sạch đợt thì người bị hạ hồi sinh với nửa máu (đầu đợt sau). Cả nhóm bị hạ là thua. Không tạm dừng khi mở Esc.
- **Trợ thủ:** người dùng muốn là **máy bay nhỏ (drone) bay kèm**, không phải người. 13 chiếc (thường / hiếm / sử thi), 4 dáng theo vai trò (tấn công / hỗ trợ / tiện ích / kinh tế), cấp 1–10. **Đổi dáng theo cấp** (người dùng yêu cầu): 3 đời Lv1–4, 5–9, 10 (`droneTier`, `droneOf(id, lv)` trong `skyWarDroneShapes.js`, 13 rồi 15 điểm ảnh); đời 3 có lõi nhấp nháy, quầng sáng, lửa đuôi. `HelperFace` phải truyền `lv`. Thuê = vàng; nâng = vàng + mảnh trợ thủ (thường `lv`, hiếm `lv+1`, sử thi `lv+2` mảnh).
  - Mang tối đa 2; số ô theo **cấp máy bay đang lái**: Lv1 → 1 ô, Lv5 → 2 ô (`SLOT_LEVELS = [1, 5]`, người dùng đổi ngày 22/12/2026 để thống nhất). Có tác dụng ở **mọi chế độ** (PvP, rank, ải một mình, ải cùng nhau), cùng một luật `activeHelpers`.
  - Cấm lắp ô chưa mở: `equipCap(planes)` = số ô theo máy bay cấp cao nhất; Xưởng / Cửa hàng hiện biểu tượng cấm (`BanIcon` trong `HelperBay.jsx`), máy chủ `setEquip` cũng chặn.
  - Bảng chọn ải có nút "Chỉnh drone" mở hộp thoại dùng lại `HelperBay` (truyền `ship` đang chọn).
- **Xưởng máy bay:** mỗi kiểu (nặng / cân bằng / cơ động) Lv1–10, 4 màu dùng chung cấp. Nâng = vàng + mảnh sắt.
  - **Cộng điểm tự chọn** (người dùng muốn người chơi "flex" chỉ số): mỗi lần lên cấp được `POINTS_PER_LV` = 3 điểm, bấm +/− cộng vào máu / sát thương / tốc bắn / tốc bay / đạn (`PLANE_STATS`, mỗi lần +1% / +1% / +1% / +0,8% / +4%). Mỗi chỉ số có giới hạn số lần theo kiểu (`STAT_CAPS`, giao diện hiện "còn N"), tổng giới hạn > tổng điểm nên phải chọn. Đặt lại miễn phí.
  - Lưu ở `users.alloc` (`[[5 số] × 3 kiểu]`), lệnh `POST /hangar/alloc` (`setAlloc`, kiểm `allocOk`). Gear thêm `a`; `planeCfg` = kiểu → `applyAlloc` → trợ thủ. Màn Xưởng giữ bản nháp, bấm "Lưu điểm" mới gửi, rời màn thì tự lưu.
  - Dồn điểm mạnh nhất vào máu × tốc bắn × sát thương: +20–25% (test giữ < 30%).
  - Xưởng có 2 tab: "Máy bay" (cộng điểm, class `sw-hg-*`) và "Trợ thủ" (`shop/HelperBay.jsx`, class `sw-wing-*`, người dùng muốn trang trang bị riêng ở Xưởng): 2 ô hai bên máy bay, bấm ô rồi bấm trợ thủ để lắp / đổi chỗ, lưu ngay qua `equipHelpers`. Khung dưới danh sách thuê / nâng cấp trợ thủ đang xem (`shop/HelperUpgrade.jsx`, dùng chung với Cửa hàng; người dùng muốn nâng được ngay ở Xưởng): bấm thẻ đã thuê = lắp + xem, nút "Nâng" trên thẻ = nâng ngay một cấp (người dùng báo nút chỉ để xem thì như không có tác dụng), thẻ chưa thuê = xem để thuê. Cửa hàng có nút "Sắp xếp đội" mở thẳng tab này (`place.tab`).
  - Tên class dễ trùng: `.sw-plane`, `.sw-pcard`, `.sw-bay`, `.sw-crew-*` đã có ở `skyWarStyles.js` / `hubStyles.js`; đặt class mới phải grep trước.
  - Giới hạn cân bằng có test: 2 trợ thủ cấp tối đa < 30%; máy bay Lv10 + 2 trợ thủ tối đa < 60% (máu × tốc độ bắn × sát thương).
- **Vòng nâng cấp** (28/12/2026, người dùng yêu cầu kiểu web nâng súng CS; khu riêng ở sảnh: toà `wheel` → `shop/WheelScreen.jsx`, bên trong là `shop/WheelBay.jsx`, class `sw-spin-*`): trái chọn máy bay / trợ thủ, phải **chọn thẳng cấp đích** bất kỳ (tới 1 → 10), giữa là vòng + ô nhập số vàng / mảnh / lõi đổ vào, mỗi thứ một ô tick (người dùng muốn "flex nhất có thể, không cố định"). Luật ở `skyWarWheel.js` (thuần, test `tests/wheel.test.js`).
  - Tỉ lệ **tính từ số đồ đổ vào** (`wheelBet`): 95% theo thứ đổ ít hơn (vàng hay mảnh, so với 90% giá nâng thường) + 5% theo thứ nhiều hơn, tối đa **100%** (người dùng yêu cầu: đủ 100% thì khoá số đổ vào, không để thừa; `wheelTop`, có Chip thì cần ít hơn; lõi tự theo mức cần); thiếu lõi thì nhân phần lõi có (không lõi: × 0,1). Điền sẵn hạ thứ nhiều theo thứ ít cho khỏi phí. Thiếu gì vẫn quay được với tỉ lệ rất thấp, chỉ chặn khi không đổ vàng lẫn mảnh. `WHEEL_ODDS` (60/35/24/17/12/9/7/5/4%) chỉ là mức điền sẵn (`wheelFill`). Test giữ: không có cách đổ lệch nào lời hơn. Xịt chỉ mất phần cược, **không tụt cấp** (người dùng chốt). Nâng thường vẫn giữ.
  - Giao diện giữ màu chung của game + đèn neon xanh / hồng (`.sw-neon`, `.sw-neon-tube`). Người dùng đã **chê bản tông sòng bài** (đỏ rượu, nỉ xanh, ô đỏ đen, chất bài, mưa xu): đừng làm lại.
  - `POST /hangar/spin {type, id, from, to, put, boost, odds, at}` (`spinWheel`): gieo `roll` rồi trừ đồ + lên cấp trong một `findOneAndUpdate`. Kim dừng ở đúng `roll × 360°`, không dàn cảnh suýt trúng. **Người chơi kéo để xoay vùng trúng** (`at`, góc bắt đầu 0–359), tỉ lệ không đổi. AuthContext trả `done()`, màn chỉ cập nhật tài khoản khi kim dừng (hoặc khi rời màn).
  - Đồ rơi từ quái (một mình và cùng nhau): Lõi năng lượng `cores` (3% / 15% / trùm chắc chắn 1), Chip may mắn `chips` (tỉ lệ × 1,25) và Thẻ bảo hiểm `safes` (xịt hoàn 50% vàng + mảnh), chỉ tinh anh 2,5% / trùm 12,5%, mỗi lần quay dùng một món. Không bán bằng vàng. Loại đồ rơi khai báo ở `LOOT_KEYS` (skyWarExpedition.js) + `LOOT_ART` (skyWarLootArt.js); thêm loại mới thì thêm cả hai.
  - Bảng chọn ải / phòng ải: đồ rơi một hàng chỉ hình + số (thêm chữ là tràn, đã đo cả 30 ải).
- **Tài khoản admin** (`server/src/admin.js`, test `tests/admin.test.js`): biến môi trường `ADMIN_USERS` trên máy chủ (tên đăng nhập / Gmail / mã tài khoản, ngăn bằng dấu phẩy; **không ghi vào code** vì repo công khai). Mỗi lần đăng nhập / `GET /me` (`syncAdmin` trong `session` của api.js) nạp lại: Lv tối đa, qua hết ải, mọi trợ thủ cấp 10, 3 kiểu máy bay Lv10, mọi trang phục, vàng / sắt / mảnh đầy kho (`$max`, tiêu thì lần sau nạp lại). Lưu cờ `admin: true`: mở mọi khung chân dung (`frameOpen`), không lên bảng xếp hạng (r1 / r2 / lv). Gỡ khỏi `ADMIN_USERS` thì cờ bị xoá, đồ vẫn giữ. Không bỏ giới hạn lượt thưởng ngày / tuần.
- Tài khoản thêm `helpers`, `equip`, `planes`, `alloc`, `scrap`, `shards`, `cores`, `chips`, `safes`, `exped`, `expRun`, `rank`, `quests` (mô tả đầu `server/src/progress.js`), `friends`, `freqIn`, `freqOut`, `frame` (`server/src/social.js`), `guild`, `gpts` (`server/src/guild.js`).

## Bắt lỗi, quên mật khẩu, bài học bay, CI (24/12/2026)
- **Bắt lỗi:** `src/shared/ErrorBoundary.jsx` (màn "Game gặp lỗi", CSS ở `index.css` vì CSS game có thể chưa chèn) + `reportError.js` (tối đa 5 lỗi mỗi lần mở trang) → `POST /client-error`. Máy chủ: `server/src/errors.js`, collection `errors` gộp lỗi giống nhau, tự xoá sau 30 ngày, không lưu tên / email / IP. Lỗi trong máy chủ gọi `logError(chỗ, e)` thay cho `console.error`. Admin xem ở hộp thoại Tài khoản ("Lỗi gần đây").
- **Quên mật khẩu:** không có dịch vụ email. Mã khôi phục 12 ký tự (bỏ các chữ pixel dễ nhầm: B/8, S/5, Z/2, O/0…), máy chủ chỉ giữ bản băm `users.recHash`, dùng một lần rồi cấp mã mới. `/auth/recover`, `/auth/recovery-code`; đổi mật khẩu bằng Google: `/auth/password` nhận `credential`. Giao diện `hub/RecoveryScreen.jsx`, `ForgotForm` trong `AccountPanel.jsx`. Tài khoản có mật khẩu mà chưa gắn Gmail, chưa có mã thì nút Tài khoản ở sảnh có chấm "!".
- **Bài học bay:** `skyWarTutorial.js` (thuần: bay → bắn → nhặt khiên → thử 4 món đồ khác `ITEM_TOUR` → né tên lửa → phóng tên lửa) + `tutorial/TutorialCard.jsx`. Chạy trong SkyWarGame với `practice` + `tutorial` (biến `lesson`): map `hills`, `sky.noItems`, không bị hạ, Esc tạm dừng. Thưởng `TUT_GOLD` = 300 vàng một lần (`users.tut`, `POST /me/tutorial`). **Tạo phi công xong vào thẳng bài học** (người dùng yêu cầu; `onCreate` của PilotSetup), rồi sảnh giới thiệu 6 khu một lần (`hub/HubTour.jsx`, `TOUR`, nhớ theo tài khoản trong localStorage). Bấm toà Phòng tập khi chưa học thì hỏi học hay tập tự do.
- **Màn tải** (người dùng chê bản hoàng hôn "hơi ngố", chọn hướng D2 từ phác thảo): ba máy bay vây bắn Hoả Long trên map `volcano`, thanh máu rồng tụt theo tiến độ, 100% thì rồng nổ → khói phủ kín → tan thành mây lộ đảo sảnh. `hub/loadFight.js` (mô phỏng thuần, test `tests/loading.test.js`: né hết, không đè nhau), `hub/loadArt.js` (vẽ + khói), `hub/SmokeCurtain.jsx` (nằm ngoài Stage trong SkyWarShell nên không bị gỡ khi đổi màn; phủ kín xong mới `setBarFull`). Máy bay lên xuống bình thường, **không lộn vòng / lướt / vệt bóng**. Khi mây đang tan thì giấu hộp đăng nhập / tạo phi công / giới thiệu sảnh (`.sw-shell:has(+ .sw-curtain)`), tan hết mới hiện dần để thấy trọn sảnh trước. Giảm chuyển động: bỏ khói. Tỉ lệ khung ở `hub/stageFit.js`.
  - Chống giật lúc mới vào (người dùng báo giật khoảng 1 giây đầu): cảnh chạy trong Worker (`hub/loadWorker.js` + `loadScene.js`, OffscreenCanvas; không hỗ trợ thì chạy ở luồng chính), nền núi lửa và rồng là ảnh xuất sẵn. Cảnh vẽ ẩn tới khi 6 khung liền đều tay mới hiện (`onReady`), lúc đó `useAssets` mới bắt đầu dựng bản đồ (`sceneUp`, chờ tối đa 1,5 giây).
  - Bản đồ dựng ở 2 luồng nền (`skyWarPrebuild.js` → `buildWorker.js`) rồi bỏ vào `cached`. Rồng / Mắt Thần lấy từ `assets/load-dragon.webp`, `boss-eye.webp` (`loadBosses`): sửa hình trùm hoặc map Hoả Sơn thì xuất lại bằng `tools/bake-loading.html` (test giữ mã khớp). Nhịp nổ + khói chỉnh bằng `PACE` trong `loadArt.js` (người dùng chê bản đầu hơi nhanh), thời gian đánh rồng tối thiểu bằng `RATE` trong `LoadingScreen.jsx`.
  - Tiếng màn tải (`sfx.load*` trong `skyWarSound.js`): `loadScene` báo `onSound` đúng lúc bắn / phun lửa / trúng đạn, luồng chính phát. Luôn hỏi `soundOn()` trước: trình duyệt chặn tiếng tới khi bấm vào trang, phát lúc bị chặn thì mọi tiếng dồn lại nổ cùng lúc. Người dùng yêu cầu màn tải bắt buộc có tiếng, không hiện dòng nhắc: bị chặn thì hiện nút "Chơi ngay" (`gate` trong `LoadingScreen.jsx`), bấm mới đánh rồng, game vẫn tải ngầm.
- **CI:** `.github/workflows/ci.yml` (lint, test với MongoDB thử, build). `render.yaml` dùng `autoDeployTrigger: checksPass`; `vercel.json` chạy test trước khi build. `tests/server.test.js` cần `TEST_MONGODB_URI` (chỉ nhận địa chỉ máy này), không có thì bỏ qua.

## Chống gian lận và mất thưởng (quét lỗi 24/12/2026)
- Test ở `tests/rooms.test.js` (gọi thẳng `rooms.js` bằng kết nối giả, giờ giả), viết để trượt trên code cũ.
- **Cộng thưởng có EXP** (`progress.js`) phải đi qua `retry(uid, fn)` + `lvCond(u)`: cấp / EXP ghi đè theo bản vừa đọc, thiếu điều kiện thì hai phần thưởng cùng lúc nuốt EXP của nhau.
- **Rank** tính theo `room.roster` (ghế → tài khoản, chốt lúc bắt đầu trận), không theo `sky.alive`: người thoát từ ván trước không còn trong `sky.alive`. Đánh lại thì Elo dùng điểm mới (`p.rank`).
- Phòng ghép / rank (`room.mm`) không nhận lệnh `lobby`. Phòng ải không nhận `cfg` / `cfgAll`. Một tài khoản không ngồi hai ghế trong phòng ải, không tìm trận ở hai tab.
- Tốc độ bay (`onState`): quãng đường được phép là hũ `p.room` đầy dần theo thời gian, đừng cộng dư cho từng tin.
- Đổi / khôi phục mật khẩu ghi `users.tokenFrom`: vé cấp trước mốc đó hết dùng được. Giới hạn đăng nhập theo `cf-connecting-ip` (Render đứng sau Cloudflare), không tin đầu `x-forwarded-for`.

## Hình và CSS (quét lỗi 24/12/2026)
- CSS mọi file ghép chung một thẻ `<style>`: tên `@keyframes` / class phải không trùng giữa các file (`tests/styles.test.js` giữ tên hiệu ứng).
- Hàm vẽ canvas đổi `textAlign` / `textBaseline` / `lineJoin` thì bọc `save` / `restore`, nếu không tên máy bay vẽ sau bị lệch.
- Xoá vệt sau máy bay dùng `clearTrail(p)` (cả `trail` lẫn `tail`), vẽ vệt người chơi dùng `drawPlaneTrail`. Thêm thứ gì vào cảnh trận thì thêm cả vào `skyWarReplay.js` (đoạn phát lại vẽ riêng).
- `Coin dark` khi đặt trên nút vàng. Thẻ người chơi trên HUD tự rộng 222–280px theo tên.

## Trang phục (sơn + vệt bay)
- Người dùng duyệt từ phác thảo (23/12/2026): sơn **Sa mạc, Băng tuyết, Hoàng kim, Rồng lửa, Bóng ma, Pha lê** và 5 vệt bay **Khói trắng, Vệt lửa, Tia điện, Cầu vồng, Bụi sao**. Đã loại: màu bạc / Thép xước (trùng tông máy bay xám của quái), Rằn ri rừng, Chiến hổ, Đêm neon, Kẹo dẻo, Cá mập, Máy bay giấy, Cướp biển. 4 chiến cơ mới phác lần 1 (Ưng Tỉa, Chuồn Chuồn, Dơi Đêm, Song Đuôi) bị chê: phải sáng tạo, tạo hình đẹp hơn.
- Luật / giá: `skyWarCosmetics.js` (thuần, có test `tests/cosmetics.test.js`). Chỉ đổi hình, không đổi chỉ số. Giá vàng: thường 400–600, hiếm 1000–1500, sử thi 2500–4000. Mua một lần dùng cả 3 kiểu; mỗi kiểu nhớ bộ sơn riêng (`cos.s[kind]`), vệt bay chung (`cos.t`).
- Tài khoản `cosOwn`, `cos`; lệnh `POST /cos/buy` (`buyCos`, có điều kiện đủ vàng + chưa có), `POST /cos/wear` (`setCos`, chỉ đồ đã mua). Gear thêm `c` (`gearOf` → `cosOfUser`); AuthContext gửi lại vé khi đổi `cos`.
- Vẽ: `skyWarCosArt.js`. Sơn = tô lại bản xám của chính sprite (chỉ số ship + 12) theo mức sáng, dựng một lần vào `cached`; sơn động có vài khung (Hoàng kim 16, Bóng ma 3, Pha lê 4). Máy bay mặc sơn chỉ có **viền màu phe 1 điểm ảnh** (`auraImg`) khi trận ngoài ải có từ 3 người, hoặc (đấu 2 người, ải cùng nhau) khi có người khác mặc cùng bộ (`needAura`, gọi từ `lookWear`); khung xem trước, phòng chờ không có viền. `drawPlane` chỉ vẽ viền khi có `colors.aura` + `colors.body` (thiếu màu canvas tô đen: người dùng báo "viền đen" ở khung xem trước, và chê quầng 3 lớp dày làm trang phục kém đẹp hơn bản phác thảo). Khung màu ở thanh máu khi trận có từ 2 người. Đã thử sơn màu lên đầu cánh, người dùng chê mất tông trang phục: **không tô màu người chơi lên thân**. Vệt bay vẽ theo `p.tail` (`pushTrail` → `pushTail`), thay vệt khí trắng mặc định; Rồng lửa / Bóng ma thêm tàn lửa / khói ma. Trong trận lấy qua `lookWear` (SkyWarGame).
- **Sử thi có hình riêng** (25/12/2026, người dùng duyệt từ phác thảo): Rồng lửa, Bóng ma, Pha lê, Hoàng kim (chim Lạc) vẽ lại dáng, thêm **Võ sĩ, Vực sâu, Lôi điểu**. Chỉ sử thi được đổi dáng, thường / hiếm vẫn tô lại sprite gốc. Đã loại: Anh đào (bướm), bọ hung cho Sa mạc, ưng băng cho Băng tuyết; bản phác đầu bị chê to hơn máy bay thường và khó phân biệt 3 kiểu.
  - Mỗi bộ 3 dáng theo kiểu máy bay (hạng nặng hai tầng cánh + nòng pháo, cân bằng cánh ngang, cơ động cánh xuôi), rộng ≤ 70 đơn vị; vùng trúng đạn không đổi. `tests/epics.test.js` giữ cỡ và độ khác nhau.
  - Vẽ ở `skyWarEpicArt.js` (thuần, game không import vì tính chậm) → `node tools/bake-epics.mjs` xuất `assets/epics.png` → `loadEpics` cắt vào cache lúc tải. Sửa hình phải xuất lại (test so ảnh với mã). Khung / tốc độ ở `EPICS` (`skyWarCosmetics.js`).
  - Bóng đổ, nháy trắng, viền phe theo đúng dáng đang mặc (`skinTint`, `auraImg`), cỡ vẽ lấy từ `skinScale`, đừng dùng thẳng `SHIP_FIT` cho máy bay mặc sơn.
- **Mọi vệt bay đều 2 luồng** sau đôi cánh (người dùng muốn): `drawPuff` trong `skyWarCosArt.js`. Tách luồng theo **hướng di chuyển** (`pushTail`), không theo hướng mũi, nếu không bay ngang hai luồng chập làm một.
- **Rồng lửa gắn với trùm Hoả Long** (người dùng yêu cầu): `boss: { stage: 20, drop: 0.1 }` trong `skyWarCosmetics.js`. Chưa qua ải 2-10 thì `buyCos` từ chối (`cosLock`), ai có sẵn vẫn giữ. Mỗi lần thắng ải đó, một mình hoặc cùng nhau, máy chủ gieo 10% rơi thẳng (`rollSkin` trong `payout`, trả `reward.skin`); đã có hoặc hết lượt thưởng ngày thì không gieo. Giao diện: ô khoá ở `CosmeticBay`, `SkinDropRow` (bảng ải), `SkinGot` (bảng kết quả).
- **Đạn riêng của 7 sơn sử thi** (người dùng yêu cầu, đi kèm sơn, không có tab riêng): `SHOTS` / `drawCosBullet` trong `skyWarCosArt.js`, `drawBullet` tự gọi khi `colors.skin` có đạn. Viền đạn = màu phe, vùng trúng không đổi, tên lửa giữ nguyên. Khung xem trước trong cửa hàng bắn thử. Tiếng bắn riêng: `skyWarShotSounds.js` (thuần) dựng âm và giữ luật từng phát, `skyWarShotPlayer.js` phát; chỉ phát khi chính mình bắn; bấm bộ đồ trong cửa hàng để nghe thử. Nghe cả 7 bộ ở `/tools/shot-sounds.html` (khi chạy vite).
  - Người dùng chê bản ghép tiếng bíp là chưa đúng vibe, rồi chê bản sau **mọi phát cùng một tone**. Luật người dùng đặt: 5 biến thể mỗi bộ, không trùng 2 lần liền; mỗi phát lệch ngẫu nhiên cao độ ±4%, độ to ±10%, bộ lọc ±12%, đuôi ±15%; bắn cách nhau < 400 ms thì từ phát 2 còn 85%, đuôi ≤ 120 ms, cao độ lên dần tối đa 1,5 nửa cung, phát mới tắt phát cũ trong 30 ms; đuôi dài (`tail`: sấm, rên dài, đồng xu…) chỉ vang một lần khi ngừng bắn (`shotRelease`, `tailDelay`). Bóng ma bắn dồn thì 4–6 phát mới "huu" một lần (`wail`).
  - **Bản thu sẵn** (người dùng đưa file, để ở `D:\Sound`, 4 file mỗi bộ): Lôi điểu, Rồng lửa, Bóng ma; 4 bộ còn lại dùng tiếng dựng (Võ sĩ có file nhưng người dùng nghe thử thấy không hợp, đã trả về tiếng dựng), file tải lỗi cũng quay về tiếng dựng. `tools/bake-shots.mjs D:/Sound` (cần ffmpeg trong máy) cắt + lọc + cân thành `assets/shots/<bộ>.mp3`, bảng mảnh ở `skyWarShotSamples.js`; vẫn theo đúng luật từng phát. Chỉ tải file của bộ đang mặc. Thêm bộ mới: thêm vào `SETS` và `SHOT_SAMPLES`.
  - Sửa âm thì cân lại `SHOT_GAIN` cho 7 bộ ngang nhau (đo có trọng số A, head ≈ 0,024). Mọi hiệu ứng qua `softLimit` nên không vỡ tiếng.
- Giao diện: `shop/CosmeticBay.jsx` (class `sw-wear-*`) ở Cửa hàng quầy "Trang phục" và Xưởng tab "Trang phục" (mua + mặc), bản `quick` (chỉ đồ đã mua) trong hộp thoại ở phòng chờ (`RoomScreen`), phòng ải cùng nhau (`CoopRoom`) và bảng chọn ải (nút cạnh tiêu đề "Máy bay"). `ShipLook` vẽ máy bay mặc sơn trong ghế phòng chờ.

## Quầy Vật phẩm (23/12/2026)
- Cửa hàng tab "Vật phẩm" (`shop/ItemBay.jsx`, class `sw-item-*`). Luật ở `skyWarItems.js` (thuần, test `tests/items.test.js`). Người dùng muốn thứ ít cần vẽ và **có giới hạn lượt mua theo tuần**.
  - `exp2` thẻ nhân đôi EXP 500 vàng, 1 giờ, cộng dồn tối đa 3 giờ (`BOOST_MAX`), 10 lượt/tuần. Nhân EXP trong `payout` (ải), `grantPvp`, nhận nhiệm vụ và rương (`expMul`); sảnh hiện chip "x2 EXP h:mm".
  - `scrap` 20 sắt / 300 vàng (5/ngày, 20/tuần), `shard` 1 mảnh trợ thủ / 1.000 vàng (2/ngày, 6/tuần), `rename` thẻ đổi tên 2.000 vàng (1/tuần, kiểm tên như tạo phi công, trùng tên trả 409, đổi cả `conn.user.name` đang online).
  - Lệnh `POST /shop/item {id, name?}` (`buyItem` trong progress.js): một `findOneAndUpdate` có điều kiện đủ vàng + bộ đếm `users.shopDay {day, n:{id}}` / `users.shopWeek {wk, n:{id}}` chưa chạm trần (ngày VN, tuần `vnWeek`). Thẻ x2 lưu `users.boost.exp` (mốc hết hạn). `publicUser` trả `boost` và `bought {day, week}`.

## Nhiệm vụ ngày, bang hội, tổng kết trận ghép (23/12/2026)
- **Nhiệm vụ ngày** (toà "Nhiệm vụ" ở sảnh, hộp thoại `quests/QuestPanel.jsx`): luật ở `skyWarQuests.js` (thuần, test `tests/quests.test.js`). Người dùng chọn 3 nhiệm vụ/ngày + rương khi nhận đủ (có `CHEST_SHARD_P` = 30% ra 1 mảnh trợ thủ), đổi được 1 nhiệm vụ chưa xong mỗi ngày.
  - Bốc theo mã tài khoản + ngày VN (`rollQuests`), nên chưa lưu vẫn biết nhiệm vụ hôm nay. Mỗi ngày 1 nhiệm vụ PvP + 2 nhiệm vụ chơi một mình được (game ít người online).
  - `users.quests = { v, day, list, swap, chest }`. Máy chủ ghi có điều kiện `quests.v` (`bumpQuests` thử lại tối đa 4 lần). Sự kiện: `grantPvp` (play/win/kill/hit, vẫn tính khi hết lượt thưởng), `finishRun` / `grantCoop` (`stageEvent`: số quái theo ải gốc), nâng máy bay / trợ thủ (`up`).
  - Lệnh `POST /quest/claim|chest|swap`. `publicUser` trả `quests` (đã có chữ + thưởng). Phần thưởng trận ghép / ải gửi kèm `q` (nhiệm vụ vừa tăng), hiện bằng `QuestGain` (`MatchMvp.jsx`). Sảnh hiện chấm "!" trên biển toà khi có thưởng chờ (`questReady`, prop `badges` của HubIsland).
- **Bang hội** (toà "Bang hội" → màn `guild/GuildScreen.jsx`, class `sw-gd-*`): luật `skyWarGuild.js`, máy chủ `server/src/guild.js`, collection `guilds`. Người dùng chọn: lập bang cần Lv10 + 2.000 vàng, tối đa 20 người; có điểm bang + bảng xếp hạng bang (không làm cấp bang / quỹ / huy hiệu tự chọn).
  - Chức vụ chủ / phó (tối đa 3) / thành viên. Phó duyệt đơn và đuổi thành viên; chủ đổi chức, nhường chủ, sửa giới thiệu, bật "ai cũng vào được". Chủ rời thì phó (hoặc người vào sớm nhất) lên, bang trống thì giải tán.
  - Điểm tuần (`vnWeek`, tuần bắt đầu 0h thứ Hai VN) `GUILD_PTS`: trận ghép +2 (thắng +3), qua ải +3 (cùng nhau +2), nhận nhiệm vụ +5, mở rương +10. Chỉ cộng khi phần thưởng chính không bị hết lượt. `users.gpts {wk, n, g}` = phần góp.
  - Chat bang qua WS `chat` với `ch: "guild"` (`guildSay` lưu 50 tin trong bang). Máy chủ gửi `{ t: "guild" }` khi bang đổi → màn tải lại (`onGuild`).
  - Bảng xếp hạng thêm tab "Bang hội" (`GET /top?mode=guild`); hồ sơ hiện tên bang.
- **Tổng kết trận ghép**: cuối trận ghép / rank có dải "Nổi bật nhất trận" (`MatchMvp.jsx`, xếp theo `mvpScore` trong `skyWarStats.js`) + thứ hạng của mình trong trận.

## Bản đồ có cơ chế riêng
- 7 map: `hills canyon frost neon` (chỉ khác hình) + `volcano` (Hoả Sơn) + `storm` (Mắt Bão) + `core` (Căn Cứ Lõi, laser), người dùng muốn map khác nhau về lối chơi chứ không chỉ đồ hoạ.
- Luật ở `skyWarHazards.js` (thuần, dùng chung): `vents` miệng núi lửa phun theo nhịp tính từ `sky.startAt` (nghỉ → sôi 1,7 giây → phun 2,3 giây, chu kỳ 9 giây, lệch pha `ph`), đứng trong miệng đang phun mất `VENT.dmg` mỗi `VENT.tick` (nguồn sát thương `"lava"`, khiên không đỡ, như `"zone"`). `winds` vòng gió elip đẩy máy bay (`windAt`), máy chủ nới giới hạn tốc độ bằng `windMax`. Đạn không bị gió đẩy.
- Online: máy chủ trừ máu dung nham trong `fight`; trình duyệt chỉ trừ khi offline. Quái né miệng sắp phun (`hotVent`, cần `ctx.t0 = sky.startAt` khi gọi `stepFoe`), bị gió đẩy 70% (trùm 15%).
- Vẽ: `skyWarHazardArt.js` (`drawHazards`, gọi sau `drawZone`; xem trước map trong `MapArt` cũng vẽ).
  - Vẽ lại lần 3 ngày 23/12/2026. Người dùng đã chê: bản xám đục (lệch tông), bản trộn đồi cỏ xanh (lệch tông, map gió trông như map đồi xanh), **miệng phun hình tròn (buồn cười)**. Xem mọi map cạnh nhau trước khi báo xong.
  - Hoả Sơn (đã làm dịu vì người dùng thấy khó nhìn: nền đất sáng đều, ít chi tiết vụn, dung nham sẫm, khe nứt lúc nghỉ tối) = đất bazan giữa biển dung nham: biome `volcano` (nước = dung nham, phiến đá nguội trôi bằng `floeAt`) + `scoria` (đất đỏ), nhà mái `ash`, núi `cone`. Miệng phun = mảng đất nứt nhiều phiến, mép lởm chởm quanh `v.r` (`skyWarVentArt.js`: `ventCells`, dùng chung cho nền và lớp động); nghỉ → khe nứt sáng lan ra + mép vàng chớp → trào, tia văng. Khung hình dựng sẵn lúc tải (`warmVents`).
  - Mắt Bão = nhìn từ trên xuống cơn bão: biome `sky` (xoáy `swirl` tím than, mắt bão `eye` sáng), phế tích bay, cây tím, tinh thể `spark`, núi `crag`. Gió là **một vòng elip liền** `winds: [{ x, y, rx, ry, half, v }]`, vẽ bằng tường mây giông quay thật + chớp (`stormWall`, chỉ để ngắm, không gây sát thương). Hình gió trôi theo `windTravel` (cộng dồn); đừng nhân thời gian với độ giật, gió sẽ giật lùi (lỗi cũ).
- **Laser** (`core`): tính từ `sky.startAt` như miệng phun: nghỉ → nhắm 1,5 giây (tia mảnh nhấp nháy) → bắn 1,5 giây, chu kỳ 6,5 giây, 8 máu mỗi 0,45 giây, khiên không đỡ (nguồn `"laser"`). Trong ải số máy theo `stage.lasers`, ngoài ải theo `map.pvpLasers` = 6; ngoài ải không có tháp pháo (nắp ụ đóng). Máy chủ trừ máu khi online. Quái biết né (`laserNear`). Test: `tests/chapter3.test.js`.
- Test: `tests/hazards.test.js` (nhịp phun, đối xứng tâm, điểm xuất phát không sát miệng phun, chiều gió, quái chương 2).

## Rank, hồ sơ, bạn bè (đợt 4–6)
- **Rank** (`skyWarRank.js`, test `tests/rank.test.js`): hai bảng riêng `r1` (1 đấu 1, đi một mình) và `r2` (2 đấu 2, đi một mình hoặc tổ 2 người), người dùng chọn. Giữ nguyên đồ (cấp máy bay + trợ thủ) vì đã ghép theo điểm. Elo bắt đầu 1000, 10 trận xếp hạng K=40 rồi K=24; bậc Đồng/Bạc 1100/Vàng 1250/Bạch kim 1400/Kim cương 1550/Cao thủ 1700, chia III/II/I. Thắng `RANK_WINS` = 5 ván.
  - Hàng chờ rank chạy chung `queueTick` (`rankMatch`, khoảng điểm nới theo thời gian chờ `rankWindow`). Phòng có `room.ranked = "r1" | "r2"`, vẫn `mm` nên cũng nhận thưởng như ghép tự do. Hết trận `payRank` → `progress.grantRank`: người đã thoát luôn thua. Kết quả gửi trong `sky.rank`, hiện ở `RankResult` (SkyWarGame).
  - Độ chính xác (người dùng yêu cầu) **chỉ đếm trong trận rank**: `users.rank.{r1,r2}.shots / hits`.
  - Màn rank dùng chung `arena/QueueScreen.jsx` (tab "Đấu thường / Đấu rank", toà "Đấu rank" ở sảnh mở `screen: "rank"`).
- **Hồ sơ + khung chân dung** (`skyWarProfile.js`, `social/ProfileCard.jsx`): bấm tên/ảnh mở hồ sơ (hạng, chính xác, trận, mạng hạ, ải, máy bay, trợ thủ). Khung mở theo cấp 10, qua chương 1 / 2, 200 mạng, chính xác ≥ 35% sau 500 phát rank, từng bậc rank; `POST /me/frame` kiểm `ok(p)`.
- **Bạn bè + chat** (người dùng chọn: kết bạn + mời vào tổ, nhắn riêng, chat tổ/phòng; **không** có kênh thế giới): server `social.js` (bạn bè `friends/freqIn/freqOut`, tin riêng collection `dms`, 100 tin gần nhất), `presence.js` (ai online), lệnh WS `chat` / `dm` / `invite` trong `socialCmd` (`rooms.js`). Client `social/` (`SocialProvider` bọc ở SkyWarShell, mỗi màn tự đặt `<SocialLayer/>` để hộp thoại nằm trong Stage).
  - `SocialProvider` gọi `connect()` ngay khi có phi công: WebSocket vốn chỉ mở khi có lệnh đầu tiên, người ngồi ở sảnh sẽ bị tính offline, bạn bè không mời được.
- Bảng xếp hạng `GET /top?mode=r1|r2|lv|guild` (top 50 + thứ hạng của mình), toà "Bảng xếp hạng" ở sảnh.

## Đấu thường (ghép tự do, danh sách phòng)
- Luật dùng chung ở `src/SkyWar/skyWarArena.js` (`MM_FULL`=4, `PARTY_MAX`=4, `MM_WAIT_MS`=45s, `MM_WINS`=5, `PVP_CAP`=10, `PARTY_BONUS`=0.15, `pvpReward`, `modeLock`, `teamMatch`, `soloMatch`), có test `tests/arena.test.js`. Mọi chế độ mặc định thắng 5 ván (người dùng yêu cầu).
- **Tổ bay** (người dùng yêu cầu): ai vào màn Ghép tự do cũng có tổ (mã 6 ký tự), tối đa 4. Chủ tổ chọn chế độ `team` / `solo` và bấm tìm; vé hàng chờ là cả tổ. 2 đấu 2: tổ 2 người chung phe, tổ 4 đánh nội bộ, **tổ 3 bị khoá** (`modeLock`). Đấu đơn: đủ 4 hoặc chờ ≥ 45s mà ≥ 2 người.
- Server (`rooms.js`): lệnh `list` / `party` / `pjoin` / `pleave` / `pmode` / `queue` / `unqueue` không cần ở trong phòng (`partyCmd`, đặt trước chỗ chặn "phải ở trong phòng"); `open` (chủ phòng ẩn/hiện). Rớt mạng thì rời tổ. Hàng chờ chạy trong `tickAll` (`queueTick` → `makeMatch`), người chơi mang `party` để tính thưởng. Phòng ghép `room.mm = true`: vào thẳng trận, không vào bằng mã, không hiện trong danh sách, không có nút "Về phòng chờ".
- Thưởng (người dùng hạ vàng): thắng 60 vàng/60 EXP, thua 20/30, +4/+4 mỗi mạng (tối đa 5), +15% khi có người cùng tổ trong trận. Chỉ trận ghép (`payPvp` → `progress.grantPvp`, đếm `users.pvp {day, n}`), khi có người thắng đủ ván; người đã thoát không nhận, người ở lại vẫn nhận (người dùng bỏ luật "trận bỏ dở không thưởng"). Phòng tuỳ chọn không thưởng (chống cày bằng tài khoản phụ). Tài khoản trả thêm `pvpLeft`.
- Client: `arena/QueueScreen.jsx` (màn tổ bay: ghế, nhập mã tổ, chọn chế độ, bảng thưởng, radar; nhận tin `party` / `queue` / `matched` rồi mở `SkyWarApp` với mã phòng), `arena/RoomList.jsx` (hộp thoại từ "Đấu thường" ở sảnh). Thưởng hiện trong bảng hết trận (`PvpReward` trong SkyWarGame).
- Phòng tập: menu Esc → "Thử trợ thủ" (`shop/DroneTester.jsx`), lắp drone bất kỳ cấp bất kỳ qua `testGear` (`skyWarHangar.js`, ép máy bay ≥ Lv5 để đủ 2 ô); "Về đồ của tôi" trả lại đồ thật. "Đổi máy bay" khi chạy vite ở localhost (`import.meta.env.DEV`) có thêm mục thử mọi trang phục (`shop/CosTester.jsx`), không lưu; bản build không có.
- Mời bạn vào tổ / phòng ải: nút trong màn tổ bay và phòng ải (danh sách bạn online).

## Hiệu năng (đã tối ưu)
- Canvas trận vẽ cố định 1280×720 (`dpr = 1`), trình duyệt phóng lên bằng `image-rendering:pixelated`. Trước đó nhân theo devicePixelRatio, màn dpr 2 phải tô 2560×1440 và máy không GPU tụt còn ~44 fps.
- Lúc tải, `drawMap` vẽ thử mọi bản đồ lên canvas phụ để nền, sóng biển và ánh nước dựng sẵn (cache trong `mapLayer` / `skyWarAmbient`). Nhờ vậy vào trận không giật khung đầu.
- Đo bằng Chrome headless qua CDP trên bản build (`vite preview`): 60 fps, CPU khoảng 6–12%. React render HUD khoảng 7–8 lần/giây, bình thường.

## Mạng trong trận (27/12/2026, người dùng báo chơi với người khác hơi lag; không nâng gói Render được)
- Người khác vẽ **lùi `VIEW_DELAY_MS` = 100 ms** và nội suy giữa hai mẫu thật (`skyWarInterp.js`: `pushSample` / `sampleAt`, test `tests/interp.test.js`), không đoán theo vận tốc nữa (quẹo gấp bị vọt quá rồi giật về). Mốc mẫu là `ts` = lúc máy chủ nhận vị trí (`q.stateAt` trong `snapshot`). Đệm theo ghế trong `trackRef`, đổi ván hoặc dịch chuyển xa (> 250 px) thì xoá đệm.
- Bù trễ khi xét trúng: máy chủ lùi lịch sử đúng `SEEN_MS` = 116 (đệm 100 + phần kéo êm ~1 khung hình), nối giữa hai mẫu, **không cộng thêm nửa ping** (mốc mẫu là giờ máy chủ nên ping nào cũng thấy lùi như nhau; bản đầu cộng thêm nên lệch 7 px ở ping 40, 13 px ở ping 80, 35 px ở ping 250). Gói trận gửi cộng dồn nhịp để đủ 20 lần/giây (trước còn 15). "Chập chờn" so khoảng cách lúc nhận với lúc máy chủ gửi (`noteSnap(m.now)`).
- Ô ping trên dải giữa HUD (`.sw-net`, chỉ online) + dòng "Mạng: ping · chập chờn · máy chủ" trong menu Esc. `netStats()` trong `skyWarNet.js`: chập chờn = max(lệch ping, gói trận về không đều `noteSnap`), máy chủ = `tickLag` (nhịp 30/giây bị trễ, gửi kèm `pong` từ `index.js`). Lý do: "Máy chủ đang quá tải" / "Mạng của bạn chập chờn" / "Ping cao".
- `keepalive.yml` đặt lịch 10 phút nhưng GitHub thực tế chạy cách nhau 4–10 tiếng, nên **không giữ được Render free thức**, chỉ giữ Atlas; mỗi lần chờ máy chủ dậy tối đa 10 phút (502 trong lúc ngủ dậy). Muốn thức suốt phải dùng dịch vụ hẹn giờ ngoài (cron-job.org / UptimeRobot) gọi `/health` (750 giờ/tháng chỉ đủ một dịch vụ free chạy suốt). Render không có vùng Hồng Kông; Singapore là gần nhất.

## Bạn bè, lời mời, Esc (28/12/2026, giả lập hai người chơi)
- Mời bạn vào được cả tổ (`party`), phòng ải (`coop`) và **phòng tuỳ chọn** (`room`); ghế trống bấm được để mời. Lời mời tự tắt sau 90 giây, bạn đang trong trận thì báo cho người mời. Mời nhiều người liền nhau không phải chờ, cùng một người thì cách 4 giây.
- Lệnh `leave` luôn kèm mã phòng: lệnh rời của màn cũ gửi trễ 50 ms, ping cao thì tới sau lệnh vào phòng mới và đá người chơi khỏi phòng vừa vào.
- Online / offline đẩy ngay bằng tin `pres` (`tellFriends` trong rooms.js). Tin nhắn gửi lúc bạn offline đánh dấu `dms.un`, đếm trong `GET /friends` (`unread`), mở cuộc trò chuyện thì xoá dấu.
- Esc để rời một màn dùng `useEscExit` (`src/SkyWar/useEscExit.js`), đừng tự nghe phím: có hộp thoại thì Esc chỉ đóng hộp, đang gõ thì chỉ thôi gõ.
- Trận ghép hết: nút "Tìm trận khác"; bảng hết trận (`.sw-endcard`) có hàng nút dính đáy vì 2 đấu 2 rank dài hơn màn.

## Chạy thử cục bộ
1. MongoDB trong bộ nhớ (vd. `mongodb-memory-server`) ở cổng 27999.
2. Server: `PORT=2599 MONGODB_URI=mongodb://127.0.0.1:27999/ MONGODB_DB=skywar JWT_SECRET=local-test-secret-0123456789abcdef node server/src/index.js`
3. Client: `VITE_SKYWAR_SERVER=ws://localhost:2599/ws npx vite --port 4319 --strictPort`
4. Kiểm tra: `npm test`, `npx eslint src server/src tests` và `npx vite build`.

- Test ở `tests/*.test.js` (`node --test`): bài học bay, mã khôi phục, máy chủ thật (cần `TEST_MONGODB_URI`), luật chung, trợ thủ, xưởng, ải + bảng rơi, AI quái, đấu thường, rank + khung chân dung, cơ chế map + quái chương 2. Trừ `server.test.js`, không cần server.
- Các script thử tự động khác (Chrome headless, hai người chơi FFA/đồng đội, đo khung hình) nằm trong thư mục tạm của phiên cũ, có thể đã bị xoá: cần thì viết lại.

## Triển khai
- **Server:** Render https://sky-war-server.onrender.com (free, Singapore, `/health`).
  - `ALLOWED_ORIGINS` so khớp chính xác, các origin ngăn bằng dấu phẩy.
  - Có workflow ping keepalive hằng ngày để Atlas không tạm dừng.
- **DB:** MongoDB Atlas M0. **Google OAuth:** đã publish.
- **Web:** Vercel, biến môi trường `VITE_SKYWAR_SERVER=wss://sky-war-server.onrender.com/ws`. Domain `skywar.io.vn`: người dùng báo đã xong (22/12/2026); vẫn dùng được URL `.vercel.app`.
- Người dùng đã tự làm xong (22/12/2026): chuyển Blueprint Render sang `main`, thêm URL `.vercel.app` vào `ALLOWED_ORIGINS` và Google OAuth, đã thử bản deploy.

## Lộ trình
1. ✅ Sân khấu toàn cửa sổ, loading, đăng nhập, phi công, hub (vẫn đang chỉnh giao diện theo góp ý).
2. ✅ Ải viễn chinh (chương 1, chương 2) + Cửa hàng trợ thủ (drone) + Xưởng nâng cấp máy bay + mảnh rơi.
3. ✅ **Đấu thường:**
   - ✅ Ghép tự do (2 đấu 2 / đấu đơn khi chờ lâu), danh sách phòng, cộng EXP/vàng sau trận ghép.
   - ✅ Tổ bay: đi nhóm tối đa 4 người bằng mã tổ, chủ tổ chọn chế độ, +15% thưởng.
4. ✅ Rank (1 đấu 1, 2 đấu 2) + bảng xếp hạng.
5. ✅ Hồ sơ phi công + khung chân dung + độ chính xác (chỉ trận rank).
6. ✅ Bạn bè + nhắn riêng + chat tổ/phòng + mời vào tổ / phòng ải.
7. ✅ Hai map có cơ chế riêng (Hoả Sơn, Mắt Bão) + chương 2.

8. ✅ Trang phục (9 sơn, trong đó 7 sử thi có hình riêng, + 5 vệt bay) mua ở Cửa hàng / Xưởng, đổi nhanh ở phòng chờ và ải.
9. ✅ Nhiệm vụ ngày + rương, bang hội (điểm tuần, bảng xếp hạng bang, chat bang), tổng kết trận ghép.
10. ✅ Quầy Vật phẩm (x2 EXP, sắt, mảnh trợ thủ, đổi tên) có giới hạn ngày / tuần.
11. ✅ Chương 3 (map Căn Cứ Lõi: tháp pháo, laser, trùm Mắt Thần), vẽ lại Hoả Long, bộ lọc chương.
12. ✅ Bắt lỗi + nhật ký lỗi, mã khôi phục, bài học bay, CI.
13. ✅ Vòng nâng cấp (quay chọn cấp đích) + Lõi / Chip / Thẻ rơi từ quái, trợ thủ đổi dáng theo cấp.

Đang phác: chiến cơ loại mới (người dùng chưa ưng bản 1). Ý tưởng sau: quầy "Máy bay" trong cửa hàng (đang để "Sắp có", chờ chiến cơ mới); thêm map cơ chế riêng, chấm sao ải.
