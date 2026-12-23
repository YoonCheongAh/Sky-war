import PixelSprite from "../PixelSprite";
import { BitIcon } from "../SkyWarArt";
import { getMap } from "../skyWarMaps";
import { FOES, stageOf, stageLabel, foeStats, trapText } from "../skyWarExpedition";
import { FoePortrait } from "./FoeBook";

const SKULL = [".ooooo.", "owwwwwo", "owowowo", "owwwwwo", ".owowo.", "..ooo.."];
export const Skull = () => <BitIcon rows={SKULL} size={3} colors={{ o: "#2a2f42", w: "#ffd0d8" }} />;

/** Biểu tượng một con quái trong đợt */
export function FoeIcon({ code }) {
  const f = FOES[code];
  if (f.boss) return <span className="sw-foe-ic boss" title={f.name}><FoePortrait code={code} size={30} />{f.name}</span>;
  if (f.ram || f.guard) return ( // hình riêng, không có trong bộ máy bay xám
    <span className={`sw-foe-ic${f.elite ? " elite" : ""}`} title={f.ram ? `${f.name}: lao vào người chơi rồi nổ` : `${f.name}: phát khiên cho đồng đội`}>
      <FoePortrait code={code} size={34} />
    </span>
  );
  return (
    <span className={`sw-foe-ic${f.elite ? " elite" : ""}${f.fire === "snipe" ? " snipe" : f.fire === "missile" ? " missile" : ""}`}
      title={f.fire === "snipe" ? `${f.name}: ngắm tia đỏ rồi bắn tỉa` : f.fire === "missile" ? `${f.name}: bắn tên lửa đuổi` : f.name}>
      <PixelSprite sheet="ship" i={12 + 4 * f.kind} scale={0.75} />
    </span>
  );
}

/* Huy hiệu tinh anh: sao vàng trên khiên đỏ, dùng chung cho dấu ải trên bản đồ và bảng ải */
const ELITE = ["ooooooo", "orryrro", "oryyyro", "oyyyyyo", "oryyyro", "oryryro", ".orrro.", "..ooo.."];
export const EliteBadge = ({ size = 3 }) => <BitIcon rows={ELITE} size={size} colors={{ o: "#1a1e2e", r: "#c8381f", y: "#ffd34d" }} />;

/** Dải báo ở đầu bảng ải: ải trùm (hình trùm lớn, nền đỏ) hoặc ải có tinh anh (số con).
 *  titleId: dải trùm kiêm luôn tiêu đề ải (bảng chọn ải), không có thì chỉ ghi tên trùm (phòng ải đã có tiêu đề riêng) */
export function StageThreat({ n, titleId }) {
  const codes = stageOf(n).waves.flatMap(w => [...w]);
  const boss = codes.find(c => FOES[c].boss), elites = codes.filter(c => FOES[c].elite).length;
  if (boss) return (
    <div className="sw-exboss">
      <FoePortrait code={boss} size={104} />
      <div>
        <span className="sw-exboss-tag">{titleId ? <>Ải <span className="sw-num">{stageLabel(n)}</span> · Trùm</> : "Ải trùm"}</span>
        {titleId ? <h2 id={titleId}>{FOES[boss].name}</h2> : <b>{FOES[boss].name}</b>}
        {titleId && <small>{getMap(stageOf(n).map).name} · {stageOf(n).waves.length} đợt</small>}
        {trapText(n) && <small className="sw-num">{trapText(n)}</small>}
        <small><span className="sw-num">{foeStats(boss, n).hp}</span> máu{elites > 0 && <> · <EliteBadge size={2} /> <span className="sw-num">{elites}</span> tinh anh</>}</small>
      </div>
    </div>
  );
  return elites > 0 && <p className="sw-exelite"><EliteBadge /><span>Có <span className="sw-num">{elites}</span> tinh anh, trâu hơn và bắn mạnh hơn</span></p>;
}
