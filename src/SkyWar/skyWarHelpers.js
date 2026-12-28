/* ─────────────────────────────────────────────
   Sky War: trợ thủ (dùng chung cho trình duyệt, máy chủ và test).

   Trợ thủ là máy bay nhỏ (drone) bay kèm hai bên máy bay chính, mỗi chiếc một vai trò và dáng riêng.
   Thuê bằng vàng ở Cửa hàng; nâng cấp 1 → 10 cần vàng + mảnh trợ thủ (rơi hiếm từ quái ở ải viễn chinh).
   Mang theo tối đa 2 chiếc. Số ô theo cấp của máy bay đang lái: ô 1 mở sẵn từ Lv1, Lv5 mở ô 2
   (cấp máy bay ở skyWarHangar.js). Có tác dụng ở mọi chế độ.

   Tài khoản lưu:  helpers = { [id]: cấp }   equip = [id, id]   shards = số mảnh   (máy chủ là nguồn sự thật)
   Đội mang theo (loadout) = [{ id, lv }]: những trợ thủ đã thuê, theo thứ tự ô.

   Cân bằng:
   - Một trợ thủ chiến đấu ở cấp tối đa cộng chừng 9–12% một chỉ số (hồi máu, khiên... cộng theo số).
     Hai trợ thủ cấp tối đa + máy bay cấp tối đa cộng dồn (máu × tốc độ bắn × sát thương) vẫn dưới 60%,
     có test giữ mức này (tests/hangar.test.js).
   - Giá: hiếm gấp đôi thường, sử thi gấp ~4 lần. Nâng hết cấp 10 một trợ thủ thường tốn ~6.700 vàng
     và 45 mảnh, tức khoảng một tuần chơi ải.
───────────────────────────────────────────── */
export const HELPER_MAX_LV = 10;
/** Cấp máy bay đang lái cần để mở từng ô mang theo */
export const SLOT_LEVELS = [1, 5];

/* shards: mảnh cần thêm khi nâng từ cấp lv = lv + shards */
export const RARITIES = {
  common: { name: "Thường", unlock: 300, step: 60, shards: 0 },
  rare: { name: "Hiếm", unlock: 800, step: 120, shards: 1 },
  epic: { name: "Sử thi", unlock: 2000, step: 250, shards: 2 },
};

/* Vai trò quyết định dáng drone: tấn công (mũi nhọn), hỗ trợ (thân tròn), tiện ích (cánh rộng), kinh tế (quả cầu) */
export const ROLES = {
  attack: "Tấn công", support: "Hỗ trợ", utility: "Tiện ích", economy: "Kinh tế",
};

/*
  effects: { key, add?, mul?, per, base, label }
    add: cộng thẳng vào chỉ số (healAmt, shieldHp...)       giá trị = base + per × (cấp − 1)
    mul: nhân chỉ số theo phần trăm (hp, fireRate...)         giá trị là phần trăm
    reward: chỉ ảnh hưởng thưởng (vàng/EXP), không đổi chỉ số trận
  role: vai trò (dáng drone) · color: màu thân drone (bảng màu ở shop/HelperArt.jsx) · icon: biểu tượng chỉ số
*/
export const HELPERS = [
  { id: "medic", name: "Cứu Thương", rarity: "common", role: "support", color: "green", icon: "heal",
    desc: "Mỗi bình hồi máu nhặt được hồi thêm máu.",
    effects: [{ key: "healAmt", add: true, base: 5, per: 2, label: "Hồi máu mỗi bình", unit: "máu" }] },
  { id: "quarter", name: "Hậu Cần", rarity: "common", role: "utility", color: "olive", icon: "ammo",
    desc: "Mang nhiều đạn hơn, mỗi hộp băng đạn cho thêm đạn.",
    effects: [{ key: "ammo", mul: true, base: 10, per: 2, label: "Đạn đầu ván và mỗi hộp", unit: "%" }] },
  { id: "shieldsmith", name: "Thợ Khiên", rarity: "common", role: "support", color: "cyan", icon: "shield",
    desc: "Khiên nhặt được đỡ thêm sát thương đạn.",
    effects: [{ key: "shieldHp", add: true, base: 5, per: 2, label: "Khiên đỡ thêm", unit: "sát thương" }] },
  { id: "scout", name: "Bóng Ma", rarity: "common", role: "utility", color: "violet", icon: "stealth",
    desc: "Tàng hình lâu hơn. Trong ải, quái cũng mất dấu bạn lâu hơn.",
    effects: [{ key: "stealthTime", add: true, base: 0.5, per: 0.2, label: "Tàng hình thêm", unit: "giây" }] },
  { id: "rocketeer", name: "Ong Lửa", rarity: "common", role: "attack", color: "orange", icon: "missile",
    desc: "Tên lửa đuổi gây thêm sát thương.",
    effects: [{ key: "missileDmg", add: true, base: 3, per: 1, label: "Sát thương tên lửa", unit: "máu" }] },
  { id: "navigator", name: "Gió Lốc", rarity: "common", role: "utility", color: "sky", icon: "speed",
    desc: "Máy bay bay nhanh hơn một chút.",
    effects: [{ key: "speed", mul: true, base: 2, per: 0.5, label: "Tốc độ bay", unit: "%" }] },
  { id: "gunner", name: "Xạ Thủ", rarity: "rare", role: "attack", color: "red", icon: "rapid",
    desc: "Bắn nhanh hơn.",
    effects: [{ key: "fireRate", mul: true, base: 3, per: 0.7, label: "Tốc độ bắn", unit: "%" }] },
  { id: "armorer", name: "Giáp Thép", rarity: "rare", role: "support", color: "steel", icon: "hp",
    desc: "Thân máy bay chịu đòn tốt hơn.",
    effects: [{ key: "hp", mul: true, base: 4, per: 0.9, label: "Máu tối đa", unit: "%" }] },
  { id: "ballistic", name: "Đạn Xuyên", rarity: "rare", role: "attack", color: "amber", icon: "dmg",
    desc: "Mỗi viên đạn gây thêm sát thương.",
    effects: [{ key: "bulletDmg", mul: true, base: 3, per: 0.7, label: "Sát thương đạn", unit: "%" }] },
  { id: "treasure", name: "Tầm Bảo", rarity: "rare", role: "economy", color: "gold", icon: "gold",
    desc: "Nhận thêm vàng khi vượt ải viễn chinh. Không đổi chỉ số trận.",
    effects: [{ key: "gold", reward: true, base: 5, per: 2, label: "Vàng thưởng ải", unit: "%" }] },
  { id: "scholar", name: "Cú Mèo", rarity: "rare", role: "economy", color: "blue", icon: "exp",
    desc: "Nhận thêm kinh nghiệm khi vượt ải viễn chinh. Không đổi chỉ số trận.",
    effects: [{ key: "exp", reward: true, base: 5, per: 2, label: "EXP thưởng ải", unit: "%" }] },
  { id: "ace", name: "Át Chủ", rarity: "epic", role: "attack", color: "crimson", icon: "ace",
    desc: "Drone chiến đấu đầu bảng: vừa bắn nhanh hơn, vừa bắn đau hơn.",
    effects: [
      { key: "fireRate", mul: true, base: 2, per: 0.4, label: "Tốc độ bắn", unit: "%" },
      { key: "bulletDmg", mul: true, base: 2, per: 0.4, label: "Sát thương đạn", unit: "%" },
    ] },
  { id: "guardian", name: "Hộ Vệ", rarity: "epic", role: "support", color: "white", icon: "guard",
    desc: "Bay sát che chắn: thêm máu tối đa và hồi máu mạnh hơn.",
    effects: [
      { key: "hp", mul: true, base: 3, per: 0.8, label: "Máu tối đa", unit: "%" },
      { key: "healAmt", add: true, base: 3, per: 1, label: "Hồi máu mỗi bình", unit: "máu" },
    ] },
];
export const HELPER_IDS = HELPERS.map(h => h.id);
const BY_ID = Object.assign(Object.create(null), Object.fromEntries(HELPERS.map(h => [h.id, h]))); // không có "constructor"… thừa kế
export const helperOf = id => BY_ID[id] ?? null;

const round10 = v => Math.round(v / 10) * 10;
const fix = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** Giá thuê (cấp 0 → 1, chỉ vàng) hoặc nâng từ `lv` lên `lv + 1` (vàng + mảnh): { gold, shards }.
 *  null = đã tối đa / không có trợ thủ này */
export function helperCost(id, lv = 0) {
  const h = BY_ID[id];
  if (!h || !Number.isInteger(lv) || lv >= HELPER_MAX_LV || lv < 0) return null;
  const r = RARITIES[h.rarity];
  return lv === 0 ? { gold: r.unlock, shards: 0 } : { gold: round10(r.step * lv ** 1.5), shards: lv + r.shards };
}

/** Tổng vàng + mảnh để đưa một trợ thủ từ chưa có lên cấp `lv` */
export function helperTotalCost(id, lv = HELPER_MAX_LV) {
  const sum = { gold: 0, shards: 0 };
  for (let i = 0; i < lv; i++) {
    const c = helperCost(id, i);
    if (c) { sum.gold += c.gold; sum.shards += c.shards; }
  }
  return sum;
}

/** Giá trị một hiệu ứng ở cấp lv (1..10) */
export const effectValue = (e, lv) => fix(e.base + e.per * (Math.max(1, Math.min(HELPER_MAX_LV, lv)) - 1));

/** Chữ mô tả hiệu ứng, vd. "+9 máu", "+6,5%" */
export function effectText(e, lv) {
  const v = effectValue(e, lv);
  const n = String(v).replace(".", ",");
  return e.unit === "%" ? `+${n}%` : `+${n} ${e.unit}`;
}

/** Số ô mang theo theo cấp máy bay đang lái */
export const slotCount = (planeLv = 1) => SLOT_LEVELS.filter(l => planeLv >= l).length;

const validLv = v => Number.isInteger(v) && v >= 1 && v <= HELPER_MAX_LV;

/** Chuẩn hoá { id: cấp } từ cơ sở dữ liệu: bỏ id lạ, cấp sai */
export function cleanOwned(raw) {
  const out = {};
  for (const id of HELPER_IDS) if (validLv(raw?.[id])) out[id] = raw[id];
  return out;
}

/** Danh sách mang theo hợp lệ: đã thuê, không trùng, tối đa 2 (ô nào được dùng tuỳ cấp máy bay) */
export function cleanEquip(ids, owned) {
  const have = cleanOwned(owned);
  const out = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id === "string" && have[id] && !out.includes(id)) out.push(id);
  }
  return out.slice(0, SLOT_LEVELS.length);
}

/** Đội mang theo của một tài khoản: [{ id, lv }] theo thứ tự ô (chưa xét số ô của máy bay) */
export function loadoutOf(user) {
  const owned = cleanOwned(user?.helpers);
  return cleanEquip(user?.equip, owned).map(id => ({ id, lv: owned[id] }));
}

/** Chuẩn hoá đội mang theo nhận qua mạng (máy chủ gửi kèm người chơi) */
export function cleanLoadout(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const it of list.slice(0, 8)) {
    if (out.length >= SLOT_LEVELS.length) break;
    if (BY_ID[it?.id] && validLv(it?.lv) && !out.some(o => o.id === it.id)) out.push({ id: it.id, lv: it.lv });
  }
  return out;
}

/** Tổng cộng thêm của cả đội theo từng chỉ số: { healAmt: 9, hp: 7.2 (%), ... } */
export function helperBonus(loadout) {
  const sum = {};
  for (const { id, lv } of cleanLoadout(loadout)) {
    for (const e of BY_ID[id].effects) sum[e.key] = fix((sum[e.key] ?? 0) + effectValue(e, lv));
  }
  return sum;
}

/** Áp trợ thủ lên chỉ số trận (đã áp kiểu máy bay). Đạn vô hạn (ammoStart = 0) giữ nguyên */
export function applyHelpers(cfg, loadout) {
  const b = helperBonus(loadout);
  if (!Object.keys(b).length) return cfg;
  const pct = k => 1 + (b[k] ?? 0) / 100;
  const int = v => Math.max(1, Math.round(v));
  return {
    ...cfg,
    hp: int(cfg.hp * pct("hp")),
    speed: int(cfg.speed * pct("speed")),
    fireRate: fix(cfg.fireRate * pct("fireRate")),
    bulletDmg: fix(cfg.bulletDmg * pct("bulletDmg"), 1),
    ammoStart: cfg.ammoStart && int(cfg.ammoStart * pct("ammo")),
    ammoPick: int(cfg.ammoPick * pct("ammo")),
    healAmt: Math.round(cfg.healAmt + (b.healAmt ?? 0)),
    shieldHp: Math.round(cfg.shieldHp + (b.shieldHp ?? 0)),
    missileDmg: Math.round(cfg.missileDmg + (b.missileDmg ?? 0)),
    stealthTime: fix(cfg.stealthTime + (b.stealthTime ?? 0), 1),
  };
}

/** Phần trăm cộng thêm vào thưởng ải: { gold, exp } */
export function rewardBonus(loadout) {
  const b = helperBonus(loadout);
  return { gold: b.gold ?? 0, exp: b.exp ?? 0 };
}

/** Nhãn tổng cộng thêm của đội trợ thủ, gom theo chỉ số: [tên, đơn vị] */
export const BONUS_LABEL = {
  hp: ["Máu tối đa", "%"], fireRate: ["Tốc độ bắn", "%"], bulletDmg: ["Sát thương đạn", "%"], speed: ["Tốc độ bay", "%"],
  ammo: ["Đạn", "%"], healAmt: ["Hồi máu mỗi bình", " máu"], shieldHp: ["Khiên đỡ thêm", ""], missileDmg: ["Sát thương tên lửa", ""],
  stealthTime: ["Tàng hình", " giây"], gold: ["Vàng thưởng ải", "%"], exp: ["EXP thưởng ải", "%"],
};
