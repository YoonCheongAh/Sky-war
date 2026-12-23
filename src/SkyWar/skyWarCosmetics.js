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
  { id: "gold", name: "Hoàng kim", rarity: "epic", gold: 3500, note: "Vàng ròng, vệt sáng lướt qua thân. Đạn vàng óng." },
  { id: "dragon", name: "Rồng lửa", rarity: "epic", gold: 4000, special: true, note: "Vảy rồng, sừng ở mũi, tàn lửa bay theo. Đạn cầu lửa." },
  { id: "ghost", name: "Bóng ma", rarity: "epic", gold: 4000, special: true, note: "Thân trong mờ chập chờn, mắt hồng, khói ma. Đạn hồn ma." },
  { id: "crystal", name: "Pha lê", rarity: "epic", gold: 4000, special: true, note: "Mặt cắt kim cương, lấp lánh từng điểm. Đạn mảnh pha lê." },
];
export const TRAILS = [
  { id: "smoke", name: "Khói trắng", rarity: "common", gold: 400, note: "Khói trắng phồng dần sau đuôi." },
  { id: "fire", name: "Vệt lửa", rarity: "rare", gold: 1000, note: "Lửa vàng chuyển cam rồi đỏ." },
  { id: "volt", name: "Tia điện", rarity: "rare", gold: 1000, note: "Tia điện xanh giật zíc zắc." },
  { id: "rainbow", name: "Cầu vồng", rarity: "epic", gold: 2500, note: "Dải bảy màu đổi liên tục." },
  { id: "stars", name: "Bụi sao", rarity: "epic", gold: 2500, note: "Sao lấp lánh rơi sau đuôi." },
];

const BY_ID = Object.fromEntries([...SKINS.map(x => [x.id, { ...x, type: "skin" }]), ...TRAILS.map(x => [x.id, { ...x, type: "trail" }])]);
export const COS_IDS = Object.keys(BY_ID);
/** Một món: { id, name, rarity, gold, note, type: "skin" | "trail", special? } hoặc null */
export const cosOf = id => (typeof id === "string" && BY_ID[id]) || null;
export const cosPrice = id => cosOf(id)?.gold ?? null;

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
