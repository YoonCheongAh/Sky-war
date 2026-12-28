/* ─────────────────────────────────────────────
   Sky War: tài khoản admin (mở khoá mọi thứ để thử game).

   Ai là admin do biến môi trường ADMIN_USERS quyết định: danh sách ngăn bằng dấu phẩy, mỗi mục là
   tên đăng nhập, Gmail hoặc mã tài khoản. Không ghi tên/Gmail admin vào code (repo công khai).
   Không có lệnh nào để trình duyệt tự xin làm admin.

   Mỗi lần admin đăng nhập hoặc tải lại tài khoản (GET /me), máy chủ nạp lại:
     cấp phi công tối đa, mọi ải đã qua, mọi trợ thủ cấp tối đa, 3 kiểu máy bay cấp tối đa,
     mọi trang phục, vàng / mảnh sắt / mảnh trợ thủ / đồ Vòng nâng cấp đầy kho (tiêu bớt thì lần sau nạp lại).
   Tài khoản lưu cờ admin: true (để bảng xếp hạng bỏ qua, khung chân dung mở hết);
   bị gỡ khỏi ADMIN_USERS thì cờ bị xoá ở lần tải tài khoản kế tiếp, đồ đã nạp vẫn giữ.
───────────────────────────────────────────── */
import { MAX_LEVEL } from "../../src/SkyWar/skyWarProgress.js";
import { HELPERS, HELPER_MAX_LV } from "../../src/SkyWar/skyWarHelpers.js";
import { PLANE_MAX_LV } from "../../src/SkyWar/skyWarHangar.js";
import { KINDS } from "../../src/SkyWar/skyWarTeams.js";
import { COS_IDS } from "../../src/SkyWar/skyWarCosmetics.js";
import { STAGES } from "../../src/SkyWar/skyWarExpedition.js";

export const ADMIN_STOCK = { gold: 9_999_999, scrap: 99_999, shards: 9_999, cores: 999, chips: 99, safes: 99 };

const adminList = () => String(process.env.ADMIN_USERS ?? "")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

/** Tài khoản này có trong ADMIN_USERS không (so tên đăng nhập, Gmail, mã tài khoản) */
export function isAdmin(u) {
  if (!u?._id) return false;
  const list = adminList();
  if (!list.length) return false;
  const keys = [u.username, u.email, String(u._id)].filter(Boolean).map(s => String(s).toLowerCase());
  return keys.some(k => list.includes(k));
}

/** Lệnh cập nhật mở khoá mọi thứ (thuần, có test). $max: không hạ thứ đang cao hơn */
export function unlockAllUpdate() {
  return {
    $max: {
      ...ADMIN_STOCK,
      level: MAX_LEVEL,
      "exped.cleared": STAGES.length,
      ...Object.fromEntries(HELPERS.map(h => [`helpers.${h.id}`, HELPER_MAX_LV])),
    },
    $set: { admin: true, planes: KINDS.map(() => PLANE_MAX_LV) },
    $addToSet: { cosOwn: { $each: COS_IDS } },
  };
}

/** Gọi khi đăng nhập / tải tài khoản: admin thì nạp đầy, hết là admin thì gỡ cờ. Trả tài khoản mới nhất */
export async function syncAdmin(col, u) {
  if (!u?._id) return u;
  if (isAdmin(u)) {
    return (await col.findOneAndUpdate({ _id: u._id }, unlockAllUpdate(), { returnDocument: "after" })) ?? u;
  }
  if (u.admin) {
    return (await col.findOneAndUpdate({ _id: u._id }, { $unset: { admin: "" } }, { returnDocument: "after" })) ?? u;
  }
  return u;
}
