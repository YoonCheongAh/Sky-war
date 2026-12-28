/* Esc ở một màn = về màn trước. Đang mở hộp thoại / bảng xổ thì Esc chỉ đóng thứ đó, đang gõ chữ thì chỉ thôi gõ.
   Nghe ở pha capture để chạy trước hộp thoại: nếu hộp thoại đóng trước thì ở đây không còn thấy nó và sẽ văng luôn khỏi màn
   (người chơi bấm Esc đóng "Bạn bè" mà rời cả phòng ải). */
import { useEffect, useRef } from "react";

const BLOCK = ".sw-modal-bg,[role=dialog],.sw-exmenu";

export default function useEscExit(onExit, on = true) {
  const ref = useRef(onExit);
  useEffect(() => { ref.current = onExit; }, [onExit]);
  useEffect(() => {
    if (!on) return undefined;
    const k = e => {
      if (e.key !== "Escape" || e.repeat || document.querySelector(BLOCK)) return;
      const el = document.activeElement;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName)) { el.blur(); return; }
      ref.current();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [on]);
}
