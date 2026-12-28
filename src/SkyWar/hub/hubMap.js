/* ─────────────────────────────────────────────
   Sky War: hòn đảo sảnh. Dùng chung bộ vẽ địa hình với bản đồ trận đấu
   (skyWarTerrain), toạ độ thế giới 1280×720 như mọi bản đồ.
   Mỗi toà nhà đứng trên một "sân đá" (decor plaza) để cây không mọc đè lên.
───────────────────────────────────────────── */

/** Các toà nhà. x, y = chân toà nhà (toạ độ thế giới). screen = màn hình mở ra khi bấm.
    locked = chưa làm, bấm chỉ báo "sắp ra mắt". */
export const BUILDINGS = [
  { id: "arena", name: "Đấu thường", hint: "Ghép trận và phòng tuỳ chọn", x: 470, y: 352, plaza: 50, screen: "custom" },
  { id: "rank", name: "Đấu rank", hint: "Leo hạng 1v1 · 2v2", x: 806, y: 300, plaza: 24, screen: "rank" },
  { id: "podium", name: "Bảng xếp hạng", hint: "Ai đang đứng đầu", x: 640, y: 462, plaza: 30 },
  { id: "hangar", name: "Phòng tập", hint: "Bay một mình, bắn mục tiêu", x: 382, y: 560, plaza: 38, screen: "practice" },
  { id: "workshop", name: "Xưởng máy bay", hint: "Nâng máy bay, lắp trợ thủ, thay trang phục", x: 880, y: 548, plaza: 38, screen: "hangar" },
  { id: "wheel", name: "Vòng nâng cấp", hint: "Đổ vàng và mảnh, quay vòng để lên thẳng cấp bạn chọn", x: 960, y: 350, plaza: 28, screen: "wheel" },
  { id: "shop", name: "Cửa hàng", hint: "Trợ thủ, trang phục, vật phẩm", x: 640, y: 232, plaza: 26, screen: "shop" },
  { id: "guild", name: "Bang hội", hint: "Lập bang, cùng nhau leo bảng điểm tuần", x: 256, y: 392, plaza: 28, screen: "guild" },
  { id: "quests", name: "Nhiệm vụ", hint: "3 nhiệm vụ mỗi ngày + rương thưởng", x: 640, y: 620, plaza: 22 },
  { id: "expedition", name: "Ải viễn chinh", hint: "Vượt ải, đánh trùm, nhặt mảnh nâng cấp", x: 1132, y: 408, plaza: 24, screen: "expedition" },
];

/** Đồ trang trí vẽ trong hubArt: [loại, x, y, bán kính sân đá] */
export const PROPS = [
  ["jets", 522, 612, 18], // hai máy bay đỗ cạnh phòng tập
];

const CENTER = [640, 410];
const road = (to, via = []) => ({ points: [CENTER, ...via, to] });

export const HUB_MAP = {
  id: "hub",
  name: "Đảo Sky War",
  land: [
    "....................",
    "....................",
    "......GGGGGGGG......",
    "....GGGGGGGGGGGG....",
    "...GGGGGGGGGGGGG....",
    "...GGGGGGGGGGGGG..G.", // đảo nhỏ không chạm mép phải (cửa sổ rộng hơn khung thì khỏi bị cắt thẳng)
    "..GGGGGGGGGGGGGG..G.",
    "...GGGGGGGGGGGGG....",
    "....GGGGGGGGGGGG....",
    ".....GGGGGGGGGG.....",
    "........GGGG........",
    "....................",
  ],
  peaks: [],
  itemSpots: [],
  targets: [],
  paths: [
    road([470, 360], [[560, 400]]),
    road([806, 306], [[730, 360]]),
    road([382, 566], [[520, 470], [440, 530]]),
    road([880, 556], [[760, 470], [830, 520]]),
    road([640, 236], [[640, 330]]),
    road([256, 398], [[360, 420]]),
    road([640, 626]),
    road([960, 356], [[880, 420]]),
    road([1132, 414], [[900, 420], [1010, 412]]), // qua cầu gỗ sang đảo nhỏ
  ],
  decor: [
    ...BUILDINGS.map(b => ["plaza", b.x, b.y - 6, b.plaza]),
    ["helipad", 640, 410, 34], // quảng trường giữa đảo, có bãi đáp chữ H
    ["lighthouse", 176, 470],
    ["house", 330, 250], ["house", 372, 236, "blue"], ["house", 736, 214], ["house", 874, 366, "blue"],
    ["mill", 1006, 640], ["field", 1070, 620, "wheat"], ["field", 230, 620, "green"],
    ...PROPS.map(([, x, y, r]) => ["plaza", x, y, r]),
  ],
  boats: [[220, 150, 70], [1060, 690, 60], [120, 640, 40], [1180, 150, 50]],
  theme: {
    biome: "isles",
    music: { track: "title" },
    foam: "#ffffff",
    gulls: true,
    outline: "#434a5f",
    debris: ["#757b9a", "#afb3c5", "#dce1e7"],
    clouds: { color: "#ffffff", shade: "#cfeaf2", alpha: 0.55, count: 5 },
    trail: "255,255,255",
    glint: "#d9f5fb",
    weather: { kind: "pollen", count: 12, color: "#fff6c8" },
  },
};

/** Màu nước sâu ở mép bản đồ: phủ nền phần ngoài khung cho liền mạch */
export const SEA = "#64bcd9";
