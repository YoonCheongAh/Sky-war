/* ─────────────────────────────────────────────
   Tài khoản người chơi (máy chủ Sky War, không còn Firebase).

   - Khách: tên tự đặt, lưu trong máy (localStorage). Chơi được ngay, không lưu thành tích.
   - Đăng nhập (tên đăng nhập + mật khẩu, hoặc Gmail): máy chủ cấp "vé" lưu trong máy,
     thành tích và lịch sử trận lưu trên máy chủ.
   - Máy chủ chưa bật tài khoản (không có cơ sở dữ liệu) hoặc đang lỗi: vẫn chơi kiểu khách.
───────────────────────────────────────────── */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { httpBase, setToken as setNetToken } from "../SkyWar/skyWarNet";

const AuthContext = createContext(null);

const TOKEN_KEY = "skywar_token";
const NAME_KEY = "skywar_name";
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
  const [guestName, setGuestName] = useState(() => store.get(NAME_KEY));
  const [config, setConfig] = useState({ accounts: false, google: null, loaded: false });
  const [initializing, setInitializing] = useState(() => !!store.get(TOKEN_KEY));

  const saveToken = useCallback(t => {
    store.set(TOKEN_KEY, t);
    setTokenState(t || "");
  }, []);

  // Báo máy chủ game (WebSocket) đang chơi bằng tài khoản nào
  useEffect(() => { setNetToken(user ? token : null); }, [token, user]);

  // Máy chủ có bật tài khoản / Google không
  useEffect(() => {
    let alive = true;
    apiCall("GET", "/config")
      .then(c => { if (alive) setConfig({ accounts: !!c.accounts, google: c.google || null, loaded: true }); })
      .catch(() => { if (alive) setConfig({ accounts: false, google: null, loaded: true }); });
    return () => { alive = false; };
  }, []);

  // Có vé thì lấy thông tin tài khoản; vé hết hạn thì xoá
  useEffect(() => {
    if (!token) return;
    let alive = true;
    apiCall("GET", "/me", null, token)
      .then(d => { if (alive) setUser(d.user); })
      .catch(e => { if (alive && e.status === 401) { saveToken(""); setUser(null); } })
      .finally(() => { if (alive) setInitializing(false); });
    return () => { alive = false; };
  }, [token, saveToken]);

  const signedIn = useCallback(d => { saveToken(d.token); setUser(d.user); return d.user; }, [saveToken]);

  const register = useCallback(async ({ username, password, name }) =>
    signedIn(await apiCall("POST", "/auth/register", { username, password, name: name || guestName })), [signedIn, guestName]);

  const login = useCallback(async ({ username, password }) =>
    signedIn(await apiCall("POST", "/auth/login", { username, password })), [signedIn]);

  /** credential: ID token từ nút Google. Đang đăng nhập thì gắn Gmail vào tài khoản này */
  const loginGoogle = useCallback(async credential =>
    signedIn(await apiCall("POST", "/auth/google", { credential }, user ? token : null)), [signedIn, user, token]);

  const setPassword = useCallback(async ({ username, password, current }) =>
    signedIn(await apiCall("POST", "/auth/password", { username, password, current }, token)), [signedIn, token]);

  const logout = useCallback(() => {
    if (user?.name) { store.set(NAME_KEY, user.name); setGuestName(user.name); }
    saveToken("");
    setUser(null);
    window.google?.accounts?.id?.disableAutoSelect?.();
  }, [user, saveToken]);

  /** Lấy lại thông tin (vd. sau khi hết trận để thấy thành tích mới) */
  const refresh = useCallback(async () => {
    if (!token) return null;
    try { const d = await apiCall("GET", "/me", null, token); setUser(d.user); return d.user; } catch { return null; }
  }, [token]);

  const listMatches = useCallback(async () => (await apiCall("GET", "/me/matches", null, token)).matches, [token]);

  /** Đổi tên hiển thị: tài khoản → lưu trên máy chủ; khách → lưu trong máy */
  const updateDisplayName = useCallback(async name => {
    const clean = String(name ?? "").replace(/\s+/g, " ").trim();
    if (user) {
      if (!clean || clean === user.name) return user;
      const d = await apiCall("PATCH", "/me", { name: clean }, token);
      setUser(d.user);
      return d.user;
    }
    store.set(NAME_KEY, clean);
    setGuestName(clean);
    return null;
  }, [user, token]);

  const value = useMemo(() => ({
    user,
    isLoggedIn: !!user,
    isGoogle: !!user?.google,
    initializing,
    accountsOn: config.accounts,
    googleClientId: config.google,
    configLoaded: config.loaded,
    displayName: user?.name || guestName,
    avatar: user?.avatar || DEFAULT_AVATAR,
    register, login, loginGoogle, setPassword, logout, refresh, listMatches, updateDisplayName,
  }), [user, initializing, config, guestName, register, login, loginGoogle, setPassword, logout, refresh, listMatches, updateDisplayName]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
