/* ─────────────────────────────────────────────
   Tạo phi công (tài khoản mới, làm một lần): tên riêng không trùng ai + ảnh đại diện.
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth, checkPilotName } from "../../auth/AuthContext";
import { AvatarPicker } from "../AccountPanel";
import UserAvatar from "../../components/UserAvatar";
import HubIsland from "./HubIsland";

const clean = v => v.normalize("NFC").replace(/\s+/g, " ").trim();

/** onCreate: gọi ngay trước khi tạo (SkyWarShell đặt sẵn màn kế tiếp là bài học bay, khỏi nháy qua sảnh) */
export default function PilotSetup({ onCreate }) {
  const { user, createPilot, logout } = useAuth();
  const [name, setName] = useState("");
  // đăng nhập Gmail thì mặc định dùng ảnh Gmail, đổi sang chân dung pixel được
  const [avatar, setAvatar] = useState(() => (user?.googlePhoto ? "google" : `px:${Math.floor(Math.random() * 12)}`));
  const [check, setCheck] = useState(null); // { name, ok, err }
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const n = clean(name);

  /* Kiểm tra tên còn trống (đợi gõ xong 0,4 giây) */
  useEffect(() => {
    if (n.length < 3) return;
    let alive = true;
    const t = setTimeout(() => {
      checkPilotName(n).then(r => { if (alive) setCheck({ name: n, ...r }); }, e => { if (alive) setCheck({ name: n, ok: false, err: e.message }); });
    }, 400);
    return () => { alive = false; clearTimeout(t); };
  }, [n]);

  const status = n.length === 0 ? null
    : n.length < 3 ? { ok: false, text: "Ít nhất 3 ký tự." }
      : check?.name !== n ? { ok: null, text: "Đang kiểm tra…" }
        : check.ok ? { ok: true, text: "Tên này dùng được!" } : { ok: false, text: check.err || "Tên này không dùng được." };

  const submit = async e => {
    e.preventDefault();
    if (busy || !status?.ok) return;
    setBusy(true); setErr("");
    try { onCreate?.(); await createPilot({ name: n, avatar }); } catch (x) { setErr(x.message); setBusy(false); }
  };

  const shown = avatar === "google" ? user?.googlePhoto : avatar;
  return (
    <div className="sw-login">
      <HubIsland interactive={false} />
      <div className="sw-login-dim" />
      <form className="sw-pilot-panel sw-card-box" onSubmit={submit} aria-labelledby="sw-pilot-h">
        <h2 id="sw-pilot-h">Tạo phi công</h2>
        <p className="sw-label">Tên này hiện trong trận và trên bảng xếp hạng. <b>Đặt một lần, không đổi được.</b></p>
        <div className="sw-pilot-row">
          <UserAvatar className="sw-pilot-big" name={n} avatar={shown} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <label className="sw-label" htmlFor="sw-pname">Tên phi công</label>
            <input id="sw-pname" className="sw-input" value={name} maxLength={16} autoComplete="nickname" spellCheck={false} autoFocus
              onChange={e => setName(e.target.value)} aria-describedby="sw-pname-st" />
            <div id="sw-pname-st" className={`sw-pname-st${status?.ok ? " ok" : status?.ok === false ? " bad" : ""}`} aria-live="polite">
              {status?.text ?? "3–16 ký tự: chữ (có dấu được), số, dấu cách, chấm, gạch dưới."}
            </div>
          </div>
        </div>
        <div className="sw-label" id="sw-av-h">Ảnh đại diện</div>
        <AvatarPicker value={avatar} onChange={setAvatar} googlePhoto={user?.googlePhoto} disabled={busy} />
        {err && <div className="sw-form-err" role="alert">{err}</div>}
        <div className="sw-pilot-actions">
          <button type="button" className="sw-btn sw-btn-ghost sw-btn-sm" onClick={logout}>Đăng xuất</button>
          <button type="submit" className="sw-btn sw-btn-primary" disabled={busy || !status?.ok}>{busy ? "Đang tạo…" : "Bắt đầu bay!"}</button>
        </div>
      </form>
    </div>
  );
}
