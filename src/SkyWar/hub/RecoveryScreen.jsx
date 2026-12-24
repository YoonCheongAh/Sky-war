/* ─────────────────────────────────────────────
   Mã khôi phục: cách duy nhất lấy lại tài khoản không gắn Gmail khi quên mật khẩu.
   Máy chủ chỉ đưa mã đúng một lần (lúc đăng ký, sau khi dùng mã, hoặc khi bấm tạo mã mới).
     RecoveryCode   — ô mã + nút chép / tải file (hộp thoại Tài khoản cũng dùng)
     RecoveryScreen — màn hiện mã ngay sau khi đăng ký hoặc lấy lại tài khoản
───────────────────────────────────────────── */
import { useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import HubIsland from "./HubIsland";

export function RecoveryCode({ code, username }) {
  const [said, setSaid] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setSaid("Đã chép mã."); }
    catch { setSaid("Trình duyệt không cho chép, bạn bôi đen mã rồi chép nhé."); }
  };
  const save = () => {
    const url = URL.createObjectURL(new Blob([`Sky War\r\nTên đăng nhập: ${username}\r\nMã khôi phục: ${code}\r\n\r\nGiữ kín file này. Ai có mã đều đổi được mật khẩu của bạn.\r\n`], { type: "text/plain;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `skywar-${username}.txt` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaid("Đã tải file về máy.");
  };
  return (
    <div className="sw-rec">
      <output className="sw-rec-code" aria-label="Mã khôi phục">{code}</output>
      <div className="sw-rec-btns">
        <button type="button" className="sw-btn sw-btn-sm" onClick={copy}>Chép mã</button>
        <button type="button" className="sw-btn sw-btn-sm" onClick={save}>Tải file .txt</button>
      </div>
      <div className="sw-rec-said" role="status">{said}</div>
    </div>
  );
}

export default function RecoveryScreen() {
  const { user, newRecovery, clearRecovery } = useAuth();
  return (
    <div className="sw-login">
      <HubIsland interactive={false} />
      <div className="sw-login-dim" />
      <section className="sw-pilot-panel sw-card-box" aria-labelledby="sw-rec-h">
        <h2 id="sw-rec-h">Lưu mã khôi phục</h2>
        <p className="sw-label">Quên mật khẩu thì dùng mã này để đặt lại. <b>Mã chỉ hiện một lần.</b></p>
        <RecoveryCode code={newRecovery} username={user.username} />
        <p className="sw-hint sw-rec-tip">Gắn Gmail trong mục Tài khoản thì không cần mã này nữa.</p>
        <button className="sw-btn sw-btn-primary sw-btn-block" onClick={clearRecovery}>Tôi đã lưu mã, vào game</button>
      </section>
    </div>
  );
}
