/* ─────────────────────────────────────────────
   Sky War: nạp và cắt sprite.
   Hình gốc: "Pixel Shmup" của Kenney (kenney.nl), giấy phép CC0.
   ships: 4×6 ô 32px, mũi máy bay hướng LÊN. tiles: 12×10 ô 16px.
───────────────────────────────────────────── */
import shipsUrl from "./assets/ships_packed.png?inline";
import tilesUrl from "./assets/tiles_packed.png?inline";

/** 1 điểm ảnh của sprite = 2 đơn vị thế giới */
export const PX = 2;

export const SHEETS = {
  ship: { url: shipsUrl, cols: 4, rows: 6, size: 32 },
  tile: { url: tilesUrl, cols: 12, rows: 10, size: 16 },
};

/** Độ phóng của 12 kiểu máy bay: bản vẽ gốc to nhỏ khác nhau, phóng lên cho khớp chung một hitbox */
export const SHIP_FIT = [1, 1, 1, 1, 1.25, 1.05, 1.3, 1.05, 1.2, 1.3, 1.45, 1.25];

const images = {};
let loading = null;
let ready = false;
export const spritesReady = () => ready;

/** Trong Worker (cảnh màn tải) không có Image: tự giải mã ảnh nhúng base64 */
const loadImage = url => (typeof Image === "undefined"
  ? createImageBitmap(new Blob([Uint8Array.from(atob(url.split(",")[1]), c => c.charCodeAt(0))], { type: "image/png" }))
  : new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  }));

export function loadSprites() {
  loading ??= Promise.all(Object.entries(SHEETS).map(([key, s]) => loadImage(s.url).then(img => { images[key] = img; })))
    .then(() => { ready = true; });
  return loading;
}

/** Luồng dựng hình (buildWorker) vẽ từng điểm ảnh rồi đọc lại: để CPU làm, qua card đồ hoạ thì chậm và tranh chỗ với cảnh đang chạy */
let onCpu = false;
export const paintOnCpu = () => { onCpu = true; };

export function makeCanvas(w, h) {
  const c = typeof document === "undefined" ? new OffscreenCanvas(w, h) : document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: onCpu });
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Hình dựng một lần rồi dùng lại */
const cache = new Map();
export function cached(key, make) {
  let c = cache.get(key);
  if (!c) cache.set(key, c = make());
  return c;
}

/** Một ô sprite tách thành canvas riêng */
export function sprite(sheet, i) {
  return cached(`${sheet}${i}`, () => {
    const { cols, size } = SHEETS[sheet];
    const [c, g] = makeCanvas(size, size);
    g.drawImage(images[sheet], (i % cols) * size, Math.floor(i / cols) * size, size, size, 0, 0, size, size);
    return c;
  });
}

/** Hình một màu của sprite (bóng đổ, nháy trắng, viền) */
export function silhouette(sheet, i, color) {
  return cached(`${sheet}${i}${color}`, () => {
    const src = sprite(sheet, i);
    const [c, g] = makeCanvas(src.width, src.height);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  });
}

/** Vẽ từ chuỗi ký tự: mỗi ký tự là 1 điểm ảnh, "." là trong suốt */
export function fromRows(key, rows, colors) {
  return cached(key, () => {
    const [c, g] = makeCanvas(rows[0].length, rows.length);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!colors[ch]) return;
      g.fillStyle = colors[ch];
      g.fillRect(x, y, 1, 1);
    }));
    return c;
  });
}
