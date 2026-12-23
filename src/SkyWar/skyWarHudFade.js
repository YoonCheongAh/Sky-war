/* HUD trong trận: ô nào đang đè lên máy bay thì chỉ ô đó mờ đi (người dùng chọn "mờ từng ô").
   Tính cả máy bay địch, để không ai nấp được dưới panel. Địch đang tàng hình thì ô đứng yên, nếu không sẽ lộ vị trí. */
export const FADE_HOLD_S = 0.4; // máy bay rời đi chừng này giây ô mới rõ lại, bay lượn ở mép không bị nhấp nháy

/** Khung chữ nhật (toạ độ trận) của máy bay kèm tên và thanh máu.
 *  Nhãn nằm trên đầu; sát mép trên thì nhãn nằm dưới (giống drawPlaneLabel) */
export function planeBox(p) {
  const k = p.scale ?? 1, r = 30 * k, below = p.y < 78;
  const w = Math.max(r, p.bare ? 0 : 56);
  return { l: p.x - w, r: p.x + w, t: p.y - (below || p.bare ? r : 80), b: p.y + (below && !p.bare ? 80 : r) };
}

/** Các máy bay được tính: của mình, đồng đội, và địch đang thấy được */
export function fadePlanes(me, others, foes) {
  const list = me?.alive ? [me] : [];
  for (const d of others) if (d.alive && (d.mate || !d.st)) list.push(d);
  for (const d of foes) if (d.alive && !d.hidOn) list.push({ x: d.x, y: d.y, scale: d.f?.scale, bare: !!d.f?.boss });
  return list;
}

export const covers = (box, planes) => planes.some(p => {
  const q = planeBox(p);
  return q.r > box.l && q.l < box.r && q.b > box.t && q.t < box.b;
});

/** Gắn data-under cho từng ô [data-hud] đang đè lên máy bay. held: WeakMap ô → mốc giây hết mờ.
 *  Dùng thuộc tính riêng (không phải class) nên React vẽ lại HUD không xoá mất */
export function fadeHud(root, planes, t, held, W, H) {
  if (!root) return;
  const c = root.getBoundingClientRect();
  if (!c.width || !c.height) return;
  const kx = W / c.width, ky = H / c.height;
  const els = [...root.querySelectorAll("[data-hud]")];
  const on = els.map(el => {
    const r = el.getBoundingClientRect();
    if (r.width && covers({ l: (r.left - c.left) * kx, r: (r.right - c.left) * kx, t: (r.top - c.top) * ky, b: (r.bottom - c.top) * ky }, planes)) held.set(el, t + FADE_HOLD_S);
    return (held.get(el) ?? -1) > t;
  });
  els.forEach((el, i) => { if (el.hasAttribute("data-under") !== on[i]) el.toggleAttribute("data-under", on[i]); });
}

/** Phần thời gian còn lại 0..1 của hiệu ứng. full: { key: ms lúc mới nhặt }, nhặt thêm thì tính lại từ đầu */
export function effectLeft(full, key, left) {
  if (left <= 0) { full[key] = 0; return 0; }
  if (!full[key] || left > (full[`${key}_`] ?? 0) + 50) full[key] = left;
  full[`${key}_`] = left;
  return Math.min(1, left / full[key]);
}
