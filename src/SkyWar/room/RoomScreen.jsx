/* ─────────────────────────────────────────────
   Phòng chờ (phòng tuỳ chọn), đặt trong khung 1280×720:
     trái   — tổ bay: các ghế (đấu đơn 2×2, chia phe 2 cột)
     giữa   — bản đồ + luật trận (chủ phòng chỉnh)
     phải   — máy bay của bạn
     dưới   — trạng thái, nút CẤT CÁNH
───────────────────────────────────────────── */
import { useState } from "react";
import { SLOTS, TEAM_IDS, TEAM_MAX, COLOR_IDS, colorOf, teamInfo, onlineRoles, assignShips, lookOfShip, teamOf, shipName, kindOf, startProblem } from "../skyWarTeams";
import { DEFAULT_CFG, resetCfg, saveCfgLocal, saveShipLocal } from "../skyWarConfig";
import { MAPS } from "../skyWarMaps";
import { startMatch, setCfgField, setCfgAll, pickShip, setTeam, setTeamColor, randomTeams, setRoomOpen, MAX_PLAYERS } from "../skyWarService";
import SkyWarSettings from "../SkyWarSettings";
import PlanePicker from "../PlanePicker";
import MusicButton from "../MusicButton";
import { MapArt, CrownIcon } from "../SkyWarArt";
import UserAvatar from "../../components/UserAvatar";
import { ControlsHelp } from "./ControlsHelp";
import { useSocial } from "../social/SocialContext";
import SocialLayer from "../social/SocialLayer";
import ChatBox from "../social/ChatBox";
import Modal from "../hub/Modal";
import CosmeticBay, { ShipLook } from "../shop/CosmeticBay";

/** Luật có khác mặc định không (phòng đổi luật thì sau này không tính EXP / vàng) */
const customRules = cfg => Object.keys(DEFAULT_CFG).some(k => !["map", "mode", "colorL", "colorR"].includes(k) && cfg[k] !== DEFAULT_CFG[k]);


function Slot({ p, me, host, ship, compact, onInvite }) {
  if (!p) {
    return (
      <li className={`sw-bay empty${compact ? " compact" : ""}`}>
        <span className="sw-bay-empty">TRỐNG</span>
        <button type="button" className="sw-btn sw-btn-sm" onClick={onInvite}>+ Mời bạn</button>
      </li>
    );
  }
  const look = lookOfShip(ship);
  return (
    <li className={`sw-bay${me ? " me" : ""}${compact ? " compact" : ""}${p.online === false ? " off" : ""}`} style={{ "--pc": look.body }}>
      <div className="sw-bay-head">
        <UserAvatar className="sw-bay-av" name={p.name} avatar={p.avatar} />
        <div className="sw-bay-who">
          <b title={p.name}>{p.name}</b>
          <span><em className="sw-lv">Lv {p.level ?? 1}</em>{me ? " · Bạn" : ""}</span>
        </div>
        {host && <span className="sw-bay-host" title="Chủ phòng"><CrownIcon /></span>}
      </div>
      <div className="sw-bay-plane">
        <ShipLook ship={ship} gear={p.gear} scale={compact ? 1.5 : 2.5} />
        <span className="sw-bay-kind">{p.online === false ? "Mất kết nối" : kindOf(ship).name}</span>
      </div>
      <span className="sw-sr">{shipName(ship)}{me ? ", là bạn" : ""}{host ? ", chủ phòng" : ""}</span>
    </li>
  );
}

export default function RoomScreen({ roomId, myRole, meta, onLeave }) {
  const social = useSocial();
  const [chat, setChat] = useState(false);
  const [fresh, setFresh] = useState(false); // có tin mới lúc khung chat đang đóng
  const [modal, setModal] = useState(null); // null | "rules" | "plane" | "help" | "cos"
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const players = meta.players || {};
  const cfg = meta.cfg;
  const online = onlineRoles(players);
  const host = online[0];
  const isHost = host === myRole;
  const problem = startProblem(players, cfg);
  const isTeam = cfg.mode === "team";
  const ships = assignShips(players, cfg);
  const map = MAPS[cfg.map];
  const custom = customRules(cfg);

  const changeCfg = (key, value) => {
    setCfgField(roomId, key, value);
    saveCfgLocal({ ...cfg, [key]: value });
  };
  const copy = () => {
    navigator.clipboard?.writeText(roomId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const start = async () => {
    setBusy(true);
    try { await startMatch(roomId, players, cfg); } finally { setBusy(false); }
  };
  const slot = (r, compact) => <Slot key={r} p={players[r]} me={r === myRole} host={r === host} ship={ships[r]} compact={compact} onInvite={() => social?.openFriends()} />;
  const mine = ships[myRole];

  return (
    <div className="sw-room">
      <header className="sw-room-top">
        <button className="sw-btn sw-btn-sm" onClick={onLeave}>← Rời phòng</button>
        <div className="sw-room-title sw-panel"><span>PHÒNG TUỲ CHỌN</span></div>
        <button className="sw-room-code sw-panel" onClick={copy} aria-label={`Mã phòng ${roomId.split("").join(" ")}. Bấm để sao chép`}>
          <span>MÃ</span><strong>{roomId}</strong><small aria-live="polite">{copied ? "Đã chép!" : "Bấm để chép"}</small>
        </button>
        <span className="sw-room-count">{online.length}/{MAX_PLAYERS} phi công</span>
        <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={online.length >= MAX_PLAYERS} onClick={() => social?.openFriends()}>Mời bạn</button>
        <button className={`sw-btn sw-btn-sm sw-room-chatbtn${chat ? " on" : ""}`} onClick={() => { setChat(v => !v); setFresh(false); }} aria-expanded={chat}
          aria-label={fresh ? "Chat, có tin mới" : "Chat"}>Chat{fresh && <em className="sw-badge" aria-hidden="true">!</em>}</button>
        <button className="sw-btn sw-btn-sm" onClick={() => setModal("help")}>Cách chơi</button>
        <MusicButton />
      </header>

      {/* ── Tổ bay ── */}
      <section className="sw-room-crew sw-panel" aria-label="Tổ bay">
        <h2 className="sw-room-h">TỔ BAY</h2>
        {isTeam ? (
          <div className="sw-crew-teams">
            {TEAM_IDS.map(id => {
              const members = SLOTS.filter(r => players[r] && teamOf(players, r) === id);
              const info = teamInfo(cfg, id);
              const mineTeam = teamOf(players, myRole) === id;
              return (
                <div key={id} className="sw-crew-team" style={{ "--tc": info.body }}>
                  <div className="sw-crew-team-h">
                    <b>{info.name}</b><span>{members.length}/{TEAM_MAX}</span>
                    {!mineTeam && <button className="sw-btn sw-btn-xs" disabled={members.length >= TEAM_MAX} onClick={() => setTeam(roomId, myRole, id, cfg)}>{members.length >= TEAM_MAX ? "Đủ người" : "Sang phe"}</button>}
                  </div>
                  <ul className="sw-bays team">
                    {members.map(r => slot(r, true))}
                    {members.length < TEAM_MAX && <Slot compact onInvite={() => social?.openFriends()} />}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <ul className="sw-bays">{SLOTS.map(r => slot(r, false))}</ul>
        )}
      </section>

      {/* ── Bản đồ + luật ── */}
      <section className="sw-room-mid sw-panel" aria-label="Bản đồ và luật">
        <h2 className="sw-room-h">BẢN ĐỒ</h2>
        <div className="sw-room-map">
          <MapArt ids={map ? [cfg.map] : Object.keys(MAPS)} />
          {!map && <span className="sw-map-q">?</span>}
          <b>{map ? map.name : "Ngẫu nhiên"}</b>
        </div>
        <div className="sw-room-modes" role="radiogroup" aria-label="Chế độ chơi">
          {[["solo", "Đấu đơn"], ["team", "Chia phe"]].map(([id, label]) => (
            <button key={id} type="button" role="radio" className="sw-btn sw-btn-sm" aria-checked={cfg.mode === id}
              disabled={!isHost && cfg.mode !== id} onClick={() => isHost && changeCfg("mode", id)}>{label}</button>
          ))}
        </div>
        <ul className="sw-room-rules">
          <li><span>Thắng</span><b>{cfg.wins} ván</b></li>
          <li><span>Máu</span><b>{cfg.hp}</b></li>
          <li><span>Đạn đầu ván</span><b>{cfg.ammoStart} viên</b></li>
          <li><span>Bo thu sau</span><b>{cfg.zoneAfter ? `${Math.round(cfg.zoneAfter / 6) / 10} phút` : "Tắt"}</b></li>
        </ul>
        {custom && <p className="sw-room-custom">Luật đã chỉnh so với mặc định.</p>}
        <button className="sw-btn sw-btn-block" onClick={() => setModal("rules")}>{isHost ? "Chỉnh bản đồ & luật" : "Xem luật chi tiết"}</button>
        {isTeam && isHost && <button className="sw-btn sw-btn-block sw-btn-sm" disabled={online.length < 2} onClick={() => randomTeams(roomId)}>Chia phe ngẫu nhiên</button>}
        {isHost && !meta.mm && (
          <label className="sw-room-open">
            <input type="checkbox" checked={meta.open !== false} onChange={e => setRoomOpen(e.target.checked)} />
            Hiện trong Danh sách phòng
          </label>
        )}
      </section>

      {/* ── Máy bay của mình ── */}
      <section className="sw-room-plane sw-panel" aria-label="Máy bay của bạn">
        <h2 className="sw-room-h">MÁY BAY</h2>
        <div className="sw-room-jet" style={{ "--pc": lookOfShip(mine).body }}>
          <ShipLook ship={mine} gear={players[myRole]?.gear} scale={4} />
        </div>
        <b className="sw-room-jet-name">{shipName(mine)}</b>
        <p className="sw-room-jet-note">{cfg.classes ? kindOf(mine).note : "Trận này mọi máy bay như nhau."}</p>
        {isTeam && (
          <div className="sw-colors" role="radiogroup" aria-label="Màu phe của bạn">
            {COLOR_IDS.map(c => {
              const myTeam = teamOf(players, myRole), info = teamInfo(cfg, myTeam);
              const rival = teamInfo(cfg, TEAM_IDS.find(x => x !== myTeam));
              const on = info.color === c, taken = rival.color === c, label = colorOf(c).label;
              return (
                <button key={c} type="button" role="radio" aria-checked={on} disabled={taken} style={{ "--pc": colorOf(c).body }}
                  className={`sw-color${on ? " on" : ""}${taken ? " taken" : ""}`} aria-label={taken ? `${label}, phe kia đang dùng` : label}
                  onClick={() => { if (!on) setTeamColor(roomId, myTeam, c); }} />
              );
            })}
          </div>
        )}
        <div className="sw-room-jet-btns">
          <button className="sw-btn" onClick={() => setModal("plane")}>Đổi máy bay</button>
          <button className="sw-btn" onClick={() => setModal("cos")} title="Đổi sơn và vệt bay (chỉ đồ đã mua)">Trang phục</button>
        </div>
      </section>

      {/* ── Dưới ── */}
      <footer className="sw-room-bot">
        <p className="sw-room-status sw-panel" role="status">
          {problem ?? (isHost ? "Đủ người rồi! Bấm CẤT CÁNH để bắt đầu." : `Chờ ${players[host]?.name ?? "chủ phòng"} bắt đầu…`)}
        </p>
        {isHost
          ? <button className="sw-takeoff" disabled={!!problem || busy} onClick={start}>CẤT CÁNH</button>
          : <div className="sw-takeoff wait" aria-hidden="true">CHỜ LỆNH</div>}
      </footer>

      {/* luôn gắn để không lỡ tin khi đang đóng; chỉ ẩn đi */}
      <div className="sw-room-chat sw-panel" hidden={!chat}>
        <ChatBox ch="room" onNew={() => { if (!chat) setFresh(true); }} />
      </div>
      {modal === "rules" && (
        <Modal title="Bản đồ và luật" wide onClose={() => setModal(null)}>
          <SkyWarSettings cfg={cfg} onChange={isHost ? changeCfg : null}
            onReset={() => { const c = resetCfg(cfg); setCfgAll(roomId, c); saveCfgLocal(c); }}
            note={isHost ? "Bạn là chủ phòng: chỉnh tự do trước khi cất cánh. Phòng tuỳ chọn không có thưởng vàng / EXP (chỉ Ghép tự do mới có)." : `Chỉ ${players[host]?.name ?? "chủ phòng"} được chỉnh.`} />
        </Modal>
      )}
      {modal === "plane" && (
        <Modal title="Chọn máy bay" wide onClose={() => setModal(null)}>
          <PlanePicker players={players} role={myRole} cfg={cfg} onPick={s => { saveShipLocal(s); pickShip(roomId, myRole, s, cfg); }} />
        </Modal>
      )}
      {modal === "cos" && (
        <Modal title="Trang phục" wide className="sw-wear-modal" onClose={() => setModal(null)}>
          <h2 className="sw-room-h">Trang phục</h2>
          <CosmeticBay quick ship={mine} />
        </Modal>
      )}
      {modal === "help" && (
        <Modal title="Cách chơi" wide onClose={() => setModal(null)}>
          <h2>Cách chơi</h2>
          <ControlsHelp />
        </Modal>
      )}
      <SocialLayer invite="room" />
    </div>
  );
}
