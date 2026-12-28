/* Đồ của Vòng nâng cấp rơi ở ải: dòng dự kiến rơi (bảng chọn ải, phòng ải) và dòng nhận được (bảng kết quả) */
import { LootIcon } from "../shop/HelperArt";
import { LOOT_ART } from "../skyWarLootArt";

/** loot = lootPreview(n). Hai ô: lõi, và chip / thẻ (chỉ ải có tinh anh hoặc trùm). Chỉ hình + số vì bốn ô phải vừa một hàng */
export function WheelDropRow({ loot }) {
  const { sure, chance } = loot.cores;
  return (
    <>
      <li className="core" aria-label={`Lõi năng lượng: ${sure ? `${sure}+` : `${chance}%`}`} title="Lõi năng lượng: dùng để quay ở Vòng nâng cấp.">
        <LootIcon k="c" size={3} /><b className="sw-num">{sure ? `${sure}+` : `${chance}%`}</b>
      </li>
      {loot.extra > 0 && (
        <li title="Chip may mắn hoặc Thẻ bảo hiểm cho Vòng nâng cấp: chỉ tinh anh và trùm rơi." aria-label={`Chip may mắn hoặc Thẻ bảo hiểm: ${loot.extra}%`}>
          <LootIcon k="l" /><LootIcon k="f" /><b className="sw-num">{loot.extra}%</b>
        </li>
      )}
    </>
  );
}

/** r = phần thưởng máy chủ trả { cores, chips, safes } */
export function WheelGot({ r }) {
  return [["c", r.cores], ["l", r.chips], ["f", r.safes]].map(([k, n]) => n > 0 && (
    <b key={k} className={`sw-exgot-loot k-${k}`} title={LOOT_ART[k].name}><LootIcon k={k} size={3} /> <span className="sw-num">+{n}</span></b>
  ));
}
