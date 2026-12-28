/* ─────────────────────────────────────────────
   Bạn bè: danh sách (ai đang online lên đầu), lời mời kết bạn, thêm bạn theo tên phi công,
   nhắn tin riêng, mời vào tổ bay / phòng ải đang ngồi (invite = "party" | "coop" | "room" | null tuỳ màn).
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import Modal from "../hub/Modal";
import { FramedAvatar } from "./SocialArt";
import { useSocial } from "./SocialContext";
import { inviteFriend } from "../skyWarService";

const hhmm = t => new Date(t).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

function Dm({ friend, onBack }) {
  const s = useSocial();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const list = s.threads[friend.id] ?? [];
  const box = useRef(null);
  const { viewDm } = s;
  useEffect(() => { viewDm(friend.id); return () => viewDm(null); }, [friend.id, viewDm]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [list.length]);
  const send = async e => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setErr("");
    try { await s.dm(friend.id, t); setText(""); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="sw-dm">
      <div className="sw-dm-head">
        <button className="sw-btn sw-btn-sm" onClick={onBack}>← Bạn bè</button>
        <FramedAvatar name={friend.name} avatar={friend.avatar} frame={friend.frame} size={32} />
        <b>{friend.name}</b>{friend.online && <span className="sw-on">● online</span>}
      </div>
      <div className="sw-dm-list" ref={box} aria-live="polite">
        {!list.length && <p className="sw-prof-wait">Chưa có tin nhắn. Gửi lời chào đi!</p>}
        {list.map((m, i) => (
          <p key={`${m.at}-${i}`} className={m.from === s.uid ? "me" : ""}><span>{m.text}</span><small className="sw-num">{hhmm(m.at)}</small></p>
        ))}
      </div>
      {err && <div className="sw-errpop"><p className="sw-load-err" role="alert">{err}</p></div>}
      <form className="sw-dm-form" onSubmit={send}>
        <input className="sw-input" value={text} maxLength={200} placeholder="Nhắn tin…" aria-label={`Nhắn cho ${friend.name}`} onChange={e => setText(e.target.value)} autoFocus />
        <button className="sw-btn sw-btn-primary sw-btn-sm" type="submit" disabled={!text.trim()}>Gửi</button>
      </form>
    </div>
  );
}

export default function FriendsPanel({ invite, dmId }) {
  const { social } = useAuth();
  const s = useSocial();
  const [tab, setTab] = useState(s.incoming.length && !dmId ? "req" : "list");
  const [chat, setChat] = useState(dmId ?? null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(null); // id đang hỏi xoá
  const [sent, setSent] = useState({});
  const run = async (fn, ok) => {
    setBusy(true); setNote("");
    try { await fn(); if (ok) setNote(ok); s.reload(); } catch (e) { setNote(e.message); } finally { setBusy(false); }
  };
  const go = t => { setTab(t); setNote(""); setSure(null); };
  const friend = chat && s.friends.find(f => f.id === chat);
  const online = s.friends.filter(f => f.online).length;

  return (
    <Modal title="Bạn bè" onClose={s.close} className="sw-friends">
      <h2>Bạn bè</h2>
      {friend ? <Dm friend={friend} onBack={() => setChat(null)} /> : (
        <>
          <div className="sw-tabs" role="tablist">
            <button role="tab" aria-selected={tab === "list"} className="sw-btn" onClick={() => go("list")}>
              Bạn bè <span className="sw-num">{online}/{s.friends.length}</span>
            </button>
            <button role="tab" aria-selected={tab === "req"} className="sw-btn" onClick={() => go("req")}>
              Lời mời {s.incoming.length > 0 && <em className="sw-badge sw-num">{s.incoming.length}</em>}
            </button>
            <button role="tab" aria-selected={tab === "add"} className="sw-btn" onClick={() => go("add")}>Thêm bạn</button>
          </div>
          <p className="sw-prof-note sw-fr-note" role="status">{note}</p>

          {tab === "list" && (
            <ul className="sw-fr-list">
              {!s.friends.length && <li className="empty">Chưa có bạn nào. Vào "Thêm bạn" và nhập tên phi công của bạn ấy.</li>}
              {s.friends.map(f => (
                <li key={f.id} className={f.online ? "on" : ""}>
                  <button className="sw-fr-who" onClick={() => s.openProfile(f.id)} title="Xem hồ sơ">
                    <FramedAvatar name={f.name} avatar={f.avatar} frame={f.frame} size={40} />
                    <span><b>{f.name}</b><small>{f.online ? "● Đang online" : "Offline"} · <span className="sw-num">Lv {f.level}</span></small></span>
                  </button>
                  <div className="sw-fr-act">
                    {invite && f.online && (
                      <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy || sent[f.id]}
                        onClick={() => run(() => inviteFriend(f.id, invite).then(() => { setSent(v => ({ ...v, [f.id]: true })); setTimeout(() => setSent(v => ({ ...v, [f.id]: false })), 5000); }), `Đã mời ${f.name}.`)}>
                        {sent[f.id] ? "Đã mời" : "Mời"}
                      </button>
                    )}
                    <button className="sw-btn sw-btn-sm" onClick={() => setChat(f.id)}>
                      Nhắn{s.unread[f.id] > 0 && <em className="sw-badge sw-num">{s.unread[f.id]}</em>}
                    </button>
                    <button className={`sw-btn sw-btn-sm${sure === f.id ? " sw-btn-danger" : ""}`} disabled={busy}
                      onClick={() => (sure === f.id ? run(() => social.dropFriend(f.id), `Đã xoá ${f.name}.`).then(() => setSure(null)) : setSure(f.id))}>
                      {sure === f.id ? "Chắc chưa?" : "Xoá"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {tab === "req" && (
            <ul className="sw-fr-list">
              {!s.incoming.length && !s.outgoing.length && <li className="empty">Không có lời mời nào.</li>}
              {s.incoming.map(f => (
                <li key={f.id}>
                  <button className="sw-fr-who" onClick={() => s.openProfile(f.id)}>
                    <FramedAvatar name={f.name} avatar={f.avatar} frame={f.frame} size={40} />
                    <span><b>{f.name}</b><small>muốn kết bạn · <span className="sw-num">Lv {f.level}</span></small></span>
                  </button>
                  <div className="sw-fr-act">
                    <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy} onClick={() => run(() => social.acceptFriend(f.id), `Đã kết bạn với ${f.name}.`)}>Đồng ý</button>
                    <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => run(() => social.dropFriend(f.id))}>Từ chối</button>
                  </div>
                </li>
              ))}
              {s.outgoing.map(f => (
                <li key={f.id} className="out">
                  <button className="sw-fr-who" onClick={() => s.openProfile(f.id)}>
                    <FramedAvatar name={f.name} avatar={f.avatar} frame={f.frame} size={40} />
                    <span><b>{f.name}</b><small>đã gửi lời mời, chờ đồng ý</small></span>
                  </button>
                  <div className="sw-fr-act">
                    <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => run(() => social.dropFriend(f.id))}>Huỷ</button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {tab === "add" && (
            <form className="sw-fr-add" onSubmit={e => { e.preventDefault(); if (name.trim()) run(() => social.addFriend(name.trim()).then(() => setName("")), "Đã gửi lời mời kết bạn."); }}>
              <label htmlFor="sw-fr-name">Tên phi công</label>
              <div>
                <input id="sw-fr-name" className="sw-input" value={name} maxLength={16} placeholder="Nhập đúng tên phi công" onChange={e => setName(e.target.value)} autoFocus />
                <button className="sw-btn sw-btn-primary sw-btn-sm" type="submit" disabled={busy || !name.trim()}>Gửi lời mời</button>
              </div>
              <p className="sw-prof-note">Cũng có thể bấm vào tên ai đó ở Bảng xếp hạng rồi chọn "Kết bạn".</p>
            </form>
          )}
        </>
      )}
    </Modal>
  );
}
