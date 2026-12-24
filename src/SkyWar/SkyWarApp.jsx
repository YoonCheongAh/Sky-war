import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { loadSavedCfg, loadShipLocal } from "./skyWarConfig";
import { createSkyRoom, joinSkyRoom, listenSkyMeta, leaveSkyRoom, holdSkyRoom } from "./skyWarService";
import SkyWarGame from "./SkyWarGame";
import Stage from "./hub/Stage";
import { MATCH_SAFE } from "./matchSafe";
import { gearOf } from "./skyWarHangar";
import { SEA } from "./hub/hubMap";
import RoomScreen from "./room/RoomScreen";
import { playMusic } from "./skyWarMusic";
import { TutorialEnd } from "./tutorial/TutorialCard";

/**
 * Phòng tuỳ chọn (tạo mới hoặc vào bằng mã) và phòng tập.
 * Sảnh đảo (SkyWarShell) mở màn này; rời phòng thì gọi onExit để về sảnh.
 */
export default function SkyWarApp({ onExit, joinCode = "", practice = false, tutorial = false, onGo }) {
  const { displayName, avatar, isLoggedIn, refresh, user, finishTutorial } = useAuth();
  const [tutEnd, setTutEnd] = useState(null); // bài học bay xong: { res: null | { gold } | { error } }
  const [roomId, setRoomId] = useState("");
  const [myRole, setMyRole] = useState("");
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /* Hết trận → lấy lại thành tích tài khoản (máy chủ vừa cộng) */
  const matchOver = meta?.sky?.phase === "matchEnd";
  const pvpIn = !!meta?.sky?.pvp?.rewards?.[myRole];
  useEffect(() => { if (pvpIn) refresh(); }, [pvpIn, refresh]);
  const rankIn = !!meta?.sky?.rank?.res?.[myRole];
  useEffect(() => { if (rankIn) refresh(); }, [rankIn, refresh]);
  useEffect(() => {
    if (!isLoggedIn || !matchOver) return;
    const t = setTimeout(refresh, 1500);
    return () => clearTimeout(t);
  }, [matchOver, isLoggedIn, refresh]);

  /* ── Nhạc nền: ở phòng chờ; trong trận thì SkyWarGame chọn theo bản đồ ── */
  const inGame = practice || (meta?.status === "playing" && !!meta.sky);
  useEffect(() => { if (!inGame) playMusic({ track: "title" }); }, [inGame]);

  /* ── Nghe phòng ── */
  useEffect(() => {
    if (!roomId) return;
    return listenSkyMeta(roomId, setMeta);
  }, [roomId]);

  /* ── Rời phòng → nhả ghế. Mất mạng thì máy chủ tự đánh dấu offline, nối lại được trả đúng ghế ── */
  useEffect(() => {
    if (!roomId || !myRole) return;
    holdSkyRoom();
    return () => { leaveSkyRoom(roomId); };
  }, [roomId, myRole]);

  /* ── Vào là tạo phòng (hoặc vào bằng mã) ngay, chỉ một lần ── */
  const started = useRef(false);
  const gone = useRef(false); // đã bấm về sảnh trong lúc chờ tạo phòng
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  useEffect(() => {
    if (practice || started.current) return;
    started.current = true;
    setBusy(true);
    const opts = { avatar, ship: loadShipLocal() };
    const go = joinCode
      ? joinSkyRoom(joinCode, displayName, opts).then(role => [joinCode, role])
      : createSkyRoom(displayName, { ...opts, cfg: loadSavedCfg() }).then(id => [id, "player1"]);
    go.then(([id, role]) => { if (gone.current) { leaveSkyRoom(id); return; } setMeta(null); setRoomId(id); setMyRole(role); })
      .catch(e => setError(e?.message || (joinCode ? "Không vào được phòng — thử lại." : "Không tạo được phòng — thử lại.")))
      .finally(() => setBusy(false));
  }, [practice, joinCode, displayName, avatar]);

  const handleLeave = () => {
    // cleanup của effect phía trên sẽ gọi leaveSkyRoom
    setRoomId(""); setMyRole(""); setMeta(null);
    onExit?.();
  };

  const claimTutorial = () => {
    setTutEnd({ res: null });
    finishTutorial().then(gold => setTutEnd({ res: { gold } }), e => setTutEnd({ res: { error: e.message } }));
  };

  /* ════════ Phòng tập (offline, không cần phòng) ════════ */
  if (practice) {
    const me = { name: displayName || "Bạn", avatar, online: true, ship: loadShipLocal(), gear: gearOf(user) };
    return (
      // đổi: trận đấu nằm trong khung 1280×720 như sảnh và phòng chờ (trước là trang cuộn, canvas co nhỏ)
      <Stage bg="#12142a" label={tutorial ? "Bài học bay" : "Phòng tập"} safe={MATCH_SAFE}>
        <SkyWarGame practice myRole="player1" meta={{ players: { player1: me } }} onLeave={() => onExit?.()} onTutorial={() => onGo?.({ screen: "tutorial" })}
          tutorial={tutorial ? { onDone: claimTutorial, end: tutEnd && <TutorialEnd res={tutEnd.res} onRetry={claimTutorial} onGo={screen => onGo?.({ screen })} /> } : null} />
      </Stage>
    );
  }

  if (!roomId) {
    return (
      <Stage bg="#262c42" label="Phòng">
        <div className="sw-room-wait">
          {error
            ? <p className="sw-load-err" role="alert">{error}</p>
            : <p role="status">{busy && joinCode ? `Đang vào phòng ${joinCode}…` : "Đang tạo phòng…"}</p>}
          <button className="sw-btn" onClick={() => onExit?.()}>Về sảnh</button>
        </div>
      </Stage>
    );
  }

  if (!meta) return <Stage bg={SEA} label="Phòng"><div className="sw-room-wait">Đang kết nối phòng…</div></Stage>;

  const players = meta.players || {};

  /* Ghế của mình bị dọn (vd. bị đánh dấu offline rồi chủ phòng về phòng chờ) */
  if (!players[myRole]) {
    return (
      <Stage bg={SEA} label="Phòng">
        <div className="sw-room-wait">
          <p className="sw-load-err" role="alert">Bạn không còn trong phòng {roomId} (mất kết nối quá lâu).</p>
          <button className="sw-btn" onClick={handleLeave}>Về sảnh</button>
        </div>
      </Stage>
    );
  }

  /* ════════ Trong trận ════════ */
  if (meta.status === "playing" && meta.sky) {
    return (
      <Stage bg="#12142a" label={`Trận đấu, phòng ${roomId}`} safe={MATCH_SAFE}>
        <SkyWarGame roomId={roomId} myRole={myRole} meta={meta} onLeave={handleLeave} />
      </Stage>
    );
  }

  /* ════════ Phòng chờ ════════ */
  return (
    <Stage bg="#262c42" label={`Phòng ${roomId}`}>
      <RoomScreen roomId={roomId} myRole={myRole} meta={meta} onLeave={handleLeave} />
    </Stage>
  );
}
