/* ─────────────────────────────────────────────
   Sky War: bộ phát tiếng bắn sử thi (WebAudio). Game và trang nghe thử (tools/shot-sounds.html) dùng chung.
   Âm dựng sẵn ở skyWarShotSounds.js; ngẫu nhiên từng phát làm lúc phát nên không tốn thêm công dựng.
───────────────────────────────────────────── */
import { SHOT_SAMPLES, SAMPLE_BOOST, sampleLayout, sampleShift } from "./skyWarShotSamples.js";
import { SHOT_IDS, SHOT_RATE, SHOT_VARIANTS, CUT_FADE, BURST_HOLD, renderPart, shotSpec, newGun, planShot, tailDelay } from "./skyWarShotSounds.js";

const TAILS = 3; // đuôi ít phát hơn nên 3 biến thể là đủ
const bufs = new Map();
const partsOf = id => ["head", "tail", ...(shotSpec(id).wail ? ["wail"] : [])];
/* Bộ có file thu sẵn: tải + cắt một lần khi cần. state: id → { done, ready } ; done mà không có mảnh nào = tải lỗi, dùng tiếng dựng */
const samples = new Map();
export function loadSamples(a, id) {
  if (!SHOT_SAMPLES[id]) return Promise.resolve();
  let s = samples.get(id);
  if (!s) {
    samples.set(id, s = { done: false, parts: null });
    s.ready = fetch(SHOT_SAMPLES[id].url).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("tải tiếng bắn lỗi")))).then(b => a.decodeAudioData(b)).then(b => {
      const d = b.getChannelData(0), shift = sampleShift(d, b.sampleRate), parts = {};
      for (const { part, v, at, len } of sampleLayout(id).list) {
        const o = Math.max(0, Math.round(at * b.sampleRate) + shift), cut = d.subarray(o, o + Math.round(len * b.sampleRate)), one = a.createBuffer(1, cut.length, b.sampleRate);
        one.copyToChannel(cut.map(x => x / SAMPLE_BOOST), 0);
        parts[`${part}|${v}`] = one;
      }
      s.parts = parts;
    }).catch(() => {}).then(() => { s.done = true; });
  }
  return s.ready;
}
export const samplesReady = id => !SHOT_SAMPLES[id] || !!samples.get(id)?.done;
/** Độ dài đuôi / tiếng rên của bộ đang dùng */
const lenOf = (id, part) => (samples.get(id)?.parts ? SHOT_SAMPLES[id].len[part] : shotSpec(id)[`${part}Dur`]);
const countOf = part => (part === "tail" ? TAILS : SHOT_VARIANTS);
function buf(a, id, part, v) {
  const rec = samples.get(id)?.parts?.[`${part}|${v}`];
  if (rec) return rec;
  const k = `${id}|${part}|${v % countOf(part)}`;
  let b = bufs.get(k);
  if (!b) {
    const d = renderPart(id, part, SHOT_RATE, v % countOf(part));
    b = a.createBuffer(1, d.length, SHOT_RATE);
    b.copyToChannel(d, 0);
    bufs.set(k, b);
  }
  return b;
}
/** Tải sẵn / dựng sẵn từng mảnh lúc rảnh, giãn ra để không khựng khung hình */
export async function warmGun(a, id) {
  if (!SHOT_IDS.includes(id)) return;
  await loadSamples(a, id);
  if (samples.get(id)?.parts) return;
  let k = 0;
  for (let v = 0; v < SHOT_VARIANTS; v++) for (const part of partsOf(id)) if (v < countOf(part)) setTimeout(() => buf(a, id, part, v), 40 * k++);
}

/** Phát một mảnh: giữ mức gain tới hold rồi khép về 0 ở len */
function voice(a, dest, buffer, { at, gain, rate, cut, hold, len }) {
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  f.type = "lowpass";
  f.frequency.value = Math.min(cut, a.sampleRate * 0.45);
  g.gain.setValueAtTime(gain, at);
  g.gain.setValueAtTime(gain, at + hold);
  g.gain.linearRampToValueAtTime(0, at + len);
  src.connect(f).connect(g).connect(dest);
  src.start(at);
  src.stop(at + len + 0.01);
  return { src, g, at, gain, hold, len };
}
/** Tắt một tiếng đang phát trong CUT_FADE giây (chưa tới giờ phát thì bỏ luôn) */
function cutVoice(v, t) {
  if (!v || t >= v.at + v.len) return;
  if (v.at >= t) { v.src.stop(); v.g.disconnect(); return; }
  const now = v.gain * Math.min(1, Math.max(0, 1 - (t - v.at - v.hold) / (v.len - v.hold)));
  v.g.gain.cancelScheduledValues(t);
  v.g.gain.linearRampToValueAtTime(now, t); // nối tiếp đúng đường đang khép dở
  v.g.gain.linearRampToValueAtTime(0, t + CUT_FADE);
  v.src.stop(t + CUT_FADE + 0.01);
}

/** Một khẩu súng. shoot(id, { gap: nhịp bắn (giây), held: còn giữ cò }), release() khi nhả cò. at: hẹn giờ (dùng khi dựng thử ngoài thời gian thực) */
export function createGun(a, dest) {
  const gun = newGun();
  let head = null, tail = null, last = null;
  const setTail = (t0, held) => {
    const { id, plan, gap } = last, len = lenOf(id, "tail") * Math.min(1, plan.tailLen * 0.87); // độ dài gốc là bản dài nhất
    const at = Math.max(t0, last.at + tailDelay(id, plan, gap, held));
    tail = voice(a, dest, buf(a, id, "tail", plan.variant), { at, gain: gun.base, rate: Math.min(1.04, Math.max(0.96, plan.rate)), cut: plan.cut, hold: len * 0.5, len });
  };
  return {
    shoot(id, { gap = 0.5, held = false, at = a.currentTime } = {}) {
      const plan = planShot(gun, id, at);
      cutVoice(head, at);
      cutVoice(tail, at);
      last = { id, plan, gap, at, held };
      head = voice(a, dest, buf(a, id, "head", plan.variant), { at, gain: plan.gain, rate: plan.rate, cut: plan.cut, hold: plan.burst ? BURST_HOLD : plan.len * 0.55, len: plan.len });
      if (plan.wail) { // tiếng rên không bị phát sau cắt, nếu không bắn nhanh sẽ chỉ nghe được một mẩu
        const s = shotSpec(id), len = lenOf(id, "wail");
        voice(a, dest, buf(a, id, "wail", plan.variant), { at: at + s.wailAt, gain: plan.gain * (plan.burst ? 0.8 : 1), rate: Math.min(1.04, plan.rate), cut: plan.cut, hold: len * 0.6, len: len * 0.96 });
      }
      setTail(at, held);
      return plan;
    },
    release(t = a.currentTime) {
      if (!last?.held) return;
      last.held = false;
      if (tail && tail.at > t + 0.01) { cutVoice(tail, t); setTail(t, false); } // chưa tới giờ: ngừng thật rồi nên phát sớm hơn
    },
  };
}

/** Chặn vỡ tiếng: dưới 0,5 giữ nguyên, trên đó nén êm dần, không bao giờ quá 0,85 dù bao nhiêu tiếng chồng nhau */
export function softLimit(a) {
  const IN = 8, pre = a.createGain(), shaper = a.createWaveShaper(), N = 8193, curve = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = ((i / (N - 1)) * 2 - 1) * IN, m = Math.abs(x);
    curve[i] = Math.sign(x) * (m <= 0.5 ? m : 0.5 + 0.35 * Math.tanh((m - 0.5) / 0.35));
  }
  pre.gain.value = 1 / IN;
  shaper.curve = curve;
  pre.connect(shaper);
  return { input: pre, output: shaper };
}
