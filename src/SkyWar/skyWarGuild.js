/* ─────────────────────────────────────────────
   Sky War: bang hội (thuần, dùng chung trình duyệt + máy chủ + test).

   Lập bang cần GUILD_LV + GUILD_COST vàng, tối đa GUILD_MAX người.
   Chức vụ: chủ bang (1), phó bang (tối đa VICE_MAX), thành viên.
   Điểm bang tính theo tuần (giờ VN, tuần bắt đầu thứ Hai): thành viên đánh trận ghép, qua ải,
   nhận nhiệm vụ ngày thì cộng cho bang đang ở. Rời bang thì điểm đã góp ở lại bang cũ.
───────────────────────────────────────────── */
export const GUILD_LV = 10;
export const GUILD_COST = 2000;
export const GUILD_MAX = 20;
export const VICE_MAX = 3;
export const APPS_MAX = 30;
export const NOTE_MAX = 80;
export const GCHAT_KEEP = 50;

export const ROLE_NAME = { lead: "Chủ bang", vice: "Phó bang", mem: "Thành viên" };

/** Điểm bang mỗi lần */
export const GUILD_PTS = { play: 2, win: 3, stage: 3, coop: 2, quest: 5, chest: 10 };

/** Tên bang: 3–16 ký tự, chữ (có dấu), số, khoảng trắng đơn. Trả về tên đã gọn hoặc null */
export function cleanGuildName(v) {
  const s = String(v ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (s.length < 3 || s.length > 16) return null;
  if (!/^[\p{L}\p{N} ]+$/u.test(s)) return null;
  return s;
}
export const guildKey = name => String(name ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

export function cleanNote(v) {
  // eslint-disable-next-line no-control-regex
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
}

/** Số tuần (giờ VN), tuần mới bắt đầu 0h thứ Hai. 1/1/1970 là thứ Năm nên lệch 3 ngày */
export const vnWeek = (ms = Date.now()) => Math.floor((Math.floor((ms + 7 * 3600 * 1000) / 86400000) + 3) / 7);
/** Thứ Hai 0h (giờ VN) của tuần sau, tính bằng ms: để hiện "còn N ngày" */
export const weekEndsAt = (ms = Date.now()) => (vnWeek(ms) + 1) * 7 * 86400000 - 3 * 86400000 - 7 * 3600 * 1000;

/** Điểm tuần này từ bản ghi { wk, n } */
export const weekPts = (p, ms = Date.now()) => (p?.wk === vnWeek(ms) ? p.n ?? 0 : 0);

/** Chức vụ của uid trong bang g ({ lead, vice: [], members: [] }, id dạng chuỗi hoặc ObjectId) */
export function roleIn(g, uid) {
  const id = String(uid);
  if (String(g?.lead) === id) return "lead";
  if ((g?.vice ?? []).some(v => String(v) === id)) return "vice";
  if ((g?.members ?? []).some(v => String(v) === id)) return "mem";
  return null;
}
/** Ai được làm gì: duyệt đơn (chủ + phó), đuổi (chủ đuổi mọi người, phó chỉ đuổi thành viên), đổi chức / sửa bang (chủ) */
export const canReview = r => r === "lead" || r === "vice";
export const canKick = (me, them) => (me === "lead" && them !== "lead") || (me === "vice" && them === "mem");
export const canManage = r => r === "lead";

/** Chủ bang rời đi: nhường cho phó bang đầu tiên, không có thì thành viên vào sớm nhất. null = bang trống */
export function nextLead(g) {
  const lead = String(g.lead);
  const vice = (g.vice ?? []).map(String).find(v => v !== lead);
  if (vice) return vice;
  return (g.members ?? []).map(String).find(v => v !== lead) ?? null;
}
