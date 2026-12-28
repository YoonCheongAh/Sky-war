/* ─────────────────────────────────────────────
   Sky War: bảng xếp hạng, hồ sơ phi công, bạn bè, tin nhắn riêng.

   Tài khoản (users) thêm:
     friends  [ObjectId]   bạn bè (hai chiều, tối đa FRIEND_MAX)
     freqIn   [ObjectId]   lời mời kết bạn nhận được
     freqOut  [ObjectId]   lời mời đã gửi, đang chờ
     frame    id khung chân dung đang đeo (skyWarProfile.js)
   Bộ sưu tập dms: { pair: "idNhỏ_idLớn", from, to, text, at } — chỉ nhắn được cho bạn bè, giữ 100 tin gần nhất mỗi cặp khi đọc.
     un: true = gửi lúc người nhận không online, chưa đọc (đếm trong GET /friends, mở cuộc trò chuyện thì xoá dấu).
   Khi danh sách bạn thay đổi, máy chủ gửi { t: "social" } tới các tab đang mở để tải lại.
───────────────────────────────────────────── */
import { ObjectId } from "mongodb";
import { users, dms } from "./db.js";
import { AuthError, getUser, pilotKey } from "./auth.js";
import { isOnline, sendTo, connsOf } from "./presence.js";
import { RANK_MODES, rankRec, rankAcc, tierOf } from "../../src/SkyWar/skyWarRank.js";
import { frameOf, frameOpen, wornFrame } from "../../src/SkyWar/skyWarProfile.js";
import { gearOf, cleanPlanes } from "../../src/SkyWar/skyWarHangar.js";
import { guildName } from "./guild.js";

export const FRIEND_MAX = 100;
const REQ_MAX = 50;
export const DM_MAX = 200;
const TOP_N = 50;

function col() {
  const c = users();
  if (!c) throw new AuthError(503, "Máy chủ tài khoản đang bận, thử lại sau.");
  return c;
}
const oid = v => {
  if (!ObjectId.isValid(String(v ?? ""))) throw new AuthError(400, "Không tìm thấy phi công này.");
  return new ObjectId(String(v));
};
const has = (list, id) => (list ?? []).some(x => String(x) === String(id));

const rankOf = u => Object.fromEntries(RANK_MODES.map(m => {
  const r = rankRec(u.rank?.[m]);
  return [m, { rt: r.rt, n: r.n, w: r.w, best: r.best, shots: r.shots, hits: r.hits, acc: rankAcc(r), tier: tierOf(r.rt, r.n).label, tid: tierOf(r.rt, r.n).id }];
}));
/** Thẻ ngắn (danh sách bạn, bảng xếp hạng) */
const card = u => ({
  id: String(u._id), name: u.pilot ?? u.name ?? "?", avatar: u.avatar || "", level: u.level ?? 1,
  frame: wornFrame(u).id, online: isOnline(u._id),
});

/** Hồ sơ công khai của một phi công (ai cũng xem được) */
export async function profile(id) {
  const u = await getUser(String(oid(id)));
  if (!u?.pilot) throw new AuthError(404, "Không tìm thấy phi công này.");
  const g = gearOf(u);
  return {
    ...card(u), stats: { matches: 0, wins: 0, kills: 0, deaths: 0, ...u.stats }, rank: rankOf(u),
    exped: { cleared: u.exped?.cleared ?? 0 }, planes: cleanPlanes(u.planes), helpers: g.h, createdAt: u.createdAt,
    guild: await guildName(u.guild).catch(() => null), admin: !!u.admin,
  };
}

/** Bảng xếp hạng: mode r1 | r2 (theo điểm, chỉ người đã đánh) hoặc lv (theo cấp + EXP). uid: thêm vị trí của mình */
export async function top(mode, uid) {
  const c = col();
  const ranked = RANK_MODES.includes(mode);
  // admin (đồ nạp sẵn, server/src/admin.js) không lên bảng
  const filter = { ...(ranked ? { [`rank.${mode}.n`]: { $gt: 0 } } : {}), pilot: { $type: "string" }, admin: { $ne: true } };
  const sort = ranked ? { [`rank.${mode}.rt`]: -1, [`rank.${mode}.w`]: -1, _id: 1 } : { level: -1, exp: -1, _id: 1 };
  const list = await c.find(filter, { projection: { pilot: 1, name: 1, avatar: 1, level: 1, exp: 1, rank: 1, frame: 1, exped: 1, stats: 1, admin: 1 } })
    .sort(sort).limit(TOP_N).toArray();
  const row = u => ({ ...card(u), ...(ranked ? { rank: rankOf(u)[mode] } : { exp: u.exp ?? 0 }) });
  const out = { mode, rows: list.map(row), me: null };
  if (uid) {
    const u = await getUser(uid);
    if (u?.pilot && (!ranked || rankRec(u.rank?.[mode]).n > 0)) {
      const r = rankRec(u.rank?.[mode]);
      const ahead = ranked
        ? await c.countDocuments({ ...filter, [`rank.${mode}.rt`]: { $gt: r.rt } })
        : await c.countDocuments({ ...filter, $or: [{ level: { $gt: u.level ?? 1 } }, { level: u.level ?? 1, exp: { $gt: u.exp ?? 0 } }] });
      out.me = { pos: ahead + 1, ...row(u) };
    }
  }
  return out;
}

/** Đổi khung chân dung: chỉ khung đã đủ điều kiện */
export async function setFrame(uid, { id }) {
  const u = await getUser(uid);
  if (!u) throw new AuthError(401, "Tài khoản không còn tồn tại.");
  const f = frameOf(id);
  if (f.id !== id) throw new AuthError(400, "Không có khung này.");
  if (!frameOpen(f, u)) throw new AuthError(400, `Chưa mở khung này: ${f.need}.`);
  return col().findOneAndUpdate({ _id: u._id }, { $set: { frame: id } }, { returnDocument: "after" });
}

/* ── Bạn bè ── */
const touch = (...ids) => { for (const id of ids) sendTo(id, { t: "social" }); };
/** Gắn lại danh sách bạn vào các tab đang mở (mời vào tổ / nhắn tin kiểm theo danh sách này) */
async function syncFriends(...ids) {
  for (const id of ids) {
    const u = await getUser(String(id));
    for (const conn of connsOf(id)) if (conn.user) conn.user.friends = (u?.friends ?? []).map(String);
  }
}
export async function friendIds(uid) {
  const u = await getUser(uid);
  return (u?.friends ?? []).map(String);
}

export async function friends(uid) {
  const u = await getUser(uid);
  if (!u) throw new AuthError(401, "Tài khoản không còn tồn tại.");
  const ids = [...(u.friends ?? []), ...(u.freqIn ?? []), ...(u.freqOut ?? [])];
  const docs = ids.length ? await col().find({ _id: { $in: ids } }, { projection: { pilot: 1, name: 1, avatar: 1, level: 1, rank: 1, frame: 1, exped: 1, stats: 1, admin: 1 } }).toArray() : [];
  const by = new Map(docs.map(d => [String(d._id), d]));
  const pick = list => (list ?? []).map(id => by.get(String(id))).filter(Boolean).map(card);
  const list = pick(u.friends).sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name, "vi"));
  const unread = {};
  const late = await dms()?.aggregate([{ $match: { to: u._id, un: true } }, { $group: { _id: "$from", n: { $sum: 1 } } }]).toArray() ?? [];
  for (const x of late) if (has(u.friends, x._id)) unread[String(x._id)] = x.n;
  return { friends: list, unread, incoming: pick(u.freqIn), outgoing: pick(u.freqOut) };
}

export async function addFriend(uid, { name }) {
  const c = col();
  const me = await getUser(uid);
  if (!me?.pilot) throw new AuthError(401, "Cần có phi công trước.");
  const key = pilotKey(name);
  if (!key) throw new AuthError(400, "Nhập tên phi công của bạn ấy.");
  const them = await c.findOne({ pilotKey: key });
  if (!them) throw new AuthError(404, "Không có phi công tên này.");
  if (String(them._id) === uid) throw new AuthError(400, "Đây là bạn mà!");
  if (has(me.friends, them._id)) throw new AuthError(400, "Hai bạn đã là bạn bè.");
  if ((me.friends ?? []).length >= FRIEND_MAX) throw new AuthError(400, `Tối đa ${FRIEND_MAX} bạn.`);
  if (has(me.freqIn, them._id)) return acceptFriend(uid, { id: String(them._id) }); // người ta đã mời mình → thành bạn luôn
  if (has(me.freqOut, them._id)) throw new AuthError(400, "Đã gửi lời mời, chờ bạn ấy đồng ý nhé.");
  if ((them.freqIn ?? []).length >= REQ_MAX) throw new AuthError(400, "Bạn ấy đang có quá nhiều lời mời chờ duyệt.");
  await c.updateOne({ _id: them._id }, { $addToSet: { freqIn: me._id } });
  await c.updateOne({ _id: me._id }, { $addToSet: { freqOut: them._id } });
  touch(uid, them._id);
  return { ok: true, sent: true };
}

export async function acceptFriend(uid, { id }) {
  const c = col(), other = oid(id), me = new ObjectId(uid);
  const them = await getUser(String(other));
  if ((them?.friends ?? []).length >= FRIEND_MAX) throw new AuthError(400, "Danh sách bạn của bạn ấy đã đầy.");
  const res = await c.findOneAndUpdate(
    { _id: me, freqIn: other, $expr: { $lt: [{ $size: { $ifNull: ["$friends", []] } }, FRIEND_MAX] } },
    { $pull: { freqIn: other, freqOut: other }, $addToSet: { friends: other } },
  );
  if (!res) throw new AuthError(400, "Lời mời không còn, hoặc danh sách bạn đã đầy.");
  await c.updateOne({ _id: other }, { $pull: { freqOut: me, freqIn: me }, $addToSet: { friends: me } });
  await syncFriends(uid, other);
  touch(uid, other);
  return { ok: true };
}

/** Từ chối lời mời / huỷ lời mời đã gửi / xoá bạn: gỡ mọi liên kết giữa hai người */
export async function dropFriend(uid, { id }) {
  const c = col(), other = oid(id), me = new ObjectId(uid);
  await c.updateOne({ _id: me }, { $pull: { friends: other, freqIn: other, freqOut: other } });
  await c.updateOne({ _id: other }, { $pull: { friends: me, freqIn: me, freqOut: me } });
  await syncFriends(uid, other);
  touch(uid, other);
  return { ok: true };
}

/* ── Tin nhắn riêng ── */
const pairOf = (a, b) => [String(a), String(b)].sort().join("_");
export function cleanText(v) {
  // bỏ ký tự điều khiển, gộp khoảng trắng, cắt độ dài
  // eslint-disable-next-line no-control-regex
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, DM_MAX);
}

export async function history(uid, withId) {
  const me = await getUser(uid);
  if (!has(me?.friends, withId)) throw new AuthError(403, "Chỉ nhắn được với bạn bè.");
  const c = dms();
  if (!c) throw new AuthError(503, "Máy chủ đang bận.");
  const list = await c.find({ pair: pairOf(uid, withId) }, { projection: { _id: 0, pair: 0 } }).sort({ at: -1 }).limit(100).toArray();
  await c.updateMany({ to: me._id, un: true, pair: pairOf(uid, withId) }, { $unset: { un: "" } });
  return list.reverse().map(m => ({ from: String(m.from), text: m.text, at: m.at.getTime() }));
}

/** Gửi tin nhắn riêng (gọi từ WebSocket, đã kiểm là bạn bè theo conn.user.friends) */
export async function saveDm(from, to, text, got = true) {
  const c = dms();
  if (!c) return false;
  await c.insertOne({ pair: pairOf(from, to), from: new ObjectId(from), to: new ObjectId(to), text, at: new Date(), ...(got ? {} : { un: true }) });
  return true;
}
