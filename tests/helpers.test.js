/* Trợ thủ: giá (vàng + mảnh), hiệu ứng theo cấp, ô mang theo, áp lên chỉ số trận, hình drone */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HELPERS, HELPER_IDS, HELPER_MAX_LV, SLOT_LEVELS, RARITIES, ROLES, helperCost, helperTotalCost, effectValue, effectText, slotCount,
  cleanOwned, cleanEquip, loadoutOf, cleanLoadout, helperBonus, applyHelpers, rewardBonus,
} from "../src/SkyWar/skyWarHelpers.js";
import { DRONE_ROWS, droneOf, droneTier } from "../src/SkyWar/skyWarDroneShapes.js";
import { normCfg } from "../src/SkyWar/skyWarConfig.js";
import { shipCfg } from "../src/SkyWar/skyWarTeams.js";

test("danh sách: id không trùng, mỗi trợ thủ có hiệu ứng hợp lệ", () => {
  assert.equal(new Set(HELPER_IDS).size, HELPERS.length);
  for (const h of HELPERS) {
    assert.ok(RARITIES[h.rarity], h.id);
    assert.ok(ROLES[h.role] && DRONE_ROWS[h.role], `${h.id} có vai trò và dáng drone`);
    assert.equal(typeof h.color, "string");
    assert.ok(h.effects.length >= 1, h.id);
    for (const e of h.effects) assert.ok(e.base > 0 && e.per > 0, `${h.id}.${e.key}`);
  }
});

test("giá: thuê chỉ tốn vàng, nâng cấp tốn vàng + mảnh tăng dần; hiếm đắt hơn thường", () => {
  for (const id of HELPER_IDS) {
    assert.equal(helperCost(id, HELPER_MAX_LV), null);
    assert.equal(helperCost(id, 0).shards, 0, `${id}: thuê không cần mảnh`);
    for (let lv = 1; lv < HELPER_MAX_LV - 1; lv++) {
      assert.ok(helperCost(id, lv + 1).gold > helperCost(id, lv).gold, `${id} cấp ${lv}`);
      assert.ok(helperCost(id, lv + 1).shards > helperCost(id, lv).shards, `${id} cấp ${lv} mảnh`);
    }
  }
  assert.equal(helperCost("khong-co", 0), null);
  assert.equal(helperCost("medic", 1.5), null);
  assert.ok(helperTotalCost("gunner").gold > helperTotalCost("medic").gold);
  assert.ok(helperTotalCost("ace").shards > helperTotalCost("gunner").shards);
  // nâng hết một trợ thủ thường tốn khoảng một tuần chơi ải, không quá rẻ cũng không quá đắt
  const common = helperTotalCost("medic");
  assert.ok(common.gold > 4000 && common.gold < 10000, `trợ thủ thường tốn ${common.gold} vàng`);
  assert.equal(common.shards, 45);
});

test("hiệu ứng tăng đều theo cấp và chữ hiển thị đúng", () => {
  const medic = HELPERS.find(h => h.id === "medic").effects[0];
  assert.equal(effectValue(medic, 1), 5);
  assert.equal(effectValue(medic, 10), 23);
  assert.equal(effectValue(medic, 99), 23, "kẹp ở cấp tối đa");
  assert.equal(effectText(medic, 3), "+9 máu");
  const nav = HELPERS.find(h => h.id === "navigator").effects[0];
  assert.equal(effectText(nav, 2), "+2,5%");
});

test("ô mang theo mở theo cấp máy bay (Lv1, Lv5); chỉ mang trợ thủ đã thuê, không trùng, tối đa 2", () => {
  assert.deepEqual(SLOT_LEVELS, [1, 5]);
  assert.equal(slotCount(1), 1);
  assert.equal(slotCount(2), 1);
  assert.equal(slotCount(3), 1);
  assert.equal(slotCount(4), 1);
  assert.equal(slotCount(5), 2);
  assert.equal(slotCount(10), 2);
  const owned = { medic: 3, gunner: 1, fake: 5, ace: 0, armorer: 2 };
  assert.deepEqual(cleanOwned(owned), { medic: 3, gunner: 1, armorer: 2 });
  assert.deepEqual(cleanEquip(["medic", "medic", "ace", "gunner", "armorer"], owned), ["medic", "gunner"]);
  assert.deepEqual(loadoutOf({ helpers: owned, equip: ["gunner", "medic"] }), [{ id: "gunner", lv: 1 }, { id: "medic", lv: 3 }]);
  assert.deepEqual(cleanLoadout([{ id: "medic", lv: 99 }, { id: "x", lv: 1 }, { id: "gunner", lv: 2 }, { id: "gunner", lv: 2 }]), [{ id: "gunner", lv: 2 }]);
});

test("áp lên chỉ số trận: cộng đúng, đạn vô hạn giữ nguyên, không có trợ thủ thì không đổi", () => {
  const cfg = shipCfg(normCfg(null), 4);
  assert.equal(applyHelpers(cfg, []), cfg);
  const c = applyHelpers(cfg, [{ id: "medic", lv: 10 }, { id: "armorer", lv: 10 }]);
  assert.equal(c.healAmt, cfg.healAmt + 23);
  assert.equal(c.hp, Math.round(cfg.hp * 1.121));
  assert.equal(applyHelpers({ ...cfg, ammoStart: 0 }, [{ id: "quarter", lv: 10 }]).ammoStart, 0);
  // trợ thủ thưởng không đổi chỉ số trận
  assert.deepEqual(applyHelpers(cfg, [{ id: "treasure", lv: 10 }]), { ...cfg });
  assert.deepEqual(rewardBonus([{ id: "treasure", lv: 10 }, { id: "scholar", lv: 1 }]), { gold: 23, exp: 5 });
});

test("drone: mỗi dáng 3 đời khác nhau (13, 15, 15 điểm ảnh), đối xứng trái phải", () => {
  for (const [role, tiers] of Object.entries(DRONE_ROWS)) {
    assert.equal(tiers.length, 3, role);
    assert.notDeepEqual(tiers[1], tiers[2]);
    tiers.forEach((rows, i) => {
      const n = [13, 15, 15][i];
      assert.equal(rows.length, n, role);
      for (const r of rows) {
        assert.equal(r.length, n, `${role}: ${r}`);
        assert.equal(r, [...r].reverse().join(""), `${role} đối xứng: ${r}`);
      }
    });
  }
});

test("drone đổi dáng ở cấp 5 và 10; cùng đời thì cùng một đối tượng (stepDrones so sánh theo đối tượng)", () => {
  assert.deepEqual([undefined, 1, 4, 5, 9, 10].map(droneTier), [1, 1, 1, 2, 2, 3]);
  assert.equal(droneOf("medic", 5), droneOf("medic", 9));
  assert.notEqual(droneOf("medic", 9), droneOf("medic", 10));
  assert.equal(droneOf("constructor", 1), null);
});

test("hai trợ thủ cấp tối đa: thấy rõ khác biệt nhưng không quá 30%", () => {
  const cfg = shipCfg(normCfg(null), 4);
  const power = c => c.fireRate * c.bulletDmg * c.hp;
  const base = power(cfg);
  let best = 0;
  for (const a of HELPER_IDS) for (const b of HELPER_IDS) {
    if (a === b) continue;
    best = Math.max(best, power(applyHelpers(cfg, [a, b].map(id => ({ id, lv: HELPER_MAX_LV })))) / base);
  }
  assert.ok(best < 1.3, `mạnh nhất gấp ${best.toFixed(2)} lần`);
  assert.ok(best > 1.15, "trợ thủ cấp tối đa phải thấy rõ khác biệt");
  assert.ok(helperBonus([{ id: "gunner", lv: 10 }, { id: "ace", lv: 10 }]).fireRate < 20);
});

test("drone bay kèm: hai bên máy bay, không chạm thân, không lên vùng tên + thanh máu", async () => {
  const { droneOffset, droneEdge, keepOffset, DRONE_GAP, DRONE_BAND } = await import("../src/SkyWar/skyWarDroneShapes.js");
  for (let deg = 0; deg < 360; deg += 5) {
    const a = (deg * Math.PI) / 180;
    for (const t of [0, 0.3, 0.9, 1.7]) {
      const l = droneOffset(0, a, t), r = droneOffset(1, a, t);
      assert.ok(l.x < 0 && r.x > 0, `${deg}°: ô 1 bên trái, ô 2 bên phải`);
      for (const o of [l, r]) {
        assert.ok(Math.hypot(o.x, o.y) >= DRONE_GAP - 1e-9, `${deg}°: sát thân máy bay`);
        assert.ok(o.y >= DRONE_BAND[0] && o.y <= DRONE_BAND[1], `${deg}°: lệch dọc ${o.y}`);
      }
    }
  }
  // đang chuyển đội hình (khoảng lệch trung gian) cũng bị đẩy ra khỏi thân và vùng nhãn
  const o = keepOffset({ x: 5, y: -60 }, 1);
  assert.ok(o.x > 0 && o.y >= DRONE_BAND[0] && Math.hypot(o.x, o.y) >= DRONE_GAP - 1e-9);
  // sát mép: drone phía đó vòng vào trong, chiếc kia dạt ra ngoài; không chồng nhau, vẫn trong màn hình
  const W = 1280;
  for (const [px, edge] of [[W - 34, 1], [34, -1]]) {
    assert.equal(droneEdge(px, W), edge);
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const l = droneOffset(0, a, 0, edge), r = droneOffset(1, a, 0, edge);
      for (const d of [l, r]) assert.ok(d.x * edge < 0 && px + d.x > 24 && px + d.x < W - 24, `${deg}°: ngoài màn hình`);
      assert.ok(Math.abs(r.x - l.x) >= 26, "hai drone không chồng nhau");
      // chỉ một drone thì luôn bay sát máy bay, không chừa chỗ cho chiếc thứ hai
      assert.ok(Math.abs(droneOffset(0, a, 0, edge, 1).x) <= 70);
    }
  }
  // rung quanh ngưỡng mép không làm drone đảo bên liên tục
  let was = 0, flips = 0;
  for (let i = 0; i < 200; i++) { const e = droneEdge(W - 106 + Math.sin(i) * 8, W, was); if (e !== was) flips++; was = e; }
  assert.ok(flips <= 1);
});

test("drone ở 4 góc màn: luôn trong phần màn nhìn thấy, không chạm thân, không đè nhau, không nhảy cóc", async () => {
  const { stepDrones, droneBand, DRONE_GAP } = await import("../src/SkyWar/skyWarDroneShapes.js");
  const W = 1280, H = 720, R = 15, VIS = { x0: 24, x1: W - 24, y0: 30, y1: H - 30 }; // màn trận cắt tối đa 24 / 30px
  // khoảng dọc: sát mép dưới drone lên ngang thân, sát mép trên xuống dưới (nhãn đã nằm dưới), không lên vùng nhãn
  assert.deepEqual(droneBand(360), [-4, 30]);
  const [blo, bhi] = droneBand(700);
  assert.ok(blo >= -25 && 700 + bhi + R <= VIS.y1 + 1);
  const [tlo, thi] = droneBand(20);
  assert.ok(thi <= 27 && 20 + tlo - R >= VIS.y0);
  const corners = [[20, 20], [1260, 20], [20, 700], [1260, 700], [60, 690], [1220, 30]];
  const paths = corners.flatMap(([cx, cy]) => [
    t => ({ x: cx, y: cy, a: t * 1.5 }), // đứng ở góc, xoay đủ hướng
    t => { const k = Math.min(1, t / 2); return { x: 640 + (cx - 640) * k, y: 360 + (cy - 360) * k }; }, // bay từ giữa vào góc
    t => ({ x: Math.min(1260, Math.max(20, cx + Math.sin(t * 2) * 120)), y: Math.min(700, Math.max(20, cy + Math.cos(t * 2) * 90)) }), // lượn quanh góc
  ]);
  const dt = 1 / 60;
  for (const [pi, path] of paths.entries()) for (const n of [1, 2]) {
    const book = {}, hs = Array.from({ length: n }, (_, i) => ({ id: i }));
    let prev = path(0), last = null;
    for (let f = 0; f < 300; f++) {
      const t = f * dt, q = path(t), p = { x: q.x, y: q.y, a: q.a ?? (Math.atan2(q.y - prev.y, q.x - prev.x) || 0) };
      prev = q;
      stepDrones(book, [{ key: "me", p, helpers: hs }], dt, t, W, H);
      const ds = book.me;
      if (f < 30) { last = ds.map(d => [d.ox, d.oy]); continue; }
      ds.forEach((d, i) => {
        const at = `đường ${pi}, ${n} drone, khung ${f}, drone ${i} (${d.x.toFixed(0)},${d.y.toFixed(0)})`;
        assert.ok(d.x - R >= VIS.x0 - 1 && d.x + R <= VIS.x1 + 1 && d.y - R >= VIS.y0 - 1 && d.y + R <= VIS.y1 + 1, `${at}: ra ngoài màn`);
        assert.ok(Math.hypot(d.ox, d.oy) >= DRONE_GAP - 1, `${at}: sát thân`);
        assert.ok(Math.hypot(d.ox - last[i][0], d.oy - last[i][1]) <= 20, `${at}: nhảy cóc`);
      });
      if (n === 2) assert.ok(Math.hypot(ds[0].x - ds[1].x, ds[0].y - ds[1].y) >= 26, `đường ${pi} khung ${f}: hai drone đè nhau`);
      last = ds.map(d => [d.ox, d.oy]);
    }
  }
});
