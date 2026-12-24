/* ─────────────────────────────────────────────
   Sky War: hình miệng phun của Hoả Sơn = mảng đất nứt thành nhiều phiến (không phải hình tròn).
   Dùng chung cho nền (skyWarTerrain.js vẽ lúc nguội) và lớp động (skyWarHazardArt.js vẽ lúc sôi / phun).
   Vùng gây sát thương vẫn là vòng tròn v.r; mép hình lởm chởm quanh vòng đó, lệch trung bình dưới 10%.
   Đơn vị: điểm ảnh nền (1 điểm = 2 đơn vị thế giới).
───────────────────────────────────────────── */
import { hash, noise } from "./skyWarPeaks";

const cache = new Map();

/** { n, x0, y0, q, edge, id }: ô vuông n×n góc (x0, y0). q < 1 = trong mảng nứt; edge = cách khe nứt bao xa; id = phiến đá */
export function ventCells(v) {
  const key = `${v.x},${v.y},${v.r}`;
  if (cache.has(key)) return cache.get(key);
  const R = v.r / 2, half = Math.ceil(R * 1.3), n = half * 2, x0 = Math.round(v.x / 2) - half, y0 = Math.round(v.y / 2) - half;
  const q = new Float32Array(n * n), edge = new Float32Array(n * n), id = new Uint16Array(n * n);
  const S = 10, seed = v.x * 3 + v.y;
  // tâm các phiến đá, chia ô lệch
  const seeds = [], cols = Math.floor(n / S + 1) + 2; // số cột ô, tính cả ô -1
  for (let j = -1; j <= n / S + 1; j++) for (let i = -1; i <= n / S + 1; i++) {
    const k = seed + i * 73 + j * 179;
    seeds.push([(i + 0.1 + hash(k, 81) * 0.8) * S, (j + 0.1 + hash(k, 82) * 0.8) * S]);
  }
  // mép: mỗi góc một bán kính, nối thẳng cho gãy khúc
  const K = 10, spoke = Array.from({ length: K }, (_, i) => 0.8 + hash(seed + i, 83) * 0.34);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - half, dy = y + 0.5 - half, i = y * n + x;
      const a = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * K, k = Math.floor(a), f = a - k;
      q[i] = Math.hypot(dx, dy) / (R * (spoke[k % K] * (1 - f) + spoke[(k + 1) % K] * f)) + (noise(x / 3 + seed, y / 3) - 0.5) * 0.06;
      let d1 = 99, d2 = 99, who = 0;
      const wx = x + (noise(x / 4, y / 4 + 7) - 0.5) * 4, wy = y + (noise(x / 4 + 9, y / 4) - 0.5) * 4;
      // hai tâm gần nhất luôn nằm trong các ô kề (±2)
      const ci = Math.floor(wx / S) + 1, cj = Math.floor(wy / S) + 1;
      for (let j = Math.max(0, cj - 2); j <= Math.min(cols - 1, cj + 2); j++) for (let i2 = Math.max(0, ci - 2); i2 <= Math.min(cols - 1, ci + 2); i2++) {
        const s = j * cols + i2, d = Math.hypot(wx - seeds[s][0], wy - seeds[s][1]);
        if (d < d1) { d2 = d1; d1 = d; who = s; } else if (d < d2) d2 = d;
      }
      edge[i] = (d2 - d1) / 2;
      id[i] = who;
    }
  }
  const out = { n, x0, y0, q, edge, id };
  cache.set(key, out);
  return out;
}
