/* ─────────────────────────────────────────────
   Sky War: vẽ trợ thủ (drone) lên canvas và cách chúng bay kèm máy bay chính trong trận.
   Dáng và màu ở skyWarDroneShapes.js.
───────────────────────────────────────────── */
import { fromRows, cached, makeCanvas } from "./skyWarSprites.js";
import { droneRows, droneColors } from "./skyWarDroneShapes.js";

export { DRONE_ROWS, droneRows, droneColors } from "./skyWarDroneShapes.js";

const img = helper => fromRows(`drone-${helper.id}`, droneRows(helper), droneColors(helper));
const shadow = helper => cached(`drone-${helper.id}-sh`, () => {
  const src = img(helper);
  const [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#141830";
  g.fillRect(0, 0, c.width, c.height);
  return c;
});

/* ── Bay kèm trong trận ──
   Ô 1 bên cánh trái, ô 2 bên cánh phải, lùi sau một chút. Drone trôi theo vị trí đích (mượt, có độ trễ)
   và nhấp nhô nhẹ để trông như đang bay thật. */
const SIDE = 46, BACK = 16, SIZE = 26;

/** Cập nhật vị trí drone. owners = [{ key, p: {x,y,a}, helpers: [helper] }]; book giữ trạng thái giữa các khung */
export function stepDrones(book, owners, dt, t) {
  const live = new Set();
  for (const { key, p, helpers } of owners) {
    live.add(key);
    const list = book[key] ?? (book[key] = []);
    list.length = Math.min(list.length, helpers.length);
    helpers.forEach((h, i) => {
      const side = i === 0 ? -1 : 1;
      const bob = Math.sin(t * 3.2 + i * 2.1) * 3;
      const ca = Math.cos(p.a), sa = Math.sin(p.a);
      // trục máy bay: tiến = (ca, sa), ngang = (-sa, ca)
      const tx = p.x - ca * BACK + -sa * (SIDE + bob) * side;
      const ty = p.y - sa * BACK + ca * (SIDE + bob) * side;
      let d = list[i];
      if (!d || d.h !== h) d = list[i] = { h, x: tx, y: ty, a: p.a };
      const k = 1 - Math.exp(-7 * dt);
      d.x += (tx - d.x) * k;
      d.y += (ty - d.y) * k;
      let da = p.a - d.a;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      d.a += da * Math.min(1, 9 * dt);
    });
  }
  for (const k of Object.keys(book)) if (!live.has(k)) delete book[k];
}

function blit(g, im, x, y, a) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(a + Math.PI / 2);
  g.drawImage(im, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  g.restore();
}
export function drawDroneShadows(g, book, alphaOf) {
  for (const [key, list] of Object.entries(book)) {
    const al = alphaOf(key);
    if (al <= 0) continue;
    g.globalAlpha = 0.25 * al;
    for (const d of list) blit(g, shadow(d.h), d.x + 10, d.y + 14, d.a);
  }
  g.globalAlpha = 1;
}
export function drawDrones(g, book, alphaOf) {
  for (const [key, list] of Object.entries(book)) {
    const al = alphaOf(key);
    if (al <= 0) continue;
    g.globalAlpha = al;
    for (const d of list) blit(g, img(d.h), d.x, d.y, d.a);
  }
  g.globalAlpha = 1;
}
