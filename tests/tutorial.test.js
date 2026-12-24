import test from "node:test";
import assert from "node:assert/strict";
import { ITEM_TOUR, newTut, stepTut, tutSpot, tutTargets, TUT_STEPS, TUT_GOLD, PRAISE_MS, DODGE_TRIES } from "../src/SkyWar/skyWarTutorial.js";
import { HELPERS, helperCost } from "../src/SkyWar/skyWarHelpers.js";
import { activeItems, W, H } from "../src/SkyWar/skyWarPhysics.js";

const idle = { moved: 0, kills: 0, hits: 0, shield: false, held: false, foeMissile: false, myMissile: false, item: false, picks: 0 };

/** Chạy bài học với một phi công giả; play(tut, w) sửa trạng thái w trước mỗi khung */
function run(play, limit = 120_000) {
  const tut = newTut(), w = { ...idle }, log = [];
  for (let now = 0; now < limit; now += 50) {
    play(tut, w, now);
    const out = stepTut(tut, { ...w, now });
    if (out.enter) log.push(TUT_STEPS[tut.step].id);
    if (out.drop) { w.item = true; w.dropType = out.drop; log.push(`drop:${out.drop}`); }
    if (out.fire) { w.foeMissile = true; w.until = now + 1500; log.push("fire"); }
    if (out.finish) return { log, now, tut };
  }
  return { log, tut, now: null };
}
const pilot = hitBy => (tut, w, now) => {
  const id = TUT_STEPS[tut.step]?.id;
  w.moved = id === "fly" ? 12 : 0;
  if (tut.okAt) return;
  if (id === "shoot" && tut.since != null) w.kills = 1;
  if (id === "shield" && w.item) { w.item = false; w.shield = true; }
  if (id === "items" && w.item) { w.item = false; w.picks += 1; }
  if (id === "dodge" && w.foeMissile && now >= w.until) { w.foeMissile = false; if (hitBy) w.hits += 1; }
  if (id === "missile") {
    if (w.item) { w.item = false; w.held = true; }
    else if (w.held) { w.held = false; w.myMissile = true; }
    else if (w.myMissile) w.myMissile = false;
  }
};

test("bài học đi đủ sáu bước theo thứ tự rồi kết thúc", () => {
  const { log, now } = run(pilot(false));
  assert.deepEqual(log.filter(x => TUT_STEPS.some(s => s.id === x)), TUT_STEPS.map(s => s.id));
  assert.ok(log.includes("drop:shield") && log.includes("drop:missile"));
  assert.deepEqual(log.filter(x => ITEM_TOUR.some(i => x === `drop:${i.type}`)), ITEM_TOUR.map(i => `drop:${i.type}`), "mỗi món thả đúng một lần");
  assert.ok(now >= PRAISE_MS * TUT_STEPS.length);
});

test("trúng tên lửa thì được thử lại, quá số lần vẫn cho qua", () => {
  const { log, now } = run(pilot(true));
  assert.equal(log.filter(x => x === "fire").length, DODGE_TRIES);
  assert.ok(now, "không kẹt ở bước né");
});

test("món đồ biến mất thì thả lại; đứng yên thì không tự qua bước", () => {
  let gone = 0;
  const { log, tut } = run((t, w) => {
    const id = TUT_STEPS[t.step]?.id;
    w.moved = 12; w.kills = id === "shoot" && t.since != null ? 1 : 0;
    if (id === "shield" && w.item && ++gone % 40 === 0) w.item = false;
  }, 30_000);
  assert.ok(log.filter(x => x === "drop:shield").length >= 3);
  assert.equal(TUT_STEPS[tut.step].id, "shield");
  const still = run(() => {}, 10_000);
  assert.equal(still.tut.step, 0);
});

test("chỉ bước cần bắn mới có mục tiêu; đồ thả trong màn và cách máy bay", () => {
  assert.deepEqual(TUT_STEPS.map((_, i) => tutTargets(i)), [false, true, false, true, false, true]);
  for (const x of [30, 300, 640, 1000, 1250]) for (const y of [30, 200, 360, 690]) {
    const s = tutSpot({ x, y }, W, H);
    assert.ok(s.x > 0 && s.x < W && s.y > 0 && s.y < H);
    assert.ok(Math.hypot(s.x - x, s.y - y) > 200, `${x},${y}`);
  }
});

test("bài học không có vật phẩm ngẫu nhiên; thưởng đủ thuê một trợ thủ", () => {
  const sky = { map: "hills", phase: "fight", startAt: 1, seed: 5, cfg: {} };
  assert.ok(activeItems(sky, 60_000).length > 0);
  assert.equal(activeItems({ ...sky, noItems: true }, 60_000).length, 0);
  assert.ok(Math.min(...HELPERS.map(h => helperCost(h.id, 0).gold)) <= TUT_GOLD);
});
