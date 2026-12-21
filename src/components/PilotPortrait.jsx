/* ─────────────────────────────────────────────
   12 chân dung phi công pixel (17×17) để chọn làm ảnh đại diện. Lưu là "px:0".."px:11".
   4 dáng: kính trên mắt / kính đẩy lên trán / có ria / tóc dài hai bên, mỗi dáng 3 bộ màu.
   o viền, c d l mũ (thường, tối, sáng), b đai da, y gọng kính, g tròng kính, s da, k mũi,
   e mắt, m miệng, h tóc, w khăn
───────────────────────────────────────────── */
export const PORTRAIT_COUNT = 12;

const TOP = [
  ".................",
  ".....ooooooo.....",
  "....occccccco....",
  "...occlccccddo...",
];
const BOTTOM = [
  "...owwwwwwwwwo...",
  "..oddwwwwwwwddo..",
  ".odccccwwwccccdo.",
];
const GOGGLES_DOWN = [
  ...TOP,
  "..occlccccccddo..",
  "..obbbbbbbbbbbo..",
  "..oyyyyyoyyyyyo..",
  "..oywggyoywggyo..",
  "..oygggyoygggyo..",
  "..oyyyyyoyyyyyo..",
  "..ocosssssssoco..",
  "..ocosssksssoco..",
  "..ocossmmmssoco..",
  "..odoosssssoodo..",
  ...BOTTOM,
];
const GOGGLES_UP = [
  ...TOP,
  "..oyyyyyoyyyyyo..",
  "..oywggyoywggyo..",
  "..oyyyyyoyyyyyo..",
  "..ocosssssssoco..",
  "..ocosesssesoco..",
  "..ocosssssssoco..",
  "..ocosssksssoco..",
  "..ocossmmmssoco..",
  "..odoosssssoodo..",
  "..odoosssssoodo..",
  ...BOTTOM,
];
const swap = (base, rows) => base.map((r, y) => rows[y] ?? r);
const SHAPES = [
  GOGGLES_DOWN,
  GOGGLES_UP,
  // ria mép
  swap(GOGGLES_UP, { 11: "..ocohhhhhhhoco..", 12: "..odoossmssoodo.." }),
  // tóc dài thả hai bên mũ
  swap(GOGGLES_UP, {
    7: "..ohosssssssoho..", 8: "..ohosesssesoho..", 9: "..ohosssssssoho..", 10: "..ohosssksssoho..",
    11: "..ohossmmmssoho..", 12: "..ohoosssssooho..", 13: "..ohhosssssohho..",
  }),
];

const HELMET = ["#c8694b", "#4a7db5", "#6a9a3c", "#d9a43a", "#8a5aa8", "#3e8f8c", "#b8453f", "#5a6a8a", "#c97a2e", "#4f9a6a", "#a54f7a", "#7a6a4a"];
const SKIN = ["#f2c49b", "#f7d0ab", "#c98a5e", "#96603f"];
const HAIR = ["#3a2d2a", "#7a4a35", "#d98a2b", "#e8c860", "#4a5170"];
const LENS = ["#3f6f9e", "#6fb8d8", "#c94f4f", "#4f9a6a"];
const SCARF = ["#ffffff", "#ffe39a", "#ffc2ad", "#d8f6ff"];
const BACK = ["#8bd3e6", "#ffe39a", "#c9e88a", "#d9c2ff", "#ffc2ad", "#b8e0ff"];

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return `#${((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, "0")}`;
};

/** id 0..11 → bảng màu + dáng */
// eslint-disable-next-line react-refresh/only-export-components
export function portraitLook(id) {
  const i = ((Number(id) % PORTRAIT_COUNT) + PORTRAIT_COUNT) % PORTRAIT_COUNT;
  const c = HELMET[i];
  return {
    rows: SHAPES[i % SHAPES.length],
    back: BACK[(i * 5) % BACK.length],
    colors: {
      o: "#2a2f42", c, d: shade(c, 0.72), l: shade(c, 1.3), b: "#7a4a35", y: "#dce1e7",
      g: LENS[(i * 3) % LENS.length], s: SKIN[(i * 7) % SKIN.length], k: shade(SKIN[(i * 7) % SKIN.length], 0.82),
      e: "#2a2f42", m: "#b4513f", h: HAIR[(i * 2) % HAIR.length], w: SCARF[(i * 3) % SCARF.length],
    },
  };
}

/** "px:3" → 3, còn lại → null */
// eslint-disable-next-line react-refresh/only-export-components
export const portraitId = avatar => {
  const m = /^px:(\d{1,2})$/.exec(String(avatar ?? ""));
  return m && Number(m[1]) < PORTRAIT_COUNT ? Number(m[1]) : null;
};

export default function PilotPortrait({ id, label = "" }) {
  const { rows, colors, back } = portraitLook(id);
  const runs = [];
  rows.forEach((row, y) => {
    for (let x = 0, x0 = 0; x < row.length; x = x0) {
      while (x0 < row.length && row[x0] === row[x]) x0++;
      if (colors[row[x]]) runs.push(<rect key={`${x}-${y}`} x={x} y={y} width={x0 - x} height="1" fill={colors[row[x]]} />);
    }
  });
  return (
    <svg viewBox="0 0 17 17" width="100%" height="100%" shapeRendering="crispEdges" style={{ display: "block" }} role="img" aria-label={label || "phi công"}>
      <rect width="17" height="17" fill={back} />
      {runs}
    </svg>
  );
}
