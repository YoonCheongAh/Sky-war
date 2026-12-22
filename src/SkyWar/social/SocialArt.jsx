/* Ảnh đại diện có khung (theo skyWarProfile.FRAMES) và huy hiệu bậc rank dạng khiên pixel */
import UserAvatar from "../../components/UserAvatar";
import { BitIcon } from "../SkyWarArt";
import { frameOf, TIER_COLORS } from "../skyWarProfile";

export function FramedAvatar({ name, avatar, frame, size = 56, className = "" }) {
  const f = frameOf(frame);
  return (
    <span className={`sw-fav ${className}`} style={{ "--fa": f.a, "--fb": f.b, "--fc": f.c, "--fs": `${size}px` }} title={f.id !== "basic" ? `Khung: ${f.name}` : undefined}>
      <UserAvatar className="sw-fav-img" name={name} avatar={avatar || "/none.png"} />
      <i aria-hidden="true" />
    </span>
  );
}

const SHIELD = [".#######.", "#wssssss#", "#wsssssd#", "#ssssssd#", "#ssssssd#", "#ssssssd#", ".#ssssd#.", ".#ssssd#.", "..#sdd#..", "...###..."];
const SHIELD_Q = [".#######.", "#wssssss#", "#ws???ss#", "#s?sss?s#", "#ssss?ss#", "#sss?sss#", ".#sssss#.", ".#ss?ss#.", "..#sss#..", "...###..."];
/** Khiên theo bậc (id từ tierOf). Chưa xếp thì khiên xám có dấu ? */
export function TierIcon({ tid = "none", size = 2, label }) {
  const [d, s] = TIER_COLORS[tid] ?? TIER_COLORS.none;
  return (
    <span className="sw-tier-ic" role="img" aria-label={label} title={label}>
      <BitIcon rows={tid === "none" ? SHIELD_Q : SHIELD} size={size} colors={{ "#": "#1a1e2e", s, d, w: "#ffffff", "?": "#e9ecf3" }} />
    </span>
  );
}
