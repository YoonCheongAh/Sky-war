/* ─────────────────────────────────────────────
   Ghép tự do theo tổ bay: lập tổ (1–4 người, gửi mã cho bạn), chủ tổ chọn chế độ rồi tìm trận.
   "2 đấu 2" khoá khi tổ có 3 người (không chia đều được), đủ 4 người thì đánh luôn với nhau.
   Máy chủ ghép xong gửi "matched" { room, role } → mở phòng đó (đã ngồi sẵn ghế, trận bắt đầu luôn).
   Rời màn này mà chưa vào trận thì rời tổ.
   Cùng màn này cho Đấu rank (party.mode "r1" / "r2"): màn hiện theo chế độ của tổ, prop ranked chỉ là chế độ chủ tổ chọn sẵn.
   partyCode: vào thẳng tổ của bạn (bấm "Vào" ở lời mời).
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import UserAvatar from "../../components/UserAvatar";
import Stage from "../hub/Stage";
import { SEA } from "../hub/hubMap";
import PixelSprite from "../PixelSprite";
import { CrownIcon } from "../SkyWarArt";
import { loadShipLocal } from "../skyWarConfig";
import { playMusic } from "../skyWarMusic";
import { partyOpen, partyJoin, partyLeave, partyMode, joinQueue, leaveQueue, onParty, onQueue, onMatched, onReconnect } from "../skyWarService";
import { MM_FULL, MM_WAIT_MS, MM_WINS, PARTY_MAX, PARTY_BONUS, PVP_CAP, pvpReward, modeLock } from "../skyWarArena";
import { RANK_MODES, RANK_NAME, RANK_WINS, RANK_PLACEMENT, rankLock, rankRec, rankAcc, tierOf } from "../skyWarRank";
import { useSocial } from "../social/SocialContext";
import useEscExit from "../useEscExit";
import SocialLayer from "../social/SocialLayer";
import ChatBox from "../social/ChatBox";
import { TierIcon } from "../social/SocialArt";

const mmss = ms => { const n = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
const MODES = [
  { id: "team", name: "2 đấu 2", note: "Hai phe, mỗi phe 2 người. Tổ 2 người luôn chung phe; tổ đủ 4 người đánh luôn với nhau." },
  { id: "solo", name: "Đấu đơn", note: `Mỗi người một phe, tối đa ${MM_FULL} người. Chờ quá ${Math.round(MM_WAIT_MS / 1000)} giây mà có từ 2 người thì đánh luôn.` },
];
/* chờ quá 1 phút: gợi ý cách vào trận nhanh hơn */
const TIPS = {
  team: "Đang ít người. Huỷ rồi thử Đấu đơn: từ 2 người là đánh được.",
  solo: "Chưa có đối thủ. Rủ bạn vào tổ là đánh luôn.",
  r1: "Khoảng điểm đang nới dần để tìm đối thủ.",
  r2: "Cần đủ 4 người. Rank 1 đấu 1 thường ghép nhanh hơn.",
};
const RMODES = [
  { id: "r1", name: `Rank ${RANK_NAME.r1}`, note: "Chỉ đi một mình. Ghép với người gần điểm, chờ lâu thì nới dần khoảng điểm." },
  { id: "r2", name: `Rank ${RANK_NAME.r2}`, note: "Đi một mình hoặc tổ 2 người. Bảng điểm riêng với 1 đấu 1." },
];

export default function QueueScreen({ onExit, onMatched: matched, ranked = false, partyCode = null }) {
  const { user } = useAuth();
  const social = useSocial();
  const [party, setParty] = useState(null);
  const [q, setQ] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const done = useRef(false);
  const had = useRef(false); // đã từng có tổ: "hi" sau đó là nối lại, không phải lần đầu
  const matchedRef = useRef(matched);
  useEffect(() => { matchedRef.current = matched; }, [matched]);
  const ship = loadShipLocal() ?? 1;

  useEffect(() => { playMusic({ track: "title" }); }, []);
  useEffect(() => {
    const offP = onParty(m => { if (m.party) had.current = true; setParty(m.party); if (!m.party?.queued) setQ(null); });
    const offQ = onQueue(m => setQ(m));
    const offM = onMatched(m => { done.current = true; matchedRef.current(m.room); });
    // rớt mạng rồi nối lại: lập tổ mới, không thì màn vẫn hiện tổ cũ mà bấm gì cũng báo lỗi
    const offR = onReconnect(m => {
      if (done.current || m.room) return;
      if (had.current) setErr("Vừa mất kết nối nên đã rời tổ. Tìm trận hoặc vào lại tổ nhé.");
      partyOpen().catch(() => {});
    });
    (partyCode ? partyJoin(partyCode).catch(e => { setErr(e.message); return partyOpen(); }) : partyOpen()).catch(e => setErr(e.message));
    return () => { offP(); offQ(); offM(); offR(); if (!done.current) partyLeave(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // chủ tổ vào màn rank / màn thường thì đổi sẵn chế độ cho khớp màn (một lần, lúc có tổ)
  const want = useRef(ranked ? "r1" : "team");
  useEffect(() => {
    if (!party || !want.current) return;
    const host = party.members.find(m => m.me)?.host;
    const isRank = RANK_MODES.includes(party.mode);
    if (host && !party.queued && isRank !== ranked) partyMode(ranked && party.members.length > 1 ? "r2" : want.current).catch(() => {});
    want.current = null;
  }, [party, ranked]);
  useEscExit(onExit);

  const run = async fn => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e?.message || "Không thực hiện được, thử lại nhé."); } finally { setBusy(false); }
  };
  const copy = () => { navigator.clipboard?.writeText(party.id).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); };

  const members = party?.members ?? [];
  const me = members.find(m => m.me);
  const isHost = !!me?.host;
  const size = members.length || 1;
  const mode = party?.mode ?? (ranked ? "r1" : "team");
  const rankView = RANK_MODES.includes(mode);
  const lockOf = (md, n) => (RANK_MODES.includes(md) ? rankLock(md, n) : modeLock(md, n));
  const lock = lockOf(mode, size);
  const list = rankView ? RMODES : MODES;
  const queued = !!party?.queued;
  const seats = mode === "r1" ? 1 : mode === "r2" ? 2 : PARTY_MAX; // rank không đi đủ 4 người: ghế thừa ghi rõ là không dùng
  const bonus = size > 1;
  const win = pvpReward({ won: true, party: bonus }), lose = pvpReward({ won: false, party: bonus }), kill = pvpReward({ won: false, kills: 1, party: bonus });
  const left = user?.pvpLeft ?? PVP_CAP;

  return (
    <Stage bg={SEA} label={rankView ? "Đấu rank" : "Ghép tự do"}>
      <div className="sw-expedition sw-party">
        <header className="sw-shop-head">
          <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
          <h1 className="sw-title">{rankView ? "Đấu rank" : "Ghép tự do"}</h1>
          {party && (
            <button className="sw-room-code sw-panel" onClick={copy} aria-label={`Mã tổ bay ${party.id.split("").join(" ")}. Bấm để sao chép`}>
              <span>TỔ BAY</span><strong>{party.id}</strong><small aria-live="polite">{copied ? "Đã chép!" : "Bấm để chép"}</small>
            </button>
          )}
        </header>
        <div className="sw-party-body">
          <section className="sw-panel sw-party-crew" aria-label="Tổ bay">
            <h2 className="sw-room-h">Tổ bay <span className="sw-num">{size}/{seats}</span></h2>
            <ul className="sw-party-list">
              {Array.from({ length: PARTY_MAX }, (_, i) => {
                const m = members[i];
                return m ? (
                  <li key={i} className={m.me ? "me" : ""}>
                    <button className="sw-party-who" onClick={() => m.id && social?.openProfile(m.id)} title="Xem hồ sơ">
                      <UserAvatar className="sw-party-av" name={m.name} avatar={m.avatar} />
                      <span><b>{m.name}</b><small>Lv <span className="sw-num">{m.level}</span>{m.me ? " · Bạn" : ""}{m.host ? " · Chủ tổ" : ""}</small></span>
                    </button>
                    {m.host && <span className="sw-party-host" title="Chủ tổ"><CrownIcon /></span>}
                  </li>
                ) : i >= seats ? <li key={i} className="empty off">{mode === "r1" ? "Rank 1 đấu 1 đi một mình" : "Rank 2 đấu 2 tối đa 2 người"}</li>
                  : <li key={i} className="empty"><button type="button" className="sw-seat-add" disabled={queued} onClick={() => social?.openFriends()}>+ Mời bạn vào ghế này</button></li>;
              })}
            </ul>
            <form className="sw-party-join" onSubmit={e => { e.preventDefault(); if (code.length === 6) run(() => partyJoin(code)).then(() => setCode("")); }}>
              <input className="sw-input" value={code} maxLength={6} placeholder="Mã tổ của bạn" aria-label="Mã tổ bay của bạn" disabled={queued}
                onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
              <button className="sw-btn sw-btn-sm" type="submit" disabled={busy || queued || code.length !== 6}>Vào tổ</button>
            </form>
            <button className="sw-btn sw-btn-sm sw-party-invite" disabled={queued || size >= seats} onClick={() => social?.openFriends()}>Mời bạn bè vào tổ</button>
            {size > 1 && <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => run(async () => { await partyLeave(); await partyOpen(); if (rankView) await partyMode("r1"); })}>Rời tổ, lập tổ mới</button>}
            <p className="sw-party-note">Đánh chung trận với bạn trong tổ: <b>+{Math.round(PARTY_BONUS * 100)}%</b> vàng và EXP.</p>
          </section>

          <section className="sw-panel sw-party-mode" aria-label="Chế độ">
            <h2 className="sw-room-h">Chế độ {isHost ? "" : "(chủ tổ chọn)"}</h2>
            <div className="sw-tabs" role="tablist" aria-label="Loại trận">
              <button role="tab" aria-selected={!rankView} className="sw-btn" disabled={!isHost || queued || busy} onClick={() => run(() => partyMode("team"))}>Đấu thường</button>
              <button role="tab" aria-selected={rankView} className="sw-btn" disabled={!isHost || queued || busy} onClick={() => run(() => partyMode(size > 1 ? "r2" : "r1"))}>Đấu rank</button>
            </div>
            <div className="sw-party-modes" role="radiogroup" aria-label="Chế độ ghép">
              {list.map(md => {
                const l = lockOf(md.id, size);
                const rec = rankView ? rankRec(user?.rank?.[md.id]) : null;
                const t = rec && tierOf(rec.rt, rec.n);
                return (
                  <button key={md.id} role="radio" aria-checked={mode === md.id} disabled={!isHost || queued || busy}
                    className={`sw-party-modebtn${mode === md.id ? " on" : ""}${l ? " locked" : ""}`}
                    onClick={() => run(() => partyMode(md.id))}>
                    <b>{md.name}{l && <em> · khoá</em>}</b>
                    {rec && (
                      <span className="sw-party-rank"><TierIcon tid={t.id} label={t.label} />{t.label}
                        {rec.n ? <> · <span className="sw-num">{rec.rt}</span> điểm · chính xác <span className="sw-num">{rankAcc(rec) ?? 0}%</span></> : ` · ${RANK_PLACEMENT} trận định vị`}</span>
                    )}
                    <span>{md.note}</span>
                  </button>
                );
              })}
            </div>
            {lock && <p className="sw-load-err" role="status">{lock}</p>}
            <p className="sw-party-note">{rankView
              ? `Thắng ${RANK_WINS} ván là thắng trận. Thắng cộng điểm, thua trừ điểm (theo chênh lệch điểm hai bên); thoát giữa chừng tính thua. Tỉ lệ chính xác chỉ tính trong trận rank. Vẫn nhận vàng/EXP như dưới.`
              : `Luật chuẩn, thắng ${MM_WINS} ván là vô địch. Cấp máy bay và trợ thủ có tác dụng.`}</p>
            <ul className="sw-queue-rw" aria-label="Thưởng trận ghép">
              <li><span>Thắng</span><b className="sw-num">+{win.gold}</b> vàng <b className="sw-num">+{win.exp}</b> EXP</li>
              <li><span>Thua</span><b className="sw-num">+{lose.gold}</b> vàng <b className="sw-num">+{lose.exp}</b> EXP</li>
              <li><span>Mỗi mạng hạ</span><b className="sw-num">+{kill.gold - lose.gold}</b> vàng <b className="sw-num">+{kill.exp - lose.exp}</b> EXP <small>(tối đa 5)</small></li>
            </ul>
            <p className="sw-party-note">Còn <b className="sw-num">{left}/{PVP_CAP}</b> trận có thưởng hôm nay.</p>
          </section>

          <section className="sw-panel sw-party-go" aria-label="Tìm trận" aria-live="polite">
            <div className={`sw-radar${queued ? "" : " idle"}`} aria-hidden="true">
              <i className="sw-radar-sweep" />
              <span className="sw-radar-me"><PixelSprite sheet="ship" i={ship} scale={1.5} /></span>
              {Array.from({ length: MM_FULL - 1 }, (_, i) => (
                <span key={i} className={`sw-radar-dot d${i}${queued && i < (q?.n ?? size) - 1 ? " on" : ""}`} />
              ))}
            </div>
            {err && <div className="sw-errpop"><p className="sw-load-err" role="alert">{err}</p></div>}
            {queued ? (
              <>
                <p className="sw-queue-n">Đang tìm trận · <b className="sw-num">{mmss(q?.wait ?? 0)}</b></p>
                <p className="sw-party-note">Hàng chờ {list.find(m => m.id === mode)?.name}: <b className="sw-num">{Math.min(q?.n ?? size, q?.need ?? MM_FULL)}/{q?.need ?? MM_FULL}</b> người</p>
                <p className="sw-party-note sw-queue-tip">{(q?.wait ?? 0) >= 60_000 ? TIPS[mode] : ""}</p>
                <button className="sw-btn sw-btn-block" disabled={busy} onClick={() => run(leaveQueue)}>Huỷ tìm</button>
              </>
            ) : isHost ? (
              <>
                <p className="sw-queue-n">{list.find(m => m.id === mode)?.name} · tổ <b className="sw-num">{size}</b> người</p>
                <p className="sw-party-note">{rankView ? "Ghép với người gần điểm." : size >= MM_FULL && mode === "team" ? "Tổ đủ 4 người: vào trận ngay, chia 2 phe trong tổ." : "Server ghép thêm người lạ cho đủ trận."}</p>
                <button className="sw-btn sw-btn-primary sw-btn-block" disabled={busy || !!lock || !party} onClick={() => run(joinQueue)}>Tìm trận</button>
              </>
            ) : <p className="sw-coop-wait" role="status">Chờ chủ tổ tìm trận…</p>}
            {size > 1 && <ChatBox ch="party" className="sw-party-chat" />}
          </section>
        </div>
      </div>
      <SocialLayer invite="party" />
    </Stage>
  );
}
