/* ─────────────────────────────────────────────
   Sky War: vẽ cơ chế riêng của bản đồ (luật ở skyWarHazards.js).
   Miệng phun = mảng đất nứt (hình dựng ở skyWarVentArt.js, lúc nguội vẽ sẵn trong nền):
     nghỉ = hơi nóng · sôi = khe nứt sáng dần từ giữa ra, mép lởm chởm chớp nhanh dần · phun = dung nham trào, tia văng lên.
   Luồng gió: tường mây giông quay theo vòng elip, có chớp; sợi gió uốn theo vòng, mũi tên trôi theo chiều gió.
     Quãng trôi lấy từ windTravel (cộng dồn), đừng nhân thời gian với độ giật: hình sẽ giật lùi.
   Vẽ theo lưới 2px (1 điểm ảnh nền). Không trạng thái: mọi thứ suy ra từ thời gian.
───────────────────────────────────────────── */
import { ventState, VENT, windTravel, LASER, lasersOf, laserState, laserLines } from "./skyWarHazards.js";
import { hash, noise } from "./skyWarPeaks.js";
import { ventCells } from "./skyWarVentArt.js";

const P = 2;
const snap = v => Math.round(v / P) * P;
const TAU = Math.PI * 2;

/* ── Miệng phun: khung hình dựng sẵn từ mảng phiến đá nứt (skyWarVentArt.js) ── */
const HOT = ["#a8321f", "#e8542a", "#ff8a3d", "#ffc04a", "#fff0b0"].map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const WARN_N = 12, BURN_N = 8;
const frames = new Map();
/** Dựng một khung: fn(q, edge, x, y, k) → [mức nóng 0..4, độ đục] hoặc null */
function frameOf(v, key, fn) {
  const name = `${v.x},${v.y},${v.r}:${key}`;
  if (!frames.has(name)) {
    const { n, q, edge } = ventCells(v), cv = document.createElement("canvas");
    cv.width = cv.height = n;
    const c = cv.getContext("2d"), out = c.createImageData(n, n);
    for (let k = 0; k < n * n; k++) {
      const h = fn(q[k], edge[k], k % n, Math.floor(k / n), k);
      if (h) out.data.set([...HOT[Math.max(0, Math.min(4, h[0]))], h[1]], k * 4);
    }
    c.putImageData(out, 0, 0);
    frames.set(name, cv);
  }
  return frames.get(name);
}
function put(g, v, cv) {
  const { n, x0, y0 } = ventCells(v);
  g.drawImage(cv, x0 * P, y0 * P, n * P, n * P);
}

/** Dựng sẵn mọi khung của các miệng phun (gọi lúc tải để vào trận không giật) */
export function warmVents(map) {
  for (const v of map.vents ?? []) {
    for (let f = 0; f < WARN_N; f++) warnFrame(v, f);
    for (let f = 0; f < BURN_N; f++) burnFrame(v, f);
    edgeFrame(v);
  }
}
// sôi: khe nứt sáng dần từ giữa lan ra tới mép
const warnFrame = (v, f) => {
  const k = (f + 1) / WARN_N;
  return frameOf(v, `w${f}`, (q, e) => {
    if (q >= 1 || q > k * 1.1) return null;
    const wide = 0.8 + k * 1.5 * (1 - q * 0.5);
    return e < wide * 0.5 ? [k > 0.6 ? 3 : 2, 255] : e < wide ? [1, 255] : e < wide + 1.2 ? [0, 110] : null;
  });
};
// phun: khe toác rộng, giữa ngập dung nham, vài phiến đá còn nổi ở rìa
const burnFrame = (v, f) => {
  const a = (f / BURN_N) * TAU, ox = Math.cos(a) * 0.7, oy = Math.sin(a) * 0.7;
  return frameOf(v, `b${f}`, (q, e, x, y) => {
    if (q >= 1.04) return null;
    const wide = 1.1 + (1 - q) * 4.6, m = noise(x / 5 + ox + 20, y / 5 + oy + 20);
    if (e >= wide) return e < wide + 1 ? [0, 255] : null;
    return [Math.round((1 - q) * 2.4 + m * 3.2 + (1 - e / wide) * 0.8 - 0.5), 255];
  });
};
// đường mép lởm chởm của vùng nguy hiểm
const edgeFrame = v => frameOf(v, "edge", q => (q > 0.97 && q < 1.05 ? [3, 255] : null));

function vent(g, v, st, time, calm, i) {
  const { x, y, r } = v;
  g.globalAlpha = 1;
  if (st.phase === "idle") {
    if (calm) return;
    const k = (time * 0.35 + i * 0.29) % 1; // hơi nóng xì ra
    g.fillStyle = "#cbb0b0";
    g.globalAlpha = 0.35 * (1 - k);
    const a = hash(i + Math.floor(time * 0.35 + i * 0.29) * 7, 3) * TAU, s = snap(4 + k * 8);
    g.fillRect(snap(x + Math.cos(a) * r * 0.5), snap(y + Math.sin(a) * r * 0.4 - k * 26), s, s);
  } else if (st.phase === "warn") {
    put(g, v, warnFrame(v, Math.min(WARN_N - 1, Math.floor(st.k * WARN_N))));
    // mép vùng nguy hiểm chớp, càng gần lúc phun càng nhanh
    if (calm || Math.sin(st.k * st.k * 60) > -0.2) put(g, v, edgeFrame(v));
    if (!calm) { // đá vụn nảy lên vì đất rung
      for (let b = 0; b < 10; b++) {
        const k = (time * 2.4 + hash(i * 7 + b, 3)) % 1, a = hash(i * 7 + b, 4) * TAU, d = r * 0.85 * Math.sqrt(hash(i * 7 + b, 5));
        g.globalAlpha = st.k;
        g.fillStyle = b % 3 ? "#8d6670" : "#ffc04a";
        g.fillRect(snap(x + Math.cos(a) * d), snap(y + Math.sin(a) * d - Math.sin(k * Math.PI) * 14 * st.k), P * 2, P * 2);
      }
    }
  } else {
    const fade = st.k > 0.86 ? (1 - st.k) / 0.14 : 1;
    g.globalAlpha = fade;
    put(g, v, burnFrame(v, calm ? 0 : Math.floor(time * 9) % BURN_N));
    if (calm) { g.globalAlpha = 1; return; }
    // tia dung nham: từng cục văng theo đường cầu vồng, có đuôi
    const N = Math.round(r * 0.5);
    for (let b = 0; b < N; b++) {
      const sp = 0.9 + hash(i * 31 + b, 7) * 0.5, life = time * sp + hash(i * 31 + b, 8), k = life % 1, n = Math.floor(life);
      const a = hash(b + n * 13, 9) * TAU, d = r * (0.2 + 0.95 * hash(b + n * 13, 10)), up = 46 + 50 * hash(b + n * 13, 11);
      for (let q = 0; q < 3; q++) {
        const u = k - q * 0.035;
        if (u < 0) break;
        const px = x + Math.cos(a) * d * u, py = y + Math.sin(a) * d * 0.7 * u - Math.sin(u * Math.PI) * up;
        const s = (b % 4 === 0 ? 8 : 6) - q * 2;
        g.globalAlpha = fade * (k > 0.85 ? (1 - k) / 0.15 : 1);
        g.fillStyle = q === 0 ? (k < 0.4 ? "#fff0b0" : k < 0.7 ? "#ffc04a" : "#ff8a3d") : q === 1 ? "#ff8a3d" : "#c8402a";
        g.fillRect(snap(px) - s / 2, snap(py) - s / 2, s, s);
      }
    }
  }
  g.globalAlpha = 1;
}

/* ── Gió: một vòng elip liền ── */
/** Các điểm cách đều 2px dọc vòng: [x, y, pháp tuyến x, y] (đi thuận chiều kim đồng hồ) */
const loops = new Map();
function loopOf(w) {
  const key = `${w.x},${w.y},${w.rx},${w.ry}`;
  if (!loops.has(key)) {
    const pts = [], N = 4000;
    let acc = P, lx = w.x + w.rx, ly = w.y;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, x = w.x + Math.cos(a) * w.rx, y = w.y + Math.sin(a) * w.ry;
      acc += Math.hypot(x - lx, y - ly);
      lx = x; ly = y;
      if (acc < P) continue;
      acc -= P;
      const nx = Math.cos(a) * w.ry, ny = Math.sin(a) * w.rx, l = Math.hypot(nx, ny);
      pts.push([x, y, nx / l, ny / l]);
    }
    loops.set(key, pts);
  }
  return loops.get(key);
}

/* Tường mây giông: các khối mây quay theo luồng gió, có chớp loé bên trong */
const PUFF_W = 52, PUFF_H = 30;
const PUFFS = [
  [[13, 18, 10], [27, 14, 12], [40, 19, 9]],
  [[12, 16, 9], [24, 19, 10], [36, 13, 11], [44, 20, 6]],
  [[17, 15, 12], [33, 17, 11]],
];
const puffImgs = new Map();
function puffOf(k, lit) {
  const key = `${k}${lit}`;
  if (!puffImgs.has(key)) {
    const cv = document.createElement("canvas"), pal = lit ? ["#ffffff", "#c9d6ff", "#8f9be0"] : ["#8d95cc", "#686fab", "#4a5089"];
    cv.width = PUFF_W; cv.height = PUFF_H;
    const c = cv.getContext("2d"), inside = (x, y) => PUFFS[k].some(([a, b, r]) => Math.hypot(x - a, (y - b) * 1.1) < r);
    for (let y = 0; y < PUFF_H; y++) for (let x = 0; x < PUFF_W; x++) {
      if (!inside(x, y)) continue;
      c.fillStyle = pal[!inside(x, y + 4) ? 2 : !inside(x + 1, y + 9) ? 1 : 0];
      c.fillRect(x, y, 1, 1);
    }
    puffImgs.set(key, cv);
  }
  return puffImgs.get(key);
}

function stormWall(g, w, pts, go, time, calm) {
  const L = pts.length, N = 84;
  // mỗi 2,6 giây một tia chớp ở một chỗ trên vòng, loé hai nhịp ngắn
  const beat = time / 2.6, no = Math.floor(beat), f = (beat - no) * 2.6, spot = hash(no, 77) * L;
  const flash = !calm && (f < 0.09 || (f > 0.16 && f < 0.24));
  for (let n = 0; n < N; n++) {
    const i = ((((n / N) * L + (hash(n, 71) - 0.5) * 20 + go * (n % 3 === 0 ? 0.5 : 0.42)) % L) + L) % L;
    const [x, y, nx, ny] = pts[Math.floor(i)], o = ((n % 3) - 1) * w.half * 0.55 + (hash(n, 72) - 0.5) * 12;
    const far = Math.min(Math.abs(i - spot), L - Math.abs(i - spot));
    g.globalAlpha = 0.86;
    g.drawImage(puffOf(n % 3, flash && far < 60), snap(x + nx * o) - PUFF_W, snap(y + ny * o) - PUFF_H, PUFF_W * P, PUFF_H * P);
  }
  if (flash) { // tia sét: đường gãy khúc xẻ dọc tường mây
    const pt = q => {
      const [x, y, nx, ny] = pts[((Math.floor(spot) + q * 13) % L + L) % L], o = (q % 2 ? 1 : -1) * (7 + hash(no * 31 + q + 9, 78) * 15);
      return [x + nx * o, y + ny * o];
    };
    g.globalAlpha = 1;
    for (const [size, col] of [[P * 4, "#5a63d8"], [P * 2, "#ffffff"]]) {
      g.fillStyle = col;
      for (let q = -4; q < 4; q++) {
        const [ax, ay] = pt(q), [bx, by] = pt(q + 1), n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / P);
        for (let k = 0; k <= n; k++) g.fillRect(snap(ax + ((bx - ax) * k) / n) - size / 2, snap(ay + ((by - ay) * k) / n) - size / 2, size, size);
      }
    }
  }
  g.globalAlpha = 1;
}

function wind(g, w, time, calm) {
  const pts = loopOf(w), L = pts.length, at = i => pts[((Math.round(i) % L) + L) % L];
  const go = calm ? 0 : (windTravel(time) * w.v) / P; // số điểm gió đã đi
  stormWall(g, w, pts, go, time, calm);
  // sợi gió uốn theo vòng: đầu đậm, đuôi thon mờ dần
  const N = Math.round(L / 24);
  for (let n = 0; n < N; n++) {
    const lane = (hash(n, 61) * 2 - 1) * (w.half - 8), len = 22 + Math.floor(hash(n, 63) * 34);
    const head = hash(n, 62) * L + go * (0.75 + hash(n, 64) * 0.6);
    const sway = Math.sin(time * 1.1 + n) * 3;
    for (let part = 0; part < 4; part++) { // 4 đoạn, mỗi đoạn một độ mờ
      g.globalAlpha = [0.95, 0.75, 0.5, 0.25][part];
      g.fillStyle = "#ffffff";
      const s = part < 2 && n % 3 === 0 ? P * 2 : P, o = lane + sway;
      // gộp các điểm liền nhau cùng hàng / cùng cột thành một thanh cho nhẹ
      let x0 = null, y0 = 0, x1 = 0, y1 = 0;
      const flush = () => { if (x0 !== null) g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0) + s, Math.abs(y1 - y0) + s); };
      for (let q = Math.floor((part * len) / 4); q < ((part + 1) * len) / 4; q++) {
        const [x, y, nx, ny] = at(head - q), a = snap(x + nx * o), b = snap(y + ny * o);
        if (x0 !== null && ((b === y0 && y1 === y0) || (a === x0 && x1 === x0))) { x1 = a; y1 = b; continue; }
        flush();
        x0 = x1 = a; y0 = y1 = b;
      }
      flush();
    }
  }
  // mũi tên trôi ở giữa luồng, xoay theo hướng gió
  const A = 8;
  for (let n = 0; n < A; n++) {
    const [x, y, nx, ny] = at((n / A) * L + go * 0.45), tx = -ny, ty = nx;
    for (const [o, col, al] of [[P, "#22244c", 0.7], [0, "#ffffff", 1]]) {
      g.fillStyle = col;
      g.globalAlpha = al;
      for (let q = 0; q < 7; q++) {
        for (const side of [-1, 1]) g.fillRect(snap(x - tx * q * P + nx * side * q * P) - P + o, snap(y - ty * q * P + ny * side * q * P) - P + o, P * 2, P * 2);
      }
    }
  }
  g.globalAlpha = 1;
}

/** Khói bốc từ miệng các ngọn núi lửa chắn đường (chỉ để ngắm) */
function smoke(g, p, time, i) {
  for (let n = 0; n < 5; n++) {
    const k = (time * 0.16 + n / 5 + i * 0.37) % 1, s = snap(6 + k * 16);
    const x = p.x + Math.sin(k * 5 + i) * 5 + k * 22, y = p.y - p.ry * 0.4 - k * 52;
    g.globalAlpha = 0.6 * (1 - k) * Math.min(1, k * 6);
    g.fillStyle = "#4a3844";
    g.fillRect(snap(x - s / 2), snap(y - s / 2) + P, s, s);
    g.fillRect(snap(x - s / 2) - P, snap(y - s / 2) + P * 2, s + P * 2, Math.max(P, s - P * 2));
    g.fillStyle = "#8a737c";
    g.fillRect(snap(x - s / 2), snap(y - s / 2), Math.max(P, s - P), Math.max(P, snap(s * 0.55)));
  }
  g.globalAlpha = 1;
}

/* ── Laser: trụ phóng ở hai đầu, tia mảnh nhấp nháy khi nhắm, cột sáng đỏ lõi trắng khi bắn ── */
const alongLine = ([x1, y1, x2, y2], step, fn) => {
  const len = Math.hypot(x2 - x1, y2 - y1);
  for (let s = 0; s <= len; s += step) fn(x1 + ((x2 - x1) * s) / len, y1 + ((y2 - y1) * s) / len, s);
};
const box = (g, x, y, s, c) => { g.fillStyle = c; g.fillRect(snap(x - s / 2), snap(y - s / 2), s, s); };
function laser(g, l, t, time, calm) {
  const { phase, k } = laserState(l, t), lines = laserLines(l, t), hot = phase === "fire";
  const blink = phase === "warn" && (calm || Math.floor(time * (k > 0.6 ? 14 : 7)) % 2 === 0);
  for (const s of lines) {
    if (phase === "idle") { // vạch mờ dưới sàn: biết trước tia sẽ đi qua đâu
      g.globalAlpha = 0.3;
      alongLine(s, 20, (x, y) => box(g, x, y, 4, "#7a2a3c"));
    } else if (phase === "warn") {
      g.globalAlpha = blink ? 1 : 0.45;
      alongLine(s, 8, (x, y) => box(g, x, y, 4, blink ? "#ff5a6e" : "#c22a44"));
    } else {
      const grow = Math.min(1, k * 12, (1 - k) * 10), w = v => Math.max(P, snap(v * grow));
      g.globalAlpha = 0.3;
      alongLine(s, 8, (x, y, q) => box(g, x, y, w(30 + 4 * Math.sin(q * 0.2 + time * 30)), "#ff2f4e"));
      g.globalAlpha = 1;
      alongLine(s, 6, (x, y) => box(g, x, y, w(16), "#ff2f4e"));
      alongLine(s, 6, (x, y, q) => box(g, x, y, w(8 + (Math.floor(q / 6 + time * 24) % 3) * 2), "#ffb3b8"));
      alongLine(s, 4, (x, y) => box(g, x, y, w(4), "#ffffff"));
    }
    g.globalAlpha = 1;
    const ends = [[s[0], s[1]], [s[2], s[3]]];
    ends.forEach(([x, y], i) => {
      if (l.spin !== undefined && i === 1) { if (hot) box(g, x, y, 14, "#ffb3b8"); return; } // tia quay: đầu xa không có trụ
      box(g, x, y, 34, "#12222c");
      box(g, x, y, 30, "#c3dde0");
      g.fillStyle = "#6d919b";
      g.fillRect(snap(x - 15), snap(y + 7), 30, 8);
      box(g, x, y, 18, "#12222c");
      box(g, x, y, 12, hot ? "#ffffff" : phase === "warn" ? (blink ? "#ff5a6e" : "#a5122f") : "#6b1d2f");
    });
  }
}

/**
 * Vẽ cơ chế của bản đồ. lasers: số máy laser đang bật (theo ải; không truyền thì theo bản đồ).
 * t: ms tính từ đầu ván (âm/undefined = chưa vào trận: miệng phun nghỉ). time: giây, cho chuyển động.
 */
export function drawHazards(g, map, t, time, calm, lasers) {
  for (const l of lasersOf(map, lasers)) laser(g, l, t, time, calm);
  if (map.vents) map.vents.forEach((v, i) => vent(g, v, ventState(v, t), time, calm, i));
  map.peaks.forEach((p, i) => { if (p.kind === "cone") smoke(g, p, calm ? 3 : time, i); });
  for (const w of map.winds ?? []) wind(g, w, calm ? 0 : time, calm);
}

/** Mất máu mỗi lần ở trong miệng đang phun (để HUD hiện) */
export const LASER_DPS = Math.round((LASER.dmg * 1000) / LASER.tick);
export const LAVA_DPS = Math.round((VENT.dmg * 1000) / VENT.tick);
