/* ─────────────────────────────────────────────
   Sky War: máy chủ game.
     HTTP        — /health, /config, tài khoản (xem api.js)
     WS  /ws     — kết nối của trình duyệt, tin nhắn JSON { t: loại, ... }

   Biến môi trường:
     PORT             — cổng (Render tự đặt), mặc định 2567
     ALLOWED_ORIGINS  — các trang được phép kết nối, cách nhau dấu phẩy
                        (vd. https://skywar.io.vn,https://www.skywar.io.vn). Bỏ trống = cho tất cả (lúc phát triển).
     MONGODB_URI      — chuỗi kết nối MongoDB Atlas. Bỏ trống = không có tài khoản nên không vào phòng được (trang web vẫn mở phòng tập)
     JWT_SECRET       — khoá ký vé đăng nhập (chuỗi ngẫu nhiên dài)
     GOOGLE_CLIENT_ID — client id OAuth của Google để đăng nhập bằng Gmail
───────────────────────────────────────────── */
import "./env.js"; // phải đứng đầu
import http from "node:http";
import { WebSocketServer } from "ws";
import { handle, closed, tickAll, roomOfCid, roomCount, setUser } from "./rooms.js";
import { connectDb } from "./db.js";
import { logError } from "./errors.js";
import { makeApi } from "./api.js";
import { readToken, getUser } from "./auth.js";
import { gearOf } from "../../src/SkyWar/skyWarHangar.js";
import { rankRec } from "../../src/SkyWar/skyWarRank.js";

const PORT = Number(process.env.PORT) || 2567;
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
const TICK_MS = 1000 / 30;
const MSG_PER_SEC = 120;   // gửi quá chừng này tin mỗi giây thì bỏ bớt
const HEARTBEAT_MS = 15_000;
const startedAt = Date.now();

const api = makeApi({ origins: ORIGINS, stats: () => ({ rooms: roomCount(), up: Math.round((Date.now() - startedAt) / 1000) }) });
const server = http.createServer(async (req, res) => {
  if (await api(req, res)) return;
  res.writeHead(404);
  res.end();
});

/** Đọc vé đăng nhập gửi qua WebSocket; vé sai, không có hoặc chưa có phi công → chưa đăng nhập (không vào phòng được) */
async function authConn(conn, token) {
  const seq = ++conn.authSeq;
  let user = null;
  const uid = token ? await readToken(token) : null;
  if (uid) {
    try {
      const doc = await getUser(uid);
      // chưa đặt tên phi công thì chưa được vào phòng
      if (doc?.pilot) user = { id: uid, name: doc.pilot, avatar: doc.avatar || "", level: doc.level ?? 1, gear: gearOf(doc), cleared: doc.exped?.cleared ?? 0, rank: { r1: rankRec(doc.rank?.r1), r2: rankRec(doc.rank?.r2) }, friends: (doc.friends ?? []).map(String) };
    } catch { /* cơ sở dữ liệu lỗi: coi như chưa đăng nhập */ }
  }
  if (seq !== conn.authSeq || conn.closed) return; // đã có lần đăng nhập mới hơn
  setUser(conn, user);
  conn.send({ t: "authed", user: user && { id: user.id, name: user.name } });
}

function startAuth(conn, token) {
  const p = authConn(conn, token).catch(() => {}).finally(() => { if (conn.authing === p) conn.authing = null; });
  conn.authing = p;
}

const wss = new WebSocketServer({
  server,
  path: "/ws",
  maxPayload: 16 * 1024,
  verifyClient: ({ origin }) => !ORIGINS.length || ORIGINS.includes(origin),
});

wss.on("connection", ws => {
  const conn = {
    ws, cid: null, room: null, role: null, user: null, authSeq: 0, authing: null, rtt: 80, count: 0, windowAt: Date.now(),
    sendRaw(text) { if (ws.readyState === 1) ws.send(text); },
    send(msg) { this.sendRaw(JSON.stringify(msg)); },
  };
  ws.on("message", data => {
    const now = Date.now();
    if (now - conn.windowAt > 1000) { conn.windowAt = now; conn.count = 0; }
    if (++conn.count > MSG_PER_SEC) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m.t !== "string") return;
    if (m.t === "ping") {
      if (typeof m.rtt === "number" && m.rtt >= 0 && m.rtt < 5000) conn.rtt = m.rtt;
      conn.send({ t: "pong", c: m.c, s: Date.now(), lag: Math.round(tickLag) });
      return;
    }
    if (m.t === "hello") {
      // cid: mã ngẫu nhiên của tab, dùng để vào lại đúng ghế sau khi rớt mạng
      if (typeof m.cid !== "string" || m.cid.length < 8 || m.cid.length > 64) return;
      conn.cid = m.cid;
      const seat = roomOfCid(m.cid);
      conn.send({ t: "hi", now: Date.now(), room: seat?.room.id ?? null, role: seat?.role ?? null });
      if (seat) seat.room.seat(seat.role, conn);
      if (m.token) startAuth(conn, m.token);
      return;
    }
    if (!conn.cid) return;
    if (m.t === "auth") { startAuth(conn, typeof m.token === "string" ? m.token : null); return; }
    const run = () => { if (conn.closed) return; try { handle(conn, m); } catch (e) { logError(`ws ${m.t.slice(0, 20)}`, e); } };
    // đang đọc vé (vd. vừa tạo phi công) → chờ xong mới xử lý, giữ đúng thứ tự tin
    if (conn.authing) conn.authing.then(run); else run();
  });
  ws.on("close", () => closed(conn));
  ws.on("error", () => {});
});

// Kết nối chết mà không báo (mất wifi) → đóng sau 2 nhịp không trả lời
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isDead) { ws.terminate(); continue; }
    ws.isDead = true;
    ws.ping();
  }
}, HEARTBEAT_MS);
wss.on("connection", ws => ws.on("pong", () => { ws.isDead = false; }));

// một nhịp lỗi không được làm sập máy chủ (và mọi trận đang đánh)
// tickLag: nhịp máy chủ trễ bao nhiêu ms so với 30 lần/giây (máy gói miễn phí bị nghẽn CPU thì tăng),
// gửi kèm pong để trình duyệt báo "máy chủ quá tải" thay vì đổ cho mạng người chơi
let lastTick = Date.now(), tickLag = 0;
setInterval(() => {
  const t = Date.now();
  tickLag = Math.max(t - lastTick - TICK_MS, tickLag * 0.98, 0);
  lastTick = t;
  try { tickAll(); } catch (e) { logError("tick", e); }
}, TICK_MS);
process.on("unhandledRejection", e => logError("promise", e));
// lỗi không ai bắt: trạng thái có thể đã hỏng → ghi lại rồi thoát, Render tự chạy lại
process.on("uncaughtException", e => { Promise.race([logError("crash", e), new Promise(r => setTimeout(r, 3000))]).finally(() => process.exit(1)); });
connectDb();

server.listen(PORT, () => console.log(`Sky War server: http://localhost:${PORT} (ws /ws)`));
