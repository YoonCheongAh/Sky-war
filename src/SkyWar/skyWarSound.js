/* Âm thanh tổng hợp bằng WebAudio — không cần file asset */
import { SHOT_IDS } from "./skyWarShotSounds.js";
import { createGun, softLimit, warmGun, loadSamples, samplesReady } from "./skyWarShotPlayer.js";

/* Hai kênh chỉnh riêng (menu Esc): hiệu ứng ở đây, nhạc ở skyWarMusic.js. Mức 0–100, 50 = mức gốc của game */
export const VOL_DEFAULT = 50;
/** Đọc mức đã lưu; chưa có thì dùng old() (bản cũ chỉ có nút tắt hết tiếng "skywar_muted") */
export function readVolume(key, old = () => VOL_DEFAULT) {
  try {
    if (localStorage.getItem(key) === null) return localStorage.getItem("skywar_muted") === "1" ? 0 : old();
    return cleanVolume(localStorage.getItem(key));
  } catch { return VOL_DEFAULT; }
}
export const cleanVolume = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : VOL_DEFAULT; };

const SFX_KEY = "skywar_sfx_vol";
let volume = readVolume(SFX_KEY);
let muted = volume === 0;
let ctx = null;
let bus = null; // mọi hiệu ứng đi qua đây để thanh kéo có tác dụng ngay

/** Đầu ra chung của hiệu ứng */
function out(a) {
  if (!bus) { bus = a.createGain(); bus.gain.value = volume / VOL_DEFAULT; const lim = softLimit(a); bus.connect(lim.input); lim.output.connect(a.destination); }
  return bus;
}

/** Bộ phát âm dùng chung cho hiệu ứng và nhạc nền; null nếu trình duyệt không hỗ trợ */
export function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone({ type = "square", from, to = from, dur = 0.1, vol = 0.1, delay = 0 }) {
  if (muted) return;
  const a = audioContext();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out(a));
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Trình duyệt đã cho phát tiếng chưa. Màn tải phải hỏi trước: phát lúc còn bị chặn thì mọi tiếng dồn lại, nổ cùng lúc khi được mở */
export const soundOn = () => !muted && ctx?.state === "running";

/** swell = to dần rồi nhỏ dần (tiếng gió, khói), không thì to ngay từ đầu rồi tắt */
function noise({ dur = 0.3, vol = 0.25, cutoff = 1200, delay = 0, swell = false, type = "lowpass" }) {
  if (muted) return;
  const a = audioContext();
  if (!a) return;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (swell ? Math.sin((i / len) * Math.PI) ** 2 : (1 - i / len) ** 2);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = cutoff;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(out(a));
  src.start(a.currentTime + delay);
}

/* Tiếng bắn riêng của sơn sử thi: một khẩu súng của chính mình (luật bắn dồn, đuôi khi ngừng bắn ở skyWarShotPlayer.js) */
let gun = null;
export function warmShots(id) { if (ctx) warmGun(ctx, id); }
function playShot(id, opt) {
  if (muted) return;
  const a = audioContext();
  if (!a) return;
  gun ??= createGun(a, out(a));
  if (samplesReady(id)) gun.shoot(id, opt);
  else { const t = performance.now(); loadSamples(a, id).then(() => { if (!muted && (!opt || performance.now() - t < 120)) gun.shoot(id); }); } // bấm nghe thử lần đầu: chờ tải xong mới phát
}

export const sfx = {
  /** skin: bộ sơn đang mặc, sử thi có tiếng riêng. opt { gap: nhịp bắn (giây), held: còn giữ cò } để biết lúc nào là ngừng bắn */
  shoot: (skin, opt) => (SHOT_IDS.includes(skin) ? playShot(skin, opt) : tone({ from: 900, to: 300, dur: 0.06, vol: 0.035 })),
  /** Nhả cò: đuôi dài của phát cuối được vang lên */
  shotRelease: () => gun?.release(),
  hit: () => { noise({ dur: 0.12, vol: 0.22, cutoff: 2600 }); tone({ type: "sawtooth", from: 220, to: 90, dur: 0.12, vol: 0.06 }); },
  bump: () => noise({ dur: 0.18, vol: 0.25, cutoff: 600 }),
  explode: () => { noise({ dur: 0.9, vol: 0.4, cutoff: 900 }); tone({ type: "sine", from: 160, to: 40, dur: 0.8, vol: 0.18 }); },
  pickup: () => [660, 880, 1320].forEach((f, i) => tone({ type: "triangle", from: f, dur: 0.08, vol: 0.09, delay: i * 0.06 })),
  empty: () => tone({ type: "square", from: 180, to: 140, dur: 0.04, vol: 0.05 }),
  ammo: () => [440, 440].forEach((f, i) => tone({ type: "square", from: f, to: f * 1.5, dur: 0.05, vol: 0.06, delay: i * 0.08 })),
  shieldBreak: () => { noise({ dur: 0.25, vol: 0.18, cutoff: 4000 }); [1400, 900, 600].forEach((f, i) => tone({ type: "triangle", from: f, to: f * 0.6, dur: 0.12, vol: 0.07, delay: i * 0.05 })); },
  beep: (hi) => tone({ type: "square", from: hi ? 1046 : 523, dur: hi ? 0.25 : 0.12, vol: 0.06 }),
  zone: () => [392, 311, 392, 311].forEach((f, i) => tone({ type: "square", from: f, dur: 0.16, vol: 0.07, delay: i * 0.2 })),
  missile: () => { noise({ dur: 0.5, vol: 0.16, cutoff: 1800 }); tone({ type: "sawtooth", from: 180, to: 520, dur: 0.35, vol: 0.06 }); },
  locked: () => [988, 988, 988].forEach((f, i) => tone({ type: "square", from: f, dur: 0.07, vol: 0.06, delay: i * 0.12 })),
  stealth: () => [880, 660, 440].forEach((f, i) => tone({ type: "sine", from: f, to: f * 0.7, dur: 0.14, vol: 0.09, delay: i * 0.07 })),
  emote: k => [[660, 880, 990], [520, 440, 330], [740, 620, 740]][k - 1].forEach((f, i) => tone({ type: "triangle", from: f, dur: 0.08, vol: 0.06, delay: i * 0.07 })),
  count: () => [880, 1320].forEach((f, i) => tone({ type: "square", from: f, dur: 0.06, vol: 0.045, delay: i * 0.05 })),
  restart: () => {
    tone({ type: "square", from: 880, to: 110, dur: 0.45, vol: 0.05 });
    [262, 392, 523, 784].forEach((f, i) => tone({ type: "square", from: f, dur: 0.09, vol: 0.05, delay: 0.6 + i * 0.09 }));
  },
  /* Vòng nâng cấp: tiếng khía mỗi lần kim lướt qua, tiếng xịt */
  wheelTick: () => tone({ type: "square", from: 1500, to: 900, dur: 0.025, vol: 0.035 }),
  wheelLose: () => [330, 262, 196].forEach((f, i) => tone({ type: "triangle", from: f, to: f * 0.85, dur: 0.18, vol: 0.09, delay: i * 0.14 })),
  star: () => [784, 1175, 1568].forEach((f, i) => tone({ type: "triangle", from: f, dur: 0.14, vol: 0.1, delay: i * 0.07 })),
  /* màn tải: súng ba máy bay, rồng phun lửa, rồng trúng đạn, rồng nổ, mây dạt ra */
  loadShoot: () => tone({ from: 760, to: 280, dur: 0.05, vol: 0.016 }),
  loadFlame: () => { noise({ dur: 0.45, vol: 0.2, cutoff: 700 }); tone({ type: "sawtooth", from: 150, to: 55, dur: 0.35, vol: 0.035 }); },
  loadHit: () => noise({ dur: 0.1, vol: 0.09, cutoff: 1800 }),
  loadBoom: () => {
    noise({ dur: 1.4, vol: 0.42, cutoff: 850 });
    noise({ dur: 1.1, vol: 0.26, cutoff: 500, delay: 0.4 });
    noise({ dur: 2, vol: 0.2, cutoff: 420, delay: 0.5, swell: true });
    tone({ type: "sine", from: 150, to: 34, dur: 1.3, vol: 0.18 });
    tone({ type: "sawtooth", from: 320, to: 60, dur: 0.9, vol: 0.05 });
  },
  loadClear: () => noise({ dur: 2.4, vol: 0.13, cutoff: 1100, swell: true }),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: "triangle", from: f, dur: 0.16, vol: 0.1, delay: i * 0.1 })),
};

/** Hiệu ứng đang tắt hẳn */
export function isMuted() { return muted; }
export const sfxVolume = () => volume;
export function setSfxVolume(v) {
  volume = cleanVolume(v);
  muted = volume === 0;
  if (bus) bus.gain.value = volume / VOL_DEFAULT;
  try { localStorage.setItem(SFX_KEY, String(volume)); } catch { /* ignore */ }
}
