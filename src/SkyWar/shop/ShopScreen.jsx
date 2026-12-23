/* ─────────────────────────────────────────────
   Cửa hàng: thuê (vàng) và nâng cấp (vàng + mảnh trợ thủ) trợ thủ, chọn 2 trợ thủ mang theo.
   Ô 1 bay theo ngay từ máy bay Lv1, ô 2 khi máy bay đang lái đạt Lv5 (nâng máy bay ở Xưởng).
   Máy chủ trừ vàng/mảnh và lưu (skyWarHelpers.js là bảng giá, hiệu ứng dùng chung).
───────────────────────────────────────────── */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { HELPERS, RARITIES, ROLES, SLOT_LEVELS, helperOf, helperCost, helperBonus, BONUS_LABEL } from "../skyWarHelpers";
import { cleanPlanes, equipCap } from "../skyWarHangar";
import { BanIcon } from "./HelperBay";
import { KINDS } from "../skyWarTeams";
import { HelperFace, Wallet } from "./HelperArt";
import HelperUpgrade, { Coin } from "./HelperUpgrade";
import CosmeticBay from "./CosmeticBay";
import ItemBay from "./ItemBay";

const vn = n => n.toLocaleString("vi-VN");

export default function ShopScreen({ onExit, onBay, tab: tab0 = "helper" }) {
  const { user, equipHelpers } = useAuth();
  const owned = useMemo(() => user?.helpers ?? {}, [user?.helpers]);
  const equip = user?.equip ?? [];
  const planes = cleanPlanes(user?.planes);
  const slots = equipCap(user?.planes); // ô chưa có máy bay đủ cấp thì cấm lắp
  const [pick, setPick] = useState(() => equip[0] ?? HELPERS[0].id);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { text, bad }
  const [tab, setTab] = useState(tab0); // "helper" | "cos" | "item"

  useEffect(() => {
    const k = e => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onExit]);

  const h = helperOf(pick);
  const lv = owned[pick] ?? 0;
  const isOn = equip.includes(pick);

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); if (ok) setMsg({ text: ok }); }
    catch (e) { setMsg({ text: e?.message || "Không thực hiện được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };
  const toggle = () => {
    if (isOn) return run(() => equipHelpers(equip.filter(id => id !== pick)), `${h.name} ở lại căn cứ.`);
    if (equip.length >= slots) {
      setMsg({ text: slots < SLOT_LEVELS.length ? `Ô ${slots + 1} cần một máy bay Lv${SLOT_LEVELS[slots]}: nâng máy bay ở Xưởng trước nhé.` : "Hết ô: bỏ bớt một trợ thủ để đổi.", bad: true });
      return null;
    }
    return run(() => equipHelpers([...equip, pick]), `${h.name} sẽ bay cùng bạn.`);
  };

  const bonus = helperBonus(equip.slice(0, slots).map(id => ({ id, lv: owned[id] })));
  return (
    <div className="sw-shop">
      <header className="sw-shop-head">
        <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
        <h1 className="sw-title">Cửa hàng</h1>
        <nav className="sw-shop-tabs" aria-label="Quầy hàng">
          <button className={`sw-btn sw-btn-sm${tab === "helper" ? " on" : ""}`} aria-pressed={tab === "helper"} onClick={() => setTab("helper")}>Trợ thủ</button>
          <button className={`sw-btn sw-btn-sm${tab === "cos" ? " on" : ""}`} aria-pressed={tab === "cos"} onClick={() => setTab("cos")}>Trang phục</button>
          <button className="sw-btn sw-btn-sm" disabled title="Sắp có">Máy bay</button>
          <button className={`sw-btn sw-btn-sm${tab === "item" ? " on" : ""}`} aria-pressed={tab === "item"} onClick={() => setTab("item")}>Vật phẩm</button>
        </nav>
        <Wallet user={user} />
      </header>

      {tab === "item" ? <ItemBay /> : tab === "cos" ? <CosmeticBay /> : <div className="sw-shop-body">
        <section className="sw-shop-grid" aria-label="Danh sách trợ thủ">
          {HELPERS.map(x => {
            const l = owned[x.id] ?? 0;
            const on = equip.includes(x.id);
            return (
              <button key={x.id} className={`sw-hcard r-${x.rarity}${x.id === pick ? " sel" : ""}${l ? "" : " not"}`} aria-pressed={x.id === pick}
                onClick={() => { setPick(x.id); setMsg(null); }}
                aria-label={`${x.name}, ${RARITIES[x.rarity].name}, ${ROLES[x.role]}, ${l ? `cấp ${l}` : "chưa thuê"}${on ? ", đang mang theo" : ""}`}>
                <HelperFace helper={x} owned={!!l} size={76} />
                <b>{x.name}</b>
                <span className="sw-hcard-lv">{l ? `Cấp ${l}` : <><Coin size={3} /> {vn(helperCost(x.id, 0).gold)}</>}</span>
                {on && <em className="sw-hcard-on">Mang theo</em>}
              </button>
            );
          })}
        </section>

        <aside className="sw-shop-side">
          <section className="sw-panel sw-shop-slots" aria-labelledby="sw-slots-h">
            <div className="sw-slots-head">
              <h2 className="sw-room-h" id="sw-slots-h">Mang theo · {Math.min(equip.length, slots)}/{slots}</h2>
              {onBay && <button type="button" className="sw-btn sw-btn-sm" onClick={onBay} title="Xưởng máy bay → Trợ thủ">Sắp xếp đội</button>}
            </div>
            <div className="sw-slots">
              {SLOT_LEVELS.map((need, i) => {
                const id = equip[i];
                const x = id && helperOf(id);
                return x
                  ? <button key={i} className="sw-slot-box" onClick={() => setPick(id)} aria-label={`Ô ${i + 1}: ${x.name}, bay theo khi máy bay Lv${need}`} title={`Bay theo khi máy bay Lv${need}`}><HelperFace helper={x} size={56} /></button>
                  : i >= slots
                    ? <span key={i} className="sw-slot-box empty ban" title={`Cấm lắp: cần một máy bay Lv${need}`} aria-label={`Ô ${i + 1} bị khoá: cần một máy bay Lv${need}`}><BanIcon size={36} /></span>
                    : <span key={i} className="sw-slot-box empty" title={`Bay theo khi máy bay Lv${need}`}>Lv{need}</span>;
              })}
            </div>
            <p className="sw-slot-note">Ô 1 bay theo khi máy bay đạt Lv{SLOT_LEVELS[0]}, ô 2 khi Lv{SLOT_LEVELS[1]}. Máy bay của bạn:{" "}
              {KINDS.map((k, i) => <b key={k.name}>{i ? " · " : ""}{k.name} <span className="sw-num">Lv{planes[i]}</span></b>)}</p>
            <ul className="sw-bonus" aria-label="Tổng cộng thêm của đội">
              {Object.keys(bonus).length ? Object.entries(bonus).map(([k, v]) => (
                <li key={k}><span>{BONUS_LABEL[k]?.[0] ?? k}</span><b>+{String(v).replace(".", ",")}{BONUS_LABEL[k]?.[1]}</b></li>
              )) : <li className="sw-bonus-empty">Chưa mang trợ thủ nào.</li>}
            </ul>
          </section>

          <HelperUpgrade id={pick} busy={busy} run={run} headingId="sw-hd-h">
            {lv > 0 && <button type="button" className="sw-btn" disabled={busy} aria-pressed={isOn} onClick={toggle}>{isOn ? "Bỏ ra" : "Mang theo"}</button>}
          </HelperUpgrade>
          <p className={`sw-shop-msg${msg?.bad ? " bad" : ""}`} role="status">{msg?.text ?? ""}</p>
        </aside>
      </div>}
    </div>
  );
}
