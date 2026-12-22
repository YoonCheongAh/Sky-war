import { test } from "node:test";
import assert from "node:assert/strict";
import { tierOf, eloDelta, rankWindow, rankLock, rankMatch, rankRec, rankAcc, RANK_START } from "../src/SkyWar/skyWarRank.js";
import { FRAMES, frameOf, wornFrame, unlockedFrames, bestRating } from "../src/SkyWar/skyWarProfile.js";

test("bậc hạng: chưa đánh là Chưa xếp, đủ nấc III → I, Cao thủ không chia nấc", () => {
  assert.equal(tierOf(1000, 0).label, "Chưa xếp");
  assert.equal(tierOf(900).label, "Đồng III");
  assert.equal(tierOf(1000).label, "Đồng II");
  assert.equal(tierOf(1099).label, "Đồng I");
  assert.equal(tierOf(1100).label, "Bạc III");
  assert.equal(tierOf(1249).label, "Bạc I");
  assert.equal(tierOf(1550).label, "Kim cương III");
  assert.equal(tierOf(2400).label, "Cao thủ");
  assert.equal(tierOf(1100).next, 1150);
});

test("Elo: thắng người ngang điểm +, thắng người yếu hơn được ít, định vị K lớn hơn", () => {
  assert.equal(eloDelta(1000, 1000, true, 20), 12);
  assert.equal(eloDelta(1000, 1000, false, 20), -12);
  assert.ok(eloDelta(1300, 1000, true, 20) < eloDelta(1000, 1300, true, 20));
  assert.ok(eloDelta(1000, 1000, true, 0) > eloDelta(1000, 1000, true, 20));
  // tổng hai bên bằng 0 khi cùng K
  assert.equal(eloDelta(1100, 1000, true, 20) + eloDelta(1000, 1100, false, 20), 0);
});

test("khoá chế độ theo số người trong tổ", () => {
  assert.equal(rankLock("r1", 1), null);
  assert.ok(rankLock("r1", 2));
  assert.equal(rankLock("r2", 2), null);
  assert.ok(rankLock("r2", 3));
});

test("ghép r1 theo điểm, chờ lâu thì nới khoảng", () => {
  const now = 100_000;
  assert.equal(rankWindow(0), 150);
  assert.equal(rankWindow(10_000), 250);
  assert.equal(rankWindow(10_000_000), 600);
  const far = [{ size: 1, rt: 1000, at: now }, { size: 1, rt: 1400, at: now }];
  assert.equal(rankMatch("r1", far, now), null);
  assert.deepEqual(rankMatch("r1", far.map(t => ({ ...t, at: now - 30_000 })), now).sides, [[0], [1]]);
  // chọn người gần điểm nhất
  const three = [{ size: 1, rt: 1000, at: now }, { size: 1, rt: 1120, at: now }, { size: 1, rt: 1030, at: now }];
  assert.deepEqual(rankMatch("r1", three, now).sides, [[0], [2]]);
});

test("ghép r2: tổ 2 người là một phe, người lẻ ghép đôi; thiếu người thì chờ", () => {
  const now = 0;
  assert.equal(rankMatch("r2", [{ size: 2, rt: 1000, at: 0 }, { size: 1, rt: 1000, at: 0 }], now), null);
  const pick = rankMatch("r2", [{ size: 2, rt: 1000, at: 0 }, { size: 1, rt: 990, at: 0 }, { size: 1, rt: 1020, at: 0 }], now);
  assert.deepEqual(pick.sides.map(s => [...s].sort()), [[0], [1, 2]]);
  const four = rankMatch("r2", [1000, 1010, 1020, 1030].map(rt => ({ size: 1, rt, at: 0 })), now);
  assert.equal(new Set(four.sides.flat()).size, 4);
});

test("bản ghi rank + tỉ lệ chính xác", () => {
  assert.equal(rankRec(null).rt, RANK_START);
  assert.equal(rankAcc({ shots: 0, hits: 0 }), null);
  assert.equal(rankAcc({ shots: 200, hits: 57 }), 28.5);
});

test("khung chân dung mở theo hạng / thành tích", () => {
  const fresh = { level: 1, stats: {}, rank: {}, exped: { cleared: 0 } };
  assert.deepEqual(unlockedFrames(fresh).map(f => f.id), ["basic"]);
  const vet = { level: 12, stats: { kills: 250 }, exped: { cleared: 10 }, rank: { r1: { n: 30, rt: 1180, best: 1300, shots: 600, hits: 240 } } };
  const ids = unlockedFrames(vet).map(f => f.id);
  for (const id of ["wing", "fort", "ace", "hawk", "silver", "gold"]) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes("plat") && !ids.includes("storm"));
  assert.equal(bestRating(vet), 1300);
  assert.equal(wornFrame({ ...fresh, frame: "gold" }).id, "basic");
  assert.equal(frameOf("nope").id, "basic");
  assert.equal(new Set(FRAMES.map(f => f.id)).size, FRAMES.length);
});
