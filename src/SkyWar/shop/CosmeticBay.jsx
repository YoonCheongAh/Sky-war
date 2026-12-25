/* ─────────────────────────────────────────────
   Sky War: tủ trang phục (sơn máy bay + vệt bay), dùng ở 3 chỗ:
     - Cửa hàng quầy "Trang phục" và Xưởng tab "Trang phục": xem trước, mua (vàng) và mặc.
     - Phòng chờ / bảng chọn ải (quick): hộp nhỏ, chỉ chọn trong đồ đã mua.
   Mỗi kiểu máy bay nhớ một bộ sơn riêng, vệt bay dùng chung. Mặc xong lưu ngay (wearCos);
   AuthContext gửi lại vé nên người khác trong phòng thấy ngay. Luật / giá ở skyWarCosmetics.js.
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { SKINS, TRAILS, EPICS, COS_RARITIES, cosOf, cosLock, stageSkin, cleanCos, cleanCosOwn, wearCos } from "../skyWarCosmetics.js";
import { skinIcon, skinScale, trailIcon, drawCosPreview } from "../skyWarCosArt";
import { drawPlane } from "../skyWarEngine";
import { KINDS } from "../skyWarTeams";
import { loadShipLocal } from "../skyWarConfig";
import { sfx } from "../skyWarSound";
import { stageLabel } from "../skyWarExpedition.js";
import { LockIcon } from "../hub/HubIsland";
import { Coin } from "./HelperUpgrade";
import PixelSprite from "../PixelSprite";
import { lookCos } from "../skyWarCosmetics.js";

/** Ảnh sử thi phóng sẵn to hơn ô nên để trình duyệt thu mượt; ảnh sprite 32px thì giữ nét pixel */
const rendering = skin => (EPICS[skin] ? "auto" : "pixelated");
const vn = n => n.toLocaleString("vi-VN");

/** Hình máy bay trong phòng chờ: mặc bộ sơn trong gear.c nếu có, không thì sprite gốc */
export function ShipLook({ ship, gear, scale = 2 }) {
  const skin = lookCos(gear, ship).skin;
  if (!skin) return <PixelSprite sheet="ship" i={ship} scale={scale} />;
  const s = 32 * scale;
  return <img src={skinIcon(ship, skin)} alt="" aria-hidden="true" width={s} height={s} style={{ imageRendering: rendering(skin), flex: "none", scale: skinScale(ship, skin) }} />;
}

/** Dòng trong bảng ải: trùm ải này có thể rơi thẳng trang phục */
export function SkinDropRow({ n, user }) {
  const it = stageSkin(n);
  if (!it) return null;
  const has = cleanCosOwn(user?.cosOwn).includes(it.id);
  return (
    <li className="skin" title={`Mỗi lần thắng ải này có ${it.boss.drop * 100}% rơi thẳng trang phục. Qua ải rồi thì mua được ở Cửa hàng.`}>
      <img src={skinIcon(4, it.id)} alt="" width={26} height={26} /><span>Trang phục {it.name}</span>
      <b className="sw-num">{has ? <span className="sw-exloot-has">Đã có</span> : `${it.boss.drop * 100}%`}</b>
    </li>
  );
}

/** Dòng trong bảng kết quả ải: vừa rơi trang phục */
export function SkinGot({ id }) {
  const it = cosOf(id);
  if (!it) return null;
  return <div className="sw-exgot-skin"><img src={skinIcon(4, id)} alt="" width={56} height={56} /><span>Rơi trang phục <b>{it.name}</b>! Vào mục Trang phục để mặc.</span></div>;
}

/** Máy bay mặc thử bay tại chỗ, vệt bay chạy xuống. Phóng 2 lần so với trong trận: 1 điểm ảnh của sprite = 4px, của hình sử thi = 3px */
export function CosPreview({ ship, skin, trail, w: W2 = 200, h: H2 = 240 }) {
  const w = W2 / 2, h = H2 / 2;
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return undefined;
    const g = c.getContext("2d");
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.imageSmoothingEnabled = false;
    const look = { skin, trail }, st = {};
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (still) { for (let i = 0; i < 30; i++) drawCosPreview(g, w, h, ship, look, i / 60, 1 / 60, st, drawPlane); return undefined; }
    let raf = 0, last = performance.now();
    const go = now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      drawCosPreview(g, w, h, ship, look, now / 1000, dt, st, drawPlane);
      raf = requestAnimationFrame(go);
    };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, [ship, skin, trail, w, h]);
  return <canvas ref={ref} width={W2} height={H2} style={{ width: W2, height: H2 }} className="sw-wear-preview" aria-hidden="true" />;
}

export default function CosmeticBay({ quick = false, ship: ship0 = null }) {
  const { user, buyCos, wearCos: saveCos } = useAuth();
  const own = cleanCosOwn(user?.cosOwn);
  const cos = cleanCos(user?.cos, own);
  const start = ship0 ?? loadShipLocal() ?? 1;
  const color = start % 4;
  const [kind, setKind] = useState(Math.floor(start / 4) % 3);
  const [tab, setTab] = useState("skin");
  const [focus, setFocus] = useState(null); // món đang xem thử (null = đồ đang mặc)
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const ship = color + 4 * kind;

  const list = (tab === "skin" ? SKINS : TRAILS).filter(x => !quick || own.includes(x.id));
  const worn = tab === "skin" ? cos.s[kind] : cos.t;
  const item = focus ? cosOf(focus) : null;
  const preSkin = item?.type === "skin" ? item.id : focus === "none-skin" ? null : cos.s[kind];
  const preTrail = item?.type === "trail" ? item.id : focus === "none-trail" ? null : cos.t;

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); setMsg({ text: ok }); }
    catch (e) { setMsg({ text: e?.message || "Không thực hiện được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };
  const wear = it => run(() => saveCos(it ? wearCos(cos, it, kind) : (tab === "skin" ? wearCos(cos, { type: "skin", id: null }, kind) : { ...cos, t: null })),
    it ? `Đã mặc ${it.name}${it.type === "skin" ? ` cho máy bay ${KINDS[kind].name.toLowerCase()}` : ""}.` : "Đã về mặc định.");
  const lockOf = it => (own.includes(it.id) ? null : cosLock(it, user?.exped?.cleared));
  const buy = it => {
    if ((user?.gold ?? 0) < it.gold) { setMsg({ text: `Còn thiếu ${vn(it.gold - (user?.gold ?? 0))} vàng để mua ${it.name}.`, bad: true }); return; }
    run(async () => { await buyCos(it.id); }, `Đã mua ${it.name}! Bấm "Mặc" để dùng ngay.`);
  };

  const noneId = tab === "skin" ? "none-skin" : "none-trail";
  const focusId = focus ?? (worn || noneId);
  const shown = item ?? null;
  return (
    <div className={`sw-wear${quick ? " quick" : ""}`}>
      <section className="sw-panel sw-wear-stage" aria-label="Xem trước">
        <CosPreview ship={ship} skin={preSkin} trail={preTrail} w={quick ? 160 : 200} h={quick ? 200 : 240} />
        <div className="sw-wear-kinds" role="group" aria-label="Kiểu máy bay">
          {KINDS.map((k, i) => (
            <button key={k.name} type="button" className={`sw-wear-kind${i === kind ? " on" : ""}`} aria-pressed={i === kind}
              onClick={() => { setKind(i); setFocus(null); setMsg(null); }} title={`${k.name}: ${cosOf(cos.s[i])?.name ?? "Mặc định"}`}>
              <img src={skinIcon(color + 4 * i, cos.s[i])} alt="" width={48} height={48} style={{ imageRendering: rendering(cos.s[i]) }} />
              <span>{k.name}</span>
            </button>
          ))}
        </div>
        <p className="sw-wear-now">Sơn: <b>{cosOf(cos.s[kind])?.name ?? "Mặc định"}</b> · Vệt bay: <b>{cosOf(cos.t)?.name ?? "Mặc định"}</b></p>
        {!quick && <p className="sw-wear-hint">Chỉ đổi hình, không đổi chỉ số. Mua một lần, cả 3 kiểu máy bay đều mặc được. Tên và thanh máu vẫn giữ màu phe.</p>}
      </section>

      <section className="sw-panel sw-wear-pick" aria-label="Chọn trang phục">
        <div className="sw-wear-head">
          <nav className="sw-shop-tabs" aria-label="Loại">
            <button type="button" className={`sw-btn sw-btn-sm${tab === "skin" ? " on" : ""}`} aria-pressed={tab === "skin"} onClick={() => { setTab("skin"); setFocus(null); }}>Sơn</button>
            <button type="button" className={`sw-btn sw-btn-sm${tab === "trail" ? " on" : ""}`} aria-pressed={tab === "trail"} onClick={() => { setTab("trail"); setFocus(null); }}>Vệt bay</button>
          </nav>
          <p className={`sw-wing-msg${msg?.bad ? " bad" : ""}`} role="status">{msg?.text ?? ""}</p>
        </div>
        <div className="sw-wear-grid">
          <button type="button" className={`sw-wear-card${focusId === noneId ? " sel" : ""}`} onClick={() => setFocus(noneId)} aria-pressed={focusId === noneId}>
            <img src={tab === "skin" ? skinIcon(ship, null) : trailIcon(null)} alt="" width={64} height={64} />
            <b>Mặc định</b>
            <small>{tab === "skin" ? "Màu phe" : "Vệt khí trắng"}</small>
            {!worn && <em className="sw-wing-tag">Đang mặc</em>}
          </button>
          {list.map(x => {
            const has = own.includes(x.id), lock = lockOf(x);
            return (
              <button key={x.id} type="button" className={`sw-wear-card r-${x.rarity}${focusId === x.id ? " sel" : ""}${has ? "" : " not"}`}
                aria-pressed={focusId === x.id} onClick={() => { setFocus(x.id); setMsg(null); if (EPICS[x.id]) sfx.shoot(x.id); }}
                aria-label={`${x.name}, ${COS_RARITIES[x.rarity].name}, ${has ? "đã có" : lock ? `khoá, hạ trùm ải ${stageLabel(lock)} để mở` : `${vn(x.gold)} vàng`}${worn === x.id ? ", đang mặc" : ""}`}>
                <img src={tab === "skin" ? skinIcon(ship, x.id) : trailIcon(x.id)} alt="" width={64} height={64} style={{ imageRendering: rendering(x.id) }} />
                <b>{x.name}</b>
                <small className={`r-${x.rarity}`}>{COS_RARITIES[x.rarity].name}</small>
                <span className="sw-wear-price">{has ? "Đã có" : lock ? <><LockIcon /> Trùm <span className="sw-num">{stageLabel(lock)}</span></> : <><Coin size={3} /> <span className="sw-num">{vn(x.gold)}</span></>}</span>
                {worn === x.id && <em className="sw-wing-tag">Đang mặc</em>}
              </button>
            );
          })}
          {quick && !list.length && <p className="sw-wear-empty">Chưa có {tab === "skin" ? "bộ sơn" : "vệt bay"} nào: mua ở Cửa hàng hoặc Xưởng máy bay.</p>}
        </div>
        <div className="sw-wear-act">
          {shown ? <>
            <div className="sw-wear-info"><b>{shown.name}</b><span>{lockOf(shown) ? `Hạ trùm ải ${stageLabel(lockOf(shown))} để mở mua. Mỗi lần thắng trùm còn có ${shown.boss.drop * 100}% rơi thẳng bộ này.` : shown.note}</span></div>
            {own.includes(shown.id)
              ? <button type="button" className="sw-btn sw-btn-primary" disabled={busy || worn === shown.id} onClick={() => wear(shown)}>{worn === shown.id ? "Đang mặc" : "Mặc"}</button>
              : lockOf(shown) ? <button type="button" className="sw-btn" disabled><LockIcon /> Chưa mở</button>
              : !quick && <button type="button" className="sw-btn sw-btn-primary sw-btn-shine" disabled={busy} onClick={() => buy(shown)}>Mua · <Coin size={3} dark /> <span className="sw-num">{vn(shown.gold)}</span></button>}
          </> : focusId === noneId && worn
            ? <><div className="sw-wear-info"><b>Mặc định</b><span>{tab === "skin" ? "Về màu phe gốc." : "Về vệt khí trắng gốc."}</span></div>
              <button type="button" className="sw-btn" disabled={busy} onClick={() => wear(null)}>Về mặc định</button></>
            : <div className="sw-wear-info"><span>Bấm một ô để xem thử bên trái.</span></div>}
        </div>
      </section>
    </div>
  );
}
