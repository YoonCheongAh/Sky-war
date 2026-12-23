/* Cơ chế riêng của bản đồ (miệng núi lửa, luồng gió) và quái chương 2 (xạ thủ, pháo tên lửa, Hoả Long) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { VENT, ventState, burningVent, hotVent, windAt, windMax, windTravel } from "../src/SkyWar/skyWarHazards.js";
import { getMap, MAP_IDS } from "../src/SkyWar/skyWarMaps.js";
import { terrainHit, W, H, mulberry32 } from "../src/SkyWar/skyWarPhysics.js";
import { foeStats, SNIPE_CHARGE, SNIPE_LOCK } from "../src/SkyWar/skyWarExpedition.js";
import { makeFoe, stepFoe, minionOf } from "../src/SkyWar/skyWarBots.js";

const volcano = getMap("volcano"), storm = getMap("storm");

test("hai bản đồ mới có trong danh sách chọn", () => {
  assert.ok(MAP_IDS.includes("volcano") && MAP_IDS.includes("storm"));
});

test("miệng núi lửa: nghỉ → sôi → phun theo nhịp, chưa vào trận thì nghỉ", () => {
  const v = { x: 0, y: 0, r: 50, ph: 0 };
  const rest = VENT.period - VENT.warn - VENT.burn;
  assert.equal(ventState(v, -1).phase, "idle");
  assert.equal(ventState(v, 0).phase, "idle");
  assert.equal(ventState(v, rest + 10).phase, "warn");
  assert.equal(ventState(v, rest + VENT.warn + 10).phase, "burn");
  assert.equal(ventState(v, VENT.period + 10).phase, "idle", "lặp lại sau mỗi chu kỳ");
  // lệch pha: nửa chu kỳ sau mới phun
  assert.notEqual(ventState({ ...v, ph: 0.5 }, rest + VENT.warn + 10).phase, "burn");
  // có lúc phun, có lúc an toàn; không lúc nào mọi miệng cùng phun
  let burning = 0, all = 0;
  for (let t = 0; t < VENT.period; t += 100) {
    const n = volcano.vents.filter(x => ventState(x, t).phase === "burn").length;
    burning += n > 0 ? 1 : 0;
    if (n === volcano.vents.length) all++;
  }
  assert.ok(burning > 0 && all === 0);
});

test("miệng phun: chỉ trừ máu khi đang phun và ở trong vòng; quái tránh từ lúc sôi", () => {
  const v = volcano.vents[0], rest = VENT.period - VENT.warn - VENT.burn;
  const tb = rest + VENT.warn + 100 - v.ph * VENT.period;
  assert.ok(burningVent(volcano, tb, v.x, v.y));
  assert.equal(burningVent(volcano, tb, v.x + v.r + 30, v.y), null);
  assert.equal(burningVent(volcano, rest + 100 - v.ph * VENT.period, v.x, v.y), null, "đang sôi thì chưa mất máu");
  assert.ok(hotVent(volcano, rest + VENT.warn * 0.8 - v.ph * VENT.period, v.x, v.y), "sôi gần xong thì quái né");
  assert.equal(burningVent(getMap("hills"), tb, 640, 360), null, "map khác không có miệng phun");
});

test("bản đồ mới đối xứng tâm: núi, miệng phun, luồng gió", () => {
  const mirrored = (list, key) => list.every(a => list.some(b => key(a, b)));
  for (const m of [volcano, storm]) {
    assert.ok(mirrored(m.peaks, (a, b) => b.x === W - a.x && b.y === H - a.y && b.rx === a.rx && b.ry === a.ry), m.id);
  }
  assert.ok(mirrored(volcano.vents, (a, b) => b.x === W - a.x && b.y === H - a.y && b.r === a.r && b.ph === a.ph));
  assert.ok(mirrored(storm.winds, (a, b) => b.x === W - a.x && b.y === H - a.y && b.rx === a.rx && b.ry === a.ry));
});

test("điểm xuất phát, chỗ rơi vật phẩm không nằm trong núi hay miệng phun", () => {
  const spawns = [[110, 130], [1170, 590], [110, 590], [1170, 130], [110, 360], [1170, 360]];
  for (const m of [volcano, storm]) {
    for (const [x, y] of [...spawns, ...m.itemSpots]) {
      assert.equal(terrainHit(m, x, y, 30), null, `${m.id} ${x},${y} trong núi`);
      for (const v of m.vents ?? []) assert.ok(Math.hypot(x - v.x, y - v.y) > v.r + 30, `${m.id} ${x},${y} sát miệng phun`);
    }
  }
});

test("luồng gió: vòng xoáy thuận chiều kim đồng hồ, ngoài luồng không có gió", () => {
  const at = (x, y) => windAt(storm, 0, x, y);
  assert.ok(at(640, 160).vx > 100, "mép trên thổi sang phải");
  assert.ok(at(640, 560).vx < -100, "mép dưới thổi sang trái");
  assert.ok(at(1060, 360).vy > 100, "mép phải thổi xuống");
  assert.ok(at(220, 360).vy < -100, "mép trái thổi lên");
  assert.deepEqual(at(640, 360), { vx: 0, vy: 0 });
  assert.deepEqual(windAt(volcano, 0, 640, 160), { vx: 0, vy: 0 });
  // vòng liền: mọi hướng trên tim luồng đều có gió, đúng chiều kim đồng hồ, không đứt ở góc
  const w = storm.winds[0];
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    const v = at(w.x + Math.cos(a) * w.rx, w.y + Math.sin(a) * w.ry);
    assert.ok(Math.hypot(v.vx, v.vy) > 100 && -Math.sin(a) * v.vx + Math.cos(a) * v.vy > 0, `đứt gió ở góc ${a}`);
  }
  // hình gió chỉ trôi tới, không bao giờ lùi, kể cả khi trang mở lâu
  for (const t0 of [0, 5000]) for (let t = t0; t < t0 + 10; t += 0.05) assert.ok(windTravel(t + 0.05) > windTravel(t));
  // máy chủ nới giới hạn tốc độ đủ cho gió mạnh nhất
  for (let t = 0; t < 20000; t += 250) assert.ok(Math.hypot(at(640, 160).vx) <= windMax(storm) + 1e-9 && Math.hypot(windAt(storm, t, 640, 163).vx) <= windMax(storm) + 1e-9);
  assert.equal(windMax(volcano), 0);
});

test("xạ thủ: ngắm (tia đỏ) rồi mới bắn một viên rất nhanh theo hướng đã khoá", () => {
  const map = getMap("hills");
  const f = foeStats("s", 11);
  const d = makeFoe(f, 0, map, mulberry32(3));
  Object.assign(d, { x: 200, y: 600, phase: "fight", cd: 0, a: 0 });
  const target = { x: 640, y: 620, alive: true };
  d.a = Math.atan2(target.y - d.y, target.x - d.x);
  let shots = [], t = 0, checked = false;
  for (let i = 0; i < 300 && !shots.length; i++, t += 1 / 60) {
    shots = stepFoe(d, { map, target, dt: 1 / 60, rnd: mulberry32(i), now: t * 1000 });
    if (!shots.length && !checked && d.charge > 0 && d.charge <= SNIPE_LOCK) {
      checked = true;
      const locked = d.a;
      target.y += 40; // mục tiêu né trong lúc khoá: mũi không quay theo nữa
      stepFoe(d, { map, target, dt: 1 / 60, rnd: mulberry32(i), now: t * 1000 });
      assert.equal(d.a, locked, "0,4 giây cuối khoá hướng");
      target.y -= 40;
    }
  }
  assert.equal(shots.length, 1);
  assert.ok(shots[0].sn && shots[0].v >= 900 && !shots[0].homing);
  assert.ok(checked);
  assert.ok(t >= SNIPE_CHARGE - 0.1, "phải ngắm đủ lâu trước khi bắn");
  assert.equal(stepFoe(d, { map, target, dt: 1 / 60, now: t * 1000 }).length, 0, "bắn xong thì nghỉ");
});

test("pháo tên lửa bắn tên lửa đuổi; tinh anh bắn 2 quả toả hai bên", () => {
  const map = getMap("hills");
  for (const [code, n] of [["m", 1], ["M", 2]]) {
    const d = makeFoe(foeStats(code, 13), 0, map, mulberry32(5));
    Object.assign(d, { x: 300, y: 600, phase: "fight", cd: 0 });
    const target = { x: 640, y: 620, alive: true };
    d.a = Math.atan2(target.y - d.y, target.x - d.x);
    let shots = [];
    for (let i = 0; i < 120 && !shots.length; i++) shots = stepFoe(d, { map, target, dt: 1 / 60, rnd: mulberry32(i), now: i * 16 });
    assert.equal(shots.length, n, code);
    assert.ok(shots.every(s => s.homing), code);
  }
});

test("Hoả Long: xoắn ốc đạn, gọi lính chương 2 khi xuống máu", () => {
  const map = volcano;
  const d = makeFoe(foeStats("Y", 20), 0, map, mulberry32(9));
  Object.assign(d, { x: 640, y: 200, phase: "fight", cd: 0 });
  const target = { x: 640, y: 520, alive: true };
  d.a = Math.PI / 2;
  const first = [];
  for (let i = 0; i < 200 && !first.length; i++) first.push(...stepFoe(d, { map, target, dt: 1 / 60, now: i * 16, t0: 0 }));
  assert.ok(first.length >= 4, "giai đoạn 1: 3 tia xoắn ốc + 1 viên ngắm");
  d.hp = d.maxHp * 0.5; // giai đoạn 2: gọi lính, có tên lửa
  let summoned = 0, homing = 0;
  for (let i = 0; i < 900; i++) {
    const out = stepFoe(d, { map, target, dt: 1 / 60, now: 4000 + i * 16, t0: 0 });
    homing += out.filter(s => s.homing).length;
    summoned += d.summon ?? 0;
    d.summon = 0;
  }
  assert.ok(summoned >= 2 && homing >= 2);
  assert.equal(minionOf(d.f, 0), "s");
  assert.equal(minionOf(d.f, 1), "m");
  assert.equal(minionOf(foeStats("X", 10), 0), "a");
});

test("quái né miệng núi lửa đang sôi", () => {
  const v = volcano.vents[0], rest = VENT.period - VENT.warn - VENT.burn;
  const t0 = -(rest + VENT.warn * 0.5 - v.ph * VENT.period); // lúc này miệng đang sôi
  const fly = withT0 => {
    const d = makeFoe(foeStats("a", 11), 0, volcano, mulberry32(1));
    Object.assign(d, { x: v.x - 60, y: v.y, vx: 0, vy: 0, phase: "fight", cd: 9 });
    const target = { x: v.x + 10, y: v.y, alive: true };
    let closest = Infinity;
    for (let i = 0; i < 90; i++) {
      stepFoe(d, { map: volcano, target, dt: 1 / 60, rnd: mulberry32(i), now: i * 16, ...(withT0 ? { t0 } : {}) });
      closest = Math.min(closest, Math.hypot(d.x - v.x, d.y - v.y));
    }
    return closest;
  };
  assert.ok(fly(true) > fly(false) + 10, "có t0 thì giữ xa miệng phun hơn");
});
