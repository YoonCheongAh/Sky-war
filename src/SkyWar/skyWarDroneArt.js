/* ─────────────────────────────────────────────
   Sky War: vẽ trợ thủ (drone) lên canvas và cách chúng bay kèm máy bay chính trong trận.
   Dáng (3 đời theo cấp) và màu ở skyWarDroneShapes.js. Đời 3 có lõi sáng nhịp, quầng sáng và lửa đuôi riêng.
───────────────────────────────────────────── */
import { fromRows, cached, makeCanvas } from "./skyWarSprites.js";
import { droneRows, droneColors } from "./skyWarDroneShapes.js";

export { DRONE_ROWS, droneRows, droneColors, droneOf, stepDrones } from "./skyWarDroneShapes.js";

const keyOf = helper => `drone-${helper.id}-${helper.tier ?? 1}`;
const img = (helper, blink = false) => fromRows(keyOf(helper) + (blink ? "b" : ""), droneRows(helper), droneColors(helper, blink));
const flat = (helper, tag, color) => cached(`${keyOf(helper)}-${tag}`, () => {
  const src = img(helper);
  const [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
});
const shadow = helper => flat(helper, "sh", "#141830");
const PX = 2; // mỗi điểm ảnh của drone = 2 px trên màn trận
/** Quầng 1 điểm ảnh quanh drone đời 3, màu sáng của chính nó */
const aura = helper => cached(`${keyOf(helper)}-au`, () => {
  const src = flat(helper, "gl", droneColors(helper).l);
  const [c, g] = makeCanvas(src.width + 2, src.height + 2);
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(src, x, y);
  return c;
});

/* ── Bay kèm trong trận ──
   Đội hình ở skyWarDroneShapes.js (droneOffset): hai bên máy bay theo màn hình, không chui lên tên / thanh máu,
   không chạm thân. Drone bám theo KHOẢNG LỆCH so với máy bay (không đuổi theo vị trí tuyệt đối), nên bay nhanh
   cũng không tụt lại đè lên máy bay; khoảng lệch đổi mượt khi máy bay quay đầu. */
function blit(g, im, x, y, a, flame = 0, flameColor) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(a + Math.PI / 2);
  const w = im.width * PX, h = im.height * PX;
  if (flame) { // lửa đuôi: hai lớp, dài ngắn theo nhịp
    g.fillStyle = flameColor;
    g.fillRect(-PX * 1.5, h / 2 - PX, PX * 3, PX * (1 + flame));
    g.fillStyle = "#fff6cc";
    g.fillRect(-PX / 2, h / 2 - PX, PX, PX * flame);
  }
  g.drawImage(im, -w / 2, -h / 2, w, h);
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
export function drawDrones(g, book, alphaOf, now = performance.now()) {
  for (const [key, list] of Object.entries(book)) {
    const al = alphaOf(key);
    if (al <= 0) continue;
    for (const [i, d] of list.entries()) {
      if (d.h.tier !== 3) { g.globalAlpha = al; blit(g, img(d.h), d.x, d.y, d.a); continue; }
      const beat = now / 260 + i * 1.7;
      g.globalAlpha = al * (0.35 + 0.25 * Math.sin(beat));
      blit(g, aura(d.h), d.x, d.y, d.a);
      g.globalAlpha = al;
      blit(g, img(d.h, Math.sin(beat) > 0.55), d.x, d.y, d.a, 1 + (Math.floor(now / 70 + i) % 3), droneColors(d.h).e);
    }
  }
  g.globalAlpha = 1;
}
