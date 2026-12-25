/* ─────────────────────────────────────────────
   Sky War: tiếng bắn thu sẵn của vài sơn sử thi (người dùng đưa file). Bộ nào không có ở đây thì dùng tiếng dựng bằng công thức
   (skyWarShotSounds.js); file tải lỗi cũng quay về tiếng đó.
   Mỗi bộ một file mp3 trong assets/shots, các mảnh head / tail / wail xếp nối nhau theo sampleLayout.
   Cắt lại từ file gốc: node tools/bake-shots.mjs <thư mục file gốc>. Thuần, dùng chung cho game và công cụ cắt.
───────────────────────────────────────────── */
import { SHOT_VARIANTS } from "./skyWarShotSounds.js";

export const SAMPLE_RATE = 44100;
export const SAMPLE_BOOST = 3; // file giữ to hơn 3 lần cho mp3 đỡ nhiễu, lúc phát chia lại
const GAP = 0.08;              // khoảng lặng giữa hai mảnh

/* url phải viết nguyên chuỗi để Vite nhận ra file */
export const SHOT_SAMPLES = {
  thunder: { url: new URL("./assets/shots/thunder.mp3", import.meta.url).href, len: { head: 0.56, tail: 1 } },
  dragon: { url: new URL("./assets/shots/dragon.mp3", import.meta.url).href, len: { head: 0.6, tail: 1.1 } },
  ghost: { url: new URL("./assets/shots/ghost.mp3", import.meta.url).href, len: { head: 0.46, tail: 1.35, wail: 0.5 } },
};

/** Chỗ của từng mảnh trong file: [{ part, v, at, len }] (giây) và tổng độ dài */
export function sampleLayout(id) {
  const list = [];
  let at = GAP;
  for (const [part, len] of Object.entries(SHOT_SAMPLES[id].len)) for (let v = 0; v < SHOT_VARIANTS; v++) { list.push({ part, v, at, len }); at += len + GAP; }
  return { list, total: at };
}

/** Vài bộ giải mã mp3 không bỏ được chừng 26 ms im lặng ở đầu: tiếng đầu tiên trong file phải nằm đúng GAP */
export function sampleShift(d, rate) {
  const want = Math.round(GAP * rate), end = Math.min(d.length, want * 3);
  for (let i = 0; i < end; i++) if (Math.abs(d[i]) > 0.05) return i - want > 0.012 * rate ? i - want : 0;
  return 0;
}
