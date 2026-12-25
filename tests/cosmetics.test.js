import { statSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { SKINS, TRAILS, COS_IDS, cosOf, cosPrice, cosLock, stageSkin, rollSkin, needAura, cleanCosOwn, cleanCos, cosOfUser, lookCos, wearCos } from "../src/SkyWar/skyWarCosmetics.js";
import { gearOf, cleanGear, testGear, planeCfg } from "../src/SkyWar/skyWarHangar.js";
import { SHOT_IDS, SHOT_VARIANTS, SHOT_GAIN, BURST_GAP, BURST_HOLD, BURST_TAIL, BURST_TOP, renderPart, shotSpec, newGun, planShot, tailDelay } from "../src/SkyWar/skyWarShotSounds.js";
import { SHOT_SAMPLES, sampleLayout, sampleShift } from "../src/SkyWar/skyWarShotSamples.js";
import { readVolume, cleanVolume } from "../src/SkyWar/skyWarSound.js";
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

test("tiếng bắn sử thi: đủ bộ, 5 biến thể khác nhau, không vỡ tiếng, tắt hẳn ở cuối", () => {
  assert.deepEqual([...SHOT_IDS].sort(), SKINS.filter(x => x.rarity === "epic").map(x => x.id).sort());
  const top = a => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  for (const id of SHOT_IDS) {
    const heads = [];
    for (const part of Object.keys(SHOT_GAIN[id])) for (let v = 0; v < SHOT_VARIANTS; v++) {
      const d = renderPart(id, part, 22050, v), name = `${id} ${part} ${v}`;
      assert.ok(d.every(Number.isFinite), name);
      assert.ok(top(d) > 0.01 && top(d) < 0.32, `${name} đỉnh ${top(d)}`);
      assert.ok(Math.abs(d.at(-1)) < 1e-4, `${name} tắt đột ngột`);
      if (part !== "head") continue;
      assert.equal(top(d), top(d.slice(0, 22050 * 0.15)), `${name}: phần to nhất phải ở ngay lúc bắn`);
      heads.push(d);
    }
    for (let a = 0; a < heads.length; a++) for (let b = 0; b < a; b++) {
      let ab = 0, aa = 0, bb = 0;
      heads[a].forEach((x, i) => { ab += x * heads[b][i]; aa += x * x; bb += heads[b][i] ** 2; });
      assert.ok(ab / Math.sqrt(aa * bb) < 0.97, `${id}: biến thể ${a} và ${b} giống nhau`);
    }
  }
});

test("bắn liên tục: phát đầu to nhất, cao độ lên dần có trần, không trùng biến thể, ngừng 400 ms thì về gốc", () => {
  for (const id of SHOT_IDS) for (let turn = 0; turn < 40; turn++) {
    const gun = newGun(), plans = [];
    for (let i = 0; i < 12; i++) plans.push(planShot(gun, id, 10 + i * 0.2));
    assert.ok(!plans[0].burst && plans.slice(1).every(p => p.burst));
    plans.forEach((p, i) => {
      if (i) {
        assert.notEqual(p.variant, plans[i - 1].variant);
        assert.ok(p.gain < plans[0].gain, "phát đầu phải to nhất");
        assert.ok(p.len <= BURST_HOLD + BURST_TAIL + 1e-9);
      }
      const semi = 12 * Math.log2(p.rate), want = Math.min(BURST_TOP, i * 0.25);
      assert.ok(Math.abs(semi - want) < 0.72, `cao độ phát ${i + 1}: ${semi}`); // ±4% là chừng 0,7 nửa cung
    });
    if (id === "ghost") {
      const at = plans.map((p, i) => (p.wail ? i : -1)).filter(i => i >= 0);
      assert.equal(at[0], 0);
      assert.ok(at.length >= 2 && at.slice(1).every((x, i) => x - at[i] >= 4 && x - at[i] <= 6), `rên ở ${at}`);
    } else assert.ok(plans.every(p => !p.wail));
    const later = planShot(gun, id, 10 + 11 * 0.2 + BURST_GAP);
    assert.ok(!later.burst && later.n === 1);
    // đuôi dài: còn giữ cò thì phải quá nhịp bắn mới vang, nhả rồi thì vang sớm
    assert.ok(tailDelay(id, plans[5], 0.2, true) > 0.2);
    assert.ok(tailDelay(id, later, 0.667, false) < 0.4 && tailDelay(id, later, 0.667, true) > 0.667);
  }
});

test("âm lượng: giữ mức cũ của người chơi, số lạ thì chặn trong 0–100", () => {
  const store = {}, keep = globalThis.localStorage;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: k => store[k] ?? null } });
  try {
    assert.equal(readVolume("v"), 50);
    assert.equal(readVolume("v", () => 90), 90); // mức nhạc bản cũ
    store.skywar_muted = "1"; // bản cũ đang tắt hết tiếng
    assert.equal(readVolume("v", () => 90), 0);
    store.v = "35"; // đã kéo thanh mới thì theo thanh mới
    assert.equal(readVolume("v"), 35);
  } finally { Object.defineProperty(globalThis, "localStorage", { configurable: true, value: keep }); }
  assert.deepEqual([-5, 0, 42.4, 300, "x"].map(cleanVolume), [0, 0, 42, 100, 50]);
});

test("tiếng bắn thu sẵn: file có thật, đủ 5 biến thể, mảnh không đè nhau, bù được độ trễ mp3", () => {
  for (const [id, s] of Object.entries(SHOT_SAMPLES)) {
    assert.ok(SHOT_IDS.includes(id));
    assert.deepEqual(Object.keys(s.len).sort(), Object.keys(SHOT_GAIN[id]).sort(), `${id}: đủ loại mảnh`);
    const size = statSync(new URL(s.url)).size, { list, total } = sampleLayout(id);
    assert.ok(size > 20000 && size < 250000, `${id} ${size} byte`);
    assert.ok(Math.abs(size * 8 / 96000 - total) < 0.3, `${id}: file không khớp bảng mảnh, chạy lại tools/bake-shots.mjs`);
    for (const part in s.len) assert.equal(list.filter(x => x.part === part).length, SHOT_VARIANTS);
    list.forEach((x, i) => assert.ok(!i || x.at > list[i - 1].at + list[i - 1].len));
    assert.ok(s.len.head >= shotSpec(id).dur * 1.15 * 1.04, `${id}: phần đầu phải dài hơn lúc phát`);
  }
  const d = new Float32Array(20000), first = Math.round(0.08 * 44100);
  d.fill(0.5, first);
  assert.equal(sampleShift(d, 44100), 0);
  assert.equal(sampleShift(new Float32Array(20000).fill(0.5, first + 1105), 44100), 1105);
});
