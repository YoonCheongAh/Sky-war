/* ─────────────────────────────────────────────
   Vòng lặp vẽ trận hạ Hoả Long ở màn tải. Chạy được cả trong Worker (loadWorker.js) lẫn luồng chính
   (trình duyệt cũ): luồng chính đang bận dựng bản đồ, để chung thì hình khựng theo từng bản đồ.
───────────────────────────────────────────── */
import { newFight, stepFight } from "./loadFight";
import { drawLoadFight, loadArt } from "./loadArt";

const STEP = 1 / 60;

/** calm = giảm chuyển động (một hình tĩnh). onReady: đã vẽ được vài khung đều tay (lúc còn ẩn), hiện ra là mượt luôn. onSound(tên): đúng lúc bắn / phun lửa / rồng trúng đạn. Trả { set, stop } */
export function runScene(canvas, { calm, onReady, onSound }) {
  const g = canvas.getContext("2d"), S = newFight();
  g.imageSmoothingEnabled = false;
  for (let i = 0; i < 90; i++) stepFight(S, STEP); // vào màn là đang đánh dở
  let raf = 0, last = 0, dead = 0, debt = 0, frames = 0, even = 0, told = false, state = { quiet: false, won: false }, stopped = false;
  const tick = now => {
    if (stopped) return;
    raf = requestAnimationFrame(tick);
    const gap = now - last, dt = last ? Math.max(0, Math.min(0.05, (now - last) / 1000)) : 0;
    last = now;
    if (told && calm) return;
    if (state.won) dead += dt;
    for (debt += calm ? 0 : dt; debt >= STEP; debt -= STEP) {
      const gun = S.planes[0].cd, volley = S.volley, hit = S.lastFlash;
      stepFight(S, STEP, state.won || state.quiet);
      if (!told) continue; // cảnh còn ẩn
      if (S.planes[0].cd > gun) onSound("loadShoot"); // một chiếc thôi: cả ba cùng kêu thì rền như súng máy
      if (S.volley > volley) onSound("loadFlame");
      if (S.lastFlash > hit) onSound("loadHit");
    }
    drawLoadFight(g, S, calm ? 0 : dead);
    even = gap < 25 ? even + 1 : 0;
    if (!told && ++frames > 1 && (calm || even >= 6 || frames > 45)) { told = true; onReady(); }
  };
  loadArt().then(() => { if (!stopped) raf = requestAnimationFrame(tick); }).catch(() => {});
  return { set: s => { state = s; }, stop: () => { stopped = true; cancelAnimationFrame(raf); } };
}
