/* ─────────────────────────────────────────────
   Màn tải: ba máy bay vây bắn Hoả Long (thuần tính toán, không vẽ, test được).
   Rồng nhả cầu lửa liên tục, máy bay lên xuống từ tốn để né, không lộn vòng, không trúng viên nào.
   Chạy mãi được: người chơi có thể phải chờ máy chủ tới cả phút.
───────────────────────────────────────────── */
export const rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/* x khác nhau nên ba chiếc không bao giờ đè lên nhau dù đổi độ cao */
const HOME = [{ x: 385, y: 390, ship: 1, size: 120 }, { x: 245, y: 290, ship: 9, size: 96 }, { x: 115, y: 480, ship: 6, size: 96 }];
export const Y_MIN = 246, Y_MAX = 545;       // khoảng bay: dưới logo, trên thanh tải
export const FLY_SPEED = 220;                // px/giây: tốc độ lên xuống tối đa
const FLY_ACC = 1000, FIRE_SPEED = 300, SHOT_SPEED = 900;
const LOOK = 2.1, LOOK_DT = 0.04, LANE = 13; // nhìn trước bao lâu, chia làn cao bao nhiêu
const FAN = 0.42, MOUTH = 205;
export const TRAIL = 34;

export const bossAt = t => ({ x: 905 + Math.sin(t * 0.6) * 18, y: 372 + Math.sin(t * 0.9) * 24 });
export const hitRadius = p => p.size * 0.26 + 14;

export function newFight() {
  return {
    t: 0, planes: HOME.map((p, i) => ({ ...p, i, hx: p.x, hy: p.y, vy: 0, goal: p.y, cd: i * 0.07, trail: [] })),
    fire: [], shots: [], sparks: [], volley: 0, cd: 0.7, gulp: 0, flash: 0, lastFlash: 0,
  };
}

/** Độ nguy hiểm khi bay từ chỗ đang đứng tới độ cao y, tính theo đường đi của từng quả cầu lửa */
function danger(p, y, fire) {
  const safe = hitRadius(p);
  let cost = 0;
  for (const f of fire) {
    if (f.x < p.x - safe) continue;
    let low = 1e9, at = 0;
    for (let q = 0; q <= LOOK; q += LOOK_DT) {
      const dx = f.x + f.vx * q - p.x;
      if (dx < -safe) break;
      if (dx > safe) continue;
      const reach = FLY_SPEED * Math.max(0, q - 0.1);
      const d = Math.hypot(dx, f.y + f.vy * q - (p.y + clamp(y - p.y, -reach, reach)));
      if (d < low) { low = d; at = q; }
      // cộng dồn cả đoạn ở gần: đạn đã sát bên thì vẫn biết hướng nào dạt ra xa
      if (d < safe + 22) cost += (safe + 22 - d) * 30 * Math.exp(-q * 3);
    }
    if (low < safe + 34) cost += (safe + 34 - low) * (low < safe + 18 ? 400 * Math.exp(-at * 4) + 20 : 4);
  }
  return cost;
}

function steer(p, S, dt) {
  let best = p.hy, least = Infinity; // hết đạn thì về chỗ trong đội hình
  for (let y = Y_MIN; y <= Y_MAX && S.fire.length; y += LANE) {
    const c = Math.abs(y - p.hy) * 0.3 + Math.abs(y - p.y) * 0.25 + Math.abs(y - p.goal) * 0.5 + danger(p, y, S.fire);
    if (c < least) { least = c; best = y; }
  }
  p.goal = best;
  const want = clamp((best - p.y) * 5, -FLY_SPEED, FLY_SPEED);
  p.vy += clamp(want - p.vy, -FLY_ACC * dt, FLY_ACC * dt);
  p.y += p.vy * dt;
  p.x = p.hx + Math.sin(S.t * 1.3 + p.i * 2) * 10;
}

/** Một bước. calm = ngừng bắn (mất mạng, hoặc rồng đã bị hạ) */
export function stepFight(S, dt, calm = false) {
  S.t += dt;
  const boss = bossAt(S.t);
  S.flash = Math.max(0, S.flash - dt * 5);
  S.gulp = Math.max(0, S.gulp - dt);
  S.cd -= dt;
  if (!calm && S.cd <= 0) { // từng viên nhắm một máy bay, thỉnh thoảng chùm ba viên xoè ra
    const n = S.volley++, target = S.planes[n % 3], fan = n % 5 === 3, x = boss.x - MOUTH, y = boss.y;
    for (const off of fan ? [-FAN, 0, FAN] : [0]) {
      const a = Math.atan2(target.y - y, target.x - x) + off;
      S.fire.push({ x, y, a, vx: Math.cos(a) * FIRE_SPEED, vy: Math.sin(a) * FIRE_SPEED, big: !fan, life: 0 });
    }
    S.gulp = 0.16;
    S.cd = fan ? 1.25 : 0.8;
  }
  for (const f of S.fire) { f.life += dt; f.x += f.vx * dt; f.y += f.vy * dt; }
  S.fire = S.fire.filter(f => f.x > -60 && f.y > -60 && f.y < 780);
  for (const p of S.planes) {
    steer(p, S, dt);
    for (const q of p.trail) q.x -= 230 * dt;
    p.trail.unshift({ x: p.x - p.size * 0.36, y: p.y });
    if (p.trail.length > TRAIL) p.trail.pop();
    p.cd -= dt;
    if (!calm && p.cd <= 0) {
      p.cd = 0.19;
      const a = Math.atan2(boss.y - p.y, boss.x - 60 - p.x) * 0.8;
      S.shots.push({ x: p.x + p.size * 0.45, y: p.y, a, vx: Math.cos(a) * SHOT_SPEED, vy: Math.sin(a) * SHOT_SPEED });
    }
  }
  for (const b of S.shots) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < boss.x - 175 + rnd(b.vy, 2) * 150) continue;
    b.dead = true;
    if (S.t - S.lastFlash > 0.8) { S.lastFlash = S.t; S.flash = 0.3; }
    for (let i = 0; i < 3; i++) {
      const a = rnd(S.t * 97 + i, 3) * Math.PI * 2, v = 130 * (0.35 + rnd(S.t * 53 + i, 5));
      S.sparks.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.3 + rnd(i, S.t) * 0.35, hot: i % 2 === 0, size: 9 * (0.6 + rnd(i, 8) * 0.8) });
    }
  }
  S.shots = S.shots.filter(b => !b.dead);
  for (const x of S.sparks) { x.age += dt; x.x += x.vx * dt; x.y += x.vy * dt; }
  S.sparks = S.sparks.filter(x => x.age < x.life);
}
