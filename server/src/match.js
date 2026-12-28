/* ─────────────────────────────────────────────
   Sky War: mô phỏng trận đấu trên máy chủ (nguồn sự thật duy nhất).

   Trình duyệt tự bay máy bay của mình rồi gửi vị trí lên ~20 lần/giây;
   máy chủ kiểm tra tốc độ (không cho bay nhanh hơn chỉ số) và kéo lại nếu sai.
   Mọi thứ còn lại do máy chủ quyết: bắn được hay không, đạn trúng ai, máu,
   khiên, vật phẩm, đâm nhau, bo, chết, thắng ván, thống kê.

   Luật vật lý dùng chung file với trình duyệt (src/SkyWar/skyWarPhysics.js...)
   nên hai bên tính giống hệt nhau.
───────────────────────────────────────────── */
import {
  W, H, PLANE_R, BULLET_LIFE, RAPID_MULT, TRIPLE_SPREAD, MUZZLE, BULLET_R, ITEM_TOUCH, STEALTH_FADE, RETARGET_S, ITEM_BOOST_MS,
  COUNTDOWN_MS, RESTART_MS, ROUND_END_MS,
  pathBlocked, planeGap, planeTouches, terrainHit, activeItems, missileAvoids,
} from "../../src/SkyWar/skyWarPhysics.js";
import { getMap, resolveMap } from "../../src/SkyWar/skyWarMaps.js";
import {
  TEAM_IDS, onlineRoles, teamOf, startProblem, assignShips, applyDeath, randomSpawns, spawnOf, shipIn, sameTeam, isAlly,
} from "../../src/SkyWar/skyWarTeams.js";
import { normCfg, ammoCap } from "../../src/SkyWar/skyWarConfig.js";
import { planeCfg } from "../../src/SkyWar/skyWarHangar.js";
import { zoneAt, outsideZone } from "../../src/SkyWar/skyWarZone.js";
import { burningVent, windMax, VENT, LASER, laserHit } from "../../src/SkyWar/skyWarHazards.js";
import { stageOf, FOE_BULLET_LIFE } from "../../src/SkyWar/skyWarExpedition.js";
import { MISSILE_SPEED, MISSILE_R, pickLock, closerTarget, steerMissile } from "../../src/SkyWar/skyWarMissile.js";
import { makeCrashBook } from "../../src/SkyWar/skyWarCrash.js";
import { newTally, bump, recordDeath } from "../../src/SkyWar/skyWarStats.js";
import { EMOTES, EMOTE_GAP_MS } from "../../src/SkyWar/skyWarEmotes.js";
import { coopSky, coopStart, coopPrep, coopTick, coopDeath, coopProblem, hitFoe, foeOf, foeHull, isFoeKey, nameIn, foesSnap, coopCfg } from "./coop.js";
import { foeHidden, boomKids } from "../../src/SkyWar/skyWarBots.js";
import { SEEN_MS, angleLerp } from "../../src/SkyWar/skyWarInterp.js";

export { COUNTDOWN_MS, RESTART_MS, ROUND_END_MS };

const MAX_LAG_MS = 150;     // bù trễ mạng cho người bắn tối đa chừng này
const SPEED_SLACK = 1.35;   // cho phép nhanh hơn chỉ số một chút vì gói tin đến không đều
const PUSH_MS = 700;        // vừa bị đâm bật ra: được bay nhanh hơn trong lúc này
const HIST_MS = 400;        // giữ lịch sử vị trí để bù trễ khi xét đạn trúng
const NEAR_ORIGIN = 60;     // đạn phải xuất phát gần máy bay (px)

const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;
const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);
const newMatchId = () => Math.floor(Math.random() * 1e9);

/* ── Tạo ván ── */
const sidesFor = (roles, cfg) => (cfg?.mode === "team" ? TEAM_IDS : roles);

export function freshSky(players, round, wins, cfg, prevMap, now, mid = newMatchId(), first = round) {
  const c = normCfg(cfg);
  const roles = onlineRoles(players);
  return {
    round,
    first,
    mid,
    cfg: c,
    map: resolveMap(c.map, prevMap),
    phase: "fight",
    startAt: now + COUNTDOWN_MS,
    seed: Math.floor(Math.random() * 1e9),
    alive: Object.fromEntries(roles.map(r => [r, true])),
    wins: Object.fromEntries(sidesFor(roles, c).map(s => [s, 0]).concat(Object.entries(wins ?? {}))),
    ships: assignShips(players, c),
    ...(c.mode === "team" ? { teams: Object.fromEntries(roles.map(r => [r, teamOf(players, r)])) } : { spawns: randomSpawns(roles) }),
  };
}

/** Bắt đầu trận mới từ phòng chờ */
const ENTER_MS = 1500; // ván đầu: thêm thời gian chuyển từ phòng chờ sang màn trận, để vẫn thấy đủ 3, 2, 1
/** Ai vào trận này (ghế → tài khoản), chốt lúc bắt đầu để người thoát / đăng xuất giữa trận vẫn bị tính rank */
const rosterOf = players => Object.fromEntries(onlineRoles(players).map(r => [r, players[r].uid ?? null]));
export function startMatch(room, now) {
  room.roster = rosterOf(room.players);
  if (room.exped) { // ải viễn chinh đánh cùng nhau
    room.sky = coopSky(room, now);
    room.stats = {};
    room.round = null;
    coopStart(room);
    return;
  }
  room.sky = freshSky(room.players, 1, undefined, room.cfg, null, now);
  room.sky.startAt += ENTER_MS;
  room.stats = {};
  room.round = null;
}

/** Còn ai đang online mà chưa bấm chơi lại */
export const notAgreed = (sky, players) => onlineRoles(players).filter(r => !sky?.again?.[r]);

function nextRound(room, now) {
  const { sky, players } = room;
  if (startProblem(players, sky.cfg)) {
    // Chỉ còn một bên (hoặc không còn ai) → bên còn lại, không thì bên nhiều ván thắng nhất, vô địch
    const roles = onlineRoles(players);
    const wins = sky.wins || {};
    const left = roles[0] && (sky.cfg?.mode === "team" ? teamOf(players, roles[0]) : roles[0]);
    const best = left ?? Object.keys(wins).sort((a, b) => (wins[b] ?? 0) - (wins[a] ?? 0))[0] ?? null;
    room.sky = { ...sky, phase: "matchEnd", matchWinner: best, endAt: now };
  } else {
    room.sky = freshSky(players, sky.round + 1, sky.wins, sky.cfg, sky.map, now, sky.mid ?? null, sky.first ?? 1);
  }
  room.metaDirty = true;
}

function rematch(room, now) {
  const { sky, players } = room;
  if (room.exped) {
    room.sky = coopSky(room, now, (sky.round ?? 0) + 1);
    room.stats = {};
    coopStart(room);
    room.metaDirty = true;
    return;
  }
  room.roster = rosterOf(players);
  const next = freshSky(players, (sky.round ?? 0) + 1, undefined, sky.cfg, sky.map, now);
  room.sky = { ...next, was: sky.wins ?? null, startAt: next.startAt + RESTART_MS };
  room.stats = {};
  room.metaDirty = true;
  room.statsDirty = true;
}

/** Xác nhận / rút lại việc chơi lại (chỉ khi hết trận). next: phòng ải vừa thắng, muốn sang ải tiếp theo.
 *  Trả về lời báo lỗi, hoặc null */
export function voteRematch(room, role, yes, next = false) {
  const sky = room.sky;
  if (sky?.phase !== "matchEnd") return null;
  if (yes && next) {
    if (!room.exped || !sky.exp?.result?.won) return "Qua ải này rồi mới sang ải tiếp theo được.";
    const problem = coopProblem(room.players, room.exped + 1); // cũng chặn lúc thưởng của ai đó chưa kịp cộng
    if (problem) return problem;
  }
  const again = { ...sky.again };
  if (yes) again[role] = next ? "next" : true; else delete again[role];
  room.sky = { ...sky, again };
  room.metaDirty = true;
  return null;
}

/** Phòng ải hết trận: mọi người còn trong phòng cùng chọn một việc (đánh lại / ải tiếp theo) thì vào luôn */
function coopAgain(room, now) {
  const picks = new Set(onlineRoles(room.players).map(r => room.sky.again?.[r]));
  if (picks.size !== 1 || picks.has(undefined)) return;
  const n = room.exped + (picks.has("next") ? 1 : 0);
  if (coopProblem(room.players, n)) return;
  room.exped = n;
  room.cfg = coopCfg(n);
  rematch(room, now);
}

/* ── Máy bay ── */
function makePlane(room, role) {
  const { sky, players } = room;
  const ship = shipIn(sky, players, role);
  const cfg = planeCfg(sky.cfg, ship, players[role]?.gear); // kiểu máy bay + cấp máy bay + trợ thủ
  const s = spawnOf(sky, role);
  return {
    role, ship, cfg, x: s.x, y: s.y, vx: 0, vy: 0, a: s.a, hp: cfg.hp, alive: !!sky.alive?.[role],
    ammo: cfg.ammoStart, credit: 1, creditAt: sky.startAt,
    rapidUntil: 0, tripleUntil: 0, shieldUntil: 0, shieldHp: 0, missileUntil: 0, stealthUntil: 0, stealthAt: 0,
    em: null, hurtBy: new Set(), zoneTick: 0, stateAt: sky.startAt, pushUntil: 0, hist: [],
  };
}

function startRound(room) {
  room.round = room.sky.round;
  room.planes = {};
  for (const role of Object.keys(room.sky.alive || {})) room.planes[role] = makePlane(room, role);
  room.bullets = [];
  room.crash = makeCrashBook();
}

const shieldOn = (p, now) => p.shieldHp > 0 && now < p.shieldUntil;
const stealthOn = (p, now) => now < p.stealthUntil;
/** Tàng hình hẳn (qua lúc mờ dần): tên lửa không khoá được */
const vanished = (p, now) => stealthOn(p, now) && now >= p.stealthAt + STEALTH_FADE * 1000;
const hull = (p, now) => ({ x: p.x, y: p.y, a: p.a, ship: p.ship, sh: shieldOn(p, now) ? 1 : 0 });

/** Vị trí lúc `t` (đã qua), để xét đạn theo đúng cái người bắn nhìn thấy */
function poseAt(p, t) {
  for (let i = p.hist.length - 1; i >= 0; i--) {
    const h = p.hist[i], n = p.hist[i + 1];
    if (h.t > t) continue;
    if (!n) return h;
    const k = (t - h.t) / Math.max(1, n.t - h.t); // nối giữa hai mẫu như trình duyệt vẽ
    return { x: h.x + (n.x - h.x) * k, y: h.y + (n.y - h.y) * k, a: angleLerp(h.a, n.a, k) };
  }
  return null;
}

export function statOf(room, role) {
  const mid = room.sky?.mid ?? null;
  if (room.stats[role]?.mid !== mid) room.stats[role] = newTally(mid);
  room.statsDirty = true;
  return room.stats[role];
}

/* ── Sát thương, chết ── */
function breakShield(p, now) {
  p.shieldEnd = now;
  p.shieldUntil = 0;
  p.shieldHp = 0;
}

function damage(room, p, amt, by, weapon) {
  if (!p.alive) return;
  const now = room.now;
  const sky = room.sky;
  const tally = statOf(room, p.role);
  tally.taken += Math.min(amt, p.hp + (shieldOn(p, now) ? p.shieldHp : 0));
  // Khiên chỉ hút sát thương ĐẠN (va chạm xử lý riêng): hết độ bền thì vỡ, phần dư trừ vào máu
  const isCrash = by.startsWith("crash:");
  const env = by === "zone" || by === "lava" || by === "laser"; // bo, dung nham, laser của bản đồ: khiên không đỡ, không ai được tính hạ
  const isBullet = !isCrash && !env;
  // đâm vào quái (ải đánh cùng nhau): khiên đỡ trọn cú đâm, trừ độ bền, hết thì vỡ
  if (isCrash && isFoeKey(by.slice(6)) && shieldOn(p, now)) {
    p.shieldHp -= amt;
    if (p.shieldHp <= 0) breakShield(p, now);
    return;
  }
  if (isBullet && shieldOn(p, now)) {
    const absorbed = Math.min(p.shieldHp, amt);
    p.shieldHp -= absorbed;
    amt -= absorbed;
    if (p.shieldHp <= 0) breakShield(p, now);
    if (amt <= 0) return;
  }
  const foe = isCrash ? by.slice(6) : by;
  if (!env && !sameTeam(sky, p.role, foe)) p.hurtBy.add(foe);
  p.hp = Math.max(0, p.hp - amt);
  if (p.hp > 0) return;

  p.alive = false;
  if (by === "zone") tally.zone += 1;
  recordDeath(tally, sky.round, !env && !sameTeam(sky, p.role, foe) ? foe : null, p.hurtBy);
  const name = r => nameIn(room, r);
  const me = name(p.role);
  room.feed(by === "zone" ? `${me} chết ngoài bo`
    : by === "lava" ? `${me} rơi vào dung nham`
    : by === "laser" ? `${me} bị tia laser cắt trúng`
    : isCrash ? `${me} đâm vào ${sameTeam(sky, p.role, foe) ? "đồng đội " : ""}${name(foe)}`
    : `${name(by)} ${sameTeam(sky, p.role, by) ? "bắn nhầm đồng đội" : weapon === "missile" ? "phóng tên lửa hạ" : "bắn hạ"} ${me}`);
  kill(room, p.role, isCrash);
}

/** Đánh dấu một máy bay bị hạ trên sky; luật chốt ván nằm ở applyDeath */
function kill(room, role, byCrash = false) {
  if (room.exped) return coopDeath(room, role, room.now); // ải: cả nhóm bị hạ mới thua
  if (applyDeath(room.sky, role, room.sky.round, byCrash, room.now)) room.metaDirty = true;
}

/** Người chơi rời trận / mất kết nối giữa ván */
export function dropOut(room, role, now) {
  const sky = room.sky;
  if (!sky || sky.phase !== "fight" || !sky.alive?.[role]) return;
  room.now = now;
  const p = room.planes?.[role];
  if (p) p.alive = false;
  room.feed(`${room.players[role]?.name ?? role} mất kết nối`);
  kill(room, role);
}

/* ── Tin từ trình duyệt ── */
const fighting = (room, now, rd) => room.sky?.phase === "fight" && now >= room.sky.startAt && rd === room.sky.round && room.round === rd;

/** Vị trí máy bay do trình duyệt gửi: nhận nếu không nhanh hơn chỉ số, không thì kéo lại */
export function onState(room, role, m, now, conn) {
  if (!fighting(room, now, m.rd)) return;
  const p = room.planes[role];
  if (!p?.alive) return;
  const x = num(m.x), y = num(m.y), a = num(m.a);
  if (x === null || y === null || a === null) return;
  const dt = Math.min(0.5, Math.max(0, (now - (p.stateAt || now)) / 1000));
  const gust = windMax(getMap(room.sky.map)); // luồng gió đẩy thêm
  // Quãng đường được phép là một hũ đầy dần theo thời gian (tối đa nửa giây bay): gói tin đến dồn cục không bị kéo lại,
  // mà gửi thật nhiều tin mỗi giây cũng không bay nhanh hơn (trước cộng dư 25px cho MỖI tin nên gửi dồn là bay rất nhanh)
  const rate = p.cfg.speed * SPEED_SLACK + gust + (now < p.pushUntil ? 450 : 0);
  const max = Math.min(rate * 0.5 + 25, (p.room ?? 25) + rate * dt);
  let nx = Math.max(PLANE_R, Math.min(W - PLANE_R, x));
  let ny = Math.max(PLANE_R, Math.min(H - PLANE_R, y));
  const d = Math.hypot(nx - p.x, ny - p.y);
  let fixed = false;
  if (p.stateAt && d > max) { // bay nhanh quá → chỉ cho đi tối đa max, báo trình duyệt kéo lại
    nx = p.x + ((nx - p.x) / d) * max;
    ny = p.y + ((ny - p.y) / d) * max;
    fixed = true;
  }
  if (terrainHit(getMap(room.sky.map), nx, ny, 0)) { nx = p.x; ny = p.y; fixed = true; } // tâm máy bay nằm trong núi
  p.room = max - Math.hypot(nx - p.x, ny - p.y);
  p.x = nx; p.y = ny; p.a = a;
  const sp = Math.hypot(num(m.vx) ?? 0, num(m.vy) ?? 0);
  const cap = p.cfg.speed * SPEED_SLACK + gust + (now < p.pushUntil ? 450 : 0);
  const k = sp > cap ? cap / sp : 1;
  p.vx = (num(m.vx) ?? 0) * k; p.vy = (num(m.vy) ?? 0) * k;
  p.stateAt = now;
  p.hist.push({ t: now, x: p.x, y: p.y, a: p.a });
  while (p.hist.length && p.hist[0].t < now - HIST_MS) p.hist.shift();
  if (fixed) conn.send({ t: "fix", x: r1(p.x), y: r1(p.y), vx: r1(p.vx), vy: r1(p.vy), rd: room.sky.round });
}

/** Bóp cò (đạn thường). n: số thứ tự lần bắn, để trình duyệt biết đã trừ đạn tới đâu */
export function onFire(room, role, m, now, lag) {
  if (Number.isInteger(m.n)) room.fs[role] = Math.max(room.fs[role] ?? 0, m.n);
  if (!fighting(room, now, m.rd)) return;
  const p = room.planes[role];
  if (!p?.alive) return;
  // Hũ "lượt bắn" đầy dần theo tốc độ bắn: gói tin đến dồn cục vẫn không bắn nhanh hơn chỉ số
  const interval = (1000 / p.cfg.fireRate) * (now < p.rapidUntil ? RAPID_MULT : 1);
  p.credit = Math.min(1.5, p.credit + Math.max(0, now - p.creditAt) / interval);
  p.creditAt = now;
  if (p.credit < 0.9) return;
  const unlimited = p.cfg.ammoStart === 0;
  if (!unlimited && p.ammo <= 0) return;
  p.credit -= 1;
  if (!unlimited) p.ammo -= 1;
  const a = num(m.a) ?? p.a;
  let ox = num(m.x) ?? p.x, oy = num(m.y) ?? p.y;
  if (Math.hypot(ox - p.x, oy - p.y) > NEAR_ORIGIN) { ox = p.x; oy = p.y; }
  const age = Math.min(lag, MAX_LAG_MS) / 1000; // đạn đã bay được chừng này bên máy người bắn
  const angles = now < p.tripleUntil ? [a - TRIPLE_SPREAD, a, a + TRIPLE_SPREAD] : [a];
  for (const ang of angles) {
    const c = Math.cos(ang), s = Math.sin(ang), v = p.cfg.bulletSpeed;
    const mx = ox + c * MUZZLE, my = oy + s * MUZZLE;
    const b = { id: ++room.bid, r: role, px: ox, py: oy, x: mx + c * v * age, y: my + s * v * age, a: ang, v, life: BULLET_LIFE - age, dmg: p.cfg.bulletDmg, seen: SEEN_MS };
    room.bullets.push(b);
    room.broadcast({ t: "shot", r: role, x: r1(mx), y: r1(my), a: r3(ang), at: now - age * 1000, rd: room.sky.round, id: b.id }, role);
  }
  statOf(room, role).shots += angles.length;
}

/** Danh sách kẻ địch tên lửa của `owner` khoá được: [[role, plane]] */
function lockable(room, owner, now) {
  const out = Object.values(room.planes)
    .filter(p => p.role !== owner && p.alive && !vanished(p, now) && !sameTeam(room.sky, owner, p.role))
    .map(p => [p.role, p]);
  // ải: tên lửa người chơi khoá quái (quái tàng hình thì không)
  if (room.co && !isFoeKey(owner)) for (const d of room.co.foes) if (d.alive && !d.f.fixed && !foeHidden(d, now)) out.push([d.key, d]);
  return out;
}
function targetPos(room, key, now) {
  if (isFoeKey(key)) { const d = foeOf(room, key); return d && !foeHidden(d, now) ? d : null; }
  const p = room.planes[key];
  return p?.alive && !vanished(p, now) ? p : null;
}

export function onMissile(room, role, m, now) {
  if (!fighting(room, now, m.rd)) return;
  const p = room.planes[role];
  if (!p?.alive || now >= p.missileUntil) return;
  p.missileUntil = 0;
  const tg = pickLock(p, lockable(room, role, now));
  const c = Math.cos(p.a), s = Math.sin(p.a);
  const b = {
    id: ++room.bid, r: role, m: 1, tg, px: p.x, py: p.y, x: p.x + c * MUZZLE, y: p.y + s * MUZZLE, a: p.a,
    v: MISSILE_SPEED, life: room.sky.cfg.missileLife, dmg: p.cfg.missileDmg, swap: 0,
  };
  room.bullets.push(b);
  room.broadcast({ t: "shot", r: role, x: r1(b.x), y: r1(b.y), a: r3(b.a), at: now, rd: room.sky.round, m: 1, tg, id: b.id });
}

export function onEmote(room, role, m, now) {
  const p = room.planes?.[role];
  const k = m.k;
  if (!p?.alive || !Number.isInteger(k) || k < 1 || k > EMOTES.length) return;
  if (stealthOn(p, now) || now - (p.em?.t ?? 0) < EMOTE_GAP_MS) return; // đang tàng hình mà hiện mặt lên thì lộ chỗ
  p.em = { k, t: now };
}

/* ── Vật phẩm ── */
function pick(room, p, it, now) {
  const sky = room.sky;
  sky.taken = { ...sky.taken, [it.key]: p.role };
  room.metaDirty = true;
  statOf(room, p.role).items += 1;
  const cfg = p.cfg;
  if (it.type === "heal") p.hp = Math.min(cfg.hp, p.hp + cfg.healAmt);
  if (it.type === "ammo") p.ammo = Math.min(ammoCap(cfg), p.ammo + cfg.ammoPick);
  if (it.type === "rapid") p.rapidUntil = now + ITEM_BOOST_MS;
  if (it.type === "triple") p.tripleUntil = now + ITEM_BOOST_MS;
  if (it.type === "shield") { p.shieldUntil = now + cfg.shieldTime * 1000; p.shieldHp = cfg.shieldHp; }
  if (it.type === "missile") p.missileUntil = now + cfg.missileTime * 1000;
  if (it.type === "stealth") { p.stealthAt = now; p.stealthUntil = now + (STEALTH_FADE + cfg.stealthTime) * 1000; p.em = null; }
  room.broadcast({ t: "pick", r: p.role, key: it.key, type: it.type, rd: sky.round });
}

/* ── Một nhịp của trận ── */
export function tick(room, now, dt) {
  room.now = now;
  const sky = room.sky;
  if (!sky) return;
  if (room.round !== sky.round) startRound(room);
  if (sky.phase === "fight") {
    if (now >= sky.startAt) {
      fight(room, now, dt);
      if (room.co && room.sky.phase === "fight") coopTick(room, now, dt, { vanished, hull, damage, crashDmg: sky.cfg.collideDmg });
    } else if (room.co) coopPrep(room); // đếm ngược: tạo sẵn đợt đầu cho mũi tên cảnh báo
  } else if (sky.phase === "roundEnd") {
    if (now >= (sky.endAt ?? 0) + ROUND_END_MS) nextRound(room, now);
  } else if (sky.phase === "matchEnd") {
    if (room.exped) coopAgain(room, now);
    else if (!startProblem(room.players, sky.cfg) && !notAgreed(sky, room.players).length) rematch(room, now);
  }
}

function fight(room, now, dt) {
  const sky = room.sky;
  const map = getMap(sky.map);
  const zone = zoneAt(sky, now);
  const planes = Object.values(room.planes);
  const lasers = room.exped ? stageOf(room.exped)?.lasers ?? 0 : undefined; // ải: số máy theo ải, ngoài ải theo bản đồ

  for (const p of planes) {
    if (!p.alive) continue;
    if (p.shieldUntil && now >= p.shieldUntil) { p.shieldEnd = p.shieldUntil; p.shieldUntil = 0; p.shieldHp = 0; }
    /* Ngoài bo: mất máu mỗi giây, khiên không đỡ. Ra khỏi bo được 1 giây mới bắt đầu mất */
    if (!outsideZone(zone, p.x, p.y)) p.zoneTick = now + 1000;
    else while (p.alive && now >= p.zoneTick) { p.zoneTick += 1000; damage(room, p, p.cfg.zoneDmg, "zone"); }
    /* Miệng núi lửa đang phun (nhịp tính từ sky.startAt, trình duyệt vẽ theo cùng nhịp) */
    if (!map.vents || !burningVent(map, now - sky.startAt, p.x, p.y, 8)) p.lavaTick = now + 150;
    else while (p.alive && now >= (p.lavaTick ??= now + 150)) { p.lavaTick += VENT.tick; damage(room, p, VENT.dmg, "lava"); }
    /* Tia laser của bản đồ (cùng cách tính nhịp) */
    if (map.lasers) {
      if (!laserHit(map, lasers, now - sky.startAt, p.x, p.y, 12)) p.laserTick = Math.max(p.laserTick ?? 0, now);
      else while (p.alive && now >= p.laserTick) { p.laserTick += LASER.tick; damage(room, p, LASER.dmg, "laser"); }
    }
  }

  /* Nhặt vật phẩm */
  for (const it of activeItems(sky, now)) {
    const p = planes.find(q => q.alive && planeTouches({ ...hull(q, now), sh: 0 }, it.x, it.y, it.x, it.y, ITEM_TOUCH));
    if (p) pick(room, p, it, now);
  }

  /* Hai máy bay đâm nhau. Đồng đội chỉ đẩy nhau ra (trình duyệt tự làm) */
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      const a = planes[i], b = planes[j];
      if (!a.alive || !b.alive || sky.phase !== "fight") continue;
      const gap = planeGap(hull(a, now), hull(b, now));
      if (isAlly(sky, a.role, b.role) || !room.crash.detect(`${a.role}|${b.role}`, gap, now)) continue;
      const dx = a.x - b.x, dy = a.y - b.y, dist = Math.hypot(dx, dy);
      const nx = dist ? dx / dist : 1, ny = dist ? dy / dist : 0;
      a.vx = nx * a.cfg.speed; a.vy = ny * a.cfg.speed;
      b.vx = -nx * b.cfg.speed; b.vy = -ny * b.cfg.speed;
      a.pushUntil = b.pushUntil = now + PUSH_MS;
      const dmg = sky.cfg.collideDmg;
      const shielded = { [a.role]: shieldOn(a, now), [b.role]: shieldOn(b, now) };
      room.broadcast({
        t: "crash", a: a.role, b: b.role, x: r1((a.x + b.x) / 2), y: r1((a.y + b.y) / 2), rd: sky.round, hit: dmg > 0 ? 1 : 0,
        va: [r1(a.vx), r1(a.vy)], vb: [r1(b.vx), r1(b.vy)], sa: shielded[a.role] ? 1 : 0, sb: shielded[b.role] ? 1 : 0,
      });
      if (dmg <= 0) continue;
      // có khiên: mất khiên, không mất máu. Không khiên: mất trọn sát thương va chạm
      for (const [p, q] of [[a, b], [b, a]]) {
        statOf(room, p.role).rams += 1;
        if (shielded[p.role]) breakShield(p, now);
        else damage(room, p, dmg, `crash:${q.role}`);
      }
    }
  }

  /* Đạn, tên lửa */
  const avoid = (x, y) => missileAvoids(map, x, y);
  for (let i = room.bullets.length - 1; i >= 0; i--) {
    const b = room.bullets[i];
    if (!b) continue; // viên trước vừa hạ người cuối cùng của phòng ải: đạn quái đã bị dọn giữa vòng lặp
    const x0 = b.px ?? b.x, y0 = b.py ?? b.y;
    b.px = b.py = undefined;
    if (b.m) {
      b.swap += dt;
      if (b.swap > RETARGET_S) {
        const key = closerTarget(b, targetPos(room, b.tg, now), lockable(room, b.r, now));
        if (key) {
          b.swap = 0;
          b.tg = key;
          room.broadcast({ t: "shot", r: b.r, x: r1(b.x), y: r1(b.y), a: r3(b.a), at: now, rd: sky.round, m: 2, id: b.id, tg: key });
        }
      }
      steerMissile(b, targetPos(room, b.tg, now), dt, avoid);
    }
    b.x += Math.cos(b.a) * b.v * dt;
    b.y += Math.sin(b.a) * b.v * dt;
    b.life -= dt;
    if (b.foe && b.boom != null && (b.boom -= dt) <= 0) { // cầu lửa của Hoả Long nổ toé thành mảnh lửa
      room.bullets.splice(i, 1);
      for (const k of boomKids(b)) {
        const c = { id: ++room.bid, r: b.r, px: k.x, py: k.y, x: k.x, y: k.y, a: k.a, v: k.v, life: FOE_BULLET_LIFE, dmg: k.dmg, big: 0, sn: 0, fl: 1, foe: 1 };
        room.bullets.push(c);
        room.broadcast({ t: "shot", r: c.r, x: r1(c.x), y: r1(c.y), a: r3(c.a), at: now, rd: sky.round, id: c.id, fo: 1, v: Math.round(c.v), fl: 1 });
      }
      continue;
    }
    const wall = pathBlocked(map, x0, y0, b.x, b.y);
    const x1 = wall?.x ?? b.x, y1 = wall?.y ?? b.y;
    const r = b.m ? MISSILE_R : BULLET_R;
    // người bắn nhìn thấy mục tiêu ở chỗ này: trình duyệt vẽ người khác lùi lại SEEN_MS theo giờ máy chủ (skyWarInterp.js)
    const seenAt = now - (b.seen ?? 0);
    let gone = false;
    if (sky.phase === "fight") {
      for (const p of planes) {
        if (p.role === b.r || !p.alive || isAlly(sky, b.r, p.role)) continue;
        const h = hull(p, now);
        const old = poseAt(p, seenAt);
        if (!planeTouches(h, x0, y0, x1, y1, r) && !(old && planeTouches({ ...h, x: old.x, y: old.y, a: old.a }, x0, y0, x1, y1, r))) continue;
        gone = true;
        if (!sameTeam(sky, p.role, b.r)) {
          const t = statOf(room, p.role);
          if (!b.m) bump(t.hits, b.r);
          bump(t.dmg, b.r, Math.min(b.dmg, p.hp + (shieldOn(p, now) ? p.shieldHp : 0)));
        }
        room.broadcast({ t: "hit", id: b.id, r: b.r, v: p.role, x: r1(x1), y: r1(y1), rd: sky.round, m: b.m ? 1 : 0 });
        damage(room, p, b.dmg, b.r, b.m ? "missile" : "gun");
        break;
      }
      // ải: đạn người chơi trúng quái
      if (!gone && room.co && !b.foe) {
        for (const d of room.co.foes) {
          if (!d.alive || !planeTouches(foeHull(d), x0, y0, x1, y1, r)) continue;
          gone = true;
          const t = statOf(room, b.r);
          if (!b.m) bump(t.hits, d.key);
          bump(t.dmg, d.key, Math.min(b.dmg, d.hp));
          room.broadcast({ t: "hit", id: b.id, r: b.r, v: d.key, x: r1(x1), y: r1(y1), rd: sky.round, m: b.m ? 1 : 0 });
          hitFoe(room, d, b.dmg, b.r, now);
          break;
        }
      }
    }
    if (wall || b.life <= 0) gone = true; // hết giờ bay thì biến mất luôn, tên lửa cũng không nổ
    const at = gone ? room.bullets.indexOf(b) : -1;
    if (at >= 0) room.bullets.splice(at, 1);
  }
}

/* ── Gửi cho trình duyệt ── */
/** Vị trí, máu mọi máy bay; `me` là phần riêng của người nhận (đạn, thời gian hiệu ứng) */
export function snapshot(room, now) {
  const sky = room.sky;
  if (!sky || !room.planes || room.round !== sky.round) return null;
  const p = {};
  for (const q of Object.values(room.planes)) {
    p[q.role] = {
      x: r1(q.x), y: r1(q.y), vx: r1(q.vx), vy: r1(q.vy), a: r3(q.a), hp: Math.round(q.hp), al: q.alive ? 1 : 0,
      sh: shieldOn(q, now) ? Math.round((q.shieldHp / q.cfg.shieldHp) * 100) / 100 : 0,
      st: q.alive && stealthOn(q, now) ? 1 : 0, em: q.em?.k ?? 0, et: q.em?.t ?? 0, rd: sky.round, t: now,
      ts: q.stateAt || now, // lúc máy chủ nhận vị trí này (trình duyệt nội suy theo mốc này)
    };
  }
  return p;
}

/** Quái của ải đánh cùng nhau (null nếu không phải ải) */
export const foes = (room, now) => (room.co && room.round === room.sky?.round ? foesSnap(room, now) : null);

export function mine(room, role) {
  const q = room.planes?.[role];
  if (!q) return null;
  return {
    ammo: q.ammo, fs: room.fs[role] ?? 0, hp: Math.round(q.hp), al: q.alive ? 1 : 0, shp: q.shieldHp,
    ru: q.rapidUntil, tu: q.tripleUntil, su: q.shieldUntil, mu: q.missileUntil, stu: q.stealthUntil, rd: room.sky.round,
  };
}
