/* Đấu thường: tổ bay, luật lấy vé từ hàng chờ và thưởng trận ghép */
import { test } from "node:test";
import assert from "node:assert/strict";
import { MM_WAIT_MS, MM_WINS, PVP_CAP, PARTY_BONUS, pvpReward, modeLock, teamMatch, soloMatch } from "../src/SkyWar/skyWarArena.js";

const T = (...sizes) => sizes.map(size => ({ size }));

test("khoá chế độ: tổ 3 người không vào 2 đấu 2, các cỡ khác được", () => {
  assert.equal(modeLock("team", 1), null);
  assert.equal(modeLock("team", 2), null);
  assert.ok(modeLock("team", 3));
  assert.equal(modeLock("team", 4), null);
  for (const n of [1, 2, 3, 4]) assert.equal(modeLock("solo", n), null);
  assert.ok(modeLock("solo", 5));
  assert.ok(modeLock("x", 1));
});

test("2 đấu 2: tổ 2 người luôn chung phe, người lẻ ghép đôi, tổ 4 người đánh luôn", () => {
  assert.equal(teamMatch(T(1)), null);
  assert.equal(teamMatch(T(1, 1, 1)), null);
  assert.equal(teamMatch(T(2, 1)), null);
  assert.deepEqual(teamMatch(T(1, 1, 1, 1)), { take: [0, 1, 2, 3], sides: [[0, 1], [2, 3]] });
  assert.deepEqual(teamMatch(T(2, 2)), { take: [0, 1], sides: [[0], [1]] });
  assert.deepEqual(teamMatch(T(1, 2, 1)), { take: [0, 1, 2], sides: [[1], [0, 2]] });
  assert.deepEqual(teamMatch(T(1, 4, 1)), { take: [1], sides: null });
  // mỗi phe đúng 2 người
  const m = teamMatch(T(1, 2, 2, 1, 1));
  const tk = T(1, 2, 2, 1, 1);
  for (const side of m.sides) assert.equal(side.reduce((n, i) => n + tk[i].size, 0), 2);
});

test("đấu đơn: đủ 4 người thì đánh, chờ lâu mà ≥ 2 người cũng đánh, không vượt 4", () => {
  assert.deepEqual(soloMatch(T(1, 1, 1, 1), 0), [0, 1, 2, 3]);
  assert.deepEqual(soloMatch(T(3, 2, 1), 0), [0, 2]);
  assert.equal(soloMatch(T(1, 1), MM_WAIT_MS - 1), null);
  assert.deepEqual(soloMatch(T(1, 1), MM_WAIT_MS), [0, 1]);
  assert.deepEqual(soloMatch(T(2), MM_WAIT_MS), [0]);
  assert.equal(soloMatch(T(1), 1e9), null);
});

test("thưởng trận ghép: thắng hơn thua, hạ địch có trần, đi cùng tổ +15%, mọi chế độ 5 ván", () => {
  assert.equal(MM_WINS, 5);
  const w = pvpReward({ won: true }), l = pvpReward({ won: false });
  assert.ok(w.gold > l.gold && w.exp > l.exp && l.gold > 0 && l.exp > 0);
  assert.deepEqual(pvpReward({ won: true, kills: 5 }), pvpReward({ won: true, kills: 99 }));
  assert.deepEqual(pvpReward({ won: false, kills: -4 }), l);
  assert.deepEqual(pvpReward({ won: false, kills: NaN }), l);
  const p = pvpReward({ won: true, kills: 2, party: true }), s = pvpReward({ won: true, kills: 2 });
  assert.equal(p.gold, Math.round(s.gold * (1 + PARTY_BONUS)));
  assert.ok(p.exp > s.exp);
  // một ngày tối đa vẫn thấp hơn chơi ải (ải 10 lần đầu 360 vàng)
  assert.ok(PVP_CAP * pvpReward({ won: true, kills: 5, party: true }).gold <= 1000);
});
