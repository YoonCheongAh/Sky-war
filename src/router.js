/* ─────────────────────────────────────────────
   Link mời: ?room=ABC123 điền sẵn mã phòng.
   Cả trang chỉ có Sky War nên không cần định tuyến theo đường dẫn.
───────────────────────────────────────────── */
import { useEffect, useRef } from "react";

const ROOM_CODE_RE = /^[A-Z0-9]{6}$/;

/** Mã phòng trong link mời (?room=XXXXXX), đã chuẩn hoá; không hợp lệ → "" */
export function readInviteRoom() {
  if (typeof window === "undefined") return "";
  const code = (new URLSearchParams(window.location.search).get("room") || "").trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : "";
}

/** Link mời đầy đủ cho phòng hiện tại */
export function inviteLink(roomId) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("room", roomId);
  return url.toString();
}

function setRoomParam(roomId) {
  const url = new URL(window.location.href);
  if (roomId) url.searchParams.set("room", roomId);
  else url.searchParams.delete("room");
  const next = url.pathname + url.search + url.hash;
  if (next !== window.location.pathname + window.location.search + window.location.hash) {
    window.history.replaceState(null, "", next);
  }
}

/**
 * Giữ ?room= trên URL khớp với phòng đang ở, để thanh địa chỉ luôn là link mời.
 * Chỉ xoá param khi người chơi RỜI phòng (roomId: có → rỗng), không xoá lúc mới
 * mount — để link mời vẫn còn cho tới khi người được mời bấm vào phòng.
 */
export function useRoomUrlSync(roomId) {
  const prev = useRef(roomId);
  useEffect(() => {
    if (roomId) setRoomParam(roomId);
    else if (prev.current) setRoomParam(null);
    prev.current = roomId;
  }, [roomId]);
}

/** Copy link mời; trả về Promise để nơi gọi có thể hiện thông báo */
export function copyInviteLink(roomId) {
  return navigator.clipboard?.writeText(inviteLink(roomId)).catch(() => {});
}
