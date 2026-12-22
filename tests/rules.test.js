/* Luật dùng chung giữa trình duyệt và máy chủ: cấp, cấu hình, máy bay, va chạm, vật phẩm */
import { test } from "node:test";
import assert from "node:assert/strict";
import { expToNext, addExp, levelBar, MAX_LEVEL } from "../src/SkyWar/skyWarProgress.js";
import { normCfg, normField, DEFAULT_CFG, CFG_FIELDS, ammoCap } from "../src/SkyWar/skyWarConfig.js";
import { shipCfg, assignShips, shipsClash, KINDS } from "../src/SkyWar/skyWarTeams.js";
import { planeGap, planeTouches, terrainHit, itemAt, activeItems, mulberry32, W, H } from "../src/SkyWar/skyWarPhysics.js";
import { getMap, MAP_IDS } from "../src/SkyWar/skyWarMaps.js";
import { newTally, recordDeath, summarize } from "../src/SkyWar/skyWarStats.js";

test("cấp: mốc EXP tăng dần, cộng EXP lên được nhiều cấp, dừng ở cấp tối đa", () => {
  assert.equal(expToNext(1), 100);
  for (let l = 1; l < MAX_LEVEL - 1; l++) assert.ok(expToNext(l + 1) > expToNext(l));
  assert.deepEqual(addExp(1, 0, 99), { level: 1, exp: 99, up: 0 });
  const r = addExp(1, 0, expToNext(1) + expToNext(2) + 5);
  assert.deepEqual(r, { level: 3, exp: 5, up: 2 });
  assert.equal(addExp(MAX_LEVEL - 1, 0, 1e9).level, MAX_LEVEL);
  assert.equal(levelBar(MAX_LEVEL, 0).max, true);
  assert.equal(addExp(1, 0, -50).exp, 0, "EXP âm không trừ");
});

test("cấu hình: thiếu thì mặc định, vượt khoảng thì kẹp, hai phe không trùng màu", () => {
  assert.deepEqual(normCfg(null), DEFAULT_CFG);
  const c = normCfg({ hp: 99999, fireRate: -3, map: "khong-co", mode: "?", colorL: 2, colorR: 2 });
  const hp = CFG_FIELDS.find(f => f.key === "hp");
  assert.equal(c.hp, hp.max);
  assert.equal(c.fireRate, CFG_FIELDS.find(f => f.key === "fireRate").min);
  assert.equal(c.map, "random");
  assert.equal(c.mode, "solo");
  assert.notEqual(c.colorL, c.colorR);
  assert.equal(normField("bulletDmg", 10.4), 10);
  assert.equal(ammoCap({ ammoStart: 60 }), 120);
  assert.equal(ammoCap({ ammoStart: 10 }), 80);
});

test("máy bay: hệ số 3 kiểu áp đúng, tắt classes thì như nhau", () => {
  const cfg = normCfg(null);
  const heavy = shipCfg(cfg, 0), agile = shipCfg(cfg, 8), mid = shipCfg(cfg, 4);
  assert.equal(heavy.hp, Math.round(cfg.hp * KINDS[0].hp));
  assert.ok(heavy.speed < mid.speed && mid.speed < agile.speed);
  assert.ok(agile.fireRate > mid.fireRate);
  assert.deepEqual(shipCfg({ ...cfg, classes: false }, 0), { ...cfg, classes: false });
  assert.equal(shipCfg({ ...cfg, ammoStart: 0 }, 8).ammoStart, 0, "đạn vô hạn giữ nguyên");
});

test("chia máy bay: đấu đơn không ai trùng màu, chia phe không trùng chiếc", () => {
  const players = { player1: { ship: 1 }, player2: { ship: 1 }, player3: { ship: 5 }, player4: { ship: 9 } };
  const solo = assignShips(players, { mode: "solo" });
  const list = Object.values(solo);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) assert.ok(!shipsClash({ mode: "solo" }, list[i], list[j]));
  const cfg = { mode: "team", colorL: 1, colorR: 0 };
  const tp = { player1: { ship: 1, team: "left" }, player2: { ship: 1, team: "left" } };
  const team = assignShips(tp, cfg);
  assert.notEqual(team.player1, team.player2);
});

test("va chạm: hai máy bay chồng nhau có khoảng hở âm, ở xa thì dương; quái to hơn có hitbox to hơn", () => {
  const p = { x: 300, y: 300, a: 0, ship: 4 };
  assert.ok(planeGap(p, { ...p, x: 310 }) < 0);
  assert.ok(planeGap(p, { ...p, x: 500 }) > 0);
  // một viên đạn bay ngang cách tâm 35px: trượt máy bay thường, trúng máy bay to gấp 2,6 lần
  assert.equal(planeTouches({ ...p, a: Math.PI / 2 }, 200, 335, 400, 335, 4), false);
  assert.equal(planeTouches({ ...p, a: Math.PI / 2, scale: 2.6 }, 200, 335, 400, 335, 4), true);
});

test("bản đồ: núi chặn, chỗ rơi vật phẩm không nằm trong núi, lịch vật phẩm theo seed", () => {
  for (const id of MAP_IDS) {
    const m = getMap(id);
    for (const [x, y] of m.itemSpots) assert.equal(terrainHit(m, x, y, 10), null, `${id}: vật phẩm ở ${x},${y} nằm trong núi`);
    if (m.peaks.length) assert.ok(terrainHit(m, m.peaks[0].x, m.peaks[0].y, 0));
  }
  const m = getMap("hills");
  assert.deepEqual(itemAt(m, 42, 0, 3), itemAt(m, 42, 0, 3));
  for (let i = 0; i < 50; i++) assert.notEqual(itemAt(m, 7, 0, i, 6000, true).type, "ammo", "đạn vô hạn thì không rơi hộp đạn");
  const sky = { startAt: 1000, phase: "fight", map: "hills", seed: 5, cfg: { itemEvery: 6 }, taken: {} };
  assert.equal(activeItems(sky, 2000).length, 0, "5 giây đầu chưa có vật phẩm");
  assert.equal(activeItems(sky, 7000).length, 1);
  assert.equal(activeItems({ ...sky, taken: { i0: "player1" } }, 7000).length, 0, "đã nhặt thì mất");
  const r = mulberry32(1);
  const v = r();
  assert.ok(v >= 0 && v < 1);
  assert.ok(W === 1280 && H === 720);
});

test("thống kê: hạ, hỗ trợ, tổng kết trận", () => {
  const stats = { player1: newTally(1), player2: newTally(1) };
  stats.player1.shots = 10;
  stats.player2.hits.player1 = 4;
  recordDeath(stats.player2, 1, "player1", new Set(["player1"]));
  const rows = summarize(stats, 1, ["player1", "player2"]);
  const p1 = rows.find(r => r.role === "player1"), p2 = rows.find(r => r.role === "player2");
  assert.equal(p1.kills, 1);
  assert.equal(p2.deaths, 1);
});
