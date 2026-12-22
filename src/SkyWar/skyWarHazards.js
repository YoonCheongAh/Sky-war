/* ─────────────────────────────────────────────
   Sky War: cơ chế riêng của bản đồ (dùng chung trình duyệt, máy chủ, test). Thuần, không vẽ.

   vents: miệng núi lửa { x, y, r, ph }. Phun theo nhịp cố định tính từ lúc ván bắt đầu (sky.startAt),
          nên máy chủ và mọi trình duyệt thấy giống nhau mà không cần gửi gì thêm:
            nghỉ → sôi (VENT.warn ms, vòng đỏ báo trước) → phun (VENT.burn ms, mất máu nếu ở trong).
          ph: lệch pha (phần của chu kỳ, 0..1) để các miệng phun so le.
   winds: luồng gió { x, y, w, h, vx, vy } (hình chữ nhật, toạ độ góc trên trái).
          Máy bay trong luồng bị đẩy thêm (vx, vy) px/s, gió mạnh yếu theo nhịp giật.
          Đạn không bị gió đẩy (máy chủ tính đường đạn thẳng).
───────────────────────────────────────────── */

export const VENT = { period: 9000, warn: 1700, burn: 2300, tick: 400, dmg: 6 }; // 15 máu/giây khi đứng trong miệng phun

/** Trạng thái một miệng phun lúc t (ms tính từ đầu ván). phase: idle | warn | burn, k: tiến độ 0..1 của pha */
export function ventState(v, t) {
  if (!(t >= 0)) return { phase: "idle", k: 0 };
  const P = VENT.period;
  const u = (((t + (v.ph ?? 0) * P) % P) + P) % P;
  const rest = P - VENT.warn - VENT.burn;
  if (u < rest) return { phase: "idle", k: u / rest };
  if (u < rest + VENT.warn) return { phase: "warn", k: (u - rest) / VENT.warn };
  return { phase: "burn", k: (u - rest - VENT.warn) / VENT.burn };
}

/** Miệng đang phun chứa điểm (x, y) (r: bán kính vật), hoặc null */
export function burningVent(map, t, x, y, r = 0) {
  for (const v of map.vents ?? []) {
    if (Math.hypot(x - v.x, y - v.y) < v.r + r && ventState(v, t).phase === "burn") return v;
  }
  return null;
}

/** Miệng sắp phun hoặc đang phun gần (x, y): quái tránh xa. Trả về miệng đó hoặc null */
export function hotVent(map, t, x, y, r = 0) {
  for (const v of map.vents ?? []) {
    if (Math.hypot(x - v.x, y - v.y) >= v.r + r) continue;
    const st = ventState(v, t);
    if (st.phase === "burn" || (st.phase === "warn" && st.k > 0.3)) return v;
  }
  return null;
}

/** Gió giật: mạnh lên yếu xuống theo thời gian, 0.7..1.15 lần */
const gust = (now, i) => 0.92 + 0.23 * Math.sin(now / 1300 + i * 2.1);

/** Lực gió tại (x, y), px/s. now: giờ hiện tại (ms) */
export function windAt(map, now, x, y) {
  let vx = 0, vy = 0;
  (map.winds ?? []).forEach((w, i) => {
    if (x < w.x || x > w.x + w.w || y < w.y || y > w.y + w.h) return;
    // yếu dần ở hai mép luồng cho khỏi giật
    const ex = Math.min(x - w.x, w.x + w.w - x), ey = Math.min(y - w.y, w.y + w.h - y);
    const edge = Math.min(1, Math.min(w.vx ? ey : ex, w.vy ? ex : ey) / 40);
    const k = gust(now, i) * (0.35 + 0.65 * edge);
    vx += w.vx * k;
    vy += w.vy * k;
  });
  return { vx, vy };
}

/** Gió mạnh nhất của bản đồ (máy chủ nới giới hạn tốc độ bay theo số này) */
export const windMax = map => Math.max(0, ...(map.winds ?? []).map(w => Math.hypot(w.vx, w.vy) * 1.15));
