/* ─────────────────────────────────────────────
   Sky War — phòng chơi qua máy chủ game riêng (server/), không còn Firebase.

   Máy chủ giữ phòng và quyết định mọi thứ trong trận (xem server/src/match.js).
   File này chỉ gói các yêu cầu cho phòng chờ và màn hết trận; tin trong trận
   (vị trí, bắn, tên lửa...) gửi thẳng qua skyWarNet trong SkyWarGame.

   Dữ liệu phòng máy chủ gửi về (tin "meta"), giữ y hình dạng bản Firebase trước:
     { status, players: { role: { name, avatar, online, ship, team } }, sky, skycfg }
     sky = { round, first, was, mid, phase: "fight"|"roundEnd"|"matchEnd", startAt, endAt, seed,
             alive, spawns, taken, teams, wins, roundWinner, matchWinner, again }
             again: { role: true = chơi lại, "next" = ải tiếp theo (phòng ải) }
───────────────────────────────────────────── */
import { request, on, serverNow } from "./skyWarNet";
import { onlineRoles } from "./skyWarTeams";
import { normCfg, DEFAULT_CFG } from "./skyWarConfig";

export { serverNow };
export { COUNTDOWN_MS, RESTART_MS, ROUND_END_MS } from "./skyWarPhysics.js";

export const GAME_TYPE = "skywar";
export const MAX_PLAYERS = 4;

let lastMeta = null;
on("meta", m => { lastMeta = m; });

async function ask(t, data, fallback) {
  const r = await request(t, data);
  if (!r.ok) throw new Error(r.err || fallback);
  return r;
}
/** Yêu cầu không cần báo lỗi lên giao diện: true nếu máy chủ đồng ý */
const tryAsk = (t, data) => request(t, data).then(r => !!r.ok);

export async function createSkyRoom(name, { avatar = "", ship, cfg = DEFAULT_CFG } = {}) {
  return (await ask("create", { name, avatar, ship: ship ?? null, cfg }, "Không tạo được phòng — thử lại.")).room;
}

export async function joinSkyRoom(roomId, name, { avatar = "", ship, exped = false } = {}) {
  return (await ask("join", { room: roomId, name, avatar, ship: ship ?? null, exped }, "Không vào được phòng — thử lại.")).role;
}

/** Ải viễn chinh đánh cùng nhau: tạo phòng ải (tối đa 3 người), chủ phòng đổi ải */
export async function createExpRoom(stage, { ship } = {}) {
  return (await ask("create", { exped: stage, ship: ship ?? null }, "Không tạo được phòng ải — thử lại.")).room;
}
/** Chủ phòng ải xuất kích (báo rõ lý do nếu chưa được, vd. có người chưa mở ải) */
export const startCoop = () => request("start").then(r => (r.ok ? true : Promise.reject(new Error(r.err || "Chưa xuất kích được."))));
export const setExpStage = stage => request("expStage", { stage }).then(r => (r.ok ? true : Promise.reject(new Error(r.err || "Không đổi được ải."))));

/** Đấu thường: danh sách phòng tuỳ chọn đang mở, chủ phòng ẩn/hiện phòng */
export const listRooms = () => request("list").then(r => (r.ok ? r.rooms : Promise.reject(new Error(r.err || "Không tải được danh sách phòng."))));
export const setRoomOpen = open => tryAsk("open", { open });
/** Tổ bay + ghép tự do. Máy chủ đẩy "party" { party | null }, "queue" { n, need, wait, mode }, "matched" { room, role } */
const must = fb => r => (r.ok ? r : Promise.reject(new Error(r.err || fb)));
export const partyOpen = () => request("party").then(must("Chưa lập được tổ bay."));
export const partyJoin = code => request("pjoin", { code }).then(must("Không vào được tổ bay."));
export const partyLeave = () => request("pleave");
export const partyMode = mode => request("pmode", { mode }).then(must("Không đổi được chế độ."));
export const joinQueue = () => request("queue").then(must("Chưa tìm trận được."));
export const leaveQueue = () => request("unqueue");
export const onParty = fn => on("party", fn);
export const onQueue = fn => on("queue", fn);
/** Vừa nối lại máy chủ: tổ bay cũ đã mất (máy chủ gỡ người rớt mạng khỏi tổ) */
export const onReconnect = fn => on("hi", fn);
export const onMatched = fn => on("matched", fn);

/* Chat tổ / phòng, nhắn riêng bạn bè, mời bạn (máy chủ kiểm là bạn bè) */
export const sendChat = (ch, text) => request("chat", { ch, text }).then(must("Chưa gửi được."));
export const sendDm = (to, text) => request("dm", { to, text }).then(must("Chưa gửi được."));
export const inviteFriend = (to, kind) => request("invite", { to, kind }).then(must("Chưa mời được."));
export const onChat = fn => on("chat", fn);
export const onDm = fn => on("dm", fn);
export const onInvite = fn => on("invite", fn);
export const onPresence = fn => on("pres", fn);
export const onSocial = fn => on("social", fn);
export const onGuild = fn => on("guild", fn);

/** Nghe trạng thái phòng (phòng chờ + ván đấu) */
export function listenSkyMeta(roomId, cb) {
  const toState = m => ({ status: m.status, players: m.players, sky: m.sky, skycfg: m.skycfg, cfg: normCfg(m.skycfg), exped: m.exped ?? 0, open: m.open !== false, mm: !!m.mm, ranked: m.ranked ?? null });
  const lost = () => cb({ status: "lost", players: {}, sky: null, skycfg: null, cfg: normCfg(null) });
  if (lastMeta?.room === roomId) cb(toState(lastMeta));
  const offs = [
    on("meta", m => { if (m.room === roomId) cb(toState(m)); }),
    // nối lại sau khi rớt mạng mà máy chủ không còn giữ ghế (máy chủ khởi động lại, phòng đã xoá...)
    on("hi", m => { if (m.room !== roomId) lost(); }),
    on("kicked", lost),
  ];
  return () => offs.forEach(f => f());
}

/** Chủ phòng đổi 1 chỉ số trong phòng chờ */
export const setCfgField = (roomId, key, value) => tryAsk("cfg", { key, value });
export const setCfgAll = (roomId, cfg) => tryAsk("cfgAll", { cfg });
/** Đổi máy bay trong phòng chờ (máy chủ không cho hai người lấy trùng) */
export const pickShip = (roomId, role, ship) => tryAsk("ship", { ship });
export const setTeam = (roomId, role, team) => tryAsk("team", { team });
export const setTeamColor = (roomId, team, color) => tryAsk("teamColor", { team, color });
export const randomTeams = () => tryAsk("shuffle");
export const startMatch = () => tryAsk("start");

/** Còn ai đang online mà chưa bấm chơi lại */
export const notAgreed = (sky, players) => onlineRoles(players).filter(r => !sky?.again?.[r]);
/** Hết trận: xác nhận hoặc rút lại việc chơi lại. Đủ người thì máy chủ tự vào trận mới */
export const voteRematch = (roomId, role, yes) => tryAsk("vote", { yes });
/** Phòng ải vừa thắng: chọn / rút lại việc sang ải tiếp theo. Cả nhóm cùng chọn thì vào luôn */
export const voteNext = yes => tryAsk("vote", { yes, next: true });
/** Về phòng chờ (chủ phòng): cho người mới vào, dọn ghế của người đã thoát */
export const backToLobby = () => tryAsk("lobby");

/** Rời phòng: phòng chờ → nhả ghế; đang đấu → coi như bị hạ.
 *  Chờ một chút mới gửi: React (StrictMode) gỡ rồi gắn lại effect ngay lập tức, lúc đó holdSkyRoom huỷ việc rời */
let leaveTimer = 0;
export function leaveSkyRoom(roomId) {
  if (!roomId) return;
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => request("leave", { room: roomId }), 50);
}
export function holdSkyRoom() {
  clearTimeout(leaveTimer);
}
