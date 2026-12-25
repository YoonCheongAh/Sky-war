/* Hai thanh kéo âm lượng trong menu Esc: nhạc nền và hiệu ứng. Bấm biểu tượng để tắt / mở lại nhanh */
import { useRef, useState } from "react";
import { NoteIcon, SpeakerIcon } from "./SkyWarArt";
import { sfx, sfxVolume, setSfxVolume, VOL_DEFAULT } from "./skyWarSound";
import { musicVolume, musicLevel, setMusicVolume } from "./skyWarMusic";

function Slider({ id, name, icon, get, set, onPick }) {
  const [vol, setVol] = useState(get);
  const back = useRef(vol || VOL_DEFAULT); // mức trước khi tắt
  const change = v => {
    set(v);
    setVol(get());
    if (v > 0) { back.current = v; onPick?.(); }
  };
  return (
    <div className="sw-vol">
      <button type="button" className="sw-icon-btn" aria-pressed={vol === 0} onClick={() => change(vol ? 0 : back.current)}
        title={vol ? `Tắt ${name.toLowerCase()}` : `Bật ${name.toLowerCase()}`} aria-label={vol ? `Tắt ${name.toLowerCase()}` : `Bật ${name.toLowerCase()}`}>{icon(vol)}</button>
      <label htmlFor={id}>{name}</label>
      <div className="sw-field-row">
        <input id={id} type="range" min={0} max={100} step={5} value={vol} style={{ "--v": `${vol}%` }}
          aria-valuetext={vol ? `${vol}%` : "Tắt"} onChange={e => change(Number(e.target.value))} />
      </div>
      <output htmlFor={id}>{vol ? <span className="sw-num">{vol}%</span> : "Tắt"}</output>
    </div>
  );
}

export default function SoundSliders() {
  const last = useRef(0);
  // kéo tới đâu nghe thử tới đó, không dồn dập quá
  const sample = () => { const t = performance.now(); if (t - last.current > 120) { last.current = t; sfx.shoot(); } };
  return (
    <div className="sw-vols" role="group" aria-label="Âm lượng">
      <Slider id="sw-vol-music" name="Nhạc" get={musicVolume} set={setMusicVolume} icon={() => <NoteIcon level={musicLevel()} />} />
      <Slider id="sw-vol-sfx" name="Hiệu ứng" get={sfxVolume} set={setSfxVolume} onPick={sample} icon={v => <SpeakerIcon muted={!v} />} />
    </div>
  );
}
