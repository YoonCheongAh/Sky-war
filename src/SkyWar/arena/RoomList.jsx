/* ─────────────────────────────────────────────
   Danh sách phòng tuỳ chọn đang mở (chủ phòng tắt "Hiện trong danh sách" thì không thấy). Tự làm mới 5 giây một lần.
───────────────────────────────────────────── */
import { useCallback, useEffect, useState } from "react";
import UserAvatar from "../../components/UserAvatar";
import { listRooms } from "../skyWarService";
import { getMap } from "../skyWarMaps";

const mapName = id => (id === "random" ? "Ngẫu nhiên" : getMap(id)?.name ?? id);

export default function RoomList({ onClose, onJoin, onCreate }) {
  const [rooms, setRooms] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    listRooms().then(r => { setRooms(r); setErr(""); }).catch(e => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sw-modal sw-card-box sw-rooms" role="dialog" aria-modal="true" aria-labelledby="sw-rooms-h">
        <button className="sw-btn sw-modal-x" onClick={onClose} aria-label="Đóng">✕</button>
        <h2 id="sw-rooms-h">Danh sách phòng</h2>
        <div className="sw-rooms-bar">
          <span>{rooms ? `${rooms.length} phòng đang mở` : "Đang tải…"}</span>
          <button className="sw-btn sw-btn-sm" onClick={load}>Làm mới</button>
        </div>
        {err && <p className="sw-load-err" role="alert">{err}</p>}
        {rooms && !rooms.length && !err && (
          <>
            <p className="sw-rooms-empty">Chưa có phòng nào đang mở. Mở một phòng, người khác sẽ thấy nó ở đây.</p>
            <button className="sw-btn sw-btn-primary" onClick={onCreate}>Tạo phòng tuỳ chọn</button>
          </>
        )}
        {rooms?.length > 0 && (
          <ul className="sw-rooms-list">
            {rooms.map(r => {
              const full = r.n >= r.cap;
              return (
                <li key={r.id} className={r.playing || full ? "off" : ""}>
                  <UserAvatar className="sw-rooms-av" name={r.host} avatar={r.avatar} />
                  <div className="sw-rooms-info">
                    <b>Phòng của {r.host}</b>
                    <span>{r.mode === "team" ? "Chia phe" : "Đấu đơn"} · {mapName(r.map)} · <span className="sw-rooms-code">{r.id}</span></span>
                  </div>
                  <span className="sw-rooms-n sw-num">{r.n}/{r.cap}</span>
                  {r.playing ? <em>Đang đấu</em> : full ? <em>Đầy</em>
                    : <button className="sw-btn sw-btn-primary sw-btn-sm" onClick={() => onJoin(r.id)}>Vào</button>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
