/* ─────────────────────────────────────────────
   Sky War: ải viễn chinh đánh cùng nhau (2–3 người) trên máy chủ.

   Đánh một mình thì trận chạy trên trình duyệt (SkyWarGame offline + vé ở progress.js).
   Đánh cùng nhau thì máy chủ chạy quái để cả nhóm thấy giống nhau và máy chủ tự cộng thưởng:
     - Phòng có room.exped = số ải. Cả nhóm phải đã mở ải đó. Người đã qua ải nhận thưởng mức chơi lại.
     - Số quái như ải một mình, quái trâu và đau hơn theo số người (coopMul / foeStats trong skyWarExpedition.js).
     - Bị hạ thì xem tiếp; quét sạch một đợt thì người bị hạ hồi sinh với nửa máu.
       Cả nhóm bị hạ cùng lúc là thua.
     - Quái rơi vật phẩm (người và quái thường/tinh anh đều nhặt được, trùm thì không),
       rơi mảnh sắt / mảnh trợ thủ: qua ải thì mỗi người nhận đủ số đã rơi.

   Trạng thái riêng: room.co = { foes, wave, clearAt, foeId, kills, loot, from, done }.
   Phần công khai nằm trong sky.exp (gửi qua meta) và gói "snap" (vị trí quái).
───────────────────────────────────────────── */
import { W, H, planeGap, activeItems, ITEM_TOUCH, COUNTDOWN_MS } from "../../src/SkyWar/skyWarPhysics.js";
import { getMap } from "../../src/SkyWar/skyWarMaps.js";
import { onlineRoles, assignShips, spawnOf } from "../../src/SkyWar/skyWarTeams.js";
import { normCfg } from "../../src/SkyWar/skyWarConfig.js";
import {
  stageOf, expeditionCfg, foeStats, coopWaves, WAVE_GAP_MS, FOE_BULLET_LIFE, FOE_MISSILE_LIFE, DROP_TYPES, DROP_MS,
  dropsItem, rollFoeLoot, COOP_MAX, canPlay, expSpots,
} from "../../src/SkyWar/skyWarExpedition.js";
import { makeFoe, makeTurrets, waveAlive, stepFoe, foeCanTake, foeTakeItem, foeAbsorb, foeHidden, foeShielded, pickTarget, takeSummons, hatchFrom } from "../../src/SkyWar/skyWarBots.js";
import { grantCoop } from "./progress.js";

export { COOP_MAX };
const ENTER_MS = 1500;
const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;

/** Cấu hình trận của ải n */
export const coopCfg = n => normCfg({ ...expeditionCfg(n), mode: "solo" });

/** Lý do chưa vào được: ải chưa mở với ai đó trong nhóm */
export function coopProblem(players, n) {
  if (!stageOf(n)) return "Không có ải này.";
  const roles = onlineRoles(players);
  if (!roles.length) return "Phòng chưa có ai.";
  const stuck = roles.filter(r => !canPlay(players[r].cleared ?? 0, n)).map(r => players[r].name);
  if (stuck.length) return `${stuck.join(", ")} chưa mở tới ải này.`;
  return null;
}

/** Ván ải mới: cả nhóm cùng một phe (đạn không trúng nhau), xuất phát bên trái */
export function coopSky(room, now, round = 1) {
  const n = room.exped;
  const cfg = coopCfg(n);
  const roles = onlineRoles(room.players);
  const k = Math.min(COOP_MAX, roles.length);
  return {
    round, first: round, mid: Math.floor(Math.random() * 1e9), cfg, map: stageOf(n).map, phase: "fight",
    startAt: now + COUNTDOWN_MS + ENTER_MS, seed: Math.floor(Math.random() * 1e9),
    alive: Object.fromEntries(roles.map(r => [r, true])), wins: {},
    ships: assignShips(room.players, cfg),
    teams: Object.fromEntries(roles.map(r => [r, "left"])),
    spots: expSpots(n, roles), // xuất phát quanh giữa màn, quái bay vào từ mép
    exp: { stage: n, k, wave: 0, waves: coopWaves(n, k).length, result: null },
  };
}

export function coopStart(room) {
  room.co = { foes: [], wave: -1, clearAt: null, foeId: 0, kills: 0, loot: { s: 0, h: 0 }, from: room.sky.startAt, done: false, dropId: 0 };
}

/** Chỗ quái sắp bay vào, gửi cho trình duyệt vẽ mũi tên cảnh báo: [x, y, góc, tinh anh, trùm] */
const warnOf = list => list.map(d => [r0(d.x), r0(d.y), Math.round(d.a * 100) / 100, d.f.elite ? 1 : 0, d.f.boss ? 1 : 0]);

/** Lúc đếm ngược: tạo sẵn đợt đầu để mũi tên cảnh báo hiện ngay từ 3-2-1 (như ải một mình).
 *  Trước đây đợt đầu tạo rồi tung ra cùng một nhịp nên không bao giờ có mũi tên. */
export function coopPrep(room) {
  const co = room.co;
  if (!co || co.done || co.wave >= 0 || co.next) return;
  const first = coopWaves(room.exped, room.sky.exp.k)[0];
  if (!first) return;
  co.next = [...first].map(code => makeOne(room, code));
  room.sky.exp = { ...room.sky.exp, warn: warnOf(co.next) };
  room.metaDirty = true;
}

const foeName = (room, key) => room.co?.foes.find(d => d.key === key)?.f.name ?? "Máy bay địch";
export const isFoeKey = key => typeof key === "string" && key.startsWith("f");
export const foeOf = (room, key) => room.co?.foes.find(d => d.key === key && d.alive) ?? null;
/** Thân quái để xét va chạm / đạn (giống máy bay, to theo scale) */
export const foeHull = d => ({ x: d.x, y: d.y, a: d.a, ship: d.ship, scale: d.scale, sh: 0 });

/** Tên dùng trong dòng tin (người hoặc quái) */
export const nameIn = (room, key) => room.players[key]?.name ?? (isFoeKey(key) ? foeName(room, key) : key);

function makeOne(room, code, summoned = false) {
  const co = room.co;
  const f = foeStats(code, room.exped, room.sky.exp.k);
  const d = makeFoe(f, co.foeId++, getMap(room.sky.map));
  d.key = `f${d.id}`;
  d.summoned = summoned;
  return d;
}
/** Tháp pháo của ải: mỗi đợt dựng lại đủ, không tính vào số quái phải hạ, không rơi mảnh */
function buildTurrets(room) {
  const co = room.co;
  co.foes = co.foes.filter(d => !d.f.fixed);
  for (const d of makeTurrets(getMap(room.sky.map), stageOf(room.exped).turrets ?? 0, foeStats("t", room.exped, room.sky.exp.k), () => co.foeId++)) {
    co.foes.push(Object.assign(d, { key: `f${d.id}`, summoned: true }));
  }
}
const r0 = v => Math.round(v);

/** Một quái trúng đạn / bị đâm. by: role người gây sát thương */
export function hitFoe(room, d, amt, by, now, crash = false) {
  if (!d.alive) return;
  d.hp -= foeAbsorb(d, amt, now, crash); // cú đâm: khiên của quái đỡ trọn
  d.flash = 1;
  if (d.hp > 0) return;
  d.alive = false;
  const co = room.co;
  const sky = room.sky;
  co.kills += 1;
  // lính trùm gọi ra không rơi mảnh
  const L = d.summoned ? { s: 0, h: 0 } : rollFoeLoot(d.f.code);
  co.loot.s += L.s;
  co.loot.h += L.h;
  room.broadcast({ t: "fkill", k: d.key, x: r1(d.x), y: r1(d.y), s: L.s, h: L.h, by, rd: sky.round });
  if (dropsItem(d.f)) {
    const it = {
      key: `fd${co.dropId++}`, x: Math.max(40, Math.min(W - 40, d.x)), y: Math.max(40, Math.min(H - 40, d.y)),
      type: DROP_TYPES[Math.floor(Math.random() * DROP_TYPES.length)], spawnAt: now, despawnAt: now + DROP_MS,
    };
    sky.drops = [...(sky.drops ?? []).filter(x => x.despawnAt > now), it];
  }
  room.metaDirty = true;
}

/** Hồi sinh người bị hạ với nửa máu (đầu mỗi đợt mới) */
function revive(room, now) {
  const sky = room.sky;
  for (const role of onlineRoles(room.players)) {
    const p = room.planes[role];
    if (!p || p.alive) continue;
    const s = spawnOf(sky, role);
    Object.assign(p, { alive: true, hp: Math.max(1, Math.round(p.cfg.hp / 2)), x: s.x, y: s.y, a: s.a, vx: 0, vy: 0, hist: [], stateAt: now, shieldHp: 0, shieldUntil: 0,
      zoneTick: now + 1000, lavaTick: now + 150, laserTick: now }); // nhịp mất máu tính lại từ đầu, không trừ bù cho lúc đang bị hạ
    sky.alive[role] = true;
    room.broadcast({ t: "revive", r: role, x: s.x, y: s.y, a: s.a, hp: p.hp, rd: sky.round });
    room.feed(`${room.players[role]?.name ?? role} hồi sinh`);
    room.metaDirty = true;
  }
}

/** Một người bị hạ: cả nhóm bị hạ thì thua */
export function coopDeath(room, role, now) {
  const sky = room.sky;
  if (!sky.alive?.[role]) return;
  sky.alive[role] = false;
  room.metaDirty = true;
  if (!Object.values(sky.alive).some(Boolean)) finish(room, false, now);
}

function finish(room, won, now) {
  const co = room.co;
  const sky = room.sky;
  if (co.done) return;
  co.done = true;
  room.bullets = room.bullets.filter(b => !isFoeKey(b.r));
  sky.phase = "matchEnd";
  sky.matchWinner = won ? "left" : null;
  sky.endAt = now;
  sky.exp = { ...sky.exp, result: { won, ms: Math.max(0, now - co.from), kills: co.kills, scrap: co.loot.s, shards: co.loot.h, rewards: {} } };
  room.metaDirty = true;
  if (!won) return;
  // mỗi người nhận thưởng theo tiến độ của mình (đã qua ải → mức chơi lại)
  const mid = sky.mid;
  for (const role of Object.keys(sky.teams)) {
    const p = room.players[role];
    if (!p?.uid) continue;
    grantCoop(p.uid, { stage: room.exped, loot: { scrap: co.loot.s, shards: co.loot.h }, ship: sky.ships?.[role] ?? p.ship ?? 4 }, now)
      .then(({ reward, cleared }) => {
        p.cleared = cleared;
        for (const c of room.conns.values()) if (c.user?.id === p.uid) c.user.cleared = cleared;
        if (room.sky?.mid !== mid) return;
        room.sky.exp.result.rewards = { ...room.sky.exp.result.rewards, [role]: reward };
        room.metaDirty = true;
      })
      .catch(e => {
        if (room.sky?.mid !== mid) return;
        room.sky.exp.result.rewards = { ...room.sky.exp.result.rewards, [role]: { error: e?.message || "Không cộng được thưởng." } };
        room.metaDirty = true;
      });
  }
}

/** Một nhịp quái. ctx: hàm của match.js (để không phụ thuộc vòng) */
export function coopTick(room, now, dt, { vanished, hull, damage, crashDmg }) {
  const co = room.co;
  const sky = room.sky;
  if (!co || co.done) return;
  const map = getMap(sky.map);
  const waves = coopWaves(room.exped, sky.exp.k);
  const planes = Object.values(room.planes);

  /* đợt: hạ hết thì chờ một chút rồi đợt sau bay vào; hết đợt cuối là qua ải */
  co.foes = co.foes.filter(d => d.alive);
  if (!waveAlive(co.foes)) {
    co.clearAt ??= co.wave < 0 ? now - WAVE_GAP_MS : now;
    // đợt sau tính sẵn lúc dọn xong đợt trước; chỗ bay vào gửi cho mọi người để hiện mũi tên cảnh báo
    if (!co.next && co.wave + 1 < waves.length) {
      co.next = [...waves[co.wave + 1]].map(code => makeOne(room, code));
      sky.exp = { ...sky.exp, warn: warnOf(co.next) };
      room.metaDirty = true;
    }
    if (now - co.clearAt >= WAVE_GAP_MS) {
      if (co.wave + 1 < waves.length) {
        co.wave += 1;
        co.clearAt = null;
        if (co.wave > 0) revive(room, now);
        buildTurrets(room);
        co.foes.push(...co.next);
        co.next = null;
        sky.exp = { ...sky.exp, wave: co.wave, waveAt: now, warn: null };
        room.metaDirty = true;
      } else if (planes.some(p => p.alive)) {
        finish(room, true, now);
        return;
      }
    }
  }

  /* quái bay, bắn */
  const targets = planes.map(p => ({ role: p.role, x: p.x, y: p.y, alive: p.alive, hidden: vanished(p, now) }));
  const loose = activeItems(sky, now); // vật phẩm quái có thể đi nhặt
  const lasers = stageOf(room.exped).lasers ?? 0, hold = !waveAlive(co.foes); // giữa hai đợt tháp pháo ngừng bắn
  for (const d of [...co.foes]) {
    const target = pickTarget(d, targets);
    const shots = stepFoe(d, { map, target, others: co.foes, items: loose, dt, now, t0: sky.startAt, lasers, hold });
    if (d.used) { room.broadcast({ t: "fuse", r: d.key, type: d.used, rd: sky.round }); d.used = null; }
    for (const sh of shots) {
      const b = sh.homing
        ? { id: ++room.bid, r: d.key, m: 1, tg: target?.role ?? null, x: sh.x, y: sh.y, a: sh.a, v: sh.v, life: FOE_MISSILE_LIFE, dmg: sh.dmg, swap: 0, lag: 0 }
        : { id: ++room.bid, r: d.key, px: sh.x, py: sh.y, x: sh.x, y: sh.y, a: sh.a, v: sh.v, life: FOE_BULLET_LIFE, dmg: sh.dmg, lag: 0, big: sh.big ? 1 : 0, sn: sh.sn ? 1 : 0, fl: sh.fl ?? 0, ...(sh.boom != null ? { boom: sh.boom, kids: sh.kids } : {}) };
      b.foe = 1;
      room.bullets.push(b);
      room.broadcast({ t: "shot", r: d.key, x: r1(b.x), y: r1(b.y), a: r3(b.a), at: now, rd: sky.round, id: b.id, fo: 1, v: Math.round(b.v), ...(b.m ? { m: 1, tg: b.tg } : {}), ...(b.big ? { big: 1 } : {}), ...(b.sn ? { sn: 1 } : {}), ...(b.fl ? { fl: b.fl } : {}), ...(b.boom != null ? { bo: b.boom } : {}) });
    }
    if (d.summon > 0) { // trùm gọi thêm lính (Thiết Ưng: tối đa 3 con, chui ra từ thân)
      const codes = takeSummons(d, co.foes);
      codes.forEach((code, i) => co.foes.push(hatchFrom(makeOne(room, code, true), d, i, codes.length)));
    }
  }

  /* quái nhặt vật phẩm (trùm thì không) */
  for (const it of activeItems(sky, now)) {
    const d = co.foes.find(q => foeCanTake(q) && Math.hypot(q.x - it.x, q.y - it.y) < ITEM_TOUCH + 18 * q.scale);
    if (!d) continue;
    sky.taken = { ...sky.taken, [it.key]: d.key };
    foeTakeItem(d, it.type, now);
    room.broadcast({ t: "pick", r: d.key, key: it.key, type: it.type, rd: sky.round });
    room.metaDirty = true;
  }

  /* người đâm vào quái: cả hai mất máu va chạm */
  for (const p of planes) {
    if (!p.alive) continue;
    for (const d of co.foes) {
      if (!d.alive || d.f.fixed) continue; // tháp pháo nằm dưới đất: bay qua được
      const gap = planeGap(hull(p, now), foeHull(d));
      if (!room.crash.detect(`${p.role}|${d.key}`, gap, now)) continue;
      const dx = p.x - d.x, dy = p.y - d.y, dist = Math.hypot(dx, dy) || 1;
      p.vx = (dx / dist) * p.cfg.speed; p.vy = (dy / dist) * p.cfg.speed;
      p.pushUntil = now + 700;
      const sa = p.shieldHp > 0 && now < p.shieldUntil ? 1 : 0;
      room.broadcast({ t: "crash", a: p.role, b: d.key, x: r1((p.x + d.x) / 2), y: r1((p.y + d.y) / 2), rd: sky.round, hit: 1, va: [r1(p.vx), r1(p.vy)], vb: [0, 0], sa, sb: 0 });
      hitFoe(room, d, d.f.ram ? 9999 : crashDmg, p.role, now, true); // drone cảm tử đâm trúng thì nổ
      // khiên đỡ trọn cú đâm vào quái (damage trong match.js), trước đây máy chủ bỏ qua khiên
      damage(room, p, crashDmg, `crash:${d.key}`);
    }
  }
}

/** Vị trí quái gửi kèm gói "snap": [id, mã, x, y, góc, máu, máu tối đa, sprite, cờ (1 khiên, 2 tàng hình, 4 đang bay vào, 8 xạ thủ đang ngắm)] */
export function foesSnap(room, now) {
  const co = room.co;
  if (!co) return null;
  return {
    f: co.foes.filter(d => d.alive).map(d => [d.id, d.f.code, r1(d.x), r1(d.y), r3(d.a), Math.round(d.hp), d.maxHp, d.ship,
      (foeShielded(d, now) ? 1 : 0) | (foeHidden(d, now) ? 2 : 0) | (d.phase === "in" ? 4 : 0) | (d.charge > 0 ? 8 : 0) | (d.warm ? 16 : 0)]),
    x: { sc: co.loot.s, sh: co.loot.h, kl: co.kills },
  };
}
