/* ─────────────────────────────────────────────
   Gửi lỗi của trang về máy chủ (POST /client-error) để biết người chơi gặp gì.
   Chỉ gửi câu báo lỗi, vị trí trong code, phiên bản và loại trình duyệt; không gửi tên hay vé đăng nhập.
   Lỗi giống nhau chỉ gửi một lần, tối đa 5 lỗi mỗi lần mở trang.
───────────────────────────────────────────── */
import { httpBase } from "../SkyWar/skyWarNet";

const MAX = 5;
const sent = new Set();
// lỗi của tiện ích trình duyệt / vô hại: bỏ qua
const NOISE = /ResizeObserver loop|^Script error\.?$|extension:\/\//i;

export function reportError(e, where = "") {
  try {
    const msg = String(e?.message ?? e ?? "").slice(0, 300);
    const stack = String(e?.stack ?? "").slice(0, 2000);
    if (!msg || NOISE.test(msg) || NOISE.test(stack) || sent.has(msg) || sent.size >= MAX) return;
    sent.add(msg);
    fetch(`${httpBase()}/client-error`, {
      method: "POST", keepalive: true, headers: { "content-type": "application/json" },
      body: JSON.stringify({ msg, stack, where, ver: import.meta.env.VITE_APP_VER ?? "", ua: navigator.userAgent }),
    }).catch(() => {});
  } catch { /* báo lỗi mà lại lỗi thì thôi */ }
}

export function watchErrors() {
  window.addEventListener("error", e => { if (e.error || e.message) reportError(e.error ?? e.message, "window"); });
  window.addEventListener("unhandledrejection", e => reportError(e.reason, "promise"));
}
