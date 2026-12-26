'use client';

import { useState } from 'react';
import SectionHead from '@/components/sections/SectionHead';
import { BY_NAME, GROUPS, PROJECTS } from '@/content/skills';

export default function Skills() {
  const [selName, setSelName] = useState('TypeScript');
  const sel = BY_NAME.get(selName) ?? BY_NAME.get('TypeScript')!;
  const [name, ids, note] = sel;

  return (
    <section className="sec" id="skills" aria-labelledby="sk-h">
      <div className="wrap">
        <SectionHead
          id="sk-h"
          step={3}
          label="Evidence matrix"
          title={['Skills,', 'with receipts']}
          intro="No percentage bars. Pick a technology and the projects that prove it light up."
        />
        <div className="skills">
          <div>
            {GROUPS.map(([gName, techs]) => (
              <div className="sk-group" key={gName}>
                <p className="label sk-gl">{gName}</p>
                <ul className="row-list sk-list">
                  {techs.map((t) => (
                    <li key={t[0]}>
                      <button type="button" className="sk-btn" aria-pressed={t[0] === name} onClick={() => setSelName(t[0])}>{t[0]}</button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <aside className="sk-panel" aria-live="polite" aria-label="Projects that demonstrate the selected skill">
            <p className="label">Demonstrated in</p>
            <p className="disp-s sk-name">{name}</p>
            <p className="meta sk-count">{ids.length} of {PROJECTS.length} projects</p>
            {note ? <p className="meta sk-note">{note}</p> : null}
            <ul className="sk-proj">
              {PROJECTS.map(([id, label]) => {
                const on = ids.includes(id);
                return (
                  <li key={id} className={on ? 'on' : undefined}>
                    <span>{label}</span>
                    {on ? (
                      <span className="ok">
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="uses it"><path d="M3.5 8.5l3 3 6-7" /></svg>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}
