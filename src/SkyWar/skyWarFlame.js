/* Ngọn lửa pixel: đạn của Hoả Long trong trận và ở màn tải (tách riêng để màn tải không kéo theo cả bộ vẽ quái) */
import { fromRows } from "./skyWarSprites";

/* Đạn lửa của Hoả Long: ngọn lửa chập chờn (2 khung) có tàn lửa bay sau; cầu lửa (fl 2) to, nhấp nháy, sắp nổ */
const FLAME = [
  ["..rrrr..", ".roooor.", "rooyyoor", "royywyor", "royyyyor", "rooyyoor", ".roooor.", "..rrrr.."],
  ["...rr...", ".rroorr.", ".royyor.", "royywyor", "roywyyor", ".royyor.", ".rroorr.", "...rr..."],
];
const FLAME_COL = { o: "#fc683b", r: "#de4b1e", y: "#ffe066", w: "#fff3c4" };
export function drawFlame(g, b) {
  const f = Math.floor((b.life ?? 0) * 18) % 2;
  const big = b.fl === 2, s = big ? 30 : b.big ? 20 : 15;
  const ux = Math.cos(b.a), uy = Math.sin(b.a);
  // tàn lửa phía sau
  for (let i = 1; i <= (big ? 4 : 2); i++) {
    g.globalAlpha = 0.8 - i * 0.15;
    g.fillStyle = i < 2 ? "#ffbd20" : "#de4b1e";
    const q = big ? 6 : 4, back = s * 0.35 + i * (big ? 8 : 6);
    g.fillRect(Math.round(b.x - ux * back + ((i * 7 + f * 3) % 5) - 2) - q / 2, Math.round(b.y - uy * back) - q / 2, q, q);
  }
  g.globalAlpha = 1;
  if (big && (b.boom ?? 1) < 0.35 && f) { // sắp nổ: chớp trắng
    g.drawImage(fromRows("flame-hot", FLAME[0], { o: "#ffffff", r: "#ffe066", y: "#ffffff", w: "#ffffff" }), Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
    return;
  }
  g.drawImage(fromRows(`flame${f}`, FLAME[f], FLAME_COL), Math.round(b.x - s / 2), Math.round(b.y - s / 2), s, s);
}
