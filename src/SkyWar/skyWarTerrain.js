/* ─────────────────────────────────────────────
   Sky War: vẽ mặt đất và nước của bản đồ (chỉ vẽ, không có luật chơi).
   Tô từng điểm ảnh ở cỡ 640×360 (1 điểm = 2 đơn vị thế giới):
     1. lưới `land` → đường bờ cong, có răng cưa nhẹ
     2. khoảng cách tới bờ → dải nước nông/sâu, bãi cát, vách đất
     3. mảng màu nền, đường mòn, đường ray, hồ băng
     4. cây mọc rải rác và công trình khai trong `decor`
   Núi vẽ sau, ở skyWarPeaks.js. Phần chuyển động ở skyWarAmbient.js.
───────────────────────────────────────────── */
import { hash, noise } from "./skyWarPeaks";
import { makeCanvas } from "./skyWarSprites";
import { ventCells } from "./skyWarVentArt";
import { BIOMES, FIELD, PLANK as WOOD, PLANK_ASH, PLANK_SKY, RAIL, ROOFS, SHAPES, SLAB as SAND, SLAB_SKY, pal, rgb } from "./skyWarScenery";

export const LW = 640, LH = 360;
const CELL = 32, OFF_Y = -12; // lưới đất cao hơn màn hình một chút nên căn giữa
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => {
  const f = s => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return f(16) | f(8) | f(0);
};
const REEF = rgb("#4e9db8");
const FLOE = pal(["#5c86bb", "#c4daef", "#9fc0e0"]);
const LAKE = pal(["#8fb4da", "#e8f4ff", "#b5d4ef", "#9cc0e2", "#88b0d8", "#f4faff"]);
const GLOW = rgb("#ffc46b"), NIGHT = 0x1a2444;
// mảng đất nứt (miệng phun lúc nguội): khe, mặt phiến tối / sáng, mép phiến bắt sáng
const VENT_PAL = { crack: rgb("#7d2b26"), deep: rgb("#22141f"), plate: pal(["#35212e", "#3b2533", "#422a38"]), lit: rgb("#6e4e5c") };

/** Làm mượt đường gấp khúc rồi rải điểm cách đều nửa điểm ảnh; trả về [{x, y, s}] theo cỡ 640×360 */
export function smoothPath(points) {
  let p = points.map(([x, y]) => [x / 2, y / 2]);
  for (let k = 0; k < 4; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  const out = [];
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len * 2));
    for (let j = 0; j < n; j++) out.push({ x: a[0] + ((b[0] - a[0]) * j) / n, y: a[1] + ((b[1] - a[1]) * j) / n, s: s + (len * j) / n });
    s += len;
  }
  return out;
}

/** Khoảng cách gần đúng tới bờ (quét hai lượt) */
export function shoreDistance(land) {
  const d = new Float32Array(LW * LH).fill(999);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const i = y * LW + x, v = land[i];
      if ((x && land[i - 1] !== v) || (x < LW - 1 && land[i + 1] !== v) || (y && land[i - LW] !== v) || (y < LH - 1 && land[i + LW] !== v)) d[i] = 0;
    }
  }
  const relax = (i, x, y, dx, dy) => {
    const a = x + dx, b = y + dy;
    if (a >= 0 && b >= 0 && a < LW && b < LH) d[i] = Math.min(d[i], d[b * LW + a] + (dx && dy ? 1.41 : 1));
  };
  for (let k = 0; k < LW * LH; k++) {
    const x = k % LW, y = (k - x) / LW;
    relax(k, x, y, -1, 0); relax(k, x, y, 0, -1); relax(k, x, y, -1, -1); relax(k, x, y, 1, -1);
  }
  for (let k = LW * LH - 1; k >= 0; k--) {
    const x = k % LW, y = (k - x) / LW;
    relax(k, x, y, 1, 0); relax(k, x, y, 0, 1); relax(k, x, y, 1, 1); relax(k, x, y, -1, 1);
  }
  return d;
}

/** Tới tim đường gần nhất: d = khoảng cách, s = quãng đường đã đi (để đặt tà vẹt), rail = là đường ray */
function pathField(paths = []) {
  const d = new Float32Array(LW * LH).fill(99), s = new Float32Array(LW * LH), rail = new Uint8Array(LW * LH);
  for (const path of paths) {
    for (const p of smoothPath(path.points)) {
      for (let b = Math.max(0, Math.floor(p.y - 8)); b <= Math.min(LH - 1, p.y + 8); b++) {
        for (let a = Math.max(0, Math.floor(p.x - 8)); a <= Math.min(LW - 1, p.x + 8); a++) {
          const v = Math.hypot(a + 0.5 - p.x, b + 0.5 - p.y), i = b * LW + a;
          if (v < d[i]) { d[i] = v; s[i] = p.s; rail[i] = path.rail ? 1 : 0; }
        }
      }
    }
  }
  return { d, s, rail };
}

/** Vẽ mặt đất lên g. Trả về dữ liệu cho phần chuyển động: land (1 = đất), dist = khoảng cách tới bờ */
export function paintTerrain(g, map) {
  const biome = map.theme.biome;
  const isles = biome === "isles", desert = biome === "desert", polar = biome === "polar";
  const volcano = biome === "volcano", sky = biome === "sky", tech = biome === "tech";
  const bio = BIOMES[biome];
  const PLANK = volcano ? PLANK_ASH : sky ? PLANK_SKY : WOOD, SLAB = sky ? SLAB_SKY : SAND;
  const seed = map.id.charCodeAt(0);
  const px = new Uint32Array(LW * LH);
  const land = new Uint8Array(LW * LH);
  const clay = new Uint8Array(LW * LH);

  /* 1. Đường bờ */
  const cell = (c, r) => map.land[clamp(r, 0, map.land.length - 1)][clamp(c, 0, map.land[0].length - 1)];
  const ease = v => v * v * (3 - 2 * v);
  // tỉ lệ ô loại đó quanh (x, y), 0..1
  const COLS = map.land[0].length + 4, ROWS = map.land.length + 4; // chừa 2 ô mỗi bên
  const gridOf = test => Float32Array.from({ length: COLS * ROWS }, (_, i) => (test(cell((i % COLS) - 2, Math.floor(i / COLS) - 2)) ? 1 : 0));
  const field = (x, y, grid) => {
    const a = x / CELL + 1.5, b = (y - OFF_Y) / CELL + 1.5;
    const c = Math.floor(a), r = Math.floor(b), u = ease(a - c), v = ease(b - r), i = r * COLS + c;
    return (grid[i] * (1 - u) + grid[i + 1] * u) * (1 - v) + (grid[i + COLS] * (1 - u) + grid[i + COLS + 1] * u) * v;
  };
  const anyLand = gridOf(k => k !== "."), dirt = gridOf(k => k === "D"), grass = gridOf(k => k === "G");
  // 1 = ngay sát ngoài mép núi, lớn hơn là xa hơn
  const peakGap = (x, y) => {
    let best = 99;
    for (const p of map.peaks) {
      const n = p.n ?? 2, u = Math.abs((x * 2 - p.x) / (p.rx + 8)), v = Math.abs((y * 2 - p.y) / (p.ry + 8));
      if (u < 1.5 && v < 1.5) best = Math.min(best, (u ** n + v ** n) ** (1 / n));
    }
    return best;
  };
  // cách miệng phun gần nhất, tính theo bán kính miệng (1 = đúng mép)
  const ventGap = (x, y) => (map.vents ?? []).reduce((m, v) => Math.min(m, Math.hypot(x * 2 - v.x, y * 2 - v.y) / v.r), 99);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      let f = (field(x - 8, y - 5, anyLand) + field(x + 8, y - 5, anyLand) + field(x - 8, y + 5, anyLand) + field(x + 8, y + 5, anyLand)) / 4;
      if (!tech) f += (noise(x / 15 + seed, y / 15) - 0.5) * 0.34 + (noise(x / 5, y / 5 + seed) - 0.5) * 0.12;
      const i = y * LW + x;
      const vg = volcano ? ventGap(x, y) : 99, pg = peakGap(x, y);
      land[i] = f > 0.5 || pg < 1.06 || vg < 1.45 ? 1 : 0;
      if (volcano && land[i]) clay[i] = noise(x / 46 + 13, y / 40) + (noise(x / 9, y / 9 + 3) - 0.5) * 0.16 > 0.58 ? 1 : 0; // vùng đất đỏ
      if (isles && land[i]) clay[i] = field(x, y, dirt) > field(x, y, grass) ? 1 : 0;
    }
  }
  const dist = shoreDistance(land);
  const path = pathField(map.paths);
  const lakeAt = (x, y) => {
    if (!map.lakes) return 9;
    let best = 9;
    for (const [cx, cy, rx, ry] of map.lakes) best = Math.min(best, Math.hypot((x * 2 - cx) / rx, (y * 2 - cy) / ry));
    return best + (noise(x / 8, y / 8) - 0.5) * 0.3;
  };

  /* 2. Nước */
  // tảng băng trôi: chia ô lệch, mỗi ô một tảng
  const floeAt = (x, y) => {
    const S = 15, cx = Math.floor(x / S), cy = Math.floor(y / S);
    let a = 99, b = 99, id = 0, oy = 0;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const k = (cx + i) * 73 + (cy + j) * 179;
        const sx = (cx + i + 0.2 + hash(k, 21) * 0.6) * S, sy = (cy + j + 0.2 + hash(k, 22) * 0.6) * S;
        const u = x - sx, v = (y - sy) * 1.25, turn = hash(k, 25) * 3;
        const p = Math.abs(u * Math.cos(turn) + v * Math.sin(turn)), q = Math.abs(v * Math.cos(turn) - u * Math.sin(turn));
        const d = Math.max(p, q * 1.3, (p + q) * 0.78); // khối nhiều cạnh, xoay mỗi tảng một kiểu
        if (d < a) { b = a; a = d; id = k; oy = y - sy; } else if (d < b) b = d;
      }
    }
    const size = 2 + hash(id, 24) ** 2 * 6;
    if (hash(id, 23) < 0.66 || a >= size || b - a <= 2.5) return null;
    const plate = volcano ? bio.crust : FLOE; // trên dung nham là phiến đá nguội trôi
    return a > size - 1.3 ? plate[oy > 0 ? 0 : 1] : plate[2];
  };
  // xoáy bão: các dải mây cuộn vào tâm, giữa là mắt bão sáng
  const eyeAt = (x, y) => Math.hypot(x - 320, (y - 180) * 1.85) + (noise(x / 13, y / 9) - 0.5) * 26;
  const swirlAt = (x, y) => {
    const ex = x - 320, ey = (y - 180) * 1.85, rad = Math.hypot(ex, ey);
    return (0.5 + 0.5 * Math.sin(Math.atan2(ey, ex) * 3 - Math.log(rad + 30) * 6 + (noise(x / 30, y / 18) - 0.5) * 1.6)) * 0.74 + noise(x / 11, y / 7) * 0.26;
  };
  const waterAt = (x, y, d) => {
    if (sky) { // vách đất dưới đảo bay, đáy lởm chởm
      const deep = 7 + Math.floor(noise(x / 4, 3) * 8);
      for (let k = 1; k <= deep && y >= k; k++) if (land[(y - k) * LW + x]) return k === deep ? bio.ink : bio.cliff[Math.min(3, Math.floor((k / deep) * 4))];
    } else if (bio.bank) { // bờ phía bắc là vách đứng, lộ ra vài điểm ảnh
      for (let k = 1; k <= 5 && y >= k; k++) if (land[(y - k) * LW + x]) return bio.bank[k < 2 ? 0 : k < 4 ? 1 : 2];
    }
    if (tech) { // bể năng lượng: mép rực, dưới sâu là lưới ống dẫn
      const c = bio.water[d < 2 ? 0 : d < 4 ? 1 : d < 8 ? 2 : d < 14 ? 3 : 4], gx = x % 20, gy = y % 20;
      return d < 5 ? c : gx < 2 && gy < 2 ? bio.node : gx === 0 || gy === 0 ? bio.conduit : c;
    }
    const depth = d + (noise(x / 11, y / 11) - 0.5) * 9;
    const c = bio.water[depth < 3 ? 0 : depth < 8 ? 1 : depth < 16 ? 2 : depth < 28 ? 3 : 4];
    if (isles && d > 3 && d < 15 && noise(x / 4, y / 4) > 0.83) return mix(c, REEF, 0.35);
    if (sky) {
      const e = eyeAt(x, y), v = swirlAt(x, y);
      let s;
      if (e < 150) s = bio.eye[e < 40 ? 0 : e < 75 ? 1 : e < 105 ? 2 : e < 132 ? 3 : 4];
      else {
        const k = Math.max(0, Math.min(4, Math.floor(v * 6 - 0.6)));
        s = bio.swirl[k < 4 && Math.floor(swirlAt(x, y + 2) * 6 - 0.6) > k ? k + 1 : k]; // mép trên mỗi lớp mây bắt sáng
      }
      const sx = x - 10, sy = y - 24;
      return sx >= 0 && sy >= 0 && land[sy * LW + sx] ? mix(s, bio.shadow, 0.4) : s;
    }
    return ((polar || volcano) && d > 5 && floeAt(x, y)) || c;
  };

  /* 3. Đất */
  const groundAt = (x, y, d, i) => {
    if (tech) { // tấm sàn thép 28×20, đường ghép sáng một bên; vài tấm là lưới thông gió hoặc có dải đèn
      if (d < 1.5) return bio.rim[0];
      if (d < 2.5) return bio.rim[1];
      const col = Math.floor(x / 28), row = Math.floor(y / 20), u = x % 28, v = y % 20, kind = hash(col * 31 + row * 17, 12);
      if (d < 6 && kind > 0.62) return bio.stripe[(x + y) % 8 < 4 ? 0 : 1];
      if (peakGap(x, y) < 1.12) return bio.scree[(x + y) % 6 < 3 ? 0 : 1];
      if (u === 0 || v === 0) return bio.seam;
      if (u === 1 || v === 1) return bio.edge;
      if ((u === 4 || u === 25) && (v === 4 || v === 17)) return bio.bolt;
      if (kind < 0.09 && u > 5 && u < 24 && v > 4 && v < 17) return v % 3 === 0 ? bio.grate : bio.ground[1];
      if (kind > 0.93 && v === 10 && u > 6 && u < 23) return bio.light;
      return bio.ground[Math.floor(hash(col * 7 + row * 41, 13) * 3) + (hash(i, 6) > 0.985 ? 1 : 0)];
    }
    const b = clay[i] ? (volcano ? BIOMES.scoria : BIOMES.clay) : bio;
    const w = d + (noise(x / 6, y / 6) - 0.5) * 3;
    if (desert) { // cỏ ven sông
      if (w < 4 && noise(x / 9, y / 9 + 30) > 0.42) return b.shore[hash(i, 3) > 0.7 ? 0 : 1];
    } else if (w < (polar ? 3.2 : 5)) return b.shore[w < 1 ? 0 : w < 3 ? 1 : 2];
    else if (w < 6 && isles) return b.rim;
    const l = lakeAt(x, y);
    if (l < 1) {
      if (l > 0.93) return LAKE[0];
      if (Math.abs(noise(x / 10 + 3, y / 10) - 0.5) < 0.018 || Math.abs(noise(x / 7, y / 7 + 50) - 0.5) < 0.014) return LAKE[1];
      return LAKE[(x + y) % 17 < 2 && noise(x / 8, y / 8) > 0.5 ? 2 : l > 0.6 ? 3 : 4];
    }
    if (l < 1.09) return LAKE[5];
    if (peakGap(x, y) < 0.98 + noise(x / 5, y / 5) * 0.22) return (clay[i] ? b.ground : bio.scree)[hash(i, 4) > 0.75 ? 1 : 0];
    const n = noise(x / 34 + seed, y / 34) * 0.65 + noise(x / 11, y / 11 + seed) * 0.35;
    let tone = n < 0.36 ? 0 : n < 0.5 ? 1 : n < 0.66 ? 2 : 3;
    if (desert) { // gợn cát và đất nứt, mỗi thứ chiếm vài vùng
      const zone = noise(x / 60 + 11, y / 60) + (noise(x / 13, y / 13) - 0.5) * 0.12;
      if (zone > 0.6) {
        const wave = Math.sin((y + noise(x / 18, y / 26) * 26) * 0.62);
        if (wave > 0.82) tone = Math.min(3, tone + 1);
        else if (wave < -0.86) tone = Math.max(0, tone - 1);
      } else if (zone < 0.3 && Math.abs(noise(x / 9, y / 9) - 0.5) < 0.02) return b.tuft[0];
    } else if (volcano && Math.abs(noise(x / 14 + 4, y / 14) - 0.5) < 0.008) return b.tuft[0]; // vết nứt trên đá
    else if (polar && Math.sin((y * 0.8 + x * 0.35 + noise(x / 22, y / 22) * 30) * 0.4) > 0.93) tone = 3; // gió tạo vệt trên tuyết
    const h = hash(i, 6);
    if (h > 0.988) return b.tuft[1];
    if (h < 0.014) return b.tuft[0];
    return b.ground[tone];
  };
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const i = y * LW + x, pd = path.d[i], ps = path.s[i];
      let c = land[i] ? groundAt(x, y, dist[i], i) : waterAt(x, y, dist[i]);
      const over = !land[i] || dist[i] < 2; // chỗ này phải bắc cầu
      if (path.rail[i] && pd < 5.5) {
        if (over) c = pd > 4.6 ? PLANK[3] : PLANK[ps % 3 < 1 ? 0 : 1];
        else if (pd < 5) c = mix(c, RAIL[0], 0.28);
        if (pd < 4 && ps % 4 < 1.6) c = RAIL[over ? 0 : 1];
        if (pd > 1.7 && pd < 2.8) c = RAIL[2];
      } else if (over) {
        if (pd < 4.5) c = pd > 3.5 ? PLANK[3] : PLANK[ps % 4 < 1 ? 0 : pd < 1 ? 2 : 1];
      } else {
        const e = pd + (noise(x / 3, y / 3) - 0.5) * 2;
        if (e < 3.3) c = (map.theme.path ?? bio.path)[e < 2.3 ? 1 : 0];
      }
      if (volcano && land[i] && dist[i] < 9 && pd > 4) c = mix(c, bio.glow, dist[i] < 3 ? 0.3 : dist[i] < 6 ? 0.17 : 0.08); // dung nham hắt sáng lên bờ
      px[i] = c;
    }
  }

  /* 3b. Miệng phun lúc nguội: đất vỡ thành phiến, khe đỏ sẫm (lớp động vẽ dung nham trào lên từ các khe) */
  for (const v of map.vents ?? []) {
    const { n, x0, y0, q, edge, id } = ventCells(v);
    for (let k = 0; k < n * n; k++) {
      const x = x0 + (k % n), y = y0 + Math.floor(k / n), i = y * LW + x;
      if (x < 0 || y < 0 || x >= LW || y >= LH) continue;
      if (q[k] < 1) {
        const up = k >= n + 1 && edge[k - n - 1] < 0.9;
        px[i] = edge[k] < 0.9 ? (q[k] < 0.7 ? VENT_PAL.crack : VENT_PAL.deep) : up ? VENT_PAL.lit : VENT_PAL.plate[id[k] % 3];
      } else if (q[k] < 1.07) px[i] = VENT_PAL.deep;
      else if (q[k] < 1.22 && land[i] && edge[k] < 0.7) px[i] = VENT_PAL.deep; // vết nứt lan ra ngoài
    }
  }

  /* 4. Cây và công trình: gom vào một danh sách, vẽ từ bắc xuống nam.
        Mỗi hình là danh sách điểm [dx, dy, màu] tính từ chân. */
  const stamps = [];
  const add = (x, y, dots, opt) => stamps.push({ x: Math.round(x), y: Math.round(y), dots, ...opt });
  const shape = (name, x, y) => {
    const { r, c } = SHAPES[name], w = r[0].length, dots = [];
    r.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") dots.push([i - (w >> 1), j - r.length + 1, c[ch]]); }));
    add(x, y, dots);
  };
  const canopy = (x, y, r, tones, id) => {
    const dots = [[0, 2, bio.trunk], [1, 2, bio.trunk]];
    for (let b = -r; b <= r; b++) {
      for (let a = -r; a <= r; a++) {
        if (Math.hypot(a, b) > r + 0.25 + (hash(id + a * 7 + b, 41) - 0.5) * 0.5) continue;
        const light = (-a - b * 1.3) / r + (hash(id + a * 13 + b * 5, 42) - 0.5) * 0.9;
        dots.push([a, b - r + 1, tones[light > 0.65 ? 2 : light > -0.5 ? 1 : 0]]);
      }
    }
    add(x, y, dots);
  };
  const pine = (x, y, k) => {
    const dots = [[0, 1, bio.trunk], [0, 2, bio.trunk]];
    const widths = [0, 1, 2, 1, 2, 3, 2, 3, 4].slice(0, 6 + k);
    widths.forEach((w, j) => {
      for (let a = -w; a <= w; a++) {
        const tip = j < 2 || w < widths[j - 1] || Math.abs(a) >= widths[j - 1]; // mép trên của tầng lá
        dots.push([a, j - widths.length + 1, bio.pine[polar ? (tip && a < w ? 2 : a > 0 ? 0 : 1) : a > 0 ? 0 : a < -1 ? 2 : 1]]);
      }
    });
    add(x, y, dots);
  };
  const house = (x, y, roof) => {
    const { top, wall, wall2, win, door } = ROOFS[roof];
    const dots = [[3, -11, wall2], [4, -11, wall2], [3, -12, wall2], [4, -12, wall2]];
    for (let j = 0; j < 11; j++) {
      for (let a = -6; a <= 6; a++) {
        if (j < 6) {
          if (Math.abs(a) <= 4 + Math.min(2, j)) dots.push([a, j - 10, top[j === 0 ? 2 : j > 3 || (j + a) % 4 === 0 ? 1 : 0]]);
        } else if (Math.abs(a) <= 5) {
          const isDoor = j > 7 && (a === 0 || a === 1), isWin = (j === 7 || j === 8) && Math.abs(a) === 3;
          dots.push([a, j - 10, isDoor ? door : isWin ? win : a > 3 ? wall2 : wall]);
        }
      }
    }
    add(x, y, dots);
  };
  // mảng nằm sát đất, không có bóng
  const flat = (x, y, w, h, fn) => {
    for (let b = 0; b < h; b++) {
      for (let a = 0; a < w; a++) {
        const X = Math.round(x) - (w >> 1) + a, Y = Math.round(y) - (h >> 1) + b;
        if (X < 0 || Y < 0 || X >= LW || Y >= LH || !land[Y * LW + X] || dist[Y * LW + X] < 4) continue;
        const c = fn(a, b);
        if (c !== null) px[Y * LW + X] = c;
      }
    }
  };
  const BUILD = {
    house: (x, y, o) => house(x, y, volcano ? "ash" : sky ? "slate" : o ?? "red"),
    cabin: (x, y) => house(x, y, "snow"),
    pine: (x, y) => pine(x, y, 3),
    field: (x, y, o) => flat(x, y, 25, 17, (a, b) => {
      if (a === 0 || b === 0 || a === 24 || b === 16) return (a + b) % 4 === 0 ? PLANK[0] : null;
      return FIELD[o][b % 4 === 0 ? 1 : b % 4 === 2 && hash(a * 9 + b, 8) > 0.4 ? 2 : 0];
    }),
    // sân lát đá dưới chân công trình ở sảnh; opt = bán kính (điểm ảnh)
    plaza: (x, y, r = 20) => {
      const w = Math.round(r * 2.3), h = Math.round(r * 1.5);
      flat(x, y, w, h, (a, b) => {
        const u = (a - w / 2) / (w / 2), v = (b - h / 2) / (h / 2), d = u * u + v * v + (noise(a / 3 + x, b / 3) - 0.5) * 0.12;
        if (d > 1) return null;
        if (d > 0.86) return SLAB[3];
        return SLAB[a % 7 === 0 || b % 5 === 0 ? 2 : hash(Math.floor(a / 7) * 13 + Math.floor(b / 5) * 7 + x, 10) > 0.5 ? 0 : 1];
      });
    },
    // sân đá có chữ H (bãi đáp ở sảnh)
    helipad: (x, y, r = 30) => {
      BUILD.plaza(x, y, r);
      const H_MARK = rgb("#ffffff");
      const H = ["#..#", "#..#", "####", "#..#", "#..#"];
      const k = Math.max(2, Math.round(r / 9));
      H.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch !== "#") return;
        for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
          const X = Math.round(x - 2 * k + i * k + dx), Y = Math.round(y - 2.5 * k + j * k + dy);
          if (X >= 0 && Y >= 0 && X < LW && Y < LH) px[Y * LW + X] = H_MARK;
        }
      }));
    },
    temple: (x, y) => {
      flat(x, y, 35, 25, (a, b) => {
        if (hash(a * 31 + b * 7, 9) > 0.95 || (a < 3 && b < 5) || (a > 29 && b > 20)) return null;
        if (b > 22 || a > 33) return SLAB[3];
        return SLAB[a % 8 === 0 || b % 6 === 0 ? 2 : hash((a >> 3) + Math.floor(b / 6) * 9, 10) > 0.5 ? 0 : 1];
      });
      for (const [a, b, h] of [[-13, -7, 7], [-4, -8, 9], [5, -8, 4], [14, -7, 9], [-13, 9, 5], [-4, 10, 8], [5, 10, 9], [14, 9, 3]]) {
        const dots = [];
        for (let j = 0; j < h; j++) for (let i = -1; i <= 1; i++) dots.push([i, -j, SLAB[i > 0 ? 2 : j === h - 1 ? 4 : 0]]);
        if (h > 7) dots.push([-2, 1 - h, SLAB[0]], [2, 1 - h, SLAB[2]]);
        add(x + a, y + b, dots);
      }
    },
  };
  const ROOM = { temple: 25, field: 19, barrel: 7 }; // khoảng trống chừa quanh công trình
  const taken = map.itemSpots.map(([x, y]) => [x / 2, y / 2, 13]);
  for (const [kind, wx, wy, opt] of map.decor) {
    const round = kind === "plaza" || kind === "helipad";
    taken.push([wx / 2, wy / 2, round ? (opt ?? 20) + 4 : ROOM[kind] ?? 15]);
    if (BUILD[kind]) BUILD[kind](wx / 2, wy / 2, opt);
    else shape(kind, wx / 2, wy / 2);
  }

  // cây mọc theo rừng: chia ô 10 điểm ảnh, trong ô lệch ngẫu nhiên
  const S = 10, debris = pal(map.theme.debris);
  for (let r = 0; r < LH / S; r++) {
    for (let c = 0; c < LW / S; c++) {
      const id = r * 97 + c + seed * 1000;
      const x = Math.floor((c + 0.1 + hash(id, 1) * 0.8) * S), y = Math.floor((r + 0.1 + hash(id, 2) * 0.8) * S), i = y * LW + x;
      if (!land[i]) { // đá nhỏ nhô lên mặt nước
        if (!polar && !sky && !volcano && !tech && path.d[i] > 8 && dist[i] > 5 && dist[i] < 16 && hash(id, 3) > 0.94) {
          add(x, y, [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [2, 0, 0], [-1, -1, 1], [0, -1, 1], [1, -1, 0], [0, -2, 2], [1, -2, 1]].map(([a, b, k]) => [a, b, debris[k]]), { wet: true });
        }
        continue;
      }
      if (dist[i] < 8 || path.d[i] < 7 || path.d[Math.max(0, i - 6 * LW)] < 7 || peakGap(x, y) < 1.4 || lakeAt(x, y) < 1.25) continue;
      if (taken.some(([a, b, d]) => Math.hypot(x - a, (y - 4 - b) * 1.1) < d)) continue;
      const wood = noise(x / 42 + seed * 3, y / 42), roll = hash(id, 3), pick = hash(id, 4);
      if (tech) { // sàn trống, thỉnh thoảng có thùng hàng, đèn
        if (roll < 0.018) shape(pick > 0.5 ? "crates" : "lamp", x, y);
      } else if (volcano) { // cây cháy, đá vỏ chai, đá vụn, than hồng
        if (ventGap(x, y) < 1.35) continue;
        if (wood > 0.6 && roll < 0.2) shape(pick > 0.35 ? "charred" : "obsidian", x, y);
        else if (roll < 0.012) shape("charred", x, y);
        else if (roll < 0.04) add(x, y, [[-1, 0, 0], [0, 0, 0], [1, 0, 1], [0, -1, 1], [-1, -1, 1], [0, -2, 2], [2, 0, 0]].map(([a, b, k]) => [a, b, debris[k]]));
        else if (roll > 0.97) for (let k = 0; k < 4; k++) {
          const a = x + Math.floor(hash(id + k, 5) * 8), b = y + Math.floor(hash(id + k, 6) * 6);
          if (a < LW && b < LH && land[b * LW + a]) px[b * LW + a] = bio.flowers[k % 3];
        }
      } else if (sky && roll > 0.86 && roll < 0.89) {
        shape("spark", x, y);
      } else if (desert) {
        if (dist[i] < 20 && roll < 0.3) shape("palm", x, y);
        else if (roll < (wood > 0.58 ? 0.2 : 0.025)) shape("cactus", x, y);
        else if (roll > 0.93) { // bụi cỏ khô
          add(x, y, [[-2, 0], [-1, -1], [0, 0], [0, -2], [1, -1], [2, 0], [1, 0], [-1, 0]].map(([a, b], k) => [a, b, bio.shore[k % 2]]), { low: true });
        }
      } else if (roll < (wood > 0.56 ? (sky ? 0.42 : 0.72) : 0.06)) {
        if (polar) pine(x, y, Math.floor(pick * 4));
        else if (clay[i] || pick > 0.72) pine(x, y, 1 + (Math.floor(pick * 10) % 3));
        else canopy(x, y, pick > 0.35 ? 4 : 3, bio.tree[wood > 0.64 ? 1 : 0], id);
      } else if (roll > 0.9 && !clay[i]) { // khóm hoa, đốm tuyết
        for (let k = 0; k < 5; k++) {
          const a = x + Math.floor(hash(id + k, 5) * 8), b = y + Math.floor(hash(id + k, 6) * 6);
          if (a < LW && b < LH && land[b * LW + a]) px[b * LW + a] = bio.flowers[Math.floor(pick * 3)];
        }
      }
    }
  }
  stamps.sort((a, b) => a.y - b.y);

  // ánh lửa và đèn cửa sổ hắt xuống tuyết
  for (const [kind, wx, wy] of polar || volcano || sky || tech ? map.decor : []) {
    if (kind !== "lamp" && kind !== "cabin" && kind !== "fire" && kind !== "house" && kind !== "spark") continue;
    const cx = wx / 2, cy = wy / 2 + 2;
    for (let y = Math.max(0, Math.floor(cy - 20)); y < Math.min(LH, cy + 20); y++) {
      for (let x = Math.max(0, Math.floor(cx - 26)); x < Math.min(LW, cx + 26); x++) {
        const i = y * LW + x, d = Math.hypot((x - cx) / 1.3, y - cy) + ((x + y) % 2) * 1.5;
        if (land[i] && d < 19) px[i] = mix(px[i], kind === "spark" || kind === "lamp" ? 0x8ff5ff : GLOW, d < 7 ? 0.42 : d < 13 ? 0.24 : 0.1);
      }
    }
  }

  const shadow = new Uint8Array(LW * LH);
  const each = (s, dx, dy, fn) => {
    for (const [a, b, c] of s.dots) {
      const x = s.x + a + dx, y = s.y + b + dy;
      if (x >= 0 && y >= 0 && x < LW && y < LH) fn(y * LW + x, c);
    }
  };
  for (const s of stamps) if (!s.low && !s.wet) each(s, 3, 2, i => { shadow[i] = 1; });
  for (let i = 0; i < px.length; i++) if (shadow[i]) px[i] = mix(px[i], NIGHT, 0.24);
  for (const s of stamps) {
    const ink = s.wet ? bio.water[0] : bio.ink;
    if (!s.low) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) each(s, a, b, i => { px[i] = ink; });
    each(s, 0, 0, (i, c) => { px[i] = c; });
  }

  g.drawImage(paintMask((x, y, i) => [px[i] >> 16, (px[i] >> 8) & 255, px[i] & 255, 255]), 0, 0);
  return { land, dist };
}

/** Canvas cỡ 640×360, màu từng điểm lấy từ fn(x, y, i) → [r, g, b, a] hoặc null */
export function paintMask(fn) {
  const [c, g] = makeCanvas(LW, LH);
  const out = g.createImageData(LW, LH);
  for (let y = 0; y < LH; y++) {
    for (let x = 0; x < LW; x++) {
      const i = y * LW + x, v = fn(x, y, i);
      if (v) out.data.set(v, i * 4);
    }
  }
  g.putImageData(out, 0, 0);
  return c;
}
