/* Bảng cách chơi (phím, luật, vật phẩm) */
import { ITEM_TYPES } from "../skyWarEngine";
import { TEAM_MAX } from "../skyWarTeams";
import { DEFAULT_CFG } from "../skyWarConfig";
import ItemIcon from "../ItemIcon";
import { BitIcon } from "../SkyWarArt";
import { EMOTES, EMOTE_COLORS } from "../skyWarEmotes";

export function ControlsHelp() {
  return (
    <div className="sw-rules">
      <div><b>Bay</b><br /><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> hoặc <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd></div>
      <div><b>Ngắm 360°</b><br />Rê chuột, mũi máy bay luôn quay theo con trỏ</div>
      <div><b>Bắn</b><br />Chuột trái (giữ để bắn liên tục) hoặc <kbd>Space</kbd><br />Nhặt tên lửa thì có {DEFAULT_CFG.missileTime} giây để phóng bằng chuột phải hoặc <kbd>E</kbd>. Đang bay mà gặp kẻ khác gần hơn, tên lửa tự đổi mục tiêu. Đuổi {DEFAULT_CFG.missileLife} giây không trúng thì nó biến mất. Tên lửa biết lượn vòng qua núi, cua gấp khi nó tới gần để né.</div>
      <div><b>Biểu cảm</b><br />{EMOTES.map(e => <span key={e.key} className="sw-emote" style={{ marginRight: 12 }}><kbd>{e.key}</kbd><BitIcon rows={e.rows} colors={EMOTE_COLORS} size={2} />{e.name}</span>)}<br />Đang tàng hình thì không hiện được.</div>
      <div><b>Đạn có hạn</b><br />Mặc định {DEFAULT_CFG.ammoStart} viên mỗi ván, bắn {DEFAULT_CFG.fireRate} viên/giây. Hết đạn thì nhặt hộp băng đạn.</div>
      <div><b>Luật</b><br />Mỗi ván 1 mạng. Núi cản máy bay và đạn nhưng đâm vào không mất máu. Hai máy bay đâm nhau thì nổ, mỗi bên mất {DEFAULT_CFG.collideDmg} máu (bên có khiên chỉ mất khiên). Thắng {DEFAULT_CFG.wins} ván là vô địch. Chủ phòng chỉnh được mọi chỉ số.</div>
      <div><b>Chia phe</b><br />Hai phe, mỗi phe một màu, tối đa {TEAM_MAX} người. Hạ hết phe kia là thắng ván. Đạn bay xuyên qua đồng đội, đâm đồng đội chỉ bị đẩy ra. Hai phe lệch người vẫn chơi được.</div>
      <div><b>Bo thu dần</b><br />Đánh được {DEFAULT_CFG.zoneAfter / 60} phút thì vùng an toàn co về một điểm ngẫu nhiên trong {DEFAULT_CFG.zoneTime} giây. Ở ngoài bo mất {DEFAULT_CFG.zoneDmg} máu mỗi giây, khiên không đỡ được.</div>
      <div><b>Vật phẩm</b><ul>{Object.entries(ITEM_TYPES).map(([k, t]) => <li key={k}><ItemIcon type={k} />{t.label}</li>)}</ul></div>
    </div>
  );
}
