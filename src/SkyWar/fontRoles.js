/* ─────────────────────────────────────────────
   Phân vai font (ghép CUỐI cùng sau mọi CSS khác để đè đúng chỗ).
   Font khai báo ở index.html, token ở skyWarTheme.js:
   - --font-ui    Pixelify Sans VN: chữ giao diện, câu tiếng Việt (mặc định của .sw-shell / .sw-root)
   - --font-title Handjet 800: tiêu đề, nhãn in hoa, chữ lớn. Hẹp hơn Pixelify ~30% nên có chỗ để to hơn
   - --font-num   Jersey 20 chỉ cho chữ số: số đọc rõ hơn hẳn (chữ số Pixelify "5" giống "S", "2" giống "Z")
   - --font-code  Jersey 20 đủ Latin: logo, mã phòng
   - --font-title-num  tiêu đề có chữ số: số Jersey, chữ Handjet
   Thêm chỗ mới thì thêm bộ chọn vào đúng nhóm dưới đây, đừng đặt font-family rải rác.
───────────────────────────────────────────── */
export const FONT_STYLES = `
/* Tiêu đề & nhãn lớn */
.sw-card-box h2,.sw-shell .sw-card-box h2,.sw-shell .sw-modal h2,.sw-modal h2,.sw-modal h3,.sw-settings-head h2,
.sw-room-title,.sw-room-h,.sw-bay-empty,.sw-takeoff,.sw-killpop,.sw-mine-label{font-family:var(--font-title);}
/* Tiêu đề có lẫn chữ số */
.sw-round-label,.sw-strip-round,.sw-restart-title strong,.sw-replay strong,.sw-menu-item b,.sw-settings-sub{font-family:var(--font-title-num);}
/* Handjet hẹp nên tiêu đề mục cần to hơn chút mới giữ được thứ bậc với chữ thường */
.sw-modal h3,.sw-settings-sub{font-size:22px;letter-spacing:.5px;}

/* Con số (chữ cái đi kèm như "Lv", "EXP", "ván" vẫn hiện bằng Pixelify) */
.sw-lv,.sw-exp span,.sw-res b,.sw-mine-bar b,.sw-ammo-n,.sw-eff-n,.sw-strip .sw-pips b,.sw-ammo-max,.sw-zone b,.sw-count,.sw-num,.sw-gain,
.sw-room-rules b,.sw-ld-pct b,.sw-stats td,.sw-stats-wins,.sw-acc-stat b,
/* câu có chữ số (luật, giờ chờ): chữ cái tự rơi về Pixelify */
.sw-spin-note,.sw-spin-core,.sw-spin-boost small,.sw-spin-gain,.sw-spin-sure,.sw-party-note,.sw-party-modebtn span,.sw-hg-slot,.sw-hg-left,.sw-slot-note,.sw-queue-n,.sw-queue-rw small,.sw-dtest-note,.sw-dtest-detail li b{font-family:var(--font-num);}

/* Logo & mã phòng (Latin không dấu) */
.sw-logo,.sw-code strong,.sw-room-code strong,.sw-map-q{font-family:var(--font-code);}
`;
