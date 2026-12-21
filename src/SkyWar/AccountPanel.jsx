/* ─────────────────────────────────────────────
   Sky War: tài khoản ở sảnh.
     AccountBar   — thanh trên cùng: khách → nút đăng nhập / đăng ký; đã đăng nhập → tên, thành tích
     AccountModal — đăng nhập, đăng ký, Gmail, đặt mật khẩu, lịch sử trận
   Máy chủ chưa bật tài khoản thì không hiện gì, game vẫn chơi kiểu khách.
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import UserAvatar from "../components/UserAvatar";
import { MAPS } from "./skyWarMaps";


const fmtDate = s => {
  const d = new Date(s);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/* ── Nút "Sign in with Google" (Google Identity Services) ── */
let gisLoading = null;
let gisCallback = null;
let gisClientId = null;
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { gisLoading = null; reject(new Error("Không tải được nút Google.")); };
    document.head.appendChild(s);
  });
  return gisLoading;
}

function GoogleButton({ clientId, onCredential, text = "signin_with" }) {
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    gisCallback = onCredential;
  }, [onCredential]);
  useEffect(() => {
    let alive = true;
    loadGis().then(() => {
      if (!alive || !box.current) return;
      const id = window.google.accounts.id;
      if (gisClientId !== clientId) {
        id.initialize({ client_id: clientId, callback: r => gisCallback?.(r.credential), ux_mode: "popup", auto_select: false });
        gisClientId = clientId;
      }
      box.current.innerHTML = "";
      id.renderButton(box.current, { theme: "filled_black", size: "large", shape: "rectangular", text, locale: "vi", width: Math.min(360, box.current.clientWidth || 360) });
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [clientId, text]);
  if (failed) return <div className="sw-hint">Không tải được nút Google (mạng chặn?). Dùng tên đăng nhập + mật khẩu nhé.</div>;
  return <div className="sw-gbtn" ref={box} />;
}

/* ── Thanh tài khoản ở sảnh ── */
export function AccountBar({ onOpen }) {
  const { user, accountsOn, configLoaded, initializing, logout } = useAuth();
  if (!configLoaded || initializing) return null;
  if (!accountsOn && !user) return null;
  if (!user) {
    return (
      <div className="sw-acc sw-card-box" style={{ flexDirection: "row" }}>
        <div className="sw-acc-who">
          <b>Đang chơi kiểu khách</b>
          <span>Đăng nhập để lưu thành tích và lịch sử trận.</span>
        </div>
        <div className="sw-acc-btns">
          <button className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => onOpen("login")}>Đăng nhập</button>
          <button className="sw-btn sw-btn-sm" onClick={() => onOpen("register")}>Đăng ký</button>
        </div>
      </div>
    );
  }
  const s = user.stats ?? {};
  return (
    <div className="sw-acc sw-card-box" style={{ flexDirection: "row" }}>
      <UserAvatar className="sw-acc-av" name={user.name} avatar={user.avatar || "/none.png"} />
      <div className="sw-acc-who">
        <b>{user.name}</b>
        <span>{user.username ? `@${user.username}` : ""}{user.username && user.google ? " · " : ""}{user.google ? "Gmail" : ""}</span>
      </div>
      <div className="sw-acc-stats" aria-label="Thành tích">
        <span className="sw-acc-stat">Trận<b>{s.matches ?? 0}</b></span>
        <span className="sw-acc-stat">Thắng<b>{s.wins ?? 0}</b></span>
        <span className="sw-acc-stat">Hạ<b>{s.kills ?? 0}</b></span>
      </div>
      <div className="sw-acc-btns">
        <button className="sw-btn sw-btn-sm" onClick={() => onOpen("account")}>Tài khoản</button>
        <button className="sw-btn sw-btn-sm sw-btn-ghost" onClick={logout}>Đăng xuất</button>
      </div>
    </div>
  );
}

/* ── Hộp thoại ── */
export function AccountModal({ mode, onMode, onClose }) {
  const auth = useAuth();
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  // đăng nhập xong thì đóng; mở "tài khoản" mà đã đăng xuất thì cũng đóng
  const wasIn = useRef(auth.isLoggedIn);
  useEffect(() => {
    if (!wasIn.current && auth.isLoggedIn && mode !== "account") onClose();
    if (mode === "account" && !auth.isLoggedIn) onClose();
    wasIn.current = auth.isLoggedIn;
  }, [auth.isLoggedIn, mode, onClose]);

  return (
    <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sw-modal sw-card-box" role="dialog" aria-modal="true" aria-labelledby="sw-modal-h">
        <button className="sw-btn sw-modal-x" onClick={onClose} aria-label="Đóng">✕</button>
        {mode === "account" ? <AccountView /> : <SignIn mode={mode} onMode={onMode} />}
      </div>
    </div>
  );
}

function SignIn({ mode, onMode }) {
  const { login, register, loginGoogle, googleClientId, displayName } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [name, setName] = useState(displayName || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const isReg = mode === "register";

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    if (isReg && password !== password2) { setErr("Hai lần nhập mật khẩu không khớp."); return; }
    setBusy(true); setErr("");
    try {
      if (isReg) await register({ username, password, name });
      else await login({ username, password });
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  const onGoogle = async credential => {
    setBusy(true); setErr("");
    try { await loginGoogle(credential); } catch (x) { setErr(x.message); setBusy(false); }
  };

  return (
    <>
      <h2 id="sw-modal-h">{isReg ? "Tạo tài khoản" : "Đăng nhập"}</h2>
      <div className="sw-tabs" role="tablist">
        <button className="sw-btn" role="tab" aria-selected={!isReg} onClick={() => { setErr(""); onMode("login"); }}>Đăng nhập</button>
        <button className="sw-btn" role="tab" aria-selected={isReg} onClick={() => { setErr(""); onMode("register"); }}>Đăng ký</button>
      </div>
      {err && <div className="sw-form-err" role="alert">{err}</div>}
      <form onSubmit={submit}>
        <label className="sw-label" htmlFor="sw-u">Tên đăng nhập</label>
        <input id="sw-u" className="sw-input" value={username} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20}
          onChange={e => setUsername(e.target.value.toLowerCase())} autoFocus />
        {isReg && <div className="sw-hint">3–20 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới.</div>}
        <label className="sw-label" htmlFor="sw-p">Mật khẩu</label>
        <input id="sw-p" className="sw-input" type="password" value={password} maxLength={100}
          autoComplete={isReg ? "new-password" : "current-password"} onChange={e => setPassword(e.target.value)} />
        {isReg && (
          <>
            <label className="sw-label" htmlFor="sw-p2">Nhập lại mật khẩu</label>
            <input id="sw-p2" className="sw-input" type="password" value={password2} maxLength={100} autoComplete="new-password" onChange={e => setPassword2(e.target.value)} />
            <label className="sw-label" htmlFor="sw-n">Tên phi công (hiện trong trận)</label>
            <input id="sw-n" className="sw-input" value={name} maxLength={40} autoComplete="nickname" onChange={e => setName(e.target.value)} />
          </>
        )}
        <button className="sw-btn sw-btn-primary sw-btn-block" type="submit" disabled={busy || !username || !password}>
          {busy ? "Đang xử lý…" : isReg ? "Tạo tài khoản" : "Đăng nhập"}
        </button>
      </form>
      {googleClientId && (
        <>
          <div className="sw-or">hoặc</div>
          <GoogleButton clientId={googleClientId} onCredential={onGoogle} text={isReg ? "signup_with" : "signin_with"} />
        </>
      )}
    </>
  );
}

function AccountView() {
  const { user, setPassword, loginGoogle, googleClientId, listMatches, updateDisplayName } = useAuth();
  const [matches, setMatches] = useState(null);
  const [histErr, setHistErr] = useState("");
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState("");
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listMatches().then(m => { if (alive) setMatches(m); }, e => { if (alive) setHistErr(e.message); });
    return () => { alive = false; };
  }, [listMatches]);

  if (!user) return null;
  const run = async (fn, okText) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: okText }); } catch (x) { setMsg({ ok: false, text: x.message }); }
    setBusy(false);
  };
  const s = user.stats ?? {};

  return (
    <>
      <h2 id="sw-modal-h">Tài khoản</h2>
      {msg && <div className={msg.ok ? "sw-form-ok" : "sw-form-err"} role="status">{msg.text}</div>}
      <div className="sw-acc-stats" style={{ marginBottom: 14 }}>
        <span className="sw-acc-stat">Trận<b>{s.matches ?? 0}</b></span>
        <span className="sw-acc-stat">Thắng<b>{s.wins ?? 0}</b></span>
        <span className="sw-acc-stat">Hạ<b>{s.kills ?? 0}</b></span>
        <span className="sw-acc-stat">Bị hạ<b>{s.deaths ?? 0}</b></span>
      </div>

      <form onSubmit={e => { e.preventDefault(); run(() => updateDisplayName(name), "Đã đổi tên."); }}>
        <label className="sw-label" htmlFor="sw-an">Tên phi công</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="sw-an" className="sw-input" value={name} maxLength={40} onChange={e => setName(e.target.value)} style={{ marginBottom: 0 }} />
          <button className="sw-btn sw-btn-sm" type="submit" disabled={busy || !name.trim() || name.trim() === user.name}>Lưu</button>
        </div>
      </form>

      <h3>{user.hasPassword ? "Đổi mật khẩu" : "Thêm tên đăng nhập + mật khẩu"}</h3>
      {!user.hasPassword && <div className="sw-hint" style={{ marginTop: 0 }}>Để đăng nhập được cả khi không dùng Gmail.</div>}
      <form onSubmit={e => {
        e.preventDefault();
        run(async () => { await setPassword({ username: user.username ?? username, password: pw, current }); setPw(""); setCurrent(""); },
          user.hasPassword ? "Đã đổi mật khẩu." : "Đã thêm. Giờ đăng nhập được bằng tên đăng nhập + mật khẩu.");
      }}>
        {user.username
          ? <input className="sw-input" value={user.username} autoComplete="username" readOnly hidden />
          : (<>
            <label className="sw-label" htmlFor="sw-au">Tên đăng nhập</label>
            <input id="sw-au" className="sw-input" value={username} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20}
              onChange={e => setUsername(e.target.value.toLowerCase())} />
          </>)}
        {user.hasPassword && (<>
          <label className="sw-label" htmlFor="sw-ac">Mật khẩu hiện tại</label>
          <input id="sw-ac" className="sw-input" type="password" value={current} autoComplete="current-password" onChange={e => setCurrent(e.target.value)} />
        </>)}
        <label className="sw-label" htmlFor="sw-ap">Mật khẩu mới</label>
        <input id="sw-ap" className="sw-input" type="password" value={pw} autoComplete="new-password" maxLength={100} onChange={e => setPw(e.target.value)} />
        <button className="sw-btn sw-btn-block" type="submit" disabled={busy || !pw || (!user.username && !username)}>Lưu mật khẩu</button>
      </form>

      {!user.google && googleClientId && (<>
        <h3>Gắn Gmail</h3>
        <div className="sw-hint" style={{ marginTop: 0 }}>Gắn rồi thì bấm nút Google là vào đúng tài khoản này.</div>
        <GoogleButton clientId={googleClientId} text="continue_with"
          onCredential={c => run(() => loginGoogle(c), "Đã gắn Gmail vào tài khoản.")} />
      </>)}

      <h3>Trận gần đây</h3>
      {histErr ? <div className="sw-hint">{histErr}</div>
        : !matches ? <div className="sw-hint">Đang tải…</div>
          : !matches.length ? <div className="sw-hint">Chưa có trận nào. Đấu xong một trận là có ở đây.</div>
            : (
              <ul className="sw-hist">
                {matches.map(m => {
                  const me = m.players.find(p => p.me);
                  const rivals = m.players.filter(p => !p.me).map(p => p.name).join(", ");
                  return (
                    <li key={`${m.mid}-${m.at}`}>
                      <span className={me?.won ? "win" : "lose"}>{me?.won ? "Thắng" : "Thua"}</span>
                      <span>
                        {m.mode === "team" ? "Chia phe" : "Đấu đơn"} · {MAPS[m.map]?.name ?? m.map}
                        <small>với {rivals || "?"}</small>
                      </span>
                      <span style={{ textAlign: "right" }}>
                        {me ? `${me.kills}/${me.deaths}/${me.assists}` : ""}
                        <small>{fmtDate(m.at)}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
    </>
  );
}
