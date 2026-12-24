/* ─────────────────────────────────────────────
   Hình của màn tải: trận hạ Hoả Long + khói phủ màn hình rồi tan thành mây.
   Không dùng thẳng bộ vẽ bản đồ của trận (nặng): nền và rồng là ảnh vẽ sẵn từ chính bộ vẽ đó.
───────────────────────────────────────────── */
import volcanoUrl from "../assets/load-volcano.webp";
import dragonUrl from "../assets/load-dragon.webp";
import { cached, loadSprites, makeCanvas, silhouette, sprite } from "../skyWarSprites";
import { drawFlame } from "../skyWarFlame";
import { TRAIL, bossAt, clamp, rnd } from "./loadFight";

const PACE = 1.5; // làm chậm đoạn nổ + khói (bản đầu người dùng thấy hơi nhanh)
const W = 1280, H = 720;
const snap = v => Math.round(v / 2) * 2;
const box = (g, color, x, y, w, h = w) => { g.fillStyle = color; g.fillRect(snap(x), snap(y), snap(w), snap(h)); };
const ease = k => k * k * (3 - 2 * k);

/* ── Trận đánh ── */
function drawShip(g, img, x, y, a, size, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(snap(x), snap(y));
  g.rotate(a + Math.PI / 2);
  g.drawImage(img, -size / 2, -size / 2, size, size);
  g.restore();
}

/* Rồng và nền núi lửa là ảnh vẽ sẵn (xuất từ bộ vẽ của game bằng tools/bake-loading.html):
   màn tải hiện ngay, không phải chờ tính hình */
const art = {};
const DW = 136, DH = 124, DRAGON_FRAMES = 6;
export async function loadArt() {
  const get = async url => createImageBitmap(await (await fetch(url)).blob());
  [art.map, art.dragon] = await Promise.all([get(volcanoUrl), get(dragonUrl), loadSprites()]);
}
export const loadMapImage = () => art.map;
const dragonTint = color => cached(`load-dragon${color}`, () => {
  const [c, g] = makeCanvas(DW * DRAGON_FRAMES, DH);
  g.drawImage(art.dragon, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
});

function drawDragon(g, S, dead) {
  const p = bossAt(S.t), f = Math.floor(S.t * 8) % DRAGON_FRAMES, a = Math.PI + Math.sin(S.t * 0.7) * 0.08;
  const blit = (img, dx, dy, alpha) => {
    g.save();
    g.globalAlpha = alpha;
    g.translate(Math.round(p.x + dx), Math.round(p.y + dy));
    g.rotate(a + Math.PI / 2);
    g.drawImage(img, f * DW, 0, DW, DH, -DW * 2, -DH * 2, DW * 4, DH * 4);
    g.restore();
  };
  const flash = dead > 0 ? (Math.floor(dead * 14) % 2 ? 1 : 0.2) : S.flash;
  blit(dragonTint("#141830"), 52, 75, 0.25);
  blit(art.dragon, 0, 0, 1);
  if (flash > 0) blit(dragonTint("#ffffff"), 0, 0, flash * 0.8);
  if (S.gulp > 0) { box(g, "#fc683b", p.x - 226, p.y - 20, 40); box(g, "#ffe066", p.x - 218, p.y - 12, 24); }
}

/** Tàn lửa bốc lên */
function drawEmbers(g, t) {
  g.fillStyle = "#ffc04a";
  for (let i = 0; i < 22; i++) {
    const a = rnd(i, 5), size = a > 0.75 ? 4 : 2;
    g.globalAlpha = 0.45 + 0.45 * Math.abs(Math.sin(t * 4 + i * 1.7));
    g.fillRect(snap(rnd(i, 6) * W + Math.sin(t * 1.3 + i) * 16), snap((((rnd(i, 7) * H - t * (30 + a * 50)) % H) + H) % H), size, size);
  }
  g.globalAlpha = 1;
}

/** Rồng nổ liên tiếp nhiều chỗ, mảnh văng ra */
function drawBlast(g, p, q) {
  for (let n = 0; n < 5; n++) {
    const u = (q - n * 0.11) / 0.4;
    if (u < 0 || u > 1) continue;
    const x = p.x - 120 + rnd(n, 40) * 260, y = p.y - 110 + rnd(n, 41) * 220;
    g.globalAlpha = 1 - u * u;
    for (const [f, color] of [[1, "#de4b1e"], [0.72, "#ffbd20"], [0.42, "#fff3a0"]]) {
      const r = (20 + u * 84) * f;
      for (let v = -r; v < r; v += 6) {
        const half = Math.floor(Math.sqrt(r * r - v * v) / 6) * 6;
        box(g, color, x - half, y + v, half * 2, 6);
      }
    }
  }
  g.globalAlpha = 1;
  const u = clamp(q / 1.2), colors = ["#fff3a0", "#ffbd20", "#fc683b", "#5b5266"];
  for (let i = 0; i < 60; i++) {
    const a = i * 2.4, l = Math.sqrt(u) * (60 + rnd(i, 1) * 460);
    box(g, colors[i % 4], p.x + Math.cos(a) * l, p.y + Math.sin(a) * l * 0.8, 40 * (1 - u) * (0.4 + rnd(i, 2)));
  }
}

/** S = trận mô phỏng, dead = số giây từ lúc rồng bị hạ (0 = còn sống) */
export function drawLoadFight(g, S, dead) {
  dead /= PACE;
  const shake = dead > 0 && dead < 0.8 ? Math.sin(dead * 70) * 8 * (1 - dead / 0.8) : 0;
  g.save();
  g.translate(snap(shake), 0);
  g.save();
  g.translate(W / 2, H / 2); g.scale(1.25, 1.25); g.translate(-W / 2, -H / 2);
  g.drawImage(art.map, 0, 0, W, H);
  g.restore();
  g.fillStyle = "rgba(26,14,30,.42)";
  g.fillRect(-20, 0, W + 40, H);
  drawEmbers(g, S.t);
  if (dead < 0.55) drawDragon(g, S, dead);
  for (const b of S.shots) {
    g.save();
    g.translate(snap(b.x), snap(b.y));
    g.rotate(b.a);
    g.fillStyle = "rgba(255,189,32,.55)"; g.fillRect(-30, -3, 18, 6);
    g.fillStyle = "#fff3a0"; g.fillRect(-12, -5, 18, 10);
    g.restore();
  }
  for (const p of S.planes) {
    g.fillStyle = "#ffffff";
    for (let j = 0; j < p.trail.length; j += 3) { g.globalAlpha = 0.4 * (1 - j / TRAIL); g.fillRect(snap(p.trail[j].x) - 4, snap(p.trail[j].y) - 4, 8, 8); }
    g.globalAlpha = 1;
    const a = clamp(p.vy / 900, -0.25, 0.25); // chúc mũi rất nhẹ theo hướng lên xuống
    drawShip(g, silhouette("ship", p.ship, "#141830"), p.x + 22, p.y + 34, a, p.size, 0.3);
    drawShip(g, sprite("ship", p.ship), p.x, p.y, a, p.size);
  }
  for (const f of S.fire) {
    const z = f.big ? 2.7 : 2;
    g.save();
    g.translate(f.x, f.y);
    g.scale(z, z);
    drawFlame(g, { x: 0, y: 0, a: f.a, fl: 1, life: f.life });
    g.restore();
  }
  for (const x of S.sparks) { g.globalAlpha = 1 - x.age / x.life; box(g, x.hot ? "#fff3a0" : "#ffbd20", x.x - x.size / 2, x.y - x.size / 2, x.size); }
  g.globalAlpha = 1;
  if (dead > 0) drawBlast(g, bossAt(S.t), dead);
  g.restore();
}

/* ── Khói → mây ── */
const CW = 230, CH = 130, SHAPES = 4;
const CLOUD = { top: "#ffffff", hi: "#e9f5fb", mid: "#cbe6f2", low: "#9ccbe1" };
const SMOKE = { top: "#a3889a", hi: "#7b6378", mid: "#594660", low: "#3a2c44" };
/** Bậc sáng của từng điểm ảnh, tính một lần cho cả khói lẫn mây (0 = trống) */
const shape = k => cached(`load-shape${k}`, () => {
  const fill = new Uint8Array(CW * CH), tone = new Uint8Array(CW * CH);
  const ball = (cx, cy, r) => {
    for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(CH, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(CW, cx + r); x++) {
      if ((x - cx) ** 2 + ((y - cy) * 1.1) ** 2 < r * r) fill[y * CW + x] = 1;
    }
  };
  for (let i = 0; i < 11; i++) {
    const u = i / 10, up = Math.sin(u * Math.PI);
    ball(26 + u * 178, 82 - up * (22 + rnd(i, k) * 20), 16 + up * 18 + rnd(i, k + 9) * 10);
  }
  for (let i = 0; i < 7; i++) ball(40 + i * 25, 90 + rnd(i, k + 4) * 6, 18 + rnd(i, k + 5) * 8);
  const at = (x, y) => x >= 0 && x < CW && y >= 0 && y < CH && fill[y * CW + x];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (at(x, y)) tone[y * CW + x] = !at(x - 3, y - 9) ? 1 : !at(x + 3, y + 7) ? 4 : !at(x - 5, y - 30) ? 2 : 3;
  return tone;
});
function puff(k, name, colors) {
  return cached(`load-${name}${k}`, () => {
    const [c, g] = makeCanvas(CW, CH), tone = shape(k), pick = [null, colors.top, colors.hi, colors.mid, colors.low];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW;) { // vẽ theo vệt cùng màu cho nhanh
      const v = tone[y * CW + x], x0 = x;
      while (x < CW && tone[y * CW + x] === v) x++;
      if (v) { g.fillStyle = pick[v]; g.fillRect(x0, y, x - x0, 1); }
    }
    return c;
  });
}
/** Dựng sẵn hình khói (gọi lúc tải để khói bung ra không khựng) */
export function warmSmoke() {
  for (let k = 0; k < SHAPES; k++) { puff(k, "smoke", SMOKE); puff(k, "cloud", CLOUD); }
}

/** Các đám mây đủ phủ kín cửa sổ w×h (đơn vị khung), khói bung ra từ (ox, oy) */
export function smokeField(w, h, ox, oy) {
  const list = [], cols = Math.ceil(w / 205) + 2, rows = Math.ceil(h / 116) + 2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = r * cols + c, x = (c - 0.5) * 205 - (r % 2) * 100 + rnd(i, 1) * 50, y = (r - 0.5) * 116 + rnd(i, 2) * 40;
    list.push({ x, y, k: i % SHAPES, from: Math.hypot(x - ox, y - oy), mid: Math.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)) });
  }
  const far = Math.max(...list.map(p => p.from));
  for (const p of list) p.from /= far;
  return { list: list.sort((a, b) => b.from - a.from), w, h, ox, oy }; // xa vẽ trước, gần rồng đè lên trên
}

export const SMOKE_COVER = 1.35 * PACE, SMOKE_HOLD = 0.3, SMOKE_OPEN = 2.7; // giây: phủ kín · chờ màn sau dựng xong · tan ra

/** cover = giây từ lúc rồng nổ, open = giây từ lúc bắt đầu tan */
export function drawSmoke(g, F, cover, open) {
  g.clearRect(0, 0, F.w, F.h);
  cover /= PACE;
  const white = ease(clamp((cover - 0.85) / 0.6)), o = open / SMOKE_OPEN;
  for (const p of F.list) {
    const grow = clamp((cover - 0.3 - p.from * 0.45) / 0.55);
    if (grow <= 0) continue;
    const m = 1 - (1 - grow) ** 3, scale = 0.25 + 0.75 * m, w = snap(CW * 2 * scale), h = snap(CH * 2 * scale);
    const away = ease(clamp((o - Math.min(p.mid, 1.2) * 0.3) / 0.6)), a = Math.atan2(p.y - F.h / 2, (p.x - F.w / 2) * 0.8);
    const x = snap(F.ox + (p.x - F.ox) * m + Math.cos(a) * away * F.w * 0.62 - w / 2);
    const y = snap(F.oy + (p.y - F.oy) * m + Math.sin(a) * away * F.h * 0.82 - h / 2);
    if (x > F.w || y > F.h || x < -w || y < -h) continue;
    g.globalAlpha = away > 0.75 ? (1 - away) * 4 : 1; // đoạn cuối mờ dần, không biến mất đột ngột
    if (white < 1) g.drawImage(puff(p.k, "smoke", SMOKE), x, y, w, h);
    if (white > 0) { g.globalAlpha *= white; g.drawImage(puff(p.k, "cloud", CLOUD), x, y, w, h); }
  }
  g.globalAlpha = 1;
}
