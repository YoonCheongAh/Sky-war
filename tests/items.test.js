import { test } from "node:test";
import assert from "node:assert/strict";
import { ITEMS, itemOf, nextBoost, boostLeft, expMul, boughtToday, boughtWeek, leftToday, leftWeek, BOOST_HOUR, BOOST_MAX } from "../src/SkyWar/skyWarItems.js";
import { planeTotalCost } from "../src/SkyWar/skyWarHangar.js";

test("vật phẩm: id không trùng, có giá, món giới hạn có số mỗi ngày", () => {
  assert.equal(new Set(ITEMS.map(x => x.id)).size, ITEMS.length);
  for (const x of ITEMS) assert.ok(x.gold > 0 && x.name && x.note);
  assert.equal(itemOf("scrap").day, 5);
  assert.equal(itemOf("nope"), null);
});

test("thẻ EXP: cộng dồn từng giờ, không quá 3 giờ, hết hạn thì về x1", () => {
  const now = 1_000_000;
  const a = nextBoost(null, now);
  assert.equal(a, now + BOOST_HOUR);
  const b = nextBoost(a, now);
  const c = nextBoost(b, now);
  assert.equal(c, now + BOOST_MAX);
  assert.equal(nextBoost(c, now), null);
  assert.equal(nextBoost(now - 5000, now), now + BOOST_HOUR); // thẻ cũ đã hết thì tính từ bây giờ
  assert.equal(expMul({ boost: { exp: a } }, now), 2);
  assert.equal(expMul({ boost: { exp: a } }, a + 1), 1);
  assert.equal(boostLeft({}, now), 0);
});

test("giới hạn mỗi ngày tính theo ngày đã lưu", () => {
  const u = { shopDay: { day: "2026-12-23", n: { scrap: 4 } } };
  assert.equal(leftToday(itemOf("scrap"), boughtToday(u, "2026-12-23")), 1);
  assert.equal(leftToday(itemOf("scrap"), boughtToday(u, "2026-12-24")), 5);
  assert.equal(leftToday(itemOf("exp2"), {}), Infinity);
});

test("sắt mua bằng vàng không rẻ hơn tự cày: nâng 1 kiểu lên Lv10 chỉ bằng thùng sắt tốn nhiều ngày", () => {
  const need = planeTotalCost().scrap;
  const perDay = itemOf("scrap").day * itemOf("scrap").give.scrap;
  assert.ok(need / perDay > 7, `chỉ cần ${need / perDay} ngày`);
});

test("giới hạn mỗi tuần: mọi món đều có, tuần chặt hơn tổng 7 ngày, sang tuần mới thì về 0", () => {
  for (const x of ITEMS) {
    assert.ok(x.week > 0, x.id);
    if (x.day) assert.ok(x.week < x.day * 7, x.id);
  }
  const u = { shopWeek: { wk: 3000, n: { shard: 6, scrap: 3 } } };
  assert.equal(leftWeek(itemOf("shard"), boughtWeek(u, 3000)), 0);
  assert.equal(leftWeek(itemOf("scrap"), boughtWeek(u, 3000)), 17);
  assert.equal(leftWeek(itemOf("shard"), boughtWeek(u, 3001)), 6);
  assert.equal(leftWeek(itemOf("rename"), {}), 1);
});
