/* Xuất hình trang phục sử thi: node tools/bake-epics.mjs → src/SkyWar/assets/epics.png
   Hàng = bộ × kiểu máy bay (thứ tự EPIC_IDS), cột = khung hình. Chạy lại mỗi khi sửa skyWarEpicArt.js. */
import { writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { epicSheet } from "../src/SkyWar/skyWarEpicArt.js";

const { w, h, data } = epicSheet();
const raw = Buffer.alloc((w * 4 + 1) * h); // mỗi dòng: 1 byte kiểu lọc (0) + điểm ảnh RGBA
for (let y = 0; y < h; y++) raw.set(data.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
const chunk = (type, body) => {
  const head = Buffer.from(type), out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  head.copy(out, 4);
  body.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([head, body])), body.length + 8);
  return out;
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(w, 0);
ihdr.writeUInt32BE(h, 4);
ihdr.set([8, 6, 0, 0, 0], 8); // 8 bit, RGBA
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
writeFileSync(new URL("../src/SkyWar/assets/epics.png", import.meta.url), png);
console.log(`epics.png ${w}×${h}, ${Math.round(png.length / 1024)} KB`);
