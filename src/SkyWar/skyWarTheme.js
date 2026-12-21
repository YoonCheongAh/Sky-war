/* ─────────────────────────────────────────────
   Biến thiết kế dùng chung cho cả Sky War: màu, font, cỡ chữ, khoảng cách.
   Muốn đổi tông cả game thì sửa ở đây. SkyWarShell chèn khối này trước mọi CSS khác.
   Quy ước nghĩa màu:
     --acc   vàng   = hành động chính, "của bạn", đang chọn
     --ok    xanh lá = máu, sẵn sàng
     --bad*  đỏ cam = nguy hiểm: máu thấp, hết đạn, bị bám, rời trận
     --zone* tím    = bo (vùng an toàn)
───────────────────────────────────────────── */
export const THEME_STYLES = `
.sw-shell,.sw-root{
  /* nền & khung */
  --ink:#1a1e2e;--bg:#262c42;--bg-check:#2b324b;--panel:#3a4261;--panel2:#4a5377;--panel-hi:#5d6892;
  --well:#252b40;--well2:#30374f;--line:#5a6488;
  /* chữ */
  --text:#fff;--dim:#cdd4e8;--faint:#a3acc9;
  /* nhấn */
  --acc:#ffbd20;--acc-hi:#ffce52;--acc-lt:#ffe39a;--acc-dk:#d08f00;
  --ok:#b6d53c;--ok-lt:#d6ec7c;--ok-dk:#92b115;--warn:#ffe066;
  --bad:#8e2a15;--bad-hi:#fc683b;--bad-lt:#ffb09a;--err:#a5321a;
  --zone:#4b2080;--zone-mid:#b06bff;--zone-lt:#e9c8ff;
  --sky:#8bd3e6;--sky2:#64bcd9;--exp:#7fd0ff;
  --scrim:rgba(26,30,46,.88);
  /* font & cỡ chữ (VT323 có đủ dấu tiếng Việt; Press Start 2P chỉ cho tên game, số, mã phòng) */
  --font-ui:'VT323',ui-monospace,monospace;--font-title:'Press Start 2P','VT323',monospace;
  --fs-xs:17px;--fs-s:19px;--fs-m:22px;--fs-l:26px;--fs-xl:34px;
  /* khoảng cách, viền, vùng bấm tối thiểu */
  --sp-1:4px;--sp-2:8px;--sp-3:12px;--sp-4:16px;--sp-5:24px;
  --bw:4px;--tap:44px;
  /* hoạ tiết */
  --bevel:inset 0 4px 0 rgba(255,255,255,.13),inset 0 -4px 0 rgba(0,0,0,.22);
  --haz:repeating-linear-gradient(135deg,#ffbd20 0 8px,#1a1e2e 8px 16px);
  --rivet:radial-gradient(circle,#aab3d4 0 2px,#2b3150 2px 3px,transparent 3.5px);
}
`;
