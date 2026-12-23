/* ─────────────────────────────────────────────
   Sky War: nhiệm vụ ngày (thuần, dùng chung trình duyệt + máy chủ + test).

   Mỗi ngày (giờ VN) mỗi tài khoản có QUEST_N nhiệm vụ, bốc theo mã tài khoản + ngày nên
   chưa cần ghi gì vào cơ sở dữ liệu vẫn biết hôm nay là nhiệm vụ nào.
   Tài khoản lưu users.quests = { v, day, list: [{ id, need, n, got }], swap, chest }
     v      số lần ghi (máy chủ so khớp số này để hai lần cộng cùng lúc không đè nhau)
     n/got  tiến độ / đã nhận thưởng
     swap   đã đổi nhiệm vụ hôm nay chưa (mỗi ngày 1 lần)
     chest  đã mở rương hoàn thành chưa
   Sự kiện (máy chủ cộng khi hết trận, qua ải, nâng cấp):
     play / win / kill / hit  trận đấu thường hoặc rank (trận ghép)
     stage / foe / elite      qua ải viễn chinh (số quái tính theo ải, máy chủ biết sẵn)
     coop                     qua ải cùng nhau
     up                       nâng cấp máy bay hoặc trợ thủ
───────────────────────────────────────────── */
import { stageFoes, FOES } from "./skyWarExpedition.js";

export const QUEST_N = 3;

/* pool: "pvp" cần người chơi khác online, "pve" chơi một mình được.
   Mỗi ngày: 1 nhiệm vụ pvp + 2 nhiệm vụ còn lại (pve hoặc misc), để vắng người vẫn làm được 2/3 và đổi được cái thứ ba. */
export const QUESTS = [
  { id: "play", pool: "pvp", ev: "play", need: [2, 3], text: n => `Chơi ${n} trận đấu thường hoặc rank`, reward: { gold: 80, exp: 60, scrap: 4 } },
  { id: "win", pool: "pvp", ev: "win", need: [1, 2], text: n => `Thắng ${n} trận đấu thường hoặc rank`, reward: { gold: 120, exp: 80, scrap: 6 } },
  { id: "kill", pool: "pvp", ev: "kill", need: [5, 8], text: n => `Hạ ${n} máy bay đối thủ trong trận đấu`, reward: { gold: 100, exp: 70, scrap: 5 } },
  { id: "hit", pool: "pvp", ev: "hit", need: [40, 60], text: n => `Bắn trúng đối thủ ${n} phát`, reward: { gold: 90, exp: 70, scrap: 5 } },
  { id: "stage", pool: "pve", ev: "stage", need: [2, 3], text: n => `Qua ${n} ải viễn chinh`, reward: { gold: 90, exp: 70, scrap: 6 } },
  { id: "foe", pool: "pve", ev: "foe", need: [25, 40], text: n => `Hạ ${n} quái ở ải viễn chinh`, reward: { gold: 90, exp: 70, scrap: 6 } },
  { id: "elite", pool: "pve", ev: "elite", need: [2, 4], text: n => `Hạ ${n} tinh anh hoặc trùm`, reward: { gold: 110, exp: 80, scrap: 7 } },
  { id: "coop", pool: "misc", ev: "coop", need: [1, 1], text: () => "Qua 1 ải cùng bạn bè (đánh ải cùng nhau)", reward: { gold: 120, exp: 90, scrap: 6 } },
  { id: "up", pool: "misc", ev: "up", need: [1, 2], text: n => `Nâng cấp máy bay hoặc trợ thủ ${n} lần`, reward: { gold: 70, exp: 50, scrap: 3 } },
];
export const questDef = id => QUESTS.find(q => q.id === id) ?? null;
export const questText = it => questDef(it.id)?.text(it.need) ?? "";

/** Rương khi nhận đủ QUEST_N nhiệm vụ. Mảnh trợ thủ có SHARD_P cơ hội */
export const CHEST = { gold: 200, exp: 150, scrap: 15 };
export const CHEST_SHARD_P = 0.3;
export const rollChest = (rnd = Math.random) => ({ ...CHEST, shards: rnd() < CHEST_SHARD_P ? 1 : 0 });

/* bộ sinh số theo hạt giống: cùng tài khoản + ngày luôn ra cùng nhiệm vụ */
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function seeded(seed) {
  let a = hash(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];
const make = (def, rnd) => ({ id: def.id, need: def.need[0] + Math.floor(rnd() * (def.need[1] - def.need[0] + 1)), n: 0, got: false });

/** 3 nhiệm vụ của ngày: 1 pvp + 2 cái khác loại nhau ở pve/misc */
export function rollQuests(uid, day) {
  const rnd = seeded(`${uid}|${day}`);
  const out = [make(pick(QUESTS.filter(q => q.pool === "pvp"), rnd), rnd)];
  const rest = QUESTS.filter(q => q.pool !== "pvp");
  while (out.length < QUEST_N) {
    const left = rest.filter(q => !out.some(o => o.id === q.id));
    out.push(make(pick(left, rnd), rnd));
  }
  return out;
}

/** Nhiệm vụ hôm nay: bản đã lưu nếu cùng ngày, không thì bốc mới (giữ v để máy chủ so khớp) */
export function questsFor(saved, uid, day) {
  if (saved?.day === day && Array.isArray(saved.list) && saved.list.length === QUEST_N) return saved;
  return { v: (saved?.v ?? 0) + 1, day, list: rollQuests(uid, day), swap: false, chest: false };
}

export const questDone = it => it.n >= it.need;
export const allGot = q => q.list.every(it => it.got);

/** Cộng sự kiện ev = { play: 1, kill: 3, … } → { q (mới, v+1), changed: [{ i, text, n, need, done }] } */
export function questEvent(q, ev = {}) {
  const changed = [];
  const list = q.list.map((it, i) => {
    const add = Math.max(0, Math.floor(ev[questDef(it.id)?.ev] ?? 0));
    if (!add || questDone(it)) return it;
    const n = Math.min(it.need, it.n + add);
    changed.push({ i, text: questText(it), n, need: it.need, done: n >= it.need });
    return { ...it, n };
  });
  return { q: changed.length ? { ...q, v: (q.v ?? 0) + 1, list } : q, changed };
}

/** Đổi nhiệm vụ i (chưa xong, mỗi ngày 1 lần) sang một nhiệm vụ khác chưa có trong danh sách */
export function swapQuest(q, i, rnd = Math.random) {
  const it = q.list[i];
  if (!it) return { err: "Không có nhiệm vụ này." };
  if (q.swap) return { err: "Hôm nay đã đổi nhiệm vụ rồi." };
  if (it.got || questDone(it)) return { err: "Nhiệm vụ đã xong thì không đổi được." };
  const left = QUESTS.filter(d => !q.list.some(o => o.id === d.id));
  const list = q.list.slice();
  list[i] = make(pick(left, rnd), rnd);
  return { q: { ...q, v: (q.v ?? 0) + 1, list, swap: true } };
}

/** Sự kiện khi qua ải n: số quái / tinh anh + trùm của ải (bản một người, không tính quái thêm khi đông người) */
export function stageEvent(n, coop = false) {
  const foes = stageFoes(n);
  const big = foes.filter(c => FOES[c]?.elite || FOES[c]?.boss).length;
  return { stage: 1, foe: foes.length, elite: big, ...(coop ? { coop: 1 } : {}) };
}

/** Bản gửi trình duyệt: thêm chữ + thưởng để vẽ */
export const questView = q => ({
  day: q.day, swap: !!q.swap, chest: !!q.chest,
  list: q.list.map(it => ({ ...it, text: questText(it), reward: questDef(it.id)?.reward ?? null })),
});
export const questReady = q => !!q && (q.list.some(it => !it.got && questDone(it)) || (!q.chest && allGot(q)));
