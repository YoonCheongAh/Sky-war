/* ─────────────────────────────────────────────
   Màn tải: trời hoàng hôn pixel, mây trôi, vài cặp máy bay rượt nhau bắn đạn,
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

/* Các cặp rượt nhau: chiếc trước lượn hình số 8, chiếc sau bám đuôi và bắn */
const DUELS = [
  { cx: 300, cy: 340, rx: 230, ry: 110, sp: 0.42, ph: 0, lead: 5, chase: 1, lag: 0.55 },
  { cx: 980, cy: 320, rx: 220, ry: 100, sp: -0.36, ph: 2, lead: 10, chase: 3, lag: 0.6 },
];
const pathAt = (d, k) => ({ x: d.cx + Math.sin(k) * d.rx, y: d.cy + Math.sin(k * 2) * d.ry * 0.5 });
function poseAt(d, t) {
  const k = d.ph + t * d.sp, p = pathAt(d, k), q = pathAt(d, k + 0.01 * Math.sign(d.sp));
  return { ...p, a: Math.atan2(q.y - p.y, q.x - p.x) };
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

function drawDuels(g, t, calm) {
  for (const d of DUELS) {
    const lead = poseAt(d, t), chase = poseAt(d, t - d.lag);
    // vệt khói trắng sau đuôi
    g.fillStyle = "#fff6ec";
    for (const lag0 of [0, d.lag]) {
      for (let s = 1; s < 10; s++) {
        const q = poseAt(d, t - lag0 - s * 0.05);
        g.globalAlpha = (1 - s / 10) * 0.6;
        g.fillRect(snap(q.x - Math.cos(q.a) * 26) - 2, snap(q.y - Math.sin(q.a) * 26) - 2, 4, 4);
      }
    }
    g.globalAlpha = 1;
    if (!calm) {
      // đạn bay từ chiếc sau về phía trước
      for (let i = 0; i < 3; i++) {
        const k = (t * 2.4 + i / 3) % 1;
        const from = poseAt(d, t - d.lag + 0.02 * i);
        const x = from.x + Math.cos(from.a) * (40 + k * 170), y = from.y + Math.sin(from.a) * (40 + k * 170);
        g.fillStyle = "#fff3a0";
        g.fillRect(snap(x) - 4, snap(y) - 4, 8, 8);
        g.fillStyle = "#ffbd20";
        g.fillRect(snap(x - Math.cos(from.a) * 12) - 2, snap(y - Math.sin(from.a) * 12) - 2, 4, 4);
      }
      // thỉnh thoảng trúng: chớp sáng + khói tròn nhỏ
      const P = 1.7, n = Math.floor((t + d.ph) / P), age = t + d.ph - n * P;
      if (age < 0.5) {
        const hit = poseAt(d, n * P - d.ph);
        g.globalAlpha = 1 - age / 0.5;
        for (let j = 0; j < 6; j++) {
          const r = 6 + age * 40, a = j * 1.05 + n, s = Math.max(4, snap(10 - age * 8));
          g.fillStyle = age < 0.1 ? "#ffffff" : j % 2 ? "#ffbd20" : "#e8ecf4";
          g.fillRect(snap(hit.x + Math.cos(a) * r) - s / 2, snap(hit.y + Math.sin(a) * r) - s / 2, s, s);
        }
        g.globalAlpha = 1;
      }
    }
    drawPlane(g, d.lead, lead, 72);
    drawPlane(g, d.chase, chase, 72);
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
    const frame = now => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;
      last = now;
      const t = calm ? 1 : Math.max(0, now - t0) / 1000;
      g.drawImage(sky, 0, 0, W, H);
      g.fillStyle = "rgba(255,226,214,.85)";
      for (const [x0, y, w, sp] of CLOUDS) {
        const x = (((x0 + t * sp * 6) % 380) + 380) % 380 - 50;
        g.fillRect(Math.round(x) * 4, y * 4, w * 4, 8);
        g.fillRect(Math.round(x + 6) * 4, (y - 2) * 4, (w - 14) * 4, 8);
        g.fillRect(Math.round(x + 12) * 4, (y - 4) * 4, (w - 26) * 4, 8);
      }
      if (spritesReady()) drawDuels(g, t, calm);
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
