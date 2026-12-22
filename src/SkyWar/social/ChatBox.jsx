/* Khung chat trong tổ bay (ch="party") hoặc phòng chờ / phòng ải (ch="room"). Tin không lưu lại: chỉ người đang ở đó thấy */
import { useEffect, useRef, useState } from "react";
import { onChat, sendChat } from "../skyWarService";
import { useSocial } from "./SocialContext";

export default function ChatBox({ ch, className = "" }) {
  const s = useSocial();
  const [list, setList] = useState([]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const box = useRef(null);
  useEffect(() => onChat(m => { if (m.ch === ch) setList(l => [...l, m].slice(-40)); }), [ch]);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [list.length]);
  const send = async e => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setErr("");
    try { await sendChat(ch, t); setText(""); } catch (x) { setErr(x.message); }
  };
  return (
    <div className={`sw-chat ${className}`}>
      <div className="sw-chat-list" ref={box} aria-live="polite" aria-label={ch === "party" ? "Chat tổ bay" : "Chat phòng"}>
        {!list.length && <p className="sw-chat-empty">{ch === "party" ? "Chat với tổ bay ở đây." : "Chat với mọi người trong phòng."}</p>}
        {list.map((m, i) => (
          <p key={`${m.at}-${i}`} className={m.from.id === s?.uid ? "me" : ""}><b>{m.from.name}:</b> {m.text}</p>
        ))}
      </div>
      <form className="sw-chat-form" onSubmit={send}>
        <input className="sw-input" value={text} maxLength={200} placeholder="Nhắn…" aria-label="Tin nhắn" onChange={e => setText(e.target.value)}
          onKeyDown={e => e.stopPropagation()} />
        <button className="sw-btn sw-btn-sm" type="submit" disabled={!text.trim()}>Gửi</button>
      </form>
      {err && <p className="sw-load-err" role="alert">{err}</p>}
    </div>
  );
}
