/* ─────────────────────────────────────────────
   Sky War: vẽ trang phục (sơn) và vệt bay. Luật / giá ở skyWarCosmetics.js.

   Sơn = tô lại bản xám của chính sprite máy bay (hàng 3–5 của bộ sprite) theo mức sáng từng điểm ảnh,
   nên mọi kiểu máy bay đều mặc được. Bản tô dựng một lần rồi để trong bộ đệm; sơn động (Hoàng kim,
   Bóng ma, Pha lê) có vài khung dựng sẵn. Vệt bay vẽ theo lịch sử đuôi p.tail (pushTrail ghi).
───────────────────────────────────────────── */
import { sprite, cached, makeCanvas } from "./skyWarSprites";
import { colorOf } from "./skyWarTeams";

const INK = "#1a1e2e";
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const snap = v => Math.round(v / 2) * 2;

/* Bảng màu 4 mức (tối → sáng) và hoa văn của từng bộ sơn */
const SKIN_ART = {
  desert: { pal: ["#6b4c2a", "#a9824d", "#d1ad6f", "#efd9a6"], camo: true, frames: 1 },
  ice: { pal: ["#3f6fa8", "#7fb4e0", "#c4e4f7", "#f2fbff"], stripe: "#1e5f8f", frames: 1 },
  gold: { pal: ["#7a4d00", "#c58a00", "#ffbd20", "#ffe39a"], shine: true, frames: 16, fps: 6 },
  dragon: { pal: ["#5a1010", "#a02018", "#e04a20", "#ffb03a"], frames: 1 },
  ghost: { pal: ["#1f5a55", "#3f9a8c", "#8fdcc8", "#e2fff6"], frames: 3, fps: 3 },
  crystal: { pal: ["#1e5f8f", "#3fa4d8", "#9be0ff", "#effcff"], frames: 4, fps: 4 },
};

function shapeOf(src) {
  let y0 = 99, wy = 0, ww = -1, minx = 99;
  for (let y = 0; y < 32; y++) {
    let a = 99, b = -1;
    for (let x = 0; x < 32; x++) if (src.data[(y * 32 + x) * 4 + 3]) { a = Math.min(a, x); b = x; }
    if (b < 0) continue;
    y0 = Math.min(y0, y);
    if (b - a > ww) { ww = b - a; wy = y; }
    minx = Math.min(minx, a);
  }
  return { y0, wy, minx, cx: 16 };
}

/** Tô lại một khung: trả về canvas 32×32 */
function paintSkin(ship, id, f) {
  const art = SKIN_ART[id];
  const grey = sprite("ship", (ship % 12) + 12);
  const src = grey.getContext("2d").getImageData(0, 0, 32, 32);
  const lv = [...new Set(Array.from({ length: 1024 }, (_, i) => (src.data[i * 4 + 3] ? src.data[i * 4] : -1)).filter(v => v >= 0))].sort((a, b) => a - b);
  const sh = shapeOf(src), pal = art.pal.map(hex), out = new ImageData(32, 32);
  const has = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && src.data[(y * 32 + x) * 4 + 3] > 0;
  const set = (x, y, c) => { if (!has(x, y)) return; const i = (y * 32 + x) * 4; out.data[i] = c[0]; out.data[i + 1] = c[1]; out.data[i + 2] = c[2]; out.data[i + 3] = 255; };
  const t = f / Math.max(1, art.frames);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (!has(x, y)) continue;
    const r = lv.indexOf(src.data[(y * 32 + x) * 4]);
    let j = r === 0 ? -1 : Math.min(3, Math.floor(((r - 1) / Math.max(1, lv.length - 1)) * 4)), c;
    if (j < 0) c = hex(INK);
    else {
      const h = ((x >> 2) * 7 + (y >> 2) * 13 + ((x >> 3) ^ (y >> 3)) * 5) % 9;
      if (art.camo && j > 0 && j < 3 && h < 4) j = h < 2 ? j - 1 : j + 1;
      if (id === "dragon" && y % 3 === 0 && (x + (y % 6 ? 0 : 2)) % 4 === 0) j = Math.max(0, j - 1);
      if (id === "crystal") { if ((x + y) % 6 === 0) j = Math.min(3, j + 1); if ((x - y + 32) % 6 === 0) j = Math.max(0, j - 1); }
      c = pal[j].slice();
      if (art.stripe && (x === 15 || x === 16) && j > 0) c = hex(art.stripe);
      if (art.shine) { const band = t * 70 - 20; if (Math.abs(x - y * 0.6 - band) < 2.2) c = [255, 255, 255]; }
    }
    set(x, y, c);
  }
  const n0 = sh.y0, cx = sh.cx;
  if (id === "dragon") { // sừng và mắt
    const hc = hex("#ffb03a"), e = hex("#ffe066");
    for (const [x, y] of [[cx - 3, n0 + 1], [cx - 4, n0], [cx + 2, n0 + 1], [cx + 3, n0]]) { const i = (y * 32 + x) * 4; if (y >= 0) { out.data[i] = hc[0]; out.data[i + 1] = hc[1]; out.data[i + 2] = hc[2]; out.data[i + 3] = 255; } }
    set(cx - 2, n0 + 4, e); set(cx + 1, n0 + 4, e);
  }
  if (id === "ghost") { const e = hex(f % 3 ? "#ff5fc8" : "#ffd0ef"); set(cx - 2, n0 + 5, e); set(cx + 1, n0 + 5, e); }
  if (id === "crystal") for (let s = 0; s < 3; s++) set((f * 7 + s * 11) % 32, (f * 5 + s * 13) % 32, [255, 255, 255]);
  const [c, g] = makeCanvas(32, 32);
  g.putImageData(out, 0, 0);
  return c;
}

/** Hình máy bay đã sơn (canvas 32×32) ở thời điểm t; null = không có bộ sơn này */
export function skinImg(ship, id, t = 0) {
  const art = SKIN_ART[id];
  if (!art) return null;
  const f = art.frames > 1 ? Math.floor(t * art.fps) % art.frames : 0;
  return cached(`skin:${id}:${ship}:${f}`, () => paintSkin(ship, id, f));
}

/** Quầng màu người chơi ôm ngoài dáng máy bay: một nét đậm rồi hai bậc nhạt dần. Không đụng vào màu bộ sơn.
    Canvas 40×40 (dáng máy bay ở giữa, chừa 4 điểm mỗi bên) */
export const AURA_SIZE = 40;
export function auraImg(ship, color) {
  return cached(`aura:${ship}:${color}`, () => {
    const src = sprite("ship", ship).getContext("2d").getImageData(0, 0, 32, 32).data;
    const solid = (x, y) => x >= 4 && y >= 4 && x < 36 && y < 36 && src[((y - 4) * 32 + x - 4) * 4 + 3] > 0;
    const [c, g] = makeCanvas(AURA_SIZE, AURA_SIZE);
    g.fillStyle = color;
    for (let y = 0; y < AURA_SIZE; y++) for (let x = 0; x < AURA_SIZE; x++) {
      if (solid(x, y)) continue;
      let d = 9;
      for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (solid(x + a, y + b)) d = Math.min(d, Math.hypot(a, b));
      if (d >= 4) continue;
      g.globalAlpha = d < 1.5 ? 1 : d < 2.9 ? 0.5 : 0.22;
      g.fillRect(x, y, 1, 1);
    }
    return c;
  });
}

/** Độ rõ thêm của bộ sơn (Bóng ma chập chờn) */
export const skinAlpha = (id, t) => (id === "ghost" ? 0.66 + Math.sin(t * 5) * 0.16 : 1);

/** Ảnh đứng yên (dataURL) để làm ô trong cửa hàng */
export function skinIcon(ship, id) {
  return cached(`skinicon:${id}:${ship}`, () => (id ? skinImg(ship, id, 0) : sprite("ship", ship)).toDataURL());
}

/* ── Vệt bay ── */
const TRAIL_ART = {
  smoke: { flame: ["#fc683b", "#ffe066"] },
  fire: { flame: ["#fc683b", "#ffffff"] },
  volt: { flame: ["#5fbcff", "#ffffff"] },
  rainbow: { flame: ["#ff5fc8", "#ffffff"] },
  stars: { flame: ["#ffbd20", "#ffffff"] },
};

/** Lịch sử đuôi (gọi kèm pushTrail): [x, y, hạt ngẫu nhiên] mới nhất ở cuối */
export function pushTail(p, x, y) {
  p.tail = p.tail || [];
  p.tail.push([x, y, Math.random()]);
  if (p.tail.length > 14) p.tail.shift();
}

function dot(g, x, y, s) { g.fillRect(snap(x) - s / 2, snap(y) - s / 2, s, s); }

/** Vệt bay + lửa động cơ + hiệu ứng ngoài thân của bộ sơn (tàn lửa rồng, khói ma) */
export function drawCosTrail(g, p, look, t, alpha = 1) {
  const tr = p.tail;
  if (!tr || !tr.length || alpha <= 0) return;
  const n = tr.length, ax = Math.cos(p.a), ay = Math.sin(p.a);
  for (let i = 0; i < n; i++) {
    const [x, y, sd] = tr[i];
    const age = 1 - (i + 1) / n; // 0 = mới nhất
    const px = -ay, py = ax; // vuông góc hướng bay
    if (look.trail) {
      g.globalAlpha = alpha * (1 - age) * (look.trail === "smoke" ? 0.7 : 1);
      if (look.trail === "smoke") { g.fillStyle = "#ffffff"; dot(g, x + px * (sd - 0.5) * age * 14, y + py * (sd - 0.5) * age * 14, 4 + 2 * Math.round(age * 5)); }
      else if (look.trail === "fire") { g.fillStyle = age < 0.25 ? "#ffe066" : age < 0.5 ? "#ffbd20" : "#fc683b"; dot(g, x + px * (sd - 0.5) * 6, y + py * (sd - 0.5) * 6, 8 - 2 * Math.round(age * 3)); }
      else if (look.trail === "volt") { const z = (i % 2 ? 1 : -1) * (4 + sd * 6); g.fillStyle = Math.floor(t * 12 + i) % 2 ? "#7fd0ff" : "#ffffff"; dot(g, x + px * z, y + py * z, 4); }
      else if (look.trail === "rainbow") { g.fillStyle = `hsl(${Math.round((t * 200 + i * 26) % 360)},90%,62%)`; dot(g, x, y, 6); }
      else if (look.trail === "stars") {
        g.fillStyle = Math.floor(t * 10 + i) % 3 ? "#ffe39a" : "#ffffff";
        const s2 = Math.floor(t * 8 + sd * 10) % 2 ? 2 : 4, ox = snap(x + px * (sd - 0.5) * 16), oy = snap(y + py * (sd - 0.5) * 16);
        g.fillRect(ox - s2, oy, s2 * 2 + 2, 2); g.fillRect(ox, oy - s2, 2, s2 * 2 + 2);
      }
    }
    if (look.skin === "dragon" && i % 2 === 0) { // tàn lửa bay lệch ra hai bên
      const off = (sd - 0.5) * (10 + age * 30);
      g.globalAlpha = alpha * (1 - age);
      g.fillStyle = age < 0.4 ? "#ffe066" : "#fc683b";
      dot(g, x + px * off, y + py * off, 2 + 2 * Math.round(sd));
    }
    if (look.skin === "ghost" && i % 3 === 0) {
      g.globalAlpha = alpha * 0.45 * (1 - age);
      g.fillStyle = "#8fdcc8";
      dot(g, x + px * Math.sin(t * 3 + i) * 6, y + py * Math.sin(t * 3 + i) * 6, 4);
    }
  }
  if (look.trail) { // lửa động cơ phụt sau đuôi, chập chờn
    const [x, y] = tr[n - 1], L = 2 + (Math.floor(t * 20) % 3), fl = TRAIL_ART[look.trail].flame;
    g.globalAlpha = alpha;
    for (let j = 0; j < L; j++) { g.fillStyle = j < 1 ? fl[1] : fl[0]; dot(g, x - ax * j * 4, y - ay * j * 4, j < 1 ? 4 : 6 - j); }
  }
  g.globalAlpha = 1;
}

/* ── Đạn của sơn sử thi ──
   Lưới điểm (1 ký tự = 2px), đầu đạn ở trên, đuôi ở dưới. "o" = viền màu phe để vẫn biết đạn của ai.
   Phần đầu cỡ bằng viên đạn thường: vùng trúng không đổi, chỉ thêm đuôi. Mỗi kiểu vài khung, đổi theo b.life. */
const SHOTS = {
  gold: { c: { a: "#fff7d0", b: "#ffd84f", c: "#f0a010", d: "#9a5c00", s: "#ffffff" }, frames: [
    ["...oo...", "..oabo..", ".oaabbo.", ".oabbco.", ".odddco.", ".oabbco.", ".oabbco.", ".odddco.", ".oabbco.", "..obco..", "...bc...", "s..b....", "...c....", "......s.", "...b...."],
    ["...oo...", "..oaso..", ".oasabo.", ".osabco.", ".odddco.", ".oaabco.", ".oabbco.", ".odddco.", ".oabbco.", "..obco..", "...cb...", "....b.s.", "...b....", ".s......", "....c..."],
  ] },
  dragon: { c: { w: "#fff6c0", y: "#ffd23f", r: "#ff7a1f", R: "#d8321a", k: "#7a1512" }, frames: [
    ["...oo...", "..oyyo..", ".oywwyo.", "oywwwwyo", "oywwwwyo", "orywwyro", "orryyrro", ".orrrro.", "R.rryr.R", ".RryrrR.", ".RrrrR..", "..RrR.R.", "...RR...", "..k.R...", "....k..."],
    ["...oo...", "..oyyo..", ".oywwyo.", "oywwwwyo", "oywwwwyo", "orywwyro", "orryyrro", ".orrrro.", ".Rryrr..", "R.rryrR.", "..RrrrR.", ".R.RrR..", "...RR...", "...R.k..", "...k...."],
    ["...oo...", "..oyyo..", ".oywwyo.", "oywwwwyo", "oywwwwyo", "orywwyro", "orryyrro", ".orrrro.", "..rryrR.", ".RryrR.R", "R.RrrR..", "..RrR...", "..R.R...", "..k.....", "...k.R.."],
  ] },
  ghost: { c: { w: "#f4fffb", g: "#a8f0dc", G: "#5cc7b2", D: "#2f8f86", p: "#ff5fc8" }, frames: [
    ["...oo...", "..owwo..", ".owwwwo.", "owwwwwwo", "owpwwpwo", "ogpwwpgo", "oggggggo", ".oggggo.", ".GgggG..", "..GggG..", "...GgG..", "...GG...", "..DG....", "..D.....", "...D...."],
    ["...oo...", "..owwo..", ".owwwwo.", "owwwwwwo", "owpwwpwo", "ogpwwpgo", "oggggggo", ".oggggo.", "..GgggG.", "..GggG..", "..GgG...", "...GG...", "....GD..", ".....D..", "....D..."],
  ] },
  crystal: { c: { w: "#ffffff", a: "#d6f6ff", b: "#8fdcff", c: "#3fa4e8", d: "#2366b0" }, frames: [
    ["...oo...", "...oo...", "..owao..", "..owbo..", ".owabco.", ".owabco.", "owaabcco", ".oabcdo.", ".oabcdo.", "..obdo..", "..obdo..", "...oo...", "...a....", ".w......", "....b..."],
    ["...oo...", "...oo...", "..oawo..", "..oawo..", ".oaawbo.", ".oaabco.", "oaaawcco", ".oabcdo.", ".obbcdo.", "..obdo..", "..obdo..", "...oo...", "....b...", ".....w..", "...a...."],
  ] },
};

/** Vẽ viên đạn theo bộ sơn. Trả về false nếu bộ sơn không có đạn riêng (bên gọi vẽ đạn thường) */
export function drawCosBullet(g, b, skin, team) {
  const art = SHOTS[skin];
  if (!art) return false;
  const f = Math.floor(Math.max(0, b.life ?? 0) * 14) % art.frames.length;
  const img = cached(`shot:${skin}${team}${f}`, () => {
    const rows = art.frames[f], [c, q] = makeCanvas(10, rows.length + 1), pal = { ...art.c, o: team };
    q.fillStyle = INK; // viền mực ngoài viền phe: nổi trên mọi nền, kể cả dung nham
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "o") { q.fillRect(x, y + 1, 3, 1); q.fillRect(x + 1, y, 1, 3); } }));
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") { q.fillStyle = pal[ch]; q.fillRect(x + 1, y + 1, 1, 1); } }));
    return c;
  });
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.a + Math.PI / 2);
  g.drawImage(img, -10, -11, 20, img.height * 2);
  g.restore();
  return true;
}

/** Ảnh đứng yên của một vệt bay (dataURL) để làm ô trong cửa hàng */
export function trailIcon(id) {
  return cached(`trailicon:${id}`, () => {
    const [c, g] = makeCanvas(64, 64);
    const p = { a: -Math.PI / 2, tail: Array.from({ length: 14 }, (_, i) => [32 + Math.sin(i * 0.5) * 6, 62 - i * 3.6, ((i * 37) % 10) / 10]) };
    p.tail.reverse(); // mới nhất (gần máy bay, phía trên) ở cuối
    if (id) drawCosTrail(g, p, { trail: id }, 0.7);
    else { g.fillStyle = "#ffffff"; p.tail.forEach(([x, y], i) => { g.globalAlpha = (i + 1) / 14 * 0.7; g.fillRect(snap(x) - 12, snap(y), 2, 2); g.fillRect(snap(x) + 10, snap(y), 2, 2); }); g.globalAlpha = 1; } // vệt khí mặc định
    return c.toDataURL();
  });
}

/** Xem trước trong cửa hàng / xưởng: máy bay bay lên, vệt bay chạy xuống. st giữ lịch sử đuôi giữa các khung */
export function drawCosPreview(g, w, h, ship, look, t, dt, st, drawPlane) {
  g.clearRect(0, 0, w, h);
  const x = w / 2 + Math.sin(t * 1.3) * w * 0.12, y = h * (SHOTS[look.skin] ? 0.6 : 0.38);
  st.tail = (st.tail || []).map(([tx, ty, sd]) => [tx, ty + 150 * dt, sd]);
  st.acc = (st.acc || 0) + dt;
  if (st.acc > 0.035) { st.acc = 0; pushTail(st, x, y + 26); }
  const p = { x, y, a: -Math.PI / 2, tail: st.tail };
  drawCosTrail(g, p, look, t);
  if (SHOTS[look.skin]) { // sơn sử thi: bắn thử đạn riêng (màu viền lấy theo màu máy bay)
    const gap = 34, from = y - 22;
    for (let d = (t * 120) % gap; d < from + 20; d += gap) drawCosBullet(g, { x, y: from - d, a: -Math.PI / 2, life: t }, look.skin, colorOf(ship % 4).body);
  }
  drawPlane(g, p, { ship, ...look }, t);
}
