import { getImageProps } from 'next/image';
import { PROJECTS, type Project } from '@/content/projects';

/*
 * Canvas versions of the Atlas "technical drawing" ProjectPoster (charcoal ground, cream
 * hairlines, faint blueprint grid, green check badges), for the WebGL galleries. Rendered once
 * per format and palette after the real fonts are loaded, encoded off the main thread (toBlob)
 * and cached for the session as object URLs. The high-contrast palette is the same drawing on
 * black with white ink, brighter secondary text and stronger hairlines.
 */

export type PosterFormat = 'portrait' | 'landscape';
export type PosterPalette = 'default' | 'contrast';

/** The palette the posters use under a site theme ('light' and 'dark' share the default). */
export const paletteFor = (theme: string): PosterPalette => (theme === 'contrast' ? 'contrast' : 'default');

export const POSTER_SIZE: Record<PosterFormat, { width: number; height: number }> = {
  portrait: { width: 800, height: 1000 }, // Interlude · FlyingPosters
  landscape: { width: 800, height: 600 }, // Reel · CircularGallery
};

/** Corner radius as a fraction of the poster width. Pass the same radius to the WebGL masks.
 *  Atlas: square corners. */
export const POSTER_RADIUS = 0;

/* CSS px width each format is designed for (keeps labels/badges in ProjectPoster proportions). */
const DESIGN_WIDTH: Record<PosterFormat, number> = { portrait: 330, landscape: 440 };

type Palette = { bg: string; grid: string; line: string; ink: string; mute: string; chkBg: string; chkInk: string; dot: string };

const PALETTES: Record<PosterPalette, Palette> = {
  default: {
    bg: '#181818', // charcoal canvas
    grid: 'rgba(255,253,224,0.06)', // blueprint grid
    line: 'rgba(255,253,224,0.15)', // hairlines and the outlined numeral
    ink: '#fffde0', // warm cream
    mute: '#8f8e85',
    chkBg: '#1c2d24', // --pass-tint (green at .12) flattened over the charcoal
    chkInk: '#5bd995',
    dot: '#3ccb7f',
  },
  contrast: {
    bg: '#000000',
    grid: 'rgba(255,255,255,0.1)',
    line: 'rgba(255,255,255,0.5)', // frame, rule and numeral clear the 3:1 line minimum
    ink: '#ffffff',
    mute: '#c2c2c2', // 11.8:1 on black
    chkBg: '#0a2014', // --pass-tint (green at .16) flattened over black
    chkInk: '#6ee7a3',
    dot: '#3ccb7f',
  },
};
/* Display recipe (Atlas): Inter 500, uppercase, -0.03em, line-height .906. */
const TRACK = -0.03;
const LINE = 0.906;
/* Inter's ascender (hhea): where the baseline sits inside a line box of LINE em. */
const ASCENT = 0.969;
const DESCENT = 0.242;
const BASELINE = (LINE - ASCENT - DESCENT) / 2 + ASCENT;

type Fonts = { disp: string; text: string };

const cache = new Map<string, Promise<string[]>>();

/** One poster per project (PROJECTS order), as image URLs. Cached per format and palette. */
export function projectPosters(format: PosterFormat, palette: PosterPalette = 'default'): Promise<string[]> {
  const key = `${format}|${palette}`;
  let job = cache.get(key);
  if (!job) {
    job = render(format, palette);
    cache.set(key, job);
    job.catch(() => cache.delete(key));
  }
  return job;
}

/** Drops "Team project · N people" so the right-hand label stays short (same rule as ProjectPoster). */
function shortKind(kind: string): string {
  const parts = kind.split(' · ').filter((s) => !/^team project$/i.test(s) && !/^\d+ people$/i.test(s));
  return (parts.length ? parts : [kind]).join(' · ');
}

async function loadFonts(): Promise<Fonts> {
  const root = document.querySelector('.sg') ?? document.documentElement;
  const cs = getComputedStyle(root);
  const fonts: Fonts = {
    disp: cs.getPropertyValue('--f-disp').trim() || "'Inter', Arial, sans-serif",
    text: cs.getPropertyValue('--f-text').trim() || "'Inter', Arial, sans-serif",
  };
  try {
    await Promise.all([
      document.fonts.load(`500 100px ${fonts.disp}`, 'CELULARPRO 0123456789'),
      document.fonts.load(`500 24px ${fonts.text}`, 'FIG. 0123456789 · E2E'),
    ]);
    await document.fonts.ready;
  } catch {
    /* draw with whatever is available */
  }
  return fonts;
}

/** Sets ctx.font (one grotesk, normal width). */
function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, family: string) {
  const px = Math.max(1, Math.round(size));
  ctx.font = `${weight} ${px}px ${family}`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
}

function setTracking(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${px.toFixed(2)}px`;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Largest name size that fits; two lines when that makes the name meaningfully bigger. */
function fitName(ctx: CanvasRenderingContext2D, name: string, fonts: Fonts, maxW: number, maxSize: number, maxH: number) {
  const width = (text: string) => {
    setFont(ctx, 500, 100, fonts.disp);
    setTracking(ctx, TRACK * 100);
    return ctx.measureText(text).width || 1;
  };
  const one = Math.min(maxSize, (100 * maxW) / width(name), maxH / LINE);
  const words = name.split(' ');
  if (words.length < 2) return { size: one, lines: [name] };
  let best: [string, string] = [name, ''];
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const diff = Math.abs(a.length - b.length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = [a, b];
    }
  }
  const two = Math.min(maxSize, (100 * maxW) / Math.max(width(best[0]), width(best[1])), maxH / (LINE * 2));
  return two > one * 1.25 ? { size: two, lines: best } : { size: one, lines: [name] };
}

/** The sheet with a real capture: a title strip and the screen. The gallery already prints the name below. */
function drawShot(ctx: CanvasRenderingContext2D, format: PosterFormat, C: Palette, p: Project, fig: string, fonts: Fonts, shot: HTMLImageElement) {
  const { width: W, height: H } = POSTER_SIZE[format];
  const s = W / DESIGN_WIDTH[format];
  const pad = 14 * s;
  const top = 32 * s;
  const viewH = H - top;

  // cover, anchored to the top of the screen
  const k = Math.max(W / shot.naturalWidth, viewH / shot.naturalHeight);
  const sw = W / k;
  ctx.drawImage(shot, (shot.naturalWidth - sw) / 2, 0, sw, viewH / k, 0, top, W, viewH);

  ctx.textBaseline = 'middle';
  setFont(ctx, 500, 12 * s, fonts.text);
  const figText = `FIG. ${fig} · ${p.year}`.toUpperCase();
  ctx.fillStyle = C.ink;
  ctx.fillText(figText, pad, top / 2);
  const max = W - pad * 2 - ctx.measureText(figText).width - 16 * s;
  ctx.textAlign = 'right';
  ctx.fillStyle = C.mute;
  ctx.fillText(ellipsize(ctx, shortKind(p.kind).toUpperCase(), max), W - pad, top / 2);

  ctx.strokeStyle = C.line;
  ctx.lineWidth = Math.max(1, s);
  ctx.beginPath();
  ctx.moveTo(0, Math.round(top) + 0.5);
  ctx.lineTo(W, Math.round(top) + 0.5);
  ctx.stroke();
  ctx.strokeRect(s / 2, s / 2, W - s, H - s);
}

/** Resolves to null when the capture fails: the project then gets its typographic poster. */
async function loadShot(p: Project): Promise<HTMLImageElement | null> {
  if (!p.shot) return null;
  const im = new Image();
  // asks for the 828 px version (the 2x of 414): these posters are 800 px wide
  im.src = getImageProps({ src: p.shot.src, alt: '', width: 414, height: 259 }).props.src;
  try {
    await im.decode();
    return im;
  } catch {
    return null;
  }
}

function drawPoster(ctx: CanvasRenderingContext2D, format: PosterFormat, C: Palette, p: Project, index: number, fonts: Fonts, shot: HTMLImageElement | null) {
  const { width: W, height: H } = POSTER_SIZE[format];
  const s = W / DESIGN_WIDTH[format]; // CSS px → canvas px
  const padX = 18 * s;
  const padTop = 16 * s;
  const padBottom = 18 * s;
  const fig = String(index).padStart(2, '0');

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.setLineDash([]);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  setTracking(ctx, 0);

  // charcoal ground (flat: colour belongs to imagery, not to the sheet)
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  if (shot) {
    drawShot(ctx, format, C, p, fig, fonts, shot);
    ctx.restore();
    return;
  }

  // blueprint grid (24 px cells at design size)
  const cell = 24 * s;
  const lw = Math.max(1, s * 0.85);
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let x = cell - s; x < W; x += cell) {
    ctx.moveTo(Math.round(x) + lw / 2, 0);
    ctx.lineTo(Math.round(x) + lw / 2, H);
  }
  for (let y = cell - s; y < H; y += cell) {
    ctx.moveTo(0, Math.round(y) + lw / 2);
    ctx.lineTo(W, Math.round(y) + lw / 2);
  }
  ctx.stroke();

  // big outlined index numeral, bottom-right, bleeding off the edge
  const numSize = Math.min(0.42 * W, 0.62 * H);
  setFont(ctx, 500, numSize, fonts.disp);
  setTracking(ctx, TRACK * numSize);
  ctx.textAlign = 'right';
  ctx.strokeStyle = C.line;
  ctx.lineWidth = Math.max(1, s);
  ctx.lineJoin = 'miter';
  ctx.strokeText(fig, W - 14 * s, H + 0.07 * numSize);

  // top row: FIG label + kind
  const labelSize = 12 * s;
  setFont(ctx, 500, labelSize, fonts.text);
  setTracking(ctx, 0);
  ctx.textBaseline = 'middle';
  const topY = padTop + 8 * s;
  const figText = `FIG. ${fig} · ${p.year}`.toUpperCase();
  ctx.textAlign = 'left';
  ctx.fillStyle = C.ink;
  ctx.fillText(figText, padX, topY);
  const figW = ctx.measureText(figText).width;
  const kindMax = W - padX * 2 - figW - 16 * s;
  if (kindMax > 40 * s) {
    ctx.textAlign = 'right';
    ctx.fillStyle = C.mute;
    ctx.fillText(ellipsize(ctx, shortKind(p.kind).toUpperCase(), kindMax), W - padX, topY);
  }

  // check badges (bottom), wrapped into rows
  const chkSize = 12 * s;
  setFont(ctx, 500, chkSize, fonts.text);
  setTracking(ctx, 0);
  const bh = 24 * s;
  const gap = 6 * s;
  const maxRow = W - padX * 2;
  const badges = p.checks.map((check) => {
    const text = check.toUpperCase();
    return { text, w: 8 * s + 6 * s + 7 * s + ctx.measureText(text).width + 8 * s };
  });
  const rows: (typeof badges)[] = [[]];
  let rowW = 0;
  for (const b of badges) {
    const add = (rows[rows.length - 1].length ? gap : 0) + b.w;
    if (rows[rows.length - 1].length && rowW + add > maxRow) {
      rows.push([b]);
      rowW = b.w;
    } else {
      rows[rows.length - 1].push(b);
      rowW += add;
    }
  }
  const blockH = rows.length * bh + (rows.length - 1) * gap;
  let y = H - padBottom - blockH;
  const dashY = y - 12 * s;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const row of rows) {
    let x = padX;
    for (const b of row) {
      ctx.fillStyle = C.chkBg;
      ctx.fillRect(x, y, b.w, bh);
      ctx.fillStyle = C.dot;
      ctx.beginPath();
      ctx.arc(x + 8 * s + 3 * s, y + bh / 2, 3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.chkInk;
      ctx.fillText(b.text, x + 8 * s + 6 * s + 7 * s, y + bh / 2 + 0.5 * s);
      x += b.w + gap;
    }
    y += bh + gap;
  }

  // dashed rule above the checks
  ctx.strokeStyle = C.line;
  ctx.lineWidth = Math.max(1, s);
  ctx.setLineDash([4 * s, 3 * s]);
  ctx.beginPath();
  ctx.moveTo(padX, Math.round(dashY) + 0.5);
  ctx.lineTo(W - padX, Math.round(dashY) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // the name: display recipe, as large as it fits, bottom-aligned above the rule
  const nameBottom = dashY - 12 * s;
  const nameTop = padTop + 16 * s + 16 * s;
  const maxSize = (format === 'portrait' ? 0.24 : 0.17) * W;
  const fit = fitName(ctx, p.name.toUpperCase(), fonts, W - padX * 2, maxSize, nameBottom - nameTop);
  setFont(ctx, 500, fit.size, fonts.disp);
  setTracking(ctx, TRACK * fit.size);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ink;
  const lh = LINE * fit.size;
  const lastBaseline = nameBottom - lh + BASELINE * fit.size; // baseline inside a .906em line box
  fit.lines.forEach((line, i) => {
    ctx.fillText(line, padX, lastBaseline - (fit.lines.length - 1 - i) * lh);
  });

  // hairline frame, square, with a small cream square on each corner (Atlas panels)
  const bw = Math.max(1, s);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = bw;
  ctx.strokeRect(bw / 2, bw / 2, W - bw, H - bw);
  const mark = Math.round(4 * s);
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, mark, mark);
  ctx.fillRect(W - mark, 0, mark, mark);
  ctx.fillRect(0, H - mark, mark, mark);
  ctx.fillRect(W - mark, H - mark, mark, mark);

  ctx.restore();
}

function encode(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(canvas.toDataURL('image/jpeg', 0.92));
      return;
    }
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/jpeg', 0.92)), 'image/jpeg', 0.92);
  });
}

const yieldToMain = () => new Promise<void>((r) => window.setTimeout(r, 0));

async function render(format: PosterFormat, palette: PosterPalette): Promise<string[]> {
  const [fonts, shots] = await Promise.all([loadFonts(), Promise.all(PROJECTS.map(loadShot))]);
  const { width, height } = POSTER_SIZE[format];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('2D canvas unavailable');
  const urls: string[] = [];
  for (let i = 0; i < PROJECTS.length; i++) {
    drawPoster(ctx, format, PALETTES[palette], PROJECTS[i], i + 1, fonts, shots[i]);
    urls.push(await encode(canvas));
    await yieldToMain(); // one poster per task: no long main-thread blocks
  }
  return urls;
}
