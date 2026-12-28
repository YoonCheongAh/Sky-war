/* ─────────────────────────────────────────────
   Sky War: vẽ máy bay người khác bằng NỘI SUY có đệm (thuần, dùng chung client + server, test tests/interp.test.js).

   Trước đây trình duyệt đoán vị trí hiện tại theo vận tốc của gói mới nhất: bay thẳng thì đúng, nhưng người kia
   quẹo gấp thì máy bay vọt quá đà rồi bị kéo giật về (người dùng báo "chơi với người khác hơi lag").
   Giờ giữ vài gói gần nhất (mốc thời gian = lúc máy chủ nhận vị trí, ts), vẽ lùi lại VIEW_DELAY_MS và nối giữa
   hai gói thật kẹp hai bên mốc đó: đường bay mượt, không vọt quá. Gói đến trễ / rơi mất một gói vẫn còn gói
   sau trong đệm; hết gói thì mới đoán tiếp theo vận tốc, tối đa EXTRAP_MS, rồi đứng chờ.
   Mốc thời gian là giờ máy chủ, nên ping cao hay thấp thì người bắn cũng thấy mục tiêu lùi lại đúng chừng đó:
   khi xét đạn trúng máy chủ lùi SEEN_MS, KHÔNG cộng thêm trễ mạng (cộng thêm là lệch 13 px ở ping 80, 35 px ở ping 250).
───────────────────────────────────────────── */
export const VIEW_DELAY_MS = 100; // 2 nhịp gửi (20 lần/giây): chịu được một gói đến trễ hoặc rơi mất
export const SMOOTH_HZ = 30;      // trình duyệt kéo êm về vị trí nội suy (mỗi giây chừng này lần)
export const SEEN_MS = VIEW_DELAY_MS + 16; // người bắn thực sự thấy mục tiêu lùi lại: đệm + phần kéo êm (~1 khung hình)
export const EXTRAP_MS = 120;     // hết gói trong đệm: đoán tiếp theo vận tốc tối đa chừng này
const KEEP = 12;                  // giữ chừng này gói gần nhất (~0,6 giây)
const TELEPORT = 250;             // hai gói liền nhau cách xa hơn chừng này px = hồi sinh, bỏ đệm cũ

export const angleLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** Thêm một gói { ts, x, y, a, vx, vy } vào đệm (mảng, cũ → mới). Gói trùng / cũ hơn gói cuối thì bỏ */
export function pushSample(buf, s) {
  const last = buf[buf.length - 1];
  if (last && s.ts <= last.ts) {
    if (s.ts === last.ts) Object.assign(last, s); // cùng mốc: lấy số mới nhất (máy chủ có thể kéo lại vị trí)
    return buf;
  }
  if (last && Math.hypot(s.x - last.x, s.y - last.y) > TELEPORT) buf.length = 0; // hồi sinh / dịch chuyển: không trượt ngang
  buf.push(s);
  if (buf.length > KEEP) buf.splice(0, buf.length - KEEP);
  return buf;
}

/** Vị trí { x, y, a } lúc t (giờ máy chủ, ms). null nếu đệm trống */
export function sampleAt(buf, t) {
  if (!buf?.length) return null;
  const first = buf[0], last = buf[buf.length - 1];
  if (t <= first.ts) return { x: first.x, y: first.y, a: first.a };
  if (t >= last.ts) { // hết gói: đoán tiếp theo vận tốc một chút rồi đứng chờ
    const k = Math.min(t - last.ts, EXTRAP_MS) / 1000;
    return { x: last.x + (last.vx || 0) * k, y: last.y + (last.vy || 0) * k, a: last.a };
  }
  let i = buf.length - 1;
  while (i > 0 && buf[i - 1].ts > t) i--;
  const p = buf[i - 1], q = buf[i];
  const k = (t - p.ts) / Math.max(1, q.ts - p.ts);
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, a: angleLerp(p.a, q.a, k) };
}
