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


/* ── Đội hình bay kèm (thuần, test được) ──
   Drone đứng hai bên máy bay THEO MÀN HÌNH (ô 1 bên trái, ô 2 bên phải), hơi thấp hơn tâm: không xoay theo
   hướng máy bay, nên khi máy bay bay ngang drone không chui lên vùng tên + thanh máu phía trên (hay phía dưới
   khi nhãn bị đẩy xuống ở sát mép trên). Lùi nhẹ ngược hướng bay cho có cảm giác bám đuôi, nhấp nhô vài điểm ảnh.
   Khoảng cách tới tâm máy bay luôn ≥ DRONE_GAP để không chạm thân (máy bay vẽ trong ô 64×64). */
export const DRONE_SIDE = 58;   // lệch ngang
export const DRONE_DROP = 12;   // thấp hơn tâm máy bay
export const DRONE_TRAIL = 10;  // lùi ngược hướng bay
export const DRONE_GAP = 48;    // khoảng cách tối thiểu tới tâm máy bay
export const DRONE_BAND = [-4, 30]; // khoảng dọc cho phép so với tâm (nhãn ở trên từ −40, ở dưới từ +40)
export const DRONE_EDGE = 14;   // drone không ra khỏi màn hình quá mức này
export const DRONE_STACK = 38;  // sát mép: drone bên đó sang phía trong, xếp ngoài drone kia

/** Drone thứ i đứng phía nào (−1 trái, 1 phải): sát mép màn hình thì chuyển vào trong. px = x máy bay, w = bề rộng màn */
export function droneSide(i, px, w) {
  const side = i === 0 ? -1 : 1;
  if (px == null || !w) return side;
  const x = px + side * (DRONE_SIDE + DRONE_TRAIL);
  return x < DRONE_EDGE || x > w - DRONE_EDGE ? -side : side;
}

/** Khoảng lệch đích của drone thứ i so với tâm máy bay (x = px) hướng a (radian), lúc t (giây): { x, y, side } */
export function droneOffset(i, a, t, px, w) {
  const home = i === 0 ? -1 : 1;
  const side = droneSide(i, px, w);
  const bob = Math.sin(t * 3.2 + i * 2.1) * 3;
  const x = side * (DRONE_SIDE + (side !== home ? DRONE_STACK : 0)) - Math.cos(a) * DRONE_TRAIL;
  const y = DRONE_DROP - Math.sin(a) * DRONE_TRAIL * 0.6 + bob;
  return { ...keepOffset({ x, y }, side), side };
}

/** Giữ khoảng lệch trong vùng an toàn: đúng phía, không lên vùng nhãn, không sát thân máy bay */
export function keepOffset(o, side) {
  let { x, y } = o;
  y = Math.max(DRONE_BAND[0], Math.min(DRONE_BAND[1], y));
  if (x * side < 0) x = 0;
  const need = DRONE_GAP * DRONE_GAP - y * y;
  if (need > 0 && x * x < need) x = side * Math.sqrt(need);
  return { x, y };
}
