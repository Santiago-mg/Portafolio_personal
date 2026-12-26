'use client';

import { useSite, type Lang } from '@/components/site/SiteProvider';
import Chapter, { type Beat } from './Chapter';

const load = (stage: HTMLElement) => import('./three/pages').then((m) => m.createPages(stage));
const CUTS = [0, 0.13, 0.62, 0.86] as const;

const COPY: Record<Lang, { title: string; fig: string; alt: string; beats: Beat[] }> = {
  en: {
    title: 'Mercado Fijo — my Shopify store',
    fig: 'Fig. 1 — A landing page, unrolled',
    alt: 'Animation: a phone shows a real product page from the store. As you scroll, the page rolls out of the phone like a strip of paper; then all fifteen landing pages hang side by side among clouds. At the end a second phone shows another store.',
    beats: [
      {
        title: 'A store built for the thumb',
        body: 'I run Mercado Fijo on Shopify: cash on delivery, all over Colombia. People arrive from a video, on a phone, so every product gets its own landing page for that screen.',
        img: { src: '/show/land/main-0.webp', w: 640, h: 2048, tall: true, alt: 'Landing page of a product: hero with price, bundles and order button.' },
      },
      {
        title: 'One template, any product',
        body: 'Hook, price, bundles, how to use it, guarantee, questions. The page is one Shopify section I configure with data: a new product only brings its texts, palette and images.',
        facts: ['Liquid', 'Scroll animations', 'Sticky buy bar'],
        img: { src: '/show/land/main-1.webp', w: 640, h: 2048, tall: true, alt: 'The same landing page further down: trust marks and benefits.' },
      },
      {
        title: 'Fifteen landings, 97,492 px',
        body: 'That is how tall they are at phone width, one after another: about 115 screens of real, published pages. Each one has its own palette.',
        img: { src: '/show/land/b00.webp', w: 288, h: 2954, tall: true, alt: 'Another landing page of the store, in violet.' },
      },
      {
        title: 'A second store, for a client',
        body: 'A phone shop that works like a video feed: swipe from one phone to the next, buy it, or ask an adviser on WhatsApp. I wrote the theme from a blank base and loaded 114 products. It has not opened yet.',
        facts: ['Custom theme', '114 products', '11 smart collections'],
        img: { src: '/show/land/feed.webp', w: 780, h: 1688, tall: true, alt: 'Phone store that shows one product per screen, like a video feed.' },
      },
    ],
  },
  es: {
    title: 'Mercado Fijo — mi tienda en Shopify',
    fig: 'Fig. 1 — Una landing, desenrollada',
    alt: 'Animación: un celular muestra una página real de la tienda. Al bajar, la página sale del celular como una tira de papel; después, las quince landings cuelgan una al lado de la otra entre nubes. Al final, un segundo celular muestra otra tienda.',
    beats: [
      {
        title: 'Una tienda hecha para el pulgar',
        body: 'Manejo Mercado Fijo en Shopify, con pago contraentrega en toda Colombia. La gente llega desde un video y en el celular, así que cada producto tiene su propia landing para esa pantalla.',
        img: { src: '/show/land/main-0.webp', w: 640, h: 2048, tall: true, alt: 'Landing de un producto: portada con precio, combos y botón de pedido.' },
      },
      {
        title: 'Una plantilla, cualquier producto',
        body: 'Gancho, precio, combos, modo de uso, garantía y preguntas. La página es una sola sección de Shopify que configuro con datos: un producto nuevo solo trae sus textos, su paleta y sus imágenes.',
        facts: ['Liquid', 'Animaciones al bajar', 'Barra de compra fija'],
        img: { src: '/show/land/main-1.webp', w: 640, h: 2048, tall: true, alt: 'La misma landing más abajo: sellos de confianza y beneficios.' },
      },
      {
        title: 'Quince landings, 97.492 px',
        body: 'Eso miden en celular, una detrás de otra: unas 115 pantallas de páginas reales y publicadas. Cada una tiene su propia paleta.',
        img: { src: '/show/land/b00.webp', w: 288, h: 2954, tall: true, alt: 'Otra landing de la tienda, en violeta.' },
      },
      {
        title: 'Otra tienda, para un cliente',
        body: 'Una tienda de celulares que funciona como un feed de videos: deslizas de un equipo al siguiente, lo compras o hablas con un asesor por WhatsApp. Escribí el tema desde una base en blanco y cargué 114 productos. Todavía no abre.',
        facts: ['Tema propio', '114 productos', '11 colecciones inteligentes'],
        img: { src: '/show/land/feed.webp', w: 780, h: 1688, tall: true, alt: 'Tienda de celulares que muestra un producto por pantalla, como un feed de videos.' },
      },
    ],
  },
};

/** Chapter 1 — the store: real landing pages as physical objects. */
export default function Pages() {
  const { lang } = useSite();
  const t = COPY[lang];
  return (
    <Chapter id="show" className="sc-pages" lang={lang} title={t.title} fig={t.fig} alt={t.alt} beats={t.beats} cuts={CUTS} length={6.6} load={load}>
      <div className="sc-sky" data-sky="" />
      <canvas data-gl="" />
    </Chapter>
  );
}
