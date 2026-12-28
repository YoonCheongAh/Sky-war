/* ─────────────────────────────────────────────
   Sky War: toà nhà pixel trên đảo sảnh và phần chuyển động (máy bay lượn, khói, khinh khí cầu).
   Mỗi toà vẽ một lần ra canvas nhỏ (1 điểm ảnh = 2 đơn vị thế giới), có viền mực,
   thêm bản viền vàng khi rê chuột vào. Nhìn chéo từ trên xuống, nắng chiếu từ trái.
───────────────────────────────────────────── */
import { makeCanvas, sprite, silhouette, cached, fromRows } from "../skyWarSprites";
import { drawScene } from "../skyWarAmbient";
import { mapLayer, drawClouds, drawPlane, drawShadow } from "../skyWarEngine";
import { BUILDINGS, HUB_MAP, PROPS } from "./hubMap";

const INK = "#2a2f42";
const HOVER = "#ffe39a";
const hash = (x, y) => {
  let h = Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 0;
  h ^= h >>> 13;
  return (Math.imul(h, 2246822519) >>> 0) / 4294967296;
};

/* ── Bộ vẽ điểm ảnh ── */
function painter(w, h) {
  const [c, g] = makeCanvas(w, h);
  const P = (x, y, pw = 1, ph = 1, col = INK) => {
    if (!col || pw <= 0 || ph <= 0) return;
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(pw), Math.round(ph));
  };
  /** elip tô theo hàm màu fn(u, v, x, y) với u, v ∈ [-1, 1] */
  const ell = (cx, cy, rx, ry, fn) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1) continue;
        P(x, y, 1, 1, typeof fn === "function" ? fn(u, v, x, y) : fn);
      }
    }
  };
  /** khối trụ đứng: mặt bên sáng trái tối phải, nắp trên màu riêng */
  const cylinder = (cx, gy, rx, ry, height, side, cap, band) => {
    for (let k = 0; k <= height; k++) {
      const pal = band?.(k) ?? side;
      ell(cx, gy - k, rx, ry, u => (u < -0.55 ? pal[0] : u > 0.45 ? pal[2] : pal[1]));
    }
    if (cap) ell(cx, gy - height, rx, ry, cap);
  };
  /** nón: đáy elip ở baseY, đỉnh cao `height` */
  const cone = (cx, baseY, rx, ry, height, pal) => {
    ell(cx, baseY, rx, ry, u => (u < -0.4 ? pal[0] : u > 0.35 ? pal[2] : pal[1]));
    for (let j = 0; j < height; j++) {
      const half = rx * (j / height);
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        const u = half ? (x - cx) / half : 0;
        P(x, baseY - height + j, 1, 1, u < -0.4 ? pal[0] : u > 0.35 ? pal[2] : pal[1]);
      }
    }
  };
  return { c, g, P, ell, cylinder, cone };
}

/** Viền quanh hình (theo kênh alpha), dày `t` điểm ảnh */
function outlined(src, color, t = 1) {
  const [c, g] = makeCanvas(src.width + t * 2, src.height + t * 2);
  const [m, mg] = makeCanvas(src.width, src.height);
  mg.drawImage(src, 0, 0);
  mg.globalCompositeOperation = "source-in";
  mg.fillStyle = color;
  mg.fillRect(0, 0, m.width, m.height);
  for (let dy = -t; dy <= t; dy++) for (let dx = -t; dx <= t; dx++) if (Math.abs(dx) + Math.abs(dy) <= t + (t > 1 ? 1 : 0)) g.drawImage(m, t + dx, t + dy);
  g.drawImage(src, t, t);
  return c;
}

/* ── Chữ số 3×5 cho bục xếp hạng ── */
const DIGITS = { 1: [".#.", "##.", ".#.", ".#.", "###"], 2: ["##.", "..#", ".#.", "#..", "###"], 3: ["##.", "..#", ".#.", "..#", "##."] };
const digit = (P, n, x, y, col) => DIGITS[n].forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "#") P(x + i, y + j, 1, 1, col); }));

const TROPHY = [
  "...oooooooo...", ".oooywyyydooo.", "oyyoywyyydoyyo", "oy.oywyyydo.yo", "oyooywyyydooyo", ".oyoywyyydoyo.", "..ooywyyydoo..",
  "....oyyydo....", ".....oydo.....", ".....oydo.....", "....oyyydo....", "...oobbbboo...", "...obbbbbbo...", "...oooooooo...",
];
const TROPHY_C = { o: INK, y: "#ffbd20", w: "#fff3c4", d: "#e2a106", b: "#b47253" };

/* ── Các toà nhà. Mỗi hàm trả { c, fx, fy }: fx, fy = điểm chân (giữa mép dưới mặt trước) ── */
const ART = {
  arena() {
    const { c, P, ell, cylinder } = painter(104, 76);
    const cx = 52, gy = 56, rx = 46, ry = 16, H = 15;
    cylinder(cx, gy, rx, ry, H, ["#f3dfb6", "#e2c595", "#bf9a6c"]);
    // vòm cửa quanh thân
    for (let k = 0; k < 13; k++) {
      const x0 = cx - rx + 5 + k * 7;
      if (Math.abs(x0 - cx) < 6 || x0 > cx + rx - 4) continue;
      const u = (x0 - cx) / rx, yb = gy + ry * Math.sqrt(1 - u * u);
      P(x0 - 1, yb - 11, 3, 7, "#6b4a3c");
      P(x0, yb - 12, 1, 1, "#6b4a3c");
      P(x0 + 2, yb - 11, 1, 7, "#bf9a6c");
    }
    // vành trên, các tầng ghế có khán giả, sân cát ở giữa
    ell(cx, gy - H, rx, ry, "#fbecc8");
    const crowd = ["#ff7fb0", "#ffbd20", "#2cc5f6", "#ffffff", "#b6d53c", "#fc683b"];
    for (let s = 0; s < 7; s++) {
      ell(cx, gy - H + 1 + s, rx - 4 - s * 2.3, ry - 3 - s * 1.1, (u, v, x, y) =>
        (hash(x, y) > 0.72 ? crowd[Math.floor(hash(y, x) * crowd.length)] : s % 2 ? "#9c574c" : "#c96f4f"));
    }
    ell(cx, gy - H + 9, 24, 6.5, (u, v, x) => (u * u + v * v > 0.78 ? "#cfae6c" : x === cx ? "#fff3d6" : "#e8cf8f"));
    // cổng chính và băng rôn
    P(cx - 4, gy + ry - 15, 9, 6, "#c8453f");
    P(cx - 2, gy + ry - 13, 5, 2, "#ffbd20");
    P(cx - 3, gy + ry - 9, 7, 9, "#3a2d2a");
    P(cx - 2, gy + ry - 10, 5, 1, "#3a2d2a");
    // cờ trên vành
    const flags = [[cx - rx + 2, gy - H, "#c8453f"], [cx + rx - 3, gy - H, "#2cc5f6"], [cx - 24, gy - H - ry + 2, "#ffbd20"], [cx + 24, gy - H - ry + 2, "#b6d53c"], [cx, gy - H - ry, "#ffffff"]];
    for (const [x, y, col] of flags) {
      P(x, y - 10, 1, 10, "#5b3b34");
      P(x + 1, y - 10, 5, 3, col);
      P(x + 1, y - 7, 3, 1, col);
    }
    return { c, fx: cx, fy: gy + ry };
  },

  rank() {
    const { c, P, cylinder, cone } = painter(48, 106);
    const cx = 24, gy = 98;
    cylinder(cx, gy, 18, 6, 5, ["#d9c39a", "#c4aa7c", "#9c8460"], "#eadbb8");
    const ty = gy - 5, H = 52;
    const gold = ["#ffd75a", "#ffbd20", "#c98a12"];
    cylinder(cx, ty, 11, 4, H, ["#fbf4e2", "#e8dcc0", "#bfae8c"], null, k => (k % 13 > 10 ? gold : null));
    for (const k of [8, 21, 34]) { // cửa sổ
      const y = ty + 4 - k;
      P(cx, y - 3, 1, 3, "#3c4274");
      P(cx - 6, y - 2, 1, 2, "#3c4274");
      P(cx + 6, y - 2, 1, 2, "#3c4274");
    }
    // cờ hiệu tím treo trước tháp, có cúp
    const by = ty + 4 - 50;
    P(cx - 3, by, 7, 13, "#6a3fa0");
    P(cx - 3, by + 13, 3, 1, "#6a3fa0");
    P(cx + 1, by + 13, 3, 1, "#6a3fa0");
    P(cx - 2, by + 3, 5, 2, "#ffbd20");
    P(cx - 1, by + 5, 3, 2, "#ffbd20");
    P(cx, by + 7, 1, 2, "#ffbd20");
    P(cx - 1, by + 9, 3, 1, "#ffbd20");
    // lỗ châu mai, mái nón đỏ, ngôi sao trên đỉnh
    const top = ty - H;
    cylinder(cx, top, 14, 5, 4, ["#f3dfb6", "#e2c595", "#bf9a6c"], "#fbecc8");
    for (let x = cx - 13; x <= cx + 12; x += 3) {
      const u = (x - cx) / 14, fy = top - 4 + 5 * Math.sqrt(Math.max(0, 1 - u * u));
      P(x, fy - 2, 2, 2, "#e2c595");
    }
    const roofBase = top - 6;
    cone(cx, roofBase, 13, 4, 22, ["#e86a5a", "#c8453f", "#8f2f2f"]);
    P(cx, roofBase - 26, 1, 4, "#ffbd20");
    P(cx - 1, roofBase - 25, 3, 1, "#ffd75a");
    P(cx + 1, roofBase - 30, 5, 3, "#ffbd20");
    P(cx, roofBase - 30, 1, 4, "#5b3b34");
    return { c, fx: cx, fy: gy + 6 };
  },

  podium() {
    const { c, P } = painter(60, 64);
    const yb = 58;
    P(4, yb, 52, 4, "#cdb48a");
    P(4, yb - 1, 52, 1, "#eadbb8");
    const block = (x, w, h, [front, top, side], n) => {
      P(x, yb - h - 4, w, 4, top);
      P(x, yb - h, w, h, front);
      P(x + w - 2, yb - h, 2, h, side);
      digit(P, n, x + (w >> 1) - 2, yb - h + 2, INK);
    };
    block(8, 14, 10, ["#b8bfd1", "#e3e8f2", "#8d95ab"], 2);
    block(38, 14, 7, ["#b47253", "#e0a07a", "#8a5238"], 3);
    block(22, 16, 15, ["#e2a106", "#ffd75a", "#b07a0c"], 1);
    TROPHY.forEach((row, j) => [...row].forEach((ch, i) => { if (TROPHY_C[ch]) P(23 + i, yb - 15 - 4 - 14 + j, 1, 1, TROPHY_C[ch]); }));
    for (const [x, col] of [[3, "#c8453f"], [55, "#2cc5f6"]]) {
      P(x, yb - 24, 1, 24, "#5b3b34");
      P(x + (x > 30 ? -5 : 1), yb - 24, 5, 3, col);
    }
    return { c, fx: 30, fy: yb + 2 };
  },

  hangar() {
    const { c, g, P, ell } = painter(96, 64);
    const cx = 48, yb = 58, half = 29, D = 16;
    const hf = x => 11 + Math.round(7 * Math.sqrt(Math.max(0, 1 - ((x - cx) / (half + 1)) ** 2)));
    for (let x = cx - half; x < cx + half; x++) {
      const top = yb - hf(x);
      for (let j = 1; j <= D; j++) { // mái tôn cong, có gân
        const k = j / D;
        P(x, top - j, 1, 1, (x - cx) % 4 === 0 ? "#5f7a52" : x < cx - 14 ? (k > 0.5 ? "#b2cf98" : "#9fbc86") : k > 0.55 ? "#9fbc86" : k > 0.25 ? "#86a26f" : "#6f8b5c");
      }
      P(x, top, 1, 1, "#4e6544");
      P(x, top + 1, 1, hf(x) - 1, x > cx + 18 ? "#c9bea2" : "#e9e0c8");
    }
    // cửa vòm, máy bay đang đậu thò mũi ra
    for (let x = cx - 15; x < cx + 15; x++) {
      const dh = 10 + Math.round(4 * Math.sqrt(Math.max(0, 1 - ((x - cx) / 15.5) ** 2)));
      P(x, yb - dh, 1, dh, "#2e3350");
    }
    g.save();
    g.translate(cx, yb - 5);
    g.rotate(Math.PI);
    g.drawImage(sprite("ship", 1), -10, -10, 20, 20);
    g.restore();
    P(cx - 16, yb - 1, 32, 1, "#ffbd20");
    // ống gió và bia tập bắn
    P(cx + 36, yb - 24, 1, 24, "#8a8fb5");
    P(cx + 37, yb - 24, 6, 3, "#fc683b");
    P(cx + 39, yb - 24, 2, 3, "#ffffff");
    P(cx - 40, yb - 7, 1, 7, "#5b3b34");
    P(cx - 34, yb - 7, 1, 7, "#5b3b34");
    ell(cx - 37, yb - 13, 6, 6, (u, v) => { const r = Math.hypot(u, v); return r < 0.34 ? "#de4b1e" : r < 0.68 ? "#ffffff" : "#de4b1e"; });
    return { c, fx: cx, fy: yb };
  },

  workshop() {
    const { c, P, ell } = painter(96, 74);
    const cx = 48, yb = 68, half = 26, H = 18, D = 8;
    // mặt bên và mái
    for (let i = 1; i <= D; i++) P(cx + half - 1 + i, yb - H - i, 1, H, "#a3593f");
    for (let i = 0; i <= D; i++) P(cx - half + i, yb - H - i - 1, half * 2, 1, i === D ? "#e28a66" : "#c8694b");
    for (let t = 0; t < 3; t++) { // mái răng cưa có cửa kính
      const x0 = cx - half + 3 + t * 17;
      for (let j = 0; j < 14; j++) {
        const h = Math.round((j * 7) / 14);
        P(x0 + j + 3, yb - H - D - 1 - h, 1, h, j > 10 ? "#e28a66" : "#d97a55");
      }
      P(x0 + 17, yb - H - D - 8, 1, 7, "#7fc8e8");
      P(x0 + 18, yb - H - D - 8, 1, 7, "#2f5480");
    }
    // tường gạch, cửa cuốn mở nửa
    for (let y = yb - H; y < yb; y++) P(cx - half, y, half * 2, 1, (yb - y) % 4 === 0 ? "#b9814e" : "#d7a468");
    P(cx - 14, yb - 15, 28, 1, "#2a2f42");
    for (let x = cx - 14; x < cx + 14; x += 2) P(x, yb - 15, 1, 1, "#ffbd20");
    P(cx - 14, yb - 14, 28, 7, "#4a5170");
    for (let y = yb - 13; y < yb - 7; y += 2) P(cx - 14, y, 28, 1, "#3c4274");
    P(cx - 14, yb - 7, 28, 7, "#262b45");
    // biển bánh răng trên mái
    P(cx - 7, yb - H - D - 14, 14, 11, "#8a5a3c");
    P(cx - 6, yb - H - D - 13, 12, 9, "#b9814e");
    ell(cx, yb - H - D - 8.5, 4, 4, (u, v) => (Math.hypot(u, v) < 0.45 ? "#8a5a3c" : "#ffbd20"));
    for (const [dx, dy] of [[0, -5], [0, 4], [-5, 0], [4, 0]]) P(cx + dx, yb - H - D - 9 + dy, 1, 1, "#ffbd20");
    // ống khói, cần cẩu, thùng hàng
    P(cx + 14, yb - H - D - 12, 4, 10, "#8f4a3f");
    P(cx + 14, yb - H - D - 13, 4, 1, "#5b3b34");
    P(cx - 38, yb - 40, 2, 40, "#e2a106");
    P(cx - 38, yb - 40, 20, 2, "#e2a106");
    P(cx - 20, yb - 38, 1, 12, INK);
    P(cx - 23, yb - 26, 6, 5, "#b9814e");
    P(cx + 33, yb - 7, 7, 7, "#b9814e");
    P(cx + 33, yb - 8, 7, 1, "#d7a468");
    P(cx + 37, yb - 13, 6, 6, "#a8724a");
    P(cx + 37, yb - 14, 6, 1, "#d7a468");
    return { c, fx: cx, fy: yb, smoke: [cx + 16, yb - H - D - 13] };
  },

  /* Tiệm phụ tùng máy bay: quầy gỗ mái sọc xanh, biển cánh quạt, bày cánh quạt, mô hình máy bay, can xăng */
  shop() {
    const { c, P, ell } = painter(72, 62);
    const cx = 34, yb = 56;
    // quầy + vách sau
    P(cx - 22, yb - 26, 44, 18, "#f3dfb6");
    P(cx + 18, yb - 26, 4, 18, "#d7b98a");
    P(cx - 20, yb - 24, 38, 12, "#6b4a3c");
    P(cx - 22, yb - 9, 44, 9, "#b9814e");
    P(cx - 22, yb - 11, 44, 2, "#d7a468");
    for (let x = cx - 20; x < cx + 22; x += 7) P(x, yb - 8, 1, 7, "#8a5a3c");
    P(cx - 22, yb - 34, 2, 25, "#8a5a3c");
    P(cx + 20, yb - 34, 2, 25, "#8a5a3c");
    // mái sọc xanh trắng, mép lượn
    for (let j = 0; j < 8; j++) {
      for (let x = Math.round(cx - 25 - j / 2); x <= Math.round(cx + 25 + j / 2); x++) P(x, yb - 42 + j, 1, 1, Math.floor((x + 40) / 5) % 2 ? "#ffffff" : "#2c8fd6");
    }
    for (let x = cx - 29; x <= cx + 27; x += 5) P(x, yb - 34, 3, 2, Math.floor((x + 40) / 5) % 2 ? "#ffffff" : "#2c8fd6");
    // trên kệ: cánh quạt, mô hình máy bay, can xăng
    P(cx - 15, yb - 20, 9, 2, "#c9cfdc"); P(cx - 11, yb - 23, 2, 8, "#c9cfdc"); P(cx - 11, yb - 20, 2, 2, "#ffbd20");
    P(cx - 1, yb - 19, 11, 2, "#de4b1e"); P(cx + 3, yb - 23, 3, 9, "#de4b1e"); P(cx + 2, yb - 15, 5, 1, "#de4b1e"); P(cx + 4, yb - 24, 1, 1, "#ffffff");
    P(cx + 12, yb - 22, 5, 7, "#b6d53c"); P(cx + 13, yb - 23, 2, 1, "#5f7a52");
    // biển cánh quạt trên mái
    P(cx - 8, yb - 52, 16, 10, "#8a5a3c");
    P(cx - 7, yb - 51, 14, 8, "#ffe39a");
    P(cx - 5, yb - 48, 10, 2, "#2c8fd6"); P(cx - 1, yb - 50, 2, 6, "#2c8fd6"); P(cx - 1, yb - 48, 2, 2, "#de4b1e");
    // đồng vàng trên cột cạnh tiệm
    P(cx + 30, yb - 26, 1, 26, "#8a5a3c");
    ell(cx + 30, yb - 31, 5, 5, (u, v) => (u < -0.3 && v < -0.2 ? "#fff3c4" : Math.hypot(u, v) > 0.8 ? "#e2a106" : "#ffbd20"));
    P(cx + 30, yb - 34, 1, 6, "#b07a0c");
    return { c, fx: cx, fy: yb };
  },

  /* Vòng nâng cấp: nhà thép xanh, vòng quay lớn trên mái, ống neon xanh / hồng chạy quanh */
  wheel() {
    const { c, P, ell } = painter(80, 84);
    const cx = 38, yb = 78, half = 27, H = 24, D = 6;
    const CY = "#5ff0ff", PK = "#ff5fc8";
    for (let i = 1; i <= D; i++) P(cx + half - 1 + i, yb - H - i, 1, H, "#2f3753");
    for (let i = 0; i <= D; i++) P(cx - half + i, yb - H - i - 1, half * 2, 1, i === D ? "#8f9cc6" : "#6b779f");
    P(cx - half, yb - H, half * 2, H, "#4a5377");
    for (let y = yb - H + 5; y < yb; y += 5) P(cx - half, y, half * 2, 1, "#414a6c");
    // neon viền mái và hai cột
    P(cx - half + 1, yb - H + 1, half * 2 - 2, 1, CY);
    for (const x of [-half + 2, half - 3]) P(cx + x, yb - H + 3, 1, H - 4, PK);
    // cửa sổ có mũi tên lên cấp
    for (const x of [-21, 15]) {
      P(cx + x, yb - 17, 7, 11, "#252b40");
      for (const y of [-15, -11]) { P(cx + x + 3, yb + y, 1, 1, CY); P(cx + x + 2, yb + y + 1, 3, 1, CY); P(cx + x + 1, yb + y + 2, 5, 1, CY); }
    }
    // cửa cuốn, khung neon
    P(cx - 10, yb - 15, 20, 15, "#252b40");
    P(cx - 9, yb - 14, 18, 1, PK);
    P(cx - 9, yb - 14, 1, 14, PK);
    P(cx + 8, yb - 14, 1, 14, PK);
    P(cx - 6, yb - 11, 12, 11, "#7fd0ff");
    P(cx - 1, yb - 11, 2, 11, "#3a4261");
    // vòng quay trên mái
    const wy = yb - H - D - 17;
    P(cx - 6, wy + 12, 12, 6, "#5a6488");
    ell(cx, wy, 17, 17, "#3a4261");
    ell(cx, wy, 13, 13, (u, v) => {
      const r = Math.hypot(u, v);
      if (r < 0.3) return "#ffffff";
      const k = (Math.atan2(v, u) / Math.PI) * 180 + 180;
      return r < 0.55 ? "#252b40" : k > 40 && k < 160 ? "#ffbd20" : Math.floor(k / 20) % 2 ? "#4a5377" : "#30374f";
    });
    P(cx - 2, wy - 20, 5, 3, "#ffffff");
    P(cx - 1, wy - 17, 3, 2, "#ffffff");
    P(cx, wy - 15, 1, 2, "#ffffff");
    const neon = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2; return [Math.round(cx - 0.5 + Math.cos(a) * 15), Math.round(wy - 0.5 + Math.sin(a) * 15)]; });
    return { c, fx: cx, fy: yb, neon };
  },

  guild() {
    const { c, P, cylinder, cone } = painter(80, 80);
    const cx = 40, yb = 74;
    for (const tx of [cx - 23, cx + 23]) {
      cylinder(tx, yb - 2, 7, 2.5, 30, ["#dfe4ee", "#c9cfdc", "#9aa2b8"]);
      cone(tx, yb - 34, 8, 3, 13, ["#5c8fc4", "#3f6f9e", "#2a4f78"]);
      P(tx - 1, yb - 26, 3, 9, "#c8453f");
      P(tx, yb - 23, 1, 2, "#ffbd20");
    }
    P(cx - 18, yb - 20, 36, 20, "#c9cfdc");
    P(cx + 14, yb - 20, 4, 20, "#9aa2b8");
    for (let y = yb - 18; y < yb; y += 4) P(cx - 18, y, 32, 1, "#b5bccd");
    for (let j = 0; j < 15; j++) {
      const half = Math.round(21 - j * 1.4);
      P(cx - half, yb - 21 - j, half, 1, "#4f82b8");
      P(cx, yb - 21 - j, half, 1, "#2f5480");
    }
    P(cx - 3, yb - 10, 7, 10, "#4a3a35");
    P(cx - 2, yb - 11, 5, 1, "#4a3a35");
    P(cx - 12, yb - 15, 3, 4, "#ffe08a");
    P(cx + 9, yb - 15, 3, 4, "#ffe08a");
    P(cx - 2, yb - 31, 5, 5, "#ffbd20");
    P(cx - 1, yb - 30, 3, 3, "#c8453f");
    P(cx, yb - 46, 1, 10, "#5b3b34");
    P(cx + 1, yb - 46, 6, 4, "#c8453f");
    return { c, fx: cx, fy: yb };
  },

  quests() {
    const { c, P } = painter(56, 52);
    const cx = 28, yb = 48;
    P(cx - 14, yb - 22, 2, 22, "#8a5a3c");
    P(cx + 12, yb - 22, 2, 22, "#8a5a3c");
    P(cx - 16, yb - 25, 32, 15, "#8a5a3c");
    P(cx - 15, yb - 24, 30, 13, "#b9814e");
    for (const [x, y, w, h, col] of [[-13, -22, 6, 8, "#fff3d6"], [-5, -21, 5, 6, "#ffe39a"], [2, -23, 6, 9, "#ffffff"], [10, -21, 4, 6, "#ffc2ad"]]) {
      P(cx + x, yb + y, w, h, col);
      for (let k = 2; k < h - 1; k += 2) P(cx + x + 1, yb + y + k, w - 2, 1, "#b9a68a");
      P(cx + x + (w >> 1), yb + y, 1, 1, "#de4b1e");
    }
    P(cx - 18, yb - 29, 36, 4, "#c8694b");
    P(cx - 17, yb - 30, 34, 1, "#e28a66");
    P(cx - 1, yb - 42, 3, 7, "#ffbd20");
    P(cx - 1, yb - 33, 3, 2, "#ffbd20");
    return { c, fx: cx, fy: yb };
  },

  expedition() {
    const { c, P } = painter(60, 88);
    const cx = 30, yb = 84;
    P(cx - 8, yb - 46, 2, 46, "#8a5a3c");
    P(cx + 6, yb - 46, 2, 46, "#5b3b34");
    for (let s = 0; s < 4; s++) { // giằng chéo
      const y0 = yb - 4 - s * 11;
      for (let k = 0; k < 11; k++) {
        P(cx - 6 + Math.round((k * 12) / 11), y0 - k, 1, 1, "#a8724a");
        P(cx + 5 - Math.round((k * 12) / 11), y0 - k, 1, 1, "#8a5a3c");
      }
    }
    P(cx - 12, yb - 50, 24, 4, "#8a5a3c");
    P(cx - 12, yb - 51, 24, 1, "#d7a468");
    P(cx, yb - 62, 1, 12, "#5b3b34");
    P(cx + 1, yb - 62, 6, 4, "#de4b1e");
    P(cx - 10, yb - 2, 20, 2, "#8a5a3c");
    return { c, fx: cx, fy: yb, mast: [cx, yb - 62] };
  },
};

/* Đồ đặt quanh đảo (máy bay đỗ vẽ bằng sprite mỗi khung) */
const PROP_ART = {
  jets() {
    const { c } = painter(2, 2);
    return { c, fx: 1, fy: 1 };
  },
};

/** Dựng hình mọi toà nhà (gọi sau loadSprites). Trả về danh sách sắp theo chiều sâu. */
export function hubArt() {
  return cached("hub-art", () => BUILDINGS.map(b => {
    const art = ART[b.id]();
    const base = outlined(art.c, INK, 1);
    const hover = outlined(base, HOVER, 2);
    return { ...b, art, base, hover, w: art.c.width, h: art.c.height };
  }).sort((a, b) => a.y - b.y));
}

/** Đồ trang trí + toà nhà, sắp theo chiều sâu để vẽ đè đúng thứ tự */
function scenery() {
  return cached("hub-scenery", () => [
    ...hubArt(),
    ...PROPS.map(([kind, x, y], i) => {
      const art = PROP_ART[kind]();
      return { id: `${kind}${i}`, prop: kind, x, y, art, base: outlined(art.c, INK, 1) };
    }),
  ].sort((a, b) => a.y - b.y));
}

/** Khung bao của toà nhà theo toạ độ thế giới (để đặt vùng bấm và bảng tên) */
export function buildingBox(b) {
  const { art, w, h } = b;
  return { x: b.x - art.fx * 2, y: b.y - art.fy * 2, w: w * 2, h: h * 2 };
}

/** Chuẩn bị trước những thứ nặng (địa hình đảo, hình toà nhà) để lúc vào sảnh không khựng */
export function prepareHub() {
  mapLayer(HUB_MAP);
  scenery();
}

/* ── Chuyển động ── */
const AIRSHIP = [
  "......oooooooooooo....",
  "....oorrrrrrrrrrrroo..",
  "..oorrwwwrrrrrrrrRRo.o",
  ".orrrrrrrrrrrrrrRRRooo",
  "orrrrrrrrrrrrrrRRRRoko",
  ".oRRRRRRRRRRRRRRRRRooo",
  "..ooRRRRRRRRRRRRRoo..o",
  "....oooooooooooooo....",
  ".......o......o.......",
  "......oggggggggo......",
  "......oggggggggo......",
  ".......oooooooo.......",
];
const AIRSHIP_C = { o: INK, r: "#de4b1e", R: "#a8352a", w: "#ffb39c", k: "#5b3b34", g: "#8a5a3c" };

/* Máy bay tuần tra: bay thành cặp (chiếc dẫn + chiếc yểm trợ) */
const PLANES = [
  { ship: 1, rx: 560, ry: 300, speed: 0.11, phase: 0, dir: 1 },
  { ship: 2, rx: 560, ry: 300, speed: 0.11, phase: -0.09, dir: 1, wing: 34 },
  { ship: 6, rx: 500, ry: 250, speed: 0.08, phase: 2.1, dir: -1 },
  { ship: 11, rx: 600, ry: 330, speed: 0.09, phase: 4.2, dir: 1 },
  { ship: 10, rx: 600, ry: 330, speed: 0.09, phase: 4.28, dir: 1, wing: -34 },
];

function planeAt(p, t) {
  const k = p.phase + t * p.speed * p.dir;
  const a = Math.atan2(Math.cos(k) * p.ry * p.dir, -Math.sin(k) * p.rx * p.dir); // hướng bay = đạo hàm quỹ đạo
  const w = p.wing ?? 0;
  return { x: 640 + Math.cos(k) * p.rx + Math.cos(a + Math.PI / 2) * w, y: 380 + Math.sin(k) * p.ry + Math.sin(a + Math.PI / 2) * w, a, flash: 0, sh: 0 };
}

function drawPlanes(g, t) {
  for (const p of PLANES) {
    const plane = planeAt(p, t);
    drawShadow(g, plane, p);
    drawPlane(g, plane, p, t);
  }
}

function drawSmoke(g, x, y, t) {
  for (let i = 0; i < 5; i++) {
    const k = (t * 0.35 + i / 5) % 1;
    const s = 4 + Math.round(k * 6) * 2;
    g.globalAlpha = (1 - k) * 0.55;
    g.fillStyle = "#e8ecf4";
    g.fillRect(Math.round((x + Math.sin(t * 1.3 + i) * 6 + k * 26) / 2) * 2, Math.round((y - k * 60) / 2) * 2, s, s);
  }
  g.globalAlpha = 1;
}

const snap2 = v => Math.round(v / 2) * 2;

/** Hai chiếc tiêm kích đỗ trên sân */
function drawJets(g, x, y) {
  for (const [dx, ship] of [[-24, 5], [24, 9]]) {
    g.drawImage(silhouette("ship", ship, "rgba(26,30,46,.35)"), x + dx - 28, y - 26, 64, 64);
    g.drawImage(sprite("ship", ship), x + dx - 32, y - 34, 64, 64);
  }
}

/** Vẽ cả cảnh sảnh lên canvas 1280×720. hover = id toà nhà đang rê chuột */
export function drawHub(g, t, hover, { calm = false } = {}) {
  drawScene(g, HUB_MAP, mapLayer(HUB_MAP), t, calm);
  for (const b of scenery()) {
    const at = ([px, py]) => [b.x + (px - b.art.fx) * 2, b.y + (py - b.art.fy) * 2];
    if (b.prop === "jets") { drawJets(g, b.x, b.y); continue; }
    const hot = b.id === hover;
    const img = hot ? b.hover : b.base, pad = hot ? 3 : 1;
    g.drawImage(img, b.x - (b.art.fx + pad) * 2, b.y - (b.art.fy + pad) * 2 + (hot ? -2 : 0), img.width * 2, img.height * 2);
    if (b.art.neon) b.art.neon.forEach((p, i) => { // ống neon hai màu chạy quanh vòng quay
      const [x, y] = at(p);
      g.fillStyle = Math.floor((i + (calm ? 0 : Math.floor(t * 6))) / 5) % 2 ? "#5ff0ff" : "#ff5fc8";
      g.fillRect(x, y - (hot ? 2 : 0), 2, 2);
    });
    if (b.art.smoke) drawSmoke(g, ...at(b.art.smoke), t);
    if (b.art.mast) {
      const [mx, my] = at(b.art.mast);
      const sx = mx - 70, sy = my - 50 + Math.round(Math.sin(t * 1.1) * 3) * 2;
      g.fillStyle = INK; // dây neo
      for (let s = 0; s <= 10; s++) g.fillRect(snap2(mx + (sx + 30 - mx) * (s / 10)), snap2(my + (sy + 22 - my) * (s / 10) + Math.sin((s / 10) * Math.PI) * 10), 2, 2);
      g.drawImage(fromRows("airship", AIRSHIP, AIRSHIP_C), sx, sy, AIRSHIP[0].length * 3, AIRSHIP.length * 3);
    }
  }
  if (!calm) drawPlanes(g, t);
  drawClouds(g, HUB_MAP, t);
}
