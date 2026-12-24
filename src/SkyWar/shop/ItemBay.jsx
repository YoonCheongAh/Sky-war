/* ─────────────────────────────────────────────
   Quầy "Vật phẩm" trong Cửa hàng: thẻ nhân đôi EXP, thùng sắt vụn, mảnh trợ thủ, thẻ đổi tên.
   Mỗi món giới hạn lượt mua theo ngày và/hoặc tuần (skyWarItems.js), máy chủ trừ vàng và kiểm giới hạn.
───────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { BitIcon } from "../SkyWarArt";
import { Coin } from "./HelperUpgrade";
import { Scrap, Shard } from "./HelperArt";
import { ITEMS, BOOST_MAX, BOOST_HOUR, boostLeft, leftToday, leftWeek } from "../skyWarItems";

const vn = n => n.toLocaleString("vi-VN");
const hm = ms => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`; };

/* hình tự vẽ cho từng món (12×12) */
const ART = {
  exp2: {
    rows: ["############", "#bbbbbbbbbb#", "#bwwbbbbbbb#", "#bbbb##bbbb#", "#bbb#ww#bbb#", "#bb#w##w#bb#", "#bbbb#w#bbb#", "#bbb#w#bbbb#", "#bb#wwww#bb#", "#bbb####bbb#", "#bbbbbbbbbb#", "############"],
    colors: { "#": "#1a1e2e", b: "#3f9bcf", w: "#ffffff" },
  },
  scrap: {
    rows: ["............", ".##########.", "#ssssssssss#", "#s#s#s#s#ss#", "############", "#wwwwwwwwww#", "#w#ww##w#ww#", "#wwwwwwwwww#", "#w##wwww##w#", "#wwwwwwwwww#", "############", "............"],
    colors: { "#": "#1a1e2e", s: "#aab3d4", w: "#a8642a" },
  },
  rename: {
    rows: ["..........##", ".........#y#", "........#y#.", ".......#y#..", "......#y#...", ".....#y#....", "....#y#.....", "...#y#......", "..#p#.......", ".#pp#.......", "####........", "............"],
    colors: { "#": "#1a1e2e", y: "#ffbd20", p: "#ff5fc8" },
  },
};
function Art({ id }) {
  if (id === "shard") return <Shard size={6} />;
  const a = ART[id];
  return <BitIcon rows={a.rows} colors={a.colors} size={5} />;
}

function Limits({ item, day, week }) {
  const d = leftToday(item, day), w = leftWeek(item, week);
  return (
    <span className="sw-item-lim">
      {item.day && <span>Hôm nay còn <b className="sw-num">{Math.min(d, w)}/{item.day}</b></span>}
      {item.week && <span>Tuần này còn <b className="sw-num">{w}/{item.week}</b></span>}
    </span>
  );
}

export default function ItemBay() {
  const { user, buyItem } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [name, setName] = useState("");
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(t => t + 1), 30000); return () => clearInterval(id); }, []);

  const day = user?.bought?.day ?? {}, week = user?.bought?.week ?? {};
  const boost = boostLeft(user);
  const buy = async (item, ok) => {
    setBusy(true);
    setMsg(null);
    try { await buyItem(item.id, item.id === "rename" ? name : undefined); setMsg({ text: ok }); if (item.id === "rename") setName(""); }
    catch (e) { setMsg({ text: e?.message || "Chưa mua được, thử lại nhé.", bad: true }); }
    finally { setBusy(false); }
  };

  return (
    <div className="sw-items">
      <p className={`sw-item-boost${boost > 0 ? "" : " off"}`} role="status">
        {boost > 0 ? <>Thẻ nhân đôi EXP đang chạy: còn <b className="sw-num">{hm(boost)}</b></> : "Chưa có thẻ nhân đôi EXP nào đang chạy."}
      </p>
      <div className="sw-item-grid">
        {ITEMS.map(item => {
          const left = Math.min(leftToday(item, day), leftWeek(item, week));
          const full = item.id === "exp2" && boost + BOOST_HOUR > BOOST_MAX;
          const poor = (user?.gold ?? 0) < item.gold;
          const why = !left ? (leftToday(item, day) ? "Hết lượt tuần này" : "Hết lượt hôm nay") : full ? "Đang đủ 3 giờ" : poor ? "Chưa đủ vàng" : null;
          return (
            <article key={item.id} className="sw-item">
              <div className="sw-item-art"><Art id={item.id} /></div>
              <h3>{item.name}</h3>
              <p>{item.note}</p>
              {item.give?.scrap && <span className="sw-item-give"><Scrap size={3} /> <b className="sw-num">+{item.give.scrap}</b></span>}
              {item.give?.shards && <span className="sw-item-give"><Shard size={3} /> <b className="sw-num">+{item.give.shards}</b></span>}
              {item.id === "rename" && (
                <input className="sw-input" value={name} maxLength={16} placeholder="Tên mới" aria-label="Tên phi công mới"
                  onChange={e => setName(e.target.value)} onKeyDown={e => e.stopPropagation()} />
              )}
              <Limits item={item} day={day} week={week} />
              <button className="sw-btn sw-btn-primary sw-btn-shine sw-item-buy" disabled={busy || !!why || (item.id === "rename" && !name.trim())}
                onClick={() => buy(item, item.id === "rename" ? `Đã đổi tên thành ${name.trim()}!` : `Đã mua ${item.name.toLowerCase()}.`)}>
                <Coin size={3} dark /> <span className="sw-num">{vn(item.gold)}</span>
              </button>
              <small className="sw-item-why">{why}</small>
            </article>
          );
        })}
      </div>
      <p className={`sw-item-ok${msg?.bad ? " bad" : ""}`} role="status">{msg?.text}</p>
      <p className="sw-item-note">Giới hạn ngày làm mới lúc 0h, giới hạn tuần làm mới 0h thứ Hai (giờ Việt Nam). Vật phẩm không đổi sức mạnh trong trận.</p>
    </div>
  );
}
