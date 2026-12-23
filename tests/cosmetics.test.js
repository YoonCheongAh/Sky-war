import { test } from "node:test";
import assert from "node:assert/strict";
import { SKINS, TRAILS, COS_IDS, cosOf, cosPrice, cleanCosOwn, cleanCos, cosOfUser, lookCos, wearCos } from "../src/SkyWar/skyWarCosmetics.js";
import { gearOf, cleanGear, testGear, planeCfg } from "../src/SkyWar/skyWarHangar.js";
import { DEFAULT_CFG } from "../src/SkyWar/skyWarConfig.js";

test("danh sách trang phục: 6 bộ sơn + 5 vệt bay đã duyệt, id không trùng, có giá", () => {
  assert.deepEqual(SKINS.map(x => x.id), ["desert", "ice", "gold", "dragon", "ghost", "crystal"]);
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
