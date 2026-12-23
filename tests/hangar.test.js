/* Xưởng máy bay: giá nâng cấp, điểm chỉ số tự cộng, ô trợ thủ theo máy bay đang lái, giới hạn sức mạnh tổng */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLANE_MAX_LV, PLANE_STATS, STAT_CAPS, POINTS_PER_LV, planeUpCost, planeTotalCost, cleanPlanes, cleanAlloc, allocOk,
  pointsOf, freePoints, applyAlloc, gearOf, cleanGear, activeHelpers, planeLvOf, planeCfg, kindIdx, testGear, equipCap,
} from "../src/SkyWar/skyWarHangar.js";
import { HELPER_IDS, HELPER_MAX_LV, applyHelpers } from "../src/SkyWar/skyWarHelpers.js";
import { normCfg } from "../src/SkyWar/skyWarConfig.js";
import { shipCfg } from "../src/SkyWar/skyWarTeams.js";

const power = c => c.fireRate * c.bulletDmg * c.hp;

test("giá nâng máy bay tăng dần theo cấp, tối đa thì hết", () => {
  assert.equal(planeUpCost(0), null);
  assert.equal(planeUpCost(PLANE_MAX_LV), null);
  for (let lv = 1; lv < PLANE_MAX_LV - 1; lv++) {
    assert.ok(planeUpCost(lv + 1).gold > planeUpCost(lv).gold);
    assert.ok(planeUpCost(lv + 1).scrap > planeUpCost(lv).scrap);
  }
  const all = planeTotalCost();
  assert.ok(all.gold > 6000 && all.gold < 14000, `một kiểu lên Lv10 tốn ${all.gold} vàng`);
  assert.ok(all.scrap > 500 && all.scrap < 1500, `một kiểu lên Lv10 tốn ${all.scrap} mảnh sắt`);
});

test("chuẩn hoá cấp máy bay: thiếu hay sai thì là 1", () => {
  assert.deepEqual(cleanPlanes(undefined), [1, 1, 1]);
  assert.deepEqual(cleanPlanes([3, 0, 99]), [3, 1, 1]);
  assert.deepEqual(cleanPlanes([2, 5.5, 10]), [2, 1, 10]);
  const z = [0, 0, 0, 0, 0];
  assert.deepEqual(cleanGear({ p: [4], h: [{ id: "medic", lv: 2 }, { id: "x", lv: 1 }] }), { p: [4, 1, 1], a: [z, z, z], h: [{ id: "medic", lv: 2 }], c: { s: [null, null, null], t: null } });
});

test("điểm chỉ số: mỗi cấp thêm điểm, mỗi chỉ số có giới hạn riêng theo kiểu", () => {
  assert.equal(pointsOf(1), 0);
  assert.equal(pointsOf(4), 3 * POINTS_PER_LV);
  assert.equal(pointsOf(PLANE_MAX_LV), (PLANE_MAX_LV - 1) * POINTS_PER_LV);
  assert.ok(allocOk(0, 3, [2, 2, 2, 0, 0]));
  assert.ok(!allocOk(0, 3, [3, 2, 2, 0, 0]), "vượt số điểm");
  assert.ok(!allocOk(0, 10, [11, 0, 0, 0, 0]), "vượt giới hạn máu của hạng nặng");
  assert.ok(!allocOk(0, 3, [1, -1, 0, 0, 0]));
  assert.ok(!allocOk(0, 3, [1.5, 0, 0, 0, 0]));
  assert.ok(!allocOk(0, 3, [1, 0, 0, 0]), "thiếu ô");
  assert.equal(freePoints(1, 3, [1, 1, 0, 0, 0]), 4);
  // tổng số lần cộng được phải nhiều hơn số điểm ở Lv10: luôn phải chọn
  for (const caps of STAT_CAPS) {
    assert.equal(caps.length, PLANE_STATS.length);
    assert.ok(caps.reduce((a, v) => a + v, 0) > pointsOf(PLANE_MAX_LV));
  }
  assert.ok(STAT_CAPS[0][0] > STAT_CAPS[2][0], "hạng nặng cộng máu được nhiều lần hơn cơ động");
  assert.ok(STAT_CAPS[2][2] > STAT_CAPS[0][2], "cơ động cộng tốc bắn được nhiều lần hơn hạng nặng");
  // điểm sai hoặc vượt cấp (vd. cấp bị hạ) thì kiểu đó về 0, kiểu khác giữ nguyên
  assert.deepEqual(cleanAlloc([[3, 0, 0, 0, 0], [9, 9, 9, 0, 0], "x"], [2, 2, 1]), [[3, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
});

test("áp điểm: cộng đúng phần trăm từng chỉ số, đạn vô hạn vẫn vô hạn", () => {
  const cfg = shipCfg(normCfg(null), 5);
  assert.equal(applyAlloc(cfg, [0, 0, 0, 0, 0]), cfg);
  const c = applyAlloc(cfg, [5, 0, 0, 0, 2]);
  assert.equal(c.hp, Math.round(cfg.hp * 1.05));
  assert.equal(c.bulletDmg, cfg.bulletDmg);
  assert.equal(c.ammoStart, Math.round(cfg.ammoStart * 1.08));
  assert.equal(applyAlloc({ ...cfg, ammoStart: 0 }, [0, 0, 0, 0, 6]).ammoStart, 0);
});

test("dồn hết điểm vào máu × tốc bắn × sát thương: mạnh thêm tối đa chừng 25%", () => {
  for (let kind = 0; kind < 3; kind++) {
    const cfg = shipCfg(normCfg(null), 1 + 4 * kind);
    // tham lam: điểm đổ vào máu / sát thương / tốc bắn tới giới hạn, còn thừa mới sang tốc bay / đạn
    let left = pointsOf(PLANE_MAX_LV);
    const arr = STAT_CAPS[kind].map((cap, i) => { const v = i < 3 ? Math.min(cap, left) : 0; left -= v; return v; });
    for (let i = 3; i < arr.length && left > 0; i++) { const v = Math.min(STAT_CAPS[kind][i], left); arr[i] = v; left -= v; }
    assert.ok(allocOk(kind, PLANE_MAX_LV, arr));
    const r = power(applyAlloc(cfg, arr)) / power(cfg);
    assert.ok(r > 1.15 && r < 1.3, `kiểu ${kind}: gấp ${r.toFixed(3)}`);
  }
});

test("trợ thủ bay theo tuỳ cấp máy bay đang lái", () => {
  const user = { planes: [1, 3, 5], alloc: [null, [2, 2, 2, 0, 0], [0, 0, 6, 6, 0]], helpers: { medic: 2, gunner: 4 }, equip: ["gunner", "medic"] };
  const gear = gearOf(user);
  assert.deepEqual(gear, { p: [1, 3, 5], a: [[0, 0, 0, 0, 0], [2, 2, 2, 0, 0], [0, 0, 6, 6, 0]], h: [{ id: "gunner", lv: 4 }, { id: "medic", lv: 2 }], c: { s: [null, null, null], t: null } });
  assert.equal(kindIdx(2), 0);
  assert.equal(kindIdx(7), 1);
  assert.equal(kindIdx(11), 2);
  assert.equal(planeLvOf(gear, 6), 3);
  assert.deepEqual(activeHelpers(gear, 0), [{ id: "gunner", lv: 4 }], "hạng nặng Lv1: một ô");
  assert.deepEqual(activeHelpers(gear, 5), [{ id: "gunner", lv: 4 }], "cân bằng Lv3: một ô");
  assert.equal(activeHelpers(gear, 9).length, 2, "cơ động Lv5: hai ô");
  assert.equal(activeHelpers(null, 9).length, 0);
  // lắp được mấy ô: theo máy bay cấp cao nhất; chưa có máy bay Lv5 thì cấm lắp ô 2
  assert.equal(equipCap(undefined), 1);
  assert.equal(equipCap([4, 4, 4]), 1);
  assert.equal(equipCap([1, 5, 2]), 2);
});

test("chỉ số trận = kiểu máy bay → cấp máy bay → trợ thủ đang bay theo", () => {
  const cfg = normCfg(null);
  const gear = { p: [1, 5, 1], a: [null, [4, 0, 4, 4, 0]], h: [{ id: "gunner", lv: 10 }] };
  assert.deepEqual(planeCfg(cfg, 4, null), shipCfg(cfg, 4));
  assert.deepEqual(planeCfg(cfg, 0, gear), applyHelpers(shipCfg(cfg, 0), gear.h), "Lv1: ô 1 đã có trợ thủ bay theo");
  assert.deepEqual(planeCfg(cfg, 4, gear), applyHelpers(applyAlloc(shipCfg(cfg, 4), [4, 0, 4, 4, 0]), gear.h));
  // phòng tập thử drone: máy bay tạm đủ cấp mở 2 ô, giữ nguyên điểm đã cộng
  const t = testGear(gear, [{ id: "medic", lv: 3 }]);
  assert.deepEqual(t.a[1], [4, 0, 4, 4, 0]);
  assert.ok(t.p.every(lv => lv >= 5));
});

/** Cách cộng điểm mạnh nhất (máu × tốc bắn × sát thương) cho một kiểu ở Lv10 */
function best(kind) {
  let left = pointsOf(PLANE_MAX_LV);
  return STAT_CAPS[kind].map((cap, i) => { const v = i < 3 ? Math.min(cap, left) : 0; left -= v; return v; });
}

test("cân bằng PvP: máy bay Lv10 cộng điểm mạnh nhất + 2 trợ thủ cấp tối đa vẫn dưới 60%", () => {
  let worst = 0;
  for (let kind = 0; kind < 3; kind++) {
    const ship = 1 + 4 * kind;
    const base = power(shipCfg(normCfg(null), ship));
    for (const a of HELPER_IDS) for (const b of HELPER_IDS) {
      if (a === b) continue;
      const gear = { p: [10, 10, 10], a: [best(0), best(1), best(2)], h: [a, b].map(id => ({ id, lv: HELPER_MAX_LV })) };
      worst = Math.max(worst, power(planeCfg(normCfg(null), ship, gear)) / base);
    }
  }
  assert.ok(worst < 1.6, `mạnh nhất gấp ${worst.toFixed(2)} lần`);
  assert.ok(worst > 1.35, "đầu tư tối đa phải thấy rõ");
});
