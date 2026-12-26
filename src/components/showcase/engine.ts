'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

/* ---- tunables ---- */
/** Scroll-linked chapters only when motion is welcome and the viewport is tall enough to pin. */
const LIVE_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 540px)';
/** Time constant (s) that softens the scroll link — 0 would be rigid. */
const SMOOTH = 0.13;
/** A scene is built this far before it is seen and released this far after. */
const KEEP = '90% 0px 90% 0px';

/** What a chapter draws. `frame` returns true while it keeps moving on its own (wind, drift). */
export type Scene = {
  frame: (p: number, now: number, dt: number) => boolean | void;
  resize?: () => void;
  dispose: () => void;
};
export type LoadScene = (stage: HTMLElement) => Promise<Scene> | Scene;

function subscribeLive(cb: () => void) {
  const mq = window.matchMedia(LIVE_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const liveNow = () => typeof IntersectionObserver !== 'undefined' && window.matchMedia(LIVE_QUERY).matches;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** 0 before `a`, 1 after `b`, linear between. */
export const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth in and out (no overshoot). */
export const ease = (t: number) => t * t * (3 - 2 * t);
/** `span` + `ease`. */
export const glide = (v: number, a: number, b: number) => ease(span(v, a, b));

/**
 * Drives one pinned chapter: measures scroll progress over the track, eases it, tells React which
 * beat is on, and runs the scene only while the chapter is on screen. The scene (and its GPU
 * memory) exists only near the viewport. If it cannot be built, the chapter falls back to its
 * static layout, which is also what the server, no-JS and reduced motion get. A new `skin` (the
 * high-contrast palette) rebuilds it, because scenes read their colours once.
 */
export function useChapter(track: RefObject<HTMLElement | null>, stage: RefObject<HTMLElement | null>, cuts: readonly number[], load: LoadScene, skin: string) {
  const supported = useSyncExternalStore(subscribeLive, liveNow, () => false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const live = supported && !failed;
  const args = useRef({ cuts, load });

  useEffect(() => {
    const el = track.current;
    const st = stage.current;
    if (!live || !el || !st) return;
    const { cuts, load } = args.current;

    let scene: Scene | null = null;
    let wanted = false;
    let visible = false;
    let raf = 0;
    let last = 0;
    let p = 0;
    let target = 0;
    let beat = -1;
    let dead = false;
    let job = 0;

    const progress = () => {
      const r = el.getBoundingClientRect();
      const range = r.height - window.innerHeight;
      return range > 0 ? clamp01(-r.top / range) : 0;
    };
    const tellBeat = () => {
      let b = 0;
      for (let i = 0; i < cuts.length; i++) if (p >= cuts[i]) b = i;
      if (b !== beat) {
        beat = b;
        setActive(b);
      }
    };
    const tick = (now: number) => {
      raf = 0;
      if (!visible) return;
      target = progress();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      p += (target - p) * (1 - Math.exp(-dt / SMOOTH));
      if (Math.abs(target - p) < 0.0003) p = target;
      tellBeat();
      const alive = scene?.frame(p, now / 1000, dt);
      if (alive || p !== target) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const kick = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    const resize = () => {
      scene?.resize?.();
      kick();
    };
    const drop = () => {
      scene?.dispose();
      scene = null;
      setReady(false);
    };

    const build = async () => {
      const mine = ++job;
      try {
        const s = await load(st);
        if (dead || !wanted || mine !== job) return s.dispose(); // left, or a newer build took over
        scene = s;
        s.resize?.();
        p = target = progress();
        s.frame(p, performance.now() / 1000, 0);
        setReady(true);
        kick();
      } catch (err) {
        if (process.env.NODE_ENV !== 'production') console.warn('Showcase scene unavailable', err);
        if (!dead) setFailed(true);
      }
    };

    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting === wanted) return;
        wanted = e.isIntersecting;
        if (wanted) void build();
        else drop();
      },
      { rootMargin: KEEP },
    );
    const seen = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) {
        p = target = progress(); // no catch-up slide when entering from a jump link
        kick();
      }
      if (!visible) stop();
    });
    near.observe(el);
    seen.observe(el);
    const onHidden = () => (document.hidden ? stop() : kick());
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      dead = true;
      stop();
      near.disconnect();
      seen.disconnect();
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onHidden);
      drop();
    };
  }, [live, track, stage, skin]);

  return { live, active, ready };
}
