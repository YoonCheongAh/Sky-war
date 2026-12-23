/* ─────────────────────────────────────────────
   Sky War: bang hội trên máy chủ (luật ở src/SkyWar/skyWarGuild.js).

   Bộ sưu tập guilds: { name, key (chữ thường, duy nhất), note, open, lead, vice: [ObjectId], members: [ObjectId],
                        apps: [ObjectId] (đơn xin vào), pts: { wk, n } (điểm tuần này), total, chat: [tin], createdAt }
   Tài khoản (users) thêm:
     guild  ObjectId bang đang ở
     gpts   { wk, n, g } điểm đã góp cho bang g trong tuần wk
   Khi bang thay đổi (vào, rời, duyệt, đổi chức) máy chủ gửi { t: "guild" } tới các tab đang mở để tải lại.
   Tin chat bang gửi qua WebSocket (rooms.js → guildSay), lưu GCHAT_KEEP tin gần nhất trong bang.
───────────────────────────────────────────── */
import { ObjectId } from "mongodb";
import { users, guilds } from "./db.js";
import { AuthError, getUser } from "./auth.js";
import { isOnline, sendTo } from "./presence.js";
import { wornFrame } from "../../src/SkyWar/skyWarProfile.js";
import {
  GUILD_LV, GUILD_COST, GUILD_MAX, VICE_MAX, APPS_MAX, GCHAT_KEEP, cleanGuildName, guildKey, cleanNote, vnWeek, weekPts,
  roleIn, canReview, canKick, canManage, nextLead,
} from "../../src/SkyWar/skyWarGuild.js";

const vn = v => v.toLocaleString("vi-VN");
function ucol() {
  const c = users();
  if (!c) throw new AuthError(503, "Máy chủ tài khoản đang bận, thử lại sau.");
  return c;
}
function gcol() {
  const c = guilds();
  if (!c) throw new AuthError(503, "Máy chủ tài khoản đang bận, thử lại sau.");
  return c;
}
const oid = v => {
  if (!ObjectId.isValid(String(v ?? ""))) throw new AuthError(400, "Không tìm thấy.");
  return new ObjectId(String(v));
};
const has = (list, id) => (list ?? []).some(x => String(x) === String(id));
const mustUser = uid => getUser(String(uid)).then(u => {
  if (!u?.pilot) throw new AuthError(401, "Cần có phi công trước.");
  return u;
});
/** Bang của tài khoản (kèm kiểm tra còn tồn tại và còn là thành viên) */
async function myGuildDoc(u) {
  if (!u.guild) return null;
  const g = await gcol().findOne({ _id: u.guild });
  if (!g || !has(g.members, u._id)) {
    await ucol().updateOne({ _id: u._id, guild: u.guild }, { $unset: { guild: "" } }); // bang đã giải tán / bị đuổi lúc lỗi
    return null;
  }
  return g;
}
const touch = ids => { for (const id of ids ?? []) sendTo(String(id), { t: "guild" }); };

/** Điểm tuần của bang (đổi tuần thì từ 0) – biểu thức tổng hợp */
const wkExpr = wk => ({ $cond: [{ $eq: ["$pts.wk", wk] }, { $ifNull: ["$pts.n", 0] }, 0] });

const card = (u, role, now) => ({
  id: String(u._id), name: u.pilot ?? u.name ?? "?", avatar: u.avatar || "", level: u.level ?? 1, frame: wornFrame(u).id,
  online: isOnline(u._id), role, wk: u.gpts?.wk === vnWeek(now) ? u.gpts?.n ?? 0 : 0,
});
const brief = (g, now) => ({
  id: String(g._id), name: g.name, note: g.note ?? "", open: !!g.open, count: (g.members ?? []).length, wk: weekPts(g.pts, now), total: g.total ?? 0,
});

/** Thứ hạng tuần này của bang g (1 = đứng đầu) */
async function posOf(g, now) {
  const wk = vnWeek(now), mine = weekPts(g.pts, now);
  if (!mine) return null;
  return 1 + await gcol().countDocuments({ "pts.wk": wk, "pts.n": { $gt: mine } });
}

/** Màn bang hội: chưa có bang → đơn đã gửi; có bang → thông tin, thành viên, đơn chờ duyệt (chủ/phó), chat */
export async function guildView(uid, now = Date.now()) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  if (!g) {
    const applied = await gcol().find({ apps: u._id }, { projection: { _id: 1 } }).toArray();
    return { guild: null, applied: applied.map(x => String(x._id)) };
  }
  const me = roleIn(g, u._id);
  const ids = [...(g.members ?? []), ...(canReview(me) ? g.apps ?? [] : [])];
  const docs = await ucol().find({ _id: { $in: ids } }, { projection: { pilot: 1, name: 1, avatar: 1, level: 1, frame: 1, gpts: 1, rank: 1, exped: 1, stats: 1, admin: 1 } }).toArray();
  const by = new Map(docs.map(d => [String(d._id), d]));
  const order = { lead: 0, vice: 1, mem: 2 };
  const members = (g.members ?? []).map(id => by.get(String(id))).filter(Boolean).map(d => card(d, roleIn(g, d._id), now))
    .sort((a, b) => order[a.role] - order[b.role] || b.wk - a.wk || b.online - a.online || a.name.localeCompare(b.name, "vi"));
  const apps = canReview(me) ? (g.apps ?? []).map(id => by.get(String(id))).filter(Boolean).map(d => card(d, null, now)) : [];
  return {
    guild: { ...brief(g, now), me, pos: await posOf(g, now), members, apps, chat: (g.chat ?? []).slice(-GCHAT_KEEP), createdAt: g.createdAt },
  };
}

/** Tìm bang (theo tên) hoặc danh sách bang mạnh tuần này */
export async function listGuilds(q, now = Date.now()) {
  const wk = vnWeek(now);
  const key = guildKey(q).slice(0, 16);
  const match = key ? { key: { $regex: key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") } } : {};
  const list = await gcol().aggregate([
    { $match: match },
    { $addFields: { wkPts: wkExpr(wk), size: { $size: { $ifNull: ["$members", []] } } } },
    { $sort: { wkPts: -1, total: -1, size: -1, _id: 1 } },
    { $limit: 30 },
    { $project: { name: 1, note: 1, open: 1, members: 1, pts: 1, total: 1 } },
  ]).toArray();
  return { rows: list.map(g => brief(g, now)) };
}

/** Bảng xếp hạng bang tuần này (top 50) + vị trí bang của mình */
export async function topGuilds(uid, now = Date.now()) {
  const wk = vnWeek(now);
  const list = await gcol().find({ "pts.wk": wk, "pts.n": { $gt: 0 } }, { projection: { name: 1, note: 1, open: 1, members: 1, pts: 1, total: 1 } })
    .sort({ "pts.n": -1, total: -1, _id: 1 }).limit(50).toArray();
  const out = { mode: "guild", rows: list.map(g => brief(g, now)), me: null };
  if (uid) {
    const u = await getUser(uid);
    const g = u?.guild ? await gcol().findOne({ _id: u.guild }) : null;
    const pos = g ? await posOf(g, now) : null;
    if (g && pos) out.me = { pos, ...brief(g, now) };
  }
  return out;
}

/** Tên bang để hiện ở hồ sơ */
export async function guildName(gid) {
  if (!gid) return null;
  const g = await guilds()?.findOne({ _id: gid }, { projection: { name: 1 } });
  return g?.name ?? null;
}

/* ── Vào / rời ── */

/** Cho uid vào bang gid: bang còn chỗ, người đó chưa ở bang nào. Gỡ mọi đơn khác của người đó */
async function join(gid, u) {
  const g = await gcol().findOneAndUpdate(
    { _id: gid, [`members.${GUILD_MAX - 1}`]: { $exists: false }, members: { $ne: u._id } },
    { $addToSet: { members: u._id }, $pull: { apps: u._id } },
    { returnDocument: "after" },
  );
  if (!g) throw new AuthError(400, `Bang đã đủ ${GUILD_MAX} người.`);
  const r = await ucol().updateOne({ _id: u._id, guild: { $exists: false } }, { $set: { guild: gid } });
  if (!r.matchedCount) {
    await gcol().updateOne({ _id: gid }, { $pull: { members: u._id } });
    throw new AuthError(400, "Phi công này đã vào một bang khác.");
  }
  await gcol().updateMany({ apps: u._id }, { $pull: { apps: u._id } });
  touch([...g.members, u._id]);
  return g;
}

export async function createGuild(uid, { name, note, open } = {}) {
  const nm = cleanGuildName(name);
  if (!nm) throw new AuthError(400, "Tên bang 3–16 ký tự, chỉ gồm chữ, số và khoảng trắng.");
  const u = await mustUser(uid);
  if (await myGuildDoc(u)) throw new AuthError(400, "Bạn đang ở trong một bang: rời bang trước đã.");
  if ((u.level ?? 1) < GUILD_LV) throw new AuthError(400, `Cần đạt cấp ${GUILD_LV} để lập bang.`);
  if ((u.gold ?? 0) < GUILD_COST) throw new AuthError(400, `Chưa đủ vàng: lập bang cần ${vn(GUILD_COST)} vàng.`);
  const now = new Date();
  let gid;
  try {
    gid = (await gcol().insertOne({
      name: nm, key: guildKey(nm), note: cleanNote(note), open: open !== false, lead: u._id, vice: [], members: [u._id], apps: [],
      pts: { wk: vnWeek(), n: 0 }, total: 0, chat: [], createdAt: now,
    })).insertedId;
  } catch (e) {
    if (e?.code === 11000) throw new AuthError(400, "Tên bang này đã có, chọn tên khác nhé.");
    throw e;
  }
  const res = await ucol().findOneAndUpdate(
    { _id: u._id, guild: { $exists: false }, gold: { $gte: GUILD_COST }, level: { $gte: GUILD_LV } },
    { $inc: { gold: -GUILD_COST }, $set: { guild: gid } },
    { returnDocument: "after" },
  );
  if (!res) {
    await gcol().deleteOne({ _id: gid });
    throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  }
  await gcol().updateMany({ apps: u._id }, { $pull: { apps: u._id } });
  return res;
}

/** Xin vào bang: bang mở thì vào luôn, không thì chờ chủ / phó bang duyệt */
export async function applyGuild(uid, { id } = {}) {
  const u = await mustUser(uid);
  if (await myGuildDoc(u)) throw new AuthError(400, "Bạn đang ở trong một bang rồi.");
  const g = await gcol().findOne({ _id: oid(id) });
  if (!g) throw new AuthError(404, "Bang này không còn.");
  if ((g.members ?? []).length >= GUILD_MAX) throw new AuthError(400, `Bang đã đủ ${GUILD_MAX} người.`);
  const me = await getUser(uid);
  if (g.open) { await join(g._id, me); return { joined: true }; }
  if (has(g.apps, u._id)) throw new AuthError(400, "Đã gửi đơn, chờ bang duyệt nhé.");
  const r = await gcol().updateOne({ _id: g._id, [`apps.${APPS_MAX - 1}`]: { $exists: false } }, { $addToSet: { apps: u._id } });
  if (!r.matchedCount) throw new AuthError(400, "Bang đang có quá nhiều đơn chờ duyệt.");
  touch([g.lead, ...(g.vice ?? [])]);
  return { joined: false };
}

export async function unapplyGuild(uid, { id } = {}) {
  await gcol().updateOne({ _id: oid(id) }, { $pull: { apps: new ObjectId(uid) } });
  return { ok: true };
}

/** Chủ / phó bang duyệt đơn: ok = nhận, không thì từ chối */
export async function reviewApp(uid, { id, ok } = {}) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  if (!g || !canReview(roleIn(g, u._id))) throw new AuthError(403, "Chỉ chủ bang hoặc phó bang được duyệt đơn.");
  const them = oid(id);
  if (!has(g.apps, them)) throw new AuthError(400, "Đơn này không còn.");
  if (!ok) {
    await gcol().updateOne({ _id: g._id }, { $pull: { apps: them } });
    touch([g.lead, ...(g.vice ?? [])]);
    return { ok: true };
  }
  const t = await getUser(String(them));
  if (!t) { await gcol().updateOne({ _id: g._id }, { $pull: { apps: them } }); throw new AuthError(404, "Phi công này không còn."); }
  if (t.guild) { await gcol().updateOne({ _id: g._id }, { $pull: { apps: them } }); throw new AuthError(400, "Phi công này đã vào một bang khác."); }
  await join(g._id, t);
  return { ok: true };
}

/** Rời bang. Chủ bang rời: nhường cho phó bang (hoặc người vào sớm nhất); bang không còn ai thì giải tán */
export async function leaveGuild(uid) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  if (!g) throw new AuthError(400, "Bạn không ở trong bang nào.");
  const me = roleIn(g, u._id);
  if (me === "lead") {
    const nl = nextLead(g);
    if (!nl) await gcol().deleteOne({ _id: g._id, lead: u._id });
    else {
      const r = await gcol().updateOne({ _id: g._id, lead: u._id }, { $set: { lead: new ObjectId(nl) }, $pull: { members: u._id, vice: { $in: [u._id, new ObjectId(nl)] } } });
      if (!r.matchedCount) throw new AuthError(409, "Bang vừa thay đổi, thử lại nhé.");
    }
  } else await gcol().updateOne({ _id: g._id }, { $pull: { members: u._id, vice: u._id } });
  await ucol().updateOne({ _id: u._id, guild: g._id }, { $unset: { guild: "" } });
  touch(g.members);
  return { ok: true };
}

/** Đuổi khỏi bang (chủ đuổi được mọi người, phó chỉ đuổi thành viên) */
export async function kickMember(uid, { id } = {}) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  const them = oid(id);
  if (!g || !has(g.members, them)) throw new AuthError(400, "Người này không ở trong bang.");
  if (!canKick(roleIn(g, u._id), roleIn(g, them))) throw new AuthError(403, "Bạn không có quyền đuổi người này.");
  await gcol().updateOne({ _id: g._id, members: them }, { $pull: { members: them, vice: them } });
  await ucol().updateOne({ _id: them, guild: g._id }, { $unset: { guild: "" } });
  touch(g.members);
  return { ok: true };
}

/** Chủ bang đổi chức: role = "vice" (phong phó) | "mem" (về thành viên) | "lead" (nhường chủ bang, mình thành phó) */
export async function setGuildRole(uid, { id, role } = {}) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  if (!g || !canManage(roleIn(g, u._id))) throw new AuthError(403, "Chỉ chủ bang được đổi chức vụ.");
  const them = oid(id);
  const cur = roleIn(g, them);
  if (!cur || cur === "lead") throw new AuthError(400, "Không đổi được chức cho người này.");
  if (role === "vice") {
    if (cur === "vice") return { ok: true };
    const r = await gcol().updateOne({ _id: g._id, members: them, [`vice.${VICE_MAX - 1}`]: { $exists: false } }, { $addToSet: { vice: them } });
    if (!r.matchedCount) throw new AuthError(400, `Bang tối đa ${VICE_MAX} phó bang.`);
  } else if (role === "mem") {
    await gcol().updateOne({ _id: g._id }, { $pull: { vice: them } });
  } else if (role === "lead") {
    const vice = (g.vice ?? []).filter(v => String(v) !== String(them));
    if (vice.length < VICE_MAX) vice.push(u._id);
    const r = await gcol().updateOne({ _id: g._id, lead: u._id, members: them }, { $set: { lead: them, vice } });
    if (!r.matchedCount) throw new AuthError(409, "Bang vừa thay đổi, thử lại nhé.");
  } else throw new AuthError(400, "Không có chức vụ này.");
  touch(g.members);
  return { ok: true };
}

/** Chủ bang sửa lời giới thiệu / cho vào tự do hay phải duyệt */
export async function editGuild(uid, { note, open } = {}) {
  const u = await mustUser(uid);
  const g = await myGuildDoc(u);
  if (!g || !canManage(roleIn(g, u._id))) throw new AuthError(403, "Chỉ chủ bang được sửa thông tin bang.");
  const set = {};
  if (note !== undefined) set.note = cleanNote(note);
  if (open !== undefined) set.open = !!open;
  if (Object.keys(set).length) await gcol().updateOne({ _id: g._id }, { $set: set });
  touch(g.members);
  return { ok: true };
}

/* ── Điểm bang + chat ── */

/** Cộng n điểm tuần cho bang của uid (và ghi phần góp của người đó). Không ở bang nào thì thôi */
export async function addGuildPts(uid, n, now = Date.now()) {
  const uc = users(), gc = guilds();
  if (!uc || !gc || !n) return;
  const u = await uc.findOne({ _id: new ObjectId(String(uid)) }, { projection: { guild: 1 } });
  if (!u?.guild) return;
  const wk = vnWeek(now);
  const r = await gc.updateOne({ _id: u.guild, members: u._id }, [{
    $set: { pts: { wk, n: { $add: [wkExpr(wk), n] } }, total: { $add: [{ $ifNull: ["$total", 0] }, n] } },
  }]);
  if (!r.matchedCount) return;
  const same = { $and: [{ $eq: ["$gpts.wk", wk] }, { $eq: ["$gpts.g", u.guild] }] };
  await uc.updateOne({ _id: u._id }, [{
    $set: { gpts: { wk, g: u.guild, n: { $add: [{ $cond: [same, { $ifNull: ["$gpts.n", 0] }, 0] }, n] } } },
  }]);
}

/** Tin chat bang: lưu lại rồi trả về danh sách thành viên để gửi */
export async function guildSay(from, text) {
  const gc = guilds(), uc = users();
  if (!gc || !uc) throw new AuthError(503, "Máy chủ đang bận.");
  const u = await uc.findOne({ _id: new ObjectId(from.id) }, { projection: { guild: 1 } });
  if (!u?.guild) throw new AuthError(400, "Bạn không ở trong bang nào.");
  const msg = { from, text, at: Date.now() };
  const g = await gc.findOneAndUpdate({ _id: u.guild, members: u._id }, { $push: { chat: { $each: [msg], $slice: -GCHAT_KEEP } } },
    { projection: { members: 1 }, returnDocument: "after" });
  if (!g) throw new AuthError(400, "Bạn không ở trong bang nào.");
  return { msg, to: g.members.map(String) };
}
