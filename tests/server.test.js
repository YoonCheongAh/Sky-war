/* Chạy máy chủ thật với một MongoDB thử rồi gọi API như trình duyệt.
   Cần TEST_MONGODB_URI trỏ vào chính máy này (vd. mongodb://127.0.0.1:27999/), không có thì bỏ qua.
   Mỗi lần chạy dùng một cơ sở dữ liệu tên riêng và xoá khi xong. GitHub Actions luôn chạy test này. */
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import process from "node:process";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const URI = process.env.TEST_MONGODB_URI ?? "";
const local = /^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(URI) && !URI.includes(",") && !URI.includes("@");
if (URI && !local) throw new Error("TEST_MONGODB_URI chỉ được trỏ vào máy này, không bao giờ vào cơ sở dữ liệu thật.");
const skip = !URI && "chưa đặt TEST_MONGODB_URI";
const PORT = 2600 + (process.pid % 300), DB = `skywar_test_${process.pid}`, BASE = `http://127.0.0.1:${PORT}`;
const need = createRequire(new URL("../server/package.json", import.meta.url)); // thư viện nằm trong server/node_modules
let child, out = "";

async function call(method, path, body, token) {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}

before(async () => {
  if (skip) return;
  child = spawn(process.execPath, ["server/src/index.js"], { env: { ...process.env, PORT: String(PORT), MONGODB_URI: URI, MONGODB_DB: DB, JWT_SECRET: "chi-dung-de-thu-0123456789abcdef0123", ADMIN_USERS: "sep", GOOGLE_CLIENT_ID: "", ALLOWED_ORIGINS: "" } });
  child.stdout.on("data", d => { out += d; }); child.stderr.on("data", d => { out += d; });
  for (let i = 0; i < 60; i++) {
    const h = await call("GET", "/health").catch(() => null);
    if (h?.db) return;
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`Máy chủ không lên được:\n${out}`);
});
after(async () => {
  if (skip) return;
  child?.kill();
  const { MongoClient } = need("mongodb");
  const c = await new MongoClient(URI).connect();
  await c.db(DB).dropDatabase();
  await c.close();
});

test("quên mật khẩu bằng mã khôi phục", { skip }, async () => {
  const reg = await call("POST", "/auth/register", { username: "phi", password: "matkhau-cu" });
  assert.equal(reg.status, 200, reg.error);
  assert.match(reg.recovery, /^\w{4}-\w{4}-\w{4}$/);
  assert.equal(reg.user.hasRecovery, true);
  assert.ok(!JSON.stringify(reg.user).includes("recHash"), "không lộ mã đã băm");
  assert.equal((await call("GET", "/me", null, reg.token)).recovery, undefined, "mã chỉ trả một lần");

  assert.equal((await call("POST", "/auth/recover", { username: "phi", code: "AAAA-AAAA-AAAA", password: "matkhau-moi" })).status, 401);
  // bấm hai lần cùng lúc: mã dùng một lần nên chỉ một lần thành công
  const twice = await Promise.all([1, 2].map(() => call("POST", "/auth/recover", { username: "phi", code: reg.recovery.toLowerCase(), password: "matkhau-moi" })));
  assert.deepEqual(twice.map(r => r.status).sort(), [200, 401]);
  const ok = twice.find(r => r.status === 200);
  assert.notEqual(ok.recovery, reg.recovery);
  assert.equal((await call("POST", "/auth/login", { username: "phi", password: "matkhau-cu" })).status, 401);
  assert.equal((await call("POST", "/auth/login", { username: "phi", password: "matkhau-moi" })).status, 200);

  assert.equal((await call("POST", "/auth/recovery-code", { current: "sai-mat-khau" }, ok.token)).status, 401);
  const next = await call("POST", "/auth/recovery-code", { current: "matkhau-moi" }, ok.token);
  assert.equal(next.status, 200);
  assert.equal((await call("POST", "/auth/recover", { username: "phi", code: ok.recovery, password: "matkhau-3" })).status, 401, "mã cũ hết dùng được");
});

test("thưởng bài học chỉ một lần, bấm dồn cũng vậy; admin mới đọc được nhật ký lỗi", { skip }, async () => {
  const a = await call("POST", "/auth/register", { username: "hocvien", password: "matkhau-hv" });
  const gold0 = a.user.gold ?? 0;
  const many = await Promise.all([1, 2].map(() => call("POST", "/me/tutorial", {}, a.token)));
  assert.equal(many.reduce((n, r) => n + (r.gold ?? 0), 0), 300);
  const me = await call("GET", "/me", null, a.token);
  assert.equal(me.user.gold, gold0 + 300);
  assert.equal(me.user.tut, true);
  assert.equal((await call("POST", "/me/tutorial", {})).status, 401);

  for (let i = 0; i < 3; i++) assert.equal((await call("POST", "/client-error", { msg: `thử lỗi ${i}`, stack: "Error\n at f (a.js:1:1)" })).ok, true);
  assert.equal((await call("POST", "/client-error", {})).ok, false);
  assert.equal((await call("GET", "/errors", null, a.token)).status, 403);
  assert.equal((await call("GET", "/errors")).status, 401);
  const sep = await call("POST", "/auth/register", { username: "sep", password: "matkhau-sep" });
  const { errors } = await call("GET", "/errors", null, sep.token);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].n, 3);
  for (let i = 0; i < 12; i++) await call("POST", "/client-error", { msg: "spam" });
  assert.equal((await call("POST", "/client-error", { msg: "spam" })).ok, false, "gửi dồn thì bị chặn");
});

test("hai phi công vào cùng một phòng qua WebSocket", { skip }, async () => {
  const { WebSocket } = need("ws");
  const join = async username => {
    const r = await call("POST", "/auth/login", { username, password: { phi: "matkhau-moi", hocvien: "matkhau-hv" }[username] });
    const p = await call("POST", "/me/pilot", { name: `Lái ${username}`, avatar: "px:1" }, r.token);
    assert.equal(p.status, 200, p.error);
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`), got = [];
    ws.on("message", d => got.push(JSON.parse(d)));
    await new Promise((ok, no) => { ws.on("open", ok); ws.on("error", no); });
    const wait = async f => { for (let i = 0; i < 60; i++) { const m = got.find(f); if (m) return m; await new Promise(x => setTimeout(x, 50)); } throw new Error(`Không thấy tin cần chờ: ${JSON.stringify(got).slice(0, 400)}`); };
    return { ws, wait, token: r.token };
  };
  const [a, b] = [await join("phi"), await join("hocvien")];
  try {
    const hello = c => c.ws.send(JSON.stringify({ t: "hello", cid: randomUUID(), token: c.token }));
    hello(a); hello(b);
    a.ws.send(JSON.stringify({ t: "create", id: 1, ship: 0 }));
    const made = await a.wait(m => m.t === "res" && m.id === 1);
    assert.equal(made.ok, true, made.err);
    b.ws.send(JSON.stringify({ t: "join", id: 1, room: made.room, ship: 1 }));
    const res = await b.wait(m => m.t === "res" && m.id === 1);
    assert.equal(res.ok, true, res.err);
    const meta = await b.wait(m => m.t === "meta" && Object.keys(m.players ?? {}).length === 2);
    assert.deepEqual(Object.values(meta.players).map(p => p.name).sort(), ["Lái hocvien", "Lái phi"]);
  } finally { a.ws.close(); b.ws.close(); }
});

test("đổi mật khẩu thì vé cũ hết dùng được; đường dẫn hồ sơ hỏng không tính là lỗi máy chủ", { skip }, async () => {
  const a = await call("POST", "/auth/register", { username: "doimk", password: "matkhau-1" });
  await new Promise(r => setTimeout(r, 1100)); // vé tính theo giây
  const b = await call("POST", "/auth/password", { password: "matkhau-2", current: "matkhau-1" }, a.token);
  assert.equal(b.status, 200, b.error);
  assert.equal((await call("GET", "/me", null, a.token)).status, 401);
  assert.equal((await call("GET", "/me", null, b.token)).status, 200);
  assert.equal((await call("GET", "/pilots/%E0%A4%A")).status, 400);
  const big = await call("POST", "/auth/login", { username: "x".repeat(20000) });
  assert.equal(big.status, 413);
});

/** Nối thẳng cơ sở dữ liệu để gọi hàm phát thưởng / quay (qua API thì bị chặn vì bấm dồn). Dùng chung, đóng khi hết test */
let direct = null;
async function openDb() {
  process.env.MONGODB_DB = DB;
  const { connectDb } = await import("../server/src/db.js");
  return (direct ??= await connectDb(URI));
}
after(() => direct?.client.close());

test("Rồng lửa: chưa hạ trùm chương 2 thì không mua được; thắng trùm có lúc rơi thẳng, rơi rồi không rơi nữa", { skip }, async () => {
  const reg = await call("POST", "/auth/register", { username: "rong", password: "matkhau-rong" });
  const { ObjectId } = need("mongodb");
  const { finishRun, grantCoop } = await import("../server/src/progress.js");
  const db = await openDb();
  {
    const col = db.collection("users"), uid = reg.user.id, me = { _id: new ObjectId(uid) };
    const own = async () => (await col.findOne(me)).cosOwn ?? [];
    const at = (cleared, n = 0) => ({ cleared, day: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), n });
    await col.updateOne(me, { $set: { gold: 9000, exped: at(19) } });
    const shut = await call("POST", "/cos/buy", { id: "dragon" }, reg.token);
    assert.equal(shut.status, 403);
    assert.match(shut.error, /2-10/);
    assert.equal((await col.findOne(me)).gold, 9000);

    const solo = async (cleared, n) => {
      await col.updateOne(me, { $set: { exped: at(cleared, n), expRun: { id: "ve-thu", stage: 20, at: Date.now() - 20 * 60e3, ship: 4, loot: [] } } });
      return (await finishRun(uid, { run: "ve-thu", stage: 20 })).reward.skin ?? null;
    };
    const coop = async (cleared, n) => {
      await col.updateOne(me, { $set: { exped: at(cleared, n) } });
      return (await grantCoop(uid, { stage: 20, loot: { scrap: 1, shards: 0 }, ship: 4 })).reward.skin ?? null;
    };
    for (const win of [solo, coop]) {
      await col.updateOne(me, { $set: { cosOwn: [] } });
      let got = null;
      for (let k = 0; !got && k < 200; k++) { // 200 lần không rơi: xác suất dưới một phần tỉ
        got = await win(19);
        assert.deepEqual(await own(), got ? ["dragon"] : []); // báo rơi thì phải có trong tài khoản, và ngược lại
      }
      assert.equal(got, "dragon");
      for (let i = 0; i < 40; i++) assert.equal(await win(20), null, "có rồi thì không rơi nữa");
      await col.updateOne(me, { $set: { cosOwn: [] } });
      for (let i = 0; i < 60; i++) assert.equal(await win(20, 20), null, "hết lượt thưởng trong ngày thì không rơi");
    }
    await new Promise(r => setTimeout(r, 1000));
    const buy = await call("POST", "/cos/buy", { id: "dragon" }, reg.token);
    assert.equal(buy.status, 200, buy.error);
    assert.deepEqual(await own(), ["dragon"]);
  }
});

test("Vòng nâng cấp: trúng thì lên thẳng cấp đích, xịt chỉ mất phần cược, bấm cùng lúc không quay hai lần bằng một phần đồ", { skip }, async () => {
  const reg = await call("POST", "/auth/register", { username: "vongquay", password: "matkhau-quay" });
  const { ObjectId } = need("mongodb");
  const { spinWheel } = await import("../server/src/progress.js");
  const db = await openDb();
  {
    const col = db.collection("users"), uid = reg.user.id, me = { _id: new ObjectId(uid) };
    const stock = { gold: 5000, scrap: 500, shards: 50, cores: 9, chips: 1, safes: 1 };
    await col.updateOne(me, { $set: { ...stock, helpers: { medic: 2 } } });
    const { wheelBet, wheelFill } = await import("../src/SkyWar/skyWarWheel.js");
    /** Lượt quay như trình duyệt gửi: put bỏ trống = mức gợi ý theo số đang có */
    const ask = async (type, id, from, to, { put, boost = null, at = 0 } = {}) => {
      const p = put ?? wheelFill(type, id, from, to, await col.findOne(me));
      return { type, id, from, to, put: p, boost, at, odds: wheelBet(type, id, from, to, p, boost)?.odds };
    };
    const win = await spinWheel(uid, await ask("plane", 1, 1, 10, { at: 350 }), () => 0.01); // 1 → 10, vùng trúng vắt qua đỉnh
    assert.equal(win.spin.win, true);
    assert.deepEqual(win.user.planes, [1, 10, 1]);
    assert.equal(win.user.cores, 4);
    assert.ok(win.user.gold < 5000 && win.user.scrap < 500);
    await col.updateOne(me, { $set: stock });
    const lose = await spinWheel(uid, await ask("helper", "medic", 2, 4, { boost: "safes" }), () => 0.6);
    assert.equal(lose.spin.win, false);
    assert.equal(lose.user.helpers.medic, 2, "xịt không tụt cấp");
    assert.equal(lose.user.safes, 0);
    assert.ok(lose.spin.back.gold > 0 && lose.user.gold < 5000);
    // chỉ đổ 7 vàng, không mảnh, không lõi: vẫn quay được, trừ đúng 7 vàng
    await col.updateOne(me, { $set: { ...stock, scrap: 0, cores: 0 } });
    const tiny = await spinWheel(uid, await ask("plane", 0, 1, 7, { put: { gold: 7, mat: 0, cores: 0 } }), () => 0.5);
    assert.deepEqual([tiny.spin.win, tiny.user.gold, tiny.user.scrap, tiny.user.cores], [false, 4993, 0, 0]);
    await col.updateOne(me, { $set: stock });
    await assert.rejects(ask("helper", "medic", 1, 4).then(b => spinWheel(uid, b)), /Cấp vừa thay đổi/);
    await assert.rejects(ask("helper", "ace", 1, 4).then(b => spinWheel(uid, b)), /không hợp lệ/, "chưa thuê thì không quay được");
    await assert.rejects(ask("plane", 0, 1, 2).then(b => spinWheel(uid, { ...b, odds: 99 })), /Tỉ lệ vừa thay đổi/);
    await assert.rejects(ask("plane", 0, 1, 2).then(b => spinWheel(uid, { ...b, at: 400 })), /không hợp lệ/);
    await assert.rejects(ask("plane", 0, 1, 2, { put: { gold: 0, mat: 0, cores: 1 } }).then(b => spinWheel(uid, b)), /ít nhất/);
    await col.updateOne(me, { $set: { safes: 0 } });
    await assert.rejects(ask("helper", "medic", 2, 3, { boost: "safes" }).then(b => spinWheel(uid, b)), /Thẻ bảo hiểm/);
    // một lõi, năm lượt cùng lúc: chỉ một lượt được quay
    await col.updateOne(me, { $set: { ...stock, cores: 1 } });
    const one = await ask("plane", 0, 1, 2);
    const five = await Promise.allSettled(Array.from({ length: 5 }, () => spinWheel(uid, one, () => 0.99)));
    assert.equal(five.filter(r => r.status === "fulfilled").length, 1);
    assert.equal((await col.findOne(me)).cores, 0);
    await new Promise(r => setTimeout(r, 1000));
    const api = await call("POST", "/hangar/spin", one, reg.token);
    assert.equal(api.status, 400);
    assert.match(api.error, /Lõi/);
  }
});
