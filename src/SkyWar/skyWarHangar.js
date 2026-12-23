/* ─────────────────────────────────────────────
   Sky War: xưởng máy bay (dùng chung cho trình duyệt, máy chủ và test).

   Mỗi kiểu máy bay (nặng / cân bằng / cơ động) có cấp riêng 1 → 10, bốn màu cùng kiểu dùng chung cấp.
   Nâng cấp cần vàng + mảnh sắt (rơi từ quái ở ải viễn chinh). Mỗi lần lên cấp được POINTS_PER_LV điểm,
   người chơi tự cộng vào chỉ số mình thích (máu, sát thương, tốc bắn, tốc bay, đạn). Mỗi chỉ số chỉ được
   cộng tối đa STAT_CAPS[kiểu] lần: hạng nặng cộng máu được nhiều lần, cơ động thì tốc bắn / tốc bay.
   Tổng số lần cộng được nhiều hơn số điểm có, nên phải chọn. Đổi cách cộng thì miễn phí (đặt lại).
   Cấp máy bay cũng mở ô trợ thủ (ô 1 có sẵn từ Lv1, Lv5 mở ô 2, xem skyWarHelpers.js). Có tác dụng ở mọi chế độ.

   Tài khoản lưu:  planes = [cấp nặng, cấp cân bằng, cấp cơ động]   scrap = số mảnh sắt
                   alloc  = [[số lần cộng từng chỉ số theo PLANE_STATS] × 3 kiểu]
   Đồ mang vào trận (gear) = { p: [3 cấp], a: [3 mảng điểm], h: [{ id, lv }] trợ thủ theo thứ tự ô }.
   Máy chủ đọc gear từ tài khoản và gửi kèm người chơi, không tin trình duyệt.

   Cân bằng: dồn hết điểm vào máu × tốc bắn × sát thương thì mạnh thêm tối đa chừng 25% (STAT_CAPS chặn lại);
   điểm còn lại phải đổ vào tốc bay / đạn.
───────────────────────────────────────────── */
import { shipCfg } from "./skyWarTeams.js";
import { cosOfUser, cleanCos } from "./skyWarCosmetics.js";
import { applyHelpers, cleanLoadout, loadoutOf, slotCount, SLOT_LEVELS } from "./skyWarHelpers.js";

export const PLANE_MAX_LV = 10;
/** Điểm được mỗi lần lên cấp */
export const POINTS_PER_LV = 3;

/** Các chỉ số cộng được, theo thứ tự lưu trong alloc. per = phần trăm mỗi lần cộng */
export const PLANE_STATS = [
  { key: "hp", name: "Máu", long: "Máu tối đa", per: 1 },
  { key: "bulletDmg", name: "Sát thương", long: "Sát thương đạn", per: 1 },
  { key: "fireRate", name: "Tốc bắn", long: "Số phát mỗi giây", per: 1 },
  { key: "speed", name: "Tốc bay", long: "Tốc độ bay", per: 0.8 },
  { key: "ammo", name: "Đạn", long: "Đạn đầu ván và mỗi hộp đạn", per: 4 },
];
/** Số lần cộng tối đa từng chỉ số, theo kiểu máy bay (cùng thứ tự PLANE_STATS) */
export const STAT_CAPS = [
  [10, 9, 4, 4, 6],   // hạng nặng: lì đòn, đạn đau
  [7, 7, 7, 7, 6],    // cân bằng: đều tay
  [4, 5, 11, 12, 6],  // cơ động: bắn nhanh, bay nhanh
];

const round10 = v => Math.round(v / 10) * 10;
const fix = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
const validLv = v => Number.isInteger(v) && v >= 1 && v <= PLANE_MAX_LV;

/** Kiểu của một máy bay (0 nặng, 1 cân bằng, 2 cơ động) */
export const kindIdx = ship => Math.max(0, Math.min(2, Math.floor((Number(ship) || 0) / 4)));

/** Giá nâng một kiểu máy bay từ `lv` lên `lv + 1`: { gold, scrap }. null = đã tối đa */
export function planeUpCost(lv) {
  if (!Number.isInteger(lv) || lv < 1 || lv >= PLANE_MAX_LV) return null;
  return { gold: round10(80 * lv ** 1.5), scrap: Math.round(10 * lv ** 1.4) };
}

/** Tổng vàng + mảnh sắt để đưa một kiểu từ Lv1 lên `lv` */
export function planeTotalCost(lv = PLANE_MAX_LV) {
  const sum = { gold: 0, scrap: 0 };
  for (let i = 1; i < lv; i++) {
    const c = planeUpCost(i);
    sum.gold += c.gold;
    sum.scrap += c.scrap;
  }
  return sum;
}

/** Chuẩn hoá cấp 3 kiểu máy bay từ cơ sở dữ liệu / mạng: thiếu hoặc sai thì là 1 */
export const cleanPlanes = raw => [0, 1, 2].map(k => (validLv(raw?.[k]) ? raw[k] : 1));

/** Tổng điểm của một kiểu ở cấp lv */
export const pointsOf = lv => ((validLv(lv) ? lv : 1) - 1) * POINTS_PER_LV;

/** Mảng điểm của một kiểu có hợp lệ không: đúng độ dài, số nguyên 0..giới hạn, tổng không quá số điểm */
export function allocOk(kind, lv, arr) {
  const caps = STAT_CAPS[kind];
  if (!caps || !Array.isArray(arr) || arr.length !== caps.length) return false;
  if (!arr.every((v, i) => Number.isInteger(v) && v >= 0 && v <= caps[i])) return false;
  return arr.reduce((a, v) => a + v, 0) <= pointsOf(lv);
}

const zeros = () => PLANE_STATS.map(() => 0);
/** Chuẩn hoá điểm 3 kiểu: kiểu nào sai (hoặc vượt số điểm của cấp hiện tại) thì về 0 hết */
export function cleanAlloc(raw, planes) {
  const lv = cleanPlanes(planes);
  return [0, 1, 2].map(k => (allocOk(k, lv[k], raw?.[k]) ? raw[k].slice() : zeros()));
}

/** Điểm chưa dùng của một kiểu */
export const freePoints = (kind, lv, arr) => pointsOf(lv) - (arr ?? []).reduce((a, v) => a + v, 0);

/** Phần trăm cộng thêm theo mảng điểm: { hp: 6, fireRate: 4 } */
export function allocBonus(arr) {
  const out = {};
  PLANE_STATS.forEach((st, i) => { if (arr?.[i] > 0) out[st.key] = fix(st.per * arr[i]); });
  return out;
}

/** Áp điểm của máy bay lên chỉ số trận (đã áp kiểu máy bay) */
export function applyAlloc(cfg, arr) {
  const b = allocBonus(arr);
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
  };
}

/** Đồ mang vào trận của một tài khoản */
export const gearOf = user => ({ p: cleanPlanes(user?.planes), a: cleanAlloc(user?.alloc, user?.planes), h: loadoutOf(user), c: cosOfUser(user) });

/** Chuẩn hoá gear nhận qua mạng */
export const cleanGear = g => ({ p: cleanPlanes(g?.p), a: cleanAlloc(g?.a, g?.p), h: cleanLoadout(g?.h), c: cleanCos(g?.c) });

/** Cấp của máy bay đang lái */
export const planeLvOf = (gear, ship) => cleanPlanes(gear?.p)[kindIdx(ship)];

/** Trợ thủ thật sự bay theo: chỉ những ô máy bay đang lái đã mở */
export const activeHelpers = (gear, ship) => cleanLoadout(gear?.h).slice(0, slotCount(planeLvOf(gear, ship)));

/** Số ô được lắp trợ thủ: theo máy bay cấp cao nhất (chưa có máy bay nào Lv5 thì cấm lắp ô 2) */
export const equipCap = planes => slotCount(Math.max(...cleanPlanes(planes)));

/** Điểm đã cộng của máy bay đang lái */
export const allocOfShip = (gear, ship) => cleanAlloc(gear?.a, gear?.p)[kindIdx(ship)];

/** Chỉ số trận của một máy bay: kiểu máy bay → điểm đã cộng → trợ thủ đang bay theo */
export function planeCfg(cfg, ship, gear) {
  const base = shipCfg(cfg, ship);
  if (!gear) return base;
  return applyHelpers(applyAlloc(base, allocOfShip(gear, ship)), activeHelpers(gear, ship));
}

/** Phòng tập thử trợ thủ: máy bay tạm ít nhất cấp mở đủ ô, trợ thủ theo lựa chọn [{ id, lv } | null] */
export function testGear(base, picks) {
  const g = cleanGear(base);
  const min = SLOT_LEVELS[SLOT_LEVELS.length - 1];
  return { p: g.p.map(lv => Math.max(lv, min)), a: g.a, c: g.c, h: picks.filter(x => x?.id).map(x => ({ id: x.id, lv: x.lv })) };
}
