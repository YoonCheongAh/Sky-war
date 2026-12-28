/* ─────────────────────────────────────────────
   Sky War: cơ sở dữ liệu MongoDB (Atlas gói miễn phí).

   users   — { username?, passHash?, googleSub?, email?, googlePicture?, pilot?, pilotKey?, name, avatar, gold, level, exp, stats, createdAt, lastLoginAt }
             pilot: tên phi công hiện trong game, đặt một lần, không trùng (pilotKey = chữ thường để so)
             username: chữ thường, duy nhất (tài khoản đăng nhập bằng mật khẩu)
             recHash: mã khôi phục đã băm (quên mật khẩu, xem auth.js)
             googleSub: mã tài khoản Google, duy nhất (đăng nhập bằng Gmail)
             Một tài khoản có thể có cả hai: đăng nhập cách nào cũng vào cùng một chỗ.
   guilds  — bang hội (xem guild.js)
   errors  — nhật ký lỗi, tự xoá sau 30 ngày (xem errors.js)
   matches — mỗi trận đã xong { mid, room, at, mode, rounds, winner, players: [{ uid?, name, side, won, kills, deaths, assists }] }

   Không có MONGODB_URI (lúc phát triển) hoặc mất kết nối: máy chủ vẫn chạy nhưng không đăng nhập được,
   nên không vào phòng, không mua trợ thủ, không nhận thưởng ải (trang web vẫn mở phòng tập).
───────────────────────────────────────────── */
import { MongoClient } from "mongodb";

let client = null;
let db = null;
let connecting = null;
const RETRY_MS = 30_000;

export const dbReady = () => !!db;
export const users = () => db?.collection("users") ?? null;
export const matches = () => db?.collection("matches") ?? null;
export const dms = () => db?.collection("dms") ?? null;
export const errors = () => db?.collection("errors") ?? null;
export const guilds = () => db?.collection("guilds") ?? null;

async function ensureIndexes() {
  const u = db.collection("users");
  await u.createIndex({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: "string" } } });
  await u.createIndex({ pilotKey: 1 }, { unique: true, partialFilterExpression: { pilotKey: { $type: "string" } } });
  await u.createIndex({ googleSub: 1 }, { unique: true, partialFilterExpression: { googleSub: { $type: "string" } } });
  const m = db.collection("matches");
  await m.createIndex({ at: -1 });
  await m.createIndex({ "players.uid": 1, at: -1 });
  // bảng xếp hạng + tin nhắn riêng
  await u.createIndex({ "rank.r1.rt": -1 });
  await u.createIndex({ "rank.r2.rt": -1 });
  await u.createIndex({ level: -1, exp: -1 });
  await db.collection("dms").createIndex({ pair: 1, at: -1 });
  await db.collection("dms").createIndex({ to: 1 }, { partialFilterExpression: { un: true } }); // tin chưa đọc lúc offline
  const g = db.collection("guilds");
  await g.createIndex({ key: 1 }, { unique: true });
  await g.createIndex({ "pts.wk": 1, "pts.n": -1 });
  await g.createIndex({ apps: 1 });
  await db.collection("errors").createIndex({ last: 1 }, { expireAfterSeconds: 30 * 86400 });
}

/** Kết nối (thử lại sau 30 giây nếu lỗi). Không chặn máy chủ game khởi động */
export function connectDb(uri = process.env.MONGODB_URI) {
  if (!uri) {
    console.warn("[db] Không có MONGODB_URI: chạy không có tài khoản, không lưu trận.");
    return Promise.resolve(null);
  }
  if (connecting) return connecting;
  connecting = (async () => {
    try {
      client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, appName: "sky-war" });
      await client.connect();
      db = client.db(process.env.MONGODB_DB || "skywar");
      await ensureIndexes();
      console.log(`[db] Đã kết nối MongoDB (${db.databaseName}).`);
      return db;
    } catch (e) {
      console.error("[db] Không kết nối được MongoDB, thử lại sau 30 giây:", e.message);
      db = null;
      try { await client?.close(); } catch { /* bỏ qua */ }
      client = null;
      connecting = null;
      setTimeout(() => connectDb(uri), RETRY_MS);
      return null;
    }
  })();
  return connecting;
}

/** Dùng cho /health và lần ping hằng ngày: chạm vào cơ sở dữ liệu để Atlas không tạm dừng */
export async function pingDb() {
  if (!db) return false;
  try {
    await db.command({ ping: 1 }, { timeoutMS: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function closeDb() {
  await client?.close();
  client = null;
  db = null;
  connecting = null;
}
