'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type AnimationEvent, type CSSProperties } from 'react';
import { useSite, type Lang } from '@/components/site/SiteProvider';
import { useReducedMotion } from '@/components/gallery/hooks';
import { BOARDS, COLS, GROUP_STATS, LANES, RUN, T, TOTAL_PROJECTS, TOTAL_TOOLS, WALL_GROUPS, nameScale } from './skillswall/boards';
import { planWave, useSpotlight, type Wave } from './skillswall/motion';

/** idle: not run yet (boards dim) · run: the wave is crossing · done: every check has passed. */
type Suite = 'idle' | 'run' | 'done';
/** Ten steps, so the first run can wait until about half of the wall is on screen. */
const STEPS = Array.from({ length: 11 }, (_, i) => i / 10);

function subscribeVisibility(cb: () => void) {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
}
/** False while the browser tab is in the background. */
function useTabVisible(): boolean {
  return useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
}

function ArrowDown() {
  return (
    <svg className="wall-arrow" width="12" height="12" viewBox="0 0 10 10" fill="none" aria-hidden="true" focusable="false">
      <path d="M5 1.5v7M1.75 5.5 5 8.75 8.25 5.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}

function PauseIcon({ paused }: { paused: boolean }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true" focusable="false">
      {paused ? <path d="M2 1l7 4-7 4z" /> : <path d="M1.5 1h2.5v8H1.5zM6 1h2.5v8H6z" />}
    </svg>
  );
}

function ReplayIcon() {
  return (
    <svg className="wall-redo" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false">
      <path d="M10.25 6A4.25 4.25 0 1 1 8.7 2.7M9.6 .9v2.5H7.1" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}

function PassMark() {
  return (
    <svg className="wall-ok" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M3.5 8.5l3 3 6-7" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}

/**
 * One set of boards, repeated once so the drift can loop by exactly one set. Each board carries its
 * column (--c, across both sets) and lane (--l) so CSS can time the suite run from its position, and
 * its filter state (hit / dim) so a group can be spotlighted.
 */
function renderBoards(lang: Lang, filter: number) {
  const t = T[lang];
  const set = (copy: number) =>
    BOARDS.map((b, i) => {
      const name = b.total ? `${TOTAL_TOOLS} ${t.tools}` : b.name;
      const style = {
        '--n': b.n,
        '--s': nameScale(name),
        '--c': copy * COLS + Math.floor(i / LANES),
        '--l': i % LANES,
        '--j': ((i * 7 + copy * 5) % 9) * 16,
      } as CSSProperties;
      const state = filter < 0 ? undefined : b.gi === filter ? 'hit' : 'dim';
      return (
        <div key={`${copy}-${b.key}`} className={`wall-b t${b.tone}${b.total ? ' is-total' : ''}`} style={style} data-s={state}>
          <span className="wall-g">{b.total ? t.total : t.group(b.group)}</span>
          <span className="wall-n">{name}</span>
          <span className="wall-c">
            {t.projects(b.n)}
            <span className="wall-t"><b /></span>
          </span>
          <span className="wall-k" />
        </div>
      );
    });
  return [...set(0), ...set(1)];
}

/**
 * Diagonal skills wall: an oversized grid of square "boards", one per technology, turned -45deg
 * and drifting along the diagonal behind a left-heavy scrim. The drift is a transform-only CSS
 * animation; this component only decides when it may run (on screen, tab visible, not paused,
 * motion allowed).
 *
 * The wall is also a live test run of the skills: boards start unrun, and the first time the
 * section is on screen a wave crosses them (CSS animations timed from each board's position)
 * while a counter ticks to the total. A chip row spotlights one group; a soft light follows a fine
 * pointer. Pause holds all of it; reduced motion shows the finished run at once.
 */
export default function SkillsWall() {
  const { lang } = useSite();
  const t = T[lang];
  const rootRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const visRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [suite, setSuite] = useState<Suite>('idle');
  const [wave, setWave] = useState<Wave | null>(null);
  const [filter, setFilter] = useState(-1);
  const tabVisible = useTabVisible();
  const reduce = useReducedMotion();
  const running = !paused && inView && tabVisible && !reduce;
  const phase: Suite = reduce ? 'done' : suite;

  const startRun = useCallback(() => {
    const vis = visRef.current;
    const track = trackRef.current;
    if (!vis || !track) return;
    setWave(planWave(vis, track));
    setSuite('run');
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting);
        // The first run waits until half the section (or most of a short window) is on screen, then never starts again by itself.
        const box = e.boundingClientRect;
        const seen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
        if (!started.current && e.isIntersecting && seen >= Math.min(box.height * 0.5, window.innerHeight * 0.7)) {
          started.current = true;
          startRun();
        }
      },
      { rootMargin: '80px 0px', threshold: STEPS },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [startRun]);

  useSpotlight(panelRef, visRef, lensRef);

  const boards = useMemo(() => renderBoards(lang, filter), [lang, filter]);

  const replay = () => {
    if (phase === 'run') return;
    setPaused(false);
    setFilter(-1);
    startRun();
  };
  const counted = (e: AnimationEvent) => {
    if (e.target === e.currentTarget) setSuite('done');
  };

  const picked = filter >= 0 ? GROUP_STATS[filter] : null;
  const rootStyle = {
    '--sw': RUN.sweep,
    '--wk': RUN.skew,
    '--np': TOTAL_PROJECTS,
    '--tt': TOTAL_TOOLS,
    ...(wave ? { '--w0': wave.w0, '--ws': wave.ws } : null),
  } as CSSProperties;

  return (
    <section ref={rootRef} className="sec wall" id="skills-wall" aria-labelledby="wall-h" data-run={running ? '1' : '0'} data-suite={phase} data-lang={lang} style={rootStyle}>
      <div className="wall-in">
        <div ref={panelRef} className="wall-panel">
          <div ref={visRef} className="wall-vis" aria-hidden="true">
            <div className="wall-field">
              <div ref={trackRef} className="wall-track">{boards}</div>
            </div>
            <div ref={lensRef} className="wall-lens" />
            <div className="wall-scrim" />
          </div>

          <div className="wall-copy">
            <h2 id="wall-h" className="wall-h">
              <span>{t.title[0]}</span> <span>{t.title[1]}</span>
            </h2>
            <p className="wall-p">{t.sentence}</p>
            <a className="wall-act" href="#skills">
              <span>{t.action}</span>
              <ArrowDown />
            </a>

            <div className="wall-run">
              {/* One live region: it announces the finished run and each filter, never the counting. */}
              <p className="wall-st" aria-live="polite" aria-atomic="true">
                {phase !== 'done' && (
                  <span className="wall-st-run" aria-hidden="true" data-off={picked ? '' : undefined}>
                    {t.running(TOTAL_TOOLS)} <span className="wall-ct" onAnimationEnd={counted} />/{TOTAL_TOOLS}
                  </span>
                )}
                {picked && <span className="wall-st-end">{t.group(picked.group)} · {t.toolsN(picked.tools)} · {t.projects(picked.projects)}</span>}
                {!picked && phase === 'done' && (
                  <span className="wall-st-end"><PassMark />{t.passed(TOTAL_TOOLS, TOTAL_PROJECTS)}</span>
                )}
              </p>
              {!reduce && (
                <button type="button" className="wall-again" aria-disabled={phase === 'run'} onClick={replay}>
                  <span>{t.replay}</span>
                  <ReplayIcon />
                </button>
              )}
            </div>
          </div>

          <div className="wall-bar">
            <button type="button" className="wall-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
              <PauseIcon paused={paused} />
              <span>{t.pause}</span>
            </button>
            <div className="wall-chips" role="group" aria-label={t.filter}>
              <button type="button" className="wall-chip" aria-pressed={filter < 0} onClick={() => setFilter(-1)}>{t.all}</button>
              {WALL_GROUPS.map(([name], i) => (
                <button key={name} type="button" className="wall-chip" aria-pressed={filter === i} onClick={() => setFilter((f) => (f === i ? -1 : i))}>
                  {t.group(name)}
                </button>
              ))}
            </div>
          </div>

          <ul className="sr" aria-label={t.list}>
            {WALL_GROUPS.map(([group, techs]) => (
              <li key={group}>
                {t.group(group)}
                <ul>
                  {techs.map((tech) => (
                    <li key={tech[0]}>{tech[0]}, {t.projects(tech[1].length)}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
