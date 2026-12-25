/* ─────────────────────────────────────────────
   Sky War: nhạc nền chiptune.
   Nhạc: "5 Chiptunes (Action)" của Juhani Junkala (SubspaceAudio), giấy phép CC0,
   opengameart.org/content/5-chiptunes-action
   Chỉ tải bài đang cần; tắt nhạc thì không tải gì.
───────────────────────────────────────────── */
import titleUrl from "./assets/music/title.mp3?url";
import level1Url from "./assets/music/level1.mp3?url";
import level2Url from "./assets/music/level2.mp3?url";
import level3Url from "./assets/music/level3.mp3?url";
import { audioContext, readVolume, cleanVolume, VOL_DEFAULT } from "./skyWarSound";

/* loop = độ dài đúng một vòng (giây), đo từ bản WAV gốc. File mp3 chạy quá điểm lặp một đoạn
   và đoạn thừa trùng với đầu bài, nên lặp từ LOOP_FROM bất kỳ cũng liền mạch. */
const TRACKS = {
  title: { url: titleUrl, loop: 498071 / 44100 },
  level1: { url: level1Url, loop: 3274608 / 44100 },
  level2: { url: level2Url, loop: 3210313 / 44100 },
  level3: { url: level3Url, loop: 3611603 / 44100 },
};
const LOOP_FROM = 0.1;
const FADE = 0.6; // s
const TENSE_RATE = 1.12; // bo đang thu: nhạc nhanh và cao hơn

/** Các mức có sẵn của nút nhạc ở sảnh / phòng chờ, bấm để chuyển vòng. Menu Esc thì kéo mức bất kỳ 0–100 */
export const MUSIC_LEVELS = [
  { name: "Tắt", vol: 0 },
  { name: "Nhỏ", vol: 25 },
  { name: "Vừa", vol: 50 },
  { name: "To", vol: 90 },
];
const FULL = 0.2; // độ to thật khi kéo hết cỡ
const VOL_KEY = "skywar_music_vol";
let volume = readVolume(VOL_KEY, () => MUSIC_LEVELS[localStorage.getItem("skywar_music") ?? 2]?.vol ?? VOL_DEFAULT); // bản cũ lưu số thứ tự mức

let want = null;    // { track, rate, tense, quiet } hoặc null = không có nhạc
let deck = null;    // bài đang phát: { track, src, gain }
let loading = null; // tên bài đang tải
let retryAt = 0;

const audible = () => !!want && volume > 0 && !document.hidden;

function stopDeck(a) {
  const { src, gain } = deck;
  deck = null;
  gain.gain.cancelScheduledValues(a.currentTime);
  gain.gain.setTargetAtTime(0, a.currentTime, FADE / 4);
  src.stop(a.currentTime + FADE * 1.5);
}

async function load(a, track) {
  loading = track;
  try {
    const res = await fetch(TRACKS[track].url);
    if (!res.ok) throw new Error(res.status);
    const buffer = await a.decodeAudioData(await res.arrayBuffer());
    if (want?.track === track && !deck) { // trong lúc tải có thể đã đổi bài
      const src = a.createBufferSource(), gain = a.createGain();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = LOOP_FROM;
      src.loopEnd = LOOP_FROM + TRACKS[track].loop;
      gain.gain.value = 0;
      src.connect(gain).connect(a.destination);
      src.start();
      deck = { track, src, gain };
    }
  } catch { retryAt = Date.now() + 5000; } // mất mạng: để lần cập nhật sau thử lại
  finally { loading = null; }
  update();
}

/** Đưa nhạc đang phát về đúng trạng thái mong muốn */
function update() {
  if (!deck && !audible()) return;
  const a = audioContext();
  if (!a) return;
  if (deck && (deck.track !== want?.track || volume === 0)) stopDeck(a);
  if (!deck) {
    if (audible() && !loading && Date.now() > retryAt) load(a, want.track);
    return;
  }
  const t = a.currentTime;
  deck.gain.gain.setTargetAtTime(audible() ? (volume / 100) * FULL * (want.quiet ? 0.45 : 1) : 0, t, FADE / 3);
  deck.src.playbackRate.setTargetAtTime((want.rate ?? 1) * (want.tense ? TENSE_RATE : 1), t, 0.5);
}

/** Đổi bài (null = dừng). Gọi lại với cùng bài thì nhạc chạy tiếp. */
export function playMusic(next) { want = next; update(); }
/** Chỉnh bài đang phát: tense = dồn dập hơn, quiet = nhỏ lại */
export function tuneMusic(patch) { if (want) { want = { ...want, ...patch }; update(); } }
export const musicVolume = () => volume;
export function setMusicVolume(v) {
  volume = cleanVolume(v);
  try { localStorage.setItem(VOL_KEY, String(volume)); } catch { /* ignore */ }
  update();
}
/** Mức có sẵn gần nhất (0–3); đang kêu dù rất nhỏ thì không tính là Tắt */
export const musicLevel = () => (volume === 0 ? 0 : volume <= 37 ? 1 : volume <= 70 ? 2 : 3);
export function nextMusicLevel() {
  const next = (musicLevel() + 1) % MUSIC_LEVELS.length;
  setMusicVolume(MUSIC_LEVELS[next].vol);
  return next;
}

// trình duyệt chỉ cho phát tiếng sau khi người chơi bấm gì đó; chuyển sang tab khác thì nhạc lặng đi
const wake = () => { if (want && deck?.src.context.state !== "running") update(); };
for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, wake, { passive: true });
document.addEventListener("visibilitychange", update);
