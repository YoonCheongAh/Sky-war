/* Ải viễn chinh: dữ liệu ải, thưởng, thời gian tối thiểu chống báo thắng giả, AI quái */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  STAGES, CHAPTERS, FOES, stageOf, stageLabel, foeStats, stageReward, withBonus, stageMinMs, canPlay, expeditionCfg, hasBoss, vnDay, REPLAY_CAP,
  rollLoot, cleanLoot, lootTotal, lootPreview, stageFoes, LOOT, RUN_MAX_MS, COOP_MAX, coopMul, coopWaves, dropsItem,
} from "../src/SkyWar/skyWarExpedition.js";
import {
  makeFoe, stepFoe, entryPoint, foeCanTake, foeTakeItem, foeApplyItem, foeUseItems, itemWorth, foeAbsorb, foeShielded, foeHidden, pickTarget,
  FOE_BAG, FOE_HOLD_MS,
} from "../src/SkyWar/skyWarBots.js";
import { getMap, MAP_IDS } from "../src/SkyWar/skyWarMaps.js";
import { mulberry32, terrainHit, pathBlocked, W, H } from "../src/SkyWar/skyWarPhysics.js";

test("dữ liệu ải: bản đồ có thật, đợt không rỗng, ký hiệu quái hợp lệ, trùm ở ải cuối chương", () => {
  assert.equal(STAGES.length, CHAPTERS.reduce((n, c) => n + c.stages.length, 0));
  STAGES.forEach((s, i) => {
    assert.equal(s.n, i + 1);
    assert.ok(MAP_IDS.includes(s.map), s.name);
    assert.ok(s.waves.length >= 2);
    for (const w of s.waves) { assert.ok(w.length >= 1 && w.length <= 5, `${s.name}: tối đa 5 quái một đợt`); for (const c of w) assert.ok(FOES[c], c); }
  });
  for (const c of CHAPTERS) { // mỗi chương 10 ải, ải cuối có trùm, chỉ ải cuối có trùm
    assert.equal(c.stages.length, 10, c.name);
    const list = STAGES.filter(s => s.chapter === c.id);
    assert.ok(hasBoss(list.at(-1)), c.name);
    assert.ok(list.slice(0, -1).every(s => !hasBoss(s)), c.name);
  }
  assert.equal(stageLabel(3), "1-3");
  assert.equal(stageLabel(14), "2-4");
  assert.equal(stageOf(0), null);
  assert.equal(stageOf(999), null);
});

test("độ khó tăng dần theo ải", () => {
  assert.ok(foeStats("b", 9).hp > foeStats("b", 1).hp);
  assert.ok(foeStats("b", 9).dmg > foeStats("b", 1).dmg);
  assert.equal(foeStats("?", 1), null);
  assert.equal(foeStats("X", 10).scale, 2.6);
  assert.equal(foeStats("B", 1).scale, 1.25);
});

test("mở ải tuần tự", () => {
  assert.ok(canPlay(0, 1));
  assert.ok(!canPlay(0, 2));
  assert.ok(canPlay(4, 5));
  assert.ok(canPlay(10, 3), "ải đã qua chơi lại được");
  assert.ok(canPlay(10, 11), "qua trùm chương 1 thì mở chương 2");
  assert.ok(!canPlay(9, 11));
  assert.ok(!canPlay(STAGES.length, STAGES.length + 1), "không có ải sau ải cuối");
});

test("thưởng: tăng dần, chơi lại ít hơn, ải trùm thưởng thêm, trợ thủ cộng phần trăm", () => {
  // tăng dần, trừ ải ngay sau ải có thưởng thêm (ải 5, 10, 15…)
  for (let n = 1; n < STAGES.length; n++) assert.ok(stageReward(n + 1).gold > stageReward(n).gold || n % 5 === 0, `ải ${n + 1}`);
  assert.ok(stageReward(11).gold > stageReward(9).gold, "chương 2 thưởng nhiều hơn ải thường chương 1");
  const first = stageReward(3), again = stageReward(3, false);
  assert.ok(again.gold < first.gold && again.exp < first.exp && again.gold > 0);
  assert.ok(stageReward(10).gold > stageReward(9).gold * 1.3);
  assert.deepEqual(withBonus({ gold: 100, exp: 50 }, { gold: 23, exp: 10 }), { gold: 123, exp: 55 });
  assert.deepEqual(stageReward(99), { gold: 0, exp: 0 });
  assert.ok(REPLAY_CAP > 0);
});

test("thời gian tối thiểu: có thể đạt được nhưng không thể báo thắng ngay lập tức", () => {
  for (const s of STAGES) {
    const ms = stageMinMs(s.n);
    assert.ok(ms > 7000, `${s.name}: ${ms}ms quá ngắn`);
    assert.ok(ms < 60000, `${s.name}: ${ms}ms quá dài, người chơi giỏi bị từ chối oan`);
  }
  assert.equal(stageMinMs(0), Infinity);
});

test("chỉ số ải: không có bo, đạn có hạn nhưng nhiều", () => {
  const c = expeditionCfg(1);
  assert.equal(c.zoneAfter, 0);
  assert.ok(c.ammoStart >= 80);
  assert.equal(c.map, "hills");
});

test("ngày giờ Việt Nam đổi lúc 0 giờ UTC+7", () => {
  assert.equal(vnDay(Date.UTC(2026, 11, 22, 16, 59)), "2026-12-22");
  assert.equal(vnDay(Date.UTC(2026, 11, 22, 17, 0)), "2026-12-23");
});

/* ── AI quái ── */
const sim = (codes, n, secs, target) => {
  const map = getMap(stageOf(n).map);
  const rnd = mulberry32(99);
  const foes = [...codes].map((c, i) => makeFoe(foeStats(c, n), i, map, rnd));
  const shots = [];
  const dt = 1 / 30;
  for (let t = 0; t < secs; t += dt) for (const d of foes) shots.push(...stepFoe(d, { map, target, others: foes, dt, rnd }));
  return { foes, shots, map };
};

test("quái bay vào màn hình, không chui vào núi, có bắn khi thấy người chơi", () => {
  const [tx, ty] = getMap(stageOf(4).map).itemSpots[5]; // chỗ trống trên bản đồ (người chơi không thể nằm trong núi)
  const target = { x: tx, y: ty, alive: true, hidden: false };
  const { foes, shots, map } = sim("bha", 4, 12, target);
  for (const d of foes) {
    assert.ok(d.x >= 0 && d.x <= W && d.y >= 0 && d.y <= H, `${d.f.name} ở ngoài màn hình (${d.x}, ${d.y})`);
    assert.equal(terrainHit(map, d.x, d.y, 0), null, `${d.f.name} nằm trong núi`);
    assert.notEqual(d.phase, "in", `${d.f.name} chưa bay vào được`);
  }
  assert.ok(shots.length > 5, `chỉ bắn ${shots.length} viên`);
  for (const s of shots) assert.ok(s.dmg > 0 && s.v > 0);
});

test("người chơi tàng hình hẳn: quái không bắn", () => {
  const [tx, ty] = getMap(stageOf(1).map).itemSpots[1];
  const { shots } = sim("bbb", 1, 8, { x: tx, y: ty, alive: true, hidden: true });
  assert.equal(shots.length, 0);
});

test("trùm: đổi giai đoạn theo máu, giai đoạn cuối có tên lửa và gọi lính", () => {
  const map = getMap(stageOf(10).map);
  const rnd = mulberry32(3);
  const boss = makeFoe(foeStats("X", 10), 0, map, rnd);
  const target = { x: 640, y: 600, alive: true, hidden: false };
  const shots = [];
  boss.hp = boss.maxHp * 0.2;
  for (let t = 0; t < 30; t += 1 / 30) shots.push(...stepFoe(boss, { map, target, others: [boss], dt: 1 / 30, rnd }));
  assert.equal(boss.stage, 3);
  assert.ok(shots.some(s => s.homing), "có tên lửa");
  assert.ok(shots.some(s => s.big), "đạn to");
  assert.ok((boss.summon ?? 0) > 0, "gọi lính");
});

test("điểm xuất phát nằm ngoài mép và điểm bay vào không trong núi", () => {
  const rnd = mulberry32(8);
  for (const id of MAP_IDS) {
    const map = getMap(id);
    for (let i = 0; i < 20; i++) {
      const e = entryPoint(map, i, rnd);
      assert.ok(e.x < 0 || e.x > W || e.y < 0 || e.y > H);
      assert.equal(terrainHit(map, e.inX, e.inY, 30), null);
    }
  }
});

test("bảng rơi: mảnh sắt phổ thông, mảnh trợ thủ hiếm; trùm chắc chắn rơi 1 mảnh trợ thủ", () => {
  for (const t of Object.values(LOOT)) assert.ok(t.scrap[0] >= 2, "quái nào cũng rơi vài mảnh sắt");
  assert.ok(LOOT.grunt.shard <= 0.03 && LOOT.elite.shard < 0.1, "mảnh trợ thủ hiếm");
  for (const n of [10, 20, 30]) { // ải trùm của từng chương
    const plan = rollLoot(n, mulberry32(7));
    assert.equal(plan.length, stageFoes(n).length);
    const bossAt = stageFoes(n).findIndex(c => FOES[c].boss);
    assert.ok(plan[bossAt].h === 1 && plan[bossAt].s >= 20);
  }
  const plan = rollLoot(STAGES.length, mulberry32(7));
  for (const x of plan) assert.ok(x.s >= 1, "quái nào cũng rơi mảnh sắt");
  // tỉ lệ mảnh trợ thủ của quái thường ~3%
  const rnd = mulberry32(42);
  let grunts = 0, shards = 0;
  for (let i = 0; i < 400; i++) {
    const p = rollLoot(1, rnd); // ải 1 toàn quái thường
    grunts += p.length;
    shards += lootTotal(p).shards;
  }
  const rate = shards / grunts;
  assert.ok(rate > 0.015 && rate < 0.05, `tỉ lệ ${rate.toFixed(3)}`);
});

test("bảng rơi nhận qua mạng: sai độ dài thì bỏ, số lạ thì về 0", () => {
  assert.deepEqual(cleanLoot([{ s: 1, h: 0 }], 1), []);
  const len = stageFoes(1).length;
  const raw = Array.from({ length: len }, (_, i) => (i ? { s: 2, h: 1 } : { s: -5, h: "x" }));
  const c = cleanLoot(raw, 1);
  assert.deepEqual(c[0], { s: 0, h: 0 });
  assert.deepEqual(lootTotal(c), { scrap: 2 * (len - 1), shards: len - 1 });
  assert.deepEqual(lootTotal(undefined), { scrap: 0, shards: 0 });
});

test("vé ải đủ lâu để tạm dừng giữa chừng", () => {
  assert.ok(RUN_MAX_MS >= 60 * 60 * 1000);
});

test("dự kiến rơi hiện cho người chơi khớp bảng rơi", () => {
  const n = STAGES.length;
  const pv = lootPreview(n);
  assert.equal(pv.shards.sure, 1, "ải trùm chắc chắn 1 mảnh trợ thủ");
  for (let i = 0; i < 50; i++) {
    const t = lootTotal(rollLoot(n, mulberry32(i)));
    assert.ok(t.scrap >= pv.scrap.lo && t.scrap <= pv.scrap.hi);
  }
  const p1 = lootPreview(1);
  assert.equal(p1.shards.sure, 0);
  assert.ok(p1.shards.chance > 5 && p1.shards.chance < 25, `ải 1: ${p1.shards.chance}%`);
});

test("đánh cùng nhau: tối đa 3 người, thêm quái thường, tinh anh/trùm trâu hơn; 1 người giữ nguyên ải", () => {
  assert.equal(COOP_MAX, 3);
  for (const st of STAGES) {
    assert.deepEqual(coopWaves(st.n, 1), st.waves);
    const w2 = coopWaves(st.n, 2), w3 = coopWaves(st.n, 3);
    assert.deepEqual(coopWaves(st.n, 9), w3, "quá 3 người tính như 3");
    st.waves.forEach((w, i) => {
      assert.ok(w2[i].startsWith(w) && w3[i].startsWith(w2[i].slice(0, w.length)));
      assert.ok(w3[i].length >= w2[i].length && w2[i].length > w.length, `ải ${st.n} đợt ${i + 1} đông hơn theo số người`);
      // chỉ thêm quái thường, số tinh anh / trùm không đổi
      const big = s => [...s].filter(c => FOES[c].elite || FOES[c].boss).length;
      assert.equal(big(w3[i]), big(w));
      assert.ok(w3[i].length <= w.length * 2 + 1, "không quá gấp đôi");
    });
    assert.equal(stageFoes(st.n, 3).length, w3.join("").length);
    assert.equal(rollLoot(st.n, mulberry32(1), 3).length, stageFoes(st.n, 3).length);
  }
  assert.deepEqual(coopMul(1, FOES.X), { hp: 1, dmg: 1, fire: 1 });
  const g = coopMul(3, FOES.b), e = coopMul(3, FOES.B), x = coopMul(3, FOES.X);
  assert.ok(x.hp > e.hp && e.hp > g.hp && g.hp > 1);
  assert.ok(x.hp <= 2.5 && x.fire > 1 && g.fire === 1);
  assert.ok(foeStats("X", 10, 3).hp > foeStats("X", 10, 1).hp);
});

test("vật phẩm của quái: trùm không nhặt, khiên đỡ đòn rồi hết hạn, hồi máu không quá tối đa", () => {
  const now = 1000;
  const map = getMap(MAP_IDS[0]);
  const foe = code => ({ ...makeFoe(FOES[code], 1, map, mulberry32(3)), phase: "fight" });
  assert.equal(foeCanTake(foe("X")), false);
  assert.equal(foeCanTake({ ...foe("b"), phase: "in" }), false);
  const d = foe("b");
  assert.equal(foeCanTake(d), true);
  d.hp = 1;
  foeApplyItem(d, "heal", now);
  assert.ok(d.hp > 1 && d.hp <= d.maxHp);
  foeApplyItem(d, "heal", now); foeApplyItem(d, "heal", now); foeApplyItem(d, "heal", now);
  assert.equal(d.hp, d.maxHp);
  foeApplyItem(d, "shield", now);
  assert.ok(foeShielded(d, now));
  const left = foeAbsorb(d, d.shieldHp + 5, now);
  assert.equal(left, 5);
  assert.equal(foeShielded(d, now), false);
  foeApplyItem(d, "shield", now);
  assert.equal(foeAbsorb(d, 7, now + 60000), 7, "khiên hết hạn thì không đỡ");
  foeApplyItem(d, "stealth", now);
  assert.ok(foeHidden(d, now) && !foeHidden(d, now + 6000));
  // không bao giờ rơi đồ từ trùm, tinh anh luôn rơi
  for (let i = 0; i < 50; i++) { assert.equal(dropsItem(FOES.X, Math.random), false); assert.equal(dropsItem(FOES.B, Math.random), true); }
});

test("quái chọn mục tiêu: người còn sống gần nhất", () => {
  const d = { x: 100, y: 100 };
  const t = pickTarget(d, [{ x: 900, y: 100, alive: true }, { x: 200, y: 120, alive: false }, { x: 400, y: 100, alive: true }]);
  assert.equal(t.x, 400);
  assert.equal(pickTarget(d, [{ x: 1, y: 1, alive: false }]), null);
});

test("quái biết đi nhặt đồ: máu thấp thì ưu tiên bình máu, bỏ qua món ở quá xa", () => {
  const map = getMap(MAP_IDS[0]);
  const [hx, hy] = map.itemSpots[1], [sx, sy] = map.itemSpots[2];
  const d = { ...makeFoe(FOES.b, 1, map, mulberry32(5)), phase: "fight" };
  d.x = (hx + sx) / 2; d.y = (hy + sy) / 2;
  const heal = { key: "h", type: "heal", x: hx, y: hy }, shield = { key: "s", type: "shield", x: sx, y: sy };
  d.hp = d.maxHp * 0.25;
  assert.ok(itemWorth(d, heal, 0) > itemWorth(d, shield, 0), "máu thấp: bình máu đáng hơn khiên");
  d.hp = d.maxHp;
  assert.ok(itemWorth(d, shield, 0) > itemWorth(d, heal, 0), "máu đầy: khiên đáng hơn bình máu");
  assert.equal(itemWorth(d, { key: "far", type: "heal", x: d.x + 2000, y: d.y }, 0), 0);
  // bay tới bình máu dù người chơi ở hướng khác
  d.hp = d.maxHp * 0.25;
  const target = { x: d.x - 300, y: d.y, alive: true };
  const before = Math.hypot(hx - d.x, hy - d.y);
  for (let i = 0; i < 30; i++) stepFoe(d, { map, target, items: [heal, shield], others: [d], dt: 1 / 30, now: i * 33, rnd: mulberry32(i) });
  assert.equal(d.chase, "h");
  assert.ok(Math.hypot(hx - d.x, hy - d.y) < before - 40, "tiến lại gần bình máu");
  // món đã bị nhặt mất thì thôi đuổi
  stepFoe(d, { map, target, items: [shield], others: [d], dt: 1 / 30, now: 2000, rnd: mulberry32(1) });
  assert.notEqual(d.chase, "h");
});

test("quái cất đồ vào túi và dùng đúng lúc", () => {
  const map = getMap(MAP_IDS[0]);
  // hai chỗ trống nhìn thấy nhau (không bị núi che), cách nhau vừa tầm bắn
  let from = null, to = null;
  for (const a of map.itemSpots) for (const b of map.itemSpots) {
    const dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (!from && dd > 150 && dd < 300 && !pathBlocked(map, a[0], a[1], b[0], b[1])) { from = a; to = b; }
  }
  assert.ok(from, "cần một cặp chỗ trống thấy nhau");
  const mk = () => { const d = { ...makeFoe(FOES.b, 1, map, mulberry32(7)), phase: "fight" }; d.x = from[0]; d.y = from[1]; return d; };
  const far = { x: from[0] + 2000, y: from[1], alive: true };
  // máu đầy: giữ bình máu, chưa uống; máu tụt thì uống
  let d = mk();
  foeTakeItem(d, "heal", 0);
  assert.equal(d.bag.length, 1);
  assert.equal(foeUseItems(d, { map, target: far, now: 100 }), null);
  d.hp = d.maxHp * 0.3;
  assert.equal(foeUseItems(d, { map, target: far, now: 200 }), "heal");
  assert.ok(d.hp > d.maxHp * 0.6 && d.bag.length === 0);
  // khiên: chờ tới khi bị bắn trúng mà người chơi ở gần
  d = mk();
  foeTakeItem(d, "shield", 0);
  const close = { x: to[0], y: to[1], alive: true };
  assert.equal(foeUseItems(d, { map, target: close, now: 100 }), null);
  foeAbsorb(d, 3, 150);
  assert.equal(foeUseItems(d, { map, target: close, now: 200 }), "shield");
  assert.ok(foeShielded(d, 300));
  // bắn nhanh: chỉ bật khi người chơi trong tầm
  d = mk();
  foeTakeItem(d, "rapid", 0);
  assert.equal(foeUseItems(d, { map, target: far, now: 100 }), null);
  assert.equal(foeUseItems(d, { map, target: close, now: 200 }), "rapid");
  // giữ quá lâu mà chưa có dịp thì dùng luôn
  d = mk();
  foeTakeItem(d, "triple", 0);
  assert.equal(foeUseItems(d, { map, target: null, now: FOE_HOLD_MS + 10 }), "triple");
  // túi đầy: món nhặt thêm dùng ngay; hộp đạn không vào túi
  d = mk();
  for (let i = 0; i < FOE_BAG; i++) foeTakeItem(d, "missile", 0);
  foeTakeItem(d, "stealth", 0);
  assert.equal(d.bag.length, FOE_BAG);
  assert.ok(foeHidden(d, 100), "túi đầy thì tàng hình dùng ngay");
  const e = mk();
  foeTakeItem(e, "ammo", 0);
  assert.equal(e.bag.length, 0);
  // không dùng hai món liền nhau trong một nhịp
  const g = mk();
  foeTakeItem(g, "rapid", 0); foeTakeItem(g, "triple", 0);
  assert.equal(foeUseItems(g, { map, target: close, now: 100 }), "rapid");
  assert.equal(foeUseItems(g, { map, target: close, now: 150 }), null);
  assert.equal(foeUseItems(g, { map, target: close, now: 800 }), "triple");
});
