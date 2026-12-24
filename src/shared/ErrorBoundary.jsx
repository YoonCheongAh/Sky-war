import { Component } from "react";
import { reportError } from "./reportError";

/** Một màn bị lỗi khi vẽ thì hiện bảng này thay vì trang trắng */
export default class ErrorBoundary extends Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  componentDidCatch(e, info) {
    if (document.pointerLockElement) document.exitPointerLock();
    const at = info?.componentStack?.trim().split("\n")[0]?.trim() ?? "";
    reportError(e, `react ${at}`.slice(0, 60));
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="app-crash" role="alert">
        <div className="app-crash-box">
          <h1>Game gặp lỗi</h1>
          <p>Lỗi đã được ghi lại để sửa. Vàng, cấp và đồ của bạn nằm trên máy chủ nên không mất.</p>
          <button onClick={() => location.reload()} autoFocus>Tải lại game</button>
        </div>
      </div>
    );
  }
}
