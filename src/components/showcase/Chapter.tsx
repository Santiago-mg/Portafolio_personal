'use client';

import Image from 'next/image';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useSite } from '@/components/site/SiteProvider';
import { useChapter, type LoadScene } from './engine';

export type Beat = {
  title: string;
  body: ReactNode;
  /** short facts under the copy */
  facts?: readonly string[];
  link?: { label: string; href: string; sr?: string };
  /** what the static layout shows next to this beat */
  img?: { src: string; w: number; h: number; alt: string; tall?: boolean };
};

type Props = {
  id: string;
  /** chapter title, in the drawing-sheet header */
  title: string;
  /** right-hand caption of the header */
  fig: string;
  beats: readonly Beat[];
  /** progress at which each beat starts (first is 0) */
  cuts: readonly number[];
  /** scroll length of the chapter, in viewport heights */
  length: number;
  load: LoadScene;
  lang: string;
  className?: string;
  /** describes the moving picture for screen readers */
  alt: string;
  children: ReactNode;
};

/**
 * One pinned project chapter: a moving picture behind, a run of short copy beats in front.
 * Without motion (or if the scene cannot start) the beats become a plain illustrated list.
 */
export default function Chapter({ id, title, fig, beats, cuts, length, load, lang, className, alt, children }: Props) {
  const { theme } = useSite();
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { live, active, ready } = useChapter(track, stage, cuts, load, theme === 'contrast' ? 'contrast' : 'default');
  return (
    <section
      className={`sc${className ? ` ${className}` : ''}`}
      id={id}
      aria-labelledby={`${id}-h`}
      lang={lang}
      data-live={live ? '' : undefined}
      data-ready={ready ? '' : undefined}
      data-beat={live ? active : undefined}
      style={{ '--sc-len': length } as CSSProperties}
    >
      <div className="sc-track" ref={track}>
        <div className="sc-stage" ref={stage}>
          <div className="sc-pic" aria-hidden="true">{live ? children : null}</div>
          <div className="sc-head">
            <h2 id={`${id}-h`} className="sc-h">{title}</h2>
            <p className="sc-fig" aria-hidden="true">{fig}</p>
          </div>
          <p className="sr">{alt}</p>
          <ol className="sc-beats" role="list">
            {beats.map((b, i) => {
              const pos = !live ? undefined : i < active ? 'before' : i > active ? 'after' : 'on';
              return (
                <li className="sc-beat" key={b.title} data-pos={pos}>
                  <div className="sc-copy">
                    <p className="sc-n" aria-hidden="true">
                      {`0${i + 1}`}<span>/0{beats.length}</span>
                    </p>
                    <h3 className="sc-t">{b.title}</h3>
                    <div className="sc-p">{b.body}</div>
                    {b.facts ? (
                      <ul className="sc-facts" role="list">
                        {b.facts.map((f) => <li key={f}>{f}</li>)}
                      </ul>
                    ) : null}
                    {b.link ? (
                      <a className="b b-2 sc-link" href={b.link.href} target="_blank" rel="noopener" tabIndex={live && pos !== 'on' ? -1 : undefined}>
                        {b.link.label} <span className="go go-ne" aria-hidden="true">↗</span>
                        <span className="sr">{b.link.sr}</span>
                      </a>
                    ) : null}
                  </div>
                  {b.img && !live ? (
                    <div className={`sc-img${b.img.tall ? ' is-tall' : ''}`}>
                      <Image src={b.img.src} width={b.img.w} height={b.img.h} alt={b.img.alt} sizes={b.img.tall ? '340px' : '(max-width: 900px) 92vw, 640px'} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
