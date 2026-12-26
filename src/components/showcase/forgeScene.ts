import { clamp01, ease, glide, lerp, span, type Scene } from './engine';

/* ---- the material ---- */
const FRAMES = 57;
const FW = 1280;
const FH = 720;
/** Where the uploaded photo sits inside the studio screenshot (1440 × 900 css px). */
const SLOT = { x: 202, y: 566, w: 280, h: 157.5 };

/* ---- tunables: progress marks ---- */
const FILM = [0, 0.25] as const; // the product film, one frame per step of scroll
const LAND = [0.24, 0.35] as const; // the film shrinks into the upload box
const STEPS = [0.42, 0.49, 0.56, 0.645] as const; // the next screen takes the front
const TURN = [0.74, 0.86] as const; // the admin panel comes and opens up

const el = <T extends HTMLElement>(root: HTMLElement, sel: string): T => {
  const n = root.querySelector<T>(sel);
  if (!n) throw new Error(sel);
  return n;
};

/** LandingForge: a scroll-driven product film that lands inside the real app, then its admin panel in layers. */
export async function createForge(stage: HTMLElement): Promise<Scene> {
  const canvas = el<HTMLCanvasElement>(stage, 'canvas[data-film]');
  const deck = el(stage, '[data-deck]');
  const panes = Array.from(deck.querySelectorAll<HTMLElement>('[data-pane]'));
  const shade = panes.map((p) => el(p, '[data-shade]'));
  const ui = el(panes[0], '[data-ui]');
  const stack = el(stage, '[data-stack]');
  const plates = Array.from(stack.querySelectorAll<HTMLElement>('[data-plate]'));
  const tags = Array.from(stage.querySelectorAll<HTMLElement>('[data-tag]'));
  const palette = el(stage, '[data-palette]');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2d context');
  canvas.width = FW;
  canvas.height = FH;

  /* ---- film frames: every fourth first, so any scroll position has something close to show ---- */
  const film: (HTMLImageElement | null)[] = Array(FRAMES).fill(null);
  let dead = false;
  let drawn = -1;
  const loadFrame = async (i: number) => {
    const im = new Image();
    im.src = `/show/lf/film/${String(i).padStart(2, '0')}.webp`;
    await im.decode(); // off the main path: the first paint must not stall a scroll
    film[i] = im;
    drawn = -1;
  };
  await loadFrame(0);
  void (async () => {
    const order = [4, 2, 1].flatMap((n) => Array.from({ length: FRAMES }, (_, i) => i).filter((i) => i % n === 0));
    const queue = [...new Set(order)];
    const worker = async () => {
      while (queue.length && !dead) {
        const i = queue.shift() as number;
        if (!film[i]) await loadFrame(i).catch(() => {});
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  })();
  const nearest = (i: number) => {
    for (let d = 0; d < FRAMES; d++) {
      const a = film[i - d] ?? film[i + d];
      if (a) return a;
    }
    return null;
  };
  /** Draws between two frames, so slow scrolling stays fluid. */
  const paint = (f: number) => {
    const key = Math.round(f * 20) / 20;
    if (key === drawn) return;
    drawn = key;
    const i = Math.min(FRAMES - 1, Math.floor(f));
    const a = nearest(i);
    if (!a) return;
    ctx.globalAlpha = 1;
    ctx.drawImage(a, 0, 0, FW, FH);
    const b = film[Math.min(FRAMES - 1, i + 1)];
    if (b && f > i) {
      ctx.globalAlpha = f - i;
      ctx.drawImage(b, 0, 0, FW, FH);
    }
  };

  let vw = 0;
  let vh = 0;
  let dw = 0; // deck width
  let cx = 0; // deck centre
  let cy = 0;
  let portrait = false;
  const layout = () => {
    vw = stage.clientWidth;
    vh = stage.clientHeight;
    portrait = vw < 768 || vw < vh;
    dw = portrait ? Math.min(vw * 1.04, vh * 0.72) : Math.min(vw * 0.6, 1120, (vh - 230) * 1.6);
    cx = portrait ? vw * 0.5 : vw * 0.655;
    cy = portrait ? vh * 0.35 : vh * 0.54;
    const dh = dw / 1.6;
    for (const n of [deck, stack]) {
      n.style.width = `${dw}px`;
      n.style.height = `${dh}px`;
      n.style.left = `${cx - dw / 2}px`;
      n.style.top = `${cy - dh / 2}px`;
    }
    drawn = -1;
  };

  const frame = (p: number): void => {
    /* film */
    paint(ease(span(p, FILM[0], FILM[1])) * (FRAMES - 1));
    const land = glide(p, LAND[0], LAND[1]);
    const u = dw / 1440;
    const sw = SLOT.w * u;
    const sh = SLOT.h * u;
    const k0 = Math.max(vw / sw, vh / sh) * (portrait ? 1 : 1.24);
    // From "covers the screen" to "sits in the upload box"; the scale travels evenly in log space.
    const k = Math.exp(lerp(Math.log(k0), 0, land));
    const sx = cx - dw / 2 + (SLOT.x + SLOT.w / 2) * u;
    const sy = cy - dw / 3.2 + (SLOT.y + SLOT.h / 2) * u;
    const w = k0 === 1 ? 1 : (k - 1) / (k0 - 1);
    // On a phone the first frames hold the bottle left of centre: slide it in.
    const dx = (vw * (portrait ? 0.5 + 0.15 * (1 - span(p, 0, 0.11)) : 0.6) - sx) * w;
    const dy = (vh * (portrait ? 0.38 : 0.5) - sy) * w;
    canvas.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${k.toFixed(4)})`;
    ui.style.opacity = glide(p, LAND[0] + 0.05, LAND[1]).toFixed(3);

    /* deck of app screens */
    const tilt = glide(p, LAND[1] - 0.03, LAND[1] + 0.06);
    const sway = Math.sin(p * 21) * 2.2;
    const away = glide(p, TURN[0], TURN[0] + 0.05);
    deck.style.transform = `rotateX(${(4 * tilt).toFixed(2)}deg) rotateY(${((portrait ? -7 : -15) * tilt + sway * tilt).toFixed(2)}deg)`;
    deck.style.opacity = (1 - away).toFixed(3);
    deck.style.visibility = away >= 1 ? 'hidden' : 'visible';
    let at = 0; // position in the deck: 0 = first screen in front, 1 = second…
    for (const s of STEPS) at += glide(p, s - 0.028, s + 0.028);
    panes.forEach((pane, i) => {
      const d = i - at; // 0 front, >0 waiting behind, <0 leaving
      const out = clamp01(-d);
      const back = Math.max(0, d);
      const seen = i === 0 ? 1 : tilt;
      pane.style.transform =
        d < 0
          ? `translate3d(${(-out * 34).toFixed(2)}%, ${(out * 7).toFixed(2)}%, ${(out * 260).toFixed(1)}px) rotateY(${(-out * 24).toFixed(2)}deg)`
          : `translate3d(${(back * 5.5).toFixed(2)}%, ${(-back * 5).toFixed(2)}%, ${(-back * 150).toFixed(1)}px)`;
      const o = d < 0 ? 1 - ease(clamp01((out - 0.15) / 0.85)) : clamp01(3.4 - back);
      pane.style.opacity = (o * seen).toFixed(3);
      pane.style.visibility = o * seen <= 0.002 ? 'hidden' : 'visible';
      shade[i].style.opacity = clamp01(back * 0.42).toFixed(3);
    });

    /* the palette the app picked, along the bottom of the stage */
    const pal = glide(p, STEPS[1] - 0.02, STEPS[1] + 0.05) * (1 - glide(p, TURN[0] - 0.02, TURN[0] + 0.03));
    palette.style.transform = `scaleX(${pal.toFixed(4)})`;

    /* admin panel: arrives flat, tilts into the drawing's angle and separates */
    const come = glide(p, TURN[0], TURN[0] + 0.05);
    const iso = glide(p, TURN[0] + 0.045, TURN[1]);
    const open = glide(p, TURN[0] + 0.07, TURN[1] + 0.05);
    const spin = lerp(0, 4, span(p, TURN[1], 1));
    stack.style.opacity = come.toFixed(3);
    stack.style.visibility = come <= 0 ? 'hidden' : 'visible';
    stack.style.transform = `translate(${(portrait ? -15 * iso : 0).toFixed(2)}%, ${lerp(0, portrait ? 4 : 0, iso).toFixed(2)}%) scale(${lerp(lerp(0.94, 1, come), portrait ? 0.5 : 0.58, iso).toFixed(4)}) rotateX(${lerp(4, 56, iso).toFixed(2)}deg) rotateY(${lerp(-15, 0, iso).toFixed(2)}deg) rotateZ(${(-34 * iso - spin).toFixed(2)}deg)`;
    const gap = dw * (portrait ? 0.2 : 0.185);
    const mid = (plates.length - 1) / 2;
    plates.forEach((plate, i) => {
      const lift = (mid - i) * gap * open;
      plate.style.transform = `translate3d(0, 0, ${lift.toFixed(1)}px)`;
      plate.style.opacity = (i === 0 ? 1 : clamp01(open * 5)).toFixed(3);
    });

    /* labels follow the right corner of each plate */
    const label = glide(p, TURN[1] - 0.01, TURN[1] + 0.06);
    if (label > 0) {
      const box = stage.getBoundingClientRect();
      const spots = plates.map((plate) => (plate.lastElementChild as HTMLElement).getBoundingClientRect());
      tags.forEach((tag, i) => {
        tag.style.transform = `translate(${(spots[i].left - box.left).toFixed(1)}px, ${(spots[i].top - box.top).toFixed(1)}px)`;
      });
    }
    tags.forEach((tag, i) => {
      tag.style.opacity = clamp01(label * 2.4 - i * 0.28).toFixed(3);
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
