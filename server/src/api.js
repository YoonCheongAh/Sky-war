/* ─────────────────────────────────────────────
   Sky War: API HTTP cho tài khoản (JSON).

     GET   /health          máy chủ + cơ sở dữ liệu còn sống (cron ping hằng ngày gọi vào đây)
     GET   /config          trang web hỏi: có bật tài khoản / Google không, client id Google là gì
     POST  /auth/register   { username, password }             → { token, user }
     POST  /auth/login      { username, password }             → { token, user }
     POST  /auth/google     { credential } (+ vé nếu muốn gắn Gmail vào tài khoản đang đăng nhập)
     POST  /auth/recover         { username, code, password }  quên mật khẩu → { token, user, recovery }
     POST  /auth/recovery-code   { current | credential }      lấy mã khôi phục mới (cần vé)
     POST  /client-error         { msg, stack, where, ver, ua } trình duyệt báo lỗi;  GET /errors (chỉ admin)
     POST  /me/tutorial                                        xong bài học bay, thưởng một lần
     POST  /auth/password   { username?, password, current? }  đặt / đổi mật khẩu (cần vé)
     GET   /me              thông tin tài khoản (cần vé)
     POST  /me/pilot        { name, avatar }                   tạo phi công: tên riêng, đặt một lần (cần vé)
     GET   /pilot/check?name=…                                 tên phi công còn trống không
     PATCH /me              { avatar }                         đổi ảnh đại diện: "px:0".."px:11" hoặc "google" (cần vé)
     GET   /me/matches      20 trận gần nhất (cần vé)
     POST  /shop/helper     { id }                             thuê hoặc nâng cấp một trợ thủ (cần vé)
     POST  /hangar/plane    { kind }                           nâng cấp một kiểu máy bay (cần vé)
     POST  /hangar/spin     { type, id, from, to, put, boost, odds, at }      Vòng nâng cấp → { user, spin: { roll, odds, win, back } }
     POST  /hangar/alloc    { kind, alloc: [5 số] }            cộng / đặt lại điểm chỉ số của một kiểu (cần vé)
     POST  /me/equip        { ids }                            chọn trợ thủ mang theo (cần vé)
     POST  /cos/buy         { id }                             mua trang phục / vệt bay (cần vé)
     POST  /cos/wear        { cos: { s, t } }                  mặc trang phục đã mua (cần vé)
     POST  /shop/item       { id, name? }                      mua vật phẩm: thẻ EXP, sắt, mảnh trợ thủ, thẻ đổi tên (cần vé)
     POST  /exped/start     { stage, ship }                    vào ải viễn chinh, nhận vé + bảng rơi (cần vé)
     POST  /exped/finish    { run, stage }                     báo qua ải, nhận vàng + EXP + mảnh (cần vé)
     GET   /top?mode=r1|r2|lv                                  bảng xếp hạng top 50 (+ vị trí của mình nếu có vé)
     GET   /pilots/:id                                         hồ sơ công khai của một phi công
     POST  /me/frame        { id }                             đeo khung chân dung đã mở (cần vé)
     GET   /friends                                            bạn bè + lời mời nhận / đã gửi (cần vé)
     POST  /friends/add     { name } · /friends/accept { id } · /friends/drop { id }   (cần vé)
     GET   /dm?with=id                                         100 tin nhắn gần nhất với một người bạn (cần vé)
     POST  /quest/claim { i } · /quest/swap { i } · /quest/chest   nhận thưởng / đổi nhiệm vụ ngày / mở rương (cần vé)
     GET   /guild                                              bang của mình (thành viên, đơn, chat) hoặc các đơn đã gửi (cần vé)
     GET   /guilds?q=…                                         tìm bang / bang mạnh tuần này
     POST  /guild/create { name, note, open } · /guild/apply { id } · /guild/unapply { id } · /guild/review { id, ok }
           /guild/leave · /guild/kick { id } · /guild/role { id, role } · /guild/edit { note?, open? }   (cần vé)
     GET   /top?mode=guild                                     bảng xếp hạng bang theo điểm tuần

   Vé gửi bằng header  Authorization: Bearer <token>
───────────────────────────────────────────── */
import { dbReady, pingDb, matches, users } from "./db.js";
import { syncAdmin, isAdmin } from "./admin.js";
import { AuthError, register, login, loginGoogle, setPassword, recover, renewRecovery, setPilot, checkPilot, setAvatar, getUser, readToken, signToken, publicUser } from "./auth.js";
import { ObjectId } from "mongodb";
import { top, profile, setFrame, friends, addFriend, acceptFriend, dropFriend, history } from "./social.js";
import { cleanError, saveError, recentErrors, logError } from "./errors.js";
import { finishTutorial, buyItem, levelHelper, setEquip, levelPlane, setAlloc, spinWheel, startRun, finishRun, buyCos, setCos, claimQuest, openQuestChest, swapDaily } from "./progress.js";
import { guildView, listGuilds, topGuilds, createGuild, applyGuild, unapplyGuild, reviewApp, leaveGuild, kickMember, setGuildRole, editGuild } from "./guild.js";

const BODY_MAX = 8 * 1024;
const AUTH_PER_MIN = 20; // mỗi IP được thử đăng nhập / đăng ký chừng này lần mỗi phút
const GAME_PER_MIN = 90;

const ERR_PER_MIN = 10; // mỗi IP báo lỗi tối đa chừng này lần mỗi phút

export function makeApi({ origins = [], stats = () => ({}) } = {}) {
  const hits = new Map(); // ip → { n, at }
  setInterval(() => { const now = Date.now(); for (const [ip, h] of hits) if (now - h.at > 60_000) hits.delete(ip); }, 60_000).unref();

  const limited = ip => {
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || now - h.at > 60_000) { hits.set(ip, { n: 1, at: now }); return false; }
    return ++h.n > AUTH_PER_MIN;
  };

  const errHits = new Map(); // ip → { n, at }
  setInterval(() => { const now = Date.now(); for (const [k, h] of errHits) if (now - h.at > 60_000) errHits.delete(k); }, 60_000).unref();
  const noisy = ip => {
    const now = Date.now();
    const h = errHits.get(ip);
    if (!h || now - h.at > 60_000) { errHits.set(ip, { n: 1, at: now }); return false; }
    return ++h.n > ERR_PER_MIN;
  };

  // cửa hàng / ải: mỗi tài khoản tối đa GAME_PER_MIN yêu cầu mỗi phút
  const calls = new Map(); // uid → { n, at }
  setInterval(() => { const now = Date.now(); for (const [k, h] of calls) if (now - h.at > 60_000) calls.delete(k); }, 60_000).unref();
  const busy = uid => {
    const now = Date.now();
    const h = calls.get(uid);
    if (!h || now - h.at > 60_000) { calls.set(uid, { n: 1, at: now }); return false; }
    return ++h.n > GAME_PER_MIN;
  };

  const cors = (req, res) => {
    const origin = req.headers.origin;
    const allow = !origins.length ? "*" : origins.includes(origin) ? origin : null;
    if (allow) {
      res.setHeader("access-control-allow-origin", allow);
      res.setHeader("access-control-allow-headers", "content-type, authorization");
      res.setHeader("access-control-allow-methods", "GET, POST, PATCH, OPTIONS");
      res.setHeader("access-control-max-age", "600");
      if (allow !== "*") res.setHeader("vary", "origin");
    }
  };

  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  };

  const readBody = req => new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", c => {
      size += c.length;
      if (size > BODY_MAX) { reject(new AuthError(413, "Dữ liệu quá lớn.")); req.removeAllListeners("data"); req.resume(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        resolve(v && typeof v === "object" && !Array.isArray(v) ? v : {});
      } catch { reject(new AuthError(400, "Dữ liệu không hợp lệ.")); }
    });
    req.on("error", reject);
  });

  const bearer = req => {
    const h = req.headers.authorization ?? "";
    return h.startsWith("Bearer ") ? h.slice(7).trim() : null;
  };
  const needUid = async req => {
    const uid = await readToken(bearer(req));
    if (!uid) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
    return uid;
  };
  // admin (ADMIN_USERS) được nạp lại đồ mỗi lần đăng nhập / tải tài khoản
  const session = async user => { user = await syncAdmin(users(), user); return { token: await signToken(user), user: publicUser(user) }; };

  /** Như session nhưng kèm mã khôi phục vừa tạo (chỉ trả về đúng một lần) */
  const withCode = async ({ doc, recovery }) => ({ ...(await session(doc)), recovery });

  // Đầu x-forwarded-for do người gọi tự ghi được (đổi mỗi lần là né giới hạn). Render đứng sau Cloudflare:
  // cf-connecting-ip do Cloudflare ghi đè nên tin được; không có thì lấy mục cuối (do máy chủ đứng ngay trước mình thêm)
  const ipOf = req => String(req.headers["cf-connecting-ip"] ?? "").trim()
    || String(req.headers["x-forwarded-for"] ?? "").split(",").pop().trim() || req.socket.remoteAddress || "?";

  /** Trả true nếu đã xử lý yêu cầu */
  return async function api(req, res) {
    const url = new URL(req.url, "http://x");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const method = req.method;
    cors(req, res);
    if (method === "OPTIONS") { res.writeHead(204); res.end(); return true; }

    try {
      if (method === "GET" && (path === "/health" || path === "/")) {
        const db = dbReady() ? await pingDb() : null;
        send(res, 200, { ok: true, db, ...stats() });
        return true;
      }
      if (method === "GET" && path === "/config") {
        send(res, 200, { accounts: dbReady(), google: dbReady() ? process.env.GOOGLE_CLIENT_ID || null : null });
        return true;
      }

      if (path.startsWith("/auth/") && method === "POST") {
        if (limited(ipOf(req))) throw new AuthError(429, "Thử nhiều quá, đợi một phút rồi thử lại nhé.");
        const body = await readBody(req);
        if (path === "/auth/register") return send(res, 200, await withCode(await register(body))), true;
        if (path === "/auth/login") return send(res, 200, await session(await login(body))), true;
        if (path === "/auth/recover") return send(res, 200, await withCode(await recover(body))), true;
        if (path === "/auth/recovery-code") return send(res, 200, await withCode(await renewRecovery(await needUid(req), body))), true;
        if (path === "/auth/google") {
          const link = bearer(req) ? await needUid(req) : null;
          return send(res, 200, await session(await loginGoogle(body, link))), true;
        }
        if (path === "/auth/password") return send(res, 200, await session(await setPassword(await needUid(req), body))), true;
      }

      // nhật ký lỗi: trình duyệt gửi lên không cần đăng nhập, chỉ admin đọc được
      if (path === "/client-error" && method === "POST") {
        if (noisy(ipOf(req))) return send(res, 200, { ok: false }), true;
        return send(res, 200, { ok: await saveError(cleanError(await readBody(req))) }), true;
      }
      if (path === "/errors" && method === "GET") {
        if (!isAdmin(await getUser(await needUid(req)))) throw new AuthError(403, "Chỉ admin xem được.");
        return send(res, 200, { errors: await recentErrors() }), true;
      }
      if (path === "/me" && method === "GET") {
        const user = await getUser(await needUid(req));
        if (!user) throw new AuthError(dbReady() ? 401 : 503, dbReady() ? "Tài khoản không còn tồn tại." : "Máy chủ tài khoản đang bận.");
        return send(res, 200, { user: publicUser(await syncAdmin(users(), user)) }), true;
      }
      if (path === "/me" && method === "PATCH") {
        const uid = await needUid(req);
        return send(res, 200, { user: publicUser(await setAvatar(uid, await readBody(req))) }), true;
      }
      if (path === "/me/pilot" && method === "POST") {
        const uid = await needUid(req);
        if (limited(ipOf(req))) throw new AuthError(429, "Thử nhiều quá, đợi một phút rồi thử lại nhé.");
        return send(res, 200, { user: publicUser(await setPilot(uid, await readBody(req))) }), true;
      }
      if (path === "/me/tutorial" && method === "POST") {
        const uid = await needUid(req);
        if (busy(uid)) throw new AuthError(429, "Bấm chậm lại một chút nhé.");
        const done = await finishTutorial(uid);
        return send(res, 200, { user: publicUser(done.user), gold: done.gold }), true;
      }
      if (path === "/pilot/check" && method === "GET") {
        return send(res, 200, await checkPilot(url.searchParams.get("name") ?? "")), true;
      }
      if (method === "POST" && (path === "/shop/helper" || path === "/hangar/plane" || path === "/hangar/alloc" || path === "/hangar/spin" || path === "/me/equip" || path === "/cos/buy" || path === "/cos/wear" || path === "/shop/item" || path === "/exped/start" || path === "/exped/finish")) {
        const uid = await needUid(req);
        if (busy(uid)) throw new AuthError(429, "Bấm chậm lại một chút nhé.");
        const body = await readBody(req);
        if (path === "/shop/helper") return send(res, 200, { user: publicUser(await levelHelper(uid, body)) }), true;
        if (path === "/hangar/plane") return send(res, 200, { user: publicUser(await levelPlane(uid, body)) }), true;
        if (path === "/hangar/spin") { const d = await spinWheel(uid, body); return send(res, 200, { user: publicUser(d.user), spin: d.spin }), true; }
        if (path === "/hangar/alloc") return send(res, 200, { user: publicUser(await setAlloc(uid, body)) }), true;
        if (path === "/me/equip") return send(res, 200, { user: publicUser(await setEquip(uid, body)) }), true;
        if (path === "/cos/buy") return send(res, 200, { user: publicUser(await buyCos(uid, body)) }), true;
        if (path === "/cos/wear") return send(res, 200, { user: publicUser(await setCos(uid, body)) }), true;
        if (path === "/shop/item") return send(res, 200, { user: publicUser(await buyItem(uid, body)) }), true;
        if (path === "/exped/start") return send(res, 200, await startRun(uid, body)), true;
        const done = await finishRun(uid, body);
        return send(res, 200, { user: publicUser(done.user), reward: done.reward }), true;
      }
      if (method === "POST" && path.startsWith("/quest/")) {
        const uid = await needUid(req);
        if (busy(uid)) throw new AuthError(429, "Bấm chậm lại một chút nhé.");
        const body = await readBody(req);
        if (path === "/quest/swap") return send(res, 200, { user: publicUser(await swapDaily(uid, body)) }), true;
        const done = path === "/quest/claim" ? await claimQuest(uid, body) : path === "/quest/chest" ? await openQuestChest(uid) : null;
        if (done) return send(res, 200, { user: publicUser(done.user), reward: done.reward }), true;
      }
      if (path === "/guild" && method === "GET") return send(res, 200, await guildView(await needUid(req))), true;
      if (path === "/guilds" && method === "GET") return send(res, 200, await listGuilds(url.searchParams.get("q") ?? "")), true;
      if (method === "POST" && path.startsWith("/guild/")) {
        const uid = await needUid(req);
        if (busy(uid)) throw new AuthError(429, "Bấm chậm lại một chút nhé.");
        const body = await readBody(req);
        const ops = { create: createGuild, apply: applyGuild, unapply: unapplyGuild, review: reviewApp, leave: leaveGuild, kick: kickMember, role: setGuildRole, edit: editGuild };
        const op = ops[path.slice(7)];
        if (op) {
          const out = await op(uid, body);
          const user = await getUser(uid);
          return send(res, 200, { ...(out && !out._id ? out : {}), user: user && publicUser(user), ...(await guildView(uid)) }), true;
        }
      }
      if (path === "/top" && method === "GET") {
        let uid = null;
        try { uid = bearer(req) ? await needUid(req) : null; } catch { /* vé hỏng: vẫn xem được bảng */ }
        if (url.searchParams.get("mode") === "guild") return send(res, 200, await topGuilds(uid)), true;
        const mode = ["r1", "r2", "lv"].includes(url.searchParams.get("mode")) ? url.searchParams.get("mode") : "r1";
        return send(res, 200, await top(mode, uid)), true;
      }
      if (path.startsWith("/pilots/") && method === "GET") {
        let id = "";
        try { id = decodeURIComponent(path.slice(8)); } catch { /* đường dẫn hỏng: báo không tìm thấy, không phải lỗi máy chủ */ }
        return send(res, 200, { pilot: await profile(id) }), true;
      }
      if (path === "/friends" && method === "GET") return send(res, 200, await friends(await needUid(req))), true;
      if (path === "/dm" && method === "GET") {
        return send(res, 200, { msgs: await history(await needUid(req), url.searchParams.get("with") ?? "") }), true;
      }
      if (method === "POST" && (path === "/me/frame" || path.startsWith("/friends/"))) {
        const uid = await needUid(req);
        if (busy(uid)) throw new AuthError(429, "Bấm chậm lại một chút nhé.");
        const body = await readBody(req);
        if (path === "/me/frame") return send(res, 200, { user: publicUser(await setFrame(uid, body)) }), true;
        if (path === "/friends/add") return send(res, 200, await addFriend(uid, body)), true;
        if (path === "/friends/accept") return send(res, 200, await acceptFriend(uid, body)), true;
        if (path === "/friends/drop") return send(res, 200, await dropFriend(uid, body)), true;
      }
      if (path === "/me/matches" && method === "GET") {
        const uid = await needUid(req);
        const col = matches();
        if (!col) throw new AuthError(503, "Máy chủ tài khoản đang bận.");
        const list = await col.find({ "players.uid": new ObjectId(uid) }, { projection: { _id: 0 } }).sort({ at: -1 }).limit(20).toArray();
        const rows = list.map(m => ({ ...m, players: m.players.map(({ uid: u, ...p }) => ({ ...p, me: !!u && String(u) === uid })) }));
        return send(res, 200, { matches: rows }), true;
      }
    } catch (e) {
      if (e instanceof AuthError) return send(res, e.status, { error: e.message }), true;
      logError(`api ${method} ${path.split("/").slice(0, 3).join("/")}`, e);
      return send(res, 500, { error: "Máy chủ gặp lỗi, thử lại sau." }), true;
    }
    return false;
  };
}
