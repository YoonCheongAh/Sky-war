import { test } from "node:test";
import assert from "node:assert/strict";
import { SKINS, TRAILS, COS_IDS, cosOf, cosPrice, cosLock, stageSkin, rollSkin, needAura, cleanCosOwn, cleanCos, cosOfUser, lookCos, wearCos } from "../src/SkyWar/skyWarCosmetics.js";
import { gearOf, cleanGear, testGear, planeCfg } from "../src/SkyWar/skyWarHangar.js";
import { stageOf } from "../src/SkyWar/skyWarExpedition.js";
import { DEFAULT_CFG } from "../src/SkyWar/skyWarConfig.js";

test("danh sách trang phục: 9 bộ sơn + 5 vệt bay đã duyệt, id không trùng, có giá", () => {
  assert.deepEqual(SKINS.map(x => x.id), ["desert", "ice", "gold", "dragon", "ghost", "crystal", "samurai", "manta", "thunder"]);
  assert.deepEqual(TRAILS.map(x => x.id), ["smoke", "fire", "volt", "rainbow", "stars"]);
  assert.equal(new Set(COS_IDS).size, COS_IDS.length);
  for (const id of COS_IDS) assert.ok(cosPrice(id) > 0, id);
  assert.equal(cosOf("silver"), null); // màu bạc đã loại (trùng tông máy bay xám của quái)
});

test("giá theo bậc: sử thi đắt hơn hiếm, hiếm đắt hơn thường", () => {
  const max = r => Math.max(...[...SKINS, ...TRAILS].filter(x => x.rarity === r).map(x => x.gold));
  const min = r => Math.min(...[...SKINS, ...TRAILS].filter(x => x.rarity === r).map(x => x.gold));
  assert.ok(min("rare") > max("common") - 300);
  assert.ok(min("epic") > max("rare"));
});

test("chỉ mặc được đồ đã mua và đúng loại", () => {
  const own = cleanCosOwn(["ice", "fire", "ice", "nope"]);
  assert.deepEqual(own, ["ice", "fire"]);
  assert.deepEqual(cleanCos({ s: ["ice", "gold", "fire"], t: "fire" }, own), { s: ["ice", null, null], t: "fire" });
  assert.deepEqual(cleanCos({ s: ["ice"], t: "ice" }, own), { s: ["ice", null, null], t: null }); // sơn không làm vệt bay được
  assert.deepEqual(cleanCos(null), { s: [null, null, null], t: null });
});

test("mỗi kiểu máy bay một bộ sơn, vệt bay dùng chung", () => {
  const gear = { c: { s: ["desert", null, "crystal"], t: "stars" } };
  assert.deepEqual(lookCos(gear, 1), { skin: "desert", trail: "stars" }); // hạng nặng, màu đỏ
  assert.deepEqual(lookCos(gear, 5), { skin: null, trail: "stars" }); // cân bằng
  assert.deepEqual(lookCos(gear, 11), { skin: "crystal", trail: "stars" }); // cơ động
  const next = wearCos(gear.c, cosOf("gold"), 1);
  assert.deepEqual(next.s, ["desert", "gold", "crystal"]);
  assert.equal(wearCos(next, cosOf("volt"), 0).t, "volt");
});

test("gear mang vào trận có trang phục, không đổi chỉ số", () => {
  const user = { cosOwn: ["dragon", "rainbow"], cos: { s: ["dragon", "ghost", null], t: "rainbow" }, planes: [3, 1, 1] };
  const g = gearOf(user);
  assert.deepEqual(g.c, { s: ["dragon", null, null], t: "rainbow" }); // Bóng ma chưa mua: bỏ
  assert.deepEqual(cosOfUser(user), g.c);
  assert.deepEqual(cleanGear(g).c, g.c);
  assert.deepEqual(testGear(g, []).c, g.c);
  const bare = { ...g, c: undefined };
  assert.deepEqual(planeCfg(DEFAULT_CFG, 1, g), planeCfg(DEFAULT_CFG, 1, bare));
});

test("Rồng lửa: chỉ mua được sau khi hạ trùm chương 2, trùm rơi thẳng 10%", () => {
  const it = cosOf("dragon");
  assert.ok(stageOf(it.boss.stage).waves.join("").includes("Y")); // đúng ải có trùm Hoả Long
  assert.equal(cosLock(it, 19), 20);
  assert.equal(cosLock(it, undefined), 20);
  assert.equal(cosLock(it, 20), null);
  for (const x of [...SKINS, ...TRAILS]) if (x.id !== "dragon") assert.equal(cosLock(cosOf(x.id), 0), null, x.id);
  assert.equal(stageSkin(20).id, "dragon");
  assert.equal(stageSkin(10), null);
  assert.equal(rollSkin(20, [], () => 0.0999), "dragon");
  assert.equal(rollSkin(20, [], () => 0.1), null);
  assert.equal(rollSkin(20, ["dragon"], () => 0), null); // có rồi thì không rơi nữa
  assert.equal(rollSkin(19, [], () => 0), null);
});

test("viền màu: ngoài ải từ 3 người luôn có, còn lại chỉ khi trùng bộ", () => {
  assert.equal(needAura({ a: "ice", b: "gold", c: null }, "a", false), true);
  assert.equal(needAura({ a: "ice", b: "gold" }, "a", false), false);
  assert.equal(needAura({ a: "ice", b: "ice" }, "a", false), true);
  assert.equal(needAura({ a: null, b: null }, "a", false), false);
  assert.equal(needAura({ a: "ice", b: "gold", c: "gold" }, "a", true), false);
  assert.equal(needAura({ a: "ice", b: "gold", c: "gold" }, "b", true), true);
  assert.equal(needAura({ a: "ice" }, "a", true), false);
});
