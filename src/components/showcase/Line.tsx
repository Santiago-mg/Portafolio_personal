'use client';

import { useSite, type Lang } from '@/components/site/SiteProvider';
import Chapter, { type Beat } from './Chapter';

const load = (stage: HTMLElement) => import('./three/line').then((m) => m.createLine(stage));
const CUTS = [0, 0.2, 0.36, 0.59, 0.83] as const;

const COPY: Record<Lang, { title: string; fig: string; alt: string; marks: string[]; beats: Beat[] }> = {
  en: {
    title: 'Automation — the daily product line',
    fig: 'Fig. 3 — From idea to live page',
    alt: 'Animation: an isometric conveyor belt with six machines. Several boxes come in and only one continues; it becomes the chosen product, then its images, then a phone with the finished page, and leaves as video clips. At the end, a dotted path takes the results back to the start.',
    marks: ['Find', 'Do the maths', 'Images', 'Page', 'Review', 'Video'],
    beats: [
      {
        title: 'Many come in, one stays',
        body: 'My store needs new products all the time. I wrote the whole search as a process AI agents can follow: they go through Amazon, Meta’s ad library, TikTok and the supplier catalogue, and bring me a short table.',
        facts: ['AI agents', 'Browser automation', 'Process as code'],
      },
      {
        title: 'Numbers before looks',
        body: 'Margin is price minus cost, shipping and the 3% cash-on-delivery fee. The most I pay for a sale is that margin × 0.75 × 0.8. If a product cannot pay for its own ads, it does not get a page.',
        facts: ['Margin', 'Target cost per sale', 'Minimum return on ads'],
      },
      {
        title: 'The page builds itself',
        body: 'I write the image prompts; agents generate them, name them and upload them. Then the template reads one data file with texts, prices and palette. Nobody copies and pastes.',
        facts: ['Shopify', 'Liquid', 'JSON templates'],
        img: { src: '/show/line/c0.webp', w: 400, h: 600, tall: true, alt: 'Main image of a product page, with its launch price.' },
      },
      {
        title: 'I check, then it goes live',
        body: 'One capture on a phone and one on a computer. I review the copy and the price, publish, and link the product to the supplier. Decisions stay with a person.',
        img: { src: '/show/line/page.webp', w: 520, h: 1125, tall: true, alt: 'Finished product page on a phone screen.' },
      },
      {
        title: 'And it starts again',
        body: 'The videos go out as ads, and their numbers decide what the line makes next. The repetitive part runs on its own; I keep the part that needs judgement.',
      },
    ],
  },
  es: {
    title: 'Automatización — la línea del producto diario',
    fig: 'Fig. 3 — De la idea a la página publicada',
    alt: 'Animación: una banda transportadora isométrica con seis máquinas. Entran varias cajas y solo una sigue; se convierte en el producto elegido, luego en sus imágenes, luego en un celular con la página terminada, y sale como clips de video. Al final, un camino punteado lleva los resultados de vuelta al inicio.',
    marks: ['Buscar', 'Hacer cuentas', 'Imágenes', 'Página', 'Revisar', 'Video'],
    beats: [
      {
        title: 'Entran muchos, queda uno',
        body: 'Mi tienda necesita productos nuevos todo el tiempo. Escribí la búsqueda completa como un proceso que siguen agentes de IA: recorren Amazon, la biblioteca de anuncios de Meta, TikTok y el catálogo del proveedor, y me traen una tabla corta.',
        facts: ['Agentes de IA', 'Navegador automatizado', 'El proceso como código'],
      },
      {
        title: 'Primero los números',
        body: 'El margen es el precio menos el costo, el flete y el 3 % del recaudo contraentrega. Lo máximo que pago por una venta es ese margen × 0,75 × 0,8. Si un producto no alcanza a pagar sus anuncios, no tiene página.',
        facts: ['Margen', 'CPA objetivo', 'ROAS mínimo'],
      },
      {
        title: 'La página se arma sola',
        body: 'Yo escribo los prompts de las imágenes; los agentes las generan, les ponen nombre y las suben. Después la plantilla lee un solo archivo con textos, precios y paleta. Nadie copia y pega.',
        facts: ['Shopify', 'Liquid', 'Plantillas JSON'],
        img: { src: '/show/line/c0.webp', w: 400, h: 600, tall: true, alt: 'Imagen principal de una página de producto, con su precio de lanzamiento.' },
      },
      {
        title: 'Reviso y se publica',
        body: 'Una captura en celular y otra en computador. Reviso los textos y el precio, publico y vinculo el producto con el proveedor. Las decisiones las toma una persona.',
        img: { src: '/show/line/page.webp', w: 520, h: 1125, tall: true, alt: 'Página de producto terminada, en la pantalla de un celular.' },
      },
      {
        title: 'Y vuelve a empezar',
        body: 'Los videos salen como anuncios y sus números deciden qué hace la línea después. Lo repetitivo corre solo; yo me quedo con lo que pide criterio.',
      },
    ],
  },
};

/** Chapter 3 — automation: how a product goes from idea to published page. */
export default function LineChapter() {
  const { lang } = useSite();
  const t = COPY[lang];
  return (
    <Chapter id="automation" className="sc-line" lang={lang} title={t.title} fig={t.fig} alt={t.alt} beats={t.beats} cuts={CUTS} length={6.6} load={load}>
      <canvas data-gl="" />
      {t.marks.map((m, i) => (
        <span className="ln-mark" data-mark="" key={m}><b>{`0${i + 1}`}</b>{m}</span>
      ))}
    </Chapter>
  );
}
