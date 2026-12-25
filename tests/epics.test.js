import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { inflateSync } from "node:zlib";
import { SKINS, EPICS, EPIC_IDS, EPIC_PX, EPIC_CELL, EPIC_COLS } from "../src/SkyWar/skyWarCosmetics.js";
import { epicGrid, epicSheet } from "../src/SkyWar/skyWarEpicArt.js";

/** Bề rộng, bề dài của hình (điểm ảnh) và tập điểm có màu */
function shape(id, kind) {
  const { px, w } = epicGrid(id, kind, 0), on = new Set();
  let x0 = w, x1 = -1, y0 = w, y1 = -1;
  px.forEach((c, i) => {
    if (!c) return;
    const x = i % w, y = Math.floor(i / w);
    on.add(i);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  });
  return { on, wide: x1 - x0 + 1, long: y1 - y0 + 1 };
}

test("chỉ trang phục sử thi có hình riêng, bộ sử thi nào cũng có", () => {
  assert.deepEqual([...EPIC_IDS].sort(), SKINS.filter(x => x.rarity === "epic").map(x => x.id).sort());
  for (const id of EPIC_IDS) assert.ok(EPICS[id].frames <= EPIC_COLS, id);
});

test("hình sử thi gần cỡ máy bay thường (rộng 57–64): không to quá vùng trúng đạn", () => {
  for (const id of EPIC_IDS) for (let k = 0; k < 3; k++) {
    const { wide, long } = shape(id, k);
    assert.ok(wide * EPIC_CELL >= 57 && wide * EPIC_CELL <= 70, `${id} ${k} rộng ${wide * EPIC_CELL}`);
    assert.ok(long * EPIC_CELL <= 66, `${id} ${k} dài ${long * EPIC_CELL}`);
  }
});

test("ba kiểu máy bay của một bộ phải khác dáng rõ", () => {
  for (const id of EPIC_IDS) {
    const s = [0, 1, 2].map(k => shape(id, k).on);
    for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) {
      const both = [...s[a]].filter(i => s[b].has(i)).length, all = s[a].size + s[b].size - both;
      assert.ok(both / all < 0.8, `${id}: kiểu ${a} và ${b} giống nhau ${Math.round((both / all) * 100)}%`);
    }
    assert.ok(s[0].size > s[1].size * 1.15, `${id}: hạng nặng phải dày hơn cân bằng`);
  }
});

test("ảnh xuất sẵn khớp với mã vẽ (sửa hình thì chạy lại tools/bake-epics.mjs)", () => {
  const png = readFileSync(new URL("../src/SkyWar/assets/epics.png", import.meta.url));
  const { w, h, data } = epicSheet();
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h]);
  const idat = [];
  for (let i = 8; i < png.length;) {
    const n = png.readUInt32BE(i);
    if (png.toString("latin1", i + 4, i + 8) === "IDAT") idat.push(png.subarray(i + 8, i + 8 + n));
    i += n + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), row = w * 4 + 1;
  for (let y = 0; y < h; y++) {
    assert.ok(raw.subarray(y * row + 1, (y + 1) * row).equals(Buffer.from(data.buffer, y * w * 4, w * 4)), `dòng ${y} khác`);
  }
  assert.equal(EPIC_PX * EPIC_COLS, w);
});
