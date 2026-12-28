/* ─────────────────────────────────────────────
   Trạng thái xã hội dùng chung cho mọi màn sau đăng nhập (bọc ở SkyWarShell):
   danh sách bạn + lời mời kết bạn, tin nhắn riêng (giữ trong phiên), lời mời vào tổ / phòng ải,
   và hộp thoại đang mở (hồ sơ, bạn bè, bảng xếp hạng).
   Hộp thoại phải nằm trong Stage của từng màn để co giãn đúng, nên mỗi màn tự đặt <SocialLayer /> (SocialLayer.jsx).
───────────────────────────────────────────── */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { onDm, onInvite, onPresence, onReconnect, onSocial, sendDm } from "../skyWarService";
import { connect } from "../skyWarNet";

const Ctx = createContext(null);
const EMPTY = { friends: [], incoming: [], outgoing: [] };
const RELOAD_MS = 30_000; // tải lại danh sách (ai đang online) định kỳ
const INVITE_MS = 90_000; // lời mời cũ hơn thì tự tắt (tổ / phòng thường đã đi mất)

export function SocialProvider({ children, onAcceptInvite }) {
  const { user, social } = useAuth();
  const uid = user?.id ?? null;
  const [data, setData] = useState(EMPTY);
  const [threads, setThreads] = useState({}); // id bạn → [{ from, text, at }]
  const loaded = useRef({});                  // id bạn → đã tải lịch sử
  const [unread, setUnread] = useState({});
  const [invites, setInvites] = useState([]);
  const [dialog, setDialog] = useState(null); // { kind: "profile", id } | { kind: "friends", dm? } | { kind: "top" }
  const openDm = useRef(null);
  const acceptRef = useRef(onAcceptInvite);
  useEffect(() => { acceptRef.current = onAcceptInvite; }, [onAcceptInvite]);

  const reload = useCallback(() => {
    if (!uid) return;
    social.friends().then(d => {
      setData(d);
      // tin nhận lúc không online: máy chủ đếm hộ
      setUnread(u => { const n = { ...u }; for (const [id, k] of Object.entries(d.unread ?? {})) if (openDm.current !== id) n[id] = Math.max(n[id] ?? 0, k); return n; });
    }).catch(() => {});
  }, [uid, social]);
  // mở kết nối ngay khi có phi công: ngồi ở sảnh cũng tính là online, nhận được tin nhắn và lời mời
  const pilot = !!user?.pilot;
  useEffect(() => { if (uid && pilot) connect(); }, [uid, pilot]);
  useEffect(() => {
    if (!uid) return undefined;
    reload();
    const t = setInterval(reload, RELOAD_MS);
    const offs = [onSocial(reload), onPresence(m => setData(d => ({ ...d, friends: d.friends.map(f => (f.id === m.id ? { ...f, online: m.on } : f)).sort((a, b) => b.online - a.online) })))];
    return () => { clearInterval(t); offs.forEach(f => f()); };
  }, [uid, reload]);

  useEffect(() => onDm(m => {
    const other = m.from.id === uid ? m.to : m.from.id;
    setThreads(t => ({ ...t, [other]: [...(t[other] ?? []), { from: m.from.id, text: m.text, at: m.at }].slice(-100) }));
    if (m.from.id !== uid && openDm.current !== other) setUnread(u => ({ ...u, [other]: (u[other] ?? 0) + 1 }));
  }), [uid]);
  useEffect(() => {
    const timers = new Set();
    const off = onInvite(inv => {
      setInvites(list => [...list.filter(x => x.from.id !== inv.from.id), inv].slice(-3));
      timers.add(setTimeout(() => setInvites(list => list.filter(x => x !== inv)), INVITE_MS));
    });
    return () => { off(); timers.forEach(clearTimeout); };
  }, []);

  /** Mở cuộc trò chuyện: tải lịch sử lần đầu, xoá đếm chưa đọc */
  const viewDm = useCallback(id => {
    openDm.current = id;
    if (!id) return;
    setUnread(u => ({ ...u, [id]: 0 }));
    if (!loaded.current[id]) {
      loaded.current[id] = true;
      social.dmHistory(id).then(msgs => setThreads(t => ({ ...t, [id]: [...msgs, ...(t[id] ?? []).filter(m => m.at > (msgs.at(-1)?.at ?? 0))] })))
        .catch(() => { loaded.current[id] = false; }); // mở lại hoặc nối lại mạng thì tải lại
    }
  }, [social]);
  // rớt mạng rồi nối lại: có thể đã lỡ tin nhắn, tải lại cuộc đang mở (cuộc khác tải lại lúc mở)
  useEffect(() => onReconnect(() => { loaded.current = {}; if (openDm.current) viewDm(openDm.current); reload(); }), [viewDm, reload]);
  const dm = useCallback((id, text) => sendDm(id, text).then(r => {
    // tin của mình: máy chủ không gửi lại tab này, tự thêm vào
    setThreads(t => ({ ...t, [id]: [...(t[id] ?? []), { from: uid, text: text.trim().slice(0, 200), at: r.at ?? Date.now() }].slice(-100) }));
  }), [uid]);

  const dropInvite = useCallback(inv => setInvites(list => list.filter(x => x !== inv)), []);
  const acceptInvite = useCallback(inv => { dropInvite(inv); acceptRef.current?.(inv); }, [dropInvite]);

  const value = useMemo(() => ({
    ...data, threads, unread, invites, dialog, uid,
    unreadTotal: Object.values(unread).reduce((a, b) => a + b, 0),
    reload, viewDm, dm, dropInvite, acceptInvite,
    isFriend: id => data.friends.some(f => f.id === id),
    pending: id => data.outgoing.some(f => f.id === id) || data.incoming.some(f => f.id === id),
    openProfile: id => setDialog({ kind: "profile", id }),
    openFriends: dmId => setDialog({ kind: "friends", dm: dmId ?? null }),
    openTop: () => setDialog({ kind: "top" }),
    close: () => setDialog(null),
  }), [data, threads, unread, invites, dialog, uid, reload, viewDm, dm, dropInvite, acceptInvite]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSocial = () => useContext(Ctx);
