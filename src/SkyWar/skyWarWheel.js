/* ─────────────────────────────────────────────
   Sky War: Vòng nâng cấp (thuần, dùng chung trình duyệt + máy chủ + test).

   Chọn máy bay hoặc trợ thủ đã thuê, chọn cấp đích bất kỳ (tới tận cấp 10), tự nhập số vàng / mảnh / lõi đổ vào rồi quay.
   Kim dừng trong vùng sáng thì lên thẳng cấp đích, ngoài vùng thì xịt: chỉ mất phần đã đổ, KHÔNG tụt cấp.

   Tỉ lệ tính từ số đồ đổ vào, không có mốc cố định:
     g, m = phần vàng / mảnh đã đổ so với tổng giá nâng thường của các cấp đó (đã giảm 10%, EDGE)
     tỉ lệ = (1 − LOOSE) × phần ít hơn + LOOSE × phần nhiều hơn, tối đa 100%
   Đủ 100% thì khoá: mỗi thứ chỉ nhận đúng số cần (wheelTop), dùng Chip thì số cần ít đi, không bao giờ trừ phần thừa.
   Tức là vàng và mảnh phải đi cùng nhau; thiếu hẳn một thứ vẫn quay được nhưng tỉ lệ còn rất thấp.
   Lõi: đủ số cần (coresFor) thì giữ nguyên tỉ lệ, thiếu thì nhân với phần đã có (không có lõi nào: × NO_CORE).
   LOOSE nhỏ hơn phần giá trị của thứ rẻ hơn trong mọi món nên không có cách đổ lệch nào lời hơn đổ cân (test giữ).
   Lõi, Chip may mắn, Thẻ bảo hiểm chỉ rơi khi đánh quái (LOOT trong skyWarExpedition.js).

   Máy chủ gieo số roll 0..1 (spinWheel trong server/src/progress.js); góc kim dừng = roll × 360° tính từ đỉnh vòng theo
   chiều kim đồng hồ. Vùng sáng rộng đúng tỉ lệ × 360°, bắt đầu ở góc at do người chơi tự xoay (0..359): kim nằm trong vùng là
   trúng, không dàn cảnh. Kim dừng đều khắp vòng nên xoay vùng tới đâu tỉ lệ cũng như nhau.
   Tài khoản: cores (lõi), chips (chip may mắn), safes (thẻ bảo hiểm).
───────────────────────────────────────────── */
import { HELPER_MAX_LV, helperOf, helperCost } from "./skyWarHelpers.js";
import { PLANE_MAX_LV, planeUpCost } from "./skyWarHangar.js";

/** Tỉ lệ gợi ý (%) theo số cấp nhảy +1 … +9: mức điền sẵn khi chọn cấp đích */
export const WHEEL_ODDS = [60, 35, 24, 17, 12, 9, 7, 5, 4];
/** Lõi cần ở tỉ lệ gợi ý; tỉ lệ cao / thấp hơn thì theo căn bậc hai */
export const WHEEL_CORES = [1, 2, 2, 3, 3, 4, 4, 5, 5];
export const WHEEL_EDGE = 0.9;
export const LOOSE = 0.05;
export const NO_CORE = 0.1;
/** Chip may mắn: nhân tỉ lệ (vẫn tối đa 100%, nên đổ ít hơn đã đủ); Thẻ bảo hiểm: xịt thì hoàn phần này của vàng + mảnh (lõi không hoàn) */
export const CHIP_MUL = 1.25;
export const SAFE_BACK = 0.5;
export const BOOSTS = ["chips", "safes"];

const up = (v, step = 1) => Math.ceil(Math.round(v * 1e6) / 1e6 / step) * step;
const count = v => Number.isInteger(v) && v >= 0;

/** Khung của một lượt quay: tổng giá nâng thường và số tối đa đổ vào được; null nếu không hợp lệ */
function frame(type, id, lv, to, boost) {
  const plane = type === "plane";
  if (plane ? ![0, 1, 2].includes(id) : type !== "helper" || !helperOf(id)) return null;
  if (!Number.isInteger(lv) || !Number.isInteger(to) || lv < 1 || to <= lv || to > (plane ? PLANE_MAX_LV : HELPER_MAX_LV)) return null;
  let gold = 0, mat = 0;
  for (let i = lv; i < to; i++) {
    const c = plane ? planeUpCost(i) : helperCost(id, i);
    gold += c.gold;
    mat += plane ? c.scrap : c.shards;
  }
  const k = WHEEL_EDGE / (boost === "chips" ? CHIP_MUL : 1), steps = to - lv;
  return { steps, base: WHEEL_ODDS[steps - 1], matKey: plane ? "scrap" : "shards", full: { gold, mat }, top: { gold: up(gold * k), mat: up(mat * k) } };
}
const coresFor = (f, odds) => Math.max(1, Math.round(WHEEL_CORES[f.steps - 1] * Math.sqrt(odds / f.base)));

/** Đổ put = { gold, mat, cores } để lên từ cấp lv tới cấp to
 *  → { steps, base, matKey, full, top, pay (thật sự trừ: phần đổ quá mức có ích thì không lấy), wantCores, g, m, odds (%) } | null */
export function wheelBet(type, id, lv, to, put, boost = null) {
  const f = frame(type, id, lv, to, boost);
  if (!f || !put || !count(put.gold) || !count(put.mat) || !count(put.cores)) return null;
  const pay = { gold: Math.min(put.gold, f.top.gold), mat: Math.min(put.mat, f.top.mat) };
  const g = pay.gold / (f.full.gold * WHEEL_EDGE), m = pay.mat / (f.full.mat * WHEEL_EDGE);
  let odds = Math.min(100, 100 * ((1 - LOOSE) * Math.min(g, m) + LOOSE * Math.max(g, m)));
  const wantCores = odds > 0 ? coresFor(f, odds) : 0;
  pay.cores = Math.min(put.cores, wantCores);
  if (wantCores) odds *= Math.max(NO_CORE, pay.cores / wantCores);
  if (boost === "chips") odds *= CHIP_MUL;
  // đổ đủ mọi thứ là chắc chắn đúng 100, không để số lẻ làm hụt
  odds = pay.gold === f.top.gold && pay.mat === f.top.mat && pay.cores === wantCores ? 100 : Math.min(100, odds);
  return { ...f, pay, wantCores, g, m, odds };
}

/** Số đồ điền sẵn: mul = 1 là mức gợi ý, 0.5 / 2 là nửa / gấp đôi, Infinity là đổ tới 100%.
 *  user: không quá số đang có, và thứ nhiều hơn hạ theo thứ ít hơn cho khỏi phí (hết hẳn một thứ thì giữ nguyên thứ kia) */
export function wheelFill(type, id, lv, to, user = null, mul = 1, boost = null) {
  const f = frame(type, id, lv, to, boost);
  if (!f) return null;
  const aim = Math.min(100 / (boost === "chips" ? CHIP_MUL : 1), f.base * mul);
  const cap = (v, key) => (user ? Math.min(v, user[key] ?? 0) : v);
  const least = user ? Math.min((user.gold ?? 0) / f.full.gold, (user[f.matKey] ?? 0) / f.full.mat) : 1;
  const k = Math.min((aim / 100) * WHEEL_EDGE, least || 1);
  return {
    gold: cap(Math.min(f.top.gold, up(f.full.gold * k, 10)), "gold"),
    mat: cap(Math.min(f.top.mat, up(f.full.mat * k)), f.matKey),
    cores: cap(coresFor(f, Math.min(100, aim * 1.2)), "cores"), // dư chút cho phần làm tròn; thừa thì không bị trừ
  };
}

/** Số vàng / mảnh cần cho đúng 100%: đổ tới đây là khoá */
export const wheelTop = (type, id, lv, to, boost = null) => frame(type, id, lv, to, boost)?.top ?? null;

/** Trúng khi góc kim (roll × 360) nằm trong vùng [at, at + tỉ lệ × 3,6) */
export const wheelWin = (roll, odds, at = 0) => (roll * 360 - at + 360) % 360 < odds * 3.6;
/** Hoàn lại khi xịt có Thẻ bảo hiểm */
export const wheelBack = pay => ({ gold: Math.floor(pay.gold * SAFE_BACK), mat: Math.floor(pay.mat * SAFE_BACK) });

/** Chữ tỉ lệ: càng nhỏ càng nhiều số lẻ, vd. "43,75", "0,012" */
export const oddsText = n => (n > 0 && n < 0.0001 ? "<0,0001" : String(n >= 1 ? Math.round(n * 100) / 100 : Number(n.toPrecision(2))).replace(".", ","));
const matName = key => (key === "scrap" ? "mảnh sắt" : "mảnh trợ thủ");

/** Lý do không quay được (chuỗi rỗng = quay được) */
export function wheelBlock(u, bet, boost = null) {
  if (!bet) return "Số đồ đổ vào không hợp lệ.";
  if (!bet.pay.gold && !bet.pay.mat) return `Đổ vào ít nhất một ít vàng hoặc ${matName(bet.matKey)} để quay.`;
  if ((u?.gold ?? 0) < bet.pay.gold) return "Không đủ vàng.";
  if ((u?.[bet.matKey] ?? 0) < bet.pay.mat) return `Không đủ ${matName(bet.matKey)}.`;
  if ((u?.cores ?? 0) < bet.pay.cores) return "Không đủ Lõi năng lượng.";
  if (boost && !(u?.[boost] > 0)) return `Bạn không còn ${boost === "chips" ? "Chip may mắn" : "Thẻ bảo hiểm"}.`;
  return "";
}

/** Gợi ý thứ đang kéo tỉ lệ xuống (chuỗi rỗng = đã cân) */
export function wheelHint(bet) {
  if (bet.g > bet.m * 1.15) return `${bet.pay.mat ? "Ít" : "Chưa có"} ${matName(bet.matKey)} nên tỉ lệ thấp: đổ thêm mảnh sẽ lên nhanh.`;
  if (bet.m > bet.g * 1.15) return `${bet.pay.gold ? "Ít" : "Chưa có"} vàng nên tỉ lệ thấp: đổ thêm vàng sẽ lên nhanh.`;
  if (bet.pay.cores < bet.wantCores) return `Mức này cần ${bet.wantCores} lõi, mới có ${bet.pay.cores} nên tỉ lệ bị giảm. Lõi rơi khi đánh quái.`;
  return "";
}
