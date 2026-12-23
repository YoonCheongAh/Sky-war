/* ─────────────────────────────────────────────
   Xưởng máy bay: mỗi kiểu (nặng / cân bằng / cơ động) có cấp riêng, nâng bằng vàng + mảnh sắt.
   Mỗi lần lên cấp được POINTS_PER_LV điểm; người chơi bấm + / − để tự cộng vào chỉ số,
   mỗi chỉ số có giới hạn số lần cộng theo kiểu máy bay (STAT_CAPS). Bấm "Lưu điểm" mới gửi lên máy chủ,
   rời màn khi còn thay đổi chưa lưu thì tự lưu. Đặt lại (về 0 rồi cộng lại) miễn phí.
   Bốn màu cùng kiểu dùng chung cấp và điểm. Ô trợ thủ 1 có sẵn từ Lv1, Lv5 mở ô 2.
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import PixelSprite from "../PixelSprite";
import { BitIcon } from "../SkyWarArt";
import { KINDS, shipCfg } from "../skyWarTeams";
import { DEFAULT_CFG, normCfg, loadShipLocal } from "../skyWarConfig";
import {
  PLANE_MAX_LV, PLANE_STATS, STAT_CAPS, POINTS_PER_LV, cleanPlanes, cleanAlloc, pointsOf, freePoints, applyAlloc, planeUpCost,
} from "../skyWarHangar";
import { SLOT_LEVELS } from "../skyWarHelpers";
import { Scrap, Wallet } from "./HelperArt";
import HelperBay from "./HelperBay";
import CosmeticBay from "./CosmeticBay";

// đồng vàng viền đậm: nằm trên nút vàng vẫn nhìn ra
const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const Coin = ({ size = 3 }) => <BitIcon rows={COIN} size={size} colors={{ "#": "#4a3000", y: "#ffe066", w: "#ffffff" }} />;
const vn = n => n.toLocaleString("vi-VN");
const num = v => String(Math.round(v * 100) / 100).replace(".", ",");
const BASE = normCfg(DEFAULT_CFG);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Giá trị hiện ra của một chỉ số (đạn: đạn đầu ván, vô hạn thì đạn mỗi hộp) */
const statVal = (cfg, key) => (key === "ammo" ? (cfg.ammoStart || cfg.ammoPick) : cfg[key]);

function LevelBar({ lv }) {
  return (
    <span className="sw-hg-lvbar" role="img" aria-label={`Cấp ${lv}/${PLANE_MAX_LV}`}>
      {Array.from({ length: PLANE_MAX_LV }, (_, i) => <i key={i} className={i < lv ? "on" : ""} />)}
    </span>
  );
}

/** Thanh số lần đã cộng / giới hạn: ô đã lưu, ô mới cộng (chưa lưu), ô vừa bớt, ô trống */
function CapBar({ saved, now, cap }) {
  return (
    <span className="sw-hg-cap" aria-hidden="true">
      {Array.from({ length: cap }, (_, i) => <i key={i} className={i < Math.min(saved, now) ? "on" : i < now ? "new" : i < saved ? "off" : ""} />)}
    </span>
  );
}

function PlaneCard({ kind, lv, saved, draft, color, gold, scrap, busy, onDraft, onBump, onSave, onUp }) {
  const k = KINDS[kind];
  const ship = color + 4 * kind;
  const caps = STAT_CAPS[kind];
  const free = freePoints(kind, lv, draft);
  const dirty = !same(saved, draft);
  const base = shipCfg(BASE, ship);
  const before = applyAlloc(base, saved);
  const after = applyAlloc(base, draft);
  const cost = planeUpCost(lv);
  const short = cost && (gold < cost.gold ? `Thiếu ${vn(cost.gold - gold)} vàng` : scrap < cost.scrap ? `Thiếu ${vn(cost.scrap - scrap)} mảnh sắt` : "");
  const unlock = SLOT_LEVELS.indexOf(lv + 1);
  const slots = SLOT_LEVELS.filter(l => lv >= l).length;

  return (
    <section className={`sw-panel sw-hg${free > 0 ? " has-free" : ""}`} aria-labelledby={`sw-pl-${kind}`}>
      <div className="sw-hg-head">
        <div className="sw-hg-art"><PixelSprite sheet="ship" i={ship} scale={3} /></div>
        <div className="sw-hg-id">
          <h2 id={`sw-pl-${kind}`}>{k.name} <span className="sw-num sw-hg-lv">Lv{lv}</span></h2>
          <LevelBar lv={lv} />
          <p className="sw-hg-slot">
            Ô trợ thủ <b className="sw-num">{slots}/2</b>{unlock >= 0 && <> · Lv{lv + 1} mở ô {unlock + 1}</>}
          </p>
        </div>
      </div>

      <div className="sw-hg-pts">
        <span>Điểm còn <b className="sw-num">{free}</b><small className="sw-num">/{pointsOf(lv)}</small></span>
        <button type="button" className="sw-btn sw-btn-sm" disabled={busy || draft.every(v => v === 0)} onClick={() => onDraft(draft.map(() => 0))}
          title="Trả hết điểm về để cộng lại (miễn phí)">Đặt lại</button>
      </div>

      <ul className="sw-hg-stats">
        {PLANE_STATS.map((st, i) => {
          const v0 = statVal(before, st.key), v1 = statVal(after, st.key);
          const left = caps[i] - draft[i];
          return (
            <li key={st.key}>
              <span className="sw-hg-name">
                <span title={`${st.long}: +${num(st.per)}% mỗi lần cộng`}>{st.name} <small className="sw-num">+{num(st.per)}%</small></span>
                <CapBar saved={saved[i]} now={draft[i]} cap={caps[i]} />
              </span>
              <span className="sw-num sw-hg-val">{num(v1)}{v1 !== v0 && <em className={v1 > v0 ? "up" : "down"}>{v1 > v0 ? "▲" : "▼"}</em>}</span>
              <span className="sw-num sw-hg-left" title="Số lần còn cộng được">{left ? `còn ${left}` : "đầy"}</span>
              <span className="sw-hg-pm">
                <button type="button" aria-label={`Bớt ${st.name.toLowerCase()}`} disabled={busy || draft[i] <= 0} onClick={() => onBump(i, -1)}>−</button>
                <button type="button" aria-label={`Cộng ${st.name.toLowerCase()}`} disabled={busy || free <= 0 || left <= 0} onClick={() => onBump(i, 1)}>+</button>
              </span>
            </li>
          );
        })}
      </ul>

      <div className="sw-hg-act">
        {dirty
          ? <>
            <button type="button" className="sw-btn sw-btn-sm" disabled={busy} onClick={() => onDraft(saved)}>Huỷ</button>
            <button type="button" className="sw-btn sw-btn-primary sw-btn-pulse sw-hg-save" disabled={busy} onClick={onSave}>Lưu điểm</button>
          </>
          : cost
            ? <button type="button" className="sw-btn sw-btn-primary sw-btn-shine sw-hg-up" disabled={busy || !!short} onClick={onUp} title={short || undefined}>
              Lên Lv{lv + 1} · <Coin /> <span className="sw-num">{vn(cost.gold)}</span> <Scrap size={2} /> <span className="sw-num">{vn(cost.scrap)}</span>
            </button>
            : <span className="sw-maxed">Đã đạt cấp tối đa</span>}
      </div>
      <p className={`sw-shop-msg${dirty ? "" : " bad"}`} aria-live="polite">{dirty ? "Chưa lưu: bấm Lưu điểm để áp vào trận" : short}</p>
    </section>
  );
}

export default function HangarScreen({ onExit, tab: tab0 = "plane" }) {
  const { user, levelPlane, setPlaneAlloc } = useAuth();
  const planes = cleanPlanes(user?.planes);
  const saved = cleanAlloc(user?.alloc, user?.planes);
  const color = (loadShipLocal() ?? 1) % 4;
  const [drafts, setDrafts] = useState([null, null, null]); // null = giống bản đã lưu
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [tab, setTab] = useState(tab0); // "plane" | "helper" | "cos"
  const draftOf = i => drafts[i] ?? saved[i];
  const setDraft = (i, arr) => setDrafts(d => d.map((x, j) => (j === i ? arr : x)));
  // cộng / bớt tính trên bản nháp mới nhất: bấm nhanh liên tiếp không mất lượt, không vượt điểm hay giới hạn
  const bump = (kind, i, delta) => setDrafts(d => d.map((x, j) => {
    if (j !== kind) return x;
    const cur = x ?? saved[kind];
    const v = cur[i] + delta;
    if (v < 0 || v > STAT_CAPS[kind][i] || (delta > 0 && freePoints(kind, planes[kind], cur) <= 0)) return x;
    const next = cur.map((w, k) => (k === i ? v : w));
    return same(next, saved[kind]) ? null : next;
  }));

  const save = async kind => {
    setBusy(true);
    setMsg(null);
    try {
      await setPlaneAlloc(kind, draftOf(kind));
      setDraft(kind, null);
      setMsg({ text: `Đã lưu điểm ${KINDS[kind].name.toLowerCase()}.` });
      return true;
    } catch (e) { setMsg({ text: e?.message || "Không lưu được, thử lại nhé.", bad: true }); return false; }
    finally { setBusy(false); }
  };

  const up = async kind => {
    setBusy(true);
    setMsg(null);
    try {
      const u = await levelPlane(kind);
      setMsg({ text: `${KINDS[kind].name} lên Lv${cleanPlanes(u?.planes)[kind]}! Được thêm ${POINTS_PER_LV} điểm để cộng.` });
    } catch (e) { setMsg({ text: e?.message || "Không nâng được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };

  // rời màn: tự lưu các kiểu còn thay đổi; lưu hỏng thì ở lại để người chơi thấy lỗi
  const dirtyKinds = [0, 1, 2].filter(i => drafts[i] && !same(drafts[i], saved[i]));
  const leaving = useRef(false);
  const exit = async () => {
    if (leaving.current) return;
    leaving.current = true;
    for (const k of dirtyKinds) if (!(await save(k))) { leaving.current = false; return; }
    onExit();
  };
  const exitRef = useRef(exit);
  useEffect(() => { exitRef.current = exit; });

  useEffect(() => {
    const k = e => { if (e.key === "Escape") exitRef.current(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  return (
    <div className="sw-shop sw-hangar">
      <header className="sw-shop-head">
        <button className="sw-btn sw-btn-sm" onClick={exit}>← Về sảnh</button>
        <h1 className="sw-title">Xưởng máy bay</h1>
        <nav className="sw-shop-tabs" aria-label="Khu trong xưởng">
          <button className={`sw-btn sw-btn-sm${tab === "plane" ? " on" : ""}`} aria-pressed={tab === "plane"} onClick={() => setTab("plane")}>Máy bay</button>
          <button className={`sw-btn sw-btn-sm${tab === "helper" ? " on" : ""}`} aria-pressed={tab === "helper"} onClick={() => setTab("helper")}>Trợ thủ</button>
          <button className={`sw-btn sw-btn-sm${tab === "cos" ? " on" : ""}`} aria-pressed={tab === "cos"} onClick={() => setTab("cos")}>Trang phục</button>
        </nav>
        <Wallet user={user} />
      </header>
      {tab === "helper" ? <HelperBay /> : tab === "cos" ? <CosmeticBay /> : <>
      <p className={`sw-hangar-msg${msg?.bad ? " bad" : ""}`} role="status">
        {msg?.text ?? `Mỗi lần lên cấp được ${POINTS_PER_LV} điểm, tự cộng vào chỉ số bạn thích. Đặt lại miễn phí. Bốn màu cùng kiểu dùng chung cấp và điểm.`}
      </p>
      <div className="sw-hangar-body">
        {KINDS.map((k, i) => (
          <PlaneCard key={k.name} kind={i} lv={planes[i]} saved={saved[i]} draft={draftOf(i)} color={color}
            gold={user?.gold ?? 0} scrap={user?.scrap ?? 0} busy={busy}
            onDraft={arr => setDraft(i, same(arr, saved[i]) ? null : arr)} onBump={(s, d) => bump(i, s, d)} onSave={() => save(i)} onUp={() => up(i)} />
        ))}
      </div>
      </>}
    </div>
  );
}
