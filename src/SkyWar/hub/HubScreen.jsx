/* ─────────────────────────────────────────────
   Sảnh đảo: thanh phi công phía trên (cấp, EXP, vàng, hạng), thanh lệnh phía dưới
   (vào phòng bằng mã, tài khoản, nhạc, đăng xuất). Bấm toà nhà để vào từng khu.
───────────────────────────────────────────── */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import UserAvatar from "../../components/UserAvatar";
import { isSubmitEnter } from "../../shared/gameUi";
import { AccountModal } from "../AccountPanel";
import MusicButton from "../MusicButton";
import { levelBar } from "../skyWarProgress";
import { BitIcon } from "../SkyWarArt";
import HubIsland from "./HubIsland";
import { Edges } from "./Stage";

const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const PRACTICED_KEY = "skywar_practiced";
const CoinIcon = () => <BitIcon rows={COIN} size={3} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;

/** Hộp chọn khi bấm Đấu thường */
function ArenaMenu({ onClose, onCustom, onSoon }) {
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
        <button className="sw-menu-item" onClick={onSoon} autoFocus>
          <b>Ghép tự do 2 đấu 2</b>
          <span>Luôn đủ 4 người. Rủ tối đa 3 bạn vào tổ bay, còn thiếu thì ghép người lạ. Luật chuẩn, có EXP và vàng.</span>
          <em>Sắp ra mắt</em>
        </button>
        <button className="sw-menu-item" onClick={onSoon}>
          <b>Danh sách phòng</b>
          <span>Xem các phòng đang chờ và vào chơi cùng.</span>
          <em>Sắp ra mắt</em>
        </button>
        <button className="sw-menu-item" onClick={onCustom}>
          <b>Tạo phòng tuỳ chọn</b>
          <span>Tự chỉnh luật, bản đồ, chỉ số. Gửi mã phòng cho bạn bè để vào.</span>
        </button>
      </div>
    </div>
  );
}

export default function HubScreen({ onGo }) {
  const { user, logout } = useAuth();
  const [code, setCode] = useState("");
  const [toast, setToast] = useState("");
  const [acc, setAcc] = useState(false);
  const [arena, setArena] = useState(false);
  const toastTimer = useRef(0);

  const say = useCallback(text => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // mới: người chưa đánh trận nào và chưa vào phòng tập thì được chỉ tới Phòng tập
  const [practiced] = useState(() => { try { return localStorage.getItem(PRACTICED_KEY) === "1"; } catch { return true; } });
  const newbie = !practiced && !(user?.stats?.matches > 0);
  const pick = b => {
    if (b.id === "hangar") { try { localStorage.setItem(PRACTICED_KEY, "1"); } catch { /* ignore */ } }
    if (b.locked) { say(`${b.name}: sắp ra mắt!`); return; }
    if (b.id === "arena") setArena(true);
    else if (b.screen) onGo({ screen: b.screen });
  };
  const join = () => {
    if (code.length !== 6) { say("Mã phòng gồm 6 ký tự."); return; }
    onGo({ screen: "custom", joinCode: code });
  };

  const lv = user?.level ?? 1;
  const bar = levelBar(lv, user?.exp ?? 0);
  return (
    <div className="sw-hubscreen">
      <HubIsland onPick={pick} hintId={newbie ? "hangar" : null} />

      {/* đổi: thanh trên/dưới, thông báo và hộp thoại bám mép cửa sổ thay vì mép khung 16:9 */}
      <Edges>
      <header className="sw-hud-top">
        <div className="sw-me sw-panel">
          <UserAvatar className="sw-me-av" name={user?.name} avatar={user?.avatar || "/none.png"} />
          <div className="sw-me-info">
            <div className="sw-me-name"><b>{user?.name}</b><span className="sw-lv">Lv {lv}</span></div>
            <div className="sw-exp" role="meter" aria-label="Kinh nghiệm" aria-valuemin={0} aria-valuemax={bar.need || 1} aria-valuenow={bar.have}>
              <i style={{ width: `${bar.frac * 100}%` }} />
              <span>{bar.max ? "Cấp tối đa" : `${bar.have} / ${bar.need} EXP`}</span>
            </div>
          </div>
        </div>
        <div className="sw-res sw-panel" title="Vàng">
          <CoinIcon /><b>{(user?.gold ?? 0).toLocaleString("vi-VN")}</b>
        </div>
        <div className="sw-res sw-panel" title="Hạng">
          <span className="sw-res-label">Hạng</span><b>Chưa xếp</b>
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
          <button className="sw-btn sw-btn-sm" onClick={() => setAcc(true)}>Tài khoản</button>
          <MusicButton />
          <button className="sw-btn sw-btn-sm" onClick={logout}>Đăng xuất</button>
        </div>
      </footer>

      {toast && <div className="sw-toast" role="status">{toast}</div>}
      {arena && <ArenaMenu onClose={() => setArena(false)} onCustom={() => { setArena(false); onGo({ screen: "custom" }); }} onSoon={() => say("Chế độ này sắp ra mắt!")} />}
      {acc && <AccountModal mode="account" onMode={() => {}} onClose={() => setAcc(false)} />}
      </Edges>
    </div>
  );
}
