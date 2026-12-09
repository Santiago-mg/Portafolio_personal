'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useSite, type Lang } from '@/components/site/SiteProvider';
import { useReducedMotion } from '@/components/gallery/hooks';
import { BOARDS, T, TOTAL_TOOLS, WALL_GROUPS, nameScale } from './skillswall/boards';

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

/** One set of boards, repeated once so the drift can loop by exactly one set. */
function renderBoards(lang: Lang) {
  const t = T[lang];
  const set = (copy: number) =>
    BOARDS.map((b) => {
      const name = b.total ? `${TOTAL_TOOLS} ${t.tools}` : b.name;
      const style = { '--n': b.n, '--s': nameScale(name) } as CSSProperties;
      return (
        <div key={`${copy}-${b.key}`} className={`wall-b t${b.tone}${b.total ? ' is-total' : ''}`} style={style}>
          <span className="wall-g">{b.total ? t.total : t.group(b.group)}</span>
          <span className="wall-n">{name}</span>
          <span className="wall-c">{t.projects(b.n)}</span>
        </div>
      );
    });
  return [...set(0), ...set(1)];
}

/**
 * Diagonal skills wall: an oversized grid of square "boards", one per technology, turned -45deg
 * and drifting along the diagonal behind a left-heavy scrim. The drift is a transform-only CSS
 * animation; this component only decides when it may run (on screen, tab visible, not paused,
 * motion allowed). Hover or focus inside the wall also holds it (see wall.css).
 */
export default function SkillsWall() {
  const { lang } = useSite();
  const t = T[lang];
  const rootRef = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const tabVisible = useTabVisible();
  const reduce = useReducedMotion();
  const running = !paused && inView && tabVisible && !reduce;

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: '80px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const boards = useMemo(() => renderBoards(lang), [lang]);

  return (
    <section ref={rootRef} className="sec wall" id="skills-wall" aria-labelledby="wall-h" data-run={running ? '1' : '0'} data-lang={lang}>
      <div className="wall-in">
        <div className="wall-panel">
          <div className="wall-vis" aria-hidden="true">
            <div className="wall-field">
              <div className="wall-track">{boards}</div>
            </div>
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
          </div>

          <button type="button" className="wall-pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
            <PauseIcon paused={paused} />
            <span>{t.pause}</span>
          </button>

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
