/* Phòng + trận ghép trên máy chủ, gọi thẳng rooms.js với kết nối giả (không mở cổng), giờ giả để chạy nhanh.
   Các đường gian lận từng có thật: chỉnh chỉ số phòng ải, huỷ trận rank về phòng chờ, một tài khoản ngồi hai ghế,
   thoát rank 2 đấu 2 giữa trận mà không mất điểm, gửi dồn tin vị trí để bay nhanh.
   Phần cộng điểm / EXP thật cần TEST_MONGODB_URI (như server.test.js). */
import test, { after } from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import { createRequire } from "node:module";
import { handle, setUser, tickAll, closed } from "../server/src/rooms.js";
import { onState, tick } from "../server/src/match.js";
import { terrainHit } from "../src/SkyWar/skyWarPhysics.js";
import { getMap } from "../src/SkyWar/skyWarMaps.js";
import { connectDb, closeDb, users } from "../server/src/db.js";
import { claimQuest, grantPvp } from "../server/src/progress.js";
import { rollQuests } from "../src/SkyWar/skyWarQuests.js";
import { vnDay } from "../src/SkyWar/skyWarExpedition.js";

const { ObjectId } = createRequire(new URL("../server/package.json", import.meta.url))("mongodb");
const URI = process.env.TEST_MONGODB_URI ?? "";
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URI) && !URI.includes(",") && !URI.includes("@");
if (URI && !local) throw new Error("TEST_MONGODB_URI chỉ được trỏ vào máy này, không bao giờ vào cơ sở dữ liệu thật.");
const skip = !URI && "chưa đặt TEST_MONGODB_URI";

const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
/** Cho máy chủ chạy ms mili giây theo nhịp 30 lần/giây */
const run = (ms, each) => { for (let t = 0; t < ms; t += 33) { skew += 33; tickAll(); each?.(); } };

let seq = 0;
const conns = [];
function player(id = String(new ObjectId()), more = {}) {
  const got = [];
  const c = { cid: `cid-${++seq}-xxxx`, room: null, role: null, user: null, rtt: 0, got, sendRaw: t => got.push(JSON.parse(t)), send: m => got.push(m) };
  setUser(c, { id, name: `P${seq}`, avatar: "", level: 1, gear: null, cleared: 0, rank: {}, friends: [], ...more });
  conns.push(c);
  return c;
}
const ask = (c, t, data = {}) => { const id = ++seq; handle(c, { t, id, ...data }); return c.got.find(m => m.t === "res" && m.id === id); };

after(async () => {
  for (const c of conns) { if (c.room) handle(c, { t: "leave" }); closed(c); } // rời hẳn: không để hẹn giờ dọn ghế giữ tiến trình
  Date.now = realNow;
  if (users()) { await users().db.dropDatabase(); await closeDb(); }
});

test("chủ phòng ải không chỉnh được chỉ số bằng lệnh nào", () => {
  const a = player();
  assert.equal(ask(a, "create", { exped: 1 }).ok, true);
  const hp = a.room.cfg.hp;
  assert.equal(ask(a, "cfgAll", { cfg: { hp: 500, bulletDmg: 100 } }).ok, false);
  assert.equal(ask(a, "cfg", { key: "hp", value: 500 }).ok, false);
  assert.equal(a.room.cfg.hp, hp);
});

test("một tài khoản không ngồi hai ghế trong phòng ải; ghế cũ rớt mạng thì được thay", () => {
  const a = player(), b1 = player(), b2 = player(b1.user.id);
  const room = ask(a, "create", { exped: 1 }).room;
  assert.equal(ask(b1, "join", { room, exped: true }).ok, true);
  assert.equal(ask(b2, "join", { room, exped: true }).ok, false);
  closed(b1);
  assert.equal(ask(b2, "join", { room, exped: true }).ok, true);
  assert.equal(Object.keys(a.room.players).length, 2);
});

test("phòng ải: thắng rồi cả nhóm cùng chọn ải tiếp theo thì vào luôn, không phải về phòng", () => {
  const a = player(undefined, { cleared: 1 }), b = player(undefined, { cleared: 0 });
  const room = ask(a, "create", { exped: 1 }).room;
  ask(b, "join", { room, exped: true });
  assert.equal(ask(a, "start").ok, true);
  const r = a.room, vote = (c, next, yes = true) => ask(c, "vote", { yes, next }).ok;
  const end = won => { r.sky = { ...r.sky, phase: "matchEnd", endAt: Date.now(), exp: { ...r.sky.exp, result: { won, ms: 1, kills: 1, rewards: {} } } }; r.co.done = true; };
  run(100);
  end(false);
  assert.equal(vote(a, true), false, "thua thì không được sang ải tiếp theo");
  end(true);
  assert.equal(vote(a, true), false, "thưởng của b chưa cộng nên b chưa mở ải 2");
  r.players[b.role].cleared = 1;
  assert.equal(vote(a, true), true);
  assert.equal(vote(b, false), true);
  run(100);
  assert.equal(r.sky.phase, "matchEnd", "mỗi người chọn một kiểu thì chờ");
  assert.equal(vote(b, true), true);
  run(100);
  assert.equal(r.sky.phase, "fight");
  assert.equal(r.exped, 2);
  assert.equal(r.sky.exp.stage, 2);
  end(true);
  for (const c of [a, b]) assert.equal(vote(c, false), true);
  run(100);
  assert.equal(r.sky.exp.stage, 2, "chơi lại thì giữ nguyên ải");
  assert.equal(r.sky.phase, "fight");
});

test("phòng ải: đạn quái hạ người cuối cùng thì vòng xử lý đạn không vỡ, đạn người chơi còn nguyên", () => {
  const a = player();
  ask(a, "create", { exped: 1 });
  assert.equal(ask(a, "start").ok, true);
  run(6000);
  const r = a.room, p = r.planes[a.role];
  Object.assign(p, { alive: true, hp: 1, x: 640, y: 40, shieldUntil: 0 });
  r.co.foes = [];
  const shot = (who, x, y, foe) => ({ id: ++r.bid, r: who, x, y, a: 0, v: 1, life: 5, dmg: 5, lag: 0, foe });
  r.bullets = [shot("f1", 100, 40, 1), shot("f1", 120, 40, 1), shot(a.role, 200, 40, 0), shot("f1", 640, 40, 1)];
  tick(r, Date.now(), 0.03);
  assert.equal(r.sky.phase, "matchEnd");
  assert.deepEqual(r.bullets.map(b => b.r), [a.role]);
});

test("trận rank: không tự ghép với chính mình, không huỷ trận về phòng chờ", () => {
  const a = player(), a2 = player(a.user.id), b = player();
  for (const c of [a, a2, b]) { ask(c, "party"); assert.equal(ask(c, "pmode", { mode: "r1" }).ok, true); }
  assert.equal(ask(a, "queue").ok, true);
  assert.equal(ask(a2, "queue").ok, false, "tab thứ hai của cùng tài khoản");
  assert.equal(ask(b, "queue").ok, true);
  run(100);
  assert.equal(a.room?.ranked, "r1");
  assert.equal(a.room, b.room);
  assert.equal(ask(a2, "queue").ok, false, "đang đánh rank ở tab khác");
  for (const c of [a, b]) assert.equal(ask(c, "lobby").ok, false);
  assert.equal(a.room.status, "playing");
});

test("gửi dồn tin vị trí không bay nhanh hơn, gói tin đến dồn cục vẫn không bị kéo lại", () => {
  const a = player(), b = player();
  const room = ask(a, "create").room;
  ask(b, "join", { room });
  assert.equal(ask(a, "start").ok, true);
  run(5000);
  const r = a.room, p = r.planes[a.role];
  const fly = (gap, step, n) => { // n tin, cách nhau gap ms, mỗi tin tiến step px (dội qua lại trong màn)
    p.x = 400; p.y = y; p.room = 25; p.stateAt = Date.now();
    a.got.length = 0;
    let far = 0, dir = 1, x = p.x;
    for (let i = 0; i < n; i++) {
      skew += typeof gap === "function" ? gap(i) : gap;
      if (x + dir * step > 700 || x + dir * step < 200) dir = -dir;
      x += dir * step;
      const from = p.x;
      onState(r, a.role, { x, y, vx: 0, vy: 0, a: 0, rd: r.sky.round }, Date.now(), a);
      far += Math.abs(p.x - from);
      x = p.x;
    }
    return { far, fixes: a.got.filter(m => m.t === "fix").length };
  };
  p.alive = true;
  r.sky.map = "hills";
  const y = Array.from({ length: 65 }, (_, i) => 40 + i * 10).find(v => Array.from({ length: 53 }, (_, i) => 190 + i * 10).every(x => !terrainHit(getMap("hills"), x, v, 0)));
  assert.ok(y, "cần một đường bay không vướng núi");
  const hack = fly(8, 25, 240); // 125 tin/giây trong ~2 giây
  assert.ok(hack.far < p.cfg.speed * 1.35 * 1.92 + 60, `bay ${Math.round(hack.far)}px`);
  const step = p.cfg.speed * 0.05;
  assert.equal(fly(i => (i % 2 ? 0 : 100), step, 60).fixes, 0, "hai tin đến cùng lúc, mỗi 100 ms");
  assert.equal(fly(i => (i % 8 ? 0 : 400), step, 64).fixes, 0, "mạng khựng 0,4 giây rồi dồn 8 tin");
});

test("cộng thưởng thật vào MongoDB", { skip }, async t => {
  process.env.MONGODB_DB = `skywar_rooms_${process.pid}`;
  await connectDb(URI);
  const add = async more => {
    const _id = new ObjectId();
    await users().insertOne({ _id, name: "x", pilot: `p${_id}`, pilotKey: `p${_id}`, gold: 0, level: 1, exp: 0, ...more });
    return String(_id);
  };

  await t.test("nhận nhiều thưởng cùng lúc không mất EXP", async () => {
    const day = vnDay(), id = await add({ level: 20 });
    const list = rollQuests(id, day).map(q => ({ ...q, n: q.need }));
    await users().updateOne({ _id: new ObjectId(id) }, { $set: { quests: { v: 0, day, list, swap: false, chest: false } } });
    const got = await Promise.all([claimQuest(id, { i: 0 }).then(x => x.reward), claimQuest(id, { i: 1 }).then(x => x.reward), claimQuest(id, { i: 2 }).then(x => x.reward), grantPvp(id, { won: true, kills: 2 }), grantPvp(id, { won: false, kills: 0 })]);
    const u = await users().findOne({ _id: new ObjectId(id) });
    assert.equal(u.exp, got.reduce((n, r) => n + r.exp, 0));
    assert.equal(u.gold, got.reduce((n, r) => n + r.gold, 0));
    assert.equal(u.pvp.n, 2);
    await assert.rejects(claimQuest(id, { i: 0 }), /Đã nhận/);
  });

  await t.test("thoát rank 2 đấu 2 từ ván đầu vẫn bị trừ điểm khi trận kết thúc", async () => {
    const ps = [];
    for (let i = 0; i < 4; i++) ps.push(player(await add({})));
    for (const c of ps) { ask(c, "party"); assert.equal(ask(c, "pmode", { mode: "r2" }).ok, true); assert.equal(ask(c, "queue").ok, true); }
    run(100);
    const r = ps[0].room;
    assert.equal(r?.ranked, "r2");
    const side = c => r.players[Object.keys(r.players).find(k => r.players[k].cid === c.cid)].team;
    run(5000);
    const quitter = ps[0], mate = ps.find(c => c !== quitter && side(c) === side(quitter));
    ask(quitter, "leave");
    const foes = ps.filter(c => c !== quitter && c !== mate);
    for (let i = 0; i < 4000 && r.sky.round < 2; i++) { r.planes[mate.role].alive = false; r.sky.alive[mate.role] = false; if (r.sky.phase === "fight") Object.assign(r.sky, { phase: "roundEnd", endAt: Date.now(), roundWinner: side(foes[0]) }); run(200); }
    assert.equal(r.sky.round, 2);
    assert.equal(Object.keys(r.sky.alive).length, 3, "người thoát không còn trong ván 2");
    run(5000);
    ask(mate, "leave");
    for (let i = 0; i < 200 && r.sky.phase !== "matchEnd"; i++) run(200);
    assert.equal(r.sky.phase, "matchEnd");
    const rec = async c => (await users().findOne({ _id: new ObjectId(c.user.id) })).rank?.r2;
    for (let i = 0; i < 50 && !(await rec(quitter)); i++) await new Promise(x => setTimeout(x, 40));
    await new Promise(x => setTimeout(x, 200));
    assert.ok((await rec(quitter))?.rt < 1000, "người thoát mất điểm");
    assert.ok((await rec(mate))?.rt < 1000);
    for (const f of foes) assert.ok((await rec(f))?.rt > 1000);
  });
});
