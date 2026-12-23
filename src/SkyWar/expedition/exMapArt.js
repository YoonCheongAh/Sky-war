/* ─────────────────────────────────────────────
   Bản đồ ải viễn chinh: vẽ biển + các đảo theo bản đồ của từng cụm ải (pixel 4px, canvas tĩnh).
   Mỗi cụm ải nằm trên một hòn đảo đúng tông bản đồ trận: đồi cỏ, hẻm cát, băng nguyên, phố đèn, pháo đài trùm, bệ thép chương 3.
   Vùng chưa mở bị mây che. Vẽ một lần cho mỗi mức "đã qua", cache lại.
───────────────────────────────────────────── */

export const ART_W = 840, ART_H = 600;   // khung vẽ (px), phủ rộng hơn khung nút ải 740×520
export const ART_OX = 50, ART_OY = 40;   // toạ độ nút ải (khung 740×520) + lệch này = toạ độ trên khung vẽ
const P = 4;                              // một "điểm ảnh" = 4px
const GW = ART_W / P, GH = ART_H / P;
const INK = "#2a2f42";

/* Vị trí 10 nút ải mỗi chương (khung 740×520).
   Chương 1 uốn từ dưới trái lên trên phải, chương 2 từ trên trái xuống dưới phải. */
const NODES1 = [[70, 450], [190, 395], [130, 285], [255, 210], [385, 270], [515, 345], [640, 275], [600, 160], [470, 95], [665, 70]];
const NODES2 = [[80, 80], [205, 125], [135, 235], [265, 300], [400, 245], [525, 170], [650, 225], [610, 345], [470, 410], [665, 450]];
const NODES3 = [[80, 440], [90, 310], [205, 235], [335, 290], [300, 415], [440, 445], [570, 395], [515, 265], [640, 200], [655, 70]];

/* Bảng màu theo vùng */
const THEMES = {
  hills: { top: "#7ec850", top2: "#69b33f", hi: "#a3dd6a", shore: "#f2d68a", cliff: "#9a6a44", cliff2: "#76502f" },
  canyon: { top: "#e3a65b", top2: "#cf8f48", hi: "#f2c27f", shore: "#f4d39a", cliff: "#b0603a", cliff2: "#86432a" },
  frost: { top: "#eef7ff", top2: "#cfe4f5", hi: "#ffffff", shore: "#a9dbf2", cliff: "#7598bd", cliff2: "#557799" },
  neon: { top: "#463f66", top2: "#3a3457", hi: "#5d5585", shore: "#6c6590", cliff: "#2b2543", cliff2: "#1d1830" },
  fort: { top: "#8f7260", top2: "#7c604e", hi: "#a88a74", shore: "#c9a67e", cliff: "#563f33", cliff2: "#3c2b23" },
  // chương 2 theo đúng màu hai map thật: Hoả Sơn (bazan tím nâu, bờ dung nham) và Mắt Bão (đảo xanh ngọc giữa trời giông tím than)
  ash: { top: "#7d6676", top2: "#6f5969", hi: "#9a8291", shore: "#5a4654", cliff: "#463442", cliff2: "#33252f" },
  lava: { top: "#6b5263", top2: "#5d4656", hi: "#8a6d7e", shore: "#4a3541", cliff: "#3b2832", cliff2: "#2a1b24" },
  sky: { top: "#5fa58a", top2: "#50937c", hi: "#a9f0cb", shore: "#8fdcb6", cliff: "#5d578f", cliff2: "#463f73" },
  storm: { top: "#6a67a6", top2: "#5b5894", hi: "#a5a4dd", shore: "#8fdcb6", cliff: "#4a4580", cliff2: "#363163" },
  // chương 3: các bệ thép của Căn Cứ Lõi trên bể năng lượng
  dock: { top: "#62878f", top2: "#577a83", hi: "#8fb4ba", shore: "#45626c", cliff: "#2b4a57", cliff2: "#1d3541" },
  foundry: { top: "#a8794a", top2: "#976a3f", hi: "#d09a5e", shore: "#6d4a30", cliff: "#4a3328", cliff2: "#33231d" },
  lab: { top: "#cfe0e6", top2: "#bacfd8", hi: "#ffffff", shore: "#8fb0bb", cliff: "#567683", cliff2: "#3b5662" },
  array: { top: "#4a5a86", top2: "#404e76", hi: "#6f82b4", shore: "#323e62", cliff: "#28304e", cliff2: "#1b2138" },
  eye: { top: "#3a3448", top2: "#312b3e", hi: "#5a4f6e", shore: "#ff3b56", cliff: "#221c2c", cliff2: "#15111d" },
  lair: { top: "#5a2a3a", top2: "#4a2230", hi: "#8a3a48", shore: "#ff7a3a", cliff: "#2a1620", cliff2: "#1a0e14" },
};
/* Biển: chương 1 trong xanh. Chương 2 có hai nền: dung nham quanh các đảo núi lửa, trời giông quanh các đảo bay (vùng nào gần hơn thì theo nền đó) */
const SEAS = {
  1: { sea: "#3f9bcf", sea2: "#3891c4", shallow: "#68c1e6", shallow2: "#5bb6de", foam: "#dff6ff", ripple: "#9ad8f2", ripple2: "#6fbde3" },
  core: { sea: "#0f4650", sea2: "#0f4650", shallow: "#1c8f92", shallow2: "#17757c", foam: "#4fe8d2", ripple: "#1f7f86", ripple2: "#1a6a74", wire: "#17606a", node: "#4fe8d2" },
  lava: { sea: "#8a3022", sea2: "#7e2b20", shallow: "#b84a20", shallow2: "#a8421f", foam: "#ffab40", ripple: "#d9662a", ripple2: "#b04a22", crust: "#5e2628", crust2: "#6d2a26" },
  storm: { sea: "#3a3f78", sea2: "#343869", shallow: "#5a5f9f", shallow2: "#50558f", foam: "#8f95cf", ripple: "#7f86c4", ripple2: "#5a609f", crust: "#474c8a", crust2: "#41467f" },
};

/* Các vùng: đảo nào, nút nào, các khối tròn tạo hình đảo (toạ độ khung nút ải, bán kính px) */
const REGIONS1 = [
  { id: "hills", theme: "hills", label: "Quần Đảo Xanh", stages: [1, 2], blobs: [[70, 450, 62], [190, 398, 60], [128, 430, 48], [40, 395, 30]], tag: [128, 500] },
  { id: "canyon", theme: "canyon", label: "Hẻm Núi Sa Mạc", stages: [3, 4], blobs: [[130, 285, 58], [255, 212, 60], [190, 252, 44], [92, 232, 28]], tag: [70, 175] },
  { id: "frost", theme: "frost", label: "Đảo Băng Đêm", stages: [5, 6], blobs: [[385, 270, 60], [515, 345, 60], [452, 312, 46], [420, 345, 30]], tag: [440, 410] },
  { id: "neon", theme: "neon", label: "Thành Phố Neon", stages: [7, 8], blobs: [[640, 275, 58], [598, 162, 52], [628, 218, 44], [690, 330, 26]], tag: [690, 370] },
  { id: "isle", theme: "hills", label: "Bãi Hạm Đội", stages: [9], blobs: [[470, 95, 56], [420, 120, 30]], tag: [390, 40] },
  { id: "fort", theme: "fort", label: "Pháo Đài Thiết Ưng", stages: [10], blobs: [[668, 68, 60], [710, 110, 30]], tag: [565, 26] },
];
const REGIONS2 = [
  { id: "ash", theme: "ash", label: "Bờ Tro", stages: [11, 12], blobs: [[80, 80, 60], [205, 125, 58], [140, 100, 44], [40, 140, 28]], tag: [230, 30] },
  { id: "lava", theme: "lava", label: "Sông Dung Nham", stages: [13, 14, 15], blobs: [[135, 235, 56], [265, 300, 58], [400, 245, 56], [200, 270, 42], [335, 272, 40]], tag: [150, 360] },
  { id: "sky", theme: "sky", label: "Biển Mây", stages: [16, 17], blobs: [[525, 170, 56], [650, 225, 56], [590, 195, 40]], tag: [470, 80] },
  { id: "storm", theme: "storm", label: "Mắt Bão", stages: [18, 19], blobs: [[610, 345, 54], [470, 410, 56], [540, 380, 40]], tag: [330, 470] },
  { id: "lair", theme: "lair", label: "Hang Hoả Long", stages: [20], blobs: [[665, 452, 58], [712, 410, 30]], tag: [560, 500] },
];
const REGIONS3 = [
  { id: "dock", theme: "dock", label: "Cổng An Ninh", stages: [21, 22], blobs: [[80, 440, 58], [90, 310, 56], [85, 375, 48]], tag: [120, 512] },
  { id: "foundry", theme: "foundry", label: "Xưởng Robot", stages: [23, 24, 25], blobs: [[205, 235, 56], [335, 290, 58], [300, 415, 54], [268, 262, 44], [318, 352, 46]], tag: [225, 165] },
  { id: "lab", theme: "lab", label: "Trạm Laser", stages: [26, 27], blobs: [[440, 445, 54], [570, 395, 56], [505, 420, 44]], tag: [600, 470] },
  { id: "array", theme: "array", label: "Vành Đai Pháo", stages: [28, 29], blobs: [[515, 265, 54], [640, 200, 54], [578, 232, 44]], tag: [440, 190] },
  { id: "eye", theme: "eye", label: "Mắt Thần", stages: [30], blobs: [[655, 70, 58], [704, 104, 30]], tag: [545, 60] },
];

/* Bố cục từng chương: nút ải, vùng đảo, màu biển, đồ trên biển */
const LAYOUTS = {
  1: { nodes: NODES1, regions: REGIONS1, sea: SEAS[1], seaProps: [[24, 30, "rock"], [190, 40, "rock"], [100, 140, "boat"], [178, 120, "buoy"], [60, 70, "buoy"], [150, 26, "rock"], [12, 120, "rock"]] },
  2: { nodes: NODES2, regions: REGIONS2, sea: SEAS.storm, lavaSea: SEAS.lava, hot: ["ash", "lava", "lair"], eye: [545, 372], rivers: [[[206, 190], [192, 232], [204, 268], [176, 300], [182, 345]], [[338, 215], [322, 252], [338, 288], [326, 345]]],
    seaProps: [[30, 140, "slag"], [12, 70, "slag"], [88, 134, "slag"], [120, 26, "cloud"], [190, 20, "cloud"], [196, 40, "islet"], [128, 62, "cloud"]],
    // đồ đặt tay (giữa mép đảo và nút ải, chỗ đồ rải tự động không lọt vào)
    props: [[143, 78, "cone"], [40, 66, "dead"], [150, 146, "cone"], [246, 104, "dead"], [38, 150, "ember"], [92, 262, "dead"], [160, 206, "cone"], [232, 344, "cone"], [304, 336, "dead"], [300, 262, "ember"], [364, 214, "cone"], [440, 276, "cone"], [372, 292, "dead"],
      [486, 150, "vtree"], [560, 142, "gem"], [492, 214, "vtree"], [566, 226, "ruin"], [612, 188, "vtree"], [684, 200, "gem"], [690, 262, "vtree"], [622, 268, "vtree"],
      [578, 322, "gem"], [650, 330, "vtree"], [642, 384, "ruin"], [432, 392, "vtree"], [430, 440, "gem"], [508, 446, "ruin"], [500, 372, "gem"]] },
};
LAYOUTS[3] = { nodes: NODES3, regions: REGIONS3, sea: SEAS.core, grid: true,
  seaProps: [[60, 34, "pylon"], [98, 28, "pylon"], [24, 44, "pylon"], [120, 40, "barge"], [184, 86, "pylon"], [36, 60, "barge"], [190, 132, "pylon"]],
  props: [[128, 420, "crate"], [40, 400, "mast"], [128, 340, "post"], [46, 340, "crate"], [160, 210, "stack"], [250, 220, "crate"], [262, 300, "gear"], [376, 330, "stack"], [350, 236, "gear"], [262, 384, "crate"], [346, 440, "stack"],
    [404, 410, "post"], [480, 470, "post"], [500, 392, "server"], [536, 440, "server"], [612, 430, "post"], [470, 240, "gun"], [548, 304, "gun"], [574, 216, "server"], [598, 250, "gun"], [686, 214, "gun"], [670, 160, "mast"]] };
const layoutOf = ch => LAYOUTS[ch] ?? LAYOUTS[1];
/** Vị trí nút ải của chương (khung 740×520) */
export const nodesOf = ch => layoutOf(ch).nodes;
/** Các vùng đảo của chương: { id, theme, label, stages, tag } */
export const regionsOf = ch => layoutOf(ch).regions;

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
  // chương 2
  cone: { rows: ["..ryr..", ".oyyyo.", ".okkko.", "okkkkko", "kkkkkkk"], c: { r: "#ff7a3a", y: "#ffc85a", o: "#3a3040", k: "#5b5062" } },
  ember: { rows: ["y", "r"], c: { y: "#ffc85a", r: "#ff5a2a" } },
  slag: { rows: [".kkk.", "kKKkk", "kkkkk", ".ooo."], c: { k: "#3b2832", K: "#6b5263", o: "#ffab40" } },
  vtree: { rows: [".pp..", "pPPp.", "pPpPp", ".ppp.", "..t..", "..t.."], c: { p: "#8a4fae", P: "#c07ae0", t: "#3b2f5a" } },
  gem: { rows: ["..w..", ".wc..", ".wcb.", "wccb.", "wcbb."], c: { w: "#ecfeff", c: "#7fe9f5", b: "#3f9fd0" } },
  ruin: { rows: ["s.s..s", "S.S..S", "S.SssS", "SSSSSS"], c: { s: "#c9c8ea", S: "#8f8cc4" } },
  // chương 3
  crate: { rows: ["OOOo", "OooD", "oDDD"], c: { O: "#f0b45e", o: "#d08a3a", D: "#8f5a2c" } },
  mast: { rows: [".r.", ".a.", "waw", ".b.", ".b.", "bbb"], c: { r: "#ff5a4a", a: "#8fb0b8", w: "#ffffff", b: "#33505c" } },
  post: { rows: [".w.", "krk", "kak", "kkk"], c: { w: "#ffd0d8", r: "#ff2f4e", k: "#1c3440", a: "#8fb0b8" } },
  stack: { rows: ["ss...", ".s...", "kk.kk", "kK.kK", "kKkkK", "kyykK", "kkkkk"], c: { s: "#d9cdbd", k: "#4a3328", K: "#6d4a30", y: "#ffb52e" } },
  gear: { rows: [".g.g.", "ggggg", ".gkg.", "ggggg", ".g.g."], c: { g: "#5a4030", k: "#ffb52e" } },
  server: { rows: ["kkkk", "kckc", "kkkk", "kcrk", "kkkk"], c: { k: "#26364a", c: "#4fe8d2", r: "#ff5a6e" } },
  gun: { rows: ["..k..", "..k..", ".kkk.", "ykrky", "yyyyy"], c: { k: "#1b2138", r: "#ff2f4e", y: "#ff9d2e" } },
  pylon: { rows: ["c", "k", "k", "k"], c: { c: "#d8fffb", k: "#2f6f7a" } },
  barge: { rows: [".OO.cc..", "kkkkkkkk", ".kkkkkk."], c: { O: "#d08a3a", c: "#74c4c6", k: "#33505c" } },
  eye: { rows: ["..wwwww..", ".wkkkkkw.", "wkrrrrrkw", "wkrhkhrkw", "wkrrrrrkw", ".wkkkkkw.", "..wwwww..", "..k...k..", ".kk...kk."], c: { w: "#dfe7f2", k: "#262b40", r: "#ff2f4e", h: "#ffd9c2" } },
  dead: { rows: ["k.k", ".k.", ".k."], c: { k: "#2a2329" } },
  islet: { rows: [".gg.", "gGGg", "rrrr", ".rr."], c: { g: "#5fa58a", G: "#a9f0cb", r: "#5d578f" } },
  bolt: { rows: ["..y", ".y.", "yyy", ".y.", "y.."], c: { y: "#ffe066" } },
  cloud: { rows: ["..www...", ".wWWWww.", "wWWWWWww", ".ssssss."], c: { w: "#8f95cf", W: "#b3b8e6", s: "#5a5f9f" } },
  lair: { rows: ["..oooooo..", ".okkkkkko.", "okkkkkkkko", "okkyykyyko", "okkkkkkkko", "oooooooooo"], c: { o: "#1a0e14", k: "#5a2a3a", y: "#ffe066" } },
};
/* đồ trang trí mỗi vùng: [tên, tỉ lệ] */
const PROPS = {
  hills: [["tree", 4], ["bush", 3], ["flower", 3], ["hut", 1]],
  canyon: [["cactus", 4], ["mesa", 2], ["bones", 1], ["bush", 1]],
  frost: [["pine", 5], ["ice", 2], ["igloo", 1]],
  neon: [["block", 4], ["tower", 2], ["lamp", 2]],
  fort: [["flag", 2], ["rock", 2], ["bones", 1]],
  ash: [["dead", 3], ["rock", 3], ["cone", 1], ["ember", 2]],
  lava: [["cone", 3], ["ember", 3], ["dead", 2], ["rock", 1]],
  sky: [["vtree", 4], ["gem", 2], ["ruin", 1], ["flower", 1]],
  storm: [["gem", 4], ["ruin", 2], ["vtree", 2]],
  dock: [["crate", 4], ["mast", 1], ["post", 1]],
  foundry: [["gear", 3], ["stack", 2], ["crate", 3]],
  lab: [["server", 3], ["post", 3]],
  array: [["gun", 3], ["server", 1]],
  eye: [["post", 2], ["gun", 1]],
  lair: [["ember", 3], ["bones", 2], ["rock", 2]],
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
function paint(ch, cleared) {
  const { nodes: NODES, regions: REGIONS, sea: baseSea, seaProps, lavaSea, hot, eye, rivers = [], props = [], grid } = layoutOf(ch);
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

  // chương 2: ô biển gần đảo núi lửa hơn thì là dung nham, còn lại là trời giông
  const gap = (mx, my, hotSide) => Math.min(...REGIONS.filter(r => hot.includes(r.theme) === hotSide).flatMap(r => r.blobs.map(([bx, by, br]) => Math.hypot(mx - bx, my - by) - br)));
  const heat = (x, y) => (hot ? gap(x * P - ART_OX, y * P - ART_OY, false) - gap(x * P - ART_OX, y * P - ART_OY, true) + (smooth(x, y, 61, 7) - 0.5) * 60 : 0);
  // dải mây xoáy quanh mắt bão (chỉ trên nền trời giông)
  const swirl = (x, y) => {
    const dx = x * P - ART_OX - eye[0], dy = (y * P - ART_OY - eye[1]) * 1.25, d = Math.hypot(dx, dy);
    return Math.sin(Math.atan2(dy, dx) * 2 + d / 26 + (smooth(x, y, 77, 5) - 0.5) * 2);
  };

  // 2) biển
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (solid(x, y)) continue;
    const h = heat(x, y), S = h > 0 && lavaSea ? lavaSea : baseSea;
    let c = (smooth(x, y, 1, 9) > 0.62 && (x + y) % 2) ? S.sea2 : S.sea;
    if (lavaSea && h > 0) { // dung nham: phiến đá nguội trôi, khe sáng
      const n = smooth(x, y, 31, 5);
      if (n > 0.74) c = n > 0.8 ? S.crust : S.crust2;
    } else if (lavaSea) { const w = swirl(x, y); if (w > 0.55) c = S.crust; else if (w > 0.25 && (x + y) % 2) c = S.crust2; }
    if (lavaSea && Math.abs(h) < 9) c = (x + y) % 2 ? "#5a3350" : "#472b4c"; // chỗ dung nham nguội dần vào vùng giông
    if (grid && (x % 12 === 0 || y % 12 === 0)) c = x % 12 === 0 && y % 12 === 0 ? S.node : S.wire; // lưới ống dẫn dưới bể năng lượng
    if (near(x, y, 4)) c = (x + y) % 2 && !near(x, y, 2) ? S.shallow2 : S.shallow;
    if (near(x, y, 1)) c = (x * 3 + y) % 4 ? S.foam : S.shallow;
    put(x, y, c);
  }
  // gợn sóng ngoài khơi
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(i, 7, 2) * GW), y = Math.floor(hash(i, 9, 2) * GH);
    if (near(x, y, 6)) continue;
    const S = lavaSea && heat(x, y) > 0 ? lavaSea : baseSea;
    put(x, y, S.ripple); put(x + 1, y, S.ripple); put(x + 2, y + 1, S.ripple2);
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
  // sông dung nham cắt qua đảo, đổ ra biển dung nham; mắt bão là hồ sáng xanh ngọc giữa đảo
  const wet = [];
  for (const line of rivers) for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = cellOf(...line[i]), [bx, by] = cellOf(...line[i + 1]), n = Math.ceil(Math.hypot(bx - ax, by - ay)) * 2;
    for (let k = 0; k <= n; k++) wet.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  const flow = (x, y, r) => wet.some(([wx, wy]) => Math.hypot(x - wx, y - wy) <= r + (smooth(x, y, 91, 3) - 0.5));
  if (wet.length) for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (!solid(x, y) || !flow(x, y, 3.1)) continue;
    put(x, y, flow(x, y, 1) ? (hash(x, y, 8) > 0.7 ? "#ffd873" : "#ff9a3a") : flow(x, y, 2.1) ? "#d9551f" : "#33202a");
  }
  if (eye) {
    const [ex, ey] = cellOf(...eye);
    for (let y = -8; y <= 8; y++) for (let x = -11; x <= 11; x++) {
      const d = Math.hypot(x / 11, y / 8) + (smooth(ex + x, ey + y, 55, 3) - 0.5) * 0.25;
      if (d < 0.95 && at(ex + x, ey + y) >= 0) put(ex + x, ey + y, d > 0.82 ? "#363163" : d > 0.6 ? "#3f9fc0" : d > 0.32 ? "#62d2d8" : "#b8f7ea");
    }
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
  for (const [wx, wy] of wet) block(Math.round(wx) - 3, Math.round(wy) - 3, Math.round(wx) + 3, Math.round(wy) + 3);
  if (eye) { const [ex, ey] = cellOf(...eye); block(ex - 12, ey - 9, ex + 12, ey + 9); }
  const free = (b) => {
    for (let y = b.y0 - 1; y <= b.y1 + 1; y++) for (let x = b.x0 - 1; x <= b.x1 + 1; x++) {
      const ri = at(x, y);
      if (ri < 0 || busy[y * GW + x]) return false;
      if (at(x, y + 2) < 0 || at(x - 2, y) < 0 || at(x + 2, y) < 0) return false; // không sát mép
    }
    return true;
  };
  // hang ổ trùm cố định cạnh nút 10: pháo đài (chương 1), hang rồng + núi lửa (chương 2)
  const [fx, fy] = cellOf(...NODES[9]);
  block(fx - 13, fy - 13, fx + 13, fy + 15);
  if (ch === 2) {
    stamp(put, "lair", fx + 18, fy + 4);
    block(fx + 12, fy - 3, fx + 24, fy + 5);
    stamp(put, "cone", fx - 4, fy + 19);
    block(fx - 8, fy + 14, fx, fy + 20);
  } else if (ch === 3) {
    stamp(put, "eye", fx + 18, fy + 4);
    block(fx + 12, fy - 6, fx + 24, fy + 5);
    stamp(put, "gun", fx - 4, fy + 19);
    block(fx - 8, fy + 14, fx, fy + 20);
  } else {
    const keep = SPR.keep;
    stamp(put, "keep", fx + 20, fy + 2);
    block(fx + 20 - 4, fy + 2 - keep.rows.length, fx + 20 + 4, fy + 3);
    stamp(put, "wall", fx - 3, fy + 18);
    block(fx - 8, fy + 14, fx + 2, fy + 19);
  }

  for (const [mx, my, nm] of props) {
    const [x, y] = cellOf(mx, my);
    if (at(x, y) < 0) continue;
    const b = stamp(put, nm, x, y);
    block(b.x0 - 1, b.y0 - 1, b.x1 + 1, b.y1 + 1);
  }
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
  for (const [x, y, nm] of seaProps) if (!near(x, y, 4)) stamp(put, nm, x, y);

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
/** Ảnh nền bản đồ chương ch (dataURL) theo số ải đã qua: chỉ vẽ lại khi vùng mây che của chương đổi */
export function mapArtUrl(ch, cleared) {
  const cl = Math.max((ch - 1) * 10 - 1, Math.min(cleared ?? 0, ch * 10));
  const key = `${ch}/${cl}`;
  if (!cache.has(key)) cache.set(key, paint(ch, cl).toDataURL());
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
export const regionOfStage = n => [...REGIONS1, ...REGIONS2, ...REGIONS3].find(r => r.stages.includes(n));
