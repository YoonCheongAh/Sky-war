/* Khung 1280×720 phóng / cắt thế nào cho vừa cửa sổ (Stage và màn khói dùng chung) */
export const STAGE_W = 1280, STAGE_H = 720;
export const measure = safe => {
  const w = window.innerWidth, h = window.innerHeight;
  const contain = Math.min(w / STAGE_W, h / STAGE_H), cover = Math.max(w / STAGE_W, h / STAGE_H);
  const k = safe ? Math.min(cover, Math.max(contain, Math.min(w / safe.w, h / safe.h))) : contain;
  // safe.stretch: cắt mép tới hạn mà vẫn hở thì kéo giãn một chiều thêm chút (tối đa stretch lần) cho kín
  const st = safe?.stretch || 1;
  const sx = Math.min(st, Math.max(1, w / (k * STAGE_W))), sy = Math.min(st, Math.max(1, h / (k * STAGE_H)));
  // phần khung bị cắt mỗi mép (pixel khung): HUD trong khung dùng --crop-x/--crop-y để lùi vào vùng thấy được
  const cx = Math.max(0, (STAGE_W - w / (k * sx)) / 2), cy = Math.max(0, (STAGE_H - h / (k * sy)) / 2);
  return { k, sx, sy, w, h, cx, cy };
};
