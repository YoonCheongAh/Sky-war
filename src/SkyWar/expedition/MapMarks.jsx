/* ─────────────────────────────────────────────
   Dấu ải trên bản đồ viễn chinh: điểm tròn pixel (thay ô vuông) và lá cờ cắm trên ải đã qua.
   Màu tô bằng class trong progressStyles.js (.sw-exdot .f/.h/.e/.o) nên đổi theo trạng thái ải bằng CSS.
     o viền mực · e vòng trong (đỏ nếu ải có tinh anh / trùm, còn lại như thân) · h ánh sáng góc trên trái · f thân
───────────────────────────────────────────── */

/** Lưới điểm tròn n×n ô: mỗi ô một lớp màu */
function discCells(n) {
  const c = (n - 1) / 2, r = n / 2;
  const inside = (x, y) => x >= 0 && y >= 0 && x < n && y < n && Math.hypot(x - c, y - c) <= r - 0.15;
  const kind = {};
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!inside(x, y)) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !inside(x + dx, y + dy));
    kind[`${x},${y}`] = edge ? "o" : "f";
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (kind[`${x},${y}`] !== "f") continue;
    const ring = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => kind[`${x + dx},${y + dy}`] === "o");
    if (ring) kind[`${x},${y}`] = "e";
    else if ((x - c) + (y - c) < -n * 0.3) kind[`${x},${y}`] = "h";
  }
  return Object.entries(kind).map(([k, v]) => [...k.split(",").map(Number), v]);
}
const CELLS = { 12: discCells(12), 16: discCells(16) };

/** Điểm tròn của một ải (n ô, mỗi ô 4px) */
export function StageDot({ big = false }) {
  const n = big ? 16 : 12;
  return (
    <svg className="sw-exdot" width={n * 4} height={n * 4} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" aria-hidden="true">
      {CELLS[n].map(([x, y, k]) => <rect key={`${x}.${y}`} className={k} x={x} y={y} width="1" height="1" />)}
    </svg>
  );
}

/* Cờ cắm trên ải đã qua: cán mực, lá cờ đỏ có sao vàng
   o viền · p cán · c vải cờ · y sao */
const FLAG = [
  "oo......",
  "opooooo.",
  "opcccyco",
  "opccyyco",
  "opcccyco",
  "opccccco",
  "opooooo.",
  "op......",
  "op......",
  "op......",
  "op......",
  "op......",
  "oo......",
];
const FLAG_CELLS = FLAG.flatMap((row, y) => [...row].map((k, x) => [x, y, k]).filter(([, , k]) => k !== "."));

export function StageFlag() {
  return (
    <svg className="sw-exflag" width={FLAG[0].length * 3} height={FLAG.length * 3} viewBox={`0 0 ${FLAG[0].length} ${FLAG.length}`}
      shapeRendering="crispEdges" aria-hidden="true">
      {FLAG_CELLS.map(([x, y, k]) => <rect key={`${x}.${y}`} className={k} x={x} y={y} width="1" height="1" />)}
    </svg>
  );
}
