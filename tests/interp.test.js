// Nội suy vị trí người chơi khác (skyWarInterp.js): vẽ lùi một chút, nối giữa hai mẫu thật.
import test from "node:test";
import assert from "node:assert/strict";
import { pushSample, sampleAt, EXTRAP_MS } from "../src/SkyWar/skyWarInterp.js";

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

test("nội suy giữa hai mẫu", () => {
  const buf = [];
  pushSample(buf, { ts: 1000, x: 0, y: 0, a: 0 });
  pushSample(buf, { ts: 1050, x: 10, y: 20, a: 0 });
  const p = sampleAt(buf, 1025);
  near(p.x, 5); near(p.y, 10);
});

test("quẹo gấp không vọt quá đà", () => {
  // bay sang phải rồi quẹo ngược: điểm vẽ không bao giờ vượt quá mẫu xa nhất
  const buf = [];
  pushSample(buf, { ts: 0, x: 0, y: 0, a: 0, vx: 400, vy: 0 });
  pushSample(buf, { ts: 50, x: 20, y: 0, a: 0, vx: 400, vy: 0 });
  pushSample(buf, { ts: 100, x: 10, y: 0, a: Math.PI, vx: -400, vy: 0 });
  for (let t = 0; t <= 100; t += 5) assert.ok(sampleAt(buf, t).x <= 20 + 1e-9);
});

test("hết mẫu thì đoán tiếp có giới hạn", () => {
  const buf = [];
  pushSample(buf, { ts: 0, x: 0, y: 0, a: 0, vx: 100, vy: 0 });
  near(sampleAt(buf, 50).x, 5);
  near(sampleAt(buf, 5000).x, 100 * EXTRAP_MS / 1000);
});

test("mẫu cũ bị bỏ, trùng mốc thì ghi đè", () => {
  const buf = [];
  pushSample(buf, { ts: 100, x: 1, y: 0, a: 0 });
  pushSample(buf, { ts: 50, x: 99, y: 0, a: 0 });
  pushSample(buf, { ts: 100, x: 2, y: 0, a: 0 });
  assert.equal(buf.length, 1);
  assert.equal(buf[0].x, 2);
});

test("dịch chuyển xa (hồi sinh) thì xoá đệm, không trượt dài", () => {
  const buf = [];
  pushSample(buf, { ts: 0, x: 0, y: 0, a: 0 });
  pushSample(buf, { ts: 50, x: 900, y: 500, a: 0 });
  assert.equal(buf.length, 1);
  near(sampleAt(buf, 25).x, 900);
});

test("góc nội suy đi đường ngắn qua ±π", () => {
  const buf = [];
  pushSample(buf, { ts: 0, x: 0, y: 0, a: 3.0 });
  pushSample(buf, { ts: 100, x: 0, y: 0, a: -3.0 });
  const a = sampleAt(buf, 50).a;
  assert.ok(Math.abs(Math.abs(a) - Math.PI) < 0.2, `góc ${a}`);
});

test("đệm giữ có giới hạn", () => {
  const buf = [];
  for (let i = 0; i < 100; i++) pushSample(buf, { ts: i * 50, x: i, y: 0, a: 0 });
  assert.ok(buf.length <= 12);
});
