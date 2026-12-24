/* Worker dựng địa hình + sóng của bản đồ, gửi về dưới dạng ảnh (skyWarPrebuild.js) */
import { loadSprites, paintOnCpu } from "./skyWarSprites";
import { mapLayer } from "./skyWarEngine";
import { foamFrames } from "./skyWarAmbient";
import { getMap } from "./skyWarMaps";
import { HUB_MAP } from "./hub/hubMap";

paintOnCpu();
const sprites = loadSprites();

async function build(job) {
  await sprites;
  const map = job === "hub" ? HUB_MAP : getMap(job), { canvas, land, dist } = mapLayer(map);
  const foam = await Promise.all(foamFrames(map, { land, dist }).map(c => createImageBitmap(c)));
  return [[`map-${map.id}`, { canvas: await createImageBitmap(canvas), land, dist }], [`foam-${map.id}`, foam]];
}

self.onmessage = async ({ data: job }) => {
  try {
    const list = await build(job);
    const move = list.flatMap(([, v]) => (Array.isArray(v) ? v : [v.canvas ?? v]));
    self.postMessage({ job, list }, move);
  } catch { self.postMessage({ job, list: [] }); } // lỗi thì luồng chính tự dựng
};
