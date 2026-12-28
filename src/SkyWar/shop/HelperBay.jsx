/* ─────────────────────────────────────────────
   Xưởng máy bay → tab "Trợ thủ": lắp trợ thủ (drone) đã thuê vào 2 ô bay kèm máy bay.
   Bấm một ô để chọn, rồi bấm trợ thủ để lắp vào ô đó (trợ thủ đang ở ô kia thì hai ô đổi chỗ).
   Ô 1 bay theo ngay từ máy bay Lv1, ô 2 khi máy bay đang lái đạt Lv5 (SLOT_LEVELS). Thuê / nâng cấp ở Cửa hàng.
   Chưa có máy bay nào đủ cấp mở ô thì ô đó hiện biểu tượng cấm, không lắp được (equipCap, máy chủ cũng chặn).
   Mỗi lần đổi gửi ngay lên máy chủ (POST /me/equip), thứ tự trong equip = thứ tự ô.
   Dùng chung: Xưởng (tab Trợ thủ) và ải viễn chinh (hộp "Chỉnh drone", truyền ship đang chọn).
   Khung dưới danh sách: thuê / nâng cấp trợ thủ đang xem (HelperUpgrade, như ở Cửa hàng).
   Bấm thẻ đã thuê = lắp vào ô đang chọn; nút "Nâng" trên thẻ = nâng ngay một cấp (thiếu vàng / mảnh thì báo);
   bấm thẻ chưa thuê = xem ở khung dưới để thuê.
───────────────────────────────────────────── */
import { useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import PixelSprite from "../PixelSprite";
import { KINDS } from "../skyWarTeams";
import { loadShipLocal } from "../skyWarConfig";
import { HELPERS, RARITIES, ROLES, SLOT_LEVELS, BONUS_LABEL, helperOf, helperCost, effectText, helperBonus } from "../skyWarHelpers";
import { cleanPlanes, equipCap } from "../skyWarHangar";
import { HelperFace } from "./HelperArt";
import HelperUpgrade from "./HelperUpgrade";

const SIDES = ["trái", "phải"];

/* biểu tượng cấm vẽ theo ô pixel 12×12: vòng tròn + gạch chéo */
const BAN_CELLS = [];
for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
  const d = Math.hypot(x - 5.5, y - 5.5);
  if ((d >= 4.1 && d <= 6) || (d < 4.1 && Math.abs(x - y) <= 1)) BAN_CELLS.push([x, y]);
}
export function BanIcon({ size = 44 }) {
  return (
    <svg className="sw-ban" width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      {BAN_CELLS.map(([x, y]) => <rect key={`${x}.${y}`} x={x} y={y} width="1" height="1" />)}
    </svg>
  );
}

export default function HelperBay({ ship: shipProp }) {
  const { user, equipHelpers, levelHelper } = useAuth();
  const owned = user?.helpers ?? {};
  const equip = user?.equip ?? [];
  const planes = cleanPlanes(user?.planes);
  const cap = equipCap(user?.planes); // số ô được lắp
  const ship = shipProp ?? loadShipLocal() ?? 1;
  const [sel, setSel] = useState(() => Math.min(equip.length, cap - 1));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [focus, setFocus] = useState(() => equip[0] ?? HELPERS.find(x => owned[x.id])?.id ?? HELPERS[0].id); // trợ thủ đang xem để nâng
  const banText = i => `Ô ${i + 1} cần một máy bay Lv${SLOT_LEVELS[i]}: nâng máy bay ở tab "Máy bay" của Xưởng.`;

  const run = async (fn, text) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); setMsg({ text }); }
    catch (e) { setMsg({ text: e?.message || "Không đổi được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };
  const save = (next, text) => run(() => equipHelpers(next), text);

  /** Nút "Nâng" trên thẻ: nâng ngay một cấp; thiếu vàng / mảnh thì chỉ báo (khung dưới cũng chuyển sang trợ thủ đó) */
  const gold = user?.gold ?? 0, shards = user?.shards ?? 0;
  const upTitle = (id, lv) => { const c = helperCost(id, lv); return `Lên cấp ${lv + 1}: ${c.gold.toLocaleString("vi-VN")} vàng${c.shards ? ` + ${c.shards} mảnh trợ thủ` : ""}`; };
  const levelUp = (id, lv) => {
    const h = helperOf(id), c = helperCost(id, lv);
    setFocus(id);
    if (gold < c.gold) { setMsg({ text: `Nâng ${h.name} còn thiếu ${(c.gold - gold).toLocaleString("vi-VN")} vàng.`, bad: true }); return; }
    if (shards < c.shards) { setMsg({ text: `Nâng ${h.name} còn thiếu ${c.shards - shards} mảnh trợ thủ.`, bad: true }); return; }
    run(() => levelHelper(id), `${h.name} lên cấp ${lv + 1}!`);
  };

  /** Lắp trợ thủ vào ô đang chọn: đã ở ô kia thì đổi chỗ, ô trước còn trống thì lấp ô trước */
  const put = id => {
    const h = helperOf(id);
    setFocus(id);
    if (!owned[id]) { setMsg({ text: `Chưa thuê ${h.name}: bấm "Thuê" ở khung dưới.`, bad: true }); return; }
    if (sel >= cap) { setMsg({ text: banText(sel), bad: true }); return; }
    const next = equip.slice(0, cap);
    const at = next.indexOf(id);
    if (at === sel) return;
    if (at >= 0) { [next[at], next[sel]] = [next[sel], next[at]]; }
    else if (sel < next.length) next[sel] = id;
    else next.push(id);
    const slot = next.indexOf(id);
    save(next.filter(Boolean), `${h.name} vào ô ${slot + 1}.`);
    // lấp xong ô đầu thì tự chuyển sang ô còn trống
    if (at < 0 && next.length < cap) setSel(next.length);
  };

  const remove = i => {
    const h = helperOf(equip[i]);
    save(equip.filter((_, j) => j !== i), `${h.name} ở lại căn cứ.`);
    setSel(Math.min(i, Math.max(0, equip.length - 1), cap - 1));
  };

  const swap = () => save([equip[1], equip[0]], "Đã đổi chỗ hai ô.");

  const bonus = helperBonus(equip.slice(0, cap).map(id => ({ id, lv: owned[id] })));
  const list = [...HELPERS].sort((a, b) => (owned[b.id] ? 1 : 0) - (owned[a.id] ? 1 : 0));
  const ownedCount = HELPERS.filter(x => owned[x.id]).length;

  const slot = i => {
    const id = equip[i];
    const x = id && helperOf(id);
    const ban = i >= cap;
    if (ban) {
      return (
        <div key={i} className="sw-wing-slot ban">
          <button type="button" className="sw-wing-slotbox ban" aria-disabled="true" onClick={() => setMsg({ text: banText(i), bad: true })}
            aria-label={`Ô ${i + 1} bị khoá: cần một máy bay Lv${SLOT_LEVELS[i]}`} title={banText(i)}>
            <BanIcon />
          </button>
          <b>Ô {i + 1} <small>· cánh {SIDES[i]}</small></b>
          <span className="sw-wing-need bad">Cấm lắp: cần máy bay <span className="sw-num">Lv{SLOT_LEVELS[i]}</span></span>
          {x && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => remove(i)}>Tháo</button>}
        </div>
      );
    }
    return (
      <div key={i} className={`sw-wing-slot${sel === i ? " sel" : ""}`}>
        <button type="button" className={`sw-wing-slotbox${x ? "" : " empty"}`} aria-pressed={sel === i} onClick={() => { setSel(i); if (id) setFocus(id); }}
          aria-label={x ? `Ô ${i + 1}: ${x.name} cấp ${owned[id]}. Bấm để chọn ô này` : `Ô ${i + 1} đang trống. Bấm để chọn ô này`}>
          {x ? <HelperFace helper={x} lv={owned[id]} size={84} /> : <span>Trống</span>}
        </button>
        <b>Ô {i + 1} <small>· cánh {SIDES[i]}</small></b>
        <span className="sw-wing-need">Bay theo từ máy bay <span className="sw-num">Lv{SLOT_LEVELS[i]}</span></span>
        {x && <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => remove(i)}>Tháo</button>}
      </div>
    );
  };

  return (
    <div className="sw-wing">
      <section className="sw-panel sw-wing-team" aria-labelledby="sw-wing-h">
        <h2 className="sw-room-h" id="sw-wing-h">Đội bay · <span className="sw-num">{Math.min(equip.length, cap)}/{cap}</span></h2>
        <div className="sw-wing-rig">
          {slot(0)}
          <div className="sw-wing-plane"><PixelSprite sheet="ship" i={ship} scale={3} style={{ clipPath: "inset(10px 2px 2px)" }} /></div>
          {slot(1)}
        </div>
        <button type="button" className="sw-btn sw-btn-sm sw-wing-swap" disabled={busy || cap < 2 || equip.length < 2} onClick={swap}>⇄ Đổi chỗ hai ô</button>

        <table className="sw-wing-kinds">
          <caption>Ô bay theo khi lái từng kiểu</caption>
          <tbody>
            {KINDS.map((k, i) => (
              <tr key={k.name}>
                <th scope="row">{k.name} <span className="sw-num">Lv{planes[i]}</span></th>
                {SLOT_LEVELS.map((need, s) => (
                  <td key={s} className={planes[i] >= need ? "on" : ""}>{planes[i] >= need ? `Ô ${s + 1} ✓` : `Ô ${s + 1}: Lv${need}`}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="sw-bonus" aria-label="Tổng cộng thêm của đội">
          {Object.keys(bonus).length ? Object.entries(bonus).map(([k, v]) => (
            <li key={k}><span>{BONUS_LABEL[k]?.[0] ?? k}</span><b>+{String(v).replace(".", ",")}{BONUS_LABEL[k]?.[1]}</b></li>
          )) : <li className="sw-bonus-empty">Chưa mang trợ thủ nào.</li>}
        </ul>
      </section>

      <section className="sw-panel sw-wing-pick" aria-labelledby="sw-wing-pick-h">
        <div className="sw-wing-pickhead">
          <h2 className="sw-room-h" id="sw-wing-pick-h">Chọn trợ thủ cho ô {sel + 1}</h2>
          <span className={`sw-wing-msg${msg?.bad ? " bad" : ""}`} role="status">{msg?.text ?? `Đã thuê ${ownedCount}/${HELPERS.length}`}</span>
        </div>
        <div className="sw-wing-grid">
          {list.map(x => {
            const l = owned[x.id] ?? 0;
            const at = equip.indexOf(x.id);
            return (
              <div key={x.id} className={`sw-wing-cardbox${focus === x.id ? " focus" : ""}`}>
              <button type="button" className={`sw-wing-card r-${x.rarity}${l ? "" : " not"}${at >= 0 ? " on" : ""}`} disabled={busy}
                onClick={() => put(x.id)}
                aria-label={`${x.name}, ${RARITIES[x.rarity].name}, ${l ? `cấp ${l}` : "chưa thuê"}${at >= 0 ? `, đang ở ô ${at + 1}` : ""}`}>
                <HelperFace helper={x} lv={l} owned={!!l} size={60} />
                <span className="sw-wing-info">
                  <b>{x.name}</b>
                  <small>{ROLES[x.role]} · {l ? <span className="sw-num">Cấp {l}</span> : "Chưa thuê"}</small>
                  <em>{l ? x.effects.map(e => `${e.label} ${effectText(e, l)}`).join(" · ") : RARITIES[x.rarity].name}</em>
                </span>
                {at >= 0 && <i className="sw-wing-tag">Ô {at + 1}</i>}
              </button>
              {l > 0 && helperCost(x.id, l) && <button type="button" className="sw-btn sw-btn-sm sw-btn-shine sw-wing-up" disabled={busy}
                onClick={() => levelUp(x.id, l)} aria-label={`Nâng ${x.name} lên cấp ${l + 1}`} title={upTitle(x.id, l)}>Nâng</button>}
              </div>
            );
          })}
        </div>
        <HelperUpgrade id={focus} busy={busy} run={run} compact headingId="sw-wing-up-h" />
      </section>
    </div>
  );
}
