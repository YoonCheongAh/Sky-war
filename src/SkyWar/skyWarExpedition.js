/* ─────────────────────────────────────────────
   Sky War: ải viễn chinh (dùng chung cho trình duyệt, máy chủ và test).

   Mỗi ải gồm vài đợt quái. Hạ hết một đợt thì đợt sau bay vào; hạ hết đợt cuối là qua ải.
   Bị hạ là thua (không hồi sinh). Trận chạy trên trình duyệt; máy chủ cấp vé lúc vào ải,
   khi báo thắng thì kiểm tra vé, thời gian tối thiểu và giới hạn thưởng mỗi ngày rồi mới cộng vàng + EXP.

   Ký hiệu quái trong một đợt (mỗi ký tự một chiếc):
     b cân bằng · h hạng nặng · a cơ động        (quái thường, máy bay xám)
     s xạ thủ (ngắm tia đỏ rồi bắn tỉa) · m pháo tên lửa (tên lửa đuổi)   (quái thường, từ chương 2)
     c drone cảm tử (lao vào người chơi rồi nổ) · g hộ vệ (phát khiên cho đồng đội)   (từ chương 3)
     B H A S M G                               (tinh anh: to hơn, trâu hơn, bắn kiểu riêng)
     X Y Z                                     (trùm chương 1, 2, 3)
     t tháp pháo: không nằm trong đợt. Ải có `turrets: n` thì n chỗ đặt đầu của bản đồ (map.mounts) có tháp,
       mỗi đợt mới lại dựng đủ; không cần hạ tháp để qua đợt. Ải có `lasers: n` thì bật n máy laser đầu (skyWarHazards.js).
───────────────────────────────────────────── */
import { DEFAULT_CFG, normCfg } from "./skyWarConfig.js";
import { COUNTDOWN_MS, terrainHit, W, H } from "./skyWarPhysics.js";
import { getMap } from "./skyWarMaps.js";
import { lasersOf, laserLines } from "./skyWarHazards.js";

/* ── Quái: chỉ số gốc trước khi nhân độ khó của ải ──
   kind: kiểu máy bay (0 nặng, 1 cân bằng, 2 cơ động) → chọn sprite xám cùng dáng
   style: cách bay (skyWarBots.js) · range: bắn khi mục tiêu trong tầm này · turn: tốc độ quay mũi (rad/s)
   aim: độ lệch ngắm tối đa (rad) · fire: kiểu bắn */
export const FOES = {
  b: { name: "Tiêm kích", kind: 1, hp: 45, speed: 175, fireRate: 0.9, dmg: 6, bulletSpeed: 460, range: 520, turn: 4.5, aim: 0.12, style: "orbit", fire: "single" },
  h: { name: "Pháo hạm", kind: 0, hp: 75, speed: 125, fireRate: 0.65, dmg: 10, bulletSpeed: 400, range: 600, turn: 3, aim: 0.09, style: "turret", fire: "single" },
  a: { name: "Ong bắp cày", kind: 2, hp: 32, speed: 235, fireRate: 1.3, dmg: 4, bulletSpeed: 520, range: 420, turn: 6.5, aim: 0.16, style: "dive", fire: "single" },
  B: { name: "Tinh anh tiêm kích", kind: 1, elite: true, hp: 120, speed: 190, fireRate: 1, dmg: 7, bulletSpeed: 480, range: 540, turn: 5, aim: 0.1, style: "orbit", fire: "spread" },
  H: { name: "Tinh anh pháo hạm", kind: 0, elite: true, hp: 200, speed: 130, fireRate: 0.75, dmg: 12, bulletSpeed: 420, range: 640, turn: 3.2, aim: 0.07, style: "turret", fire: "volley" },
  A: { name: "Tinh anh ong bắp cày", kind: 2, elite: true, hp: 85, speed: 255, fireRate: 0.7, dmg: 5, bulletSpeed: 560, range: 460, turn: 7, aim: 0.14, style: "dive", fire: "burst" },
  X: { name: "Thiết Ưng", kind: 0, boss: true, hp: 1400, speed: 95, fireRate: 0.75, dmg: 8, bulletSpeed: 380, range: 900, turn: 2.2, aim: 0.05, style: "boss", fire: "boss", minions: "ab", minionCap: 3, hatchEvery: 25, hatch: true },
  // chương 2
  s: { name: "Xạ thủ", kind: 1, hp: 38, speed: 150, fireRate: 0.42, dmg: 15, bulletSpeed: 950, range: 900, turn: 3.4, aim: 0.02, style: "turret", fire: "snipe" },
  m: { name: "Pháo tên lửa", kind: 0, hp: 70, speed: 120, fireRate: 0.28, dmg: 12, bulletSpeed: 260, range: 760, turn: 3, aim: 0.1, style: "turret", fire: "missile" },
  S: { name: "Tinh anh xạ thủ", kind: 1, elite: true, hp: 110, speed: 160, fireRate: 0.45, dmg: 13, bulletSpeed: 980, range: 950, turn: 3.6, aim: 0.02, style: "turret", fire: "snipe", multi: 3 },
  M: { name: "Tinh anh pháo tên lửa", kind: 0, elite: true, hp: 190, speed: 125, fireRate: 0.34, dmg: 12, bulletSpeed: 260, range: 800, turn: 3.2, aim: 0.08, style: "orbit", fire: "missile", multi: 2 },
  Y: { name: "Hoả Long", kind: 0, boss: true, hp: 1500, speed: 120, fireRate: 0.95, dmg: 8, bulletSpeed: 340, range: 1000, turn: 2.6, aim: 0.05, style: "boss2", fire: "boss2", minions: "sm" },
  // chương 3
  c: { name: "Drone cảm tử", kind: 2, ram: true, hp: 20, speed: 215, fireRate: 1, dmg: 0, bulletSpeed: 0, range: 0, turn: 5, aim: 0, style: "ram", fire: "none" },
  g: { name: "Hộ vệ", kind: 1, guard: 0.25, hp: 50, speed: 150, fireRate: 0.6, dmg: 5, bulletSpeed: 440, range: 520, turn: 4, aim: 0.12, style: "turret", fire: "single" },
  G: { name: "Tinh anh hộ vệ", kind: 1, elite: true, guard: 0.35, hp: 140, speed: 160, fireRate: 0.75, dmg: 6, bulletSpeed: 460, range: 560, turn: 4.4, aim: 0.1, style: "turret", fire: "spread" },
  t: { name: "Tháp pháo", kind: 1, fixed: true, hp: 45, speed: 0, fireRate: 0.5, dmg: 5, bulletSpeed: 360, range: 430, turn: 2, aim: 0.08, style: "fixed", fire: "single" },
  Z: { name: "Mắt Thần", kind: 0, boss: true, hp: 1300, speed: 110, fireRate: 1.1, dmg: 7, bulletSpeed: 330, range: 1100, turn: 2.4, aim: 0.05, style: "boss3", fire: "boss3", minions: "cg" },
};
/** Giây ngắm của xạ thủ: tia đỏ hiện ra, 0,4 giây cuối khoá hướng (né được nếu thấy) */
export const SNIPE_CHARGE = 1.2;
export const SNIPE_LOCK = 0.4;
/** Độ to khi vẽ và hitbox (1 = máy bay người chơi) */
export const foeScale = f => (f.boss ? 2.6 : f.elite ? 1.25 : 1);

/* ── Các ải ── */
export const CHAPTERS = [
  {
    id: 1, name: "Chương 1 · Quần đảo Thiết Ưng",
    note: "Phi đội Thiết Ưng chiếm các đảo phía đông. Quét sạch từng ải, hạ trùm ở ải cuối.",
    stages: [
      { name: "Cửa biển", map: "hills", waves: ["bb", "bbb"] },
      { name: "Đàn ong", map: "hills", waves: ["aa", "aab", "aaa"] },
      { name: "Pháo đài cát", map: "canyon", waves: ["hh", "bhb", "hhb"] },
      { name: "Hẻm gió", map: "canyon", waves: ["aab", "bbh", "aaaa"] },
      { name: "Tinh anh băng giá", map: "frost", waves: ["bbb", "aah", "Bb"] },
      { name: "Đêm trắng", map: "frost", waves: ["hhb", "aaab", "Hbb"] },
      { name: "Phố đèn", map: "neon", waves: ["aaaa", "bbhh", "Aab"] },
      { name: "Mạng lưới", map: "neon", waves: ["bbbb", "hhaa", "BHa"] },
      { name: "Hạm đội", map: "hills", waves: ["hhhb", "aaaaa", "BAH"] },
      { name: "Trùm Thiết Ưng", map: "canyon", waves: ["bba", "X"] },
    ],
  },
  {
    id: 2, name: "Chương 2 · Hoả Sơn và Mắt Bão",
    note: "Tàn quân Thiết Ưng rút về vùng núi lửa và mắt bão, dưới trướng Hoả Long. Xạ thủ ngắm tia đỏ trước khi bắn: thấy tia thì đổi hướng.",
    stages: [
      { name: "Bờ tro", map: "volcano", waves: ["bb", "bsb", "aas"] },
      { name: "Tay súng tỉa", map: "volcano", waves: ["ss", "bss", "hsa"] },
      { name: "Dòng dung nham", map: "volcano", waves: ["aab", "hmb", "mmb"] },
      { name: "Lò lửa", map: "volcano", waves: ["hhs", "aamb", "Smb"] },
      { name: "Tinh anh hoả ngục", map: "volcano", waves: ["mms", "bbha", "SMh"] },
      { name: "Vào bão", map: "storm", waves: ["aaa", "aabs", "mma"] },
      { name: "Gió ngược", map: "storm", waves: ["bbss", "aamm", "Asb"] },
      { name: "Đảo bay", map: "storm", waves: ["hhmm", "sssa", "MSa"] },
      { name: "Mắt bão", map: "storm", waves: ["aaaab", "ssmmh", "BMS"] },
      { name: "Trùm Hoả Long", map: "volcano", waves: ["mms", "Y"] },
    ],
  },
  {
    id: 3, name: "Chương 3 · Căn Cứ Lõi",
    note: "Căn cứ máy tự vận hành của Mắt Thần. Tia laser mảnh nhấp nháy là sắp bắn: tránh khỏi đường tia. Tháp pháo bắn hỏng được, đợt sau tự sửa lại.",
    stages: [
      { name: "Cổng an ninh", map: "core", turrets: 1, lasers: 1, waves: ["bb", "cbb", "cca"] },
      { name: "Bầy drone", map: "core", turrets: 2, lasers: 1, waves: ["ccc", "gbb", "ccab"] },
      { name: "Xưởng robot", map: "core", turrets: 2, lasers: 2, waves: ["aac", "ghb", "gss"] },
      { name: "Băng chuyền", map: "core", turrets: 3, lasers: 2, waves: ["bbc", "msb", "Gbb"] },
      { name: "Tinh anh hộ vệ", map: "core", turrets: 3, lasers: 3, waves: ["gaa", "hhc", "GBc"] },
      { name: "Hành lang laser", map: "core", turrets: 3, lasers: 4, waves: ["sscc", "gmb", "Abc"] },
      { name: "Trạm phát tia", map: "core", turrets: 4, lasers: 5, waves: ["bbg", "cccc", "SGa"] },
      { name: "Vành đai pháo", map: "core", turrets: 5, lasers: 5, waves: ["gsb", "mcch", "MHc"] },
      { name: "Tầng phòng thủ cuối", map: "core", turrets: 6, lasers: 6, waves: ["ccca", "gmmb", "GSM"] },
      { name: "Trùm Mắt Thần", map: "core", turrets: 6, lasers: 7, waves: ["gcc", "Z"] },
    ],
  },
];

/** Danh sách phẳng: số ải từ 1 */
export const STAGES = CHAPTERS.flatMap(c => c.stages.map(s => ({ ...s, chapter: c.id })))
  .map((s, i) => ({ ...s, n: i + 1 }));
export const stageOf = n => (Number.isInteger(n) ? STAGES[n - 1] ?? null : null);
export const stageLabel = n => `${stageOf(n)?.chapter ?? 1}-${((n - 1) % 10) + 1}`;
/** Chương chứa ải n */
export const chapterOf = n => CHAPTERS.find(c => c.id === (stageOf(n)?.chapter ?? 1)) ?? CHAPTERS[0];
export const hasElite = s => s.waves.some(w => [...w].some(c => FOES[c]?.elite));
export const hasBoss = s => s.waves.some(w => [...w].some(c => FOES[c]?.boss));

/** Bẫy của ải (chương 3): số tháp pháo và máy laser, "" nếu không có */
export const trapText = n => {
  const s = stageOf(n);
  return [s?.turrets && `${s.turrets} tháp pháo`, s?.lasers && `${s.lasers} laser`].filter(Boolean).join(" · ");
};

/** Độ khó tăng dần theo ải: máu và sát thương quái. Từ chương 3 tăng chậm lại vì đã có thêm tháp pháo và laser */
export const stageMul = n => {
  const a = Math.min(n, 20) - 1, b = Math.max(0, n - 20);
  return { hp: 1 + 0.07 * a + 0.04 * b, dmg: 1 + 0.05 * a + 0.025 * b };
};

/** Chỉ số thật của một quái trong ải n, khi nhóm có k người (1–3) */
export function foeStats(code, n, k = 1) {
  const f = FOES[code];
  if (!f) return null;
  const m = stageMul(n);
  const c = coopMul(k, f);
  return { ...f, code, hp: Math.round(f.hp * m.hp * c.hp), dmg: Math.round(f.dmg * m.dmg * c.dmg * 10) / 10, fireRate: f.fireRate * c.fire, scale: foeScale(f) };
}

/* ── Đạn quái và đồ quái rơi (dùng chung trình duyệt + máy chủ) ── */
export const FOE_BULLET_LIFE = 2.2;   // s — đạn quái bay xa hơn đạn người chơi một chút
export const FOE_MISSILE_LIFE = 4;    // s — tên lửa của trùm / quái nhặt được
export const DROP_TYPES = ["heal", "heal", "ammo", "ammo", "rapid", "triple", "shield", "missile", "stealth"];
export const DROP_MS = 12000;
/** Quái bị hạ có rơi vật phẩm không: tinh anh luôn rơi, quái thường 15%, trùm thì không */
export const dropsItem = (f, rnd = Math.random) => !f.boss && (f.elite || rnd() < 0.15);

/* ── Đánh ải cùng nhau (tối đa COOP_MAX người) ──
   Số quái giữ nguyên như ải một mình (người dùng chỉ muốn quái mạnh lên, không đông hơn).
   Mỗi người thêm: quái thường +50% máu, tinh anh +60%, trùm +70%; sát thương mỗi viên +10%;
   quái thường / tinh anh bắn nhanh hơn 5%, trùm 12%. */
export const COOP_MAX = 3;
export function coopMul(k, f = {}) {
  const e = Math.max(0, Math.min(COOP_MAX, k) - 1);
  return {
    hp: 1 + e * (f.boss ? 0.7 : f.elite ? 0.6 : 0.5),
    dmg: 1 + e * 0.1,
    fire: 1 + e * (f.boss ? 0.12 : 0.05),
  };
}
/** Các đợt của ải n khi nhóm có k người: giữ nguyên số quái (đông người thì quái trâu hơn qua coopMul) */
// eslint-disable-next-line no-unused-vars
export const coopWaves = (n, k = 1) => [...(stageOf(n)?.waves ?? [])];

/** Chỉ số trận của người chơi trong ải (trước khi áp kiểu máy bay và trợ thủ) */
export const expeditionCfg = n => normCfg({
  ...DEFAULT_CFG, map: stageOf(n)?.map ?? "hills", mode: "solo", classes: true,
  ammoStart: 100, ammoPick: 30, collideDmg: 25, itemEvery: 7, zoneAfter: 0, wins: 1,
});

/* ── Thưởng ──
   Lần đầu qua ải: đủ thưởng. Chơi lại: 40% vàng, 50% EXP, tối đa REPLAY_CAP lần có thưởng mỗi ngày.
   Ải có trùm hoặc tinh anh cuối thưởng thêm 50%. */
export const REPLAY_CAP = 20;
export function stageReward(n, first = true) {
  const s = stageOf(n);
  if (!s) return { gold: 0, exp: 0 };
  const big = hasBoss(s) || n % 5 === 0 ? 1.5 : 1;
  const gold = Math.round(((60 + 20 * (n - 1)) * big) / 5) * 5;
  const exp = Math.round(((40 + 20 * (n - 1)) * big) / 5) * 5;
  return first ? { gold, exp } : { gold: Math.round((gold * 0.4) / 5) * 5, exp: Math.round((exp * 0.5) / 5) * 5 };
}

/** Cộng phần trăm của trợ thủ thưởng (Thương nhân, Học giả) */
export const withBonus = (reward, bonus) => ({
  gold: Math.round(reward.gold * (1 + (bonus?.gold ?? 0) / 100)),
  exp: Math.round(reward.exp * (1 + (bonus?.exp ?? 0) / 100)),
});

/* ── Chiến lợi phẩm: hai loại riêng ──
   Mảnh sắt (nâng máy bay): phổ thông, quái nào cũng rơi.
   Mảnh trợ thủ (nâng trợ thủ): hiếm, quái thường 3%, tinh anh 8%, trùm chắc chắn 1 mảnh.
   Đồ cho Vòng nâng cấp (skyWarWheel.js): Lõi năng lượng (quái nào cũng có thể rơi, trùm chắc chắn 1),
   Chip may mắn và Thẻ bảo hiểm (chỉ tinh anh / trùm).
   Máy chủ gieo sẵn bảng rơi lúc cấp vé (mỗi quái một ô, theo thứ tự các đợt; lính trùm gọi ra không rơi gì).
   Trình duyệt chỉ hiện mảnh rơi theo bảng đó; qua ải mới được cộng, thua hay bỏ ải thì mất.
   Hết lượt thưởng trong ngày thì không rơi gì. */
export const LOOT = {
  grunt: { scrap: [2, 3], shard: 0.03, core: 0.03, chip: 0, safe: 0 },
  elite: { scrap: [5, 8], shard: 0.08, core: 0.15, chip: 0.025, safe: 0.025 },
  boss: { scrap: [20, 30], shard: 1, core: 1, chip: 0.125, safe: 0.125 },
};
/* Các loại đồ rơi: khoá trong bảng rơi / gói mạng → trường trong tài khoản */
export const LOOT_KEYS = { s: "scrap", h: "shards", c: "cores", l: "chips", f: "safes" };
export const noLoot = () => ({ s: 0, h: 0, c: 0, l: 0, f: 0 });
/** Cộng một ô rơi vào tổng (sửa tại chỗ) */
export function addLoot(sum, x) { for (const k of Object.keys(LOOT_KEYS)) sum[k] += x?.[k] ?? 0; return sum; }
/** { s, h, c… } → { scrap, shards, cores… } */
export const lootFields = x => Object.fromEntries(Object.entries(LOOT_KEYS).map(([k, f]) => [f, x?.[k] ?? 0]));
const tierOf = f => (f.boss ? "boss" : f.elite ? "elite" : "grunt");
/** Danh sách mã quái của ải theo thứ tự xuất hiện */
export const stageFoes = (n, k = 1) => coopWaves(n, k).join("").split("");
/** Gieo bảng rơi: [{ s: mảnh sắt, h: mảnh trợ thủ, c: lõi, l: chip may mắn, f: thẻ bảo hiểm }] mỗi quái một ô (k: số người khi đánh cùng nhau) */
export function rollLoot(n, rnd = Math.random, k = 1) {
  return stageFoes(n, k).map(code => rollFoeLoot(code, rnd));
}
/** Gieo đồ rơi của một con quái */
export function rollFoeLoot(code, rnd = Math.random) {
  const t = LOOT[tierOf(FOES[code] ?? FOES.b)];
  const [lo, hi] = t.scrap;
  const s = lo + Math.floor(rnd() * (hi - lo + 1));
  const one = p => (rnd() < p ? 1 : 0);
  return { s, h: one(t.shard), c: one(t.core), l: one(t.chip), f: one(t.safe) };
}
/** Dự kiến rơi của một ải (hiện cho người chơi): mảnh sắt { lo, hi }; mảnh trợ thủ, lõi: số chắc chắn + xác suất có thêm; extra: xác suất có Chip / Thẻ */
export function lootPreview(n) {
  let lo = 0, hi = 0;
  const odds = { shard: [0, 1], core: [0, 1], chip: [0, 1], safe: [0, 1] }; // [chắc chắn, xác suất không rơi]
  for (const code of stageFoes(n)) {
    const t = LOOT[tierOf(FOES[code])];
    lo += t.scrap[0];
    hi += t.scrap[1];
    for (const [k, o] of Object.entries(odds)) if (t[k] >= 1) o[0] += 1; else o[1] *= 1 - t[k];
  }
  const see = ([sure, none]) => ({ sure, chance: Math.round((1 - none) * 100) });
  return { scrap: { lo, hi }, shards: see(odds.shard), cores: see(odds.core), extra: Math.round((1 - odds.chip[1] * odds.safe[1]) * 100) };
}
/** Chuẩn hoá bảng rơi nhận từ máy chủ (đúng số quái của ải) */
export function cleanLoot(plan, n) {
  const len = stageFoes(n).length;
  if (!Array.isArray(plan) || plan.length !== len) return [];
  const int = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
  return plan.map(x => ({ s: int(x?.s, 99), h: int(x?.h, 9), c: int(x?.c, 9), l: int(x?.l, 9), f: int(x?.f, 9) }));
}
/** Tổng một bảng rơi: { scrap, shards, cores, chips, safes } */
export const lootTotal = plan => lootFields((Array.isArray(plan) ? plan : []).reduce(addLoot, noLoot()));

/* ── Chống báo thắng giả ──
   Thời gian ngắn nhất có thể qua ải: đếm ngược + mỗi đợt 2 giây bay vào + hạ hết máu quái với
   sức bắn rất cao (MAX_DPS, đã tính cả trợ thủ, bắn nhanh, đạn chùm). Nhanh hơn thì máy chủ không nhận. */
const MAX_DPS = 80;
export const WAVE_GAP_MS = 2000;
export function stageMinMs(n) {
  const s = stageOf(n);
  if (!s) return Infinity;
  let ms = COUNTDOWN_MS;
  for (const w of s.waves) {
    const hp = [...w].reduce((sum, c) => sum + (foeStats(c, n)?.hp ?? 0), 0);
    ms += WAVE_GAP_MS + (hp / MAX_DPS) * 1000;
  }
  return Math.round(ms);
}
/** Vé quá hạn này thì bỏ (bỏ dở, treo máy) */
export const RUN_MAX_MS = 60 * 60 * 1000; // tính cả lúc tạm dừng

/** Được vào ải n khi đã qua ải n − 1 */
export const canPlay = (cleared, n) => !!stageOf(n) && n <= (cleared ?? 0) + 1;

/** Ngày theo giờ Việt Nam (UTC+7), để tính lượt thưởng lặp lại mỗi ngày */
export const vnDay = (ms = Date.now()) => new Date(ms + 7 * 3600 * 1000).toISOString().slice(0, 10);

/* ── Chỗ xuất phát trong ải ──
   Quái bay vào từ mép màn, nên người chơi xuất phát quanh giữa màn (không ở góc như PvP) để kịp né.
   Tìm tâm đội hình gần giữa nhất mà mọi chỗ đều tránh được núi, miệng núi lửa, tia laser và chỗ đặt tháp pháo. */
const SPOT_FORM = [[0, 0], [-120, 50], [120, 50]]; // người 1 ở giữa, người 2–3 hai bên lùi xuống
const SPOT_GAP = 60; // khoảng trống tối thiểu tới núi
function segDist([x1, y1, x2, y2], x, y) {
  const dx = x2 - x1, dy = y2 - y1, k = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x1 - dx * k, y - y1 - dy * k);
}
function spotFree(map, n, x, y) {
  if (x < 140 || x > W - 140 || y < 160 || y > H - 140) return false;
  if (terrainHit(map, x, y, SPOT_GAP)) return false;
  if ((map.vents ?? []).some(v => Math.hypot(x - v.x, y - v.y) < v.r + 50)) return false;
  if ((map.mounts ?? []).slice(0, stageOf(n)?.turrets ?? 0).some(([mx, my]) => Math.hypot(x - mx, y - my) < 100)) return false;
  // tia laser (kể cả máy xoay): tránh chỗ tia đi qua trong 3 giây đầu ván, sau đó người chơi tự né
  for (const l of lasersOf(map, stageOf(n)?.lasers ?? 0)) {
    for (let t = 0; t <= 3000; t += 250) if (laserLines(l, t).some(sg => segDist(sg, x, y) < 55)) return false;
  }
  return true;
}
/** { role: { x, y, a } } cho ải n; không tìm được chỗ thì trả {} (spawnOf dùng chỗ mặc định) */
/** Các điểm thử, từ giữa màn xoắn ra (elip dẹt theo khung 16:9) */
function* around(max = 300) {
  for (let r = 0; r <= max; r += 20) {
    const steps = r ? Math.max(8, Math.round(r / 10)) : 1;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      yield [Math.round(W / 2 + Math.cos(a) * r), Math.round(H / 2 + 30 + Math.sin(a) * r * 0.7)];
    }
  }
}
export function expSpots(n, roles) {
  const map = getMap(stageOf(n)?.map);
  const form = SPOT_FORM.slice(0, Math.max(1, roles.length));
  const at = (x, y) => ({ x, y, a: -Math.PI / 2 });
  // ưu tiên đội hình cân đối quanh một tâm
  for (const [cx, cy] of around()) {
    if (form.every(([ox, oy]) => spotFree(map, n, cx + ox, cy + oy))) {
      return Object.fromEntries(roles.map((role, j) => [role, at(cx + form[j % form.length][0], cy + form[j % form.length][1])]));
    }
  }
  // bản đồ chật: mỗi người một chỗ trống gần giữa nhất, cách nhau ít nhất 110
  const out = {};
  for (const role of roles) {
    for (const [x, y] of around(340)) {
      if (spotFree(map, n, x, y) && Object.values(out).every(p => Math.hypot(p.x - x, p.y - y) >= 110)) { out[role] = at(x, y); break; }
    }
  }
  return out;
}
