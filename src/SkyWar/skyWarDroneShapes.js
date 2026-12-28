/* ─────────────────────────────────────────────
   Sky War: dáng và màu trợ thủ (drone), dữ liệu thuần để test chạy được không cần trình duyệt.

   Mỗi vai trò một dáng (mũi hướng lên, đối xứng trái phải), mỗi dáng 3 đời theo cấp:
     attack  mũi nhọn + hai nòng súng      support  thân tròn có ống kính
     utility cánh rộng, thân mảnh          economy  quả cầu có vành
   Mỗi trợ thủ một bảng màu riêng (helper.color).
───────────────────────────────────────────── */
import { helperOf } from "./skyWarHelpers.js";

const INK = "#1d2133";
/* Mỗi dáng có 3 đời theo cấp trợ thủ (droneTier): đời 1 13×13, đời 2 và 3 15×15 điểm ảnh.
   Đời 2 thêm cánh phụ / giáp; đời 3 là dáng hoàn chỉnh, có lõi sáng nhịp (ký tự g). Vẽ nửa trái + trục giữa rồi lật. */
const HALF = {
  attack: [
    [
      "......o", ".....ol", ".....ol", "....obl", "....oba",
      ".o..obb", "oko.obb", "obooobb", "obbbbbd", ".oddbbd",
      "..oo.od", ".....oe", "......o",
    ],
    [
      ".......o", "......ol", "......ol", ".....obl", "..o..oba",
      ".oko.oba", ".okoobbb", ".obobbbb", "oblbbbbd", "olbbbbdb",
      "obbbdobd", "obdo.odd", ".oo..odo", ".....oeo", "......o.",
    ],
    [
      ".......o", "..o...ol", ".oao..ol", ".obo.obl", ".oblooba",
      "oobblobg", "oabbbobg", "okbblbbg", "obblbbbd", "olbbbbdb",
      "obdbddbd", "odo.oddb", ".o..odod", "....oeoe", ".....o.o",
    ],
  ],
  support: [
    [
      "....ooo", "..oobbb", ".obblll", ".obdddd", "obbdaaw",
      "obbdaaa", "obbbddd", ".obbbbb", ".odbbbb", "..oddbd",
      "oko.ood", "oeo..oo", ".o.....",
    ],
    [
      ".......o", ".....ooa", "...oobbb", "oo.obbll", "oboblldd",
      "olobbdaa", "olobbdaw", "olobbdaa", "oboobbdd", "odobbbbb",
      ".o.odbbb", "...obddb", "..okoodd", "..oeo.oo", "...o....",
    ],
    [
      "...o...o", "..oao.oa", "..oboobb", ".ooobbll", "oblobldd",
      "olbobdgg", "ollobdgw", "olbobdgg", "oblobldd", "odbobbbb",
      ".odoobbb", "..obobdd", "..okoodd", "..oeo.oe", "...o...o",
    ],
  ],
  utility: [
    [
      "......o", ".....ol", ".....ol", "o....ol", "lo..obl",
      "blooobb", "bbbbbbb", "dbbbbab", ".ddddbd", "..oo.ob",
      ".....od", ".....oe", "......o",
    ],
    [
      ".......o", "......ol", "......ol", "o.....ol", "lo...obl",
      "bloooobl", "bbllbbba", "dbbbbbba", ".ddddbbd", "..ooobbd",
      ".oblbbbd", "..oddobd", "...oo.od", "......oe", ".......o",
    ],
    [
      "o......o", "ao....ol", "lo....ol", "blo..obl", "bblooobg",
      "obblllbg", "obbblbbg", ".obbbbba", "oodbdbbd", "aooddobd",
      "lbooobbd", "obblbbbd", ".oddoodb", "..oo.oeo", "......o.",
    ],
  ],
  economy: [
    [
      "....ooo", "...obll", "..oblll", "..obbla", "oooobba",
      "laakbbb", "oooobbb", "..obbbd", "..odbbd", "...oddd",
      "....ooo", ".....oe", "......o",
    ],
    [
      ".......o", ".....oow", "....obll", "...oblll", "..obblla",
      ".oobbbba", "ooooobbb", "laaakbbb", "oooookbb", ".odbbbbd",
      "..obbbbd", "..oddbbd", "..oeoddd", "...o.ood", "......oo",
    ],
    [
      "...o...o", "..oao.oa", "..oboobl", "...oblll", ".oobbllg",
      "oaoobbgg", "llaaakbg", "ollaaaak", "ooolllkb", "obooookb",
      "odobbbbd", ".ooddbbd", "..oeodbd", "...o.odd", "......oe",
    ],
  ],
};
const mirror = rows => rows.map(r => r + [...r.slice(0, -1)].reverse().join(""));
export const DRONE_ROWS = Object.fromEntries(Object.entries(HALF).map(([k, tiers]) => [k, tiers.map(mirror)]));

/** Cấp trợ thủ → đời hình (1: Lv1–4, 2: Lv5–9, 3: Lv10) */
export const DRONE_TIER_LV = [1, 5, 10];
export const droneTier = lv => DRONE_TIER_LV.filter(l => (lv ?? 1) >= l).length || 1;

const forms = {};
/** Trợ thủ kèm đời hình. Luôn trả về cùng một đối tượng cho cùng (id, đời) vì stepDrones so sánh theo đối tượng */
export function droneOf(id, lv) {
  const h = helperOf(id);
  if (!h) return null;
  const tier = droneTier(lv);
  return (forms[`${id}-${tier}`] ??= { ...h, tier });
}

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
export function droneColors(helper, blink = false) {
  const [b, l, d, a] = PALETTES[helper?.color] ?? PALETTES.steel;
  return { o: INK, b, l, d, a, g: blink ? (a === "#ffffff" ? l : "#ffffff") : a, w: "#ffffff", k: "#4e5468", e: "#ffbd20" };
}
export const droneRows = helper => (DRONE_ROWS[helper?.role] ?? DRONE_ROWS.attack)[(helper?.tier ?? 1) - 1];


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
export const DRONE_EDGE = 38;   // tâm drone cách mép khung ít nhất chừng này (màn trận có thể bị cắt tới 24px mỗi bên)
export const DRONE_STACK = 38;  // sát mép: hai drone cùng một phía, chiếc ngoài cách chiếc trong chừng này
export const DRONE_HYST = 26;   // phải rời mép thêm chừng này drone mới về chỗ cũ (khỏi đảo bên liên tục)

/** Máy bay đang sát mép nào: −1 trái, 1 phải, 0 không. px = x máy bay, w = bề rộng màn, was = kết quả khung trước */
export function droneEdge(px, w, was = 0) {
  const need = DRONE_SIDE + DRONE_TRAIL + DRONE_EDGE;
  if (px < need + (was === -1 ? DRONE_HYST : 0)) return -1;
  if (px > w - need - (was === 1 ? DRONE_HYST : 0)) return 1;
  return 0;
}

/* ── Mép trên / dưới ──
   Màn trận có thể bị cắt tới 30px mỗi đầu (MATCH_SAFE), nên tâm drone phải cách mép dọc ít nhất DRONE_VEDGE.
   Nhãn tên + thanh máu: bình thường ở trên máy bay (khung máu từ −38 trở lên), sát mép trên (y < LABEL_FLIP)
   thì xuống dưới (từ +40 trở xuống); drone cao 26 nên tâm không được lên quá −25 / xuống quá +27 phía có nhãn. */
export const DRONE_VEDGE = 46;
export const LABEL_FLIP = 78;   // như drawPlaneLabel trong skyWarEngine.js
const LABEL_UP = -25, LABEL_DOWN = 27;

/** Khoảng dọc cho phép [lo, hi] (so với tâm máy bay) khi máy bay ở độ cao py trên màn cao h.
    Giữa màn = DRONE_BAND; sát mép dưới thì drone nhích lên ngang thân, sát mép trên thì xuống (nhãn đã nằm dưới). */
export function droneBand(py, h = 720) {
  if (py == null) return DRONE_BAND;
  const below = py < LABEL_FLIP;
  const hardLo = Math.max(DRONE_VEDGE - py, below ? -Infinity : LABEL_UP);
  const hardHi = Math.min(h - DRONE_VEDGE - py, below ? LABEL_DOWN : Infinity);
  const lo = Math.max(hardLo, Math.min(DRONE_BAND[0], hardHi));
  const hi = Math.max(lo, Math.min(hardHi, Math.max(DRONE_BAND[1], hardLo)));
  return [lo, hi];
}

/** Khoảng lệch đích của drone thứ i (trong n chiếc) so với tâm máy bay hướng a (radian), lúc t (giây): { x, y, side }.
    edge: kết quả droneEdge. Sát mép thì drone phía đó vòng vào trong, đứng sát máy bay; chiếc vốn ở trong dạt ra ngoài
    nhường chỗ, nên hai chiếc không bay cắt qua nhau. band: khoảng dọc (droneBand), thiếu = giữa màn. */
export function droneOffset(i, a, t, edge = 0, n = 2, band = DRONE_BAND) {
  const home = i === 0 ? -1 : 1, side = edge ? -edge : home;
  const bob = Math.sin(t * 3.2 + i * 2.1) * 3;
  const x = side * (DRONE_SIDE + (edge && n > 1 && side === home ? DRONE_STACK : 0)) - Math.cos(a) * DRONE_TRAIL;
  const y = DRONE_DROP - Math.sin(a) * DRONE_TRAIL * 0.6 + bob;
  return { ...keepOffset({ x, y }, side, band), side };
}

/** Giữ khoảng lệch trong vùng an toàn: đúng phía, trong khoảng dọc, không sát thân máy bay */
export function keepOffset(o, side, band = DRONE_BAND) {
  let { x, y } = o;
  y = Math.max(band[0], Math.min(band[1], y));
  if (x * side < 0) x = 0;
  const need = DRONE_GAP * DRONE_GAP - y * y;
  if (need > 0 && x * x < need) x = side * Math.sqrt(need);
  return { x, y };
}

/* Đổi bên (sát mép trái / phải): drone vòng qua trên hoặc dưới máy bay, cách tâm VIA_R; phía có nhãn thì vòng rộng
   VIA_LABEL cho khỏi đè nhãn. Chọn phía còn đủ chỗ trên màn (trước đây sát mép trên drone vòng ra ngoài màn). */
const VIA_R = DRONE_GAP + 8, VIA_LABEL = 78;
const LABEL_HALF = 50; // nửa bề ngang nhãn (khung máu ±36) + nửa drone
export const DRONE_YSTEP = 480; // lúc đổi bên, drone lượn lên / xuống tối đa chừng này px/giây (không nhảy cóc)

/** Cập nhật vị trí drone. owners = [{ key, p: {x,y,a}, helpers: [helper] }]; book giữ trạng thái giữa các khung.
    w, h: cỡ màn. Drone bám theo khoảng lệch so với máy bay, đổi mượt; luôn nằm trong màn (trừ phần có thể bị cắt). */
export function stepDrones(book, owners, dt, t, w = 1280, h = 720) {
  const live = new Set();
  const k = 1 - Math.exp(-6 * dt);
  for (const { key, p, helpers } of owners) {
    live.add(key);
    const list = book[key] ?? (book[key] = []);
    list.length = Math.min(list.length, helpers.length);
    list.edge = droneEdge(p.x, w, list.edge);
    const band = droneBand(p.y, h);
    const yLo = DRONE_VEDGE - p.y, yHi = h - DRONE_VEDGE - p.y;
    const xLo = DRONE_EDGE - p.x, xHi = w - DRONE_EDGE - p.x;
    const labelDown = p.y < LABEL_FLIP;
    const rDown = labelDown ? VIA_LABEL : VIA_R, rUp = labelDown ? VIA_R : VIA_LABEL;
    const via = yHi >= rDown ? 1 : -yLo >= rUp ? -1 : (yHi >= -yLo ? 1 : -1);
    const viaR = via === 1 ? rDown : rUp;
    const ky = 1 - Math.exp(-14 * dt), ystep = DRONE_YSTEP * dt;
    helpers.forEach((hp, i) => {
      const goal = droneOffset(i, p.a, t, list.edge, helpers.length, band);
      let d = list[i];
      if (!d || d.h !== hp) d = list[i] = { h: hp, ox: goal.x, oy: goal.y, a: p.a };
      const sx = Math.sign(d.ox) || goal.side; // phía đang đứng
      let x = d.ox + (goal.x - d.ox) * k, y = d.oy;
      if (sx !== goal.side) {
        // đang đổi bên: lượn dần ra trên / dưới thân (phía còn chỗ), phần đi ngang chờ tới khi đã vòng qua thân
        const yt = via * Math.max(via * y, Math.sqrt(Math.max(0, viaR * viaR - x * x)));
        y += Math.max(-ystep, Math.min(ystep, (yt - y) * ky));
        if (x * x + y * y < DRONE_GAP * DRONE_GAP) x = sx * Math.sqrt(Math.max(0, DRONE_GAP * DRONE_GAP - y * y));
      } else {
        y += (goal.y - y) * k;
        // vừa vòng qua phía có nhãn: chưa ra khỏi bề ngang nhãn thì chưa hạ xuống (khỏi cắt ngang tên / thanh máu)
        if (Math.abs(x) < LABEL_HALF) {
          const [near, far] = labelDown ? [LABEL_DOWN, VIA_LABEL] : [LABEL_UP, -VIA_LABEL];
          if (y > Math.min(near, far) && y < Math.max(near, far)) y = Math.abs(y - near) < Math.abs(y - far) ? near : far;
        }
        // không sát thân: dạt ngang ra
        if (x * x + y * y < DRONE_GAP * DRONE_GAP) x = goal.side * Math.sqrt(Math.max(0, DRONE_GAP * DRONE_GAP - y * y));
      }
      d.ox = Math.max(xLo, Math.min(xHi, x));
      d.oy = Math.max(yLo, Math.min(yHi, y));
      d.x = p.x + d.ox;
      d.y = p.y + d.oy;
      let da = p.a - d.a;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      d.a += da * Math.min(1, 9 * dt);
    });
  }
  for (const key of Object.keys(book)) if (!live.has(key)) delete book[key];
}
