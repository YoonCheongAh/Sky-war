/* Vòng nâng cấp: tự nhập đồ đổ vào, tỉ lệ theo số đồ, xoay vùng trúng, trúng/xịt đúng con số gieo, đồ rơi khi đánh quái */
import { test } from "node:test";
import assert from "node:assert/strict";
import { wheelBet, wheelFill, wheelWin, wheelBack, wheelBlock, oddsText, WHEEL_ODDS, WHEEL_EDGE, wheelTop } from "../src/SkyWar/skyWarWheel.js";
import { HELPER_IDS } from "../src/SkyWar/skyWarHelpers.js";
import { STAGES, FOES, stageFoes, rollFoeLoot, lootPreview, lootTotal, cleanLoot, addLoot, noLoot, lootFields } from "../src/SkyWar/skyWarExpedition.js";

const lcg = s => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;

const ALL = [...[0, 1, 2].map(id => ["plane", id]), ...HELPER_IDS.map(id => ["helper", id])];
const every = fn => { for (const [t, id] of ALL) for (let lv = 1; lv < 10; lv++) for (let to = lv + 1; to <= 10; to++) fn(t, id, lv, to); };

test("mọi cặp cấp xuất phát → cấp đích đều quay được; mức gợi ý cho tỉ lệ giảm dần theo số cấp", () => {
  every((t, id, lv, to) => {
    const b = wheelBet(t, id, lv, to, wheelFill(t, id, lv, to)), want = WHEEL_ODDS[to - lv - 1];
    assert.ok(b.odds >= want - 1e-9 && b.odds <= 100, `${id} ${lv}→${to}: ${b.odds} so với ${want}`);
    assert.equal(b.pay.cores, b.wantCores, "mức gợi ý đủ lõi");
  });
  for (let i = 1; i < 9; i++) assert.ok(WHEEL_ODDS[i] < WHEEL_ODDS[i - 1]);
});

test("đổ thêm thì tỉ lệ không giảm, thiếu hẳn một thứ vẫn quay được nhưng rất thấp", () => {
  every((t, id, lv, to) => {
    const f = wheelFill(t, id, lv, to), full = wheelBet(t, id, lv, to, f).odds;
    let last = 0;
    for (const k of [0.1, 0.5, 1, 2, 9]) {
      const o = wheelBet(t, id, lv, to, { gold: Math.ceil(f.gold * k), mat: Math.ceil(f.mat * k), cores: 99 }).odds;
      assert.ok(o >= last && o <= 100);
      last = o;
    }
    for (const key of ["gold", "mat", "cores"]) {
      const o = wheelBet(t, id, lv, to, { ...f, [key]: 0 }).odds;
      assert.ok(o > 0 && o < full * 0.2, `${id} ${lv}→${to} thiếu ${key}: ${o} so với ${full}`);
    }
  });
});

test("không có cách đổ lệch nào lời hơn 10% đã hứa (sắt 15 vàng, mảnh trợ thủ 1.000 vàng như quầy Vật phẩm)", () => {
  every((t, id, lv, to) => {
    const price = t === "plane" ? 15 : 1000, f = wheelFill(t, id, lv, to);
    for (const [g, m] of [[1, 0], [0, 1], [1, 0.1], [0.1, 1], [1, 1], [0.01, 0.01], [2, 0.3]]) {
      const b = wheelBet(t, id, lv, to, { gold: Math.floor(f.gold * g), mat: Math.floor(f.mat * m), cores: 99 });
      const paid = b.pay.gold + b.pay.mat * price, got = (b.odds / 100) * (b.full.gold + b.full.mat * price);
      assert.ok(got <= paid / WHEEL_EDGE + 1e-6, `${id} ${lv}→${to} đổ ${g}/${m}: trả ${paid} được ${got}`);
    }
  });
});

test("đổ quá mức có ích thì không bị trừ phần thừa", () => {
  const b = wheelBet("plane", 0, 3, 5, { gold: 1e8, mat: 1e8, cores: 1e8 });
  assert.equal(b.odds, 100);
  assert.deepEqual([b.pay.gold, b.pay.mat, b.pay.cores], [b.top.gold, b.top.mat, b.wantCores]);
  const poor = { gold: 50, scrap: 3, cores: 0 };
  for (const mul of [0.5, 1, Infinity]) { const f = wheelFill("plane", 0, 3, 9, poor, mul); assert.ok(f.gold <= 50 && f.mat <= 3 && f.cores === 0); }
});

test("đổ đủ là đúng 100% và khoá ở đó: thêm nữa không trừ, bớt một chút là dưới 100%, dùng chip thì cần ít hơn", () => {
  every((t, id, lv, to) => {
    for (const boost of [null, "chips"]) {
      const top = wheelTop(t, id, lv, to, boost), b = wheelBet(t, id, lv, to, { ...top, cores: 99 }, boost);
      assert.equal(b.odds, 100, `${id} ${lv}→${to} ${boost}`);
      const more = wheelBet(t, id, lv, to, { gold: top.gold * 3, mat: top.mat * 3, cores: 999 }, boost);
      assert.deepEqual(more.pay, b.pay);
      assert.deepEqual(wheelBet(t, id, lv, to, wheelFill(t, id, lv, to, null, Infinity, boost), boost).pay, b.pay, "nút 100% đổ vừa khít");
      assert.ok(wheelBet(t, id, lv, to, { gold: Math.floor(top.gold * 0.95), mat: Math.floor(top.mat * 0.95), cores: 99 }, boost).odds < 100);
    }
    assert.ok(wheelTop(t, id, lv, to, "chips").gold < wheelTop(t, id, lv, to).gold);
  });
  for (const r of [0, 0.5, 0.999999999999]) for (const at of [0, 137, 359]) assert.equal(wheelWin(r, 100, at), true);
});

test("điền sẵn theo túi đồ: thứ nhiều hạ theo thứ ít cho khỏi phí", () => {
  const f = wheelFill("plane", 0, 3, 9, { gold: 1e6, scrap: 12, cores: 50 }, Infinity), b = wheelBet("plane", 0, 3, 9, f);
  assert.equal(b.pay.mat, 12);
  assert.ok(Math.abs(b.g - b.m) < b.m * 0.1, `${b.g} so với ${b.m}`);
  assert.ok(wheelFill("plane", 0, 3, 9, { gold: 5000, scrap: 0, cores: 0 }).gold > 0, "hết mảnh vẫn đổ vàng được");
});

test("lượt quay sai thì từ chối", () => {
  const put = { gold: 10, mat: 1, cores: 1 };
  for (const a of [["plane", 3, 1, 2], ["plane", "0", 1, 2], ["helper", "constructor", 1, 2], ["helper", "la", 1, 2], ["x", 0, 1, 2],
    ["plane", 0, 0, 1], ["plane", 0, 3, 3], ["plane", 0, 3, 2], ["plane", 0, 9, 11], ["plane", 0, 1, 2.5], ["plane", 0, undefined, 2]]) assert.equal(wheelBet(...a, put), null, a.join());
  for (const bad of [undefined, {}, { ...put, gold: -5 }, { ...put, mat: 0.5 }, { ...put, cores: "9" }, { ...put, gold: NaN }]) assert.equal(wheelBet("plane", 0, 1, 2, bad), null);
});

test("chip nhân tỉ lệ 1,25 (tối đa 100%); thẻ bảo hiểm hoàn không quá nửa", () => {
  const f = wheelFill("plane", 0, 3, 8), a = wheelBet("plane", 0, 3, 8, f), c = wheelBet("plane", 0, 3, 8, f, "chips");
  assert.ok(Math.abs(c.odds - a.odds * 1.25) < 1e-9);
  assert.equal(wheelBet("plane", 0, 3, 4, wheelFill("plane", 0, 3, 4, null, Infinity), "chips").odds, 100);
  const r = wheelBack(a.pay);
  assert.ok(r.gold * 2 <= a.pay.gold && r.mat * 2 <= a.pay.mat);
});

test("xoay vùng trúng đi đâu tỉ lệ thực tế cũng khớp tỉ lệ hiện ra", () => {
  assert.equal(wheelWin(0, 4), true);
  assert.equal(wheelWin(0.0401, 4), false);
  assert.equal(wheelWin(0.01, 10, 350), true, "vùng vắt qua đỉnh vòng");
  assert.equal(wheelWin(0.5, 10, 350), false);
  const rnd = lcg(7);
  for (const at of [0, 90, 200, 359]) for (const odds of WHEEL_ODDS) {
    let win = 0;
    for (let i = 0; i < 40000; i++) win += wheelWin(rnd(), odds, at);
    assert.ok(Math.abs(win / 400 - odds) < 1.2, `${odds}% ở ${at}° → ${win / 400}%`);
  }
});

test("chỉ chặn khi không đổ gì hoặc đổ quá số đang có", () => {
  const u = { gold: 100, shards: 2, cores: 0, chips: 0, safes: 1 }, bet = p => wheelBet("helper", "medic", 3, 5, { gold: 0, mat: 0, cores: 0, ...p });
  assert.equal(wheelBlock(u, bet({ gold: 100 })), "");
  assert.equal(wheelBlock(u, bet({ mat: 1 })), "");
  assert.match(wheelBlock(u, bet({ cores: 1 })), /ít nhất/);
  assert.match(wheelBlock(u, bet({ gold: 101 })), /vàng/);
  assert.match(wheelBlock(u, bet({ mat: 3 })), /mảnh trợ thủ/);
  assert.match(wheelBlock(u, bet({ gold: 1, mat: 1, cores: 1 })), /Lõi/);
  assert.match(wheelBlock(u, bet({ gold: 1 }), "chips"), /Chip/);
  assert.equal(oddsText(0.0123), "0,012");
});

test("đồ rơi: trùm chắc chắn 1 lõi, chip / thẻ chỉ ở tinh anh và trùm, dự kiến khớp thực tế", () => {
  const rnd = lcg(3);
  for (const [code, f] of Object.entries(FOES)) for (let i = 0; i < 300; i++) {
    const L = rollFoeLoot(code, rnd);
    if (f.boss) assert.equal(L.c, 1);
    if (!f.boss && !f.elite) assert.ok(!L.l && !L.f);
  }
  for (const n of [1, 8, 10, 25, STAGES.length]) {
    const pv = lootPreview(n);
    let more = 0;
    for (let i = 0; i < 4000; i++) {
      const t = lootFields(stageFoes(n).reduce((s, c) => addLoot(s, rollFoeLoot(c, rnd)), noLoot()));
      more += t.cores > pv.cores.sure;
    }
    assert.ok(Math.abs(more / 40 - pv.cores.chance) < 3, `ải ${n}: ${more / 40}% so với ${pv.cores.chance}%`);
  }
  const plan = cleanLoot(stageFoes(1).map(() => ({ s: 1, h: 0, c: 1, l: -4, f: "x" })), 1);
  assert.deepEqual(lootTotal(plan), { scrap: plan.length, shards: 0, cores: plan.length, chips: 0, safes: 0 });
});
