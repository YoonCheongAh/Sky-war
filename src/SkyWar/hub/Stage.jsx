/* ─────────────────────────────────────────────
   Khung 1280×720 co giãn theo cửa sổ (giữ tỉ lệ 16:9, căn giữa).
   Phần thừa hai bên tô màu `bg` (biển ở sảnh) để nhìn như tràn màn hình.

   Mới: `safe` = vùng giữa phải luôn thấy trọn (vd. các toà nhà ở sảnh). Có `safe` thì khung
   phóng to tới mức lấp kín cửa sổ (cắt bớt mép biển), miễn vùng giữa đó vẫn nằm gọn trong cửa sổ.
   Không có `safe` (phòng chờ) thì giữ trọn khung. Màn trận dùng MATCH_SAFE (SkyWarApp): lấp kín, cắt rất ít mép.

   Lớp mép (<Edges>) phủ kín cả cửa sổ, cùng tỉ lệ phóng với khung.
   Thanh HUD đặt trong <Edges> thì luôn bám mép cửa sổ, cửa sổ không đúng 16:9
   cũng không bị trôi vào giữa màn hình.
───────────────────────────────────────────── */
import { createContext, useContext, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { measure } from "./stageFit";

const EdgeLayer = createContext(null);
const BackLayer = createContext(null);

/** Đặt nội dung bám mép cửa sổ (toạ độ theo pixel khung, đã nhân tỉ lệ) */
export function Edges({ children }) {
  const node = useContext(EdgeLayer);
  return node ? createPortal(children, node) : null;
}

/** mới: nội dung phủ kín cửa sổ, nằm DƯỚI khung (vd. nền mờ lấp hai dải thừa bên cạnh trận đấu) */
export function Backdrop({ children }) {
  const node = useContext(BackLayer);
  return node ? createPortal(children, node) : null;
}

export default function Stage({ bg = "#1a1e2e", children, label, safe = null }) {
  const [v, setV] = useState(() => measure(safe));
  const [layer, setLayer] = useState(null);
  const [back, setBack] = useState(null);
  useEffect(() => {
    const on = () => setV(measure(safe));
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, [safe]);
  return (
    <div className="sw-shell" style={{ background: bg }}>
      <div ref={setBack} className="sw-back" />
      <EdgeLayer.Provider value={layer}>
        <BackLayer.Provider value={back}>
          <main className="sw-st" aria-label={label} style={{ transform: `translate(-50%,-50%) scale(${v.k * v.sx},${v.k * v.sy})`, "--crop-x": `${v.cx}px`, "--crop-y": `${v.cy}px` }}>
            {children}
          </main>
        </BackLayer.Provider>
      </EdgeLayer.Provider>
      <div ref={setLayer} className="sw-edges" style={{ width: v.w / v.k, height: v.h / v.k, transform: `scale(${v.k})`, "--ek": v.k }} />
    </div>
  );
}
