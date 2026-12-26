import { CAPTIONS, CUT_END, FRAME_AT, SHOTS } from './cutData';
import { clamp01, ease, glide, lerp, span, type Scene } from './engine';

/* ---- tunables ---- */
/** The edit plays between these two marks; what follows is about ads. */
export const PLAY = [0.015, 0.7] as const;
const SPLIT = [0.7, 0.82] as const; // one video becomes five versions
const RULES = [0.8, 0.95] as const; // the reading table appears line by line
const COPY = 262; // px kept for the text at the bottom of a phone
const HOOK = [0.05, 4.05] as const; // seconds the opening line stays on screen

const el = <T extends HTMLElement>(root: HTMLElement, sel: string): T => {
  const n = root.querySelector<T>(sel);
  if (!n) throw new Error(sel);
  return n;
};
export const still = (i: number) => `/show/cut/${String(i).padStart(3, '0')}.webp`;

/** An editing table: the scroll is the playhead of a real cut. */
export async function createCut(stage: HTMLElement): Promise<Scene> {
  const monitor = el(stage, '[data-monitor]');
  const canvas = el<HTMLCanvasElement>(monitor, 'canvas');
  const cap = el(monitor, '[data-cap]');
  const hook = el(monitor, '[data-hook]');
  const code = el(stage, '[data-code]');
  const table = el(stage, '[data-timeline]');
  const reel = el(table, '[data-reel]');
  const clips = Array.from(reel.querySelectorAll<HTMLElement>('[data-clip]'));
  const takes = Array.from(stage.querySelectorAll<HTMLElement>('[data-take]'));
  const rules = el(stage, '[data-rules]');
  const rows = Array.from(rules.querySelectorAll<HTMLElement>('[data-row]'));
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2d context');
  canvas.width = 432;
  canvas.height = 768;

  const N = FRAME_AT.length;
  const film: (HTMLImageElement | null)[] = Array(N).fill(null);
  let dead = false;
  let shown = -1;
  const loadFrame = async (i: number) => {
    const im = new Image();
    im.src = still(i);
    await im.decode();
    film[i] = im;
    shown = -1;
  };
  await loadFrame(0);
  void (async () => {
    // The first still of every shot, then the rest: a cut must never show the previous shot.
    const heads = SHOTS.map(([s]) => FRAME_AT.findIndex((t) => t >= s - 0.01)).filter((i) => i >= 0);
    const queue = [...new Set([...heads, ...FRAME_AT.map((_, i) => i)])];
    const worker = async () => {
      while (queue.length && !dead) {
        const i = queue.shift() as number;
        if (!film[i]) await loadFrame(i).catch(() => {});
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  })();

  /** Until a still arrives, the closest earlier one stands in: the monitor is never blank. */
  const near = (i: number) => {
    for (let k = i; k >= 0; k--) if (film[k]) return film[k];
    return null;
  };

  let vw = 0;
  let vh = 0;
  let portrait = false;
  let mw = 0;
  let mh = 0;
  let mx = 0; // monitor centre
  let my = 0;
  let sec = 0; // px per second on the timeline
  const layout = () => {
    vw = stage.clientWidth;
    vh = stage.clientHeight;
    portrait = vw < 768 || vw < vh;
    const strip = table.offsetHeight;
    const top = portrait ? 104 : 168;
    const bottom = portrait ? vh - COPY - strip - 8 : vh - strip - 62;
    mh = Math.max(180, Math.min(bottom - top, 600));
    mw = (mh * 9) / 16;
    mx = portrait ? vw / 2 : vw * 0.68;
    my = top + mh / 2;
    sec = portrait ? 30 : 48;
    stage.style.setProperty('--sec', `${sec}px`);
    stage.style.setProperty('--head', `${mx}px`);
    table.style.top = portrait ? `${top + mh + 8}px` : '';
    for (const n of [monitor, ...takes]) {
      n.style.width = `${mw}px`;
      n.style.height = `${mh}px`;
      n.style.left = `${mx - mw / 2}px`;
      n.style.top = `${my - mh / 2}px`;
    }
    rules.style.top = portrait ? `${top + mh * (0.32 + Math.min(0.5, (vw * 0.176) / mw) / 2) + 20}px` : '';
    shown = -1;
  };

  let capShown = -2;
  const frame = (p: number): void => {
    const t = span(p, PLAY[0], PLAY[1]) * (CUT_END - 0.05);
    let f = 0;
    while (f < N - 1 && FRAME_AT[f + 1] <= t) f++;
    if (f !== shown) {
      const im = near(f);
      if (im) {
        ctx.drawImage(im, 0, 0, 432, 768);
        shown = f;
      }
    }
    const c = CAPTIONS.findIndex(([a, b]) => t >= a && t < b);
    if (c !== capShown) {
      capShown = c;
      cap.textContent = c < 0 ? '' : CAPTIONS[c][2];
    }
    const split = glide(p, SPLIT[0], SPLIT[1]);
    hook.style.opacity = (span(t, HOOK[0], HOOK[0] + 0.25) * (1 - span(t, HOOK[1] - 0.25, HOOK[1]))).toFixed(2);
    cap.style.opacity = (1 - clamp01(split * 4)).toFixed(2);
    const s = Math.floor(t);
    code.textContent = `00:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(Math.floor((t % 1) * 30)).padStart(2, '0')}`;

    // The timeline slides under a fixed playhead.
    reel.style.transform = `translate3d(${(-t * sec).toFixed(1)}px, 0, 0)`;
    clips.forEach((n, i) => n.toggleAttribute('data-on', t >= SHOTS[i][0] && t < SHOTS[i][0] + SHOTS[i][1]));
    table.style.opacity = (1 - clamp01(split * 1.8)).toFixed(3);
    table.style.transform = `translate3d(0, ${(split * 60).toFixed(1)}px, 0)`;
    table.style.visibility = split >= 0.6 ? 'hidden' : 'visible';

    // One cut, five openings: the versions fan out from behind the monitor.
    const all = [monitor, ...takes];
    const k = Math.min(portrait ? 0.5 : 0.56, (vw * (portrait ? 0.176 : 0.098)) / mw);
    const step = mw * k * 1.07;
    const slots = [0, -1, 1, -2, 2];
    all.forEach((n, i) => {
      const q = ease(clamp01(split * 1.5 - i * 0.12));
      const u = slots[i];
      const y = lerp(0, portrait ? -mh * 0.2 : -mh * 0.17 + Math.abs(u) * mh * 0.02, q);
      n.style.transform = `translate3d(${(u * step * q).toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${lerp(1, k, q).toFixed(4)}) rotate(${(u * 0.8 * q).toFixed(2)}deg)`;
      if (i) n.style.opacity = clamp01(q * 3).toFixed(2);
    });
    code.style.opacity = (1 - clamp01(split * 4)).toFixed(2);

    const r = span(p, RULES[0], RULES[1]);
    rules.style.visibility = r > 0 ? 'visible' : 'hidden';
    rows.forEach((n, i) => {
      const q = ease(clamp01(r * rows.length - i));
      n.style.opacity = q.toFixed(3);
      n.style.transform = `translate3d(0, ${((1 - q) * 18).toFixed(1)}px, 0)`;
    });
  };

  layout();
  return {
    frame,
    resize: layout,
    dispose: () => {
      dead = true;
      film.fill(null);
    },
  };
}
