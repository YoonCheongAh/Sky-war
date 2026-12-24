/* ─────────────────────────────────────────────
   Sky War: lưu trận đã xong vào MongoDB và cộng chỉ số cho tài khoản.
   Chỉ lưu trận có ít nhất một người đăng nhập. Cơ sở dữ liệu lỗi thì bỏ qua, game vẫn chạy.
───────────────────────────────────────────── */
import { ObjectId } from "mongodb";
import { summarize } from "../../src/SkyWar/skyWarStats.js";
import { teamOf } from "../../src/SkyWar/skyWarTeams.js";
import { users, matches } from "./db.js";

/** Gọi một lần khi trận chuyển sang matchEnd */
export async function recordMatch(room) {
  const sky = room.sky;
  const last = Object.keys(sky?.alive ?? {});
  const roles = [...new Set([...Object.keys(room.roster ?? {}).filter(r => room.players[r]), ...last])]; // kể cả người thoát từ ván trước
  const team = sky?.cfg?.mode === "team";
  const sideOf = role => (team ? (sky.teams?.[role] ?? teamOf(room.players, role)) : role);
  const rows = summarize(room.stats, sky.mid, roles);
  const players = rows.map(r => {
    const p = room.players[r.role];
    return {
      ...(p?.uid ? { uid: new ObjectId(p.uid) } : {}),
      name: p?.name ?? r.role, ship: sky.ships?.[r.role] ?? p?.ship ?? null, side: sideOf(r.role),
      won: !!sky.matchWinner && last.includes(r.role) && sideOf(r.role) === sky.matchWinner,
      kills: r.kills, deaths: r.deaths, assists: r.assists, dmg: r.dmg, acc: r.acc, title: r.title,
    };
  });
  if (!players.some(p => p.uid)) return false;
  const mc = matches(), uc = users();
  if (!mc || !uc) return false;
  const doc = {
    mid: sky.mid, room: room.id, at: new Date(), mode: team ? "team" : "solo", ...(room.ranked ? { ranked: room.ranked } : {}), map: sky.map,
    rounds: Object.values(sky.wins ?? {}).reduce((a, b) => a + b, 0), wins: sky.wins ?? {},
    winner: sky.matchWinner ?? null, players,
  };
  try {
    await mc.insertOne(doc);
    await uc.bulkWrite(players.filter(p => p.uid).map(p => ({
      updateOne: {
        filter: { _id: p.uid },
        update: { $inc: { "stats.matches": 1, "stats.wins": p.won ? 1 : 0, "stats.kills": p.kills, "stats.deaths": p.deaths } },
      },
    })), { ordered: false });
    return true;
  } catch (e) {
    console.error("[history] Không lưu được trận:", e.message);
    return false;
  }
}
