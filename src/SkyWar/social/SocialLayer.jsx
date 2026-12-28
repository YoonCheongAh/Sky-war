/* Lớp xã hội đặt trong Stage của từng màn: hộp thoại hồ sơ / bạn bè / bảng xếp hạng + thẻ lời mời vào tổ, phòng ải.
   invite: màn này mời bạn vào đâu ("party" ở màn ghép trận, "coop" ở phòng ải, "room" ở phòng tuỳ chọn, null = không mời được) */
import { Edges } from "../hub/Stage";
import { useSocial } from "./SocialContext";
import { FramedAvatar } from "./SocialArt";
import ProfileCard from "./ProfileCard";
import Leaderboard from "./Leaderboard";
import FriendsPanel from "./FriendsPanel";
import { stageLabel } from "../skyWarExpedition";

export default function SocialLayer({ invite = null }) {
  const s = useSocial();
  if (!s) return null;
  const d = s.dialog;
  return (
    <Edges>
      {s.invites.length > 0 && (
        <div className="sw-invites" role="region" aria-label="Lời mời">
          {s.invites.map(inv => (
            <div key={`${inv.from.id}-${inv.at}`} className="sw-invite sw-panel" role="alert">
              <FramedAvatar name={inv.from.name} avatar={inv.from.avatar} size={36} />
              <p><b>{inv.from.name}</b> {inv.kind === "party" ? "mời bạn vào tổ bay" : inv.kind === "room" ? "mời bạn vào phòng đấu" : `mời bạn đánh ải ${stageLabel(inv.stage)} cùng`}</p>
              <button className="sw-btn sw-btn-sm sw-btn-primary" onClick={() => s.acceptInvite(inv)}>Vào</button>
              <button className="sw-btn sw-btn-sm" onClick={() => s.dropInvite(inv)} aria-label="Bỏ qua">✕</button>
            </div>
          ))}
        </div>
      )}
      {d?.kind === "profile" && <ProfileCard key={d.id} id={d.id} />}
      {d?.kind === "top" && <Leaderboard />}
      {d?.kind === "friends" && <FriendsPanel invite={invite} dmId={d.dm} />}
    </Edges>
  );
}
