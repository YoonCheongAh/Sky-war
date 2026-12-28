/* Khung chat trong tổ bay (ch="party"), phòng chờ / phòng ải (ch="room") hoặc bang (ch="guild").
   Tổ / phòng không lưu tin: chỉ người đang ở đó thấy. Bang lưu 50 tin gần nhất, truyền vào seed */
import { useEffect, useRef, useState } from "react";
import { onChat, sendChat } from "../skyWarService";
import { useSocial } from "./SocialContext";

const EMPTY = { party: "Chat với tổ bay ở đây.", room: "Chat với mọi người trong phòng.", guild: "Chưa có tin nào. Chào cả bang đi!" };
const LABEL = { party: "Chat tổ bay", room: "Chat phòng", guild: "Chat bang" };

export default function ChatBox({ ch, seed = null, onNew = null, className = "" }) {
  const s = useSocial();
  const [list, setList] = useState(() => seed ?? []);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const box = useRef(null);
  const newRef = useRef(onNew);
  useEffect(() => { newRef.current = onNew; }, [onNew]);
  useEffect(() => onChat(m => { if (m.ch !== ch) return; setList(l => [...l, m].slice(-50)); newRef.current?.(m); }), [ch]);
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
      <div className="sw-chat-list" ref={box} aria-live="polite" aria-label={LABEL[ch]}>
        {!list.length && <p className="sw-chat-empty">{EMPTY[ch]}</p>}
        {list.map((m, i) => (
          <p key={`${m.at}-${i}`} className={m.from.id === s?.uid ? "me" : ""}><b>{m.from.name}:</b> {m.text}</p>
        ))}
      </div>
      {err && <div className="sw-errpop"><p className="sw-load-err" role="alert">{err}</p></div>}
      <form className="sw-chat-form" onSubmit={send}>
        <input className="sw-input" value={text} maxLength={200} placeholder="Nhắn…" aria-label="Tin nhắn" onChange={e => setText(e.target.value)}
          onKeyDown={e => e.stopPropagation()} />
        <button className="sw-btn sw-btn-sm" type="submit" disabled={!text.trim()}>Gửi</button>
      </form>
    </div>
  );
}
