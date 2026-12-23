/* ─────────────────────────────────────────────
   Sky War: quái trong ải viễn chinh (bay, ngắm, bắn). Thuần, không vẽ: chạy trên trình duyệt và trong test.

   Mỗi quái là một "máy bay" { x, y, vx, vy, a, hp, ... } như mục tiêu phòng tập, thêm:
     f      chỉ số (foeStats trong skyWarExpedition.js)
     cd     giây còn lại tới phát bắn kế · seen   chỗ cuối cùng thấy người chơi
   Cách bay (f.style):
     orbit   lượn vòng quanh người chơi ở tầm trung, đổi chiều thỉnh thoảng
     turret  đứng xa, trôi ngang chậm, bắn tỉa
     dive    lấy đà ra xa rồi lao thẳng qua người chơi, vừa lao vừa bắn
     boss    trôi qua lại nửa trên màn hình, đổi kiểu bắn theo máu còn lại
     boss2   lượn vòng elip quanh giữa màn hình (Hoả Long)
     boss3   lượn hình số 8 qua hai bên lõi (Mắt Thần)
     ram     lao thẳng vào người chơi, đâm trúng thì nổ (drone cảm tử)
     fixed   tháp pháo: đứng yên trên mặt đất, chỉ xoay nòng (makeTurrets). Máy bay bay qua được, không đâm nhau
   Hộ vệ (f.guard): cứ GUARD_GAP giây phát khiên cho đồng đội ở gần, khiên = f.guard × máu tối đa của con đó.
   Kiểu bắn (f.fire): none · single · spread · volley · burst · boss · boss2 ·
     boss3   nhiều tia ngắm một lúc (railCount) như xạ thủ, xen giữa là chữ thập đạn quay
     snipe   ngắm SNIPE_CHARGE giây (d.charge > 0, vẽ tia đỏ), khoá hướng ở SNIPE_LOCK giây cuối rồi bắn một viên rất nhanh
     missile tên lửa đuổi (f.multi quả, toả hai bên)
   Quái (trừ trùm) biết đi nhặt vật phẩm và dùng đúng lúc:
     - itemWorth chấm điểm từng món theo tình trạng (máu thấp → rất muốn bình máu, đã có khiên → bớt muốn khiên…),
       chia theo khoảng cách; món đáng nhất thì bay tới lấy (d.chase), kể cả khi đang đánh. Xem lại mỗi FOE_THINK giây.
     - Nhặt (foeTakeItem) thì cất vào túi d.bag (tối đa FOE_BAG món), túi đầy thì dùng luôn; hộp đạn chỉ cướp mất.
     - foeUseItems chọn lúc dùng: máu < 45% (hoặc < 70% khi không đánh nhau) thì uống máu; vừa trúng đạn / máu thấp
       mà người chơi ở gần thì bật khiên; máu rất thấp thì tàng hình bỏ chạy; người chơi trong tầm bắn và không bị núi che
       thì bật bắn nhanh / đạn chùm / phóng tên lửa. Giữ quá FOE_HOLD_MS mà chưa dịp thì dùng luôn (trừ bình máu khi máu đầy).
       Vừa dùng gì thì ghi d.used (bên vẽ đọc để toé hiệu ứng rồi xoá).
───────────────────────────────────────────── */
import { W, H, PLANE_R, terrainHit, pathBlocked } from "./skyWarPhysics.js";
import { hotVent, windAt, laserNear } from "./skyWarHazards.js";
import { SNIPE_CHARGE, SNIPE_LOCK } from "./skyWarExpedition.js";

const TAU = Math.PI * 2;
const MARGIN = 46;

export function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % TAU) - Math.PI;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Điểm xuất phát ngoài mép màn hình + điểm bay vào (trong màn hình, không trong núi) */
export function entryPoint(map, i, rnd = Math.random) {
  for (let k = 0; k < 30; k++) {
    const side = Math.floor(rnd() * 4);
    const u = 0.15 + rnd() * 0.7;
    const [x, y] = side === 0 ? [u * W, -40] : side === 1 ? [W + 40, u * H] : side === 2 ? [u * W, H + 40] : [-40, u * H];
    const tx = Math.max(120, Math.min(W - 120, x)), ty = Math.max(110, Math.min(H - 110, y));
    const inX = side === 1 ? tx - 120 : side === 3 ? tx + 120 : tx, inY = side === 0 ? ty + 90 : side === 2 ? ty - 90 : ty;
    if (!terrainHit(map, inX, inY, 50)) return { x, y, a: Math.atan2(inY - y, inX - x), inX, inY };
  }
  return { x: W / 2, y: -40, a: Math.PI / 2, inX: W / 2, inY: 120 + (i % 3) * 60 };
}

/** Tạo một quái từ chỉ số f */
export function makeFoe(f, id, map, rnd = Math.random) {
  const e = entryPoint(map, id, rnd);
  return {
    id, f, kind: f.code, ship: 12 + 4 * f.kind + (id % 4), scale: f.scale,
    x: e.x, y: e.y, vx: Math.cos(e.a) * f.speed, vy: Math.sin(e.a) * f.speed, a: e.a,
    hp: f.hp, maxHp: f.hp, alive: true, flash: 0,
    enter: { x: e.inX, y: e.inY }, cd: 1 + rnd() * 0.8, dir: rnd() < 0.5 ? 1 : -1,
    orbit: rnd() * TAU, phase: "in", phaseT: 0, burst: 0, seen: null, swap: 3 + rnd() * 3,
  };
}

/** Dựng n tháp pháo ở các chỗ đặt đầu của bản đồ. f: chỉ số tháp (foeStats("t", …)), nextId(): cấp mã */
export function makeTurrets(map, n, f, nextId, rnd = Math.random) {
  return (map.mounts ?? []).slice(0, n).map(([x, y]) => ({
    ...makeFoe(f, nextId(), map, rnd), x, y, vx: 0, vy: 0, a: Math.atan2(H / 2 - y, W / 2 - x), phase: "fight", enter: { x, y }, cd: 1.5 + rnd() * 1.5,
  }));
}
/** Còn quái phải hạ để qua đợt không (tháp pháo không tính) */
export const waveAlive = foes => foes.some(d => d.alive && !d.f?.fixed);

export const GUARD_GAP = 7, GUARD_RANGE = 300, GUARD_MS = 5000;
function guardAllies(d, others, now, dt) {
  d.gcd = (d.gcd ?? 2) - dt;
  if (d.gcd > 0 || d.phase === "in") return;
  const list = others.filter(o => o !== d && o.alive && !o.f.boss && !o.f.guard && !foeShielded(o, now) && Math.hypot(o.x - d.x, o.y - d.y) < GUARD_RANGE);
  if (!list.length) return;
  d.gcd = GUARD_GAP;
  for (const o of list) { o.shieldHp = Math.round(o.maxHp * d.f.guard); o.shieldUntil = now + GUARD_MS; }
}
/** Số tia Mắt Thần ngắm cùng lúc, theo máu còn lại (bên vẽ cũng dùng) */
export const railCount = d => (d.f.fire === "boss3" ? (d.hp / d.maxHp > 0.6 ? 3 : 5) : d.f.multi ?? 1);
export const RAIL_GAP = d => (d.f.boss ? 0.2 : 0.13);

const clampIn = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Điểm muốn tới theo cách bay */
function goal(d, tg, dt, rnd) {
  const f = d.f;
  if (d.phase === "in") {
    if (Math.hypot(d.enter.x - d.x, d.enter.y - d.y) < 40) d.phase = "fight";
    return { x: d.enter.x, y: d.enter.y, fast: true };
  }
  const t = tg ?? { x: W / 2, y: H / 2 };
  if (f.style === "orbit") {
    d.swap -= dt;
    if (d.swap <= 0) { d.swap = 3 + rnd() * 4; d.dir *= -1; }
    d.orbit += d.dir * dt * (f.speed / 260);
    const r = 230;
    return { x: t.x + Math.cos(d.orbit) * r, y: t.y + Math.sin(d.orbit) * r };
  }
  if (f.style === "turret") {
    d.orbit += d.dir * dt * 0.25;
    const r = 380;
    return { x: t.x + Math.cos(d.orbit) * r, y: t.y + Math.sin(d.orbit) * r * 0.7 };
  }
  if (f.style === "dive") {
    d.phaseT -= dt;
    if (d.phase === "fight" || (d.phase === "dash" && d.phaseT <= 0)) { // lấy đà: ra chỗ xa người chơi
      d.phase = "wind";
      d.phaseT = 1.6 + rnd();
      const a = rnd() * TAU;
      d.mark = { x: clampIn(t.x + Math.cos(a) * 420, 80, W - 80), y: clampIn(t.y + Math.sin(a) * 300, 80, H - 80) };
    }
    if (d.phase === "wind" && (d.phaseT <= 0 || Math.hypot(d.mark.x - d.x, d.mark.y - d.y) < 50)) { // lao qua người chơi
      d.phase = "dash";
      d.phaseT = 1.3;
      const a = Math.atan2(t.y - d.y, t.x - d.x);
      d.mark = { x: t.x + Math.cos(a) * 260, y: t.y + Math.sin(a) * 260 };
    }
    return { x: d.mark.x, y: d.mark.y, fast: d.phase === "dash" };
  }
  if (f.style === "boss2") { // Hoả Long: lượn vòng elip lớn quanh giữa màn hình
    d.orbit += dt * 0.28;
    return { x: W / 2 + Math.cos(d.orbit) * 380, y: H / 2 + Math.sin(d.orbit) * 190 };
  }
  if (f.style === "ram") return { x: t.x, y: t.y, fast: true };
  if (f.style === "boss3") { // Mắt Thần: hình số 8 qua hai bên lõi
    d.orbit += dt * 0.3;
    return { x: W / 2 + Math.cos(d.orbit) * 360, y: H / 2 + Math.sin(d.orbit * 2) * 170 };
  }
  // boss: trôi ngang nửa trên, đổi chiều ở hai đầu
  d.orbit += dt * 0.35;
  return { x: W / 2 + Math.sin(d.orbit) * (W / 2 - 220), y: 170 + Math.sin(d.orbit * 1.7) * 60 };
}

/** Lực đẩy tránh núi, miệng núi lửa sắp phun, mép màn hình và quái khác. t: ms từ đầu ván */
function avoid(d, map, others, t, lasers) {
  let ax = 0, ay = 0;
  const r = PLANE_R * (d.scale ?? 1);
  // dò phía trước theo hướng đang bay
  const sp = Math.hypot(d.vx, d.vy) || 1;
  for (const look of [0.25, 0.55]) {
    const n = terrainHit(map, d.x + d.vx * look, d.y + d.vy * look, r + 14);
    if (n) { ax += n.nx * 900; ay += n.ny * 900; ax += (-d.vy / sp) * 300 * d.dir; ay += (d.vx / sp) * 300 * d.dir; }
  }
  if (map.vents && t !== undefined) { // né miệng núi lửa đang sôi / đang phun (trùm to, trâu thì kệ)
    const v = !d.f.boss && hotVent(map, t, d.x + d.vx * 0.3, d.y + d.vy * 0.3, r + 30);
    if (v) {
      const dx = d.x - v.x, dy = d.y - v.y, dist = Math.hypot(dx, dy) || 1;
      ax += (dx / dist) * 1100; ay += (dy / dist) * 1100;
    }
  }
  if (map.lasers && t !== undefined && !d.f.boss) { // né tia laser đang nhắm / đang bắn
    const n = laserNear(map, lasers, t, d.x + d.vx * 0.2, d.y + d.vy * 0.2, r + 22);
    if (n) { ax += n[0] * 1100; ay += n[1] * 1100; }
  }
  if (d.phase !== "in") {
    if (d.x < MARGIN + r) ax += 700; if (d.x > W - MARGIN - r) ax -= 700;
    if (d.y < MARGIN + r) ay += 700; if (d.y > H - MARGIN - r) ay -= 700;
  }
  for (const o of others) {
    if (o === d || !o.alive || o.f.fixed) continue;
    const dx = d.x - o.x, dy = d.y - o.y, dist = Math.hypot(dx, dy);
    const want = 60 * ((d.scale ?? 1) + (o.scale ?? 1)) / 2 + 10;
    if (dist > 0 && dist < want) { ax += (dx / dist) * 600; ay += (dy / dist) * 600; }
  }
  return [ax, ay];
}

/**
 * Một nhịp của quái. Trả về các viên đạn bắn ra: [{ x, y, a, v, dmg, big, homing }]
 * ctx: { map, target: { x, y, alive, hidden } | null, others, dt, rnd, now, t0: lúc ván bắt đầu (cho miệng núi lửa, laser),
 *        lasers: số máy laser của ải, hold: true = tháp pháo ngừng bắn (giữa hai đợt) }
 */
/* ── Quái nhặt vật phẩm, cất túi, dùng đúng lúc ── */
export const FOE_ITEM_MS = 8000;
export const FOE_BAG = 2;          // túi chứa tối đa
export const FOE_HOLD_MS = 15000;  // giữ lâu quá mà chưa có dịp thì dùng luôn
export const FOE_THINK = 0.4;      // giây giữa hai lần chọn món để đi nhặt
const SEEK_RANGE = 420;            // chỉ nhắm món trong tầm này
const NOTICE_MS = 700;             // món mới rơi: chừng này ms sau quái mới để ý (người chơi có cơ hội trước)
const SEEK_MIN = 0.42;             // điểm tối thiểu để bỏ trận đi nhặt
const USE_GAP = 0.6;               // giây tối thiểu giữa hai lần dùng đồ
/** Quái nhặt được loại vật phẩm này không (trùm không nhặt) */
export const foeCanTake = d => d.alive && !d.f.boss && !d.f.fixed && !d.f.ram && d.phase !== "in";
const bagHas = (d, type) => (d.bag ?? []).some(b => b.type === type);

/** Áp tác dụng vật phẩm lên quái (lúc dùng) */
export function foeApplyItem(d, type, now) {
  if (type === "heal") d.hp = Math.min(d.maxHp, d.hp + Math.round(d.maxHp * 0.35));
  if (type === "shield") { d.shieldHp = Math.round(d.maxHp * 0.4); d.shieldUntil = now + FOE_ITEM_MS; }
  if (type === "rapid") d.rapidUntil = now + FOE_ITEM_MS;
  if (type === "triple") d.tripleUntil = now + FOE_ITEM_MS;
  if (type === "missile") d.missileReady = true;
  if (type === "stealth") d.stealthUntil = now + 5000;
  d.used = type;
}

/** Quái nhặt được vật phẩm: cất túi (túi đầy thì dùng luôn); hộp đạn chỉ là cướp của người chơi */
export function foeTakeItem(d, type, now) {
  if (!ITEM_WORTH[type]) return;
  d.bag ??= [];
  if (type === "ammo") return;
  if (d.bag.length >= FOE_BAG) { foeApplyItem(d, type, now); return; }
  d.bag.push({ type, at: now });
  if (d.chase) d.chase = null;
}

/** Điểm muốn nhặt một loại vật phẩm, theo tình trạng quái (0 = không cần) */
const ITEM_WORTH = {
  heal: d => { const lost = 1 - d.hp / d.maxHp; return bagHas(d, "heal") ? lost * 0.6 : 0.3 + lost * 4; },
  shield: (d, now) => (foeShielded(d, now) || bagHas(d, "shield") ? 0.25 : 1.3),
  rapid: (d, now) => (now < (d.rapidUntil ?? 0) || bagHas(d, "rapid") ? 0.2 : 1),
  triple: (d, now) => (now < (d.tripleUntil ?? 0) || bagHas(d, "triple") ? 0.2 : 1),
  missile: d => (d.missileReady || bagHas(d, "missile") ? 0.3 : 1.1),
  stealth: d => (bagHas(d, "stealth") ? 0.2 : 0.6 + (1 - d.hp / d.maxHp) * 1.5),
  ammo: () => 0.45, // cướp hộp đạn của người chơi
};
/** Giá trị nhặt một món: điểm muốn / khoảng cách; túi đầy thì chỉ món dùng ngay có lợi mới đáng */
export function itemWorth(d, it, now) {
  const fn = ITEM_WORTH[it.type];
  if (!fn) return 0;
  const dist = Math.hypot(it.x - d.x, it.y - d.y);
  if (dist > SEEK_RANGE) return 0;
  let w = fn(d, now);
  if ((d.bag?.length ?? 0) >= FOE_BAG && it.type !== "heal" && it.type !== "ammo") w *= 0.4;
  if (it.type === "heal" && d.hp >= d.maxHp && (d.bag?.length ?? 0) >= FOE_BAG) w = 0;
  return w / (1 + dist / 220);
}

/** Chọn món để đi nhặt (hoặc bỏ): món quái khác đã nhắm thì nhường, trừ khi mình gần hơn hẳn;
 *  người chơi ở gần món đó hơn hẳn thì cũng thôi (không lao vào tranh, để người chơi có phần) */
function chooseItem(d, items, others, now, target) {
  let best = null, bw = SEEK_MIN;
  for (const it of items) {
    if (now - (it.spawnAt ?? it.at ?? -1e9) < NOTICE_MS) continue;
    const w = itemWorth(d, it, now);
    if (w <= bw) continue;
    const mine = Math.hypot(d.x - it.x, d.y - it.y);
    if (target?.alive && Math.hypot(target.x - it.x, target.y - it.y) < mine * 0.5) continue;
    const rival = others.find(o => o !== d && o.alive && o.chase === it.key);
    if (rival && Math.hypot(rival.x - it.x, rival.y - it.y) < Math.hypot(d.x - it.x, d.y - it.y) * 1.3) continue;
    best = it; bw = w;
  }
  return best;
}

/**
 * Dùng đồ trong túi đúng lúc. ctx như stepFoe. Trả về loại vừa dùng (hoặc null).
 * near: người chơi thấy được trong tầm bắn và không bị núi che.
 */
export function foeUseItems(d, ctx) {
  if (!d.bag?.length || !d.alive || d.phase === "in") return null;
  const now = ctx.now ?? 0;
  if (now < (d.useAt ?? 0)) return null;
  const { target, map } = ctx;
  const seen = target?.alive && !target.hidden;
  const dist = seen ? Math.hypot(target.x - d.x, target.y - d.y) : Infinity;
  const clear = seen && !pathBlocked(map, d.x, d.y, target.x, target.y);
  const near = clear && dist < d.f.range * 0.95;
  const hurt = now - (d.hurtAt ?? -1e9) < 700;
  const hp = d.hp / d.maxHp;
  const old = b => now - b.at > FOE_HOLD_MS;
  const want = b => {
    switch (b.type) {
      case "heal": return hp < 0.45 || (hp < 0.7 && dist > 520) || (old(b) && hp < 0.9);
      case "shield": return !foeShielded(d, now) && ((hurt && dist < 520) || (hp < 0.6 && dist < 380) || old(b));
      case "stealth": return !foeHidden(d, now) && (hp < 0.35 || (hurt && hp < 0.55) || old(b));
      case "rapid": return now >= (d.rapidUntil ?? 0) && (near || old(b));
      case "triple": return now >= (d.tripleUntil ?? 0) && (near || old(b));
      case "missile": return !d.missileReady && ((clear && dist < 700) || old(b));
      default: return false;
    }
  };
  const i = d.bag.findIndex(want);
  if (i < 0) return null;
  const [b] = d.bag.splice(i, 1);
  foeApplyItem(d, b.type, now);
  d.useAt = now + USE_GAP * 1000;
  return b.type;
}

/** Sát thương vào quái: khiên đỡ trước. Trả về phần trừ vào máu (ghi lại lúc trúng để quái biết mà bật khiên) */
/** Khiên của quái hút sát thương, trả phần còn trừ vào máu. whole = cú đâm: khiên còn thì đỡ TRỌN cú đó
    (trừ độ bền, vỡ khi hết), giống khiên của người chơi trong ải */
export function foeAbsorb(d, amt, now, whole = false) {
  d.hurtAt = now;
  if (d.shieldHp > 0 && now < (d.shieldUntil ?? 0)) {
    if (whole) { d.shieldHp = Math.max(0, d.shieldHp - amt); return 0; }
    const a = Math.min(d.shieldHp, amt);
    d.shieldHp -= a;
    amt -= a;
  }
  return amt;
}
export const foeShielded = (d, now) => d.shieldHp > 0 && now < (d.shieldUntil ?? 0);
export const foeHidden = (d, now) => now < (d.stealthUntil ?? 0);

/** Người chơi quái nhắm vào: gần nhất trong số còn sống, ưu tiên người đang thấy được */
export function pickTarget(d, players) {
  let best = null, bd = Infinity;
  for (const p of players) {
    if (!p?.alive) continue;
    const dist = Math.hypot(p.x - d.x, p.y - d.y) + (p.hidden ? 2000 : 0);
    if (dist < bd) { bd = dist; best = p; }
  }
  return best;
}

/** Tháp pháo: xoay nòng theo người chơi, bắn khi trong tầm và không bị che */
function stepTurret(d, { map, target, dt, rnd = Math.random, hold }) {
  d.cd -= dt;
  if (!target?.alive || target.hidden || hold) return [];
  const face = Math.atan2(target.y - d.y, target.x - d.x), da = angleDiff(d.a, face), step = d.f.turn * dt;
  if (Math.hypot(target.x - d.x, target.y - d.y) > d.f.range) return [];
  d.a += Math.abs(da) <= step ? da : Math.sign(da) * step;
  if (d.cd > 0 || Math.abs(angleDiff(d.a, face)) > 0.2) return [];
  if (pathBlocked(map, d.x, d.y, target.x, target.y)) { d.cd = 0.3; return []; }
  return fire(d, d.x + Math.cos(d.a) * 26, d.y + Math.sin(d.a) * 26, face, { rnd });
}

export function stepFoe(d, ctx) {
  const { map, target, others = [], dt, rnd = Math.random } = ctx;
  const now = ctx.now ?? 0;
  const f = d.f;
  d.flash = Math.max(0, d.flash - dt * 5);
  d.used = null;
  if (!d.alive) return [];
  if (f.fixed) return stepTurret(d, ctx);
  if (f.guard) guardAllies(d, others, now, dt);
  // trùm có giới hạn lính (Thiết Ưng): từ giai đoạn 2 (máu ≤ 60%), cứ hatchEvery giây gọi bù cho đủ minionCap con
  // (đếm theo thời gian thật, không theo nhịp bắn; số con thật sự sinh do takeSummons trừ lính còn sống)
  if (f.minionCap && d.phase !== "in" && d.hp <= d.maxHp * 0.6) {
    d.hatchT = (d.hatchT ?? 0) - dt;
    if (d.hatchT <= 0) { d.hatchT = f.hatchEvery ?? 25; d.summon = f.minionCap; }
  }

  // người chơi tàng hình hẳn: bay về chỗ thấy lần cuối, không bắn
  const visible = target?.alive && !target.hidden;
  if (visible) d.seen = { x: target.x, y: target.y };
  const tg = visible ? target : d.seen;

  // đi nhặt vật phẩm đáng giá (trùm thì không); món đã mất thì thôi
  const items = ctx.items ?? [];
  if (foeCanTake(d)) {
    d.think = (d.think ?? 0) - dt;
    if (d.chase && !items.some(it => it.key === d.chase)) d.chase = null;
    if (d.think <= 0) {
      d.think = FOE_THINK; // không rút số ngẫu nhiên: giữ nguyên nhịp bay của quái khi không có đồ
      d.chase = chooseItem(d, items, others, now, target)?.key ?? null;
    }
  } else d.chase = null;
  const loot = d.chase && items.find(it => it.key === d.chase);
  // dùng đồ trong túi trước khi bay / bắn (vd. bật bắn nhanh rồi bắn luôn nhịp này)
  foeUseItems(d, ctx);

  const gl = loot ? { x: loot.x, y: loot.y, fast: true } : goal(d, tg, dt, rnd);
  const dx = gl.x - d.x, dy = gl.y - d.y, dist = Math.hypot(dx, dy) || 1;
  const top = f.speed * (gl.fast ? 1.25 : 1);
  const want = Math.min(top, dist * 3);
  const [ax, ay] = avoid(d, map, others, ctx.t0 === undefined ? undefined : now - ctx.t0, ctx.lasers);
  const k = Math.min(1, dt * 2.6);
  d.vx += ((dx / dist) * want - d.vx) * k + ax * dt;
  d.vy += ((dy / dist) * want - d.vy) * k + ay * dt;
  const sp = Math.hypot(d.vx, d.vy);
  if (sp > top) { d.vx *= top / sp; d.vy *= top / sp; }
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  if (map.winds && d.phase !== "in") { // gió đẩy quái nhẹ hơn người chơi một chút (trùm nặng, gần như không trôi)
    const w = windAt(map, now, d.x, d.y), k = f.boss ? 0.15 : 0.7;
    d.x += w.vx * k * dt; d.y += w.vy * k * dt;
  }
  // không chui vào núi
  const r = PLANE_R * (d.scale ?? 1) * 0.8;
  for (let i = 0; i < 8; i++) {
    const n = terrainHit(map, d.x, d.y, r);
    if (!n) break;
    d.x += n.nx * 3; d.y += n.ny * 3;
  }
  if (d.phase !== "in") { d.x = clampIn(d.x, 20, W - 20); d.y = clampIn(d.y, 20, H - 20); }

  // mũi: quay về phía người chơi (bay vào thì nhìn theo hướng bay)
  const face = visible && d.phase !== "in" ? Math.atan2(target.y - d.y, target.x - d.x) : Math.atan2(d.vy, d.vx);
  const da = angleDiff(d.a, face);
  const step = f.turn * dt * (d.charge > 0 ? 0.45 : 1); // đang ngắm thì quay chậm, khoá hẳn ở cuối
  if (!(d.charge > 0 && d.charge <= SNIPE_LOCK)) d.a += Math.abs(da) <= step ? da : Math.sign(da) * step;

  // bắn
  d.cd -= dt;
  if (d.charge > 0) { // xạ thủ đang ngắm: hết giờ thì bắn theo hướng đã khoá, kể cả khi mất dấu
    d.charge -= dt;
    if (d.charge > 0) return [];
    d.charge = 0;
    d.cd = 1 / f.fireRate;
    const mx = d.x + Math.cos(d.a) * 26 * d.scale, my = d.y + Math.sin(d.a) * 26 * d.scale;
    const n = railCount(d), gap = RAIL_GAP(d);
    return Array.from({ length: n }, (_, i) => shot(d, mx, my, d.a + (i - (n - 1) / 2) * gap, { sn: true, ...(f.boss ? { v: 900, dmg: f.dmg * 1.6 } : {}) }));
  }
  if (!visible || d.phase === "in" || d.cd > 0 || f.fire === "none") return [];
  const range = Math.hypot(target.x - d.x, target.y - d.y);
  if (range > f.range || Math.abs(angleDiff(d.a, face)) > (f.boss ? 0.6 : 0.3)) return [];
  const mx = d.x + Math.cos(d.a) * 26 * d.scale, my = d.y + Math.sin(d.a) * 26 * d.scale;
  if (!f.boss && pathBlocked(map, d.x, d.y, target.x, target.y)) { d.cd = 0.3; return []; } // núi che: chờ chút
  if (f.fire === "snipe") { d.charge = SNIPE_CHARGE; return []; } // bắt đầu ngắm
  const shots = fire(d, mx, my, face, ctx);
  if (now < (d.rapidUntil ?? 0)) d.cd *= 0.6; // nhặt bắn nhanh
  if (now < (d.tripleUntil ?? 0) && !f.boss) { // nhặt đạn chùm: thêm hai viên hai bên
    const base = shots[shots.length - 1];
    if (base) shots.push({ ...base, a: base.a - 0.22 }, { ...base, a: base.a + 0.22 });
  }
  if (d.missileReady) { d.missileReady = false; shots.push(shot(d, mx, my, face, { homing: true, dmg: d.f.dmg * 2.5, v: 260 })); }
  return shots;
}

const shot = (d, x, y, a, extra = {}) => ({ x, y, a, v: d.f.bulletSpeed, dmg: d.f.dmg, ...extra });

/* Hoả Long: chiêu riêng là HƠI THỞ LỬA (miệng rực sáng BREATH_WARN giây rồi phun một luồng lửa quét ngang qua người chơi)
   và CẦU LỬA NỔ (giai đoạn 2+: quả cầu lửa bay chậm, sau BOOM_S giây nổ toé thành vòng mảnh lửa, xem boomKids).
   Đạn của rồng là đạn lửa (cờ fl: 1 lửa, 2 cầu lửa) để vẽ khác đạn thường. Ngoài ra: xoắn ốc lửa + một viên ngắm thẳng,
   giai đoạn 3 thêm vòng lửa; gọi lính như cũ. */
export const BREATH_WARN = 0.7, BREATH_LEN = 1.3, BREATH_TICK = 0.075, BOOM_S = 0.9, BOOM_V = 260;
function dragonFire(d, x, y, face, err) {
  const f = d.f, frac = d.hp / d.maxHp;
  const stage = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
  if (stage !== d.stage) { d.stage = stage; d.orb = 1.5; d.ring = 3; d.breath = stage > 1 ? 1 : 3; d.call = stage > 1 ? 1 : 99; }
  // đang phun lửa: hai luồng lửa quét từ bên này sang bên kia quanh hướng người chơi
  if (d.breathLeft > 0) {
    d.breathLeft -= BREATH_TICK;
    const k = 1 - Math.max(0, d.breathLeft) / BREATH_LEN, sweep = d.breathDir * (k - 0.5) * (stage === 3 ? 1.3 : 1.0);
    d.cd = BREATH_TICK;
    const n = stage === 3 ? 3 : 2;
    return Array.from({ length: n }, (_, j) => shot(d, x, y, face + sweep + (j - (n - 1) / 2) * 0.13 + err(), { fl: 1, v: f.bulletSpeed * 1.1, dmg: f.dmg * 0.6 }));
  }
  // vừa báo trước xong: bắt đầu phun
  if (d.warm) {
    d.warm = false;
    d.breathLeft = BREATH_LEN;
    d.breathDir = (d.breathDir ?? 1) * -1;
    d.cd = 0;
    return [];
  }
  const out = [];
  const gap = 1 / f.fireRate;
  d.orb -= gap; d.ring -= gap; d.call -= gap; d.breath -= gap;
  if (d.breath <= 0) { // hít lửa: miệng rực sáng, đứng bắn chờ
    d.breath = stage === 3 ? 5 : stage === 2 ? 6.5 : 8;
    d.warm = true;
    d.cd = BREATH_WARN;
    return [];
  }
  d.spin = (d.spin ?? 0) + 0.42;
  const arms = stage + 2;
  for (let i = 0; i < arms; i++) out.push(shot(d, d.x, d.y, d.spin + (i / arms) * TAU, { big: true, fl: 1, v: f.bulletSpeed * 0.8 }));
  out.push(shot(d, x, y, face + err(), { big: true, fl: 1 }));
  if (stage >= 2 && d.orb <= 0) {
    d.orb = stage === 3 ? 4 : 5.5;
    out.push(shot(d, x, y, face + err(), { fl: 2, big: true, v: f.bulletSpeed * 0.55, dmg: f.dmg * 1.5, boom: BOOM_S, kids: stage === 3 ? 12 : 8 }));
  }
  if (stage === 3 && d.ring <= 0) {
    d.ring = 3.5;
    const m = 18, off = d.spin * 0.5;
    for (let i = 0; i < m; i++) out.push(shot(d, d.x, d.y, off + (i / m) * TAU, { big: true, fl: 1, v: f.bulletSpeed * 0.65 }));
  }
  if (d.call <= 0) { d.call = 11; d.summon = (d.summon ?? 0) + 2; }
  d.cd = gap * (stage === 3 ? 0.7 : stage === 2 ? 0.85 : 1);
  return out;
}

/** Cầu lửa nổ: các mảnh lửa toả đều ra mọi phía từ chỗ quả cầu (b: viên đạn có boom, kids) */
export function boomKids(b) {
  const n = b.kids ?? 8;
  return Array.from({ length: n }, (_, i) => ({ x: b.x, y: b.y, a: (b.a ?? 0) + (i / n) * TAU, v: BOOM_V, dmg: Math.max(1, Math.round((b.dmg ?? 8) * 0.5)), fl: 1 }));
}

/** Mắt Thần: chữ thập đạn quay (đảo chiều mỗi lần ngắm) → ngừng, ngắm nhiều tia đỏ rồi bắn → lặp lại.
 *  Giai đoạn 2 thêm cặp tên lửa và gọi lính, giai đoạn 3 thêm vòng đạn chừa một khe để lách qua */
function eyeFire(d, x, y, face, err, rnd) {
  const frac = d.hp / d.maxHp;
  const stage = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
  if (stage !== d.stage) { d.stage = stage; d.rail = 3; d.missile = 3; d.ring = 2; d.call = stage > 1 ? 1 : 8; }
  const gap = (1 / d.f.fireRate) * (stage === 3 ? 0.75 : 1);
  for (const k of ["rail", "missile", "ring", "call"]) d[k] -= gap;
  d.cd = gap;
  if (d.call <= 0) { d.call = 12; d.summon = (d.summon ?? 0) + 2; }
  if (d.rail <= 0) { d.rail = stage === 3 ? 3.5 : 4.5; d.charge = SNIPE_CHARGE; d.whirl = -(d.whirl ?? 1); return []; }
  d.spin = (d.spin ?? 0) + 0.3 * (d.whirl ?? 1);
  const out = [], big = { big: true, v: d.f.bulletSpeed * 0.8 };
  for (let i = 0; i < 4; i++) for (const o of stage > 1 ? [-0.08, 0.08] : [0]) out.push(shot(d, d.x, d.y, d.spin + (i / 4) * TAU + o, big));
  out.push(shot(d, x, y, face + err(), { big: true }));
  if (stage > 1 && d.missile <= 0) { d.missile = 6; for (const o of [-0.9, 0.9]) out.push(shot(d, x, y, face + o, { homing: true, dmg: d.f.dmg * 2, v: 250 })); }
  if (stage === 3 && d.ring <= 0) {
    d.ring = 4;
    const m = 22, hole = Math.floor(rnd() * m);
    for (let i = 0; i < m; i++) if ((i - hole + m) % m > 3) out.push(shot(d, d.x, d.y, (i / m) * TAU, { big: true, v: d.f.bulletSpeed * 0.6 }));
  }
  return out;
}

/** Mã lính trùm gọi ra (lần lượt theo f.minions) */
export const minionOf = (f, i) => (f.minions ?? "ab")[i % (f.minions ?? "ab").length];

/** Lấy danh sách mã lính trùm d vừa gọi (d.summon), rồi xoá lệnh gọi. Trùm có f.minionCap thì không để quá
    chừng đó lính (cờ minion) còn sống trên sân. foes: mọi quái hiện có */
export function takeSummons(d, foes) {
  let n = d.summon ?? 0;
  d.summon = 0;
  if (d.f.minionCap) n = Math.min(n, d.f.minionCap - foes.filter(o => o.alive && o.minion).length);
  return Array.from({ length: Math.max(0, n) }, (_, i) => minionOf(d.f, i));
}

/** Đặt lính m (thứ i trong n con) vừa được trùm gọi. Trùm có f.hatch: chui ra từ thân trùm, toả ra phía sau
    và hai bên rồi mới vào đánh; không thì bay vào từ mép màn như quái thường */
export function hatchFrom(m, boss, i, n) {
  m.minion = true;
  if (!boss.f.hatch) return m;
  const a = boss.a + Math.PI + (n > 1 ? (i - (n - 1) / 2) * 1.1 : 0);
  const r0 = 22 * (boss.scale ?? 1), r1 = r0 + 90;
  m.x = boss.x + Math.cos(a) * r0;
  m.y = boss.y + Math.sin(a) * r0;
  m.a = a;
  m.vx = Math.cos(a) * m.f.speed;
  m.vy = Math.sin(a) * m.f.speed;
  m.enter = { x: clampIn(boss.x + Math.cos(a) * r1, 70, W - 70), y: clampIn(boss.y + Math.sin(a) * r1, 90, H - 90) };
  m.phase = "in";
  return m;
}

function fire(d, x, y, face, { rnd = Math.random, others = [] }) {
  const f = d.f;
  const err = () => (rnd() - 0.5) * 2 * f.aim;
  const cd = 1 / f.fireRate;
  if (f.fire === "spread") { d.cd = cd; return [-0.18, 0, 0.18].map(o => shot(d, x, y, face + o + err())); }
  if (f.fire === "volley") { d.cd = cd; const a = face + err(); return [shot(d, x, y, a - 0.05), shot(d, x, y, a + 0.05)]; }
  if (f.fire === "burst") { // 3 phát liền nhau rồi nghỉ
    d.burst = (d.burst || 3) - 1;
    d.cd = d.burst > 0 ? 0.12 : cd;
    if (d.burst <= 0) d.burst = 3;
    return [shot(d, x, y, face + err())];
  }
  if (f.fire === "boss") return bossFire(d, x, y, face, err, others);
  if (f.fire === "boss2") return dragonFire(d, x, y, face, err);
  if (f.fire === "boss3") return eyeFire(d, x, y, face, err, rnd);
  if (f.fire === "missile") { // tên lửa đuổi, nhiều quả thì toả hai bên rồi tự bẻ lái
    d.cd = cd;
    const n = f.multi ?? 1;
    return Array.from({ length: n }, (_, i) => shot(d, x, y, face + (n > 1 ? (i - (n - 1) / 2) * 0.9 : err()), { homing: true }));
  }
  d.cd = cd;
  return [shot(d, x, y, face + err())];
}

/** Trùm: 3 giai đoạn theo máu. Trả về đạn; có thể gọi thêm lính (d.summon) */
function bossFire(d, x, y, face, err) {
  const frac = d.hp / d.maxHp;
  const stage = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
  if (stage !== d.stage) { d.stage = stage; d.ring = 2; d.missile = 4; d.call = stage > 1 ? 1 : 99; }
  const out = [];
  d.ring -= 1 / d.f.fireRate;
  d.missile -= 1 / d.f.fireRate;
  d.call -= 1 / d.f.fireRate;
  // quạt 3 (giai đoạn 1), 5 (2), 7 (3) viên ngắm vào người chơi
  const n = stage * 2 + 1;
  for (let i = 0; i < n; i++) out.push(shot(d, x, y, face + (i - (n - 1) / 2) * 0.16 + err(), { big: true }));
  if (stage >= 2 && d.ring <= 0) { // vòng đạn tỏa ra mọi phía
    d.ring = stage === 3 ? 3 : 4.5;
    const m = stage === 3 ? 16 : 12, off = Math.random() * TAU;
    for (let i = 0; i < m; i++) out.push(shot(d, d.x, d.y, off + (i / m) * TAU, { big: true, v: d.f.bulletSpeed * 0.75 }));
  }
  if (stage === 3 && d.missile <= 0) { d.missile = 5; out.push(shot(d, x, y, face, { homing: true, dmg: d.f.dmg * 2.5, v: 260 })); }
  if (!d.f.minionCap && d.call <= 0) { d.call = stage === 3 ? 9 : 12; d.summon = (d.summon ?? 0) + 2; }
  d.cd = (1 / d.f.fireRate) * (stage === 3 ? 0.75 : 1);
  return out;
}
