/* Cắt tiếng bắn thu sẵn thành src/SkyWar/assets/shots/<bộ>.mp3. Cần ffmpeg trong máy.
     node tools/bake-shots.mjs D:/Sound
   Mỗi bộ một thư mục con, 4 file mp3 (#1..#4). Từng biến thể: bỏ khoảng im đầu, lọc bớt tiếng trầm / thêm độ rõ, cân độ to ngang các bộ khác. */
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { loudness, shotSpec } from "../src/SkyWar/skyWarShotSounds.js";
import { SHOT_SAMPLES, SAMPLE_RATE as R, SAMPLE_BOOST, sampleLayout } from "../src/SkyWar/skyWarShotSamples.js";

/* takes: 5 biến thể, mỗi cái là các lớp { n: file, from: tìm tiếng nổ từ giây này, vol } chồng nhau.
   tails: file + giây lấy đuôi; null = nối tiếp ngay sau phần đầu của chính biến thể đó.
   eq: [loại, tần số, dB hoặc Q]. head / tail: độ to đích */
const X = (n, from = 0, vol = 1) => ({ n, from, vol });
const SETS = {
  thunder: { dir: "electric bird", head: 0.0225, tail: 0.0095, edge: 0.0015, eq: [["hp", 75], ["low", 220, -5], ["high", 3000, 4]],
    takes: [[X(2)], [X(4)], [X(1)], [X(3)], [X(3, 0, 0.8), X(2, 0, 0.7)]], tails: [null, null, null, null, null] },
  dragon: { dir: "fire dragon", snap: 0.8, head: 0.0195, tail: 0.0085, edge: 0.005, eq: [["hp", 85], ["low", 260, -8], ["high", 1500, 7]],
    takes: [[X(1, 0.12)], [X(2)], [X(2, 0.6)], [X(3, 0.18)], [X(4, 0.25)]], tails: [null, [1, 0.7], null, null, null] },
  // tiếng ma gốc hơn 90% nằm dưới 150 Hz: hạ trầm, nâng giữa để loa nhỏ vẫn nghe được
  ghost: { dir: "ghost", head: 0.0205, tail: 0.0095, wail: 0.0075, edge: 0.0015, eq: [["hp", 70], ["low", 240, -11], ["high", 700, 6]],
    takes: [[X(4)], [X(2)], [X(1)], [X(3)], [X(1, 0, 0.7), X(4, 0, 0.7)]], tails: [null, null, null, null, [3, 0.45]],
    wails: [[2, 0.34], [3, 0.45], [4, 0.4], [2, 0.75], [3, 0.8]], wailEq: [["hp", 330], ["hp", 330]] },
};

/** Lọc biquad theo công thức RBJ */
function filter(d, [type, f, db]) {
  const w = 2 * Math.PI * f / R, c = Math.cos(w), al = Math.sin(w) / 2 * Math.SQRT2, A = 10 ** ((db ?? 0) / 40), q = 2 * Math.sqrt(A) * al;
  const [b0, b1, b2, a0, a1, a2] = type === "hp" ? [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + al, -2 * c, 1 - al]
    : type === "low" ? [A * (A + 1 - (A - 1) * c + q), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - q), A + 1 + (A - 1) * c + q, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - q]
    : [A * (A + 1 + (A - 1) * c + q), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - q), A + 1 - (A - 1) * c + q, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - q];
  const out = new Float32Array(d.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
  return out;
}
/** Chỗ tiếng nổ bật lên: khung 4 ms đầu tiên đạt snap lần mức to nhất trong 0,25 giây kế tiếp */
function onset(d, from, snap = 0.5) {
  const n = Math.round(0.004 * R), start = Math.round(from * R), e = [];
  for (let k = 0; k < 62; k++) { let s = 0; for (let i = 0; i < n; i++) s += d[start + k * n + i] ** 2; e.push(Math.sqrt(s / n)); }
  const top = Math.max(...e);
  return start + Math.max(0, e.findIndex(x => x > top * snap) - 1) * n;
}
const part = (d, at, len, fadeIn, fadeOut) => {
  const n = Math.round(len * R), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / R; out[i] = (d[at + i] ?? 0) * Math.min(1, t / fadeIn) * Math.min(1, (len - t) / fadeOut) ** 1.5; }
  return out;
};
const scaled = (d, k) => d.map(x => x * k);
/** Độ to nhất của một đoạn 110 ms (đuôi có chỗ to không nằm ở đầu) */
const topLoud = d => { let m = 0; for (let i = 0; i + 4851 <= d.length; i += 1200) m = Math.max(m, loudness(d.subarray(i, i + 4851), R)); return m; };

const src = process.argv[2];
if (!src) throw new Error("Thiếu thư mục file gốc, ví dụ: node tools/bake-shots.mjs D:/Sound");
for (const [id, set] of Object.entries(SETS)) {
  const files = readdirSync(join(src, set.dir)).filter(f => f.endsWith(".mp3")).sort();
  const raw = files.map(f => { const b = execFileSync("ffmpeg", ["-v", "error", "-i", join(src, set.dir, f), "-ac", "1", "-ar", String(R), "-f", "f32le", "-"], { maxBuffer: 1 << 26 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); });
  const wet = raw.map(d => set.eq.reduce(filter, d));
  const { list, total } = sampleLayout(id), out = new Float32Array(Math.round(total * R)), len = SHOT_SAMPLES[id].len;
  const heads = set.takes.map(layers => {
    const mix = new Float32Array(Math.round((len.head + len.tail + 1) * R));
    for (const l of layers) { const d = wet[l.n - 1], at = onset(d, l.from, set.snap), k = l.vol / topLoud(d.subarray(at, at + R / 4)) * set.head; for (let i = 0; i < mix.length; i++) mix[i] += (d[at + i] ?? 0) * k; }
    // cân theo cả lúc nổ lẫn chỗ to nhất: file to dần vẫn có lực ở đầu mà không át các biến thể khác
    return scaled(mix, set.head / Math.sqrt(loudness(mix, R) * topLoud(mix.subarray(0, Math.round(shotSpec(id).dur * R)))));
  });
  const cut = (d, target) => scaled(d, Math.min(8, target / topLoud(d)));
  for (const { part: p, v, at, len: L } of list) {
    let seg;
    if (p === "head") seg = part(heads[v], 0, L, set.edge, 0.08);
    else if (p === "tail") {
      // đuôi nối tiếp đúng chỗ phần đầu đang chạy tới (at của bộ), nâng tối đa 2 lần để sau tràng đạn vẫn nghe ra
      const own = !set.tails[v], d = own ? heads[v] : wet[set.tails[v][0] - 1], from = Math.round((own ? shotSpec(id).at : set.tails[v][1]) * R);
      seg = part(d, from, L, 0.05, L * 0.6);
      seg = own ? scaled(seg, Math.min(2, set.tail / topLoud(seg))) : cut(seg, set.tail);
    } else { const [n, from] = set.wails[v]; seg = cut(part(set.wailEq.reduce(filter, raw[n - 1]), Math.round(from * R), L, 0.06, L * 0.6), set.wail); }
    const o = Math.round(at * R);
    seg.forEach((x, i) => { const y = x * SAMPLE_BOOST; out[o + i] = Math.abs(y) < 0.7 ? y : Math.sign(y) * (0.7 + 0.25 * Math.tanh((Math.abs(y) - 0.7) / 0.25)); }); // bo đỉnh, không vỡ
  }
  const file = fileURLToPath(new URL(`../src/SkyWar/assets/shots/${id}.mp3`, import.meta.url));
  // ghi thẳng ra file (không qua ống) để mp3 có phần đầu ghi độ trễ, trình duyệt giải mã khớp từng mẫu
  execFileSync("ffmpeg", ["-v", "error", "-f", "f32le", "-ar", String(R), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "96k", "-y", file], { input: Buffer.from(out.buffer), maxBuffer: 1 << 26 });
  console.log(id, files.length, "file gốc →", (statSync(file).size / 1024).toFixed(0), "KB,", total.toFixed(1), "giây");
}
