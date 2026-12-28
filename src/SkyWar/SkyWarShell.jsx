/* ─────────────────────────────────────────────
   Khung chính của Sky War:
     màn tải → đăng nhập → tạo phi công + bài học bay (lần đầu) → sảnh đảo → các khu (phòng, phòng tập)
───────────────────────────────────────────── */
import SocialLayer from "./social/SocialLayer";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { prefersReducedMotion, useGameStyles } from "../shared/gameUi";
import { loadSprites } from "./skyWarSprites";
import { playMusic } from "./skyWarMusic";
import { GAME_STYLES } from "./skyWarStyles";
import { THEME_STYLES } from "./skyWarTheme";
import { ACCOUNT_STYLES } from "./accountStyles";
import { HUB_STYLES } from "./hub/hubStyles";
import { FONT_STYLES } from "./fontRoles";
import { PROGRESS_STYLES } from "./progressStyles";
import { SOCIAL_STYLES } from "./social/socialStyles";
import { prepareHub } from "./hub/hubArt";
import { MAP_IDS, getMap } from "./skyWarMaps";
import { drawMap } from "./skyWarEngine";
import { prebuild } from "./skyWarPrebuild";
import { warmVents } from "./skyWarHazardArt";
import { loadEpics } from "./skyWarCosArt";
import { loadBosses, warmBosses } from "./skyWarFoeArt";
import { makeCanvas } from "./skyWarSprites";
import { W, H } from "./skyWarPhysics";
import { SEA } from "./hub/hubMap";
import Stage from "./hub/Stage";
import LoadingScreen from "./hub/LoadingScreen";
import SmokeCurtain from "./hub/SmokeCurtain";
import LoginScreen from "./hub/LoginScreen";
import PilotSetup from "./hub/PilotSetup";
import RecoveryScreen from "./hub/RecoveryScreen";
import HubScreen from "./hub/HubScreen";
import ExpeditionApp from "./expedition/ExpeditionApp";
import ShopScreen from "./shop/ShopScreen";
import HangarScreen from "./shop/HangarScreen";
import WheelScreen from "./shop/WheelScreen";
import SkyWarApp from "./SkyWarApp";
import QueueScreen from "./arena/QueueScreen";
import GuildScreen from "./guild/GuildScreen";
import { SocialProvider } from "./social/SocialContext";

/** Nạp đủ 3 font (chữ, tiêu đề, số) trong màn tải: vào sảnh không bị nháy đổi font */
const loadAllFonts = () => Promise.all([
  document.fonts?.load("20px 'Pixelify Sans VN'", "Đăng nhập"),
  document.fonts?.load("20px 'SW Title'", "PHÒNG TUỲ CHỌN"),
  document.fonts?.load("20px 'SW Num'", "0123456789"),
  document.fonts?.load("20px 'SW Code'", "SKY WAR"),
]);
const STYLES = THEME_STYLES + GAME_STYLES + ACCOUNT_STYLES + HUB_STYLES + PROGRESS_STYLES + SOCIAL_STYLES + FONT_STYLES; // phân vai font đè sau cùng
// vùng phải luôn thấy trọn khi phóng lấp cửa sổ (các toà nhà ở sảnh). Màn tải dùng chung để lúc khói tan không lệch tỉ lệ
const HUB_SAFE = { w: 1160, h: 640 };
const MIN_LOADING = 1200; // ms: không để màn tải chớp qua
const SCENE_WAIT = 1500;  // ms: chờ cảnh màn tải chạy êm rồi mới bắt đầu việc nặng, quá lâu thì thôi không chờ
const SLOW_AFTER = 4000;  // ms: quá lâu thì báo máy chủ đang khởi động (Render ngủ)

/** Nạp hình, phông chữ, dựng đảo. Trả tiến độ 0..1 và lỗi nếu có */
function useAssets(sceneUp) {
  const [state, setState] = useState({ done: 0, total: 4, error: "", label: "Đang tải phông chữ…" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!sceneUp) return;
    let alive = true;
    const step = (label, fn) => async () => {
      if (!alive) return;
      setState(s => ({ ...s, label }));
      await fn();
      if (alive) setState(s => ({ ...s, done: s.done + 1 }));
    };
    const built = prebuild(["hub", ...MAP_IDS]); // luồng nền dựng song song, từng bước dưới chỉ chờ rồi nhận
    const steps = [
      step("Đang tải phông chữ…", () => Promise.race([loadAllFonts(), new Promise(r => setTimeout(r, 3000))]).catch(() => {})),
      step("Đang tải máy bay…", () => Promise.all([loadSprites(), loadEpics()])),
      step("Đang dựng đảo…", async () => { await built.hub; prepareHub(); }),
      // mới: vẽ thử mỗi bản đồ trận một lần lên canvas phụ → nền, sóng biển, ánh nước... dựng sẵn hết
      // (mỗi bản đồ một nhịp cho trình duyệt thở) → vào trận không bị giật khung đầu
      step("Đang dựng bản đồ…", async () => {
        const [, g] = makeCanvas(W, H);
        const rest = () => new Promise(r => setTimeout(r, 16));
        for (const id of MAP_IDS) {
          await built[id];
          await rest();
          drawMap(g, getMap(id), 0, false);
          for (const v of getMap(id).vents ?? []) { await rest(); warmVents({ vents: [v] }); }
        }
        await loadBosses();
        warmBosses();
      }),
    ];
    (async () => {
      try { for (const s of steps) await s(); }
      catch { if (alive) setState(s => ({ ...s, error: "Không tải được hình ảnh của game. Kiểm tra mạng rồi thử lại." })); }
    })();
    return () => { alive = false; };
  }, [attempt, sceneUp]);
  const retry = () => { setState({ done: 0, total: 4, error: "", label: "" }); setAttempt(n => n + 1); };
  return { ...state, retry };
}

export default function SkyWarShell() {
  const [smoke, setSmoke] = useState(false); // màn khói nối màn tải với màn sau
  const [barFull, setBarFull] = useState(false); // tải đủ 100% và khói đã phủ kín
  useGameStyles("skywar-styles", STYLES);
  // người chọn giảm chuyển động: đổi màn thẳng, không khói
  const onFull = () => (prefersReducedMotion() ? setBarFull(true) : setSmoke(true));
  return (
    <>
      <Screens barFull={barFull} onFull={onFull} />
      {smoke && <SmokeCurtain safe={HUB_SAFE} onCovered={() => setBarFull(true)} onDone={() => setSmoke(false)} />}
    </>
  );
}

function Screens({ barFull, onFull }) {
  const auth = useAuth();
  const [sceneUp, setSceneUp] = useState(false);
  const assets = useAssets(sceneUp);
  const [minDone, setMinDone] = useState(false);
  const [slow, setSlow] = useState(false);
  const [place, setPlace] = useState({ screen: "hub" }); // { screen: "hub" | "custom" | "practice" | "tutorial" | "expedition" | "shop" | "hangar" | "wheel", joinCode? }

  useEffect(() => {
    const a = setTimeout(() => setMinDone(true), MIN_LOADING);
    const b = setTimeout(() => setSlow(true), SLOW_AFTER);
    const c = setTimeout(() => setSceneUp(true), SCENE_WAIT);
    return () => { clearTimeout(a); clearTimeout(b); clearTimeout(c); };
  }, []);

  const assetsReady = assets.done >= assets.total;
  const ready = assetsReady && auth.ready && minDone && !auth.serverError;
  const loading = !ready || !barFull;

  /* Nhạc chủ đề ở màn đăng nhập / sảnh; vào phòng thì SkyWarApp tự lo */
  const atHub = !loading && place.screen === "hub";
  useEffect(() => { if (atHub || (!loading && !auth.user)) playMusic({ track: "title" }); }, [atHub, loading, auth.user]);
  useEffect(() => () => playMusic(null), []);

  /* Về sảnh thì lấy lại thành tích mới */
  const { refresh, user } = auth;
  useEffect(() => { if (atHub && user) refresh(); }, [atHub]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    const raw = (assets.done + (auth.ready && !auth.serverError ? 1 : 0)) / (assets.total + 1);
    const progress = ready ? 1 : Math.min(raw, 0.95);
    const error = assets.error || (auth.serverError ? "Chưa kết nối được máy chủ game. Kiểm tra mạng hoặc thử lại sau ít phút." : "");
    return (
      <Stage label="Đang tải Sky War" bg="#3b2430" safe={HUB_SAFE}>
        <LoadingScreen progress={progress} slow={slow && !error && assetsReady && !auth.ready} error={error}
          status={assetsReady ? "Đang kết nối máy chủ…" : assets.label}
          onRetry={() => { if (assets.error) assets.retry(); if (auth.serverError) auth.retry(); }}
          onScene={() => setSceneUp(true)} onFull={onFull} />
      </Stage>
    );
  }

  if (!auth.user) {
    if (!auth.accountsOn) {
      return (
        <Stage label="Sky War">
          <LoadingScreen progress={1} error="Máy chủ chưa bật tài khoản nên chưa vào được game." onRetry={auth.retry} />
        </Stage>
      );
    }
    return <Stage bg="#43758c" label="Đăng nhập Sky War" safe={HUB_SAFE}><LoginScreen /></Stage>;
  }
  if (auth.newRecovery) return <Stage bg="#43758c" label="Lưu mã khôi phục" safe={HUB_SAFE}><RecoveryScreen /></Stage>;
  if (auth.needsPilot) return <Stage bg="#43758c" label="Tạo phi công" safe={HUB_SAFE}><PilotSetup onCreate={() => setPlace({ screen: "tutorial" })} /></Stage>;

  /* bấm "Vào" ở lời mời của bạn: sang màn ghép trận vào tổ của bạn, hoặc khu ải vào phòng ải */
  const accept = inv => setPlace(inv.kind === "party" ? { screen: "queue", partyCode: inv.code, n: Date.now() } : inv.kind === "room" ? { screen: "custom", joinCode: inv.code } : { screen: "expedition", coopCode: inv.code, n: Date.now() });
  return <SocialProvider onAcceptInvite={accept}>{screen(place, setPlace)}</SocialProvider>;
}

function screen(place, setPlace) {
  const toHub = () => setPlace({ screen: "hub" });
  if (place.screen === "expedition") return <ExpeditionApp key={place.n ?? 0} coopCode={place.coopCode} onExit={toHub} />;
  if (place.screen === "shop") return <Stage bg="#262c42" label="Cửa hàng"><ShopScreen onExit={toHub} onBay={() => setPlace({ screen: "hangar", tab: "helper" })} /><SocialLayer /></Stage>;
  if (place.screen === "wheel") return <Stage bg="#262c42" label="Vòng nâng cấp"><WheelScreen onExit={toHub} /><SocialLayer /></Stage>;
  if (place.screen === "guild") return <Stage bg="#262c42" label="Bang hội"><GuildScreen onExit={toHub} /></Stage>;
  if (place.screen === "hangar") return <Stage bg="#262c42" label="Xưởng máy bay"><HangarScreen key={place.tab ?? "plane"} tab={place.tab} onExit={toHub} /></Stage>;
  if (place.screen === "queue" || place.screen === "rank") {
    return (
      <QueueScreen key={place.n ?? place.screen} ranked={place.screen === "rank"} partyCode={place.partyCode} onExit={toHub}
        onMatched={room => setPlace({ screen: "custom", joinCode: room, back: place.screen })} />
    );
  }
  if (place.screen === "custom" || place.screen === "practice" || place.screen === "tutorial") {
    return (
      <SkyWarApp key={`${place.screen}-${place.joinCode ?? ""}`} practice={place.screen !== "custom"} tutorial={place.screen === "tutorial"} joinCode={place.joinCode} onGo={setPlace}
        onExit={() => setPlace({ screen: place.back ?? "hub" })} />
    );
  }
  return <Stage bg={SEA} label="Sảnh Sky War" safe={HUB_SAFE}><HubScreen onGo={setPlace} /></Stage>;
}
