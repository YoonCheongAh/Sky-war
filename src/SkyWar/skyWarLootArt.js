/* Sky War: hình mảnh sắt / mảnh trợ thủ / đồ Vòng nâng cấp (dùng cho canvas trận và giao diện qua BitIcon) */
import { fromRows } from "./skyWarSprites.js";

const INK = "#1d2133";
export const SCRAP_ROWS = [
  "..oo.oo..", ".olloplo.", "olllllllo", "ollpoolpo", ".olo..olo", "olpo.ollo", "ollllllpo", ".olpolpo.", "..oo.oo..",
];
export const SCRAP_COLORS = { o: INK, l: "#afb3c5", p: "#757b9a" };
export const SHARD_ROWS = [
  "....o....", "...owo...", "..owvo...", "..owvvo..", ".owvvvpo.", ".ovvvvpo.", "..ovvpo..", "...opo...", "....o....",
];
export const SHARD_COLORS = { o: INK, w: "#f3e6ff", v: "#b06bff", p: "#6b3fb8" };

/* Lõi năng lượng: quả cầu xanh trong vòng thép · Chip may mắn: mạch in có cỏ bốn lá · Thẻ bảo hiểm: khiên có dấu cộng */
export const CORE_ROWS = [
  "...ooo...", ".oopppoo.", ".ophhhpo.", "ophwhhcpo", "ophhhccpo", "ophhcccpo", ".opcccpo.", ".oopppoo.", "...ooo...",
];
export const CORE_COLORS = { o: INK, p: "#8c93ab", h: "#5ff0d0", c: "#1aa892", w: "#ffffff" };
export const CHIP_ROWS = [
  ".o.o.o.o.", "ooooooooo", ".oggwggo.", "oogwwwgoo", ".owwgwwo.", "oogwwwgoo", ".oggwggo.", "ooooooooo", ".o.o.o.o.",
];
export const CHIP_COLORS = { o: INK, g: "#3f9b4a", w: "#d6ec7c" };
export const SAFE_ROWS = [
  ".ooooooo.", "obbbbbbbo", "obbbwbbbo", "obbbwbbdo", "obwwwwwdo", "obbbwbddo", ".obbwbdo.", "..obddo..", "...ooo...",
];
export const SAFE_COLORS = { o: INK, b: "#4a8ff0", d: "#2a5fb8", w: "#ffffff" };
/* Mọi loại đồ rơi: khoá trong bảng rơi → hình, tên, màu chữ. rare: hiện to, có tên */
export const LOOT_ART = {
  s: { rows: SCRAP_ROWS, colors: SCRAP_COLORS, name: "Mảnh sắt", ink: "#dce1e7" },
  h: { rows: SHARD_ROWS, colors: SHARD_COLORS, name: "Mảnh trợ thủ", ink: "#e9c8ff", glow: "#b06bff", rare: true },
  c: { rows: CORE_ROWS, colors: CORE_COLORS, name: "Lõi năng lượng", ink: "#a8f8e6", glow: "#1aa892", rare: true },
  l: { rows: CHIP_ROWS, colors: CHIP_COLORS, name: "Chip may mắn", ink: "#d6ec7c", glow: "#3f9b4a", rare: true },
  f: { rows: SAFE_ROWS, colors: SAFE_COLORS, name: "Thẻ bảo hiểm", ink: "#b0d4ff", glow: "#4a8ff0", rare: true },
};
/** Thêm chữ bay cho mọi thứ trong một ô rơi; trả true nếu có đồ hiếm */
export function pushLootPops(pops, L, x, y, at) {
  let row = 0, rare = false;
  for (const [k, a] of Object.entries(LOOT_ART)) if (L?.[k]) { pops.push({ x, y: y - 34 * row++, at, kind: k, n: L[k] }); rare ||= !!a.rare; }
  return rare;
}

/* Chữ bay lên rồi mờ dần ở chỗ quái rơi đồ, mỗi loại một kiểu riêng.
   pops = [{ x, y, at, kind: khoá LOOT_ART, n }]
   Mảnh sắt (phổ thông): chữ nhỏ "+N", nhanh tắt. Đồ hiếm: to hơn, có chữ, lấp lánh, lâu hơn. */
const LIFE = 1200, LIFE_RARE = 2600;
export function drawLootPops(g, pops, now) {
  if (!pops.length) return;
  g.save(); // tên máy bay vẽ sau dùng chung canvas: canh chữ ở đây không được để sót lại
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.lineJoin = "round";
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    const art = LOOT_ART[p.kind], shard = !!art.rare;
    const k = (now - p.at) / (shard ? LIFE_RARE : LIFE);
    if (k >= 1 || k < 0) { if (k >= 1) pops.splice(i, 1); continue; }
    g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const y = Math.round(p.y - 26 - k * (shard ? 40 : 30));
    const im = fromRows(`loot-${p.kind}`, art.rows, art.colors);
    const size = shard ? 27 : 18;
    const text = shard ? `${art.name} +${p.n}` : `+${p.n}`;
    g.font = shard ? "22px 'Pixelify Sans VN', monospace" : "19px 'SW Num', 'Pixelify Sans VN', monospace";
    const w = size + 6 + g.measureText(text).width;
    const x = Math.round(p.x - w / 2);
    if (shard) { // ánh sáng nhấp nháy sau hình
      g.fillStyle = art.glow;
      g.globalAlpha *= 0.35 + 0.25 * Math.sin(now / 90);
      g.fillRect(x - 6, y - size / 2 - 4, size + 12, size + 8);
      g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }
    g.drawImage(im, x, Math.round(y - size / 2), size, size);
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.strokeText(text, x + size + 6, y);
    g.fillStyle = art.ink;
    g.fillText(text, x + size + 6, y);
  }
  g.restore();
}
