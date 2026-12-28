/* ─────────────────────────────────────────────
   Tài khoản người chơi (máy chủ Sky War, không còn Firebase).

   - Phải đăng nhập (tên đăng nhập + mật khẩu, hoặc Gmail) mới chơi được. Máy chủ cấp "vé" lưu trong máy.
   - Tài khoản mới phải tạo phi công: tên riêng không trùng ai (đặt một lần) và ảnh đại diện.
   - Thành tích, cấp, vàng, lịch sử trận lưu trên máy chủ.
───────────────────────────────────────────── */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { httpBase, setToken as setNetToken } from "../SkyWar/skyWarNet";

const AuthContext = createContext(null);

const TOKEN_KEY = "skywar_token";
const DEFAULT_AVATAR = "/none.png";

const store = {
  get: k => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
  set: (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* chế độ ẩn danh */ } },
};

/** Gọi API máy chủ; lỗi thì ném Error với câu tiếng Việt của máy chủ (status gắn kèm) */
// eslint-disable-next-line react-refresh/only-export-components
export async function apiCall(method, path, body, token) {
  let res;
  try {
    res = await fetch(httpBase() + path, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error("Không kết nối được máy chủ, thử lại sau."), { status: 0 });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Máy chủ gặp lỗi, thử lại sau."), { status: res.status });
  return data;
}

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => store.get(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [config, setConfig] = useState({ accounts: false, google: null, loaded: false, error: false });
  const [initializing, setInitializing] = useState(() => !!store.get(TOKEN_KEY));
  const [meError, setMeError] = useState(false);
  const [tries, setTries] = useState(0); // tăng lên để thử lại khi máy chủ chưa trả lời

  const saveToken = useCallback(t => {
    store.set(TOKEN_KEY, t);
    setTokenState(t || "");
  }, []);

  // Báo máy chủ game (WebSocket) đang chơi bằng tài khoản nào. Chỉ khi đã có phi công;
  // tạo phi công hoặc đổi ảnh xong thì gửi lại để máy chủ cập nhật tên, ảnh
  // đổi trợ thủ mang theo hoặc lên cấp cũng gửi lại: máy chủ đọc trợ thủ từ tài khoản lúc nhận vé
  const pilot = user?.pilot ?? null, pic = user?.avatar ?? "";
  // đồ mang vào trận (cấp máy bay + trợ thủ) đổi thì gửi lại vé để máy chủ đọc lại từ tài khoản
  const gear = `${(user?.planes ?? []).join(".")}|${(user?.alloc ?? []).flat().join(".")}|${(user?.equip ?? []).map(id => `${id}${user?.helpers?.[id] ?? 0}`).join(",")}|${JSON.stringify(user?.cos ?? null)}`;
  useEffect(() => { setNetToken(pilot ? token : null, true); }, [token, pilot, pic, gear]);

  // Máy chủ có bật tài khoản / Google không
  useEffect(() => {
    let alive = true;
    apiCall("GET", "/config")
      .then(c => { if (alive) setConfig({ accounts: !!c.accounts, google: c.google || null, loaded: true, error: false }); })
      .catch(() => { if (alive) setConfig({ accounts: false, google: null, loaded: true, error: true }); });
    return () => { alive = false; };
  }, [tries]);

  // Có vé thì lấy thông tin tài khoản; vé hết hạn thì xoá
  useEffect(() => {
    if (!token) return;
    let alive = true;
    apiCall("GET", "/me", null, token)
      .then(d => { if (alive) { setUser(d.user); setMeError(false); } })
      .catch(e => {
        if (!alive) return;
        if (e.status === 401) { saveToken(""); setUser(null); setMeError(false); }
        else setMeError(true); // mạng / máy chủ lỗi: giữ vé, cho thử lại
      })
      .finally(() => { if (alive) setInitializing(false); });
    return () => { alive = false; };
  }, [token, saveToken, tries]);

  /** Thử lại khi máy chủ chưa trả lời (vd. đang khởi động) */
  const retry = useCallback(() => {
    setConfig(c => ({ ...c, loaded: false, error: false }));
    setMeError(false);
    if (store.get(TOKEN_KEY)) setInitializing(true);
    setTries(n => n + 1);
  }, []);

  // mã khôi phục vừa nhận lúc đăng ký / lấy lại tài khoản: SkyWarShell hiện một lần rồi bỏ
  const [newRecovery, setNewRecovery] = useState("");
  const clearRecovery = useCallback(() => setNewRecovery(""), []);

  const signedIn = useCallback(d => { saveToken(d.token); setUser(d.user); return d.user; }, [saveToken]);
  const signedInNew = useCallback(d => { setNewRecovery(d.recovery ?? ""); return signedIn(d); }, [signedIn]);

  const register = useCallback(async ({ username, password }) =>
    signedInNew(await apiCall("POST", "/auth/register", { username, password })), [signedInNew]);

  /** Quên mật khẩu: tên + mã khôi phục → đặt mật khẩu mới và vào luôn */
  const recover = useCallback(async ({ username, code, password }) =>
    signedInNew(await apiCall("POST", "/auth/recover", { username, code, password })), [signedInNew]);

  /** Tạo mã khôi phục mới (cần mật khẩu hiện tại) → mã, chỉ thấy lần này */
  const renewRecovery = useCallback(async current => {
    const d = await apiCall("POST", "/auth/recovery-code", { current }, token);
    signedIn(d);
    return d.recovery;
  }, [signedIn, token]);

  /** Xong bài học bay → số vàng thưởng (0 nếu đã nhận trước đó) */
  const finishTutorial = useCallback(async () => {
    const d = await apiCall("POST", "/me/tutorial", {}, token);
    setUser(d.user);
    return d.gold;
  }, [token]);

  /** Chỉ admin: lỗi gần đây của trang và máy chủ */
  const listErrors = useCallback(async () => (await apiCall("GET", "/errors", null, token)).errors, [token]);

  const login = useCallback(async ({ username, password }) =>
    signedIn(await apiCall("POST", "/auth/login", { username, password })), [signedIn]);

  /** credential: ID token từ nút Google. Đang đăng nhập thì gắn Gmail vào tài khoản này */
  const loginGoogle = useCallback(async credential =>
    signedIn(await apiCall("POST", "/auth/google", { credential }, user ? token : null)), [signedIn, user, token]);

  const setPassword = useCallback(async ({ username, password, current, credential }) =>
    signedIn(await apiCall("POST", "/auth/password", { username, password, current, credential }, token)), [signedIn, token]);

  const logout = useCallback(() => {
    saveToken("");
    setUser(null);
    setNewRecovery("");
    setMeError(false);
    window.google?.accounts?.id?.disableAutoSelect?.();
  }, [saveToken]);

  /** Lấy lại thông tin (vd. sau khi hết trận để thấy thành tích mới) */
  const refresh = useCallback(async () => {
    if (!token) return null;
    try { const d = await apiCall("GET", "/me", null, token); setUser(d.user); return d.user; } catch { return null; }
  }, [token]);

  const listMatches = useCallback(async () => (await apiCall("GET", "/me/matches", null, token)).matches, [token]);

  /** Tạo phi công (một lần): tên không trùng ai + ảnh ("px:0".."px:11" hoặc "google") */
  const createPilot = useCallback(async ({ name, avatar }) => {
    const d = await apiCall("POST", "/me/pilot", { name, avatar }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  const changeAvatar = useCallback(async avatar => {
    const d = await apiCall("PATCH", "/me", { avatar }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Cửa hàng: thuê (chưa có) hoặc nâng cấp một trợ thủ */
  const levelHelper = useCallback(async id => {
    const d = await apiCall("POST", "/shop/helper", { id }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Xưởng: nâng một kiểu máy bay (0 nặng, 1 cân bằng, 2 cơ động) */
  const levelPlane = useCallback(async kind => {
    const d = await apiCall("POST", "/hangar/plane", { kind }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Vòng nâng cấp: trả { spin, done }. Chưa cập nhật tài khoản ngay để kim quay xong mới lộ kết quả; màn gọi done() lúc đó */
  const spinWheel = useCallback(async bet => {
    const d = await apiCall("POST", "/hangar/spin", bet, token);
    return { spin: d.spin, done: () => setUser(d.user) };
  }, [token]);

  /** Lưu điểm chỉ số của một kiểu máy bay: alloc = [5 số theo PLANE_STATS] */
  const setPlaneAlloc = useCallback(async (kind, alloc) => {
    const d = await apiCall("POST", "/hangar/alloc", { kind, alloc }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Chọn trợ thủ mang theo, theo thứ tự ô */
  const equipHelpers = useCallback(async ids => {
    const d = await apiCall("POST", "/me/equip", { ids }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Trang phục: mua (vàng) và mặc đồ đã mua { s: [3 sơn], t: vệt bay } */
  const buyCos = useCallback(async id => {
    const d = await apiCall("POST", "/cos/buy", { id }, token);
    setUser(d.user);
    return d.user;
  }, [token]);
  /** Vật phẩm: mua một món (thẻ đổi tên cần name) */
  const buyItem = useCallback(async (id, name) => {
    const d = await apiCall("POST", "/shop/item", { id, name }, token);
    setUser(d.user);
    return d.user;
  }, [token]);
  const wearCos = useCallback(async cos => {
    const d = await apiCall("POST", "/cos/wear", { cos }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  /** Ải viễn chinh: xin vé lúc vào ải, báo thắng để nhận thưởng */
  const startExpedition = useCallback(async (stage, ship) => (await apiCall("POST", "/exped/start", { stage, ship }, token)).run, [token]);
  const finishExpedition = useCallback(async (run, stage) => {
    // mất mạng / máy chủ lỗi lúc nhận thưởng: vé vẫn còn hiệu lực nên thử lại vài lần, đừng để mất công qua ải
    for (let k = 0; ; k++) {
      try {
        const d = await apiCall("POST", "/exped/finish", { run, stage }, token);
        setUser(d.user);
        return d.reward;
      } catch (e) {
        if (k >= 4 || (e.status !== 0 && e.status < 500)) throw e;
        await new Promise(r => setTimeout(r, 1500 * (k + 1)));
      }
    }
  }, [token]);

  /** Nhiệm vụ ngày: nhận thưởng nhiệm vụ i / mở rương / đổi nhiệm vụ i → { user, reward } */
  const quest = useMemo(() => {
    const post = async (path, body) => { const d = await apiCall("POST", path, body, token); setUser(d.user); return d; };
    return {
      claim: i => post("/quest/claim", { i }),
      chest: () => post("/quest/chest", {}),
      swap: i => post("/quest/swap", { i }),
    };
  }, [token]);

  /** Bang hội: mọi lệnh trả về { guild, applied?, user } (máy chủ gửi kèm bang mới nhất) */
  const guild = useMemo(() => {
    const post = async (op, body = {}) => { const d = await apiCall("POST", `/guild/${op}`, body, token); if (d.user) setUser(d.user); return d; };
    return {
      view: () => apiCall("GET", "/guild", undefined, token),
      list: q => apiCall("GET", `/guilds?q=${encodeURIComponent(q ?? "")}`, undefined, token),
      create: body => post("create", body),
      apply: id => post("apply", { id }),
      unapply: id => post("unapply", { id }),
      review: (id, ok) => post("review", { id, ok }),
      leave: () => post("leave"),
      kick: id => post("kick", { id }),
      role: (id, role) => post("role", { id, role }),
      edit: body => post("edit", body),
    };
  }, [token]);

  /* Xã hội: bảng xếp hạng, hồ sơ, bạn bè, tin nhắn riêng, khung chân dung */
  const social = useMemo(() => ({
    top: mode => apiCall("GET", `/top?mode=${mode}`, undefined, token),
    pilot: id => apiCall("GET", `/pilots/${encodeURIComponent(id)}`).then(d => d.pilot),
    friends: () => apiCall("GET", "/friends", undefined, token),
    addFriend: name => apiCall("POST", "/friends/add", { name }, token),
    acceptFriend: id => apiCall("POST", "/friends/accept", { id }, token),
    dropFriend: id => apiCall("POST", "/friends/drop", { id }, token),
    dmHistory: id => apiCall("GET", `/dm?with=${encodeURIComponent(id)}`, undefined, token).then(d => d.msgs),
  }), [token]);
  const setFrame = useCallback(async id => {
    const d = await apiCall("POST", "/me/frame", { id }, token);
    setUser(d.user);
    return d.user;
  }, [token]);

  const value = useMemo(() => ({
    user,
    isLoggedIn: !!user,
    isGoogle: !!user?.google,
    initializing,
    accountsOn: config.accounts,
    googleClientId: config.google,
    configLoaded: config.loaded,
    serverError: config.error || meError,
    ready: config.loaded && !initializing,
    needsPilot: !!user && !user.pilot,
    displayName: user?.name ?? "",
    avatar: user?.avatar || DEFAULT_AVATAR,
    register, login, loginGoogle, setPassword, logout, refresh, listMatches, createPilot, changeAvatar, retry,
    newRecovery, clearRecovery, recover, renewRecovery, finishTutorial, listErrors,
    levelHelper, equipHelpers, levelPlane, spinWheel, setPlaneAlloc, startExpedition, finishExpedition, social, setFrame, buyCos, wearCos, quest, guild, buyItem,
  }), [newRecovery, clearRecovery, recover, renewRecovery, finishTutorial, listErrors, buyItem, quest, guild, social, setFrame, setPlaneAlloc, buyCos, wearCos, user, initializing, config, meError, retry, register, login, loginGoogle, setPassword, logout, refresh, listMatches, createPilot, changeAvatar,
    levelHelper, equipHelpers, levelPlane, spinWheel, startExpedition, finishExpedition]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}

/** Tên phi công còn trống không → { ok, err? } */
// eslint-disable-next-line react-refresh/only-export-components
export const checkPilotName = name => apiCall("GET", `/pilot/check?name=${encodeURIComponent(name)}`);
