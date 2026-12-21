/* ─────────────────────────────────────────────
   Khung 1280×720 co giãn theo cửa sổ (giữ tỉ lệ 16:9, căn giữa).
   Phần thừa hai bên tô màu `bg` (biển ở sảnh) để nhìn như tràn màn hình.
───────────────────────────────────────────── */
import { useEffect, useState } from "react";

export const STAGE_W = 1280, STAGE_H = 720;
const fit = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);

export default function Stage({ bg = "#1a1e2e", children, label }) {
  const [k, setK] = useState(fit);
  useEffect(() => {
    const on = () => setK(fit());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return (
    <div className="sw-shell" style={{ background: bg }}>
      <main className="sw-st" aria-label={label} style={{ transform: `translate(-50%,-50%) scale(${k})` }}>
        {children}
      </main>
    </div>
  );
}
