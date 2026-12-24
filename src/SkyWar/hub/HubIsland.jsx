/* ─────────────────────────────────────────────
   Đảo sảnh: canvas 1280×720 vẽ cảnh + toà nhà, rê chuột thì toà nhà sáng viền,
   bấm vào toà nhà hoặc biển tên của nó để mở.
───────────────────────────────────────────── */
import { useEffect, useMemo, useRef, useState } from "react";
import { prefersReducedMotion } from "../../shared/gameUi";
import { BitIcon } from "../SkyWarArt";
import { drawHub, hubArt, buildingBox } from "./hubArt";
import { STAGE_W, STAGE_H } from "./stageFit";

const LOCK = [".###.", "#...#", "#...#", "#####", "##.##", "##.##", "#####"];
export const LockIcon = () => <BitIcon rows={LOCK} size={2} colors={{ "#": "currentColor" }} />;

/** Điểm (x, y) theo toạ độ thế giới có trúng phần có màu của toà nhà không */
const alphaOf = new Map();
function hits(b, x, y) {
  const box = buildingBox(b);
  if (x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) return false;
  let data = alphaOf.get(b.id);
  if (!data) alphaOf.set(b.id, data = b.art.c.getContext("2d").getImageData(0, 0, b.w, b.h).data);
  const px = Math.floor((x - box.x) / 2), py = Math.floor((y - box.y) / 2);
  // nới 2 điểm ảnh quanh hình cho dễ trỏ
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const ix = px + dx, iy = py + dy;
    if (ix >= 0 && iy >= 0 && ix < b.w && iy < b.h && data[(iy * b.w + ix) * 4 + 3] > 0) return true;
  }
  return false;
}

export default function HubIsland({ onPick, interactive = true, focusId = null, hintId = null, badges = null }) {
  const canvas = useRef(null);
  const hoverRef = useRef(null);
  const [hover, setHover] = useState(null);
  const art = useMemo(() => hubArt(), []);
  const calm = useMemo(() => prefersReducedMotion(), []);
  const lit = hover ?? focusId;

  useEffect(() => { hoverRef.current = lit; }, [lit]);

  /* Vẽ ~30 khung/giây, dừng khi tab ẩn */
  useEffect(() => {
    const g = canvas.current.getContext("2d");
    g.imageSmoothingEnabled = false;
    let raf = 0, last = 0;
    const t0 = performance.now();
    const frame = now => {
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;
      last = now;
      drawHub(g, Math.max(0, now - t0) / 1000, hoverRef.current, { calm }); // khung rAF đầu có thể sớm hơn t0
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [calm]);

  const pick = e => {
    const r = canvas.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) * STAGE_W) / r.width, y = ((e.clientY - r.top) * STAGE_H) / r.height;
    for (let i = art.length - 1; i >= 0; i--) if (hits(art[i], x, y)) return art[i];
    return null;
  };

  return (
    <div className="sw-hub" onMouseLeave={() => setHover(null)}>
      <canvas ref={canvas} width={STAGE_W} height={STAGE_H} className="sw-hub-canvas" aria-hidden="true"
        style={{ cursor: interactive && hover ? "pointer" : "default" }}
        onMouseMove={interactive ? e => setHover(pick(e)?.id ?? null) : undefined}
        onClick={interactive ? e => { const b = pick(e); if (b) onPick?.(b); } : undefined} />
      {interactive && (
        <nav className="sw-plaques" aria-label="Các khu trên đảo">
          {art.map(b => {
            const box = buildingBox(b);
            return (
              <button key={b.id} type="button" className={`sw-plaque${b.locked ? " locked" : ""}${lit === b.id ? " on" : ""}${hintId === b.id ? " hint" : ""}`}
                style={{ left: b.x, top: Math.max(4, box.y - 30) }}
                onMouseEnter={() => setHover(b.id)} onFocus={() => setHover(b.id)} onBlur={() => setHover(null)}
                onClick={() => onPick?.(b)} aria-label={b.locked ? `${b.name}, chưa mở` : hintId === b.id ? `${b.name}, gợi ý cho người mới` : b.name}>
                {b.locked && <LockIcon />}{b.name}
                {badges?.[b.id] && <em className="sw-badge sw-plaque-badge" aria-label="có thưởng chờ nhận">!</em>}
                {/* mới: chỉ đường cho người mới vào lần đầu */}
                {hintId === b.id && <span className="sw-plaque-hint" aria-hidden="true">Mới chơi? Tập ở đây trước!</span>}
              </button>
            );
          })}
        </nav>
      )}
      {interactive && lit && !focusId && (() => {
        const b = art.find(a => a.id === lit);
        const box = buildingBox(b);
        const below = box.y + box.h + 8 < STAGE_H - 140;
        return (
          <div className={`sw-tip${below ? "" : " up"}`} role="presentation"
            style={{ left: Math.min(Math.max(b.x, 170), STAGE_W - 170), top: below ? box.y + box.h + 6 : box.y - 40 }}>
            {b.hint}{b.locked ? <b> · Sắp ra mắt</b> : null}
          </div>
        );
      })()}
    </div>
  );
}
