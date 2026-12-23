import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QUESTS, QUEST_N, rollQuests, questsFor, questEvent, swapQuest, stageEvent, allGot, questReady, questView, rollChest, CHEST, seeded,
} from "../src/SkyWar/skyWarQuests.js";
import {
  cleanGuildName, guildKey, vnWeek, weekPts, weekEndsAt, roleIn, canKick, canReview, canManage, nextLead, GUILD_MAX,
} from "../src/SkyWar/skyWarGuild.js";

test("nhiệm vụ ngày: cùng tài khoản + ngày ra cùng danh sách, 1 pvp + 2 cái khác, không trùng", () => {
  for (let i = 0; i < 200; i++) {
    const a = rollQuests(`u${i}`, "2026-12-23");
    assert.deepEqual(a, rollQuests(`u${i}`, "2026-12-23"));
    assert.equal(a.length, QUEST_N);
    assert.equal(new Set(a.map(q => q.id)).size, QUEST_N);
    const pools = a.map(q => QUESTS.find(d => d.id === q.id).pool);
    assert.equal(pools.filter(p => p === "pvp").length, 1);
    for (const q of a) {
      const d = QUESTS.find(x => x.id === q.id);
      assert.ok(q.need >= d.need[0] && q.need <= d.need[1]);
    }
  }
  assert.notDeepEqual(rollQuests("u1", "2026-12-23"), rollQuests("u1", "2026-12-24"));
});

test("sang ngày mới thì bốc lại, cùng ngày giữ tiến độ, v luôn tăng", () => {
  const q1 = questsFor(null, "u", "2026-12-23");
  assert.equal(q1.v, 1);
  const { q: q2 } = questEvent(q1, { play: 1, win: 1, kill: 2, hit: 10, stage: 1, foe: 10, elite: 1, coop: 1, up: 1 });
  assert.equal(questsFor(q2, "u", "2026-12-23"), q2);
  const q3 = questsFor(q2, "u", "2026-12-24");
  assert.equal(q3.day, "2026-12-24");
  assert.ok(q3.v > q2.v);
  assert.ok(q3.list.every(it => it.n === 0 && !it.got));
});

test("cộng sự kiện: chỉ nhiệm vụ đúng loại, không vượt mức cần, không đổi gì thì giữ nguyên", () => {
  const q = { v: 1, day: "d", list: [{ id: "kill", need: 5, n: 3, got: false }, { id: "foe", need: 30, n: 0, got: false }, { id: "up", need: 1, n: 0, got: false }] };
  const { q: a, changed } = questEvent(q, { kill: 4, foe: 12 });
  assert.equal(a.list[0].n, 5);
  assert.equal(a.list[1].n, 12);
  assert.equal(a.list[2].n, 0);
  assert.equal(changed.length, 2);
  assert.ok(changed[0].done);
  assert.equal(a.v, 2);
  const same = questEvent(q, { win: 1 });
  assert.equal(same.q, q);
  assert.equal(same.changed.length, 0);
});

test("đổi nhiệm vụ: một lần mỗi ngày, không đổi cái đã xong, không ra trùng", () => {
  const q = { v: 1, day: "d", swap: false, list: [{ id: "kill", need: 5, n: 5, got: false }, { id: "foe", need: 30, n: 0, got: false }, { id: "up", need: 1, n: 0, got: false }] };
  assert.ok(swapQuest(q, 0).err);
  const rnd = seeded("x");
  const { q: a } = swapQuest(q, 1, rnd);
  assert.ok(a.swap);
  assert.equal(new Set(a.list.map(it => it.id)).size, 3);
  assert.notEqual(a.list[1].id, "foe");
  assert.ok(swapQuest(a, 2).err);
});

test("qua ải: đếm quái + tinh anh/trùm theo ải; rương và cờ có thưởng", () => {
  const e1 = stageEvent(1);
  assert.equal(e1.stage, 1);
  assert.equal(e1.foe, 5); // "bb" + "bbb"
  assert.equal(e1.elite, 0);
  const e10 = stageEvent(10, true);
  assert.ok(e10.elite >= 1);
  assert.equal(e10.coop, 1);
  const q = { v: 1, day: "d", chest: false, list: [{ id: "a", need: 1, n: 1, got: true }, { id: "b", need: 1, n: 1, got: true }, { id: "c", need: 1, n: 1, got: false }] };
  assert.ok(!allGot(q));
  assert.ok(questReady(q));
  q.list[2].got = true;
  assert.ok(allGot(q) && questReady(q));
  assert.ok(!questReady({ ...q, chest: true }));
  assert.equal(rollChest(() => 0.1).shards, 1);
  assert.equal(rollChest(() => 0.9).shards, 0);
  assert.equal(rollChest(() => 0.9).gold, CHEST.gold);
  assert.ok(questView(questsFor(null, "u", "d")).list.every(it => it.text && it.reward.gold > 0));
});

test("bang hội: tên hợp lệ, so trùng không phân biệt hoa thường", () => {
  assert.equal(cleanGuildName("  Đại   Bàng  "), "Đại Bàng");
  assert.equal(cleanGuildName("ab"), null);
  assert.equal(cleanGuildName("a".repeat(17)), null);
  assert.equal(cleanGuildName("<script>"), null);
  assert.equal(guildKey("ĐẠI Bàng"), guildKey("đại  bàng"));
  assert.ok(GUILD_MAX >= 10);
});

test("bang hội: tuần bắt đầu thứ Hai giờ VN, điểm tuần cũ về 0", () => {
  const sunNight = Date.UTC(2026, 11, 27, 16, 59); // CN 23:59 giờ VN
  const monMorning = Date.UTC(2026, 11, 27, 17, 0); // T2 0:00 giờ VN
  assert.equal(vnWeek(monMorning), vnWeek(sunNight) + 1);
  assert.equal(vnWeek(Date.UTC(2026, 11, 21, 17, 0)), vnWeek(sunNight)); // T2 tuần đó
  assert.equal(weekEndsAt(sunNight), monMorning);
  assert.equal(weekPts({ wk: vnWeek(sunNight), n: 40 }, sunNight), 40);
  assert.equal(weekPts({ wk: vnWeek(sunNight), n: 40 }, monMorning), 0);
});

test("bang hội: quyền theo chức vụ, chủ rời thì phó lên trước", () => {
  const g = { lead: "a", vice: ["b"], members: ["a", "b", "c", "d"] };
  assert.equal(roleIn(g, "a"), "lead");
  assert.equal(roleIn(g, "b"), "vice");
  assert.equal(roleIn(g, "c"), "mem");
  assert.equal(roleIn(g, "z"), null);
  assert.ok(canKick("lead", "vice") && canKick("vice", "mem"));
  assert.ok(!canKick("vice", "vice") && !canKick("mem", "mem") && !canKick("lead", "lead"));
  assert.ok(canReview("vice") && !canReview("mem") && canManage("lead") && !canManage("vice"));
  assert.equal(nextLead(g), "b");
  assert.equal(nextLead({ lead: "a", vice: [], members: ["a", "c"] }), "c");
  assert.equal(nextLead({ lead: "a", vice: [], members: ["a"] }), null);
});

test("tổng kết trận: người nổi bật xếp theo mạng hạ, hỗ trợ, sát thương", async () => {
  const { mvpOrder } = await import("../src/SkyWar/skyWarStats.js");
  const r = (role, kills, assists, dmg, deaths) => ({ role, kills, assists, dmg, deaths });
  assert.deepEqual(mvpOrder([r("a", 2, 0, 300, 3), r("b", 4, 1, 400, 2), r("c", 1, 5, 500, 0)]), ["b", "c", "a"]);
  assert.deepEqual(mvpOrder([r("a", 3, 0, 200, 0), r("b", 3, 0, 300, 0)])[0], "b");
});
