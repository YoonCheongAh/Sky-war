/* ─────────────────────────────────────────────
   Sky War: kết nối WebSocket tới máy chủ game (thay cho Firebase).

   - Tự kết nối khi cần, rớt mạng thì tự nối lại; máy chủ nhận ra tab qua cid
     (sessionStorage) và trả lại đúng ghế trong phòng.
   - request(type, data) → Promise câu trả lời { ok, err, ... }
   - on(type, fn)        → nghe một loại tin, trả về hàm huỷ
   - serverNow()         → giờ theo đồng hồ máy chủ (đo bằng ping)
   - setToken(token, force) → báo máy chủ tab này đang đăng nhập tài khoản nào (null = chưa có phi công);
                          force: gửi lại dù vé không đổi (vừa đổi ảnh đại diện)
   - httpBase()          → địa chỉ HTTP của cùng máy chủ (API tài khoản)

   Địa chỉ máy chủ: VITE_SKYWAR_SERVER (vd. wss://sky-war-server.onrender.com/ws).
   Bỏ trống thì dùng cổng 2567 trên chính máy đang mở trang (lúc phát triển).
───────────────────────────────────────────── */
const URL_FROM_ENV = import.meta.env?.VITE_SKYWAR_SERVER;
const serverUrl = () => URL_FROM_ENV
  || `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:2567/ws`;

/** ws://host/ws → http://host */
export const httpBase = () => serverUrl().replace(/^ws/, "http").replace(/\/ws\/?$/, "");

const CID_KEY = "skywar_cid";
function tabId() {
  try {
    let id = sessionStorage.getItem(CID_KEY);
    if (!id) { id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; sessionStorage.setItem(CID_KEY, id); }
    return id;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

const REQUEST_MS = 8000;
const PING_MS = 2000;

let ws = null;
let open = false;
let retry = 0;
let reqId = 0;
const pending = new Map();
const queue = [];
const listeners = new Map();
let offset = 0;       // giờ máy chủ - giờ máy này
let bestRtt = Infinity;
let rtt = 0;
let jitter = 0;       // độ chập chờn ping (ms)
let srvLag = 0;       // máy chủ báo nhịp trễ bao nhiêu (ms)
let snapAt = 0, snapSent = 0, snapJit = 0; // gói trận về không đều (ms lệch so với lúc gửi)
let pingTimer = 0;
let status = "idle";  // "idle" | "connecting" | "open" | "lost"
let token = null;     // vé đăng nhập (AuthContext đặt)

function emit(type, msg) {
  for (const fn of listeners.get(type) ?? []) {
    try { fn(msg); } catch (e) { console.error(`[skywar net] ${type}`, e); }
  }
}

function setStatus(s) {
  if (status === s) return;
  status = s;
  emit("status", s);
}

function ping() {
  if (open) ws.send(JSON.stringify({ t: "ping", c: performance.now(), rtt: Math.round(rtt) }));
}

function connect() {
  if (ws) return;
  setStatus("connecting");
  try { ws = new WebSocket(serverUrl()); } catch { ws = null; scheduleRetry(); return; }
  ws.onopen = () => {
    open = true;
    retry = 0;
    ws.send(JSON.stringify({ t: "hello", cid: tabId(), ...(token ? { token } : {}) }));
    bestRtt = Infinity;
    for (let i = 0; i < 4; i++) setTimeout(ping, i * 150); // vài lần đầu cho nhanh để chỉnh đồng hồ
    clearInterval(pingTimer);
    pingTimer = setInterval(ping, PING_MS);
    while (queue.length) ws.send(queue.shift());
    setStatus("open");
  };
  ws.onmessage = ev => {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.t === "pong") {
      const now = performance.now();
      const r = now - m.c;
      jitter = rtt ? jitter * 0.8 + Math.abs(r - rtt) * 0.2 : 0;
      rtt = rtt ? rtt * 0.8 + r * 0.2 : r;
      if (typeof m.lag === "number") srvLag = m.lag;
      // lấy mẫu có độ trễ thấp nhất (chính xác nhất), nới dần để theo kịp nếu đồng hồ trôi
      bestRtt *= 1.02;
      if (r <= bestRtt) { bestRtt = r; offset = m.s + r / 2 - Date.now(); }
      return;
    }
    if (m.t === "res") {
      const p = pending.get(m.id);
      if (p) { pending.delete(m.id); clearTimeout(p.timer); p.resolve(m); }
      return;
    }
    emit(m.t, m);
  };
  ws.onclose = () => {
    ws = null;
    open = false;
    clearInterval(pingTimer);
    for (const [id, p] of pending) { clearTimeout(p.timer); p.resolve({ ok: false, err: "Mất kết nối máy chủ — thử lại." }); pending.delete(id); }
    setStatus("lost");
    scheduleRetry();
  };
  ws.onerror = () => {};
}

function scheduleRetry() {
  const wait = Math.min(5000, 400 * 2 ** retry++);
  setTimeout(connect, wait);
}

/** Gửi một tin (chưa kết nối thì xếp hàng, tin trong trận thì bỏ luôn) */
export function send(t, data = {}, { live = false } = {}) {
  const text = JSON.stringify({ t, ...data });
  if (open) ws.send(text);
  else if (!live) { queue.push(text); connect(); }
}

export function request(t, data = {}) {
  connect();
  return new Promise(resolve => {
    const id = ++reqId;
    const timer = setTimeout(() => { pending.delete(id); resolve({ ok: false, err: "Máy chủ không trả lời — thử lại." }); }, REQUEST_MS);
    pending.set(id, { resolve, timer });
    send(t, { ...data, id });
  });
}

export function on(type, fn) {
  if (!listeners.has(type)) listeners.set(type, new Set());
  listeners.get(type).add(fn);
  return () => listeners.get(type)?.delete(fn);
}

/** Đổi tài khoản: lần kết nối sau tự gửi kèm; đang kết nối thì báo ngay */
export function setToken(next, force = false) {
  if (next === token && !force) return;
  token = next || null;
  if (open) ws.send(JSON.stringify({ t: "auth", token }));
}

export const serverNow = () => Date.now() + offset;
export const latency = () => rtt;

/** Gọi mỗi lần nhận gói trận (sent = giờ máy chủ lúc gửi): khoảng cách lúc nhận lệch bao nhiêu so với lúc gửi.
    So với giờ gửi thật nên nhịp gửi không đều của máy chủ không bị tính thành "mạng chập chờn" */
export function noteSnap(sent) {
  const t = performance.now();
  const d = t - snapAt, gap = sent - snapSent;
  snapAt = t;
  snapSent = sent;
  if (!(gap > 0 && gap < 1000 && d < 3000)) return;
  snapJit = snapJit * 0.9 + Math.abs(d - gap) * 0.1;
}

/** Tình trạng mạng cho HUD: rtt, chập chờn, máy chủ trễ; level "good" | "fair" | "bad"; why = lý do chính */
export function netStats() {
  const jit = Math.max(jitter, snapJit);
  const r = { rtt: Math.round(rtt), jitter: Math.round(jit), server: Math.round(srvLag) };
  r.level = r.rtt < 100 && jit < 25 && srvLag < 20 ? "good" : r.rtt < 180 && jit < 50 && srvLag < 60 ? "fair" : "bad";
  r.why = r.level === "good" ? "" : srvLag >= 20 && srvLag * 2 >= jit ? "Máy chủ đang quá tải" : jit >= 25 ? "Mạng của bạn chập chờn" : "Ping cao";
  return r;
}
export const netStatus = () => status;
export { connect };
