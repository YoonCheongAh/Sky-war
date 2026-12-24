/* CSS chung của Sky War (phòng chờ, trận đấu). SkyWarShell chèn một lần cho cả game. */
export const GAME_STYLES = `
.sw-root{width:100%;min-height:100%;color:var(--text);padding:24px 16px 40px;box-sizing:border-box;
  font-family:var(--font-ui);font-size:17px;line-height:1.25;
  background:var(--bg) conic-gradient(var(--bg-check) 25%,transparent 0 50%,var(--bg-check) 0 75%,transparent 0) 0 0/32px 32px;}
.sw-root *{box-sizing:border-box;}
.sw-root :focus-visible{outline:4px solid #fff;outline-offset:2px;}
.sw-wrap{max-width:900px;margin:0 auto;}

/* Khung nổi kiểu pixel: viền đậm, mép trên sáng, mép dưới tối, không bo góc */
.sw-card-box,.sw-slot,.sw-pcard,.sw-chip,.sw-card,.sw-settings,.sw-rules div,.sw-btn,.sw-icon-btn,.sw-code{
  border:4px solid var(--ink);border-radius:0;background:var(--panel);
  box-shadow:inset 0 4px 0 rgba(255,255,255,.13),inset 0 -4px 0 rgba(0,0,0,.22);}

/* Đầu trang: ảnh bản đồ thật với đội máy bay */
.sw-hero{position:relative;height:200px;margin:0 0 20px;border:4px solid var(--ink);overflow:hidden;display:grid;place-items:center;align-content:center;gap:10px;}
.sw-hero-map{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;}
.sw-hero .px-sprite{position:absolute;filter:drop-shadow(10px 14px 0 rgba(20,24,48,.28));}
.sw-hero-fly{animation:swFly 2.4s steps(4) infinite alternate;}
/* Tiêu đề màn: Pixelify (dấu tiếng Việt rõ, chữ "i" không lẫn "l" như Handjet), viền mực 3px + khối nổi mực, gạch chân vàng */
.sw-title{position:relative;font-family:var(--font-ui);font-weight:400;text-align:center;line-height:1.15;
  font-size:clamp(26px,5vw,38px);margin:0 auto;width:fit-content;padding-bottom:12px;color:#fff;
  text-shadow:3px 0 0 var(--ink),-3px 0 0 var(--ink),0 3px 0 var(--ink),0 -3px 0 var(--ink),3px 3px 0 var(--ink),-3px 3px 0 var(--ink),3px -3px 0 var(--ink),-3px -3px 0 var(--ink),0 6px 0 var(--ink),3px 6px 0 var(--ink),-3px 6px 0 var(--ink);}
.sw-title::after{content:"";position:absolute;left:0;right:0;bottom:0;height:6px;background:var(--acc);box-shadow:0 0 0 3px var(--ink);}
.sw-sub{text-align:center;color:var(--dim);font-size:17px;margin:0 0 20px;}
.sw-hero .sw-sub{position:relative;margin:8px 12px 0;padding:2px 12px;background:var(--ink);color:#fff;}

.sw-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;}
.sw-card-box{padding:20px;display:flex;flex-direction:column;align-items:stretch;}
.sw-card-box .sw-btn{margin-top:auto;}
.sw-card-box h2{font-size:24px;font-weight:400;line-height:1;margin:0 0 14px;color:var(--acc);}
.sw-label{display:block;font-size:16px;color:var(--dim);margin:0 0 6px;}
.sw-input,.sw-field-num{border:4px solid var(--ink);border-radius:0;background:var(--well);color:var(--text);font:inherit;}
.sw-input{width:100%;min-height:48px;padding:6px 12px;font-size:19px;margin-bottom:14px;}
.sw-input::placeholder{color:var(--faint);}
.sw-input:focus,.sw-field-num:focus{border-color:var(--acc);outline:none;}
.sw-input.code{text-transform:uppercase;letter-spacing:.3em;}

.sw-btn{min-height:48px;padding:8px 18px;background:var(--panel2);color:var(--text);font:inherit;font-size:19px;line-height:1.1;cursor:pointer;}
.sw-btn:hover:not(:disabled){background:var(--panel-hi);}
.sw-btn:active:not(:disabled),.sw-icon-btn:active,.sw-code:active{transform:translateY(4px);box-shadow:inset 0 4px 0 rgba(0,0,0,.25);}
.sw-btn:disabled{opacity:.5;cursor:not-allowed;}
.sw-btn-primary{background:var(--acc);color:var(--ink);box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk);}
.sw-btn-primary:hover:not(:disabled){background:var(--acc-hi);}
.sw-btn-ghost{background:transparent;box-shadow:none;}
/* Nút hiệu ứng (duyệt từ phác thảo): B nổi khối · C ánh kim lướt · E nhịp nạp · F nút biểu tượng */
.sw-btn-primary{box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk),0 6px 0 var(--ink);transform:translateY(-2px);transition:transform 60ms steps(2);}
.sw-btn-primary:hover:not(:disabled){transform:translateY(-4px);box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk),0 8px 0 var(--ink);}
.sw-btn-primary:active:not(:disabled){transform:translateY(4px);box-shadow:inset 0 4px 0 var(--acc-dk);}
.sw-btn-primary:disabled{transform:none;box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk);}
.sw-btn-shine{position:relative;overflow:hidden;}
.sw-btn-shine::before{content:"";position:absolute;top:0;bottom:0;left:-60px;width:24px;background:var(--text);opacity:.5;box-shadow:14px 0 0 color-mix(in srgb,var(--text) 50%,transparent);transform:skewX(-24deg);pointer-events:none;}
.sw-btn-shine:hover:not(:disabled)::before{animation:swSweep .55s steps(8) infinite;}
.sw-btn-pulse:not(:disabled){animation:swPulse 1.2s steps(4) infinite;}
.sw-icon-btn svg{transition:transform 80ms steps(2);}
.sw-icon-btn:hover svg{transform:rotate(-12deg) scale(1.15);}
@media (prefers-reduced-motion:reduce){.sw-btn-shine:hover::before,.sw-btn-pulse{animation:none;}.sw-icon-btn:hover svg{transform:none;}.sw-btn-primary{transition:none;}}
@keyframes swSweep{to{left:calc(100% + 40px);}}
@keyframes swPulse{50%{box-shadow:inset 0 4px 0 var(--acc-lt),inset 0 -4px 0 var(--acc-dk),0 6px 0 var(--ink),0 0 0 6px color-mix(in srgb,var(--acc) 45%,transparent);}}
.sw-btn-block{width:100%;}
.sw-btn-sm{min-height:44px;padding:4px 12px;font-size:17px;}
.sw-error,.sw-note{margin:16px auto 0;max-width:900px;padding:10px 14px;border:4px solid var(--ink);font-size:17px;}
.sw-error{background:var(--err);color:#fff;}
.sw-note{background:var(--acc-lt);color:var(--ink);}

.sw-rules{margin-top:20px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;font-size:16px;color:var(--dim);}
.sw-rules div{padding:12px 14px;background:var(--well2);}
.sw-rules b{color:var(--acc);font-weight:400;font-size:19px;}
.sw-rules ul{list-style:none;margin:4px 0 0;padding:0;}
.sw-rules li{display:flex;align-items:center;gap:8px;}
.sw-shell kbd,.sw-root kbd{display:inline-block;min-width:26px;padding:0 6px 2px;margin:0 1px;border:3px solid var(--ink);border-radius:0;
  background:#e8ebf5;color:var(--ink);font:400 15px/1.1 var(--font-ui);text-align:center;box-shadow:inset 0 -3px 0 #afb3c5;}

/* Phòng chờ */
.sw-roomhead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;}
.sw-code{display:flex;align-items:center;gap:14px;min-height:52px;padding:8px 16px;color:var(--text);font:inherit;cursor:pointer;}
.sw-code strong{font-family:var(--font-title);font-weight:400;font-size:28px;letter-spacing:.1em;color:var(--acc);}
.sw-code span{color:var(--dim);}
.sw-slots{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;list-style:none;padding:0;margin:0;}
.sw-slot{position:relative;display:flex;align-items:center;gap:12px;padding:8px 12px;height:92px;border-bottom-color:var(--pc);border-bottom-width:8px;}
.sw-slot.me,.sw-kind.on{background:var(--panel2);outline:4px solid var(--acc);outline-offset:0;}
.sw-slot-ship{flex:none;width:64px;height:64px;display:grid;place-items:center;}
.sw-slot-text{flex:1;min-width:0;}
.sw-slot-host{position:absolute;top:8px;right:8px;line-height:0;}
.sw-slot.empty{background:var(--well);box-shadow:none;}
.sw-slot.empty{justify-content:center;border-bottom-color:var(--ink);color:var(--dim);}
/* Chế độ chơi + hai cột phe */
.sw-modes{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-bottom:12px;}
.sw-modes [role=radiogroup]{display:flex;}
.sw-modes [role=radio]{box-shadow:none;background:var(--well);}
.sw-modes [role=radio] + [role=radio]{margin-left:-4px;}
.sw-modes [role=radio][aria-checked=true]{background:var(--acc);color:var(--ink);opacity:1;}
.sw-teamcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;}
.sw-teamcol{border:4px solid var(--ink);border-top:12px solid var(--tc);background:var(--well2);padding:12px;}
.sw-teamcol-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;margin-bottom:10px;}
.sw-teamcol-head h2{font-size:22px;font-weight:400;line-height:1;margin:0;}
.sw-teamcol-head small{font-size:16px;color:var(--dim);margin-left:8px;}
/* Chọn máy bay */
.sw-planes{display:grid;grid-template-columns:repeat(12,1fr);gap:6px;}
.sw-plane{display:grid;place-items:center;min-height:68px;padding:0;overflow:hidden;border:4px solid var(--ink);border-bottom:8px solid var(--pc);background:var(--well);cursor:pointer;}
.sw-planes.team{grid-template-columns:repeat(3,minmax(0,120px));}
.sw-colors{display:flex;gap:6px;margin-bottom:12px;}
.sw-color{width:48px;height:44px;border:4px solid var(--ink);background:var(--pc);cursor:pointer;position:relative;}
.sw-color.on{box-shadow:0 0 0 4px #fff;z-index:1;}
.sw-color:disabled{cursor:not-allowed;}
.sw-color.taken,.sw-color:disabled:not(.on){opacity:.35;}
.sw-color.taken::after{content:"";position:absolute;inset:0;background:linear-gradient(to top right,transparent 44%,var(--ink) 44% 56%,transparent 56%);}
.sw-plane:hover:not(:disabled){background:var(--panel2);}
.sw-plane.on{background:var(--panel2);box-shadow:0 0 0 4px var(--acc);position:relative;}
.sw-plane:disabled{cursor:not-allowed;}
.sw-plane:disabled .px-sprite{opacity:.5;filter:grayscale(1);}
@media (max-width:820px){.sw-planes:not(.team){grid-template-columns:repeat(6,1fr);}}
.sw-check{display:flex;align-items:center;gap:12px;min-height:48px;padding:8px 10px;margin-bottom:10px;background:var(--well2);border:3px solid transparent;cursor:pointer;}
.sw-check.mod{border-color:var(--acc);}
.sw-check input{width:26px;height:26px;margin:0;flex:none;accent-color:var(--acc);}
.sw-check small{display:block;font-size:16px;color:var(--dim);}
.sw-slot-name,.sw-pname,.sw-stats-name{display:flex;align-items:center;gap:8px;}
.sw-slot-name svg,.sw-pname svg,.sw-stats-name svg,.sw-team-head svg{flex:none;}
.sw-slot-name span,.sw-pname > span:not(.sw-off){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sw-slot-name{font-size:19px;line-height:1.1;}
.sw-slot-name span{white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;}
.sw-slot:has(.sw-slot-host) .sw-slot-name{padding-right:24px;}
.sw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}
.sw-slot-meta{font-size:16px;color:var(--dim);white-space:nowrap;}
.sw-slot-meta.off{color:var(--bad-lt);}
/* So sánh 3 kiểu máy bay */
.sw-kinds{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:16px;}
.sw-kind{padding:10px 12px 12px;background:var(--well2);border:4px solid var(--ink);}
.sw-kind-head{display:flex;align-items:center;gap:10px;min-height:48px;}
.sw-kind h3{font-size:21px;font-weight:400;line-height:1;margin:0;color:#fff;}
.sw-kind.on h3{color:var(--acc);}
.sw-kind p,.sw-kind-off{margin:4px 0 8px;font-size:16px;line-height:1.15;color:var(--dim);}
.sw-kind p{min-height:42px;}
.sw-kind-off{margin:14px 0 0;}
.sw-kind dl{margin:0;display:grid;gap:4px;}
.sw-kind dl > div{display:grid;grid-template-columns:88px 1fr;align-items:center;gap:8px;font-size:16px;line-height:1.1;}
.sw-kind dt{color:var(--dim);}
.sw-kind dd{margin:0;display:flex;align-items:center;gap:8px;}
.sw-kind dd b{min-width:3.2ch;text-align:right;font-weight:400;}
.sw-kind dd small{width:4.2ch;text-align:right;font-size:16px;color:inherit;opacity:.85;}
.sw-kinds-note{margin:14px 0 -6px;font-size:16px;color:var(--dim);}
.sw-bar{flex:1;height:14px;border:3px solid var(--ink);background:var(--well);}
.sw-bar i{display:block;height:100%;background:#afb3c5;}
.sw-kind .up i{background:var(--ok);}.sw-kind .up dd{color:var(--ok-lt);}
.sw-kind .down i{background:var(--bad-hi);}.sw-kind .down dd{color:var(--bad-lt);}
/* Thành tích cuối trận */
.sw-stats{width:100%;border-collapse:separate;border-spacing:0 4px;margin:8px 0;text-align:right;font-size:18px;line-height:1.1;}
.sw-stats th,.sw-stats td{font-weight:400;padding:4px 10px;}
.sw-stats thead th{font-size:16px;color:var(--dim);padding-bottom:0;}
.sw-stats th:first-child{text-align:left;}
.sw-stats tbody th,.sw-stats tbody td{background:var(--well2);}
.sw-stats tbody th{border-left:10px solid var(--pc);}
.sw-stats tr.me th,.sw-stats tr.me td{background:var(--panel2);}
.sw-stats th small{display:block;font-size:16px;color:var(--acc);}
.sw-stats .sw-stats-wins{text-align:left;}
.sw-stats .sw-pips{max-width:114px;}
.sw-stats .sw-pips span{width:16px;height:16px;}
.sw-stats .sw-stats-team th{padding:6px 10px 2px;background:none;border:0;border-bottom:6px solid var(--pc);font-size:21px;}
.sw-stats-team th>span:first-child{display:flex;align-items:center;gap:12px;}
.sw-stats-team .sw-pips{max-width:none;}
.sw-ready{font-style:normal;font-size:16px;line-height:1;padding:2px 6px;color:var(--ink);background:var(--ok);}
.sw-num{position:relative;display:inline-block;}
.sw-num-up{display:inline-block;font-weight:400;color:var(--acc);animation:swPop .3s steps(4);}
.sw-gain{position:absolute;left:100%;bottom:45%;font-size:16px;line-height:1;color:var(--acc);animation:swGain 1.3s steps(26) both;}
.sw-roomactions{display:flex;flex-wrap:wrap;gap:12px;margin-top:18px;align-items:center;}
.sw-wait{color:var(--dim);}

/* ── Màn chơi ──
   Đổi: trận nằm trong khung 1280×720 (Stage) như sảnh, canvas phủ kín, HUD nổi trên canvas.
   Cỡ chữ là px cố định (khung tự phóng to/thu nhỏ), không dùng vw. */
.sw-game{position:absolute;inset:0;background:var(--sky);user-select:none;-webkit-user-select:none;}
.sw-canvas{position:absolute;inset:0;display:block;width:100%;height:100%;cursor:none;touch-action:none;}
.sw-canvas:focus{outline:none;}
.sw-check,.sw-check input:not(:disabled){cursor:pointer;}
/* lớp HUD: chỉ phủ phần khung còn thấy (màn trận lấp kín cửa sổ, mép có thể bị cắt) */
.sw-view{position:absolute;top:var(--crop-y,0px);bottom:var(--crop-y,0px);left:var(--crop-x,0px);right:var(--crop-x,0px);pointer-events:none;}
.sw-view>*{pointer-events:auto;}
/* ô HUD nào đang đè lên máy bay (của mình, đồng đội, địch thấy được) thì chỉ ô đó mờ đi: skyWarHudFade.js */
.sw-view [data-hud]{transition:opacity .15s steps(3);}
.sw-view [data-hud][data-under]{opacity:.22;}

/* Dải trên: người chơi hai bên, giữa là ván + bo */
.sw-strip{position:absolute;left:var(--sp-2);right:var(--sp-2);top:var(--sp-2);display:grid;grid-template-columns:1fr auto 1fr;gap:var(--sp-2);align-items:start;pointer-events:none;}
.sw-strip-side{display:flex;min-width:0;}
.sw-strip-side.right{justify-content:flex-end;}
.sw-strip-cards{display:flex;gap:6px;min-width:0;}
/* đổi: khối giữa gọn một dòng cao ~32px */
.sw-strip-mid{display:flex;align-items:center;gap:6px;padding:2px 4px 2px 10px;background:var(--scrim);border:3px solid var(--ink);white-space:nowrap;}
.sw-strip-round{font-weight:400;font-size:var(--fs-m);line-height:1.2;color:var(--acc);}
.sw-zone{display:flex;align-items:center;gap:6px;padding:0 8px;border:3px solid var(--line);background:var(--well);color:var(--dim);font-size:var(--fs-s);line-height:1.2;}
.sw-zone b{font-weight:400;font-size:var(--fs-m);color:#fff;min-width:4ch;}
.sw-zone.warn{border-color:var(--zone-mid);}
.sw-zone.shrink,.sw-zone.closed{background:var(--zone);border-color:var(--zone-lt);}

/* Thẻ người chơi gọn */
.sw-pcard{position:relative;flex:0 1 210px;min-width:0;display:flex;align-items:center;gap:var(--sp-2);padding:5px 8px;
  border:var(--bw) solid var(--ink);border-bottom:6px solid var(--pc);background:var(--scrim);box-shadow:none;}
.sw-pcard.me{background:var(--panel2);outline:3px solid var(--acc);outline-offset:-3px;}
.sw-pcard.dead .sw-av,.sw-pcard.dead .sw-pinfo{opacity:.4;}
.sw-pcard-dead{position:absolute;right:6px;top:50%;transform:translateY(-50%) rotate(-6deg);padding:0 6px;font-size:var(--fs-s);line-height:1.2;
  color:#fff;background:var(--bad);border:3px solid var(--ink);}
.sw-av{width:38px;height:38px;border-radius:0;border:3px solid var(--ink);display:grid;place-items:center;background:var(--pc);color:var(--ink);font-size:21px;flex:none;}
.sw-pilot{background:var(--well);}
.sw-pinfo{flex:1;min-width:0;}
.sw-pname{line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-off{font-size:var(--fs-xs);padding:0 5px;background:var(--err);}
.sw-hp{height:12px;border:3px solid var(--ink);background:var(--well);margin:3px 0;overflow:hidden;}
.sw-hp-fill{height:100%;background:linear-gradient(var(--ok-lt) 40%,var(--ok-dk) 0);transform-origin:left;transition:transform .15s steps(3);}
.sw-pips{display:flex;flex-wrap:wrap;gap:3px;}
.sw-pips span{width:12px;height:12px;border:3px solid var(--ink);background:var(--well);}
.sw-pips span.on,.sw-pips span.new{background:var(--pc);}
.sw-pips span.new{animation:swFill .5s steps(6) 1.8s both;}
@media (prefers-reduced-motion:no-preference){.sw-pips span.drain{animation:swDrain .4s steps(5) both;}}
/* Khối phe (chia phe) */
.sw-team{min-width:0;max-width:100%;border:var(--bw) solid var(--ink);border-top:8px solid var(--tc);background:var(--scrim);padding:3px 6px 6px;}
.sw-team-head{display:flex;align-items:center;gap:var(--sp-2);margin-bottom:3px;line-height:1.1;}
.sw-team-head .sw-pips{margin-left:auto;}
.sw-team-cards{display:flex;gap:6px;}
.sw-team .sw-pcard{flex:0 1 196px;padding:3px 6px;border-width:3px;border-bottom-width:5px;}
.sw-team .sw-av{width:32px;height:32px;}
.sw-team-label{color:#fff;background:var(--ink);border-left:12px solid var(--tc);padding:0 14px;font-size:var(--fs-l);}

/* Tin hạ gục (góc phải, dưới dải trên) */
.sw-feed{position:absolute;top:104px;right:var(--sp-2);display:flex;flex-direction:column;gap:4px;align-items:flex-end;pointer-events:none;}
.sw-game.teams .sw-feed{top:118px;}
.sw-feed-row{background:var(--scrim);padding:2px 10px;color:#fff;animation:swIn .2s steps(3);}

/* Bảng của mình — góc dưới trái: hiệu ứng ở trên, máu + đạn ở dưới */
.sw-mine{position:absolute;left:var(--sp-2);bottom:var(--sp-2);display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:none;}
.sw-mine-row{display:flex;align-items:stretch;gap:6px;}
.sw-mine-hp{display:flex;align-items:center;gap:var(--sp-2);padding:4px 8px;background:var(--scrim);border:var(--bw) solid var(--ink);}
.sw-mine-label{font-size:var(--fs-s);color:var(--dim);letter-spacing:1px;}
.sw-mine-bar{position:relative;width:232px;height:30px;border:3px solid var(--ink);background:var(--well);overflow:hidden;}
.sw-mine-bar i{position:absolute;inset:0;background:linear-gradient(var(--ok-lt) 40%,var(--ok-dk) 0);transform-origin:left;transition:transform .15s steps(3);}
.sw-mine-hp.mid .sw-mine-bar i{background:linear-gradient(#ffe98a 40%,#e0a800 0);}
.sw-mine-hp.low .sw-mine-bar i{background:linear-gradient(#ff9c78 40%,#d8401a 0);}
.sw-mine-hp.low{border-color:var(--bad-hi);}
.sw-mine-bar b{position:relative;display:grid;place-items:center;height:100%;font-weight:400;font-size:var(--fs-m);line-height:1;color:#fff;text-shadow:2px 2px 0 var(--ink),-1px -1px 0 var(--ink);}
.sw-ammo{display:flex;align-items:center;gap:6px;padding:2px 12px 2px 4px;background:var(--scrim);border:var(--bw) solid var(--ink);color:#fff;}
.sw-ammo-n{font-size:var(--fs-xl);font-weight:400;line-height:1;min-width:2ch;}
.sw-ammo-max{font-size:17px;color:var(--dim);align-self:flex-end;margin-bottom:2px;}
.sw-ammo.low .sw-ammo-n{color:var(--warn);}
.sw-ammo.empty{background:var(--bad);border-color:var(--bad-hi);}
.sw-ammo.empty .sw-bullet-ic{opacity:.45;filter:grayscale(1);}
.sw-effects{display:flex;flex-direction:column;align-items:flex-start;gap:6px;}
.sw-eff{position:relative;display:flex;align-items:center;gap:6px;min-width:232px;background:var(--scrim);border:3px solid var(--ic);color:var(--text);padding:2px 10px 9px 6px;}
.sw-eff-n{margin-left:auto;padding-left:12px;display:flex;align-items:baseline;gap:8px;}
.sw-eff-n small{font-size:var(--fs-xs);color:var(--dim);}
.sw-eff-bar{position:absolute;left:0;right:0;bottom:0;height:7px;background:var(--well);}
.sw-eff-bar i{display:block;height:100%;background:var(--ic);transform-origin:left;transition:transform .15s linear;}
.sw-eff.end{animation:swEffEnd .4s steps(1) infinite;}
@keyframes swEffEnd{0%,100%{background:var(--bad);}50%{background:var(--scrim);}}
@media (prefers-reduced-motion:reduce){.sw-eff.end{animation:none;background:var(--bad);}}

/* Gợi ý phím ở phòng tập (góc phải trên) */
.sw-dock-hint{align-self:flex-start;padding:0 8px;background:var(--scrim);font-size:var(--fs-xs);color:var(--dim);white-space:nowrap;}
.sw-dock-hint kbd{font-size:14px;min-width:18px;padding:0 3px;}
.sw-team .sw-pcard,.sw-strip-cards .sw-pcard{min-width:120px;}
.sw-strip-cards .sw-pcard{width:222px;flex-basis:auto;}
.sw-team .sw-pcard{width:210px;flex-basis:auto;}
.sw-pname .long{font-size:var(--fs-xs);}
/* ải 3 người: ba thẻ chung một bên nên hẹp, tên dài thì xuống dòng (thẻ ải không có ô đếm ván) */
.sw-strip-cards:has(> :nth-child(3)) .sw-pname > span:not(.sw-off){white-space:normal;overflow-wrap:anywhere;font-size:var(--fs-xs);line-height:1;}
.sw-strip-cards:has(> :nth-child(3)) .sw-pname svg{display:none;}
.sw-strip-cards:has(> :nth-child(3)) .sw-av{width:32px;height:32px;}
/* ô đếm ván thắng trên dải: ô trống viền sáng, ô đã thắng màu vàng, kèm số */
.sw-strip .sw-pips{--pc:var(--acc);flex-wrap:nowrap;align-items:center;gap:4px;margin-top:4px;}
.sw-strip .sw-pips span{flex:0 1 14px;min-width:3px;height:10px;border:2px solid var(--faint);background:var(--ink);}
.sw-strip .sw-pips span.on,.sw-strip .sw-pips span.new{background:var(--pc);border-color:var(--text);}
.sw-strip .sw-pips b{font-weight:400;font-size:var(--fs-m);line-height:1;color:var(--text);margin-left:auto;padding-left:6px;}
.sw-strip .sw-team-head .sw-pips{margin-top:0;}
.sw-strip .sw-team-head .sw-pips span{flex-basis:14px;width:14px;}


/* Thông báo giữa, dưới dải trên, xếp chồng */
.sw-top{position:absolute;top:110px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;text-align:center;}
.sw-banner{background:var(--scrim);color:#fff;padding:4px 14px;pointer-events:none;}
.sw-banner.sw-banner-zone{background:var(--zone);border:3px solid var(--zone-lt);font-size:var(--fs-l);animation:swIn .25s steps(4);}
.sw-banner.sw-banner-warn{white-space:nowrap;padding:0 12px;font-size:var(--fs-m);background:var(--bad);border:3px solid var(--bad-hi);}
/* Bài học bay: thẻ hướng dẫn cao cố định để đổi bước không nhảy chỗ */
.sw-tut{box-sizing:border-box;width:540px;height:104px;margin-top:-52px;padding:10px 14px;display:flex;flex-direction:column;gap:4px;text-align:left;background:var(--panel);border:4px solid var(--ink);color:var(--text);}
.sw-tut-head{display:flex;align-items:center;gap:12px;height:28px;}
.sw-tut-head b{font-weight:400;font-family:var(--font-title);font-size:26px;line-height:1;color:var(--acc);}
.sw-tut-dots{display:flex;gap:5px;margin-left:auto;}
.sw-tut-dots i{width:22px;height:10px;border:3px solid var(--ink);background:var(--well);}
.sw-tut-dots i.on{background:var(--acc);}
.sw-tut-dots i.done{background:var(--ok);}
.sw-tut p{flex:1;font-size:var(--fs-m);line-height:1.2;}
.sw-tut-item{display:inline-grid;place-items:center;width:34px;height:34px;margin-right:10px;vertical-align:middle;}
.sw-tut.ok{border-color:var(--ok);}
.sw-tut.ok p{font-size:var(--fs-l);color:var(--ok);}
.sw-tut-end{width:620px;}
.sw-tut-got{min-height:34px;font-size:var(--fs-l);}
.sw-tut-got b{font-weight:400;font-size:28px;color:var(--acc);}
.sw-lockhint{position:absolute;left:50%;bottom:var(--sp-3);transform:translateX(-50%);border:3px solid var(--acc);white-space:nowrap;z-index:1;}
.sw-killpop{position:absolute;left:0;right:0;top:250px;text-align:center;pointer-events:none;font-family:var(--font-title);font-size:56px;line-height:1;color:var(--acc);
  text-shadow:4px 0 0 var(--ink),-4px 0 0 var(--ink),0 4px 0 var(--ink),0 -4px 0 var(--ink),4px 4px 0 var(--ink),0 8px 0 #de4b1e;animation:swKill 1.2s steps(12) both;}
.sw-lowhp{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 6px rgba(222,75,30,.75),inset 0 0 0 14px rgba(222,75,30,.45),inset 0 0 0 26px rgba(222,75,30,.22);animation:swThrob 1.2s steps(6) infinite;}

/* Chơi lại, phát lại, đếm ngược, bảng kết quả */
.sw-restart{position:absolute;inset:0;pointer-events:none;z-index:2;}
.sw-restart-tiles{position:absolute;inset:0;display:grid;grid-template-columns:repeat(16,1fr);grid-template-rows:repeat(9,1fr);}
.sw-restart-tiles i{background:#12142a;margin:-1px;animation:swOpen .35s steps(5) both;}
.sw-restart-title{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:10px;color:#fff;font-size:22px;line-height:1;animation:swPop .3s steps(4),swGone .15s steps(3) 1.05s forwards;}
.sw-restart-title strong{font-weight:400;font-size:65px;color:var(--acc);}
.sw-restart-title svg{animation:swSpin .8s steps(8);}
.sw-hero-music{position:absolute;top:10px;right:10px;z-index:2;}
.sw-icon-btn{width:52px;min-height:48px;color:var(--text);display:grid;place-items:center;cursor:pointer;}
.sw-chip{display:flex;align-items:center;gap:8px;padding:8px 14px;font-size:19px;}
.sw-chip strong{color:var(--acc);font-weight:400;font-size:22px;}
.sw-overlay{position:absolute;inset:0;display:grid;place-items:center;background:rgba(26,30,46,.6);}
.sw-replay{position:absolute;inset:0 0 auto;height:44px;padding:0 10px;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;color:#fff;background:#12142a;}
.sw-replay strong{font-weight:400;font-size:26px;color:var(--acc);line-height:1;}
.sw-replay-tag{color:#ff8a5c;font-size:21px;line-height:1;animation:swBlink 1s steps(2) infinite;}
.sw-replay-side{justify-self:end;}
.sw-replay-side .sw-btn{min-height:0;padding:0 12px;}
.sw-game.replay .sw-strip,.sw-game.replay .sw-mine,.sw-game.replay .sw-feed,.sw-game.replay .sw-dock{display:none;}
.sw-emote{display:inline-flex;align-items:center;gap:5px;}
.sw-countdown{background:rgba(26,30,46,.3);pointer-events:none;text-align:center;align-content:center;gap:6px;}
.sw-round-label,.sw-map-label{color:#fff;background:var(--ink);padding:0 14px;}
.sw-round-label{font-size:var(--fs-xl);}
.sw-map-label{font-size:var(--fs-l);color:var(--acc);}
.sw-count-ready{font-size:38px;line-height:2;color:#fff;text-shadow:4px 4px 0 var(--ink);}
.sw-count-hint{padding:0 10px;background:var(--ink);font-size:var(--fs-s);color:var(--dim);}
.sw-count{font-family:var(--font-title);font-size:179px;line-height:1.3;color:#fff;text-shadow:8px 8px 0 var(--ink);animation:swPop .4s steps(4);}
.sw-card{padding:24px 28px;text-align:center;min-width:420px;max-width:92%;max-height:100%;overflow:auto;animation:swIn .25s steps(4);}
.sw-card.win{border-color:var(--ink);background:var(--haz) left top/100% 8px no-repeat,var(--panel);padding-top:30px;}
.sw-card-title{font-size:33px;font-weight:400;line-height:1.1;margin:8px 0;color:var(--acc);}
.sw-card:not(.win) .sw-card-title{color:#fff;}
.sw-card-sub{color:var(--dim);margin:0;}
.sw-card-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:8px;}

/* Menu trong trận */
.sw-shell .sw-gmenu{width:640px;display:flex;flex-direction:column;gap:10px;}
.sw-shell .sw-gmenu h2{margin-bottom:4px;}
.sw-gmenu-note{margin:0;padding:6px 10px;background:var(--well);border-left:6px solid var(--acc);font-size:var(--fs-s);color:var(--dim);line-height:1.15;}
.sw-gmenu-row{display:flex;gap:8px;}
.sw-gmenu-row > .sw-btn{flex:1;}
.sw-gmenu-sound{align-items:center;padding:6px 0;border-top:3px dashed var(--line);border-bottom:3px dashed var(--line);}
.sw-gmenu-sound > span{color:var(--dim);margin-right:auto;}
.sw-gmenu .sw-drops{margin:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;}
.sw-shell .sw-gmenu .sw-drops .sw-btn{justify-content:flex-start;gap:3px;font-size:var(--fs-xs);padding:4px 4px;white-space:nowrap;overflow:hidden;}
.sw-gmenu .sw-drops kbd{min-width:20px;padding:0 3px 1px;font-size:14px;}
.sw-shell .sw-btn.sw-btn-danger{background:var(--bad);}
.sw-shell .sw-btn.sw-btn-danger:hover:not(:disabled){background:var(--err);}
.sw-shell .sw-gmenu-back{display:inline-flex;width:auto;margin:-6px 0 12px;}
.sw-gmenu-h3{font-size:var(--fs-l);font-weight:400;color:var(--acc);margin:18px 0 8px;}
.sw-modal .sw-legend i{padding:2px 8px;background:var(--well2);}

/* Chỉ số & bản đồ */
.sw-settings{margin-top:20px;padding:18px;}
.sw-settings-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-bottom:12px;}
.sw-settings-head h2{font-size:24px;font-weight:400;line-height:1;margin:0;color:var(--acc);}
.sw-settings-note{color:var(--dim);flex:1;}
.sw-modal .sw-settings-head{padding-right:48px;} /* chừa chỗ nút ✕ của hộp thoại */
.sw-settings-sub{font-size:19px;font-weight:400;color:#fff;margin:14px 0 8px;}
.sw-maps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;}
.sw-map{display:flex;flex-direction:column;align-items:stretch;gap:4px;text-align:left;padding:8px;border:4px solid var(--ink);border-radius:0;
  background:var(--well);color:var(--text);font:inherit;cursor:pointer;}
.sw-map:hover:not(.ro):not(.on){border-color:var(--faint);}
.sw-map.on{border-color:var(--acc);background:var(--panel2);}
.sw-map.ro{cursor:default;}
.sw-map:disabled{opacity:.5;}
.sw-map-art{position:relative;display:grid;place-items:center;aspect-ratio:16/9;overflow:hidden;}
.sw-map-art canvas{position:absolute;inset:0;width:100%;height:100%;}
.sw-map-q{position:relative;font-family:var(--font-title);font-size:45px;color:#fff;text-shadow:4px 4px 0 var(--ink),-2px 0 0 var(--ink),0 -2px 0 var(--ink);}
.sw-map-name{font-size:19px;line-height:1.1;}
.sw-map-desc{font-size:16px;color:var(--dim);line-height:1.15;}
.sw-settings-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;}
.sw-field{padding:8px 10px;background:var(--well2);border:3px solid transparent;}
.sw-field.mod{border-color:var(--acc);}
.sw-field-label{display:flex;justify-content:space-between;gap:8px;font-size:16px;color:var(--dim);}
.sw-field-val{color:#fff;white-space:nowrap;}
.sw-field-row{display:flex;align-items:center;gap:8px;}
.sw-field-row input[type=range]{-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:32px;background:transparent;cursor:pointer;}
.sw-field-row input[type=range]::-webkit-slider-runnable-track{height:10px;background:var(--ink);}
.sw-field-row input[type=range]::-moz-range-track{height:10px;background:var(--ink);}
.sw-field-row input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:26px;margin-top:-8px;background:var(--acc);border:3px solid var(--ink);border-radius:0;}
.sw-field-row input[type=range]::-moz-range-thumb{width:10px;height:20px;background:var(--acc);border:3px solid var(--ink);border-radius:0;}
.sw-field-row input:disabled{cursor:default;opacity:.65;}
.sw-field-num{width:80px;min-height:40px;padding:2px 6px;font-size:17px;}

.sw-drops{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;}
.sw-drops .sw-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 6px;}
.sw-help{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin-top:12px;font-size:16px;color:var(--dim);}
.sw-legend{display:flex;flex-wrap:wrap;gap:6px 14px;}
.sw-legend i{font-style:normal;display:inline-flex;align-items:center;gap:6px;}
@keyframes swIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}
@keyframes swBlink{50%{opacity:.5;}}
@keyframes swPop{from{transform:scale(1.6);}to{transform:scale(1);}}
@keyframes swGain{0%,25%{opacity:0;transform:translate(4px,8px);}40%,72%{opacity:1;transform:translate(2px,0);}100%{opacity:0;transform:translate(-14px,12px) scale(.5);}}
@keyframes swFill{0%{background:var(--well);}35%{background:#fff;transform:scale(1.6);}100%{background:var(--pc);transform:none;}}
@keyframes swDrain{0%{background:var(--pc);}40%{background:#fff;transform:scale(1.4);}100%{background:var(--well);transform:none;}}
@keyframes swThrob{50%{opacity:.45;}}
@keyframes swKill{0%{opacity:0;transform:scale(1.8);}12%{opacity:1;transform:scale(1);}75%{opacity:1;transform:none;}100%{opacity:0;transform:translateY(-16px);}}
@keyframes swGone{to{opacity:0;}}
@keyframes swOpen{to{transform:scale(0);}}
@keyframes swSpin{from{transform:rotate(360deg);}to{transform:none;}}
@keyframes swFly{from{translate:0 0;}to{translate:0 -8px;}}
@media (prefers-reduced-motion:reduce){.sw-restart-tiles{display:none;}.sw-lowhp,.sw-restart-title,.sw-restart-title svg,.sw-replay-tag,.sw-gain,.sw-num-up,.sw-pips span.new,.sw-count,.sw-card,.sw-feed-row,.sw-banner-zone,.sw-hero-fly{animation:none;}.sw-killpop{animation:swGone .2s steps(2) 1s both;}.sw-hp-fill{transition:none;}}
@media (max-width:640px){.sw-root{padding:16px 8px 32px;}.sw-hero{height:170px;}}
`;
