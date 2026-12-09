import { useEffect, type RefObject } from 'react';
import { COLS, LANES, RUN } from './boards';

/** Where the suite run starts and how fast it travels, as the numbers wall.css turns into per-board delays. */
export type Wave = { w0: number; ws: number };

/**
 * Plans one suite run. Every board gets a delay from its column and lane (see `--d` in wall.css);
 * this finds where the wave has to start so that, wherever the drift is right now, it enters at the
 * panel's upper-right corner (the lit side, away from the copy) and leaves at the lower-left in
 * `RUN.sweep` seconds, so the run lands on the headline. Reads layout once per run, never per frame.
 */
export function planWave(vis: HTMLElement, track: HTMLElement): Wave {
  const first = track.children[0] as HTMLElement | undefined;
  const next = track.children[LANES] as HTMLElement | undefined;
  if (!first || !next) return { w0: 0, ws: RUN.sweep / COLS };

  const u = next.offsetLeft - first.offsetLeft; // board + gap
  const half = first.offsetWidth / 2;
  const p = COLS * u; // one set, the distance the track drifts per loop
  const drift = track.getAnimations().find((a) => (a as CSSAnimation).animationName === 'wall-drift');
  const phase = drift?.effect?.getComputedTiming().progress ?? 0;
  const tx = p * (Number(phase) - 1); // the track runs from one set behind (-p) to rest (0)

  // The panel's corners in the turned field (x along a lane's columns, y across lanes), scored the
  // way a board is: x + skew * y. The extremes are where the wave starts and ends.
  const hw = vis.offsetWidth / 2;
  const hh = vis.offsetHeight / 2;
  const score = ([sx, sy]: number[]) => (sx - sy + RUN.skew * (sx + sy)) / Math.SQRT2;
  const corners = [score([-hw, -hh]), score([hw, -hh]), score([-hw, hh]), score([hw, hh])];
  const lo = Math.min(...corners);
  const hi = Math.max(...corners);

  // A board's own score, in columns, is c + skew * l + o. The wave runs from the highest score to the lowest,
  // so the time per column is negative.
  const o = (half + tx - p / 2 + RUN.skew * (half - track.offsetHeight / 2)) / u;
  return { w0: hi / u - o, ws: -RUN.sweep / ((hi - lo) / u) };
}

/**
 * A soft light that follows a fine pointer over the wall. One overlay carries it: the pointer is
 * written to --mx / --my on that element (rAF-throttled, no layout reads while moving) and CSS does
 * the rest. Coarse pointers never get it.
 */
export function useSpotlight(panel: RefObject<HTMLElement | null>, vis: RefObject<HTMLElement | null>, lens: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = panel.current;
    const area = vis.current;
    const light = lens.current;
    if (!host || !area || !light || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let frame = 0;
    let x = 0;
    let y = 0;
    let rect: DOMRect | null = null; // measured when the pointer arrives, and again only after a scroll or resize

    const paint = () => {
      frame = 0;
      light.style.setProperty('--mx', `${x}px`);
      light.style.setProperty('--my', `${y}px`);
    };
    const stale = () => { rect = null; };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      rect ??= area.getBoundingClientRect();
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      // Place the light on arrival without gliding from where it was last (data-snap switches the easing off for two frames).
      rect = area.getBoundingClientRect();
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
      paint();
      host.setAttribute('data-snap', '');
      host.setAttribute('data-spot', '');
      requestAnimationFrame(() => requestAnimationFrame(() => host.removeAttribute('data-snap')));
    };
    const leave = () => host.removeAttribute('data-spot');

    host.addEventListener('pointerenter', enter);
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', stale, { passive: true });
    window.addEventListener('resize', stale);
    return () => {
      host.removeEventListener('pointerenter', enter);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      window.removeEventListener('scroll', stale);
      window.removeEventListener('resize', stale);
      if (frame) cancelAnimationFrame(frame);
      host.removeAttribute('data-spot');
      host.removeAttribute('data-snap');
    };
  }, [panel, vis, lens]);
}
