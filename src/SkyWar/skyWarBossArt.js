/* ─────────────────────────────────────────────
   Sky War: hình lớn tự vẽ của ải (thuần: trả về lưới màu, không cần canvas nên thử được bằng node).
   Mỗi hàm trả về { w, h, px } với px = mảng màu "#rrggbb" hoặc null, mũi hướng lên như sprite gốc.
     dragonGrid(f)  Hoả Long: rồng nhìn từ trên, DRAGON_FRAMES khung vỗ cánh, cổ và đuôi uốn lượn
     eyeGrid(f)     Mắt Thần: pháo đài bay giáp trắng quanh con mắt đỏ, bốn càng phóng tia
     turretBase / turretGun, hatchGrid, bomberGrid, guardGrid: tháp pháo, nắp hầm, drone cảm tử, phi cơ hộ vệ
   Cách vẽ: từng lớp một, mỗi lớp là một vùng điểm + hàm tô, viền mực 1 điểm tự thêm quanh lớp đó.
───────────────────────────────────────────── */
const TAU = Math.PI * 2;

function board(w, h, ink) {
  const px = new Array(w * h).fill(null);
  /** Vẽ một lớp: inside(x, y) → có thuộc lớp không, paint(x, y) → màu. line = false: không viền */
  const layer = (inside, paint, line = true) => {
    const m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inside(x + 0.5, y + 0.5)) m[y * w + x] = 1;
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (at(x, y)) px[y * w + x] = paint(x + 0.5, y + 0.5, at);
      else if (line && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) px[y * w + x] = ink;
    }
  };
  const dot = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
  return { w, h, px, layer, dot };
}
/** Điểm có nằm trong đa giác không */
const inPoly = (pts, x, y) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
/** Khoảng cách tới đoạn a-b và vị trí dọc đoạn (0..1) */
const toSeg = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [Math.hypot(x - ax - dx * k, y - ay - dy * k), k];
};
const flipX = (pts, c) => pts.map(([x, y]) => [2 * c - x, y]);

/* ── Hoả Long ── */
export const DRAGON_FRAMES = 6;
const D = { ink: "#1b0d16", dark: "#5e1420", mid: "#96212a", main: "#c43530", hi: "#ec6240", top: "#ffa04d", bone: "#f3dfb4", bone2: "#bf9a6c", web: "#4a1730", web2: "#6b2038", web3: "#8c2c3c", vein: "#2c0d20", eye: "#fff27a", fire: "#ffd34d" };
export function dragonGrid(f = 0) {
  const w = 136, h = 124, cx = 68, ph = (f / DRAGON_FRAMES) * TAU;
  const b = board(w, h, D.ink);
  const flap = 0.5 + 0.5 * Math.cos(ph);       // 1: cánh xoè hết · 0: cánh thu
  const sx = 0.8 + 0.2 * flap, lift = (1 - flap) * 7;
  // sống lưng: đầu y≈22 → vai 46 → hông 74 → chót đuôi 118. Đuôi lượn mạnh, cổ lượn nhẹ
  const bend = y => (y < 46 ? Math.sin(ph + (46 - y) * 0.09) * (46 - y) * 0.07 : y > 72 ? Math.sin(ph - (y - 72) * 0.12) * Math.min(9, (y - 72) * 0.24) : 0);
  const girth = y => (y < 26 ? 5 : y < 44 ? 5 + (y - 26) * 0.12 : y < 54 ? 7.2 + (y - 44) * 0.55 : y < 64 ? 12.7 : y < 78 ? 12.7 - (y - 64) * 0.4 : Math.max(1.4, 7.1 - (y - 78) * 0.165));

  /* cánh dơi: xương cánh tay từ vai lên khuỷu ra cổ cánh, bốn ngón toả xuống, màng khoét lõm giữa các ngón */
  for (const side of [-1, 1]) {
    const X = (x, y) => [cx + side * x * sx, y + lift * (x / 62)];
    const shoulder = X(8, 50), elbow = X(27, 35), wrist = X(45, 22);
    const tips = [X(66, 36), X(62, 64), X(46, 80), X(28, 84)], root = X(9, 74);
    const web = [shoulder, elbow, wrist];
    const chain = [...tips, root];
    chain.forEach((p, i) => {
      if (i) { // mép màng lõm về phía cổ cánh
        const q = chain[i - 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, k = i === 4 ? 0.2 : 0.3;
        for (const u of [0.25, 0.5, 0.75]) { const bow = k * 4 * u * (1 - u), lx = q[0] + (p[0] - q[0]) * u, ly = q[1] + (p[1] - q[1]) * u; web.push([lx + (elbow[0] - mx) * bow, ly + (elbow[1] - my) * bow]); }
      }
      web.push(p);
    });
    const bones = tips.map(t => [wrist, t]);
    b.layer((x, y) => inPoly(web, x, y), (x, y) => {
      const near = Math.min(...bones.map(([p, q]) => toSeg(x, y, p, q)[0]));
      const d = Math.hypot(x - wrist[0], y - wrist[1]);
      if (Math.floor(d / 1.6 + near) % 9 === 0 && near > 3) return D.vein; // gân màng
      return near < 2.4 ? D.web3 : d > 46 + near ? D.web : near < 5.5 || (Math.floor(x) + Math.floor(y)) % 2 && near < 7 ? D.web2 : D.web;
    });
    // xương ngón: thuôn dần
    for (const [p, q] of bones) b.layer((x, y) => { const [d, k] = toSeg(x, y, p, q); return d < 1.5 - k * 0.7; }, (x, y) => (toSeg(x, y, p, q)[1] < 0.55 ? D.main : D.mid), false);
    // cánh tay to, gồ sáng phía trên
    b.layer((x, y) => { const [d, k] = toSeg(x, y, shoulder, elbow), [e, l] = toSeg(x, y, elbow, wrist); return d < 4.2 - k * 1.1 || e < 3 - l * 1.1; },
      (x, y, at) => (!at(Math.floor(x), Math.floor(y) - 1) || !at(Math.floor(x), Math.floor(y) - 2) ? D.hi : !at(Math.floor(x), Math.floor(y) + 1) ? D.dark : D.main));
    // vuốt ở cổ cánh và chót ngón
    const claw = (p, dx, dy, r) => { const q = [p[0] + side * dx, p[1] + dy]; b.layer((x, y) => { const [d, k] = toSeg(x, y, p, q); return d < r * (1 - k * 0.75); }, (x, y) => (toSeg(x, y, p, q)[1] > 0.4 ? D.bone : D.bone2)); };
    claw(wrist, 3, -11, 2.6);
    claw(wrist, -5, -7, 2);
    tips.forEach((t, i) => claw(t, i < 1 ? 5 : 1.5, i < 1 ? 2 : 5, 1.5));
  }

  /* chân sau và chân trước: đùi + ba vuốt xương */
  for (const side of [-1, 1]) for (const [x0, y0, x1, y1, r] of [[8, 74, 20, 88, 4.6], [9, 48, 17, 35, 3.4]]) {
    const p = [cx + side * x0, y0], q = [cx + side * x1, y1], dir = y1 > y0 ? 1 : -1;
    for (const o of [-3.4, 0, 3.4]) {
      const t = [q[0] + o * 1.25, q[1] + dir * 6.5];
      b.layer((x, y) => { const [d, k] = toSeg(x, y, [q[0] + o * 0.7, q[1]], t); return d < 1.6 * (1 - k * 0.7); }, () => D.bone);
    }
    b.layer((x, y) => { const [d, k] = toSeg(x, y, p, q); return d < r * (1 - k * 0.3); }, (x, y) => ((x - cx) * side < x0 + 3 ? D.main : (Math.floor(x) + Math.floor(y)) % 3 ? D.mid : D.dark));
  }

  /* chót đuôi: mũi giáo xương hai ngạnh */
  const ty = 112, tx = cx + bend(ty);
  b.layer((x, y) => inPoly([[tx, 123], [tx - 8, 108], [tx - 3, 110], [tx, 104], [tx + 3, 110], [tx + 8, 108]], x, y), x => (Math.abs(x - tx) < 1.2 ? D.top : x < tx ? D.hi : D.mid));

  /* thân: vảy xếp hàng, sống lưng sáng, hai sườn tối */
  b.layer((x, y) => y > 20 && y < 112 && Math.abs(x - cx - bend(y)) < girth(y), (x, y) => {
    const u = (x - cx - bend(y)) / girth(y), Y = Math.floor(y), row = Y % 4, col = Math.floor(x + (Math.floor(Y / 4) % 2) * 2) % 4;
    const tone = Math.abs(u) > 0.78 ? 0 : Math.abs(u) > 0.5 ? 1 : 2;
    const scale = row === 3 || (row === 2 && col === 0);
    if (scale) return [D.ink, D.dark, D.mid][tone];
    return row === 0 && u < 0.2 ? [D.mid, D.main, D.hi][tone] : [D.dark, D.mid, D.main][tone];
  });
  /* gai sống lưng: to ở vai, nhỏ dần về hai đầu */
  for (let y = 31; y < 106; y += 6.2) {
    const x0 = cx + bend(y), s = y < 42 ? 2.6 : y < 72 ? 3.8 : Math.max(1.6, 3.6 - (y - 72) * 0.06);
    b.layer((x, v) => inPoly([[x0 - s * 0.8, y - s * 0.8], [x0 + s * 0.8, y - s * 0.8], [x0, y + s * 1.7]], x, v), (x, v) => (v < y ? D.bone : x < x0 ? D.bone : D.bone2));
  }

  /* đầu: sừng dài vuốt ngược, gai má, mõm nhọn há, nanh, mắt rực */
  const hx = cx + bend(20), hy = 17;
  for (const side of [-1, 1]) {
    const horn = [[4, 19], [9, 25], [12, 32], [12, 40]].map(([x, y]) => [hx + side * x, y]);
    b.layer((x, y) => horn.some((p, i) => i && toSeg(x, y, horn[i - 1], p)[0] < 2.9 - i * 0.62), (x, y) => (Math.floor(y) % 4 === 0 ? D.bone2 : (x - hx) * side > 9 ? D.bone2 : D.bone));
    for (const [x, y, X, Y] of [[6, 15, 15, 20], [6, 11, 12, 13]]) b.layer((u, v) => { const [d, k] = toSeg(u, v, [hx + side * x, y], [hx + side * X, Y]); return d < 2.1 * (1 - k * 0.8); }, () => D.bone);
  }
  // hàm dưới há ra: lửa trong họng lộ ở mũi, nanh trắng hai bên
  const jaw = [[-4.6, 12], [-5, 6], [-3, 1], [3, 1], [5, 6], [4.6, 12]].map(([x, y]) => [hx + x, y]);
  b.layer((x, y) => inPoly(jaw, x, y), x => (Math.abs(x - hx) < 3 ? (f % 2 ? D.fire : "#ff7a2e") : D.dark));
  for (const side of [-1, 1]) for (const y of [1, 2, 4, 5]) b.dot(hx + side * (y < 3 ? 2.4 : 4), y, y % 2 ? "#ffffff" : D.bone);
  const skull = [[-3, 4], [-4.6, 8], [-7.6, 12], [-8.6, 18], [-5.6, 24], [0, 27], [5.6, 24], [8.6, 18], [7.6, 12], [4.6, 8], [3, 4]].map(([x, y]) => [hx + x, y]);
  b.layer((x, y) => inPoly(skull, x, y), (x, y) => {
    const u = Math.abs(x - hx);
    if (u < 1) return D.top;
    if (u < 2.4) return D.hi;
    return u > 6 ? D.dark : (Math.floor(y) + Math.floor(u)) % 5 === 0 ? D.mid : D.main;
  });
  for (const side of [-1, 1]) { // mắt xếch, mày xương
    for (const [x, y, c] of [[3, hy - 2, D.ink], [4, hy - 3, D.ink], [5, hy - 4, D.ink], [6, hy - 4, D.ink], [3, hy - 1, D.eye], [4, hy - 1, D.eye], [4, hy - 2, "#ffffff"], [5, hy - 2, D.eye], [5, hy - 3, D.eye], [6, hy - 3, D.fire], [3, hy, D.ink], [4, hy, D.ink], [5, hy - 1, D.ink], [6, hy - 2, D.ink], [2, 8, D.ink]]) b.dot(hx + side * x - (side < 0 ? 0.01 : 0), y, c);
  }
  return b;
}

/* ── Mắt Thần (trùm chương 3) ── */
export const EYE_FRAMES = 4;
const E = { ink: "#10131f", hull: "#262b40", hull2: "#353c58", hull3: "#4b5478", arm: "#dfe7f2", arm2: "#aebcd2", arm3: "#7887a4", glow: "#46f0dc", glow2: "#1fa7a4", warn: "#ffb52e", red: "#ff2f4e", red2: "#a5122f", hot: "#ffd9c2" };
export function eyeGrid(f = 0) {
  const w = 124, h = 116, cx = 62, cy = 60;
  const b = board(w, h, E.ink);
  const pulse = [0, 1, 2, 1][f % 4];
  const beam = (x, y, p, q, r) => toSeg(x, y, p, q)[0] < r;
  const plate = (x, y, at) => (!at(Math.floor(x) - 1, Math.floor(y)) || !at(Math.floor(x), Math.floor(y) - 1) ? "#ffffff" : !at(Math.floor(x) + 1, Math.floor(y)) || !at(Math.floor(x), Math.floor(y) + 1) ? E.arm3 : E.arm);
  for (const side of [-1, 1]) {
    const S = pts => (side < 0 ? pts : flipX(pts, cx));
    // động cơ đuôi
    for (const [x, l] of [[46, 10], [54, 14]]) {
      const X = side < 0 ? x : 2 * cx - x;
      b.layer((u, v) => Math.abs(u - X) < 2.2 - (v - 100) * 0.09 && v > 98 && v < 102 + l * (0.55 + pulse * 0.2), (u, v) => (v < 104 ? "#ffffff" : v < 108 ? E.glow : E.glow2), false);
      b.layer((u, v) => Math.abs(u - X) < 3.4 && v > 88 && v < 101, (u, v) => (Math.floor(v) % 4 === 0 ? E.hull : E.hull3));
    }
    // càng sau và càng trước: khớp tối, giáp trắng, đầu phóng tia
    for (const [p, q, e, r] of [[[42, 66], [22, 82], [16, 102], 5], [[42, 50], [18, 40], [10, 14], 6]]) {
      const [P, Q, R] = S([p, q, e]);
      b.layer((x, y) => beam(x, y, P, Q, r) || beam(x, y, Q, R, r * 0.8), (x, y) => (Math.floor(x + y) % 6 === 0 ? E.hull : E.hull2));
      const mid = (a, c, k) => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
      b.layer((x, y) => beam(x, y, mid(P, Q, 0.25), mid(P, Q, 0.8), r * 0.72), plate);
      b.layer((x, y) => beam(x, y, mid(Q, R, 0.18), mid(Q, R, 0.75), r * 0.66), plate);
      b.layer((x, y) => Math.hypot(x - Q[0], y - Q[1]) < r * 0.62, (x, y) => (Math.hypot(x - Q[0], y - Q[1]) < 1.6 ? "#ffffff" : E.warn));
      b.layer((x, y) => Math.hypot(x - R[0], y - R[1]) < 4.2, (x, y) => { const d = Math.hypot(x - R[0], y - R[1]); return d < 1.4 + pulse * 0.5 ? "#ffffff" : d < 3 ? E.red : E.red2; });
    }
    // cánh giáp hông
    b.layer((x, y) => inPoly(S([[40, 44], [22, 54], [16, 64], [26, 70], [40, 76]]), x, y), (x, y, at) => (Math.abs(y - 62) < 1.4 ? E.glow : plate(x, y, at)));
    b.layer((x, y) => inPoly(S([[34, 50], [25, 57], [34, 58]]), x, y), (x, y) => (Math.floor(x + y) % 6 < 3 ? E.warn : E.ink));
  }
  // thân bát giác
  const oct = (x, y, r) => { const u = Math.abs(x - cx), v = Math.abs(y - cy); return Math.max(u, v, (u + v) * 0.72) < r; };
  b.layer((x, y) => inPoly([[52, 32], [cx, 6], [72, 32]], x, y), (x, y, at) => (Math.abs(x - cx) < 1.2 ? E.red : plate(x, y, at))); // mũi húc
  b.layer((x, y) => oct(x, y, 32), (x, y) => (Math.floor(x) % 8 === 0 || Math.floor(y) % 8 === 0 ? E.hull : (x - cx) + (y - cy) < -12 ? E.hull3 : E.hull2));
  // tám mảnh giáp trắng quanh mắt, khe phát sáng
  b.layer((x, y) => { const d = Math.hypot(x - cx, y - cy), a = ((Math.atan2(y - cy, x - cx) + TAU) % (TAU / 8)) * d; return oct(x, y, 29.5) && d > 20 && a > 2.4; }, plate);
  b.layer((x, y) => Math.hypot(x - cx, y - cy) < 19, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > 16.5) return (Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / TAU) * 24) + f) % 6 < 2 ? E.glow : E.glow2;
    if (d > 14.5) return E.ink;
    // tròng mắt: vằn toả tia, con ngươi dọc
    const u = Math.abs(x - cx) / (3.2 + pulse * 0.7), v = Math.abs(y - cy) / 11;
    if (u + v < 1) return u + v < 0.45 ? E.ink : "#3b0715";
    if (Math.hypot(x - cx + 6, y - cy + 6) < 2.6) return "#ffffff";
    return d > 12 ? E.red2 : Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / TAU) * 32) % 2 ? E.red : d < 7 ? E.hot : "#ff6a4e";
  });
  return b;
}

/* ── Tháp pháo ── */
const T = { ink: "#10131f", a: "#38405e", b: "#566186", c: "#8794b8", o: "#ff9d2e", r: "#ff2f4e", w: "#ffffff", s: "#e8eef8" };
export function turretBase(dead = false) {
  const n = 34, c = n / 2, b = board(n, n, T.ink);
  const oct = (x, y, r) => { const u = Math.abs(x - c), v = Math.abs(y - c); return Math.max(u, v, (u + v) * 0.72) < r; };
  b.layer((x, y) => oct(x, y, 15.5), (x, y) => (oct(x, y, 11.5) ? T.a : Math.floor((x + y) / 3) % 2 ? (dead ? T.a : T.o) : T.ink));
  b.layer((x, y) => oct(x, y, 10.5), (x, y) => (oct(x, y, 8.5) ? T.a : T.b));
  if (dead) for (const [x, y] of [[13, 13], [14, 14], [15, 16], [17, 17], [18, 19], [20, 20], [20, 13], [18, 15], [14, 20]]) b.dot(x, y, T.ink);
  return b;
}
/** Nòng xoay (mũi hướng lên): đầu tròn, hai nòng, mắt đỏ */
export function turretGun() {
  const n = 40, c = n / 2, b = board(n, n, T.ink);
  for (const s of [-1, 1]) {
    const x0 = c + s * 3.4;
    b.layer((x, y) => Math.abs(x - x0) < 1.9 && y > 3 && y < 18, (x, y) => (y < 6 ? T.o : x < x0 ? T.s : T.c));
  }
  b.layer((x, y) => Math.hypot((x - c) / 8.6, (y - c - 2) / 8) < 1, (x, y) => (x + y < c * 2 - 3 ? T.s : x + y > c * 2 + 8 ? T.b : T.c));
  b.layer((x, y) => Math.hypot(x - c, y - c - 1) < 3, (x, y) => (Math.hypot(x - c + 0.8, y - c - 0.2) < 1.2 ? T.w : T.r));
  return b;
}
/** Nắp hầm đóng: chỗ đặt tháp pháo chưa dùng */
export function hatchGrid() {
  const n = 30, c = n / 2, b = board(n, n, "#1c3440");
  const oct = (x, y, r) => { const u = Math.abs(x - c), v = Math.abs(y - c); return Math.max(u, v, (u + v) * 0.72) < r; };
  b.layer((x, y) => oct(x, y, 13.5), (x, y) => (Math.abs(x - c) < 0.9 || Math.abs(y - c) < 0.9 ? "#1c3440" : oct(x, y, 10.5) ? (x + y < c * 2 ? "#6d95a0" : "#5a828e") : "#3f6470"));
  return b;
}

/* ── Drone cảm tử: lõi nổ đỏ giữa bốn gai ── */
export function bomberGrid(f = 0) {
  const n = 28, c = n / 2, b = board(n, n, T.ink);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4, p = [c, c], q = [c + Math.cos(a) * 13.5, c + Math.sin(a) * 13.5];
    b.layer((x, y) => { const [d, k] = toSeg(x, y, p, q); return d < 4 * (1 - k * 0.85); }, (x, y) => (toSeg(x, y, p, q)[1] > 0.62 ? T.o : x < c ? T.b : T.a));
  }
  b.layer((x, y) => Math.hypot(x - c, y - c) < 7, (x, y) => (x + y < c * 2 - 4 ? T.c : T.a));
  b.layer((x, y) => Math.hypot(x - c, y - c) < 4, (x, y) => (Math.hypot(x - c + 1, y - c + 1) < 1.3 ? T.w : f ? "#ffd34d" : T.r));
  return b;
}

/* ── Phi cơ hộ vệ: thân tàu giáp trắng ôm vòng phát khiên xanh ── */
export function guardGrid(elite = false) {
  const w = 38, h = 34, c = w / 2, b = board(w, h, T.ink);
  for (const s of [-1, 1]) {
    const P = pts => (s < 0 ? pts : flipX(pts, c));
    b.layer((x, y) => inPoly(P([[15, 8], [3, 14], [1, 24], [5, 31], [8, 24], [16, 25]]), x, y), (x, y, at) => (!at(Math.floor(x), Math.floor(y) - 1) ? T.w : y > 23 ? "#2f8f9a" : elite ? "#ffcf8a" : "#cfe3ea"));
  }
  b.layer((x, y) => inPoly([[c, 1], [c - 5, 10], [c - 6, 27], [c, 32], [c + 6, 27], [c + 5, 10]], x, y), x => (x < c - 1 ? T.b : T.a));
  b.layer((x, y) => { const d = Math.hypot(x - c, y - 17); return d < 7.6 && d > 4.6; }, (x, y) => (x + y < c + 15 ? "#d8fffb" : "#2fd6cf"), true);
  b.layer((x, y) => Math.hypot(x - c, y - 17) < 2.6, () => (elite ? "#ff9d2e" : "#8ffcf2"), false);
  return b;
}
