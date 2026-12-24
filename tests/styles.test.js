/* CSS của game là chuỗi ghép từ nhiều file vào chung một thẻ <style>: tên hiệu ứng trùng nhau thì cái sau đè cái trước
   (lỗi cũ: vệt sáng nút mua dùng nhầm hiệu ứng quay của radar), tên hiệu ứng gõ sai thì im lặng không chạy. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const files = readdirSync("src/SkyWar", { recursive: true }).map(f => String(f).replaceAll("\\", "/")).filter(f => /(Styles|Theme|fontRoles)\.js$/.test(f));
const css = files.map(f => readFileSync(`src/SkyWar/${f}`, "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
const frames = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]);

test("không có hai hiệu ứng CSS trùng tên", () => {
  assert.ok(files.length >= 6 && frames.length > 20);
  assert.deepEqual(frames.filter((k, i) => frames.indexOf(k) !== i), []);
});

test("hiệu ứng nào được gọi cũng có định nghĩa", () => {
  const used = [...css.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g)].flatMap(m => m[1].match(/\bsw[A-Z]\w*/g) ?? []);
  assert.deepEqual([...new Set(used)].filter(k => !frames.includes(k)), []);
});
