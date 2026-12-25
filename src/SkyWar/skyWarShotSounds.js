/* ─────────────────────────────────────────────
   Sky War: tiếng bắn riêng của 7 sơn sử thi, dựng từng mẫu âm bằng công thức (thuần, test được, không cần file).

   Mỗi bộ gồm các mảnh rời, phát lúc nào do planShot quyết (người dùng đặt luật 25/12/2026):
     head  phần bắn, từ lúc bấm tới khoảng 0,35 giây (0 = lúc bấm)
     wail  (chỉ Bóng ma) tiếng rên ngắn, phát kèm head ở phát đầu rồi thưa ra khi bắn dồn
     tail  đuôi dài: chỉ phát một lần sau khi ngừng bắn
   renderPart(id, part, rate, v) → Float32Array. v = biến thể chất âm (0..SHOT_VARIANTS-1).
   Bộ phát (WebAudio) ở skyWarShotPlayer.js. Nghe thử: /tools/shot-sounds.html khi chạy npm run dev.
───────────────────────────────────────────── */
export const SHOT_VARIANTS = 5;
export const SHOT_RATE = 32000; // đủ cho tiếng cao nhất ở đây, dựng nhanh hơn 44100
const TAU = Math.PI * 2;

function rng(seed) { // mulberry32: mỗi biến thể luôn ra đúng một tiếng
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Bộ lọc đổi tần số được theo từng mẫu; trả hàm (x, tần số) → [thấp, dải, cao] */
function svf(rate, q) {
  let lo = 0, bd = 0;
  const k = 1 / q, r = [0, 0, 0];
  return (x, f) => {
    const g = Math.tan(Math.PI * Math.min(f, rate * 0.45) / rate), h = 1 / (1 + g * (g + k));
    const hp = (x - (g + k) * bd - lo) * h, b = g * hp + bd, l = g * b + lo;
    bd = g * hp + b; lo = g * b + l;
    r[0] = l; r[1] = b; r[2] = hp;
    return r;
  };
}
const ease = (t, t0, t1, a, b) => { const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))); return a * (b / a) ** k; }; // trượt tần số theo cấp nhân
const hit = (t, up, down) => (t < 0 ? 0 : t < up ? t / up : Math.exp(-(t - up) / down)); // to nhanh, tắt dần
/** Ngẫu nhiên trôi chậm quanh 0 (lửa phập phồng, sấm rền), nhanh cỡ hz lần mỗi giây */
function drift(rnd, rate, hz) {
  let a = rnd() * 2 - 1, b = rnd() * 2 - 1, k = 0;
  return () => { k += hz / rate; if (k >= 1) { k -= 1; a = b; b = rnd() * 2 - 1; } const s = k * k * (3 - 2 * k); return a + (b - a) * s; };
}
/** Chuông / gõ kim loại: các hoạ âm lệch nhau, cái cao tắt trước. parts = [tỉ lệ, to, tắt sau (giây)] */
const ring = (t, f, parts) => (t < 0 ? 0 : parts.reduce((s, [m, a, d]) => s + a * Math.sin(TAU * f * m * t) * Math.exp(-t / d), 0) * Math.min(1, t / 0.0015));
/** Tiếng vọng: chép lại chính nó, nhỏ dần */
function echo(out, rate, taps) {
  const dry = out.slice();
  for (const [sec, amt] of taps) { const d = Math.round(sec * rate); for (let i = d; i < out.length; i++) out[i] += dry[i - d] * amt; }
}

/** Lệch ngẫu nhiên quanh 1: vary(rnd, 0.1) = 0,9–1,1 */
const vary = (rnd, a) => 1 + (rnd() * 2 - 1) * a;
const CENTS25 = 2 ** (25 / 1200);

/* dur (giây): phát đầu vang bao lâu, đủ cho cả bản thu sẵn (skyWarShotSamples.js) lẫn bản dựng. cut = tần số bộ lọc lúc phát, at = đuôi bắt đầu sớm nhất sau lúc bấm */
const SHOTS = {
  /* Hoàng kim, pháo thần bằng đồng: "cạch" kim loại → "bùm" trống đồng rơi 180 → 70 Hz → mặt đồng ngân lệch nhau */
  gold: { cut: 7500, at: 0.3, dur: 0.36,
    head(out, rate, rnd) {
      const clack = svf(rate, 0.8), hard = vary(rnd, 0.25), skin = vary(rnd, 0.06), drop = 0.045 * vary(rnd, 0.25), wet = vary(rnd, 0.3);
      const bite = [2350, 3720, 5480].map(f => f * vary(rnd, 0.08));
      const plate = [[420, 0.5, 0.13], [690, 0.42, 0.1], [1130, 0.34, 0.075], [1710, 0.26, 0.052], [2540, 0.14, 0.035]].map(([f, a, d]) => [f * vary(rnd, 0.025), a * vary(rnd, 0.35), d]);
      let ph = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        const tick = (clack(n, 2600)[2] * 0.8 + bite.reduce((s, f) => s + Math.sin(TAU * f * t), 0) * 0.35) * hit(t, 0.0006, 0.0055) * hard;
        ph += (70 + 110 * Math.exp(-t / drop)) * skin / rate;
        const boom = Math.tanh(Math.sin(TAU * ph) * 1.7) * hit(t, 0.003, 0.055);
        const u = t - 0.02;
        out[i] = Math.tanh(tick * 1.5) * 0.85 + boom * 1.1 + (u > 0 ? plate.reduce((s, [f, a, d]) => s + a * Math.sin(TAU * f * u) * Math.exp(-u / d), 0) * Math.min(1, u / 0.004) * 0.5 * wet : 0);
      }
    },
    tailDur: 0.6, tail(out, rate, rnd) { // lấp lánh như đồng xu, rất nhỏ
      const coins = Array.from({ length: 9 }, (_, k) => ({ at: 0.02 + k * 0.045 * vary(rnd, 0.4), f: 4200 + rnd() * 3400, a: 0.8 ** k * vary(rnd, 0.4) }));
      for (let i = 0; i < out.length; i++) { const t = i / rate; for (const c of coins) if (t > c.at && t < c.at + 0.2) out[i] += ring(t - c.at, c.f, [[1, 0.6, 0.03], [1.47, 0.35, 0.02]]) * c.a; }
    } },
  /* Rồng lửa: hơi lửa "khè" phụt mở ra rồi khép lại, phập phồng, gầm cổ họng ở dưới, tàn lửa nổ tí tách */
  dragon: { cut: 7500, at: 0.3, dur: 0.46,
    head(out, rate, rnd) {
      const air = svf(rate, 0.8), body = svf(rate, 0.7), pop = svf(rate, 3), rasp = svf(rate, 1.3 * vary(rnd, 0.3)), puff = drift(rnd, rate, 38 * vary(rnd, 0.35)), roll = drift(rnd, rate, 17), rough = drift(rnd, rate, 90);
      const top = 2600 * vary(rnd, 0.28), peak = 0.05 * vary(rnd, 0.4), throat = vary(rnd, 0.2), sparks = 40 * vary(rnd, 0.6), khe = 0.9 * vary(rnd, 0.35);
      let ph = 0, spark = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1, env = hit(t, 0.012, 0.13);
        const open = t < peak ? ease(t, 0, peak, 600, top) : ease(t, peak, 0.4, top, 420);
        ph += (ease(t, 0, 0.3, 118, 58) * throat * (1 + rough() * 0.12)) / rate;
        const growl = Math.tanh((ph % 1 * 2 - 1) * 1.6 + n * 0.5);
        if (t > 0.05 && rnd() < sparks / rate) spark = 1; else spark *= Math.exp(-1 / (0.0016 * rate));
        out[i] = Math.tanh((air(n, open)[0] * 1.5 + body(growl, 420)[0] * 0.6 + rasp(n, open * 1.1 + 500)[1] * khe) * env * Math.max(0.1, 0.78 + puff() * 0.45 + roll() * 0.25) * 1.7) + pop(spark * n, 3400)[1] * 0.7;
      }
    },
    tailDur: 0.7, tail(out, rate, rnd) { // lửa tàn: phì phò nhỏ dần, tàn đỏ nổ lách tách
      const air = svf(rate, 0.8), pop = svf(rate, 3), puff = drift(rnd, rate, 22);
      let spark = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        if (rnd() < 34 * (1 - t / 0.7) / rate) spark = 0.5 + rnd() * 0.5; else spark *= Math.exp(-1 / (0.0014 * rate));
        out[i] = air(n, ease(t, 0, 0.6, 900, 260))[0] * hit(t, 0.06, 0.2) * Math.max(0.1, 0.7 + puff() * 0.6) * 1.6 + pop(spark * n, 3200)[1] * 0.8;
      }
    } },
  /* Bóng ma: "tách" giữ lực → "bụp" rỗng trầm; tiếng rên để riêng ở wail / tail */
  ghost: { cut: 6500, at: 0.26, dur: 0.36,
    head(out, rate, rnd) {
      const snap = svf(rate, 0.9), tube = svf(rate, 5 * vary(rnd, 0.3)), hole = 390 * vary(rnd, 0.16), low = vary(rnd, 0.08), edge = vary(rnd, 0.25);
      let ph = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        ph += (82 + 75 * Math.exp(-t / 0.022)) * low / rate;
        const thump = Math.sin(TAU * ph) * hit(t, 0.003, 0.038), air = tube(n * hit(t, 0.002, 0.03), hole)[1]; // ống rỗng cộng hưởng
        out[i] = Math.tanh(snap(n, 1800)[2] * hit(t, 0.0005, 0.005) * 2.2) * 0.8 * edge + thump * 1.05 + air * 1.3;
      }
    },
    wailAt: 0.04, wailDur: 0.27, wail(out, rate, rnd) { // "huu" ngắn: 300 → 520 → 220 Hz, hai giọng lệch 25 cent, rung 6 Hz
      const breath = svf(rate, 6), cold = svf(rate, 3), top = 0.075 * vary(rnd, 0.2), k = vary(rnd, 0.05), air = vary(rnd, 0.4);
      let a = 0, b = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        const f = k * (t < top ? ease(t, 0, top, 300, 520) : ease(t, top, 0.26, 520, 220)) * (1 + 0.018 * Math.sin(TAU * 6 * t));
        a += f / rate; b += f * CENTS25 / rate;
        const env = Math.min(1, t / 0.025) * Math.max(0, 1 - t / 0.27) ** 1.1;
        out[i] = ((Math.sin(TAU * a) + Math.sin(TAU * b)) * 0.42 + 0.12 * Math.sin(TAU * 2 * a) + (breath(n, f * 2)[1] * 0.4 + cold(n, 2100)[1] * 0.2) * air) * env;
      }
    },
    tailDur: 1.35, tail(out, rate, rnd) { // rên dài, vọng xa
      const breath = svf(rate, 7), cold = svf(rate, 4), sway = drift(rnd, rate, 4), k = vary(rnd, 0.07);
      let a = 0, b = 0, c = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        const f = k * (t < 0.2 ? ease(t, 0, 0.2, 330, 540) : ease(t, 0.2, 0.85, 540, 225)) * (1 + 0.02 * Math.sin(TAU * 6 * t) + sway() * 0.015);
        a += f / rate; b += f * CENTS25 / rate; c += f * 0.5 / rate;
        const env = Math.min(1, t / 0.07) * Math.exp(-Math.max(0, t - 0.2) / 0.2);
        out[i] = ((Math.sin(TAU * a) + Math.sin(TAU * b)) * 0.4 + 0.25 * Math.sin(TAU * c) + breath(n, f * 2)[1] * 0.4 + cold(n, 1900 - 800 * Math.min(1, t / 0.6))[1] * 0.2) * env;
      }
      echo(out, rate, [[0.13, 0.45], [0.23, 0.32], [0.36, 0.22], [0.52, 0.14]]);
    } },
  /* Pha lê vỡ: "keng" trong vắt rồi mảnh vụn rơi lanh canh */
  crystal: { cut: 11000, at: 0.26, dur: 0.38,
    head(out, rate, rnd) {
      const f = 1865 * vary(rnd, 0.1), glass = [[1, 0.6, 0.09], [1.006, 0.35, 0.08], [2.32 * vary(rnd, 0.05), 0.38 * vary(rnd, 0.5), 0.05], [3.91 * vary(rnd, 0.05), 0.2 * vary(rnd, 0.6), 0.025]], tick = svf(rate, 1);
      const bits = Array.from({ length: 4 + Math.floor(rnd() * 4) }, (_, k) => ({ at: 0.03 + k * 0.035 + rnd() * 0.03, f: 2600 + rnd() * 3200, a: 0.42 * 0.8 ** k }));
      for (let i = 0; i < out.length; i++) {
        const t = i / rate;
        let s = ring(t, f, glass) * 0.6 + tick(rnd() * 2 - 1, 6000)[2] * hit(t, 0.0008, 0.005) * 0.3;
        for (const b of bits) if (t > b.at && t < b.at + 0.25) s += ring(t - b.at, b.f, [[1, 0.7, 0.035], [2.41, 0.3, 0.015]]) * b.a;
        out[i] = s;
      }
    },
    tailDur: 0.7, tail(out, rate, rnd) { // vài mảnh cuối nảy thưa dần
      const bits = Array.from({ length: 7 }, (_, k) => ({ at: 0.01 + 0.07 * k * vary(rnd, 0.35), f: 2300 + rnd() * 3000, a: 0.78 ** k }));
      for (let i = 0; i < out.length; i++) { const t = i / rate; for (const b of bits) if (t > b.at && t < b.at + 0.3) out[i] += ring(t - b.at, b.f, [[1, 0.6, 0.06], [2.41, 0.2, 0.02]]) * b.a; }
    } },
  /* Võ sĩ: lưỡi thép miết "xoẹt" vút lên rồi ngân "sing" lạnh */
  samurai: { cut: 10500, at: 0.24, dur: 0.36,
    head(out, rate, rnd) {
      const slide = svf(rate, 2.2 * vary(rnd, 0.3)), edge = svf(rate, 9), f = 2730 * vary(rnd, 0.09), grit = drift(rnd, rate, 260 * vary(rnd, 0.4)), len = 0.07 * vary(rnd, 0.25), top = 7000 * vary(rnd, 0.18);
      const steel = [[1, 0.42, 0.11], [1.008, 0.32, 0.1], [1.53 * vary(rnd, 0.04), 0.3 * vary(rnd, 0.5), 0.09], [2.14 * vary(rnd, 0.04), 0.24 * vary(rnd, 0.5), 0.06], [2.71, 0.16, 0.04]];
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1, sw = ease(t, 0, len, 1500, top), rub = t < len ? 0.45 + 0.55 * t / len : Math.exp(-(t - len) / 0.016);
        out[i] = (slide(n, sw)[1] * 1.1 + edge(n, sw * 0.62)[1] * 0.35) * rub * (0.8 + grit() * 0.3) * 0.8 + ring(t - len * 0.8, f, steel) * 0.3;
      }
    },
    tailDur: 0.8, tail(out, rate, rnd) { // thép ngân dài, hai nốt sát nhau nên rung nhẹ
      const f = 2730 * vary(rnd, 0.06), steel = [[1, 0.5, 0.2], [1.004, 0.45, 0.2], [1.53, 0.22, 0.12], [2.14, 0.12, 0.07]];
      for (let i = 0; i < out.length; i++) { const t = i / rate; out[i] = ring(t, f, steel) * Math.min(1, t / 0.05); }
    } },
  /* Vực sâu: một luồng nước đẩy ra, chùm bọt "bục bục" nổi lên, bọt sau nhỏ và cao hơn */
  manta: { cut: 4200, at: 0.26, dur: 0.38,
    head(out, rate, rnd) { bubbles(out, rate, rnd, 5 + Math.floor(rnd() * 3), 0.036, 260 * vary(rnd, 0.12), 0.5 * vary(rnd, 0.5), 1); },
    tailDur: 0.75, tail(out, rate, rnd) { bubbles(out, rate, rnd, 6, 0.085, 420, 0, 0.6); } },
  /* Lôi điểu, sét đánh thẳng: "CHÁT" trên 2 kHz → 3–4 nhát nhỏ cách nhau 12–35 ms → tia điện rè 2500 → 300 Hz. Sấm ở tail */
  thunder: { cut: 12000, at: 0.28, dur: 0.42,
    head(out, rate, rnd) {
      const chat = svf(rate, 0.7), chat2 = svf(rate, 0.7), jit = drift(rnd, rate, 520), buzz = drift(rnd, rate, 140 * vary(rnd, 0.3)), arcF = svf(rate, 0.8), arcAmt = 0.42 * vary(rnd, 0.3), cut = 2000 * vary(rnd, 0.12) + 240;
      const small = [];
      for (let at = 0.015 + rnd() * 0.008, k = 0; k < 4 && at <= 0.11; k++, at += 0.012 + rnd() * 0.023) small.push({ at, a: 0.85 * 0.8 ** k * vary(rnd, 0.25), d: 0.0035 + rnd() * 0.003, f: svf(rate, 1.2), c: 1800 + rnd() * 3200 });
      let ph = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, n = rnd() * 2 - 1;
        const hp = chat2(chat(n, cut)[2], cut)[2]; // lọc hai lần: sạch tiếng trầm dưới 2 kHz
        let s = t < 0.016 ? Math.tanh(hp * hit(t, 0.0003, 0.0075) * 5) * Math.min(1, (0.016 - t) / 0.004) : 0;
        for (const z of small) if (t >= z.at && t < z.at + 0.05) s += Math.tanh(z.f(n, z.c)[1] * 3) * hit(t - z.at, 0.0004, z.d) * z.a;
        if (t < 0.12) { ph += ease(t, 0, 0.12, 2500, 300) * (1 + jit() * 0.35) / rate; s += arcF(Math.tanh((ph % 1 * 2 - 1) * 2.5), 7000)[0] * arcAmt * (0.7 + buzz() * 0.5) * (1 - t / 0.12); }
        out[i] = s;
      }
    },
    tailDur: 0.72, tail(out, rate, rnd) { // sấm rền 60–120 Hz, khoảng 600 ms
      const a = svf(rate, 1.6), b = svf(rate, 0.8), roll = drift(rnd, rate, 11), roll2 = drift(rnd, rate, 24), c = 85 * vary(rnd, 0.15);
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, x = b(a((rnd() * 2 - 1), c)[1], 125)[0];
        out[i] = Math.tanh(x * 9 * Math.max(0.15, 0.8 + roll() * 0.6 + roll2() * 0.35)) * Math.min(1, t / 0.05) * Math.exp(-Math.max(0, t - 0.12) / 0.2);
      }
    } },
};
function bubbles(out, rate, rnd, count, step, f0, water, vol) {
  const wash = svf(rate, 1.1), list = Array.from({ length: count }, (_, k) => ({ at: k ? k * step + rnd() * step * 0.8 : 0, f: f0 * 1.24 ** k * vary(rnd, 0.13), d: 0.05 * 0.88 ** k, a: vol * (k ? 0.62 * 0.82 ** k : 1) }));
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    let s = water ? wash(rnd() * 2 - 1, ease(t, 0, 0.3, 900, 260))[0] * hit(t, 0.012, 0.09) * water : 0;
    for (const b of list) { const u = t - b.at; if (u > 0 && u < 0.3) s += Math.sin(TAU * b.f * (u * 1.9 - 0.9 * b.d * (1 - Math.exp(-u / b.d)))) * hit(u, 0.003, b.d) * b.a * 0.6; }
    out[i] = s;
  }
}
export const SHOT_IDS = Object.keys(SHOTS);
export const shotSpec = id => SHOTS[id];
/** Độ to từng mảnh: head cân cho 7 bộ nghe ngang nhau (đo có trọng số A), wail / tail nhỏ hơn head */
export const SHOT_GAIN = {
  gold: { head: 0.019, tail: 0.025 }, dragon: { head: 0.0185, tail: 0.1 }, ghost: { head: 0.0165, wail: 0.065, tail: 0.038 },
  crystal: { head: 0.019, tail: 0.028 }, samurai: { head: 0.0215, tail: 0.027 }, manta: { head: 0.0158, tail: 0.136 }, thunder: { head: 0.024, tail: 0.25 },
};

/** Độ to gần đúng tai nghe của phần đầu (bớt tiếng trầm), để 5 biến thể của một bộ to bằng nhau */
export function loudness(d, rate) {
  const k = 1 - Math.exp(-TAU * 900 / rate), n = Math.min(d.length, Math.round(0.11 * rate));
  let low = 0, sum = 0;
  for (let i = 0; i < n; i++) { low += (d[i] - low) * k; sum += (d[i] - low) ** 2; }
  return Math.sqrt(sum / n);
}

/** Dựng dài hơn dur một chút vì lúc phát còn kéo dài / đổi cao độ ngẫu nhiên */
export function renderPart(id, part, rate = SHOT_RATE, v = 0) {
  const s = SHOTS[id], sec = part === "head" ? s.dur * 1.25 : s[`${part}Dur`], out = new Float32Array(Math.round(sec * rate));
  s[part](out, rate, rng(1000 + v * 7919 + id.length * 31 + id.charCodeAt(0) + part.length * 503));
  const fade = Math.round(Math.min(0.06, sec * 0.25) * rate); // khép hẳn về 0 ở cuối, không lụp bụp
  let dc = 0, last = 0;
  for (let i = 0; i < out.length; i++) {
    const x = out[i]; dc = x - last + 0.9975 * dc; last = x; // bỏ phần lệch một chiều
    out[i] = dc * Math.min(1, (out.length - 1 - i) / fade);
  }
  const gain = SHOT_GAIN[id][part] / (part === "head" ? loudness(out, rate) : 1);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

/* ── Luật từng phát ── */
export const BURST_GAP = 0.4;    // hai phát cách nhau dưới mức này là bắn liên tục
export const BURST_VOL = 0.85;   // từ phát 2
export const BURST_TAIL = 0.12;  // đuôi dài nhất từ phát 2
export const BURST_HOLD = 0.045; // phần đầu của phát bắn dồn giữ nguyên rồi mới khép
export const BURST_RISE = 0.25;  // nửa cung mỗi phát
export const BURST_TOP = 1.5;    // nửa cung, cao nhất
export const CUT_FADE = 0.03;    // phát mới làm phát trước tắt trong bấy nhiêu giây

/** Trạng thái của một súng (mỗi máy bay một cái) */
export const newGun = () => ({ last: -9, n: 0, variant: -1, base: 1, wailIn: 0 });
/** Tính một phát mới lúc now (giây), ghi vào gun. Trả { n, burst, variant, gain, rate, cut, len, wail } */
export function planShot(gun, id, now, rnd = Math.random) {
  const s = SHOTS[id], burst = now - gun.last < BURST_GAP && gun.id === id;
  gun.n = burst ? gun.n + 1 : 1;
  gun.last = now;
  gun.id = id;
  // không trùng biến thể vừa phát
  gun.variant = gun.variant < 0 ? Math.floor(rnd() * SHOT_VARIANTS) : (gun.variant + 1 + Math.floor(rnd() * (SHOT_VARIANTS - 1))) % SHOT_VARIANTS;
  const vol = vary(rnd, 0.1);
  if (!burst) gun.base = vol; // phát sau tính theo phát đầu nên phát đầu luôn to nhất
  let wail = false;
  if (s.wail) {
    if (!burst || --gun.wailIn <= 0) { wail = true; gun.wailIn = 4 + Math.floor(rnd() * 3); } // rên lại sau 4–6 phát
  }
  return {
    n: gun.n, burst, variant: gun.variant, wail,
    gain: burst ? gun.base * BURST_VOL * vol : vol,
    rate: 2 ** (Math.min(BURST_TOP, (gun.n - 1) * BURST_RISE) / 12) * vary(rnd, 0.04),
    cut: s.cut * vary(rnd, 0.12),
    len: burst ? BURST_HOLD + BURST_TAIL * (0.7 + 0.3 * rnd()) : s.dur * vary(rnd, 0.15),
    tailLen: vary(rnd, 0.15),
  };
}
/** Đuôi dài bắt đầu bao lâu sau lúc bấm. held = còn giữ cò: chờ quá nhịp bắn mà không có phát mới thì mới coi là ngừng */
export function tailDelay(id, plan, gap, held) {
  const at = SHOTS[id].at, over = gap + 0.04;
  if (held) return Math.max(at, over);
  return plan.burst ? Math.max(at, Math.min(BURST_GAP, over)) : at;
}
