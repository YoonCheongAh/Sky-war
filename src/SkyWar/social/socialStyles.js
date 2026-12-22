/* CSS: hồ sơ phi công, khung chân dung, bảng xếp hạng, bạn bè, nhắn tin, chat tổ/phòng, lời mời, đấu rank */
export const SOCIAL_STYLES = `
/* khung chân dung: --fa viền ngoài, --fb viền trong, --fc 4 đinh góc */
.sw-fav{position:relative;display:inline-block;flex:none;width:var(--fs);height:var(--fs);border:4px solid var(--fa);box-shadow:inset 0 0 0 3px var(--fb);background:var(--well);}
.sw-fav .sw-fav-img{position:absolute;inset:3px;width:auto;height:auto;display:block;}
.sw-fav .sw-fav-img svg{width:100%;height:100%;display:block;}
.sw-fav i{position:absolute;inset:-6px;pointer-events:none;background:
  linear-gradient(var(--fc),var(--fc)) 0 0/6px 6px no-repeat,linear-gradient(var(--fc),var(--fc)) 100% 0/6px 6px no-repeat,
  linear-gradient(var(--fc),var(--fc)) 0 100%/6px 6px no-repeat,linear-gradient(var(--fc),var(--fc)) 100% 100%/6px 6px no-repeat;}
.sw-tier-ic{display:inline-flex;vertical-align:middle;line-height:0;}
.sw-me-av-btn{padding:0;border:0;background:none;cursor:pointer;flex:none;line-height:0;}
.sw-me-av-btn:focus-visible{outline:3px solid var(--acc);outline-offset:3px;}
.sw-badge{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-left:6px;padding:0 5px;background:var(--bad-hi);color:#fff;font-style:normal;font-size:16px;border:2px solid var(--ink);}
.sw-on{color:var(--ok);font-weight:400;}
.sw-prof-wait{color:var(--dim);text-align:center;margin:18px 0;}
.sw-prof-note{margin:6px 0 0;color:var(--dim);font-size:16px;line-height:1.3;}

/* hồ sơ */
.sw-shell .sw-modal.sw-prof{width:780px;}
.sw-prof-head{display:flex;gap:18px;align-items:center;margin-bottom:10px;}
.sw-prof-head h2{margin:0 0 4px;text-align:left;}
.sw-prof-head p{margin:0;color:var(--dim);}
.sw-prof-act{margin-top:8px;display:flex;gap:8px;align-items:center;}
.sw-prof-act em{color:var(--dim);font-style:normal;font-size:16px;}
.sw-prof-ranks{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;}
.sw-prof-rank{display:flex;gap:10px;align-items:center;padding:8px 10px;background:var(--well);border:3px solid var(--ink);}
.sw-prof-rank div{display:flex;flex-direction:column;gap:1px;min-width:0;}
.sw-prof-rank small{color:var(--faint);font-size:16px;}
.sw-prof-rank b{font-weight:400;font-size:var(--fs-l);color:var(--acc);}
.sw-prof-rank span{color:var(--dim);font-size:16px;}
.sw-prof-stats{list-style:none;margin:8px 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}
.sw-prof-stats li{display:flex;flex-direction:column;align-items:center;padding:6px;background:var(--well);border:3px solid var(--ink);}
.sw-prof-stats small{color:var(--faint);font-size:16px;}
.sw-prof-stats b{font-weight:400;font-size:var(--fs-l);}
.sw-prof-gear{display:grid;grid-template-columns:1fr 1.3fr;gap:12px;margin:6px 0;}
.sw-prof-mid{display:grid;grid-template-columns:1.1fr 1fr;gap:12px;}
.sw-prof-mid .sw-prof-ranks{grid-template-columns:1fr;margin:0;}
.sw-prof-mid .sw-prof-stats{grid-template-columns:1fr 1fr;margin:0;}
.sw-prof-gear h3,.sw-prof-frames h3{margin:0 0 6px;font-size:19px;}
.sw-prof-gear ul{list-style:none;margin:0;padding:0;}
.sw-prof-gear li{display:flex;justify-content:space-between;padding:2px 0;color:var(--dim);}
.sw-prof-gear li b{font-weight:400;color:var(--acc);}
.sw-prof-helpers{display:flex;gap:10px;flex-wrap:wrap;}
.sw-prof-helpers span{display:flex;flex-direction:column;align-items:center;gap:2px;}
.sw-prof-helpers small{font-size:16px;color:var(--acc);}
.sw-prof-helpers em{color:var(--faint);font-style:normal;}
.sw-prof-frames div[role=radiogroup]{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;}
.sw-prof-frame{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 2px 4px;background:var(--well);border:3px solid var(--ink);color:var(--text);font:inherit;cursor:pointer;}
.sw-prof-frame:hover:not(:disabled){background:var(--well2);}
.sw-prof-frame.on{box-shadow:inset 0 0 0 3px var(--acc);}
.sw-prof-frame small{font-size:16px;text-align:center;}
.sw-prof-frame em{font-style:normal;font-size:16px;color:var(--faint);text-align:center;line-height:1.15;}
.sw-prof-frame.locked{cursor:default;}
.sw-prof-frame.locked .sw-fav{filter:grayscale(1) brightness(.6);}

/* bảng xếp hạng */
.sw-shell .sw-modal.sw-lb{width:680px;}
.sw-lb .sw-tabs .sw-btn,.sw-friends .sw-tabs .sw-btn{white-space:nowrap;}
.sw-top-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;max-height:420px;overflow:auto;}
.sw-top-list button{width:100%;display:grid;grid-template-columns:40px 44px 1fr auto 64px 92px;align-items:center;gap:10px;padding:4px 10px;
  background:var(--well);border:3px solid var(--ink);color:var(--text);font:inherit;text-align:left;cursor:pointer;}
.sw-top-list button:hover{background:var(--well2);}
.sw-top-list li.me button{box-shadow:inset 0 0 0 2px var(--acc);}
.sw-top-pos{font-size:var(--fs-l);text-align:center;color:var(--dim);}
.sw-top-pos.p1{color:var(--acc);}.sw-top-pos.p2{color:var(--dim);}.sw-top-pos.p3{color:var(--bad-lt);}
.sw-top-name{font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-top-tier{display:flex;align-items:center;gap:6px;color:var(--dim);font-size:16px;white-space:nowrap;}
.sw-top-val{color:var(--acc);font-size:var(--fs-l);text-align:right;}
.sw-top-wl{color:var(--faint);font-size:16px;text-align:right;}
.sw-top-list:not(.sw-top-me) button{grid-template-columns:40px 44px 1fr auto 64px 92px;}
.sw-top-me{margin-top:8px;padding-top:8px;border-top:3px dashed var(--line);}

/* bạn bè + nhắn tin */
.sw-shell .sw-modal.sw-friends{width:600px;}
.sw-fr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:430px;overflow:auto;}
.sw-fr-list li{display:flex;align-items:center;gap:10px;padding:6px 8px;background:var(--well);border:3px solid var(--ink);}
.sw-fr-list li.empty{justify-content:center;color:var(--faint);border-style:dashed;padding:14px;text-align:center;}
.sw-fr-list li:not(.on):not(.empty) .sw-fav{filter:saturate(.4);}
.sw-fr-who{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:0;border:0;background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer;}
.sw-fr-who > span{display:flex;flex-direction:column;min-width:0;}
.sw-fr-who b{font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sw-fr-who small{color:var(--faint);font-size:16px;}
.sw-fr-list li.on .sw-fr-who small{color:var(--ok);}
.sw-fr-act{display:flex;gap:6px;flex:none;}
.sw-fr-add label{display:block;margin-bottom:6px;color:var(--dim);}
.sw-fr-add div{display:flex;gap:8px;}
.sw-fr-add .sw-input{flex:1;margin:0;}
.sw-dm{display:flex;flex-direction:column;gap:8px;}
.sw-dm-head{display:flex;align-items:center;gap:10px;}
.sw-dm-head b{font-weight:400;}
.sw-dm-list{height:320px;overflow:auto;display:flex;flex-direction:column;gap:6px;padding:8px;background:var(--well);border:3px solid var(--ink);}
.sw-dm-list p{margin:0;max-width:78%;align-self:flex-start;display:flex;flex-direction:column;gap:2px;padding:6px 10px;background:var(--panel);border:2px solid var(--ink);}
.sw-dm-list p.me{align-self:flex-end;background:var(--panel-hi);}
.sw-dm-list p span{word-break:break-word;line-height:1.3;}
.sw-dm-list p small{color:var(--faint);font-size:16px;align-self:flex-end;}
.sw-dm-form{display:flex;gap:8px;}
.sw-dm-form .sw-input{flex:1;margin:0;}

/* chat tổ / phòng */
.sw-chat{display:flex;flex-direction:column;gap:6px;min-height:0;}
.sw-chat-list{flex:1;min-height:90px;max-height:180px;overflow:auto;padding:6px 8px;background:var(--well);border:3px solid var(--ink);text-align:left;}
.sw-chat-list p{margin:0 0 3px;font-size:16px;line-height:1.3;word-break:break-word;color:var(--dim);}
.sw-chat-list p b{font-weight:400;color:var(--acc-lt);}
.sw-chat-list p.me b{color:var(--ok-lt);}
.sw-chat-empty{color:var(--faint) !important;}
.sw-chat-form{display:flex;gap:6px;}
.sw-chat-form .sw-input{flex:1;margin:0;min-height:38px;font-size:16px;}
.sw-party-chat{width:100%;margin-top:4px;}
.sw-coop-chat{flex:1;min-height:0;}
.sw-coop-chat .sw-chat-list{max-height:none;}
.sw-room-chat{position:absolute;right:16px;bottom:126px;width:360px;padding:10px;z-index:5;}
.sw-room-chat[hidden]{display:none;}
.sw-shell .sw-room-top .sw-btn.on{background:var(--acc);color:var(--ink);}

/* lời mời vào tổ / phòng ải */
.sw-invites{position:absolute;left:50%;top:16px;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;z-index:60;width:min(560px,90%);}
.sw-invite{display:flex;align-items:center;gap:10px;padding:8px 10px;animation:swInviteIn .25s steps(3);}
.sw-invite p{flex:1;margin:0;line-height:1.25;}
.sw-invite p b{font-weight:400;color:var(--acc);}
@keyframes swInviteIn{from{transform:translateY(-16px);opacity:0}to{transform:none;opacity:1}}

/* ghép trận: người trong tổ bấm được để xem hồ sơ, dòng điểm rank trên nút chế độ */
.sw-party-invite{width:100%;}
.sw-party-who{flex:1;min-width:0;display:flex;align-items:center;gap:10px;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;}
.sw-party-rank{display:flex !important;align-items:center;gap:6px;flex-wrap:wrap;color:var(--acc-lt) !important;}
.sw-party-mode .sw-tabs{margin:0;}
.sw-party-mode .sw-tabs .sw-btn{min-height:38px;font-size:17px;}
.sw-rankgot b.up{color:var(--ok);}
.sw-rankgot b.down{color:var(--bad-hi);}
`;
