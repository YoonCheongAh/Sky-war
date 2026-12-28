/* ─────────────────────────────────────────────
   Vòng nâng cấp: khu riêng trên đảo, bên trong là vòng quay WheelBay.
   Màu nền / khung như mọi màn khác, chỉ thêm đèn neon (.sw-neon trong progressStyles.js).
───────────────────────────────────────────── */
import useEscExit from "../useEscExit";
import { useAuth } from "../../auth/AuthContext";
import { Wallet } from "./HelperArt";
import WheelBay from "./WheelBay";

export default function WheelScreen({ onExit }) {
  const { user } = useAuth();
  useEscExit(onExit);
  return (
    <div className="sw-shop sw-neon">
      <header className="sw-shop-head">
        <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
        <h1 className="sw-title">Vòng nâng cấp</h1>
        <Wallet user={user} />
      </header>
      <WheelBay />
    </div>
  );
}
