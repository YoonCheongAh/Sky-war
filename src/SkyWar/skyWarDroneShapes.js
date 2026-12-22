/* ─────────────────────────────────────────────
   Sky War: dáng và màu trợ thủ (drone), dữ liệu thuần để test chạy được không cần trình duyệt.

   Mỗi vai trò một dáng (13×13 điểm ảnh, mũi hướng lên, đối xứng trái phải):
     attack  mũi nhọn + hai nòng súng      support  thân tròn có ống kính
     utility cánh rộng, thân mảnh          economy  quả cầu có vành
   Mỗi trợ thủ một bảng màu riêng (helper.color).
───────────────────────────────────────────── */
const INK = "#1d2133";
// nửa trái 7 cột (cột thứ 7 là trục giữa), lật ra thành 13 cột
const HALF = {
  attack: [
    "......o", ".....ol", ".....ol", "....obl", "....oba", ".o..obb", "oko.obb",
    "obooobb", "obbbbbd", ".oddbbd", "..oo.od", ".....oe", "......o",
  ],
  support: [
    "....ooo", "..oobbb", ".obblll", ".oblaaa", "obbaawa", "obbaaaa", "obbbaaa",
    ".obbbbb", ".odbbbb", "..oddbd", "oko.ood", "oeo..oo", ".o.....",
  ],
  utility: [
    "......o", ".....ol", ".....ol", "o....ol", "lo..obl", "blooobb", "bbbbbbb",
    "dbbbbab", ".ddddbd", "..oo.ob", ".....od", ".....oe", "......o",
  ],
  economy: [
    "....ooo", "...obll", "..oblll", "..obbla", "oooobba", "laakbbb", "oooobbb",
    "..obbbd", "..odbbd", "...oddd", "....ooo", ".....oe", "......o",
  ],
};
export const DRONE_ROWS = Object.fromEntries(Object.entries(HALF).map(([k, rows]) =>
  [k, rows.map(r => r + [...r.slice(0, 6)].reverse().join(""))]));

const PALETTES = {
  green: ["#4cc36b", "#a8f0b0", "#2a7f45", "#ffffff"],
  olive: ["#b5a24a", "#e8dc8c", "#6f6229", "#ffbd20"],
  cyan: ["#2cc5f6", "#b4ecff", "#1a6fa0", "#ffffff"],
  violet: ["#9b6bdf", "#d4b8ff", "#5a3b8f", "#2cc5f6"],
  orange: ["#fc8a3b", "#ffd2a8", "#b8452f", "#ffe066"],
  sky: ["#7fd0ff", "#e0f4ff", "#3b82c4", "#ffffff"],
  red: ["#e8433f", "#ffb0a8", "#8f2430", "#ffe066"],
  steel: ["#8c93ab", "#d0d5e3", "#4e5468", "#2cc5f6"],
  amber: ["#ffbd20", "#fff0b0", "#b07a0c", "#fc683b"],
  gold: ["#ffd04a", "#fff6cc", "#b07a0c", "#ffffff"],
  blue: ["#4a6ff0", "#b0c4ff", "#2a3c8f", "#ffe066"],
  crimson: ["#c4304f", "#ff9fb4", "#6f1a33", "#ffbd20"],
  white: ["#e8ecf5", "#ffffff", "#8c93ab", "#2cc5f6"],
};
/** Bảng màu theo ký tự của một trợ thủ (dùng cho cả canvas và BitIcon) */
export function droneColors(helper) {
  const [b, l, d, a] = PALETTES[helper?.color] ?? PALETTES.steel;
  return { o: INK, b, l, d, a, w: "#ffffff", k: "#4e5468", e: "#ffbd20" };
}
export const droneRows = helper => DRONE_ROWS[helper?.role] ?? DRONE_ROWS.attack;

