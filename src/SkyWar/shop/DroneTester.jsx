/* ─────────────────────────────────────────────
   Phòng tập: thử trợ thủ (drone) bất kỳ, kể cả chưa thuê, ở cấp tuỳ chọn.
   Chỉ đổi đồ mang theo trong phòng tập (không lưu, không ảnh hưởng tài khoản).
   Để cả hai ô bay theo, máy bay tạm tính ít nhất Lv5 (cấp mở ô thứ hai).
───────────────────────────────────────────── */
import { useState } from "react";
import { HELPERS, HELPER_MAX_LV, SLOT_LEVELS, RARITIES, ROLES, helperOf, effectText } from "../skyWarHelpers";
import { HelperFace } from "./HelperArt";

const MIN_PLANE = SLOT_LEVELS[SLOT_LEVELS.length - 1];

export default function DroneTester({ picks, onPicks, onReset }) {
  const [slot, setSlot] = useState(0);
  const cur = picks[slot];
  const set = (i, v) => onPicks(picks.map((x, j) => (j === i ? v : x)));
  const choose = id => {
    const other = picks[1 - slot];
    if (other?.id === id) return; // không mang 2 chiếc giống nhau
    set(slot, id ? { id, lv: cur?.lv ?? 5 } : null);
  };
  const h = cur?.id ? helperOf(cur.id) : null;
  return (
    <div className="sw-dtest">
      <h2>Thử trợ thủ</h2>
      <p className="sw-dtest-note">Chọn bất kỳ drone nào, kể cả chưa thuê, đổi cấp để xem tác dụng. Chỉ có trong phòng tập; máy bay tạm tính ít nhất Lv{MIN_PLANE} để cả 2 ô bay theo.</p>
      <div className="sw-dtest-slots" role="tablist" aria-label="Ô trợ thủ">
        {[0, 1].map(i => {
          const p = picks[i], hh = p?.id ? helperOf(p.id) : null;
          return (
            <button key={i} role="tab" aria-selected={slot === i} className={`sw-dtest-slot${slot === i ? " on" : ""}`} onClick={() => setSlot(i)}>
              <span>Ô {i + 1} · {i ? "cánh phải" : "cánh trái"}</span>
              {hh ? <><HelperFace helper={hh} lv={p.lv} size={40} /><b>{hh.name} <span className="sw-num">Lv{p.lv}</span></b></> : <em>Trống</em>}
            </button>
          );
        })}
      </div>
      <div className="sw-dtest-grid" role="radiogroup" aria-label={`Chọn trợ thủ cho ô ${slot + 1}`}>
        <button role="radio" aria-checked={!cur?.id} className={`sw-dtest-pick none${!cur?.id ? " on" : ""}`} onClick={() => choose(null)}>Bỏ trống</button>
        {HELPERS.map(x => (
          <button key={x.id} role="radio" aria-checked={cur?.id === x.id} disabled={picks[1 - slot]?.id === x.id}
            className={`sw-dtest-pick ${x.rarity}${cur?.id === x.id ? " on" : ""}`} title={`${x.name} · ${RARITIES[x.rarity].name} · ${ROLES[x.role].name}`}
            onClick={() => choose(x.id)}>
            <HelperFace helper={x} size={40} />
            <span>{x.name}</span>
          </button>
        ))}
      </div>
      {h && (
        <div className="sw-dtest-detail">
          <label className="sw-dtest-lv">Cấp <b className="sw-num">{cur.lv}</b>
            <input type="range" min={1} max={HELPER_MAX_LV} value={cur.lv} onChange={e => set(slot, { ...cur, lv: Number(e.target.value) })} />
          </label>
          <ul>
            {h.effects.map(e => <li key={e.key}><span>{e.label}</span><b>{effectText(e, cur.lv)}</b></li>)}
          </ul>
        </div>
      )}
      <button className="sw-btn sw-btn-sm" onClick={onReset}>Về đồ của tôi</button>
    </div>
  );
}
