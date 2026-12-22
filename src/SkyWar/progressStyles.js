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
.sw-shop-head .sw-title{font-size:44px;text-align:left;}
.sw-shop-head .sw-res{margin-left:auto;}
.sw-wallet{display:flex;gap:10px;margin-left:auto;}
.sw-loot b{min-width:0;margin-right:6px;}
.sw-loot.shard{border-color:var(--zone-lt);}
.sw-loot.shard b{color:var(--zone-lt);}
.sw-slot-note{margin:6px 0 0;font-size:var(--fs-xs);color:var(--faint);}
.sw-slot-note b{color:var(--text);font-weight:400;}
.sw-cost-shard{display:inline-flex;align-items:center;gap:4px;}
.sw-wallet .sw-res{margin-left:0;}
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
.sw-exmap-wrap{position:relative;padding:12px;background:var(--sky2);overflow:hidden;
  background-image:repeating-linear-gradient(0deg,transparent 0 22px,rgba(255,255,255,.12) 22px 24px,transparent 24px 46px);}
.sw-exmap-note{position:relative;z-index:1;margin:0;padding:4px 10px;background:var(--scrim);color:var(--text);font-size:var(--fs-xs);line-height:1.25;}
.sw-exmap-note b{font-weight:400;color:var(--acc);}
.sw-exmap{position:absolute;left:50%;top:56%;width:740px;height:520px;transform:translate(-50%,-50%);}
.sw-exmap-path{position:absolute;inset:0;width:100%;height:100%;}
.sw-exmap-path polyline{fill:none;stroke:var(--ink);stroke-width:8;stroke-dasharray:4 12;stroke-linecap:square;}
.sw-exnode{position:absolute;width:56px;height:56px;margin:-28px 0 0 -28px;display:grid;place-items:center;
  border:4px solid var(--ink);background:var(--panel2);color:#fff;font:inherit;font-size:28px;cursor:pointer;box-shadow:var(--bevel),0 6px 0 var(--ink);}
.sw-exnode:disabled{background:var(--well2);color:var(--faint);cursor:not-allowed;box-shadow:0 6px 0 var(--ink);}
.sw-exnode.done{background:var(--ok-dk);}
.sw-exnode.next{background:var(--acc);color:var(--ink);animation:swNodePulse 1s steps(2) infinite;}
.sw-exnode.elite{border-color:var(--bad-hi);}
.sw-exnode.boss{width:72px;height:72px;margin:-36px 0 0 -36px;border-color:var(--bad-hi);}
.sw-exnode.sel{outline:4px solid #fff;outline-offset:3px;}
.sw-exnode:focus-visible{outline:4px solid #fff;outline-offset:3px;}
.sw-exnode-ok{position:absolute;right:-10px;top:-10px;font-style:normal;font-size:var(--fs-xs);width:24px;height:24px;display:grid;place-items:center;background:var(--ok);color:var(--ink);border:3px solid var(--ink);}
@keyframes swNodePulse{50%{background:var(--acc-lt);}}
@media (prefers-reduced-motion:reduce){.sw-exnode.next{animation:none;}}

.sw-exside{padding:10px 14px;display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;}
.sw-exside-top{display:flex;gap:12px;align-items:center;}
.sw-exside-map{width:120px;height:68px;border:4px solid var(--ink);image-rendering:pixelated;flex:none;}
.sw-exside-no{color:var(--acc);font-size:var(--fs-m);}
.sw-shell .sw-exside h2{margin:0;font-size:28px;line-height:1;color:#fff;}
.sw-exside-sub{color:var(--dim);font-size:var(--fs-xs);}
.sw-waves{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;}
.sw-waves li{display:flex;align-items:center;gap:10px;padding:1px 8px;background:var(--well);font-size:var(--fs-xs);color:var(--dim);min-height:32px;}
.sw-waves li > span:first-child{width:52px;flex:none;}
.sw-waves-foes{display:flex;flex-wrap:wrap;gap:4px;}
.sw-foe-ic{display:grid;place-items:center;width:28px;height:28px;background:var(--well2);border:2px solid var(--line);}
.sw-foe-ic.elite{border-color:var(--bad-hi);background:var(--bad);}
.sw-foe-ic.boss{width:auto;padding:0 6px;border-color:var(--bad-hi);background:var(--bad);}
.sw-exreward{display:flex;align-items:center;gap:14px;padding:6px 10px;background:var(--ink);min-height:40px;}
.sw-exreward-tag{margin-right:auto;font-size:var(--fs-xs);color:var(--faint);}
.sw-exreward b,.sw-exgot b{display:flex;align-items:center;gap:4px;font-weight:400;color:var(--acc);font-size:var(--fs-l);}
.sw-exreward b.sw-exreward-exp,.sw-exgot b.sw-exreward-exp{color:var(--exp);}
.sw-exside .sw-room-h{margin:2px 0 0;}
.sw-exship{display:flex;flex-direction:column;gap:6px;}
.sw-exship-kinds{display:flex;gap:6px;}
.sw-shell .sw-exship-kinds .sw-btn{position:relative;flex:1;display:flex;align-items:center;justify-content:center;gap:4px;padding:4px 6px;font-size:var(--fs-xs);}
.sw-shell .sw-exship-kinds .sw-btn.on{background:var(--acc);color:var(--ink);}
.sw-exship-colors{display:flex;gap:8px;}
.sw-swatch{width:44px;height:28px;border:4px solid var(--ink);background:var(--pc);cursor:pointer;}
.sw-swatch.on{outline:4px solid #fff;outline-offset:1px;}
.sw-exship-note{margin:0;font-size:var(--fs-xs);color:var(--dim);line-height:1.2;}
.sw-exstats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0;}
.sw-exstats div{background:var(--well);padding:2px 6px;text-align:center;}
.sw-exstats dt{font-size:var(--fs-xs);color:var(--faint);}
.sw-exstats dd{margin:0;font-size:var(--fs-m);line-height:1.1;color:#fff;}
.sw-exgear{display:flex;align-items:center;gap:8px;min-height:44px;font-size:var(--fs-xs);color:var(--faint);}
.sw-exgear-lock{display:grid;place-items:center;min-width:96px;min-height:44px;padding:0 8px;border:2px dashed var(--line);}
.sw-exship-lv{position:absolute;top:-10px;right:-6px;padding:0 4px;background:var(--ink);color:var(--gold);font-size:var(--fs-xs);line-height:1.2;}
.sw-exloot{list-style:none;margin:0;padding:0;display:grid;gap:4px;}
.sw-exloot li{display:flex;align-items:center;gap:8px;padding:2px 8px;white-space:nowrap;background:var(--well);font-size:var(--fs-xs);border-left:4px solid var(--line);}
.sw-exloot li.shard{border-left-color:var(--zone-lt);}
.sw-exloot em{font-style:normal;color:var(--faint);}
.sw-exloot b{margin-left:auto;font-weight:400;font-size:var(--fs-m);color:var(--text);}
.sw-exloot li.shard b{color:var(--zone-lt);}
.sw-exgot-loot{display:inline-flex;align-items:center;gap:6px;color:var(--text);}
.sw-exgot-loot.shard{color:var(--zone-lt);}
.sw-exside .sw-btn-block{margin-top:auto;}

/* ── Kết quả ải ── */
.sw-exresult{z-index:30;}
.sw-exgot{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 18px;margin:6px 0 12px;padding:10px 14px;background:var(--ink);min-height:52px;}
.sw-exgot em{font-style:normal;padding:0 8px;background:var(--acc);color:var(--ink);font-size:var(--fs-xs);}
.sw-exgot strong{font-weight:400;color:var(--ok-lt);font-family:var(--font-title-num);font-size:26px;}
.sw-exerr{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);z-index:31;}

/* ── Trong trận: thanh máu trùm, đồng hồ ải ── */
.sw-bossbar{position:absolute;left:50%;top:70px;transform:translateX(-50%);width:560px;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:10px;
  padding:6px 12px;background:var(--scrim);border:4px solid var(--ink);pointer-events:none;transition:opacity .2s;}
.sw-bossbar.under{opacity:.35;}
.sw-bossbar-name{font-family:var(--font-title);font-size:24px;color:var(--bad-lt);}
.sw-bossbar-track{height:16px;background:var(--well);border:2px solid var(--ink);overflow:hidden;}
.sw-bossbar-track i{display:block;height:100%;background:var(--bad-hi);transform-origin:left;transition:transform .15s steps(3);}
.sw-bossbar b{font-weight:400;font-family:var(--font-num);font-size:var(--fs-m);color:#fff;}
.sw-exp-time{font-weight:400;font-family:var(--font-num);font-size:var(--fs-m);color:#fff;}

/* ── Xưởng máy bay ── */
.sw-hangar-msg{margin:0;min-height:22px;color:var(--dim);font-size:var(--fs-s);}
.sw-hangar-msg.bad{color:var(--bad-lt);}
.sw-hangar-body{flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;}
.sw-pcard{display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 16px;min-height:0;}
.sw-pcard-art{display:grid;place-items:center;width:150px;height:130px;background:linear-gradient(var(--sky),var(--sky2));border:4px solid var(--ink);}
.sw-pcard h2{margin:0;font-family:var(--font-title);font-weight:400;font-size:var(--fs-xl);}
.sw-pcard-lv{color:var(--gold);}
.sw-pips i.slot{border-color:var(--acc);}
.sw-pcard-note{margin:0;text-align:center;color:var(--dim);font-size:var(--fs-xs);line-height:1.25;min-height:2.5em;}
.sw-pcard-stats{display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;margin:0;}
.sw-pcard-stats div{display:flex;flex-direction:column;gap:2px;padding:4px 8px;background:var(--well);}
.sw-pcard-stats dt{color:var(--faint);font-size:var(--fs-xs);}
.sw-pcard-stats dd{margin:0;font-size:var(--fs-l);white-space:nowrap;}
.sw-pcard-stats div.grow dd em{font-style:normal;color:var(--ok-lt);}
.sw-pcard-stats dd em{font-style:normal;color:var(--faint);font-size:var(--fs-m);}
.sw-pcard-grow,.sw-pcard-slot{margin:0;width:100%;font-size:var(--fs-xs);color:var(--faint);}
.sw-pcard-slot{color:var(--acc);}
.sw-pcard-up{margin-top:auto;display:flex;align-items:center;justify-content:center;gap:6px;}
.sw-pcard .sw-maxed{margin-top:auto;width:100%;}
.sw-pcard .sw-shop-msg{min-height:20px;}

/* Ải đánh cùng nhau */
.sw-excoop{display:flex;align-items:center;gap:10px;margin-left:auto;padding:4px 10px;background:var(--panel);border:4px solid var(--ink);}
.sw-excoop-h{color:var(--text);font-size:var(--fs-s);white-space:nowrap;}
.sw-excoop-h small{color:var(--dim);font-size:16px;}
.sw-excoop .sw-btn{white-space:nowrap;}
.sw-shop-head .sw-title{white-space:nowrap;}
.sw-excoop-row,.sw-excoop-join{display:flex;align-items:center;gap:6px;}
.sw-excoop .sw-input{width:112px;min-height:40px;margin:0;padding:2px 8px;font-size:22px;letter-spacing:.08em;text-transform:uppercase;}
.sw-excoop + .sw-res{margin-left:0;}
.sw-coop-body{flex:1;min-height:0;display:grid;grid-template-columns:400px 1fr 330px;gap:16px;}
.sw-coop-stage,.sw-coop-me{padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-height:0;overflow:auto;}
.sw-shell .sw-coop-stage h2{margin:0;font-size:28px;line-height:1;color:var(--text);}
.sw-coop-pick{display:flex;flex-direction:column;gap:4px;color:var(--dim);font-size:16px;}
.sw-coop-pick select{font:inherit;font-size:var(--fs-s);padding:6px 8px;border:4px solid var(--ink);background:var(--well);color:var(--text);cursor:pointer;}
.sw-coop-note{margin:0;color:var(--dim);font-size:16px;line-height:1.25;}
.sw-coop-seats{display:flex;flex-direction:column;gap:12px;min-height:0;}
.sw-coop-seat{flex:1;display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:6px 14px;align-items:center;padding:10px 14px;
  background:var(--panel);border:4px solid var(--ink);box-shadow:inset 0 0 0 2px var(--line);}
.sw-coop-seat.me{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-coop-seat.off{opacity:.6;}
.sw-coop-seat.empty{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;background:var(--well);color:var(--dim);border-style:dashed;box-shadow:none;}
.sw-coop-seat.empty > span{font-size:var(--fs-m);}
.sw-coop-seat.empty small{font-size:16px;}
.sw-coop-seat.empty b{color:var(--acc);font-weight:400;font-size:22px;}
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
.sw-coop .sw-room-code{padding:2px 12px;}
.sw-coop .sw-room-code strong{font-size:26px;}
`;