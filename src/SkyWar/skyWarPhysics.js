/* ─────────────────────────────────────────────
   Sky War — luật vật lý dùng chung cho trình duyệt và máy chủ:
   va chạm núi, hitbox máy bay, đường đạn, lịch rơi vật phẩm.
   Không vẽ, không DOM: máy chủ Node import thẳng file này.
   Import luôn ghi đuôi .js để Node chạy được.
───────────────────────────────────────────── */
import { getMap } from "./skyWarMaps.js";

export const W = 1280;
export const H = 720;

export const MAX_HP = 100;
export const PLANE_R = 20;          // chỉ để giữ máy bay trong khung; va chạm dùng hitbox bên dưới
export const SHIELD_R = 42;         // bán kính bong bóng khiên, đúng bằng vòng vẽ
export const ACCEL = 1000;          // px/s²
export const MAX_SPEED = 290;       // px/s
export const DRAG = 2.4;            // giảm tốc khi nhả phím
export const AIM_SPEED = 11;        // rad/s — mũi máy bay quay dần về phía con trỏ chuột
export const BULLET_LIFE = 1.3;     // s
export const BUMP_COOLDOWN = 0.7;   // s — tiếng và bụi khi cọ vào núi không lặp liên tục
export const RAPID_MULT = 0.4;      // item bắn nhanh: thời gian nạp còn 40% (nhanh gấp 2,5 lần)
export const TRIPLE_SPREAD = 0.16;  // rad

const INK = "#2a2f42";

/* ─────────────────────────────────────────────
   ĐỊA HÌNH: chỉ núi cao mới cản
───────────────────────────────────────────── */
/** Va chạm núi cho vật tròn bán kính r. Trả về pháp tuyến {nx, ny} (hướng ra chỗ trống) hoặc null. */
export function terrainHit(map, x, y, r) {
  for (const p of map.peaks) {
    const n = p.n ?? 2;
    const dx = (x - p.x) / (p.rx + r);
    const dy = (y - p.y) / (p.ry + r);
    if (Math.abs(dx) ** n + Math.abs(dy) ** n < 1) {
      const gx = (Math.sign(dx) * Math.abs(dx) ** (n - 1)) / (p.rx + r);
      const gy = (Math.sign(dy) * Math.abs(dy) ** (n - 1)) / (p.ry + r);
      const len = Math.hypot(gx, gy);
      return len ? { nx: gx / len, ny: gy / len } : { nx: 1, ny: 0 };
    }
  }
  return null;
}

function bulletBlocked(map, x, y) {
  if (x < -20 || x > W + 20 || y < -20 || y > H + 20) return true;
  return terrainHit(map, x, y, 0) !== null;
}

/** Tên lửa nên tránh chỗ này: sát núi hoặc ngoài khung */
export const missileAvoids = (map, x, y) => x < 0 || x > W || y < 0 || y > H || terrainHit(map, x, y, 16) !== null;

/** Điểm đầu tiên trên đường đạn bị núi/mép chặn, hoặc null */
export function pathBlocked(map, x0, y0, x1, y1) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    if (bulletBlocked(map, x, y)) return { x, y };
  }
  return null;
}

/* ─────────────────────────────────────────────
   HITBOX THEO DÁNG MÁY BAY
   Hai "viên nang" xoay theo mũi: thân (dọc) và cánh (ngang), đo từ sprite.
   Đang có khiên thì hitbox là cả bong bóng khiên.
   Mọi kiểu máy bay to bằng nhau cho công bằng, chỉ khác vị trí cánh (p.ship).
───────────────────────────────────────────── */
// [tiến, ngang] của hai đầu + bán kính, đơn vị thế giới
const HULL = [
  { a: [16, 0], b: [-16, 0], r: 8 },    // thân
  { a: [0, 20], b: [0, -20], r: 11 },   // cánh, dời theo WING_AT
];
// cánh nằm trước (+) hay sau (-) tâm bao nhiêu, đo từ 12 sprite
const WING_AT = [-2, -2, -2, -2, 8, 5, 3, 0, 2, 5, 4, 2];

function pointSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const u = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - u * dx, py - ay - u * dy);
}

function segSeg([ax, ay, bx, by], [cx, cy, dx, dy]) {
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0
    && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return 0; // cắt nhau
  return Math.min(
    pointSeg(ax, ay, cx, cy, dx, dy), pointSeg(bx, by, cx, cy, dx, dy),
    pointSeg(cx, cy, ax, ay, bx, by), pointSeg(dx, dy, ax, ay, bx, by),
  );
}

/** Hitbox của máy bay {x, y, a, sh, ship, scale?} thành các đoạn thẳng có bán kính.
    scale: quái tinh anh / trùm trong ải viễn chinh to hơn (người chơi luôn là 1) */
function hitShapes(p) {
  if (p.sh > 0) return [{ seg: [p.x, p.y, p.x, p.y], r: SHIELD_R }];
  const c = Math.cos(p.a), s = Math.sin(p.a);
  const k = p.scale ?? 1;
  const wing = WING_AT[(p.ship ?? 0) % 12]; // 12..23 là bản xám của 0..11
  return HULL.map(({ a, b, r }, i) => {
    const f = i ? wing : 0;
    const a0 = (a[0] + f) * k, b0 = (b[0] + f) * k, a1 = a[1] * k, b1 = b[1] * k;
    return { seg: [p.x + a0 * c - a1 * s, p.y + a0 * s + a1 * c, p.x + b0 * c - b1 * s, p.y + b0 * s + b1 * c], r: r * k };
  });
}

/** Khoảng hở giữa hai máy bay; âm = đang chồng lên nhau */
export function planeGap(p, q) {
  if (Math.hypot(p.x - q.x, p.y - q.y) > 100 * Math.max(p.scale ?? 1, q.scale ?? 1)) return 100;
  let gap = Infinity;
  const other = hitShapes(q);
  for (const m of hitShapes(p)) for (const n of other) gap = Math.min(gap, segSeg(m.seg, n.seg) - m.r - n.r);
  return gap;
}

/** Vật tròn bán kính r đi từ (x0,y0) đến (x1,y1) có quẹt vào máy bay không */
export function planeTouches(p, x0, y0, x1, y1, r) {
  return hitShapes(p).some(h => segSeg(h.seg, [x0, y0, x1, y1]) < h.r + r);
}

/** Máy bay chạm núi: xét từng phần thân và cánh. Trả về pháp tuyến + điểm chạm, hoặc null */
export function planeTerrainHit(map, p) {
  for (const { seg: [ax, ay, bx, by], r } of hitShapes({ ...p, sh: 0 })) {
    for (let i = 0; i <= 4; i++) {
      const x = ax + ((bx - ax) * i) / 4, y = ay + ((by - ay) * i) / 4;
      const n = terrainHit(map, x, y, r);
      if (n) return { ...n, x: x - n.nx * r, y: y - n.ny * r };
    }
  }
  return null;
}

/* ─────────────────────────────────────────────
   VẬT PHẨM: lịch xuất hiện suy ra từ seed của ván → mọi máy thấy giống nhau,
   chỉ việc "nhặt" mới cần ghi lên server (transaction).
───────────────────────────────────────────── */
// tile = số thứ tự trong bộ ô 16px; rows = hình 16×16 tự vẽ
const MISSILE_COLORS = { o: INK, r: "#fc683b", w: "#ffffff", g: "#afb3c5", y: "#ffbd20" };
export const ITEM_TYPES = {
  ammo:   { color: "#ffbd20", tile: 12, label: "Băng đạn +25" },
  heal:   { color: "#fc683b", tile: 24, label: "Hồi máu +35" },
  rapid:  { color: "#ffe066", tile: 13, label: "Bắn nhanh 8s" },
  triple: { color: "#c58bff", tile: 15, label: "Đạn chùm 8s" },
  shield: { color: "#2cc5f6", tile: 26, label: "Khiên 10s · đỡ 30 sát thương đạn" },
  missile: { color: "#ff7aa8", label: "Tên lửa đuổi · chuột phải", colors: MISSILE_COLORS, rows: [
    "................",
    ".......oo.......",
    "......orro......",
    ".....orrrro.....",
    ".....orrrro.....",
    ".....owwwgo.....",
    ".....owwwgo.....",
    ".....owwwgo.....",
    ".....owwwgo.....",
    "....oowwwgoo....",
    "...orowwwgoro...",
    "...orowwwgoro...",
    "...oroooooroo...",
    "....o.oyyo.o....",
    ".......yy.......",
    "................",
  ] },
  stealth: { color: "#b9c2ff", label: "Tàng hình 5s", colors: { o: INK, w: "#e6e9ff", d: "#9aa5ea", k: INK }, rows: [
    "................",
    ".....oooooo.....",
    "....owwwwwwo....",
    "...owwwwwwwdo...",
    "...owkkwkkwdo...",
    "...owkkwkkwdo...",
    "...owwwwwwwdo...",
    "...owwwwwwwdo...",
    "...owwwwwwwdo...",
    "...owwwwwwwdo...",
    "...owwwwwwddo...",
    "...owwdwwdwdo...",
    "...owo.oo.odo...",
    "...oo......oo...",
    "................",
    "................",
  ] },
};
// Băng đạn chiếm 1/3 — đạn có hạn nên phải có nguồn bổ sung đều
const TYPE_KEYS = ["ammo", "ammo", "ammo", "heal", "rapid", "triple", "shield", "missile", "stealth"];
const ITEM_FIRST_MS = 5000;
const ITEM_EVERY_MS = 6000;
const ITEM_LIFE_MS = 12000;
export const ITEM_R = 16;

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function itemAt(map, seed, startAt, i, everyMs = ITEM_EVERY_MS, noAmmo = false) {
  const rnd = mulberry32((seed ^ (i * 2654435761)) >>> 0);
  const [x, y] = map.itemSpots[Math.floor(rnd() * map.itemSpots.length)];
  const spawnAt = startAt + ITEM_FIRST_MS + i * everyMs;
  // đạn vô hạn → không cần hộp băng đạn
  const keys = noAmmo ? TYPE_KEYS.filter(k => k !== "ammo") : TYPE_KEYS;
  return { key: `i${i}`, x, y, type: keys[Math.floor(rnd() * keys.length)], spawnAt, despawnAt: spawnAt + ITEM_LIFE_MS };
}

/** Chỗ trống gần máy bay để thả vật phẩm: ưu tiên phía trước mũi, tránh núi và mép màn hình */
export function dropSpot(map, p) {
  for (let i = 0; i < 12; i++) {
    const a = p.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55;
    const x = p.x + Math.cos(a) * 110, y = p.y + Math.sin(a) * 110;
    if (x > 40 && x < W - 40 && y > 40 && y < H - 40 && !terrainHit(map, x, y, ITEM_R + 8)) return { x, y };
  }
  return { x: p.x, y: p.y };
}

export function activeItems(sky, now) {
  if (!sky?.startAt || sky.phase !== "fight") return [];
  const map = getMap(sky.map);
  const every = (sky.cfg?.itemEvery ?? ITEM_EVERY_MS / 1000) * 1000;
  const out = [];
  if (!sky.noItems) for (let i = 0; i <= 500; i++) { // noItems: bài học bay chỉ có đồ do bài học thả
    const it = itemAt(map, sky.seed ?? 1, sky.startAt, i, every, sky.cfg?.ammoStart === 0);
    if (it.spawnAt > now) break;
    if (now < it.despawnAt && !sky.taken?.[it.key]) out.push(it);
  }
  // phòng tập: vật phẩm người chơi tự thả
  for (const it of sky.drops ?? []) if (now < it.despawnAt && !sky.taken?.[it.key]) out.push(it);
  return out;
}

/* ── Số liệu trong trận, trình duyệt và máy chủ phải giống nhau ── */
export const MUZZLE = 26;                 // đạn xuất hiện trước tâm máy bay
export const BULLET_R = 4;
export const ITEM_TOUCH = ITEM_R + 6;     // chạm vòng ngoài của vật phẩm là nhặt
export const STEALTH_FADE = 0.8;          // s — mờ dần rồi mới mất hẳn; thời gian tàng hình tính từ lúc mất hẳn
export const RETARGET_S = 0.4;            // s giữa hai lần tên lửa đổi mục tiêu
export const ITEM_BOOST_MS = 8000;        // bắn nhanh, đạn chùm kéo dài chừng này

/* ── Nhịp trận (ms) ── */
export const COUNTDOWN_MS = 3000;
export const RESTART_MS = 1800;   // hiệu ứng chơi lại, rồi mới đếm ngược
export const ROUND_END_MS = 8300; // đoạn phát lại (REPLAY_TOTAL trong skyWarReplay.js, gần 5 giây) rồi bảng điểm khoảng 3,5 giây
