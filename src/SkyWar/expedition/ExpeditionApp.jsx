/* ─────────────────────────────────────────────
   Ải viễn chinh: bản đồ các ải → chọn máy bay → xuất kích (SkyWarGame chạy offline) → nhận thưởng.
   Máy chủ cấp vé (kèm bảng rơi mảnh) lúc xuất kích và chỉ cộng vàng + EXP + mảnh khi vé hợp lệ (server/src/progress.js).
───────────────────────────────────────────── */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import Stage from "../hub/Stage";
import { SEA } from "../hub/hubMap";
import SkyWarGame from "../SkyWarGame";
import PixelSprite from "../PixelSprite";
import { MapArt, BitIcon, TrophyIcon } from "../SkyWarArt";
import { MATCH_SAFE } from "../matchSafe";
import { playMusic } from "../skyWarMusic";
import { getMap } from "../skyWarMaps";
import { loadShipLocal, saveShipLocal } from "../skyWarConfig";
import { lookOfShip, KINDS, COLOR_IDS } from "../skyWarTeams";
import { helperOf, rewardBonus, SLOT_LEVELS } from "../skyWarHelpers";
import { gearOf, planeCfg, activeHelpers, planeLvOf } from "../skyWarHangar";
import {
  CHAPTERS, STAGES, REPLAY_CAP, COOP_MAX, stageOf, stageLabel, stageReward, withBonus, expeditionCfg, hasBoss, hasElite, canPlay, cleanLoot, lootPreview, trapText,
} from "../skyWarExpedition";
import { HelperFace, Scrap, Shard, Wallet } from "../shop/HelperArt";
import HelperBay from "../shop/HelperBay";
import Modal from "../hub/Modal";
import CosmeticBay, { SkinDropRow, SkinGot } from "../shop/CosmeticBay";
import { FoeLibrary, WaveInfo, BookIcon, InfoIcon } from "./FoeBook";
import { createExpRoom, joinSkyRoom, leaveSkyRoom } from "../skyWarService";
import CoopRoom from "./CoopRoom";
import SocialLayer from "../social/SocialLayer";
import { QuestGain } from "../MatchMvp";
import { StageDot, StageFlag } from "./MapMarks";
import { FoeIcon, Skull, EliteBadge, StageThreat } from "./FoeIcon";
import { nodesOf, regionsOf, ART_W, ART_H, ART_OX, ART_OY, mapArtUrl, cloudArtUrl } from "./exMapArt";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const Coin = ({ size = 3 }) => <BitIcon rows={COIN} size={size} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;
const LOCK = [".ooo.", "o...o", "ooooo", "oo.oo", "ooooo"];
const LockIcon = () => <BitIcon rows={LOCK} size={2} colors={{ o: "#a3acc9" }} />;
const vn = n => n.toLocaleString("vi-VN");

/** Bộ lọc chương: bấm nút thì xổ danh sách (cuộn được) để chọn, nên thêm bao nhiêu chương cũng không tràn */
function ChapterFilter({ ch, cleared, onPick }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null), btn = useRef(null);
  const rows = CHAPTERS.map(c => {
    const list = STAGES.filter(st => st.chapter === c.id);
    return { ...c, total: list.length, done: list.filter(st => st.n <= cleared).length, locked: !canPlay(cleared, list[0].n) };
  });
  const cur = rows.find(c => c.id === ch) ?? rows[0];
  useEffect(() => {
    if (!open) return undefined;
    box.current?.querySelector('[aria-checked="true"]')?.focus();
    const away = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => { setOpen(false); btn.current?.focus(); };
  const onKey = e => {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; } // không để Esc văng về sảnh
    if (e.key === "Tab") { setOpen(false); return; }
    const items = [...box.current.querySelectorAll('[role="menuitemradio"]')], i = items.indexOf(document.activeElement);
    const to = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); items[to].focus(); }
  };
  const count = c => <small className="sw-num">{c.locked ? <LockIcon /> : `${c.done}/${c.total}`}</small>;
  return (
    <div className="sw-exfilter" ref={box} onKeyDown={onKey}>
      <button ref={btn} type="button" className={`sw-btn sw-btn-sm sw-exfilter-btn${open ? " open" : ""}`} aria-haspopup="menu" aria-expanded={open} title="Chọn chương" onClick={() => setOpen(o => !o)}>
        <span>{cur.name}</span>{count(cur)}<i aria-hidden="true" />
      </button>
      {open && (
        <div className="sw-exmenu" role="menu" aria-label="Chọn chương">
          {rows.map(c => (
            <button key={c.id} type="button" role="menuitemradio" aria-checked={c.id === ch} className={`sw-exopt${c.id === ch ? " on" : ""}${c.locked ? " locked" : ""}`}
              aria-label={`${c.name}, ${c.locked ? "chưa mở" : `đã qua ${c.done}/${c.total} ải`}`} onClick={() => { onPick(c.id); close(); }}>
              <span>{c.name}</span>{count(c)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const mmss = ms => { const n = Math.round(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };



function StageMap({ ch, cleared, sel, onSel, ship }) {
  const NODES = nodesOf(ch), REGIONS = regionsOf(ch);
  const stages = STAGES.filter(st => st.chapter === ch);
  const base = stages[0].n; // số ải đầu chương
  const pts = NODES.map(([x, y]) => `${x},${y}`).join(" ");
  const art = useMemo(() => mapArtUrl(ch, cleared), [ch, cleared]);
  const cloud = useMemo(() => cloudArtUrl(), []);
  const next = Math.min(cleared + 1, STAGES.length);
  const here = next >= base && next < base + NODES.length ? NODES[next - base] : null; // máy bay "bạn ở đây" chỉ hiện ở chương đang đánh
  const [bx, by] = NODES[9];
  return (
    <div className="sw-exmap" role="radiogroup" aria-label="Các ải">
      <img className="sw-exmap-art" src={art} alt="" aria-hidden="true" width={ART_W} height={ART_H} style={{ left: -ART_OX, top: -ART_OY }} />
      {REGIONS.map(r => {
        const locked = Math.min(...r.stages) > cleared + 1;
        return (
          <span key={r.id} className={`sw-exregion ${r.theme}${locked ? " locked" : ""}`} style={{ left: r.tag[0], top: r.tag[1] }} aria-hidden="true">
            {locked ? "Chưa khám phá" : r.label}
          </span>
        );
      })}
      <div className="sw-exmap-sky" aria-hidden="true">
        {[[0, 40, 0], [1, 230, -14], [2, 410, -27], [3, 150, -40]].map(([i, y, d]) => (
          <span key={i} className="sw-excloud" style={{ top: y, animationDelay: `${d}s`, backgroundImage: `url(${cloud})` }} />
        ))}
      </div>
      <span className="sw-expatrol" style={{ left: bx, top: by }} aria-hidden="true">
        <span><PixelSprite sheet="ship" i={12} scale={1} /></span>
      </span>
      <svg className="sw-exmap-path" viewBox="0 0 740 520" aria-hidden="true">
        <polyline points={pts} />
      </svg>
      {stages.map(st => {
        const [x, y] = NODES[st.n - base];
        const open = canPlay(cleared, st.n), done = st.n <= cleared, boss = hasBoss(st);
        return (
          <button key={st.n} role="radio" aria-checked={sel === st.n} disabled={!open}
            className={`sw-exnode${done ? " done" : ""}${open && !done ? " next" : ""}${boss ? " boss" : hasElite(st) ? " elite" : ""}${sel === st.n ? " sel" : ""}`}
            style={{ left: x, top: y }} onClick={() => onSel(st.n)}
            aria-label={`Ải ${stageLabel(st.n)}: ${st.name}${boss ? ", ải trùm" : hasElite(st) ? ", có tinh anh" : ""}${done ? ", đã qua" : open ? ", đang mở" : ", chưa mở"}`}>
            <StageDot big={boss} />
            <span className="sw-exnode-in">{boss ? <Skull /> : <span className="sw-num">{st.n - base + 1}</span>}</span>
            {done && <StageFlag />}
            {!boss && hasElite(st) && <span className="sw-exnode-elite" title="Có tinh anh"><EliteBadge /></span>}
          </button>
        );
      })}
      {here && (
        <span className="sw-exme" style={{ left: here[0], top: here[1] }} aria-hidden="true" title="Bạn ở đây">
          <PixelSprite sheet="ship" i={ship} scale={1.25} />
        </span>
      )}
    </div>
  );
}

/** Chọn máy bay: 3 kiểu × 4 màu, gọn trong khung bên phải */
function ShipPick({ ship, onShip, gear }) {
  const color = ship % 4, kind = Math.floor(ship / 4);
  return (
    <div className="sw-exship">
      <div className="sw-exship-kinds" role="radiogroup" aria-label="Kiểu máy bay">
        {KINDS.map((k, i) => (
          <button key={k.name} role="radio" aria-checked={i === kind} className={`sw-btn sw-btn-sm${i === kind ? " on" : ""}`}
            onClick={() => onShip(color + 4 * i)} title={k.note}>
            <PixelSprite sheet="ship" i={color + 4 * i} scale={1} />{k.name}<span className="sw-exship-lv sw-num">Lv{gear.p[i]}</span>
          </button>
        ))}
      </div>
      <div className="sw-exship-colors" role="radiogroup" aria-label="Màu máy bay">
        {COLOR_IDS.map(c => (
          <button key={c} role="radio" aria-checked={c === color} className={`sw-swatch${c === color ? " on" : ""}`}
            style={{ "--pc": lookOfShip(c).body }} aria-label={lookOfShip(c).label} onClick={() => onShip(c + 4 * kind)} />
        ))}
      </div>
    </div>
  );
}

/** Đánh cùng bạn: tạo phòng ải (gửi mã) hoặc nhập mã phòng của bạn */
function CoopBox({ busy, onCreate, onJoin }) {
  const [code, setCode] = useState("");
  const ok = /^[A-Z0-9]{6}$/.test(code);
  return (
    <div className="sw-excoop" aria-label="Đánh cùng bạn">
      <span className="sw-excoop-h" title={`Tối đa ${COOP_MAX} người, cả nhóm phải đã mở ải`}>Đánh cùng bạn</span>
      <div className="sw-excoop-row">
        <button className="sw-btn sw-btn-sm" disabled={busy} onClick={onCreate} title="Tạo phòng ải đang chọn rồi gửi mã cho bạn">Tạo phòng</button>
        <form className="sw-excoop-join" onSubmit={e => { e.preventDefault(); if (ok) onJoin(code); }}>
          <input className="sw-input sw-code" value={code} maxLength={6} placeholder="Mã" aria-label="Mã phòng ải của bạn"
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
          <button className="sw-btn sw-btn-sm" type="submit" disabled={busy || !ok}>Vào</button>
        </form>
      </div>
    </div>
  );
}

function StageDetail({ n, cleared, user, ship, onShip, onGo, onBay, onCos, onWave, busy, err }) {
  const st = stageOf(n);
  const first = n > cleared;
  const gear = gearOf(user);
  const active = activeHelpers(gear, ship);
  const planeLv = planeLvOf(gear, ship);
  const bonus = rewardBonus(active);
  const reward = withBonus(stageReward(n, first), bonus);
  const loot = lootPreview(n);
  const left = user?.exped?.replaysLeft ?? REPLAY_CAP;
  const capped = !first && left <= 0;
  const c = planeCfg(expeditionCfg(n), ship, gear);
  return (
    <aside className="sw-panel sw-exside" aria-labelledby="sw-ex-h">
      {hasBoss(st) ? <StageThreat n={n} titleId="sw-ex-h" /> : (
        <>
          <div className="sw-exside-top">
            <MapArt ids={[st.map]} className="sw-exside-map" />
            <div>
              <span className="sw-exside-no sw-num">Ải {stageLabel(n)}</span>
              <h2 id="sw-ex-h">{st.name}</h2>
              <span className="sw-exside-sub">{getMap(st.map).name} · {st.waves.length} đợt</span>
              {trapText(n) && <span className="sw-exside-sub trap"> · {trapText(n)}</span>}
            </div>
          </div>
          <StageThreat n={n} />
        </>
      )}
      <ol className="sw-waves" aria-label="Các đợt địch">
        {st.waves.map((w, i) => (
          <li key={i}><span>Đợt {i + 1}</span><span className="sw-waves-foes">{[...w].map((code, j) => <FoeIcon key={j} code={code} />)}</span>
            <button type="button" className="sw-wave-info" onClick={() => onWave(i)} title="Xem thông tin địch đợt này" aria-label={`Xem thông tin địch đợt ${i + 1}`}><InfoIcon /></button></li>
        ))}
      </ol>
      <div className="sw-exreward" aria-label="Phần thưởng">
        <span className="sw-exreward-tag">{first ? "Thưởng lần đầu" : capped ? "Hết lượt thưởng hôm nay" : `Chơi lại · còn ${left}/${REPLAY_CAP} lượt`}</span>
        {!capped && <><b><Coin /> <span className="sw-num">+{vn(reward.gold)}</span></b><b className="sw-exreward-exp"><span className="sw-num">+{vn(reward.exp)}</span> EXP</b></>}
      </div>
      {!capped && (
        <ul className="sw-exloot" aria-label="Quái rơi">
          <li className="scrap" title="Phổ thông: quái nào cũng rơi. Dùng nâng máy bay ở Xưởng.">
            <Scrap size={3} /><span>Mảnh sắt</span><em>Phổ thông</em><b className="sw-num">{loot.scrap.lo}–{loot.scrap.hi}</b>
          </li>
          <li className="shard" title="Hiếm. Dùng nâng cấp trợ thủ ở Cửa hàng.">
            <Shard size={3} /><span>Mảnh trợ thủ</span><em>Hiếm</em>
            <b className="sw-num">{loot.shards.sure ? `${loot.shards.sure}${loot.shards.chance ? ` + ${loot.shards.chance}%` : ""}` : `${loot.shards.chance}%`}</b>
          </li>
          <SkinDropRow n={n} user={user} />
        </ul>
      )}
      <h3 className="sw-room-h sw-exship-h">Máy bay<button type="button" className="sw-btn" onClick={onCos} title="Đổi sơn và vệt bay (chỉ đồ đã mua)">Trang phục</button></h3>
      <ShipPick ship={ship} onShip={onShip} gear={gear} />
      <dl className="sw-exstats">
        <div><dt>Máu</dt><dd className="sw-num">{c.hp}</dd></div>
        <div><dt>Sát thương</dt><dd className="sw-num">{String(c.bulletDmg).replace(".", ",")}</dd></div>
        <div><dt>Bắn/giây</dt><dd className="sw-num">{String(Math.round(c.fireRate * 100) / 100).replace(".", ",")}</dd></div>
        <div><dt>Tốc độ</dt><dd className="sw-num">{c.speed}</dd></div>
      </dl>
      <div className="sw-exgear" aria-label="Trợ thủ bay kèm">
        {SLOT_LEVELS.map((need, i) => {
          const h = gear.h[i];
          if (planeLv < need) return <span key={i} className="sw-exgear-lock">Ô {i + 1}: máy bay Lv{need}</span>;
          return h ? <HelperFace key={i} helper={helperOf(h.id)} size={40} /> : <span key={i} className="sw-exgear-lock">Ô {i + 1} trống</span>;
        })}
        <button type="button" className="sw-btn sw-btn-sm sw-exgear-edit" onClick={onBay} title="Lắp, tháo, đổi chỗ drone (giống tab Trợ thủ ở Xưởng)">Chỉnh drone</button>
      </div>
      {err && <div className="sw-errpop"><p className="sw-load-err" role="alert">{err}</p></div>}
      <button className="sw-btn sw-btn-primary sw-btn-block" disabled={busy} onClick={onGo}>{busy ? "Đang chuẩn bị…" : "Xuất kích"}</button>
    </aside>
  );
}

/** Bảng kết quả hiện đè lên màn trận */
function ResultCard({ n, result, onNext, onRetry, onMap }) {
  const { won, ms, kills, reward, claiming, error } = result;
  const next = stageOf(n + 1);
  return (
    <div className="sw-overlay sw-exresult">
      <div className={`sw-card${won ? " win" : ""}`} role="dialog" aria-labelledby="sw-exr-h">
        {won && <TrophyIcon />}
        <h2 className="sw-card-title" id="sw-exr-h">{won ? `Qua ải ${stageLabel(n)}!` : "Máy bay bị hạ"}</h2>
        <p className="sw-card-sub">{won ? `${stageOf(n).name} · ${mmss(ms)} · hạ ${kills} máy bay địch` : `Hạ được ${kills} máy bay địch, mảnh nhặt được bị mất. Thử nâng máy bay ở Xưởng hoặc mang trợ thủ khác.`}</p>
        {won && (
          <div className="sw-exgot" role="status">
            {claiming ? <span>Đang nhận thưởng…</span>
              : error ? <span className="sw-load-err">{error}</span>
              : reward && (reward.capped ? <span>Hết lượt thưởng chơi lại hôm nay ({REPLAY_CAP} lượt). Mai quay lại nhé!</span> : (
                <>
                  {reward.first && <em>Lần đầu qua ải</em>}
                  <b><Coin size={4} /> <span className="sw-num">+{vn(reward.gold)}</span></b>
                  <b className="sw-exreward-exp"><span className="sw-num">+{vn(reward.exp)}</span> EXP</b>
                  {reward.scrap > 0 && <b className="sw-exgot-loot"><Scrap size={3} /> <span className="sw-num">+{reward.scrap}</span></b>}
                  {reward.shards > 0 && <b className="sw-exgot-loot shard"><Shard size={3} /> <span className="sw-num">+{reward.shards}</span></b>}
                  {reward.up > 0 && <strong>Lên cấp {reward.level}!</strong>}
                </>
              ))}
            <SkinGot id={reward?.skin} />
            <QuestGain q={reward?.q} />
          </div>
        )}
        <div className="sw-card-actions">
          {won && next && <button className="sw-btn sw-btn-primary" autoFocus disabled={claiming} onClick={onNext}>Ải tiếp theo</button>}
          <button className={`sw-btn${won ? "" : " sw-btn-primary"}`} autoFocus={!won} disabled={claiming} onClick={onRetry}>{won ? "Chơi lại" : "Thử lại"}</button>
          <button className="sw-btn sw-btn-ghost" disabled={claiming} onClick={onMap}>Về bản đồ ải</button>
        </div>
      </div>
    </div>
  );
}

export default function ExpeditionApp({ onExit, coopCode = null }) {
  const { user, displayName, avatar, startExpedition, finishExpedition, refresh } = useAuth();
  const cleared = user?.exped?.cleared ?? 0;
  const [sel, setSel] = useState(() => Math.min(cleared + 1, STAGES.length));
  const [ship, setShip] = useState(() => loadShipLocal() ?? 1);
  const [battle, setBattle] = useState(null); // { n, run, key }
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [coop, setCoop] = useState(null); // { roomId, role }
  const [bay, setBay] = useState(false); // hộp chỉnh drone nhanh (dùng chung giao diện tab Trợ thủ ở Xưởng)
  const [book, setBook] = useState(false); // thư viện kẻ địch
  const [cos, setCos] = useState(false); // hộp đổi trang phục nhanh
  const [wave, setWave] = useState(null);  // { n, i }: bảng địch của một đợt
  const [ch, setCh] = useState(() => stageOf(Math.min(cleared + 1, STAGES.length))?.chapter ?? 1); // chương đang xem
  const pickChapter = id => {
    setCh(id);
    const list = STAGES.filter(st => st.chapter === id);
    const open = list.filter(st => canPlay(cleared, st.n));
    if (open.length) setSel(open[open.length - 1].n); // chọn sẵn ải mới nhất đã mở trong chương
  };

  useEffect(() => { if (!battle) playMusic({ track: "title" }); }, [battle]);
  useEffect(() => {
    if (battle || coop || bay || book || wave || cos) return undefined; // có hộp thoại đang mở thì Esc chỉ đóng hộp
    const k = e => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [battle, coop, bay, book, wave, cos, onExit]);

  const onShip = s => { setShip(s); saveShipLocal(s); };

  const go = async n => {
    setBusy(true);
    setErr("");
    try {
      const run = await startExpedition(n, ship);
      setResult(null);
      setSel(n);
      setBattle(b => ({ n, run, key: (b?.key ?? 0) + 1 }));
    } catch (e) {
      setErr(e?.message || "Chưa vào được ải, thử lại nhé.");
      setBattle(null);
    } finally { setBusy(false); }
  };

  const onResult = useCallback(r => {
    if (!battle) return;
    if (!r.won) { setResult({ ...r }); return; }
    setResult({ ...r, claiming: true });
    finishExpedition(battle.run.id, battle.n)
      .then(reward => setResult({ ...r, reward }))
      .catch(e => setResult({ ...r, error: e?.message || "Không nhận được thưởng, nhưng ải vẫn tính là đã qua lần sau." }));
  }, [battle, finishExpedition]);

  const gone = useRef(false); // đã về sảnh trong lúc chờ tạo / vào phòng ải: nhả ghế, đừng để phòng ma
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const openCoop = async (code) => {
    setBusy(true);
    setErr("");
    try {
      const got = code ? { roomId: code, role: await joinSkyRoom(code, displayName, { avatar, ship, exped: true }) }
        : { roomId: await createExpRoom(sel, { ship }), role: "player1" };
      if (gone.current) leaveSkyRoom(got.roomId); else setCoop(got);
    } catch (e) {
      setErr(e?.message || "Chưa vào được phòng ải, thử lại nhé.");
    } finally { setBusy(false); }
  };
  const closeCoop = useCallback(() => { setCoop(null); refresh(); }, [refresh]);
  // vào từ lời mời của bạn: vào thẳng phòng ải đó (một lần)
  const invited = useRef(coopCode);
  useEffect(() => {
    if (!invited.current) return;
    const code = invited.current;
    invited.current = null;
    openCoop(code);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (coop) return <CoopRoom roomId={coop.roomId} myRole={coop.role} onExit={closeCoop} />;

  if (battle) {
    const me = { name: displayName || "Bạn", avatar, online: true, ship, gear: gearOf(user) };
    return (
      <Stage bg="#12142a" label={`Ải viễn chinh ${stageLabel(battle.n)}`} safe={MATCH_SAFE}>
        <SkyWarGame key={battle.key} myRole="player1" meta={{ players: { player1: me } }} expedition={{ stage: battle.n, onResult, loot: cleanLoot(battle.run.loot, battle.n) }}
          onLeave={() => { setBattle(null); setResult(null); }} />
        {result && (
          <ResultCard n={battle.n} result={result}
            onNext={() => go(battle.n + 1)} onRetry={() => go(battle.n)} onMap={() => { setBattle(null); setResult(null); setSel(Math.min((user?.exped?.cleared ?? 0) + 1, STAGES.length)); }} />
        )}
        {busy && <div className="sw-overlay" role="status"><div className="sw-card"><p className="sw-card-sub">Đang chuẩn bị ải…</p></div></div>}
        {err && !busy && result && <p className="sw-load-err sw-exerr" role="alert">{err}</p>}
      </Stage>
    );
  }

  const chapter = CHAPTERS.find(c => c.id === ch) ?? CHAPTERS[0];
  return (
    <Stage bg={SEA} label="Ải viễn chinh">
      <div className="sw-expedition">
        <header className="sw-shop-head">
          <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
          <h1 className="sw-title">Ải viễn chinh</h1>
          <CoopBox busy={busy} onCreate={() => openCoop()} onJoin={openCoop} />
          <Wallet user={user} />
        </header>
        <div className="sw-exbody">
          <section className={`sw-panel sw-exmap-wrap ch${ch}`} aria-label={chapter.name}>
            <div className="sw-exmap-top">
              <ChapterFilter ch={ch} cleared={cleared} onPick={pickChapter} />
              <button type="button" className="sw-btn sw-btn-sm sw-exbook" onClick={() => setBook(true)} title="Thư viện kẻ địch: các loại máy bay địch đã gặp">
                <BookIcon /><span>Thư viện</span>
              </button>
              <p className="sw-exmap-note">{chapter.note}</p>
            </div>
            <StageMap ch={ch} cleared={cleared} sel={sel} onSel={setSel} ship={ship} />
          </section>
          <StageDetail n={sel} cleared={cleared} user={user} ship={ship} onShip={onShip} onGo={() => go(sel)} onBay={() => setBay(true)} onCos={() => setCos(true)} onWave={i => setWave({ n: sel, i })} busy={busy} err={err} />
        </div>
      </div>
      {bay && (
        <Modal title="Chỉnh drone" wide className="sw-ex-wingmodal" onClose={() => setBay(false)}>
          <h2 className="sw-room-h">Chỉnh drone bay kèm</h2>
          <HelperBay ship={ship} />
        </Modal>
      )}
      {cos && (
        <Modal title="Trang phục" wide className="sw-wear-modal" onClose={() => setCos(false)}>
          <h2 className="sw-room-h">Trang phục</h2>
          <CosmeticBay quick ship={ship} />
        </Modal>
      )}
      {book && (
        <Modal title="Thư viện kẻ địch" wide className="sw-fb-modal" onClose={() => setBook(false)}>
          <FoeLibrary cleared={cleared} />
        </Modal>
      )}
      {wave && stageOf(wave.n)?.waves[wave.i] && (
        <Modal title={`Địch đợt ${wave.i + 1}`} className="sw-fb-wavemodal" onClose={() => setWave(null)}>
          <WaveInfo n={wave.n} i={wave.i} wave={[...stageOf(wave.n).waves[wave.i]]} />
        </Modal>
      )}
      <SocialLayer />
    </Stage>
  );
}
