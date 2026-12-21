/* CSS của thanh + hộp thoại tài khoản (AccountPanel). Gộp vào CSS chung của SkyWarApp
   để không bị gỡ mất khi hộp thoại đóng. */
export const ACCOUNT_STYLES = `
.sw-acc{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 16px;padding:10px 14px;}
.sw-acc-av{width:44px;height:44px;flex:none;border:4px solid var(--ink);background:var(--well);display:grid;place-items:center;font-size:24px;}
.sw-acc-who{display:flex;flex-direction:column;min-width:0;flex:1 1 180px;}
.sw-acc-who b{font-weight:400;font-size:24px;color:var(--acc);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.sw-acc-who span{color:var(--dim);font-size:18px;}
.sw-acc-stats{display:flex;gap:6px;flex-wrap:wrap;}
.sw-acc-stat{padding:2px 10px;background:var(--well);border:4px solid var(--ink);font-size:18px;color:var(--dim);}
.sw-acc-stat b{font-weight:400;color:#fff;margin-left:4px;}
.sw-acc-btns{display:flex;gap:8px;flex-wrap:wrap;}
.sw-modal-bg{position:fixed;inset:0;z-index:50;display:grid;place-items:center;padding:16px;background:rgba(26,30,46,.75);}
.sw-modal{width:min(460px,100%);max-height:calc(100vh - 32px);overflow:auto;padding:20px;position:relative;}
.sw-modal h2{font-size:28px;font-weight:400;line-height:1;margin:0 0 14px;color:var(--acc);padding-right:40px;}
.sw-modal h3{font-size:22px;font-weight:400;margin:18px 0 8px;color:var(--acc);}
.sw-modal-x{position:absolute;top:12px;right:12px;min-height:40px;min-width:40px;padding:0;}
.sw-tabs{display:flex;gap:0;margin:0 0 14px;}
.sw-tabs .sw-btn{flex:1;min-height:44px;font-size:20px;}
.sw-tabs .sw-btn[aria-selected="true"]{background:var(--acc);color:var(--ink);}
.sw-or{display:flex;align-items:center;gap:10px;color:var(--dim);margin:14px 0;font-size:18px;}
.sw-or::before,.sw-or::after{content:"";flex:1;height:4px;background:var(--ink);}
.sw-gbtn{display:flex;justify-content:center;min-height:44px;}
.sw-form-err{background:#a5321a;color:#fff;border:4px solid var(--ink);padding:6px 10px;margin:0 0 12px;font-size:19px;}
.sw-form-ok{background:#2f7a3a;color:#fff;border:4px solid var(--ink);padding:6px 10px;margin:0 0 12px;font-size:19px;}
/* mới: thông báo nhỏ ngay tại chỗ vừa thao tác (cạnh tiêu đề "Ảnh đại diện", dưới nút lưu…) */
.sw-acc-note{display:block;margin-top:var(--sp-2);padding:2px 10px;border:3px solid var(--ink);font-size:var(--fs-s);color:var(--text);}
.sw-acc-note.ok{background:var(--ok-dk);color:var(--ink);}
.sw-acc-note.bad{background:var(--err);}
.sw-h3-row{display:flex;align-items:center;gap:var(--sp-3);flex-wrap:wrap;}
.sw-h3-row .sw-acc-note{display:inline-block;margin:0;line-height:1.2;}
.sw-hint{color:var(--dim);font-size:17px;margin:-8px 0 12px;}
.sw-hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}
.sw-hist li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:6px 10px;background:var(--well);border:4px solid var(--ink);font-size:18px;}
.sw-hist .win{color:#7be08a;}
.sw-hist .lose{color:#ff8c73;}
.sw-hist small{color:var(--dim);font-size:16px;display:block;}
`;
