/* ─────────────────────────────────────────────
   Sky War: hình quái trong ải viễn chinh.
   Quái thường = máy bay xám có sẵn trong bộ sprite (Kenney, CC0), cùng dáng với 3 kiểu máy bay người chơi.
   Tinh anh = máy bay xám to hơn, viền đỏ cam nhấp nháy. Trùm "Thiết Ưng" (X) và "Hoả Long" (Y) tự vẽ
   bằng lưới ký tự (chỉ vẽ nửa trái, nửa phải lật đối xứng), mũi hướng lên như sprite gốc.
   Xạ thủ (s, S): chấm ống ngắm đỏ ở mũi; đang ngắm thì vẽ tia đỏ tới chỗ đạn sẽ bay. Pháo tên lửa (m, M): 2 ống tên lửa dưới cánh.
───────────────────────────────────────────── */
import { SHIP_FIT, makeCanvas, cached, sprite, silhouette, fromRows } from "./skyWarSprites";
import { pathBlocked, W, H } from "./skyWarPhysics.js";
import { SNIPE_CHARGE, SNIPE_LOCK } from "./skyWarExpedition.js";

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

/* Hoả Long: cánh dơi màng tối, thân đỏ, sừng và mắt vàng, ống xả rực
   o viền · d đỏ sẫm · r đỏ · l đỏ sáng · k màng cánh tối · m màng cánh · y vàng · w trắng nóng · g mắt */
const DRAGON_HALF = [
  "...................oo",
  "..................orr",
  "...............oo.orl",
  "..............oyyoorl",
  "...............ooorll",
  "..................ogl",
  ".................oorl",
  ".................odrl",
  ".................odrl",
  "................odrrl",
  "..............oodrrrl",
  "............oomkdrrll",
  "..........oommkkdrrll",
  "........oommmkkkdrrll",
  "......oommmkkkkodrrll",
  "....oommmkkkkkkodrrll",
  "..oommmkkkkkkkkodrrll",
  "oommmkkkkkkkkkkodrrll",
  "oyymmkkkkkkkkkkodrrll",
  ".oomkkokkkkkkkkodrrll",
  "..oko.okkkokkkkodrrll",
  "..oo..oko.okkkkodrrll",
  "......oo..okko.odrrll",
  "..........oo.o.odrrll",
  "...............odrrll",
  "..............oddrrll",
  ".............omdodrll",
  "............omo.odrll",
  "...........omo..odrll",
  "..........oo....odyll",
  "................oyyww",
  ".................oyyw",
  "..................oyy",
  "...................oo",
];
const DRAGON_COLORS = { o: "#1e1620", d: "#6b1d2a", r: "#b8303a", l: "#e8574a", k: "#3b2230", m: "#5a2a3a", y: "#ffbd20", w: "#fff2b0", g: "#ffe066" };
const BOSSES = {
  X: { rows: half(BOSS_HALF), colors: BOSS_COLORS },
  Y: { rows: half(DRAGON_HALF), colors: DRAGON_COLORS },
};
const bossOf = d => BOSSES[d.f.code] ?? BOSSES.X;
/** Mỗi điểm ảnh của trùm = 4 đơn vị thế giới (thô gấp đôi máy bay thường, vẫn khớp lưới 2px) */
const BOSS_PX = 4;

/** Màu viền, đạn, nhãn của quái */
export const FOE_COLORS = { body: "#afb3c5", dark: "#757b9a", light: "#dce1e7", label: "Quái", ship: 13 };
export const ELITE_COLORS = { body: "#fc683b", dark: "#b8453f", light: "#ffc2ad", label: "Tinh anh", ship: 13 };
export const BOSS_COLORS_UI = { body: "#ff4f6d", dark: "#a8283f", light: "#ffd0d8", label: "Trùm", ship: 12 };

const bossImg = code => fromRows(`boss-${code}`, BOSSES[code].rows, BOSSES[code].colors);
/** Hình một màu của trùm (bóng, nháy trắng, giận dữ) */
function bossTint(code, color) {
  return cached(`boss-${code}-${color}`, () => {
    const src = bossImg(code);
    const [c, g] = makeCanvas(src.width, src.height);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  });
}

function blit(g, img, x, y, a, w, h) {
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}
const shipSize = d => 64 * SHIP_FIT[d.ship % 12] * (d.scale ?? 1);

export function drawFoeShadow(g, d) {
  g.globalAlpha = 0.25 * (d.vis ?? 1);
  if (d.f.boss) {
    const code = BOSSES[d.f.code] ? d.f.code : "X", rows = bossOf(d).rows;
    blit(g, bossTint(code, "#141830"), d.x + 22, d.y + 32, d.a, rows[0].length * BOSS_PX, rows.length * BOSS_PX);
  }
  else { const k = shipSize(d); blit(g, silhouette("ship", d.ship, "#141830"), d.x + 14, d.y + 20, d.a, k, k); }
  g.globalAlpha = 1;
}

/** Tia ngắm của xạ thủ: từ mũi tới chỗ đạn chạm núi / mép màn hình. Khoá hướng thì đặc và nhấp nháy */
function aimLine(g, d, t, map) {
  const k = d.charge > 0 ? 1 - d.charge / SNIPE_CHARGE : 0.5; // đánh cùng nhau chỉ biết đang ngắm
  const locked = d.charge > 0 && d.charge <= SNIPE_LOCK;
  const x0 = d.x + Math.cos(d.a) * 26 * d.scale, y0 = d.y + Math.sin(d.a) * 26 * d.scale;
  let x1 = x0 + Math.cos(d.a) * 1100, y1 = y0 + Math.sin(d.a) * 1100;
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
  if (d.f.boss) {
    const code = BOSSES[d.f.code] ? d.f.code : "X", rows = bossOf(d).rows;
    const w = rows[0].length * BOSS_PX, h = rows.length * BOSS_PX;
    blit(g, bossImg(code), d.x, d.y, d.a, w, h);
    const rage = d.hp / d.maxHp <= 0.25; // giai đoạn cuối: đỏ rực nhấp nháy
    if (rage) { g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 10); blit(g, bossTint(code, "#ff4f6d"), d.x, d.y, d.a, w, h); }
    if (d.flash > 0) { g.globalAlpha = Math.min(1, d.flash) * 0.8; blit(g, bossTint(code, "#ffffff"), d.x, d.y, d.a, w, h); }
    g.globalAlpha = 1;
    return;
  }
  const k = shipSize(d);
  const al = d.vis ?? 1; // quái nhặt tàng hình: mờ dần tới mất hẳn như người chơi địch (tên lửa không khoá được)
  if (al <= 0) return;
  g.globalAlpha = al;
  if (d.f.elite) { // viền đỏ cam dày 4px quanh hình (vẽ lệch 8 hướng), chớp giữa hai sắc đỏ
    const img = silhouette("ship", d.ship, Math.sin(t * 6 + d.id) > 0 ? "#fc683b" : "#ffbd20");
    for (const [ox, oy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, -3], [-3, 3], [3, 3]]) blit(g, img, d.x + ox, d.y + oy, d.a, k, k);
  }
  if (d.f.fire === "missile") pods(g, d);
  blit(g, sprite("ship", d.ship), d.x, d.y, d.a, k, k);
  if (d.f.fire === "snipe") { // ống ngắm đỏ ở mũi
    g.fillStyle = "#ff3b3b";
    const nx = d.x + Math.cos(d.a) * 20 * d.scale, ny = d.y + Math.sin(d.a) * 20 * d.scale;
    g.fillRect(Math.round(nx) - 2, Math.round(ny) - 2, 4, 4);
  }
  if (d.flash > 0) {
    g.globalAlpha = Math.min(1, d.flash) * 0.9 * al;
    blit(g, silhouette("ship", d.ship, "#ffffff"), d.x, d.y, d.a, k, k);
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
  if (d.f.fire === "snipe" && (d.charge > 0 || d.chOn)) aimLine(g, d, t, map);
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

