/* ─────────────────────────────────────────────
   Dựng bản đồ ở luồng nền lúc tải: tính toán nặng (mỗi bản đồ 0,2–0,6 giây) mà làm ở luồng chính
   thì cả màn hình đứng. Kết quả bỏ thẳng vào `cached` nên phần còn lại của game không cần biết.
   Trình duyệt không hỗ trợ hoặc Worker lỗi: bỏ qua, chỗ nào cần thì `cached` tự dựng như cũ.
───────────────────────────────────────────── */
import { cached } from "./skyWarSprites";

/** jobs: "hub" | mã bản đồ. Trả { mã: Promise } xong khi hình đã nằm trong cache */
export function prebuild(jobs) {
  const done = {}, finish = {};
  for (const j of jobs) done[j] = new Promise(r => { finish[j] = r; });
  const giveUp = () => jobs.forEach(j => finish[j]());
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") { giveUp(); return done; }
  const queue = [...jobs], crew = Math.max(1, Math.min(2, (navigator.hardwareConcurrency || 2) - 2)); // 2 luồng gần nhanh bằng 3 mà không giành máy với cảnh màn tải
  for (let i = 0; i < crew; i++) {
    const w = new Worker(new URL("./buildWorker.js", import.meta.url), { type: "module" });
    const next = () => { if (queue.length) w.postMessage(queue.shift()); else w.terminate(); };
    w.onmessage = ({ data }) => {
      for (const [key, value] of data.list) cached(key, () => value);
      finish[data.job]();
      next();
    };
    w.onerror = () => { w.terminate(); giveUp(); };
    next();
  }
  return done;
}
