/* ─────────────────────────────────────────────
   Sky War: cấp và kinh nghiệm (dùng chung cho máy chủ và trình duyệt).
   Mốc lên cấp tăng dần: cấp 1→2 cần 100, cấp 10→11 cần ~4000, tối đa cấp 50.
───────────────────────────────────────────── */
export const MAX_LEVEL = 50;

/** EXP cần để đi từ `level` lên cấp kế tiếp */
export const expToNext = level => Math.round((100 * level ** 1.6) / 10) * 10;

/** Thanh EXP của cấp hiện tại: exp là số dư đã có trong cấp này */
export function levelBar(level = 1, exp = 0) {
  if (level >= MAX_LEVEL) return { need: 0, have: 0, frac: 1, max: true };
  const need = expToNext(level);
  return { need, have: Math.min(exp, need), frac: Math.min(1, exp / need), max: false };
}

/** Cộng EXP, tự lên cấp (có thể lên nhiều cấp một lần) */
export function addExp(level = 1, exp = 0, gain = 0) {
  let lv = level, e = exp + Math.max(0, gain);
  while (lv < MAX_LEVEL && e >= expToNext(lv)) { e -= expToNext(lv); lv++; }
  if (lv >= MAX_LEVEL) e = 0;
  return { level: lv, exp: e, up: lv - level };
}
