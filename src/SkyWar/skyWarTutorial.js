/* ─────────────────────────────────────────────
   Bài học bay (thuần, có test). Sáu bước nhỏ, làm được mới sang bước sau:
     bay → bắn hạ một mục tiêu → nhặt khiên → thử các món đồ khác → né tên lửa → phóng tên lửa.
   Tạo phi công xong là vào thẳng bài này (SkyWarShell), rồi sảnh giới thiệu các khu (hub/HubTour.jsx).
   Trận chạy trong SkyWarGame (phòng tập + `tutorial`). Mỗi khung hình vòng lặp đưa vào những gì vừa xảy ra,
   stepTut trả về việc game phải làm (thả đồ, bắn tên lửa, đổi mục tiêu). Trong bài học không bị hạ được.
   Thưởng TUT_GOLD một lần cho mỗi tài khoản, máy chủ cộng (progress.js → finishTutorial).
───────────────────────────────────────────── */
export const TUT_GOLD = 300;      // đủ thuê một trợ thủ thường
export const FLY_NEED = 500;      // px phải bay ở bước đầu
export const TARGET_HP = 30;      // mục tiêu yếu: vài viên là hạ
export const DODGE_TRIES = 3;     // trúng tên lửa chừng này lần thì vẫn cho qua, không bắt làm mãi
export const PRAISE_MS = 1100;    // dừng lại chừng này sau mỗi bước để đọc lời khen
const READ_MS = 2800;             // nhặt một món xong: cho đọc công dụng, thử một chút rồi mới thả món sau
const DODGE_WAIT_MS = 2600;       // cho đọc hướng dẫn rồi tên lửa mới tới
const DROP_GAP_MS = 1500;         // món đồ hết giờ biến mất thì thả lại sau chừng này

/** Các món lần lượt thả ở bước "items" */
export const ITEM_TOUR = [
  { type: "rapid", name: "Bắn nhanh", text: "Bắn nhanh: giữ chuột mà xả đạn trong 8 giây." },
  { type: "triple", name: "Đạn chùm", text: "Đạn chùm: mỗi phát bắn ra 3 viên trong 8 giây." },
  { type: "heal", name: "Hồi máu", text: "Hồi máu: vừa được cộng lại 35 máu." },
  { type: "stealth", name: "Tàng hình", text: "Tàng hình: địch không thấy bạn, tên lửa mất dấu." },
];

export const TUT_STEPS = [
  { id: "fly", title: "Bay", text: "Dùng bốn phím để bay. Mũi máy bay luôn quay theo con trỏ chuột.", keys: ["W", "A", "S", "D"] },
  { id: "shoot", title: "Bắn", text: "Chĩa chuột vào mục tiêu rồi giữ chuột trái. Bắn hạ một chiếc.", keys: ["Chuột trái"] },
  { id: "shield", title: "Nhặt đồ", text: "Bay qua vật phẩm là nhặt. Lấy tấm khiên: khiên đỡ đạn thay cho máu.", keys: [] },
  { id: "items", title: "Đồ hỗ trợ", text: "", keys: [] },
  { id: "dodge", title: "Né tên lửa", text: "Tên lửa sắp tới! Bay tiếp, đợi nó gần rồi bẻ lái thật gắt.", keys: ["W", "A", "S", "D"] },
  { id: "missile", title: "Phóng tên lửa", text: "Nhặt tên lửa, chĩa mũi về mục tiêu rồi bấm chuột phải hoặc E.", keys: ["Chuột phải", "E"] },
];

export const newTut = () => ({ step: 0, since: null, flown: 0, kills0: null, okAt: 0, tries: 0, hits0: null, flying: false, fireAt: 0, dropAt: 0, launched: false, note: "", item: 0, picks0: 0, readAt: 0, done: false });

/**
 * Một khung hình. ev = { now, moved: px vừa bay, kills: số mục tiêu đã bắn hạ, hits: số lần trúng tên lửa,
 *   shield: đang có khiên, held: đang giữ tên lửa, foeMissile / myMissile: còn quả nào đang bay, item: còn đồ trên sân, picks: số món đã nhặt }
 * → { drop?: loại đồ cần thả, fire?: bắn tên lửa vào người chơi, enter?: vừa vào bước mới, finish?: xong cả bài }
 */
export function stepTut(tut, ev) {
  if (tut.done) return {};
  const out = {};
  const { now } = ev;
  if (tut.okAt) {
    if (now - tut.okAt < PRAISE_MS) return out;
    tut.okAt = 0;
    tut.step += 1;
    tut.since = null;
    if (tut.step >= TUT_STEPS.length) { tut.done = true; return { finish: true }; }
  }
  if (tut.since == null) {
    Object.assign(tut, { since: now, note: "", kills0: ev.kills, hits0: ev.hits, flying: false, fireAt: now + DODGE_WAIT_MS, dropAt: now, launched: false, picks0: ev.picks, readAt: 0 });
    out.enter = true;
  }
  const ok = note => { tut.okAt = now; tut.note = note; };
  // giữ cho trên sân luôn có món cần nhặt
  const keepItem = type => {
    if (ev.item) tut.dropAt = now + DROP_GAP_MS;
    else if (now >= tut.dropAt) { out.drop = type; tut.dropAt = now + DROP_GAP_MS; }
  };
  switch (TUT_STEPS[tut.step].id) {
    case "fly":
      tut.flown += ev.moved;
      if (tut.flown >= FLY_NEED) ok("Bay tốt lắm!");
      break;
    case "shoot":
      if (ev.kills > tut.kills0) ok("Hạ gục! Bắn chuẩn đấy.");
      break;
    case "shield":
      if (ev.shield) ok("Có khiên rồi!");
      else keepItem("shield");
      break;
    case "items":
      if (tut.readAt) { // đang đọc công dụng món vừa nhặt
        if (now < tut.readAt) break;
        tut.readAt = 0;
        tut.note = "";
        tut.item += 1;
        tut.dropAt = now;
        if (tut.item >= ITEM_TOUR.length) { ok("Nhớ để ý vật phẩm rơi trong trận nhé!"); break; }
      }
      if (ev.picks > tut.picks0) {
        tut.picks0 = ev.picks;
        tut.note = ITEM_TOUR[tut.item].text;
        tut.readAt = now + READ_MS;
      } else keepItem(ITEM_TOUR[tut.item].type);
      break;
    case "dodge":
      if (!tut.flying) {
        if (now >= tut.fireAt) { out.fire = true; tut.flying = true; tut.hits0 = ev.hits; tut.note = ""; }
      } else if (!ev.foeMissile) {
        tut.flying = false;
        if (ev.hits <= tut.hits0) ok("Né đẹp lắm!");
        else if (++tut.tries >= DODGE_TRIES) ok("Khó thật! Vào Phòng tập luyện thêm nhé.");
        else { tut.note = "Trúng rồi, thử lại nhé."; tut.fireAt = now + DODGE_WAIT_MS; }
      }
      break;
    case "missile":
      if (tut.launched) { if (!ev.myMissile) ok("Chuẩn! Bạn sẵn sàng ra trận rồi."); }
      else if (ev.myMissile) tut.launched = true;
      else if (!ev.held) keepItem("missile");
      break;
  }
  return out;
}

/** Bước này có mục tiêu bay không (bước khác dọn sạch cho khỏi đâm phải) */
export const tutTargets = step => ["shoot", "items", "missile"].includes(TUT_STEPS[step]?.id);

/** Chỗ thả đồ: cách máy bay chừng 240px về phía giữa màn, để phải bay tới mới lấy được. blocked(x, y): có núi */
export function tutSpot(p, W, H, blocked = () => false) {
  const base = Math.atan2(H / 2 - p.y, W / 2 - p.x);
  for (let i = 0; i < 16; i++) {
    const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4;
    const x = p.x + Math.cos(a) * 240, y = p.y + Math.sin(a) * 240;
    if (x > 80 && x < W - 80 && y > 200 && y < H - 110 && !blocked(x, y)) return { x, y };
  }
  return { x: p.x, y: p.y };
}

/** Tên lửa bay vào từ mép trái / phải, phía xa người chơi hơn */
export const tutMissileFrom = (p, W) => ({ x: p.x > W / 2 ? 20 : W - 20, y: p.y });
