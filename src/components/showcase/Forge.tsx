'use client';

import Image from 'next/image';
import { useSite, type Lang } from '@/components/site/SiteProvider';
import Chapter, { type Beat } from './Chapter';
import { createForge } from './forgeScene';

const CUTS = [0, 0.31, 0.53, 0.77] as const;
/** Deck, front to back: the four studio steps and the finished campaign. */
const DECK = ['s1', 's2', 's3', 's4', 'c1'] as const;
/** Admin plates, top to bottom. */
const PLATES = ['admin', 'admin-usuarios', 'admin-campanas', 'admin-calidad', 'admin-auditoria'] as const;
/** The palette the app assigned to this demo product (step 3 of the studio). */
const PALETTE = ['#FBF6EF', '#E0662B', '#231A12', '#F0E3D2', '#2FA6A0'];
const CODE = 'https://github.com/hurluis/landingforge';

const COPY: Record<Lang, { title: string; fig: string; alt: string; tags: string[]; beats: Beat[] }> = {
  en: {
    title: 'LandingForge — landing pages with AI',
    fig: 'Fig. 2 — From one photo to the page',
    alt: 'Animation: a product film moves with the scroll until the bottle stands on a stone. The picture shrinks into the upload box of the real LandingForge studio; its four steps and a finished campaign follow. Then the five admin screens separate in layers.',
    tags: ['Dashboard', 'Users', 'Campaigns', 'Quality', 'Audit log'],
    beats: [
      {
        title: 'One photo goes in',
        body: 'LandingForge turns a product photo into the pieces of a landing page. This film was its cover: I tied it to the scroll, so the bottle turns as you move.',
        img: { src: '/show/lf/film/56.webp', w: 1280, h: 720, alt: 'White bottle standing on a dark stone, lit from the left.' },
      },
      {
        title: 'Four questions',
        body: 'What you sell, where, and to whom. The app crosses those answers and assigns the palette. The same photo you just saw is now in the upload box.',
        facts: ['Next.js', 'TypeScript', 'Tailwind', 'Gemini'],
        img: { src: '/show/lf/s3.webp', w: 1440, h: 900, alt: 'Studio step three: the palette assigned to the product.' },
      },
      {
        title: 'Nine sections come out',
        body: 'You choose the sections and get a prompt for each one, checked against seven rules. With a Gemini key, it also draws the image.',
        img: { src: '/show/lf/c1.webp', w: 1440, h: 900, alt: 'Finished campaign with its sections, palette and prompt.' },
      },
      {
        title: 'My part: what runs it',
        body: 'The admin panel with roles and an audit log, PostgreSQL next to SQLite, the Gemini assistant, the images per section and the accessibility checks. Built by two, with Luis Miguel Giraldo.',
        facts: ['Sample data on screen'],
        link: { label: 'Code', href: CODE, sr: ' — LandingForge on GitHub (opens in a new tab)' },
        img: { src: '/show/lf/admin.webp', w: 1440, h: 900, alt: 'Admin dashboard with accounts, campaigns, prompts and credits.' },
      },
    ],
  },
  es: {
    title: 'LandingForge — landings con IA',
    fig: 'Fig. 2 — De una foto a la página',
    alt: 'Animación: un video de producto avanza con el scroll hasta que el frasco queda de pie sobre una piedra. La imagen se encoge hasta entrar en la casilla de carga del estudio real de LandingForge; siguen sus cuatro pasos y una campaña terminada. Después, las cinco pantallas de administración se separan en capas.',
    tags: ['Tablero', 'Usuarios', 'Campañas', 'Calidad', 'Auditoría'],
    beats: [
      {
        title: 'Entra una foto',
        body: 'LandingForge convierte la foto de un producto en las piezas de una landing. Este video fue su portada: lo até al scroll, por eso el frasco gira mientras te mueves.',
        img: { src: '/show/lf/film/56.webp', w: 1280, h: 720, alt: 'Frasco blanco de pie sobre una piedra oscura, con luz desde la izquierda.' },
      },
      {
        title: 'Cuatro preguntas',
        body: 'Qué vendes, dónde y a quién. La app cruza esas respuestas y asigna la paleta. La misma foto que acabas de ver ya está en la casilla de carga.',
        facts: ['Next.js', 'TypeScript', 'Tailwind', 'Gemini'],
        img: { src: '/show/lf/s3.webp', w: 1440, h: 900, alt: 'Paso tres del estudio: la paleta asignada al producto.' },
      },
      {
        title: 'Salen nueve secciones',
        body: 'Eliges las secciones y recibes el prompt de cada una, revisado con siete reglas. Con una clave de Gemini, también dibuja la imagen.',
        img: { src: '/show/lf/c1.webp', w: 1440, h: 900, alt: 'Campaña terminada con sus secciones, su paleta y su prompt.' },
      },
      {
        title: 'Mi parte: lo que la mueve',
        body: 'El panel de administración con roles y auditoría, PostgreSQL junto a SQLite, el asistente con Gemini, las imágenes por sección y las pruebas de accesibilidad. La hicimos entre dos, con Luis Miguel Giraldo.',
        facts: ['Datos de muestra en pantalla'],
        link: { label: 'Código', href: CODE, sr: ' — LandingForge en GitHub (se abre en una pestaña nueva)' },
        img: { src: '/show/lf/admin.webp', w: 1440, h: 900, alt: 'Tablero de administración con cuentas, campañas, prompts y créditos.' },
      },
    ],
  },
};

const Shot = ({ name }: { name: string }) => (
  <Image src={`/show/lf/${name}.webp`} width={1440} height={900} alt="" sizes="(max-width: 767px) 116vw, 60vw" loading="eager" />
);

/** Chapter 2 — LandingForge: the photo, the studio and the panel behind it. */
export default function Forge() {
  const { lang } = useSite();
  const t = COPY[lang];
  return (
    <Chapter id="landingforge" className="sc-forge" lang={lang} title={t.title} fig={t.fig} alt={t.alt} beats={t.beats} cuts={CUTS} length={6} load={createForge}>
      <div className="lf-cam">
        <div className="lf-deck" data-deck="">
          {DECK.map((name, i) => (
            <div className="lf-pane" data-pane="" key={name}>
              {i === 0 ? (
                <>
                  <div className="lf-ui" data-ui=""><Shot name={name} /></div>
                  <canvas className="lf-film" data-film="" />
                </>
              ) : (
                <Shot name={name} />
              )}
              <i className="lf-shade" data-shade="" />
            </div>
          ))}
        </div>
        <div className="lf-stack" data-stack="">
          {PLATES.map((name) => (
            <div className="lf-plate" data-plate="" key={name}><Shot name={name} /><i className="lf-pin" /></div>
          ))}
        </div>
      </div>
      {t.tags.map((x) => <span className="lf-tag" data-tag="" key={x}>{x}</span>)}
      <div className="lf-pal" data-palette="">{PALETTE.map((c) => <i key={c} style={{ background: c }} />)}</div>
    </Chapter>
  );
}
