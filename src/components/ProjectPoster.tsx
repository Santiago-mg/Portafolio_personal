import type { CSSProperties } from 'react';
import Image from 'next/image';
import type { Project } from '@/content/projects';

/** Drops the "Team project · N people" prefix so the right-hand label stays short. */
function shortKind(kind: string): string {
  const parts = kind.split(' · ').filter((s) => !/^team project$/i.test(s) && !/^\d+ people$/i.test(s));
  return (parts.length ? parts : [kind]).join(' · ');
}

/** The project as it really looks; without a capture, a decorative "technical drawing" with its name. */
export default function ProjectPoster({ project, index, tone = 'light' }: { project: Project; index: number; tone?: 'light' | 'dark' }) {
  const fig = String(index).padStart(2, '0');
  const head = (
    <div className="pp-top" aria-hidden="true">
      <span className="label pp-fig">FIG. {fig} · {project.year}</span>
      <span className="label pp-kind">{shortKind(project.kind)}</span>
    </div>
  );
  if (project.shot) {
    return (
      <div className={`pp pp-${tone} pp-photo`}>
        {head}
        <div className="pp-view">
          <Image src={project.shot.src} alt={project.shot.alt} fill sizes="(max-width: 767px) 100vw, (max-width: 1023px) 92vw, 720px" />
        </div>
      </div>
    );
  }
  return (
    <div className={`pp pp-${tone}`} aria-hidden="true">
      <span className="disp pp-num">{fig}</span>
      {head}
      <p className="disp pp-name" style={{ '--n': project.name.length } as CSSProperties}>{project.name}</p>
      <ul className="row-list pp-checks">
        {project.checks.map((c) => (
          <li key={c} className="chk">{c}</li>
        ))}
      </ul>
    </div>
  );
}
