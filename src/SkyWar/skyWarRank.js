/* ─────────────────────────────────────────────
   Sky War: đấu rank (thuần, dùng chung client + server, có test tests/rank.test.js).
   - Hai bảng điểm riêng: "r1" (1 đấu 1, chỉ đi một mình) và "r2" (2 đấu 2, đi một mình hoặc tổ 2 người).
   - Điểm Elo bắt đầu 1000. 10 trận đầu (định vị) K = 40, sau đó K = 24.
     2 đấu 2 lấy điểm trung bình phe để tính kỳ vọng, cả phe cùng cộng/trừ một lượng.
   - Ghép theo điểm: lúc đầu chỉ ghép người lệch ≤ 150 điểm, chờ càng lâu khoảng cho phép càng rộng (tối đa 600).
   - Đồ (cấp máy bay, trợ thủ) vẫn có tác dụng: người dùng chọn, vì ghép theo điểm nên đồ mạnh sẽ tự lên điểm cao hơn.
   - Bỏ trận (thoát giữa chừng) luôn tính thua.
───────────────────────────────────────────── */
export const RANK_MODES = ["r1", "r2"];
export const RANK_NAME = { r1: "1 đấu 1", r2: "2 đấu 2" };
export const RANK_START = 1000;
export const RANK_PLACEMENT = 10;
export const RANK_WINS = 5;

/** Bậc hạng theo điểm: mỗi bậc 3 nấc (III → I), mỗi nấc 50 điểm; Cao thủ không chia nấc */
export const TIERS = [
  { id: "bronze", name: "Đồng", min: 0 },
  { id: "silver", name: "Bạc", min: 1100 },
  { id: "gold", name: "Vàng", min: 1250 },
  { id: "plat", name: "Bạch kim", min: 1400 },
  { id: "diamond", name: "Kim cương", min: 1550 },
  { id: "master", name: "Cao thủ", min: 1700 },
];
const DIVS = ["III", "II", "I"];

/** → { id, name, div, label, i (chỉ số bậc), next (điểm lên nấc sau | null) }; chưa đánh trận nào thì "Chưa xếp" */
export function tierOf(rt, games = 1) {
  if (!games) return { id: "none", name: "Chưa xếp", div: "", label: "Chưa xếp", i: -1, next: null };
  const r = Math.max(0, Math.round(rt ?? RANK_START));
  let i = 0;
  while (i + 1 < TIERS.length && r >= TIERS[i + 1].min) i++;
  const t = TIERS[i];
  if (t.id === "master") return { id: t.id, name: t.name, div: "", label: t.name, i, next: null };
  const top = TIERS[i + 1].min;
  const lo = i === 0 ? top - 150 : t.min; // Đồng: nấc III gồm mọi điểm dưới 1000
  const step = (top - lo) / 3;
  const d = Math.max(0, Math.min(2, Math.floor((r - lo) / step)));
  return { id: t.id, name: t.name, div: DIVS[d], label: `${t.name} ${DIVS[d]}`, i, next: Math.round(lo + step * (d + 1)) };
}

/** Bản ghi rank một chế độ của tài khoản (trường users.rank.r1 / r2), luôn đủ trường */
export const rankRec = rec => ({ rt: RANK_START, n: 0, w: 0, best: RANK_START, shots: 0, hits: 0, ...(rec ?? {}) });

/** Tỉ lệ chính xác của đạn trong các trận rank (0..100, làm tròn 1 số lẻ); null nếu chưa bắn */
export const rankAcc = rec => (rec?.shots ? Math.round((rec.hits / rec.shots) * 1000) / 10 : null);

/** Điểm thay đổi của một phe: mine/theirs = điểm (trung bình phe), n = số trận đã đánh của người đó */
export function eloDelta(mine, theirs, won, n = RANK_PLACEMENT) {
  const k = n < RANK_PLACEMENT ? 40 : 24;
  const expect = 1 / (1 + 10 ** ((theirs - mine) / 400));
  return Math.round(k * ((won ? 1 : 0) - expect));
}

/** Khoảng điểm được phép ghép khi đã chờ waitMs */
export const rankWindow = waitMs => Math.min(600, 150 + Math.floor(waitMs / 1000) * 10);

/** Tổ được vào chế độ rank này không → null hoặc lời nhắc */
export function rankLock(mode, size) {
  if (mode === "r1" && size > 1) return "Rank 1 đấu 1 chỉ đi một mình: rời tổ hoặc chọn 2 đấu 2.";
  if (mode === "r2" && size > 2) return "Rank 2 đấu 2 đi tối đa tổ 2 người.";
  return null;
}

/**
 * Ghép rank. tickets = [{ size, rt (điểm trung bình tổ), at }] theo thứ tự vào hàng (cũ trước), now = giờ hiện tại.
 * r1 → { sides: [[i], [j]] } ; r2 → { sides: [[...], [...]] } mỗi phe 2 người (tổ 2 hoặc 2 người lẻ). Không ghép được → null.
 * Luôn ưu tiên vé chờ lâu nhất; hai bên chỉ ghép khi lệch điểm ≤ khoảng của người chờ lâu hơn.
 */
export function rankMatch(mode, tickets, now) {
  if (!tickets.length) return null;
  const win = t => rankWindow(now - t.at);
  if (mode === "r1") {
    for (let i = 0; i < tickets.length; i++) {
      let best = -1, gap = Infinity;
      for (let j = 0; j < tickets.length; j++) {
        if (j === i) continue;
        const d = Math.abs(tickets[i].rt - tickets[j].rt);
        if (d <= Math.max(win(tickets[i]), win(tickets[j])) && d < gap) { gap = d; best = j; }
      }
      if (best >= 0) return { sides: [[i], [best]] };
    }
    return null;
  }
  // r2: dựng các "phe" có thể: tổ 2 người là một phe; hai người lẻ gần điểm nhau thành một phe
  const sides = [];
  tickets.forEach((t, i) => { if (t.size === 2) sides.push({ idx: [i], rt: t.rt, at: t.at }); });
  const singles = tickets.map((t, i) => ({ ...t, i })).filter(t => t.size === 1);
  const pairs = [];
  for (let a = 0; a < singles.length; a++) for (let b = a + 1; b < singles.length; b++) {
    const A = singles[a], B = singles[b];
    if (Math.abs(A.rt - B.rt) <= Math.max(win(A), win(B))) pairs.push({ idx: [A.i, B.i], rt: (A.rt + B.rt) / 2, at: Math.min(A.at, B.at) });
  }
  const all = [...sides, ...pairs].sort((x, y) => x.at - y.at);
  for (const s of all) {
    let best = null, gap = Infinity;
    for (const o of all) {
      if (o === s || o.idx.some(i => s.idx.includes(i))) continue;
      const d = Math.abs(s.rt - o.rt);
      if (d <= Math.max(rankWindow(now - s.at), rankWindow(now - o.at)) && d < gap) { gap = d; best = o; }
    }
    if (best) return { sides: [s.idx, best.idx] };
  }
  return null;
}
