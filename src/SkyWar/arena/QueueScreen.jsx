/* ─────────────────────────────────────────────
   Ghép tự do theo tổ bay: lập tổ (1–4 người, gửi mã cho bạn), chủ tổ chọn chế độ rồi tìm trận.
   "2 đấu 2" khoá khi tổ có 3 người (không chia đều được), đủ 4 người thì đánh luôn với nhau.
   Máy chủ ghép xong gửi "matched" { room, role } → mở phòng đó (đã ngồi sẵn ghế, trận bắt đầu luôn).
   Rời màn này mà chưa vào trận thì rời tổ.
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
import { partyOpen, partyJoin, partyLeave, partyMode, joinQueue, leaveQueue, onParty, onQueue, onMatched } from "../skyWarService";
import { MM_FULL, MM_WAIT_MS, MM_WINS, PARTY_MAX, PARTY_BONUS, PVP_CAP, pvpReward, modeLock } from "../skyWarArena";

const mmss = ms => { const n = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
const MODES = [
  { id: "team", name: "2 đấu 2", note: "Hai phe, mỗi phe 2 người. Tổ 2 người luôn chung phe; tổ đủ 4 người đánh luôn với nhau." },
  { id: "solo", name: "Đấu đơn", note: `Mỗi người một phe, tối đa ${MM_FULL} người. Chờ quá ${Math.round(MM_WAIT_MS / 1000)} giây mà có từ 2 người thì đánh luôn.` },
];

export default function QueueScreen({ onExit, onMatched: matched }) {
  const { user } = useAuth();
  const [party, setParty] = useState(null);
  const [q, setQ] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const done = useRef(false);
  const matchedRef = useRef(matched);
  useEffect(() => { matchedRef.current = matched; }, [matched]);
  const ship = loadShipLocal() ?? 1;

  useEffect(() => { playMusic({ track: "title" }); }, []);
  useEffect(() => {
    const offP = onParty(m => { setParty(m.party); if (!m.party?.queued) setQ(null); });
    const offQ = onQueue(m => setQ(m));
    const offM = onMatched(m => { done.current = true; matchedRef.current(m.room); });
    partyOpen().catch(e => setErr(e.message));
    return () => { offP(); offQ(); offM(); if (!done.current) partyLeave(); };
  }, []);
  useEffect(() => {
    const k = e => { if (e.key === "Escape" && document.activeElement?.tagName !== "INPUT") onExit(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onExit]);

  const run = async fn => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e?.message || "Không thực hiện được, thử lại nhé."); } finally { setBusy(false); }
  };
  const copy = () => { navigator.clipboard?.writeText(party.id).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); };

  const members = party?.members ?? [];
  const me = members.find(m => m.me);
  const isHost = !!me?.host;
  const size = members.length || 1;
  const mode = party?.mode ?? "team";
  const lock = modeLock(mode, size);
  const queued = !!party?.queued;
  const bonus = size > 1;
  const win = pvpReward({ won: true, party: bonus }), lose = pvpReward({ won: false, party: bonus }), kill = pvpReward({ won: false, kills: 1, party: bonus });
  const left = user?.pvpLeft ?? PVP_CAP;

  return (
    <Stage bg={SEA} label="Ghép tự do">
      <div className="sw-expedition sw-party">
        <header className="sw-shop-head">
          <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
          <h1 className="sw-title">Ghép tự do</h1>
          {party && (
            <button className="sw-room-code sw-panel" onClick={copy} aria-label={`Mã tổ bay ${party.id.split("").join(" ")}. Bấm để sao chép`}>
              <span>TỔ BAY</span><strong>{party.id}</strong><small aria-live="polite">{copied ? "Đã chép!" : "Bấm để chép"}</small>
            </button>
          )}
        </header>
        <div className="sw-party-body">
          <section className="sw-panel sw-party-crew" aria-label="Tổ bay">
            <h2 className="sw-room-h">Tổ bay <span className="sw-num">{size}/{PARTY_MAX}</span></h2>
            <ul className="sw-party-list">
              {Array.from({ length: PARTY_MAX }, (_, i) => {
                const m = members[i];
                return m ? (
                  <li key={i} className={m.me ? "me" : ""}>
                    <UserAvatar className="sw-party-av" name={m.name} avatar={m.avatar} />
                    <b>{m.name}{m.me ? " (bạn)" : ""}</b>
                    <span className="sw-num">Lv {m.level}</span>
                    {m.host && <span className="sw-party-host" title="Chủ tổ"><CrownIcon /></span>}
                  </li>
                ) : <li key={i} className="empty">Ghế trống · gửi mã tổ cho bạn</li>;
              })}
            </ul>
            <form className="sw-party-join" onSubmit={e => { e.preventDefault(); if (code.length === 6) run(() => partyJoin(code)).then(() => setCode("")); }}>
              <input className="sw-input" value={code} maxLength={6} placeholder="Mã tổ của bạn" aria-label="Mã tổ bay của bạn" disabled={queued}
                onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
              <button className="sw-btn sw-btn-sm" type="submit" disabled={busy || queued || code.length !== 6}>Vào tổ</button>
            </form>
            {size > 1 && <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => run(async () => { await partyLeave(); await partyOpen(); })}>Rời tổ, lập tổ mới</button>}
            <p className="sw-party-note">Đánh chung trận với bạn trong tổ: <b>+{Math.round(PARTY_BONUS * 100)}%</b> vàng và EXP.</p>
          </section>

          <section className="sw-panel sw-party-mode" aria-label="Chế độ">
            <h2 className="sw-room-h">Chế độ {isHost ? "" : "(chủ tổ chọn)"}</h2>
            <div className="sw-party-modes" role="radiogroup" aria-label="Chế độ ghép">
              {MODES.map(md => {
                const l = modeLock(md.id, size);
                return (
                  <button key={md.id} role="radio" aria-checked={mode === md.id} disabled={!isHost || queued || busy}
                    className={`sw-party-modebtn${mode === md.id ? " on" : ""}${l ? " locked" : ""}`}
                    onClick={() => run(() => partyMode(md.id))}>
                    <b>{md.name}{l && <em> · khoá</em>}</b>
                    <span>{md.note}</span>
                  </button>
                );
              })}
            </div>
            {lock && <p className="sw-load-err" role="status">{lock}</p>}
            <p className="sw-party-note">Luật chuẩn, thắng {MM_WINS} ván là vô địch. Cấp máy bay và trợ thủ có tác dụng.</p>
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
            {queued ? (
              <>
                <p className="sw-queue-n">Đang tìm trận · <b className="sw-num">{mmss(q?.wait ?? 0)}</b></p>
                <p className="sw-party-note">Hàng chờ {MODES.find(m => m.id === mode)?.name}: <b className="sw-num">{Math.min(q?.n ?? size, MM_FULL)}/{MM_FULL}</b> người</p>
                <button className="sw-btn sw-btn-block" disabled={busy} onClick={() => run(leaveQueue)}>Huỷ tìm</button>
              </>
            ) : isHost ? (
              <>
                <p className="sw-queue-n">{MODES.find(m => m.id === mode)?.name} · tổ <b className="sw-num">{size}</b> người</p>
                <p className="sw-party-note">{size >= MM_FULL && mode === "team" ? "Tổ đủ 4 người: vào trận ngay, chia 2 phe trong tổ." : "Server ghép thêm người lạ cho đủ trận."}</p>
                <button className="sw-btn sw-btn-primary sw-btn-block" disabled={busy || !!lock || !party} onClick={() => run(joinQueue)}>Tìm trận</button>
              </>
            ) : <p className="sw-coop-wait" role="status">Chờ chủ tổ tìm trận…</p>}
            {err && <p className="sw-load-err" role="alert">{err}</p>}
          </section>
        </div>
      </div>
    </Stage>
  );
}
