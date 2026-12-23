/* Bảng xếp hạng: Rank 1 đấu 1 / Rank 2 đấu 2 (theo điểm) / Cấp độ / Bang hội (điểm tuần). Bấm một dòng người chơi để xem hồ sơ */
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import Modal from "../hub/Modal";
import { FramedAvatar, TierIcon } from "./SocialArt";
import { useSocial } from "./SocialContext";
import { RANK_NAME } from "../skyWarRank";

const TABS = [["r1", `Rank ${RANK_NAME.r1}`], ["r2", `Rank ${RANK_NAME.r2}`], ["lv", "Cấp độ"], ["guild", "Bang hội"]];

function GuildRow({ pos, g, me }) {
  return (
    <li className={me ? "me" : ""}>
      <div className="sw-top-guild" aria-label={`Hạng ${pos}: bang ${g.name}`}>
        <span className={`sw-top-pos sw-num${pos <= 3 ? ` p${pos}` : ""}`}>{pos}</span>
        <b className="sw-top-name">{g.name}{me ? " (bang bạn)" : ""}</b>
        <small className="sw-num sw-top-wl">{g.count} người</small>
        <span className="sw-num sw-top-val">{g.wk.toLocaleString("vi-VN")}</span>
      </div>
    </li>
  );
}

function Row({ pos, r, mode, me, onOpen }) {
  return (
    <li className={me ? "me" : ""}>
      <button onClick={() => onOpen(r.id)} aria-label={`Hạng ${pos}: ${r.name}`}>
        <span className={`sw-top-pos sw-num${pos <= 3 ? ` p${pos}` : ""}`}>{pos}</span>
        <FramedAvatar name={r.name} avatar={r.avatar} frame={r.frame} size={36} />
        <b className="sw-top-name">{r.name}{me ? " (bạn)" : ""}</b>
        {mode === "lv" ? <span className="sw-num sw-top-val">Lv {r.level}</span> : (
          <>
            <span className="sw-top-tier"><TierIcon tid={r.rank.tid} label={r.rank.tier} />{r.rank.tier}</span>
            <span className="sw-num sw-top-val">{r.rank.rt}</span>
            <small className="sw-num sw-top-wl">{r.rank.w}/{r.rank.n} thắng</small>
          </>
        )}
      </button>
    </li>
  );
}

export default function Leaderboard() {
  const { social, user } = useAuth();
  const s = useSocial();
  const [mode, setMode] = useState("r1");
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    social.top(mode).then(d => { if (live) { setData(d); setErr(""); } }).catch(e => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [mode, social]);
  const rows = data?.mode === mode ? data.rows : null;
  const meIn = rows?.some(r => r.id === (mode === "guild" ? user?.guild : user?.id));

  return (
    <Modal title="Bảng xếp hạng" onClose={s.close} className="sw-lb">
      <h2>Bảng xếp hạng</h2>
      <div className="sw-tabs" role="tablist">
        {TABS.map(([id, name]) => <button key={id} role="tab" aria-selected={mode === id} className="sw-btn" onClick={() => setMode(id)}>{name}</button>)}
      </div>
      {err && <p className="sw-load-err" role="alert">{err}</p>}
      {!rows && !err && <p className="sw-prof-wait">Đang tải…</p>}
      {rows && !rows.length && <p className="sw-prof-wait">{mode === "guild" ? "Tuần này chưa bang nào có điểm. Vào Bang hội để lập hoặc gia nhập bang!" : "Chưa ai đánh trận nào ở chế độ này. Vào Đấu rank để mở màn!"}</p>}
      {rows?.length > 0 && (
        <ol className="sw-top-list">
          {rows.map((r, i) => (mode === "guild" ? <GuildRow key={r.id} pos={i + 1} g={r} me={r.id === user?.guild} />
            : <Row key={r.id} pos={i + 1} r={r} mode={mode} me={r.id === user?.id} onOpen={s.openProfile} />))}
        </ol>
      )}
      {data?.me && !meIn && data.mode === mode && (
        <ol className="sw-top-list sw-top-me">{mode === "guild" ? <GuildRow pos={data.me.pos} g={data.me} me /> : <Row pos={data.me.pos} r={data.me} mode={mode} me onOpen={s.openProfile} />}</ol>
      )}
      <p className="sw-prof-note">{mode === "guild" ? "Top 50 bang theo điểm tuần này (làm mới 0h thứ Hai). Thành viên đánh trận, qua ải, làm nhiệm vụ là bang có điểm." : "Top 50. Điểm rank khởi đầu 1000; 10 trận đầu là trận định vị (lên xuống nhanh hơn)."}</p>
    </Modal>
  );
}
