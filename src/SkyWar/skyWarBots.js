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
   Kiểu bắn (f.fire): single · spread · volley · burst · boss · boss2 ·
     snipe   ngắm SNIPE_CHARGE giây (d.charge > 0, vẽ tia đỏ), khoá hướng ở SNIPE_LOCK giây cuối rồi bắn một viên rất nhanh
     missile tên lửa đuổi (f.multi quả, toả hai bên)
   Quái (trừ trùm) bay qua vật phẩm cũng nhặt được (foeTakeItem): hồi máu, khiên, bắn nhanh, đạn chùm,
   tên lửa, tàng hình; hộp đạn thì chỉ cướp mất của người chơi.
───────────────────────────────────────────── */
import { W, H, PLANE_R, terrainHit, pathBlocked } from "./skyWarPhysics.js";
import { hotVent, windAt } from "./skyWarHazards.js";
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
  // boss: trôi ngang nửa trên, đổi chiều ở hai đầu
  d.orbit += dt * 0.35;
  return { x: W / 2 + Math.sin(d.orbit) * (W / 2 - 220), y: 170 + Math.sin(d.orbit * 1.7) * 60 };
}

/** Lực đẩy tránh núi, miệng núi lửa sắp phun, mép màn hình và quái khác. t: ms từ đầu ván */
function avoid(d, map, others, t) {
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
  if (d.phase !== "in") {
    if (d.x < MARGIN + r) ax += 700; if (d.x > W - MARGIN - r) ax -= 700;
    if (d.y < MARGIN + r) ay += 700; if (d.y > H - MARGIN - r) ay -= 700;
  }
  for (const o of others) {
    if (o === d || !o.alive) continue;
    const dx = d.x - o.x, dy = d.y - o.y, dist = Math.hypot(dx, dy);
    const want = 60 * ((d.scale ?? 1) + (o.scale ?? 1)) / 2 + 10;
    if (dist > 0 && dist < want) { ax += (dx / dist) * 600; ay += (dy / dist) * 600; }
  }
  return [ax, ay];
}

/**
 * Một nhịp của quái. Trả về các viên đạn bắn ra: [{ x, y, a, v, dmg, big, homing }]
 * ctx: { map, target: { x, y, alive, hidden } | null, others, dt, rnd, now, t0: lúc ván bắt đầu (cho miệng núi lửa) }
 */
/* ── Quái nhặt vật phẩm ── */
export const FOE_ITEM_MS = 8000;
/** Quái nhặt được loại vật phẩm này không (trùm không nhặt) */
export const foeCanTake = d => d.alive && !d.f.boss && d.phase !== "in";
/** Áp tác dụng vật phẩm lên quái */
export function foeTakeItem(d, type, now) {
  if (type === "heal") d.hp = Math.min(d.maxHp, d.hp + Math.round(d.maxHp * 0.35));
  if (type === "shield") { d.shieldHp = Math.round(d.maxHp * 0.4); d.shieldUntil = now + FOE_ITEM_MS; }
  if (type === "rapid") d.rapidUntil = now + FOE_ITEM_MS;
  if (type === "triple") d.tripleUntil = now + FOE_ITEM_MS;
  if (type === "missile") d.missileReady = true;
  if (type === "stealth") d.stealthUntil = now + 5000;
}
/** Sát thương vào quái: khiên đỡ trước. Trả về phần trừ vào máu */
export function foeAbsorb(d, amt, now) {
  if (d.shieldHp > 0 && now < (d.shieldUntil ?? 0)) {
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

export function stepFoe(d, ctx) {
  const { map, target, others = [], dt, rnd = Math.random } = ctx;
  const now = ctx.now ?? 0;
  const f = d.f;
  d.flash = Math.max(0, d.flash - dt * 5);
  if (!d.alive) return [];

  // người chơi tàng hình hẳn: bay về chỗ thấy lần cuối, không bắn
  const visible = target?.alive && !target.hidden;
  if (visible) d.seen = { x: target.x, y: target.y };
  const tg = visible ? target : d.seen;

  const gl = goal(d, tg, dt, rnd);
  const dx = gl.x - d.x, dy = gl.y - d.y, dist = Math.hypot(dx, dy) || 1;
  const top = f.speed * (gl.fast ? 1.25 : 1);
  const want = Math.min(top, dist * 3);
  const [ax, ay] = avoid(d, map, others, ctx.t0 === undefined ? undefined : now - ctx.t0);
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
    const n = f.multi ?? 1;
    return Array.from({ length: n }, (_, i) => shot(d, mx, my, d.a + (i - (n - 1) / 2) * 0.13, { sn: true }));
  }
  if (!visible || d.phase === "in" || d.cd > 0) return [];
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

/** Hoả Long: xoắn ốc đạn quay đều + một viên ngắm thẳng; giai đoạn 2 thêm cặp tên lửa, giai đoạn 3 thêm vòng đạn */
function dragonFire(d, x, y, face, err) {
  const frac = d.hp / d.maxHp;
  const stage = frac > 0.6 ? 1 : frac > 0.25 ? 2 : 3;
  if (stage !== d.stage) { d.stage = stage; d.missile = 2; d.ring = 3; d.call = stage > 1 ? 1 : 99; }
  const out = [];
  const gap = 1 / d.f.fireRate;
  d.missile -= gap; d.ring -= gap; d.call -= gap;
  d.spin = (d.spin ?? 0) + 0.42;
  const arms = stage + 2;
  for (let i = 0; i < arms; i++) out.push(shot(d, d.x, d.y, d.spin + (i / arms) * TAU, { big: true, v: d.f.bulletSpeed * 0.8 }));
  out.push(shot(d, x, y, face + err(), { big: true }));
  if (stage >= 2 && d.missile <= 0) {
    d.missile = stage === 3 ? 3.5 : 5;
    out.push(shot(d, x, y, face - 0.9, { homing: true, dmg: d.f.dmg * 2, v: 250 }), shot(d, x, y, face + 0.9, { homing: true, dmg: d.f.dmg * 2, v: 250 }));
  }
  if (stage === 3 && d.ring <= 0) {
    d.ring = 3.5;
    const m = 18, off = d.spin * 0.5;
    for (let i = 0; i < m; i++) out.push(shot(d, d.x, d.y, off + (i / m) * TAU, { big: true, v: d.f.bulletSpeed * 0.65 }));
  }
  if (d.call <= 0) { d.call = 11; d.summon = (d.summon ?? 0) + 2; }
  d.cd = gap * (stage === 3 ? 0.7 : stage === 2 ? 0.85 : 1);
  return out;
}

/** Mã lính trùm gọi ra (lần lượt theo f.minions) */
export const minionOf = (f, i) => (f.minions ?? "ab")[i % (f.minions ?? "ab").length];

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
  if (d.call <= 0) { d.call = stage === 3 ? 9 : 12; d.summon = (d.summon ?? 0) + 2; }
  d.cd = (1 / d.f.fireRate) * (stage === 3 ? 0.75 : 1);
  return out;
}
