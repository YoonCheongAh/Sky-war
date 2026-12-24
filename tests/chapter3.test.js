/* Chương 3 (Căn Cứ Lõi): máy laser, tháp pháo, drone cảm tử, hộ vệ, trùm Mắt Thần, hình vẽ lưới */
import { test } from "node:test";
import assert from "node:assert/strict";
import { LASER, lasersOf, laserState, laserLines, laserHit, laserNear } from "../src/SkyWar/skyWarHazards.js";
import { getMap, MAP_IDS } from "../src/SkyWar/skyWarMaps.js";
import { terrainHit, pathBlocked, W, H, mulberry32 } from "../src/SkyWar/skyWarPhysics.js";
import { STAGES, foeStats, stageFoes, rollLoot, trapText } from "../src/SkyWar/skyWarExpedition.js";
import { makeFoe, makeTurrets, waveAlive, stepFoe, minionOf, railCount, foeCanTake, foeShielded } from "../src/SkyWar/skyWarBots.js";
import * as art from "../src/SkyWar/skyWarBossArt.js";
// quái đi lại ngẫu nhiên: cố định hạt giống để test không lúc qua lúc trượt
Math.random = mulberry32(2026);

const core = getMap("core");
const ch3 = STAGES.filter(s => s.chapter === 3);
const rest = LASER.period - LASER.warn - LASER.fire;
const at = (l, u) => u - (l.ph ?? 0) * LASER.period + LASER.period; // giờ mà máy l ở mốc u của chu kỳ

test("số tháp pháo và laser không giảm qua các ải, không vượt số chỗ trên bản đồ", () => {
  assert.equal(ch3.length, 10);
  ch3.forEach((s, i) => {
    assert.ok(s.turrets >= 1 && s.turrets <= core.mounts.length && s.lasers >= 1 && s.lasers <= core.lasers.length, s.name);
    if (i) assert.ok(s.turrets >= ch3[i - 1].turrets && s.lasers >= ch3[i - 1].lasers, s.name);
  });
  assert.equal(trapText(21), "1 tháp pháo · 1 laser");
  assert.equal(trapText(1), "");
});

test("laser: nhắm trước rồi mới bắn, chỉ trừ máu khi đang bắn và chạm tia", () => {
  const l = core.lasers[0], x = (l.x1 + l.x2) / 2, y = l.y1;
  assert.equal(laserState(l, -1).phase, "idle");
  const warn = at(l, rest + 100), fire = at(l, rest + LASER.warn + 100);
  assert.equal(laserState(l, warn).phase, "warn");
  assert.equal(laserHit(core, 1, warn, x, y, 12), false, "đang nhắm thì chưa mất máu");
  assert.ok(laserNear(core, 1, warn, x, y, 12));
  assert.ok(laserHit(core, 1, fire, x, y, 12));
  assert.equal(laserHit(core, 1, fire, x, y + 60, 12), false);
  assert.equal(laserHit(core, 0, fire, x, y, 12), false, "ải chưa bật máy nào");
  assert.equal(laserHit(getMap("hills"), undefined, fire, x, y, 12), false);
  assert.equal(lasersOf(core).length, core.pvpLasers, "ngoài ải thì theo bản đồ");
});

test("laser đứng yên đối xứng, không xuyên núi, không quét qua điểm xuất phát và chỗ vật phẩm", () => {
  const spots = [[110, 130], [1170, 590], [110, 590], [1170, 130], [110, 360], [1170, 360], ...core.itemSpots];
  for (const [x, y] of spots) assert.equal(terrainHit(core, x, y, 30), null, `${x},${y} trong núi`);
  const fixed = core.lasers.filter(l => l.spin === undefined);
  assert.equal(fixed.length, core.pvpLasers);
  for (const l of fixed) {
    assert.ok(fixed.some(o => o.x1 === W - l.x1 && o.y1 === H - l.y1 && o.x2 === W - l.x2 && o.y2 === H - l.y2 && o.ph === l.ph));
    assert.equal(pathBlocked(core, l.x1, l.y1, l.x2, l.y2), null);
    for (const [x, y] of spots) assert.equal(laserHit(core, undefined, at(l, rest + LASER.warn + 50), x, y, 24), false, `${x},${y} trên tia`);
  }
  // tia quay: cả vòng không cắt qua núi
  const s = core.lasers.find(l => l.spin !== undefined);
  for (let t = 0; t < 20000; t += 200) for (const q of laserLines(s, t)) assert.equal(pathBlocked(core, ...q), null, `tia quay chạm núi lúc ${t}`);
  // luôn có lúc không máy nào bắn cùng nhau hết
  for (let t = 0; t < LASER.period; t += 50) assert.ok(core.lasers.filter(l => laserState(l, t).phase === "fire").length <= 2);
});

test("tháp pháo: đứng yên, bắn khi thấy người chơi trong tầm, không cản qua đợt, không rơi mảnh", () => {
  let id = 0;
  const f = foeStats("t", 29), list = makeTurrets(core, 6, f, () => id++, mulberry32(1));
  assert.equal(list.length, 6);
  for (const d of list) assert.equal(terrainHit(core, d.x, d.y, 20), null);
  assert.equal(waveAlive(list), false);
  assert.equal(waveAlive([...list, makeFoe(foeStats("b", 29), 9, core)]), true);
  assert.equal(rollLoot(29).length, stageFoes(29).length, "bảng rơi không có tháp pháo");
  const d = list[0], x0 = d.x, target = { x: d.x + 100, y: d.y + 160, alive: true };
  const run = ctx => { let n = 0; for (let t = 0; t < 8; t += 1 / 30) n += stepFoe(d, { map: core, others: list, dt: 1 / 30, now: t * 1000, ...ctx }).length; return n; };
  assert.equal(run({ target, hold: true }), 0, "giữa hai đợt thì ngừng bắn");
  assert.equal(run({ target: { ...target, hidden: true } }), 0);
  assert.equal(run({ target: { ...target, x: d.x - 900 } }), 0, "ngoài tầm");
  assert.ok(run({ target }) >= 3);
  assert.equal(d.x, x0);
  assert.equal(foeCanTake(d), false);
});

test("drone cảm tử lao tới người chơi mà không bắn; hộ vệ phát khiên cho đồng đội", () => {
  const target = { x: 540, y: 290, alive: true };
  const c = makeFoe(foeStats("c", 22), 0, core, mulberry32(4));
  let shots = 0, best = 1e9;
  for (let t = 0; t < 10; t += 1 / 30) { shots += stepFoe(c, { map: core, target, others: [c], dt: 1 / 30, now: t * 1000 }).length; best = Math.min(best, Math.hypot(c.x - target.x, c.y - target.y)); }
  assert.equal(shots, 0);
  assert.ok(best < 30, `chỉ tới gần ${best}`);
  const g = makeFoe(foeStats("g", 22), 1, core), b = makeFoe(foeStats("b", 22), 2, core);
  Object.assign(g, { x: 500, y: 660, phase: "fight" }); Object.assign(b, { x: 560, y: 660, phase: "fight" });
  let on = false;
  for (let t = 0; t < 3; t += 1 / 30) { stepFoe(g, { map: core, target, others: [g, b], dt: 1 / 30, now: t * 1000 }); b.x = g.x + 60; b.y = g.y; on ||= foeShielded(b, t * 1000); }
  assert.ok(on);
  assert.equal(foeShielded(g, 2900), false, "không tự phát cho mình");
});

test("Mắt Thần: ngắm nhiều tia rồi bắn, giai đoạn cuối có tên lửa, vòng đạn, gọi lính chương 3", () => {
  const f = foeStats("Z", 30), d = makeFoe(f, 0, core, mulberry32(5)), target = { x: 640, y: 640, alive: true }, shots = [];
  assert.equal(railCount(d), 3);
  d.hp = d.maxHp * 0.2;
  let charged = false;
  const rnd = mulberry32(6);
  for (let t = 0; t < 30; t += 1 / 30) { shots.push(...stepFoe(d, { map: core, target, others: [d], dt: 1 / 30, now: t * 1000, rnd })); charged ||= d.charge > 0; }
  assert.equal(railCount(d), 5);
  assert.ok(charged && shots.some(s => s.sn) && shots.some(s => s.homing) && shots.some(s => s.big));
  assert.ok(d.summon >= 2);
  assert.deepEqual([minionOf(f, 0), minionOf(f, 1)], ["c", "g"]);
  assert.ok(MAP_IDS.includes("core"));
});

test("hình lưới: đủ khung, không tràn khung, khung cánh rồng khác nhau", () => {
  const frames = Array.from({ length: art.DRAGON_FRAMES }, (_, i) => art.dragonGrid(i));
  for (const g of [...frames, art.eyeGrid(0), art.turretBase(), art.turretGun(), art.hatchGrid(), art.bomberGrid(), art.guardGrid()]) {
    assert.equal(g.px.length, g.w * g.h);
    assert.ok(g.px.every(c => c === null || /^#[0-9a-f]{6}$/i.test(c)));
    assert.ok(g.px.filter(Boolean).length > g.px.length * 0.15);
  }
  assert.notDeepEqual(frames[0].px, frames[3].px);
});
