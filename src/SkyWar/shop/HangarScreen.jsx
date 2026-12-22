/* ─────────────────────────────────────────────
   Xưởng máy bay: nâng cấp từng kiểu máy bay (nặng / cân bằng / cơ động) bằng vàng + mảnh sắt.
   Bốn màu cùng kiểu dùng chung cấp. Lv3 mở ô trợ thủ 1, Lv5 mở ô 2.
   Máy chủ trừ vàng/mảnh và lưu (skyWarHangar.js là bảng giá, chỉ số dùng chung).
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import PixelSprite from "../PixelSprite";
import { BitIcon } from "../SkyWarArt";
import { KINDS } from "../skyWarTeams";
import { DEFAULT_CFG, normCfg, loadShipLocal } from "../skyWarConfig";
import { PLANE_MAX_LV, PLANE_GROWTH, STAT_NAMES, cleanPlanes, planeUpCost, planeCfg } from "../skyWarHangar";
import { SLOT_LEVELS } from "../skyWarHelpers";
import { Scrap, Wallet } from "./HelperArt";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const Coin = ({ size = 3 }) => <BitIcon rows={COIN} size={size} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;
const vn = n => n.toLocaleString("vi-VN");
const num = v => String(Math.round(v * 100) / 100).replace(".", ",");
const BASE = normCfg(DEFAULT_CFG);
const STATS = [["hp", "Máu"], ["bulletDmg", "Sát thương"], ["fireRate", "Bắn/giây"], ["speed", "Tốc độ"]];

function Pips({ lv }) {
  return (
    <span className="sw-pips" role="img" aria-label={`Cấp ${lv}/${PLANE_MAX_LV}`}>
      {Array.from({ length: PLANE_MAX_LV }, (_, i) => <i key={i} className={`${i < lv ? "on" : ""}${SLOT_LEVELS.includes(i + 1) ? " slot" : ""}`} />)}
    </span>
  );
}

function PlaneCard({ kind, lv, color, gold, scrap, busy, onUp }) {
  const k = KINDS[kind];
  const ship = color + 4 * kind;
  const now = planeCfg(BASE, ship, { p: [lv, lv, lv], h: [] });
  const next = lv < PLANE_MAX_LV ? planeCfg(BASE, ship, { p: [lv + 1, lv + 1, lv + 1], h: [] }) : null;
  const cost = planeUpCost(lv);
  const short = cost && (gold < cost.gold ? `Thiếu ${vn(cost.gold - gold)} vàng` : scrap < cost.scrap ? `Thiếu ${vn(cost.scrap - scrap)} mảnh sắt` : "");
  const unlock = SLOT_LEVELS.indexOf(lv + 1);
  return (
    <section className="sw-panel sw-pcard" aria-labelledby={`sw-pc-${kind}`}>
      <div className="sw-pcard-art"><PixelSprite sheet="ship" i={ship} scale={3} /></div>
      <h2 id={`sw-pc-${kind}`}>{k.name} <span className="sw-num sw-pcard-lv">Lv{lv}</span></h2>
      <Pips lv={lv} />
      <p className="sw-pcard-note">{k.note}</p>
      <dl className="sw-pcard-stats">
        {STATS.map(([key, label]) => {
          const up = next && next[key] !== now[key];
          return (
            <div key={key} className={PLANE_GROWTH[kind][key] ? "grow" : ""}>
              <dt>{label}</dt>
              <dd className="sw-num">{num(now[key])}{up && <em> → {num(next[key])}</em>}</dd>
            </div>
          );
        })}
      </dl>
      <p className="sw-pcard-grow">Mỗi cấp: {Object.entries(PLANE_GROWTH[kind]).map(([key, v]) => `${STAT_NAMES[key].toLowerCase()} +${num(v)}%`).join(", ")}</p>
      <p className="sw-pcard-slot">{unlock >= 0 ? `Lên Lv${lv + 1}: mở ô trợ thủ ${unlock + 1}` : lv >= SLOT_LEVELS[1] ? "Đã mở đủ 2 ô trợ thủ" : `Ô trợ thủ: ${lv >= SLOT_LEVELS[0] ? "1" : "0"}/2`}</p>
      {cost
        ? <button className="sw-btn sw-btn-primary sw-btn-block sw-pcard-up" disabled={busy || !!short} onClick={onUp} title={short || undefined}>
          Nâng lên Lv{lv + 1} · <Coin /> <span className="sw-num">{vn(cost.gold)}</span> <Scrap size={2} /> <span className="sw-num">{vn(cost.scrap)}</span>
        </button>
        : <span className="sw-maxed">Đã đạt cấp tối đa</span>}
      <p className="sw-shop-msg bad" aria-live="polite">{short}</p>
    </section>
  );
}

export default function HangarScreen({ onExit }) {
  const { user, levelPlane } = useAuth();
  const planes = cleanPlanes(user?.planes);
  const color = (loadShipLocal() ?? 1) % 4;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    const k = e => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onExit]);

  const up = async kind => {
    setBusy(true);
    setMsg(null);
    try {
      const u = await levelPlane(kind);
      setMsg({ text: `${KINDS[kind].name} lên Lv${cleanPlanes(u?.planes)[kind]}!` });
    } catch (e) { setMsg({ text: e?.message || "Không nâng được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };

  return (
    <div className="sw-shop sw-hangar">
      <header className="sw-shop-head">
        <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
        <h1 className="sw-title">Xưởng máy bay</h1>
        <Wallet user={user} />
      </header>
      <p className={`sw-hangar-msg${msg?.bad ? " bad" : ""}`} role="status">
        {msg?.text ?? "Hạ quái ở ải viễn chinh để nhặt mảnh sắt. Bốn màu cùng kiểu dùng chung cấp; nâng cấp có tác dụng ở mọi chế độ."}
      </p>
      <div className="sw-hangar-body">
        {KINDS.map((k, i) => (
          <PlaneCard key={k.name} kind={i} lv={planes[i]} color={color} gold={user?.gold ?? 0} scrap={user?.scrap ?? 0} busy={busy} onUp={() => up(i)} />
        ))}
      </div>
    </div>
  );
}
