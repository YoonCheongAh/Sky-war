/* ─────────────────────────────────────────────
   Bang hội (toà "Bang hội" ở sảnh).
   Chưa có bang: tìm bang / xin vào, hoặc lập bang (cần Lv GUILD_LV + GUILD_COST vàng).
   Có bang: thông tin + điểm tuần, thành viên (đổi chức, đuổi), đơn chờ duyệt (chủ / phó), chat bang.
   Luật ở skyWarGuild.js, máy chủ guild.js. Máy chủ báo { t: "guild" } khi bang đổi → tải lại.
───────────────────────────────────────────── */
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { Wallet } from "../shop/HelperArt";
import { Coin } from "../shop/HelperUpgrade";
import { FramedAvatar } from "../social/SocialArt";
import { useSocial } from "../social/SocialContext";
import SocialLayer from "../social/SocialLayer";
import ChatBox from "../social/ChatBox";
import { onGuild } from "../skyWarService";
import { GUILD_LV, GUILD_COST, GUILD_MAX, VICE_MAX, NOTE_MAX, ROLE_NAME, GUILD_PTS, canKick, canReview, canManage, weekEndsAt } from "../skyWarGuild";

const vn = n => n.toLocaleString("vi-VN");
const daysLeft = () => Math.max(1, Math.ceil((weekEndsAt() - Date.now()) / 86400000));

/* huy hiệu bang: khiên pixel, màu theo tên cho mỗi bang một màu */
const SHIELD = [
  "#########",
  "#aaaaaaa#",
  "#aabbbaa#",
  "#abbbbba#",
  "#abbbbba#",
  "#aabbbaa#",
  ".#aabaa#.",
  "..#aaa#..",
  "...###...",
];
const HUES = [["#ffbd20", "#b07a0c"], ["#5fbcff", "#1f6fa8"], ["#b6d53c", "#5f7d10"], ["#ff7a59", "#a33a1c"], ["#c58bff", "#6c35a8"], ["#ff5fc8", "#a02a7c"]];
function Crest({ name = "", size = 4 }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const [b, a] = HUES[h % HUES.length];
  const colors = { "#": "#1a1e2e", a, b };
  return (
    <svg width={9 * size} height={9 * size} viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true" className="sw-crest">
      {SHIELD.flatMap((row, y) => [...row].map((ch, x) => (colors[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={colors[ch]} /> : null)))}
    </svg>
  );
}

function GuildRow({ g, applied, busy, onApply, onUnapply }) {
  const full = g.count >= GUILD_MAX;
  return (
    <li className="sw-gd-row">
      <Crest name={g.name} />
      <div className="sw-gd-row-main">
        <b>{g.name}</b>
        <span className="sw-gd-note">{g.note || "Chưa có lời giới thiệu."}</span>
      </div>
      <span className="sw-gd-cnt sw-num" title="Thành viên">{g.count}/{GUILD_MAX}</span>
      <span className="sw-gd-pts" title="Điểm tuần này"><b className="sw-num">{vn(g.wk)}</b> điểm</span>
      {applied ? <button className="sw-btn sw-btn-sm" disabled={busy} onClick={onUnapply}>Huỷ đơn</button>
        : <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy || full} onClick={onApply}>{full ? "Đã đủ" : g.open ? "Vào bang" : "Xin vào"}</button>}
    </li>
  );
}

/* ── Chưa có bang ── */
function NoGuild({ data, run, busy, user }) {
  const { guild } = useAuth();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(true);
  const search = useCallback(text => guild.list(text).then(d => setRows(d.rows)).catch(() => setRows([])), [guild]);
  useEffect(() => { search(""); }, [search]);
  const lvOk = (user?.level ?? 1) >= GUILD_LV, goldOk = (user?.gold ?? 0) >= GUILD_COST;
  const applied = new Set(data?.applied ?? []);
  return (
    <div className="sw-gd-body sw-gd-none">
      <section className="sw-gd-panel sw-gd-find" aria-labelledby="sw-gd-find-h">
        <h2 id="sw-gd-find-h" className="sw-room-h">Tìm bang</h2>
        <form className="sw-gd-search" onSubmit={e => { e.preventDefault(); search(q); }}>
          <input className="sw-input" value={q} maxLength={16} placeholder="Tên bang…" aria-label="Tên bang" onChange={e => setQ(e.target.value)} />
          <button className="sw-btn sw-btn-sm" type="submit">Tìm</button>
        </form>
        {!rows && <p className="sw-prof-wait">Đang tải…</p>}
        {rows && !rows.length && <p className="sw-prof-wait">{q ? "Không thấy bang nào tên như vậy." : "Chưa có bang nào. Lập bang đầu tiên đi!"}</p>}
        <ol className="sw-gd-list">
          {rows?.map(g => (
            <GuildRow key={g.id} g={g} applied={applied.has(g.id)} busy={busy}
              onApply={() => run(() => guild.apply(g.id), g.open ? `Đã vào bang ${g.name}!` : `Đã gửi đơn xin vào ${g.name}.`).then(() => search(q))}
              onUnapply={() => run(() => guild.unapply(g.id), "Đã huỷ đơn.")} />
          ))}
        </ol>
      </section>

      <section className="sw-gd-panel sw-gd-new" aria-labelledby="sw-gd-new-h">
        <h2 id="sw-gd-new-h" className="sw-room-h">Lập bang</h2>
        <ul className="sw-gd-need">
          <li className={lvOk ? "ok" : ""}>Phi công cấp <span className="sw-num">{GUILD_LV}</span> trở lên {lvOk ? "✓" : <>(bạn đang Lv <span className="sw-num">{user?.level ?? 1}</span>)</>}</li>
          <li className={goldOk ? "ok" : ""}><Coin size={2} /> <span className="sw-num">{vn(GUILD_COST)}</span> vàng {goldOk ? "✓" : ""}</li>
        </ul>
        <form className="sw-gd-form" onSubmit={e => { e.preventDefault(); run(() => guild.create({ name, note, open }), `Đã lập bang ${name.trim()}!`); }}>
          <label>Tên bang (3–16 ký tự)
            <input className="sw-input" value={name} maxLength={16} onChange={e => setName(e.target.value)} onKeyDown={e => e.stopPropagation()} />
          </label>
          <label>Lời giới thiệu
            <input className="sw-input" value={note} maxLength={NOTE_MAX} placeholder="Vd. đánh rank tối thứ Bảy" onChange={e => setNote(e.target.value)} onKeyDown={e => e.stopPropagation()} />
          </label>
          <label className="sw-gd-check"><input type="checkbox" checked={open} onChange={e => setOpen(e.target.checked)} /> Ai cũng vào được, không cần duyệt</label>
          <button className="sw-btn sw-btn-primary sw-btn-shine" type="submit" disabled={busy || !lvOk || !goldOk || name.trim().length < 3}>Lập bang</button>
        </form>
        <div className="sw-gd-how">
          <b>Điểm bang</b>
          <p>Thành viên chơi là bang có điểm, tính theo tuần:</p>
          <ul>
            <li>Trận đấu thường / rank: <span className="sw-num">+{GUILD_PTS.play}</span>, thắng thêm <span className="sw-num">+{GUILD_PTS.win}</span></li>
            <li>Qua ải viễn chinh: <span className="sw-num">+{GUILD_PTS.stage}</span> (cùng nhau thêm <span className="sw-num">+{GUILD_PTS.coop}</span>)</li>
            <li>Nhận thưởng nhiệm vụ: <span className="sw-num">+{GUILD_PTS.quest}</span>, mở rương: <span className="sw-num">+{GUILD_PTS.chest}</span></li>
          </ul>
        </div>
      </section>
    </div>
  );
}

/* ── Đã có bang ── */
function MemberRow({ m, me, myId, busy, act, onOpen }) {
  const self = m.id === myId;
  const kick = !self && canKick(me, m.role);
  return (
    <li className={`sw-gd-mem${self ? " me" : ""}`}>
      <button className="sw-gd-who" onClick={() => onOpen(m.id)} aria-label={`Hồ sơ ${m.name}`}>
        <FramedAvatar name={m.name} avatar={m.avatar} frame={m.frame} size={36} />
        <i className={`sw-gd-dot${m.online ? " on" : ""}`} title={m.online ? "Đang online" : "Offline"} />
        <b>{m.name}{self ? " (bạn)" : ""}</b>
      </button>
      <span className={`sw-gd-role ${m.role}`}>{ROLE_NAME[m.role]}</span>
      <span className="sw-num sw-gd-lv">Lv {m.level}</span>
      <span className="sw-gd-wk" title="Điểm góp cho bang tuần này"><b className="sw-num">{vn(m.wk)}</b> điểm</span>
      <span className="sw-gd-acts">
        {canManage(me) && !self && m.role === "mem" && <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => act("role", m, "vice")}>Phong phó</button>}
        {canManage(me) && m.role === "vice" && <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => act("role", m, "mem")}>Hạ chức</button>}
        {canManage(me) && !self && <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => act("lead", m)}>Nhường chủ</button>}
        {kick && <button className="sw-btn sw-btn-sm sw-btn-danger" disabled={busy} onClick={() => act("kick", m)}>Đuổi</button>}
      </span>
    </li>
  );
}

function InGuild({ g, user, run, busy }) {
  const { guild } = useAuth();
  const s = useSocial();
  const [confirm, setConfirm] = useState(null); // { text, go }
  const [note, setNote] = useState(g.note);
  const [editing, setEditing] = useState(false);
  const me = g.me;
  const act = (kind, m, role) => {
    if (kind === "role") return run(() => guild.role(m.id, role), role === "vice" ? `${m.name} lên phó bang.` : `${m.name} về thành viên.`);
    if (kind === "lead") return setConfirm({ text: `Nhường chủ bang cho ${m.name}? Bạn sẽ thành phó bang.`, go: () => run(() => guild.role(m.id, "lead"), `${m.name} là chủ bang mới.`) });
    return setConfirm({ text: `Đuổi ${m.name} khỏi bang?`, go: () => run(() => guild.kick(m.id), `Đã đuổi ${m.name}.`) });
  };
  const leaveText = me === "lead" && g.count === 1 ? "Bạn là người cuối cùng: rời bang thì bang giải tán. Chắc chưa?"
    : me === "lead" ? "Bạn là chủ bang: rời đi thì phó bang (hoặc người vào sớm nhất) lên thay. Chắc chưa?" : "Rời bang? Điểm bạn đã góp vẫn ở lại bang.";
  return (
    <div className="sw-gd-body sw-gd-in">
      <section className="sw-gd-panel sw-gd-info" aria-label="Thông tin bang">
        <div className="sw-gd-head">
          <Crest name={g.name} size={6} />
          <div>
            <h2 className="sw-gd-name">{g.name}</h2>
            <span className={`sw-gd-role ${me}`}>{ROLE_NAME[me]}</span>
          </div>
        </div>
        {editing ? (
          <form className="sw-gd-form" onSubmit={e => { e.preventDefault(); run(() => guild.edit({ note }), "Đã lưu lời giới thiệu.").then(() => setEditing(false)); }}>
            <input className="sw-input" value={note} maxLength={NOTE_MAX} aria-label="Lời giới thiệu" autoFocus onChange={e => setNote(e.target.value)} onKeyDown={e => e.stopPropagation()} />
            <div className="sw-gd-row2"><button className="sw-btn sw-btn-sm sw-btn-primary" type="submit" disabled={busy}>Lưu</button><button className="sw-btn sw-btn-sm" type="button" onClick={() => setEditing(false)}>Huỷ</button></div>
          </form>
        ) : <p className="sw-gd-note">{g.note || "Chưa có lời giới thiệu."}{canManage(me) && <button className="sw-gd-link" onClick={() => { setNote(g.note); setEditing(true); }}>Sửa</button>}</p>}
        <dl className="sw-gd-stats">
          <div><dt>Điểm tuần này</dt><dd className="sw-num">{vn(g.wk)}</dd></div>
          <div><dt>Hạng tuần</dt><dd>{g.pos ? <span className="sw-num">#{g.pos}</span> : "Chưa có điểm"}</dd></div>
          <div><dt>Tổng điểm</dt><dd className="sw-num">{vn(g.total)}</dd></div>
          <div><dt>Thành viên</dt><dd className="sw-num">{g.count}/{GUILD_MAX}</dd></div>
        </dl>
        <p className="sw-gd-sub">Tuần mới sau <span className="sw-num">{daysLeft()}</span> ngày. Xem các bang mạnh nhất ở Bảng xếp hạng.</p>
        {canManage(me) && (
          <label className="sw-gd-check">
            <input type="checkbox" checked={g.open} disabled={busy} onChange={e => run(() => guild.edit({ open: e.target.checked }), e.target.checked ? "Ai cũng vào được." : "Từ giờ phải duyệt đơn.")} />
            Ai cũng vào được
          </label>
        )}
        <button className="sw-btn sw-btn-sm sw-btn-danger sw-gd-leave" disabled={busy} onClick={() => setConfirm({ text: leaveText, go: () => run(guild.leave, "Đã rời bang.") })}>Rời bang</button>
      </section>

      <section className="sw-gd-panel sw-gd-mems" aria-labelledby="sw-gd-mem-h">
        <h2 id="sw-gd-mem-h" className="sw-room-h">Thành viên <small className="sw-num">{g.count}/{GUILD_MAX}</small></h2>
        <ol className="sw-gd-memlist">
          {g.members.map(m => <MemberRow key={m.id} m={m} me={me} myId={user?.id} busy={busy} act={act} onOpen={s.openProfile} />)}
        </ol>
        {canReview(me) && (
          <>
            <h3 className="sw-room-h sw-gd-apph">Đơn xin vào {g.apps.length > 0 && <em className="sw-badge sw-num">{g.apps.length}</em>}</h3>
            {!g.apps.length ? <p className="sw-gd-sub">{g.open ? "Bang đang mở: ai cũng vào thẳng, không cần duyệt." : "Chưa có đơn nào."}</p> : (
              <ol className="sw-gd-memlist">
                {g.apps.map(m => (
                  <li key={m.id} className="sw-gd-mem">
                    <button className="sw-gd-who" onClick={() => s.openProfile(m.id)}><FramedAvatar name={m.name} avatar={m.avatar} frame={m.frame} size={36} /><b>{m.name}</b></button>
                    <span className="sw-num sw-gd-lv">Lv {m.level}</span>
                    <span className="sw-gd-acts inline">
                      <button className="sw-btn sw-btn-sm sw-btn-primary" disabled={busy || g.count >= GUILD_MAX} onClick={() => run(() => guild.review(m.id, true), `${m.name} đã vào bang.`)}>Nhận</button>
                      <button className="sw-btn sw-btn-sm" disabled={busy} onClick={() => run(() => guild.review(m.id, false), "Đã từ chối.")}>Từ chối</button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
        {canManage(me) && <p className="sw-gd-sub">Tối đa <span className="sw-num">{VICE_MAX}</span> phó bang. Phó bang duyệt đơn và đuổi được thành viên.</p>}
      </section>

      <section className="sw-gd-panel sw-gd-chat" aria-labelledby="sw-gd-chat-h">
        <h2 id="sw-gd-chat-h" className="sw-room-h">Chat bang</h2>
        <ChatBox ch="guild" seed={g.chat} key={g.id} />
      </section>

      {confirm && (
        <div className="sw-modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) setConfirm(null); }}>
          <div className="sw-modal sw-card-box sw-gd-confirm" role="alertdialog" aria-label="Xác nhận">
            <p>{confirm.text}</p>
            <div className="sw-gd-row2">
              <button className="sw-btn sw-btn-danger" autoFocus onClick={() => { const go = confirm.go; setConfirm(null); go(); }}>Đồng ý</button>
              <button className="sw-btn" onClick={() => setConfirm(null)}>Thôi</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function GuildScreen({ onExit }) {
  const { user, guild } = useAuth();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = useCallback(() => guild.view().then(d => { setData(d); setErr(""); }).catch(e => setErr(e.message)), [guild]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => onGuild(() => load()), [load]);
  useEffect(() => {
    const k = e => { if (e.key === "Escape" && !document.querySelector(".sw-modal-bg")) onExit(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onExit]);

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg(null);
    try {
      const d = await fn();
      if (d && "guild" in d) setData({ guild: d.guild, applied: d.applied });
      setMsg({ text: ok });
    } catch (e) { setMsg({ text: e?.message || "Không thực hiện được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };

  return (
    <div className="sw-shop sw-gd">
      <header className="sw-shop-head">
        <button className="sw-btn sw-btn-sm" onClick={onExit}>← Về sảnh</button>
        <h1 className="sw-title">Bang hội</h1>
        {msg && <p className={`sw-gd-msg${msg.bad ? " bad" : ""}`} role="status">{msg.text}</p>}
        <Wallet user={user} />
      </header>
      {err && <p className="sw-load-err" role="alert">{err}</p>}
      {!data && !err && <p className="sw-prof-wait">Đang tải…</p>}
      {data && (data.guild ? <InGuild key={data.guild.id} g={data.guild} user={user} run={run} busy={busy} /> : <NoGuild data={data} run={run} busy={busy} user={user} />)}
      <SocialLayer />
    </div>
  );
}
