/* ─────────────────────────────────────────────
   Sky War: cơ chế riêng của bản đồ (dùng chung trình duyệt, máy chủ, test). Thuần, không vẽ.

   vents: miệng núi lửa { x, y, r, ph }. Phun theo nhịp cố định tính từ lúc ván bắt đầu (sky.startAt),
          nên máy chủ và mọi trình duyệt thấy giống nhau mà không cần gửi gì thêm:
            nghỉ → sôi (VENT.warn ms, vòng đỏ báo trước) → phun (VENT.burn ms, mất máu nếu ở trong).
          ph: lệch pha (phần của chu kỳ, 0..1) để các miệng phun so le.
   winds: vòng gió hình elip { x, y, rx, ry, half, v }: tâm, hai bán kính của tim luồng, nửa bề rộng,
          tốc độ đẩy (px/s). Gió chạy vòng thuận chiều kim đồng hồ, êm dần ở hai mép, mạnh yếu theo nhịp giật.
          Đạn không bị gió đẩy (máy chủ tính đường đạn thẳng).
   lasers: máy bắn laser, bật tắt theo nhịp như miệng núi lửa (tính từ sky.startAt, không gửi gì qua mạng):
            nghỉ → nhắm (LASER.warn ms, tia mảnh nhấp nháy) → bắn (LASER.fire ms, chạm là mất máu).
          { x1, y1, x2, y2, ph } hai trụ cố định · { x, y, r0, r1, a, spin, ph } hai tia đối nhau quay quanh (x, y).
          Bật bao nhiêu máy là theo ải (stage.lasers); ngoài ải thì bật map.pvpLasers máy đầu.
   mounts: chỗ đặt tháp pháo { x, y }. Tháp là quái cố định (mã "t"), chỉ có trong ải; ngoài ải là nắp hầm đóng.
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

/* ── Laser ── */
export const LASER = { period: 6500, warn: 1500, fire: 1500, tick: 450, dmg: 8, half: 8 };
/** Các máy laser đang dùng: n máy đầu (trong ải), không truyền thì theo map.pvpLasers */
export const lasersOf = (map, n) => (map.lasers ? map.lasers.slice(0, n ?? map.pvpLasers ?? 0) : []);
/** Trạng thái một máy lúc t (ms từ đầu ván). phase: idle | warn | fire, k: tiến độ 0..1 của pha */
export function laserState(l, t) {
  if (!(t >= 0)) return { phase: "idle", k: 0 };
  const u = (t + (l.ph ?? 0) * LASER.period) % LASER.period, rest = LASER.period - LASER.warn - LASER.fire;
  if (u < rest) return { phase: "idle", k: u / rest };
  if (u < rest + LASER.warn) return { phase: "warn", k: (u - rest) / LASER.warn };
  return { phase: "fire", k: (u - rest - LASER.warn) / LASER.fire };
}
/** Các đoạn tia của một máy lúc t: [[x1, y1, x2, y2], …] */
export function laserLines(l, t) {
  if (l.spin === undefined) return [[l.x1, l.y1, l.x2, l.y2]];
  const a = l.a + (l.spin * Math.max(0, t)) / 1000, c = Math.cos(a), s = Math.sin(a);
  return [1, -1].map(d => [l.x + c * l.r0 * d, l.y + s * l.r0 * d, l.x + c * l.r1 * d, l.y + s * l.r1 * d]);
}
/** Vectơ từ điểm gần nhất trên đoạn tới (x, y) */
function fromLine([x1, y1, x2, y2], x, y) {
  const dx = x2 - x1, dy = y2 - y1, k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return [x - x1 - dx * k, y - y1 - dy * k];
}
/** Có đang chạm tia đang bắn không (r: bán kính vật) */
export function laserHit(map, n, t, x, y, r = 0) {
  return lasersOf(map, n).some(l => laserState(l, t).phase === "fire" && laserLines(l, t).some(s => Math.hypot(...fromLine(s, x, y)) < LASER.half + r));
}
/** Tia đang nhắm hoặc đang bắn gần (x, y): trả về hướng né [nx, ny], hoặc null */
export function laserNear(map, n, t, x, y, r = 0) {
  for (const l of lasersOf(map, n)) {
    if (laserState(l, t).phase === "idle") continue;
    for (const s of laserLines(l, t)) {
      const [dx, dy] = fromLine(s, x, y), d = Math.hypot(dx, dy);
      if (d >= LASER.half + r) continue;
      if (d > 0.5) return [dx / d, dy / d];
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1; // nằm đúng trên tia: né vuông góc
      return [-(s[3] - s[1]) / len, (s[2] - s[0]) / len];
    }
  }
  return null;
}

/** Gió giật: mạnh lên yếu xuống theo thời gian, 0.69..1.15 lần. sec: giây */
const gust = sec => 0.92 + 0.23 * Math.sin(sec / 1.3);

/** Quãng đường gió đã đi sau sec giây (gust cộng dồn, tính bằng giây): hình vẽ trôi theo số này nên không bao giờ giật lùi */
export const windTravel = sec => 0.92 * sec + 0.23 * 1.3 * (1 - Math.cos(sec / 1.3));

/** Lực gió tại (x, y), px/s. now: giờ hiện tại (ms) */
export function windAt(map, now, x, y) {
  let vx = 0, vy = 0;
  for (const w of map.winds ?? []) {
    const dx = x - w.x, dy = y - w.y, q = Math.hypot(dx / w.rx, dy / w.ry);
    if (!q) continue;
    const off = Math.abs(((q - 1) * Math.hypot(dx, dy)) / q); // cách tim luồng bao xa
    if (off >= w.half) continue;
    const tx = (-dy / w.ry) * w.rx, ty = (dx / w.rx) * w.ry, len = Math.hypot(tx, ty); // tiếp tuyến
    const k = w.v * gust(now / 1000) * Math.min(1, (1 - off / w.half) * 2);
    vx += (tx / len) * k;
    vy += (ty / len) * k;
  }
  return { vx, vy };
}

/** Gió mạnh nhất của bản đồ (máy chủ nới giới hạn tốc độ bay theo số này) */
export const windMax = map => Math.max(0, ...(map.winds ?? []).map(w => w.v * 1.15));
