/* ─────────────────────────────────────────────
   Sky War: hình quái trong ải viễn chinh.
   Quái thường = máy bay xám có sẵn trong bộ sprite (Kenney, CC0), cùng dáng với 3 kiểu máy bay người chơi.
   Tinh anh = máy bay xám to hơn, viền đỏ cam nhấp nháy. Trùm "Thiết Ưng" (X) vẽ bằng lưới ký tự
   (chỉ nửa trái, nửa phải lật đối xứng); "Hoả Long" (Y), "Mắt Thần" (Z), tháp pháo, drone cảm tử, hộ vệ dựng ở skyWarBossArt.js.
   Mọi hình mũi hướng lên như sprite gốc.
   Xạ thủ (s, S): chấm ống ngắm đỏ ở mũi; đang ngắm thì vẽ tia đỏ tới chỗ đạn sẽ bay. Pháo tên lửa (m, M): 2 ống tên lửa dưới cánh.
───────────────────────────────────────────── */
import { SHIP_FIT, makeCanvas, cached, sprite, silhouette, fromRows } from "./skyWarSprites";
import { pathBlocked, W, H } from "./skyWarPhysics.js";
import { SNIPE_CHARGE, SNIPE_LOCK } from "./skyWarExpedition.js";
import { railCount, RAIL_GAP } from "./skyWarBots.js";
import { DRAGON_FRAMES, EYE_FRAMES, dragonGrid, eyeGrid, turretBase, turretGun, hatchGrid, bomberGrid, guardGrid } from "./skyWarBossArt.js";

const INK = "#2a2f42";

/* Thiết Ưng: chiến hạm bọc thép xám chì, mũi húc, kính đỏ rực, hai nòng pháo trên vai, cánh xếp ngược răng cưa
   có gai đầu cánh và sọc đỏ cảnh báo, ống tên lửa dưới cánh, đuôi chéo, hai ống xả lửa
   o viền · b thép tối · m thép · l thép sáng · s gai/nòng sáng · c nòng tối · r đỏ · k đỏ sẫm · y vàng (lửa, miệng nòng) · w lõi sáng */
const BOSS_HALF = [
  ".............oooo..oos",
  "............ooyyooooss",
  "............obbbboolll",
  "............oocsoobbbm",
  ".............ocsoommml",
  ".............ocsoommml",
  ".............ocsoommml",
  "...........ooocsoommkk",
  "...........osocsoomrrw",
  "...........ooscsoomrrr",
  "............oocsommmkk",
  "........oooo.ocsbbmmml",
  "oo......okko.ocslbbmml",
  "soo.....orrooollmbbmml",
  "oso.....obbollmmmbbmml",
  "oso....oobblmmrkmbbmml",
  "oso..ooolbbmrkmmmbbmml",
  "osoooollmbbkmmmmmbbmml",
  "osoollmmrbbmmmmmmmbmml",
  "osllmmrkmbbmmmmmmmbmml",
  "oslmrkmmmbbmmmmmmmbmml",
  "olrkmmmmmbbmmmmmmmbmml",
  "rklmmmmmmbbmmmmmmmbmml",
  "oommmommmbbmmommmmbmml",
  ".ooomoommbbmmoommmbmml",
  "...oooooobboooooombmml",
  "........obbo....ombmml",
  "........oyyo..ooombmml",
  "........oooo.oobbmbmml",
  "............oobbbobmml",
  "...........oobbbbobbbl",
  "..........oobbbboobbbl",
  "..........obbbbooobbbl",
  "..........okbboo.obbbm",
  "..........okboo..obbbm",
  "..........oooo...obbbo",
  ".................oyyyo",
  ".................oywyo",
  ".................oryro",
  ".................ooroo",
  "..................ooo.",
];
const half = rows => rows.map(r => r + [...r].reverse().join(""));
const BOSS_COLORS = { o: INK, b: "#3a3f52", m: "#5f6680", l: "#9aa1b8", s: "#dce1e7", c: "#25293a", r: "#ff3b3b", k: "#a8283f", y: "#ffbd20", w: "#fff3c4" };

/** Lưới màu (skyWarBossArt.js) → canvas, dựng một lần */
const fromGrid = (key, make) => cached(`grid-${key}`, () => {
  const { w, h, px } = make(), [c, g] = makeCanvas(w, h);
  px.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % w, Math.floor(i / w), 1, 1); } });
  return c;
});
/* size: bề ngang / cao trong trận · frames, fps: hình động (vỗ cánh, mắt đập) */
const BOSSES = {
  X: { size: [168, 152], frames: 1, fps: 0, img: () => fromRows("boss-X", half(BOSS_HALF), BOSS_COLORS) },
  Y: { size: [231, 211], frames: DRAGON_FRAMES, fps: 8, img: n => fromGrid(`dragon-${n}`, () => dragonGrid(n)) },
  Z: { size: [211, 197], frames: EYE_FRAMES, fps: 6, img: n => fromGrid(`eye-${n}`, () => eyeGrid(n)) },
};
BOSSES.X.size = [half(BOSS_HALF)[0].length * 4, BOSS_HALF.length * 4]; // 4 đơn vị mỗi điểm ảnh
/** Dựng sẵn mọi khung hình trùm (gọi lúc tải để trùm bay vào không giật) */
export function warmBosses() {
  for (const code of Object.keys(BOSSES)) for (let n = 0; n < BOSSES[code].frames; n++) {
    bossImg(code, n);
    for (const c of ["#141830", "#ffffff", "#ff4f6d"]) bossTint(code, n, c);
  }
}
/** Màu viền, đạn, nhãn của quái */
export const FOE_COLORS = { body: "#afb3c5", dark: "#757b9a", light: "#dce1e7", label: "Quái", ship: 13 };
export const ELITE_COLORS = { body: "#fc683b", dark: "#b8453f", light: "#ffc2ad", label: "Tinh anh", ship: 13 };
export const BOSS_COLORS_UI = { body: "#ff4f6d", dark: "#a8283f", light: "#ffd0d8", label: "Trùm", ship: 12 };

const bossImg = (code, n = 0) => BOSSES[code].img(n);
const bossCode = d => (BOSSES[d.f.code] ? d.f.code : "X");
const frameOf = (code, t) => (BOSSES[code].frames > 1 ? Math.floor(t * BOSSES[code].fps) % BOSSES[code].frames : 0);
/** Hình riêng của quái chương 3 (không dùng sprite máy bay xám), hoặc null. tint: hình một màu */
const CUSTOM = {
  c: { size: 42, img: t => fromGrid(`bomber-${Math.floor(t * 6) % 2}`, () => bomberGrid(Math.floor(t * 6) % 2)) },
  g: { size: 57, img: () => fromGrid("guard", () => guardGrid()) },
  G: { size: 57, img: () => fromGrid("guardE", () => guardGrid(true)) },
};
const tintOf = (key, src, color) => cached(`${key}-${color}`, () => {
  const [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
});
/** Hình một màu của trùm (bóng, nháy trắng, giận dữ) */
const bossTint = (code, n, color) => tintOf(`boss-${code}-${n}`, bossImg(code, n), color);

function blit(g, img, x, y, a, w, h) {
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}
const shipSize = d => 64 * SHIP_FIT[d.ship % 12] * (d.scale ?? 1);

/** Hình một màu của quái thường / tinh anh */
const foeTint = (d, color, t = 0) => (CUSTOM[d.f.code] ? tintOf(`foe-${d.f.code}-${d.f.code === "c" ? Math.floor(t * 6) % 2 : 0}`, CUSTOM[d.f.code].img(t), color) : silhouette("ship", d.ship, color));
/** Vẽ hình quái (hoặc hình một màu của nó) ở (x, y); hình riêng giữ đúng tỉ lệ khung */
function blitFoe(g, d, img, x, y) {
  const own = CUSTOM[d.f.code];
  if (!own) { const k = shipSize(d); blit(g, img, x, y, d.a, k, k); return; }
  const w = own.size * (d.scale ?? 1);
  blit(g, img, x, y, d.a, w, (w * img.height) / img.width);
}

/* ── Tháp pháo: đế và nắp hầm nằm trên mặt đất (vẽ dưới mọi máy bay), nòng xoay ── */
const TURRET = 54;
/** Chỗ đặt tháp của bản đồ: n chỗ đầu có đế tháp hỏng (tháp còn sống sẽ vẽ đè lên), còn lại là nắp hầm đóng */
export function drawMounts(g, map, n = 0) {
  (map.mounts ?? []).forEach(([x, y], i) => {
    const on = i < n, s = on ? TURRET : 46;
    g.drawImage(on ? fromGrid("turret-dead", () => turretBase(true)) : fromGrid("hatch", hatchGrid), x - s / 2, y - s / 2, s, s);
  });
}
export function drawTurret(g, d, t) {
  g.drawImage(fromGrid("turret-base", () => turretBase()), d.x - TURRET / 2, d.y - TURRET / 2, TURRET, TURRET);
  const gun = fromGrid("turret-gun", turretGun), k = 62;
  g.globalAlpha = 0.3;
  blit(g, tintOf("turret-gun", gun, "#0c1822"), d.x + 4, d.y + 6, d.a, k, k);
  g.globalAlpha = 1;
  blit(g, gun, d.x, d.y, d.a, k, k);
  if (d.flash > 0) { g.globalAlpha = Math.min(1, d.flash) * 0.8; blit(g, tintOf("turret-gun", gun, "#ffffff"), d.x, d.y, d.a, k, k); }
  else if (Math.sin(t * 5 + d.id) > 0.6) { g.fillStyle = "#ff2f4e"; g.fillRect(Math.round(d.x + 18), Math.round(d.y - 22), 4, 4); } // đèn báo
  g.globalAlpha = 1;
}

export function drawFoeShadow(g, d, t = 0) {
  if (d.f.fixed) return;
  g.globalAlpha = 0.25 * (d.vis ?? 1);
  if (d.f.boss) {
    const code = bossCode(d);
    blit(g, bossTint(code, frameOf(code, t), "#141830"), d.x + 22, d.y + 32, d.a, ...BOSSES[code].size);
  }
  else blitFoe(g, d, foeTint(d, "#141830", t), d.x + 14, d.y + 20);
  g.globalAlpha = 1;
}

/** Tia ngắm của xạ thủ / Mắt Thần: từ mũi tới chỗ đạn chạm núi / mép màn hình, mỗi viên sắp bắn một tia.
 *  Khoá hướng thì đặc và nhấp nháy */
function aimLines(g, d, t, map) {
  const n = railCount(d);
  for (let i = 0; i < n; i++) aimLine(g, d, t, map, d.a + (i - (n - 1) / 2) * RAIL_GAP(d));
}
function aimLine(g, d, t, map, a) {
  const k = d.charge > 0 ? 1 - d.charge / SNIPE_CHARGE : 0.5; // đánh cùng nhau chỉ biết đang ngắm
  const locked = d.charge > 0 && d.charge <= SNIPE_LOCK;
  const x0 = d.x + Math.cos(d.a) * 26 * d.scale, y0 = d.y + Math.sin(d.a) * 26 * d.scale;
  let x1 = x0 + Math.cos(a) * 1300, y1 = y0 + Math.sin(a) * 1300;
  const wall = map && pathBlocked(map, x0, y0, x1, y1);
  if (wall) { x1 = wall.x; y1 = wall.y; }
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  g.fillStyle = locked && Math.sin(t * 40) > 0 ? "#ffffff" : "#ff3b3b";
  g.globalAlpha = locked ? 0.95 : 0.45 + 0.45 * k;
  const size = locked ? 4 : 3;
  for (let s = 0; s < len; s += locked ? 6 : 12) g.fillRect(Math.round(x0 + ux * s) - size / 2, Math.round(y0 + uy * s) - size / 2, size, size);
  g.globalAlpha = 1;
}

/** Hai ống tên lửa dưới cánh (pháo tên lửa) */
function pods(g, d) {
  const s = d.scale ?? 1, px = -Math.sin(d.a), py = Math.cos(d.a);
  g.fillStyle = "#de4b1e";
  for (const side of [-1, 1]) {
    const x = d.x + px * side * 17 * s - Math.cos(d.a) * 4 * s, y = d.y + py * side * 17 * s - Math.sin(d.a) * 4 * s;
    g.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 6);
  }
  g.fillStyle = "#ffe066";
  for (const side of [-1, 1]) {
    const x = d.x + px * side * 17 * s + Math.cos(d.a) * 2 * s, y = d.y + py * side * 17 * s + Math.sin(d.a) * 2 * s;
    g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }
}

export function drawFoe(g, d, t, map) {
  if (d.f.fixed) { drawTurret(g, d, t); return; }
  if (d.f.boss) {
    const code = bossCode(d), n = frameOf(code, t), [w, h] = BOSSES[code].size;
    if (d.charge > 0 || d.chOn) aimLines(g, d, t, map);
    if (d.warm || d.wmOn) breathWarn(g, d, t, h); // Hoả Long sắp phun lửa: nón cảnh báo trước miệng
    blit(g, bossImg(code, n), d.x, d.y, d.a, w, h);
    if (d.warm || d.wmOn) mouthGlow(g, d, t, h);
    const rage = d.hp / d.maxHp <= 0.25; // giai đoạn cuối: đỏ rực nhấp nháy
    if (rage) { g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 10); blit(g, bossTint(code, n, "#ff4f6d"), d.x, d.y, d.a, w, h); }
    if (d.flash > 0) { g.globalAlpha = Math.min(1, d.flash) * 0.8; blit(g, bossTint(code, n, "#ffffff"), d.x, d.y, d.a, w, h); }
    g.globalAlpha = 1;
    return;
  }
  const k = shipSize(d);
  const al = d.vis ?? 1; // quái nhặt tàng hình: mờ dần tới mất hẳn như người chơi địch (tên lửa không khoá được)
  if (al <= 0) return;
  g.globalAlpha = al;
  if (d.f.elite) { // viền đỏ cam dày 4px quanh hình (vẽ lệch 8 hướng), chớp giữa hai sắc đỏ
    const img = foeTint(d, Math.sin(t * 6 + d.id) > 0 ? "#fc683b" : "#ffbd20", t);
    for (const [ox, oy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, -3], [-3, 3], [3, 3]]) blitFoe(g, d, img, d.x + ox, d.y + oy);
  }
  if (d.f.fire === "missile") pods(g, d);
  blitFoe(g, d, CUSTOM[d.f.code]?.img(t) ?? sprite("ship", d.ship), d.x, d.y);
  if (d.f.fire === "snipe") { // ống ngắm đỏ ở mũi
    g.fillStyle = "#ff3b3b";
    const nx = d.x + Math.cos(d.a) * 20 * d.scale, ny = d.y + Math.sin(d.a) * 20 * d.scale;
    g.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
  }
  if (d.flash > 0) {
    g.globalAlpha = Math.min(1, d.flash) * 0.9 * al;
    blitFoe(g, d, foeTint(d, "#ffffff", t), d.x, d.y);
  }
  if (d.shOn) { // quái nhặt khiên: vòng xanh nhấp nháy
    g.globalAlpha = (0.55 + 0.25 * Math.sin(t * 8)) * al;
    g.strokeStyle = "#2cc5f6";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(Math.round(d.x), Math.round(d.y), Math.round(k * 0.55), 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  if (d.f.fire === "snipe" && (d.charge > 0 || d.chOn)) aimLines(g, d, t, map);
}

/* ── Hoả Long hít lửa: nón lửa mờ chớp trước miệng (chỗ luồng lửa sắp quét qua) + miệng rực sáng ── */
const mouthOf = (d, h) => ({ x: d.x + Math.cos(d.a) * h * 0.42, y: d.y + Math.sin(d.a) * h * 0.42 });
function breathWarn(g, d, t, h) {
  const m = mouthOf(d, h), on = Math.floor(t * 10) % 2 === 0;
  g.save();
  g.translate(Math.round(m.x), Math.round(m.y));
  g.rotate(d.a);
  g.globalAlpha = on ? 0.3 : 0.16;
  g.fillStyle = "#fc683b";
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, 300, -0.6, 0.6);
  g.closePath();
  g.fill();
  g.globalAlpha = on ? 0.9 : 0.5; // mép nón: chấm vàng
  g.fillStyle = "#ffe066";
  for (let r = 24; r < 300; r += 18) for (const s of [-0.6, 0.6]) g.fillRect(Math.round(Math.cos(s) * r) - 2, Math.round(Math.sin(s) * r) - 2, 4, 4);
  g.restore();
  g.globalAlpha = 1;
}
function mouthGlow(g, d, t, h) {
  const m = mouthOf(d, h), s = 10 + (Math.floor(t * 12) % 3) * 4;
  g.globalAlpha = 0.85;
  g.fillStyle = "#fc683b"; g.fillRect(Math.round(m.x - s), Math.round(m.y - s), s * 2, s * 2);
  g.fillStyle = "#ffe066"; g.fillRect(Math.round(m.x - s / 2), Math.round(m.y - s / 2), s, s);
  g.fillStyle = "#fff3c4"; g.fillRect(Math.round(m.x - 3), Math.round(m.y - 3), 6, 6);
  g.globalAlpha = 1;
}

/* Đạn lửa của Hoả Long: ngọn lửa chập chờn (2 khung) có tàn lửa bay sau; cầu lửa (fl 2) to, nhấp nháy, sắp nổ */
const FLAME = [
  ["..rrrr..", ".roooor.", "rooyyoor", "royywyor", "royyyyor", "rooyyoor", ".roooor.", "..rrrr.."],
  ["...rr...", ".rroorr.", ".royyor.", "royywyor", "roywyyor", ".royyor.", ".rroorr.", "...rr..."],
];
const FLAME_COL = { o: "#fc683b", r: "#de4b1e", y: "#ffe066", w: "#fff3c4" };
function drawFlame(g, b) {
  const f = Math.floor((b.life ?? 0) * 18) % 2;
  const big = b.fl === 2, s = big ? 30 : b.big ? 20 : 15;
  const ux = Math.cos(b.a), uy = Math.sin(b.a);
  // tàn lửa phía sau
  for (let i = 1; i <= (big ? 4 : 2); i++) {
    g.globalAlpha = 0.8 - i * 0.15;
    g.fillStyle = i < 2 ? "#ffbd20" : "#de4b1e";
    const q = big ? 6 : 4, back = s * 0.35 + i * (big ? 8 : 6);
    g.fillRect(Math.round(b.x - ux * back + ((i * 7 + f * 3) % 5) - 2) - q / 2, Math.round(b.y - uy * back) - q / 2, q, q);
  }
  g.globalAlpha = 1;
  if (big && (b.boom ?? 1) < 0.35 && f) { // sắp nổ: chớp trắng
    g.drawImage(fromRows("flame-hot", FLAME[0], { o: "#ffffff", r: "#ffe066", y: "#ffffff", w: "#ffffff" }), Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
    return;
  }
  g.drawImage(fromRows(`flame${f}`, FLAME[f], FLAME_COL), Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
}

/* Đạn quái: viên tròn đỏ cam (to hơn với trùm) để khác hẳn đạn người chơi */
const FOE_BULLET = ["..oooo..", ".orrrro.", "orryyrro", "oryyyyro", "oryyyyro", "orryyrro", ".orrrro.", "..oooo.."];
export function drawFoeBullet(g, b) {
  if (b.sn) { // đạn bắn tỉa: vệt dài trắng đỏ
    const ux = Math.cos(b.a), uy = Math.sin(b.a);
    for (let i = 0; i < 6; i++) {
      g.globalAlpha = 1 - i * 0.15;
      g.fillStyle = i < 2 ? "#ffffff" : "#ff3b3b";
      g.fillRect(Math.round(b.x - ux * i * 6) - 2, Math.round(b.y - uy * i * 6) - 2, 4, 4);
    }
    g.globalAlpha = 1;
    return;
  }
  if (b.fl) { drawFlame(g, b); return; }
  const img = fromRows("foe-bullet", FOE_BULLET, { o: INK, r: "#fc683b", y: "#ffe066" });
  const s = b.big ? 20 : 14;
  g.drawImage(img, Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
}

/* ── Cảnh báo quái sắp bay vào ──
   Mũi tên chớp ở mép màn hình, ngay chỗ quái sẽ xuất hiện, chỉ vào trong theo hướng bay vào.
   list = [{ x, y, a, elite, boss }] (vị trí xuất phát ngoài màn hình + hướng bay vào). Tinh anh tím, trùm to và đỏ đậm.
   Lùi vào trong một chút để không nằm dưới thanh HUD ở mép trên / dưới. */
const EDGE_X = 40, EDGE_TOP = 84, EDGE_BOT = 96; // chừa dải HUD trên cùng và thanh máu, đạn ở dưới
export function drawIncoming(g, list, t) {
  if (!list?.length) return;
  const on = Math.floor(t * 5) % 2 === 0; // chớp 2,5 lần mỗi giây
  for (const it of list) {
    const x = Math.round(Math.max(EDGE_X, Math.min(W - EDGE_X, it.x)));
    const y = Math.round(Math.max(EDGE_TOP, Math.min(H - EDGE_BOT, it.y)));
    const s = it.boss ? 26 : it.elite ? 20 : 16;
    const fill = it.boss ? "#e8433f" : it.elite ? "#c58bff" : "#fc683b";
    g.save();
    g.translate(x, y);
    // quầng nhịp đập
    const pulse = (t * 2.5) % 1;
    g.globalAlpha = (1 - pulse) * 0.5;
    g.strokeStyle = fill;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, s * (0.9 + pulse * 1.1), 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = on ? 1 : 0.35;
    g.rotate(it.a);
    const tri = k => {
      g.beginPath();
      g.moveTo(s * k, 0);
      g.lineTo(-s * 0.7 * k, -s * 0.75 * k);
      g.lineTo(-s * 0.3 * k, 0);
      g.lineTo(-s * 0.7 * k, s * 0.75 * k);
      g.closePath();
    };
    g.fillStyle = INK;
    tri(1.35);
    g.fill();
    g.fillStyle = fill;
    tri(1);
    g.fill();
    g.fillStyle = "#fff";
    g.fillRect(Math.round(s * 0.1), -2, Math.round(s * 0.35), 4);
    g.restore();
  }
  g.globalAlpha = 1;
}

/** Danh sách cảnh báo từ các quái đang bay vào mà còn ở ngoài màn hình */
export const incomingOf = foes => foes
  .filter(d => d.alive && !d.hidOn && (d.phase === "in" || d.inOn) && (d.x < 0 || d.x > W || d.y < 0 || d.y > H))
  .map(d => ({ x: d.x, y: d.y, a: d.a, elite: !!d.f?.elite, boss: !!d.f?.boss }));

