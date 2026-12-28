import { effectLeft, fadeHud, fadePlanes } from "./skyWarHudFade.js";
import DroneTester from "./shop/DroneTester";
import CosTester from "./shop/CosTester";
import { useCallback, useEffect, useRef, useState } from "react";
import { on as onNet, send as sendNet, noteSnap, netStats } from "./skyWarNet";
import UserAvatar from "../components/UserAvatar";
import { prefersReducedMotion } from "../shared/gameUi";
import {
  W, H, MAX_HP, PLANE_R, ACCEL, MAX_SPEED, DRAG, AIM_SPEED, BULLET_LIFE,
  BUMP_COOLDOWN, RAPID_MULT, TRIPLE_SPREAD, ITEM_TYPES, TARGET_COLORS, MUZZLE, BULLET_R, ITEM_TOUCH, STEALTH_FADE, RETARGET_S, ITEM_BOOST_MS,
  pathBlocked, planeGap, planeTouches, planeTerrainHit, activeItems, dropSpot, missileAvoids, drawMap, drawZone, drawClouds, drawWeather,
  drawPlane, drawPlaneLabel, drawShadow, pushTrail, clearTrail, drawTrail, drawPlaneTrail, drawBullet, drawMissile, drawLock, drawItem, drawCrosshair, drawParticles, drawEmote,
  burst, explode, muzzleFlash, hitSparks, stepParticles, makeTargets, stepTarget, mapLayer,
} from "./skyWarEngine";
import {
  SLOTS, TEAM_IDS, onlineRoles, teamInfo, lookIn, shipIn, sideOf, sameTeam, isAlly, spawnOf, randomSpawns, startProblem,
} from "./skyWarTeams";
import { planeCfg, activeHelpers, testGear, cleanGear } from "./skyWarHangar";
import { lookCos, needAura, cleanCos } from "./skyWarCosmetics.js";

/** Màu phe + trang phục đang mặc (gear.c) của một người; dùng lại một object cho mỗi bộ để khỏi tạo mỗi khung */
const COS_LOOK = new Map();
function lookWear(sky, players, role) {
  const look = lookIn(sky, players, role);
  const c = lookCos(players?.[role]?.gear, look.ship);
  if (!c.skin && !c.trail) return look;
  // viền màu quanh máy bay mặc sơn: trận từ 3 người (ngoài ải), hoặc có người khác mặc cùng bộ
  const skins = {};
  for (const r in players) skins[r] = lookCos(players[r]?.gear, shipIn(sky, players, r)).skin;
  const aura = needAura(skins, role, !!sky?.exp);
  const k = `${look.ship}|${c.skin}|${c.trail}|${aura}`;
  let v = COS_LOOK.get(k);
  if (!v) COS_LOOK.set(k, v = { ...look, ...c, aura });
  return v;
}
import { helperOf } from "./skyWarHelpers";
import { stepDrones, drawDrones, drawDroneShadows } from "./skyWarDroneArt";
import { drawLootPops, SCRAP_ROWS, SCRAP_COLORS, SHARD_ROWS, SHARD_COLORS } from "./skyWarLootArt";
import { stageOf, stageLabel, foeStats, expeditionCfg, WAVE_GAP_MS, FOE_BULLET_LIFE, FOE_MISSILE_LIFE, DROP_TYPES, DROP_MS, dropsItem, expSpots } from "./skyWarExpedition";
import { makeFoe, makeTurrets, waveAlive, stepFoe, foeCanTake, foeTakeItem, foeAbsorb, foeShielded, foeHidden, takeSummons, hatchFrom, boomKids } from "./skyWarBots";
import { drawFoe, drawMounts, drawTurret, drawFoeShadow, drawFoeBullet, drawIncoming, incomingOf, ELITE_COLORS, FOE_COLORS } from "./skyWarFoeArt";
import { getMap, resolveMap } from "./skyWarMaps";
import { makeCrashBook, shieldedAt } from "./skyWarCrash";
import { pushSample, sampleAt, VIEW_DELAY_MS, SMOOTH_HZ } from "./skyWarInterp.js";
import { MISSILE_SPEED, MISSILE_R, pickLock, closerTarget, steerMissile, catchUp } from "./skyWarMissile";
import { newTally, recordDeath } from "./skyWarStats";
import { makeReplay, record, markDeath, startReplay, replayState, drawReplay } from "./skyWarReplay";
import { EMOTE_KEYS, EMOTE_GAP_MS } from "./skyWarEmotes";
import { zoneAt, zonePlace, outsideZone } from "./skyWarZone";
import { windAt, burningVent, hotVent, VENT, LASER, laserHit, laserNear } from "./skyWarHazards";
import { drawHazards, LAVA_DPS, LASER_DPS } from "./skyWarHazardArt";
import { loadSprites, spritesReady } from "./skyWarSprites";
import PixelSprite from "./PixelSprite";
import ItemIcon from "./ItemIcon";
import MatchStats, { WinPips, RestartWipe } from "./MatchStats";
import MatchMvp, { QuestGain } from "./MatchMvp";
import { TrophyIcon, PilotIcon, YouIcon, BitIcon } from "./SkyWarArt";
import { DEFAULT_CFG, normCfg, resetCfg, ammoCap, loadSavedCfg, saveCfgLocal, saveShipLocal } from "./skyWarConfig";
import SkyWarSettings from "./SkyWarSettings";
import PlanePicker from "./PlanePicker";
import { voteRematch, notAgreed, backToLobby, serverNow, COUNTDOWN_MS } from "./skyWarService";
import { newTut, stepTut, tutTargets, tutSpot, tutMissileFrom, TARGET_HP } from "./skyWarTutorial.js";
import TutorialCard from "./tutorial/TutorialCard";
import { sfx, warmShots } from "./skyWarSound";
import { playMusic, tuneMusic } from "./skyWarMusic";
import SoundSliders from "./SoundSliders";
import Modal from "./hub/Modal";
import { Backdrop } from "./hub/Stage";
import { ControlsHelp } from "./room/ControlsHelp";
import { RANK_NAME } from "./skyWarRank";

const NO_AVATAR = "/none.png"; // ảnh mặc định của web (AuthContext) → thay bằng đầu phi công
const SEND_HZ = 20;
const RESPAWN_MS = 1500;
const TARGET_RESPAWN_MS = 2500;
const TYPING = new Set(["text", "number", "search"]); // đang gõ chữ/số thì WASD là gõ, không phải bay
/** mới: cửa sổ không đúng 16:9 thì hai dải thừa cạnh khung trận hiện nền bản đồ phóng to, mờ và tối đi
    (chép một lần mỗi bản đồ, không tốn gì mỗi khung) thay cho dải màu trơn */
function MapBackdrop({ mapId }) {
  // ref dạng hàm: lớp nền (portal) có sau một nhịp render, canvas gắn vào lúc nào thì vẽ lúc đó
  const paint = useCallback(c => {
    if (!c) return;
    const src = mapLayer(getMap(mapId)).canvas;
    c.width = src.width;
    c.height = src.height;
    c.getContext("2d").drawImage(src, 0, 0);
  }, [mapId]);
  return <Backdrop><canvas key={mapId} ref={paint} className="sw-backdrop" aria-hidden="true" /></Backdrop>;
}

/** Khoá chuột vào canvas nếu đang bật. Trình duyệt từ chối (chưa có cú bấm nào) thì thôi, màn hình sẽ nhắc bấm. */
function grabMouse(canvas, lock, clicked = false) {
  if (!canLock || !lock.on || (lock.freed && !clicked) || document.pointerLockElement === canvas) return;
  try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* không hỗ trợ */ }
}
// phòng tập: phím 4–9 và 0 thả vật phẩm (1–3 là biểu cảm)
const DROP_DIGITS = "4567890";
const ITEM_NAMES = { ammo: "Băng đạn", heal: "Hồi máu", rapid: "Bắn nhanh", triple: "Đạn chùm", shield: "Khiên", missile: "Tên lửa", stealth: "Tàng hình" };
const DROP_KEYS = Object.fromEntries(Object.keys(ITEM_NAMES).map((type, i) => [`Digit${DROP_DIGITS[i]}`, type]));
const GAME_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyE"]);
const STEALTH_BACK = 0.15; // s — hiện lại
const HIT_MARK_S = 0.15;  // tâm ngắm chớp chừng này khi bắn trúng
const LOW_HP = 0.25;     // dưới chừng này thì viền màn hình đỏ lên
const LOCK_KEY = "skywar_mouselock";
const canLock = typeof Element !== "undefined" && !!Element.prototype.requestPointerLock;
const stepFade = (p, st, dt) => { p.fade = st ? Math.max(0, (p.fade ?? 1) - dt / STEALTH_FADE) : Math.min(1, (p.fade ?? 1) + dt / STEALTH_BACK); };
const vanished = p => !!p.st && (p.fade ?? 1) <= 0;
const mmss = ms => { const n = Math.ceil(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function freshMe(role, sky, players, alive, baseCfg) {
  const s = spawnOf(sky, role);
  const ship = shipIn(sky, players, role);
  const cfg = planeCfg(baseCfg, ship, players?.[role]?.gear); // kiểu máy bay + cấp máy bay + trợ thủ
  return {
    ship, missileUntil: 0, stealthUntil: 0, fade: 1,
    x: s.x, y: s.y, vx: 0, vy: 0, a: s.a, hp: cfg.hp, alive, cd: 0, flash: 0, ammo: cfg.ammoStart,
    lastBump: 0, rapidUntil: 0, tripleUntil: 0, shieldUntil: 0, shieldHp: 0, shieldEnd: 0, zoneTick: 0,
  };
}

/** Phòng tập và ải viễn chinh chạy offline → dùng giờ máy; online dùng giờ server để các máy khớp nhau */
const clockOf = offline => (offline ? Date.now : serverNow);

/** Ải viễn chinh: như phòng tập nhưng bản đồ, chỉ số theo ải; chỉ một mạng */
function expeditionSky(n) {
  return { ...practiceSky(1, expeditionCfg(n), null), map: stageOf(n).map, free: false, exped: n, spots: expSpots(n, ["player1"]) }; // xuất phát giữa màn
}

/** Bài học bay: bản đồ dễ, luật mặc định, không có đồ ngẫu nhiên */
const tutorialSky = () => ({ ...practiceSky(1, normCfg({ ...DEFAULT_CFG, map: "hills" }), null), noItems: true });

function practiceSky(round, cfg, prevMap) {
  return {
    round, cfg, map: resolveMap(cfg.map, prevMap), phase: "fight", startAt: Date.now() + (round === 1 ? 3000 : 1000), // đổi: vào tập đếm 3, 2, 1; hồi sinh 1 giây
    seed: Math.floor(Math.random() * 1e9), // mỗi lần vào đồ rơi khác nhau
    alive: { player1: true }, spawns: randomSpawns(["player1"]), wins: {}, free: true, // free: bo chỉ chạy khi bấm "Thử bo"
  };
}

/**
 * Màn chơi. `practice` = phòng tập offline: không qua máy chủ, có mục tiêu bay để bắn,
 * chết thì tự hồi sinh, có thể bật đạn vô hạn.
 * `expedition` = { stage, onResult } ải viễn chinh offline: quái bay vào theo đợt và bắn lại, một mạng.
 *   onResult({ won, ms, kills }) gọi một lần khi thắng (hạ hết đợt cuối) hoặc thua (bị hạ).
 */
/** Thưởng trận ghép tự do (máy chủ cộng, gửi về trong sky.pvp) */
/** Kết quả rank cuối trận: điểm cộng/trừ, bậc mới, tỉ lệ chính xác trận này */
function RankResult({ r, mode }) {
  return (
    <div className="sw-exgot sw-pvpgot sw-rankgot" role="status">
      {!r ? <span>Đang tính điểm rank…</span> : (
        <>
          <em>Rank {RANK_NAME[mode]}</em>
          <b className={`sw-num ${r.delta >= 0 ? "up" : "down"}`}>{r.delta >= 0 ? "+" : ""}{r.delta} điểm</b>
          <span><span className="sw-num">{r.rt}</span> · {r.tier}</span>
          <span>Chính xác <span className="sw-num">{r.acc}%</span></span>
        </>
      )}
    </div>
  );
}

function PvpReward({ r }) {
  return (
    <div className="sw-exgot sw-pvpgot" role="status">
      {!r ? <span>Đang cộng thưởng…</span>
        : r.error ? <span className="sw-load-err">{r.error}</span>
        : r.capped ? <span>Hết lượt trận có thưởng hôm nay.</span> : (
          <>
            <em>Thưởng trận ghép</em>
            <b className="sw-num">+{r.gold} vàng</b>
            <b className="sw-exreward-exp sw-num">+{r.exp} EXP</b>
            {r.up > 0 && <strong>Lên cấp {r.level}!</strong>}
          </>
        )}
      <QuestGain q={r?.q} />
    </div>
  );
}

/** Một ô hiệu ứng: biểu tượng, tên, giây còn lại, thanh màu tụt dần; 2 giây cuối nền chớp đỏ */
function Effect({ type, name, note, eff }) {
  const it = ITEM_TYPES[type];
  return (
    <span className={`sw-eff${eff[type] <= 2 ? " end" : ""}`} data-hud="" style={{ "--ic": it.color }}>
      {it.tile == null ? <ItemIcon type={type} /> : <PixelSprite i={it.tile} scale={1.5} />}
      {name}<span className="sw-eff-n">{note && <small>{note}</small>}{eff[type]}s</span>
      <i className="sw-eff-bar" aria-hidden="true"><i style={{ transform: `scaleX(${eff[`${type}Pct`]})` }} /></i>
    </span>
  );
}

export default function SkyWarGame({ roomId, myRole, meta: onlineMeta, onLeave, practice = false, expedition = null, tutorial = null, onTutorial = null }) {
  const exped = expedition?.stage ?? 0;
  const offline = practice || !!exped;
  // bài học bay: phòng tập có thầy. tutorial = { onDone(): xong cả bài, end: bảng kết thúc }
  const lesson = practice && !!tutorial;
  const tutRef = useRef(tutorial);
  useEffect(() => { tutRef.current = tutorial; });
  const [localMeta, setLocalMeta] = useState(() => (offline
    ? { players: onlineMeta.players, sky: exped ? expeditionSky(exped) : tutorial ? tutorialSky() : practiceSky(1, loadSavedCfg(), null) } : null));
  const meta = offline ? localMeta : onlineMeta;
  const resultRef = useRef(expedition?.onResult);
  const lootRef = useRef(expedition?.loot ?? []); // bảng rơi máy chủ gieo sẵn: mỗi quái một ô
  useEffect(() => { resultRef.current = expedition?.onResult; lootRef.current = expedition?.loot ?? []; });
  const { players, sky } = meta;
  // ải viễn chinh đánh cùng nhau: trận online, quái do máy chủ chạy (sky.exp)
  const coopN = !offline ? (sky?.exp?.stage ?? 0) : 0;
  const expN = exped || coopN;

  const canvasRef = useRef(null);
  const metaRef = useRef(meta);
  const localRef = useRef(localMeta);
  const setLocalRef = useRef(null);
  const dropRef = useRef(null); // phòng tập: thả một vật phẩm trước mũi máy bay
  const emoteRef = useRef(null); // hiện biểu cảm số k
  const skipRef = useRef(null);  // bỏ qua đoạn phát lại
  const keysRef = useRef({});
  const mouseRef = useRef({ x: 0, y: 0, has: false, down: false, fire2: false });
  const liveRef = useRef({});
  const trackRef = useRef({}); // đệm vị trí người khác theo mốc máy chủ (skyWarInterp.js)
  const shotQueueRef = useRef([]);
  const crashQueueRef = useRef([]);
  const hitQueueRef = useRef([]);   // máy chủ báo đạn trúng
  const pickQueueRef = useRef([]);  // máy chủ báo ai nhặt vật phẩm
  const mineRef = useRef(null);     // phần riêng của mình trong gói vị trí: đạn, máu, thời gian hiệu ứng
  const fixRef = useRef(null);      // máy chủ kéo máy bay của mình về chỗ hợp lệ
  const foeNetRef = useRef(null);   // ải đánh cùng nhau: quái trong gói vị trí { f, x }
  const fkillQueueRef = useRef([]); // ải đánh cùng nhau: máy chủ báo quái bị hạ (kèm mảnh rơi)
  const [infAmmo, setInfAmmo] = useState(true);
  // phòng tập: thử trợ thủ (không lưu vào tài khoản)
  const [baseGear] = useState(() => onlineMeta?.players?.[myRole]?.gear ?? null);
  const [dronePicks, setDronePicks] = useState(() => [0, 1].map(i => baseGear?.h?.[i] ?? null));
  const infAmmoRef = useRef(infAmmo);
  const [hud, setHud] = useState({ hp: {}, alive: {}, eff: {}, ammo: 0, kills: 0, now: 0 });
  const [feed, setFeed] = useState([]);
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lockOn, setLockOn] = useState(() => { try { return localStorage.getItem(LOCK_KEY) === "1"; } catch { return false; } });
  const [locked, setLocked] = useState(false);
  const lockRef = useRef({ on: lockOn, freed: false }); // freed: người chơi tự bấm Esc → đừng tự khoá lại, chờ họ bấm vào màn hình
  // mới: menu trong trận (Esc). Đang mở thì phím/chuột không điều khiển máy bay
  const [menu, setMenu] = useState(null); // null | "main" | "help" | "plane" | "cfg"
  const menuRef = useRef(false);
  const [leaveAsk, setLeaveAsk] = useState(false);

  useEffect(() => { metaRef.current = meta; }, [meta]);
  useEffect(() => { infAmmoRef.current = infAmmo; }, [infAmmo]);
  useEffect(() => {
    menuRef.current = !!menu;
    if (menu) { keysRef.current = {}; mouseRef.current.down = mouseRef.current.fire2 = false; }
  }, [menu]);

  /* ── Tin từ máy chủ trong trận (chỉ khi chơi online) ── */
  useEffect(() => {
    if (offline) return;
    const offs = [
      onNet("snap", m => {
        noteSnap(m.now);
        const t = performance.now();
        const val = m.p || {};
        for (const role of Object.keys(val)) {
          const L = val[role];
          L.recv = t;
          let tr = trackRef.current[role];
          if (!tr || tr.rd !== L.rd) tr = trackRef.current[role] = Object.assign([], { rd: L.rd }); // ván mới: đệm mới
          pushSample(tr, { ts: L.ts ?? L.t, x: L.x, y: L.y, a: L.a, vx: L.vx, vy: L.vy });
        }
        liveRef.current = val;
        mineRef.current = m.me;
        if (m.f) foeNetRef.current = { f: m.f, x: m.x, recv: t };
      }),
      onNet("fkill", m => fkillQueueRef.current.push(m)),
      onNet("shot", m => shotQueueRef.current.push({ ...m, t: m.at })),
      onNet("crash", m => crashQueueRef.current.push(m)),
      onNet("hit", m => hitQueueRef.current.push(m)),
      onNet("pick", m => pickQueueRef.current.push(m)),
      onNet("fuse", m => pickQueueRef.current.push(m)), // quái (đánh ải cùng nhau) dùng đồ trong túi: toé màu như lúc nhặt
      onNet("fix", m => { fixRef.current = m; }),
      onNet("feed", m => setFeed(f => [...f.slice(-4), { id: m.id, text: m.text, rd: m.rd, t: m.at }])),
      onNet("stats", m => { if (m.room === roomId) setStats(m.stats); }),
    ];
    return () => offs.forEach(f => f());
  }, [roomId, offline]);

  /* ── Khoá chuột trong khung game (Pointer Lock): chuột không vẩy ra ngoài được ── */
  useEffect(() => { lockRef.current.on = lockOn; }, [lockOn]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const lock = lockRef.current;
    const change = () => {
      const on = document.pointerLockElement === canvas;
      setLocked(on);
      if (on) lock.freed = false;
      else { lock.freed = !lock.byCode; mouseRef.current.down = false; mouseRef.current.fire2 = false; }
      lock.byCode = false;
    };
    document.addEventListener("pointerlockchange", change);
    return () => {
      document.removeEventListener("pointerlockchange", change);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, []);
  const freeMouse = () => {
    if (!document.pointerLockElement) return;
    lockRef.current.byCode = true;
    document.exitPointerLock();
  };

  /* ── Bàn phím (di chuyển) + chuột (ngắm, bắn) ── */
  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const canvas = canvasRef.current;
    const down = e => {
      const el = e.target;
      if (e.key === "Escape") { if (!menuRef.current && !e.repeat) {
        if (document.pointerLockElement) { lockRef.current.byCode = true; document.exitPointerLock(); }
        setLeaveAsk(false); setMenu("main");
      } return; } // mới
      if (menuRef.current) return; // mới: đang mở menu
      const drop = practice && !lesson && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && DROP_KEYS[e.code];
      if (drop && !(el?.tagName === "INPUT" && TYPING.has(el.type))) { dropRef.current?.(drop); return; }
      const typing = el?.tagName === "TEXTAREA" || (el?.tagName === "INPUT" && TYPING.has(el.type));
      if (EMOTE_KEYS[e.code] && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !typing) { emoteRef.current?.(EMOTE_KEYS[e.code]); return; }
      if (!GAME_KEYS.has(e.code)) return;
      if (el?.tagName === "TEXTAREA" || (el?.tagName === "INPUT" && (TYPING.has(el.type) || e.code.startsWith("Arrow")))) return;
      e.preventDefault();
      keysRef.current[e.code] = true;
    };
    const up = e => { if (GAME_KEYS.has(e.code)) keysRef.current[e.code] = false; };
    const toWorld = e => {
      const r = canvas.getBoundingClientRect();
      const m = mouseRef.current;
      if (document.pointerLockElement === canvas) { // chuột đã khoá: chỉ có độ dịch, tự cộng dồn và chặn ở mép
        if (e.type !== "pointermove") return;
        // chặn trong phần khung còn thấy được (màn trận lấp kín cửa sổ thì mép khung có thể bị cắt)
        const x0 = Math.max(0, (-r.left / r.width) * W), x1 = Math.min(W, ((innerWidth - r.left) / r.width) * W);
        const y0 = Math.max(0, (-r.top / r.height) * H), y1 = Math.min(H, ((innerHeight - r.top) / r.height) * H);
        m.x = Math.max(x0, Math.min(x1, m.x + (e.movementX / r.width) * W));
        m.y = Math.max(y0, Math.min(y1, m.y + (e.movementY / r.height) * H));
        m.has = true;
        return;
      }
      m.x = ((e.clientX - r.left) / r.width) * W;
      m.y = ((e.clientY - r.top) / r.height) * H;
      m.has = true;
    };
    const pDown = e => {
      if (e.button !== 0 && e.button !== 2) return;
      if (menuRef.current) return;
      e.preventDefault();
      toWorld(e);
      mouseRef.current[e.button ? "fire2" : "down"] = true;
      grabMouse(canvas, lockRef.current, true);
      canvas.focus({ preventScroll: true });
    };
    // dùng sự kiện mouse, không dùng pointer: đang giữ chuột trái mà bấm chuột phải thì pointerdown/up không bắn ra
    const pUp = e => { if (e.button === 0) mouseRef.current.down = false; };
    const clear = () => { keysRef.current = {}; mouseRef.current.down = false; mouseRef.current.fire2 = false; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("pointermove", toWorld);
    window.addEventListener("mouseup", pUp);
    canvas.addEventListener("mousedown", pDown);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("pointermove", toWorld);
      window.removeEventListener("mouseup", pUp);
      canvas.removeEventListener("mousedown", pDown);
    };
  }, [practice, lesson]);

  /* ── Âm báo kết thúc ván ── */
  const phase = sky?.phase;
  const roundWinner = sky?.roundWinner;
  const mySide = sideOf(sky, myRole);
  useEffect(() => {
    if ((phase === "roundEnd" || phase === "matchEnd") && roundWinner === mySide) sfx.win();
  }, [phase, roundWinner, mySide]);
  /* ── Nhạc nền theo bản đồ, nhỏ lại khi hết ván ── */
  const mapId = sky?.map;
  const fightOn = phase === "fight";
  useEffect(() => { if (mapId) playMusic(getMap(mapId).theme.music); }, [mapId]);
  useEffect(() => { tuneMusic({ quiet: !fightOn }); }, [mapId, fightOn]);
  // hết trận: đủ người xác nhận thì máy chủ tự vào trận mới
  const isRematch = fightOn && !!sky?.was;
  const mySkin = lookWear(sky, players, myRole).skin;
  useEffect(() => { if (fightOn) warmShots(mySkin); }, [mySkin, fightOn]); // dựng sẵn tiếng bắn lúc đếm ngược
  useEffect(() => { if (isRematch) sfx.restart(); }, [isRematch]);
  useEffect(() => { if (phase === "matchEnd") freeMouse(); }, [phase]); // trả chuột để bấm nút

  /* ── Vòng lặp game ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas.getContext("2d");
    // đổi (hiệu năng): vẽ cố định 1280×720 = 2 lần lưới pixel art gốc 640×360, trình duyệt phóng lên (pixelated).
    // Trước nhân theo devicePixelRatio → màn dpr 2 phải tô 2560×1440 mỗi khung, máy yếu/không GPU tụt khung.
    const dpr = 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    g.imageSmoothingEnabled = false; // giữ điểm ảnh sắc nét khi phóng to
    loadSprites().catch(() => {});
    document.fonts?.load("19px 'Pixelify Sans VN'").catch(() => {});
    const calm = prefersReducedMotion();
    // ải viễn chinh tạm dừng khi mở menu Esc: đồng hồ đứng yên, khung hình không chạy
    const pause = { ms: 0, at: 0 };
    const canPause = !!exped || lesson; // bài học cũng dừng khi mở menu
    const clock = canPause ? () => (pause.at || Date.now()) - pause.ms : clockOf(offline);
    const timers = [];

    /* Phòng tập chạy cục bộ. Online thì máy chủ quyết định chết, vật phẩm, thông báo → các hàm này không làm gì */
    const setLocal = fn => {
      const n = fn(localRef.current);
      localRef.current = n;
      metaRef.current = n;
      setLocalMeta(n);
    };
    setLocalRef.current = setLocal;
    let feedId = 0;
    const net = offline ? {
      markDead: (role, round) => {
        // ải viễn chinh: một mạng, bị hạ là thua
        if (exped) { s.exp.done = true; s.exp.stopAt = clock(); timers.push(setTimeout(() => resultRef.current?.({ won: false, ms: clock() - s.exp.from, kills: s.exp.kills }), RESPAWN_MS)); return; }
        timers.push(setTimeout(() => setLocal(m => (m.sky.round === round ? { ...m, sky: practiceSky(round + 1, m.sky.cfg, m.sky.map) } : m)), RESPAWN_MS));
      },
      claimItem: (key, role) => {
        setLocal(m => ({ ...m, sky: { ...m.sky, taken: { ...(m.sky.taken || {}), [key]: role } } }));
        return Promise.resolve(true);
      },
      sendFeed: (text, rd) => setFeed(f => [...f.slice(-4), { id: `p${feedId++}`, text, rd, t: Date.now() }]),
    } : { markDead() {}, claimItem: () => Promise.resolve(false), sendFeed() {} };
    const LIVE = { live: true }; // tin trong trận: mất kết nối thì bỏ, không xếp hàng

    const s = {
      round: null, me: freshMe(myRole, null, null, false, DEFAULT_CFG), bullets: [], parts: [], disp: {},
      claimed: new Set(), deadSent: new Set(), lastBeep: null, emptyAt: 0, kills: 0,
      targets: [], mapId: null, shake: 0, shaking: false, crashes: makeCrashBook(), replay: makeReplay(), ended: false, replayShown: null, tally: newTally(null), hurtBy: new Set(), hitAt: -1,
      fireSeq: 0, missileAt: 0, // số lần bóp cò đã gửi (máy chủ trả lại số đã xử lý để tính đạn còn lại); lúc vừa phóng tên lửa
      lastHit: {}, killN: 0, killT: -9, // mới: lần cuối mình bắn trúng từng người → báo "HẠ GỤC!" khi họ rơi ngay sau đó
      // ải viễn chinh: đợt hiện tại (−1 = chưa vào), lúc đợt trước bị quét sạch, số quái đã hạ, mã quái kế tiếp
      // lootIdx: ô kế tiếp trong bảng rơi; scrap/shards: mảnh nhặt được (chỉ cộng khi qua ải); pops: chữ "+N" đang bay
      exp: { wave: -1, clearAt: null, kills: 0, foeId: 0, done: false, from: 0, lootIdx: 0, scrap: 0, shards: 0, pops: [] },
      tut: lesson ? newTut() : null, tutHits: 0, // bài học bay: bước đang học, số lần trúng tên lửa
      drones: {}, // trợ thủ bay kèm từng máy bay: { role: [{ h, x, y, a }] }
    };
    const killFx = () => { s.killN += 1; s.killT = performance.now() / 1000; sfx.star(); };
    // rung màn hình khi có vụ nổ — càng gần máy bay của mình càng rung mạnh
    const shakeAt = (x, y, amt) => {
      if (calm) return;
      const d = Math.hypot(x - s.me.x, y - s.me.y);
      s.shake = Math.min(14, s.shake + amt * Math.max(0.25, 1 - d / 800));
    };
    emoteRef.current = k => {
      const me = s.me, now = clock();
      // đang tàng hình mà hiện mặt lên thì lộ chỗ
      if (!me.alive || now < me.stealthUntil || now - (me.em?.t ?? 0) < EMOTE_GAP_MS) return;
      me.em = { k, t: now };
      if (!offline) sendNet("e", { k }, LIVE);
      sfx.emote(k);
    };
    skipRef.current = () => { s.replay.clip = null; };
    const markHit = () => { s.hitAt = performance.now() / 1000; sfx.hit(); };
    let dropId = 0;
    dropRef.current = type => {
      if (!practice) return;
      const now = clock();
      const { x, y } = dropSpot(getMap(localRef.current.sky.map), s.me);
      const it = { key: `drop${dropId++}`, x, y, type, spawnAt: now, despawnAt: now + 12000 };
      setLocal(m => ({ ...m, sky: { ...m.sky, drops: [...(m.sky.drops ?? []).filter(d => d.despawnAt > now), it] } }));
    };
    let raf = 0;
    let last = performance.now();
    let sendAcc = 0, hudAcc = 0, smokeAcc = 0;
    const nameOf = role => metaRef.current.players?.[role]?.name ?? s.targets.find(d => d.key === role)?.f?.name ?? role;

    const resetRound = (sky, players) => {
      s.round = sky.round;
      if (s.tally.mid !== (sky.mid ?? null)) s.tally = newTally(sky.mid ?? null); // trận mới
      s.hurtBy = new Set();
      s.lastHit = {};
      mouseRef.current.fire2 = keysRef.current.KeyE = false;
      // ván mới: lấy lại bàn phím và chuột, trừ khi đang gõ vào ô nhập
      const el = document.activeElement;
      if (!(el?.tagName === "INPUT" && TYPING.has(el.type))) canvas.focus({ preventScroll: true });
      if (document.hasFocus()) grabMouse(canvas, lockRef.current);
      s.me = freshMe(myRole, sky, players, !!sky.alive?.[myRole], normCfg(sky.cfg));
      s.bullets = [];
      s.disp = {};
      s.claimed = new Set();
      s.crashes = makeCrashBook();
      s.zonePhase = null;
      s.replay = makeReplay();
      s.ended = false;
      s.deadSent = new Set();
      s.lastBeep = null;
      if (!offline) s.parts = [];
      s.missileAt = 0;
      shotQueueRef.current = [];
      hitQueueRef.current = [];
      pickQueueRef.current = [];
      fixRef.current = null;
    };

    const frame = tnow => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((tnow - last) / 1000, 0.05);
      last = tnow;
      if (canPause) {
        if (menuRef.current && !s.exp.done) { pause.at ||= Date.now(); return; } // giữ nguyên khung cuối
        if (pause.at) { pause.ms += Date.now() - pause.at; pause.at = 0; }
      }
      const { sky, players } = metaRef.current;
      const now = clock();
      const t = tnow / 1000;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const map = getMap(sky?.map);
      if (s.mapId !== map.id) {
        s.mapId = map.id;
        if (practice) s.targets = lesson ? [] : makeTargets(map);
        if (exped || sky?.exp) s.targets = [];
      }
      const th = map.theme;
      if (!spritesReady()) return; // sprite nhúng sẵn trong bundle, chỉ chờ giải mã vài khung đầu
      if (sky && s.round !== sky.round) resetRound(sky, players);
      // hết ván: chiếu lại pha hạ, xong thì hiện bảng điểm
      const replay = replayState(s.replay, t);
      if (replay !== "play") { drawMap(g, map, t, calm); drawClouds(g, map, t); }
      if (!sky) return;
      const zone = zoneAt(sky, sky.phase === "fight" ? now : sky.endAt ?? now); // hết ván thì bo đứng yên
      if (replay !== "play") drawZone(g, zone, t, calm);
      const hazT = sky.phase === "fight" ? now - sky.startAt : -1; // ms tính từ đầu ván, cho miệng núi lửa
      const rules = stageOf(exped || sky.exp?.stage); // ải: số tháp pháo, số máy laser theo ải
      const lasers = rules ? rules.lasers ?? 0 : undefined;
      if (replay !== "play") { drawMounts(g, map, rules?.turrets ?? 0); drawHazards(g, map, hazT, t, calm, lasers); }

      const me = s.me;
      me.ship = shipIn(sky, players, myRole); // phòng tập đổi máy bay được ngay khi đang bay
      const round = s.round;
      const fighting = sky.phase === "fight" && now >= sky.startAt;
      const coop = !offline && !!sky.exp; // ải đánh cùng nhau: quái lấy từ máy chủ
      const baseCfg = sky.cfg ?? DEFAULT_CFG; // đã chuẩn hoá khi tạo ván
      const cfgOf = role => planeCfg(baseCfg, shipIn(sky, players, role), players?.[role]?.gear); // kiểu máy bay + cấp máy bay + trợ thủ
      const cfg = cfgOf(myRole); // chỉ số của máy bay mình
      const missileLife = baseCfg.missileLife ?? DEFAULT_CFG.missileLife;
      if (practice && me.hpMax !== cfg.hp) { // phòng tập đổi kiểu máy bay hoặc chỉnh máu → đầy máu và đạn theo chỉ số mới
        if (me.hpMax) { me.hp = cfg.hp; me.ammo = cfg.ammoStart; }
        me.hpMax = cfg.hp;
      }
      const unlimited = cfg.ammoStart === 0 || (practice && infAmmoRef.current);
      const maxSpeed = cfg.speed, accel = ACCEL * (cfg.speed / MAX_SPEED);
      const fireCd = 1 / cfg.fireRate;
      if (offline && me.alive && sky.alive?.[myRole] === false) me.alive = false;

      /* Đếm ngược */
      if (sky.phase === "fight" && now < sky.startAt) {
        const sec = Math.ceil((sky.startAt - now) / 1000);
        if (sec !== s.lastBeep && now >= sky.startAt - COUNTDOWN_MS) { s.lastBeep = sec; sfx.beep(false); }
      } else if (sky.phase === "fight" && s.lastBeep !== 0 && s.lastBeep !== null) {
        s.lastBeep = 0; sfx.beep(true);
      }

      // bo bắt đầu thu thì nhạc dồn dập lên cho tới hết ván
      const tense = sky.phase === "fight" && !!zone && zone.phase !== "wait" && zone.phase !== "warn";
      if (tense !== s.tense) { s.tense = tense; tuneMusic({ tense }); }

      // còi báo khi bo sắp thu và khi bắt đầu thu
      if (zone && sky.phase === "fight" && s.zonePhase !== zone.phase) {
        if (s.zonePhase && (zone.phase === "warn" || zone.phase === "shrink")) sfx.zone();
        s.zonePhase = zone.phase;
      }

      const hasShield = () => now < me.shieldUntil && me.shieldHp > 0;
      // hitbox của mình: có khiên thì tính theo bong bóng khiên
      const myHull = () => ({ x: me.x, y: me.y, a: me.a, ship: me.ship, sh: hasShield() ? 1 : 0 });
      if (me.shieldUntil && now >= me.shieldUntil) { me.shieldEnd = me.shieldUntil; me.shieldUntil = 0; me.shieldHp = 0; }
      const shieldFx = () => {
        s.parts.push({ k: "ring", x: me.x, y: me.y, vx: 0, vy: 0, life: 1, fade: 2.2, s: PLANE_R + 8, grow: 36, c: "#b5ebff" });
        burst(s.parts, me.x, me.y, 18, ["#2cc5f6", "#b5ebff", "#ffffff"], 230, 2.4);
        sfx.shieldBreak();
      };
      const breakShield = () => {
        me.shieldEnd = now;
        me.shieldUntil = 0;
        me.shieldHp = 0;
        shieldFx();
      };
      const fallFx = () => { // máy bay của mình bị hạ
        me.alive = false;
        markDeath(s.replay, t, me.x, me.y);
        clearTrail(me);
        explode(s.parts, me.x, me.y, 1.3);
        shakeAt(me.x, me.y, 12);
        sfx.explode();
      };

      /* ── Online: máu, đạn, hiệu ứng của mình lấy từ máy chủ ── */
      const mine = !offline && mineRef.current?.rd === round ? mineRef.current : null;
      if (mine) {
        if (mine.hp < me.hp) me.flash = 1;
        me.hp = mine.hp;
        me.ammo = Math.max(0, mine.ammo - Math.max(0, s.fireSeq - mine.fs)); // trừ cả những phát máy chủ chưa nhận
        me.rapidUntil = mine.ru;
        me.tripleUntil = mine.tu;
        if (me.shieldHp > 0 && mine.shp <= 0 && now < me.shieldUntil - 100) shieldFx(); // khiên vỡ trước khi hết giờ
        me.shieldUntil = mine.su;
        me.shieldHp = mine.shp;
        if (now - s.missileAt > 1000) me.missileUntil = mine.mu; // vừa phóng: chờ máy chủ xác nhận, đừng hiện lại
        me.stealthUntil = mine.stu;
      }
      if (!offline && me.alive && (sky.alive?.[myRole] === false || mine?.al === 0)) fallFx();
      // ải đánh cùng nhau: máy chủ hồi sinh mình (nửa máu) ở đầu đợt mới
      if (coop && !me.alive && mine?.al === 1 && sky.alive?.[myRole] && sky.phase === "fight") {
        const sp = spawnOf(sky, myRole);
        Object.assign(me, { alive: true, hp: mine.hp, x: sp.x, y: sp.y, a: sp.a, vx: 0, vy: 0, trail: [], flash: 1 });
        burst(s.parts, me.x, me.y, 18, ["#7dff9a", "#ffffff"], 160, 2.6);
        sfx.pickup();
      }
      const fix = fixRef.current;
      if (fix) {
        fixRef.current = null;
        if (fix.rd === round && me.alive) Object.assign(me, { x: fix.x, y: fix.y, vx: fix.vx, vy: fix.vy });
      }
      const stealthed = () => now < me.stealthUntil;
      me.st = me.alive && stealthed();
      stepFade(me, me.st, dt);
      const damage = (amt, by, weapon) => {
        if (!me.alive) return;
        s.tally.taken += Math.min(amt, me.hp + (hasShield() ? me.shieldHp : 0));
        // Khiên chỉ hút sát thương ĐẠN (va chạm xử lý riêng): hết độ bền thì vỡ, phần dư trừ vào máu
        const isCrash = by.startsWith("crash:");
        const env = by === "zone" || by === "lava" || by === "laser"; // bo, dung nham, laser của bản đồ: khiên không đỡ, không ai được tính hạ
        const isBullet = !isCrash && !env;
        if (isBullet && hasShield()) {
          const absorbed = Math.min(me.shieldHp, amt);
          me.shieldHp -= absorbed;
          amt -= absorbed;
          burst(s.parts, me.x, me.y, 6, ["#2cc5f6", "#b5ebff"], 120, 2);
          if (me.shieldHp <= 0) breakShield();
          if (amt <= 0) return;
        }
        const foe = isCrash ? by.slice(6) : by;
        if (!env && !sameTeam(sky, myRole, foe)) s.hurtBy.add(foe);
        me.hp = Math.max(0, me.hp - amt);
        if (lesson && me.hp < cfg.hp * LOW_HP) me.hp = cfg.hp; // đang học thì không bị hạ: yếu máu là được bơm đầy lại
        me.flash = 1;
        if (!isCrash) sfx.hit();
        if (me.hp <= 0) {
          fallFx();
          net.markDead(myRole, round, isCrash);
          const other = isCrash ? by.slice(6) : null;
          if (by === "zone") s.tally.zone += 1;
          recordDeath(s.tally, round, !env && !sameTeam(sky, myRole, foe) ? foe : null, s.hurtBy);
          net.sendFeed(by === "zone" ? `${nameOf(myRole)} chết ngoài bo`
            : by === "lava" ? `${nameOf(myRole)} rơi vào dung nham`
            : by === "laser" ? `${nameOf(myRole)} bị tia laser cắt trúng`
            : other === "target" ? `${nameOf(myRole)} đâm vào ${exped || sky?.exp ? "máy bay địch" : "mục tiêu"}`
            : other ? `${nameOf(myRole)} đâm vào ${sameTeam(sky, myRole, other) ? "đồng đội " : ""}${nameOf(other)}`
            : `${nameOf(by)} ${sameTeam(sky, myRole, by) ? "bắn nhầm đồng đội" : weapon === "missile" ? "phóng tên lửa hạ" : "bắn hạ"} ${nameOf(myRole)}`, round);
        }
      };

      // mục tiêu tên lửa: kẻ địch còn sống và không tàng hình
      const lockable = () => [
        ...Object.entries(s.disp).filter(([role, d]) => d.alive && !vanished(d) && !sameTeam(sky, myRole, role)),
        ...s.targets.filter(d => d.alive && !d.hidOn && !d.f?.fixed).map(d => [`t${d.id}`, d]), // tên lửa không phí vào tháp pháo
      ];
      const avoid = (x, y) => missileAvoids(map, x, y);
      const targetPos = key => {
        if (key === myRole) return me.alive && !vanished(me) ? me : null;
        const d = s.disp[key] ?? s.targets.find(x => x.key === key || `t${x.id}` === key);
        return d?.alive && !vanished(d) ? d : null;
      };

      /* ── Máy bay của mình ── */
      const mouse = mouseRef.current;
      if (me.alive && fighting) {
        const k = keysRef.current;
        const ix = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
        const iy = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
        const len = Math.hypot(ix, iy) || 1;
        me.vx += (ix / len) * accel * dt;
        me.vy += (iy / len) * accel * dt;
        if (!ix) me.vx *= Math.max(0, 1 - DRAG * dt);
        if (!iy) me.vy *= Math.max(0, 1 - DRAG * dt);
        const sp = Math.hypot(me.vx, me.vy);
        if (sp > maxSpeed) { me.vx *= maxSpeed / sp; me.vy *= maxSpeed / sp; }
        me.x += me.vx * dt;
        me.y += me.vy * dt;
        const gust = windAt(map, now, me.x, me.y); // luồng gió đẩy thêm (máy chủ nới giới hạn tốc độ theo gió)
        me.x += gust.vx * dt;
        me.y += gust.vy * dt;

        // mũi máy bay quay về phía con trỏ (nhanh nhưng không giật)
        if (mouse.has && Math.hypot(mouse.x - me.x, mouse.y - me.y) > 6) {
          const d = angleDiff(me.a, Math.atan2(mouse.y - me.y, mouse.x - me.x));
          const step = AIM_SPEED * dt;
          me.a += Math.abs(d) <= step ? d : Math.sign(d) * step;
        }

        if (me.x < PLANE_R) { me.x = PLANE_R; me.vx = Math.abs(me.vx) * 0.3; }
        if (me.x > W - PLANE_R) { me.x = W - PLANE_R; me.vx = -Math.abs(me.vx) * 0.3; }
        if (me.y < PLANE_R) { me.y = PLANE_R; me.vy = Math.abs(me.vy) * 0.3; }
        if (me.y > H - PLANE_R) { me.y = H - PLANE_R; me.vy = -Math.abs(me.vy) * 0.3; }

        // núi: đẩy ra, nảy lại, không mất máu
        let n = planeTerrainHit(map, me);
        if (n) {
          for (let i = 0; i < 16 && n; i++) {
            me.x += n.nx * 2; me.y += n.ny * 2;
            const nn = planeTerrainHit(map, me);
            if (!nn) break;
            n = nn;
          }
          const vn = me.vx * n.nx + me.vy * n.ny;
          if (vn < 0) { me.vx -= 1.6 * vn * n.nx; me.vy -= 1.6 * vn * n.ny; }
          if (vn < -40 && now - me.lastBump > BUMP_COOLDOWN * 1000) {
            me.lastBump = now;
            sfx.bump();
            burst(s.parts, n.x, n.y, 10, th.debris, 150, 2.5);
            shakeAt(me.x, me.y, 3);
          }
        }

        // bắn: chuột trái (hoặc Space); mỗi lần bóp cò tốn 1 viên (đạn chùm vẫn 1 viên)
        me.cd -= dt;
        if (!(mouse.down || k.Space) || !me.alive) sfx.shotRelease();
        if ((mouse.down || k.Space) && me.cd <= 0 && me.alive) {
          if (me.ammo <= 0 && !unlimited) {
            if (now - s.emptyAt > 300) { s.emptyAt = now; sfx.empty(); }
          } else {
            const angles = now < me.tripleUntil ? [me.a - TRIPLE_SPREAD, me.a, me.a + TRIPLE_SPREAD] : [me.a];
            for (const ang of angles) {
              s.bullets.push({ px: me.x, py: me.y, x: me.x + Math.cos(ang) * MUZZLE, y: me.y + Math.sin(ang) * MUZZLE, a: ang, v: cfg.bulletSpeed, r: myRole, life: BULLET_LIFE, mine: true });
            }
            // máy chủ tự bắn chùm, tự trừ đạn; mình chỉ báo một lần bóp cò
            if (!offline) sendNet("f", { n: ++s.fireSeq, x: r1(me.x), y: r1(me.y), a: r3(me.a), rd: round }, LIVE);
            muzzleFlash(s.parts, me.x + Math.cos(me.a) * 28, me.y + Math.sin(me.a) * 28, me.a, lookIn(sky, players, myRole).light);
            s.tally.shots += angles.length;
            if (!unlimited) me.ammo -= 1;
            me.cd = now < me.rapidUntil ? fireCd * RAPID_MULT : fireCd;
            sfx.shoot(lookWear(sky, players, myRole).skin, { gap: me.cd, held: true });
          }
        }

        // tên lửa: nhặt được thì có cfg.missileTime giây để phóng bằng chuột phải hoặc E
        if (mouse.fire2 || k.KeyE) {
          if (now < me.missileUntil && !offline) { // máy chủ chọn mục tiêu và phóng, tên lửa về qua tin "shot"
            me.missileUntil = 0;
            s.missileAt = now;
            sendNet("m", { rd: round }, LIVE);
          } else if (now < me.missileUntil) {
            me.missileUntil = 0;
            const tg = pickLock(me, lockable());
            const b = { px: me.x, py: me.y, x: me.x + Math.cos(me.a) * MUZZLE, y: me.y + Math.sin(me.a) * MUZZLE, a: me.a, v: MISSILE_SPEED, r: myRole, life: missileLife, m: 1, tg, id: `${myRole}-${now}` };
            s.bullets.push(b);
            sfx.missile();
          }
          mouse.fire2 = k.KeyE = false;
        }

        // nhặt vật phẩm (online thì máy chủ xét)
        if (offline) for (const it of activeItems(sky, now)) {
          if (s.claimed.has(it.key)) continue;
          if (!planeTouches({ ...me, sh: 0 }, it.x, it.y, it.x, it.y, ITEM_TOUCH)) continue;
          s.claimed.add(it.key);
          net.claimItem(it.key, myRole).then(ok => {
            if (!ok || s.round !== round || !s.me.alive) return;
            const m = s.me;
            const until = clock();
            s.tally.items += 1;
            if (it.type === "heal") m.hp = Math.min(cfg.hp, m.hp + cfg.healAmt);
            if (it.type === "ammo") m.ammo = Math.min(ammoCap(cfg), m.ammo + cfg.ammoPick);
            if (it.type === "rapid") m.rapidUntil = until + ITEM_BOOST_MS;
            if (it.type === "triple") m.tripleUntil = until + ITEM_BOOST_MS;
            if (it.type === "shield") { m.shieldUntil = until + cfg.shieldTime * 1000; m.shieldHp = cfg.shieldHp; }
            if (it.type === "missile") m.missileUntil = until + cfg.missileTime * 1000;
            if (it.type === "stealth") { m.stealthUntil = until + (STEALTH_FADE + cfg.stealthTime) * 1000; clearTrail(m); m.em = null; sendAcc = 1; sfx.stealth(); }
            else if (it.type === "ammo") sfx.ammo(); else sfx.pickup();
            burst(s.parts, m.x, m.y, 14, [ITEM_TYPES[it.type].color, "#fff"], 140, 2.5);
            s.parts.push({ k: "ring", x: m.x, y: m.y, vx: 0, vy: 0, life: 1, fade: 2.5, s: 8, grow: 40, c: ITEM_TYPES[it.type].color });
          });
        }
      }
      me.flash = Math.max(0, me.flash - dt * 5);
      if (me.alive && !stealthed()) pushTrail(me, dt);

      /* ── Ngoài bo: mất máu mỗi giây, khiên không đỡ ── */
      const inStorm = me.alive && fighting && outsideZone(zone, me.x, me.y);
      if (!inStorm) me.zoneTick = now + 1000; // ra khỏi bo được 1 giây mới bắt đầu mất máu
      else while (offline && me.alive && now >= me.zoneTick) { // while: tab ẩn chạy thưa vẫn trừ đủ. Online: máy chủ trừ
        me.zoneTick += 1000;
        burst(s.parts, me.x, me.y, 8, ["#b06bff", "#e9c8ff"], 120, 2.4);
        damage(cfg.zoneDmg, "zone");
      }

      /* ── Miệng núi lửa đang phun: mất máu theo nhịp, khiên không đỡ ── */
      const inLava = me.alive && fighting && !!burningVent(map, hazT, me.x, me.y, 8);
      if (!inLava) me.lavaTick = now + 150; // vừa chạm thì gần như mất máu ngay
      else while (offline && me.alive && now >= (me.lavaTick ??= now + 150)) { // online: máy chủ trừ
        me.lavaTick += VENT.tick;
        burst(s.parts, me.x, me.y, 6, ["#ff7a3a", "#ffc85a"], 140, 2.4);
        damage(VENT.dmg, "lava");
      }
      /* ── Tia laser của bản đồ: chạm là mất máu, khiên không đỡ ── */
      const inLaser = me.alive && fighting && laserHit(map, lasers, hazT, me.x, me.y, 12);
      if (!inLaser) me.laserTick = Math.max(me.laserTick ?? 0, now);
      else while (offline && me.alive && now >= me.laserTick) { // online: máy chủ trừ
        me.laserTick += LASER.tick;
        burst(s.parts, me.x, me.y, 8, ["#ff2f4e", "#ffd0d8", "#ffffff"], 170, 2.4);
        damage(LASER.dmg, "laser");
      }
      const nearLaser = me.alive && fighting && !inLaser && !!laserNear(map, lasers, hazT, me.x, me.y, 16);
      const nearLava = me.alive && fighting && !inLava && !!hotVent(map, hazT, me.x, me.y, 6);

      /* ── Mục tiêu tập bắn / quái trong ải ── */
      const dropAt = (x, y, type) => {
        const it = { key: `fd${s.exp.foeId}-${now}`, x: Math.max(40, Math.min(W - 40, x)), y: Math.max(40, Math.min(H - 40, y)), type, spawnAt: now, despawnAt: now + DROP_MS };
        setLocal(m => ({ ...m, sky: { ...m.sky, drops: [...(m.sky.drops ?? []).filter(d => d.despawnAt > now), it] } }));
      };
      const hitTarget = (d, amt, crash = false) => {
        d.hp -= d.f ? foeAbsorb(d, amt, now, crash) : amt; // quái nhặt khiên: khiên đỡ trước (cú đâm: đỡ trọn)
        d.flash = 1;
        if (d.hp > 0) return;
        d.alive = false;
        d.respawnAt = now + TARGET_RESPAWN_MS;
        s.kills += 1;
        clearTrail(d);
        const big = d.f?.boss ? 2.6 : d.f?.elite ? 1.5 : 1.1;
        explode(s.parts, d.x, d.y, big);
        if (d.f?.boss) for (let i = 0; i < 6; i++) explode(s.parts, d.x + (Math.random() - 0.5) * 140, d.y + (Math.random() - 0.5) * 120, 1.2);
        shakeAt(d.x, d.y, d.f?.boss ? 14 : 6);
        sfx.explode();
        if (!d.f) return;
        s.exp.kills += 1;
        const L = d.li >= 0 ? lootRef.current[d.li] : null;
        if (L && (L.s || L.h)) {
          s.exp.scrap += L.s;
          s.exp.shards += L.h;
          if (L.s) s.exp.pops.push({ x: d.x, y: d.y, at: now, kind: "scrap", n: L.s });
          if (L.h) s.exp.pops.push({ x: d.x, y: d.y - 34, at: now, kind: "shard", n: L.h });
          if (L.h) sfx.star();
        }
        // tinh anh luôn rơi đồ, quái thường thỉnh thoảng
        if (dropsItem(d.f)) dropAt(d.x, d.y, DROP_TYPES[Math.floor(Math.random() * DROP_TYPES.length)]);
      };
      if (practice) for (const d of s.targets) {
        if (!d.alive && now >= d.respawnAt) { d.alive = true; d.hp = d.maxHp ?? MAX_HP; }
        stepTarget(d, t, dt);
        if (d.alive) pushTrail(d, dt);
      }
      /* ── Bài học bay: đưa chuyện vừa xảy ra cho skyWarTutorial.js, làm theo việc nó giao ── */
      if (lesson && fighting && me.alive) {
        const todo = stepTut(s.tut, {
          now, moved: Math.hypot(me.vx, me.vy) * dt, kills: s.killN, hits: s.tutHits, shield: hasShield(), held: now < me.missileUntil,
          foeMissile: s.bullets.some(b => b.m && b.foe), myMissile: s.bullets.some(b => b.m && b.r === myRole), item: activeItems(sky, now).length > 0, picks: s.tally.items,
        });
        if (todo.enter) {
          me.hp = cfg.hp;
          s.targets = tutTargets(s.tut.step) ? makeTargets(map).filter(d => d.cy > 200).map(d => ({ ...d, hp: TARGET_HP, maxHp: TARGET_HP })) : [];
        }
        if (todo.drop) {
          if (todo.drop === "heal") me.hp = Math.min(me.hp, Math.round(cfg.hp * 0.6)); // để thấy máu được hồi
          const at = tutSpot(me, W, H, (x, y) => missileAvoids(map, x, y));
          setLocal(m => ({ ...m, sky: { ...m.sky, drops: [{ key: `tut${now}`, ...at, type: todo.drop, spawnAt: now, despawnAt: now + 15000 }] } }));
        }
        if (todo.fire) {
          const from = tutMissileFrom(me, W);
          me.shieldUntil = 0; me.shieldHp = 0; me.stealthUntil = 0; // khiên của bước trước không đỡ hộ bước này
          s.bullets.push({ ...from, a: from.x < me.x ? 0 : Math.PI, v: MISSILE_SPEED * 0.9, r: "coach", life: FOE_MISSILE_LIFE, m: 1, tg: myRole, foe: true, dmg: 8, id: `coach-${now}` });
          sfx.missile(); sfx.locked();
        }
        if (todo.finish) { sfx.win(); freeMouse(); tutRef.current?.onDone?.(); }
      }
      const stage = exped ? stageOf(exped) : null;
      const makeOne = (code, summoned = false) => {
        const f = foeStats(code, exped);
        const d = makeFoe(f, s.exp.foeId++, map);
        d.li = summoned ? -1 : s.exp.lootIdx++; // lính trùm gọi ra không rơi mảnh
        return dress(d, f);
      };
      const dress = (d, f) => {
        d.key = `f${d.id}`;
        d.colors = f.elite ? { ...ELITE_COLORS, ship: d.ship } : { ...FOE_COLORS, ship: d.ship };
        return d;
      };
      // tháp pháo của ải: mỗi đợt dựng lại đủ, không tính vào số quái phải hạ
      const buildTurrets = () => {
        s.targets = s.targets.filter(d => !d.f?.fixed);
        const f = foeStats("t", exped);
        for (const d of makeTurrets(map, stage.turrets ?? 0, f, () => s.exp.foeId++)) { d.li = -1; s.targets.push(dress(d, f)); }
      };
      // đếm ngược trước trận: tính sẵn đợt đầu để mũi tên báo chỗ quái sẽ bay vào
      if (stage && sky.phase === "fight" && now < sky.startAt && s.exp.wave < 0 && !s.exp.next) s.exp.next = [...stage.waves[0]].map(code => makeOne(code));
      if (stage && sky.phase === "fight" && now >= sky.startAt && !s.exp.done) {
        if (s.exp.wave < 0) s.exp.from = sky.startAt;
        s.targets = s.targets.filter(d => d.alive);
        if (!waveAlive(s.targets)) {
          s.exp.clearAt ??= s.exp.wave < 0 ? now - WAVE_GAP_MS : now;
          // đợt sau tính sẵn ngay lúc dọn xong đợt trước: biết chỗ bay vào để hiện mũi tên cảnh báo trong lúc chờ
          if (!s.exp.next && s.exp.wave + 1 < stage.waves.length) s.exp.next = [...stage.waves[s.exp.wave + 1]].map(code => makeOne(code));
          if (now - s.exp.clearAt >= WAVE_GAP_MS) {
            if (s.exp.wave + 1 < stage.waves.length) {
              s.exp.wave += 1;
              s.exp.clearAt = null;
              s.exp.waveAt = now;
              buildTurrets();
              s.targets.push(...s.exp.next);
              s.exp.next = null;
              if (s.exp.wave > 0) sfx.beep(true);
            } else if (me.alive) { // hạ hết đợt cuối: qua ải
              s.exp.done = true;
              s.exp.stopAt = now;
              s.bullets = s.bullets.filter(b => !b.foe);
              sfx.win();
              resultRef.current?.({ won: true, ms: now - s.exp.from, kills: s.exp.kills });
            }
          }
        }
        const target = me.alive && fighting ? { x: me.x, y: me.y, alive: true, hidden: vanished(me) } : null;
        const loose = activeItems(sky, now).filter(it => !s.claimed.has(it.key)); // vật phẩm quái có thể đi nhặt
        const hold = !waveAlive(s.targets); // giữa hai đợt tháp pháo ngừng bắn
        for (const d of [...s.targets]) {
          const shots = stepFoe(d, { map, target, others: s.targets, items: loose, dt, now, t0: sky.startAt, lasers, hold });
          if (d.alive && !d.f.fixed) pushTrail(d, dt);
          if (d.used) { // quái vừa dùng đồ trong túi: toé màu vật phẩm
            burst(s.parts, d.x, d.y, 16, [ITEM_TYPES[d.used]?.color ?? "#fff", "#fff"], 160, 2.5);
            d.used = null;
          }
          for (const sh of shots) {
            if (sh.homing) { s.bullets.push({ x: sh.x, y: sh.y, a: sh.a, v: sh.v, r: d.key, life: FOE_MISSILE_LIFE, m: 1, tg: myRole, foe: true, dmg: sh.dmg, id: `${d.key}-${now}` }); sfx.missile(); sfx.locked(); }
            else s.bullets.push({ px: sh.x, py: sh.y, x: sh.x, y: sh.y, a: sh.a, v: sh.v, r: d.key, life: FOE_BULLET_LIFE, foe: true, dmg: sh.dmg, big: sh.big, sn: sh.sn, fl: sh.fl, boom: sh.boom, kids: sh.kids });
          }
          if (shots.length) muzzleFlash(s.parts, d.x + Math.cos(d.a) * 26 * d.scale, d.y + Math.sin(d.a) * 26 * d.scale, d.a, "#ffbd20");
          if (d.summon > 0) { // trùm gọi thêm lính (Thiết Ưng: tối đa 3 con, chui ra từ thân)
            const codes = takeSummons(d, s.targets);
            codes.forEach((code, i) => s.targets.push(hatchFrom(makeOne(code, true), d, i, codes.length)));
            if (codes.length && d.f.hatch) { burst(s.parts, d.x, d.y, 18, ["#ffbd20", "#fff3c4", "#9aa1b8"], 200, 3); sfx.missile(); }
          }
        }
        // quái (trừ trùm) bay qua vật phẩm thì nhặt mất
        for (const it of activeItems(sky, now)) {
          if (s.claimed.has(it.key)) continue;
          const d = s.targets.find(q => foeCanTake(q) && Math.hypot(q.x - it.x, q.y - it.y) < ITEM_TOUCH + 18 * q.scale);
          if (!d) continue;
          s.claimed.add(it.key);
          net.claimItem(it.key, d.key);
          foeTakeItem(d, it.type, now);
          burst(s.parts, d.x, d.y, 14, [ITEM_TYPES[it.type]?.color ?? "#fff", "#fff"], 140, 2.5);
        }
      }

      /* ── Ải đánh cùng nhau: quái theo gói vị trí của máy chủ ── */
      if (coop) {
        const net2 = foeNetRef.current;
        const ex = sky.exp;
        s.exp.wave = ex.wave ?? 0;
        s.exp.waveAt = ex.waveAt ?? 0;
        s.exp.from = sky.startAt;
        if (net2) {
          s.exp.kills = net2.x?.kl ?? 0;
          s.exp.scrap = net2.x?.sc ?? 0;
          s.exp.shards = net2.x?.sh ?? 0;
          const seenIds = new Set();
          for (const [id, code, x, y, a, hp, maxHp, ship, flags] of net2.f) {
            seenIds.add(id);
            let d = s.targets.find(q => q.id === id);
            if (!d) {
              const f = foeStats(code, ex.stage, ex.k);
              if (!f) continue;
              d = { id, key: `f${id}`, f, ship, scale: f.scale, x, y, a, vx: 0, vy: 0, hp, maxHp, alive: true, flash: 0, trail: [] };
              d.colors = f.elite ? { ...ELITE_COLORS, ship } : { ...FOE_COLORS, ship };
              s.targets.push(d);
            }
            if (hp < d.hp) d.flash = 1;
            d.hp = hp; d.maxHp = maxHp;
            d.tx = x; d.ty = y; d.ta = a;
            d.shOn = !!(flags & 1); d.hidOn = !!(flags & 2); d.chOn = !!(flags & 8); d.inOn = !!(flags & 4); d.wmOn = !!(flags & 16);
          }
          s.targets = s.targets.filter(d => seenIds.has(d.id) && d.alive);
        }
        const kf = Math.min(1, dt * 14);
        for (const d of s.targets) {
          if (d.tx === undefined) continue;
          const jump = Math.hypot(d.tx - d.x, d.ty - d.y) > 200; // vừa vào màn hình / lệch nhiều: nhảy luôn
          d.x = jump ? d.tx : d.x + (d.tx - d.x) * kf;
          d.y = jump ? d.ty : d.y + (d.ty - d.y) * kf;
          d.a += angleDiff(d.a, d.ta) * kf;
          d.flash = Math.max(0, d.flash - dt * 5);
          if (!d.f.fixed) pushTrail(d, dt);
        }
        const kills = fkillQueueRef.current;
        fkillQueueRef.current = [];
        for (const k of kills) {
          if (k.rd !== round) continue;
          const d = s.targets.find(q => q.key === k.k);
          const big = d?.f?.boss ? 2.6 : d?.f?.elite ? 1.5 : 1.1;
          explode(s.parts, k.x, k.y, big);
          if (d?.f?.boss) for (let i = 0; i < 6; i++) explode(s.parts, k.x + (Math.random() - 0.5) * 140, k.y + (Math.random() - 0.5) * 120, 1.2);
          shakeAt(k.x, k.y, d?.f?.boss ? 14 : 6);
          sfx.explode();
          if (k.by === myRole) { s.kills += 1; killFx(); }
          if (k.s) s.exp.pops.push({ x: k.x, y: k.y, at: now, kind: "scrap", n: k.s });
          if (k.h) { s.exp.pops.push({ x: k.x, y: k.y - 34, at: now, kind: "shard", n: k.h }); sfx.star(); }
          if (d) d.alive = false;
        }
        s.targets = s.targets.filter(d => d.alive);
      }
      // ải: cờ khiên / tàng hình của quái để vẽ (ải một mình tự tính, đánh cùng nhau lấy từ máy chủ)
      if (exped) for (const d of s.targets) { d.shOn = foeShielded(d, now); d.hidOn = foeHidden(d, now); }

      /* ── Máy bay người khác (nội suy) ── */
      const live = liveRef.current;
      if (!offline) for (const role of SLOTS) {
        if (role === myRole || !players?.[role]) continue;
        const L = live[role];
        let d = s.disp[role];
        if (sky.alive?.[role] === undefined) { delete s.disp[role]; continue; }
        if (!L || L.rd !== round) {
          const sp = spawnOf(sky, role);
          const hp = cfgOf(role).hp;
          s.disp[role] = d = d ?? { x: sp.x, y: sp.y, a: sp.a, ship: shipIn(sky, players, role), hp, maxHp: hp, sh: 0, flash: 0, alive: sky.alive[role] };
          d.alive = !!sky.alive[role];
          continue;
        }
        // vẽ lùi lại VIEW_DELAY_MS, nối giữa hai gói thật (không đoán theo vận tốc nữa: quẹo gấp hết vọt quá đà rồi giật về)
        const pose = sampleAt(trackRef.current[role], now - VIEW_DELAY_MS) ?? L;
        const tx = pose.x, ty = pose.y;
        if (!d) s.disp[role] = d = { x: tx, y: ty, a: L.a, ship: shipIn(sky, players, role), hp: L.hp, sh: L.sh, flash: 0, alive: true };
        d.maxHp = cfgOf(role).hp;
        if (L.st && !d.st) clearTrail(d);
        d.st = !!L.st;
        if (L.em && L.et !== d.em?.t) { d.em = { k: L.em, t: L.et }; if (now - L.et < 600) sfx.emote(L.em); }
        else if (!L.em) d.em = null;
        stepFade(d, d.st, dt);
        // đường nội suy đã mượt: chỉ làm êm chút ít (đồng hồ chỉnh lại theo ping, gói bị kéo lại)
        const kf = Math.min(1, dt * SMOOTH_HZ);
        d.x += (tx - d.x) * kf;
        d.y += (ty - d.y) * kf;
        d.a += angleDiff(d.a, pose.a) * kf;
        if (L.hp < d.hp) d.flash = 1;
        d.hp = L.hp;
        d.sh = L.sh;
        d.flash = Math.max(0, d.flash - dt * 5);
        const aliveNow = L.al === 1 && sky.alive[role] !== false;
        if (d.alive && !aliveNow) {
          if (t - (s.lastHit[role] ?? -9) < 2.5 && !sameTeam(sky, myRole, role)) killFx(); // mới: mình vừa bắn trúng người này
          markDeath(s.replay, t, d.x, d.y);
          clearTrail(d);
          explode(s.parts, d.x, d.y, 1.3);
          shakeAt(d.x, d.y, 9);
          sfx.explode();
        }
        d.alive = aliveNow;
        if (d.alive && !d.st) pushTrail(d, dt);
      }

      /* ── Hai máy bay đâm nhau (luật ở skyWarCrash.js) ── */
      // Áp dụng một cú đâm lên máy bay của mình. (nx, ny): hướng mình bị bật ra
      const applyCrash = (who, nx, ny, x, y, at) => {
        me.vx = nx * maxSpeed;
        me.vy = ny * maxSpeed;
        sendAcc = 1; // báo vị trí/máu mới ngay
        if (cfg.collideDmg <= 0) { sfx.bump(); shakeAt(x, y, 3); return; }
        s.tally.rams += 1;
        explode(s.parts, x, y, 0.9);
        sfx.explode();
        if (who === "target" && hasShield()) {
          // đâm vào quái / mục tiêu (ải, phòng tập): khiên đỡ trọn cú đâm, trừ độ bền, hết thì vỡ.
          // (trước đây vỡ cả khiên ngay cú đầu nên lao vào đám quái vẫn mất máu)
          shakeAt(x, y, 5);
          me.shieldHp -= cfg.collideDmg;
          burst(s.parts, me.x, me.y, 8, ["#2cc5f6", "#b5ebff"], 140, 2);
          if (me.shieldHp <= 0) breakShield();
        } else if (shieldedAt(me, at, now)) {
          shakeAt(x, y, 5);
          if (hasShield()) breakShield();
        } else {
          shakeAt(x, y, 10);
          damage(cfg.collideDmg, `crash:${who}`);
        }
      };

      // Online: máy chủ xét cú đâm, báo hướng bật ra; máu và khiên về theo gói vị trí
      const crashes = crashQueueRef.current;
      crashQueueRef.current = [];
      for (const c of crashes) {
        if (!c || c.rd !== round) continue;
        const iAmA = c.a === myRole, mineHit = iAmA || c.b === myRole;
        if (mineHit && me.alive) {
          [me.vx, me.vy] = iAmA ? c.va : c.vb;
          sendAcc = 1; // báo vị trí mới ngay
        }
        if (!c.hit) { sfx.bump(); shakeAt(c.x, c.y, 3); continue; }
        explode(s.parts, c.x, c.y, 0.9);
        sfx.explode();
        shakeAt(c.x, c.y, mineHit && !(iAmA ? c.sa : c.sb) ? 10 : 5);
      }

      if (me.alive && fighting) {
        const others = [
          ...Object.entries(s.disp).filter(([, d]) => d.alive).map(([role, d]) => [role, role, d]),
          ...s.targets.filter(d => d.alive && !d.f?.fixed).map(d => [`t${d.id}`, "target", d]), // tháp pháo nằm dưới đất: bay qua được
        ];
        for (const [key, who, d] of others) {
          const gap = planeGap(myHull(), d);
          const ally = isAlly(sky, myRole, who);
          const isNew = !ally && s.crashes.detect(key, gap, now); // đồng đội chỉ đẩy nhau ra
          if (gap >= 0) continue;
          const dx = me.x - d.x, dy = me.y - d.y, dist = Math.hypot(dx, dy);
          const nx = dist ? dx / dist : 1, ny = dist ? dy / dist : 0;
          // luôn là vật rắn: không bay xuyên qua nhau
          me.x += nx * Math.min(-gap, 8);
          me.y += ny * Math.min(-gap, 8);
          const vn = me.vx * nx + me.vy * ny;
          if (vn < 0) { me.vx -= vn * nx; me.vy -= vn * ny; }
          if (!isNew || !offline) continue; // online chỉ đẩy nhau ra, cú đâm do máy chủ xét
          const x = (me.x + d.x) / 2, y = (me.y + d.y) / 2;
          if (who === "target") hitTarget(d, d.f?.ram ? 9999 : cfg.collideDmg, true); // drone cảm tử đâm trúng thì nổ
          applyCrash(who, nx, ny, x, y, now);
          if (!me.alive) break;
        }
      }

      /* ── Đạn từ mạng ── */
      const q = shotQueueRef.current;
      shotQueueRef.current = [];
      for (const shot of q) {
        if (!shot || (shot.r === myRole && !shot.m) || shot.rd !== round) continue; // đạn của mình đã vẽ sẵn; tên lửa thì máy chủ phóng
        const age = Math.max(0, (now - shot.t) / 1000);
        if (shot.m === 2) { // tên lửa đổi mục tiêu giữa đường
          const b = s.bullets.find(x => x.id === shot.id);
          if (!b) continue;
          Object.assign(b, { x: shot.x, y: shot.y, a: shot.a, tg: shot.tg });
          catchUp(b, targetPos(b.tg), Math.min(age, b.life), avoid);
          if (b.tg === myRole && me.alive) sfx.locked();
          continue;
        }
        if (shot.fo) { // ải đánh cùng nhau: đạn / tên lửa của quái
          const life = shot.m ? FOE_MISSILE_LIFE : FOE_BULLET_LIFE;
          if (age >= life) continue;
          const b = { px: shot.x, py: shot.y, x: shot.x, y: shot.y, a: shot.a, v: shot.v, r: shot.r, life, foe: true, big: !!shot.big, sn: !!shot.sn, fl: shot.fl, id: shot.id, ...(shot.m ? { m: 1, tg: shot.tg } : {}), ...(shot.bo != null ? { boom: shot.bo - age } : {}) };
          if (shot.m) { catchUp(b, targetPos(b.tg), age, avoid); sfx.missile(); if (b.tg === myRole && me.alive) sfx.locked(); }
          else { b.x += Math.cos(b.a) * b.v * age; b.y += Math.sin(b.a) * b.v * age; b.life -= age; }
          s.bullets.push(b);
          continue;
        }
        if (shot.m) {
          if (age >= missileLife) continue;
          const b = { x: shot.x, y: shot.y, a: shot.a, v: MISSILE_SPEED, r: shot.r, life: missileLife - age, m: 1, tg: shot.tg, id: shot.id };
          catchUp(b, targetPos(b.tg), age, avoid);
          s.bullets.push(b);
          sfx.missile();
          if (b.tg === myRole && me.alive) sfx.locked();
          continue;
        }
        if (age >= BULLET_LIFE) continue;
        if (age < 0.15) muzzleFlash(s.parts, shot.x, shot.y, shot.a, lookIn(sky, players, shot.r).light);
        s.bullets.push({
          px: shot.x - Math.cos(shot.a) * MUZZLE, py: shot.y - Math.sin(shot.a) * MUZZLE,
          x: shot.x + Math.cos(shot.a) * cfg.bulletSpeed * age,
          y: shot.y + Math.sin(shot.a) * cfg.bulletSpeed * age,
          a: shot.a, v: cfg.bulletSpeed, r: shot.r, life: BULLET_LIFE - age, id: shot.id,
        });
      }

      /* ── Máy chủ báo đạn trúng: tia lửa, tâm ngắm chớp đỏ, tiếng ── */
      const hitList = hitQueueRef.current;
      hitQueueRef.current = [];
      for (const h of hitList) {
        if (h.rd !== round) continue;
        let k = s.bullets.findIndex(b => b.id === h.id);
        if (k < 0 && h.r === myRole && !h.m) { // đạn của mình vẽ trước, chưa có mã: lấy viên gần chỗ trúng nhất
          let best = 90;
          s.bullets.forEach((b, i) => { const d = b.mine ? Math.hypot(b.x - h.x, b.y - h.y) : Infinity; if (d < best) { best = d; k = i; } });
        }
        if (k >= 0) s.bullets.splice(k, 1);
        hitSparks(s.parts, h.x, h.y);
        if (h.m) { explode(s.parts, h.x, h.y, 0.5); shakeAt(h.x, h.y, 4); sfx.bump(); }
        if (h.r === myRole && !sameTeam(sky, myRole, h.v)) { markHit(); s.lastHit[h.v] = t; }
        const hf = coop ? s.targets.find(d => d.key === h.v) : null;
        if (hf) hf.flash = 1;
        if (h.v === myRole) {
          sfx.hit();
          if (me.shieldHp > 0) burst(s.parts, me.x, me.y, 6, ["#2cc5f6", "#b5ebff"], 120, 2);
        }
      }

      /* ── Máy chủ báo nhặt vật phẩm ── */
      const picks = pickQueueRef.current;
      pickQueueRef.current = [];
      for (const pk of picks) {
        if (pk.rd !== round) continue;
        const holder = pk.r === myRole ? me : s.disp[pk.r] ?? s.targets.find(d => d.key === pk.r);
        if (!holder) continue;
        const color = ITEM_TYPES[pk.type]?.color ?? "#fff";
        burst(s.parts, holder.x, holder.y, 14, [color, "#fff"], 140, 2.5);
        if (pk.r !== myRole) continue;
        s.parts.push({ k: "ring", x: me.x, y: me.y, vx: 0, vy: 0, life: 1, fade: 2.5, s: 8, grow: 40, c: color });
        if (pk.type === "stealth") { clearTrail(me); me.em = null; sfx.stealth(); }
        else if (pk.type === "ammo") sfx.ammo(); else sfx.pickup();
      }

      /* ── Đạn bay ── */
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        // quét cả đoạn đường đi trong khung này để đạn nhanh không xuyên qua máy bay
        const x0 = b.px ?? b.x, y0 = b.py ?? b.y;
        b.px = b.py = undefined;
        if (b.m) {
          b.swap = (b.swap ?? 0) + dt;
          if (offline && b.r === myRole && b.swap > RETARGET_S) { // online: máy chủ đổi mục tiêu rồi báo về
            const key = closerTarget(b, targetPos(b.tg), lockable());
            if (key) { b.swap = 0; b.tg = key; }
          }
          steerMissile(b, targetPos(b.tg), dt, avoid);
          b.puff = (b.puff ?? 0) + dt;
          if (b.puff > 0.04) {
            b.puff = 0;
            s.parts.push({ k: "smoke", x: b.x - Math.cos(b.a) * 14, y: b.y - Math.sin(b.a) * 14, vx: 0, vy: 0, life: 1, s: 2.5, c: "#dce1e7", fade: 1.6 });
          }
        }
        b.x += Math.cos(b.a) * b.v * dt;
        b.y += Math.sin(b.a) * b.v * dt;
        b.life -= dt;
        if (b.boom != null && (b.boom -= dt) <= 0) { // cầu lửa của Hoả Long nổ toé (đánh cùng nhau: máy chủ gửi các mảnh)
          if (offline) for (const k of boomKids(b)) s.bullets.push({ px: k.x, py: k.y, x: k.x, y: k.y, a: k.a, v: k.v, r: b.r, life: FOE_BULLET_LIFE, foe: true, dmg: k.dmg, fl: 1 });
          burst(s.parts, b.x, b.y, 16, ["#ffe066", "#fc683b", "#de4b1e"], 180, 3);
          s.bullets.splice(i, 1);
          continue;
        }
        const wall = pathBlocked(map, x0, y0, b.x, b.y);
        const x1 = wall?.x ?? b.x, y1 = wall?.y ?? b.y;
        const hits = p => planeTouches(p, x0, y0, x1, y1, b.m ? MISSILE_R : BULLET_R);
        const dmg = b.foe ? b.dmg : b.m ? cfgOf(b.r).missileDmg ?? DEFAULT_CFG.missileDmg : cfgOf(b.r).bulletDmg;
        let gone = false, silent = false;
        // Online: chạm máy bay thì ẩn viên đạn, còn trúng hay không, mất bao nhiêu máu là máy chủ báo (tin "hit")
        if (b.r !== myRole && !isAlly(sky, b.r, myRole) && me.alive && fighting && hits(myHull())) {
          gone = silent = true;
          if (b.foe && offline) { // ải một mình: đạn quái trúng mình, tự trừ máu (đánh cùng nhau thì máy chủ trừ)
            silent = false;
            hitSparks(s.parts, x1, y1);
            if (lesson) s.tutHits += 1;
            damage(dmg, b.r, b.m ? "missile" : "gun");
          }
        }
        if (!gone) {
          for (const role of Object.keys(s.disp)) {
            const d = s.disp[role];
            if (role === b.r || isAlly(sky, b.r, role) || !d.alive || !hits(d)) continue;
            gone = silent = true;
            break;
          }
        }
        if (!gone) {
          for (const d of s.targets) {
            if (b.foe || !d.alive || !hits(d)) continue;
            gone = true;
            if (coop) { silent = true; break; } // máy chủ xét trúng quái, báo về bằng tin "hit"
            hitSparks(s.parts, x1, y1);
            if (b.r === myRole) markHit();
            hitTarget(d, dmg);
            if (!d.alive && b.r === myRole) killFx(); // mới
            break;
          }
        }
        if (!gone && wall) {
          gone = true;
          burst(s.parts, x1, y1, 5, th.debris, 90, 1.6);
        }
        if (gone && b.m && !silent) { explode(s.parts, x1, y1, 0.5); shakeAt(x1, y1, 4); sfx.bump(); }
        if (b.life <= 0) gone = true; // hết giờ bay thì biến mất luôn, tên lửa cũng không nổ
        if (gone) s.bullets.splice(i, 1);
      }

      /* ── Khói khi máy bay yếu máu ── */
      smokeAcc += dt;
      if (smokeAcc > 0.08 && !calm) {
        smokeAcc = 0;
        const smokers = [];
        if (me.alive && !stealthed() && me.hp < cfg.hp * 0.4) smokers.push(me);
        for (const d of Object.values(s.disp)) if (d.alive && !d.st && d.hp < d.maxHp * 0.4) smokers.push(d);
        for (const d of s.targets) if (d.alive && !d.hidOn && d.hp < (d.maxHp ?? MAX_HP) * 0.4) smokers.push(d);
        for (const p of smokers) {
          s.parts.push({ k: "smoke", x: p.x - Math.cos(p.a) * 14, y: p.y - Math.sin(p.a) * 14, vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10, life: 1, s: 3.5, c: p.hp < (p.maxHp ?? cfg.hp) * 0.2 ? "#434a5f" : "#757b9a", fade: 0.9 });
        }
      }
      stepParticles(s.parts, dt);

      const shieldFrac = now < me.shieldUntil && me.shieldHp > 0 ? Math.round((me.shieldHp / cfg.shieldHp) * 100) / 100 : 0;

      /* ── Gửi vị trí của mình (máy chủ kiểm tra tốc độ). Máu, chết, sang ván: máy chủ lo ── */
      sendAcc += dt;
      if (!offline && sendAcc >= 1 / SEND_HZ) {
        sendAcc %= 1 / SEND_HZ; // giữ phần dư để đủ số lần mỗi giây dù khung hình không khớp nhịp
        if (me.alive && fighting) sendNet("s", { x: r1(me.x), y: r1(me.y), vx: r1(me.vx), vy: r1(me.vy), a: r3(me.a), rd: round }, LIVE);
      }

      /* ── Vẽ ── */
      const planes = [
        ...s.targets.filter(d => d.alive && !d.f).map(d => [d, d.colors]),
        ...Object.entries(s.disp).filter(([, d]) => d.alive).map(([role, d]) => [d, lookWear(sky, players, role)]),
      ];
      const meDraw = { ...me, maxHp: cfg.hp, sh: shieldFrac, mate: true };
      // độ rõ: địch tàng hình mờ dần tới mất hẳn; mình và đồng đội thì vẫn thấy mờ mờ
      const seen = p => { const f = p.fade ?? 1; return p.mate ? 0.4 + 0.6 * f : f; };
      for (const [role, d] of Object.entries(s.disp)) d.mate = sameTeam(sky, myRole, role);
      if (me.alive) planes.push([meDraw, lookWear(sky, players, myRole)]);
      // trợ thủ bay kèm: chỉ những ô máy bay đang lái đã mở
      const owners = [];
      const addOwner = (role, p) => {
        const hs = activeHelpers(players?.[role]?.gear, shipIn(sky, players, role)).map(x => helperOf(x.id)).filter(Boolean);
        if (hs.length) owners.push({ key: role, p, helpers: hs });
      };
      for (const [role, d] of Object.entries(s.disp)) if (d.alive) addOwner(role, d);
      if (me.alive) addOwner(myRole, meDraw);
      stepDrones(s.drones, owners, dt, t);
      const droneAlpha = key => { const p = key === myRole ? meDraw : s.disp[key]; return p ? seen(p) : 0; };
      if (!offline) {
        if (!coop) record(s.replay, t, {
          now, zone, hz: now - sky.startAt, lasers, drones: s.drones, parts: s.parts, items: activeItems(sky, now),
          planes: [...Object.entries(s.disp).filter(([, d]) => d.alive), ...(me.alive ? [[myRole, meDraw]] : [])]
            .map(([role, p]) => ({ key: role, p, col: lookWear(sky, players, role), name: nameOf(role), isMe: role === myRole, team: !offline, enemy: role !== myRole && !p.mate, alpha: seen(p) })),
          bullets: s.bullets.map(b => ({ b, col: lookWear(sky, players, b.r) })),
        });
        if (sky.phase !== "fight" && !s.ended) { s.ended = true; if (!coop) startReplay(s.replay, t); }
      }
      const chased = me.alive && !vanished(me) && s.bullets.some(b => b.m && b.tg === myRole);
      if (replay === "play") drawReplay(g, s.replay, map, t, calm, () => sfx.explode());
      else {
        for (const [p, col] of planes) if (seen(p) > 0) drawShadow(g, p, col, seen(p), t);
        // quái tàng hình: mờ dần tới mất hẳn (d.vis), hiện lại dần khi hết
        for (const d of s.targets) {
          const goal = d.hidOn ? 0 : 1;
          d.vis = d.vis == null ? goal : d.vis + (goal - d.vis) * Math.min(1, dt * 6);
          if (Math.abs(goal - d.vis) < 0.02) d.vis = goal;
        }
        for (const d of s.targets) if (d.f?.fixed && d.alive) drawTurret(g, d, t); // tháp pháo dưới mọi máy bay
        for (const d of s.targets) if (d.f && d.alive && d.vis > 0) drawFoeShadow(g, d, t);
        drawDroneShadows(g, s.drones, droneAlpha);
        for (const it of activeItems(sky, now)) drawItem(g, it, t, now);
        for (const [p, col] of planes) drawPlaneTrail(g, p, col, th.trail, t, seen(p));
        for (const d of s.targets) if (d.f && !d.f.fixed && d.alive && !d.hidOn && d.vis >= 1) drawTrail(g, d, th.trail);
        for (const b of s.bullets) if (b.m) drawMissile(g, b); else if (b.foe) drawFoeBullet(g, b); else drawBullet(g, b, lookWear(sky, players, b.r));
        for (const d of s.targets) if (d.f && !d.f.fixed && d.alive) drawFoe(g, d, t, map);
        drawDrones(g, s.drones, droneAlpha);
        for (const [p, col] of planes) drawPlane(g, p, col, t, seen(p));
        drawParticles(g, s.parts);
        if (exped || coop) drawLootPops(g, s.exp.pops, now); // đánh cùng nhau: máy chủ báo mảnh rơi kèm tin quái bị hạ
        drawWeather(g, map, t, calm);
        if (exped || coop) { // mũi tên chớp ở mép: đợt sắp tới (đánh cùng nhau: máy chủ báo trong sky.exp.warn) + quái đang bay vào từ ngoài màn
          const warn = coop ? (sky.exp?.warn ?? []).map(([x, y, a, el, bo]) => ({ x, y, a, elite: !!el, boss: !!bo })) : incomingOf(s.exp.next ?? []);
          drawIncoming(g, [...warn, ...incomingOf(s.targets)], t);
        }
        for (const d of s.targets) {
          if (!d.alive || d.f?.boss || d.vis <= 0 || (d.f?.fixed && d.hp >= d.maxHp)) continue; // trùm có thanh máu riêng trên đầu màn hình
          g.globalAlpha = d.vis ?? 1;
          drawPlaneLabel(g, d, d.f ? (d.f.elite ? "Tinh anh" : "") : "Mục tiêu", d.f ? d.colors : TARGET_COLORS, false, false, true);
          g.globalAlpha = 1;
        }
        for (const [role, d] of Object.entries(s.disp)) {
          if (!d.alive || seen(d) <= 0) continue;
          g.globalAlpha = seen(d);
          drawPlaneLabel(g, d, nameOf(role), lookIn(sky, players, role), false, !offline, !d.mate);
          g.globalAlpha = 1;
        }
        if (me.alive) drawPlaneLabel(g, meDraw, nameOf(myRole), lookIn(sky, players, myRole), true, !offline);

        // có tên lửa: đánh dấu kẻ sẽ bị khoá. Đang bị tên lửa bám: khung đỏ nhấp nháy quanh mình
        if (me.alive && fighting && now < me.missileUntil) {
          const key = pickLock(me, lockable());
          if (key) drawLock(g, targetPos(key), t, false);
        }
        if (chased) drawLock(g, me, t, !calm);

        for (const [p] of planes) drawEmote(g, p, now);
        if (mouse.has) drawCrosshair(g, mouse.x, mouse.y, t - s.hitAt < HIT_MARK_S);
      }

      /* ── Rung màn hình (CSS transform, không vẽ lại) ── */
      if (s.shake > 0.2) {
        const k = canvas.clientWidth / W;
        const sx = (Math.random() - 0.5) * 2 * s.shake * k, sy = (Math.random() - 0.5) * 2 * s.shake * k;
        canvas.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(1.03)`;
        s.shaking = true;
        s.shake = Math.max(0, s.shake - dt * 28);
      } else if (s.shaking) {
        canvas.style.transform = "";
        s.shaking = false;
      }

      /* ── HUD (DOM) — ~7 lần/giây ── */
      hudAcc += dt;
      const shown = `${s.ended}/${replay}`;
      if (shown !== s.replayShown) { s.replayShown = shown; hudAcc = 1; } // đổi cảnh thì cập nhật ngay
      if (hudAcc > 0.15) {
        hudAcc = 0;
        // ô HUD nào đang đè lên máy bay thì ô đó mờ đi (lúc phát lại thì không tính)
        fadeHud(canvas.parentElement, replay ? [] : fadePlanes(me, Object.values(s.disp), s.targets.filter(d => !d.f?.fixed)), t, s.hudHeld ??= new WeakMap(), W, H);
        const hp = { [myRole]: me.hp };
        const alive = { [myRole]: me.alive };
        for (const [role, d] of Object.entries(s.disp)) { hp[role] = d.hp; alive[role] = d.alive; }
        setHud({
          hp, alive, now, ended: s.ended ? round : 0, replay: replayState(s.replay, t), ammo: me.ammo, chased, unfocused: !document.hasFocus(),
          zone: fighting && zone ? { ...zone, out: inStorm } : null,
          lava: inLava ? "in" : inLaser ? "laser" : nearLava ? "near" : nearLaser ? "aim" : null,
          kills: s.kills, unlimited, net: offline ? null : netStats(),
          tut: s.tut && { step: s.tut.step, ok: !!s.tut.okAt, note: s.tut.note, done: s.tut.done, held: now < me.missileUntil, item: s.tut.item, read: !!s.tut.readAt },
          killN: s.killN, killPop: t - s.killT < 1.2,
          exp: stage || coop ? (() => {
            const boss = s.targets.find(d => d.f?.boss && d.alive);
            return {
              wave: Math.max(0, s.exp.wave) + 1, waves: coop ? sky.exp.waves : stage.waves.length, left: s.targets.filter(d => d.alive && !d.f?.fixed).length, kills: s.exp.kills, scrap: s.exp.scrap, shards: s.exp.shards,
              waveNews: s.exp.wave >= 0 && now - (s.exp.waveAt ?? 0) < 2200 ? s.exp.wave + 1 : 0,
              boss: boss ? { name: boss.f.name, hp: Math.max(0, Math.round(boss.hp)), max: boss.maxHp } : null,
              elapsed: s.exp.from && now >= s.exp.from ? (s.exp.stopAt ?? now) - s.exp.from : 0, // xong ải thì đồng hồ đứng
              over: !!s.exp.stopAt && now - s.exp.stopAt >= RESPAWN_MS, // bảng kết quả đã hiện
            };
          })() : null,
          eff: Object.fromEntries([["rapid", me.rapidUntil], ["triple", me.tripleUntil], ["shield", me.shieldUntil], ["missile", me.missileUntil], ["stealth", me.stealthUntil]].flatMap(([k, until]) => {
            const left = Math.max(0, until - now);
            return [[k, Math.ceil(left / 1000)], [`${k}Pct`, effectLeft(s.effFull ??= {}, k, left)]];
          }).concat([["shieldHp", me.shieldHp]])),
        });
      }
    };
    raf = requestAnimationFrame(frame);
    // Tab bị ẩn thì trình duyệt ngừng gọi frame → vẫn chạy mỗi giây một nhịp để không thành bất tử
    const hiddenTick = setInterval(() => {
      if (!document.hidden) return;
      cancelAnimationFrame(raf);
      frame(performance.now());
    }, 1000);
    return () => { clearInterval(hiddenTick); cancelAnimationFrame(raf); timers.forEach(clearTimeout); canvas.style.transform = ""; };
  }, [roomId, myRole, practice, offline, exped, lesson]);

  /* ════════ UI ════════ */
  const teams = coopN ? null : sky?.teams; // ải đánh cùng nhau: cả nhóm chung một phe, không hiện khối "Phe …"
  const roles = SLOTS.filter(r => sky?.alive?.[r] !== undefined || (sky?.wins?.[r] !== undefined && players?.[r]));
  const now = hud.now || clockOf(offline)();
  const countdown = sky?.phase === "fight" && now < sky.startAt ? Math.ceil((sky.startAt - now) / 1000) : 0;
  const countShown = countdown > 3 ? 0 : countdown; // đổi: còn hơn 3 giây (đang chuyển màn) thì chưa hiện số
  // chơi lại: chạy hiệu ứng trước, xong mới đếm ngược
  const restarted = !offline && !!sky?.was && countdown > 0;
  const restarting = restarted && now < sky.startAt - COUNTDOWN_MS;
  const roundNo = (sky?.round ?? 1) - (sky?.first ?? 1) + 1;
  const nameOf = r => players?.[r]?.name ?? r;
  const meDead = sky?.phase === "fight" && !countdown && hud.alive[myRole] === false;
  const recentFeed = feed.filter(f => (offline || f.rd === sky?.round) && now - f.t < 6000);
  const sideName = side => (teams ? teamInfo(cfg, side).name : nameOf(side));
  const matesOf = r => roles.filter(x => sameTeam(sky, r, x));
  const liveMates = matesOf(myRole).filter(r => sky.alive[r] && hud.alive[r] !== false).map(nameOf);
  const cantRematch = sky?.phase === "matchEnd" ? startProblem(players, sky.cfg) : null;
  const agreed = !!sky?.again?.[myRole];
  const waitingFor = sky?.phase === "matchEnd" ? notAgreed(sky, players) : [];
  const voters = onlineRoles(players).length;
  const standings = (teams ? TEAM_IDS : SLOTS).filter(r => sky?.wins?.[r] !== undefined)
    .sort((a, b) => (b === sky.matchWinner) - (a === sky.matchWinner) || (sky.wins[b] ?? 0) - (sky.wins[a] ?? 0));
  const cfg = sky?.cfg ?? DEFAULT_CFG;
  const unlimited = hud.unlimited ?? (cfg.ammoStart === 0 || (practice && infAmmo));
  const winsNeed = cfg.wins;
  const myCfg = planeCfg(cfg, shipIn(sky, players, myRole), players?.[myRole]?.gear);
  const lowHp = phase === "fight" && hud.alive[myRole] && hud.hp[myRole] > 0 && hud.hp[myRole] < myCfg.hp * LOW_HP;
  const isHost = onlineRoles(players)[0] === myRole; // người vào sớm nhất còn online, như ở phòng chờ
  const changeCfg = (key, value) => {
    // đọc cfg mới nhất (không dùng bản trong closure, tránh ghi đè khi đổi liên tiếp)
    setLocalRef.current?.(m => {
      const next = normCfg({ ...m.sky.cfg, [key]: value });
      saveCfgLocal(next);
      // đổi bản đồ → sang ván mới trên map đó; chỉ số khác áp dụng ngay
      return key === "map"
        ? { ...m, sky: practiceSky(m.sky.round + 1, next, m.sky.map) }
        : { ...m, sky: { ...m.sky, cfg: next } };
    });
  };
  const zone = hud.zone;
  // thông báo lớn hiện vài giây khi bo sắp thu và khi vừa bắt đầu thu
  const zoneNews = zone?.phase === "warn" ? `Bo sẽ thu về ${zonePlace(zone.x, zone.y)}`
    : zone?.phase === "shrink" && cfg.zoneTime * 1000 - zone.left < 5000 ? `Bo bắt đầu thu về ${zonePlace(zone.x, zone.y)}!` : null;
  const outOfAmmo = !unlimited && hud.ammo <= 0 && !meDead && !countdown;

  // hết ván: chờ vòng lặp game quyết định có phát lại hay không rồi mới hiện bảng
  const ended = (phase === "roundEnd" || phase === "matchEnd") && hud.ended === sky.round;
  const replaying = ended && !!hud.replay;
  const roundResult = !sky?.roundWinner ? "Hoà, không ai sống sót"
    : sky.roundWinner === mySide ? `${teams ? "Phe bạn" : "Bạn"} thắng ván này!` : `${sideName(sky.roundWinner)} thắng ván ${roundNo}`;

  const act = async fn => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  // ô của ván vừa thắng để trống tới khi bảng điểm hiện ra, rồi đổ màu cùng lúc với bảng
  const pips = side => (
    <WinPips wins={sky?.wins?.[side] ?? 0} need={winsNeed} num was={restarted ? sky.was[side] ?? 0 : 0}
      fresh={phase === "fight" || sky?.roundWinner !== side ? null : ended && !replaying ? "fill" : "hold"} />
  );
  const board = (phase === "roundEnd" || phase === "matchEnd") && (
    <MatchStats key={sky.round} stats={stats} mid={sky.mid ?? null} round={sky.round} winner={sky.roundWinner ?? null}
      need={winsNeed} teams={!!teams} myRole={myRole} full={phase === "matchEnd"} again={phase === "matchEnd" ? sky.again : null}
      groups={standings.map(side => ({
        side, name: sideName(side) + (teams && side === mySide ? " (phe bạn)" : ""), wins: sky.wins[side] ?? 0,
        color: teams ? teamInfo(cfg, side).body : lookIn(sky, players, side).body,
        rows: (teams ? SLOTS.filter(r => teams[r] === side) : [side]).map(r => ({ role: r, name: nameOf(r), color: lookIn(sky, players, r).body })),
      }))} />
  );
  /* đổi: thẻ người chơi gọn, nằm trên dải trên cùng. Bị hạ thì có chữ "BỊ HẠ" (không chỉ làm mờ) */
  const playerCard = r => {
    const maxHp = planeCfg(cfg, shipIn(sky, players, r), players?.[r]?.gear).hp;
    const hp = Math.max(0, Math.round(hud.hp[r] ?? maxHp));
    const dead = sky?.alive?.[r] === false || hud.alive[r] === false;
    const offline = players?.[r]?.online === false;
    const wins = sky?.wins?.[r] ?? 0;
    const look = lookIn(sky, players, r);
    const avatar = players?.[r]?.avatar;
    const photo = avatar === NO_AVATAR ? "" : avatar;
    const showWins = !offline && !teams && !coopN && !practice && !exped; // chia phe thì ván thắng ghi ở đầu khối của phe
    return (
      <div key={r} role="listitem" data-hud={teams ? undefined : ""} className={`sw-pcard${dead ? " dead" : ""}${r === myRole ? " me" : ""}`}
        style={{ "--pc": look.body }}
        aria-label={`${nameOf(r)}${r === myRole ? " (bạn)" : ""}: ${dead ? "đã bị hạ" : `${hp} máu`}${showWins ? `, thắng ${wins}/${winsNeed} ván` : ""}${offline ? ", mất kết nối" : ""}`}>
        {photo ? <UserAvatar name={nameOf(r)} avatar={photo} className="sw-av" />
          : <span className="sw-av sw-pilot"><PilotIcon look={look} /></span>}
        <div className="sw-pinfo" aria-hidden="true">
          <div className="sw-pname">{r === myRole && <YouIcon />}<span className={nameOf(r).length > 12 ? "long" : ""}>{nameOf(r)}</span>{offline && <span className="sw-off">mất mạng</span>}</div>
          <div className="sw-hp"><div className="sw-hp-fill" style={{ transform: `scaleX(${dead ? 0 : Math.min(1, hp / maxHp)})` }} /></div>
          {showWins && pips(r)}
        </div>
        {dead && <span className="sw-pcard-dead" aria-hidden="true">BỊ HẠ</span>}
      </div>
    );
  };

  /* mới: dải trên chia hai bên. Chia phe: phe mình bên trái. Đấu đơn: mình đứng đầu bên trái */
  const ordered = roles.includes(myRole) ? [myRole, ...roles.filter(r => r !== myRole)] : roles;
  const half = coopN ? ordered.length : Math.ceil(ordered.length / 2); // ải cùng nhau: cả nhóm bên trái
  const homeSide = teams ? (mySide ?? TEAM_IDS[0]) : null;
  const sideBox = id => (
    <section key={id} className="sw-team" data-hud="" style={{ "--tc": teamInfo(cfg, id).body, "--pc": teamInfo(cfg, id).body }}
      aria-label={`${teamInfo(cfg, id).name}${id === mySide ? " (phe bạn)" : ""}, thắng ${sky.wins?.[id] ?? 0}/${winsNeed} ván`}>
      <div className="sw-team-head" aria-hidden="true">
        {id === mySide && <YouIcon />}<span>{teamInfo(cfg, id).name}</span>
        {pips(id)}
      </div>
      <div className="sw-team-cards" role="list">{roles.filter(r => teams[r] === id).map(playerCard)}</div>
    </section>
  );
  const strip = (side, list) => (teams
    ? sideBox(side)
    : list.length > 0 && <div className="sw-strip-cards" role="list" aria-label="Người chơi">{list.map(playerCard)}</div>);

  /* mới: bảng của mình ở góc dưới trái — máu có số, đổi màu VÀ có chữ khi thấp */
  const myHp = Math.max(0, Math.round(hud.hp[myRole] ?? myCfg.hp));
  const myDead = hud.alive[myRole] === false;
  const hpFrac = myDead ? 0 : Math.min(1, myHp / myCfg.hp);
  const hpLevel = hpFrac < LOW_HP ? " low" : hpFrac < 0.5 ? " mid" : "";

  const won = sky?.matchWinner ? sky.matchWinner === mySide : sky?.roundWinner === mySide;

  return (
    <div className={`sw-game${teams ? " teams" : ""}${replaying ? " replay" : ""}`}>
      {mapId && <MapBackdrop mapId={mapId} />}
      <canvas ref={canvasRef} className="sw-canvas" role="img" tabIndex={-1} onContextMenu={e => e.preventDefault()}
        aria-label="Chiến trường Sky War nhìn từ trên cao. WASD hoặc mũi tên để bay, rê chuột để ngắm, chuột trái để bắn, chuột phải hoặc E để phóng tên lửa, Esc mở menu." />

      {/* mới: lớp HUD chỉ phủ phần khung còn thấy được (màn trận lấp kín cửa sổ, mép khung có thể bị cắt) */}
      <div className="sw-view">

      {/* ── mới: dải trên — người chơi hai bên, giữa là ván / bo ── */}
      <header className="sw-strip">
        <div className="sw-strip-side">{strip(homeSide, ordered.slice(0, half))}</div>
        <div className="sw-strip-mid" data-hud="">
          {/* đổi: gọn một dòng — ván (hoặc số mục tiêu đã hạ) + đồng hồ bo */}
          {expN
            ? <b className="sw-strip-round" role="status">Ải {stageLabel(expN)} · Đợt {hud.exp?.wave ?? 1}/{hud.exp?.waves ?? stageOf(expN).waves.length}</b>
            : lesson
            ? <b className="sw-strip-round">Bài học bay</b>
            : practice
            ? <b className="sw-strip-round" role="status">Tập · hạ {hud.kills}</b>
            : <b className="sw-strip-round" title={`Thắng ${winsNeed} ván là vô địch`}>Ván {roundNo}</b>}
          {expN > 0 && hud.exp && sky?.phase === "fight" && !countdown && (
            <span className="sw-zone wait" role="status" aria-label={`Còn ${hud.exp.left} máy bay địch`}>Địch <b>{hud.exp.left}</b></span>
          )}
          {expN > 0 && hud.exp?.scrap > 0 && (
            <span className="sw-zone wait sw-loot" aria-label={`Đã nhặt ${hud.exp.scrap} mảnh sắt (qua ải mới được giữ)`} title="Mảnh sắt nhặt được, qua ải mới được giữ">
              <BitIcon rows={SCRAP_ROWS} colors={SCRAP_COLORS} size={2} /><b>{hud.exp.scrap}</b>
            </span>
          )}
          {expN > 0 && hud.exp?.shards > 0 && (
            <span className="sw-zone wait sw-loot shard" aria-label={`Đã nhặt ${hud.exp.shards} mảnh trợ thủ (qua ải mới được giữ)`} title="Mảnh trợ thủ nhặt được, qua ải mới được giữ">
              <BitIcon rows={SHARD_ROWS} colors={SHARD_COLORS} size={2} /><b>{hud.exp.shards}</b>
            </span>
          )}
          {sky?.phase === "fight" && !countdown && zone && (
            <span className={`sw-zone ${zone.phase}`} role="timer" aria-label={zone.phase === "closed" ? "Bo đã đóng" : `${zone.phase === "shrink" ? "Bo đóng hết sau" : "Bo thu sau"} ${mmss(zone.left)}`}>
              {zone.phase === "closed" ? "Bo đóng" : <>{zone.phase === "shrink" ? "Bo thu" : "Bo"} <b>{mmss(zone.left)}</b></>}
            </span>
          )}
          {hud.net && hud.net.rtt > 0 && (
            <span className={`sw-zone sw-net ${hud.net.level}`} title={hud.net.why || "Mạng ổn định"}
              aria-label={`Ping ${hud.net.rtt} mili giây${hud.net.why ? `, ${hud.net.why}` : ""}`}>
              <i aria-hidden="true" /><b>{hud.net.rtt}</b>ms
            </span>
          )}
        </div>
        <div className="sw-strip-side right">
          {strip(teams ? TEAM_IDS.find(id => id !== homeSide) : null, ordered.slice(half))}
          {/* đổi: không có nút menu trên màn hình, bấm Esc để mở */}
          {lesson && <span className="sw-dock-hint" data-hud=""><kbd>Esc</kbd> tạm dừng, bỏ qua</span>}
          {practice && !lesson && <span className="sw-dock-hint" data-hud=""><kbd>4</kbd>–<kbd>0</kbd> thả đồ · <kbd>Esc</kbd> menu</span>}
          {expN > 0 && <span className="sw-dock-hint" data-hud=""><b className="sw-exp-time">{mmss(hud.exp?.elapsed ?? 0)}</b> · <kbd>Esc</kbd> menu</span>}
        </div>
      </header>

      <div className="sw-feed" data-hud="" aria-live="polite">
        {recentFeed.map(f => <div key={f.id} className="sw-feed-row">{f.text}</div>)}
      </div>

      {/* ── mới: bảng của mình (góc dưới trái): hiệu ứng, máu có số, đạn ── */}
      {sky?.phase === "fight" && (
        <div className="sw-mine" aria-label="Máy bay của bạn">
          <div className="sw-effects">
            {hud.eff.missile > 0 && <Effect type="missile" name="Tên lửa" note="chuột phải / E" eff={hud.eff} />}
            {hud.eff.stealth > 0 && <Effect type="stealth" name="Tàng hình" eff={hud.eff} />}
            {hud.eff.shield > 0 && <Effect type="shield" name="Khiên" note={`${hud.eff.shieldHp}/${cfg.shieldHp}`} eff={hud.eff} />}
            {hud.eff.rapid > 0 && <Effect type="rapid" name="Bắn nhanh" eff={hud.eff} />}
            {hud.eff.triple > 0 && <Effect type="triple" name="Đạn chùm" eff={hud.eff} />}
          </div>
          <div className="sw-mine-row">
            <div data-hud="" className={`sw-mine-hp${hpLevel}`} role="meter" aria-label="Máu của bạn" aria-valuemin={0} aria-valuemax={myCfg.hp} aria-valuenow={myHp}>
              <span className="sw-mine-label">MÁU</span>
              <div className="sw-mine-bar">
                <i style={{ transform: `scaleX(${hpFrac})` }} />
                <b>{myDead ? "BỊ HẠ" : `${myHp}/${myCfg.hp}`}{hpLevel === " low" && !myDead ? " · YẾU!" : ""}</b>
              </div>
            </div>
            <span data-hud="" className={`sw-ammo${outOfAmmo ? " empty" : hud.ammo <= 8 && !unlimited ? " low" : ""}`}
              role="img" aria-label={unlimited ? "Đạn vô hạn" : `Còn ${hud.ammo} viên đạn, tối đa ${ammoCap(myCfg)}`}>
              <PixelSprite i={ITEM_TYPES.ammo.tile} className="sw-bullet-ic" />
              <b className="sw-ammo-n">{unlimited ? "∞" : hud.ammo}</b>
              {!unlimited && <small className="sw-ammo-max">/{ammoCap(myCfg)}</small>}
            </span>
          </div>
        </div>
      )}


      {sky?.phase === "fight" && !menu && (hud.unfocused || (canLock && lockOn && !locked)) && (
        <div className="sw-banner sw-lockhint" role="status">{hud.unfocused ? "Bấm vào màn hình để điều khiển" : "Bấm vào màn hình để khoá chuột"}</div>
      )}

      {restarted && <RestartWipe key={sky.round} title={restarting} />}
      {countdown > 0 && !restarting && (
        <div className="sw-overlay sw-countdown" role="status">
          <div className="sw-round-label">{expN ? `Ải ${stageLabel(expN)}` : lesson ? "Bài học bay" : practice ? (sky.round > 1 ? "Hồi sinh" : "Phòng tập") : `Ván ${roundNo}`}</div>
          <div className="sw-map-label">{expN ? `${stageOf(expN).name} · ${getMap(sky.map).name}` : getMap(sky.map).name}</div>
          {expN > 0 && <div className="sw-team-label">{coopN ? `${sky.exp.waves} đợt địch · ${sky.exp.k} người · cả nhóm bị hạ mới thua` : `${stageOf(exped).waves.length} đợt địch · bị hạ là thua`}</div>}
          {teams?.[myRole] && (
            <div className="sw-team-label" style={{ "--tc": teamInfo(cfg, mySide).body }}>
              Bạn ở {teamInfo(cfg, mySide).name}{matesOf(myRole).length > 1 ? `, cùng ${matesOf(myRole).filter(r => r !== myRole).map(nameOf).join(", ")}` : ""}
            </div>
          )}
          {countShown > 0 ? <div className="sw-count" key={countShown}>{countShown}</div> : <div className="sw-count-ready">Chuẩn bị…</div>}
          <div className="sw-count-hint">Esc: menu · cách chơi</div>
        </div>
      )}

      {sky?.phase === "fight" && !countdown && (
        <div className="sw-top" data-hud="">
          {hud.tut && !hud.tut.done && <TutorialCard {...hud.tut} />}
          {zoneNews && <div className="sw-banner sw-banner-zone" role="status" key={zone.phase}>{zoneNews}</div>}
          {zone?.out && !meDead && <div className="sw-banner sw-banner-warn" role="status">Ngoài bo! −{cfg.zoneDmg} máu/giây · bay vào vòng tím</div>}
          {!zone?.out && hud.lava && !meDead && (
            <div className="sw-banner sw-banner-warn" role="status">
              {{ in: `Dung nham! −${LAVA_DPS} máu/giây · bay ra khỏi miệng núi lửa`, laser: `Laser! −${LASER_DPS} máu/giây · bay ra khỏi tia`, aim: "Laser đang nhắm qua đây · tránh ra" }[hud.lava] ?? "Miệng núi lửa sắp phun · bay ra ngay"}
            </div>
          )}
          {expN > 0 && hud.exp?.waveNews > 0 && !meDead && (
            <div className="sw-banner sw-banner-zone" role="status" key={`w${hud.exp.waveNews}`}>
              {hud.exp.boss && hud.exp.waveNews === hud.exp.waves ? `Trùm ${hud.exp.boss.name} xuất hiện!` : `Đợt ${hud.exp.waveNews}/${hud.exp.waves}`}
            </div>
          )}
          {meDead && !hud.exp?.over && (
            <div className="sw-banner" role="status">
              {exped ? "Máy bay bị hạ…" : coopN ? (liveMates.length ? `Bạn bị hạ · ${liveMates.join(", ")} quét sạch đợt này là bạn hồi sinh với nửa máu` : "Cả nhóm đã bị hạ")
                : practice ? "Máy bay bị hạ, sắp hồi sinh…"
                : liveMates.length ? `Bạn đã bị hạ, ${liveMates.join(", ")} vẫn đang chiến đấu` : "Bạn đã bị hạ, xem nốt ván này"}
            </div>
          )}
          {hud.chased && !lesson && <div className="sw-banner sw-banner-warn" role="status">Tên lửa đang bám bạn! Lượn sau núi để cắt đuôi</div>}
          {outOfAmmo && <div className="sw-banner sw-banner-warn" role="status">Hết đạn · nhặt hộp đạn</div>}
        </div>
      )}

      {/* ải viễn chinh: thanh máu trùm trên đầu màn hình */}
      {hud.exp?.boss && sky?.phase === "fight" && (
        <div className="sw-bossbar" data-hud="" role="meter" aria-label={`Máu trùm ${hud.exp.boss.name}`}
          aria-valuemin={0} aria-valuemax={hud.exp.boss.max} aria-valuenow={hud.exp.boss.hp}>
          <span className="sw-bossbar-name">{hud.exp.boss.name}</span>
          <div className="sw-bossbar-track"><i style={{ transform: `scaleX(${hud.exp.boss.hp / hud.exp.boss.max})` }} /></div>
          <b>{hud.exp.boss.hp}/{hud.exp.boss.max}</b>
        </div>
      )}

      {/* mới: xác nhận hạ gục — chữ lớn giữa màn hình + tiếng */}
      {hud.killPop && sky?.phase === "fight" && <div className="sw-killpop" key={hud.killN} role="status">HẠ GỤC!</div>}

      {lowHp && <div className="sw-lowhp" aria-hidden="true" />}

      {replaying && (
        <div className="sw-replay" role="status">
          <span className="sw-replay-tag">{hud.replay === "play" ? "Phát lại" : ""}</span>
          <strong>{roundResult}</strong>
          <span className="sw-replay-side">
            {phase === "matchEnd" && <button className="sw-btn sw-btn-sm" onClick={() => skipRef.current?.()}>Bỏ qua</button>}
          </span>
        </div>
      )}

      {phase === "roundEnd" && ended && !replaying && !coopN && (
        <div className="sw-overlay" role="status">
          <div className={`sw-card${won ? " win" : ""}`}>
            <h2 className="sw-card-title">{roundResult}</h2>
            {board}
            <p className="sw-card-sub">Ván tiếp theo bắt đầu ngay sau đây…</p>
          </div>
        </div>
      )}

      {phase === "matchEnd" && ended && !replaying && !coopN && (
        <div className="sw-overlay">
          <div className={`sw-card sw-endcard${won ? " win" : ""}`} role="dialog" aria-labelledby="sw-match-title">
            {!teams && <TrophyIcon />}
            <h2 className="sw-card-title" id="sw-match-title" role="status">
              {sky.matchWinner === mySide ? `${teams ? "Phe bạn" : "Bạn"} vô địch!` : sky.matchWinner ? `${sideName(sky.matchWinner)} vô địch!` : "Trận đấu kết thúc"}
            </h2>
            {board}
            {meta?.mm && <MatchMvp stats={stats} mid={sky.mid ?? null} roles={Object.keys(sky.alive ?? {})} nameOf={nameOf} colorOf={r => lookIn(sky, players, r).body} myRole={myRole} />}
            {meta?.mm && (
              <div className={`sw-endrw${meta.ranked ? " two" : ""}`}>
                {meta.ranked && <RankResult r={sky.rank?.res?.[myRole]} mode={meta.ranked} />}
                <PvpReward r={sky.pvp?.rewards?.[myRole]} />
              </div>
            )}
            {cantRematch && <p className="sw-card-sub">{meta?.mm ? "Đối thủ đã rời trận, không chơi lại được." : `Chưa chơi lại được: ${cantRematch.toLowerCase()}`}</p>}
            {!cantRematch && (
              <p className="sw-card-sub" role="status">
                {waitingFor.length === voters ? "Cả phòng cùng xác nhận thì chơi lại"
                  : waitingFor.length ? `Chờ ${waitingFor.map(r => (r === myRole ? "bạn" : nameOf(r))).join(", ")} xác nhận chơi lại` : "Đủ người, bắt đầu!"}
              </p>
            )}
            <div className="sw-card-actions">
              <button className={`sw-btn${agreed || cantRematch ? "" : " sw-btn-primary"}`} disabled={busy || !!cantRematch} aria-pressed={agreed}
                onClick={() => act(() => voteRematch(roomId, myRole, !agreed))}>{agreed ? "Huỷ chơi lại" : "Chơi lại"} ({voters - waitingFor.length}/{voters})</button>
              {isHost && !meta?.mm && <button className="sw-btn" disabled={busy} title="Đưa cả phòng về phòng chờ"
                onClick={() => act(() => backToLobby(roomId, players))}>Về phòng chờ</button>}
              <button className={`sw-btn ${meta?.mm && cantRematch ? "sw-btn-primary" : "sw-btn-ghost"}`} onClick={onLeave}>{meta?.mm ? "Tìm trận khác" : "Thoát"}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── mới: menu trong trận. Gom các nút trước đây nằm rải rác quanh khung chơi ── */}
      {menu && (
        <Modal title="Menu" onClose={() => setMenu(null)} wide={menu !== "main"} className={menu === "main" ? "sw-gmenu" : ""}>
          {menu === "main" ? (
            <>
              <h2>{expN ? `Ải ${stageLabel(expN)}` : lesson ? "Bài học bay" : practice ? "Phòng tập" : "Menu"}</h2>
              {!practice && !(exped && meDead) && phase !== "matchEnd" && <p className="sw-gmenu-note">{exped ? "Ải đang tạm dừng. Đóng menu (Esc) để bay tiếp." : coopN ? "Đánh cùng nhau không tạm dừng: quái vẫn bay và bắn trong lúc mở menu." : "Trận online không tạm dừng: máy bay của bạn vẫn ở trên trời trong lúc mở menu."}</p>}
              {hud.net && hud.net.rtt > 0 && (
                <p className={`sw-gmenu-note sw-net-note ${hud.net.level}`} role="status">
                  Mạng: ping <b>{hud.net.rtt}</b> ms · chập chờn <b>{hud.net.jitter}</b> ms · máy chủ {hud.net.server >= 20 ? <>trễ <b>{hud.net.server}</b> ms</> : "ổn"}
                  {hud.net.why && <> · <em>{hud.net.why}</em></>}
                </p>
              )}
              <button className="sw-btn sw-btn-primary sw-btn-block" autoFocus onClick={() => setMenu(null)}>Tiếp tục bay</button>
              <div className="sw-gmenu-row">
                <button className="sw-btn" onClick={() => setMenu("help")}>Cách chơi & phím</button>
                {canLock && (
                  <button className="sw-btn" aria-pressed={lockOn} title="Giữ chuột trong khung game. Bấm Esc để nhả."
                    onClick={() => { const v = !lockOn; setLockOn(v); try { localStorage.setItem(LOCK_KEY, v ? "1" : "0"); } catch { /* ignore */ } }}>
                    Khoá chuột: {lockOn ? "Bật" : "Tắt"}
                  </button>
                )}
              </div>
              {practice && !lesson && (
                <>
                  <div className="sw-gmenu-row">
                    <button className="sw-btn" onClick={() => setMenu("plane")}>Đổi máy bay</button>
                    <button className="sw-btn" onClick={() => setMenu("cfg")}>Chỉnh chỉ số</button>
                  </div>
                  <div className="sw-gmenu-row">
                    <button className="sw-btn" onClick={() => setMenu("drone")}>Thử trợ thủ</button>
                    <button className="sw-btn" onClick={onTutorial}>Học bay</button>
                  </div>
                  <div className="sw-gmenu-row">
                    <button className="sw-btn" aria-pressed={infAmmo} onClick={() => setInfAmmo(v => !v)}>Đạn vô hạn: {infAmmo ? "Bật" : "Tắt"}</button>
                    <button className="sw-btn" disabled={!!sky.zoneAt}
                      onClick={() => { setLocalRef.current?.(m => ({ ...m, sky: { ...m.sky, zoneAt: Date.now() + 5000 } })); setMenu(null); }}>
                      Thử bo
                    </button>
                  </div>
                  <div className="sw-drops" role="group" aria-label="Thả vật phẩm trước mũi máy bay">
                    {Object.entries(ITEM_NAMES).map(([type, name], i) => (
                      <button key={type} className="sw-btn sw-btn-sm" onClick={() => { dropRef.current?.(type); setMenu(null); }} title={`Phím ${DROP_DIGITS[i]}`}>
                        <kbd aria-hidden="true">{DROP_DIGITS[i]}</kbd><ItemIcon type={type} />{name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <SoundSliders />
              {practice
                ? <button className="sw-btn sw-btn-block sw-btn-danger" onClick={onLeave}>{lesson ? "Bỏ qua bài học" : "Rời phòng tập"}</button>
                : <button className="sw-btn sw-btn-block sw-btn-danger" onClick={() => (leaveAsk ? onLeave() : setLeaveAsk(true))}>
                  {leaveAsk ? (expN ? "Bấm lần nữa để bỏ ải (không có thưởng)" : "Bấm lần nữa để rời (trận vẫn tiếp tục)") : expN ? "Bỏ ải" : "Rời trận"}
                </button>}
            </>
          ) : (
            <>
              <button className="sw-btn sw-btn-sm sw-gmenu-back" onClick={() => setMenu("main")}>← Menu</button>
              {menu === "help" && (
                <>
                  <h2>Cách chơi</h2>
                  <ControlsHelp />
                  <h3 className="sw-gmenu-h3">Luật trận này</h3>
                  <div className="sw-legend">
                    <i>Đâm nhau: mỗi bên −{cfg.collideDmg} máu</i>
                    {teams && <i>Bắn trúng, đâm trúng đồng đội: {cfg.friendly ? "có mất máu" : "không sao"}</i>}
                    {Object.entries(ITEM_TYPES).filter(([k]) => k !== "ammo" || cfg.ammoStart > 0).map(([k, v]) => (
                      <i key={k}>
                        <ItemIcon type={k} />
                        {k === "ammo" ? `Băng đạn +${myCfg.ammoPick}` : k === "stealth" ? `Tàng hình ${cfg.stealthTime}s, bắn không lộ` : k === "missile" ? `Tên lửa đuổi −${cfg.missileDmg} máu, phóng trong ${cfg.missileTime}s, đuổi ${cfg.missileLife}s` : k === "heal" ? `Hồi máu +${cfg.healAmt}` : k === "shield" ? `Khiên ${cfg.shieldTime}s · đỡ ${cfg.shieldHp} sát thương đạn` : v.label}
                      </i>
                    ))}
                  </div>
                </>
              )}
              {menu === "plane" && practice && (
                <>
                  <h2>Đổi máy bay</h2>
                  {import.meta.env.DEV && (
                    <CosTester cos={cleanCos(players[myRole]?.gear?.c)} mine={cleanCos(baseGear?.c)} ship={shipIn(sky, players, myRole)}
                      onChange={c => setLocalRef.current?.(m => ({ ...m, players: { [myRole]: { ...m.players[myRole], gear: { ...cleanGear(m.players[myRole].gear), c } } } }))} />
                  )}
                  <PlanePicker players={players} role={myRole} cfg={{ ...cfg, mode: "solo" }}
                    onPick={ship => { saveShipLocal(ship); setLocalRef.current?.(m => ({ ...m, players: { [myRole]: { ...m.players[myRole], ship } } })); }} />
                </>
              )}
              {menu === "drone" && practice && (
                <DroneTester picks={dronePicks}
                  onPicks={next => { setDronePicks(next); setLocalRef.current?.(m => ({ ...m, players: { [myRole]: { ...m.players[myRole], gear: { ...testGear(baseGear, next), c: cleanCos(m.players[myRole].gear?.c) } } } })); }}
                  onReset={() => { const g = baseGear; setDronePicks([0, 1].map(i => g?.h?.[i] ?? null)); setLocalRef.current?.(m => ({ ...m, players: { [myRole]: { ...m.players[myRole], gear: { ...cleanGear(g), c: cleanCos(m.players[myRole].gear?.c) } } } })); }} />
              )}
              {menu === "cfg" && practice && (
                <SkyWarSettings practice cfg={cfg} onChange={changeCfg}
                  onReset={() => { saveCfgLocal(resetCfg(cfg)); setLocalRef.current?.(m => ({ ...m, sky: practiceSky(m.sky.round + 1, resetCfg(cfg), m.sky.map) })); }}
                  title="Chỉ số phòng tập" note="Đổi là áp dụng ngay. Lần sau tạo phòng sẽ dùng lại bộ số này." />
              )}
            </>
          )}
        </Modal>
      )}
      {tutorial?.end}
      </div>
    </div>
  );
}
