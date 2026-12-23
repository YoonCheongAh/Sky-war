/* ─────────────────────────────────────────────
   Sky War: vẽ trợ thủ (drone) lên canvas và cách chúng bay kèm máy bay chính trong trận.
   Dáng và màu ở skyWarDroneShapes.js.
───────────────────────────────────────────── */
import { fromRows, cached, makeCanvas } from "./skyWarSprites.js";
import { droneRows, droneColors, droneOffset, droneEdge, keepOffset, DRONE_GAP } from "./skyWarDroneShapes.js";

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
   Đội hình ở skyWarDroneShapes.js (droneOffset): hai bên máy bay theo màn hình, không chui lên tên / thanh máu,
   không chạm thân. Drone bám theo KHOẢNG LỆCH so với máy bay (không đuổi theo vị trí tuyệt đối), nên bay nhanh
   cũng không tụt lại đè lên máy bay; khoảng lệch đổi mượt khi máy bay quay đầu. */
const SIZE = 26;

/** Cập nhật vị trí drone. owners = [{ key, p: {x,y,a}, helpers: [helper] }]; book giữ trạng thái giữa các khung */
export function stepDrones(book, owners, dt, t, w = 1280) {
  const live = new Set();
  const k = 1 - Math.exp(-6 * dt);
  for (const { key, p, helpers } of owners) {
    live.add(key);
    const list = book[key] ?? (book[key] = []);
    list.length = Math.min(list.length, helpers.length);
    list.edge = droneEdge(p.x, w, list.edge);
    // đổi phía thì vòng qua dưới máy bay; gần mép trên thì nhãn tên nằm dưới nên vòng qua trên
    const via = p.y < 78 ? -1 : 1;
    helpers.forEach((h, i) => {
      const goal = droneOffset(i, p.a, t, list.edge, helpers.length);
      let d = list[i];
      if (!d || d.h !== h) d = list[i] = { h, ox: goal.x, oy: goal.y, a: p.a };
      d.ox += (goal.x - d.ox) * k;
      d.oy += (goal.y - d.oy) * k;
      // đang chuyển phía (sát mép) thì cho đi vòng qua dưới máy bay, vẫn giữ khoảng cách tới thân
      const o = Math.sign(d.ox) === goal.side ? keepOffset({ x: d.ox, y: d.oy }, goal.side) : { x: d.ox, y: via * Math.max(via * d.oy, Math.sqrt(Math.max(0, (DRONE_GAP + 8) ** 2 - d.ox ** 2))) };
      d.ox = o.x;
      d.oy = o.y;
      d.x = p.x + d.ox;
      d.y = p.y + d.oy;
      let da = p.a - d.a;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      d.a += da * Math.min(1, 9 * dt);
    });
  }
  for (const key of Object.keys(book)) if (!live.has(key)) delete book[key];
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
