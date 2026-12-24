/* ─────────────────────────────────────────────
   Bài học bay: thẻ hướng dẫn trên đầu màn chơi và bảng kết thúc.
───────────────────────────────────────────── */
import ItemIcon from "../ItemIcon";
import { TUT_STEPS, ITEM_TOUR } from "../skyWarTutorial.js";

/** Thẻ hướng dẫn. Cao cố định: đổi bước hay hiện lời nhắc thì không nhảy chỗ */
export default function TutorialCard({ step, ok, note, held, item, read }) {
  const s = TUT_STEPS[Math.min(step, TUT_STEPS.length - 1)];
  const it = s.id === "items" && !ok ? ITEM_TOUR[item] : null; // món đang thả ở bước đồ hỗ trợ
  const text = ok ? note : s.id === "missile" && held ? "Đã có tên lửa! Chĩa về mục tiêu rồi phóng." : note || (it ? `Bay tới nhặt món tiếp theo: ${it.name}.` : s.text);
  return (
    <div className={`sw-tut${ok ? " ok" : ""}`} role="status">
      <div className="sw-tut-head">
        <b>{s.title}</b>
        <span className="sw-tut-keys" aria-hidden="true">{!ok && s.keys.map(k => <kbd key={k}>{k}</kbd>)}</span>
        <span className="sw-tut-dots" aria-label={`Bước ${step + 1} trên ${TUT_STEPS.length}`}>
          {TUT_STEPS.map((x, i) => <i key={x.id} className={i < step || (i === step && ok) ? "done" : i === step ? "on" : ""} />)}
        </span>
      </div>
      <p>{it && <span className="sw-tut-item" aria-hidden="true"><ItemIcon type={it.type} scale={read ? 2 : 1.5} /></span>}{text}</p>
    </div>
  );
}

/** Bảng kết thúc. res: null đang nhận thưởng | { gold } | { error } */
export function TutorialEnd({ res, onGo, onRetry }) {
  return (
    <div className="sw-overlay">
      <div className="sw-card win sw-tut-end" role="dialog" aria-labelledby="sw-tut-h">
        <h2 className="sw-card-title" id="sw-tut-h">Xong bài học!</h2>
        <p className="sw-tut-got" role="status">
          {!res ? "Đang nhận thưởng…" : res.error ? res.error : res.gold > 0 ? <>Thưởng <b className="sw-num">+{res.gold} vàng</b></> : "Bạn đã nhận thưởng bài học này trước đó."}
        </p>
        <p className="sw-card-sub">Đủ để thuê một trợ thủ: drone nhỏ bay kèm bạn.</p>
        <div className="sw-card-actions">
          {res?.error
            ? <button className="sw-btn sw-btn-primary" onClick={onRetry}>Nhận lại</button>
            : <button className="sw-btn sw-btn-primary" onClick={() => onGo("hub")}>Ra sảnh</button>}
          <button className="sw-btn" onClick={() => onGo("shop")}>Thuê trợ thủ</button>
          <button className="sw-btn" onClick={() => onGo("expedition")}>Vào ải đầu tiên</button>
        </div>
      </div>
    </div>
  );
}
