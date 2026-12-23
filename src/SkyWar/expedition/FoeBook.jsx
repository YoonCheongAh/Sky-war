/* ─────────────────────────────────────────────
   Ải viễn chinh: thư viện kẻ địch (nút quyển sách) và bảng thông tin địch của từng đợt.
   - Hình quái vẽ lại bằng chính drawFoe trong trận (cắt sát hình, cache dataURL theo mã).
   - "Đã gặp" = có mặt trong ải đã qua (kể cả lính trùm gọi ra). Chưa gặp thì hiện bóng đen + ải sẽ gặp.
   - Chỉ số trong thư viện tính ở ải đầu tiên gặp; bảng đợt tính đúng ải đang xem (foeStats).
───────────────────────────────────────────── */
import { useState } from "react";
import { BitIcon } from "../SkyWarArt";
import { FOES, STAGES, CHAPTERS, SNIPE_CHARGE, foeStats, foeScale, stageLabel, expeditionCfg } from "../skyWarExpedition";
import { drawFoe } from "../skyWarFoeArt";
import { makeCanvas } from "../skyWarSprites";

/** Cách đánh của từng loại, viết theo luật trong skyWarBots.js */
const sec = v => String(v).replace(".", ",");
const FOE_NOTES = {
  b: "Lượn vòng quanh bạn ở tầm trung, thỉnh thoảng đổi chiều. Bắn từng viên một.",
  h: "Đứng xa, trôi ngang chậm và bắn đạn nặng. Máu dày nhưng xoay chậm: áp sát rồi vòng ra sau.",
  a: "Lấy đà ra xa rồi lao thẳng qua bạn, vừa lao vừa bắn. Rất nhanh nhưng máu mỏng.",
  B: "Lượn vòng như tiêm kích, mỗi lần bắn 3 viên toả hình quạt. Bay ngang để né.",
  H: "Mỗi lượt bắn 2 viên song song, máu rất dày. Đứng ngoài tầm rồi bắn từ từ.",
  A: "Lao qua bạn và xả 3 phát liền nhau rồi nghỉ: né đợt xả rồi phản công.",
  s: `Ngắm bằng tia đỏ ${sec(SNIPE_CHARGE)} giây rồi bắn một viên rất nhanh, rất đau. Thấy tia đỏ thì đổi hướng bay ngay.`,
  m: "Đứng xa bắn tên lửa đuổi theo bạn. Vòng gắt hoặc lượn quanh núi để cắt đuôi tên lửa.",
  S: "Ngắm bằng tia đỏ như xạ thủ nhưng bắn 3 viên toả ra cùng lúc: né thật xa khỏi tia.",
  M: "Lượn vòng và bắn 2 tên lửa đuổi toả hai bên. Ưu tiên hạ sớm.",
  X: "Trùm chương 1. Bắn quạt đạn vào bạn (3 → 5 → 7 viên khi mất máu), thêm vòng đạn toả mọi phía, gần chết thì bắn tên lửa. Còn dưới 60% máu thì nhả ong bắp cày và tiêm kích ra từ thân, tối đa 3 con trên sân, cứ 25 giây gọi bù cho đủ: hạ lính nhanh rồi dồn vào trùm.",
  Y: "Trùm chương 2. Lượn elip quanh giữa màn, xả xoắn ốc đạn lửa. Chiêu riêng HƠI THỞ LỬA: miệng rực sáng và hiện nón đỏ trước mặt, rồi phun luồng lửa quét ngang, thấy nón là bay vòng ra sau lưng. Mất máu thì thêm cầu lửa nổ toé thành vòng mảnh lửa (né xa quả cầu) và vòng lửa lớn. Gọi xạ thủ và pháo tên lửa hỗ trợ.",
};

Object.assign(FOE_NOTES, {
  c: "Không có súng: lao thẳng vào bạn rồi nổ. Máu mỏng, bắn hạ từ xa hoặc bẻ lái gắt ở phút cuối.",
  g: "Cứ vài giây phát khiên cho mọi đồng đội ở gần. Hạ nó trước, không thì đánh con nào cũng lâu.",
  G: "Khiên phát ra dày hơn hộ vệ thường, mỗi lần bắn 3 viên toả hình quạt. Luôn là mục tiêu số một.",
  t: "Nằm dưới đất nên bay qua được, xoay nòng bắn khi bạn vào tầm. Bắn hỏng được, đợt sau tự sửa lại. Không cần hạ để qua ải.",
  Z: "Trùm chương 3. Xả chữ thập đạn quay, rồi dừng lại ngắm nhiều tia đỏ cùng lúc: tìm khe giữa hai tia mà đứng. Mất máu thì thêm tên lửa, vòng đạn chừa một khe. Gọi drone cảm tử và hộ vệ.",
});

const TIER = f => (f.fixed ? ["", "Công trình"] : f.boss ? ["boss", "Trùm"] : f.elite ? ["elite", "Tinh anh"] : ["", "Thường"]);
const CH_FOES = [
  { id: 1, codes: ["b", "h", "a", "B", "H", "A", "X"] },
  { id: 2, codes: ["s", "m", "S", "M", "Y"] },
  { id: 3, codes: ["t", "c", "g", "G", "Z"] },
];

/** Các mã quái có trong ải n (kể cả lính trùm gọi ra) */
const foesOfStage = st => {
  const set = new Set(st.waves.flatMap(w => [...w]));
  if (st.turrets) set.add("t");
  for (const c of [...set]) for (const m of FOES[c]?.minions ?? "") set.add(m);
  return set;
};
/** Ải đầu tiên gặp mỗi loại quái */
const FIRST = {};
for (const st of STAGES) for (const c of foesOfStage(st)) FIRST[c] ??= st.n;
/** Các loại đã gặp: có trong ải đã qua */
const seenFoes = cleared => new Set(STAGES.filter(st => st.n <= cleared).flatMap(st => [...foesOfStage(st)]));

/* ── Hình quái: vẽ bằng drawFoe lên canvas tạm, cắt sát hình ── */
const portraits = new Map();
function portraitUrl(code) {
  if (portraits.has(code)) return portraits.get(code);
  const f = { ...FOES[code], code };
  const S = 280;
  const [c, g] = makeCanvas(S, S);
  g.imageSmoothingEnabled = false;
  drawFoe(g, { f, id: 1, ship: 12 + 4 * f.kind, scale: foeScale(f), x: S / 2, y: S / 2, a: -Math.PI / 2, hp: 1, maxHp: 1 }, 0, null);
  const px = g.getImageData(0, 0, S, S).data;
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (px[(y * S + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  let url = "";
  if (x1 >= 0) {
    const w = x1 - x0 + 1, h = y1 - y0 + 1, side = Math.max(w, h) + 4;
    const [o, og] = makeCanvas(side, side);
    og.drawImage(c, x0, y0, w, h, Math.floor((side - w) / 2), Math.floor((side - h) / 2), w, h);
    url = o.toDataURL();
  }
  portraits.set(code, url);
  return url;
}

export function FoePortrait({ code, size = 72, hidden = false }) {
  const url = portraitUrl(code);
  return (
    <span className={`sw-fb-pic${hidden ? " hidden" : ""}`} style={{ width: size, height: size }}>
      {url && <img src={url} alt="" draggable={false} />}
    </span>
  );
}

/* ── Biểu tượng ── */
const BOOK = [
  "ooooooooooo",
  "obbbbbbbbbo",
  "obwwwwwwwbo",
  "obbbbbbbbbo",
  "obwwwwbbbbo",
  "obbbbbbbbbo",
  "obbbbbbbbbo",
  "oyyyyyyyyyo",
  "owwwwwwwwwo",
  "ooooooooooo",
];
export const BookIcon = ({ size = 3 }) => <BitIcon rows={BOOK} size={size} colors={{ o: "#2a2f42", b: "#b8453f", w: "#fff3c4", y: "#ffbd20" }} />;
const INFO = [".oo.", ".oo.", "....", "ooo.", ".oo.", ".oo.", ".oo.", "oooo"];
export const InfoIcon = ({ size = 2 }) => <BitIcon rows={INFO} size={size} colors={{ o: "#2a2f42" }} />;

/* ── Thẻ thông tin một loại quái ở ải n ── */
const num = v => String(Math.round(v * 100) / 100).replace(".", ",");
export function FoeCard({ code, n, count = 0 }) {
  const f = foeStats(code, n);
  const [tier, tierName] = TIER(f);
  return (
    <article className={`sw-fb-card ${tier}`}>
      <FoePortrait code={code} size={f.boss ? 112 : 84} />
      <div className="sw-fb-body">
        <header>
          <h3>{f.name}{count > 1 && <span className="sw-num"> ×{count}</span>}</h3>
          <span className={`sw-fb-tier ${tier}`}>{tierName}</span>
        </header>
        <dl className="sw-fb-stats">
          <div><dt>Máu</dt><dd className="sw-num">{f.hp}</dd></div>
          <div><dt>Sát thương</dt><dd className="sw-num">{f.ram ? expeditionCfg(n).collideDmg : num(f.dmg)}</dd></div>
          {!f.ram && <div><dt>Bắn/giây</dt><dd className="sw-num">{num(f.fireRate)}</dd></div>}
          {!f.fixed && <div><dt>Tốc độ</dt><dd className="sw-num">{f.speed}</dd></div>}
          {!f.ram && <div><dt>Tầm bắn</dt><dd className="sw-num">{f.range}</dd></div>}
        </dl>
        <p>{FOE_NOTES[code]}</p>
        {f.minions && <p className="sw-fb-minion">Gọi lính: {[...f.minions].map(m => FOES[m].name).join(", ")}</p>}
      </div>
    </article>
  );
}

/** Bảng địch của một đợt: mỗi loại một thẻ, kèm số lượng (đánh cùng nhau số quái không đổi, chỉ trâu hơn) */
export function WaveInfo({ n, i, wave }) {
  const counts = {};
  for (const c of wave) counts[c] = (counts[c] ?? 0) + 1;
  return (
    <div className="sw-fb-wave">
      <h2 className="sw-room-h">Ải {stageLabel(n)} · Đợt <span className="sw-num">{i + 1}</span></h2>
      <p className="sw-fb-hint">Chỉ số tính ở ải này. Đánh cùng nhau số quái không đổi nhưng quái trâu và đau hơn.</p>
      <div className="sw-fb-list">
        {Object.entries(counts).map(([c, k]) => <FoeCard key={c} code={c} n={n} count={k} />)}
      </div>
    </div>
  );
}

/** Thư viện: mọi loại quái theo chương, đã gặp thì xem được chi tiết */
export function FoeLibrary({ cleared }) {
  const seen = seenFoes(cleared);
  const [pick, setPick] = useState(() => CH_FOES.flatMap(c => c.codes).find(c => seen.has(c)) ?? "b");
  const total = CH_FOES.reduce((a, c) => a + c.codes.length, 0);
  const known = seen.has(pick);
  return (
    <div className="sw-fb">
      <section className="sw-fb-grid" aria-label="Các loại kẻ địch">
        <h2 className="sw-room-h">Thư viện kẻ địch · đã gặp <span className="sw-num">{CH_FOES.flatMap(c => c.codes).filter(c => seen.has(c)).length}/{total}</span></h2>
        {CH_FOES.map(ch => (
          <div key={ch.id} className="sw-fb-group">
            <h3>{CHAPTERS.find(c => c.id === ch.id)?.name ?? `Chương ${ch.id}`}</h3>
            <div className="sw-fb-tiles">
              {ch.codes.map(c => {
                const ok = seen.has(c);
                const [tier] = TIER(FOES[c]);
                return (
                  <button key={c} type="button" className={`sw-fb-tile ${tier}${pick === c ? " on" : ""}${ok ? "" : " not"}`} aria-pressed={pick === c}
                    onClick={() => setPick(c)} aria-label={ok ? FOES[c].name : `Chưa gặp, sẽ gặp ở ải ${stageLabel(FIRST[c])}`}>
                    <FoePortrait code={c} size={56} hidden={!ok} />
                    <span>{ok ? FOES[c].name : "???"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </section>
      <section className="sw-fb-detail" aria-live="polite">
        {known ? <>
          <FoeCard code={pick} n={FIRST[pick]} />
          <p className="sw-fb-hint">Gặp lần đầu ở ải <span className="sw-num">{stageLabel(FIRST[pick])}</span>. Chỉ số trên tính ở ải đó, càng về sau quái càng trâu và đau hơn.</p>
        </> : (
          <div className="sw-fb-unknown">
            <FoePortrait code={pick} size={112} hidden />
            <h3>???</h3>
            <p>Chưa gặp kẻ địch này. Qua ải <span className="sw-num">{stageLabel(FIRST[pick])}</span> để mở thông tin.</p>
          </div>
        )}
      </section>
    </div>
  );
}
