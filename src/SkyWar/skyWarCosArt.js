/* ─────────────────────────────────────────────
   Sky War: vẽ trang phục (sơn) và vệt bay. Luật / giá ở skyWarCosmetics.js.

   Sơn thường / hiếm = tô lại bản xám của chính sprite máy bay (hàng 3–5 của bộ sprite) theo mức sáng từng
   điểm ảnh. Sơn sử thi có hình riêng cho từng kiểu máy bay, có chuyển động: cắt từ assets/epics.png
   (loadEpics gọi lúc tải; hình vẽ bằng skyWarEpicArt.js, xuất bằng tools/bake-epics.mjs).
   Vệt bay vẽ theo lịch sử đuôi p.tail (pushTrail ghi).
───────────────────────────────────────────── */
import { sprite, silhouette, cached, makeCanvas, SHIP_FIT } from "./skyWarSprites";
import { EPICS, EPIC_IDS, EPIC_PX, EPIC_CELL } from "./skyWarCosmetics";
import epicsUrl from "./assets/epics.png";
import { colorOf } from "./skyWarTeams";

const INK = "#1a1e2e";
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const snap = v => Math.round(v / 2) * 2;

/* Bảng màu 4 mức (tối → sáng) và hoa văn của từng bộ sơn */
const SKIN_ART = {
  desert: { pal: ["#6b4c2a", "#a9824d", "#d1ad6f", "#efd9a6"], camo: true },
  ice: { pal: ["#3f6fa8", "#7fb4e0", "#c4e4f7", "#f2fbff"], stripe: "#1e5f8f" },
};

/** Tô lại sprite: trả về canvas 32×32 */
function paintSkin(ship, id) {
  const art = SKIN_ART[id];
  const grey = sprite("ship", (ship % 12) + 12);
  const src = grey.getContext("2d").getImageData(0, 0, 32, 32).data;
  const lv = [...new Set(Array.from({ length: 1024 }, (_, i) => (src[i * 4 + 3] ? src[i * 4] : -1)).filter(v => v >= 0))].sort((a, b) => a - b);
  const pal = art.pal.map(hex), out = new ImageData(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = (y * 32 + x) * 4;
    if (!src[i + 3]) continue;
    const r = lv.indexOf(src[i]);
    let j = r === 0 ? -1 : Math.min(3, Math.floor(((r - 1) / Math.max(1, lv.length - 1)) * 4)), c = hex(INK);
    if (j >= 0) {
      const h = ((x >> 2) * 7 + (y >> 2) * 13 + ((x >> 3) ^ (y >> 3)) * 5) % 9;
      if (art.camo && j > 0 && j < 3 && h < 4) j = h < 2 ? j - 1 : j + 1;
      c = art.stripe && (x === 15 || x === 16) && j > 0 ? hex(art.stripe) : pal[j];
    }
    out.data.set([...c, 255], i);
  }
  const [c, g] = makeCanvas(32, 32);
  g.putImageData(out, 0, 0);
  return c;
}

/* ── Sử thi: hình riêng ── */
const epicKey = (id, kind, f) => `epic:${id}:${kind}:${f}`;
/** Nạp tấm hình sử thi và cắt từng khung bỏ vào cache (gọi ở màn tải, trước khi có ai vẽ máy bay) */
export async function loadEpics() {
  const sheet = await createImageBitmap(await (await fetch(epicsUrl)).blob());
  EPIC_IDS.forEach((id, n) => {
    for (let kind = 0; kind < 3; kind++) for (let f = 0; f < EPICS[id].frames; f++) cached(epicKey(id, kind, f), () => {
      const [c, g] = makeCanvas(EPIC_PX, EPIC_PX);
      g.drawImage(sheet, -f * EPIC_PX, -(n * 3 + kind) * EPIC_PX);
      return c;
    });
  });
}
const kindOfShip = ship => Math.floor((ship % 12) / 4);
/** Mã cache của khung sử thi đang hiện ở thời điểm t; null = không phải sử thi */
const epicAt = (ship, id, t) => (EPICS[id] ? epicKey(id, kindOfShip(ship), Math.floor(Math.max(0, t) * EPICS[id].fps) % EPICS[id].frames) : null);

/** Hình máy bay đang mặc bộ sơn ở thời điểm t; null = không có bộ sơn này */
export function skinImg(ship, id, t = 0) {
  const key = epicAt(ship, id, t);
  if (key) return cached(key, () => makeCanvas(EPIC_PX, EPIC_PX)[0]); // đã cắt sẵn ở loadEpics
  return SKIN_ART[id] ? cached(`skin:${id}:${ship}`, () => paintSkin(ship, id)) : null;
}
/** Hình đang mặc to gấp bao nhiêu lần khung 64 đơn vị của sprite */
export const skinScale = (ship, id) => (EPICS[id] ? (EPIC_PX * EPIC_CELL) / 64 : SHIP_FIT[ship % 12]);

/** Hình một màu theo đúng dáng đang mặc (bóng đổ, nháy trắng) */
export function skinTint(ship, id, t, color) {
  const key = epicAt(ship, id, t);
  if (!key) return silhouette("ship", ship, color);
  return cached(`${key}${color}`, () => {
    const [c, g] = makeCanvas(EPIC_PX, EPIC_PX);
    g.drawImage(skinImg(ship, id, t), 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, EPIC_PX, EPIC_PX);
    return c;
  });
}

/** Viền màu người chơi / phe ôm ngoài dáng máy bay: một nét dày 1 điểm ảnh của sprite (bản phác thảo: "viền phe 1px").
    Điểm ảnh của hình sử thi nhỏ hơn (EPIC_CELL) nên viền 2 điểm mới dày bằng.
    Không đụng vào màu bộ sơn. Chỉ vẽ trong trận đông người (colors.aura, xem lookWear trong SkyWarGame).
    Cùng cỡ với hình đang mặc cộng AURA_PAD điểm mỗi bên */
const AURA_PAD = 4;
const RING1 = [[-1, 0], [1, 0], [0, -1], [0, 1]], RING2 = [...RING1, [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, 0], [2, 0], [0, -2], [0, 2]];
export function auraImg(ship, id, t, color) {
  return cached(`aura:${epicAt(ship, id, t) ?? ship}:${color}`, () => {
    const img = epicAt(ship, id, t) ? skinImg(ship, id, t) : sprite("ship", ship), n = img.width, N = n + AURA_PAD * 2;
    const src = img.getContext("2d").getImageData(0, 0, n, n).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < n && y < n && src[(y * n + x) * 4 + 3] > 0;
    // điểm lẻ (đuôi Bóng ma tan dần) không kéo viền theo
    const solid = (x, y) => on(x, y) && on(x - 1, y) + on(x + 1, y) + on(x, y - 1) + on(x, y + 1) > 1;
    const RING = EPICS[id] ? RING2 : RING1;
    const [c, g] = makeCanvas(N, N);
    g.fillStyle = color;
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const x = X - AURA_PAD, y = Y - AURA_PAD;
      if (!on(x, y) && RING.some(([dx, dy]) => solid(x + dx, y + dy))) g.fillRect(X, Y, 1, 1);
    }
    return c;
  });
}
/** Ảnh viền to hơn hình đang mặc bao nhiêu lần */
export const auraGrow = id => { const n = EPICS[id] ? EPIC_PX : 32; return (n + AURA_PAD * 2) / n; };

/** Độ rõ thêm của bộ sơn (Bóng ma chập chờn) */
export const skinAlpha = (id, t) => (id === "ghost" ? 0.66 + Math.sin(t * 5) * 0.16 : 1);

/** Ảnh đứng yên (dataURL) để làm ô trong cửa hàng. Sử thi phóng sẵn 4 lần: ô 48–64px không chia hết cho 52 điểm */
export function skinIcon(ship, id) {
  return cached(`skinicon:${id}:${ship}`, () => {
    if (!EPICS[id]) return (id ? skinImg(ship, id) : sprite("ship", ship)).toDataURL();
    const [c, g] = makeCanvas(EPIC_PX * 4, EPIC_PX * 4);
    g.drawImage(skinImg(ship, id), 0, 0, c.width, c.height);
    return c.toDataURL();
  });
}

/* ── Vệt bay ── */
const TRAIL_ART = {
  smoke: { flame: ["#fc683b", "#ffe066"] },
  fire: { flame: ["#fc683b", "#ffffff"] },
  volt: { flame: ["#5fbcff", "#ffffff"] },
  rainbow: { flame: ["#ff5fc8", "#ffffff"] },
  stars: { flame: ["#ffbd20", "#ffffff"] },
};

/** Lịch sử đuôi (gọi kèm pushTrail): [x, y, hạt ngẫu nhiên, hướng vệt lúc đó] mới nhất ở cuối.
    Hướng vệt = hướng di chuyển, không phải hướng mũi: bay ngang / lùi thì hai luồng vẫn tách nhau. Gần như đứng yên thì lấy hướng mũi */
export function pushTail(p, x, y, dir = null) {
  p.tail = p.tail || [];
  const last = p.tail[p.tail.length - 1], dx = last ? x - last[0] : 0, dy = last ? y - last[1] : 0;
  p.tail.push([x, y, Math.random(), dir ?? (Math.hypot(dx, dy) > 1.5 ? Math.atan2(dy, dx) : p.a)]);
  if (p.tail.length > 14) p.tail.shift();
}

const TRAIL_GAP = 14; // mỗi luồng cách trục thân bấy nhiêu
function dot(g, x, y, s) { g.fillRect(snap(x) - s / 2, snap(y) - s / 2, s, s); }

/** Một hạt của một luồng (side = -1 | 1). Vệt nào cũng hai luồng sau đôi cánh; hạt nhỏ hơn hồi một luồng để không rối */
function drawPuff(g, id, x, y, nx, ny, side, i, age, sd, t, next) {
  const at = (off, s) => dot(g, x + nx * off, y + ny * off, s);
  const j = sd - 0.5;
  if (id === "smoke") { g.fillStyle = "#ffffff"; at(side * (TRAIL_GAP + age * 4) + j * age * 8, 4 + 2 * Math.round(age * 3)); } // xoè nhẹ dần
  else if (id === "fire") { g.fillStyle = age < 0.25 ? "#ffe066" : age < 0.5 ? "#ffbd20" : "#fc683b"; at(side * TRAIL_GAP + j * 4, age < 0.3 ? 6 : age < 0.75 ? 4 : 2); }
  else if (id === "volt") { // hai tia giật đối xứng: nối liền tới điểm kế tiếp cho ra hình tia sét
    const z = side * (TRAIL_GAP + (i % 2 ? 4 : -3)), z2 = side * (TRAIL_GAP + (i % 2 ? -3 : 4)), [x2, y2] = next ?? [x, y];
    g.fillStyle = Math.floor(t * 12 + i) % 3 ? "#7fd0ff" : "#ffffff";
    for (let k = 0; k < (next ? 4 : 1); k++) { const f = k / 4, off = z + (z2 - z) * f; dot(g, x + (x2 - x) * f + nx * off, y + (y2 - y) * f + ny * off, age < 0.6 ? 4 : 2); }
  }
  else if (id === "rainbow") { g.fillStyle = `hsl(${Math.round((t * 200 + i * 26) % 360)},90%,62%)`; at(side * TRAIL_GAP, 6); }
  else if (id === "stars") {
    g.fillStyle = Math.floor(t * 10 + i + side) % 3 ? "#ffe39a" : "#ffffff";
    const s2 = (Math.floor(t * 8 + sd * 10) + (side > 0 ? 1 : 0)) % 2 ? 2 : 4, off = side * (TRAIL_GAP + j * 8), ox = snap(x + nx * off), oy = snap(y + ny * off);
    g.fillRect(ox - s2, oy, s2 * 2 + 2, 2); g.fillRect(ox, oy - s2, 2, s2 * 2 + 2);
  }
}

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
      const a = tr[i][3] ?? p.a, nx = -Math.sin(a), ny = Math.cos(a); // lệch theo hướng vệt lúc đó nên lượn vòng hai luồng vẫn song song
      for (const side of [-1, 1]) drawPuff(g, look.trail, x, y, nx, ny, side, i, age, sd, t, tr[i + 1]);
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
    for (const off of [-TRAIL_GAP, TRAIL_GAP]) // mỗi luồng một ngọn lửa
      for (let j = 0; j < L; j++) { g.fillStyle = j < 1 ? fl[1] : fl[0]; dot(g, x - ax * j * 4 - ay * off, y - ay * j * 4 + ax * off, j < 1 ? 4 : 6 - j); }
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
  samurai: { c: { w: "#ffffff", s: "#cfdcf0", d: "#7f90b4", g: "#ffc13a", k: "#2a2638", r: "#e23a34" }, frames: [
    ["...oo...", "..owdo..", "..owdo..", ".owwsdo.", ".owwsdo.", "owwwsddo", ".owwsdo.", "..owdo..", "..oggo..", "...kk...", "...rr...", "...kk...", "...rr...", "..r..r..", ".r..r..."],
    ["...oo...", "..owdo..", "..owdo..", ".owssdo.", ".owwsdo.", "owwwsddo", ".owwsdo.", "..owdo..", "..oggo..", "...kk...", "...rr...", "...kk...", "...rr...", "..r..r..", "...r..r."],
  ] },
  manta: { c: { w: "#ffffff", a: "#c8fff2", g: "#46f0dc", b: "#1f9fc0", d: "#2f49b8" }, frames: [
    ["...oo...", "..oaao..", ".oawwao.", "oawwaago", "oawaaggo", "oaaaggbo", "oaagggbo", ".oggbbo.", "..obbo..", ".g.oo...", "...d..g.", "..g.....", ".....d..", "...g....", "........"],
    ["...oo...", "..oaao..", ".oawwao.", "oawwaago", "oawaaggo", "oaaaggbo", "oaagggbo", ".oggbbo.", "..obbo..", "...oo.g.", ".g..d...", ".....g..", "..d.....", "....g...", "........"],
  ] },
  thunder: { c: { w: "#ffffff", y: "#ffe14d", r: "#ff9f1c", v: "#8a74f0" }, frames: [
    ["...oo...", "..owyo..", ".owwyo..", ".owyro..", "owwyro..", "owwyyyo.", ".owwwyro", "..oowyro", "..owyro.", ".owyro..", ".oyro...", ".oro..v.", "..o.....", ".v......", "........"],
    ["...oo...", "..oywo..", "..oywwo.", "..orywo.", "..orywwo", ".oyyywwo", "orywwwo.", "orywoo..", ".orywo..", "..orywo.", "...oryo.", ".v..oro.", ".....o..", "......v.", "........"],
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
  st.a = -Math.PI / 2;
  st.tail = (st.tail || []).map(([tx, ty, ...rest]) => [tx, ty + 150 * dt, ...rest]);
  st.acc = (st.acc || 0) + dt;
  if (st.acc > 0.035) { st.acc = 0; pushTail(st, x, y + 26, st.a); }
  const p = { x, y, a: -Math.PI / 2, tail: st.tail };
  drawCosTrail(g, p, look, t);
  if (SHOTS[look.skin]) { // sơn sử thi: bắn thử đạn riêng (màu viền lấy theo màu máy bay)
    const gap = 34, from = y - 22;
    for (let d = (t * 120) % gap; d < from + 20; d += gap) drawCosBullet(g, { x, y: from - d, a: -Math.PI / 2, life: t }, look.skin, colorOf(ship % 4).body);
  }
  drawPlane(g, p, { ship, ...look }, t);
}
