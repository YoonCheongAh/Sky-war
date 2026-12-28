/* Hình trợ thủ: drone pixel (skyWarDroneArt.js) trong khung màu theo độ hiếm + biểu tượng chỉ số ở góc.
   Kèm hình mảnh sắt / mảnh trợ thủ cho giao diện. */
import ItemIcon from "../ItemIcon";
import { BitIcon } from "../SkyWarArt";
import { droneRows, droneColors, droneOf } from "../skyWarDroneArt";
import { SCRAP_ROWS, SCRAP_COLORS, SHARD_ROWS, SHARD_COLORS, LOOT_ART } from "../skyWarLootArt";

export const Scrap = ({ size = 2 }) => <BitIcon rows={SCRAP_ROWS} colors={SCRAP_COLORS} size={size} />;
export const Shard = ({ size = 2 }) => <BitIcon rows={SHARD_ROWS} colors={SHARD_COLORS} size={size} />;
/** Hình một loại đồ rơi theo khoá bảng rơi: s sắt, h mảnh trợ thủ, c lõi, l chip may mắn, f thẻ bảo hiểm */
export const LootIcon = ({ k, size = 2 }) => <BitIcon rows={LOOT_ART[k].rows} colors={LOOT_ART[k].colors} size={size} />;
const COIN = [".###.", "#yyw#", "#yyy#", "#yyy#", ".###."];
const Coin = ({ size = 3 }) => <BitIcon rows={COIN} size={size} colors={{ "#": "#b07a0c", y: "#ffbd20", w: "#fff3c4" }} />;
const vn = n => n.toLocaleString("vi-VN");

/** Ví ở góc phải: vàng, mảnh sắt, mảnh trợ thủ */
export function Wallet({ user }) {
  return (
    <div className="sw-wallet">
      <div className="sw-res sw-panel" title="Mảnh sắt: nâng cấp máy bay ở Xưởng" aria-label={`Mảnh sắt: ${vn(user?.scrap ?? 0)}`}><Scrap size={3} /><b>{vn(user?.scrap ?? 0)}</b></div>
      <div className="sw-res sw-panel" title="Mảnh trợ thủ: nâng cấp trợ thủ ở Cửa hàng" aria-label={`Mảnh trợ thủ: ${vn(user?.shards ?? 0)}`}><Shard size={3} /><b>{vn(user?.shards ?? 0)}</b></div>
      <div className="sw-res sw-panel" aria-label={`Vàng: ${vn(user?.gold ?? 0)}`}><Coin size={5} /><b>{vn(user?.gold ?? 0)}</b></div>
    </div>
  );
}


const INK = "#2a2f42";
// biểu tượng 7×7 cho các chỉ số không có hình vật phẩm
const ICONS = {
  speed: { rows: ["o.o....", ".o.o...", "..o.o..", "...o.o.", "..o.o..", ".o.o...", "o.o...."], colors: { o: "#7fd0ff" } },
  hp: { rows: [".oo.oo.", "orrorro", "orrrrro", "orrrrro", ".orrro.", "..oro..", "...o..."], colors: { o: INK, r: "#fc683b" } },
  dmg: { rows: ["...o...", "..oyo..", "..oyo..", "..oyo..", ".oyyyo.", ".ooooo.", "..o.o.."], colors: { o: INK, y: "#ffbd20" } },
  gold: { rows: [".ooooo.", "oyyyywo", "oyyyyyo", "oyyyyyo", "oyyyyyo", "oyyyyyo", ".ooooo."], colors: { o: "#b07a0c", y: "#ffbd20", w: "#fff3c4" } },
  exp: { rows: ["...o...", "..obo..", "oobbboo", ".obbbo.", ".obobo.", "obo.obo", "o.....o"], colors: { o: INK, b: "#7fd0ff" } },
  ace: { rows: ["...o...", "..oyo..", "ooyyyoo", ".oyyyo.", ".oyoyo.", "oyo.oyo", "o.....o"], colors: { o: INK, y: "#ffbd20" } },
  guard: { rows: ["ooooooo", "obbwbbo", "obwwwbo", "obbwbbo", ".obbbo.", "..obo..", "...o..."], colors: { o: INK, b: "#2cc5f6", w: "#ffffff" } },
};
const ITEM_ICON = { heal: "heal", ammo: "ammo", shield: "shield", stealth: "stealth", missile: "missile", rapid: "rapid" };

export function StatIcon({ icon, scale = 1.5 }) {
  if (ITEM_ICON[icon]) return <ItemIcon type={ITEM_ICON[icon]} scale={scale} />;
  const ic = ICONS[icon];
  return ic ? <BitIcon rows={ic.rows} colors={ic.colors} size={Math.round(scale * 3)} /> : null;
}

/** Hình trợ thủ (drone), dáng theo cấp lv. owned = false → tối màu (chưa thuê) */
export function HelperFace({ helper, lv = 1, owned = true, size = 72 }) {
  const px = Math.max(2, Math.floor((size * 0.72) / 13)); // đời 1 lấp ~3/4 khung, đời 2–3 to hơn một chút
  const form = droneOf(helper.id, lv) ?? helper;
  return (
    <span className={`sw-hface r-${helper.rarity}${owned ? "" : " locked"}`} style={{ width: size, height: size }} role="img" aria-label={helper.name}>
      <span className="sw-hface-drone"><BitIcon rows={droneRows(form)} colors={droneColors(form)} size={px} /></span>
      <span className="sw-hface-ic" aria-hidden="true"><StatIcon icon={helper.icon} scale={1} /></span>
    </span>
  );
}
