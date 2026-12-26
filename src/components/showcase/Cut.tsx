'use client';

import type { CSSProperties } from 'react';
import { useSite, type Lang } from '@/components/site/SiteProvider';
import Chapter, { type Beat } from './Chapter';
import { CAPTIONS, CUT_END, FRAME_AT, SHOTS, WAVE } from './cutData';
import { createCut, still } from './cutScene';

const CUTS = [0, 0.18, 0.4, 0.71] as const;
/** Stills that open the other four versions of the ad. */
const TAKES = [40, 58, 26, 107];
const HOOK_TEXT = 'Un día conmigo sacando un negocio adelante';

type Copy = {
  title: string;
  fig: string;
  alt: string;
  tracks: [string, string, string, string];
  angles: string[];
  rules: { head: [string, string]; rows: [string, string][] };
  beats: Beat[];
};
const COPY: Record<Lang, Copy> = {
  en: {
    title: 'Video and ads — shot, cut, measured',
    fig: 'Fig. 4 — A real cut, second by second',
    alt: 'Animation: a vertical video plays on a monitor as you scroll, above its real editing timeline with 29 shots, captions and voice. Then the video becomes five versions with different openings, and a table explains what each number says about an ad.',
    tracks: ['Shots', 'Captions', 'Voice', 'Real sound'],
    angles: ['Result', 'Pain', 'Curiosity', 'Proof', 'Comparison'],
    rules: {
      head: ['If the numbers say', 'I fix'],
      rows: [
        ['Few clicks', 'The first three seconds'],
        ['Clicks, but no orders', 'The page or the offer'],
        ['Orders that never arrive', 'Confirmation and shipping'],
      ],
    },
    beats: [
      {
        title: 'The hook, in two seconds',
        body: 'This is a real video I edited for a phone shop: a day selling in downtown Medellín. It opens on the motorbike, with the promise already on screen.',
        img: { src: still(2), w: 432, h: 768, tall: true, alt: 'First shot of the video: riding a motorbike down a tree-lined road.' },
      },
      {
        title: 'Cut on the word',
        body: '29 shots in 66 seconds. A script of mine listens to the voice, finds the word that names each shot and places the cut there: say “display case” and it appears. I decide the rest by eye.',
        facts: ['Python', 'FFmpeg', 'Whisper', 'CapCut'],
        img: { src: still(14), w: 432, h: 768, tall: true, alt: 'Glass display case with phones.' },
      },
      {
        title: 'Real sound stays in',
        body: 'Five moments keep their own audio: a “hope you enjoy it”, a thank-you, a delivery at night. The narrator steps aside, so it sounds like a day and not like an ad.',
        img: { src: still(40), w: 432, h: 768, tall: true, alt: 'Hands counting bills over a phone on a counter.' },
      },
      {
        title: 'Then the numbers talk',
        body: 'I run the ads for my store on TikTok. Each product goes out with five angles, and I change one thing at a time, where the numbers point.',
        facts: ['TikTok Ads', 'Click rate', 'Cost per sale', 'Return on ads'],
      },
    ],
  },
  es: {
    title: 'Video y pauta — grabar, cortar, medir',
    fig: 'Fig. 4 — Un corte real, segundo a segundo',
    alt: 'Animación: un video vertical avanza en un monitor mientras bajas, sobre su línea de tiempo real con 29 tomas, subtítulos y voz. Después el video se convierte en cinco versiones con distinto inicio, y una tabla explica qué dice cada número de un anuncio.',
    tracks: ['Tomas', 'Subtítulos', 'Voz', 'Sonido real'],
    angles: ['Resultado', 'Dolor', 'Curiosidad', 'Prueba', 'Comparación'],
    rules: {
      head: ['Si los números dicen', 'Arreglo'],
      rows: [
        ['Pocos clics', 'Los primeros tres segundos'],
        ['Clics, pero sin pedidos', 'La página o la oferta'],
        ['Pedidos que no se entregan', 'La confirmación y el envío'],
      ],
    },
    beats: [
      {
        title: 'El gancho, en dos segundos',
        body: 'Este es un video real que edité para un local de celulares: un día vendiendo en el centro de Medellín. Abre en la moto, con la promesa ya en pantalla.',
        img: { src: still(2), w: 432, h: 768, tall: true, alt: 'Primera toma del video: en moto por una vía con árboles.' },
      },
      {
        title: 'Cortar en la palabra',
        body: '29 tomas en 66 segundos. Un programa mío escucha la voz, encuentra la palabra que nombra cada toma y pone ahí el corte: dice «vitrina» y aparece la vitrina. El resto lo decido a ojo.',
        facts: ['Python', 'FFmpeg', 'Whisper', 'CapCut'],
        img: { src: still(14), w: 432, h: 768, tall: true, alt: 'Vitrina de vidrio con celulares.' },
      },
      {
        title: 'El sonido real se queda',
        body: 'Cinco momentos conservan su propio audio: un «que lo disfrute», unas gracias, un domicilio de noche. El narrador se aparta y por eso suena a un día de verdad, no a comercial.',
        img: { src: still(40), w: 432, h: 768, tall: true, alt: 'Manos contando billetes sobre un celular en el mostrador.' },
      },
      {
        title: 'Después hablan los números',
        body: 'Manejo la pauta de mi tienda en TikTok. Cada producto sale con cinco ángulos, y cambio una sola cosa a la vez, donde señalan los números.',
        facts: ['TikTok Ads', 'CTR', 'CPA', 'ROAS'],
      },
    ],
  },
};

const at = (start: number, len: number) => ({ '--a': start.toFixed(2), '--l': len.toFixed(2) }) as CSSProperties;
/** The voice track as one closed shape, mirrored around its axis. */
const WAVE_PATH = (() => {
  const n = WAVE.length;
  const up = WAVE.map((v, i) => `${i ? 'L' : 'M'}${i} ${(50 - v * 0.48 - 0.6).toFixed(1)}`).join('');
  const down = WAVE.map((_, i) => `L${n - 1 - i} ${(50 + WAVE[n - 1 - i] * 0.48 + 0.6).toFixed(1)}`).join('');
  return `${up}${down}Z`;
})();
const SECONDS = Array.from({ length: Math.ceil(CUT_END / 5) + 1 }, (_, i) => i * 5);

/** Chapter 4 — video editing and paid ads, on the timeline of a real edit. */
export default function Cut() {
  const { lang } = useSite();
  const t = COPY[lang];
  return (
    <Chapter id="video" className="sc-cut" lang={lang} title={t.title} fig={t.fig} alt={t.alt} beats={t.beats} cuts={CUTS} length={6.4} load={createCut}>
      {TAKES.map((i, k) => (
        <div className="ct-screen ct-take" data-take="" key={i} style={{ backgroundImage: `url(${still(i)})` }}>
          <span className="ct-angle">{t.angles[k + 1]}</span>
        </div>
      ))}
      <div className="ct-screen" data-monitor="">
        <canvas />
        <p className="ct-hook" data-hook="" lang="es">{HOOK_TEXT}</p>
        <p className="ct-cap" data-cap="" lang="es" />
        <span className="ct-angle ct-angle-0">{t.angles[0]}</span>
      </div>
      <p className="ct-code" data-code="">00:00:00:00</p>
      <div className="ct-table" data-timeline="">
        <ul className="ct-names">{t.tracks.map((x) => <li key={x}>{x}</li>)}</ul>
        <div className="ct-reel" data-reel="" lang="es">
          <div className="ct-ruler">{SECONDS.map((s) => <i key={s} style={at(s, 0)}>{`0:${String(s).padStart(2, '0')}`}</i>)}</div>
          <div className="ct-track ct-v">
            {SHOTS.map(([s, l], i) => {
              const first = FRAME_AT.findIndex((x) => x >= s - 0.01);
              return <i key={i} data-clip="" style={{ ...at(s, l), backgroundImage: `url(${still(Math.max(0, first))})` }} />;
            })}
          </div>
          <div className="ct-track ct-c">{CAPTIONS.map(([a, b, x]) => <i key={a} style={at(a, b - a)}>{x}</i>)}</div>
          <div className="ct-track ct-w">
            <svg viewBox={`0 0 ${WAVE.length - 1} 100`} preserveAspectRatio="none" style={at(0, CUT_END)}><path d={WAVE_PATH} /></svg>
          </div>
          <div className="ct-track ct-r">{SHOTS.filter((x) => x[2]).map(([s, l]) => <i key={s} style={at(s, l)} />)}</div>
        </div>
        <span className="ct-head" />
      </div>
      <div className="ct-rules" data-rules="">
        <p className="ct-rule ct-rule-h" data-row=""><span>{t.rules.head[0]}</span><span>{t.rules.head[1]}</span></p>
        {t.rules.rows.map(([a, b]) => (
          <p className="ct-rule" data-row="" key={a}><span>{a}</span><span>{b}</span></p>
        ))}
      </div>
    </Chapter>
  );
}
