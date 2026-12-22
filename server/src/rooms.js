/* ─────────────────────────────────────────────
   Sky War: phòng chơi trên máy chủ.

   Một phòng = { id, status, players, cfg, sky, stats, conns }.
     status   — "waiting" (1 người) | "ready" (đủ người, ở phòng chờ) | "playing"
     players  — { player1..4: { name, avatar, level, online, ship, team, cid } }; cid là mã của tab trình duyệt
                (lưu trong sessionStorage) để rớt mạng vào lại đúng ghế. cid không gửi cho người khác.
     cfg      — chỉ số chủ phòng chỉnh ở phòng chờ (skycfg cũ)
     exped    — số ải nếu là phòng ải viễn chinh đánh cùng nhau (tối đa 3 người, xem coop.js), 0 = phòng đấu
     sky      — trạng thái ván, y như bản Firebase trước (xem match.js)
   Mọi thay đổi chạy tuần tự trên một luồng nên không cần transaction như Firebase.
───────────────────────────────────────────── */
import { SLOTS, onlineRoles, smallerTeam, startProblem, takeShip, changeTeam, shuffleTeams } from "../../src/SkyWar/skyWarTeams.js";
import { normCfg, normField } from "../../src/SkyWar/skyWarConfig.js";
import * as match from "./match.js";
import { recordMatch } from "./history.js";
import { coopCfg, coopProblem, COOP_MAX } from "./coop.js";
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
    return { t: "meta", room: this.id, status: this.status, players: this.publicPlayers(), sky: this.sky, skycfg: this.cfg, exped: this.exped };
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
      this.snapAt = now;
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

  switch (m.t) {
    /* phòng */
    case "create": {
      if (!conn.user) return fail(NEED_LOGIN);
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
      if (r.status === "playing") return fail("Trận đang diễn ra — chờ hết trận rồi vào lại.");
      if (!!m.exped !== !!r.exped) return fail(r.exped ? "Đây là phòng ải viễn chinh: vào từ khu Ải viễn chinh nhé." : "Đây là phòng đấu, không phải phòng ải.");
      if (r.exped && !canPlay(conn.user.cleared ?? 0, r.exped)) return fail("Bạn chưa mở tới ải phòng này đang chọn.");
      const cap = r.exped ? COOP_MAX : MAX_PLAYERS;
      const slot = SLOTS.slice(0, cap).find(s => !r.players[s]);
      if (!slot) return fail(`Phòng đã đầy (${cap}/${cap}).`);
      if (room) room.leave(conn);
      r.players[slot] = { ...identity(conn), online: true, ship: cleanShip(m.ship), team: smallerTeam(r.players), cid: conn.cid };
      r.status = "ready";
      r.seat(slot, conn);
      return reply({ ok: true, room: r.id, role: slot });
    }
    case "leave":
      if (room) room.leave(conn);
      return reply({ ok: true });
  }

  if (!room || !role || !room.players[role]) return fail("Bạn không ở trong phòng nào.");

  switch (m.t) {
    /* phòng chờ */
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
      if (room.status === "playing" || !["left", "right"].includes(m.team) || !Number.isInteger(m.color)) return fail("Không đổi màu được.");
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
    case "vote":
      match.voteRematch(room, role, !!m.yes);
      return reply({ ok: true });
    case "lobby":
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

/** Kết nối đóng hẳn */
export function closed(conn) {
  conn.room?.unbind(conn);
}

/* ── Vòng lặp chung cho mọi phòng ── */
let last = Date.now();
export function tickAll() {
  const now = Date.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const room of rooms.values()) {
    if (room.status === "playing") {
      try { match.tick(room, now, dt); } catch (e) { console.error(`[room ${room.id}] tick`, e); }
      const sky = room.sky;
      if (sky?.phase === "matchEnd" && room.savedMid !== sky.mid && !room.exped) {
        room.savedMid = sky.mid;
        recordMatch(room).catch(e => console.error("[history]", e.message));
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
  conn.user = user;
  const room = conn.room;
  const p = room?.players[conn.role];
  if (!p) return;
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
