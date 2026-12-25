/* ─────────────────────────────────────────────
   Sky War: hình riêng của trang phục sử thi (thuần: trả về lưới màu, không cần canvas nên thử được bằng node).

   epicGrid(id, kind, f) → { w, h, px }: px = mảng màu "#rrggbb" hoặc null, mũi hướng lên như sprite gốc.
   Chỉ đổi hình: vùng trúng đạn vẫn là của máy bay gốc, nên hình giữ gần cỡ máy bay thường (người dùng yêu cầu).
   Ba kiểu máy bay phải nhìn là phân biệt được (người dùng yêu cầu), nên mỗi kiểu một cấu trúc (BUILD):
     hạng nặng  hai tầng cánh, thân dày, nòng pháo trước cánh
     cân bằng   một đôi cánh xoè ngang
     cơ động    thân mảnh, cánh xuôi về sau
   Trong mỗi hàm vẽ: toạ độ thiết kế rộng khoảng 60 ô quanh x = C, board() lấy mẫu xuống lưới EPIC_PX ô.
     K.s sải cánh · K.g bề dày thân · K.w độ xuôi cánh · K.o dời cánh dọc thân · K.sub đang vẽ tầng cánh sau

   Tính một khung mất 5–35 ms nên game KHÔNG gọi file này: hình xuất sẵn ra assets/epics.png, sửa gì ở đây thì
   chạy lại `node tools/bake-epics.mjs` (tests/epics.test.js giữ ảnh khớp với mã).
───────────────────────────────────────────── */
import { EPICS, EPIC_IDS, EPIC_PX, EPIC_COLS } from "./skyWarCosmetics.js";

const TAU = Math.PI * 2,
  C = 38;
const QX = 0.72,
  QY = 0.64,
  CY = 28;
const BUILD = [
  { s: 1.02, g: 1.45, w: -0.1, o: -4, two: 1 },
  { s: 1, g: 1, w: 0, o: 0 },
  { s: 0.95, g: 0.74, w: 0.62, o: -8 },
];
function board(ink) {
  const w = EPIC_PX,
    h = EPIC_PX,
    px = new Array(w * h).fill(null),
    X = (i) => (i + 0.5 - w / 2) / QX + C,
    Y = (j) => (j + 0.5 - h / 2) / QY + CY;
  const layer = (inside, paint, line = true, ik = ink) => {
    const m = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inside(X(i), Y(j))) m[j * w + i] = 1;
    const on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && m[j * w + i];
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if (m[j * w + i]) {
          const x = X(i),
            y = Y(j);
          px[j * w + i] = paint(x, y, (u, v) => on(i + Math.round(u - x), j + Math.round(v - y)));
        } else if (line && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) px[j * w + i] = ik;
      }
  };
  const dot = (x, y, c) => {
    const s = x < C ? -1 : 1,
      i = s < 0 ? w - 1 - Math.floor((C - x) * QX + w / 2) : Math.floor((x - C) * QX + w / 2),
      j = Math.floor((y - CY) * QY + h / 2);
    if (i >= 0 && j >= 0 && i < w && j < h) px[j * w + i] = c;
  };
  return { w, h, px, layer, dot };
}
let B0 = null;
const newBoard = (i) => B0 ?? board(i);
const GUNS = {
  dragon: ["#8a5a34", "#c79a62", "#f7e2b0"],
  ghost: ["#2c7f7a", "#5cc0ac", "#effff9"],
  crystal: ["#3a86d0", "#8fdcff", "#ffffff"],
  gold: ["#a86400", "#ffc933", "#fff0a8"],
  samurai: ["#4a4560", "#9fb0cc", "#f2f7ff"],
  manta: ["#1f8f9a", "#46f0dc", "#c8fff2"],
  thunder: ["#ff9f1c", "#ffe14d", "#ffffff"],
};
const TUNE = {
  dragon: { 2: { w: 1.15, o: -13, s: 0.98 } },
  gold: { 2: { w: 1.05, o: -13, s: 0.95 } },
  ghost: { 2: { w: 0.85, o: -9 } },
  crystal: { 0: { s: 0.93 }, 1: { s: 0.92 }, 2: { s: 0.9, w: 0.8, o: -10 } },
  samurai: { 0: { s: 0.98 }, 1: { s: 0.97 }, 2: { w: 0.8, o: -9 } },
  manta: { 0: { s: 0.98 }, 1: { s: 0.97 }, 2: { w: 0.85, o: -9 } },
  thunder: { 0: { s: 0.93 }, 1: { s: 0.93 }, 2: { w: 0.9, o: -10, s: 0.92 } },
};
/* hạng nặng: tầng cánh sau nằm dưới, bốn nòng pháo trước cánh, rồi tới tầng cánh trước */
function grid(id, fn, f, k) {
  const b = form(id, fn, f, k);
  if (id === "ghost") return b;
  const p = b.px.slice(),
    on = (i, j) => i >= 0 && j >= 0 && i < EPIC_PX && j < EPIC_PX && p[j * EPIC_PX + i];
  for (let j = 0; j < EPIC_PX; j++)
    for (let i = 0; i < EPIC_PX; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) b.px[j * EPIC_PX + i] = "#1a1e2e";
  return b;
}
function form(id, fn, f, k) {
  const K = { ...BUILD[k], ...TUNE[id]?.[k] };
  B0 = null;
  if (!K.two) return fn(f, K);
  const b = newBoard("#14162a");
  B0 = b;
  fn(f, { ...K, s: K.s * 0.78, o: id === "crystal" ? 8 : 12, w: 0.12, sub: 1 });
  const G = GUNS[id];
  both((s) => {
    for (const [x, y] of [
      [10, 1],
      [17, 3],
    ]) {
      const p = [C + s * x, y],
        q = [C + s * x, y + 16];
      b.layer(
        (u, v) => Math.abs(u - p[0]) < 1.7 && v > p[1] && v < q[1],
        (u, v, at) => (v < p[1] + 3 ? G[2] : at(u - 1, v) ? G[0] : G[1]),
      );
    }
  });
  const o = fn(f, K);
  B0 = null;
  return o;
}
const inPoly = (p, x, y) => {
  let r = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [c, d] = p[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r;
  }
  return r;
};
const seg = (x, y, [a, b], [c, d]) => {
  const e = c - a,
    f = d - b,
    k = Math.max(0, Math.min(1, ((x - a) * e + (y - b) * f) / (e * e + f * f || 1)));
  return [Math.hypot(x - a - e * k, y - b - f * k), k, (x - a) * f - (y - b) * e];
};
const rim = (x, y, at, [d, m, h]) => (!at(x, y - 1) ? h : !at(x, y + 1) ? d : m);
const both = (f) => {
  f(-1);
  f(1);
};
/* p,q hai đầu; r to ở giữa, nhọn hai đầu */
const blade = (b, p, q, r, pal, peak = 0.35) =>
  b.layer(
    (x, y) => {
      const [d, k] = seg(x, y, p, q);
      return d < r * (k < peak ? 0.45 + (0.55 * k) / peak : (1 - k) / (1 - peak)) + 0.25;
    },
    (x, y) => {
      const s = seg(x, y, p, q);
      return Math.abs(s[2]) < 0.6 * Math.hypot(q[0] - p[0], q[1] - p[1]) ? (pal[3] ?? pal[2]) : s[2] > 0 ? pal[2] : pal[1];
    },
  );
const wingPt =
  (side, K, ex = 1) =>
  (x, y) => [C + side * x * K.s * ex, y + K.w * x + K.o];

/* RỒNG LỬA: rồng con cánh dơi */
function dragon(f, K) {
  const P = { i: "#1b0d16", d: "#6d1420", m: "#a92a26", h: "#e04a2c", t: "#ffa04d", b: "#f7e2b0", b2: "#c79a62", w: "#4e1630", w2: "#7a2434", w3: "#a33a34" };
  const b = newBoard(P.i),
    ph = (f / 6) * TAU,
    fl = 0.5 + 0.5 * Math.cos(ph),
    bend = (y) => (y > 38 ? Math.sin(ph - (y - 38) * 0.3) * (y - 38) * 0.17 : 0);
  both((s) => {
    const W = wingPt(s, K, 0.82 + 0.18 * fl),
      l = (1 - fl) * 3,
      sh = W(3, 25),
      el = W(10, 18),
      wr = W(18, 11 + l),
      tips = [W(28, 17 + l), W(27, 30 + l), W(18, 37), W(9, 39)],
      rt = W(3, 36);
    const web = [sh, el, wr];
    const ch = [...tips, rt];
    ch.forEach((p, i) => {
      if (i) {
        const q = ch[i - 1],
          mx = (p[0] + q[0]) / 2,
          my = (p[1] + q[1]) / 2;
        for (const u of [0.25, 0.5, 0.75]) {
          const bow = 1.2 * u * (1 - u);
          web.push([q[0] + (p[0] - q[0]) * u + (el[0] - mx) * bow, q[1] + (p[1] - q[1]) * u + (el[1] - my) * bow]);
        }
      }
      web.push(p);
    });
    b.layer(
      (x, y) => inPoly(web, x, y),
      (x, y) => {
        const n = Math.min(...tips.map((t) => seg(x, y, wr, t)[0]));
        return n < 1 ? P.w3 : n < 2.6 ? P.w2 : P.w;
      },
    );
    for (const t of tips)
      b.layer(
        (x, y) => seg(x, y, wr, t)[0] < 0.6,
        (x, y) => (seg(x, y, wr, t)[1] < 0.6 ? P.h : P.m),
        false,
      );
    b.layer(
      (x, y) => {
        const [d, k] = seg(x, y, sh, el),
          [e] = seg(x, y, el, wr);
        return d < 2.3 - k * 0.6 || e < 1.6;
      },
      (x, y, at) => rim(x, y, at, [P.d, P.h, P.t]),
    );
    blade(b, wr, [wr[0] + s * 1.5, wr[1] - 6], 1.3, [0, P.b2, P.b, P.b], 0.1);
    for (const t of tips.slice(0, 2)) b.dot(t[0], t[1], P.b);
  });
  const tx = C + bend(53);
  b.layer(
    (x, y) =>
      inPoly(
        [
          [tx, 59],
          [tx - 4.5, 51],
          [tx, 53],
          [tx + 4.5, 51],
        ],
        x,
        y,
      ),
    (x) => (x < tx ? P.t : P.h),
  );
  const gir = (y) => (y < 18 ? 2.6 : y < 26 ? 2.6 + (y - 18) * 0.28 : y < 34 ? 4.8 : Math.max(1.1, 4.8 - (y - 34) * 0.24)) * K.g;
  b.layer(
    (x, y) => y > 14 && y < 53 && Math.abs(x - C - bend(y)) < gir(y),
    (x, y) => {
      const u = (x - C - bend(y)) / gir(y),
        r = Math.floor(y) % 3,
        t = Math.abs(u) > 0.7;
      return r === 2 ? (t ? P.d : P.m) : t ? P.m : P.h;
    },
  );
  for (let y = 20; y < 50; y += 4) {
    const x = C + bend(y);
    b.dot(x - 1, y, P.b);
    b.dot(x, y, P.b);
    b.dot(x - (y % 8 ? 1 : 0), y + 1, P.b2);
  }
  both((s) => {
    const h = [
      [2, 14],
      [5, 17],
      [6.5, 22],
    ].map(([x, y]) => [C + s * x, y]);
    b.layer(
      (x, y) => seg(x, y, h[0], h[1])[0] < 1.5 || seg(x, y, h[1], h[2])[0] < 0.9,
      (x, y) => (Math.floor(y) % 3 ? P.b : P.b2),
    );
  });
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C - 1.6, 3],
          [C - 2.6, 7],
          [C - 4.6, 10],
          [C - 4.4, 14.5],
          [C, 18],
          [C + 4.4, 14.5],
          [C + 4.6, 10],
          [C + 2.6, 7],
          [C + 1.6, 3],
        ],
        x,
        y,
      ),
    (x) => {
      const u = Math.abs(x - C);
      return u < 1 ? P.t : u < 3 ? P.h : P.m;
    },
  );
  both((s) => {
    b.dot(C + s * 2.5, 10, "#fff27a");
    b.dot(C + s * 3.5, 9, "#fff27a");
    b.dot(C + s * 2.5, 9, P.i);
    b.dot(C + s * 1.5, 4, P.i);
  });
  if (f % 3 < 2) {
    b.dot(C - 0.5, 1, "#ff7a2e");
    b.dot(C + 0.5, 1, "#ffd34d");
    b.dot(C - 0.5, 2, "#ffd34d");
    b.dot(C + 0.5, 2, "#fff6c0");
  }
  return b;
}

/* BÓNG MA: áo choàng rách, tan dần về đuôi */
function ghost(f, K) {
  const P = { i: "#123b3f", d: "#2c7f7a", m: "#5cc0ac", h: "#a9ecd8", t: "#effff9", v: "#0d1c2b", p: "#ff5fc8" };
  const b = newBoard(P.i),
    ph = (f / 6) * TAU,
    wv = (x, k = 1) => Math.sin(ph + x * 0.45) * 1.6 * k;
  const rag = (x, top, len, j) => top + len + ((Math.floor(x / 2.6) + j) % 3 === 0 ? -6 : (Math.floor(x / 2.6) + j) % 3 === 1 ? 0 : -3) + wv(x);
  both((s) => {
    b.layer(
      (x, y) => {
        const u = ((x - C) * s) / K.s;
        if (u < 1 || u > 27) return false;
        const top = 15 + Math.pow(u / 27, 2) * 4 + (K.w * u + K.o) - Math.sin((u / 27) * Math.PI) * 3 + wv(u, 0.4),
          len = 26 - u * 0.62;
        return y > top && y < rag(u, top, len, 1);
      },
      (x, y, at) => {
        const u = ((x - C) * s) / K.s,
          fold = Math.floor(u + wv(y * 0.6)) % 6;
        return !at(x, y - 1) ? P.t : !at(x, y - 2) ? P.h : fold === 0 ? P.d : fold < 3 ? P.m : y < 26 ? P.h : P.m;
      },
    );
    const h = [C + s * 24 * K.s, 17 + K.w * 24 + K.o + wv(24, 0.4)];
    for (const [a, c] of [
      [-3, -7],
      [0, -8],
      [3, -6],
    ])
      blade(b, h, [h[0] + a, h[1] + c], 1, [0, P.h, P.t, P.t], 0.2);
  });
  b.layer(
    (x, y) => {
      const w = (y < 16 ? 7 : 7 - (y - 16) * 0.2) * K.g;
      return (
        y > 14 && y < 54 + wv(x * 2) - Math.abs(x - C) * 1.6 - (Math.floor(x) % 2) * 3 && Math.abs(x - C - (y > 36 ? Math.sin(ph - (y - 36) * 0.25) * (y - 36) * 0.14 : 0)) < w
      );
    },
    (x, y) => {
      const q = Math.floor(x - C + 20 + Math.sin(ph + y * 0.2)) % 5;
      return q === 0 ? P.d : q === 3 ? P.t : P.h;
    },
  );
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C, 3],
          [C - 4, 7],
          [C - 7 * K.g, 13],
          [C - 6.5 * K.g, 20],
          [C, 24],
          [C + 6.5 * K.g, 20],
          [C + 7 * K.g, 13],
          [C + 4, 7],
        ],
        x,
        y,
      ),
    (x, y, at) => (!at(x - 1, y) || !at(x, y - 1) ? P.t : !at(x + 1, y) ? P.m : P.h),
  );
  b.layer(
    (x, y) => ((x - C) / 4.3) ** 2 + ((y - 12.5) / 4.6) ** 2 < 1,
    () => P.v,
    false,
  );
  both((s) => {
    for (const [x, y] of [
      [1.5, 12],
      [2.5, 11],
      [2.5, 12],
      [3.2, 10.5],
    ])
      b.dot(C + s * x - (s < 0 ? 0.01 : 0), y, y === 11 && f % 3 === 0 ? "#ffffff" : P.p);
  });
  for (let y = 30; y < EPIC_PX; y++)
    for (let x = 0; x < EPIC_PX; x++) {
      const k = (y - 30) / 17;
      if ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][((y - 4) % 4) * 4 + (x % 4)] / 16 < k * 1.0) b.px[y * EPIC_PX + x] = null;
    }
  return b;
}

const sp0 = (f) =>
  [
    [12, 18],
    [44, 30],
    [20, 40],
    [47, 12],
    [30, 8],
    [14, 30],
    [38, 44],
    [8, 10],
  ][f % 8];
/* PHA LÊ: tinh thể rời nhau, lơ lửng quanh lõi */
function crystal(f, K) {
  const P = ["#173a6e", "#3a86d0", "#8fdcff", "#effcff"];
  const b = newBoard("#14274f"),
    ph = (f / 8) * TAU;
  const gem = (p, q, r, pk, pal = P) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    b.layer(
      (x, y) => {
        const [d, k] = seg(x, y, p, q);
        return d < (k < pk ? k / pk : (1 - k) / (1 - pk)) * r + 0.3;
      },
      (x, y) => {
        const [, k, s] = seg(x, y, p, q),
          z = s / L;
        return Math.abs(z) < 0.5 ? pal[3] : z > 0 ? (k < pk ? pal[3] : pal[2]) : k < pk ? pal[2] : pal[1];
      },
    );
  };
  both((s) => {
    const list = [
      [6, 22, 28, 7, 3.4, 0.4],
      [7, 28, 30, 24, 3.6, 0.38],
      [6, 34, 24, 39, 3, 0.38],
      [4, 40, 13, 51, 2.2, 0.35],
    ];
    list.forEach(([x, y, X, Y, r, pk], i) => {
      const o = Math.sin(ph + i * 1.5) * 1,
        W = wingPt(s, K),
        p = W(x + o * 0.6, y),
        q = W(X + o, Y);
      gem(p, q, r * K.g, pk, i === 2 ? ["#2b2a78", "#6a6be0", "#b9b6ff", "#f4f0ff"] : P);
    });
    const o = Math.sin(ph + 2) * 1.4;
    if (K.o === 0) gem([C + s * 13 * K.s, 8 + o], [C + s * 15 * K.s, 1 + o], 1.2, 0.4);
    if (K.o === 0) gem([C + s * 22 * K.s, 46 + o], [C + s * 24 * K.s, 52 + o], 1.2, 0.4);
  });
  gem([C, 2], [C, 54], 6.2 * K.g, 0.42);
  b.layer(
    (x, y) => Math.abs(x - C) / 3.2 + Math.abs(y - 25) / 6 < 1,
    (x, y) => (Math.abs(x - C) + Math.abs(y - 25) < 2.6 + Math.sin(ph) ? "#ffffff" : x < C ? "#ffd6f6" : "#ff9be6"),
    false,
  );
  both((s) => {
    b.dot(C + s * 3.4, 18, P[3]);
    b.dot(C + s * 2.4, 16, P[3]);
  });
  const mid = Math.round((sp0(f)[0] + 8 - C) * QX + EPIC_PX / 2) + EPIC_PX * Math.round((sp0(f)[1] - CY) * QY + EPIC_PX / 2);
  if (b.px[mid]) {
    const sp = [
        [12, 18],
        [44, 30],
        [20, 40],
        [47, 12],
        [30, 8],
        [14, 30],
        [38, 44],
        [8, 10],
      ][f % 8],
      [X, Y] = [sp[0] + 8, sp[1]];
    for (const [a, c] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ]) {
      const i = Math.round((X - C) * QX + EPIC_PX / 2) + a,
        j = Math.round((Y - CY) * QY + EPIC_PX / 2) + c;
      if (i >= 0 && i < EPIC_PX && j >= 0 && j < EPIC_PX) b.px[j * EPIC_PX + i] = "#ffffff";
    }
  }
  return b;
}

/* HOÀNG KIM: chim Lạc trống đồng */
function gold(f, K) {
  const P = { i: "#4a2600", d: "#a86400", m: "#e69a08", h: "#ffc933", t: "#fff0a8", r: "#d8262c" };
  const b = newBoard(P.i),
    fl = Math.sin((f / 8) * TAU);
  both((s) => {
    const l = fl * 1.4;
    b.layer(
      (x, y) => {
        const u = ((x - C) * s) / K.s;
        if (u < 2 || u > 28.5) return false;
        const Y = y - (K.w * u + K.o) - (l * u) / 24,
          top = 22 - Math.sin(Math.min(1, u / 26) * Math.PI * 0.62) * 10 + Math.max(0, u - 19) ** 2 * 0.09,
          step = Math.floor(u / 3.8),
          bot = 42 - step * step * 0.33 - ((u % 3.8) - 1.9) ** 2 * 0.7;
        return Y > top && Y < bot;
      },
      (x, y, at) => {
        const u = ((x - C) * s) / K.s,
          Y = y - (K.w * u + K.o) - (l * u) / 24,
          top = 22 - Math.sin(Math.min(1, u / 26) * Math.PI * 0.62) * 10 + Math.max(0, u - 19) ** 2 * 0.09,
          z = Y - top;
        if (!at(x, y - 1) || z < 1.5) return P.t;
        if (z < 3.4) return P.h;
        if (z < 4.6) return P.d;
        if (z < 8) return Math.floor(u / 1.6) % 2 ? P.t : P.m;
        if (z < 9.2) return P.d;
        const c = u % 3.8;
        return c < 0.9 ? P.d : c < 2.1 ? P.h : P.m;
      },
    );
  });
  for (const [x, Y, r] of [
    [-9, 49, 1.8],
    [9, 49, 1.8],
    [-5, 54, 2],
    [5, 54, 2],
    [0, 58, 2.3],
  ]) {
    blade(b, [C + x * 0.3, 38], [C + x, Y], r, [0, P.m, P.h, P.t], 0.6);
    b.dot(C + x - (x > 0 ? 1 : 0), Y - 4, P.r);
  }
  const gir = (y) => (y < 14 ? 2 : y < 24 ? 2 + (y - 14) * 0.38 : y < 34 ? 5.8 : 5.8 - (y - 34) * 0.4) * K.g;
  b.layer(
    (x, y) => y > 9 && y < 44 && Math.abs(x - C) < gir(y),
    (x, y) => {
      const u = Math.abs(x - C) / gir(y);
      return u > 0.75 ? P.m : Math.floor(y) % 4 === 0 ? P.m : P.h;
    },
  );
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C, 0],
          [C - 1.6, 8],
          [C - 1.2, 11],
          [C + 1.2, 11],
          [C + 1.6, 8],
        ],
        x,
        y,
      ),
    (x) => (x < C ? P.t : P.m),
  );
  b.layer(
    (x, y) => ((x - C) / 3.2) ** 2 + ((y - 12) / 3.6) ** 2 < 1,
    (x, y) => (y < 11 ? P.t : P.h),
  );
  both((s) => {
    b.dot(C + s * 1.8, 11, P.r);
    blade(b, [C + s * 2, 14], [C + s * 7, 21], 1.3, [0, P.r, "#ff6a4a", "#ffb08a"], 0.3);
  });
  b.layer(
    (x, y) => Math.hypot(x - C, y - 29) < 5,
    (x, y) => {
      const d = Math.hypot(x - C, y - 29),
        a = Math.atan2(y - 29, x - C);
      return d < 1.3 ? "#fff" : d > 4 ? P.d : Math.cos(a * 8) > 0.1 ? P.t : P.r;
    },
    false,
  );
  const band = (f / 8) * 96 - 14;
  for (let y = 0; y < EPIC_PX; y++)
    for (let x = 0; x < EPIC_PX; x++) {
      const i = y * EPIC_PX + x;
      if (b.px[i] && b.px[i] !== P.i && Math.abs(x + (y - 4) * 0.5 - band) < 1.6) b.px[i] = "#ffffff";
    }
  return b;
}

/* VÕ SĨ: giáp sơn mài, sừng kabuto, đôi kiếm */
function samurai(f, K) {
  const P = { i: "#14101c", d: "#5c0f1c", m: "#9c1c26", h: "#d63a34", g: "#ffc13a", g2: "#b87410", k: "#2a2638", k2: "#4a4560", s: "#f2f7ff", s2: "#9fb0cc" };
  const b = newBoard(P.i),
    gl = f % 8;
  both((s) => {
    const W = wingPt(s, K);
    const kp = W(15.5, 20),
      kt = [kp[0] + s * 2, 0];
    b.layer(
      (x, y) => {
        const [d, k] = seg(x, y, kp, kt);
        return d < 1.5 * (1 - k * 0.5);
      },
      (x, y) => {
        const [, k, z] = seg(x, y, kp, kt);
        return Math.abs(k * 9 - gl) < 0.7 ? "#ffffff" : z * s > 0 ? P.s : P.s2;
      },
    );
    b.layer(
      (x, y) => seg(x, y, W(13, 15.5), W(18.5, 15.5))[0] < 1,
      () => P.g,
    );
    [
      [12, 32, 47],
      [20, 25, 39],
      [28, 18, 31],
    ].forEach(([X, t, B]) => {
      const q = [W(2, t - 3), W(X * 0.55, t - 2), W(X - 3, t + 1), W(X + 1, t + 7), W(X - 1.5, t + 12), W(X * 0.6, B - 1), W(2, B)];
      b.layer(
        (x, y) => inPoly(q, x, y),
        (x, y, at) => {
          if (!at(x, y + 1) || !at(x + s, y)) return P.g2;
          if (!at(x, y + 2) || !at(x + 2 * s, y)) return P.g;
          if (!at(x, y - 1)) return "#ff7a5c";
          if (!at(x, y - 2)) return P.h;
          const r = Math.floor(y - K.w * Math.abs(x - C)) % 4,
            c = Math.floor(Math.abs(x - C)) % 4;
          return r === 0 ? P.d : c === 0 && r === 2 ? P.g : c === 0 ? P.d : P.m;
        },
      );
    });
  });
  b.layer(
    (x, y) => y > 38 && y < 56 + (Math.floor(Math.abs(x - C)) % 2 ? -3 : 0) && Math.abs(x - C - Math.sin((f / 8) * TAU - (y - 38) * 0.3) * (y - 38) * 0.12) < 3.2,
    (x, y) => (Math.floor(y) % 6 < 1 ? P.g : P.m),
  );
  b.layer(
    (x, y) => Math.abs(x - C) < (y < 30 ? 5.4 : 5.4 - (y - 30) * 0.3) * K.g && y > 16 && y < 43,
    (x, y) => (Math.floor(y) % 4 === 0 ? P.g2 : Math.abs(x - C) > 4 ? P.k : P.k2),
  );
  both((s) => {
    const h = [
      [2, 11],
      [6, 8],
      [9, 3],
      [9, -1],
    ].map(([x, y]) => [C + s * x, y + 2]);
    b.layer(
      (x, y) => h.some((p, i) => i && seg(x, y, h[i - 1], p)[0] < 2.1 - i * 0.5),
      (x) => ((x - C) * s > 6 ? P.g : "#ffe690"),
    );
  });
  b.layer(
    (x, y) => ((x - C) / (6.6 * K.g)) ** 2 + ((y - 16) / 7) ** 2 < 1,
    (x, y, at) => (!at(x, y - 1) ? P.h : Math.floor(Math.abs(x - C)) % 3 === 2 ? P.d : P.m),
  );
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C - 3.6, 7],
          [C, 4],
          [C + 3.6, 7],
          [C + 3, 12],
          [C, 14],
          [C - 3, 12],
        ],
        x,
        y,
      ),
    () => P.k,
  );
  both((s) => {
    b.dot(C + s * 1.5, 8.5, "#7ff5ff");
    b.dot(C + s * 2.5, 8, "#7ff5ff");
  });
  b.layer(
    (x, y) => Math.hypot(x - C, y - 17) < 2.2,
    (x, y) => (y < 17 ? "#ffe690" : P.g),
    false,
  );
  return b;
}

/* VỰC SÂU: cá đuối phát sáng */
function manta(f, K) {
  const P = { i: "#070b22", d: "#141a4a", m: "#242f7c", h: "#3f55b8", t: "#7d97f0", g: "#46f0dc", g2: "#c8fff2" };
  const b = newBoard(P.i),
    ph = (f / 8) * TAU;
  const tail = (y) => C + Math.sin(ph - (y - 40) * 0.35) * (y - 40) * 0.2;
  b.layer(
    (x, y) => y > 38 && y < 59 && Math.abs(x - tail(y)) < Math.max(0.7, 2.2 - (y - 38) * 0.09),
    (x, y) => (Math.floor(y) % 4 === 0 ? P.g : P.h),
  );
  both((s) => {
    b.layer(
      (x, y) => {
        const u = ((x - C) * s) / K.s;
        if (u < 0 || u > 29) return false;
        const w = Math.sin(ph - u * 0.16) * u * 0.09,
          Y = y - (K.w * u + K.o) - w,
          top = 13 + u * u * 0.006 + Math.max(0, u - 20) * 0.35,
          bot = 41 - Math.pow(u / 29, 0.62) * 17;
        return Y > top && Y < bot;
      },
      (x, y, at) => {
        const u = ((x - C) * s) / K.s;
        return !at(x, y - 1) ? P.t : !at(x, y - 2) ? P.h : !at(x, y + 1) ? P.d : u < 8 ? P.h : u < 17 ? P.m : (Math.floor(x) + Math.floor(y)) % 2 && u < 19 ? P.m : P.d;
      },
    );
    const lobe = [
      [3.5, 15],
      [6, 9],
      [4.5, 4],
    ].map(([x, y]) => [C + s * x, y]);
    b.layer(
      (x, y) => seg(x, y, lobe[0], lobe[1])[0] < 2 || seg(x, y, lobe[1], lobe[2])[0] < 1.4,
      (x, y) => (y < 6 ? P.t : P.h),
    );
    b.layer(
      (x, y) => {
        const p = wingPt(s, K);
        return seg(x, y, p(4, 38), p(7, 45))[0] < 1.7;
      },
      () => P.m,
    );
    [
      [4, 29],
      [7, 25],
      [11, 23],
      [15, 22],
      [19, 22],
      [23, 23],
    ].forEach(([u, y], i) => {
      const Y = y + (K.w * u + K.o) + Math.sin(ph - u * 0.16) * u * 0.09,
        on = (f + i) % 8 < 4,
        X = C + s * u * K.s;
      b.dot(X, Y, on ? P.g2 : P.g);
      if (i < 4) {
        b.dot(X + s, Y, P.g);
        b.dot(X, Y + 1, on ? P.g : "#1f8f9a");
      }
    });
    b.dot(C + s * 6.5, 16, P.g2);
    b.dot(C + s * 6.5, 17, P.g);
  });
  b.layer(
    (x, y) => y > 15 && y < 41 && Math.abs(x - C) < (3.4 - Math.abs(y - 26) * 0.13) * K.g,
    (x, y) => (Math.abs(x - C) < 1 ? ((Math.floor(y) + f) % 8 < 3 ? P.g : P.t) : P.h),
    false,
  );
  return b;
}

/* LÔI ĐIỂU: cánh là tia sét */
function thunder(f, K) {
  const P = { i: "#0d0a1f", d: "#231c48", m: "#3d3277", h: "#6557b8", t: "#a99bf5", y: "#ffe14d", y2: "#ff9f1c", w: "#ffffff" };
  const b = newBoard(P.i),
    fz = f % 4;
  both((s) => {
    const W = wingPt(s, K);
    const dark = [W(3, 19), W(13, 12), W(26, 13), W(20, 18), W(28, 24), W(19, 25), W(23, 33), W(13, 30), W(14, 38), W(3, 37)];
    b.layer(
      (x, y) => inPoly(dark, x, y),
      (x, y, at) => (!at(x, y - 1) ? P.t : !at(x, y - 2) ? P.h : !at(x, y + 1) ? P.d : Math.floor(x * 0.7 + y) % 5 === 0 ? P.d : P.m),
    );
    const bolt = (pts, r, on) => {
      pts = pts.map((p) => W(...p));
      b.layer(
        (x, y) => pts.some((p, i) => i && seg(x, y, pts[i - 1], p)[0] < r - i * 0.17),
        (x, y) => {
          const n = Math.min(...pts.slice(1).map((p, i) => seg(x, y, pts[i], p)[0]));
          return n < 0.65 ? P.w : on ? P.y : P.y2;
        },
        true,
      );
    };
    if (!K.sub)
      bolt(
        [
          [4, 24],
          [12, 17],
          [13, 21],
          [21, 13],
          [21.5, 17],
          [29, 8],
        ],
        1.9,
        fz !== 1,
      );
    bolt(
      [
        [5, 29],
        [13, 25],
        [13, 29],
        [21, 25],
        [21, 29],
        [28.5, 29],
      ],
      1.7,
      fz !== 2,
    );
    if (!K.sub)
      bolt(
        [
          [4, 34],
          [9, 33],
          [9, 37],
          [14, 37],
          [14, 41],
          [19, 45],
        ],
        1.5,
        fz !== 3,
      );
    if (!K.sub && fz === (s < 0 ? 0 : 2)) {
      const a = W(27, 12),
        c = W(27, 26);
      for (let k = 0; k <= 8; k++) b.dot(a[0] + ((c[0] - a[0]) * k) / 8 + s * ((k % 2) * 2), a[1] + ((c[1] - a[1]) * k) / 8, k % 2 ? P.w : P.y);
    }
  });
  for (const x of [-1, 1, 0]) blade(b, [C + x * 2, 38], [C + x * 7, x ? 51 : 57], x ? 1.9 : 2.3, [0, P.m, P.h, x ? P.t : P.y], 0.4);
  b.layer(
    (x, y) => y > 12 && y < 43 && Math.abs(x - C) < (y < 20 ? 3.4 + (y - 12) * 0.2 : y < 32 ? 5 : 5 - (y - 32) * 0.3) * K.g,
    (x) => {
      const u = (x - C) / 5;
      return Math.abs(u) > 0.75 ? P.d : u < -0.25 ? P.h : P.m;
    },
  );
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C + 2, 20],
          [C - 3, 28],
          [C - 0.4, 28],
          [C - 2, 36],
          [C + 3.2, 26],
          [C + 0.6, 26],
        ],
        x,
        y,
      ),
    () => (fz % 2 ? P.y : P.w),
    false,
  );
  both((s) => blade(b, [C + s * 2, 14], [C + s * 7, 20], 1.5, [0, P.y2, P.y, P.w], 0.2));
  b.layer(
    (x, y) =>
      inPoly(
        [
          [C, 2],
          [C - 1.8, 7],
          [C - 4.4, 10],
          [C - 4, 16],
          [C, 19],
          [C + 4, 16],
          [C + 4.4, 10],
          [C + 1.8, 7],
        ],
        x,
        y,
      ),
    (x, y) => (y < 8 ? (x < C ? P.y : P.y2) : x < C ? P.h : P.m),
  );
  both((s) => {
    b.dot(C + s * 2.5, 11, P.w);
    b.dot(C + s * 3.4, 10, P.y);
  });
  return b;
}

const DRAW = { gold, dragon, ghost, crystal, samurai, manta, thunder };
/** kind: 0 hạng nặng · 1 cân bằng · 2 cơ động */
export const epicGrid = (id, kind, f = 0) => grid(id, DRAW[id], f, kind);

/** Cả tấm hình dạng RGBA (tools/bake-epics.mjs ghi ra PNG, test so lại) */
export function epicSheet() {
  const w = EPIC_PX * EPIC_COLS, h = EPIC_PX * EPIC_IDS.length * 3, data = new Uint8Array(w * h * 4);
  EPIC_IDS.forEach((id, n) => {
    for (let kind = 0; kind < 3; kind++) for (let f = 0; f < EPICS[id].frames; f++) {
      epicGrid(id, kind, f).px.forEach((c, i) => {
        if (!c) return;
        const x = f * EPIC_PX + (i % EPIC_PX), y = (n * 3 + kind) * EPIC_PX + Math.floor(i / EPIC_PX);
        const full = c.length === 4 ? c.replace(/[^#]/g, v => v + v) : c;
        data.set([1, 3, 5].map(k => parseInt(full.slice(k, k + 2), 16)).concat(255), (y * w + x) * 4);
      });
    }
  });
  return { w, h, data };
}
