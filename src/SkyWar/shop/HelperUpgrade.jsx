/* ─────────────────────────────────────────────
   Thẻ chi tiết + nâng cấp một trợ thủ, dùng chung cho Cửa hàng và Xưởng (tab Trợ thủ, cả hộp chỉnh drone ở ải).
   Thuê (cấp 0 → 1) chỉ tốn vàng; nâng tốn vàng + mảnh trợ thủ (bảng giá helperCost, máy chủ trừ và kiểm).
   Cha truyền run(fn, chữ báo thành công) để gom thông báo về một chỗ; nút phụ (mang theo / lắp ô) truyền qua children.
───────────────────────────────────────────── */
import { useAuth } from "../../auth/AuthContext";
import { RARITIES, ROLES, HELPER_MAX_LV, helperOf, helperCost, effectText } from "../skyWarHelpers";
import { BitIcon } from "../SkyWarArt";
import { HelperFace, StatIcon, Shard } from "./HelperArt";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
/** dark: nằm trên nút vàng thì viền tối, không thì đồng vàng chìm vào nền nút */
export const Coin = ({ size = 4, dark = false }) => <BitIcon rows={COIN} size={size} colors={dark ? { "#": "#4a3000", y: "#ffe066", w: "#ffffff" } : { "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;
const vn = n => n.toLocaleString("vi-VN");

/** Các ô cấp: ■■■□□□□□□□ */
export function LevelPips({ lv }) {
  return (
    <span className="sw-pips" role="img" aria-label={`Cấp ${lv}/${HELPER_MAX_LV}`}>
      {Array.from({ length: HELPER_MAX_LV }, (_, i) => <i key={i} className={i < lv ? "on" : ""} />)}
    </span>
  );
}

/** Thiếu gì để thuê / nâng (chuỗi rỗng = đủ) */
function shortOf(cost, gold, shards) {
  if (!cost) return "";
  if (gold < cost.gold) return `Còn thiếu ${vn(cost.gold - gold)} vàng. Vượt ải viễn chinh để kiếm thêm.`;
  if (shards < cost.shards) return `Còn thiếu ${cost.shards - shards} mảnh trợ thủ. Hạ quái ở ải viễn chinh để nhặt (trùm chắc chắn rơi).`;
  return "";
}

export default function HelperUpgrade({ id, busy, run, compact = false, headingId, children }) {
  const { user, levelHelper } = useAuth();
  const h = helperOf(id);
  const lv = user?.helpers?.[id] ?? 0;
  const cost = helperCost(id, lv); // { gold, shards } | null
  const short = shortOf(cost, user?.gold ?? 0, user?.shards ?? 0);
  const buy = () => run(() => levelHelper(id), lv ? `${h.name} lên cấp ${lv + 1}!` : `Đã thuê ${h.name}!`);
  return (
    <section className={`sw-panel sw-hdetail r-${h.rarity}${compact ? " compact" : ""}`} aria-labelledby={headingId}>
      <div className="sw-hdetail-top">
        <HelperFace helper={h} lv={lv} owned={!!lv} size={compact ? 64 : 96} />
        <div>
          <h2 id={headingId}>{h.name}</h2>
          <span className="sw-rarity">{RARITIES[h.rarity].name} · {ROLES[h.role]}</span>
          <LevelPips lv={lv} />
        </div>
      </div>
      {!compact && <p className="sw-hdetail-desc">{h.desc}</p>}
      <ul className="sw-effects-list">
        {h.effects.map(e => (
          <li key={e.key}>
            <StatIcon icon={h.icon} scale={1} />
            <span>{e.label}</span>
            <b>{lv ? effectText(e, lv) : "—"}</b>
            {lv < HELPER_MAX_LV && <em>→ {effectText(e, lv + 1)}</em>}
          </li>
        ))}
      </ul>
      <div className="sw-hdetail-act">
        {cost !== null
          ? <button type="button" className="sw-btn sw-btn-primary sw-btn-shine" disabled={busy || !!short} onClick={buy} title={short || undefined}>
            {lv ? `Nâng lên cấp ${lv + 1}` : "Thuê"} · <Coin size={3} dark /> <span className="sw-num">{vn(cost.gold)}</span>
            {cost.shards > 0 && <span className="sw-cost-shard"> <Shard size={2} /> <span className="sw-num">{cost.shards}</span></span>}
          </button>
          : <span className="sw-maxed">Đã đạt cấp tối đa</span>}
        {children}
      </div>
      <p className="sw-shop-msg bad sw-hdetail-short">{short}</p>
    </section>
  );
}
