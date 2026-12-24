/* CSS của khung co giãn, màn tải, đăng nhập, tạo phi công, sảnh đảo và phòng chờ.
   Khung 1280×720 luôn được phóng theo cửa sổ nên kích thước ở đây là pixel cố định.
   Pixel dễ thương, thêm chút chất hàng không: đinh tán ở góc bảng, dải sọc vàng mảnh. */
/* Logo: chữ trắng, viền mực, khối nổi cam liền một mảng. Đơn vị là 1 điểm ảnh của font Jersey 20 (1/34 em),
   cỡ chữ của logo phải chia hết cho 34 thì điểm ảnh mới sắc */
const LU = 1 / 34;
const ring = (r, dy, color) => [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([x, y]) => `${(x * r * LU).toFixed(4)}em ${((y * r + dy) * LU).toFixed(4)}em 0 ${color}`);
const LOGO_BLOCK = [ring(2, 0, "var(--ink)"), ...[2, 3, 4, 5].map(y => ring(1, y, "#de4b1e")), ...[2, 4, 6].map(y => ring(2, y, "var(--ink)"))].flat().join(",");

export const HUB_STYLES = `
html:has(.sw-shell){scrollbar-gutter:auto;overflow:hidden;}
.sw-shell{position:fixed;inset:0;overflow:hidden;color:var(--text);font-family:var(--font-ui);font-size:17px;line-height:1.25;}
.sw-shell *{box-sizing:border-box;}
.sw-shell :focus-visible{outline:4px solid #fff;outline-offset:2px;}
.sw-st{position:absolute;left:50%;top:50%;width:1280px;height:720px;transform-origin:center;overflow:hidden;}
.sw-st canvas{image-rendering:pixelated;}
/* mới: lớp mép phủ cả cửa sổ, cùng tỉ lệ với khung; chỉ phần tử con mới nhận chuột */
.sw-edges{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;}
.sw-edges .sw-modal-bg,.sw-edges .sw-login-foot,.sw-edges .sw-corner-btn{pointer-events:auto;}
/* mới: lớp nền phủ cả cửa sổ, dưới khung (trận: bản đồ phóng to, mờ, tối đi để lấp hai dải thừa) */
.sw-back{position:absolute;inset:0;overflow:hidden;pointer-events:none;}
.sw-backdrop{position:absolute;left:-32px;top:-32px;width:calc(100% + 64px);height:calc(100% + 64px);object-fit:cover;filter:blur(12px) brightness(.45) saturate(.8);}

/* Tấm thép có đinh tán 4 góc */
.sw-shell .sw-card-box,.sw-panel{position:relative;border:4px solid var(--ink);border-radius:0;
  background:var(--rivet) left 3px top 3px/8px 8px no-repeat,var(--rivet) right 3px top 3px/8px 8px no-repeat,
    var(--rivet) left 3px bottom 3px/8px 8px no-repeat,var(--rivet) right 3px bottom 3px/8px 8px no-repeat,
    linear-gradient(#414a6c,#363e5c);
  box-shadow:inset 0 4px 0 rgba(255,255,255,.13),inset 0 -4px 0 rgba(0,0,0,.22),0 6px 0 rgba(26,30,46,.4);}
.sw-shell .sw-card-box::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:var(--haz);}
.sw-shell .sw-card-box{padding-top:22px;}
.sw-shell .sw-card-box h2,.sw-shell .sw-modal h2{font-size:26px;font-weight:400;line-height:1;margin:0 0 14px;color:var(--acc);}

/* Nút */
.sw-shell .sw-btn{min-height:48px;padding:8px 18px;border:4px solid var(--ink);border-radius:0;background:var(--panel2);color:var(--text);font:inherit;font-size:19px;line-height:1.1;cursor:pointer;
  box-shadow:inset 0 4px 0 rgba(255,255,255,.13),inset 0 -4px 0 rgba(0,0,0,.22);}
.sw-shell .sw-btn:hover:not(:disabled){background:var(--panel-hi);}
.sw-shell .sw-btn:active:not(:disabled){transform:translateY(4px);box-shadow:inset 0 4px 0 rgba(0,0,0,.3);}
.sw-shell .sw-btn:disabled{opacity:.5;cursor:not-allowed;}
.sw-shell .sw-btn-primary{background:var(--acc);color:var(--ink);box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk);}
.sw-shell .sw-btn-primary:hover:not(:disabled){background:var(--acc-hi);}
.sw-shell .sw-btn-ghost{background:transparent;box-shadow:none;}
/* Nút hiệu ứng (duyệt từ phác thảo): B nổi khối · C ánh kim lướt · E nhịp nạp · F nút biểu tượng */
.sw-shell .sw-btn-primary{box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk),0 6px 0 var(--ink);transform:translateY(-2px);transition:transform 60ms steps(2);}
.sw-shell .sw-btn-primary:hover:not(:disabled){transform:translateY(-4px);box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk),0 8px 0 var(--ink);}
.sw-shell .sw-btn-primary:active:not(:disabled){transform:translateY(4px);box-shadow:inset 0 4px 0 var(--acc-dk);}
.sw-shell .sw-btn-primary:disabled{transform:none;box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk);}
.sw-shell .sw-btn-shine{position:relative;overflow:hidden;}
.sw-shell .sw-btn-shine::before{content:"";position:absolute;top:0;bottom:0;left:-60px;width:24px;background:var(--text);opacity:.5;box-shadow:14px 0 0 color-mix(in srgb,var(--text) 50%,transparent);transform:skewX(-24deg);pointer-events:none;}
.sw-shell .sw-btn-shine:hover:not(:disabled)::before{animation:swSweep .55s steps(8) infinite;}
.sw-shell .sw-btn-pulse:not(:disabled){animation:swPulse 1.2s steps(4) infinite;}
.sw-shell .sw-icon-btn svg{transition:transform 80ms steps(2);}
.sw-shell .sw-icon-btn:hover svg{transform:rotate(-12deg) scale(1.15);}
@media (prefers-reduced-motion:reduce){.sw-shell .sw-btn-shine:hover::before,.sw-shell .sw-btn-pulse{animation:none;}.sw-shell .sw-icon-btn:hover svg{transform:none;}.sw-shell .sw-btn-primary{transition:none;}}
.sw-shell .sw-btn-block{width:100%;}
.sw-shell .sw-btn-sm{min-height:44px;padding:4px 14px;font-size:17px;}
.sw-shell .sw-btn-xs{min-height:32px;padding:0 10px;font-size:16px;border-width:3px;}
.sw-shell .sw-icon-btn{width:52px;min-height:48px;border:4px solid var(--ink);background:var(--panel2);color:var(--text);display:grid;place-items:center;cursor:pointer;
  box-shadow:inset 0 4px 0 rgba(255,255,255,.13),inset 0 -4px 0 rgba(0,0,0,.22);}
.sw-shell .sw-label{display:block;font-size:16px;color:var(--dim);margin:0 0 6px;}
.sw-shell .sw-input{width:100%;min-height:48px;padding:6px 12px;font:inherit;font-size:19px;margin-bottom:14px;border:4px solid var(--ink);border-radius:0;background:var(--well);color:var(--text);}
.sw-shell .sw-input:focus{border-color:var(--acc);outline:none;}
.sw-shell .sw-input.code{text-transform:uppercase;letter-spacing:.25em;}
.sw-shell .sw-input::placeholder{color:var(--faint);letter-spacing:.05em;}
.sw-shell .sw-tabs .sw-btn[aria-selected="true"]{background:var(--acc);color:var(--ink);}

/* Logo */
.sw-logo{margin:0;text-align:center;font-family:var(--font-title);font-weight:400;font-size:102px;line-height:1.15;color:#fff;letter-spacing:${LU * 2}em;text-shadow:${LOGO_BLOCK};}
.sw-logo-sm{font-size:68px;}

/* Màn tải */
.sw-load,.sw-login,.sw-hubscreen,.sw-hub,.sw-room{position:absolute;inset:0;}
/* mới: màn sau màn tải hiện dần lên, không chớp */
.sw-login,.sw-hubscreen,.sw-edges .sw-hud-top,.sw-edges .sw-hud-bot{animation:swFadeIn .35s ease-out both;}
@keyframes swFadeIn{from{opacity:0;}to{opacity:1;}}
@media (prefers-reduced-motion:reduce){.sw-login,.sw-hubscreen,.sw-login .sw-login-col{animation:none;}}
.sw-load-bg,.sw-hub-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;}
/* chữ + thanh máu rồng: bám mép cửa sổ (Edges); khung lỗi cao đúng bằng khung tải nên không xô lệch */
.sw-ld{position:absolute;inset:0;}
.sw-ld.won{opacity:0;transition:opacity .5s linear 1.05s;} /* chìm vào khói */
.sw-ld-scene{opacity:0;}
.sw-ld-scene.on{opacity:1;transition:opacity .4s ease-out;}
.sw-ld-logo{position:absolute;left:56px;top:36px;}
.sw-shell .sw-ld-go{align-self:center;margin:auto;min-width:280px;min-height:64px;font-size:29px;}
.sw-ld-box{position:absolute;left:56px;right:56px;bottom:34px;height:122px;display:flex;flex-direction:column;justify-content:space-between;
  color:#fff;text-shadow:2px 2px 0 var(--ink),-2px 2px 0 var(--ink),2px -2px 0 var(--ink),-2px -2px 0 var(--ink);}
.sw-ld-row{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;font-size:21px;}
.sw-ld-pct{flex:none;}
.sw-ld-pct b{display:inline-block;min-width:88px;text-align:right;font-weight:400;font-size:48px;line-height:1;}
.sw-ld-bar{position:relative;height:32px;border:4px solid var(--ink);background:var(--well);display:flex;justify-content:flex-end;}
.sw-ld-bar i{display:block;width:100%;height:100%;transform-origin:100% 50%;transition:transform .4s linear;background:var(--bad-hi);box-shadow:inset 0 5px 0 var(--bad-lt),inset 0 -5px 0 var(--err);}
.sw-ld-bar span{position:absolute;left:10px;top:0;line-height:24px;font-size:16px;}
.sw-ld-tip{font-size:18px;}
.sw-ld-tip b{color:var(--acc);font-weight:400;}
.sw-ld-err{height:100%;max-width:860px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:12px 20px 18px;
  background:var(--err);border:4px solid var(--ink);font-size:19px;text-shadow:none;pointer-events:auto;}
.sw-ld-err .sw-btn{flex:none;}
.sw-curtain{position:fixed;inset:0;z-index:50;width:100%;height:100%;image-rendering:pixelated;pointer-events:none;}
/* lúc mây đang tan (SmokeCurtain nằm ngay sau .sw-shell): giấu hộp đăng nhập / tạo phi công / giới thiệu sảnh để thấy trọn đảo,
   mây tan hết thì hiện dần. Chỉ dùng opacity, không dùng visibility, để autoFocus vẫn chạy */
.sw-login-dim,.sw-login .sw-pilot-panel,.sw-tour,.sw-tour-dim,.sw-tour-back{transition:opacity .7s ease-out .25s;}
.sw-shell:has(+ .sw-curtain) :is(.sw-login-dim,.sw-login-col,.sw-pilot-panel,.sw-tour,.sw-tour-dim,.sw-tour-back){opacity:0;transition:none;animation:none;}
.sw-shell:has(+ .sw-curtain) :is(.sw-login-col,.sw-pilot-panel,.sw-tour) *{pointer-events:none;}
.sw-load-err{display:flex;flex-direction:column;align-items:center;gap:12px;padding:14px 18px;background:var(--err);border:4px solid var(--ink);font-size:19px;text-align:center;}

/* Đăng nhập + tạo phi công */
.sw-login-dim{position:absolute;inset:0;background:rgba(26,30,46,.45);}
/* đổi: logo, bảng, chân trang xếp dọc trong lớp mép (đúng chiều cao cửa sổ thật) → không đè nhau, không bị cắt
   khi khung phóng lấp cửa sổ. Bảng tự co và cuộn nếu cửa sổ quá thấp. */
.sw-login-col{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:var(--sp-3);padding:10px var(--sp-4) 8px;
  pointer-events:none;animation:swFadeIn .7s ease-out .25s both;}
.sw-login-col > *{pointer-events:auto;}
.sw-login-col .sw-logo-sm{flex:none;line-height:1.1;padding-bottom:14px;}
.sw-shell .sw-login-panel{flex:0 1 auto;min-height:0;margin:auto 0;width:520px;min-height:480px;padding:18px 22px 12px;overflow:auto;scrollbar-width:none;} /* vẫn cuộn được nếu cần, nhưng không bao giờ chớp thanh cuộn */
/* đăng nhập và đăng ký cao bằng nhau, vừa khít khung: đổi tab không nhảy chỗ, không hiện thanh cuộn */
.sw-login-panel .sw-signin{min-height:258px;}
.sw-shell .sw-login-panel .sw-hint{margin:-6px 0 8px;line-height:20px;}
.sw-login-panel .sw-errpop{pointer-events:none;} /* bấm xuyên qua để vào ô nhập, lỗi tự tắt */
.sw-shell .sw-login-panel .sw-link{margin-top:6px;}
.sw-shell .sw-login-panel h2{margin-bottom:10px;}
.sw-login-panel .sw-tabs{margin-bottom:12px;}
.sw-login-panel .sw-input{margin-bottom:10px;}
.sw-login-panel .sw-or{margin:10px 0;}
.sw-pw-row{display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-3);}
.sw-login-foot{flex:none;margin:0;text-align:center;font-size:16px;color:#fff;text-shadow:2px 2px 0 var(--ink);}
.sw-login-foot{padding:2px 12px;background:var(--scrim);}
.sw-login-foot a{display:inline-block;padding:3px 2px;} /* vùng bấm ≥24px (WCAG 2.2) */ /* chữ vàng trên đảo sáng chỉ ~3:1, nền tối đưa lên >4.5:1 */
.sw-login-foot a{color:var(--acc);}
.sw-corner-btn{position:absolute;right:16px;top:16px;}
.sw-pilot-panel{position:absolute;left:50%;top:50%;width:640px;transform:translate(-50%,-50%);padding:28px 24px 22px;}
.sw-pilot-row{display:flex;gap:18px;align-items:flex-start;margin:6px 0 4px;}
.sw-pilot-big{width:112px;height:112px;flex:none;border:4px solid var(--ink);background:var(--well);display:grid;place-items:center;font-size:48px;}
.sw-pilot-big svg,.sw-me-av svg,.sw-acc-av svg,.sw-bay-av svg{width:100%;height:100%;display:block;}
.sw-pname-st{margin:-8px 0 10px;font-size:16px;color:var(--dim);min-height:24px;}
.sw-pname-st.ok{color:#9be07a;}
.sw-pname-st.bad{color:var(--bad-lt);}
.sw-pilot-actions{display:flex;justify-content:space-between;align-items:center;margin-top:16px;}
.sw-avpick{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;}
.sw-avopt{position:relative;aspect-ratio:1;padding:0;border:4px solid var(--ink);background:var(--well);cursor:pointer;overflow:hidden;}
.sw-avopt svg,.sw-avopt img{width:100%;height:100%;display:block;object-fit:cover;}
.sw-avopt:hover:not(:disabled){border-color:var(--faint);}
.sw-avopt.on{border-color:var(--acc);box-shadow:0 0 0 3px var(--acc);}
.sw-avopt small{position:absolute;left:0;right:0;bottom:0;background:rgba(26,30,46,.8);font-size:14px;color:#fff;}

/* Sảnh: biển tên */
.sw-plaques{position:absolute;inset:0;pointer-events:none;}
.sw-plaque{position:absolute;transform:translateX(-50%);pointer-events:auto;display:flex;align-items:center;gap:6px;white-space:nowrap;
  padding:0 10px 2px;border:3px solid var(--ink);background:#fff3d6;color:var(--ink);font:inherit;font-size:18px;line-height:1.1;cursor:pointer;
  box-shadow:inset 0 -3px 0 #d7b98a,0 4px 0 rgba(26,30,46,.45);}
.sw-plaque::after{content:"";position:absolute;left:50%;bottom:-9px;margin-left:-5px;border:5px solid transparent;border-top-color:var(--ink);}
.sw-plaque.locked{background:#b9bfd0;color:#3c4258;box-shadow:inset 0 -3px 0 #8d95ab,0 4px 0 rgba(26,30,46,.45);}
.sw-plaque.on{background:var(--acc);color:var(--ink);box-shadow:inset 0 -3px 0 var(--acc-dk),0 4px 0 rgba(26,30,46,.45);z-index:2;}
.sw-plaque.locked.on{background:#dfe3ee;}
/* mới: gợi ý cho người mới — nhãn vàng nảy nhẹ phía trên biển tên */
/* giới thiệu các khu: tối cả đảo, chừa vùng sáng quanh toà nhà */
.sw-tour-dim{position:absolute;inset:0;z-index:4;background:radial-gradient(circle at var(--tx) var(--ty),transparent 128px,rgba(26,30,46,.4) 129px,rgba(26,30,46,.4) 144px,rgba(26,30,46,.72) 145px);}

.sw-tour-back{position:absolute;inset:0;background:rgba(26,30,46,.72);}
.sw-tour{position:absolute;inset:0;pointer-events:auto;z-index:5;}
.sw-tour .sw-tour-card{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);box-sizing:border-box;width:600px;height:200px;padding:20px 22px 18px;display:flex;flex-direction:column;}
.sw-tour .sw-tour-card.top{bottom:auto;top:90px;}
.sw-shell .sw-tour-card h2{margin:0 0 8px;font-size:28px;line-height:1;}
.sw-tour-card p{flex:1;font-size:var(--fs-m);line-height:1.3;}
.sw-tour-row{display:flex;align-items:center;justify-content:space-between;}
.sw-tour-row .sw-btn{min-width:130px;}
.sw-plaque-hint{position:absolute;left:50%;bottom:calc(100% + 10px);transform:translateX(-50%);padding:2px 10px;white-space:nowrap;
  background:var(--acc);color:var(--ink);border:3px solid var(--ink);font-size:var(--fs-s);animation:swHint 1s steps(2) infinite;pointer-events:none;}
.sw-plaque-hint::after{content:"";position:absolute;left:50%;top:100%;margin-left:-6px;border:6px solid transparent;border-top-color:var(--ink);}
.sw-plaque.hint{outline:3px solid var(--acc);outline-offset:2px;}
@keyframes swHint{50%{transform:translate(-50%,-4px);}}
@media (prefers-reduced-motion:reduce){.sw-plaque-hint{animation:none;}}
.sw-tip{position:absolute;transform:translateX(-50%);pointer-events:none;padding:2px 12px;background:rgba(26,30,46,.9);border:3px solid var(--ink);color:#fff;font-size:17px;white-space:nowrap;z-index:3;}
.sw-tip b{color:var(--acc);font-weight:400;}

/* Thanh HUD sảnh (nằm trong <Edges>). --ek = tỉ lệ phóng của khung (Stage đặt).
   đổi: mỗi cụm tự co/giãn quanh góc của nó để kích thước thật trên màn hình luôn khoảng 0.85–1.1 lần thiết kế:
   cửa sổ to thì HUD không phình, cửa sổ nhỏ thì chữ không bé tí. */
.sw-hud-top,.sw-hud-bot{--hs:clamp(calc(.85 / var(--ek,1)),1,calc(1.1 / var(--ek,1)));position:absolute;left:12px;right:12px;display:flex;justify-content:space-between;gap:10px;pointer-events:none;}
.sw-hud-top{top:12px;align-items:flex-start;}
.sw-hud-bot{bottom:12px;align-items:flex-end;}
.sw-hud-top > *,.sw-hud-bot > *{pointer-events:auto;transform:scale(var(--hs));}
.sw-hud-top > :first-child{transform-origin:0 0;}
.sw-hud-top > :last-child{transform-origin:100% 0;}
.sw-hud-bot > :first-child{transform-origin:0 100%;}
.sw-hud-bot > :last-child{transform-origin:100% 100%;}
.sw-me{display:flex;align-items:center;gap:12px;padding:8px 14px 8px 8px;width:360px;}
.sw-me-av{width:60px;height:60px;flex:none;border:4px solid var(--ink);background:var(--well);display:grid;place-items:center;font-size:26px;}
.sw-me-info{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;}
.sw-me-name{display:flex;align-items:center;gap:8px;min-width:0;}
.sw-me-name b{flex:0 1 auto;min-width:0;font-weight:400;font-size:22px;line-height:1;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sw-me-rank{flex:none;line-height:0;filter:drop-shadow(2px 2px 0 var(--ink));}
.sw-me-name .sw-lv{margin-left:auto;}
.sw-lv{flex:none;font-style:normal;padding:0 6px;background:var(--acc);color:var(--ink);font-size:16px;line-height:1.2;border:2px solid var(--ink);}
.sw-exp{position:relative;height:20px;border:3px solid var(--ink);background:var(--well);}
.sw-exp i{display:block;height:100%;background:var(--exp);box-shadow:inset 0 3px 0 #c4ecff;}
.sw-exp span{position:absolute;inset:0;display:grid;place-items:center;font-size:16px;line-height:1;color:#fff;text-shadow:2px 2px 0 var(--ink);}
.sw-res{display:flex;align-items:center;gap:10px;min-height:56px;padding:6px 18px 6px 14px;font-size:22px;}
.sw-res b{font-weight:400;color:#fff;font-family:var(--font-title);font-size:28px;line-height:1;}
.sw-res svg{flex:none;}

.sw-join{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 16px;}
.sw-join label{font-size:18px;color:var(--acc);white-space:nowrap;}
.sw-shell .sw-join .sw-input{width:170px;min-height:44px;margin:0;font-size:19px;padding:4px 10px;}
.sw-hud-btns{display:flex;gap:8px;}
.sw-toast{position:absolute;left:50%;top:100px;transform:translateX(-50%);padding:6px 18px;background:rgba(26,30,46,.92);border:4px solid var(--acc);
  font-size:21px;color:#fff;animation:swToastIn .2s steps(3);z-index:5;}

/* Hộp thoại */
/* đổi: flex + max-height:100% → hộp thoại luôn vừa chiều cao vùng chứa (cửa sổ thật khi nằm trong <Edges>), dài thì cuộn bên trong */
.sw-shell .sw-modal-bg{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(26,30,46,.72);}
.sw-shell .sw-modal{width:min(480px,100%);max-height:100%;overflow:auto;padding:26px 20px 20px;position:relative;}
.sw-shell .sw-modal-wide{width:1100px;}
.sw-shell .sw-modal-x{position:absolute;top:16px;right:14px;min-height:40px;min-width:40px;padding:0;z-index:1;}
.sw-menu{width:540px;}
.sw-menu-item{display:grid;grid-template-columns:1fr auto;gap:2px 10px;width:100%;margin-top:10px;padding:10px 14px;text-align:left;
  border:4px solid var(--ink);background:var(--well);color:var(--text);font:inherit;cursor:pointer;}
.sw-menu-item:hover{background:var(--panel2);border-color:var(--acc);}
.sw-menu-item b{font-weight:400;font-size:21px;color:var(--acc);}
.sw-menu-item span{grid-column:1;font-size:16px;color:var(--dim);line-height:1.15;}
.sw-menu-item em{grid-row:1 / span 2;grid-column:2;align-self:center;font-style:normal;font-size:16px;padding:0 6px;background:#b9bfd0;color:var(--ink);}
/* Bảng luật + chọn máy bay bên trong hộp thoại: bỏ khung riêng */
.sw-shell .sw-modal .sw-settings{margin:0;padding:0;border:0;background:none;box-shadow:none;}

/* Phòng chờ */
.sw-room{background:var(--bg) conic-gradient(var(--bg-check) 25%,transparent 0 50%,var(--bg-check) 0 75%,transparent 0) 0 0/32px 32px;}
.sw-room-wait{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-size:22px;background:var(--bg);}
.sw-room-top{position:absolute;left:16px;right:16px;top:14px;height:56px;display:flex;align-items:center;gap:10px;}
.sw-room-title{padding:8px 18px;font-size:22px;color:var(--acc);letter-spacing:2px;}
.sw-room-code{display:flex;align-items:center;gap:10px;padding:6px 16px;color:var(--text);font:inherit;cursor:pointer;}
.sw-room-code span{color:var(--dim);font-size:16px;}
.sw-room-code strong{font-family:var(--font-title);font-weight:400;font-size:28px;letter-spacing:.12em;color:var(--acc);}
.sw-room-code small{font-size:16px;color:var(--dim);}
.sw-room-count{margin-left:auto;color:var(--dim);font-size:19px;}
.sw-room-h{margin:0 0 10px;font-size:19px;font-weight:400;color:var(--acc);letter-spacing:2px;display:flex;align-items:center;gap:10px;}
.sw-room-h::after{content:"";flex:1;height:4px;background:repeating-linear-gradient(90deg,var(--line) 0 8px,transparent 8px 12px);}
.sw-room-crew{position:absolute;left:16px;top:84px;width:620px;height:512px;padding:14px 16px;}
.sw-room-mid{position:absolute;left:648px;top:84px;width:300px;height:512px;padding:14px 14px;display:flex;flex-direction:column;gap:10px;}
.sw-room-plane{position:absolute;left:960px;top:84px;width:304px;height:512px;padding:14px 14px;display:flex;flex-direction:column;gap:10px;}
.sw-room-mid .sw-room-h,.sw-room-plane .sw-room-h{margin:0;}

.sw-bays{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.sw-bays.team{grid-template-columns:1fr;gap:8px;}
.sw-bay{position:relative;height:216px;display:flex;flex-direction:column;border:4px solid var(--ink);border-top:10px solid var(--pc);background:var(--well);overflow:hidden;}
.sw-bay.compact{height:124px;}
.sw-bay.me{outline:4px solid var(--acc);outline-offset:-2px;}
.sw-bay.off{opacity:.55;}
.sw-bay-head{display:flex;align-items:center;gap:10px;padding:8px 10px;}
.sw-bay-av{width:56px;height:56px;flex:none;border:3px solid var(--ink);background:var(--well);display:grid;place-items:center;font-size:24px;}
.sw-bay.compact .sw-bay-av{width:44px;height:44px;}
.sw-bay-who{flex:1;min-width:0;display:flex;flex-direction:column;}
.sw-bay-who b{font-weight:400;font-size:21px;line-height:1.1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sw-bay-who span{font-size:16px;color:var(--dim);}
.sw-bay-host{position:absolute;top:8px;right:8px;line-height:0;}
.sw-bay-plane{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  background:linear-gradient(var(--sky),var(--sky2));border-top:3px solid var(--ink);}
/* đổi: chỉ nhãn hạng máy bay có nền (trước "span" dính cả hình máy bay → ô trắng sau máy bay) */
.sw-bay-kind{font-size:16px;color:var(--text);background:var(--scrim);padding:0 6px;}
.sw-bay.compact .sw-bay-plane{flex-direction:row;gap:12px;}
.sw-bay.empty{align-items:center;justify-content:center;gap:4px;border-top-color:var(--ink);background:repeating-linear-gradient(135deg,var(--well) 0 14px,#2a3148 14px 28px);}
.sw-bay-empty{font-size:26px;color:var(--faint);letter-spacing:6px;}
.sw-bay.empty small{font-size:var(--fs-s);color:var(--dim);}
.sw-crew-teams{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
.sw-crew-team{border-top:8px solid var(--tc);padding-top:6px;}
.sw-crew-team-h{display:flex;align-items:center;gap:8px;min-height:36px;margin-bottom:6px;}
.sw-crew-team-h b{font-weight:400;font-size:21px;}
.sw-crew-team-h span{color:var(--dim);margin-right:auto;}

.sw-room-map{position:relative;aspect-ratio:16/9;border:4px solid var(--ink);overflow:hidden;display:grid;place-items:center;}
.sw-room-map canvas{position:absolute;inset:0;width:100%;height:100%;}
.sw-room-map b{position:absolute;left:0;right:0;bottom:0;padding:0 8px;background:rgba(26,30,46,.85);font-weight:400;font-size:18px;}
.sw-room-map .sw-map-q{position:relative;font-family:var(--font-title);font-size:45px;color:#fff;text-shadow:4px 4px 0 var(--ink);}
.sw-room-modes{display:flex;}
.sw-room-modes .sw-btn{flex:1;}
.sw-room-modes .sw-btn + .sw-btn{margin-left:-4px;}
.sw-room-modes [aria-checked=true]{background:var(--acc);color:var(--ink);opacity:1;}
.sw-room-rules{list-style:none;margin:0;padding:0;display:grid;gap:4px;}
.sw-room-rules li{display:flex;justify-content:space-between;padding:2px 10px;background:var(--well);font-size:17px;}
.sw-room-rules span{color:var(--dim);}
.sw-room-rules b{font-weight:400;}
.sw-room-custom{margin:0;padding:2px 8px;font-size:16px;color:var(--ink);background:var(--acc);}
.sw-room-mid .sw-btn-block:first-of-type{margin-top:auto;}
.sw-room-jet{display:grid;place-items:center;height:176px;border:4px solid var(--ink);
  background:linear-gradient(var(--sky),var(--sky2));}
/* đổi: bỏ vòng tròn trắng sau máy bay, thay bằng bóng đổ xuống "mặt đất" như trong trận */
.sw-room-jet .px-sprite,.sw-bay-plane .px-sprite{filter:drop-shadow(6px 10px 0 rgba(26,30,46,.28));}
.sw-room-jet-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
.sw-shell .sw-room-jet-btns .sw-btn{padding:8px 6px;}
.sw-room-jet-name{font-weight:400;font-size:21px;color:var(--pc,#fff);}
.sw-room-jet-note{margin:0;font-size:16px;color:var(--dim);line-height:1.15;}
.sw-room-plane .sw-colors{display:flex;gap:6px;margin:0;}
.sw-room-plane .sw-btn-block{margin-top:auto;}
.sw-room-bot{position:absolute;left:16px;right:16px;bottom:22px;height:92px;display:flex;align-items:stretch;gap:14px;}
.sw-room-status{flex:1;margin:0;display:flex;align-items:center;padding:0 20px;font-size:21px;color:#fff;}
.sw-takeoff{width:300px;border:4px solid var(--ink);font-family:var(--font-ui);font-size:45px;line-height:1;letter-spacing:6px;color:var(--ink);cursor:pointer;
  background:var(--haz) left top/100% 6px no-repeat,linear-gradient(var(--acc-hi),var(--acc));
  box-shadow:inset 0 -6px 0 var(--acc-dk),0 6px 0 rgba(26,30,46,.5);}
.sw-takeoff:hover:not(:disabled){filter:brightness(1.08);}
.sw-takeoff:active:not(:disabled){transform:translateY(4px);}
.sw-takeoff:disabled{filter:grayscale(.8) brightness(.7);cursor:not-allowed;}
.sw-takeoff.wait{display:grid;place-items:center;font-size:29px;color:var(--dim);background:var(--panel);box-shadow:none;cursor:default;}
@keyframes swToastIn{from{opacity:0;transform:translate(-50%,8px);}to{opacity:1;transform:translate(-50%,0);}}
.sw-hud-res{display:flex;align-items:flex-start;gap:8px;}
.sw-shell .sw-boost{color:var(--exp);font-size:var(--fs-s);}
.sw-shell .sw-boost b{color:var(--text);margin:0 4px;}
`;
