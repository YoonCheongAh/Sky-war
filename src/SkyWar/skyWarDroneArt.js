/* ─────────────────────────────────────────────
   Sky War: vẽ trợ thủ (drone) lên canvas và cách chúng bay kèm máy bay chính trong trận.
   Dáng và màu ở skyWarDroneShapes.js.
───────────────────────────────────────────── */
import { fromRows, cached, makeCanvas } from "./skyWarSprites.js";
import { droneRows, droneColors } from "./skyWarDroneShapes.js";

export { DRONE_ROWS, droneRows, droneColors, stepDrones } from "./skyWarDroneShapes.js";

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
