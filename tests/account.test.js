import test from "node:test";
import assert from "node:assert/strict";
import { newRecovery, recoveryHash } from "../server/src/auth.js";
import { cleanError } from "../server/src/errors.js";

test("mã khôi phục: đúng dạng, không lẫn ký tự dễ nhầm, gõ thường hay thiếu gạch vẫn nhận", () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const c = newRecovery();
    assert.match(c, /^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    assert.doesNotMatch(c, /[OILBSZ]/);
    seen.add(c);
  }
  assert.equal(seen.size, 200);
  const c = newRecovery();
  assert.equal(recoveryHash(c), recoveryHash(` ${c.toLowerCase().replaceAll("-", " ")} `));
  assert.notEqual(recoveryHash(c), recoveryHash(newRecovery()));
  for (const bad of ["", null, undefined, "ABCD", {}, "A".repeat(13)]) assert.equal(recoveryHash(bad), null);
});

test("báo cáo lỗi: gộp lỗi giống nhau, che vé / email / chuỗi kết nối, cắt ngắn", () => {
  const a = cleanError({ msg: "phòng 12 hỏng", stack: "Error\n at x (a.js:1:2)" }), b = cleanError({ msg: "phòng 99 hỏng", stack: "Error\n at x (a.js:1:2)" });
  assert.equal(a.key, b.key);
  assert.notEqual(a.key, cleanError({ msg: "phòng 12 hỏng", stack: "Error\n at y (b.js:1:2)" }).key);
  assert.notEqual(a.key, cleanError({ msg: "phòng 12 hỏng", stack: "Error\n at x (a.js:1:2)" }, "server").key);
  const m = cleanError({ msg: "ai.do@vidu.com mongodb+srv://u:p@h/x eyJabc.def-1.ghi_2", stack: "s".repeat(9000), ua: "u".repeat(900) });
  assert.equal(m.msg, "[email] [db] [vé]");
  assert.ok(m.stack.length <= 2000 && m.ua.length <= 200);
  for (const bad of [null, {}, { msg: "  " }, { msg: 5 }]) assert.equal(cleanError(bad), null);
});
