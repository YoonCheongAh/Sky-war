/* ─────────────────────────────────────────────
   Sky War — vẽ (thuần, không React). Luật va chạm, vật phẩm ở skyWarPhysics.js
   Nhìn từ trên xuống, toạ độ thế giới cố định 1280×720; canvas tự scale.
   Mọi thứ vẽ theo lưới điểm ảnh PX×PX cho khớp sprite.
   Bản đồ nằm ở skyWarMaps.js, sprite ở skyWarSprites.js.
───────────────────────────────────────────── */
import { hash, paintPeaks } from "./skyWarPeaks";
import { PX, makeCanvas, cached, sprite, silhouette, fromRows } from "./skyWarSprites";
import { paintTerrain } from "./skyWarTerrain";
import { EMOTE_COLORS, emoteOf } from "./skyWarEmotes";
import { paintCity } from "./skyWarCity";
import { drawScene } from "./skyWarAmbient";
import { W, H, MAX_HP, SHIELD_R, ITEM_TYPES } from "./skyWarPhysics.js";
import { skinImg, skinAlpha, skinScale, skinTint, auraImg, auraGrow, pushTail, drawCosTrail, drawCosBullet } from "./skyWarCosArt";

// luật vật lý nằm ở skyWarPhysics.js (máy chủ dùng chung); xuất lại để chỗ cũ vẫn import từ đây
export * from "./skyWarPhysics.js";

const INK = "#2a2f42";
const snap = v => Math.round(v / PX) * PX;
const wrap = (v, m) => ((v % m) + m) % m;

/* ─────────────────────────────────────────────
   NỀN TĨNH: vẽ 1 lần mỗi bản đồ ở cỡ 640×360, mỗi khung phóng 2 lần
───────────────────────────────────────────── */
const LW = W / PX, LH = H / PX;

/** Nền + núi của một bản đồ (canvas 640×360) */
export function mapLayer(map) {
  return cached(`map-${map.id}`, () => {
    const [canvas, g] = makeCanvas(LW, LH);
    const ground = map.streets ? paintCity(g, map) : paintTerrain(g, map);
    paintPeaks(g, map, LW, LH, PX);
    return { canvas, ...ground };
  });
}

export function drawMap(g, map, t, calm) {
  drawScene(g, map, mapLayer(map), t, calm);
}

/* ─────────────────────────────────────────────
   MÂY & THỜI TIẾT (không trạng thái: vị trí suy ra từ thời gian)
───────────────────────────────────────────── */
const CLOUD_W = 96, CLOUD_H = 40;
const CLOUD_SHAPES = [
  [[18, 22, 13], [36, 18, 15], [55, 21, 13], [68, 25, 8]],
  [[14, 24, 10], [30, 18, 13], [44, 24, 12]],
  [[16, 18, 12], [34, 23, 13], [52, 18, 14], [70, 22, 11], [84, 26, 7]],
];
function cloudSprite(k, color, shade) {
  return cached(`cloud${k}${color}${shade}`, () => {
    const [c, g] = makeCanvas(CLOUD_W, CLOUD_H);
    const inside = (x, y) => CLOUD_SHAPES[k].some(([cx, cy, r]) => Math.hypot(x - cx, (y - cy) * 1.15) < r);
    for (let y = 0; y < CLOUD_H; y++) {
      for (let x = 0; x < CLOUD_W; x++) {
        if (!inside(x, y)) continue;
        g.fillStyle = inside(x - 1, y + 4) ? color : shade;
        g.fillRect(x, y, 1, 1);
      }
    }
    return c;
  });
}

/** Mây bay thấp hơn máy bay, có bóng trên mặt đất */
export function drawClouds(g, map, t) {
  const cl = map.theme.clouds;
  const w = CLOUD_W * PX, h = CLOUD_H * PX;
  for (const shadow of [true, false]) {
    g.globalAlpha = shadow ? 0.1 : cl.alpha;
    for (let i = 0; i < cl.count; i++) {
      const x = snap(wrap(hash(i, 2) * (W + 240) + t * (6 + hash(i, 1) * 12), W + 240) - 200);
      const y = snap(((i + hash(i, 3) * 0.7) / cl.count) * H - 30);
      const k = i % CLOUD_SHAPES.length;
      if (shadow) g.drawImage(cloudSprite(k, INK, INK), x + 36, y + 52, w, h);
      else g.drawImage(cloudSprite(k, cl.color, cl.shade), x, y, w, h);
    }
  }
  g.globalAlpha = 1;
}

export function drawWeather(g, map, t, calm) {
  const w = map.theme.weather;
  if (!w || calm) return;
  g.fillStyle = w.color;
  for (let i = 0; i < w.count; i++) {
    const a = hash(i, 5), b = hash(i, 6), c = hash(i, 7);
    let x, y, alpha;
    let sw = a > 0.7 ? 4 : 2, sh = sw;
    if (w.kind === "snow") {
      x = b * W + t * (14 + a * 22) + Math.sin(t * 0.9 + i) * 12;
      y = c * H + t * (28 + a * 46);
      alpha = 0.6 + a * 0.4;
    } else if (w.kind === "dust") {
      x = b * W + t * (90 + a * 130);
      y = c * H + Math.sin(t * 0.6 + i) * 10;
      sw = 6 + Math.floor(a * 4) * 2;
      sh = 2;
      alpha = 0.3 + b * 0.3;
    } else if (w.kind === "ember") { // tàn lửa bốc lên, lắc lư, lập loè
      x = b * W + Math.sin(t * 1.3 + i) * 16 + t * 6;
      y = c * H - t * (30 + a * 50);
      sw = sh = a > 0.75 ? 4 : 2;
      alpha = 0.45 + 0.45 * Math.abs(Math.sin(t * 4 + i * 1.7));
    } else if (w.kind === "rain") {
      x = b * W - t * 60;
      y = c * H + t * (420 + a * 160);
      sw = 2;
      sh = 10 + Math.floor(a * 4) * 2;
      alpha = 0.14 + b * 0.2;
    } else {
      x = b * W + t * (8 + a * 14);
      y = c * H - t * (5 + b * 8);
      alpha = Math.sin(t * 3 + i) > 0 ? 0.75 : 0.35;
    }
    g.globalAlpha = alpha;
    g.fillRect(snap(wrap(x, W)), snap(wrap(y, H)), sw, sh);
  }
  g.globalAlpha = 1;
}

/* ─────────────────────────────────────────────
   HÌNH CƠ BẢN THEO LƯỚI ĐIỂM ẢNH
───────────────────────────────────────────── */
/** Vòng tròn ghép từ các ô vuông; gap > 0 → nét đứt, spin = số ô đã xoay */
function pixelRing(g, x, y, r, size, color, gap = 0, spin = 0) {
  g.fillStyle = color;
  const n = Math.max(8, Math.round((Math.PI * 2 * r) / size));
  for (let i = 0; i < n; i++) {
    if (gap && (i + Math.floor(spin)) % (gap * 3) < gap) continue;
    const a = (i / n) * Math.PI * 2;
    g.fillRect(snap(x + Math.cos(a) * r) - size / 2, snap(y + Math.sin(a) * r) - size / 2, size, size);
  }
}

/** Vùng ngoài bo phủ tím, viền bo nhấp nháy, dấu tròn ở điểm co cuối cùng */
export function drawZone(g, z, t, calm) {
  if (!z || z.phase === "wait") return;
  if (z.phase !== "warn") {
    const step = 4;
    g.fillStyle = "rgba(94,38,150,0.45)";
    for (let y = 0; y < H; y += step) {
      const dy = y + step / 2 - z.y;
      const half = Math.abs(dy) < z.r ? Math.round(Math.sqrt(z.r * z.r - dy * dy) / step) * step : 0;
      if (!half) { g.fillRect(0, y, W, step); continue; }
      const x0 = Math.round(z.x / step) * step - half, x1 = x0 + half * 2;
      if (x0 > 0) g.fillRect(0, y, x0, step);
      if (x1 < W) g.fillRect(x1, y, W - x1, step);
    }
    if (z.r > 4) {
      pixelRing(g, z.x, z.y, z.r + 4, 6, INK);
      pixelRing(g, z.x, z.y, z.r, 6, calm || t % 0.6 < 0.3 ? "#e9c8ff" : "#b06bff");
    }
  }
  if (z.r > 50) {
    pixelRing(g, z.x, z.y, 24, 4, INK);
    pixelRing(g, z.x, z.y, calm ? 18 : 14 + (t * 12) % 8, 4, "#e9c8ff", 2, calm ? 0 : t * 8);
  }
}

function drawDisc(g, x, y, r, color, alpha) {
  const img = cached(`disc${r}${color}`, () => {
    const [c, d] = makeCanvas(r * 2, r * 2);
    d.fillStyle = color;
    for (let j = 0; j < r * 2; j++) {
      for (let i = 0; i < r * 2; i++) if (Math.hypot(i + 0.5 - r, j + 0.5 - r) < r) d.fillRect(i, j, 1, 1);
    }
    return c;
  });
  g.globalAlpha = alpha;
  g.drawImage(img, snap(x) - r * PX, snap(y) - r * PX, r * 2 * PX, r * 2 * PX);
  g.globalAlpha = 1;
}

/* ─────────────────────────────────────────────
   MÁY BAY
───────────────────────────────────────────── */
/** Lưu hai vệt khí sau đầu cánh (gọi mỗi khung) */
export function pushTrail(p, dt) {
  p.trail = p.trail || [];
  p.trailT = (p.trailT || 0) + dt;
  if (p.trailT < 0.035) return;
  p.trailT = 0;
  const c = Math.cos(p.a), s = Math.sin(p.a);
  p.trail.push([p.x - c * 10 - s * 26, p.y - s * 10 + c * 26, p.x - c * 10 + s * 26, p.y - s * 10 - c * 26]);
  if (p.trail.length > 14) p.trail.shift();
  pushTail(p, p.x - c * 26, p.y - s * 26); // đuôi máy bay: vệt bay của trang phục
}

/** Xoá vệt khí lẫn vệt bay trang phục: lúc nổ, hồi sinh, tàng hình (không thì vệt đứng khựng ở chỗ cũ) */
export function clearTrail(p) { p.trail = []; p.tail = []; }

/** Vệt của người chơi: vệt bay trang phục thay vệt khí mặc định; Rồng lửa / Bóng ma còn tàn lửa, khói ma */
export function drawPlaneTrail(g, p, col, rgb, t, alpha = 1) {
  if (col.trail || col.skin === "dragon" || col.skin === "ghost") drawCosTrail(g, p, col, t, alpha);
  if (!col.trail) drawTrail(g, p, rgb);
}

export function drawTrail(g, p, rgb) {
  const tr = p.trail;
  if (!tr || tr.length < 2) return;
  tr.forEach(([x1, y1, x2, y2], i) => {
    const k = (i + 1) / tr.length;
    const s = k > 0.6 ? 4 : 2;
    g.fillStyle = `rgba(${rgb},${k * 0.55})`;
    g.fillRect(snap(x1) - s / 2, snap(y1) - s / 2, s, s);
    g.fillRect(snap(x2) - s / 2, snap(y2) - s / 2, s, s);
  });
}

/** size: ảnh to gấp bao nhiêu lần khung 64 đơn vị của sprite */
function blitShip(g, img, x, y, a, size) {
  const k = 32 * size;
  g.save();
  g.translate(x, y);
  g.rotate(a + Math.PI / 2); // sprite gốc hướng lên
  g.drawImage(img, -k, -k, k * 2, k * 2);
  g.restore();
}

/** Bóng máy bay trên mặt đất, lệch xuống phải cho cảm giác độ cao */
export function drawShadow(g, p, colors, alpha = 1, t = 0) {
  g.globalAlpha = 0.25 * alpha;
  blitShip(g, skinTint(colors.ship, colors.skin, t, "#141830"), p.x + 14, p.y + 20, p.a, skinScale(colors.ship, colors.skin));
  g.globalAlpha = 1;
}

/** alpha = độ rõ khi tàng hình (0 = mất hẳn, chỉ lộ ra lúc nháy trắng vì trúng đòn) */
export function drawPlane(g, p, colors, t, alpha = 1) {
  const skin = colors.skin && skinImg(colors.ship, colors.skin, t), size = skinScale(colors.ship, colors.skin);
  if (alpha > 0 && skin) {
    // mặc trang phục: bộ sơn giữ nguyên màu; trận đông người thêm viền màu phe mảnh ngoài thân.
    // Thiếu màu thì không vẽ viền (canvas sẽ tô đen: lỗi viền đen ở khung xem trước cửa hàng)
    if (colors.aura && colors.body) {
      g.globalAlpha = alpha;
      blitShip(g, auraImg(colors.ship, colors.skin, t, colors.body), p.x, p.y, p.a, size * auraGrow(colors.skin));
    }
    g.globalAlpha = alpha * skinAlpha(colors.skin, t);
    blitShip(g, skin, p.x, p.y, p.a, size);
    g.globalAlpha = 1;
  } else if (alpha > 0) {
    g.globalAlpha = alpha;
    blitShip(g, sprite("ship", colors.ship), p.x, p.y, p.a, size);
    g.globalAlpha = 1;
  }
  // nháy trắng khi trúng đạn
  if (p.flash > 0) {
    g.globalAlpha = Math.min(1, p.flash) * 0.9;
    blitShip(g, skinTint(colors.ship, colors.skin, t, "#ffffff"), p.x, p.y, p.a, size);
    g.globalAlpha = 1;
  }
  // khiên: p.sh = độ bền còn lại (0..1), khiên yếu thì mờ dần
  if (p.sh > 0 && alpha > 0) {
    const k = (0.45 + 0.55 * Math.min(1, p.sh)) * alpha;
    drawDisc(g, p.x, p.y, 20, "#2cc5f6", 0.22 * k);
    g.globalAlpha = k;
    pixelRing(g, p.x, p.y, SHIELD_R, 4, "#11a5d4");
    pixelRing(g, p.x, p.y, 39, 4, "#d8f6ff", 4, t * 16);
    g.globalAlpha = 1;
  }
}

/** Mặt cảm xúc trong ô thoại bên cạnh máy bay */
export function drawEmote(g, p, now) {
  const e = emoteOf(p, now);
  if (!e) return;
  const left = p.x > W - 90; // sát mép phải thì nhảy sang trái
  const hop = e.age < 160 ? 6 : e.age < 260 ? -2 : 0;
  const x = snap(left ? p.x - 74 : p.x + 32), y = snap(Math.max(4, Math.min(H - 50, p.y - 40))) + hop;
  for (const [color, o] of [[INK, 2], ["#ffffff", 0]]) {
    g.fillStyle = color;
    g.fillRect(x - o, y + 2 - o, 42 + o * 2, 38 + o * 2);
    g.fillRect(x + 2 - o, y - o, 38 + o * 2, 42 + o * 2);
    g.fillRect(left ? x + 40 - o : x - 4 - o, y + 26 - o, 6 + o * 2, 6 + o * 2);
  }
  g.drawImage(fromRows(`emote${e.code}`, e.rows, EMOTE_COLORS), x + 4, y + 4, 33, 33);
}

/** team = đang chia phe: khung máu viền thêm màu phe (cũng là màu máy bay).
 *  enemy = máy bay địch (quái, mục tiêu tập bắn, người chơi phe kia): thanh máu luôn đỏ */
export function drawPlaneLabel(g, p, name, colors, isMe, team, enemy = false) {
  const w = 48;
  const below = p.y < 78; // sát mép trên thì đưa nhãn xuống dưới máy bay
  const x = snap(Math.max(6, Math.min(W - w - 6, p.x - w / 2)));
  const y = snap(below ? p.y + 46 : p.y - 50);
  const max = p.maxHp ?? MAX_HP;
  const pct = Math.max(0, Math.min(1, (p.hp ?? max) / max));
  const fill = Math.max(2, snap(w * pct));
  g.fillStyle = INK;
  if (team) {
    g.fillRect(x - 6, y - 6, w + 12, 18);
    g.fillStyle = colors.body;
    g.fillRect(x - 4, y - 4, w + 8, 14);
    g.fillStyle = INK;
  }
  g.fillRect(x - 2, y - 2, w + 4, 10);
  g.fillStyle = enemy ? "#ff3b3b" : pct > 0.5 ? "#b6d53c" : pct > 0.25 ? "#ffbd20" : "#fc683b";
  g.fillRect(x, y, fill, 6);
  g.fillStyle = "rgba(255,255,255,0.45)";
  g.fillRect(x, y, fill, 2);
  g.font = "19px 'Pixelify Sans VN', monospace";
  g.textAlign = "center";
  g.lineWidth = 5;
  g.lineJoin = "round";
  g.strokeStyle = INK;
  // giữ chữ trong khung khi máy bay sát mép màn hình
  const half = g.measureText(name).width / 2 + 4;
  const tx = Math.max(half, Math.min(W - half, p.x));
  const ty = below ? y + (team ? 28 : 24) : y - (team ? 11 : 7);
  g.strokeText(name, tx, ty);
  g.fillStyle = isMe ? "#fff" : colors.light;
  g.fillText(name, tx, ty);
  if (!isMe) return;
  // mũi tên vàng chỉ vào máy bay của mình
  const ay = snap(below ? ty + 8 : ty - 30);
  for (const [c, o] of [[INK, 2], ["#ffbd20", 0]]) {
    g.fillStyle = c;
    for (let i = 0; i < 4; i++) {
      const hw = 8 - i * 2;
      g.fillRect(snap(tx) - hw - o, ay + (below ? 6 - i * 2 : i * 2) - o, hw * 2 + o * 2, 2 + o * 2);
    }
  }
}

/* ─────────────────────────────────────────────
   ĐẠN, VẬT PHẨM, TÂM NGẮM
───────────────────────────────────────────── */
const BULLET_ROWS = [
  "..oo..",
  ".owwo.",
  "ocwwco",
  "ocwwco",
  "ocwwco",
  "ocwwco",
  "occcco",
  "occcco",
  "odccdo",
  "oddddo",
  ".oooo.",
];
export function drawBullet(g, b, colors) {
  const { body, dark, skin } = colors;
  if (skin && drawCosBullet(g, b, skin, body)) return;
  const img = fromRows(`bullet${body}`, BULLET_ROWS, { o: INK, w: "#ffffff", c: body, d: dark });
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.a + Math.PI / 2);
  g.drawImage(img, -6, -8, 12, 22);
  g.restore();
}

export function drawMissile(g, m) {
  const { rows, colors } = ITEM_TYPES.missile;
  g.save();
  g.translate(m.x, m.y);
  g.rotate(m.a + Math.PI / 2);
  g.drawImage(fromRows("item-missile", rows, colors), -16, -16, 32, 32);
  g.restore();
}

/** Khung khoá mục tiêu: bốn góc vuông. hot = tên lửa đang bám, nhấp nháy */
export function drawLock(g, p, t, hot) {
  if (hot && Math.floor(t * 8) % 2) return;
  const r = 34, c = hot ? "#ff4f4f" : "#ffffff";
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = snap(p.x + sx * r), y = snap(p.y + sy * r);
    for (const [w, h, col] of [[14, 8, INK], [8, 14, INK], [12, 4, c], [4, 12, c]]) {
      const o = col === INK ? 2 : 0;
      g.fillStyle = col;
      g.fillRect(sx < 0 ? x - o : x - w + o, sy < 0 ? y - o : y - h + o, w, h);
    }
  }
}

export function drawItem(g, it, t, now) {
  const info = ITEM_TYPES[it.type];
  const img = info.rows ? fromRows(`item-${it.type}`, info.rows, info.colors) : sprite("tile", info.tile);
  const y = it.y + Math.sin(t * 3 + it.x) * 5;
  // sắp biến mất → nhấp nháy
  const dim = it.despawnAt - now < 3000 && Math.floor(now / 140) % 2;
  g.globalAlpha = 0.25;
  if (info.rows) drawDisc(g, it.x + 6, it.y + 14, 5, "#141830", 0.25);
  else g.drawImage(silhouette("tile", info.tile, "#141830"), snap(it.x) - 10, snap(it.y) - 2, 32, 32);
  drawDisc(g, it.x, y, 13, "#ffffff", dim ? 0.15 : 0.45);
  g.globalAlpha = dim ? 0.35 : 1;
  pixelRing(g, it.x, y, 28, 4, INK);
  pixelRing(g, it.x, y, 26, 4, info.color, 3, t * 10);
  g.drawImage(img, snap(it.x) - 16, snap(y) - 16, 32, 32);
  g.globalAlpha = 1;
}

/** hit: vừa bắn trúng → tâm ngắm chớp đỏ */
export function drawCrosshair(g, x, y, hit = false) {
  const ink = silhouette("tile", 27, INK);
  const cx = Math.round(x) - 16, cy = Math.round(y) - 16;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.drawImage(ink, cx + dx, cy + dy, 32, 32);
  g.drawImage(hit ? silhouette("tile", 27, "#ff3b2f") : sprite("tile", 27), cx, cy, 32, 32);
}

/* ─────────────────────────────────────────────
   HẠT HIỆU ỨNG: toàn ô vuông
   k: undefined (mảnh vụn), "glow" (lửa, co lại dần), "ring" (sóng nổ),
      "smoke" (khói nở ra), "boom" (4 khung hình nổ của bộ sprite)
───────────────────────────────────────────── */
const BOOM = [5, 6, 7, 8];
export function drawParticles(g, parts) {
  for (const p of parts) {
    const a = Math.max(0, Math.min(1, p.life));
    const age = 1 - a;
    if (p.k === "boom") {
      const s = 16 * p.s;
      g.globalAlpha = 1;
      g.drawImage(sprite("tile", BOOM[Math.min(3, Math.floor(age * 4))]), snap(p.x - s / 2), snap(p.y - s / 2), s, s);
    } else if (p.k === "ring") {
      g.globalAlpha = a;
      pixelRing(g, p.x, p.y, p.s + age * p.grow, a > 0.5 ? 6 : 4, p.c, a > 0.5 ? 0 : 2);
    } else {
      const k = p.k === "smoke" ? 1 + age * 1.6 : p.k === "glow" ? 0.4 + a * 0.9 : 1;
      const s = Math.max(PX, snap(p.s * 2 * k));
      // khói tan theo nấc thay vì mờ mượt
      g.globalAlpha = p.k === "smoke" ? Math.ceil(a * 4) / 6 : a > 0.25 ? 1 : 0.6;
      g.fillStyle = p.c;
      g.fillRect(snap(p.x) - s / 2, snap(p.y) - s / 2, s, s);
    }
  }
  g.globalAlpha = 1;
}

const rand = (a, b) => a + Math.random() * (b - a);
function radial(parts, x, y, n, mk) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const p = mk(i);
    parts.push({ x, y, vx: Math.cos(a) * p.v, vy: Math.sin(a) * p.v, life: 1, ...p });
  }
}

export function burst(parts, x, y, n, colors, speed = 180, size = 3) {
  radial(parts, x, y, n, i => ({ v: speed * rand(0.3, 1.3), s: size * rand(0.5, 1.3), c: colors[i % colors.length], fade: 1.9 }));
}

/** Vụ nổ nhiều lớp: khói, lửa, mảnh vỡ, sóng xung kích, khung hình nổ */
export function explode(parts, x, y, scale = 1) {
  radial(parts, x, y, Math.round(10 * scale), i => ({
    k: "smoke", v: rand(20, 80), s: rand(4, 8) * scale, c: i % 2 ? "#434a5f" : "#757b9a", fade: 0.8,
  }));
  radial(parts, x, y, Math.round(16 * scale), i => ({
    k: "glow", v: rand(40, 190) * scale, s: rand(4, 8) * scale, c: ["#ffffff", "#ffbd20", "#fc683b", "#de4b1e"][i % 4], fade: 1.7,
  }));
  radial(parts, x, y, Math.round(10 * scale), i => ({ v: rand(160, 360), s: rand(2, 3.5), c: i % 2 ? "#434a5f" : "#afb3c5", fade: 1.2 }));
  parts.push({ k: "ring", x, y, vx: 0, vy: 0, life: 1, fade: 2.6, s: 10, grow: 80 * scale, c: "#fff3c4" });
  parts.push({ k: "boom", x, y, vx: 0, vy: 0, life: 1, fade: 2.8, s: 6 * scale });
}

/** Chớp lửa đầu nòng */
export function muzzleFlash(parts, x, y, a, color) {
  parts.push({ k: "boom", x, y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 1, s: 1.5, fade: 11 });
  for (let i = 0; i < 3; i++) {
    const d = a + rand(-0.5, 0.5);
    parts.push({ x, y, vx: Math.cos(d) * 240, vy: Math.sin(d) * 240, life: 1, s: 1.5, c: color, fade: 6 });
  }
}

/** Tia lửa khi đạn trúng */
export function hitSparks(parts, x, y) {
  parts.push({ k: "boom", x, y, vx: 0, vy: 0, life: 1, s: 2, fade: 5 });
  radial(parts, x, y, 7, i => ({ v: rand(120, 260), s: 1.6, c: i % 2 ? "#ffbd20" : "#ffffff", fade: 3 }));
}

export function stepParticles(parts, dt) {
  const drag = Math.max(0, 1 - dt * 2.2);
  for (const p of parts) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.life -= dt * (p.fade ?? 1.3);
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
  if (parts.length > 900) parts.splice(0, parts.length - 900);
}

/* ── Phòng tập: mục tiêu bay theo quỹ đạo cố định, không bắn lại ── */
const TARGET_SHIPS = [13, 12, 15]; // bản xám của máy bay người chơi
export const TARGET_COLORS = { body: "#afb3c5", dark: "#757b9a", light: "#dce1e7", label: "Mục tiêu", ship: 13 };
export function makeTargets(map) {
  return map.targets.map((p, i) => ({
    id: i, ...p, ship: TARGET_SHIPS[i % TARGET_SHIPS.length],
    colors: { ...TARGET_COLORS, ship: TARGET_SHIPS[i % TARGET_SHIPS.length] },
    x: p.cx, y: p.cy, a: 0, hp: MAX_HP, alive: true, respawnAt: 0, flash: 0,
  }));
}
export function stepTarget(d, t, dt) {
  const k = t + d.ph;
  const nx = d.cx + Math.sin(k * d.f1) * d.ax;
  const ny = d.cy + Math.sin(k * d.f2) * d.ay;
  if (dt > 0) d.a = Math.atan2(ny - d.y, nx - d.x);
  d.x = nx; d.y = ny;
  d.flash = Math.max(0, d.flash - dt * 5);
}
