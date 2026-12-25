/* ─────────────────────────────────────────────
   Sky War: trang phục máy bay (sơn) và vệt bay (thuần, dùng chung trình duyệt + máy chủ + test).

   Chỉ đổi hình, không đổi chỉ số. Mua bằng vàng ở Cửa hàng hoặc Xưởng, mua một lần dùng cho cả 3 kiểu.
   Mỗi kiểu máy bay nhớ một bộ sơn riêng, vệt bay dùng chung.

   Tài khoản: cosOwn [id]                       đồ đã mua
              cos    { s: [sơn nặng, cân bằng, cơ động], t: vệt bay }   đang mặc (null = mặc định)
   Gear mang vào trận thêm c = { s, t } (chỉ gồm đồ đã mua).
───────────────────────────────────────────── */

export const COS_RARITIES = {
  common: { name: "Thường" },
  rare: { name: "Hiếm" },
  epic: { name: "Sử thi" },
};

/* Giá so với thu nhập: ải đầu ~60 vàng, trận ghép thắng 60 vàng, thuê trợ thủ 300–2000 vàng.
   Đồ chỉ để ngắm nên đắt hơn trợ thủ cùng bậc một chút: chơi đều tay vài ngày là mua được món sử thi. */
export const SKINS = [
  { id: "desert", name: "Sa mạc", rarity: "common", gold: 600, note: "Cát vàng xen đốm nâu rằn ri." },
  { id: "ice", name: "Băng tuyết", rarity: "rare", gold: 1500, note: "Trắng xanh băng, một sọc xanh đậm dọc thân." },
  { id: "gold", name: "Hoàng kim", rarity: "epic", gold: 3500, note: "Chim Lạc bằng vàng, lưng mang mặt trống đồng, ánh vàng lướt qua. Đạn vàng óng." },
  { id: "dragon", name: "Rồng lửa", rarity: "epic", gold: 4000, special: true, boss: { stage: 20, drop: 0.1 }, note: "Rồng con vỗ cánh dơi, đuôi uốn, tàn lửa bay theo. Đạn cầu lửa." },
  { id: "ghost", name: "Bóng ma", rarity: "epic", gold: 4000, special: true, note: "Áo choàng rách phất phơ, mặt rỗng mắt hồng, khói ma. Đạn hồn ma." },
  { id: "crystal", name: "Pha lê", rarity: "epic", gold: 4000, special: true, note: "Mảnh tinh thể lơ lửng quanh lõi hồng, lấp lánh. Đạn mảnh pha lê." },
  { id: "samurai", name: "Võ sĩ", rarity: "epic", gold: 4000, special: true, note: "Cánh giáp sơn mài, sừng kabuto, đôi kiếm chĩa trước. Đạn phi tiêu kunai." },
  { id: "manta", name: "Vực sâu", rarity: "epic", gold: 4000, special: true, note: "Cá đuối biển sâu, vây lượn sóng, đốm sáng chạy dọc thân. Đạn bọt sáng." },
  { id: "thunder", name: "Lôi điểu", rarity: "epic", gold: 4000, special: true, note: "Chim sấm, cánh là tia sét nháy liên tục. Đạn tia sét." },
];
export const TRAILS = [
  { id: "smoke", name: "Khói trắng", rarity: "common", gold: 400, note: "Hai luồng khói trắng toả ra sau đôi cánh." },
  { id: "fire", name: "Vệt lửa", rarity: "rare", gold: 1000, note: "Hai luồng lửa vàng chuyển cam rồi đỏ." },
  { id: "volt", name: "Tia điện", rarity: "rare", gold: 1000, note: "Hai tia điện xanh giật zíc zắc sau đôi cánh." },
  { id: "rainbow", name: "Cầu vồng", rarity: "epic", gold: 2500, note: "Hai dải bảy màu đổi liên tục." },
  { id: "stars", name: "Bụi sao", rarity: "epic", gold: 2500, note: "Sao lấp lánh rơi thành hai hàng sau đôi cánh." },
];

/* Trang phục sử thi có hình riêng (mỗi kiểu máy bay một dáng), không tô lại sprite gốc.
   assets/epics.png: mỗi hàng một bộ + kiểu, theo thứ tự ở đây; cột = khung hình. Hình vẽ ở skyWarEpicArt.js */
export const EPIC_PX = 52;      // cạnh một khung (điểm ảnh)
export const EPIC_CELL = 1.5;   // 1 điểm ảnh = bấy nhiêu đơn vị trong trận
export const EPIC_COLS = 8;
export const EPICS = {
  gold: { frames: 8, fps: 9 },
  dragon: { frames: 6, fps: 9 },
  ghost: { frames: 6, fps: 8 },
  crystal: { frames: 8, fps: 8 },
  samurai: { frames: 8, fps: 9 },
  manta: { frames: 8, fps: 9 },
  thunder: { frames: 4, fps: 10 },
};
export const EPIC_IDS = Object.keys(EPICS);

const BY_ID = Object.fromEntries([...SKINS.map(x => [x.id, { ...x, type: "skin" }]), ...TRAILS.map(x => [x.id, { ...x, type: "trail" }])]);
export const COS_IDS = Object.keys(BY_ID);
/** Một món: { id, name, rarity, gold, note, type: "skin" | "trail", special? } hoặc null */
export const cosOf = id => (typeof id === "string" && BY_ID[id]) || null;
export const cosPrice = id => cosOf(id)?.gold ?? null;

/* Trang phục gắn với trùm: boss = { stage: ải trùm, drop: xác suất rơi thẳng mỗi lần thắng }.
   Chưa qua ải đó thì chưa mua được (người có sẵn từ trước vẫn giữ). */
/** Ải phải qua để mở mua món này, đã mở rồi thì null */
export const cosLock = (item, cleared) => (item?.boss && (cleared ?? 0) < item.boss.stage ? item.boss.stage : null);
/** Trang phục trùm ải n có thể rơi, không có thì null */
export const stageSkin = n => SKINS.find(x => x.boss?.stage === n) ?? null;
/** Gieo trang phục khi thắng ải n: id hoặc null (đã có rồi thì thôi) */
export function rollSkin(n, own, rnd = Math.random) {
  const it = stageSkin(n);
  return it && !cleanCosOwn(own).includes(it.id) && rnd() < it.boss.drop ? it.id : null;
}

/** Danh sách đồ đã mua: chỉ id hợp lệ, không trùng */
export const cleanCosOwn = own => (Array.isArray(own) ? [...new Set(own.filter(id => cosOf(id)))] : []);

/** Đồ đang mặc: { s: [3 id | null], t: id | null }. own = null thì chỉ kiểm id hợp lệ (gear nhận qua mạng) */
export function cleanCos(cos, own = null) {
  const has = id => cosOf(id) && (!own || own.includes(id));
  const skin = id => (has(id) && cosOf(id).type === "skin" ? id : null);
  const s = [0, 1, 2].map(k => skin(Array.isArray(cos?.s) ? cos.s[k] : null));
  const t = has(cos?.t) && cosOf(cos.t).type === "trail" ? cos.t : null;
  return { s, t };
}

/** Đồ mặc của tài khoản (gear.c) */
export const cosOfUser = user => cleanCos(user?.cos, cleanCosOwn(user?.cosOwn));

/** Trang phục của một máy bay trong trận: { skin, trail } (null = mặc định). ship 0..11, hàng = kiểu */
export function lookCos(gear, ship) {
  const c = cleanCos(gear?.c);
  return { skin: c.s[Math.floor(ship / 4) % 3] ?? null, trail: c.t };
}

/** Đổi một món đang mặc: kind = 0..2 cho sơn; id = null để về mặc định */
export function wearCos(cos, item, kind) {
  const c = cleanCos(cos);
  if (item.type === "trail") return { ...c, t: item.id };
  const s = c.s.slice();
  s[kind] = item.id;
  return { ...c, s };
}

/** Có cần viền màu người chơi quanh máy bay mặc sơn không: ngoài ải từ 3 người, còn lại chỉ khi có người khác mặc cùng bộ.
    skins = { ghế: id sơn | null } của mọi người trong trận */
export function needAura(skins, role, inStage) {
  const all = Object.keys(skins);
  if (!inStage && all.length >= 3) return true;
  return !!skins[role] && all.some(r => r !== role && skins[r] === skins[role]);
}
