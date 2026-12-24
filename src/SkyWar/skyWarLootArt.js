/* Sky War: hình mảnh sắt / mảnh trợ thủ (dùng cho canvas trận và giao diện qua BitIcon) */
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

/* Chữ bay lên rồi mờ dần ở chỗ quái rơi đồ, mỗi loại một kiểu riêng.
   pops = [{ x, y, at, kind: "scrap" | "shard", n }]
   Mảnh sắt (phổ thông): chữ nhỏ "+N", nhanh tắt. Mảnh trợ thủ (hiếm): to hơn, có chữ, lấp lánh, lâu hơn. */
const LIFE = { scrap: 1200, shard: 2600 };
export function drawLootPops(g, pops, now) {
  if (!pops.length) return;
  g.save(); // tên máy bay vẽ sau dùng chung canvas: canh chữ ở đây không được để sót lại
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.lineJoin = "round";
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i];
    const shard = p.kind === "shard";
    const k = (now - p.at) / LIFE[shard ? "shard" : "scrap"];
    if (k >= 1 || k < 0) { if (k >= 1) pops.splice(i, 1); continue; }
    g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const y = Math.round(p.y - 26 - k * (shard ? 40 : 30));
    const im = shard ? fromRows("loot-shard", SHARD_ROWS, SHARD_COLORS) : fromRows("loot-scrap", SCRAP_ROWS, SCRAP_COLORS);
    const size = shard ? 27 : 18;
    const text = shard ? `Mảnh trợ thủ +${p.n}` : `+${p.n}`;
    g.font = shard ? "22px 'Pixelify Sans VN', monospace" : "19px 'SW Num', 'Pixelify Sans VN', monospace";
    const w = size + 6 + g.measureText(text).width;
    const x = Math.round(p.x - w / 2);
    if (shard) { // ánh sáng tím nhấp nháy sau hình
      g.fillStyle = "#b06bff";
      g.globalAlpha *= 0.35 + 0.25 * Math.sin(now / 90);
      g.fillRect(x - 6, y - size / 2 - 4, size + 12, size + 8);
      g.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }
    g.drawImage(im, x, Math.round(y - size / 2), size, size);
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.strokeText(text, x + size + 6, y);
    g.fillStyle = shard ? "#e9c8ff" : "#dce1e7";
    g.fillText(text, x + size + 6, y);
  }
  g.restore();
}
