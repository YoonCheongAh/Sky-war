/* Hộp thoại chung (phòng chờ, menu trong trận): Esc hoặc bấm ra ngoài để đóng */
import { useEffect } from "react";

export default function Modal({ title, onClose, wide, className = "", children }) {
  useEffect(() => {
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sw-modal sw-card-box${wide ? " sw-modal-wide" : ""} ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        <button className="sw-btn sw-modal-x" onClick={onClose} aria-label="Đóng">✕</button>
        {children}
      </div>
    </div>
  );
}
