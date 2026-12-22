/* ─────────────────────────────────────────────
   Sky War: hình quái trong ải viễn chinh.
   Quái thường = máy bay xám có sẵn trong bộ sprite (Kenney, CC0), cùng dáng với 3 kiểu máy bay người chơi.
   Tinh anh = máy bay xám to hơn, viền đỏ cam nhấp nháy. Trùm "Thiết Ưng" tự vẽ bằng lưới ký tự
   (chỉ vẽ nửa trái, nửa phải lật đối xứng), mũi hướng lên như sprite gốc.
───────────────────────────────────────────── */
import { SHIP_FIT, makeCanvas, cached, sprite, silhouette, fromRows } from "./skyWarSprites";

const INK = "#2a2f42";

/* o viền · b thân tối · m thân · l thân sáng · w kính sáng · g kính · r đỏ · y vàng (đèn, ống xả) · k cam đậm */
const BOSS_HALF = [
  "...................oo",
  "..................orr",
  "..................orr",
  ".................orrl",
  ".................olgg",
  ".................oggw",
  ".................oggg",
  "................omlgg",
  "................omlll",
  "................ommll",
  "...............ombmll",
  "...............ombmll",
  "..........ooo..ombmll",
  ".........oyyyo.ombmll",
  ".........ommmo.ombmll",
  "...ooooommmmoooombmll",
  ".oommmmmmmmmmmmmmbmll",
  ".mmllllllllllllmmbmll",
  "omlllllllllllllllmmll",
  "olrrlllllllllllllmmll",
  "olrrlllllllllllllmmll",
  "omllllllllllllllmmbll",
  ".mmmmmmmmmmmmmmmmbbll",
  ".oobbbbbbbbbmmmmbbmll",
  "...oooooobbommmmbmmll",
  "..........oyyo.ombmll",
  "..........okko.ombmll",
  "...........oo..ombmll",
  "...............ombmll",
  "...............ombmll",
  "...........oo..ombmll",
  "..........omlo.ombmll",
  ".........omllooombmll",
  "........omllllllmbmll",
  "........omllllllmmmll",
  ".........oommmmmmmmll",
  "...........ooooobbbll",
  "................obyyy",
  ".................oyyr",
  "..................oor",
];
const BOSS_ROWS = BOSS_HALF.map(r => r + [...r].reverse().join(""));
const BOSS_COLORS = { o: INK, b: "#4e5468", m: "#757b9a", l: "#afb3c5", w: "#ffffff", g: "#2cc5f6", r: "#fc683b", y: "#ffbd20", k: "#de4b1e" };
/** Mỗi điểm ảnh của trùm = 4 đơn vị thế giới (thô gấp đôi máy bay thường, vẫn khớp lưới 2px) */
const BOSS_PX = 4;

/** Màu viền, đạn, nhãn của quái */
export const FOE_COLORS = { body: "#afb3c5", dark: "#757b9a", light: "#dce1e7", label: "Quái", ship: 13 };
export const ELITE_COLORS = { body: "#fc683b", dark: "#b8453f", light: "#ffc2ad", label: "Tinh anh", ship: 13 };
export const BOSS_COLORS_UI = { body: "#ff4f6d", dark: "#a8283f", light: "#ffd0d8", label: "Trùm", ship: 12 };

const bossImg = () => fromRows("boss", BOSS_ROWS, BOSS_COLORS);
/** Hình một màu của trùm (bóng, nháy trắng, giận dữ) */
function bossTint(color) {
  return cached(`boss-${color}`, () => {
    const src = bossImg();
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
  g.globalAlpha = 0.25;
  if (d.f.boss) blit(g, bossTint("#141830"), d.x + 22, d.y + 32, d.a, 42 * BOSS_PX, BOSS_ROWS.length * BOSS_PX);
  else { const k = shipSize(d); blit(g, silhouette("ship", d.ship, "#141830"), d.x + 14, d.y + 20, d.a, k, k); }
  g.globalAlpha = 1;
}

export function drawFoe(g, d, t) {
  if (d.f.boss) {
    const w = 42 * BOSS_PX, h = BOSS_ROWS.length * BOSS_PX;
    blit(g, bossImg(), d.x, d.y, d.a, w, h);
    const rage = d.hp / d.maxHp <= 0.25; // giai đoạn cuối: đỏ rực nhấp nháy
    if (rage) { g.globalAlpha = 0.25 + 0.2 * Math.sin(t * 10); blit(g, bossTint("#ff4f6d"), d.x, d.y, d.a, w, h); }
    if (d.flash > 0) { g.globalAlpha = Math.min(1, d.flash) * 0.8; blit(g, bossTint("#ffffff"), d.x, d.y, d.a, w, h); }
    g.globalAlpha = 1;
    return;
  }
  const k = shipSize(d);
  const al = d.hidOn ? 0.3 : 1; // quái nhặt tàng hình: mờ hẳn (tên lửa không khoá được)
  g.globalAlpha = al;
  if (d.f.elite) { // viền đỏ cam dày 4px quanh hình (vẽ lệch 8 hướng), chớp giữa hai sắc đỏ
    const img = silhouette("ship", d.ship, Math.sin(t * 6 + d.id) > 0 ? "#fc683b" : "#ffbd20");
    for (const [ox, oy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, -3], [-3, 3], [3, 3]]) blit(g, img, d.x + ox, d.y + oy, d.a, k, k);
  }
  blit(g, sprite("ship", d.ship), d.x, d.y, d.a, k, k);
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
}

/* Đạn quái: viên tròn đỏ cam (to hơn với trùm) để khác hẳn đạn người chơi */
const FOE_BULLET = ["..oooo..", ".orrrro.", "orryyrro", "oryyyyro", "oryyyyro", "orryyrro", ".orrrro.", "..oooo.."];
export function drawFoeBullet(g, b) {
  const img = fromRows("foe-bullet", FOE_BULLET, { o: INK, r: "#fc683b", y: "#ffe066" });
  const s = b.big ? 20 : 14;
  g.drawImage(img, Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
}
