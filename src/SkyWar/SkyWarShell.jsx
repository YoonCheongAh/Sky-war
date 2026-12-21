/* ─────────────────────────────────────────────
   Khung chính của Sky War:
     màn tải → đăng nhập → tạo phi công (lần đầu) → sảnh đảo → các khu (phòng, phòng tập)
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useGameStyles } from "../shared/gameUi";
import { loadSprites } from "./skyWarSprites";
import { playMusic } from "./skyWarMusic";
import { GAME_STYLES } from "./skyWarStyles";
import { THEME_STYLES } from "./skyWarTheme";
import { ACCOUNT_STYLES } from "./accountStyles";
import { HUB_STYLES } from "./hub/hubStyles";
import { prepareHub } from "./hub/hubArt";
import { SEA } from "./hub/hubMap";
import Stage from "./hub/Stage";
import LoadingScreen from "./hub/LoadingScreen";
import LoginScreen from "./hub/LoginScreen";
import PilotSetup from "./hub/PilotSetup";
import HubScreen from "./hub/HubScreen";
import SkyWarApp from "./SkyWarApp";

const STYLES = THEME_STYLES + GAME_STYLES + ACCOUNT_STYLES + HUB_STYLES;
const MIN_LOADING = 1200; // ms: không để màn tải chớp qua
const SLOW_AFTER = 4000;  // ms: quá lâu thì báo máy chủ đang khởi động (Render ngủ)

/** Nạp hình, phông chữ, dựng đảo. Trả tiến độ 0..1 và lỗi nếu có */
function useAssets() {
  const [state, setState] = useState({ done: 0, total: 3, error: "", label: "Đang tải phông chữ…" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const step = (label, fn) => async () => {
      if (!alive) return;
      setState(s => ({ ...s, label }));
      await fn();
      if (alive) setState(s => ({ ...s, done: s.done + 1 }));
    };
    const steps = [
      step("Đang tải phông chữ…", () => Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 3000))])),
      step("Đang tải máy bay…", loadSprites),
      step("Đang dựng đảo…", () => new Promise(r => setTimeout(() => { prepareHub(); r(); }, 30))),
    ];
    (async () => {
      try { for (const s of steps) await s(); }
      catch { if (alive) setState(s => ({ ...s, error: "Không tải được hình ảnh của game. Kiểm tra mạng rồi thử lại." })); }
    })();
    return () => { alive = false; };
  }, [attempt]);
  const retry = () => { setState({ done: 0, total: 3, error: "", label: "" }); setAttempt(n => n + 1); };
  return { ...state, retry };
}

export default function SkyWarShell() {
  const auth = useAuth();
  const assets = useAssets();
  const [minDone, setMinDone] = useState(false);
  const [slow, setSlow] = useState(false);
  const [place, setPlace] = useState({ screen: "hub" }); // { screen: "hub" | "custom" | "practice", joinCode? }
  useGameStyles("skywar-styles", STYLES);

  useEffect(() => {
    const a = setTimeout(() => setMinDone(true), MIN_LOADING);
    const b = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  const assetsReady = assets.done >= assets.total;
  const loading = !assetsReady || !auth.ready || !minDone || auth.serverError;

  /* Nhạc chủ đề ở màn đăng nhập / sảnh; vào phòng thì SkyWarApp tự lo */
  const atHub = !loading && place.screen === "hub";
  useEffect(() => { if (atHub || (!loading && !auth.user)) playMusic({ track: "title" }); }, [atHub, loading, auth.user]);
  useEffect(() => () => playMusic(null), []);

  /* Về sảnh thì lấy lại thành tích mới */
  const { refresh, user } = auth;
  useEffect(() => { if (atHub && user) refresh(); }, [atHub]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    const progress = (assets.done + (auth.ready && !auth.serverError ? 1 : 0)) / (assets.total + 1);
    const error = assets.error || (auth.serverError ? "Chưa kết nối được máy chủ game. Kiểm tra mạng hoặc thử lại sau ít phút." : "");
    return (
      <Stage label="Đang tải Sky War">
        <LoadingScreen progress={progress} slow={slow && !error && assetsReady && !auth.ready} error={error}
          status={assetsReady ? "Đang kết nối máy chủ…" : assets.label}
          onRetry={() => { if (assets.error) assets.retry(); if (auth.serverError) auth.retry(); }} />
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
    return <Stage bg={SEA} label="Đăng nhập Sky War"><LoginScreen /></Stage>;
  }
  if (auth.needsPilot) return <Stage bg={SEA} label="Tạo phi công"><PilotSetup /></Stage>;

  if (place.screen === "custom" || place.screen === "practice") {
    return (
      <SkyWarApp key={`${place.screen}-${place.joinCode ?? ""}`} practice={place.screen === "practice"} joinCode={place.joinCode}
        onExit={() => setPlace({ screen: "hub" })} />
    );
  }
  return <Stage bg={SEA} label="Sảnh Sky War"><HubScreen onGo={setPlace} /></Stage>;
}
