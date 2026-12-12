/* ig-post as a film: a page with a moving photo, a sound or a fading label. Browser only. Two still drawings (label there, label gone) are all it needs; whatever moves is painted into its place on top. */
import { awayAt, fadeLength, zoomAt } from "./renderer.js";
import { LONGEST, makeFilm, openReel, openSound } from "../_film/film.js";

/** How long a page's film is: its longest film, else its sound, else one round of the fade or the zoom. GIFs go round whole, for at least four seconds. */
export function filmLength({ reels = [], sound = 0, fade = 0, zoom = 0 }) {
  fade = Math.max(fade, zoom);
  const films = reels.filter((r) => !r.gif).map((r) => r.seconds), loops = reels.filter((r) => r.gif).map((r) => r.seconds), least = Math.max(4, fade);
  const want = films.length ? Math.max(...films) : sound ? Math.max(sound, fade) : loops.length ? Math.max(...loops) * Math.max(1, Math.ceil(least / Math.max(...loops) - .001)) : fade;
  return { seconds: Math.min(LONGEST, want), cut: want > LONGEST + .5 };
}
/** page: what drawPage gave. there, gone: the two stills (gone only when the label fades). urlOf(media): an address for its file. */
export async function filmPage({ page, there, gone, urlOf, soundUrl, progress }) {
  const moving = page.slots.filter((s) => s.media.video || s.media.gif), reels = [];
  let zooming = [];
  try {
    for (const s of moving) { const r = await openReel(urlOf(s.media), s.media.gif); reels.push({ ...r, gif: !!s.media.gif, slot: s, clip: new Path2D(s.clip), whole: new Path2D(s.whole) }); }
    for (const s of page.slots.filter((x) => x.zoom)) { const pic = new Image(); pic.src = s.media.img; await pic.decode(); zooming.push({ pic, slot: s, clip: new Path2D(s.clip), whole: new Path2D(s.whole) }); }
    let sound = soundUrl ? await openSound(soundUrl) : null; const unheard = !!soundUrl && !sound;
    if (!soundUrl) for (const s of moving) if (s.media.video && !sound) sound = await openSound(urlOf(s.media));
    const fade = gone ? page.look.fade : null, { seconds, cut } = filmLength({ reels, sound: sound ? sound.duration : 0, fade: fade ? fadeLength(fade) : 0, zoom: zooming.length ? page.look.zoom.take : 0 });
    const fill = (ctx, pic, r, path, z = 1) => {
      const { at, into } = r.slot, w = pic.videoWidth || pic.naturalWidth || pic.width, h = pic.videoHeight || pic.naturalHeight || pic.height, k = z * Math.max(into.w / w, into.h / h), dw = w * k, dh = h * k;
      ctx.save(); ctx.translate(at.x, at.y); ctx.clip(path); ctx.translate(-at.x, -at.y); ctx.beginPath(); ctx.rect(into.x, into.y, into.w, into.h); ctx.clip(); ctx.drawImage(pic, into.x + (into.w - dw) / 2, into.y + (into.h - dh) / 2, dw, dh); ctx.restore();
    };
    const film = await makeFilm({ width: there.width, height: there.height, seconds, sound, progress, async paint(ctx, t) {
      const a = fade ? awayAt(t, fade, seconds) : 0, pics = []; for (const r of reels) pics.push(await r.at(t));
      const all = (path) => { reels.forEach((r, i) => fill(ctx, pics[i], r, r[path])); for (const r of zooming) fill(ctx, r.pic, r, r[path], zoomAt(t, r.slot.zoom, page.look.zoom.far, seconds)); };
      ctx.globalAlpha = 1; ctx.drawImage(there, 0, 0); all("clip");
      if (a > 0) { ctx.globalAlpha = a; ctx.drawImage(gone, 0, 0); all("whole"); ctx.globalAlpha = 1; }
    } });
    return { ...film, seconds, cut, unheard };
  } finally { for (const r of reels) r.close(); }
}
