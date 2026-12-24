/* ─────────────────────────────────────────────
   Màn tải: ba máy bay vây bắn Hoả Long, máu rồng tụt theo tiến độ tải.
   Đầy 100% → rồng nổ → onFull (khung chính bung màn khói SmokeCurtain rồi mới đổi màn).
   Trận mô phỏng ở loadFight.js, hình ở loadArt.js, vòng lặp ở loadScene.js (chạy trong Worker).
───────────────────────────────────────────── */
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "../../shared/gameUi";
import { audioContext, isMuted, sfx, soundOn } from "../skyWarSound";
import { runScene } from "./loadScene";
import { Backdrop, Edges } from "./Stage";

const TIPS = [
  "Rê chuột để ngắm 360°, mũi máy bay luôn quay theo con trỏ.",
  "Nhặt tên lửa rồi bấm chuột phải (hoặc E) để phóng. Nó tự đuổi kẻ gần nhất.",
  "Núi cản cả máy bay lẫn đạn: nấp sau núi để né tên lửa.",
  "Đạn có hạn. Hết đạn thì tìm hộp băng đạn trên bản đồ.",
  "Hai máy bay đâm nhau thì cả hai cùng mất máu, trừ bên có khiên.",
  "Đang tàng hình vẫn bắn được mà không bị lộ.",
  "Bo thu dần sau vài phút: ở ngoài bo mất máu mỗi giây, khiên không đỡ được.",
  "Thắng 5 ván trước là thắng trận.",
  "Vào Phòng tập để làm quen điều khiển mà không sợ thua.",
];

const RATE = 0.28; // mỗi giây tối đa 28%: ít nhất chừng 3,6 giây đánh rồng

const play = name => { if (soundOn()) sfx[name](); };

/** Cảnh chạy ở Worker cho mượt; trình duyệt không hỗ trợ thì chạy ở luồng chính */
function startScene(cv, calm, onReady) {
  if (!cv.transferControlToOffscreen || typeof Worker === "undefined") return runScene(cv, { calm, onReady, onSound: play });
  const w = new Worker(new URL("./loadWorker.js", import.meta.url), { type: "module" });
  const off = cv.transferControlToOffscreen();
  w.onmessage = ({ data }) => (data.sound ? play(data.sound) : onReady(data.back));
  w.postMessage({ canvas: off, calm }, [off]);
  return { set: s => w.postMessage(s), stop: () => w.terminate() };
}

export default function LoadingScreen({ progress, status, slow, error, onRetry, onScene, onFull }) {
  const host = useRef(null), backRef = useRef(null);
  const barRef = useRef(null), pctRef = useRef(null);
  const live = useRef({ progress, error, onScene, onFull });
  useEffect(() => { live.current = { progress, error, onScene, onFull }; }, [progress, error, onScene, onFull]);
  const [won, setWon] = useState(false);
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));

  /* Màn tải phải có tiếng, mà trình duyệt chặn tiếng tới khi bấm vào trang: chưa được phát thì hiện nút "Chơi ngay",
     bấm rồi mới đánh rồng (game vẫn tải ngầm). Trang quen được phát sẵn hoặc người chơi đã tắt tiếng thì chạy luôn. */
  const [gate, setGate] = useState(false);
  const go = useRef(false);
  useEffect(() => {
    if (!isMuted()) audioContext();
    const start = e => { if (e.key === "Escape") return; if (!isMuted()) audioContext(); go.current = true; };
    const types = ["pointerdown", "click", "keydown"];
    for (const type of types) window.addEventListener(type, start);
    return () => { for (const type of types) window.removeEventListener(type, start); };
  }, []);

  useEffect(() => {
    const id = setInterval(() => setTip(i => (i + 1) % TIPS.length), 3800);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const calm = prefersReducedMotion(), cv = document.createElement("canvas"); // tạo ở đây: canvas đã giao cho Worker thì không lấy lại được
    let raf = 0, last = performance.now(), shown = 0, told = false, ready = false, sent = "";
    const giveUp = last + 5000; // cảnh không lên được (máy quá cũ) thì vẫn phải vào được game
    const onReady = back => {
      ready = true;
      live.current.onScene?.();
      cv.classList.add("on");
      if (back) backRef.current?.getContext("2d").drawImage(back, 0, 0, 1280, 720);
    };
    cv.width = 1280; cv.height = 720;
    cv.className = "sw-load-bg sw-ld-scene";
    host.current.append(cv);
    const scene = startScene(cv, calm, onReady);

    const tick = now => {
      raf = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.5, (now - last) / 1000)); // khung đầu có thể sớm hơn lúc gắn
      last = now;
      const { progress: target, error: err } = live.current;
      if (ready && !go.current && (isMuted() || !audioContext() || soundOn())) go.current = true;
      const wait = ready && !go.current;
      setGate(wait);
      const state = JSON.stringify({ quiet: !!err || wait, won: told });
      if (state !== sent) { sent = state; scene.set(JSON.parse(state)); }
      if (wait || (!ready && now < giveUp)) return; // chưa thấy cảnh thì chưa tính máu rồng

      /* số % đuổi theo tiến độ thật nhưng không nhanh hơn RATE (tải xong sớm vẫn kịp xem đánh rồng);
         lúc chờ thì nhích chậm, đầy 100% mới báo onFull */
      if (shown < target) shown = Math.min(target, shown + dt * RATE);
      else if (target < 1 && !err) shown = Math.min(Math.min(0.97, target + 0.12), shown + dt * 0.02);
      if (barRef.current) barRef.current.style.transform = `scaleX(${1 - shown})`;
      if (pctRef.current) pctRef.current.textContent = `${Math.floor(shown * 100)}%`;
      if (shown >= 1 && !err && !told) { told = true; setWon(true); play("loadBoom"); live.current.onFull?.(); }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); scene.stop(); cv.remove(); };
  }, []);

  const pct = Math.round(progress * 100);
  return (
    <div className="sw-load">
      <div ref={host} aria-hidden="true" />
      {/* cửa sổ không đúng 16:9: bản đồ mờ lấp phần thừa, như trong trận */}
      <Backdrop><canvas ref={backRef} width={1280} height={720} className="sw-backdrop" aria-hidden="true" /></Backdrop>
      <Edges>
        <div className={`sw-ld${won ? " won" : ""}`}>
          <h1 className="sw-logo sw-ld-logo">SKY WAR</h1>
          <div className="sw-ld-box">
            {error ? (
              <div className="sw-ld-err" role="alert">
                <p>{error}</p>
                <button className="sw-btn sw-btn-primary" onClick={onRetry}>Thử lại</button>
              </div>
            ) : gate ? (
              <button className="sw-btn sw-btn-primary sw-btn-pulse sw-ld-go" autoFocus>Chơi ngay</button>
            ) : (
              <>
                <div className="sw-ld-row">
                  <p role="status">{won ? "Đã hạ Hoả Long!" : slow ? "Máy chủ đang khởi động, lần đầu có thể mất 30–60 giây…" : status}</p>
                  <p className="sw-ld-pct">Đã tải <b ref={pctRef}>0%</b></p>
                </div>
                <div className="sw-ld-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Đang tải">
                  <i ref={barRef} />
                  <span aria-hidden="true">Máu Hoả Long</span>
                </div>
                <p className="sw-ld-tip"><b>Mẹo:</b> {TIPS[tip]}</p>
              </>
            )}
          </div>
        </div>
      </Edges>
    </div>
  );
}
