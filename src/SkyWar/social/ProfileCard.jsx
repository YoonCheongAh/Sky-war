/* ─────────────────────────────────────────────
   Hồ sơ phi công: chân dung có khung, hạng 1v1 / 2v2 (điểm, thắng, tỉ lệ chính xác trong trận rank),
   thành tích đấu người, ải đã qua, máy bay và trợ thủ đang mang. Hồ sơ của mình thì chọn được khung.
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import Modal from "../hub/Modal";
import { FramedAvatar, TierIcon } from "./SocialArt";
import { useSocial } from "./SocialContext";
import { FRAMES, frameOpen } from "../skyWarProfile";
import { RANK_MODES, RANK_NAME } from "../skyWarRank";
import { KINDS } from "../skyWarTeams";
import { helperOf } from "../skyWarHelpers";
import { HelperFace } from "../shop/HelperArt";

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");

export default function ProfileCard({ id }) {
  const { social, setFrame, user } = useAuth();
  const s = useSocial();
  const [p, setP] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const mine = id === user?.id;
  useEffect(() => {
    let live = true;
    social.pilot(id).then(v => { if (live) setP(v); }).catch(e => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [id, social, user?.frame]);

  const wear = async f => {
    if (!frameOpen(f, p) || busy) return;
    setBusy(true);
    try { await setFrame(f.id); setP(v => ({ ...v, frame: f.id })); } catch (e) { setNote(e.message); } finally { setBusy(false); }
  };
  const add = async () => {
    setBusy(true);
    try { await social.addFriend(p.name); setNote("Đã gửi lời mời kết bạn."); s.reload(); } catch (e) { setNote(e.message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Hồ sơ phi công" onClose={s.close} className="sw-prof">
      {err && <p className="sw-load-err" role="alert">{err}</p>}
      {!p && !err && <p className="sw-prof-wait">Đang tải hồ sơ…</p>}
      {p && (
        <>
          <header className="sw-prof-head">
            <FramedAvatar name={p.name} avatar={p.avatar} frame={p.frame} size={88} />
            <div>
              <h2>{p.name}</h2>
              <p><span className="sw-num">Lv {p.level}</span>{mine ? " · Hồ sơ của bạn" : p.online ? <> · <b className="sw-on">Đang online</b></> : " · Offline"}</p>
              {p.guild && <p className="sw-prof-guild">Bang <b>{p.guild}</b></p>}
              {!mine && user && (
                <div className="sw-prof-act">
                  {s.isFriend(p.id) ? <button className="sw-btn sw-btn-sm" onClick={() => s.openFriends(p.id)}>Nhắn tin</button>
                    : s.pending(p.id) ? <em>Đang chờ đồng ý kết bạn</em>
                      : <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={add}>Kết bạn</button>}
                </div>
              )}
            </div>
          </header>
          {note && <p className="sw-prof-note" role="status">{note}</p>}

          <div className="sw-prof-mid">
          <section className="sw-prof-ranks">
            {RANK_MODES.map(m => {
              const r = p.rank[m];
              return (
                <div key={m} className="sw-prof-rank">
                  <TierIcon tid={r.tid} size={3} label={r.tier} />
                  <div>
                    <small>Rank {RANK_NAME[m]}</small>
                    <b>{r.tier}</b>
                    <span className="sw-num">{r.n ? `${r.rt} điểm · cao nhất ${r.best}` : "Chưa đánh trận nào"}</span>
                    {r.n > 0 && <span className="sw-num">{r.w}/{r.n} thắng ({pct(r.w, r.n)}) · chính xác {r.acc ?? 0}%</span>}
                  </div>
                </div>
              );
            })}
          </section>

          <ul className="sw-prof-stats">
            <li><small>Trận đấu người</small><b className="sw-num">{p.stats.matches}</b></li>
            <li><small>Thắng</small><b className="sw-num">{pct(p.stats.wins, p.stats.matches)}</b></li>
            <li><small>Hạ / bị hạ</small><b className="sw-num">{p.stats.kills}/{p.stats.deaths}</b></li>
            <li><small>Ải đã qua</small><b className="sw-num">{p.exped.cleared}</b></li>
          </ul>
          </div>

          <section className="sw-prof-gear">
            <div>
              <h3>Máy bay</h3>
              <ul>{KINDS.map((k, i) => <li key={k.name}>{k.name} <b className="sw-num">Lv{p.planes[i]}</b></li>)}</ul>
            </div>
            <div>
              <h3>Trợ thủ mang theo</h3>
              <div className="sw-prof-helpers">
                {p.helpers.length ? p.helpers.map(h => {
                  const x = helperOf(h.id);
                  return x && <span key={h.id} title={`${x.name} cấp ${h.lv}`}><HelperFace helper={x} lv={h.lv} size={44} /><small className="sw-num">Lv{h.lv}</small></span>;
                }) : <em>Chưa mang trợ thủ</em>}
              </div>
            </div>
          </section>

          {mine && (
            <section className="sw-prof-frames">
              <h3>Khung chân dung</h3>
              <div role="radiogroup" aria-label="Khung chân dung">
                {FRAMES.map(f => {
                  const ok = frameOpen(f, p);
                  return (
                    <button key={f.id} role="radio" aria-checked={p.frame === f.id} disabled={!ok || busy}
                      className={`sw-prof-frame${p.frame === f.id ? " on" : ""}${ok ? "" : " locked"}`} onClick={() => wear(f)} title={ok ? f.name : `Chưa mở: ${f.need}`}>
                      <FramedAvatar name={p.name} avatar={p.avatar} frame={f.id} size={44} />
                      <small>{f.name}</small>
                      {!ok && <em>{f.need}</em>}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </Modal>
  );
}
