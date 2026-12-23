/* ─────────────────────────────────────────────
   Nhiệm vụ ngày (toà "Nhiệm vụ" ở sảnh): 3 nhiệm vụ, nhận thưởng từng cái, nhận đủ thì mở rương.
   Mỗi ngày đổi được một nhiệm vụ chưa xong. Luật + thưởng ở skyWarQuests.js, máy chủ cộng.
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import Modal from "../hub/Modal";
import { Coin } from "../shop/HelperUpgrade";
import { Scrap, Shard } from "../shop/HelperArt";
import { CHEST, CHEST_SHARD_P } from "../skyWarQuests";
import { BitIcon } from "../SkyWarArt";

const vn = n => n.toLocaleString("vi-VN");

/* rương pixel tự vẽ: đóng / mở */
const CHEST_ROWS = [
  "..########..",
  ".#yyyyyyyy#.",
  "#yybbbbbbyy#",
  "#yb######by#",
  "############",
  "#bbbbwwbbbb#",
  "#bbbbwwbbbb#",
  "#bbbbbbbbbb#",
  "############",
];
const OPEN_ROWS = [
  ".#yyyyyyyy#.",
  "#yy######yy#",
  "#..........#",
  "#.ssssssss.#",
  "############",
  "#bbbbbbbbbb#",
  "#bbbbbbbbbb#",
  "#bbbbbbbbbb#",
  "############",
];
const CHEST_COLORS = { "#": "#2a1a10", y: "#ffbd20", b: "#a8642a", w: "#fff3c4", s: "#ffe680" };
const ChestIcon = ({ open, size = 5 }) => <BitIcon rows={open ? OPEN_ROWS : CHEST_ROWS} colors={CHEST_COLORS} size={size} />;

function Reward({ r }) {
  return (
    <span className="sw-quest-rw">
      <span><Coin size={2} /><b className="sw-num">{vn(r.gold)}</b></span>
      <span className="sw-quest-exp sw-num">+{r.exp} EXP</span>
      {r.scrap > 0 && <span><Scrap /><b className="sw-num">{r.scrap}</b></span>}
      {r.shards > 0 && <span><Shard /><b className="sw-num">{r.shards}</b></span>}
    </span>
  );
}

/** Thời gian tới 0h giờ VN */
function untilReset(now = Date.now()) {
  const day = 86400000, off = 7 * 3600000;
  const left = day - ((now + off) % day);
  const h = Math.floor(left / 3600000), m = Math.floor((left % 3600000) / 60000);
  return `${h} giờ ${m} phút`;
}

export default function QuestPanel({ onClose }) {
  const { user, quest } = useAuth();
  const q = user?.quests;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, bad, rw }
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(t => t + 1), 30000); return () => clearInterval(id); }, []);

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg(null);
    try { const d = await fn(); setMsg({ text: ok, rw: d.reward }); }
    catch (e) { setMsg({ text: e?.message || "Không thực hiện được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };
  if (!q) return null;
  const got = q.list.filter(it => it.got).length;
  const chestReady = got === q.list.length && !q.chest;

  return (
    <Modal title="Nhiệm vụ ngày" onClose={onClose} className="sw-quest-modal">
      <h2>Nhiệm vụ ngày</h2>
      <p className="sw-quest-head">Làm mới sau <span className="sw-num">{untilReset()}</span> (0h giờ Việt Nam). Mỗi ngày được đổi một nhiệm vụ chưa xong.</p>
      <ol className="sw-quest-list">
        {q.list.map((it, i) => {
          const done = it.n >= it.need;
          return (
            <li key={`${it.id}-${i}`} className={`sw-quest${it.got ? " got" : done ? " done" : ""}`}>
              <div className="sw-quest-main">
                <b className="sw-quest-text">{it.text}</b>
                <div className="sw-quest-line">
                  <div className="sw-quest-bar" role="meter" aria-label="Tiến độ" aria-valuemin={0} aria-valuemax={it.need} aria-valuenow={it.n}>
                    <i style={{ width: `${Math.min(100, (it.n / it.need) * 100)}%` }} />
                    <span className="sw-num">{it.n}/{it.need}</span>
                  </div>
                  {it.reward && <Reward r={it.reward} />}
                </div>
              </div>
              <div className="sw-quest-act">
                {it.got ? <span className="sw-quest-tag">Đã nhận</span>
                  : done ? <button className="sw-btn sw-btn-primary sw-btn-sm sw-btn-pulse" disabled={busy} onClick={() => run(() => quest.claim(i), "Đã nhận thưởng!")}>Nhận</button>
                    : <button className="sw-btn sw-btn-sm" disabled={busy || q.swap} title={q.swap ? "Hôm nay đã đổi rồi" : "Đổi sang nhiệm vụ khác (1 lần/ngày)"}
                      onClick={() => run(() => quest.swap(i), "Đã đổi nhiệm vụ.")}>Đổi</button>}
              </div>
            </li>
          );
        })}
      </ol>

      <div className={`sw-quest-chest${chestReady ? " ready" : ""}${q.chest ? " open" : ""}`}>
        <ChestIcon open={q.chest} />
        <div>
          <b>Rương hoàn thành</b>
          <span className="sw-quest-sub">{q.chest ? "Đã mở hôm nay. Mai quay lại nhé!" : `Nhận đủ 3 nhiệm vụ (${got}/3) để mở.`}</span>
          <span className="sw-quest-line"><Reward r={{ ...CHEST, shards: 0 }} /><span className="sw-quest-sub">+ <span className="sw-num">{Math.round(CHEST_SHARD_P * 100)}%</span> cơ hội 1 <Shard /></span></span>
        </div>
        {!q.chest && (
          <button className={`sw-btn sw-btn-sm${chestReady ? " sw-btn-primary sw-btn-shine" : ""}`} disabled={busy || !chestReady}
            onClick={() => run(quest.chest, "Mở rương!")}>Mở rương</button>
        )}
      </div>

      {msg && (
        <p className={msg.bad ? "sw-load-err" : "sw-quest-got"} role="status">
          {msg.text}{msg.rw && <> <Reward r={msg.rw} />{msg.rw.up > 0 && <b> Lên cấp {msg.rw.level}!</b>}</>}
        </p>
      )}
      {!msg && <p className="sw-quest-note">Làm nhiệm vụ và mở rương cũng cộng điểm cho bang của bạn.</p>}
    </Modal>
  );
}
