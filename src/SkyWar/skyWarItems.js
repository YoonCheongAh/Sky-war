/* ─────────────────────────────────────────────
   Sky War: quầy "Vật phẩm" trong Cửa hàng (thuần, dùng chung trình duyệt + máy chủ + test).

   Đồ dùng một lần, mua bằng vàng, không đổi sức mạnh trong trận:
     exp2    thẻ nhân đôi EXP 1 giờ (mua thêm thì cộng giờ, tối đa BOOST_MAX)
     scrap   thùng sắt vụn: mảnh sắt nâng máy bay, giới hạn mỗi ngày
     shard   mảnh trợ thủ, giới hạn mỗi ngày (vẫn hiếm: chủ yếu nhặt ở ải)
     rename  thẻ đổi tên phi công
   Mỗi món có thể giới hạn theo ngày (day) và theo tuần (week, tuần bắt đầu 0h thứ Hai giờ VN).
   Tài khoản: boost { exp: hết hạn (ms) }, shopDay { day, n: { id: số } } và shopWeek { wk, n: { id: số } }.
   Giá quy đổi: sắt ~15 vàng/mảnh (một ải giữa chương 1 rơi ~25 sắt), mảnh trợ thủ 1.000 vàng.
───────────────────────────────────────────── */
import { vnWeek } from "./skyWarGuild.js";

export const BOOST_HOUR = 60 * 60 * 1000;
export const BOOST_MAX = 3 * BOOST_HOUR;

export const ITEMS = [
  { id: "exp2", name: "Thẻ nhân đôi EXP", gold: 500, week: 10, note: "Gấp đôi EXP từ trận ghép, ải viễn chinh và nhiệm vụ trong 1 giờ. Mua thêm thì cộng dồn, tối đa 3 giờ." },
  { id: "scrap", name: "Thùng sắt vụn", gold: 300, day: 5, week: 20, give: { scrap: 20 }, note: "20 mảnh sắt để nâng máy bay ở Xưởng." },
  { id: "shard", name: "Mảnh trợ thủ", gold: 1000, day: 2, week: 6, give: { shards: 1 }, note: "1 mảnh trợ thủ để nâng cấp trợ thủ." },
  { id: "rename", name: "Thẻ đổi tên", gold: 2000, week: 1, note: "Đổi tên phi công. Tên mới không được trùng ai." },
];
export const itemOf = id => ITEMS.find(x => x.id === id) ?? null;

/** Thẻ EXP còn bao lâu (ms) */
export const boostLeft = (u, now = Date.now()) => Math.max(0, (u?.boost?.exp ?? 0) - now);
export const expMul = (u, now = Date.now()) => (boostLeft(u, now) > 0 ? 2 : 1);
/** Hạn mới sau khi mua một thẻ; null = đã gần đầy, không mua thêm được */
export function nextBoost(until, now = Date.now()) {
  const from = Math.max(until ?? 0, now);
  if (from + BOOST_HOUR > now + BOOST_MAX) return null;
  return from + BOOST_HOUR;
}

/** Số đã mua hôm nay / tuần này của từng món (giờ VN) */
export const boughtToday = (u, day) => (u?.shopDay?.day === day ? { ...u.shopDay.n } : {});
export const boughtWeek = (u, wk) => (u?.shopWeek?.wk === wk ? { ...u.shopWeek.n } : {});
/** Còn mua được bao nhiêu hôm nay (Infinity nếu không giới hạn ngày) */
export const leftToday = (item, bought) => (item.day ? Math.max(0, item.day - (bought?.[item.id] ?? 0)) : Infinity);
/** Còn mua được bao nhiêu tuần này */
export const leftWeek = (item, bought) => (item.week ? Math.max(0, item.week - (bought?.[item.id] ?? 0)) : Infinity);
/** Bản gửi trình duyệt: đã mua hôm nay / tuần này */
export const boughtOf = (u, day, ms = Date.now()) => ({ day: boughtToday(u, day), week: boughtWeek(u, vnWeek(ms)) });
export { vnWeek };
