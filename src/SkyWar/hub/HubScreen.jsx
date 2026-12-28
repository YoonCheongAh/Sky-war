/* ─────────────────────────────────────────────
   Sảnh đảo: thẻ phi công góc trên trái (tên, huy hiệu hạng, cấp, EXP), vàng góc trên phải, thanh lệnh phía dưới
   (vào phòng bằng mã, tài khoản, nhạc, đăng xuất). Bấm toà nhà để vào từng khu.
───────────────────────────────────────────── */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { isSubmitEnter } from "../../shared/gameUi";
import { AccountModal } from "../AccountPanel";
import MusicButton from "../MusicButton";
import { levelBar } from "../skyWarProgress";
import { BitIcon } from "../SkyWarArt";
import HubIsland from "./HubIsland";
import HubTour, { TOUR } from "./HubTour";
import { Edges } from "./Stage";
import RoomList from "../arena/RoomList";
import { useSocial } from "../social/SocialContext";
import SocialLayer from "../social/SocialLayer";
import QuestPanel from "../quests/QuestPanel";
import { questReady } from "../skyWarQuests";
import { boostLeft } from "../skyWarItems";
import { TUT_GOLD } from "../skyWarTutorial";

const hm = (ms) => { const m = Math.ceil(ms / 60000); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
import { FramedAvatar, TierIcon } from "../social/SocialArt";
import { RANK_MODES, rankRec, tierOf } from "../skyWarRank";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const PRACTICED_KEY = "skywar_practiced";
const TOUR_KEY = "skywar_tour_"; // + mã tài khoản: đã xem giới thiệu các khu
const CoinIcon = () => <BitIcon rows={COIN} size={5} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;

/** Hộp chọn khi bấm Đấu thường */
function ArenaMenu({ onClose, onCustom, onQueue, onList }) {
  useEffect(() => {
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sw-modal sw-card-box sw-menu" role="dialog" aria-modal="true" aria-labelledby="sw-arena-h">
        <button className="sw-btn sw-modal-x" onClick={onClose} aria-label="Đóng">✕</button>
        <h2 id="sw-arena-h">Đấu thường</h2>
        <button className="sw-menu-item" onClick={onQueue} autoFocus>
          <b>Ghép tự do</b>
          <span>Lập tổ bay (rủ tối đa 3 bạn), chọn 2 đấu 2 hoặc đấu đơn rồi tìm trận. Luật chuẩn, có vàng và EXP; đi cùng tổ +15%.</span>
        </button>
        <button className="sw-menu-item" onClick={onList}>
          <b>Danh sách phòng</b>
          <span>Xem các phòng tuỳ chọn đang chờ và vào chơi cùng.</span>
        </button>
        <button className="sw-menu-item" onClick={onCustom}>
          <b>Tạo phòng tuỳ chọn</b>
          <span>Tự chỉnh luật, bản đồ, chỉ số. Gửi mã phòng cho bạn bè để vào.</span>
        </button>
      </div>
    </div>
  );
}

/** Bấm Phòng tập mà chưa xong bài học bay: học hay tập tự do */
function TutorialMenu({ onClose, onLearn, onFree }) {
  useEffect(() => {
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sw-modal sw-card-box sw-menu" role="dialog" aria-modal="true" aria-labelledby="sw-tutm-h">
        <button className="sw-btn sw-modal-x" onClick={onClose} aria-label="Đóng">✕</button>
        <h2 id="sw-tutm-h">Phòng tập</h2>
        <button className="sw-menu-item" onClick={onLearn} autoFocus>
          <b>Bài học bay · +{TUT_GOLD} vàng</b>
          <span>Khoảng hai phút: bay, bắn, thử các món đồ, né và phóng tên lửa.</span>
        </button>
        <button className="sw-menu-item" onClick={onFree}>
          <b>Tập tự do</b>
          <span>Bay một mình, bắn mục tiêu, thử máy bay và trợ thủ.</span>
        </button>
      </div>
    </div>
  );
}

export default function HubScreen({ onGo }) {
  const { user, logout } = useAuth();
  const social = useSocial();
  const [code, setCode] = useState("");
  const [toast, setToast] = useState("");
  const [acc, setAcc] = useState(false);
  const [arena, setArena] = useState(false);
  const [list, setList] = useState(false);
  const [quests, setQuests] = useState(false);
  const toastTimer = useRef(0);

  const say = useCallback(text => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // mới: người chưa đánh trận nào và chưa vào phòng tập thì được chỉ tới Phòng tập
  const [practiced] = useState(() => { try { return localStorage.getItem(PRACTICED_KEY) === "1"; } catch { return true; } });
  const newbie = !practiced && !user?.tut && !(user?.stats?.matches > 0);
  const goPractice = screen => { try { localStorage.setItem(PRACTICED_KEY, "1"); } catch { /* ignore */ } onGo({ screen }); };
  const [tutMenu, setTutMenu] = useState(false);
  // người mới tinh: giới thiệu các khu một lần. null = không hiện
  const tourKey = TOUR_KEY + user?.id;
  const [tour, setTour] = useState(() => {
    if (user?.stats?.matches > 0 || user?.exped?.cleared > 0) return null;
    try { return localStorage.getItem(tourKey) === "1" ? null : 0; } catch { return null; }
  });
  const closeTour = useCallback(() => { try { localStorage.setItem(tourKey, "1"); } catch { /* ignore */ } setTour(null); }, [tourKey]);
  const closeTut = useCallback(() => setTutMenu(false), []);
  const canRent = !Object.keys(user?.helpers ?? {}).length && user?.gold >= TUT_GOLD;
  // có mật khẩu nhưng chưa gắn Gmail, chưa có mã khôi phục: quên mật khẩu là mất tài khoản → chấm nhắc ở nút Tài khoản
  const atRisk = !!user?.hasPassword && !user.google && !user.hasRecovery;
  const pick = b => {
    if (b.id === "hangar") { if (user?.tut) goPractice("practice"); else setTutMenu(true); return; }
    if (b.locked) { say(`${b.name}: sắp ra mắt!`); return; }
    if (b.id === "arena") setArena(true);
    else if (b.id === "podium") social.openTop();
    else if (b.id === "quests") setQuests(true);
    else if (b.screen) onGo({ screen: b.screen });
  };
  const join = () => {
    if (code.length !== 6) { say("Mã phòng gồm 6 ký tự."); return; }
    onGo({ screen: "custom", joinCode: code });
  };

  const lv = user?.level ?? 1;
  const bar = levelBar(lv, user?.exp ?? 0);
  const gold = (user?.gold ?? 0).toLocaleString("vi-VN");
  // huy hiệu: bậc cao hơn trong hai chế độ rank đã đánh
  const best = RANK_MODES.map(m => rankRec(user?.rank?.[m])).filter(r => r.n > 0).sort((a, b) => b.rt - a.rt)[0];
  const tier = best ? tierOf(best.rt, best.n) : tierOf(0, 0);
  const rankName = tier.label;
  return (
    <div className="sw-hubscreen">
      <HubIsland onPick={pick} hintId={newbie && tour === null ? "hangar" : null} focusId={tour === null ? null : TOUR[tour].id} badges={{ quests: questReady(user?.quests), hangar: !user?.tut }} />

      {tour !== null && <HubTour step={tour} onStep={setTour} onClose={closeTour} finalLabel={canRent ? "Thuê trợ thủ" : "Vào ải đầu tiên"}
        onFinal={() => { closeTour(); onGo({ screen: canRent ? "shop" : "expedition" }); }} />}

      {/* đổi: thanh trên/dưới, thông báo và hộp thoại bám mép cửa sổ thay vì mép khung 16:9 */}
      <Edges>
      {/* đổi: thẻ phi công chỉ còn tên + EXP, hạng thành huy hiệu nhỏ cạnh tên; vàng sang góc phải */}
      <header className="sw-hud-top">
        <div className="sw-me sw-panel">
          <button className="sw-me-av-btn" onClick={() => social.openProfile(user.id)} aria-label="Hồ sơ của bạn" title="Hồ sơ của bạn">
            <FramedAvatar name={user?.name} avatar={user?.avatar} frame={user?.frame} size={52} />
          </button>
          <div className="sw-me-info">
            <div className="sw-me-name">
              <b title={user?.name}>{user?.name}</b>
              <span className="sw-me-rank"><TierIcon tid={tier.id} label={`Hạng: ${rankName}`} /></span>
              <span className="sw-lv">Lv {lv}</span>
            </div>
            <div className="sw-exp" role="meter" aria-label="Kinh nghiệm" aria-valuemin={0} aria-valuemax={bar.need || 1} aria-valuenow={bar.have}>
              <i style={{ width: `${bar.frac * 100}%` }} />
              <span>{bar.max ? "Cấp tối đa" : `${bar.have} / ${bar.need} EXP`}</span>
            </div>
          </div>
        </div>
        <div className="sw-hud-res">
          {boostLeft(user) > 0 && <div className="sw-res sw-panel sw-boost" title="Thẻ nhân đôi EXP đang chạy">x2 EXP <b>{hm(boostLeft(user))}</b></div>}
          <div className="sw-res sw-panel" title="Vàng" aria-label={`Vàng: ${gold}`}>
            <CoinIcon /><b>{gold}</b>
          </div>
        </div>
      </header>

      <footer className="sw-hud-bot">
        <form className="sw-join sw-panel" onSubmit={e => { e.preventDefault(); join(); }}>
          <label htmlFor="sw-join-code">Vào phòng</label>
          <input id="sw-join-code" className="sw-input code" value={code} maxLength={6} placeholder="MÃ PHÒNG" autoComplete="off"
            autoCapitalize="characters" spellCheck={false}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            onKeyDown={e => { if (isSubmitEnter(e)) join(); }} />
          <button className="sw-btn sw-btn-primary sw-btn-sm" type="submit">Vào</button>
        </form>
        <div className="sw-hud-btns">
          <button className="sw-btn sw-btn-sm sw-btn-friends" onClick={() => social.openFriends()}>
            Bạn bè{social.incoming.length + social.unreadTotal > 0 && <em className="sw-badge sw-num">{social.incoming.length + social.unreadTotal}</em>}
          </button>
          <button className="sw-btn sw-btn-sm" onClick={() => setAcc(true)} title={atRisk ? "Chưa có mã khôi phục: quên mật khẩu là mất tài khoản" : undefined}>
            Tài khoản{atRisk && <em className="sw-badge" aria-label="cần tạo mã khôi phục">!</em>}
          </button>
          <MusicButton />
          <button className="sw-btn sw-btn-sm" onClick={logout}>Đăng xuất</button>
        </div>
      </footer>

      {toast && <div className="sw-toast" role="status">{toast}</div>}
      {arena && <ArenaMenu onClose={() => setArena(false)} onCustom={() => { setArena(false); onGo({ screen: "custom" }); }}
        onQueue={() => { setArena(false); onGo({ screen: "queue" }); }} onList={() => { setArena(false); setList(true); }} />}
      {list && <RoomList onClose={() => setList(false)} onCreate={() => { setList(false); onGo({ screen: "custom" }); }} onJoin={id => { setList(false); onGo({ screen: "custom", joinCode: id }); }} />}
      {quests && <QuestPanel onClose={() => setQuests(false)} />}
      {tutMenu && <TutorialMenu onClose={closeTut} onLearn={() => goPractice("tutorial")} onFree={() => goPractice("practice")} />}
      {acc && <AccountModal mode="account" onMode={() => {}} onClose={() => setAcc(false)} />}
      </Edges>
      <SocialLayer />
    </div>
  );
}
