/* ─────────────────────────────────────────────
   Sky War: hồ sơ phi công (thuần, dùng chung client + server, có test tests/profile.test.js).
   Khung chân dung mở khoá theo hạng / thành tích. Server kiểm điều kiện khi đổi khung (POST /me/frame),
   client dùng cùng hàm để hiện khung nào đã mở, khung nào còn thiếu gì.
   Mọi hàm nhận "hồ sơ" dạng publicUser / publicProfile: { level, stats, rank: { r1, r2 }, exped: { cleared } }.
───────────────────────────────────────────── */
import { RANK_MODES, TIERS, rankRec } from "./skyWarRank.js";

/** Điểm rank cao nhất từng đạt, xét cả hai chế độ (chỉ tính chế độ đã đánh) */
export const bestRating = p => Math.max(0, ...RANK_MODES.map(m => rankRec(p?.rank?.[m])).filter(r => r.n > 0).map(r => r.best));
const tierMin = id => TIERS.find(t => t.id === id).min;
const shotsAll = p => RANK_MODES.reduce((n, m) => n + rankRec(p?.rank?.[m]).shots, 0);
const hitsAll = p => RANK_MODES.reduce((n, m) => n + rankRec(p?.rank?.[m]).hits, 0);

/* màu: a = viền ngoài, b = viền trong, c = góc (đinh tán / đá quý) */
export const FRAMES = [
  { id: "basic", name: "Mặc định", need: "Có sẵn", a: "#1a1e2e", b: "#5d6892", c: "#8f9bc4", ok: () => true },
  { id: "wing", name: "Cánh đồng", need: "Cấp 10", a: "#5a3a1e", b: "#c97a3a", c: "#ffd29a", ok: p => (p?.level ?? 1) >= 10 },
  { id: "fort", name: "Phá pháo đài", need: "Qua chương 1 (ải 10)", a: "#3b2a1a", b: "#de4b1e", c: "#ffbd20", ok: p => (p?.exped?.cleared ?? 0) >= 10 },
  { id: "storm", name: "Mắt bão", need: "Qua chương 2 (ải 20)", a: "#1b2a4a", b: "#45a8ff", c: "#e8f6ff", ok: p => (p?.exped?.cleared ?? 0) >= 20 },
  { id: "core", name: "Lõi máy", need: "Qua chương 3 (ải 30)", a: "#12222c", b: "#4fe8d2", c: "#ff5a6e", ok: p => (p?.exped?.cleared ?? 0) >= 30 },
  { id: "ace", name: "Át chủ bài", need: "Hạ 200 mạng (đấu người)", a: "#3a1420", b: "#e0435c", c: "#ffd0d8", ok: p => (p?.stats?.kills ?? 0) >= 200 },
  { id: "hawk", name: "Mắt diều hâu", need: "Chính xác ≥ 35% sau 500 phát rank", a: "#163322", b: "#3fcf6e", c: "#d8ffe4", ok: p => shotsAll(p) >= 500 && hitsAll(p) / shotsAll(p) >= 0.35 },
  { id: "silver", name: "Hạng Bạc", need: "Đạt Bạc ở rank", a: "#2c3140", b: "#c3cad8", c: "#ffffff", ok: p => bestRating(p) >= tierMin("silver") },
  { id: "gold", name: "Hạng Vàng", need: "Đạt Vàng ở rank", a: "#4a3300", b: "#ffbd20", c: "#fff3c4", ok: p => bestRating(p) >= tierMin("gold") },
  { id: "plat", name: "Hạng Bạch kim", need: "Đạt Bạch kim ở rank", a: "#123c3c", b: "#4fe0d0", c: "#e0fffb", ok: p => bestRating(p) >= tierMin("plat") },
  { id: "diamond", name: "Hạng Kim cương", need: "Đạt Kim cương ở rank", a: "#1d1a4a", b: "#8f7bff", c: "#e6e0ff", ok: p => bestRating(p) >= tierMin("diamond") },
  { id: "master", name: "Cao thủ", need: "Đạt Cao thủ ở rank", a: "#3a0d3a", b: "#ff5fc8", c: "#ffe39a", ok: p => bestRating(p) >= tierMin("master") },
];
export const frameOf = id => FRAMES.find(f => f.id === id) ?? FRAMES[0];
/** Khung đã mở với hồ sơ này (tài khoản admin mở hết, xem server/src/admin.js) */
export const frameOpen = (f, p) => !!p?.admin || f.ok(p);
/** Khung đang đeo; khung đã chọn mà không còn đủ điều kiện (không xảy ra, điểm cao nhất không giảm) thì về mặc định */
export const wornFrame = p => { const f = frameOf(p?.frame); return frameOpen(f, p) ? f : FRAMES[0]; };
export const unlockedFrames = p => FRAMES.filter(f => frameOpen(f, p));

/** Màu huy hiệu theo bậc rank (dùng cho icon khiên ở sảnh, bảng xếp hạng, hồ sơ) */
export const TIER_COLORS = {
  none: ["#5d6892", "#8f9bc4"], bronze: ["#8a4f24", "#d4894a"], silver: ["#7b8496", "#dde3ee"], gold: ["#b07a00", "#ffd04a"],
  plat: ["#1f8a86", "#6ff0e0"], diamond: ["#4b3fb0", "#a99bff"], master: ["#a8237e", "#ff7fd6"],
};
