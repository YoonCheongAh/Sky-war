/* ─────────────────────────────────────────────
   Sky War: tài khoản.
     SignIn       — đăng nhập / đăng ký / Gmail (màn đăng nhập dùng)
     AvatarPicker — chọn 1 trong 12 chân dung pixel hoặc ảnh Gmail
     AccountModal — ở sảnh: đổi ảnh, đặt mật khẩu, gắn Gmail, lịch sử trận
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import PilotPortrait, { PORTRAIT_COUNT, portraitId } from "../components/PilotPortrait";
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

const G_LABEL = { signin_with: "Đăng nhập bằng Google", signup_with: "Đăng ký bằng Google", continue_with: "Gắn tài khoản Google" };
/** Chữ G nhiều màu, vẽ theo ô pixel cho hợp tông game */
const G_PX = [
  "..rrrr..", ".rr..rr.", "yy......", "yy..bbbb", "yy....bb", "gg....bb", ".gg..gg.", "..gggg..",
];
const G_COL = { r: "#ea4335", y: "#fbbc05", g: "#34a853", b: "#4285f4" };
function GoogleG() {
  return (
    <svg className="sw-gbtn-g" viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {G_PX.flatMap((row, y) => [...row].map((c, x) => c !== "." && <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={G_COL[c]} />))}
    </svg>
  );
}

/* đổi: nút Google vẽ lại theo kiểu pixel của game. Nút thật của Google (iframe, bo tròn, chữ Arial)
   nằm đè lên, trong suốt và kéo giãn phủ kín mặt nút, nên bấm vẫn là bấm vào Google. */
function GoogleButton({ clientId, onCredential, text = "signin_with" }) {
  const wrap = useRef(null);
  const box = useRef(null);
  const [state, setState] = useState("loading"); // loading | ready | failed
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
      // offsetWidth: bề rộng chưa nhân tỉ lệ khung (khung co giãn bằng transform)
      const w = wrap.current?.offsetWidth || 360;
      id.renderButton(box.current, { theme: "filled_black", size: "large", shape: "rectangular", text, locale: "vi", width: Math.max(200, Math.min(400, w)) });
      setState("ready");
    }).catch(() => { if (alive) setState("failed"); });
    return () => { alive = false; };
  }, [clientId, text]);
  // nút Google tối đa 400px, cao 40px: kéo giãn cho phủ kín mặt nút của mình
  useEffect(() => {
    if (state !== "ready") return;
    const fit = () => {
      const inner = box.current?.firstElementChild, w = wrap.current;
      if (!inner || !w || !inner.offsetWidth || !inner.offsetHeight) return;
      box.current.style.transform = `scale(${w.offsetWidth / inner.offsetWidth},${w.offsetHeight / inner.offsetHeight})`;
    };
    fit();
    const t = setTimeout(fit, 600); // iframe của Google có kích thước sau một nhịp
    return () => clearTimeout(t);
  }, [state]);
  if (state === "failed") return <div className="sw-hint">Không tải được nút Google (mạng chặn?). Dùng tên đăng nhập + mật khẩu nhé.</div>;
  return (
    <div className={`sw-gbtn${state === "ready" ? "" : " wait"}`} ref={wrap}>
      <div className="sw-btn sw-btn-block sw-gbtn-face" aria-hidden="true"><GoogleG />{G_LABEL[text] || G_LABEL.signin_with}</div>
      <div className="sw-gbtn-real" ref={box} />
    </div>
  );
}

/* ── Chọn ảnh đại diện: 12 chân dung pixel + ảnh Gmail (nếu tài khoản có) ── */
export function AvatarPicker({ value, onChange, googlePhoto = "", disabled = false }) {
  const opts = [...(googlePhoto ? ["google"] : []), ...Array.from({ length: PORTRAIT_COUNT }, (_, i) => `px:${i}`)];
  const move = (e, v) => {
    const dir = { ArrowRight: 1, ArrowDown: 6, ArrowLeft: -1, ArrowUp: -6 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const next = opts[(opts.indexOf(v) + dir + opts.length) % opts.length];
    onChange(next);
    e.currentTarget.parentElement.querySelector(`[data-v="${next}"]`)?.focus();
  };
  return (
    <div className="sw-avpick" role="radiogroup" aria-label="Ảnh đại diện">
      {opts.map((v, i) => {
        const on = v === value;
        return (
          <button key={v} type="button" role="radio" aria-checked={on} tabIndex={on || (!value && !i) ? 0 : -1} data-v={v}
            className={`sw-avopt${on ? " on" : ""}`} disabled={disabled}
            aria-label={v === "google" ? "Ảnh Gmail" : `Chân dung ${portraitId(v) + 1}`}
            onClick={() => onChange(v)} onKeyDown={e => move(e, v)}>
            {v === "google" ? <img src={googlePhoto} alt="" referrerPolicy="no-referrer" /> : <PilotPortrait id={portraitId(v)} />}
            {v === "google" && <small>Gmail</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Ảnh đang dùng → giá trị của AvatarPicker */
// eslint-disable-next-line react-refresh/only-export-components
export const avatarChoice = user => {
  const px = portraitId(user?.avatar);
  return px !== null ? `px:${px}` : user?.avatar && user.avatar === user.googlePhoto ? "google" : "";
};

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

export function SignIn({ mode, onMode }) {
  const { login, register, loginGoogle, googleClientId } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const isReg = mode === "register";

  const submit = async e => {
    e.preventDefault();
    if (busy) return;
    if (isReg && password !== password2) { setErr("Hai lần nhập mật khẩu không khớp."); return; }
    setBusy(true); setErr("");
    try {
      if (isReg) await register({ username, password });
      else await login({ username, password });
    } catch (x) { setErr(x.message); setBusy(false); }
  };
  const onGoogle = async credential => {
    setBusy(true); setErr("");
    try { await loginGoogle(credential); } catch (x) { setErr(x.message); setBusy(false); }
  };

  return (
    <>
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
        {/* đổi: đăng ký thì hai ô mật khẩu nằm cạnh nhau cho bảng thấp lại, vừa màn hình */}
        <div className={isReg ? "sw-pw-row" : undefined}>
          <div>
            <label className="sw-label" htmlFor="sw-p">Mật khẩu</label>
            <input id="sw-p" className="sw-input" type="password" value={password} maxLength={100}
              autoComplete={isReg ? "new-password" : "current-password"} onChange={e => setPassword(e.target.value)} />
          </div>
          {isReg && (
            <div>
              <label className="sw-label" htmlFor="sw-p2">Nhập lại mật khẩu</label>
              <input id="sw-p2" className="sw-input" type="password" value={password2} maxLength={100} autoComplete="new-password" onChange={e => setPassword2(e.target.value)} />
            </div>
          )}
        </div>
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
  const { user, setPassword, loginGoogle, googleClientId, listMatches, changeAvatar } = useAuth();
  const [matches, setMatches] = useState(null);
  const [histErr, setHistErr] = useState("");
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

  // báo thành công tự tắt sau vài giây
  useEffect(() => {
    if (!msg?.ok) return;
    const t = setTimeout(() => setMsg(null), 3000);
    return () => clearTimeout(t);
  }, [msg]);

  if (!user) return null;
  // đổi: thông báo hiện ngay tại chỗ vừa thao tác (at = "avatar" | "pw" | "google"),
  // không chèn ở đầu hộp thoại nữa → nội dung không bị đẩy trôi xuống
  const run = async (at, fn, okText) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ at, ok: true, text: okText }); } catch (x) { setMsg({ at, ok: false, text: x.message }); }
    setBusy(false);
  };
  const note = at => msg?.at === at && (
    <span className={`sw-acc-note ${msg.ok ? "ok" : "bad"}`} role="status">{msg.text}</span>
  );
  const s = user.stats ?? {};

  return (
    <>
      <h2 id="sw-modal-h">Tài khoản</h2>
      <div className="sw-acc-stats" style={{ marginBottom: 14 }}>
        <span className="sw-acc-stat">Trận<b>{s.matches ?? 0}</b></span>
        <span className="sw-acc-stat">Thắng<b>{s.wins ?? 0}</b></span>
        <span className="sw-acc-stat">Hạ<b>{s.kills ?? 0}</b></span>
        <span className="sw-acc-stat">Bị hạ<b>{s.deaths ?? 0}</b></span>
      </div>

      <div className="sw-label">Phi công <b style={{ color: "#fff", fontWeight: 400 }}>{user.name}</b>{user.username ? ` · đăng nhập bằng @${user.username}` : ""}</div>
      <h3 className="sw-h3-row">Ảnh đại diện{note("avatar")}</h3>
      <AvatarPicker value={avatarChoice(user)} disabled={busy} googlePhoto={user.googlePhoto}
        onChange={v => run("avatar", () => changeAvatar(v), "Đã đổi ảnh.")} />

      <h3>{user.hasPassword ? "Đổi mật khẩu" : "Thêm tên đăng nhập + mật khẩu"}</h3>
      {!user.hasPassword && <div className="sw-hint" style={{ marginTop: 0 }}>Để đăng nhập được cả khi không dùng Gmail.</div>}
      <form onSubmit={e => {
        e.preventDefault();
        run("pw", async () => { await setPassword({ username: user.username ?? username, password: pw, current }); setPw(""); setCurrent(""); },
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
        {note("pw")}
      </form>

      {!user.google && googleClientId && (<>
        <h3>Gắn Gmail</h3>
        <div className="sw-hint" style={{ marginTop: 0 }}>Gắn rồi thì bấm nút Google là vào đúng tài khoản này.</div>
        <GoogleButton clientId={googleClientId} text="continue_with"
          onCredential={c => run("google", () => loginGoogle(c), "Đã gắn Gmail vào tài khoản.")} />
        {note("google")}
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
