/* Xưởng máy bay: giá nâng cấp, chỉ số theo cấp, ô trợ thủ theo máy bay đang lái, giới hạn sức mạnh tổng */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PLANE_MAX_LV, PLANE_GROWTH, planeUpCost, planeTotalCost, cleanPlanes, planeBonus, applyPlaneLevel,
  gearOf, cleanGear, activeHelpers, planeLvOf, planeCfg, kindIdx,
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
  assert.deepEqual(cleanGear({ p: [4], h: [{ id: "medic", lv: 2 }, { id: "x", lv: 1 }] }), { p: [4, 1, 1], h: [{ id: "medic", lv: 2 }] });
});

test("mỗi kiểu lên Lv10 mạnh thêm chừng 25% và giữ thế mạnh riêng", () => {
  for (let kind = 0; kind < 3; kind++) {
    const cfg = shipCfg(normCfg(null), 1 + 4 * kind);
    assert.equal(applyPlaneLevel(cfg, kind, 1), cfg);
    const r = power(applyPlaneLevel(cfg, kind, PLANE_MAX_LV)) / power(cfg);
    assert.ok(r > 1.15 && r < 1.3, `kiểu ${kind}: gấp ${r.toFixed(3)}`);
  }
  assert.ok(planeBonus(0, 10).hp > planeBonus(2, 10).hp, "hạng nặng thêm máu nhiều hơn");
  assert.ok(planeBonus(2, 10).fireRate > planeBonus(1, 10).fireRate, "cơ động bắn nhanh hơn");
  assert.equal(planeBonus(0, 10).speed, undefined);
  for (const g of PLANE_GROWTH) for (const v of Object.values(g)) assert.ok(v > 0);
});

test("trợ thủ bay theo tuỳ cấp máy bay đang lái", () => {
  const user = { planes: [1, 3, 5], helpers: { medic: 2, gunner: 4 }, equip: ["gunner", "medic"] };
  const gear = gearOf(user);
  assert.deepEqual(gear, { p: [1, 3, 5], h: [{ id: "gunner", lv: 4 }, { id: "medic", lv: 2 }] });
  assert.equal(kindIdx(2), 0);
  assert.equal(kindIdx(7), 1);
  assert.equal(kindIdx(11), 2);
  assert.equal(planeLvOf(gear, 6), 3);
  assert.deepEqual(activeHelpers(gear, 0), [], "hạng nặng Lv1: chưa có ô");
  assert.deepEqual(activeHelpers(gear, 5), [{ id: "gunner", lv: 4 }], "cân bằng Lv3: một ô");
  assert.equal(activeHelpers(gear, 9).length, 2, "cơ động Lv5: hai ô");
  assert.equal(activeHelpers(null, 9).length, 0);
});

test("chỉ số trận = kiểu máy bay → cấp máy bay → trợ thủ đang bay theo", () => {
  const cfg = normCfg(null);
  const gear = { p: [1, 5, 1], h: [{ id: "gunner", lv: 10 }] };
  assert.deepEqual(planeCfg(cfg, 4, null), shipCfg(cfg, 4));
  assert.deepEqual(planeCfg(cfg, 0, gear), shipCfg(cfg, 0), "Lv1, chưa có ô: như gốc");
  assert.deepEqual(planeCfg(cfg, 4, gear), applyHelpers(applyPlaneLevel(shipCfg(cfg, 4), 1, 5), gear.h));
});

test("cân bằng PvP: máy bay Lv10 + 2 trợ thủ cấp tối đa vẫn dưới 60%", () => {
  let worst = 0;
  for (let kind = 0; kind < 3; kind++) {
    const ship = 1 + 4 * kind;
    const base = power(shipCfg(normCfg(null), ship));
    for (const a of HELPER_IDS) for (const b of HELPER_IDS) {
      if (a === b) continue;
      const gear = { p: [10, 10, 10], h: [a, b].map(id => ({ id, lv: HELPER_MAX_LV })) };
      worst = Math.max(worst, power(planeCfg(normCfg(null), ship, gear)) / base);
    }
  }
  assert.ok(worst < 1.6, `mạnh nhất gấp ${worst.toFixed(2)} lần`);
  assert.ok(worst > 1.35, "đầu tư tối đa phải thấy rõ");
});
