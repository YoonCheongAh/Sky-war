/* ─────────────────────────────────────────────
   Đấu thường: tổ bay, ghép tự do và thưởng sau trận ghép (dùng chung trình duyệt + máy chủ, thuần để test được).

   Tổ bay: 1–4 người, chủ tổ chọn chế độ rồi tìm trận. Cả tổ vào hàng chờ như một "vé" (ticket).
     "team" — 2 đấu 2: tổ 1–2 người ghép với người khác thành hai phe 2 người (tổ 2 người luôn chung phe);
              tổ đủ 4 người thì đánh luôn với nhau; tổ 3 người bị khoá (không chia được).
     "solo" — đấu đơn (mỗi người một phe, tối đa 4): đủ 4 người thì đánh; chờ lâu mà có ≥ 2 người thì đánh luôn.
   Chỉ trận ghép mới có thưởng (phòng tuỳ chọn tự rủ người vào được nên không thưởng, tránh cày bằng tài khoản phụ).
───────────────────────────────────────────── */

export const MM_FULL = 4;            // một trận ghép tối đa 4 người
export const PARTY_MAX = 4;
export const MM_WAIT_MS = 45_000;    // đấu đơn: người chờ lâu nhất quá chừng này mà có ≥ 2 người thì đánh luôn
export const MM_WINS = 5;            // mọi chế độ: thắng 5 ván là vô địch
export const PVP_CAP = 10;           // số trận ghép có thưởng mỗi ngày (giờ VN)
export const PARTY_BONUS = 0.15;     // đánh cùng bạn trong tổ: +15% vàng và EXP
export const MM_MODES = ["team", "solo"];

/** Thưởng một trận ghép: thắng / thua + hạ địch (tối đa 5 mạng tính thưởng), đi cùng tổ +15% */
export function pvpReward({ won = false, kills = 0, party = false } = {}) {
  const k = Math.max(0, Math.min(5, Math.floor(kills) || 0));
  const m = party ? 1 + PARTY_BONUS : 1;
  return { gold: Math.round(((won ? 60 : 20) + 4 * k) * m), exp: Math.round(((won ? 60 : 30) + 4 * k) * m) };
}

/** Tổ này có tìm được trận ở chế độ này không: null = được, chuỗi = lý do bị khoá */
export function modeLock(mode, size) {
  if (!MM_MODES.includes(mode)) return "Không có chế độ này.";
  if (size < 1 || size > PARTY_MAX) return `Tổ bay tối đa ${PARTY_MAX} người.`;
  if (mode === "team" && size === 3) return "Tổ 3 người không chia đều được 2 đấu 2: thêm 1 người cho đủ 4 hoặc bớt 1 người.";
  return null;
}

/**
 * 2 đấu 2 từ hàng chờ (vé xếp theo thời gian vào, mỗi vé { size }).
 * Trả về { take: [chỉ số vé], sides: [[chỉ số vé phe 1], [chỉ số vé phe 2]] } hoặc null nếu chưa đủ.
 * Vé 4 người: đánh luôn, sides = null (chia phe ngẫu nhiên trong tổ).
 */
export function teamMatch(tickets) {
  const full = tickets.findIndex(t => t.size === 4);
  if (full >= 0) return { take: [full], sides: null };
  const sides = [];
  let single = -1;
  for (let i = 0; i < tickets.length && sides.length < 2; i++) {
    const s = tickets[i].size;
    if (s === 2) sides.push([i]);
    else if (s === 1) {
      if (single < 0) single = i;
      else { sides.push([single, i]); single = -1; }
    }
  }
  if (sides.length < 2) return null;
  return { take: sides.flat().sort((a, b) => a - b), sides };
}

/** Đấu đơn: lấy vé theo thứ tự cho tới tối đa 4 người; đủ 4 thì đánh, chờ lâu mà ≥ 2 người cũng đánh. Trả về [chỉ số vé] hoặc null */
export function soloMatch(tickets, oldestWaitMs) {
  const take = [];
  let n = 0;
  for (let i = 0; i < tickets.length; i++) {
    if (n + tickets[i].size > MM_FULL) continue;
    take.push(i);
    n += tickets[i].size;
    if (n === MM_FULL) return take;
  }
  return n >= 2 && oldestWaitMs >= MM_WAIT_MS ? take : null;
}
