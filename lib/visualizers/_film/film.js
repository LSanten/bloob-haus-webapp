/**
 * film.js: any visualizer's drawing as an MP4, made on the person's own machine. Browser only (WebCodecs). H.264 and AAC, which Instagram takes.
 * The muxer is the one the zoom builder uses (mp4-muxer 5.1.3, MIT, copied here unchanged).
 */
import { ArrayBufferTarget, Muxer } from "./mp4-muxer.mjs";

export const LONGEST = 60, FPS = 30;
const RATE = 48000, pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const once = (el, ok, ms = 10000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("The film stopped responding.")), ms); el.addEventListener(ok, () => { clearTimeout(t); res(); }, { once: true }); el.addEventListener("error", () => { clearTimeout(t); rej(new Error("This film can't be opened here.")); }, { once: true }); });

/** Opens something that moves. at(t) gives the picture at second t, starting over at its end. */
export async function openReel(url, gif = false) {
  if (gif) {
    const dec = new ImageDecoder({ data: await (await fetch(url)).arrayBuffer(), type: "image/gif" }); await dec.tracks.ready; await dec.completed;
    const frames = []; let end = 0;
    for (let i = 0; i < dec.tracks.selectedTrack.frameCount; i++) { const { image } = await dec.decode({ frameIndex: i }); end += (image.duration || 100000) / 1e6; frames.push({ end, pic: await createImageBitmap(image) }); image.close(); }
    dec.close();
    return { seconds: end, at: async (t) => (frames.find((f) => f.end > (t % end)) || frames[frames.length - 1]).pic, close() { for (const f of frames) f.pic.close(); } };
  }
  const v = document.createElement("video"); v.muted = true; v.preload = "auto"; v.playsInline = true;
  const ready = once(v, "loadeddata"); v.src = url; await ready; const seconds = v.duration;
  const jump = async (to) => { if (Math.abs(v.currentTime - to) > .001) { const there = once(v, "seeked"); v.currentTime = to; await there; } return v; };
  const run = v.requestVideoFrameCallback ? playThrough(v) : null;
  return { seconds, async at(t) { const to = Math.min(t % seconds, Math.max(0, seconds - .04)); return (run && await run.at(to)) || jump(to); }, close() { run?.close(); v.pause(); v.removeAttribute("src"); v.load(); } };
}
/* Jumping to every single frame is slow, so the film plays and its frames are kept as they come, a few ahead. at(t) is null once playing doesn't work (a covered window stops it); then every frame is jumped to. */
function playThrough(v) {
  const AHEAD = 10; let kept = [], now = null, before = -1, broken = false, over = false, wake = () => {}, asked = false;
  /* drawn, not createImageBitmap(v): that one breaks films a phone stores sideways (every upright iPhone clip) */
  const f = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight)), cv = new OffscreenCanvas(Math.round(v.videoWidth * f), Math.round(v.videoHeight * f)), cx = cv.getContext("2d", { alpha: false });
  const grab = () => { cx.drawImage(v, 0, 0, cv.width, cv.height); return cv.transferToImageBitmap(); };
  const ask = () => { if (asked || broken) return; asked = true; v.requestVideoFrameCallback(take); };
  const take = (_, m) => { asked = false; let pic; try { pic = grab(); } catch (e) { broken = true; wake(); return; } if (broken) pic.close(); else { kept.push({ t: m.mediaTime, pic }); if (kept.length >= AHEAD) v.pause(); } ask(); wake(); };
  const go = () => { ask(); if (v.paused && !over) v.play().catch(() => { broken = true; wake(); }); };
  v.playbackRate = .6; v.addEventListener("ended", () => { over = true; wake(); });
  const news = () => new Promise((res) => { const t = setTimeout(() => { broken = true; res(); }, 2500); wake = () => { clearTimeout(t); wake = () => {}; res(); }; });
  const drop = () => { for (const k of kept) k.pic.close(); kept = []; now?.pic.close(); now = null; };
  return {
    async at(t) {
      if (broken) return null;
      if (t < before) { drop(); over = false; v.pause(); const there = once(v, "seeked"); v.currentTime = 0; await there; }
      before = t;
      for (;;) {
        while (kept.length && kept[0].t <= t + .008) { now?.pic.close(); now = kept.shift(); }
        if (now && (kept.length || over)) { if (kept.length < 4) go(); return now.pic; }
        if (!now && kept.length) return kept[0].pic;
        if (over) return null;
        go(); await news(); if (broken) { drop(); v.pause(); return null; }
      }
    },
    close() { broken = true; drop(); },
  };
}

/** A sound file, or the sound inside a film, as two clean channels. null when there is none. */
export async function openSound(url) {
  const c = new OfflineAudioContext(2, 1, RATE);
  try { const b = await c.decodeAudioData(await (await fetch(url)).arrayBuffer()); return b.length ? b : null; } catch (e) { return null; }
}
async function fitSound(buffer, seconds) {
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), src = c.createBufferSource(), vol = c.createGain(); src.buffer = buffer; src.connect(vol).connect(c.destination);
  /* cut short, it ends softly instead of with a click */
  if (buffer.duration > seconds) { vol.gain.setValueAtTime(1, Math.max(0, seconds - .6)); vol.gain.linearRampToValueAtTime(0, seconds); }
  src.start(); return c.startRendering();
}

async function videoSetup(width, height, fps) {
  const bitrate = Math.round(Math.min(width * height / (1920 * 1080), 1) * 8e6 + 2e6);
  for (const hardwareAcceleration of ["no-preference", "prefer-software"]) for (const codec of ["avc1.640034", "avc1.640028", "avc1.4d0034", "avc1.42003e"]) {
    const config = { codec, width, height, framerate: fps, bitrate, hardwareAcceleration, latencyMode: "quality" };
    if ((await VideoEncoder.isConfigSupported(config).catch(() => ({}))).supported) return config;
  }
  throw new Error("This computer can't make MP4 films.");
}

/** paint(ctx, t) draws second t. Returns { bytes, silent }: silent is true when there was sound but it could not be written. */
export async function makeFilm({ width, height, seconds, paint, sound = null, fps = FPS, progress = () => {} }) {
  if (typeof VideoEncoder === "undefined") throw new Error("This app can't make films yet.");
  const n = Math.max(1, Math.round(seconds * fps)), config = await videoSetup(width, height, fps), aac = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 160000 };
  const can = sound && typeof AudioEncoder !== "undefined" && (await AudioEncoder.isConfigSupported(aac).catch(() => ({}))).supported;
  const target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: "avc", width, height, frameRate: fps }, ...(can ? { audio: { codec: "aac", sampleRate: RATE, numberOfChannels: 2 } } : {}), fastStart: "in-memory", firstTimestampBehavior: "offset" });
  let broke = null; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => { broke = e; } }); enc.configure(config);
  const cv = document.createElement("canvas"); cv.width = width; cv.height = height; const ctx = cv.getContext("2d", { alpha: false, willReadFrequently: true });
  try {
    for (let i = 0; i < n; i++) {
      await paint(ctx, i / fps); if (broke) throw broke;
      const f = new VideoFrame(cv, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % fps === 0 }); f.close();
      while (enc.encodeQueueSize > 5) await pause();
      if (i % 10 === 0) { progress(i / n); await pause(); }
    }
    await enc.flush(); if (broke) throw broke;
    if (can) {
      const b = await fitSound(sound, n / fps), a = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => { broke = e; } }), L = b.getChannelData(0), R = b.getChannelData(1), step = 4800; a.configure(aac);
      for (let i = 0; i < b.length; i += step) { const len = Math.min(step, b.length - i), d = new Float32Array(len * 2); d.set(L.subarray(i, i + len)); d.set(R.subarray(i, i + len), len); const x = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); a.encode(x); x.close(); }
      await a.flush(); a.close(); if (broke) throw broke;
    }
    mux.finalize(); progress(1); return { bytes: new Uint8Array(target.buffer), silent: !!sound && !can };
  } finally { if (enc.state !== "closed") enc.close(); }
}
