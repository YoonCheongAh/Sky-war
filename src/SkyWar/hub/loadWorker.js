/* Worker vẽ cảnh màn tải lên canvas do luồng chính giao sang */
import { loadMapImage } from "./loadArt";
import { runScene } from "./loadScene";

let scene = null;
self.onmessage = ({ data }) => {
  if (data.canvas) scene = runScene(data.canvas, { calm: data.calm, onSound: sound => self.postMessage({ sound }), onReady: () => createImageBitmap(loadMapImage()).then(back => self.postMessage({ back }, [back])) });
  else scene?.set(data);
};
