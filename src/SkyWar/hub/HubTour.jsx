/* ─────────────────────────────────────────────
   Giới thiệu các khu trên đảo cho người mới, sau bài học bay: tối cả đảo, chỉ sáng toà nhà đang nói tới.
   Hiện một lần cho mỗi tài khoản trên máy này. Bỏ qua lúc nào cũng được (nút hoặc Esc).
───────────────────────────────────────────── */
import { useEffect } from "react";
import { BUILDINGS } from "./hubMap";
import { Edges, Backdrop } from "./Stage";

// eslint-disable-next-line react-refresh/only-export-components
export const TOUR = [
  { id: "shop", text: "Thuê trợ thủ: drone nhỏ bay kèm giúp bạn mạnh hơn. Ở đây còn bán trang phục và thẻ nhân đôi EXP." },
  { id: "workshop", text: "Nâng cấp máy bay bằng vàng và mảnh sắt, rồi tự cộng điểm vào chỉ số bạn thích. Lắp trợ thủ cũng ở đây." },
  { id: "expedition", text: "Đánh quái và trùm qua từng ải, một mình hoặc cùng 2 bạn. Đây là nơi nhặt mảnh sắt và mảnh trợ thủ." },
  { id: "wheel", text: "Đổ vàng, mảnh và lõi vào vòng quay để lên thẳng cấp cao. Đổ càng nhiều tỉ lệ càng cao, xịt thì mất phần đã đổ nhưng không tụt cấp." },
  { id: "quests", text: "Mỗi ngày có 3 nhiệm vụ. Nhận thưởng đủ cả ba thì mở thêm được rương." },
  { id: "arena", text: "Đấu với người thật: 2 đấu 2 hoặc đấu đơn, đi một mình hay rủ bạn vào tổ bay đều được." },
  { id: "guild", text: "Vào bang để trò chuyện và cùng nhau kiếm điểm tuần. Đủ Lv10 thì tự lập bang được." },
];

export default function HubTour({ step, onStep, onClose, finalLabel, onFinal }) {
  const b = BUILDINGS.find(x => x.id === TOUR[step].id);
  const last = step === TOUR.length - 1;
  useEffect(() => {
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <Backdrop><div className="sw-tour-back" /></Backdrop>
      <div className="sw-tour-dim" aria-hidden="true" style={{ "--tx": `${b.x}px`, "--ty": `${b.y - 50}px` }} />
      <Edges>
        <div className="sw-tour">
          <section className={`sw-tour-card sw-card-box${b.y > 450 ? " top" : ""}`} role="dialog" aria-modal="true" aria-labelledby="sw-tour-h">
            <h2 id="sw-tour-h">{b.name}</h2>
            <p aria-live="polite">{TOUR[step].text}</p>
            <div className="sw-tour-row">
              <button className="sw-btn sw-btn-sm" onClick={onClose}>{last ? "Xem sảnh" : "Bỏ qua"}</button>
              <span className="sw-num" aria-label={`Khu ${step + 1} trên ${TOUR.length}`}>{step + 1}/{TOUR.length}</span>
              <button className="sw-btn sw-btn-sm sw-btn-primary" autoFocus onClick={last ? onFinal : () => onStep(step + 1)}>{last ? finalLabel : "Tiếp"}</button>
            </div>
          </section>
        </div>
      </Edges>
    </>
  );
}
