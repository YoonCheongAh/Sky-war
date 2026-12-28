/* ─────────────────────────────────────────────
   Sky War: phòng chơi trên máy chủ.

   Một phòng = { id, status, players, cfg, sky, stats, conns }.
     status   — "waiting" (1 người) | "ready" (đủ người, ở phòng chờ) | "playing"
     players  — { player1..4: { name, avatar, level, online, ship, team, cid } }; cid là mã của tab trình duyệt
                (lưu trong sessionStorage) để rớt mạng vào lại đúng ghế. cid không gửi cho người khác.
     cfg      — chỉ số chủ phòng chỉnh ở phòng chờ (skycfg cũ)
     exped    — số ải nếu là phòng ải viễn chinh đánh cùng nhau (tối đa 3 người, xem coop.js), 0 = phòng đấu
     open     — phòng tuỳ chọn hiện trong "Danh sách phòng" (chủ phòng tắt được)
     mm       — phòng do ghép tự do tạo ra: không vào bằng mã, hết trận có thưởng (xem queue bên dưới)
     ranked   — "r1" | "r2" nếu là trận rank (cũng mm), hết trận cộng/trừ điểm (payRank)
     sky      — trạng thái ván, y như bản Firebase trước (xem match.js)
   Mọi thay đổi chạy tuần tự trên một luồng nên không cần transaction như Firebase.
───────────────────────────────────────────── */
import { SLOTS, onlineRoles, smallerTeam, startProblem, takeShip, changeTeam, shuffleTeams, teamOf } from "../../src/SkyWar/skyWarTeams.js";
import { summarize } from "../../src/SkyWar/skyWarStats.js";
import { teamMatch, soloMatch, modeLock, MM_FULL, MM_WINS, MM_MODES, PARTY_MAX } from "../../src/SkyWar/skyWarArena.js";
import { grantPvp, grantRank } from "./progress.js";
import { RANK_MODES, RANK_WINS, rankLock, rankMatch, rankRec, eloDelta, tierOf } from "../../src/SkyWar/skyWarRank.js";
import { normCfg, normField } from "../../src/SkyWar/skyWarConfig.js";
import * as match from "./match.js";
import { recordMatch } from "./history.js";
import { goOnline, goOffline, connsOf, sendTo, isOnline } from "./presence.js";
import { cleanText, saveDm } from "./social.js";
import { guildSay } from "./guild.js";
import { coopCfg, coopProblem, COOP_MAX } from "./coop.js";
import { logError } from "./errors.js";
import { stageOf, canPlay } from "../../src/SkyWar/skyWarExpedition.js";

export const MAX_PLAYERS = SLOTS.length;
const LOBBY_SEAT_MS = 30_000;  // ở phòng chờ mà mất kết nối chừng này thì nhả ghế
const EMPTY_ROOM_MS = 120_000; // không còn ai online chừng này thì xoá phòng
const SNAP_MS = 50;            // gửi vị trí 20 lần/giây
const STATS_MS = 400;

const rooms = new Map();
/** cid → { room, role }: tìm lại ghế khi tab kết nối lại */
const seats = new Map();

/** Tên + ảnh của người vào phòng: luôn theo tài khoản (không còn chơi kiểu khách) */
/*  gear: cấp máy bay + trợ thủ mang theo { p, h }, đọc từ tài khoản (không tin trình duyệt) */
/*  cleared: số ải viễn chinh đã qua (phòng ải cần cả nhóm đã mở ải) */
const identity = conn => ({ name: conn.user.name, avatar: conn.user.avatar || "/none.png", uid: conn.user.id, level: conn.user.level ?? 1, gear: conn.user.gear ?? null, cleared: conn.user.cleared ?? 0 });
const NEED_LOGIN = "Cần đăng nhập và có phi công mới vào phòng được.";
const cleanShip = v => (Number.isInteger(v) && v >= 0 && v < 12 ? v : null);

function genRoomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    const id = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    if (!rooms.has(id)) return id;
  }
}

class Room {
  constructor(id) {
    this.id = id;
    this.status = "waiting";
    this.players = {};
    this.cfg = normCfg(null);
    this.exped = 0;
    this.open = true;
    this.mm = false;
    this.ranked = null;
    this.sky = null;
    this.stats = {};
    this.conns = new Map();
    this.fs = {};
    this.bid = 0;
    this.feedId = 0;
    this.metaDirty = true;
    this.statsDirty = false;
    this.statsAt = 0;
    this.snapAt = 0;
    this.emptySince = 0;
    this.now = Date.now();
  }

  host() { return onlineRoles(this.players)[0] ?? null; }

  broadcast(msg, except = null) {
    const text = JSON.stringify(msg);
    for (const [role, conn] of this.conns) if (role !== except) conn.sendRaw(text);
  }

  feed(text) {
    this.broadcast({ t: "feed", id: ++this.feedId, text, rd: this.sky?.round ?? 0, at: this.now });
  }

  publicPlayers() {
    const out = {};
    for (const [role, p] of Object.entries(this.players)) out[role] = { name: p.name, avatar: p.avatar, level: p.level ?? 1, online: p.online, ship: p.ship, team: p.team, acc: !!p.uid, gear: p.gear ?? null, cl: p.cleared ?? 0 };
    return out;
  }

  meta() {
    return { t: "meta", room: this.id, status: this.status, players: this.publicPlayers(), sky: this.sky, skycfg: this.cfg, exped: this.exped, open: this.open, mm: this.mm, ranked: this.ranked };
  }

  /** Gửi những gì đã đổi trong nhịp này */
  flush(now) {
    if (this.metaDirty) { this.metaDirty = false; this.broadcast(this.meta()); }
    if (this.statsDirty && now - this.statsAt >= STATS_MS) {
      this.statsDirty = false;
      this.statsAt = now;
      this.broadcast({ t: "stats", room: this.id, stats: this.stats });
    }
    if (this.status === "playing" && now - this.snapAt >= SNAP_MS) {
      this.snapAt = Math.max(this.snapAt + SNAP_MS, now - SNAP_MS); // nhịp máy chủ 33 ms: cộng dồn để đủ 20 gói/giây (gán bằng now thì chỉ còn 15)
      const p = match.snapshot(this, now);
      if (!p) return;
      const fo = match.foes(this, now);
      for (const [role, conn] of this.conns) conn.send({ t: "snap", now, p, me: match.mine(this, role), ...(fo ?? {}) });
    }
  }

  seat(role, conn) {
    const old = this.conns.get(role);
    if (old && old !== conn) { old.send({ t: "kicked", reason: "Bạn đã vào phòng này ở tab khác." }); old.room = null; old.role = null; }
    this.conns.set(role, conn);
    conn.room = this;
    conn.role = role;
    this.players[role].online = true;
    clearTimeout(this.players[role].dropTimer);
    seats.set(conn.cid, { room: this.id, role });
    this.metaDirty = true;
    conn.send(this.meta());
    if (this.status === "playing") conn.send({ t: "stats", room: this.id, stats: this.stats });
  }

  /** Mất kết nối (chưa chắc đã rời hẳn) */
  unbind(conn) {
    const role = conn.role;
    if (!role || this.conns.get(role) !== conn) return;
    this.conns.delete(role);
    conn.room = null;
    conn.role = null;
    const p = this.players[role];
    if (!p) return;
    p.online = false;
    this.metaDirty = true;
    if (this.status === "playing") match.dropOut(this, role, Date.now());
    else p.dropTimer = setTimeout(() => { if (this.players[role] && !this.players[role].online) this.removeSeat(role); }, LOBBY_SEAT_MS);
  }

  removeSeat(role) {
    const p = this.players[role];
    if (!p) return;
    clearTimeout(p.dropTimer);
    if (seats.get(p.cid)?.room === this.id) seats.delete(p.cid);
    delete this.players[role];
    this.conns.delete(role);
    if (this.status !== "playing") this.status = Object.keys(this.players).length >= 2 ? "ready" : "waiting";
    this.metaDirty = true;
  }

  /** Bấm rời phòng: phòng chờ → nhả ghế; đang đấu → coi như mất kết nối (bị hạ), ghế dọn khi về phòng chờ */
  leave(conn) {
    const role = conn.role;
    if (!role) return;
    const playing = this.status === "playing";
    this.unbind(conn);
    seats.delete(conn.cid);
    if (!playing) this.removeSeat(role);
  }
}

export function roomOfCid(cid) {
  const s = seats.get(cid);
  const room = s && rooms.get(s.room);
  return room?.players[s.role]?.cid === cid ? { room, role: s.role } : null;
}

/* ── Xử lý tin nhắn của một kết nối ── */
export function handle(conn, m) {
  const now = Date.now();
  const room = conn.room;
  const role = conn.role;
  const reply = (body) => { if (m.id !== undefined) conn.send({ t: "res", id: m.id, ...body }); };
  const fail = err => reply({ ok: false, err });
  const isHost = () => room && room.host() === role;
  if (partyCmd(conn, m, reply, fail, now)) return;
  if (socialCmd(conn, m, reply, fail, now)) return;

  switch (m.t) {
    /* phòng */
    case "create": {
      if (!conn.user) return fail(NEED_LOGIN);
      if (conn.party?.ticket) { cancelTicket(conn.party); sendParty(conn.party); }
      if (room) room.leave(conn);
      const n = Number(m.exped) || 0;
      if (n && !stageOf(n)) return fail("Không có ải này.");
      if (n && !canPlay(conn.user.cleared ?? 0, n)) return fail("Bạn chưa mở ải này.");
      const r = new Room(genRoomId());
      rooms.set(r.id, r);
      r.exped = n;
      r.cfg = n ? coopCfg(n) : normCfg(m.cfg);
      r.players.player1 = { ...identity(conn), online: true, ship: cleanShip(m.ship), team: "left", cid: conn.cid };
      r.seat("player1", conn);
      return reply({ ok: true, room: r.id, role: "player1" });
    }
    case "join": {
      if (!conn.user) return fail(NEED_LOGIN);
      const code = String(m.room ?? "").toUpperCase();
      const r = rooms.get(code);
      if (!r) return fail("Phòng không tồn tại — kiểm tra lại mã phòng.");
      const mineRole = Object.keys(r.players).find(x => r.players[x].cid === conn.cid);
      if (mineRole) { if (room && room !== r) room.leave(conn); r.seat(mineRole, conn); return reply({ ok: true, room: r.id, role: mineRole }); }
      if (r.mm) return fail("Đây là phòng ghép tự do, không vào bằng mã được.");
      if (r.status === "playing") return fail("Trận đang diễn ra — chờ hết trận rồi vào lại.");
      if (!!m.exped !== !!r.exped) return fail(r.exped ? "Đây là phòng ải viễn chinh: vào từ khu Ải viễn chinh nhé." : "Đây là phòng đấu, không phải phòng ải.");
      if (r.exped && !canPlay(conn.user.cleared ?? 0, r.exped)) return fail("Bạn chưa mở tới ải phòng này đang chọn.");
      const cap = r.exped ? COOP_MAX : MAX_PLAYERS;
      const slot = SLOTS.slice(0, cap).find(s => !r.players[s]);
      if (!slot) return fail(`Phòng đã đầy (${cap}/${cap}).`);
      // một tài khoản ngồi hai ghế ở phòng ải thì nhận thưởng hai lần: ghế cũ đã mất kết nối thì thay, đang mở ở tab khác thì chặn
      if (r.exped) for (const s of SLOTS) {
        if (r.players[s]?.uid !== conn.user.id) continue;
        if (r.players[s].online) return fail("Tài khoản này đã ở trong phòng (tab khác).");
        r.removeSeat(s);
      }
      if (room) room.leave(conn);
      r.players[slot] = { ...identity(conn), online: true, ship: cleanShip(m.ship), team: smallerTeam(r.players), cid: conn.cid };
      r.status = "ready";
      r.seat(slot, conn);
      return reply({ ok: true, room: r.id, role: slot });
    }
    case "leave":
      // lệnh rời phòng cũ có thể tới SAU lệnh vào phòng mới (bấm lời mời khi đang ngồi phòng khác): đừng đá khỏi phòng mới
      if (room && (!m.room || m.room === room.id)) room.leave(conn);
      return reply({ ok: true });
    /* danh sách phòng tuỳ chọn đang mở */
    case "list":
      return reply({ ok: true, rooms: listRooms() });
  }

  if (!room || !role || !room.players[role]) return fail("Bạn không ở trong phòng nào.");

  switch (m.t) {
    /* phòng chờ */
    case "open":
      if (!room || !isHost() || room.exped || room.mm) return fail("Chỉ chủ phòng đổi được.");
      room.open = !!m.open;
      room.metaDirty = true;
      return reply({ ok: true });
    case "expStage": {
      const n = Number(m.stage);
      if (!room.exped || !isHost() || room.status === "playing") return fail("Chỉ chủ phòng đổi được.");
      const problem = coopProblem(room.players, n);
      if (problem) return fail(problem);
      room.exped = n;
      room.cfg = coopCfg(n);
      room.metaDirty = true;
      return reply({ ok: true });
    }
    case "cfg":
      if (room.exped) return fail("Phòng ải không chỉnh chỉ số.");
      if (!isHost() || room.status === "playing" || typeof m.key !== "string" || !(m.key in room.cfg)) return fail("Chỉ chủ phòng đổi được.");
      room.cfg = normCfg({ ...room.cfg, [m.key]: normField(m.key, m.value) });
      room.metaDirty = true;
      return reply({ ok: true });
    case "cfgAll":
      if (room.exped) return fail("Phòng ải không chỉnh chỉ số.");
      if (!isHost() || room.status === "playing") return fail("Chỉ chủ phòng đổi được.");
      room.cfg = normCfg(m.cfg);
      room.metaDirty = true;
      return reply({ ok: true });
    case "ship":
      if (room.status === "playing") return fail("Đang trong trận.");
      if (!takeShip(room.players, room.cfg, role, m.ship)) return fail("Máy bay này đã có người chọn.");
      room.metaDirty = true;
      return reply({ ok: true });
    case "team":
      if (room.status === "playing" || !["left", "right"].includes(m.team)) return fail("Không đổi phe được.");
      if (!changeTeam(room.players, room.cfg, role, m.team)) return fail("Phe này đã đủ người.");
      room.metaDirty = true;
      return reply({ ok: true });
    case "teamColor": {
      if (room.exped || room.status === "playing" || !["left", "right"].includes(m.team) || !Number.isInteger(m.color)) return fail("Không đổi màu được.");
      const [mineKey, other] = m.team === "left" ? ["colorL", "colorR"] : ["colorR", "colorL"];
      if (room.cfg[other] === m.color) return fail("Phe kia đang dùng màu này.");
      room.cfg = normCfg({ ...room.cfg, [mineKey]: m.color });
      room.metaDirty = true;
      return reply({ ok: true });
    }
    case "shuffle":
      if (!isHost() || room.status === "playing") return fail("Chỉ chủ phòng chia được.");
      for (const [r, team] of Object.entries(shuffleTeams(onlineRoles(room.players)))) room.players[r].team = team;
      room.metaDirty = true;
      return reply({ ok: true });
    case "start": {
      if (!isHost()) return fail("Chỉ chủ phòng bắt đầu được.");
      if (room.status === "playing") return fail("Trận đã bắt đầu.");
      const problem = room.exped ? coopProblem(room.players, room.exped) : startProblem(room.players, room.cfg);
      if (problem) return fail(problem);
      room.status = "playing";
      match.startMatch(room, now);
      room.metaDirty = true;
      room.statsDirty = true;
      return reply({ ok: true });
    }
    /* hết trận */
    case "vote": {
      const problem = match.voteRematch(room, role, !!m.yes, !!m.next);
      return problem ? fail(problem) : reply({ ok: true });
    }
    case "lobby":
      // trận ghép / rank phải đánh tới cùng: về phòng chờ giữa trận là trốn thua, đổi luật rồi đánh lại vẫn có thưởng
      if (room.mm) return fail("Trận ghép không có phòng chờ.");
      if (!isHost() || room.status !== "playing") return fail("Chỉ chủ phòng làm được.");
      room.status = "ready";
      room.sky = null;
      room.stats = {};
      room.round = null;
      room.planes = null;
      room.co = null;
      for (const r of SLOTS) if (room.players[r] && !room.players[r].online) room.removeSeat(r);
      room.status = Object.keys(room.players).length >= 2 ? "ready" : "waiting";
      room.metaDirty = true;
      return reply({ ok: true });
    /* trong trận (gửi liên tục, không trả lời) */
    case "s": return match.onState(room, role, m, now, conn);
    case "f": return match.onFire(room, role, m, now, conn.rtt / 2);
    case "m": return match.onMissile(room, role, m, now);
    case "e": return match.onEmote(room, role, m, now);
    default: return fail("Không hiểu yêu cầu.");
  }
}

/** Báo cho bạn bè đang mở game: người này vừa online / offline (danh sách bạn đổi ngay, khỏi chờ lần tải lại sau) */
function tellFriends(user) {
  if (!user) return;
  const on = isOnline(user.id);
  for (const id of user.friends ?? []) sendTo(id, { t: "pres", id: user.id, on });
}

/** Kết nối đóng hẳn */
export function closed(conn) {
  conn.closed = true;
  goOffline(conn);
  if (conn.user && !isOnline(conn.user.id)) tellFriends(conn.user);
  leaveParty(conn);
  conn.room?.unbind(conn);
}

/* ── Danh sách phòng tuỳ chọn ── */
function listRooms() {
  const out = [];
  for (const r of rooms.values()) {
    if (r.exped || r.mm || !r.open) continue;
    const roles = onlineRoles(r.players);
    if (!roles.length) continue;
    const host = r.players[roles[0]];
    out.push({ id: r.id, host: host.name, avatar: host.avatar, n: Object.keys(r.players).length, cap: MAX_PLAYERS, mode: r.cfg.mode, map: r.cfg.map, playing: r.status === "playing" });
  }
  // còn chỗ và đang chờ lên trước
  return out.sort((a, b) => (a.playing - b.playing) || ((a.n >= a.cap) - (b.n >= b.cap)) || b.n - a.n).slice(0, 40);
}

/* ── Tổ bay + ghép tự do ──
   Tổ bay { id, members: [conn], mode, ticket } — 1–4 người, chủ tổ (members[0]) chọn chế độ và tìm trận.
   Hàng chờ: mỗi tổ một vé { party, mode, at, size }. Luật lấy vé ở skyWarArena.js (teamMatch / soloMatch). */
const parties = new Map();
const queue = [];
let queueSentAt = 0;

function partyState(party) {
  return {
    id: party.id, mode: party.mode, queued: !!party.ticket, since: party.ticket?.at ?? 0,
    members: party.members.map((c, i) => ({ id: c.user?.id ?? null, name: c.user?.name ?? "?", avatar: c.user?.avatar || "/none.png", level: c.user?.level ?? 1, host: i === 0, me: false })),
  };
}
function sendParty(party) {
  const st = partyState(party);
  party.members.forEach((c, i) => c.send({ t: "party", party: { ...st, members: st.members.map((m, j) => ({ ...m, me: i === j })) } }));
}
function newParty(conn) {
  let id;
  do id = genRoomId(); while (parties.has(id));
  const party = { id, members: [conn], mode: "team", ticket: null };
  parties.set(id, party);
  conn.party = party;
  return party;
}
function cancelTicket(party) {
  if (!party?.ticket) return;
  const i = queue.indexOf(party.ticket);
  if (i >= 0) queue.splice(i, 1);
  party.ticket = null;
}
function leaveParty(conn) {
  const party = conn.party;
  if (!party) return;
  conn.party = null;
  cancelTicket(party);
  party.members = party.members.filter(c => c !== conn);
  conn.send({ t: "party", party: null });
  if (!party.members.length) parties.delete(party.id);
  else sendParty(party);
}
/** Lệnh tổ bay / hàng chờ (không cần ở trong phòng). Trả về true nếu đã xử lý */
function partyCmd(conn, m, reply, fail, now) {
  switch (m.t) {
    case "party": { // lấy tổ hiện tại, chưa có thì lập tổ một mình
      if (!conn.user) return fail(NEED_LOGIN), true;
      const party = conn.party ?? newParty(conn);
      reply({ ok: true });
      sendParty(party);
      return true;
    }
    case "pjoin": {
      if (!conn.user) return fail(NEED_LOGIN), true;
      const party = parties.get(String(m.code ?? "").toUpperCase());
      if (!party) return fail("Không có tổ bay này — kiểm tra lại mã."), true;
      if (conn.party === party) return reply({ ok: true }), true;
      if (party.members.length >= PARTY_MAX) return fail(`Tổ bay đã đủ ${PARTY_MAX} người.`), true;
      if (party.ticket) return fail("Tổ bay đang tìm trận, chờ chủ tổ huỷ tìm rồi vào nhé."), true;
      if (party.members.some(c => c.user?.id === conn.user.id)) return fail("Tài khoản này đã ở trong tổ."), true;
      leaveParty(conn);
      party.members.push(conn);
      conn.party = party;
      reply({ ok: true });
      sendParty(party);
      return true;
    }
    case "pleave":
      leaveParty(conn);
      return reply({ ok: true }), true;
    case "pmode": {
      const party = conn.party;
      if (!party || party.members[0] !== conn) return fail("Chỉ chủ tổ đổi được."), true;
      if (!MM_MODES.includes(m.mode) && !RANK_MODES.includes(m.mode)) return fail("Không có chế độ này."), true;
      if (party.ticket) return fail("Đang tìm trận, huỷ tìm rồi đổi nhé."), true;
      party.mode = m.mode;
      reply({ ok: true });
      sendParty(party);
      return true;
    }
    case "queue": {
      if (!conn.user) return fail(NEED_LOGIN), true;
      const party = conn.party ?? newParty(conn);
      if (party.members[0] !== conn) return fail("Chỉ chủ tổ bấm tìm trận được."), true;
      if (party.ticket) return reply({ ok: true }), true;
      const ranked = RANK_MODES.includes(party.mode);
      const lock = ranked ? rankLock(party.mode, party.members.length) : modeLock(party.mode, party.members.length);
      if (lock) return fail(lock), true;
      const busy = party.members.find(c => c.room);
      if (busy) return fail(`${busy.user?.name ?? "Một người"} đang ở trong phòng khác.`), true;
      // cùng tài khoản tìm trận hoặc đang đánh trận ghép ở tab khác: không để tự ghép với chính mình
      const twin = party.members.find(c => connsOf(c.user?.id).some(o => o !== c && o.cid !== c.cid && (o.party?.ticket || o.room?.mm)));
      if (twin) return fail(`${twin.user.name} đang tìm trận hoặc đánh ở tab khác.`), true;
      const rt = ranked ? party.members.reduce((a, c) => a + rankRec(c.user?.rank?.[party.mode]).rt, 0) / party.members.length : 0;
      party.ticket = { party, mode: party.mode, at: now, size: party.members.length, rt };
      queue.push(party.ticket);
      reply({ ok: true });
      sendParty(party);
      return true;
    }
    case "unqueue":
      if (conn.party?.ticket) { cancelTicket(conn.party); sendParty(conn.party); }
      return reply({ ok: true }), true;
    default:
      return false;
  }
}

/** Chat trong tổ / phòng, nhắn riêng bạn bè, mời bạn vào tổ hoặc phòng ải. Trả về true nếu đã xử lý */
const CHAT_GAP_MS = 600, INVITE_GAP_MS = 4000;
function socialCmd(conn, m, reply, fail, now) {
  if (!["chat", "dm", "invite"].includes(m.t)) return false;
  if (!conn.user) return fail(NEED_LOGIN), true;
  if (m.t !== "invite" && now - (conn.chatAt ?? 0) < CHAT_GAP_MS) return fail("Gửi chậm lại một chút nhé."), true;
  const from = { id: conn.user.id, name: conn.user.name, avatar: conn.user.avatar || "" };
  if (m.t === "chat") {
    const text = cleanText(m.text);
    if (!text) return reply({ ok: true }), true;
    if (m.ch === "guild") {
      // chat bang: lưu vào bang rồi gửi tới mọi thành viên đang online
      conn.chatAt = now;
      guildSay(from, text)
        .then(({ msg, to }) => { for (const id of to) sendTo(id, { t: "chat", ch: "guild", ...msg }); reply({ ok: true }); })
        .catch(e => fail(e?.message || "Chưa gửi được."));
      return true;
    }
    let targets = null, ch = null;
    if (m.ch === "party" && conn.party) { targets = conn.party.members; ch = "party"; }
    else if (m.ch === "room" && conn.room) { targets = [...conn.room.conns.values()]; ch = "room"; }
    if (!targets) return fail("Bạn không ở trong tổ hoặc phòng nào."), true;
    conn.chatAt = now;
    const msg = { t: "chat", ch, from, text, at: now };
    for (const c of new Set(targets)) c.send(msg);
    return reply({ ok: true }), true;
  }
  const to = String(m.to ?? "");
  if (!(conn.user.friends ?? []).includes(to)) return fail("Chỉ gửi được cho bạn bè."), true;
  if (m.t === "dm") {
    conn.chatAt = now;
    const text = cleanText(m.text);
    if (!text) return reply({ ok: true }), true;
    const msg = { t: "dm", from, to, text, at: now };
    const got = sendTo(to, msg);
    for (const c of connsOf(conn.user.id)) if (c !== conn) c.send(msg); // các tab khác của mình cũng thấy
    saveDm(conn.user.id, to, text, got).catch(e => console.error("[dm]", e.message));
    return reply({ ok: true, at: now }), true;
  }
  // invite: mời vào tổ bay của mình, phòng ải hoặc phòng tuỳ chọn đang ngồi. Mỗi bạn vài giây mới mời lại được,
  // mời liền nhiều bạn thì không phải chờ (trước tính chung với nhịp chat nên bấm mời người thứ hai là báo lỗi)
  const last = conn.invited?.[to] ?? 0;
  if (now - last < INVITE_GAP_MS) return fail("Vừa mời bạn ấy rồi, chờ vài giây nhé."), true;
  let kind = null, code = null, stage = 0;
  if (m.kind === "party" && conn.party) { kind = "party"; code = conn.party.id; }
  else if (m.kind === "coop" && conn.room?.exped && conn.room.status !== "playing") { kind = "coop"; code = conn.room.id; stage = conn.room.exped; }
  else if (m.kind === "room" && conn.room && !conn.room.exped && !conn.room.mm && conn.room.status !== "playing") { kind = "room"; code = conn.room.id; }
  if (!kind) return fail("Không có tổ hoặc phòng để mời."), true;
  const theirs = connsOf(to);
  if (!theirs.length) return fail("Bạn ấy đang không online."), true;
  if (theirs.every(c => c.room?.status === "playing")) return fail("Bạn ấy đang trong trận, mời lại sau nhé."), true;
  sendTo(to, { t: "invite", from, kind, code, stage, at: now });
  conn.invited = { ...conn.invited, [to]: now };
  return reply({ ok: true }), true;
}

function queueTick(now) {
  // vé hỏng (có người mất kết nối / đã vào phòng khác) thì huỷ
  for (const t of [...queue]) if (t.party.members.some(c => c.room || !c.user || c.closed)) { cancelTicket(t.party); sendParty(t.party); }
  for (const mode of [...MM_MODES, ...RANK_MODES]) {
    const list = queue.filter(t => t.mode === mode);
    if (!list.length) continue;
    if (RANK_MODES.includes(mode)) {
      const pick = rankMatch(mode, list, now);
      if (pick) makeMatch(pick.sides.flat().map(i => list[i]), mode, pick.sides.map(side => side.map(i => list[i])), now);
    } else if (mode === "team") {
      const pick = teamMatch(list);
      if (pick) makeMatch(pick.take.map(i => list[i]), mode, pick.sides && pick.sides.map(side => side.map(i => list[i])), now);
    } else {
      const take = soloMatch(list, now - list[0].at);
      if (take) makeMatch(take.map(i => list[i]), mode, null, now);
    }
  }
  if (now - queueSentAt >= 1000) {
    queueSentAt = now;
    for (const t of queue) {
      const n = queue.filter(x => x.mode === t.mode).reduce((a, x) => a + x.size, 0);
      const need = t.mode === "r1" ? 2 : MM_FULL;
      for (const c of t.party.members) c.send({ t: "queue", n, need, wait: now - t.at, mode: t.mode });
    }
  }
}
function makeMatch(tickets, mode, sides, now) {
  for (const t of tickets) { const i = queue.indexOf(t); if (i >= 0) queue.splice(i, 1); t.party.ticket = null; }
  const r = new Room(genRoomId());
  rooms.set(r.id, r);
  r.mm = true;
  r.open = false;
  r.ranked = RANK_MODES.includes(mode) ? mode : null;
  const teamCfg = mode === "team" || mode === "r2";
  r.cfg = normCfg({ mode: teamCfg ? "team" : "solo", wins: r.ranked ? RANK_WINS : MM_WINS });
  const seated = []; // [conn, partyId, partySize, side]
  if (teamCfg && sides) sides.forEach((side, k) => side.forEach(t => t.party.members.forEach(c => seated.push([c, t.party.id, t.size, k ? "right" : "left"]))));
  else tickets.forEach(t => t.party.members.forEach(c => seated.push([c, t.party.id, t.size, null])));
  const roles = seated.map((_, i) => SLOTS[i]);
  const rnd = teamCfg && !sides ? shuffleTeams(roles) : {};
  seated.forEach(([c, pid, size, side], i) => {
    const rec = r.ranked ? rankRec(c.user?.rank?.[r.ranked]) : null;
    r.players[roles[i]] = {
      ...identity(c), online: true, ship: null, team: side ?? rnd[roles[i]] ?? "left", cid: c.cid, party: size > 1 ? pid : null,
      ...(rec ? { rank: { rt: rec.rt, n: rec.n } } : {}), // điểm lúc vào trận: tính Elo theo số này, người khác cũng thấy
    };
  });
  seated.forEach(([c], i) => r.seat(roles[i], c));
  r.status = "playing";
  match.startMatch(r, now);
  r.metaDirty = true;
  r.statsDirty = true;
  seated.forEach(([c], i) => c.send({ t: "matched", room: r.id, role: roles[i], mode: r.cfg.mode }));
  for (const t of tickets) sendParty(t.party);
}

/** Hết trận ghép: cộng vàng + EXP cho từng người còn ở lại (máy chủ quyết theo thắng thua, số mạng hạ, đi cùng tổ) */
function payPvp(room) {
  const sky = room.sky;
  const mid = sky.mid;
  const roles = Object.keys(sky.alive ?? {});
  if (!sky.matchWinner) return;
  const team = sky.cfg?.mode === "team";
  const sideOf = role => (team ? (sky.teams?.[role] ?? teamOf(room.players, role)) : role);
  const kills = Object.fromEntries(summarize(room.stats, mid, roles).map(r => [r.role, r.kills]));
  sky.pvp = { rewards: {} };
  for (const role of roles) {
    const p = room.players[role];
    if (!p?.uid || !p.online) continue; // tự thoát giữa chừng thì không nhận
    const won = sideOf(role) === sky.matchWinner;
    const party = !!p.party && roles.some(r => r !== role && room.players[r]?.party === p.party);
    const hits = roles.reduce((n, r) => n + (r === role || room.stats?.[r]?.mid !== mid ? 0 : room.stats[r].hits?.[role] ?? 0), 0);
    grantPvp(p.uid, { won, kills: kills[role] ?? 0, party, hits })
      .then(reward => { if (room.sky?.mid === mid) { room.sky.pvp = { rewards: { ...room.sky.pvp?.rewards, [role]: reward } }; room.metaDirty = true; } })
      .catch(e => { if (room.sky?.mid === mid) { room.sky.pvp = { rewards: { ...room.sky.pvp?.rewards, [role]: { error: e?.message || "Không cộng được thưởng." } } }; room.metaDirty = true; } });
  }
  room.metaDirty = true;
}

/** Hết trận rank: Elo theo điểm trung bình phe; người thoát giữa chừng luôn thua. Cộng cả đạn bắn/trúng để tính tỉ lệ chính xác */
function payRank(room) {
  const sky = room.sky, mode = room.ranked, mid = sky.mid;
  if (!sky.matchWinner) return;
  // đội hình lúc vào trận, không lấy sky.alive: người thoát từ ván trước không còn trong sky.alive nên từng thoát rank 2 đấu 2 mà không mất điểm
  const roster = room.roster ?? {};
  const roles = Object.keys(roster).filter(r => room.players[r] && roster[r]);
  const team = sky.cfg?.mode === "team";
  const sideOf = role => (team ? (sky.teams?.[role] ?? teamOf(room.players, role)) : role);
  const rtOf = r => room.players[r].rank?.rt ?? 1000;
  const avg = list => list.reduce((a, r) => a + rtOf(r), 0) / Math.max(1, list.length);
  const of = r => (room.stats?.[r]?.mid === mid ? room.stats[r] : null);
  sky.rank = { mode, res: {} };
  for (const role of roles) {
    const p = room.players[role];
    const mine = roles.filter(r => sideOf(r) === sideOf(role)), theirs = roles.filter(r => sideOf(r) !== sideOf(role));
    const won = !!p.online && sideOf(role) === sky.matchWinner;
    const delta = eloDelta(avg(mine), avg(theirs), won, p.rank?.n ?? 0);
    const shots = of(role)?.shots ?? 0;
    const hits = roles.reduce((n, r) => n + (r === role ? 0 : of(r)?.hits?.[role] ?? 0), 0);
    grantRank(roster[role], mode, { delta, won, shots, hits })
      .then(rec => {
        p.rank = { rt: rec.rt, n: rec.n }; // đánh lại thì tính theo điểm mới
        for (const c of connsOf(roster[role])) if (c.user) c.user.rank = { ...c.user.rank, [mode]: rec };
        if (room.sky?.mid !== mid) return;
        room.sky.rank = { mode, res: { ...room.sky.rank?.res, [role]: { delta, rt: rec.rt, tier: tierOf(rec.rt, rec.n).label, acc: shots ? Math.round((hits / shots) * 100) : 0 } } };
        room.metaDirty = true;
      })
      .catch(e => console.error("[rank]", e.message));
  }
  room.metaDirty = true;
}

/* ── Vòng lặp chung cho mọi phòng ── */
let last = Date.now();
export function tickAll() {
  const now = Date.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  try { queueTick(now); } catch (e) { logError("queue", e); }
  for (const room of rooms.values()) {
    if (room.status === "playing") {
      try { match.tick(room, now, dt); } catch (e) { logError("room tick", e); }
      const sky = room.sky;
      if (sky?.phase === "matchEnd" && room.savedMid !== sky.mid && !room.exped) {
        room.savedMid = sky.mid;
        recordMatch(room).catch(e => console.error("[history]", e.message));
        if (room.mm) { try { payPvp(room); } catch (e) { logError("pvp reward", e); } }
        if (room.ranked) { try { payRank(room); } catch (e) { logError("rank reward", e); } }
      }
    }
    room.flush(now);
    if (onlineRoles(room.players).length) room.emptySince = 0;
    else if (!room.emptySince) room.emptySince = now;
    else if (now - room.emptySince > EMPTY_ROOM_MS) {
      for (const p of Object.values(room.players)) { clearTimeout(p.dropTimer); if (seats.get(p.cid)?.room === room.id) seats.delete(p.cid); }
      rooms.delete(room.id);
    }
  }
}

export const roomCount = () => rooms.size;

/** Kết nối vừa đăng nhập / đăng xuất (user = { id, name, avatar } | null).
    Đang ngồi trong phòng chờ thì đổi luôn tên + ảnh; đang đấu thì chỉ gắn tài khoản để lưu trận. */
export function setUser(conn, user) {
  const prev = conn.user, was = !!user && isOnline(user.id);
  goOffline(conn);
  conn.user = user;
  goOnline(conn);
  if (prev && prev.id !== user?.id && !isOnline(prev.id)) tellFriends(prev);
  if (user && !was) tellFriends(user);
  if (conn.party) sendParty(conn.party);
  const room = conn.room;
  const p = room?.players[conn.role];
  if (!p) return;
  if (room.exped && user && Object.values(room.players).some(q => q !== p && q.uid === user.id)) return; // tài khoản này đã có ghế khác trong phòng ải
  p.uid = user?.id ?? null;
  if (user && room.status !== "playing") {
    p.name = user.name;
    if (user.avatar) p.avatar = user.avatar;
    if (user.level) p.level = user.level;
    p.gear = user.gear ?? null;
    p.cleared = user.cleared ?? 0;
  }
  room.metaDirty = true;
}
