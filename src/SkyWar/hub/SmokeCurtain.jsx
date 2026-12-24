/* ─────────────────────────────────────────────
   Màn khói nối màn tải với màn sau (sảnh / đăng nhập): khói bung từ thân rồng phủ kín cửa sổ,
   lúc đó mới đổi màn (onCovered), rồi mây dạt ra. Nằm ngoài Stage để không bị gỡ khi đổi màn.
───────────────────────────────────────────── */
import { useEffect, useRef } from "react";
import { sfx, soundOn } from "../skyWarSound";
import { STAGE_W, STAGE_H, measure } from "./stageFit";
import { SMOKE_COVER, SMOKE_HOLD, SMOKE_OPEN, drawSmoke, smokeField, warmSmoke } from "./loadArt";

const BOSS = { x: 905, y: 372 };

export default function SmokeCurtain({ safe, onCovered, onDone }) {
  const canvas = useRef(null);
  const cb = useRef({ onCovered, onDone });
  useEffect(() => { cb.current = { onCovered, onDone }; }, [onCovered, onDone]);
  useEffect(() => {
    const cv = canvas.current, v = measure(safe);
    const w = Math.ceil(v.w / v.k), h = Math.ceil(v.h / v.k); // cùng tỉ lệ điểm ảnh với khung
    cv.width = w; cv.height = h;
    const g = cv.getContext("2d");
    warmSmoke();
    g.imageSmoothingEnabled = false;
    const F = smokeField(w, h, w / 2 + BOSS.x - STAGE_W / 2, h / 2 + BOSS.y - STAGE_H / 2);
    let raf = 0, last = performance.now(), t = 0, told = false;
    const tick = now => {
      // đổi màn làm khựng một nhịp: chỉ tính tối đa 50ms mỗi khung để mây không nhảy cóc
      t += Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const open = Math.max(0, t - SMOKE_COVER - SMOKE_HOLD);
      drawSmoke(g, F, t, open);
      if (!told && t >= SMOKE_COVER) { told = true; if (soundOn()) sfx.loadClear(); cb.current.onCovered(); }
      if (open >= SMOKE_OPEN) cb.current.onDone();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [safe]);
  return <canvas ref={canvas} className="sw-curtain" aria-hidden="true" />;
}
