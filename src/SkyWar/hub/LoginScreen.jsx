/* ─────────────────────────────────────────────
   Màn đăng nhập: đảo sảnh chạy phía sau (tối đi), bảng đăng nhập / đăng ký ở giữa.
───────────────────────────────────────────── */
import { useState } from "react";
import { SignIn } from "../AccountPanel";
import MusicButton from "../MusicButton";
import HubIsland from "./HubIsland";
import { Edges } from "./Stage";

export default function LoginScreen() {
  const [mode, setMode] = useState("login");
  return (
    <div className="sw-login">
      <HubIsland interactive={false} />
      <div className="sw-login-dim" />
      <Edges>
        {/* đổi: logo, bảng, chân trang xếp dọc theo đúng chiều cao cửa sổ → không cắt logo, không đè chữ */}
        <div className="sw-login-col">
          <h1 className="sw-logo sw-logo-sm">SKY WAR</h1>
          <section className="sw-login-panel sw-card-box" aria-labelledby="sw-login-h">
            <h2 id="sw-login-h">{{ register: "Tạo tài khoản", forgot: "Quên mật khẩu" }[mode] ?? "Vào game"}</h2>
            <SignIn mode={mode} onMode={setMode} />
          </section>
          <p className="sw-login-foot">
            Không chiến pixel 2–4 người · <a href="/privacy.html" target="_blank" rel="noreferrer">Quyền riêng tư</a> · <a href="/terms.html" target="_blank" rel="noreferrer">Điều khoản</a>
          </p>
        </div>
        <MusicButton className="sw-corner-btn" />
      </Edges>
    </div>
  );
}
