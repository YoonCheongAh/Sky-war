import test from "node:test";
import assert from "node:assert/strict";
import { covers, effectLeft, fadePlanes, planeBox } from "../src/SkyWar/skyWarHudFade.js";

const card = { l: 24, r: 246, t: 38, b: 115 }; // thẻ người chơi ở góc trên trái

test("ô mờ khi thân hoặc tên máy bay nằm dưới, xa thì không", () => {
  assert.ok(covers(card, [{ x: 110, y: 130 }]), "điểm xuất phát góc trên: tên nằm dưới thẻ");
  assert.ok(covers(card, [{ x: 110, y: 60 }]));
  assert.ok(!covers(card, [{ x: 110, y: 230 }]));
  assert.ok(!covers(card, [{ x: 400, y: 60 }]), "ô bên cạnh không mờ theo");
  assert.ok(planeBox({ x: 0, y: 40 }).b > 100, "sát mép trên thì nhãn nằm dưới máy bay");
});

test("địch tàng hình không làm ô mờ (không lộ vị trí), địch thường và đồng đội thì có", () => {
  const p = { x: 110, y: 100, alive: true };
  assert.equal(fadePlanes(null, [{ ...p, st: true }], []).length, 0);
  assert.equal(fadePlanes(null, [{ ...p, st: true, mate: true }], []).length, 1);
  assert.equal(fadePlanes(null, [p], []).length, 1);
  assert.equal(fadePlanes(null, [], [{ ...p, hidOn: true }]).length, 0);
  assert.equal(fadePlanes({ ...p, alive: false }, [{ ...p, alive: false }], [p]).length, 1);
});

test("thanh hiệu ứng tụt dần và đầy lại khi nhặt thêm", () => {
  const full = {};
  assert.equal(effectLeft(full, "rapid", 8000), 1);
  assert.equal(effectLeft(full, "rapid", 4000), 0.5);
  assert.equal(effectLeft(full, "rapid", 8000), 1);
  assert.equal(effectLeft(full, "rapid", 0), 0);
  assert.equal(effectLeft(full, "rapid", 5000), 1);
});
