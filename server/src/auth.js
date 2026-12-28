/* ─────────────────────────────────────────────
   Sky War: tài khoản người chơi.

   Hai cách đăng nhập, cùng một tài khoản:
     - tên đăng nhập + mật khẩu (mật khẩu băm bằng scrypt có muối, không lưu bản gốc)
     - Gmail: trình duyệt lấy "ID token" từ nút Sign in with Google, máy chủ kiểm tra chữ ký
       của Google (khoá công khai của Google, đúng client id của mình) rồi mới tin.
   Đăng nhập xong máy chủ cấp "vé" JWT (30 ngày) để gọi API và vào phòng chơi.

   Quên mật khẩu: lúc đăng ký máy chủ đưa một "mã khôi phục" (chỉ hiện một lần, máy chủ chỉ giữ bản băm).
   Có mã thì đặt được mật khẩu mới, dùng xong nhận mã khác. Tài khoản đã gắn Gmail thì xác nhận bằng Google.
   (Game không gửi email nên không có cách "gửi link đặt lại".)

   Biến môi trường: JWT_SECRET (bắt buộc khi chạy thật), GOOGLE_CLIENT_ID.
───────────────────────────────────────────── */
import { scrypt as scryptCb, createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify, createRemoteJWKSet } from "jose";
import { ObjectId } from "mongodb";
import { rankRec } from "../../src/SkyWar/skyWarRank.js";
import { users } from "./db.js";
import { cleanOwned, cleanEquip } from "../../src/SkyWar/skyWarHelpers.js";
import { cleanPlanes, cleanAlloc } from "../../src/SkyWar/skyWarHangar.js";
import { cleanCosOwn, cosOfUser } from "../../src/SkyWar/skyWarCosmetics.js";
import { REPLAY_CAP, vnDay } from "../../src/SkyWar/skyWarExpedition.js";
import { PVP_CAP } from "../../src/SkyWar/skyWarArena.js";
import { questsFor, questView } from "../../src/SkyWar/skyWarQuests.js";
import { boughtOf } from "../../src/SkyWar/skyWarItems.js";

const scrypt = promisify(scryptCb);
const TOKEN_DAYS = 30;
const NAME_MAX = 40;
export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
const PASS_MIN = 6, PASS_MAX = 100;

let secret = process.env.JWT_SECRET;
if (!secret) {
  if (process.env.NODE_ENV === "production") throw new Error("Thiếu JWT_SECRET");
  secret = randomBytes(32).toString("hex"); // lúc phát triển: mỗi lần khởi động là một khoá mới
  console.warn("[auth] Không có JWT_SECRET: dùng khoá tạm, khởi động lại là phải đăng nhập lại.");
}
const KEY = new TextEncoder().encode(secret);

/** Lỗi trả thẳng cho người chơi (status HTTP + câu tiếng Việt) */
export class AuthError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/* ── Mật khẩu ── */
const SCRYPT = { N: 16384, r: 8, p: 1 };
export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = await scrypt(pw, salt, 64, SCRYPT);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}
export async function checkPassword(pw, stored) {
  const [kind, salt, hash] = String(stored ?? "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length, SCRYPT);
  return timingSafeEqual(want, got);
}

/* ── Mã khôi phục: 12 ký tự ngẫu nhiên (~57 bit) nên băm nhanh là đủ. Bỏ 0 O 1 I L B S Z cho khỏi đọc nhầm (chữ pixel B giống 8, S giống 5, Z giống 2) ── */
const REC_ABC = "23456789ACDEFGHJKMNPQRTUVWXY";
export const newRecovery = () => Array.from({ length: 12 }, () => REC_ABC[randomInt(REC_ABC.length)]).join("").replace(/(.{4})(?=.)/g, "$1-");
export function recoveryHash(code) {
  if (typeof code !== "string") return null;
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 12 ? createHash("sha256").update(c).digest("hex") : null;
}

/* ── Vé đăng nhập ── */
export async function signToken(user) {
  return new SignJWT({ name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user._id))
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_DAYS}d`)
    .sign(KEY);
}
/** Mật khẩu vừa đổi → vé cấp trước mốc này hết dùng được (đổi mật khẩu là đá được kẻ đang giữ vé cũ). iat của JWT tính bằng giây */
const passNow = () => ({ tokenFrom: Math.floor(Date.now() / 1000) });
/** → id tài khoản (string) hoặc null nếu vé sai / hết hạn / cấp trước lần đổi mật khẩu gần nhất */
export async function readToken(token) {
  if (typeof token !== "string" || token.length > 2000) return null;
  let uid, iat;
  try {
    const { payload } = await jwtVerify(token, KEY, { algorithms: ["HS256"] });
    if (!ObjectId.isValid(payload.sub)) return null;
    uid = payload.sub;
    iat = payload.iat ?? 0;
  } catch {
    return null;
  }
  const u = await users()?.findOne({ _id: new ObjectId(uid) }, { projection: { tokenFrom: 1 } });
  return u?.tokenFrom && iat < u.tokenFrom ? null : uid;
}

/* ── Google ── */
const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
let googleVerifier = async credential => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new AuthError(503, "Máy chủ chưa bật đăng nhập Google.");
  const { payload } = await jwtVerify(credential, GOOGLE_JWKS, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: clientId });
  if (!payload.sub) throw new AuthError(401, "Thông tin Google không hợp lệ.");
  return { sub: payload.sub, email: payload.email_verified ? payload.email : undefined, name: payload.name, picture: payload.picture };
};
/** Chỉ để kiểm thử: thay cách kiểm tra token Google */
export function setGoogleVerifier(fn) { googleVerifier = fn; }

/* ── Tài khoản ── */
const cleanName = v => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
const cleanAvatar = v => (typeof v === "string" && v.startsWith("https://") && v.length < 600 ? v : "");

export function publicUser(u) {
  return {
    id: String(u._id), username: u.username ?? null, pilot: u.pilot ?? null, name: u.pilot ?? u.name, avatar: u.avatar || "",
    google: !!u.googleSub, googlePhoto: u.googlePicture || "", email: u.email ?? null, hasPassword: !!u.passHash, hasRecovery: !!u.recHash, tut: !!u.tut,
    level: u.level ?? 1, exp: u.exp ?? 0, gold: u.gold ?? 0, stats: { matches: 0, wins: 0, kills: 0, deaths: 0, ...u.stats }, createdAt: u.createdAt,
    // trợ thủ đã thuê { id: cấp }, đang mang theo [id], cấp 3 kiểu máy bay, mảnh sắt / mảnh trợ thủ,
    // ải viễn chinh đã qua + lượt thưởng lặp lại còn lại hôm nay
    helpers: cleanOwned(u.helpers), equip: cleanEquip(u.equip, u.helpers),
    planes: cleanPlanes(u.planes), alloc: cleanAlloc(u.alloc, u.planes), scrap: u.scrap ?? 0, shards: u.shards ?? 0,
    cores: u.cores ?? 0, chips: u.chips ?? 0, safes: u.safes ?? 0, // đồ cho Vòng nâng cấp
    cosOwn: cleanCosOwn(u.cosOwn), cos: cosOfUser(u), // trang phục đã mua / đang mặc
    pvpLeft: Math.max(0, PVP_CAP - (u.pvp?.day === vnDay() ? u.pvp?.n ?? 0 : 0)),
    rank: { r1: rankRec(u.rank?.r1), r2: rankRec(u.rank?.r2) }, frame: u.frame ?? null,
    exped: { cleared: u.exped?.cleared ?? 0, replaysLeft: Math.max(0, REPLAY_CAP - (u.exped?.day === vnDay() ? u.exped?.n ?? 0 : 0)) },
    quests: questView(questsFor(u.quests, String(u._id), vnDay())), // nhiệm vụ ngày (chưa lưu thì bốc theo mã tài khoản + ngày)
    guild: u.guild ? String(u.guild) : null,
    boost: { exp: u.boost?.exp ?? 0 }, bought: boughtOf(u, vnDay()), // thẻ nhân đôi EXP + vật phẩm giới hạn đã mua hôm nay
    admin: !!u.admin, // tài khoản admin (server/src/admin.js)
  };
}

function col() {
  const c = users();
  if (!c) throw new AuthError(503, "Máy chủ tài khoản đang bận, thử lại sau.");
  return c;
}
const newUser = fields => ({ gold: 0, level: 1, exp: 0, stats: { matches: 0, wins: 0, kills: 0, deaths: 0 }, createdAt: new Date(), lastLoginAt: new Date(), avatar: "", ...fields });
const isDup = e => e?.code === 11000;

function checkCredentials(username, password) {
  const u = String(username ?? "").trim().toLowerCase();
  if (!USERNAME_RE.test(u)) throw new AuthError(400, "Tên đăng nhập 3–20 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới.");
  if (typeof password !== "string" || password.length < PASS_MIN || password.length > PASS_MAX) throw new AuthError(400, `Mật khẩu từ ${PASS_MIN} ký tự trở lên.`);
  return u;
}

export async function register({ username, password }) {
  const u = checkCredentials(username, password);
  const recovery = newRecovery();
  const doc = newUser({ username: u, passHash: await hashPassword(password), recHash: recoveryHash(recovery), name: u });
  try {
    const { insertedId } = await col().insertOne(doc);
    doc._id = insertedId;
  } catch (e) {
    if (isDup(e)) throw new AuthError(409, "Tên đăng nhập này đã có người dùng.");
    throw e;
  }
  return { doc, recovery };
}

export async function login({ username, password }) {
  const u = String(username ?? "").trim().toLowerCase();
  const doc = USERNAME_RE.test(u) && typeof password === "string" ? await col().findOne({ username: u }) : null;
  // so mật khẩu cả khi không có tài khoản để thời gian trả lời như nhau
  const good = await checkPassword(String(password ?? ""), doc?.passHash ?? "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAA");
  if (!doc || !good) throw new AuthError(401, "Sai tên đăng nhập hoặc mật khẩu.");
  await col().updateOne({ _id: doc._id }, { $set: { lastLoginAt: new Date() } });
  return doc;
}

async function verifyGoogle(credential) {
  if (typeof credential !== "string" || credential.length > 5000) throw new AuthError(400, "Thiếu thông tin Google.");
  try { return await googleVerifier(credential); } catch (e) {
    if (e instanceof AuthError) throw e;
    throw new AuthError(401, "Không xác thực được tài khoản Google.");
  }
}

/** Đăng nhập Gmail. Đang đăng nhập sẵn (uid) thì gắn Gmail vào tài khoản đó */
export async function loginGoogle({ credential }, uid = null) {
  const g = await verifyGoogle(credential);
  const c = col();
  const owner = await c.findOne({ googleSub: g.sub });
  if (uid) {
    if (owner && String(owner._id) !== uid) throw new AuthError(409, "Gmail này đã gắn với một tài khoản khác.");
    const doc = await c.findOneAndUpdate({ _id: new ObjectId(uid) }, { $set: { googleSub: g.sub, email: g.email ?? null, googlePicture: cleanAvatar(g.picture) || null, lastLoginAt: new Date() } }, { returnDocument: "after" });
    if (!doc) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
    return doc;
  }
  if (owner) {
    const pic = cleanAvatar(g.picture) || null;
    // đang dùng ảnh Google làm ảnh đại diện thì đổi theo, không thì đường dẫn cũ chết là mất ảnh
    const swap = pic && owner.avatar && owner.avatar === owner.googlePicture ? { avatar: pic } : {};
    await c.updateOne({ _id: owner._id }, { $set: { lastLoginAt: new Date(), googlePicture: pic, ...swap } });
    return { ...owner, googlePicture: pic, ...swap };
  }
  const doc = newUser({ googleSub: g.sub, email: g.email ?? null, name: cleanName(g.name) || "Phi công", googlePicture: cleanAvatar(g.picture) || null });
  try {
    const { insertedId } = await c.insertOne(doc);
    doc._id = insertedId;
  } catch (e) {
    if (isDup(e)) return c.findOne({ googleSub: g.sub }); // bấm hai lần cùng lúc
    throw e;
  }
  return doc;
}

export async function getUser(uid) {
  return users()?.findOne({ _id: new ObjectId(uid) }) ?? null;
}

/** Chính chủ mới được đổi: đúng mật khẩu hiện tại, hoặc vừa xác nhận bằng đúng tài khoản Google đã gắn */
async function proveOwner(doc, { current, credential }) {
  if (!doc.passHash) return;
  if (credential) {
    const g = await verifyGoogle(credential);
    if (!doc.googleSub || g.sub !== doc.googleSub) throw new AuthError(401, "Tài khoản Google này không phải tài khoản đã gắn.");
    return;
  }
  if (!(await checkPassword(String(current ?? ""), doc.passHash))) throw new AuthError(401, "Mật khẩu hiện tại không đúng.");
}

/** Quên mật khẩu: đúng tên + mã khôi phục thì đặt mật khẩu mới. Mã dùng một lần, trả mã mới */
export async function recover({ username, code, password }) {
  const u = String(username ?? "").trim().toLowerCase();
  const hash = recoveryHash(code);
  if (!USERNAME_RE.test(u) || !hash) throw new AuthError(401, "Sai tên đăng nhập hoặc mã khôi phục.");
  checkCredentials(u, password);
  const recovery = newRecovery();
  const doc = await col().findOneAndUpdate(
    { username: u, recHash: hash }, // dùng một lần: bấm hai lần cùng lúc thì chỉ lần đầu khớp
    { $set: { passHash: await hashPassword(password), recHash: recoveryHash(recovery), lastLoginAt: new Date(), ...passNow() } },
    { returnDocument: "after" },
  );
  if (!doc) throw new AuthError(401, "Sai tên đăng nhập hoặc mã khôi phục.");
  return { doc, recovery };
}

/** Lấy mã khôi phục mới (mã cũ hết dùng được) */
export async function renewRecovery(uid, body) {
  const doc = await getUser(uid);
  if (!doc) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
  if (!doc.username || !doc.passHash) throw new AuthError(400, "Tài khoản này chưa có mật khẩu nên chưa cần mã khôi phục.");
  await proveOwner(doc, body);
  const recovery = newRecovery();
  const saved = await col().findOneAndUpdate({ _id: doc._id }, { $set: { recHash: recoveryHash(recovery) } }, { returnDocument: "after" });
  return { doc: saved, recovery };
}

/** Tài khoản Gmail đặt thêm tên đăng nhập + mật khẩu (hoặc đổi mật khẩu) */
export async function setPassword(uid, { username, password, current, credential }) {
  const doc = await getUser(uid);
  if (!doc) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
  await proveOwner(doc, { current, credential });
  const u = checkCredentials(doc.username ?? username, password);
  try {
    return await col().findOneAndUpdate({ _id: doc._id }, { $set: { username: u, passHash: await hashPassword(password), ...passNow() } }, { returnDocument: "after" });
  } catch (e) {
    if (isDup(e)) throw new AuthError(409, "Tên đăng nhập này đã có người dùng.");
    throw e;
  }
}

/* ── Tên phi công: đặt một lần, không trùng ai (không phân biệt hoa thường, dấu cách thừa) ── */
export const PORTRAITS = 12;
const PILOT_RE = /^[\p{L}\p{M}\p{N}_. ]{3,16}$/u;
const pilotOf = v => String(v ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
export const pilotKey = v => pilotOf(v).toLocaleLowerCase("vi");

/** → câu báo lỗi, hoặc null nếu tên dùng được về mặt hình thức */
export function pilotProblem(name) {
  const n = pilotOf(name);
  if (n.length < 3 || n.length > 16) return "Tên phi công dài 3–16 ký tự.";
  if (!PILOT_RE.test(n)) return "Tên chỉ gồm chữ (có dấu được), số, dấu cách, dấu chấm, gạch dưới.";
  if (!/[\p{L}]/u.test(n)) return "Tên phải có ít nhất một chữ cái.";
  return null;
}

/** Tên còn trống không: { ok, err? } */
export async function checkPilot(name) {
  const err = pilotProblem(name);
  if (err) return { ok: false, err };
  const taken = await col().findOne({ pilotKey: pilotKey(name) }, { projection: { _id: 1 } });
  return taken ? { ok: false, err: "Tên này đã có người dùng." } : { ok: true };
}

/** avatar: "px:0".."px:11" (chân dung pixel) hoặc "google" (ảnh Gmail) → giá trị lưu */
function avatarValue(choice, doc) {
  const m = /^px:(\d{1,2})$/.exec(String(choice ?? ""));
  if (m && Number(m[1]) < PORTRAITS) return `px:${Number(m[1])}`;
  if (choice === "google" && doc.googlePicture) return doc.googlePicture;
  throw new AuthError(400, "Ảnh đại diện không hợp lệ.");
}

/** Tạo phi công cho tài khoản mới (chỉ một lần) */
export async function setPilot(uid, { name, avatar }) {
  const doc = await getUser(uid);
  if (!doc) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
  if (doc.pilot) throw new AuthError(409, "Tài khoản này đã có phi công.");
  const err = pilotProblem(name);
  if (err) throw new AuthError(400, err);
  const n = pilotOf(name);
  let saved;
  try {
    saved = await col().findOneAndUpdate(
      { _id: doc._id, pilot: { $exists: false } }, // bấm hai lần cùng lúc: chỉ lần đầu được
      { $set: { pilot: n, pilotKey: pilotKey(n), name: n, avatar: avatarValue(avatar, doc) } },
      { returnDocument: "after" },
    );
  } catch (e) {
    if (isDup(e)) throw new AuthError(409, "Tên này đã có người dùng.");
    throw e;
  }
  if (!saved) throw new AuthError(409, "Tài khoản này đã có phi công.");
  return saved;
}

/** Đổi ảnh đại diện (đổi thoải mái) */
export async function setAvatar(uid, { avatar }) {
  const doc = await getUser(uid);
  if (!doc) throw new AuthError(401, "Phiên đăng nhập đã hết, đăng nhập lại nhé.");
  return col().findOneAndUpdate({ _id: doc._id }, { $set: { avatar: avatarValue(avatar, doc) } }, { returnDocument: "after" });
}
