/* ─────────────────────────────────────────────
   Sky War: xưởng máy bay (dùng chung cho trình duyệt, máy chủ và test).

   Mỗi kiểu máy bay (nặng / cân bằng / cơ động) có cấp riêng 1 → 10, bốn màu cùng kiểu dùng chung cấp.
   Nâng cấp cần vàng + mảnh sắt (rơi từ quái ở ải viễn chinh). Mỗi cấp cộng vào các chỉ số thế mạnh
   của kiểu đó; cấp máy bay cũng mở ô trợ thủ (Lv3 ô 1, Lv5 ô 2, xem skyWarHelpers.js).
   Có tác dụng ở mọi chế độ.

   Tài khoản lưu:  planes = [cấp nặng, cấp cân bằng, cấp cơ động]   scrap = số mảnh sắt
   Đồ mang vào trận (gear) = { p: [3 cấp máy bay], h: [{ id, lv }] trợ thủ theo thứ tự ô }.
   Máy chủ đọc gear từ tài khoản và gửi kèm người chơi, không tin trình duyệt.

   Cân bằng: lên Lv10 mỗi kiểu mạnh thêm chừng 25% (máu × tốc độ bắn × sát thương),
   vẫn giữ thế mạnh riêng (nặng thêm máu, cơ động thêm tốc độ bắn và bay).
───────────────────────────────────────────── */
import { shipCfg } from "./skyWarTeams.js";
import { applyHelpers, cleanLoadout, loadoutOf, slotCount, SLOT_LEVELS } from "./skyWarHelpers.js";

export const PLANE_MAX_LV = 10;

/** Phần trăm cộng thêm mỗi cấp (từ cấp 2), theo kiểu máy bay */
export const PLANE_GROWTH = [
  { hp: 1.6, bulletDmg: 1 },                                  // hạng nặng: lì đòn, đạn đau
  { hp: 1, bulletDmg: 0.8, fireRate: 0.8, speed: 0.5 },       // cân bằng: đều tay
  { hp: 0.6, fireRate: 1.4, speed: 1 },                       // cơ động: bắn nhanh, bay nhanh
];
export const STAT_NAMES = { hp: "Máu tối đa", bulletDmg: "Sát thương đạn", fireRate: "Tốc độ bắn", speed: "Tốc độ bay" };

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

/** Phần trăm cộng thêm của một kiểu ở cấp lv: { hp: 14.4, bulletDmg: 9 } */
export function planeBonus(kind, lv) {
  const steps = (validLv(lv) ? lv : 1) - 1;
  const out = {};
  for (const [k, v] of Object.entries(PLANE_GROWTH[kind] ?? {})) out[k] = fix(v * steps);
  return out;
}

/** Áp cấp máy bay lên chỉ số trận (đã áp kiểu máy bay) */
export function applyPlaneLevel(cfg, kind, lv) {
  const b = planeBonus(kind, lv);
  if (!Object.keys(b).length || lv <= 1) return cfg;
  const pct = k => 1 + (b[k] ?? 0) / 100;
  const int = v => Math.max(1, Math.round(v));
  return {
    ...cfg,
    hp: int(cfg.hp * pct("hp")),
    speed: int(cfg.speed * pct("speed")),
    fireRate: fix(cfg.fireRate * pct("fireRate")),
    bulletDmg: fix(cfg.bulletDmg * pct("bulletDmg"), 1),
  };
}

/** Đồ mang vào trận của một tài khoản */
export const gearOf = user => ({ p: cleanPlanes(user?.planes), h: loadoutOf(user) });

/** Chuẩn hoá gear nhận qua mạng */
export const cleanGear = g => ({ p: cleanPlanes(g?.p), h: cleanLoadout(g?.h) });

/** Cấp của máy bay đang lái */
export const planeLvOf = (gear, ship) => cleanPlanes(gear?.p)[kindIdx(ship)];

/** Trợ thủ thật sự bay theo: chỉ những ô máy bay đang lái đã mở */
export const activeHelpers = (gear, ship) => cleanLoadout(gear?.h).slice(0, slotCount(planeLvOf(gear, ship)));

/** Chỉ số trận của một máy bay: kiểu máy bay → cấp máy bay → trợ thủ đang bay theo */
export function planeCfg(cfg, ship, gear) {
  const base = shipCfg(cfg, ship);
  if (!gear) return base;
  return applyHelpers(applyPlaneLevel(base, kindIdx(ship), planeLvOf(gear, ship)), activeHelpers(gear, ship));
}

/** Phòng tập thử trợ thủ: máy bay tạm ít nhất cấp mở đủ ô, trợ thủ theo lựa chọn [{ id, lv } | null] */
export function testGear(base, picks) {
  const g = cleanGear(base);
  const min = SLOT_LEVELS[SLOT_LEVELS.length - 1];
  return { p: g.p.map(lv => Math.max(lv, min)), h: picks.filter(x => x?.id).map(x => ({ id: x.id, lv: x.lv })) };
}
