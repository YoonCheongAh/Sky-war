/* ─────────────────────────────────────────────
   Sky War: ai đang online. uid → các kết nối WebSocket (một người có thể mở nhiều tab).
   rooms.js cập nhật khi đăng nhập / đóng tab; social.js dùng để báo bạn bè và chuyển tin nhắn.
───────────────────────────────────────────── */
const online = new Map();

export function goOnline(conn) {
  const id = conn.user?.id;
  if (!id || conn.closed) return;
  if (!online.has(id)) online.set(id, new Set());
  online.get(id).add(conn);
}
export function goOffline(conn) {
  const id = conn.user?.id;
  const set = id && online.get(id);
  if (!set) return;
  set.delete(conn);
  if (!set.size) online.delete(id);
}
export const isOnline = uid => online.has(String(uid));
export const connsOf = uid => [...(online.get(String(uid)) ?? [])];
/** Gửi tin cho mọi tab của một tài khoản; trả về true nếu có ít nhất một tab đang mở */
export function sendTo(uid, msg) {
  const list = connsOf(uid);
  for (const c of list) c.send(msg);
  return list.length > 0;
}
