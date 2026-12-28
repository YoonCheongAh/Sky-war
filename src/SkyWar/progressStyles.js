/* ─────────────────────────────────────────────
   CSS cho Cửa hàng (trợ thủ), Ải viễn chinh (bản đồ ải, kết quả) và thanh máu trùm trong trận.
   Dùng token ở skyWarTheme.js. Khung 1280×720 (Stage), không có cuộn trang.
───────────────────────────────────────────── */
export const PROGRESS_STYLES = `
/* ── Khung chung: đầu trang ── */
.sw-shop,.sw-expedition{position:absolute;inset:0;display:flex;flex-direction:column;padding:18px 24px 20px;gap:14px;
  background:var(--bg);background-image:linear-gradient(var(--bg-check) 2px,transparent 2px),linear-gradient(90deg,var(--bg-check) 2px,transparent 2px);background-size:32px 32px;}
.sw-expedition{background:transparent;}
.sw-shop-head{display:flex;align-items:center;gap:16px;min-height:64px;}
.sw-shop-head .sw-title{font-size:36px;text-align:left;margin:0;}
.sw-shop-head .sw-res{margin-left:auto;}
.sw-wallet{display:flex;gap:10px;margin-left:auto;}
.sw-loot b{min-width:0;margin-right:6px;}
.sw-loot.k-h{border-color:var(--zone-lt);}
.sw-loot.k-h b{color:var(--zone-lt);}
.sw-loot.k-c{border-color:var(--core);}
.sw-loot.k-c b{color:var(--core);}
.sw-slot-note{margin:6px 0 0;font-size:var(--fs-xs);color:var(--faint);}
.sw-slot-note b{color:var(--text);font-weight:400;}
.sw-cost-shard{display:inline-flex;align-items:center;gap:4px;}
.sw-wallet .sw-res{margin-left:0;}
.sw-shell .sw-shop-head .sw-shop-tabs .sw-btn{white-space:nowrap;padding-left:9px;padding-right:9px;}
.sw-shop-tabs{display:flex;gap:0;margin-left:12px;}
.sw-shop-tabs .sw-btn + .sw-btn{margin-left:-4px;}
.sw-shell .sw-shop-tabs .sw-btn.on{background:var(--acc);color:var(--ink);}



/* ── Cửa hàng ── */
.sw-shop-body{flex:1;min-height:0;display:grid;grid-template-columns:1fr 430px;gap:16px;}
.sw-shop-grid{display:grid;grid-template-columns:repeat(5,1fr);grid-auto-rows:min-content;gap:10px;overflow:auto;padding:4px;align-content:start;}
.sw-hcard{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px 8px;
  border:4px solid var(--ink);background:var(--panel);color:var(--text);font:inherit;cursor:pointer;box-shadow:var(--bevel);}
.sw-hcard:hover{background:var(--panel2);}
.sw-hcard:focus-visible{outline:4px solid var(--acc);outline-offset:2px;}
.sw-hcard.sel{border-color:var(--acc);background:var(--panel-hi);}
.sw-hcard b{font-weight:400;font-size:var(--fs-s);line-height:1.1;text-align:center;}
.sw-hcard.not b{color:var(--dim);}
.sw-hcard-lv{display:flex;align-items:center;gap:4px;font-size:var(--fs-xs);color:var(--acc);}
.sw-hcard-on{position:absolute;top:-4px;right:-4px;font-style:normal;font-size:var(--fs-xs);padding:0 6px;background:var(--ok);color:var(--ink);border:4px solid var(--ink);}
.sw-hcard.r-rare{border-bottom-color:var(--r-rare);}
.sw-hcard.r-epic{border-bottom-color:var(--r-epic);}

.sw-hface{position:relative;display:inline-grid;place-items:center;flex:none;border:4px solid var(--r-common);box-shadow:0 0 0 4px var(--ink);background:linear-gradient(var(--sky),var(--sky2));margin:4px;}
.sw-hface-drone{display:grid;place-items:center;}
.sw-hface.r-rare{border-color:var(--r-rare);}
.sw-hface.r-epic{border-color:var(--r-epic);}
.sw-hface.locked svg{filter:grayscale(1) brightness(.6);}
.sw-hface-ic{position:absolute;right:-8px;bottom:-8px;display:grid;place-items:center;min-width:26px;min-height:26px;background:var(--ink);border:2px solid var(--line);}

.sw-shop-side{display:flex;flex-direction:column;gap:12px;min-height:0;}
.sw-shop-slots{padding:12px 14px;}
.sw-slots{display:flex;gap:12px;}
.sw-slot-box{display:grid;place-items:center;width:72px;height:72px;border:4px dashed var(--line);background:var(--well);color:var(--faint);font:inherit;font-size:var(--fs-xs);}
button.sw-slot-box{border-style:solid;border-color:var(--ink);background:var(--well2);cursor:pointer;padding:0;}
.sw-slot-box.locked{color:var(--faint);background:repeating-linear-gradient(135deg,var(--well) 0 6px,var(--well2) 6px 12px);}
.sw-bonus{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:1fr;gap:2px;font-size:var(--fs-xs);}
.sw-bonus li{display:flex;justify-content:space-between;gap:6px;color:var(--dim);}
.sw-bonus b{font-weight:400;color:var(--ok-lt);font-family:var(--font-num);font-size:var(--fs-m);}
.sw-bonus-empty{grid-column:1 / -1;}

.sw-hdetail{flex:1;min-height:0;padding:14px;display:flex;flex-direction:column;gap:8px;}
.sw-hdetail-top{display:flex;gap:14px;align-items:center;}
.sw-shell .sw-hdetail h2{margin:0 0 4px;font-size:30px;color:#fff;}
.sw-rarity{display:inline-block;padding:0 8px;font-size:var(--fs-xs);background:var(--r-common);color:var(--ink);margin-bottom:6px;}
.sw-hdetail.r-rare .sw-rarity{background:var(--r-rare);}
.sw-hdetail.r-epic .sw-rarity{background:var(--r-epic);}
.sw-pips{display:flex;gap:3px;}
.sw-pips i{width:14px;height:14px;background:var(--well);border:2px solid var(--ink);}
.sw-pips i.on{background:var(--acc);}
.sw-hdetail-desc{margin:0;color:var(--dim);font-size:var(--fs-s);line-height:1.25;}
.sw-effects-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.sw-effects-list li{display:grid;grid-template-columns:auto 1fr auto auto;align-items:center;gap:8px;padding:6px 8px;background:var(--well);font-size:var(--fs-s);}
.sw-effects-list b{font-weight:400;color:var(--ok-lt);font-family:var(--font-num);font-size:var(--fs-l);}
.sw-effects-list em{font-style:normal;color:var(--faint);font-family:var(--font-num);font-size:var(--fs-m);}
.sw-hdetail-act{display:flex;gap:10px;margin-top:auto;}
.sw-hdetail-act .sw-btn-primary{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;}
.sw-maxed{flex:1;display:grid;place-items:center;min-height:48px;background:var(--well);color:var(--acc);}
.sw-shop-msg{margin:0;min-height:22px;font-size:var(--fs-xs);color:var(--ok-lt);}
.sw-shop-msg.bad{color:var(--bad-lt);}

/* ── Ải viễn chinh: bản đồ ── */
.sw-exbody{flex:1;min-height:0;display:grid;grid-template-columns:1fr 440px;gap:16px;}
.sw-exmap-wrap{position:relative;padding:12px;background:var(--sea-map);overflow:hidden;}
.sw-exmap-wrap.ch3{background:var(--well);}
.sw-exmap-wrap.ch2{background:var(--well);}
.sw-exmap-note{position:relative;z-index:1;margin:0;padding:4px 10px;background:var(--scrim);color:var(--text);font-size:var(--fs-xs);line-height:1.25;}
.sw-exmap-note b{font-weight:400;color:var(--acc);}
.sw-exmap{position:absolute;left:50%;top:56%;width:740px;height:520px;transform:translate(-50%,-50%);}
.sw-exmap-path{position:absolute;inset:0;width:100%;height:100%;}
.sw-exmap-path polyline{fill:none;stroke:var(--text);stroke-width:6;stroke-dasharray:4 12;stroke-linecap:square;opacity:.85;filter:drop-shadow(0 3px 0 var(--ink));}
.sw-exmap-art{position:absolute;image-rendering:pixelated;pointer-events:none;max-width:none;}
.sw-exregion{position:absolute;transform:translate(-50%,-50%);padding:0 8px;white-space:nowrap;font-family:var(--font-title);font-size:19px;letter-spacing:.04em;
  color:var(--text);background:var(--ink);border:3px solid var(--ink);box-shadow:inset 0 0 0 2px var(--line);z-index:1;pointer-events:none;}
.sw-exregion.hills{box-shadow:inset 0 0 0 2px var(--ok);}
.sw-exregion.canyon{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-exregion.frost{box-shadow:inset 0 0 0 2px var(--dim);}
.sw-exregion.neon{box-shadow:inset 0 0 0 2px var(--neon-pink);}
.sw-exregion.fort{box-shadow:inset 0 0 0 2px var(--bad-hi);color:var(--bad-hi);}
.sw-exregion.ash{box-shadow:inset 0 0 0 2px var(--dim);}
.sw-exregion.lava{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-exregion.sky{box-shadow:inset 0 0 0 2px var(--ok);}
.sw-exregion.storm{box-shadow:inset 0 0 0 2px var(--zone-mid);}
.sw-exregion.dock{box-shadow:inset 0 0 0 2px var(--dim);}
.sw-exregion.foundry{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-exregion.lab{box-shadow:inset 0 0 0 2px var(--zone-mid);}
.sw-exregion.array{box-shadow:inset 0 0 0 2px var(--ok);}
.sw-exregion.eye{box-shadow:inset 0 0 0 2px var(--bad-hi);color:var(--bad-hi);}
.sw-exside-sub.trap{color:var(--acc);}
.sw-exregion.lair{box-shadow:inset 0 0 0 2px var(--bad-hi);color:var(--bad-hi);}
.sw-exmap-top{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:6px 8px;align-items:stretch;}
.sw-exmap-top .sw-exbook{margin-left:auto;}
.sw-exfilter{position:relative;flex:none;display:flex;}
.sw-shell .sw-exfilter-btn{display:flex;align-items:center;gap:12px;}
.sw-exfilter-btn small,.sw-exopt small{font-size:var(--fs-s);color:var(--acc);line-height:1;}
.sw-exfilter-btn i{width:12px;height:6px;background:var(--text);clip-path:polygon(0 0,100% 0,50% 100%);}
.sw-exfilter-btn.open i{transform:scaleY(-1);}
.sw-exmenu{position:absolute;top:calc(100% + 6px);left:0;z-index:5;min-width:100%;max-height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:3px;padding:6px;background:var(--panel);border:var(--bw) solid var(--ink);box-shadow:var(--bevel);}
.sw-exopt{flex:none;display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:42px;padding:0 12px;background:var(--well);border:3px solid var(--ink);color:var(--text);font-family:var(--font-ui);font-size:var(--fs-s);white-space:nowrap;text-align:left;cursor:pointer;}
.sw-exopt:hover{background:var(--panel2);}
.sw-exopt.locked:not(.on){color:var(--dim);}
.sw-exopt.on{background:var(--acc);color:var(--ink);}
.sw-exopt.on small{color:var(--ink);}
.sw-exopt:focus-visible{outline:3px solid var(--text);outline-offset:-3px;}
.sw-errpop{position:relative;align-self:stretch;height:0;z-index:3;}
.sw-errpop>*{position:absolute;left:0;right:0;bottom:4px;margin:0;}
.sw-exmap-top .sw-exmap-note{flex:1 0 100%;min-width:0;width:0;}
.sw-exregion.locked{color:var(--faint);box-shadow:inset 0 0 0 2px var(--line);}
.sw-exmap-sky{position:absolute;left:0;top:-40px;width:840px;height:600px;margin-left:-50px;pointer-events:none;z-index:0;overflow:hidden;}
.sw-excloud{position:absolute;left:0;width:56px;height:28px;background-size:100% 100%;image-rendering:pixelated;opacity:.75;
  animation:swCloud 60s linear infinite;transform:scale(2);}
@keyframes swCloud{from{translate:-140px 0;}to{translate:960px 0;}}
.sw-expatrol{position:absolute;width:0;height:0;z-index:2;pointer-events:none;}
.sw-expatrol > span{position:absolute;left:-16px;top:-16px;animation:swPatrol 9s steps(36) infinite;transform-origin:16px 16px;}
@keyframes swPatrol{from{transform:rotate(0deg) translateX(66px) rotate(90deg);}to{transform:rotate(360deg) translateX(66px) rotate(90deg);}}
.sw-exme{position:absolute;margin:-74px 0 0 -20px;z-index:2;pointer-events:none;animation:swBob 1.2s steps(2) infinite;filter:drop-shadow(0 10px 0 rgba(20,24,40,.35));}
@keyframes swBob{50%{translate:0 -4px;}}
/* dấu ải: điểm tròn pixel (expedition/MapMarks.jsx), đã qua thì cắm cờ */
.sw-exnode{position:absolute;width:48px;height:48px;margin:-24px 0 0 -24px;display:grid;place-items:center;padding:0;
  border:0;background:none;color:var(--text);font:inherit;font-size:var(--fs-l);cursor:pointer;}
.sw-exnode.boss{width:64px;height:64px;margin:-32px 0 0 -32px;}
.sw-exdot{position:absolute;inset:0;filter:drop-shadow(0 5px 0 var(--ink));}
.sw-exdot .o{fill:var(--ink);}
.sw-exdot .f,.sw-exdot .e{fill:var(--panel2);}
.sw-exdot .h{fill:var(--panel-hi);}
.sw-exnode.elite .sw-exdot .e,.sw-exnode.boss .sw-exdot .e{fill:var(--bad-hi);}
.sw-exnode:disabled{color:var(--faint);cursor:not-allowed;}
.sw-exnode:disabled .sw-exdot .f,.sw-exnode:disabled .sw-exdot .e{fill:var(--well2);}
.sw-exnode:disabled .sw-exdot .h{fill:var(--line);}
.sw-exnode.done .sw-exdot .f{fill:var(--ok-dk);}
.sw-exnode.done:not(.elite):not(.boss) .sw-exdot .e{fill:var(--ok-dk);}
.sw-exnode.done .sw-exdot .h{fill:var(--ok);}
.sw-exnode.next{color:var(--ink);}
.sw-exnode.next .sw-exdot .f{fill:var(--acc);animation:swNodePulse 1s steps(2) infinite;}
.sw-exnode.next:not(.elite):not(.boss) .sw-exdot .e{fill:var(--acc);}
.sw-exnode.next .sw-exdot .h{fill:var(--acc-lt);}
.sw-exnode-in{position:relative;display:grid;place-items:center;line-height:1;}
.sw-exnode.sel .sw-exdot,.sw-exnode:focus-visible .sw-exdot{filter:drop-shadow(3px 0 0 var(--text)) drop-shadow(-3px 0 0 var(--text)) drop-shadow(0 3px 0 var(--text)) drop-shadow(0 -3px 0 var(--text)) drop-shadow(0 5px 0 var(--ink));}
.sw-exnode:focus-visible{outline:none;}
.sw-exflag{position:absolute;left:58%;bottom:58%;pointer-events:none;transform-origin:3px 100%;animation:swFlag 1.4s steps(2) infinite;}
.sw-exnode.boss .sw-exflag{left:62%;bottom:62%;}
.sw-exflag .o{fill:var(--ink);}
.sw-exflag .p{fill:var(--line);}
.sw-exflag .c{fill:var(--bad-hi);}
.sw-exflag .y{fill:var(--acc);}
@keyframes swFlag{50%{transform:skewY(-5deg);}}
@keyframes swNodePulse{50%{fill:var(--acc-lt);}}
@media (prefers-reduced-motion:reduce){.sw-exnode.next .sw-exdot .f,.sw-exflag,.sw-excloud,.sw-expatrol > span,.sw-exme{animation:none;}.sw-excloud{display:none;}}

.sw-exside{padding:10px 14px;display:flex;flex-direction:column;gap:4px;min-height:0;overflow:auto;}
.sw-exside-top{display:flex;gap:12px;align-items:center;}
.sw-exside-map{width:100px;height:56px;border:4px solid var(--ink);image-rendering:pixelated;flex:none;}
.sw-exside-no{color:var(--acc);font-size:var(--fs-m);}
.sw-shell .sw-exside h2{margin:0;font-size:28px;line-height:1;color:#fff;}
.sw-exside-sub{color:var(--dim);font-size:var(--fs-xs);}
.sw-waves{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px;}
.sw-waves li{display:flex;align-items:center;gap:10px;padding:1px 8px;background:var(--well);font-size:var(--fs-xs);color:var(--dim);min-height:27px;}
.sw-waves li > span:first-child{width:52px;flex:none;}
.sw-waves-foes{display:flex;flex-wrap:wrap;gap:4px;}
.sw-foe-ic{display:grid;place-items:center;width:26px;height:26px;background:var(--well2);border:2px solid var(--line);}
.sw-foe-ic.elite{border-color:var(--bad-hi);background:var(--bad);}
.sw-foe-ic{position:relative;}
.sw-foe-ic.snipe::after,.sw-foe-ic.missile::after{content:"";position:absolute;right:-2px;top:-2px;width:8px;height:8px;border:2px solid var(--ink);}
.sw-foe-ic.snipe::after{background:var(--bad-hi);}
.sw-foe-ic.missile::after{background:var(--acc);}
.sw-foe-ic.boss{display:flex;align-items:center;gap:6px;width:auto;padding:0 8px 0 2px;border-color:var(--bad-hi);background:var(--bad);color:var(--text);}
.sw-foe-ic.boss .sw-fb-pic{background:none;border:0;height:22px !important;}
/* ải trùm: hình trùm lớn trên nền đỏ sọc chéo; ải có tinh anh: một dòng có huy hiệu */
.sw-exboss{display:flex;align-items:center;gap:14px;padding:6px 12px;border:4px solid var(--ink);box-shadow:inset 0 0 0 2px var(--bad-hi);
  background:repeating-linear-gradient(135deg,var(--bad) 0 16px,var(--err) 16px 32px);}
.sw-exboss .sw-fb-pic{background:none;border:0;filter:drop-shadow(0 6px 0 rgba(26,30,46,.5));}
.sw-exboss .sw-fb-pic img{max-width:100%;max-height:100%;}
.sw-exboss > div{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;}
.sw-exboss-tag{padding:0 8px;background:var(--acc);color:var(--ink);font-size:var(--fs-xs);line-height:1.3;}
.sw-exboss b{font-weight:400;font-size:26px;line-height:1.1;color:var(--text);text-shadow:0 3px 0 var(--ink);}
.sw-shell .sw-exside .sw-exboss h2{font-size:30px;line-height:1.1;text-shadow:0 3px 0 var(--ink);}
.sw-exboss small{display:flex;align-items:center;gap:5px;font-size:var(--fs-xs);color:var(--bad-lt);}
.sw-exelite{display:flex;align-items:center;gap:8px;margin:0;padding:2px 8px;background:var(--bad);border-left:4px solid var(--bad-hi);font-size:var(--fs-xs);line-height:1.2;color:var(--text);}
.sw-exelite svg{flex:none;}
.sw-exnode-elite{position:absolute;right:-6px;bottom:-8px;line-height:0;pointer-events:none;}
.sw-exnode:disabled .sw-exnode-elite{filter:grayscale(1) brightness(.75);}
.sw-exreward{display:flex;align-items:center;gap:14px;padding:6px 10px;background:var(--ink);min-height:40px;}
.sw-exreward-tag{margin-right:auto;font-size:var(--fs-xs);color:var(--faint);}
.sw-exreward b,.sw-exgot b{display:flex;align-items:center;gap:4px;font-weight:400;color:var(--acc);font-size:var(--fs-l);}
.sw-exreward b.sw-exreward-exp,.sw-exgot b.sw-exreward-exp{color:var(--exp);}
.sw-exside .sw-room-h{margin:2px 0 0;}
.sw-exship{display:flex;flex-direction:column;gap:6px;}
.sw-exship-kinds{display:flex;gap:6px;}
.sw-shell .sw-exship-kinds .sw-btn{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:3px;padding:4px 2px;font-size:var(--fs-xs);white-space:nowrap;}
.sw-shell .sw-exship-kinds .sw-btn.on{background:var(--acc);color:var(--ink);}
.sw-exship-colors{display:flex;gap:8px;}
.sw-swatch{width:44px;height:28px;border:4px solid var(--ink);background:var(--pc);cursor:pointer;}
.sw-swatch.on{outline:4px solid #fff;outline-offset:1px;}
.sw-exstats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0;}
.sw-exstats div{background:var(--well);padding:2px 0;text-align:center;white-space:nowrap;}
.sw-exstats dt{font-size:var(--fs-xs);color:var(--faint);}
.sw-exstats dd{margin:0;font-size:var(--fs-m);line-height:1.1;color:#fff;}
.sw-exgear{display:flex;align-items:center;gap:8px;min-height:44px;font-size:var(--fs-xs);color:var(--faint);}
.sw-exgear-lock{display:grid;place-items:center;min-width:96px;min-height:44px;padding:0 8px;border:2px dashed var(--line);}
.sw-exship-lv{position:absolute;top:-10px;right:-6px;padding:0 4px;background:var(--ink);color:var(--gold);font-size:var(--fs-xs);line-height:1.2;}
.sw-exloot{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:auto 1fr;gap:4px;}
.sw-exloot li{display:flex;align-items:center;gap:8px;padding:2px 8px;white-space:nowrap;background:var(--well);font-size:var(--fs-xs);border-left:4px solid var(--line);}
.sw-exloot li.shard{border-left-color:var(--zone-lt);}
.sw-exloot em{display:none;}
.sw-exloot b{margin-left:auto;font-weight:400;font-size:var(--fs-m);color:var(--text);}
.sw-exloot li.shard b{color:var(--zone-lt);}
.sw-exloot li.skin{grid-column:1/-1;border-left-color:var(--r-epic);}
.sw-exloot li.skin b{color:var(--r-epic);}
.sw-exloot li.core{border-left-color:var(--core);}
.sw-exloot li.core b{color:var(--core);}
.sw-exside .sw-exloot,.sw-coop-stage .sw-exloot{grid-template-columns:repeat(4,auto);}
.sw-exside .sw-exloot li,.sw-coop-stage .sw-exloot li{padding:2px 6px;gap:5px;}
.sw-exgot-loot.k-c{color:var(--core);}
.sw-exloot-has{font-family:var(--font-ui);font-size:var(--fs-xs);color:var(--ok-lt);}
.sw-exgot-loot{display:inline-flex;align-items:center;gap:6px;color:var(--text);}
.sw-exgot-loot.shard{color:var(--zone-lt);}
.sw-exside .sw-btn-block{margin-top:auto;}

/* ── Kết quả ải ── */
.sw-exresult{z-index:30;}
.sw-exresult .sw-exvote{display:grid;place-items:center;width:520px;max-width:100%;min-height:2.6em;margin:0 auto;} /* chừa sẵn 2 dòng: ai chọn gì thay đổi thì nút không nhảy chỗ */
.sw-exgot{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 18px;margin:6px 0 12px;padding:10px 14px;background:var(--ink);min-height:52px;}
.sw-exgot em{font-style:normal;padding:0 8px;background:var(--acc);color:var(--ink);font-size:var(--fs-xs);}
.sw-exgot-skin{flex-basis:100%;display:flex;align-items:center;justify-content:center;gap:10px;color:var(--text);}
.sw-exgot .sw-exgot-skin b{display:inline;font-size:inherit;color:var(--r-epic);}
.sw-exgot strong{font-weight:400;color:var(--ok-lt);font-family:var(--font-title-num);font-size:26px;}
.sw-exerr{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);z-index:31;}

/* ── Trong trận: thanh máu trùm, đồng hồ ải ── */
.sw-bossbar{position:absolute;left:50%;top:70px;transform:translateX(-50%);width:560px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;
  padding:6px 12px;background:var(--scrim);border:4px solid var(--ink);pointer-events:none;transition:opacity .2s;}
.sw-bossbar-name{font-family:var(--font-title);font-size:24px;color:var(--bad-lt);}
.sw-bossbar-track{height:16px;background:var(--well);border:2px solid var(--ink);overflow:hidden;}
.sw-bossbar-track i{display:block;height:100%;background:var(--bad-hi);transform-origin:left;transition:transform .15s steps(3);}
.sw-bossbar b{font-weight:400;font-family:var(--font-num);font-size:var(--fs-m);color:#fff;}
.sw-exp-time{font-weight:400;font-family:var(--font-num);font-size:var(--fs-m);color:#fff;}

/* ── Vòng nâng cấp: đèn neon trên nền chung của game ── */
.sw-neon .sw-title::after{background:var(--neon-cyan);box-shadow:0 0 0 3px var(--ink),0 0 14px 4px var(--neon-cyan);}
.sw-neon .sw-spin > .sw-spin-mid{outline:3px solid var(--neon-cyan);outline-offset:-10px;padding:18px;box-shadow:inset 0 0 44px -14px var(--neon-cyan),0 0 22px -4px var(--neon-cyan);}
.sw-neon .sw-spin-core b{text-shadow:0 0 12px var(--acc-dk);}
.sw-neon-tube{animation:sw-neon-hum 3.2s steps(2) infinite;}
.sw-neon-tube.cy{filter:drop-shadow(0 0 5px var(--neon-cyan));}
.sw-neon-tube.pk{filter:drop-shadow(0 0 5px var(--neon-pink));animation-delay:-1.6s;}
.sw-spin-wheel.spin .sw-neon-tube{animation:sw-neon-chase .4s steps(1) infinite;}
.sw-spin-wheel.spin .sw-neon-tube.pk{animation-delay:-.2s;}
.sw-spin-wheel.win .sw-neon-tube{animation:sw-neon-chase .24s steps(1) 6;}
.sw-spin-wheel.lose .sw-neon-tube{animation:none;opacity:.35;}
@keyframes sw-neon-hum{0%,100%{opacity:1;}50%{opacity:.72;}}
@keyframes sw-neon-chase{0%{opacity:1;}50%{opacity:.2;}}
@media (prefers-reduced-motion:reduce){.sw-spin-wheel .sw-neon-tube{animation:none;}}

/* ── Vòng quay ── */
.sw-spin{flex:1;min-height:0;display:grid;grid-template-columns:320px minmax(0,1fr) 320px;gap:16px;}
.sw-spin > section{min-height:0;display:flex;flex-direction:column;gap:10px;padding:12px 14px;}
.sw-spin .sw-room-h{margin:0;}
.sw-spin-card{display:flex;align-items:center;gap:14px;padding:10px;background:var(--well);border:4px solid var(--ink);}
.sw-spin-card > div{min-width:0;display:flex;flex-direction:column;gap:4px;}
.sw-spin-card b{font-weight:400;font-size:var(--fs-l);line-height:1.1;}
.sw-spin-card small{font-size:var(--fs-xs);color:var(--faint);}
.sw-spin-lv{font-size:var(--fs-xl);line-height:1;color:var(--acc);}
.sw-spin-card.goal .sw-spin-lv{color:var(--ok-lt);}
.sw-spin-card.goal.win{border-color:var(--ok);}
.sw-spin-plane{flex:none;display:grid;place-items:center;overflow:hidden;background:linear-gradient(var(--sky),var(--sky2));border:4px solid var(--ink);box-sizing:border-box;}
.sw-spin-bag{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:min-content;gap:6px;align-content:start;padding:3px;}
.sw-spin-bag button,.sw-spin-goals button,.sw-spin-boost{font-family:var(--font-ui);color:var(--text);background:var(--well);border:3px solid var(--ink);cursor:pointer;}
.sw-spin-bag button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0 3px;font-size:var(--fs-xs);}
.sw-spin-bag button:hover:not(:disabled),.sw-spin-goals button:hover:not(:disabled),.sw-spin-boost:hover:not(:disabled){background:var(--well2);}
.sw-spin-bag button.on,.sw-spin-goals button.on,.sw-spin-boost.on{border-color:var(--acc);background:var(--panel2);}
.sw-spin button:focus-visible{outline:3px solid var(--text);outline-offset:1px;}
.sw-spin > .sw-spin-mid{position:relative;align-items:center;justify-content:space-between;gap:6px;}
.sw-spin-wheel{position:relative;flex:none;width:280px;height:280px;margin:-6px 0;}
.sw-spin-wheel{cursor:grab;touch-action:none;user-select:none;}
.sw-spin-wheel:active{cursor:grabbing;}
.sw-spin-wheel.spin{cursor:pointer;}
.sw-spin-wheel:focus-visible{outline:3px solid var(--text);outline-offset:-2px;}
.sw-spin-wheel canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;}
.sw-spin-core{position:absolute;inset:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;font-size:var(--fs-m);color:var(--dim);white-space:nowrap;}
.sw-spin-core b{font-weight:400;font-size:44px;line-height:.9;color:var(--acc);}
.sw-spin-wheel.win .sw-spin-core span{color:var(--ok-lt);}
.sw-spin-wheel.lose .sw-spin-core span,.sw-spin-wheel.lose .sw-spin-core b{color:var(--bad-lt);}
.sw-spin-wheel.win{animation:sw-spin-hit .5s steps(4);}
@keyframes sw-spin-hit{0%{transform:scale(1);}40%{transform:scale(1.06);}100%{transform:scale(1);}}
.sw-spin-note{margin:0;min-height:44px;display:grid;place-items:center;text-align:center;font-size:var(--fs-s);line-height:1.25;color:var(--dim);}
.sw-spin-note.bad{color:var(--bad-lt);}
.sw-spin-note.good{color:var(--ok-lt);}
.sw-spin-fuel{align-self:stretch;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}
.sw-spin-fuel > div{display:flex;flex-direction:column;gap:3px;min-width:0;padding:5px 8px 4px;background:var(--well);border:3px solid var(--acc);}
.sw-spin-fuel > div.full{border-color:var(--ok);}
.sw-spin-fuel > div.full small{color:var(--ok-lt);}
.sw-spin-fuel > div.off{border-color:var(--ink);}
.sw-spin-fuel > div.off > input,.sw-spin-fuel > div.off > small{opacity:.45;}
.sw-spin-fuel label{display:flex;align-items:center;gap:6px;font-size:var(--fs-s);white-space:nowrap;cursor:pointer;}
.sw-spin-fuel input[type=checkbox]{appearance:none;flex:none;width:20px;height:20px;margin:0;background:var(--ink);border:3px solid var(--line);cursor:pointer;}
.sw-spin-fuel input[type=checkbox]:checked{background:var(--acc);border-color:var(--ink);outline:2px solid var(--acc);outline-offset:-1px;}
.sw-spin-fuel input[type=checkbox]:checked::before{content:"✓";display:block;font-family:var(--font-ui);font-size:var(--fs-xs);line-height:14px;text-align:center;color:var(--ink);}
.sw-spin-fuel input[type=text]{width:100%;box-sizing:border-box;height:32px;padding:0 8px;font-family:var(--font-num);font-size:var(--fs-l);color:var(--text);background:var(--ink);border:2px solid var(--line);}
.sw-spin-fuel input[type=text]:focus{border-color:var(--acc);outline:none;}
.sw-spin-fuel small{font-family:var(--font-num);font-size:var(--fs-xs);color:var(--faint);white-space:nowrap;}
.sw-spin-quick{position:absolute;right:14px;top:14px;display:flex;flex-direction:column;gap:6px;font-size:var(--fs-xs);color:var(--faint);}
.sw-spin-quick button{min-width:84px;min-height:36px;padding:0 8px;font-family:var(--font-ui);font-size:var(--fs-s);color:var(--text);background:var(--well);border:3px solid var(--ink);cursor:pointer;}
.sw-spin-quick button:hover:not(:disabled){background:var(--well2);}
.sw-spin-quick button:disabled{opacity:.55;cursor:default;}
.sw-spin-tick{flex:none;display:grid;place-items:center;width:18px;height:18px;font-style:normal;font-size:var(--fs-xs);line-height:1;color:var(--ink);background:var(--ink);border:2px solid var(--line);}
.sw-spin-boost.on .sw-spin-tick{background:var(--acc);}
.sw-spin-boosts{align-self:stretch;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
.sw-spin-boost{display:flex;align-items:center;gap:7px;min-height:46px;padding:2px 8px;font-size:var(--fs-s);white-space:nowrap;}
.sw-spin-boost > b{font-weight:400;font-size:var(--fs-l);}
.sw-spin-boost > b{margin-left:auto;color:var(--text);}
.sw-spin-boost > span{display:flex;flex-direction:column;align-items:flex-start;line-height:1.1;}
.sw-spin-boost span b{font-weight:400;}
.sw-spin-boost small{font-size:var(--fs-xs);color:var(--faint);}
.sw-spin-boost:disabled{opacity:.55;cursor:default;}
.sw-shell .sw-spin-go{align-self:stretch;min-height:54px;display:flex;align-items:center;justify-content:center;gap:7px;font-size:var(--fs-l);}
.sw-spin-gain{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;min-height:76px;font-size:var(--fs-s);color:var(--dim);}
.sw-spin-gain li{display:flex;justify-content:space-between;gap:8px;}
.sw-spin-gain b{font-weight:400;color:var(--ok-lt);}
.sw-spin-gain .form{color:var(--acc);}
.sw-spin-goals{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:62px;gap:6px;align-content:start;}
.sw-spin-goals button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1;}
.sw-spin-goals b{font-weight:400;font-size:var(--fs-l);}
.sw-spin-goals span{font-size:var(--fs-s);color:var(--acc);}
.sw-spin-goals button:disabled,.sw-spin-bag button:disabled{cursor:default;}
.sw-spin-sure{margin:0;font-size:var(--fs-xs);line-height:1.5;color:var(--faint);}
.sw-spin-sure span{display:flex;align-items:center;gap:6px;color:var(--dim);}
.sw-spin-sure b{font-weight:400;font-size:var(--fs-m);margin-right:6px;}
.sw-spin .sw-hface{box-sizing:border-box;}
@media (prefers-reduced-motion:reduce){.sw-spin-wheel.win{animation:none;}}

/* ── Xưởng máy bay ── */
.sw-hangar-msg{margin:0;min-height:22px;color:var(--dim);font-size:var(--fs-s);}
.sw-hangar-msg.bad{color:var(--bad-lt);}
.sw-hangar-body{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;}
.sw-hg{display:flex;flex-direction:column;gap:8px;padding:12px 14px;min-height:0;}
.sw-hg-head{display:flex;align-items:center;gap:12px;}
.sw-hg-art{flex:none;display:grid;place-items:center;width:112px;height:96px;background:linear-gradient(var(--sky),var(--sky2));border:4px solid var(--ink);}
.sw-hg-id{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;}
.sw-hg h2{margin:0;font-family:var(--font-title);font-weight:400;font-size:var(--fs-xl);line-height:1;white-space:nowrap;}
.sw-hg-lv{color:var(--gold);}
.sw-hg-lvbar{display:flex;gap:3px;}
.sw-hg-lvbar i{flex:1;max-width:18px;height:12px;background:var(--well);border:2px solid var(--ink);}
.sw-hg-lvbar i.on{background:var(--acc);}
.sw-hg-slot{margin:0;font-size:var(--fs-xs);color:var(--faint);}
.sw-hg-slot b{font-weight:400;color:var(--acc);}
.sw-hg-pts{align-self:stretch;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 4px 4px 10px;background:var(--well);border:2px solid var(--ink);}
.sw-hg-pts span{font-size:var(--fs-s);color:var(--dim);}
.sw-hg-pts b{font-weight:400;font-size:var(--fs-xl);color:var(--text);margin-left:6px;}
.sw-hg-pts small{font-size:var(--fs-s);color:var(--faint);}
.sw-hg.has-free .sw-hg-pts{border-color:var(--acc);}
.sw-hg.has-free .sw-hg-pts b{color:var(--acc);}
.sw-hg-stats{align-self:stretch;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.sw-hg-stats li{display:grid;grid-template-columns:1fr 66px 48px auto;align-items:center;gap:6px;min-height:46px;padding:4px 6px 4px 10px;background:var(--well);}
.sw-hg-name{min-width:0;display:flex;flex-direction:column;gap:4px;font-size:var(--fs-s);color:var(--dim);white-space:nowrap;}
.sw-hg-name > span{cursor:help;}
.sw-hg-name small{font-size:var(--fs-xs);color:var(--faint);}
.sw-hg-val{font-size:var(--fs-l);color:var(--text);white-space:nowrap;}
.sw-hg-val em{font-style:normal;font-size:var(--fs-xs);margin-left:3px;}
.sw-hg-val em.up{color:var(--ok-lt);}
.sw-hg-val em.down{color:var(--bad-lt);}
.sw-hg-cap{display:flex;gap:2px;min-width:0;max-width:200px;height:12px;padding:2px;background:var(--ink);}
.sw-hg-cap i{flex:1;min-width:0;background:var(--well2);}
.sw-hg-cap i.on{background:var(--acc);}
.sw-hg-cap i.new{background:var(--ok);}
.sw-hg-cap i.off{background:var(--bad);opacity:.6;}
.sw-hg-left{font-size:var(--fs-xs);color:var(--faint);text-align:right;white-space:nowrap;}
.sw-hg-pm{display:flex;gap:4px;}
.sw-hg-pm button{width:34px;height:34px;padding:0;display:grid;place-items:center;font-family:var(--font-num);font-size:var(--fs-xl);line-height:1;
  color:var(--ink);background:var(--acc);border:2px solid var(--ink);box-shadow:inset 0 -3px 0 var(--acc-dk);cursor:pointer;}
.sw-hg-pm button:first-child{background:var(--panel-hi);color:var(--text);box-shadow:inset 0 -3px 0 var(--panel);}
.sw-hg-pm button:hover:not(:disabled){filter:brightness(1.12);}
.sw-hg-pm button:active:not(:disabled){box-shadow:none;transform:translateY(1px);}
.sw-hg-pm button:focus-visible{outline:3px solid var(--text);outline-offset:1px;}
.sw-hg-pm button:disabled{background:var(--well2);color:var(--faint);box-shadow:none;cursor:default;opacity:.55;}
.sw-hg-act{align-self:stretch;margin-top:auto;display:flex;gap:8px;}
.sw-hg-act .sw-btn{min-height:44px;}
.sw-hg-up,.sw-hg-save{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;}
.sw-hg .sw-maxed{flex:1;}
.sw-hg .sw-shop-msg{min-height:20px;margin-top:-2px;}
.sw-hg .sw-shop-msg:not(.bad){color:var(--acc);}

/* Xưởng → tab Trợ thủ: hai ô hai bên máy bay + kho trợ thủ đã thuê */
.sw-slots-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
/* Tủ trang phục (CosmeticBay): Cửa hàng, Xưởng, hộp nhỏ ở phòng chờ / ải */
.sw-wear{flex:1;min-height:0;display:grid;grid-template-columns:330px 1fr;gap:16px;}
.sw-wear.quick{grid-template-columns:300px 1fr;height:520px;}
.sw-wear.quick .sw-wear-kind{width:84px;}
.sw-exship-h{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.sw-shell .sw-exship-h .sw-btn{min-height:32px;padding:0 10px;font-size:var(--fs-xs);font-family:var(--font-ui);letter-spacing:0;}
.sw-wear-stage{display:flex;flex-direction:column;align-items:center;gap:10px;padding:12px 14px;min-height:0;}
.sw-wear-preview{display:block;background:linear-gradient(var(--sky),var(--sky2));border:4px solid var(--ink);image-rendering:pixelated;}
.sw-wear-kinds{display:flex;gap:8px;}
.sw-wear-kind{display:flex;flex-direction:column;align-items:center;gap:2px;width:92px;padding:4px 2px;font:inherit;font-size:var(--fs-xs);color:var(--dim);background:var(--well);border:4px solid var(--ink);cursor:pointer;}
.sw-wear-kind img{image-rendering:pixelated;}
.sw-wear-kind:hover{background:var(--well2);}
.sw-wear-kind.on{color:var(--text);border-color:var(--acc);}
.sw-wear-kind:focus-visible,.sw-wear-card:focus-visible{outline:4px solid var(--acc);outline-offset:1px;}
.sw-wear-now{margin:0;font-size:var(--fs-s);color:var(--dim);text-align:center;}
.sw-wear-now b{font-weight:400;color:var(--acc);}
.sw-wear-hint{margin:0;font-size:var(--fs-xs);color:var(--faint);text-align:center;}
.sw-wear-pick{display:flex;flex-direction:column;gap:10px;padding:12px 14px;min-height:0;}
.sw-wear-head{display:flex;align-items:center;justify-content:space-between;gap:10px;}
.sw-wear-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));grid-auto-rows:min-content;gap:12px;padding:4px;align-content:start;}
.sw-wear-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 6px;font:inherit;color:var(--text);background:var(--well);border:4px solid var(--ink);border-bottom-color:var(--r-common);cursor:pointer;}
.sw-wear-card.r-rare{border-bottom-color:var(--r-rare);}
.sw-wear-card.r-epic{border-bottom-color:var(--r-epic);}
.sw-wear-card img{image-rendering:pixelated;}
.sw-wear-card:hover{background:var(--well2);}
.sw-wear-card.sel{background:var(--panel-hi);outline:3px solid var(--acc);outline-offset:-3px;}
.sw-wear-card.not img{opacity:.75;}
.sw-wear-card b{font-weight:400;font-size:var(--fs-s);}
.sw-wear-card small{font-size:var(--fs-xs);color:var(--faint);}
.sw-wear-card small.r-common{color:var(--r-common);}
.sw-wear-card small.r-rare{color:var(--r-rare);}
.sw-wear-card small.r-epic{color:var(--r-epic);}
.sw-wear-price{display:inline-flex;align-items:center;gap:4px;font-size:var(--fs-s);color:var(--acc);}
.sw-wear-empty{grid-column:1/-1;margin:0;color:var(--faint);font-size:var(--fs-s);}
.sw-wear-act{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;background:var(--well);border:4px solid var(--ink);min-height:76px;}
.sw-wear-info{display:flex;flex-direction:column;gap:2px;min-width:0;}
.sw-wear-info b{font-weight:400;font-size:var(--fs-m);color:var(--acc);}
.sw-wear-info span{font-size:var(--fs-xs);color:var(--dim);}
.sw-shell .sw-modal.sw-wear-modal{width:980px;}
.sw-wing{flex:1;min-height:0;display:grid;grid-template-columns:430px 1fr;gap:16px;}
.sw-wing-team{display:flex;flex-direction:column;gap:10px;padding:12px 14px;min-height:0;}
.sw-wing-rig{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:10px 6px;background:linear-gradient(var(--sky),var(--sky2));border:4px solid var(--ink);}
.sw-wing-plane{align-self:center;display:grid;place-items:center;flex:none;}
.sw-wing-slot{display:flex;flex-direction:column;align-items:center;gap:4px;width:124px;color:var(--ink);text-align:center;}
.sw-wing-slot b{font-weight:400;font-size:var(--fs-s);}
.sw-wing-slot b small{font-size:var(--fs-xs);}
.sw-wing-need{font-size:var(--fs-xs);line-height:1.15;}
.sw-wing-slotbox{display:grid;place-items:center;width:104px;height:104px;padding:0;background:var(--well);border:4px solid var(--ink);cursor:pointer;font:inherit;color:var(--faint);}
.sw-wing-slotbox.empty{border-style:dashed;background:var(--well2);}
.sw-wing-slot.sel .sw-wing-slotbox{outline:4px solid var(--acc);outline-offset:2px;}
.sw-wing-slotbox:focus-visible{outline:4px solid var(--text);outline-offset:2px;}
.sw-wing-slotbox.ban{border-style:dashed;background:var(--well2);cursor:not-allowed;}
.sw-ban{display:block;fill:var(--bad);}
.sw-wing-need.bad{color:var(--bad-lt);}
.sw-ex-wingmodal{display:flex;flex-direction:column;gap:10px;}
.sw-ex-wingmodal .sw-wing{flex:none;height:560px;}
.sw-exgear-edit{margin-left:auto;}
/* thư viện kẻ địch + thông tin đợt (expedition/FoeBook.jsx) */
.sw-shell .sw-exmap-top .sw-exbook{flex:none;display:flex;align-items:center;gap:6px;padding:2px 10px;min-height:0;font-size:var(--fs-xs);}
.sw-waves li{position:relative;}
.sw-shell .sw-wave-info{margin-left:auto;flex:none;display:grid;place-items:center;width:24px;height:24px;padding:0;background:var(--acc);border:2px solid var(--ink);cursor:pointer;}
.sw-shell .sw-wave-info:hover{background:var(--acc-hi);}
.sw-shell .sw-wave-info:focus-visible{outline:3px solid var(--text);outline-offset:1px;}
.sw-fb-pic{display:grid;place-items:center;flex:none;background:var(--well2);border:3px solid var(--ink);}
.sw-fb-pic img{max-width:88%;max-height:88%;image-rendering:pixelated;}
.sw-fb-pic.hidden img{filter:brightness(0);opacity:.55;}
.sw-fb{display:grid;grid-template-columns:1fr 400px;gap:14px;height:580px;}
.sw-fb-grid{min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding-right:4px;}
.sw-fb-group h3{margin:0 0 6px;font-size:var(--fs-s);color:var(--dim);}
.sw-fb-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}
.sw-shell .sw-fb-tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;font:inherit;font-size:var(--fs-xs);color:var(--text);
  background:var(--well);border:3px solid var(--line);cursor:pointer;text-align:center;line-height:1.15;}
.sw-shell .sw-fb-tile:hover{background:var(--well2);}
.sw-shell .sw-fb-tile.elite{border-color:var(--bad-hi);}
.sw-shell .sw-fb-tile.boss{border-color:var(--bad-hi);background:var(--bad);}
.sw-shell .sw-fb-tile.on{outline:4px solid var(--acc);outline-offset:1px;}
.sw-shell .sw-fb-tile.not{color:var(--faint);border-color:var(--line);background:var(--well);}
.sw-shell .sw-fb-tile:focus-visible{outline:4px solid var(--text);outline-offset:1px;}
.sw-fb-detail{min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;}
.sw-fb-card{display:flex;gap:12px;align-items:flex-start;padding:10px;background:var(--well);border:3px solid var(--line);}
.sw-fb-card.elite{border-color:var(--bad-hi);}
.sw-fb-card.boss{border-color:var(--bad-hi);}
.sw-fb-detail .sw-fb-card{flex-direction:column;align-items:center;}
.sw-fb-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;width:100%;}
.sw-fb-body header{display:flex;align-items:center;justify-content:space-between;gap:8px;}
.sw-fb-body h3{margin:0;font-size:var(--fs-m);}
.sw-fb-body p{margin:0;font-size:var(--fs-xs);color:var(--dim);line-height:1.3;}
.sw-fb-body .sw-fb-minion{color:var(--bad-lt);}
.sw-fb-tier{flex:none;font-size:var(--fs-xs);padding:0 6px;background:var(--panel-hi);border:2px solid var(--ink);}
.sw-fb-tier.elite,.sw-fb-tier.boss{background:var(--bad-hi);color:var(--ink);}
.sw-fb-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:0;}
.sw-fb-stats div{display:flex;flex-direction:column;align-items:center;padding:2px 2px;background:var(--well2);}
.sw-fb-stats dt{font-size:var(--fs-xs);color:var(--faint);white-space:nowrap;}
.sw-fb-stats dd{margin:0;font-size:var(--fs-m);color:var(--acc);}
.sw-fb-hint{margin:0;font-size:var(--fs-xs);color:var(--faint);}
.sw-fb-unknown{display:flex;flex-direction:column;align-items:center;gap:8px;padding:24px 12px;text-align:center;color:var(--dim);background:var(--well);border:3px dashed var(--line);}
.sw-fb-unknown h3{margin:0;}
.sw-fb-unknown p{margin:0;font-size:var(--fs-s);}
.sw-shell .sw-modal.sw-fb-wavemodal{width:760px;}
.sw-fb-wave{display:flex;flex-direction:column;gap:8px;}
.sw-fb-list{display:flex;flex-direction:column;gap:8px;max-height:520px;overflow:auto;}
.sw-wing-swap{align-self:center;}
.sw-wing-kinds{width:100%;border-collapse:collapse;font-size:var(--fs-xs);}
.sw-wing-kinds caption{text-align:left;color:var(--faint);padding-bottom:4px;}
.sw-wing-kinds th{font-weight:400;text-align:left;color:var(--dim);padding:3px 6px;background:var(--well);}
.sw-wing-kinds th span{color:var(--acc);}
.sw-wing-kinds td{padding:3px 6px;background:var(--well);color:var(--faint);white-space:nowrap;}
.sw-wing-kinds td.on{color:var(--ok-lt);}
.sw-wing-kinds tr + tr > *{border-top:2px solid var(--panel);}
.sw-wing-team .sw-bonus{margin-top:auto;}
.sw-wing-pick{display:flex;flex-direction:column;gap:10px;padding:12px 14px;min-height:0;}
.sw-wing-pickhead{display:flex;align-items:baseline;justify-content:space-between;gap:10px;}
.sw-wing-msg{font-size:var(--fs-xs);color:var(--ok-lt);text-align:right;}
.sw-wing-msg.bad{color:var(--bad-lt);}
.sw-wing-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:min-content;gap:8px;padding:2px 4px 2px 2px;align-content:start;}
.sw-wing-card{position:relative;display:flex;align-items:center;gap:8px;padding:4px 10px 4px 4px;text-align:left;font:inherit;color:var(--text);
  background:var(--well);border:4px solid var(--ink);border-left-color:var(--r-common);cursor:pointer;}
.sw-wing-card.r-rare{border-left-color:var(--r-rare);}
.sw-wing-card.r-epic{border-left-color:var(--r-epic);}
.sw-wing-card:hover:not(:disabled){background:var(--well2);}
.sw-wing-card:focus-visible{outline:4px solid var(--acc);outline-offset:1px;}
.sw-wing-card.on{background:var(--panel-hi);}
.sw-wing-card.not{opacity:.6;}
.sw-wing-card:disabled{cursor:default;}
.sw-wing-info{min-width:0;display:flex;flex-direction:column;gap:1px;}
.sw-wing-info b{font-weight:400;font-size:var(--fs-s);}
.sw-wing-info small{font-size:var(--fs-xs);color:var(--faint);}
.sw-wing-info em{font-style:normal;font-size:var(--fs-xs);color:var(--ok-lt);line-height:1.15;}
.sw-wing-card.not .sw-wing-info em{color:var(--faint);}
.sw-wing-tag{position:absolute;top:-4px;right:-4px;font-style:normal;font-size:var(--fs-xs);padding:0 6px;background:var(--acc);color:var(--ink);border:3px solid var(--ink);}
.sw-wing-cardbox{position:relative;display:flex;}
.sw-wing-cardbox .sw-wing-card{flex:1;padding-right:62px;}
.sw-wing-cardbox.focus .sw-wing-card{outline:3px solid var(--acc);outline-offset:-3px;}
.sw-shell .sw-wing-up{position:absolute;right:6px;bottom:6px;min-height:0;padding:0 8px;font-size:var(--fs-xs);}
.sw-shell .sw-wing-up[aria-pressed="true"]{background:var(--acc);color:var(--ink);}
/* khung thuê / nâng thu gọn dưới danh sách trợ thủ ở Xưởng (HelperUpgrade compact) */
.sw-hdetail.compact{flex:none;display:grid;grid-template-columns:auto 1fr;gap:6px 12px;align-items:center;padding:8px 10px;}
.sw-shell .sw-hdetail.compact h2{font-size:var(--fs-l);margin:0 0 2px;}
.sw-hdetail.compact .sw-rarity{margin-bottom:3px;}
.sw-hdetail.compact .sw-effects-list{gap:3px;}
.sw-hdetail.compact .sw-effects-list li{padding:2px 6px;}
.sw-hdetail.compact .sw-hdetail-act{grid-column:1 / -1;margin-top:0;}
.sw-hdetail-short{min-height:42px;}
.sw-hdetail.compact .sw-hdetail-short{grid-column:1 / -1;min-height:21px;}

/* Ải đánh cùng nhau */
.sw-excoop{display:flex;align-items:center;gap:8px;margin-left:auto;padding:4px 8px;background:var(--panel);border:4px solid var(--ink);}
.sw-excoop-h{color:var(--text);font-size:var(--fs-s);white-space:nowrap;}
.sw-excoop-h small{color:var(--dim);font-size:16px;}
.sw-excoop .sw-btn{white-space:nowrap;}
.sw-shop-head .sw-title,.sw-shop-head > .sw-btn{white-space:nowrap;flex:none;}
.sw-shop-head .sw-wallet{flex:none;}
.sw-expedition .sw-shop-head{gap:10px;}
.sw-expedition .sw-wallet,.sw-hangar .sw-wallet{gap:6px;}
.sw-shell .sw-expedition .sw-wallet .sw-res,.sw-shell .sw-hangar .sw-wallet .sw-res{padding-left:10px;padding-right:10px;gap:6px;}
.sw-excoop-row,.sw-excoop-join{display:flex;align-items:center;gap:6px;}
.sw-excoop .sw-input{width:88px;min-height:40px;margin:0;padding:2px 8px;font-size:22px;letter-spacing:.08em;text-transform:uppercase;}
.sw-excoop + .sw-res{margin-left:0;}
.sw-coop-body{flex:1;min-height:0;display:grid;grid-template-columns:400px 1fr 330px;gap:16px;}
.sw-coop-stage,.sw-coop-me{padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-height:0;overflow:auto;}
.sw-shell .sw-coop-stage h2{margin:0;font-size:28px;line-height:1;color:var(--text);}
.sw-coop-pick{display:flex;flex-direction:column;gap:4px;color:var(--dim);font-size:16px;}
.sw-coop-pick select{font:inherit;font-size:var(--fs-s);padding:6px 8px;border:4px solid var(--ink);background:var(--well);color:var(--text);cursor:pointer;}
.sw-coop-note{margin:0;color:var(--dim);font-size:16px;line-height:1.25;}
.sw-coop-seats{display:flex;flex-direction:column;gap:12px;min-height:0;}
.sw-coop-seat{flex:1 1 0;min-height:96px;display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:6px 14px;align-items:center;padding:10px 14px;
  background:var(--panel);border:4px solid var(--ink);box-shadow:inset 0 0 0 2px var(--line);}
.sw-coop-seat.me{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-coop-seat.off{opacity:.6;}
.sw-coop-seat.empty{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;background:var(--well);color:var(--dim);border-style:dashed;box-shadow:none;}
.sw-coop-seat.empty > span{font-size:var(--fs-m);}
.sw-coop-seat.empty small{font-size:16px;}
.sw-coop-seat.empty b{display:inline;min-height:0;padding:0;border:0;background:none;box-shadow:none;cursor:text;color:var(--acc);font-weight:400;font-size:22px;letter-spacing:.06em;user-select:text;}
.sw-coop-who{display:flex;align-items:center;gap:10px;min-width:0;}
.sw-coop-who > div{display:flex;flex-direction:column;min-width:0;}
.sw-coop-who b{font-weight:400;font-size:var(--fs-m);color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-coop-who span{color:var(--dim);font-size:16px;}
.sw-coop-av{width:52px;height:52px;flex:none;border:3px solid var(--ink);}
.sw-coop-plane{display:flex;align-items:center;gap:8px;color:var(--dim);font-size:16px;justify-self:end;}
.sw-coop-plane b{font-weight:400;color:var(--acc);}
.sw-coop-helpers{display:flex;align-items:center;gap:6px;min-height:36px;}
.sw-coop-helpers small{color:var(--faint);font-size:16px;}
.sw-coop-cl{justify-self:end;color:var(--dim);font-size:16px;}
.sw-coop-ships{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;}
.sw-coop-ship{display:grid;place-items:center;height:48px;padding:0;border:3px solid var(--ink);background:var(--well);cursor:pointer;}
.sw-coop-ship.on{border-color:var(--acc);background:var(--panel-hi);}
.sw-coop-ship:disabled{opacity:.35;cursor:not-allowed;}
.sw-coop-me .sw-btn-block{margin-top:auto;}
.sw-coop-wait{margin-top:auto;text-align:center;color:var(--acc);font-size:var(--fs-m);}
.sw-coop .sw-room-code{padding:2px 12px;white-space:nowrap;}
.sw-coop .sw-room-code strong{font-size:26px;}

/* ── Đấu thường: ghép tự do, danh sách phòng ── */
.sw-radar{position:relative;width:200px;height:200px;border:4px solid var(--ink);border-radius:50%;overflow:hidden;
  background:radial-gradient(circle,var(--well2) 0 30%,var(--well) 30% 31%,var(--well2) 31% 62%,var(--well) 62% 63%,var(--well2) 63%);}
.sw-radar-sweep{position:absolute;inset:0;background:conic-gradient(from 0deg,transparent 0 300deg,rgba(182,213,60,.55) 360deg);animation:swRadar 2.4s linear infinite;}
@keyframes swRadar{to{transform:rotate(360deg);}}
.sw-radar-me{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);}
.sw-radar-dot{position:absolute;width:14px;height:14px;border:3px solid var(--ink);background:var(--line);}
.sw-radar-dot.on{background:var(--ok);box-shadow:0 0 0 3px rgba(182,213,60,.35);}
.sw-radar-dot.d0{left:30px;top:44px;}.sw-radar-dot.d1{right:34px;top:70px;}.sw-radar-dot.d2{left:86px;bottom:26px;}
.sw-queue-n{margin:0;font-size:var(--fs-l);color:var(--text);}
.sw-queue-n b{font-weight:400;color:var(--acc);}
.sw-queue-rw{list-style:none;margin:0;padding:0;width:100%;display:flex;flex-direction:column;gap:3px;}
.sw-queue-rw li{display:flex;align-items:center;gap:6px;padding:3px 10px;background:var(--well);font-size:var(--fs-s);color:var(--dim);}
.sw-queue-rw li span{margin-right:auto;color:var(--text);}
.sw-queue-rw b{font-weight:400;color:var(--acc);}
.sw-queue-rw small{font-size:16px;color:var(--faint);}
.sw-rooms{width:640px;}
.sw-rooms-bar{display:flex;align-items:center;justify-content:space-between;margin:8px 0;color:var(--dim);font-size:16px;}
.sw-rooms-empty{color:var(--dim);font-size:var(--fs-s);line-height:1.3;}
.sw-rooms-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:400px;overflow:auto;}
.sw-rooms-list li{display:flex;align-items:center;gap:12px;padding:6px 10px;background:var(--well);border:3px solid var(--ink);}
.sw-rooms-list li.off{opacity:.6;}
.sw-rooms-av{width:44px;height:44px;flex:none;border:3px solid var(--ink);}
.sw-rooms-info{flex:1;min-width:0;display:flex;flex-direction:column;}
.sw-rooms-info b{font-weight:400;font-size:var(--fs-m);color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-rooms-info > span{font-size:16px;color:var(--dim);}
.sw-rooms-code{font-family:var(--font-code);color:var(--acc);letter-spacing:.06em;}
.sw-rooms-n{font-size:var(--fs-l);color:var(--text);}
.sw-rooms-list em{font-style:normal;font-size:16px;color:var(--faint);min-width:72px;text-align:center;}
.sw-room-open{display:flex;align-items:center;gap:8px;font-size:16px;color:var(--dim);cursor:pointer;}
.sw-room-open input{width:20px;height:20px;accent-color:var(--acc);cursor:pointer;}
.sw-pvpgot{justify-content:center;}
@media (prefers-reduced-motion:reduce){.sw-radar-sweep{animation:none;}}

/* tổ bay */
.sw-party-body{flex:1;min-height:0;display:grid;grid-template-columns:360px 1fr 300px;gap:16px;}
.sw-party-crew,.sw-party-mode,.sw-party-go{padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-height:0;overflow:auto;}
.sw-party-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.sw-party-list li{display:flex;align-items:center;gap:10px;min-height:56px;padding:4px 10px;background:var(--well);border:3px solid var(--ink);}
.sw-party-list li.me{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-party-list li.empty{justify-content:center;color:var(--faint);font-size:16px;border-style:dashed;}
.sw-party-list b{flex:1;min-width:0;font-weight:400;font-size:var(--fs-m);color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-party-list span{color:var(--dim);font-size:16px;}
.sw-party-av{width:42px;height:42px;flex:none;border:3px solid var(--ink);}
.sw-party-join{display:flex;gap:6px;}
.sw-party-join .sw-input{margin:0;min-height:40px;font-size:var(--fs-s);}
.sw-party-join .sw-btn{flex:none;white-space:nowrap;padding-inline:14px;}
.sw-party-note{margin:0;font-size:16px;color:var(--dim);line-height:1.25;}
.sw-party-note b{font-weight:400;color:var(--acc);}
.sw-party-modes{display:flex;flex-direction:column;gap:8px;}
.sw-party-modebtn{display:flex;flex-direction:column;gap:2px;padding:8px 12px;text-align:left;font:inherit;color:var(--text);background:var(--well);border:4px solid var(--ink);cursor:pointer;}
.sw-party-modebtn b{font-weight:400;font-family:var(--font-title);font-size:26px;color:var(--text);}
.sw-party-modebtn b em{font-style:normal;color:var(--bad-hi);font-size:19px;}
.sw-party-modebtn span{font-size:16px;color:var(--dim);line-height:1.2;}
.sw-party-modebtn.on{border-color:var(--acc);background:var(--panel2);}
.sw-party-modebtn.on b{color:var(--acc);}
.sw-party-modebtn.locked{opacity:.7;}
.sw-party-modebtn:disabled{cursor:default;}
.sw-party-go{align-items:center;text-align:center;}
.sw-party-go .sw-btn-block{margin-top:auto;}
.sw-radar.idle .sw-radar-sweep{animation:none;opacity:.25;}
/* phòng tập: thử trợ thủ */
.sw-dtest{display:flex;flex-direction:column;gap:10px;}
.sw-dtest-note{margin:0;font-size:16px;color:var(--dim);line-height:1.25;}
.sw-dtest-slots{display:flex;gap:8px;}
.sw-dtest-slot{flex:1;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;align-items:center;gap:2px 10px;padding:6px 10px;
  text-align:left;font:inherit;color:var(--text);background:var(--well);border:4px solid var(--ink);cursor:pointer;}
.sw-dtest-slot > span{grid-column:1 / -1;font-size:16px;color:var(--dim);}
.sw-dtest-slot b{font-weight:400;font-size:var(--fs-s);}
.sw-dtest-slot em{grid-column:1 / -1;font-style:normal;color:var(--faint);font-size:16px;}
.sw-dtest-slot.on{border-color:var(--acc);}
.sw-dtest-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;}
.sw-dtest-grid.cos{grid-template-columns:repeat(10,minmax(0,1fr));}
.sw-dtest-pick{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;font:inherit;font-size:16px;line-height:1.05;color:var(--text);
  background:var(--well);border:3px solid var(--ink);cursor:pointer;min-height:72px;}
.sw-dtest-pick span{text-align:center;}
.sw-dtest-pick.rare{border-color:var(--exp);}
.sw-dtest-pick.epic{border-color:var(--zone-mid);}
.sw-dtest-pick.on{outline:3px solid var(--acc);outline-offset:1px;background:var(--panel2);}
.sw-dtest-pick.none{justify-content:center;color:var(--dim);}
.sw-dtest-pick:disabled{opacity:.35;cursor:not-allowed;}
.sw-dtest-detail{display:flex;gap:16px;align-items:center;padding:6px 10px;background:var(--ink);}
.sw-dtest-lv{display:flex;align-items:center;gap:8px;font-size:var(--fs-s);color:var(--dim);}
.sw-dtest-lv b{font-weight:400;color:var(--acc);min-width:22px;}
.sw-dtest-lv input{width:160px;accent-color:var(--acc);cursor:pointer;}
.sw-dtest-detail ul{list-style:none;margin:0;padding:0;flex:1;}
.sw-dtest-detail li{display:flex;justify-content:space-between;gap:8px;font-size:16px;color:var(--dim);}
.sw-dtest-detail li b{font-weight:400;color:var(--ok);}
/* ── Cửa hàng: quầy Vật phẩm ── */
.sw-items{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px;}
.sw-item-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;}
.sw-item{display:flex;flex-direction:column;align-items:center;gap:8px;padding:16px 14px;text-align:center;background:var(--panel);border:var(--bw) solid var(--ink);box-shadow:var(--bevel);}
.sw-item-art{display:grid;place-items:center;width:96px;height:96px;background:var(--well);border:3px solid var(--ink);}
.sw-item h3{margin:0;font-family:var(--font-ui);font-weight:400;font-size:var(--fs-l);}
.sw-item p{margin:0;flex:1;color:var(--dim);font-size:var(--fs-xs);}
.sw-item-give{display:inline-flex;align-items:center;gap:4px;}
.sw-item-give b{font-weight:400;color:var(--acc);font-size:var(--fs-l);}
.sw-item .sw-input{width:100%;}
.sw-item-lim{display:flex;flex-direction:column;gap:2px;color:var(--faint);font-size:var(--fs-xs);}
.sw-item-lim b{font-weight:400;color:var(--text);}
.sw-shell .sw-item-buy{width:100%;display:flex;align-items:center;justify-content:center;gap:6px;}
.sw-item-why{min-height:22px;line-height:22px;color:var(--bad-lt);font-size:var(--fs-xs);}
.sw-item-boost{margin:0;padding:8px 14px;background:var(--ink);color:var(--exp);border:3px solid var(--exp);}
.sw-item-boost.off{color:var(--dim);border-color:var(--line);}
.sw-item-boost b{font-weight:400;color:var(--text);}
.sw-item-ok.bad{color:var(--bad-lt);}
.sw-item-ok{margin:0;min-height:24px;color:var(--ok);text-align:center;}
.sw-item-note{margin:auto 0 0;color:var(--faint);font-size:var(--fs-xs);text-align:center;}
`;