/* ─────────────────────────────────────────────
   Sky War: vẽ cơ chế riêng của bản đồ (luật ở skyWarHazards.js).
   Miệng núi lửa: nghỉ = hố tối có than hồng · sôi = vòng đỏ nhấp nháy, bong bóng · phun = đĩa dung nham, lửa bắn lên.
   Luồng gió: mũi tên mờ cố định + vệt mây chạy theo chiều gió.
   Vẽ theo lưới 4px cho hợp nét pixel. Không trạng thái: mọi thứ suy ra từ thời gian.
───────────────────────────────────────────── */
import { ventState, VENT } from "./skyWarHazards.js";
import { hash } from "./skyWarPeaks.js";

const P = 4;
const snap = v => Math.round(v / P) * P;

/** Đĩa tròn ghép từ ô P×P */
function disc(g, x, y, r) {
  const R = Math.max(P, snap(r));
  for (let dy = -R; dy <= R; dy += P) {
    const w = snap(Math.sqrt(Math.max(0, R * R - dy * dy)));
    if (w > 0) g.fillRect(snap(x) - w, snap(y) + dy, w * 2, P);
  }
}

/** Vòng tròn nét đứt, xoay theo spin */
function ring(g, x, y, r, dash, spin) {
  const n = Math.max(12, Math.round(r / 3));
  for (let i = 0; i < n; i++) {
    if (dash && (i + Math.floor(spin)) % 3 === 0) continue;
    const a = (i / n) * Math.PI * 2;
    g.fillRect(snap(x + Math.cos(a) * r) - P / 2, snap(y + Math.sin(a) * r) - P / 2, P, P);
  }
}

function vent(g, v, st, time, calm, i) {
  const { x, y, r } = v;
  // hố: luôn thấy để biết chỗ nguy hiểm
  g.globalAlpha = 0.9;
  g.fillStyle = "#1e1620";
  disc(g, x, y, r * 0.5);
  g.fillStyle = "#3a2228";
  disc(g, x, y - 2, r * 0.42);
  g.fillStyle = "#7a2a2a";
  disc(g, x, y, r * 0.26);
  g.globalAlpha = 0.28;
  g.fillStyle = "#ff7a3a";
  ring(g, x, y, r, true, calm ? 0 : time * 2 + i);

  if (st.phase === "idle") {
    g.globalAlpha = 0.35 + 0.25 * Math.sin(time * 2 + i);
    g.fillStyle = "#c2402a";
    disc(g, x, y, r * 0.16);
  } else if (st.phase === "warn") {
    // vòng báo đỏ dày dần, nhấp nháy nhanh dần
    const blink = calm ? 1 : 0.55 + 0.45 * Math.sin(time * (10 + st.k * 14));
    g.globalAlpha = (0.55 + 0.45 * st.k) * blink;
    g.fillStyle = "#ff4f2d";
    ring(g, x, y, r, false, 0);
    ring(g, x, y, r - P, false, 0);
    g.fillStyle = "#1e1620"; // viền tối ngoài cùng cho nổi trên nền
    ring(g, x, y, r + P, false, 0);
    g.globalAlpha = 0.16 + 0.22 * st.k;
    g.fillStyle = "#ff7a3a";
    disc(g, x, y, r);
    g.globalAlpha = 1;
    g.fillStyle = st.k > 0.6 ? "#ffc85a" : "#ff7a3a";
    disc(g, x, y, r * (0.18 + 0.14 * st.k));
    if (!calm) { // bong bóng sủi trong miệng
      g.fillStyle = "#ffc85a";
      for (let b = 0; b < 5; b++) {
        const k = (time * 1.6 + hash(i * 7 + b, 3)) % 1;
        const a = hash(i * 7 + b, 4) * Math.PI * 2, d = r * 0.3 * hash(i * 7 + b, 5);
        g.globalAlpha = 1 - k;
        g.fillRect(snap(x + Math.cos(a) * d), snap(y + Math.sin(a) * d - k * 14), P, P);
      }
    }
  } else {
    // đang phun: cả vùng thành dung nham, lửa bắn tung
    const fade = st.k > 0.85 ? (1 - st.k) / 0.15 : Math.min(1, st.k / 0.06);
    g.globalAlpha = 0.62 * fade;
    g.fillStyle = "#e8642e";
    disc(g, x, y, r);
    g.globalAlpha = 0.85 * fade;
    g.fillStyle = "#ff9a3c";
    disc(g, x, y, r * 0.72);
    g.fillStyle = "#ffc85a";
    disc(g, x, y, r * 0.44);
    g.fillStyle = "#fff2b0";
    disc(g, x, y, r * 0.2);
    g.globalAlpha = fade;
    g.fillStyle = "#ffe08a";
    ring(g, x, y, r, false, 0);
    if (!calm) for (let b = 0; b < 14; b++) { // cột lửa: hạt bắn lên rồi rơi
      const k = (time * 1.9 + hash(i * 31 + b, 7)) % 1;
      const a = hash(i * 31 + b, 8) * Math.PI * 2, spread = r * 0.8 * hash(i * 31 + b, 9);
      const px = x + Math.cos(a) * spread * k, py = y + Math.sin(a) * spread * k - Math.sin(k * Math.PI) * (26 + 30 * hash(b, 2));
      g.globalAlpha = fade * (1 - k * 0.7);
      g.fillStyle = b % 3 ? "#ffc85a" : "#ff5a2a";
      g.fillRect(snap(px), snap(py), b % 4 ? P : P * 2, b % 4 ? P : P * 2);
    }
  }
  g.globalAlpha = 1;
}

function wind(g, w, time, calm, i) {
  const horiz = !!w.vx, dir = Math.sign(w.vx || w.vy), len = horiz ? w.w : w.h, across = horiz ? w.h : w.w;
  // dải gió: nền xanh đậm mờ, hai mép nét đứt
  g.globalAlpha = 0.18;
  g.fillStyle = "#1d3f86";
  g.fillRect(w.x, w.y, w.w, w.h);
  g.globalAlpha = 0.4;
  g.fillStyle = "#ffffff";
  const shift = calm ? 0 : (time * Math.hypot(w.vx, w.vy) * 0.5) % 24;
  for (let s = 0; s < len; s += 24) {
    const along = (s + shift * dir + len) % len;
    if (horiz) { g.fillRect(snap(w.x + along), w.y, 12, 2); g.fillRect(snap(w.x + along), w.y + w.h - 2, 12, 2); }
    else { g.fillRect(w.x, snap(w.y + along), 2, 12); g.fillRect(w.x + w.w - 2, snap(w.y + along), 2, 12); }
  }
  // mũi tên ">" chỉ chiều gió, có bóng tối để nổi trên mây trắng
  for (let s = 70; s < len - 30; s += 140) {
    for (const [ox, oy, col, al] of [[2, 2, "#1d3f86", 0.35], [0, 0, "#ffffff", 0.6]]) {
      g.globalAlpha = al;
      g.fillStyle = col;
      for (let k = 0; k < 6; k++) {
        for (const side of [-1, 1]) {
          for (const thick of [0, P]) { // nét dày 2 ô
            const along = s - k * P * dir - thick * dir, off = side * k * P;
            const a = horiz ? w.x + along : w.x + across / 2 + off;
            const b = horiz ? w.y + across / 2 + off : w.y + along;
            g.fillRect(snap(a) + ox, snap(b) + oy, P, P);
          }
        }
      }
    }
  }
  g.fillStyle = "#ffffff";
  // vệt mây chạy theo gió
  const speed = Math.hypot(w.vx, w.vy) * 1.6;
  for (let k = 0; k < 16; k++) {
    const u = hash(i * 53 + k, 1), v = hash(i * 53 + k, 2);
    const run = calm ? u * len : (u * len + time * speed * (0.7 + v * 0.6)) % len;
    const along = dir > 0 ? run : len - run;
    g.fillStyle = k % 3 ? "#ffffff" : "#cfe7ff";
    const sl = 20 + Math.floor(v * 4) * 8;
    const c = 10 + v * (across - 20);
    g.globalAlpha = (0.3 + 0.4 * v) * Math.min(1, run / 60, (len - run) / 60);
    if (horiz) g.fillRect(snap(w.x + along - sl / 2), snap(w.y + c), sl, 2);
    else g.fillRect(snap(w.x + c), snap(w.y + along - sl / 2), 2, sl);
  }
  g.globalAlpha = 1;
}

/**
 * Vẽ cơ chế của bản đồ.
 * t: ms tính từ đầu ván (âm/undefined = chưa vào trận: miệng phun nghỉ). time: giây, cho chuyển động.
 */
export function drawHazards(g, map, t, time, calm) {
  if (map.vents) map.vents.forEach((v, i) => vent(g, v, ventState(v, t), time, calm, i));
  if (map.winds) map.winds.forEach((w, i) => wind(g, w, time, calm, i));
}

/** Mất máu mỗi lần ở trong miệng đang phun (để HUD hiện) */
export const LAVA_DPS = Math.round((VENT.dmg * 1000) / VENT.tick);
