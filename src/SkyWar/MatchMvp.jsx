/* Tổng kết trận ghép / rank: người nổi bật nhất trận + thứ hạng của mình trong trận.
   Số liệu lấy từ bảng thống kê chung (summarize), xếp theo mvpScore ở skyWarStats.js. */
import { summarize, mvpOrder } from "./skyWarStats";
import { BitIcon } from "./SkyWarArt";

const STAR = [
  "....#....",
  "...#y#...",
  "...#y#...",
  "####y####",
  "#yyyyyyw#",
  ".#yyyyw#.",
  "..#yyy#..",
  ".#yy#yy#.",
  "#y#...#y#",
  "##.....##",
];
const Star = () => <BitIcon rows={STAR} colors={{ "#": "#1a1e2e", y: "#ffbd20", w: "#fff3c4" }} size={3} />;

export default function MatchMvp({ stats, mid, roles, nameOf, colorOf, myRole }) {
  const rows = summarize(stats, mid, roles);
  if (rows.length < 2 || rows.every(r => !r.kills && !r.dmg)) return null;
  const order = mvpOrder(rows);
  const by = Object.fromEntries(rows.map(r => [r.role, r]));
  const best = by[order[0]];
  const myPos = order.indexOf(myRole) + 1;
  return (
    <div className="sw-mvp" role="status">
      <Star />
      <div className="sw-mvp-main">
        <small>Nổi bật nhất trận</small>
        <b style={{ "--pc": colorOf(best.role) }}>{nameOf(best.role)}{best.role === myRole ? " (bạn)" : ""}</b>
        {best.title && <em>{best.title}</em>}
      </div>
      <ul className="sw-mvp-stats">
        <li><small>Hạ</small><b className="sw-num">{best.kills}</b></li>
        <li><small>Hỗ trợ</small><b className="sw-num">{best.assists}</b></li>
        <li><small>Sát thương</small><b className="sw-num">{best.dmg}</b></li>
        <li><small>Trúng</small><b className="sw-num">{best.acc}%</b></li>
      </ul>
      {myPos > 1 && <span className="sw-mvp-me">Bạn đứng <b className="sw-num">#{myPos}</b>/<span className="sw-num">{order.length}</span> trận này</span>}
    </div>
  );
}

/** Nhiệm vụ ngày vừa tăng tiến độ (máy chủ gửi kèm phần thưởng trận ghép / ải) */
export function QuestGain({ q }) {
  if (!q?.length) return null;
  return (
    <ul className="sw-qgain" aria-label="Nhiệm vụ ngày">
      {q.map(x => (
        <li key={x.text} className={x.done ? "done" : ""}>
          <span>{x.text}</span> <b className="sw-num">{x.n}/{x.need}</b>{x.done && <span className="sw-qgain-ok">Xong! Nhận ở toà Nhiệm vụ</span>}
        </li>
      ))}
    </ul>
  );
}
