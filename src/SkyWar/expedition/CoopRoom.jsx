/* ─────────────────────────────────────────────
   Ải viễn chinh đánh cùng nhau: phòng chờ (mã phòng, tối đa 3 người) → trận (máy chủ chạy quái) → kết quả.
   Cả nhóm phải đã mở ải; người đã qua ải nhận thưởng mức chơi lại. Luật ở server/src/coop.js.
───────────────────────────────────────────── */
import useEscExit from "../useEscExit";
import { useEffect, useState } from "react";
import { useSocial } from "../social/SocialContext";
import SocialLayer from "../social/SocialLayer";
import { QuestGain } from "../MatchMvp";
import ChatBox from "../social/ChatBox";
import { useAuth } from "../../auth/AuthContext";
import Stage from "../hub/Stage";
import { SEA } from "../hub/hubMap";
import SkyWarGame from "../SkyWarGame";
import PixelSprite from "../PixelSprite";
import Modal from "../hub/Modal";
import { WheelDropRow, WheelGot } from "./WheelLoot";
import CosmeticBay, { ShipLook, SkinDropRow, SkinGot } from "../shop/CosmeticBay";
import UserAvatar from "../../components/UserAvatar";
import { TrophyIcon } from "../SkyWarArt";
import { MATCH_SAFE } from "../matchSafe";
import { playMusic } from "../skyWarMusic";
import { saveShipLocal } from "../skyWarConfig";
import { SLOTS, onlineRoles, KINDS, assignShips } from "../skyWarTeams";
import { helperOf } from "../skyWarHelpers";
import { cleanGear, activeHelpers, planeLvOf } from "../skyWarHangar";
import {
  STAGES, COOP_MAX, stageOf, stageLabel, stageReward, canPlay, coopWaves, lootPreview, REPLAY_CAP, hasBoss, trapText,
} from "../skyWarExpedition";
import {
  listenSkyMeta, leaveSkyRoom, holdSkyRoom, setExpStage, pickShip, startCoop, voteRematch, voteNext, backToLobby,
} from "../skyWarService";
import { HelperFace, Scrap, Shard, Wallet } from "../shop/HelperArt";
import { BitIcon } from "../SkyWarArt";
import { FoeIcon, StageThreat } from "./FoeIcon";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const Coin = ({ size = 3 }) => <BitIcon rows={COIN} size={size} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;
const vn = n => n.toLocaleString("vi-VN");
const mmss = ms => { const n = Math.round(ms / 1000); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
const SEATS = SLOTS.slice(0, COOP_MAX);

/** Một ghế trong phòng: người chơi + máy bay + trợ thủ bay theo */
function Seat({ p, ship, me, host, roomId, onInvite }) {
  if (!p) {
    return (
      <div className="sw-coop-seat empty">
        <button type="button" className="sw-btn sw-btn-sm" onClick={onInvite}>+ Mời bạn</button>
        <small>hoặc gửi mã <b className="sw-code">{roomId}</b> cho bạn</small>
      </div>
    );
  }
  const gear = cleanGear(p.gear);
  const lv = planeLvOf(gear, ship);
  const helpers = activeHelpers(gear, ship);
  return (
    <div className={`sw-coop-seat${me ? " me" : ""}${p.online === false ? " off" : ""}`}>
      <div className="sw-coop-who">
        <UserAvatar className="sw-coop-av" name={p.name} avatar={p.avatar} />
        <div>
          <b>{p.name}{me ? " (bạn)" : ""}</b>
          <span>Lv <span className="sw-num">{p.level ?? 1}</span>{host ? " · Chủ phòng" : ""}{p.online === false ? " · mất kết nối" : ""}</span>
        </div>
      </div>
      <div className="sw-coop-plane">
        <ShipLook ship={ship} gear={p.gear} scale={2} />
        <span>{KINDS[Math.floor(ship / 4)]?.name} <b className="sw-num">Lv{lv}</b></span>
      </div>
      <div className="sw-coop-helpers" aria-label="Trợ thủ bay theo">
        {helpers.length ? helpers.map(h => <HelperFace key={h.id} helper={helperOf(h.id)} lv={h.lv} size={36} />) : <small>Chưa có trợ thủ bay theo</small>}
      </div>
      <small className="sw-coop-cl">Đã qua <span className="sw-num">{p.cl ?? 0}</span>/{STAGES.length} ải</small>
    </div>
  );
}

/** Kết quả ải, hiện đè lên màn trận */
function CoopResult({ sky, players, myRole, isHost, onLeave, roomId }) {
  const r = sky.exp.result;
  const mine = r.rewards?.[myRole];
  const online = onlineRoles(players);
  const pick = sky.again?.[myRole];          // mình chọn gì: true = đánh lại, "next" = ải tiếp theo
  const again = online.filter(x => sky.again?.[x] === true), onward = online.filter(x => sky.again?.[x] === "next");
  const next = r.won ? stageOf(sky.exp.stage + 1) : null;
  const ready = !!next && online.every(x => canPlay(players[x]?.cl ?? 0, next.n)); // thưởng của cả nhóm đã cộng xong
  const names = list => list.map(x => (x === myRole ? "Bạn" : players[x]?.name)).join(", ");
  const waiting = online.filter(x => !sky.again?.[x]);
  const note = again.length && onward.length ? `${names(onward)} muốn sang ải tiếp theo, ${names(again)} muốn chơi lại. Chọn giống nhau mới vào được`
    : again.length || onward.length ? (waiting.length ? `${names(again.length ? again : onward)} đã chọn ${again.length ? "chơi lại" : "ải tiếp theo"}, chờ ${names(waiting).replace(/^Bạn/, "bạn")}` : "Đủ người, bắt đầu!")
      : next ? "Cả nhóm cùng chọn một nút thì vào luôn" : "Cả nhóm cùng bấm chơi lại thì vào lại ải này";
  const [busy, setBusy] = useState(false);
  const act = fn => { setBusy(true); Promise.resolve(fn()).finally(() => setBusy(false)); };
  return (
    <div className="sw-overlay sw-exresult">
      <div className={`sw-card${r.won ? " win" : ""}`} role="dialog" aria-labelledby="sw-coopr-h">
        {r.won && <TrophyIcon />}
        <h2 className="sw-card-title" id="sw-coopr-h">{r.won ? `Cả nhóm qua ải ${stageLabel(sky.exp.stage)}!` : "Cả nhóm đã bị hạ"}</h2>
        <p className="sw-card-sub">{stageOf(sky.exp.stage).name} · {mmss(r.ms)} · hạ {r.kills} máy bay địch{r.won ? "" : " · mảnh nhặt được bị mất"}</p>
        {r.won && (
          <div className="sw-exgot" role="status">
            {!mine ? <span>Đang cộng thưởng…</span>
              : mine.error ? <span className="sw-load-err">{mine.error}</span>
              : mine.capped ? <span>Bạn hết lượt thưởng chơi lại hôm nay ({REPLAY_CAP} lượt).</span> : (
                <>
                  <em>{mine.first ? "Lần đầu qua ải" : "Thưởng chơi lại"}</em>
                  <b><Coin size={4} /> <span className="sw-num">+{vn(mine.gold)}</span></b>
                  <b className="sw-exreward-exp"><span className="sw-num">+{vn(mine.exp)}</span> EXP</b>
                  {mine.scrap > 0 && <b className="sw-exgot-loot"><Scrap size={3} /> <span className="sw-num">+{mine.scrap}</span></b>}
                  {mine.shards > 0 && <b className="sw-exgot-loot shard"><Shard size={3} /> <span className="sw-num">+{mine.shards}</span></b>}
                  <WheelGot r={mine} />
                  {mine.up > 0 && <strong>Lên cấp {mine.level}!</strong>}
                </>
              )}
            <SkinGot id={mine?.skin} />
            <QuestGain q={mine?.q} />
          </div>
        )}
        <p className="sw-card-sub sw-exvote" role="status">
          {note}
        </p>
        <div className="sw-card-actions">
          {next && (
            <button className={`sw-btn${pick === "next" ? "" : " sw-btn-primary"}`} disabled={busy || !ready} aria-pressed={pick === "next"}
              onClick={() => act(() => voteNext(pick !== "next"))}>{pick === "next" ? "Huỷ ải tiếp theo" : "Ải tiếp theo"} ({onward.length}/{online.length})</button>
          )}
          <button className={`sw-btn${next || pick === true ? "" : " sw-btn-primary"}`} disabled={busy} aria-pressed={pick === true} autoFocus={!next}
            onClick={() => act(() => voteRematch(roomId, myRole, pick !== true))}>{pick === true ? "Huỷ chơi lại" : "Chơi lại"} ({again.length}/{online.length})</button>
          {isHost && <button className="sw-btn" disabled={busy} onClick={() => act(() => backToLobby())}>Về phòng chờ</button>}
          <button className="sw-btn sw-btn-ghost" onClick={onLeave}>Rời phòng</button>
        </div>
      </div>
    </div>
  );
}

export default function CoopRoom({ roomId, myRole, onExit }) {
  const { user, refresh } = useAuth();
  const social = useSocial();
  const [meta, setMeta] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cos, setCos] = useState(false); // hộp đổi trang phục nhanh

  useEffect(() => listenSkyMeta(roomId, setMeta), [roomId]);
  useEffect(() => { holdSkyRoom(); return () => leaveSkyRoom(roomId); }, [roomId]);

  const sky = meta?.sky;
  const playing = meta?.status === "playing" && !!sky;
  useEffect(() => { if (!playing) playMusic({ track: "title" }); }, [playing]);
  // hết ải → lấy lại vàng/mảnh tài khoản (máy chủ vừa cộng)
  const rewardIn = !!sky?.exp?.result?.rewards?.[myRole];
  useEffect(() => { if (rewardIn) refresh(); }, [rewardIn, refresh]);
  useEscExit(onExit, !playing);

  if (!meta) return <Stage bg={SEA} label="Phòng ải"><div className="sw-room-wait">Đang vào phòng {roomId}…</div></Stage>;
  if (meta.status === "lost" || !meta.players?.[myRole]) {
    return (
      <Stage bg={SEA} label="Phòng ải">
        <div className="sw-room-wait">
          <p className="sw-load-err" role="alert">Bạn không còn trong phòng {roomId}.</p>
          <button className="sw-btn" onClick={onExit}>Về bản đồ ải</button>
        </div>
      </Stage>
    );
  }

  const players = meta.players;
  const host = onlineRoles(players)[0];
  const isHost = host === myRole;
  const n = meta.exped || 1;

  if (playing) {
    return (
      <Stage bg="#12142a" label={`Ải ${stageLabel(n)} đánh cùng nhau`} safe={MATCH_SAFE}>
        <SkyWarGame roomId={roomId} myRole={myRole} meta={meta} onLeave={onExit} />
        {sky.phase === "matchEnd" && sky.exp?.result && (
          <CoopResult sky={sky} players={players} myRole={myRole} isHost={isHost} onLeave={onExit} roomId={roomId} />
        )}
      </Stage>
    );
  }

  const run = async (fn) => {
    setBusy(true);
    setErr("");
    try { const ok = await fn(); if (ok === false) setErr("Không thực hiện được, thử lại nhé."); }
    catch (e) { setErr(e?.message || "Không thực hiện được, thử lại nhé."); }
    finally { setBusy(false); }
  };
  const copy = () => {
    navigator.clipboard?.writeText(roomId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const online = onlineRoles(players);
  const k = Math.max(1, Math.min(COOP_MAX, online.length));
  const waves = coopWaves(n, k);
  const myCl = players[myRole]?.cl ?? user?.exped?.cleared ?? 0;
  const first = n > myCl;
  const reward = stageReward(n, first);
  const loot = lootPreview(n);
  const openForAll = STAGES.filter(st => online.every(r => canPlay(players[r].cl ?? 0, st.n)));
  const ships = assignShips(players, meta.cfg); // màu trùng thì máy chủ tự đổi lúc xuất kích: hiện đúng chiếc sẽ bay
  const myShip = ships[myRole];

  return (
    <Stage bg={SEA} label={`Phòng ải ${roomId}`}>
      <div className="sw-expedition sw-coop">
        <header className="sw-shop-head">
          <button className="sw-btn sw-btn-sm" onClick={onExit}>← Rời phòng</button>
          <h1 className="sw-title">Đánh ải cùng nhau</h1>
          <button className="sw-room-code sw-panel" onClick={copy} aria-label={`Mã phòng ${roomId.split("").join(" ")}. Bấm để sao chép`}>
            <span>MÃ</span><strong>{roomId}</strong><small aria-live="polite">{copied ? "Đã chép" : "Chép"}</small>
          </button>
          <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={online.length >= COOP_MAX} onClick={() => social?.openFriends()}>Mời bạn</button>
          <Wallet user={user} />
        </header>
        <div className="sw-coop-body">
          <section className="sw-panel sw-coop-stage" aria-labelledby="sw-coop-st">
            <span className="sw-exside-no sw-num">Ải {stageLabel(n)}</span>
            <h2 id="sw-coop-st">{stageOf(n).name}</h2>
            {isHost ? (
              <label className="sw-coop-pick">Chọn ải
                <select value={n} disabled={busy} onChange={e => run(() => setExpStage(Number(e.target.value)))}>
                  {openForAll.map(st => <option key={st.n} value={st.n}>Ải {stageLabel(st.n)} · {st.name}</option>)}
                </select>
              </label>
            ) : <p className="sw-coop-note">Chủ phòng chọn ải. Chỉ chọn được ải cả nhóm đều đã mở.</p>}
            <StageThreat n={n} />
            {trapText(n) && !hasBoss(stageOf(n)) && <p className="sw-coop-note">{trapText(n)}</p>}
            <ol className="sw-waves" aria-label="Các đợt địch">
              {waves.map((w, i) => <li key={i}><span>Đợt {i + 1}</span><span className="sw-waves-foes">{[...w].map((code, j) => <FoeIcon key={j} code={code} />)}</span></li>)}
            </ol>
            <p className="sw-coop-note">{k > 1
              ? `${k} người: số quái như cũ nhưng quái trâu và bắn đau hơn. Bị hạ thì xem tiếp, đồng đội quét sạch đợt là bạn hồi sinh với nửa máu. Cả nhóm bị hạ là thua.`
              : `Đang một mình: quái như ải thường. Có bạn vào thì quái trâu và đau hơn, số lượng không đổi (tối đa ${COOP_MAX} người).`}</p>
            <div className="sw-exreward" aria-label="Phần thưởng của bạn">
              <span className="sw-exreward-tag">{first ? "Thưởng lần đầu" : `Chơi lại · còn ${user?.exped?.replaysLeft ?? REPLAY_CAP}/${REPLAY_CAP} lượt`}</span>
              <b><Coin /> <span className="sw-num">+{vn(reward.gold)}</span></b>
              <b className="sw-exreward-exp"><span className="sw-num">+{vn(reward.exp)}</span> EXP</b>
            </div>
            <ul className="sw-exloot" aria-label="Quái rơi">
              <li className="scrap" title="Mảnh sắt: nâng máy bay" aria-label={`Mảnh sắt: ${loot.scrap.lo}+`}><Scrap size={3} /><b className="sw-num">{loot.scrap.lo}+</b></li>
              <li className="shard" title="Mảnh trợ thủ: nâng trợ thủ" aria-label="Mảnh trợ thủ"><Shard size={3} /><b className="sw-num">{loot.shards.sure ? `${loot.shards.sure}+` : `${loot.shards.chance}%`}</b></li>
              <WheelDropRow loot={loot} />
              <SkinDropRow n={n} user={user} />
            </ul>
          </section>
          <section className="sw-coop-seats" aria-label="Nhóm">
            {SEATS.map(r => <Seat key={r} p={players[r]} ship={ships[r]} me={r === myRole} host={r === host} roomId={roomId} onInvite={() => social?.openFriends()} />)}
            <ChatBox ch="room" className="sw-coop-chat" />
          </section>
          <section className="sw-panel sw-coop-me" aria-label="Máy bay của bạn">
            <h3 className="sw-room-h">Máy bay của bạn</h3>
            <div className="sw-coop-ships" role="radiogroup" aria-label="Chọn máy bay">
              {[0, 1, 2].map(kind => [0, 1, 2, 3].map(c => {
                const sh = c + 4 * kind;
                const taken = Object.entries(ships).some(([r, x]) => r !== myRole && x % 4 === c);
                return (
                  <button key={sh} role="radio" aria-checked={sh === myShip} disabled={busy || taken}
                    className={`sw-coop-ship${sh === myShip ? " on" : ""}`} title={taken ? "Màu này có người chọn rồi" : KINDS[kind].name}
                    onClick={() => run(async () => { const ok = await pickShip(roomId, myRole, sh); if (ok) saveShipLocal(sh); return ok; })}>
                    <PixelSprite sheet="ship" i={sh} scale={1} />
                  </button>
                );
              }))}
            </div>
            <button type="button" className="sw-btn sw-btn-sm" onClick={() => setCos(true)} title="Đổi sơn và vệt bay (chỉ đồ đã mua)">Trang phục</button>
            <p className="sw-coop-note">Mỗi người một màu. Cấp máy bay và trợ thủ lấy theo tài khoản (nâng ở Xưởng / Cửa hàng).</p>
            {err && <div className="sw-errpop"><p className="sw-load-err" role="alert">{err}</p></div>}
            {isHost
              ? <button className="sw-btn sw-btn-primary sw-btn-block" disabled={busy} onClick={() => run(() => startCoop())}>
                {online.length > 1 ? `Xuất kích (${online.length} người)` : "Xuất kích một mình"}
              </button>
              : <p className="sw-coop-wait" role="status">Chờ chủ phòng xuất kích…</p>}
          </section>
        </div>
      </div>
      {cos && (
        <Modal title="Trang phục" wide className="sw-wear-modal" onClose={() => setCos(false)}>
          <h2 className="sw-room-h">Trang phục</h2>
          <CosmeticBay quick ship={myShip} />
        </Modal>
      )}
      <SocialLayer invite="coop" />
    </Stage>
  );
}
