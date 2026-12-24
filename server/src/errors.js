/* ─────────────────────────────────────────────
   Sky War: nhật ký lỗi (trình duyệt và máy chủ), collection `errors`.

   Lỗi giống nhau gộp một dòng (đếm số lần), tự xoá sau 30 ngày không gặp lại (chỉ mục TTL trong db.js).
   Không lưu tên, email, IP hay vé đăng nhập. Chỉ tài khoản admin đọc được (GET /errors).
   Có trần số lỗi mới mỗi giờ để không ai gửi rác làm đầy cơ sở dữ liệu.
───────────────────────────────────────────── */
import { createHash } from "node:crypto";
import { errors } from "./db.js";

const HOUR = 3_600_000;
const NEW_PER_HOUR = 60;    // số loại lỗi mới tối đa mỗi giờ
const WRITES_PER_MIN = 60;  // tổng số lần ghi mỗi phút

/** Che vé, chuỗi kết nối, email lỡ lọt vào câu báo lỗi */
const hide = s => s
  .replace(/mongodb(\+srv)?:\/\/\S+/gi, "[db]")
  .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[vé]")
  .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]");
const cut = (v, n) => hide(typeof v === "string" ? v : "").slice(0, n);

/** Dữ liệu trình duyệt gửi lên → bản ghi sạch, hoặc null nếu không có gì đáng lưu */
export function cleanError(b, side = "web") {
  const msg = cut(b?.msg, 300).trim();
  if (!msg) return null;
  const stack = cut(b.stack, 2000);
  const at = stack.split("\n").map(l => l.trim()).find(l => /^at |@/.test(l)) ?? "";
  // bỏ số trong câu báo để "phòng 12" và "phòng 13" là một lỗi
  const key = createHash("sha256").update(`${side}|${msg.replace(/\d+/g, "#")}|${at}`).digest("hex").slice(0, 24);
  return { key, side, msg, stack, where: cut(b.where, 60), ver: cut(b.ver, 20), ua: cut(b.ua, 200) };
}

let hour = { at: 0, n: 0 }, minute = { at: 0, n: 0 };
export async function saveError(rec, now = Date.now()) {
  const c = errors();
  if (!rec || !c) return false;
  if (now - minute.at > 60_000) minute = { at: now, n: 0 };
  if (++minute.n > WRITES_PER_MIN) return false;
  if (now - hour.at > HOUR) hour = { at: now, n: 0 };
  const { key, ...rest } = rec, last = new Date(now);
  const old = await c.updateOne({ _id: key }, { $set: { ...rest, last }, $inc: { n: 1 } });
  if (old.matchedCount) return true;
  if (++hour.n > NEW_PER_HOUR) return false;
  await c.updateOne({ _id: key }, { $set: { ...rest, last }, $inc: { n: 1 }, $setOnInsert: { first: last } }, { upsert: true });
  return true;
}

/** Lỗi ở máy chủ: in ra log như cũ và lưu lại. Không bao giờ ném lỗi */
export function logError(where, e) {
  console.error(`[${where}]`, e);
  return saveError(cleanError({ msg: String(e?.message ?? e), stack: e?.stack, where }, "server")).catch(() => false);
}

/** 50 lỗi gần nhất, mới trước */
export async function recentErrors() {
  const c = errors();
  if (!c) return [];
  return (await c.find().sort({ last: -1 }).limit(50).toArray()).map(({ _id, ...e }) => ({ id: _id, ...e }));
}
