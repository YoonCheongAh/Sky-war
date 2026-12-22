/* ─────────────────────────────────────────────
   Bản đồ ải viễn chinh: vẽ biển + các đảo theo bản đồ của từng cụm ải (pixel 4px, canvas tĩnh).
   Mỗi cụm ải nằm trên một hòn đảo đúng tông bản đồ trận: đồi cỏ, hẻm cát, băng nguyên, phố đèn, pháo đài trùm.
   Vùng chưa mở bị mây che. Vẽ một lần cho mỗi mức "đã qua", cache lại.
───────────────────────────────────────────── */

export const ART_W = 840, ART_H = 600;   // khung vẽ (px), phủ rộng hơn khung nút ải 740×520
export const ART_OX = 50, ART_OY = 40;   // toạ độ nút ải (khung 740×520) + lệch này = toạ độ trên khung vẽ
const P = 4;                              // một "điểm ảnh" = 4px
const GW = ART_W / P, GH = ART_H / P;
const INK = "#2a2f42";

/* Vị trí 10 nút ải (khung 740×520), đường đi uốn lượn từ dưới trái lên trên phải */
export const NODES = [[70, 450], [190, 395], [130, 285], [255, 210], [385, 270], [515, 345], [640, 275], [600, 160], [470, 95], [665, 70]];

/* Bảng màu theo vùng */
const THEMES = {
  hills: { top: "#7ec850", top2: "#69b33f", hi: "#a3dd6a", shore: "#f2d68a", cliff: "#9a6a44", cliff2: "#76502f" },
  canyon: { top: "#e3a65b", top2: "#cf8f48", hi: "#f2c27f", shore: "#f4d39a", cliff: "#b0603a", cliff2: "#86432a" },
  frost: { top: "#eef7ff", top2: "#cfe4f5", hi: "#ffffff", shore: "#a9dbf2", cliff: "#7598bd", cliff2: "#557799" },
  neon: { top: "#463f66", top2: "#3a3457", hi: "#5d5585", shore: "#6c6590", cliff: "#2b2543", cliff2: "#1d1830" },
  fort: { top: "#8f7260", top2: "#7c604e", hi: "#a88a74", shore: "#c9a67e", cliff: "#563f33", cliff2: "#3c2b23" },
};
const SEA = "#3f9bcf", SEA2 = "#3891c4", SHALLOW = "#68c1e6", SHALLOW2 = "#5bb6de", FOAM = "#dff6ff";

/* Các vùng: đảo nào, nút nào, các khối tròn tạo hình đảo (toạ độ khung nút ải, bán kính px) */
export const REGIONS = [
  { id: "hills", theme: "hills", label: "Quần Đảo Xanh", stages: [1, 2], blobs: [[70, 450, 62], [190, 398, 60], [128, 430, 48], [40, 395, 30]], tag: [128, 500] },
  { id: "canyon", theme: "canyon", label: "Hẻm Núi Sa Mạc", stages: [3, 4], blobs: [[130, 285, 58], [255, 212, 60], [190, 252, 44], [92, 232, 28]], tag: [70, 175] },
  { id: "frost", theme: "frost", label: "Đảo Băng Đêm", stages: [5, 6], blobs: [[385, 270, 60], [515, 345, 60], [452, 312, 46], [420, 345, 30]], tag: [440, 410] },
  { id: "neon", theme: "neon", label: "Thành Phố Neon", stages: [7, 8], blobs: [[640, 275, 58], [598, 162, 52], [628, 218, 44], [690, 330, 26]], tag: [690, 370] },
  { id: "isle", theme: "hills", label: "Bãi Hạm Đội", stages: [9], blobs: [[470, 95, 56], [420, 120, 30]], tag: [390, 40] },
  { id: "fort", theme: "fort", label: "Pháo Đài Thiết Ưng", stages: [10], blobs: [[668, 68, 60], [710, 110, 30]], tag: [565, 26] },
];

/* ── tiện ích ── */
function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Nhiễu mượt (giá trị nội suy) để bờ đảo lượn tự nhiên */
function smooth(x, y, s, cell = 6) {
  const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const cellOf = (mx, my) => [Math.round((mx + ART_OX) / P), Math.round((my + ART_OY) / P)];

/* ── hình nhỏ (mỗi ký tự = 1 ô 4px; "." trong suốt) ── */
const SPR = {
  tree: { rows: ["..gg..", ".gGGg.", "gGGgGg", "gGgGGg", ".gggg.", "..tt..", "..tt.."], c: { g: "#3f8f35", G: "#5fb548", t: "#7a4f33" } },
  bush: { rows: [".gg.", "gGGg", "gggg"], c: { g: "#4a9a3a", G: "#7ccf58" } },
  flower: { rows: ["r.y", ".g."], c: { r: "#ff6b8a", y: "#ffd34d", g: "#3f8f35" } },
  hut: { rows: ["..rr..", ".rRRr.", "rRRRRr", ".wwww.", ".wdww.", ".wdww."], c: { r: "#c4452f", R: "#e06345", w: "#f4e3c1", d: "#7a4f33" } },
  cactus: { rows: ["..g...", "..g.g.", "g.ggg.", "ggg...", "..g...", "..g..."], c: { g: "#3e8c4a" } },
  mesa: { rows: [".oooo..", "oOOOOo.", "oOooOOo", "ddddddd"], c: { o: "#c46d3c", O: "#e39252", d: "#8a4a2c" } },
  bones: { rows: ["w.w", ".w.", "w.w"], c: { w: "#f4ead2" } },
  pine: { rows: ["..w..", ".wgw.", ".ggg.", "wgggw", "ggggg", "..t.."], c: { w: "#ffffff", g: "#2f6f5c", t: "#5b4030" } },
  ice: { rows: [".bb.", "bBBb", "bBbb"], c: { b: "#8fc8ea", B: "#d8f1ff" } },
  igloo: { rows: [".www.", "wwwww", "wwkww"], c: { w: "#f4fbff", k: "#557799" } },
  tower: { rows: ["..a..", ".kkk.", ".kck.", ".kkk.", ".kpk.", ".kkk.", ".kck.", "kkkkk"], c: { a: "#ff5fc8", k: "#221d36", c: "#5ff2ff", p: "#ff5fc8" } },
  block: { rows: ["kkkk", "kcpk", "kkkk", "kpck", "kkkk"], c: { k: "#2b2545", c: "#5ff2ff", p: "#ffd34d" } },
  lamp: { rows: ["y", "k", "k"], c: { y: "#ffe066", k: "#221d36" } },
  wall: { rows: ["s.s.s.s.s", "sssssssss", "sSsSsSsSs", "sssssssss"], c: { s: "#6b5a52", S: "#4f423c" } },
  keep: { rows: ["..f.....", "..ff....", "..k.....", "s.k.s.s.", "sssssss.", "sSsSsSs.", "sssssss.", "sSsdsSs.", "sssdsss."], c: { f: "#de3b2e", k: "#2a2f42", s: "#6b5a52", S: "#4f423c", d: "#2a2220" } },
  flag: { rows: ["ff.", "fff", "k..", "k..", "k.."], c: { f: "#de3b2e", k: "#2a2f42" } },
  rock: { rows: [".rr.", "rRrr", "rrrr"], c: { r: "#6d7a8a", R: "#9aa8b8" } },
  boat: { rows: ["....w...", "...ww...", "..www...", "....k...", "rrrrrrrr", ".rRRRRr."], c: { w: "#ffffff", k: "#5b4030", r: "#b5533a", R: "#d8714f" } },
  buoy: { rows: [".r.", "rwr", ".r."], c: { r: "#de3b2e", w: "#ffffff" } },
};
/* đồ trang trí mỗi vùng: [tên, tỉ lệ] */
const PROPS = {
  hills: [["tree", 4], ["bush", 3], ["flower", 3], ["hut", 1]],
  canyon: [["cactus", 4], ["mesa", 2], ["bones", 1], ["bush", 1]],
  frost: [["pine", 5], ["ice", 2], ["igloo", 1]],
  neon: [["block", 4], ["tower", 2], ["lamp", 2]],
  fort: [["flag", 2], ["rock", 2], ["bones", 1]],
};

function stamp(put, name, gx, gy) {
  const s = SPR[name];
  const h = s.rows.length, w = s.rows[0].length;
  const ox = gx - Math.floor(w / 2), oy = gy - h + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = s.rows[y][x];
    if (ch !== ".") put(ox + x, oy + y, s.c[ch]);
  }
  return { x0: ox, y0: oy, x1: ox + w - 1, y1: oy + h - 1 };
}

/** Vẽ cả bản đồ lên một canvas ART_W×ART_H. cleared: số ải đã qua (vùng chưa mở bị mây che) */
function paint(cleared) {
  const cv = document.createElement("canvas");
  cv.width = ART_W; cv.height = ART_H;
  const g = cv.getContext("2d");
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < GW && y < GH) { g.fillStyle = c; g.fillRect(x * P, y * P, P, P); } };

  // 1) vùng đất: mỗi ô thuộc vùng có khối gần nhất (đã nhiễu bờ)
  const land = new Int8Array(GW * GH).fill(-1);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const mx = x * P - ART_OX, my = y * P - ART_OY;
    let best = -1, bv = 0;
    REGIONS.forEach((r, ri) => {
      for (const [bx, by, br] of r.blobs) {
        const d = Math.hypot(mx - bx, my - by);
        const wob = (smooth(x, y, ri + 3, 5) - 0.5) * 22 + (smooth(x, y, ri + 9, 2) - 0.5) * 8;
        const v = br + wob - d;
        if (v > bv) { bv = v; best = ri; }
      }
    });
    land[y * GW + x] = best;
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? -1 : land[y * GW + x]);
  const CLIFF = 3;
  // vách đá: ô không phải đất mà ngay trên (1..3 ô) là đất
  const cliffOf = (x, y) => {
    if (at(x, y) >= 0) return -1;
    for (let k = 1; k <= CLIFF; k++) if (at(x, y - k) >= 0) return at(x, y - k) * 8 + k;
    return -1;
  };
  const solid = (x, y) => at(x, y) >= 0 || cliffOf(x, y) >= 0;

  // khoảng cách tới bờ (cho nước nông / bọt sóng), tính trong bán kính nhỏ
  const near = (x, y, r) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r && solid(x + dx, y + dy)) return true;
    return false;
  };

  // 2) biển
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (solid(x, y)) continue;
    let c = (smooth(x, y, 1, 9) > 0.62 && (x + y) % 2) ? SEA2 : SEA;
    if (near(x, y, 4)) c = (x + y) % 2 && !near(x, y, 2) ? SHALLOW2 : SHALLOW;
    if (near(x, y, 1)) c = (x * 3 + y) % 4 ? FOAM : SHALLOW;
    put(x, y, c);
  }
  // gợn sóng ngoài khơi
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(i, 7, 2) * GW), y = Math.floor(hash(i, 9, 2) * GH);
    if (near(x, y, 6)) continue;
    put(x, y, "#9ad8f2"); put(x + 1, y, "#9ad8f2"); put(x + 2, y + 1, "#6fbde3");
  }

  // 3) vách đá + đất
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const ri = at(x, y);
    if (ri < 0) {
      const cl = cliffOf(x, y);
      if (cl < 0) continue;
      const th = THEMES[REGIONS[Math.floor(cl / 8)].theme], k = cl % 8;
      put(x, y, k === CLIFF || (x + k) % 3 === 0 ? th.cliff2 : th.cliff);
      continue;
    }
    const th = THEMES[REGIONS[ri].theme];
    const edge = at(x, y - 1) !== ri || at(x - 1, y) !== ri || at(x + 1, y) !== ri || at(x, y + 1) !== ri;
    const shoreBand = at(x, y + 1) < 0 || at(x, y + 2) < 0 || at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0;
    let c = th.top;
    const n = smooth(x, y, ri + 20, 4);
    if (n > 0.6 && (x + y) % 2) c = th.top2;
    if (n < 0.25 && (x + y) % 3 === 0) c = th.hi;
    if (shoreBand) c = th.shore;
    if (edge && at(x, y - 1) < 0) c = th.hi; // mép trên sáng
    put(x, y, c);
  }
  // viền mực quanh cả khối đảo
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (solid(x, y)) continue;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) put(x, y, INK);
  }

  // 4) đồ trang trí: tránh nút ải, đường bay, mép đảo
  const busy = new Uint8Array(GW * GH);
  const block = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < GW && y < GH) busy[y * GW + x] = 1; };
  NODES.forEach(([mx, my], i) => { const [cx, cy] = cellOf(mx, my); const r = i === 9 ? 13 : 10; block(cx - r, cy - r, cx + r, cy + r + 2); });
  for (let i = 0; i < NODES.length - 1; i++) { // đường bay giữa các nút
    const [ax, ay] = cellOf(...NODES[i]), [bx, by] = cellOf(...NODES[i + 1]);
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay));
    for (let s = 0; s <= steps; s++) { const x = Math.round(ax + ((bx - ax) * s) / steps), y = Math.round(ay + ((by - ay) * s) / steps); block(x - 2, y - 2, x + 2, y + 2); }
  }
  const free = (b) => {
    for (let y = b.y0 - 1; y <= b.y1 + 1; y++) for (let x = b.x0 - 1; x <= b.x1 + 1; x++) {
      const ri = at(x, y);
      if (ri < 0 || busy[y * GW + x]) return false;
      if (at(x, y + 2) < 0 || at(x - 2, y) < 0 || at(x + 2, y) < 0) return false; // không sát mép
    }
    return true;
  };
  // pháo đài trùm cố định cạnh nút 10
  const [fx, fy] = cellOf(...NODES[9]);
  block(fx - 13, fy - 13, fx + 13, fy + 15);
  const keep = SPR.keep;
  stamp(put, "keep", fx + 20, fy + 2);
  block(fx + 20 - 4, fy + 2 - keep.rows.length, fx + 20 + 4, fy + 3);
  stamp(put, "wall", fx - 3, fy + 18);
  block(fx - 8, fy + 14, fx + 2, fy + 19);

  const cand = [];
  for (let y = 3; y < GH - 2; y += 2) for (let x = 3; x < GW - 3; x += 2) if (at(x, y) >= 0) cand.push([x, y]);
  cand.sort((a, b) => hash(a[0], a[1], 5) - hash(b[0], b[1], 5));
  for (const [x, y] of cand) {
    const th = REGIONS[at(x, y)].theme;
    const list = PROPS[th];
    const tot = list.reduce((s, [, w]) => s + w, 0);
    let r = hash(x, y, 11) * tot, name = list[0][0];
    for (const [nm, w] of list) { if ((r -= w) < 0) { name = nm; break; } }
    const s = SPR[name], w = s.rows[0].length, h = s.rows.length;
    const box = { x0: x - Math.floor(w / 2), y0: y - h + 1, x1: x - Math.floor(w / 2) + w - 1, y1: y };
    if (!free(box)) continue;
    // bóng nhỏ dưới chân
    for (let i = box.x0; i <= box.x1; i++) if (hash(i, y, 4) > 0.3 && at(i, y + 1) >= 0) put(i, y + 1, "rgba(30,25,40,.28)");
    stamp(put, name, x, y);
    block(box.x0 - 1, box.y0 - 1, box.x1 + 1, box.y1 + 1);
  }

  // 5) đồ trên biển: đá ngầm, phao, thuyền
  const sea = [[24, 30, "rock"], [190, 40, "rock"], [100, 140, "boat"], [178, 120, "buoy"], [60, 70, "buoy"], [150, 26, "rock"], [12, 120, "rock"]];
  for (const [x, y, nm] of sea) if (!near(x, y, 4)) stamp(put, nm, x, y);

  // 6) mây che vùng chưa mở
  REGIONS.forEach((r, ri) => {
    if (Math.min(...r.stages) <= (cleared ?? 0) + 1) return;
    g.save();
    g.globalAlpha = 0.55;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (at(x, y) !== ri && Math.floor((cliffOf(x, y)) / 8) !== ri) continue;
      put(x, y, (x + y) % 2 ? "#1d2236" : "#2a3150");
    }
    g.globalAlpha = 0.9;
    for (const [bx, by, br] of r.blobs) {
      const [cx, cy] = cellOf(bx, by);
      const rr = Math.round(br / P) - 2;
      for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
        const v = smooth(cx + x, cy + y, ri + 40, 3);
        if (x * x + y * y <= rr * rr * 0.55 && v > 0.55) put(cx + x, cy + y, v > 0.72 ? "#f2f5ff" : "#c9d2ea");
      }
    }
    g.restore();
  });

  // 7) hoa gió góc dưới phải
  const cr = [[GW - 16, GH - 14]];
  for (const [x, y] of cr) {
    const rows = ["....w....", "....w....", "...www...", "...wkw...", "wwwkokwww", "...wkw...", "...www...", "....r....", "....r...."];
    const c = { w: "#f4ead2", k: INK, o: "#ffd34d", r: "#de3b2e" };
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i]; if (ch !== ".") put(x + i, y + j, c[ch]); }
  }
  return cv;
}

const cache = new Map();
/** Ảnh nền bản đồ (dataURL) theo số ải đã qua */
export function mapArtUrl(cleared) {
  const key = Math.min(cleared ?? 0, 10);
  if (!cache.has(key)) cache.set(key, paint(key).toDataURL());
  return cache.get(key);
}

/** Mây trôi (dataURL), vẽ một lần */
let cloudUrl = null;
export function cloudArtUrl() {
  if (cloudUrl) return cloudUrl;
  const rows = ["....wwww......", "..wwWWWWww....", ".wWWWWWWWWwww.", "wWWWWWWWWWWWWw", "wwWWWWWWWWWWww", ".sswwwwwwwwss.", "...ssssssss..."];
  const c = { w: "#e8eefc", W: "#ffffff", s: "#b9c6e4" };
  const cv = document.createElement("canvas");
  cv.width = rows[0].length * P; cv.height = rows.length * P;
  const g = cv.getContext("2d");
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") { g.fillStyle = c[ch]; g.fillRect(x * P, y * P, P, P); } }));
  cloudUrl = cv.toDataURL();
  return cloudUrl;
}

/** Vùng chứa một ải */
export const regionOfStage = n => REGIONS.find(r => r.stages.includes(n));
