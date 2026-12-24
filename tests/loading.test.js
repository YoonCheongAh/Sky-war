import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DRAGON_FRAMES, EYE_FRAMES, dragonGrid, eyeGrid } from "../src/SkyWar/skyWarBossArt.js";
import { FLY_SPEED, Y_MAX, Y_MIN, hitRadius, newFight, stepFight } from "../src/SkyWar/hub/loadFight.js";

test("màn tải: máy bay né hết cầu lửa, bay từ tốn, không đè lên nhau", () => {
  const S = newFight();
  for (let i = 0; i < 60 * 300; i++) { // 5 phút: chờ máy chủ lâu cỡ nào cũng không vỡ cảnh
    stepFight(S, 1 / 60);
    for (const p of S.planes) {
      for (const f of S.fire) assert.ok(Math.hypot(f.x - p.x, f.y - p.y) >= hitRadius(p), `chiếc ${p.i} trúng lửa lúc ${S.t.toFixed(1)} giây`);
      assert.ok(p.y >= Y_MIN - 15 && p.y <= Y_MAX + 15 && Math.abs(p.vy) <= FLY_SPEED);
      for (const q of S.planes) if (q.i < p.i) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 90);
    }
  }
  assert.ok(S.volley > 300 && S.fire.length < 30 && S.shots.length < 60 && S.sparks.length < 200);
});

test("màn tải: mất mạng thì hai bên ngừng bắn, máy bay về đội hình", () => {
  const S = newFight();
  for (let i = 0; i < 300; i++) stepFight(S, 1 / 60);
  for (let i = 0; i < 600; i++) stepFight(S, 1 / 60, true);
  assert.equal(S.fire.length + S.shots.length, 0);
  for (const p of S.planes) assert.ok(Math.abs(p.y - p.hy) < 15);
});

test("ảnh trùm xuất sẵn còn khớp với hình trong code", () => {
  const mark = (grid, n) => {
    const h = createHash("sha1");
    for (let i = 0; i < n; i++) h.update(grid(i).px.join());
    return h.digest("hex").slice(0, 12);
  };
  const why = "đã sửa hình trùm: mở /tools/bake-loading.html xuất lại ảnh trong src/SkyWar/assets rồi cập nhật mã ở đây";
  assert.equal(mark(dragonGrid, DRAGON_FRAMES), "83b101025fcf", why);
  assert.equal(mark(eyeGrid, EYE_FRAMES), "a9fed2f876d3", why);
});
