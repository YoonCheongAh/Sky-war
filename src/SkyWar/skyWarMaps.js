/* ─────────────────────────────────────────────
   Sky War: các bản đồ, nhìn từ trên xuống, toạ độ thế giới 1280×720.
   land:  lưới thô 20×12 (mỗi ô 64px): G = cỏ/tuyết, D = đất, "." = nước.
          Chỉ để vẽ, máy bay bay qua thoải mái.
   paths, lakes, decor, boats: đường mòn, hồ băng, công trình, thuyền. Cũng chỉ để vẽ.
   streets: phố của bản đồ thành phố, vẽ ở skyWarCity.js.
   peaks: vật cản cao, chặn máy bay và đạn. kind = cách vẽ (skyWarPeaks.js);
          n = độ vuông của vùng va chạm (mặc định 2 = elip).
   Mọi map đối xứng tâm để các vị trí xuất phát công bằng.
───────────────────────────────────────────── */

/** Chỉ khai nửa trên; nửa dưới là nửa trên xoay 180° */
const mirror = top => [...top, ...[...top].reverse().map(r => [...r].reverse().join(""))];

export const MAPS = {
  hills: {
    id: "hills",
    name: "Quần Đảo Xanh",
    desc: "Đảo cỏ giữa biển, 5 ngọn núi đá rải đều. Thoáng, dễ làm quen.",
    land: mirror([
      "GGGG......DDDD....GG",
      "GGG..GGG...DDD...GGG",
      "G...GGGGG......GGGGG",
      "...GGGGGG...GGGGGG..",
      "...GGGGG...GGGGGG...",
      ".....GG.GGGGG.......",
    ]),
    peaks: [
      { x: 640, y: 360, rx: 84, ry: 60, kind: "rock" },
      { x: 360, y: 220, rx: 70, ry: 46, kind: "rock" },
      { x: 920, y: 500, rx: 70, ry: 46, kind: "rock" },
      { x: 380, y: 520, rx: 50, ry: 40, kind: "rock" },
      { x: 900, y: 200, rx: 50, ry: 40, kind: "rock" },
    ],
    itemSpots: [[640, 200], [640, 520], [200, 360], [1080, 360], [500, 360], [780, 360], [640, 80], [640, 640]],
    targets: [
      { cx: 640, cy: 90, ax: 350, ay: 20, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 630, ax: 350, ay: 20, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 475, cy: 360, ax: 20, ay: 70, f1: 0.5, f2: 0.6, ph: 4 },
    ],
    paths: [
      { points: [[1290, 70], [1180, 110], [1090, 170], [1010, 250], [880, 262], [770, 290]] },
      { points: [[-10, 650], [100, 610], [190, 550], [270, 470], [400, 458], [510, 430]] },
    ],
    decor: [
      ["house", 1030, 200], ["house", 1076, 216, "blue"], ["house", 1000, 285], ["mill", 1120, 140], ["field", 1200, 76, "wheat"], ["field", 1212, 136, "green"],
      ["house", 250, 530], ["house", 204, 514, "blue"], ["house", 280, 452], ["mill", 160, 590], ["field", 60, 586, "soil"], ["field", 70, 670, "wheat"],
      ["house", 480, 150, "blue"],
      ["lighthouse", 1040, 472], ["house", 800, 590], ["field", 880, 600, "green"],
    ],
    boats: [[600, 130, 46], [650, 566, 26], [110, 300, 50], [1170, 420, 50]],
    theme: {
      biome: "isles",
      music: { track: "level1" },
      foam: "#ffffff",
      gulls: true,
      outline: "#434a5f",
      debris: ["#757b9a", "#afb3c5", "#dce1e7"],
      clouds: { color: "#ffffff", shade: "#cfeaf2", alpha: 0.6, count: 6 },
      trail: "255,255,255",
      glint: "#d9f5fb",
      weather: { kind: "pollen", count: 22, color: "#fff6c8" },
    },
  },

  canyon: {
    id: "canyon",
    name: "Hẻm Núi Sa Mạc",
    desc: "Đất đỏ, sông cắt ngang, cao nguyên đỉnh phẳng tạo nhiều góc nấp.",
    land: mirror([
      "DDDDDDDD.DDDDDDDDDDD",
      "DDDDDDDD.DDDDDDDDDDD",
      "DDDDDDDD.DDDDDDDDD..",
      "DDDDDDDD.DDDDDDDDD..",
      "DD.......DDDDDDDDDDD",
      "...DDDDDDDDDDDDDDDDD",
    ]),
    peaks: [
      { x: 400, y: 180, rx: 46, ry: 90, kind: "mesa", n: 4 },
      { x: 880, y: 540, rx: 46, ry: 90, kind: "mesa", n: 4 },
      { x: 700, y: 150, rx: 90, ry: 36, kind: "mesa", n: 4 },
      { x: 580, y: 570, rx: 90, ry: 36, kind: "mesa", n: 4 },
      { x: 640, y: 360, rx: 44, ry: 44, kind: "hoodoo" },
    ],
    itemSpots: [[250, 360], [1030, 360], [520, 300], [760, 420], [640, 260], [640, 460], [400, 420], [880, 300]],
    targets: [
      { cx: 640, cy: 45, ax: 420, ay: 5, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 675, ax: 420, ay: 5, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 240, cy: 360, ax: 50, ay: 130, f1: 0.5, f2: 0.4, ph: 4 },
    ],
    paths: [
      { rail: true, points: [[-60, 440], [300, 430], [470, 470], [640, 486], [750, 540], [790, 670], [960, 690], [1120, 640], [1340, 650]] },
      { points: [[-10, 70], [280, 44], [560, 60], [860, 50], [980, 130], [1060, 230], [1150, 270]] },
    ],
    decor: [
      ["temple", 1170, 290], ["bones", 250, 130], ["bones", 1030, 590], ["bones", 470, 660],
      ["tent", 900, 210], ["tent", 950, 226], ["fire", 918, 250], ["barrel", 968, 246],
      ["house", 90, 396], ["house", 140, 404, "blue"], ["barrel", 170, 406], ["cactus", 60, 400],
      ["house", 1060, 690], ["barrel", 1090, 690],
    ],
    theme: {
      biome: "desert",
      music: { track: "level2" },
      foam: "#d9f3ea",
      outline: "#472a38",
      debris: ["#84474a", "#b86d50", "#f4ac66"],
      clouds: { color: "#fff1dc", shade: "#f2c79d", alpha: 0.5, count: 4 },
      trail: "255,240,220",
      glint: "#d4f4f2",
      weather: { kind: "dust", count: 46, color: "#ffd9a0" },
    },
  },

  frost: {
    id: "frost",
    name: "Đảo Băng Đêm",
    desc: "Đêm tuyết rơi, khối băng pha lê che gần hết trung tâm. Đánh gần là chính.",
    land: mirror([
      "GGGGGG....GGGGGG....",
      "GGGG...GGGGGGGGGG...",
      "GG.....GGGGGGGGGG..G",
      "....GG.GGGGGGGG...GG",
      "..GGGGGG..GG..GGGGGG",
      "..GGGGG..GGGG.GGGGGG",
    ]),
    peaks: [
      { x: 320, y: 360, rx: 56, ry: 84, kind: "ice" },
      { x: 960, y: 360, rx: 56, ry: 84, kind: "ice" },
      { x: 640, y: 170, rx: 100, ry: 40, kind: "ice" },
      { x: 640, y: 550, rx: 100, ry: 40, kind: "ice" },
      { x: 640, y: 360, rx: 36, ry: 30, kind: "ice" },
    ],
    itemSpots: [[640, 270], [640, 450], [470, 360], [810, 360], [180, 360], [1100, 360], [440, 110], [840, 610]],
    targets: [
      { cx: 640, cy: 270, ax: 200, ay: 5, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 180, cy: 360, ax: 40, ay: 140, f1: 0.5, f2: 0.4, ph: 2 },
      { cx: 1100, cy: 360, ax: 40, ay: 140, f1: 0.42, f2: 0.35, ph: 4 },
    ],
    paths: [
      { points: [[840, 70], [870, 130], [960, 150], [1060, 96]] },
      { points: [[440, 650], [410, 590], [320, 570], [220, 624]] },
      { points: [[170, 280], [210, 330], [180, 420], [60, 430]] },
      { points: [[1110, 440], [1070, 390], [1100, 300], [1220, 290]] },
    ],
    // mặt hồ đóng băng: [x, y, rx, ry]
    lakes: [[520, 108, 52, 26], [760, 612, 52, 26], [80, 60, 60, 30], [1200, 660, 60, 30]],
    decor: [
      ["cabin", 820, 84], ["cabin", 890, 70], ["cabin", 930, 120], ["fire", 866, 108], ["pine", 780, 80], ["pine", 960, 80],
      ["cabin", 460, 636], ["cabin", 390, 650], ["cabin", 350, 600], ["fire", 414, 612], ["pine", 500, 640], ["pine", 320, 640],
      ["igloo", 160, 280], ["igloo", 214, 296], ["fire", 186, 312],
      ["igloo", 1120, 440], ["igloo", 1066, 424], ["fire", 1094, 408],
    ],
    theme: {
      biome: "polar",
      music: { track: "level1", rate: 0.92 }, // chậm và trầm hơn cho hợp đêm tuyết
      foam: "#9cc4e8",
      aurora: true,
      outline: "#243052",
      debris: ["#6079a8", "#c3daef", "#ffffff"],
      clouds: { color: "#9db4d8", shade: "#6f88b4", alpha: 0.4, count: 4 },
      trail: "255,255,255",
      glint: "#6f9fd0",
      weather: { kind: "snow", count: 110, color: "#ffffff" },
    },
  },

  neon: {
    id: "neon",
    name: "Thành Phố Neon",
    desc: "Đêm mưa giữa 9 toà cao ốc. Luồn phố, núp góc nhà, cắt đuôi tên lửa.",
    land: mirror(Array(6).fill(".GGGGGGGGGGGGGGGGGG.")),
    // phố: toạ độ tim đường; bridges = phố ngang chạy tiếp qua sông
    streets: { x: [140, 460, 820, 1140], y: [70, 270, 450, 650], bridges: [270, 450] },
    peaks: [
      { x: 640, y: 360, rx: 52, ry: 48, kind: "tower", n: 8, hue: "#ffd84f", roof: "spire" },
      { x: 330, y: 170, rx: 62, ry: 48, kind: "tower", n: 8, hue: "#ff5fb8", roof: "pad" },
      { x: 950, y: 550, rx: 62, ry: 48, kind: "tower", n: 8, hue: "#ff5fb8", roof: "pad" },
      { x: 600, y: 165, rx: 70, ry: 42, kind: "tower", n: 8, hue: "#45d8ff", roof: "vents" },
      { x: 680, y: 555, rx: 70, ry: 42, kind: "tower", n: 8, hue: "#45d8ff", roof: "vents" },
      { x: 950, y: 172, rx: 48, ry: 52, kind: "tower", n: 8, hue: "#a98bff", roof: "spire" },
      { x: 330, y: 548, rx: 48, ry: 52, kind: "tower", n: 8, hue: "#a98bff", roof: "spire" },
      { x: 370, y: 360, rx: 44, ry: 46, kind: "tower", n: 8, hue: "#5ff0b0", roof: "pool" },
      { x: 910, y: 360, rx: 44, ry: 46, kind: "tower", n: 8, hue: "#5ff0b0", roof: "pool" },
    ],
    itemSpots: [[460, 270], [820, 450], [820, 270], [460, 450], [140, 360], [1140, 360], [640, 70], [640, 650]],
    targets: [
      { cx: 640, cy: 62, ax: 420, ay: 10, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 658, ax: 420, ay: 10, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 190, cy: 360, ax: 50, ay: 130, f1: 0.5, f2: 0.4, ph: 4 },
    ],
    paths: [],
    decor: [],
    theme: {
      biome: "city",
      music: { track: "level3" },
      foam: "#35629c",
      outline: "#0d0f22",
      debris: ["#3c4274", "#757bb5", "#7fe3ff"],
      clouds: { color: "#6a6fa8", shade: "#4b4f86", alpha: 0.22, count: 3 },
      trail: "255,255,255",
      glint: "#5fa8d8",
      weather: { kind: "rain", count: 70, color: "#a9c8ff" },
    },
  },

  /* Cơ chế riêng ở skyWarHazards.js: miệng núi lửa phun theo nhịp */
  volcano: {
    id: "volcano",
    name: "Hoả Sơn",
    desc: "Đất bazan giữa biển dung nham. 7 chỗ đất nứt thay nhau phun trào: thấy khe nứt đỏ lan ra và mép chớp vàng thì bay ra ngay.",
    land: mirror([
      "GGG.......GGG...GGGG",
      "GG...GGG.GGGG..GGGGG",
      "G...GGGG.GGG...GGGGG",
      "...GGGGGG...GGG.GGGG",
      "..GGGGGG...GGGGGG...",
      "GG...GG.GGGGGGGGG..G",
    ]),
    peaks: [
      { x: 330, y: 160, rx: 66, ry: 50, kind: "cone" },
      { x: 950, y: 560, rx: 66, ry: 50, kind: "cone" },
      { x: 980, y: 300, rx: 46, ry: 38, kind: "cone" },
      { x: 300, y: 420, rx: 46, ry: 38, kind: "cone" },
      { x: 640, y: 140, rx: 40, ry: 32, kind: "cone" },
      { x: 640, y: 580, rx: 40, ry: 32, kind: "cone" },
    ],
    vents: [
      { x: 640, y: 360, r: 70, ph: 0 },
      { x: 450, y: 250, r: 50, ph: 0.5 },
      { x: 830, y: 470, r: 50, ph: 0.5 },
      { x: 250, y: 600, r: 46, ph: 0.25 },
      { x: 1030, y: 120, r: 46, ph: 0.25 },
      { x: 480, y: 520, r: 44, ph: 0.75 },
      { x: 800, y: 200, r: 44, ph: 0.75 },
    ],
    itemSpots: [[640, 240], [640, 480], [170, 300], [1110, 420], [800, 340], [480, 380], [640, 50], [640, 670]],
    targets: [
      { cx: 640, cy: 60, ax: 380, ay: 10, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 660, ax: 380, ay: 10, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 160, cy: 300, ax: 30, ay: 120, f1: 0.5, f2: 0.4, ph: 4 },
    ],
    paths: [
      { points: [[1290, 230], [1200, 215], [1130, 190], [1110, 60], [1150, -10]] },
      { points: [[-10, 490], [80, 505], [150, 530], [170, 660], [130, 730]] },
      { points: [[540, 470], [590, 500], [610, 540]] },
      { points: [[740, 250], [690, 220], [670, 180]] },
    ],
    decor: [
      ["house", 1180, 90], ["house", 1230, 120], ["house", 1200, 170], ["fire", 1204, 116],
      ["house", 100, 630], ["house", 50, 600], ["house", 80, 550], ["fire", 76, 604],
      ["bones", 250, 280], ["bones", 1030, 446], ["bones", 1216, 392], ["bones", 66, 336],
      ["obsidian", 60, 60], ["obsidian", 1220, 664],
    ],
    theme: {
      biome: "volcano",
      music: { track: "level2", rate: 0.94 },
      foam: "#f2a04a",
      outline: "#22141f",
      debris: ["#432b3d", "#735061", "#bd9a98"],
      clouds: { color: "#7a5f6e", shade: "#553f52", alpha: 0.4, count: 4 },
      trail: "255,255,255",
      glint: "#e8803a",
      weather: { kind: "ember", count: 22, color: "#ffc04a" },
    },
  },

  /* Cơ chế riêng ở skyWarHazards.js: vòng gió xoáy thuận chiều kim đồng hồ quanh mép */
  storm: {
    id: "storm",
    name: "Mắt Bão",
    desc: "Phế tích bay quanh mắt bão. Tường mây giông xoáy vòng đẩy máy bay: bay xuôi gió để đuổi, ngược gió thì chậm hẳn.",
    land: mirror([
      "GG.......GG......GGG",
      "GGG.....GGGG.....GGG",
      ".G......GGG.......G.",
      "...GGG.......GGG....",
      "..GGGGG.....GGGGG...",
      "..GGGG..GGG..GGG....",
    ]),
    peaks: [
      { x: 640, y: 360, rx: 64, ry: 46, kind: "crag" },
      { x: 440, y: 290, rx: 46, ry: 34, kind: "crag" },
      { x: 840, y: 430, rx: 46, ry: 34, kind: "crag" },
      { x: 820, y: 280, rx: 36, ry: 28, kind: "crag" },
      { x: 460, y: 440, rx: 36, ry: 28, kind: "crag" },
    ],
    winds: [{ x: 640, y: 360, rx: 420, ry: 215, half: 50, v: 170 }],
    itemSpots: [[640, 160], [640, 560], [220, 360], [1060, 360], [640, 250], [640, 470], [330, 360], [950, 360]],
    targets: [
      { cx: 640, cy: 60, ax: 380, ay: 10, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 660, ax: 380, ay: 10, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 330, cy: 360, ax: 20, ay: 60, f1: 0.5, f2: 0.4, ph: 4 },
    ],
    paths: [
      { points: [[170, 330], [250, 345], [340, 360], [440, 365], [530, 385], [600, 420]] },
      { points: [[1110, 390], [1030, 375], [940, 360], [840, 355], [750, 335], [680, 300]] },
      { points: [[570, 50], [640, 70], [700, 60]] },
      { points: [[710, 670], [640, 650], [580, 660]] },
    ],
    decor: [
      ["temple", 200, 290], ["house", 300, 316], ["spark", 340, 300],
      ["temple", 1080, 430], ["house", 980, 404], ["spark", 940, 420],
      ["house", 600, 40], ["spark", 690, 96], ["house", 680, 690], ["spark", 590, 636],
      ["temple", 1200, 80], ["temple", 80, 640], ["house", 50, 50], ["house", 1230, 680], ["spark", 90, 70], ["spark", 1190, 660],
    ],
    theme: {
      biome: "sky",
      music: { track: "level3", rate: 0.96 },
      foam: "#ffffff",
      outline: "#22244c",
      debris: ["#4b4877", "#807db0", "#d5d8f2"],
      clouds: { color: "#8d95cc", shade: "#686fab", alpha: 0.35, count: 4 },
      trail: "255,255,255",
      glint: "#ffffff",
      weather: { kind: "rain", count: 60, color: "#b9c8ff" },
    },
  },

  /* Cơ chế riêng ở skyWarHazards.js: máy laser bật tắt theo nhịp; mounts là chỗ đặt tháp pháo (chỉ trong ải) */
  core: {
    id: "core",
    name: "Căn Cứ Lõi",
    desc: "Sàn thép trên bể năng lượng, lò phản ứng ở giữa. Máy laser bắn theo nhịp: tia mảnh nhấp nháy là sắp bắn, ra khỏi đường tia ngay.",
    land: mirror([
      "GGGGGG.GGGGGG.GGGGGG",
      "GGGGGG.GGGGGG.GGGGGG",
      "GGGGGGGGGGGGGGGGGGGG",
      "GG..GGGG....GGGG..GG",
      "GG..GG..GGGG..GG..GG",
      "GGGGGG.GGGGGG.GGGGGG",
    ]),
    peaks: [
      { x: 640, y: 360, rx: 58, ry: 54, kind: "reactor" },
      { x: 300, y: 200, rx: 60, ry: 44, kind: "module", n: 6 },
      { x: 980, y: 520, rx: 60, ry: 44, kind: "module", n: 6 },
      { x: 930, y: 190, rx: 48, ry: 42, kind: "tank" },
      { x: 350, y: 530, rx: 48, ry: 42, kind: "tank" },
    ],
    lasers: [
      { x1: 420, y1: 110, x2: 820, y2: 110, ph: 0 },
      { x1: 860, y1: 610, x2: 460, y2: 610, ph: 0 },
      { x1: 1090, y1: 250, x2: 1090, y2: 470, ph: 0.5 },
      { x1: 190, y1: 470, x2: 190, y2: 250, ph: 0.5 },
      { x1: 830, y1: 290, x2: 830, y2: 490, ph: 0.25 },
      { x1: 450, y1: 430, x2: 450, y2: 230, ph: 0.25 },
      { x: 640, y: 360, r0: 66, r1: 250, a: Math.PI / 2, spin: 0.35, ph: 0.75 },
    ],
    pvpLasers: 6,
    mounts: [[1020, 350], [640, 200], [640, 520], [780, 540], [740, 230], [260, 370], [540, 490], [500, 180]],
    itemSpots: [[700, 60], [580, 660], [320, 330], [960, 390], [120, 260], [1160, 460], [540, 290], [740, 430]],
    targets: [
      { cx: 640, cy: 60, ax: 380, ay: 10, f1: 0.35, f2: 0.7, ph: 0 },
      { cx: 640, cy: 660, ax: 380, ay: 10, f1: 0.42, f2: 0.6, ph: 2 },
      { cx: 330, cy: 370, ax: 40, ay: 40, f1: 0.5, f2: 0.4, ph: 4 },
    ],
    paths: [],
    decor: [
      ["mast", 60, 70], ["mast", 1220, 668], ["crates", 180, 60], ["crates", 1100, 676], ["crates", 60, 540], ["crates", 1220, 196],
      ["lamp", 480, 60], ["lamp", 800, 676], ["lamp", 360, 60], ["lamp", 920, 676], ["mast", 1200, 90], ["mast", 80, 648],
      ["crates", 1010, 70], ["crates", 270, 668],
    ],
    theme: {
      biome: "tech",
      music: { track: "level3", rate: 1.05 },
      foam: "#4fe8d2",
      outline: "#12222c",
      debris: ["#4c6b78", "#86a7b2", "#d5eef0"],
      clouds: { color: "#7fb4b8", shade: "#5a8d96", alpha: 0.16, count: 3 },
      trail: "255,255,255",
      glint: "#7ff5e4",
      weather: { kind: "ember", count: 16, color: "#7ff5e4" },
    },
  },
};

export const MAP_IDS = Object.keys(MAPS);
export const DEFAULT_MAP = "hills";

export function getMap(id) {
  return MAPS[id] ?? MAPS[DEFAULT_MAP];
}

/** "random" → chọn ngẫu nhiên (tránh lặp lại map của ván trước nếu được) */
export function resolveMap(choice, prev) {
  if (MAPS[choice]) return choice;
  const pool = MAP_IDS.filter(id => id !== prev);
  return pool[Math.floor(Math.random() * pool.length)] ?? DEFAULT_MAP;
}
