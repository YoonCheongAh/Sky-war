/* ─────────────────────────────────────────────
   Màn tải: trời hoàng hôn pixel, mây trôi, hai cặp máy bay không chiến (mô phỏng lượn, ngắm, bắn loạt),
   logo, thanh tiến độ và mẹo chơi luân phiên.
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { makeCanvas, sprite, silhouette, spritesReady } from "../skyWarSprites";
import { prefersReducedMotion } from "../../shared/gameUi";
import { BitIcon } from "../SkyWarArt";

const TIPS = [
  "Rê chuột để ngắm 360°, mũi máy bay luôn quay theo con trỏ.",
  "Nhặt tên lửa rồi bấm chuột phải (hoặc E) để phóng. Nó tự đuổi kẻ gần nhất.",
  "Núi cản cả máy bay lẫn đạn: nấp sau núi để né tên lửa.",
  "Đạn có hạn. Hết đạn thì tìm hộp băng đạn trên bản đồ.",
  "Hai máy bay đâm nhau thì cả hai cùng mất máu, trừ bên có khiên.",
  "Đang tàng hình vẫn bắn được mà không bị lộ.",
  "Bo thu dần sau vài phút: ở ngoài bo mất máu mỗi giây, khiên không đỡ được.",
  "Thắng 5 ván trước là thắng trận.",
  "Vào Phòng tập để làm quen điều khiển mà không sợ thua.",
];

const W = 1280, H = 720;
const snap = v => Math.round(v / 4) * 4;

/* Nền vẽ một lần ở cỡ 320×180 (1 điểm ảnh = 4 px): dải trời, mặt trời, núi xa, biển */
function paintSky() {
  const w = 320, h = 180, [c, g] = makeCanvas(w, h);
  const bands = ["#2b2050", "#3e2a63", "#5b3270", "#7d3b74", "#a8486f", "#d0606a", "#ec8a63", "#f7b267"];
  bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 14, w, 14); });
  g.fillStyle = "#f7b267";
  g.fillRect(0, bands.length * 14, w, h);
  for (let y = -22; y <= 22; y++) { // mặt trời có vạch ngang
    const half = Math.floor(Math.sqrt(22 * 22 - y * y));
    if (y > 4 && (y % 5 === 0 || y % 5 === 1)) continue;
    g.fillStyle = y < -8 ? "#fff1b8" : y < 6 ? "#ffd56b" : "#ffb347";
    g.fillRect(232 - half, 104 + y, half * 2, 1);
  }
  const ridge = (base, amp, f, col, seed) => {
    g.fillStyle = col;
    for (let x = 0; x < w; x++) {
      const y = base - Math.round(amp * (Math.sin(x * f + seed) * 0.6 + Math.sin(x * f * 2.7 + seed * 3) * 0.4));
      g.fillRect(x, y, 1, h - y);
    }
  };
  ridge(122, 14, 0.035, "#6a3a6e", 1);
  ridge(136, 10, 0.05, "#4a2d5e", 4);
  g.fillStyle = "#2f6f9a";
  g.fillRect(0, 146, w, h - 146);
  for (let y = 148; y < h; y += 4) for (let x = (y * 7) % 11; x < w; x += 13) { g.fillStyle = "#4f95bb"; g.fillRect(x, y, 4, 1); }
  for (let y = 146; y < h; y += 3) { g.fillStyle = "#ffd56b"; g.fillRect(220 + ((y * 5) % 9), y, 26 - (y - 146) / 3, 1); }
  ridge(152, 8, 0.07, "#25344f", 2);
  return c;
}

const CLOUDS = [[20, 40, 34, 0.9], [120, 22, 46, 0.6], [200, 58, 30, 1.2], [280, 30, 40, 0.75]];

/* Các cặp không chiến, mô phỏng đơn giản cho giống thật:
   - chiếc trước bay theo đường lượn (số 8) và thỉnh thoảng bẻ lái né
   - chiếc sau rẽ có giới hạn (không quay ngoắt), ngắm đón đầu, giữ cự ly ~220px chứ không dí sát đuôi
   - chỉ bắn từng loạt ngắn khi mũi đã nhắm đúng hướng; đạn bay thật, trúng mới tóe lửa, bị trúng thì bốc khói */
const DUELS = [
  { cx: 350, cy: 380, rx: 200, ry: 90, sp: 0.5, ph: 0, lead: 5, chase: 1, size: 64 },
  { cx: 940, cy: 360, rx: 200, ry: 90, sp: -0.44, ph: 2.2, lead: 10, chase: 3, size: 56 },
];
const DT = 1 / 30, GAP = 250, VL = 170, TURN_L = 1.3, TURN_C = 1.55, BULLET = 560, BULLET_LIFE = 0.75;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const turnTo = (p, want, rate) => { p.a += Math.max(-rate * DT, Math.min(rate * DT, wrapA(want - p.a))); };
// điểm dẫn đường chạy theo hình số 8; chiếc trước luôn bay nhanh hơn điểm này nên vòng qua vòng lại như đang né
const pathAt = (d, k) => ({ x: d.cx + Math.sin(k) * d.rx, y: d.cy + Math.sin(k * 2) * d.ry * 0.5 });
function newDuel(d) {
  const p = pathAt(d, d.ph), q = pathAt(d, d.ph + 0.05 * Math.sign(d.sp));
  const a = Math.atan2(q.y - p.y, q.x - p.x);
  return {
    d, t: 0, L: { x: p.x, y: p.y, a }, c: { x: p.x - Math.cos(a) * GAP, y: p.y - Math.sin(a) * GAP, a },
    shots: [], sparks: [], burst: 0, cd: 1.2, gun: 0, hurt: 0, trailL: [], trailC: [],
  };
}
function stepDuel(S) {
  const { d, L, c } = S;
  S.t += DT;
  const w = pathAt(d, d.ph + S.t * d.sp);
  turnTo(L, Math.atan2(w.y - L.y, w.x - L.x), TURN_L);
  L.x += Math.cos(L.a) * VL * DT; L.y += Math.sin(L.a) * VL * DT;
  // chiếc sau ngắm đón đầu (chỗ chiếc trước sẽ tới sau ~0.35s); quá gần thì bẻ ra một bên để khỏi lao vào đuôi
  const dist = Math.hypot(L.x - c.x, L.y - c.y);
  const tx = L.x + Math.cos(L.a) * VL * 0.35, ty = L.y + Math.sin(L.a) * VL * 0.35;
  let want = Math.atan2(ty - c.y, tx - c.x);
  if (dist < 150) want += Math.sign(wrapA(want - L.a) || 1) * 0.9;
  turnTo(c, want, TURN_C);
  const v = VL * Math.max(0.6, Math.min(1.35, 1 + (dist - GAP) / 120)); // xa thì tăng ga, gần thì giảm ga
  c.x += Math.cos(c.a) * v * DT; c.y += Math.sin(c.a) * v * DT;
  // bắn loạt ngắn khi đã nhắm trúng hướng và đủ gần
  S.cd -= DT; S.gun = Math.max(0, S.gun - DT);
  const aimed = Math.abs(wrapA(Math.atan2(L.y - c.y, L.x - c.x) - c.a)) < 0.16 && dist < 380;
  if (S.burst > 0) {
    S.burst -= DT;
    if (Math.round(S.burst / DT) % 3 === 0) {
      const nx = c.x + Math.cos(c.a) * d.size * 0.5, ny = c.y + Math.sin(c.a) * d.size * 0.5;
      S.shots.push({ x: nx, y: ny, vx: Math.cos(c.a) * (BULLET + v), vy: Math.sin(c.a) * (BULLET + v), age: 0 });
      S.gun = 0.06;
    }
    if (S.burst <= 0) S.cd = 0.9 + ((S.t * 7.3) % 1) * 0.8;
  } else if (S.cd <= 0 && aimed) S.burst = 0.4;
  // đạn: bay, trúng thì tóe lửa
  for (const b of S.shots) {
    b.age += DT; b.x += b.vx * DT; b.y += b.vy * DT;
    if (Math.hypot(b.x - L.x, b.y - L.y) < d.size * 0.26) {
      b.age = 99; S.hurt = 1.2;
      for (let j = 0; j < 5; j++) S.sparks.push({ x: b.x, y: b.y, a: j * 1.26 + S.t * 3, age: 0 });
    }
  }
  S.shots = S.shots.filter(b => b.age < BULLET_LIFE);
  for (const p of S.sparks) p.age += DT;
  S.sparks = S.sparks.filter(p => p.age < 0.4);
  S.hurt = Math.max(0, S.hurt - DT);
  // vệt khói sau đuôi (bị trúng thì khói xám đậm hơn)
  const tail = (arr, p, dark) => { arr.unshift({ x: p.x - Math.cos(p.a) * d.size * 0.4, y: p.y - Math.sin(p.a) * d.size * 0.4, dark }); if (arr.length > 14) arr.pop(); };
  tail(S.trailL, L, S.hurt > 0);
  tail(S.trailC, c, false);
}

function drawPlane(g, ship, p, size) {
  for (const [dx, dy, img, alpha] of [[10, 22, silhouette("ship", ship, "#2b2050"), 0.22], [0, 0, sprite("ship", ship), 1]]) {
    g.save();
    g.globalAlpha = alpha;
    g.translate(snap(p.x + dx), snap(p.y + dy));
    g.rotate(p.a + Math.PI / 2);
    g.drawImage(img, -size / 2, -size / 2, size, size);
    g.restore();
  }
}

function drawTrail(g, arr) {
  arr.forEach((q, s) => {
    if (s === 0) return;
    const k = 1 - s / arr.length, r = q.dark ? 6 + s * 0.6 : 4;
    g.globalAlpha = k * (q.dark ? 0.7 : 0.5);
    g.fillStyle = q.dark ? "#5b5266" : "#fff6ec";
    g.fillRect(snap(q.x) - r / 2, snap(q.y) - r / 2, r, r);
  });
  g.globalAlpha = 1;
}

function drawDuel(g, S, calm) {
  const { d, L, c } = S;
  drawTrail(g, S.trailL);
  drawTrail(g, S.trailC);
  if (!calm) {
    for (const b of S.shots) { // đạn: đầu sáng, đuôi cam ngắn theo hướng bay
      const m = Math.hypot(b.vx, b.vy), ux = b.vx / m, uy = b.vy / m;
      g.fillStyle = "#ffbd20";
      g.fillRect(snap(b.x - ux * 10) - 2, snap(b.y - uy * 10) - 2, 4, 4);
      g.fillStyle = "#fff3a0";
      g.fillRect(snap(b.x) - 3, snap(b.y) - 3, 6, 6);
    }
    for (const p of S.sparks) {
      const r = 4 + p.age * 70, sz = p.age < 0.08 ? 8 : 4;
      g.globalAlpha = 1 - p.age / 0.4;
      g.fillStyle = p.age < 0.08 ? "#ffffff" : "#ffbd20";
      g.fillRect(snap(p.x + Math.cos(p.a) * r) - sz / 2, snap(p.y + Math.sin(p.a) * r) - sz / 2, sz, sz);
    }
    g.globalAlpha = 1;
  }
  drawPlane(g, d.lead, L, d.size);
  drawPlane(g, d.chase, c, d.size);
  if (!calm && S.gun > 0) { // chớp nòng
    const nx = c.x + Math.cos(c.a) * d.size * 0.52, ny = c.y + Math.sin(c.a) * d.size * 0.52;
    g.fillStyle = "#fff3a0";
    g.fillRect(snap(nx) - 4, snap(ny) - 4, 8, 8);
  }
}

const WINGS = [
  "....yyyy..............yyyy....",
  "..yyyyyyy....rrrr....yyyyyyy..",
  "yyyyyyyyyyy.rrwwrr.yyyyyyyyyyy",
  ".yyyyyyyyyyyrwwwwryyyyyyyyyyy.",
  "...yyyyyyyyyrrwwrryyyyyyyyy...",
  ".....yyyyyyy.rrrr.yyyyyyy.....",
  ".......yyyy........yyyy.......",
];

export default function LoadingScreen({ progress, status, slow, error, onRetry, onFull }) {
  const canvas = useRef(null);
  const barRef = useRef(null), pctRef = useRef(null);
  const goal = useRef({ progress, onFull });
  useEffect(() => { goal.current = { progress, onFull }; }, [progress, onFull]);

  /* mới: thanh tải chạy mượt — đuổi theo tiến độ thật, lúc chờ thì nhích chậm,
     đầy 100% mới báo onFull (không nhảy cóc 25% → 75% → biến mất) */
  useEffect(() => {
    let raf = 0, last = performance.now(), shown = 0, told = false;
    const tick = now => {
      raf = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // khung rAF đầu có thể sớm hơn lúc gắn
      last = now;
      const target = goal.current.progress;
      if (shown < target) shown = Math.min(target, shown + Math.max((target - shown) * dt * 5, dt * 0.25));
      else if (target < 1) shown = Math.min(Math.min(0.97, target + 0.12), shown + dt * 0.04);
      const pct = Math.floor(shown * 100);
      if (barRef.current) barRef.current.style.width = `${pct}%`;
      if (pctRef.current) pctRef.current.textContent = `${pct}%`;
      if (shown >= 1 && !told) { told = true; setTimeout(() => goal.current.onFull?.(), 180); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));

  useEffect(() => {
    const id = setInterval(() => setTip(i => (i + 1) % TIPS.length), 3800);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const g = canvas.current.getContext("2d");
    g.imageSmoothingEnabled = false;
    const sky = paintSky();
    const calm = prefersReducedMotion();
    let raf = 0, last = 0;
    const t0 = performance.now();
    const duels = DUELS.map(newDuel);
    for (const S of duels) for (let i = 0; i < 75; i++) stepDuel(S); // chạy trước 2.5s cho đội hình vào thế
    const frame = now => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;
      last = now;
      const t = calm ? 1 : Math.max(0, now - t0) / 1000;
      if (!calm) for (const S of duels) stepDuel(S);
      g.drawImage(sky, 0, 0, W, H);
      g.fillStyle = "rgba(255,226,214,.85)";
      for (const [x0, y, w, sp] of CLOUDS) {
        const x = (((x0 + t * sp * 6) % 380) + 380) % 380 - 50;
        g.fillRect(Math.round(x) * 4, y * 4, w * 4, 8);
        g.fillRect(Math.round(x + 6) * 4, (y - 2) * 4, (w - 14) * 4, 8);
        g.fillRect(Math.round(x + 12) * 4, (y - 4) * 4, (w - 26) * 4, 8);
      }
      if (spritesReady()) for (const S of duels) drawDuel(g, S, calm);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const pct = Math.round(progress * 100);
  return (
    <div className="sw-load">
      <canvas ref={canvas} width={W} height={H} className="sw-load-bg" aria-hidden="true" />
      <div className="sw-brand">
        <BitIcon rows={WINGS} size={4} colors={{ y: "#ffbd20", r: "#de4b1e", w: "#fff3c4" }} />
        <h1 className="sw-logo">SKY WAR</h1>
      </div>
      <div className="sw-load-box">
        {error ? (
          <div className="sw-load-err" role="alert">
            <p>{error}</p>
            <button className="sw-btn sw-btn-primary" onClick={onRetry}>Thử lại</button>
          </div>
        ) : (
          <>
            <div className="sw-load-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Đang tải">
              <i ref={barRef} style={{ width: 0 }} />
              <span ref={pctRef}>0%</span>
            </div>
            <p className="sw-load-status" role="status">{slow ? "Máy chủ đang khởi động, chờ chút nhé (lần đầu có thể mất 30–60 giây)…" : status}</p>
          </>
        )}
        <p className="sw-load-tip"><b>Mẹo:</b> {TIPS[tip]}</p>
      </div>
    </div>
  );
}
