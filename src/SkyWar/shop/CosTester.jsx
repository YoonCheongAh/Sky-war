/* ─────────────────────────────────────────────
   Phòng tập, CHỈ khi chạy vite ở máy mình (import.meta.env.DEV): mặc thử mọi sơn / vệt bay, kể cả chưa mua.
   Không lưu vào tài khoản. Sơn áp cho cả 3 kiểu nên đổi máy bay vẫn giữ. Bản đưa lên mạng không có mục này.
───────────────────────────────────────────── */
import { SKINS, TRAILS, EPICS, COS_RARITIES } from "../skyWarCosmetics.js";
import { skinIcon, trailIcon } from "../skyWarCosArt";
import { sfx } from "../skyWarSound";

/** cos = gear.c đang mặc, ship = máy bay đang lái, mine = đồ thật của tài khoản */
export default function CosTester({ cos, ship, mine, onChange }) {
  const skin = cos.s[Math.floor(ship / 4) % 3];
  const row = (label, list, now, icon, pick) => (
    <div className="sw-dtest-grid cos" role="radiogroup" aria-label={label}>
      {[{ id: null, name: "Mặc định" }, ...list].map(x => (
        <button key={x.id ?? "none"} type="button" role="radio" aria-checked={now === x.id} title={x.rarity ? `${x.name} · ${COS_RARITIES[x.rarity].name}` : x.name}
          className={`sw-dtest-pick ${x.rarity ?? ""}${now === x.id ? " on" : ""}`} onClick={() => pick(x.id)}>
          <img src={icon(x.id)} alt="" width={48} height={48} style={{ imageRendering: EPICS[x.id] ? "auto" : "pixelated" }} />
          <span>{x.name}</span>
        </button>
      ))}
    </div>
  );
  return (
    <div className="sw-dtest">
      <h2>Thử trang phục</h2>
      <p className="sw-dtest-note">Chỉ có ở localhost: mặc thử mọi món, kể cả chưa mua. Không lưu vào tài khoản.</p>
      {row("Sơn", SKINS, skin, id => skinIcon(ship, id), id => { onChange({ ...cos, s: [id, id, id] }); if (EPICS[id]) sfx.shoot(id); })}
      {row("Vệt bay", TRAILS, cos.t, trailIcon, id => onChange({ ...cos, t: id }))}
      <button type="button" className="sw-btn sw-btn-sm" onClick={() => onChange(mine)}>Về đồ của tôi</button>
    </div>
  );
}
