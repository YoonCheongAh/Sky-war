/* global process */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isAdmin, unlockAllUpdate, syncAdmin, ADMIN_STOCK } from "../server/src/admin.js";
import { HELPERS, HELPER_MAX_LV } from "../src/SkyWar/skyWarHelpers.js";
import { PLANE_MAX_LV, equipCap } from "../src/SkyWar/skyWarHangar.js";
import { COS_IDS } from "../src/SkyWar/skyWarCosmetics.js";
import { STAGES, canPlay } from "../src/SkyWar/skyWarExpedition.js";
import { MAX_LEVEL } from "../src/SkyWar/skyWarProgress.js";
import { FRAMES, wornFrame, unlockedFrames } from "../src/SkyWar/skyWarProfile.js";

const withAdmins = (v, fn) => {
  const old = process.env.ADMIN_USERS;
  if (v === undefined) delete process.env.ADMIN_USERS; else process.env.ADMIN_USERS = v;
  try { return fn(); } finally { if (old === undefined) delete process.env.ADMIN_USERS; else process.env.ADMIN_USERS = old; }
};

/* áp lệnh cập nhật lên một tài khoản giả (đủ các toán tử admin.js dùng) */
function apply(doc, upd) {
  const d = structuredClone(doc);
  const at = (path, fn) => {
    const ks = path.split(".");
    let o = d;
    for (const k of ks.slice(0, -1)) o = o[k] ??= {};
    const last = ks.at(-1);
    o[last] = fn(o[last]);
  };
  for (const [k, v] of Object.entries(upd.$max ?? {})) at(k, x => (x === undefined ? v : Math.max(x, v)));
  for (const [k, v] of Object.entries(upd.$set ?? {})) at(k, () => v);
  for (const [k, v] of Object.entries(upd.$addToSet ?? {})) at(k, x => [...new Set([...(x ?? []), ...v.$each])]);
  for (const k of Object.keys(upd.$unset ?? {})) at(k, () => undefined);
  return d;
}

test("admin: chỉ tài khoản có trong ADMIN_USERS (tên đăng nhập, Gmail, mã), không phân biệt hoa thường", () => {
  const u = { _id: "64b000000000000000000001", username: "boss", email: "Boss@Mail.com" };
  withAdmins(undefined, () => assert.equal(isAdmin(u), false));
  withAdmins("", () => assert.equal(isAdmin(u), false));
  withAdmins("someone, BOSS", () => assert.equal(isAdmin(u), true));
  withAdmins("x,boss@mail.com", () => assert.equal(isAdmin(u), true));
  withAdmins("64b000000000000000000001", () => assert.equal(isAdmin(u), true));
  withAdmins("bos", () => assert.equal(isAdmin(u), false));
  withAdmins("boss", () => assert.equal(isAdmin({ _id: "2", username: "other" }), false));
  withAdmins("boss", () => assert.equal(isAdmin(null), false));
});

test("admin: mở khoá mọi thứ, không hạ thứ đang cao hơn", () => {
  const u = apply({ _id: "1", gold: 50, level: 3, helpers: { [HELPERS[0].id]: 2 }, planes: [1, 4, 1], cosOwn: [COS_IDS[0]] }, unlockAllUpdate());
  assert.equal(u.admin, true);
  assert.equal(u.level, MAX_LEVEL);
  assert.equal(u.gold, ADMIN_STOCK.gold);
  assert.equal(u.scrap, ADMIN_STOCK.scrap);
  assert.equal(u.shards, ADMIN_STOCK.shards);
  assert.deepEqual(u.planes, [PLANE_MAX_LV, PLANE_MAX_LV, PLANE_MAX_LV]);
  for (const h of HELPERS) assert.equal(u.helpers[h.id], HELPER_MAX_LV, h.id);
  assert.deepEqual([...u.cosOwn].sort(), [...COS_IDS].sort());
  assert.equal(u.exped.cleared, STAGES.length);
  assert.ok(STAGES.every(s => canPlay(u.exped.cleared, s.n)), "mọi ải đều vào được");
  assert.equal(equipCap(u.planes), 2, "đủ 2 ô trợ thủ");
  assert.deepEqual(unlockedFrames(u).map(f => f.id), FRAMES.map(f => f.id), "mọi khung chân dung");
  assert.equal(wornFrame({ ...u, frame: "master" }).id, "master");
  // vàng nhiều hơn mức nạp thì giữ nguyên
  assert.equal(apply({ _id: "1", gold: ADMIN_STOCK.gold + 5 }, unlockAllUpdate()).gold, ADMIN_STOCK.gold + 5);
});

test("admin: syncAdmin nạp cho admin, gỡ cờ khi hết là admin, người thường không bị ghi", async () => {
  const calls = [];
  const col = { findOneAndUpdate: async (q, upd) => { calls.push(upd); return apply({ _id: q._id, ...seed }, upd); } };
  let seed = { username: "boss" };
  await withAdmins("boss", async () => {
    const u = await syncAdmin(col, { _id: "1", username: "boss" });
    assert.equal(u.admin, true);
  });
  seed = { username: "boss", admin: true };
  await withAdmins("", async () => {
    const u = await syncAdmin(col, { _id: "1", username: "boss", admin: true });
    assert.equal(u.admin, undefined);
  });
  const n = calls.length;
  await withAdmins("boss", async () => {
    const u = { _id: "2", username: "nguoithuong" };
    assert.equal(await syncAdmin(col, u), u);
  });
  assert.equal(calls.length, n, "người thường: không ghi DB");
});
