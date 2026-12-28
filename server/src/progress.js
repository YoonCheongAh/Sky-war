/* ─────────────────────────────────────────────
   Sky War: cửa hàng trợ thủ, xưởng máy bay và ải viễn chinh trên máy chủ.

   Tài khoản (users) thêm các trường:
     helpers  { [id]: cấp }                    trợ thủ đã thuê
     equip    [id, id]                         trợ thủ đang mang theo (ô nào dùng được tuỳ cấp máy bay)
     planes   [cấp nặng, cân bằng, cơ động]     cấp từng kiểu máy bay (thiếu = 1)
     scrap    số mảnh sắt                       nâng cấp máy bay
    alloc    [[5 số] × 3 kiểu]                 điểm chỉ số đã cộng của từng kiểu máy bay (xem skyWarHangar.js)
     shards   số mảnh trợ thủ                   nâng cấp trợ thủ
     cores / chips / safes                     Lõi năng lượng, Chip may mắn, Thẻ bảo hiểm cho Vòng nâng cấp (skyWarWheel.js)
     cosOwn   [id]                             trang phục / vệt bay đã mua (skyWarCosmetics.js)
     cos      { s: [3 id|null], t: id|null }   đang mặc: sơn của từng kiểu máy bay, vệt bay dùng chung
     exped    { cleared, day, n }              số ải đã qua; ngày (giờ VN) và số lượt thưởng lặp lại đã nhận hôm đó
     expRun   { id, stage, at, ship, loot }    vé của lượt vào ải đang chơi (mỗi tài khoản một vé), kèm bảng rơi đã gieo
     pvp      { day, n }                       số trận ghép đã nhận thưởng hôm đó (giờ VN)
     rank     { r1, r2: { rt, n, w, best, shots, hits } }  điểm rank từng chế độ, số trận/thắng, điểm cao nhất, đạn bắn/trúng trong trận rank
     quests   { v, day, list, swap, chest }    nhiệm vụ ngày (skyWarQuests.js)
     guild / gpts                              bang đang ở + điểm đã góp tuần này (guild.js)
     boost    { exp }                          thẻ nhân đôi EXP hết hạn lúc nào (ms), skyWarItems.js
     shopDay / shopWeek { day|wk, n: { id: số } }  số vật phẩm đã mua hôm nay / tuần này

   Vàng và mảnh chỉ trừ/cộng bằng một lệnh cập nhật có điều kiện (đủ vàng, đúng cấp, đúng vé)
   nên bấm hai lần, mở hai tab hay gửi lại yêu cầu cũng không bị trừ hay cộng hai lần.
───────────────────────────────────────────── */
import { randomBytes, randomInt } from "node:crypto";
import { ObjectId } from "mongodb";
import { users } from "./db.js";
import { AuthError, getUser } from "./auth.js";
import { addExp } from "../../src/SkyWar/skyWarProgress.js";
import { helperOf, helperCost, cleanOwned, cleanEquip, rewardBonus, HELPER_MAX_LV, SLOT_LEVELS } from "../../src/SkyWar/skyWarHelpers.js";
import { KINDS } from "../../src/SkyWar/skyWarTeams.js";
import { cosOf, cleanCos, cleanCosOwn, cosLock, rollSkin } from "../../src/SkyWar/skyWarCosmetics.js";
import { pvpReward, PVP_CAP } from "../../src/SkyWar/skyWarArena.js";
import { RANK_MODES, RANK_START, rankRec } from "../../src/SkyWar/skyWarRank.js";
import { questsFor, questEvent, questDef, swapQuest, stageEvent, allGot, rollChest } from "../../src/SkyWar/skyWarQuests.js";
import { GUILD_PTS } from "../../src/SkyWar/skyWarGuild.js";
import { addGuildPts } from "./guild.js";
import { TUT_GOLD } from "../../src/SkyWar/skyWarTutorial.js";
import { itemOf, nextBoost, expMul, boughtToday, boughtWeek, vnWeek } from "../../src/SkyWar/skyWarItems.js";
import { pilotProblem, pilotKey } from "./auth.js";
import { connsOf } from "./presence.js";
import { gearOf, equipCap, activeHelpers, cleanPlanes, cleanAlloc, allocOk, planeUpCost, PLANE_MAX_LV } from "../../src/SkyWar/skyWarHangar.js";
import {
  stageOf, stageLabel, canPlay, stageReward, withBonus, stageMinMs, RUN_MAX_MS, REPLAY_CAP, vnDay, rollLoot, lootTotal, lootFields,
} from "../../src/SkyWar/skyWarExpedition.js";

import { wheelBet, wheelWin, wheelBack, wheelBlock, BOOSTS } from "../../src/SkyWar/skyWarWheel.js";

const vn = v => v.toLocaleString("vi-VN");

const mustUser = uid => getUser(uid).then(u => {
  if (!u) throw new AuthError(401, "Tài khoản không còn tồn tại.");
  return u;
});
function col() {
  const c = users();
  if (!c) throw new AuthError(503, "Máy chủ tài khoản đang bận, thử lại sau.");
  return c;
}

/** Cấp + EXP được ghi đè theo bản vừa đọc nên phải so khớp bản cũ, không thì hai phần thưởng cùng lúc nuốt mất EXP của nhau */
const lvCond = u => ({ level: u.level ?? { $exists: false }, exp: u.exp ?? { $exists: false } });
/** Đọc tài khoản → fn(u) tính rồi ghi có điều kiện; fn trả null nghĩa là vừa có thay đổi khác chen vào → đọc lại, tính lại */
async function retry(uid, fn) {
  for (let k = 0; k < 6; k++) {
    const out = await fn(await mustUser(uid));
    if (out) return out;
  }
  throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
}

/* ── Cửa hàng ── */

/** Thuê (cấp 0 → 1, chỉ vàng) hoặc nâng cấp một trợ thủ (vàng + mảnh trợ thủ) */
export async function levelHelper(uid, { id } = {}) {
  const h = helperOf(id);
  if (!h) throw new AuthError(400, "Không có trợ thủ này.");
  const c = col();
  const u = await mustUser(uid);
  const lv = cleanOwned(u.helpers)[id] ?? 0;
  if (lv >= HELPER_MAX_LV) throw new AuthError(400, `${h.name} đã đạt cấp tối đa.`);
  const cost = helperCost(id, lv);
  if ((u.gold ?? 0) < cost.gold) throw new AuthError(400, `Chưa đủ vàng: cần ${vn(cost.gold)} vàng.`);
  if ((u.shards ?? 0) < cost.shards) throw new AuthError(400, `Chưa đủ mảnh trợ thủ: cần ${cost.shards} mảnh (hạ quái ở ải viễn chinh để nhặt).`);
  const key = `helpers.${id}`;
  const cond = { _id: u._id, gold: { $gte: cost.gold }, [key]: lv === 0 ? { $exists: false } : lv };
  if (cost.shards) cond.shards = { $gte: cost.shards };
  const res = await c.findOneAndUpdate(cond,
    { $inc: { gold: -cost.gold, shards: -cost.shards }, $set: { [key]: lv + 1 } },
    { returnDocument: "after" },
  );
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  if (lv > 0) return withQuests(uid, res, { up: 1 });
  // thuê trợ thủ mà còn ô trống thì mang theo luôn
  if (lv === 0) {
    const equip = cleanEquip(res.equip, res.helpers);
    const next = cleanEquip([...equip, id], res.helpers).slice(0, equipCap(res.planes));
    if (next.length > equip.length) return (await c.findOneAndUpdate({ _id: u._id }, { $set: { equip: next } }, { returnDocument: "after" })) ?? res;
  }
  return res;
}

/** Chọn trợ thủ mang theo (theo thứ tự ô) */
export async function setEquip(uid, { ids } = {}) {
  const c = col();
  const u = await mustUser(uid);
  const equip = cleanEquip(ids, u.helpers);
  const cap = equipCap(u.planes); // chưa có máy bay đủ cấp mở ô thì cấm lắp ô đó
  if (equip.length > cap) throw new AuthError(400, `Ô ${cap + 1} cần một máy bay Lv${SLOT_LEVELS[cap]}: nâng máy bay ở Xưởng trước nhé.`);
  return (await c.findOneAndUpdate({ _id: u._id }, { $set: { equip } }, { returnDocument: "after" })) ?? u;
}

/* ── Xưởng máy bay ── */

/** Cộng / đặt lại điểm chỉ số của một kiểu máy bay. Miễn phí, chỉ cần hợp lệ với cấp hiện tại */
export async function setAlloc(uid, { kind, alloc } = {}) {
  const k = Number(kind);
  if (!KINDS[k]) throw new AuthError(400, "Không có kiểu máy bay này.");
  const u = await mustUser(uid);
  const planes = cleanPlanes(u.planes);
  const arr = Array.isArray(alloc) ? alloc.map(Number) : null;
  if (!allocOk(k, planes[k], arr)) throw new AuthError(400, "Điểm cộng không hợp lệ (vượt số điểm hoặc vượt giới hạn chỉ số).");
  const next = cleanAlloc(u.alloc, u.planes);
  next[k] = arr;
  // chỉ ghi khi cấp chưa đổi giữa chừng: điểm được tính theo đúng cấp đã kiểm
  const cur = Array.isArray(u.planes) ? { planes: u.planes } : { planes: { $exists: false } };
  const res = await col().findOneAndUpdate({ _id: u._id, ...cur }, { $set: { alloc: next } }, { returnDocument: "after" });
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  return res;
}

/** Nâng một kiểu máy bay lên một cấp (vàng + mảnh sắt) */
export async function levelPlane(uid, { kind } = {}) {
  const k = Number(kind);
  if (!KINDS[k]) throw new AuthError(400, "Không có kiểu máy bay này.");
  const c = col();
  const u = await mustUser(uid);
  const planes = cleanPlanes(u.planes);
  const lv = planes[k];
  if (lv >= PLANE_MAX_LV) throw new AuthError(400, `Máy bay ${KINDS[k].name.toLowerCase()} đã đạt cấp tối đa.`);
  const cost = planeUpCost(lv);
  if ((u.gold ?? 0) < cost.gold) throw new AuthError(400, `Chưa đủ vàng: cần ${vn(cost.gold)} vàng.`);
  if ((u.scrap ?? 0) < cost.scrap) throw new AuthError(400, `Chưa đủ mảnh sắt: cần ${vn(cost.scrap)} mảnh (hạ quái ở ải viễn chinh để nhặt).`);
  const next = planes.slice();
  next[k] = lv + 1;
  // so khớp cả mảng planes cũ: hai yêu cầu cùng lúc chỉ một cái được nâng
  const cur = Array.isArray(u.planes) ? { planes: u.planes } : { planes: { $exists: false } };
  const res = await c.findOneAndUpdate(
    { _id: u._id, gold: { $gte: cost.gold }, scrap: { $gte: cost.scrap }, ...cur },
    { $inc: { gold: -cost.gold, scrap: -cost.scrap }, $set: { planes: next } },
    { returnDocument: "after" },
  );
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  return withQuests(uid, res, { up: 1 });
}

/* ── Vòng nâng cấp ── */

/** Quay: type "plane" (id 0..2) | "helper" (mã), from = cấp người chơi đang thấy, to = cấp đích, put = { gold, mat, cores } đổ vào, boost = "chips" | "safes" | null,
 *  at = góc bắt đầu vùng trúng (0..359), odds = tỉ lệ người chơi đang thấy (khác số máy chủ tính, vd. trang bản cũ, thì không quay).
 *  Trừ đồ, gieo kết quả và lên cấp trong cùng một lệnh ghi → { user, spin: { roll, odds, win, back } } */
export async function spinWheel(uid, { type, id, from, to, put, boost, odds, at = 0 } = {}, rnd = () => randomInt(1e12) / 1e12) {
  const b = BOOSTS.includes(boost) ? boost : null;
  const u = await mustUser(uid);
  const planes = cleanPlanes(u.planes);
  const plane = type === "plane";
  const lv = plane ? planes[id] : cleanOwned(u.helpers)[id];
  const bet = wheelBet(type, id, lv, to, put, b);
  if (!bet || !Number.isInteger(at) || at < 0 || at > 359) throw new AuthError(400, "Lượt quay không hợp lệ.");
  if (lv !== from) throw new AuthError(409, "Cấp vừa thay đổi ở nơi khác, chọn lại nhé.");
  const block = wheelBlock(u, bet, b);
  if (block) throw new AuthError(400, block);
  if (!(Math.abs(bet.odds - odds) < 1e-9)) throw new AuthError(409, "Tỉ lệ vừa thay đổi, tải lại trang rồi quay nhé.");
  const { pay } = bet;

  const roll = rnd();
  const win = wheelWin(roll, bet.odds, at);
  const back = !win && b === "safes" ? wheelBack(pay) : { gold: 0, mat: 0 };
  const cond = { _id: u._id, };
  if (pay.gold) cond.gold = { $gte: pay.gold };
  if (pay.mat) cond[bet.matKey] = { $gte: pay.mat };
  if (pay.cores) cond.cores = { $gte: pay.cores };
  if (b) cond[b] = { $gte: 1 };
  const key = plane ? "planes" : `helpers.${id}`;
  cond[key] = plane ? u.planes ?? { $exists: false } : lv;
  const upd = { $inc: { gold: back.gold - pay.gold, [bet.matKey]: back.mat - pay.mat, cores: -pay.cores, ...(b ? { [b]: -1 } : {}) } };
  if (win) upd.$set = { [key]: plane ? planes.map((v, i) => (i === id ? to : v)) : to };
  const res = await col().findOneAndUpdate(cond, upd, { returnDocument: "after" });
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  return { user: win ? await withQuests(uid, res, { up: 1 }) : res, spin: { roll, at, odds: bet.odds, win, back } };
}

/* ── Trang phục ── */

/** Mua một trang phục / vệt bay (chỉ vàng, mua một lần); trang phục của trùm phải qua ải trùm đó trước */
export async function buyCos(uid, { id } = {}) {
  const item = cosOf(id);
  if (!item) throw new AuthError(400, "Không có món này.");
  const u = await mustUser(uid);
  if (cleanCosOwn(u.cosOwn).includes(id)) throw new AuthError(400, `Bạn đã có ${item.name}.`);
  const lock = cosLock(item, u.exped?.cleared);
  if (lock) throw new AuthError(403, `Hạ trùm ải ${stageLabel(lock)} mới mua được ${item.name}.`);
  if ((u.gold ?? 0) < item.gold) throw new AuthError(400, `Chưa đủ vàng: cần ${vn(item.gold)} vàng.`);
  const res = await col().findOneAndUpdate(
    { _id: u._id, gold: { $gte: item.gold }, cosOwn: { $ne: id } },
    { $inc: { gold: -item.gold }, $addToSet: { cosOwn: id } },
    { returnDocument: "after" },
  );
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  return res;
}

/** Mặc trang phục: { s: [3 id|null], t } , chỉ nhận đồ đã mua */
export async function setCos(uid, { cos } = {}) {
  const u = await mustUser(uid);
  const own = cleanCosOwn(u.cosOwn);
  const next = cleanCos(cos, own);
  const want = cleanCos(cos);
  if (JSON.stringify(next) !== JSON.stringify(want)) throw new AuthError(400, "Chưa mua món này: mua ở Cửa hàng hoặc Xưởng trước nhé.");
  return (await col().findOneAndUpdate({ _id: u._id }, { $set: { cos: next } }, { returnDocument: "after" })) ?? u;
}

/* ── Bài học bay ── */

/** Xong bài học: thưởng vàng đúng một lần, học lại thì không thưởng nữa */
export async function finishTutorial(uid) {
  const u = await mustUser(uid);
  const user = await col().findOneAndUpdate({ _id: u._id, tut: { $ne: true } }, { $set: { tut: true }, $inc: { gold: TUT_GOLD } }, { returnDocument: "after" });
  return user ? { user, gold: TUT_GOLD } : { user: u, gold: 0 };
}

/* ── Ải viễn chinh ── */

/** Vào ải: kiểm tra đã mở chưa, cấp vé mới (vé cũ chưa dùng bị thay) và gieo bảng rơi */
export async function startRun(uid, { stage, ship } = {}) {
  const n = Number(stage);
  if (!stageOf(n)) throw new AuthError(400, "Không có ải này.");
  const c = col();
  const u = await mustUser(uid);
  if (!canPlay(u.exped?.cleared ?? 0, n)) throw new AuthError(403, "Ải này chưa mở: vượt ải trước đã.");
  const sh = Number.isInteger(ship) && ship >= 0 && ship < 12 ? ship : 4;
  // hết lượt thưởng hôm nay (và đã qua ải này) thì không rơi gì
  const today = vnDay();
  const used = u.exped?.day === today ? u.exped?.n ?? 0 : 0;
  const noLoot = n <= (u.exped?.cleared ?? 0) && used >= REPLAY_CAP;
  const loot = noLoot ? [] : rollLoot(n);
  const run = { id: randomBytes(9).toString("hex"), stage: n, at: Date.now(), ship: sh, loot };
  await c.updateOne({ _id: u._id }, { $set: { expRun: run } });
  return { run: { id: run.id, stage: n, loot } };
}

/** Báo thắng: đúng vé, đủ thời gian tối thiểu → cộng thưởng một lần */
export async function finishRun(uid, { run, stage } = {}, now = Date.now()) {
  const n = Number(stage);
  const c = col();
  const { res, pay } = await retry(uid, async u => {
    const r = u.expRun;
    if (!r || typeof run !== "string" || r.id !== run || r.stage !== n) throw new AuthError(409, "Lượt chơi này đã nhận thưởng hoặc đã hết hạn.");
    const took = now - r.at;
    if (took > RUN_MAX_MS) {
      await c.updateOne({ _id: u._id, "expRun.id": run }, { $unset: { expRun: "" } });
      throw new AuthError(409, "Lượt chơi quá lâu nên đã hết hạn, vào lại ải nhé.");
    }
    if (took < stageMinMs(n)) throw new AuthError(400, "Kết quả không hợp lệ: qua ải nhanh hơn mức có thể.");

    const pay = payout(u, n, now, r.ship ?? 4, lootTotal(r.loot));
    const res = await c.findOneAndUpdate(
      { _id: u._id, "expRun.id": run, ...lvCond(u), exped: u.exped ?? { $exists: false } }, // chỉ một yêu cầu khớp vé được cộng
      { $unset: { expRun: "" }, ...pay.update },
      { returnDocument: "after" },
    );
    return res && { res, pay };
  });
  if (!pay.reward.capped) addGuildPts(uid, GUILD_PTS.stage, now).catch(e => console.error("[guild]", e.message));
  const q = await bumpQuests(uid, stageEvent(n), now);
  return { user: q.length ? (await getUser(uid)) ?? res : res, reward: { ...pay.reward, q } };
}

/** Thưởng qua ải n của một tài khoản: lần đầu đủ, chơi lại giảm, hết lượt trong ngày thì không có gì. Ải trùm có thể rơi thẳng trang phục (reward.skin) */
function payout(u, n, now, ship, lootSum) {
  const cleared = u.exped?.cleared ?? 0;
  const first = n > cleared;
  const today = vnDay(now);
  const used = u.exped?.day === today ? u.exped?.n ?? 0 : 0;
  const capped = !first && used >= REPLAY_CAP;
  const base = capped ? { gold: 0, exp: 0 } : stageReward(n, first);
  const bonus = withBonus(base, rewardBonus(activeHelpers(gearOf(u), ship)));
  const mul = expMul(u, now);
  const reward = { ...bonus, exp: bonus.exp * mul, ...(mul > 1 && bonus.exp ? { x2: true } : {}) };
  const loot = capped ? lootFields() : lootSum;
  const skin = capped ? null : rollSkin(n, u.cosOwn);
  const lv = addExp(u.level ?? 1, u.exp ?? 0, reward.exp);
  const exped = { cleared: Math.max(cleared, n), day: today, n: used + (first || capped ? 0 : 1) };
  return {
    update: { $inc: { gold: reward.gold, ...loot }, $set: { level: lv.level, exp: lv.exp, exped }, ...(skin ? { $addToSet: { cosOwn: skin } } : {}) },
    reward: { ...reward, ...loot, ...(skin ? { skin } : {}), first, capped, up: lv.up, level: lv.level, left: Math.max(0, REPLAY_CAP - exped.n) },
    cleared: exped.cleared,
  };
}

/** Ải đánh cùng nhau: máy chủ chạy trận nên cộng thẳng, không cần vé (gọi một lần mỗi người mỗi lượt thắng) */
export async function grantCoop(uid, { stage, loot, ship }, now = Date.now()) {
  const n = Number(stage);
  const c = col();
  const pay = await retry(uid, async u => {
    if (!canPlay(u.exped?.cleared ?? 0, n)) throw new AuthError(403, "Ải này chưa mở với tài khoản này.");
    const pay = payout(u, n, now, ship, { ...lootFields(), ...loot });
    // so khớp exped cũ: hai lần cộng đồng thời (hiếm) không đè lên nhau
    const res = await c.findOneAndUpdate({ _id: u._id, ...lvCond(u), exped: u.exped ?? { $exists: false } }, pay.update, { returnDocument: "after" });
    return res && pay;
  });
  if (!pay.reward.capped) addGuildPts(uid, GUILD_PTS.stage + GUILD_PTS.coop, now).catch(e => console.error("[guild]", e.message));
  const q = await bumpQuests(uid, stageEvent(n, true), now);
  return { reward: { ...pay.reward, q }, cleared: pay.cleared };
}

/* ── Đấu thường: thưởng trận ghép (máy chủ gọi khi trận ghép kết thúc, mỗi người một lần) ── */
export async function grantPvp(uid, { won, kills, party, hits = 0 }, now = Date.now()) {
  const c = col();
  const today = vnDay(now);
  // nhiệm vụ ngày vẫn tính cả khi hết lượt thưởng
  const q = await bumpQuests(uid, { play: 1, win: won ? 1 : 0, kill: kills, hit: hits }, now);
  const out = await retry(uid, async u => {
    const used = u.pvp?.day === today ? u.pvp?.n ?? 0 : 0;
    if (used >= PVP_CAP) return { gold: 0, exp: 0, capped: true, left: 0, level: u.level ?? 1, up: 0 };
    const base = pvpReward({ won, kills, party });
    const mul = expMul(u, now);
    const reward = { ...base, exp: base.exp * mul, ...(mul > 1 ? { x2: true } : {}) };
    const lv = addExp(u.level ?? 1, u.exp ?? 0, reward.exp);
    const res = await c.findOneAndUpdate(
      { _id: u._id, ...lvCond(u), pvp: u.pvp ?? { $exists: false } },
      { $inc: { gold: reward.gold }, $set: { level: lv.level, exp: lv.exp, pvp: { day: today, n: used + 1 } } },
      { returnDocument: "after" },
    );
    return res && { ...reward, capped: false, left: PVP_CAP - used - 1, level: lv.level, up: lv.up };
  });
  if (!out.capped) addGuildPts(uid, GUILD_PTS.play + (won ? GUILD_PTS.win : 0), now).catch(e => console.error("[guild]", e.message));
  return { ...out, q };
}

/** Hết trận rank: cộng/trừ điểm (delta do rooms.js tính theo Elo) + số trận, thắng, đạn bắn/trúng. Một lệnh cập nhật nguyên tử */
export async function grantRank(uid, mode, { delta, won, shots, hits }) {
  if (!RANK_MODES.includes(mode)) throw new AuthError(400, "Không có chế độ rank này.");
  const c = col();
  const k = `rank.${mode}`, cur = f => ({ $ifNull: [`$${k}.${f}`, f === "rt" || f === "best" ? RANK_START : 0] });
  const rt = { $max: [0, { $add: [cur("rt"), Math.round(delta)] }] };
  const res = await c.findOneAndUpdate({ _id: new ObjectId(uid) }, [{
    $set: {
      [`${k}.rt`]: rt, [`${k}.best`]: { $max: [cur("best"), rt] },
      [`${k}.n`]: { $add: [cur("n"), 1] }, [`${k}.w`]: { $add: [cur("w"), won ? 1 : 0] },
      [`${k}.shots`]: { $add: [cur("shots"), Math.max(0, shots | 0)] }, [`${k}.hits`]: { $add: [cur("hits"), Math.max(0, hits | 0)] },
    },
  }], { returnDocument: "after" });
  if (!res) throw new AuthError(401, "Tài khoản không còn tồn tại.");
  return rankRec(res.rank?.[mode]);
}

/* ── Nhiệm vụ ngày ── */

/** Điều kiện so khớp bản nhiệm vụ đã lưu (v), để hai lần ghi cùng lúc không đè nhau */
const qCond = u => (u.quests ? { "quests.v": u.quests.v ?? 0 } : { quests: { $exists: false } });

/** Cộng tiến độ nhiệm vụ theo sự kiện. Trả về các nhiệm vụ vừa tăng [{ text, n, need, done }]. Lỗi thì bỏ qua (không chặn thưởng chính) */
export async function bumpQuests(uid, ev, now = Date.now()) {
  try {
    for (let k = 0; k < 4; k++) {
      const u = await getUser(String(uid));
      if (!u) return [];
      const { q, changed } = questEvent(questsFor(u.quests, String(u._id), vnDay(now)), ev);
      if (!changed.length) return [];
      const r = await col().updateOne({ _id: u._id, ...qCond(u) }, { $set: { quests: q } });
      if (r.matchedCount) return changed.map(({ text, n, need, done }) => ({ text, n, need, done }));
    }
  } catch (e) { console.error("[quests]", e.message); }
  return [];
}
/** Sau một thao tác có tính nhiệm vụ: cộng rồi trả bản tài khoản mới nhất */
async function withQuests(uid, doc, ev) {
  const q = await bumpQuests(uid, ev);
  return q.length ? (await getUser(String(uid))) ?? doc : doc;
}

/** Nhận thưởng nhiệm vụ thứ i (đã đủ tiến độ, chưa nhận) */
export async function claimQuest(uid, { i } = {}, now = Date.now()) {
  const out = await retry(uid, async u => {
    const q = questsFor(u.quests, String(u._id), vnDay(now));
    const it = q.list[Number(i)];
    if (!it) throw new AuthError(400, "Không có nhiệm vụ này.");
    if (it.got) throw new AuthError(400, "Đã nhận thưởng nhiệm vụ này rồi.");
    if (it.n < it.need) throw new AuthError(400, "Nhiệm vụ chưa xong.");
    const rw = questDef(it.id).reward;
    const list = q.list.map((x, k) => (k === Number(i) ? { ...x, got: true } : x));
    const rwx = { ...rw, exp: rw.exp * expMul(u, now) };
    const lv = addExp(u.level ?? 1, u.exp ?? 0, rwx.exp);
    const res = await col().findOneAndUpdate({ _id: u._id, ...qCond(u), ...lvCond(u) },
      { $inc: { gold: rw.gold, scrap: rw.scrap }, $set: { level: lv.level, exp: lv.exp, quests: { ...q, v: q.v + 1, list } } },
      { returnDocument: "after" });
    return res && { user: res, reward: { ...rwx, shards: 0, up: lv.up, level: lv.level } };
  });
  addGuildPts(uid, GUILD_PTS.quest, now).catch(e => console.error("[guild]", e.message));
  return out;
}

/** Mở rương khi đã nhận đủ thưởng 3 nhiệm vụ hôm nay */
export async function openQuestChest(uid, now = Date.now()) {
  const rw = rollChest();
  const out = await retry(uid, async u => {
    const q = questsFor(u.quests, String(u._id), vnDay(now));
    if (q.chest) throw new AuthError(400, "Hôm nay đã mở rương rồi.");
    if (!allGot(q)) throw new AuthError(400, "Nhận thưởng đủ 3 nhiệm vụ để mở rương.");
    const rwx = { ...rw, exp: rw.exp * expMul(u, now) };
    const lv = addExp(u.level ?? 1, u.exp ?? 0, rwx.exp);
    const res = await col().findOneAndUpdate({ _id: u._id, ...qCond(u), ...lvCond(u) },
      { $inc: { gold: rw.gold, scrap: rw.scrap, shards: rw.shards }, $set: { level: lv.level, exp: lv.exp, quests: { ...q, v: q.v + 1, chest: true } } },
      { returnDocument: "after" });
    return res && { user: res, reward: { ...rwx, up: lv.up, level: lv.level } };
  });
  addGuildPts(uid, GUILD_PTS.chest, now).catch(e => console.error("[guild]", e.message));
  return out;
}

/** Đổi một nhiệm vụ chưa xong (mỗi ngày một lần) */
export async function swapDaily(uid, { i } = {}, now = Date.now()) {
  const u = await mustUser(uid);
  const { q, err } = swapQuest(questsFor(u.quests, String(u._id), vnDay(now)), Number(i));
  if (err) throw new AuthError(400, err);
  const res = await col().findOneAndUpdate({ _id: u._id, ...qCond(u) }, { $set: { quests: q } }, { returnDocument: "after" });
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  return res;
}

/* ── Cửa hàng: vật phẩm (skyWarItems.js) ── */

/** Mua một vật phẩm. id = exp2 | scrap | shard | rename (rename cần name) */
export async function buyItem(uid, { id, name } = {}, now = Date.now()) {
  const item = itemOf(id);
  if (!item) throw new AuthError(400, "Không có món này.");
  const c = col();
  const u = await mustUser(uid);
  if ((u.gold ?? 0) < item.gold) throw new AuthError(400, `Chưa đủ vàng: cần ${vn(item.gold)} vàng.`);
  const cond = { _id: u._id, gold: { $gte: item.gold } };
  const upd = { $inc: { gold: -item.gold } };

  upd.$set = {};
  // đếm lượt mua: ngày (shopDay) và tuần (shopWeek), so khớp số cũ để hai lần mua cùng lúc không vượt giới hạn
  const count = (field, key, val, bought, cap, msg) => {
    if (!cap) return;
    if ((bought[id] ?? 0) >= cap) throw new AuthError(400, msg);
    const k = `${field}.n.${id}`;
    if (u[field]?.[key] === val) { cond[`${field}.${key}`] = val; cond[k] = bought[id] ?? { $exists: false }; upd.$inc[k] = 1; }
    else { cond[field] = u[field] ?? { $exists: false }; upd.$set[field] = { [key]: val, n: { [id]: 1 } }; }
  };
  const lower = item.name.toLowerCase();
  count("shopDay", "day", vnDay(now), boughtToday(u, vnDay(now)), item.day, `Hôm nay đã mua đủ ${item.day} ${lower}, mai quay lại nhé.`);
  count("shopWeek", "wk", vnWeek(now), boughtWeek(u, vnWeek(now)), item.week, `Tuần này đã mua đủ ${item.week} ${lower}, chờ tuần sau (0h thứ Hai) nhé.`);

  if (id === "exp2") {
    const until = nextBoost(u.boost?.exp, now);
    if (!until) throw new AuthError(400, "Thẻ nhân đôi EXP đang còn gần 3 giờ, dùng bớt rồi mua tiếp nhé.");
    cond["boost.exp"] = u.boost?.exp ?? { $exists: false }; // hai lần mua cùng lúc: chỉ một lần được cộng giờ
    upd.$set["boost.exp"] = until;
  } else if (item.give) {
    for (const [f, v] of Object.entries(item.give)) upd.$inc[f] = v;
  } else if (id === "rename") {
    const err = pilotProblem(name);
    if (err) throw new AuthError(400, err);
    const n = String(name).normalize("NFC").replace(/\s+/g, " ").trim();
    if (pilotKey(n) === u.pilotKey) throw new AuthError(400, "Tên mới giống tên cũ.");
    cond.pilot = u.pilot;
    Object.assign(upd.$set, { pilot: n, pilotKey: pilotKey(n), name: n });
  }
  if (!Object.keys(upd.$set).length) delete upd.$set;
  let res;
  try { res = await c.findOneAndUpdate(cond, upd, { returnDocument: "after" }); }
  catch (e) { if (e?.code === 11000) throw new AuthError(409, "Tên này đã có người dùng."); throw e; }
  if (!res) throw new AuthError(409, "Tài khoản vừa thay đổi ở nơi khác, thử lại nhé.");
  if (id === "rename") for (const conn of connsOf(uid)) if (conn.user) conn.user.name = res.pilot; // phòng mới vào thấy tên mới
  return res;
}
