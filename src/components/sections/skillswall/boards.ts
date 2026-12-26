import { GROUPS, PROJECTS } from '@/content/skills';
import type { Lang } from '@/components/site/SiteProvider';

/** Lanes of the grid (rows before the -45deg turn). 7 lanes x 9 columns = 63 boards. */
export const LANES = 7;
/** Where the total board sits in the first set, a little ahead of the grid's centre. */
const TOTAL_AT = 37;

export type Board = {
  key: string;
  name: string;
  /** English group name (also the lookup key for its translation) */
  group: string;
  /** projects that prove it */
  n: number;
  /** index of its group in WALL_GROUPS (-1 for the total board) */
  gi: number;
  /** 0-3: which fill the board gets */
  tone: number;
  total?: boolean;
};

/** Spanish names for the groups; technologies keep their names. */
export const GROUP_ES: Record<string, string> = {
  Languages: 'Lenguajes',
  Frontend: 'Frontend',
  Backend: 'Backend',
  Databases: 'Bases de datos',
  'Testing & QA': 'Pruebas y QA',
  Security: 'Seguridad',
  'DevOps & cloud': 'DevOps y nube',
  Mobile: 'Móvil',
  AI: 'IA',
  'Commerce & ads': 'Tiendas y pauta',
  'Automation & video': 'Automatización y video',
  Practices: 'Prácticas',
};

/**
 * Technologies the wall can claim as "used in a shipped or tested project". An entry with a
 * note is exposure through teammates (not mastery), so it stays off the wall; the matrix
 * below still lists it with that caveat.
 */
export const WALL_GROUPS = GROUPS.map(([g, techs]) => [g, techs.filter((t) => !t[2])] as const).filter(([, t]) => t.length > 0);

export const TOTAL_TOOLS = WALL_GROUPS.reduce((sum, [, t]) => sum + t.length, 0);
export const TOTAL_PROJECTS = PROJECTS.length;

/** What a group filter reports: its tools on the wall and the distinct projects that prove them. */
export const GROUP_STATS = WALL_GROUPS.map(([group, techs]) => ({
  group,
  tools: techs.length,
  projects: new Set(techs.flatMap((tech) => tech[1])).size,
}));

/** The suite run: seconds the wave takes to cross the panel, and how much each lane lags the one before. */
export const RUN = { sweep: 1.8, skew: 0.2 } as const;

function buildBoards(): Board[] {
  // One from each group in turn, so neighbours on the wall come from different groups.
  const list: Board[] = [];
  const rounds = Math.max(...WALL_GROUPS.map(([, t]) => t.length));
  for (let r = 0; r < rounds; r++) {
    WALL_GROUPS.forEach(([group, techs], gi) => {
      const t = techs[r];
      if (t) list.push({ key: t[0], name: t[0], group, gi, n: t[1].length, tone: 0 });
    });
  }
  list.splice(Math.min(TOTAL_AT, list.length), 0, { key: '·total', name: '', group: '', gi: -1, n: TOTAL_PROJECTS, tone: 3, total: true });
  // The grid is LANES rows tall: complete the last column by repeating from the start.
  for (let i = 0; list.length % LANES; i++) list.push({ ...list[i], key: `${list[i].key}·${i}` });
  return list.map((b, i) => {
    const lane = i % LANES;
    const col = Math.floor(i / LANES);
    return b.total ? b : { ...b, tone: (col + 2 * lane) % 4 };
  });
}

export const BOARDS: Board[] = buildBoards();
export const COLS = BOARDS.length / LANES;

/** Type size of a board's name as a share of the board's width: the longest word has to fit. */
export function nameScale(name: string): number {
  const word = Math.max(...name.split(/\s+/).map((w) => w.length));
  let s = word <= 6 ? 0.15 : word <= 8 ? 0.135 : word <= 10 ? 0.115 : 0.09;
  if (name.length > 18) s = Math.min(s, 0.105);
  if (name.length > 26) s = Math.min(s, 0.09);
  return s;
}

type Copy = {
  title: [string, string]; sentence: string; action: string; pause: string; list: string; projects: (n: number) => string; tools: string; total: string; group: (g: string) => string;
  all: string; filter: string; replay: string; running: (n: number) => string; passed: (n: number, p: number) => string; toolsN: (n: number) => string;
};

export const T: Record<Lang, Copy> = {
  en: {
    title: ['Tools,', 'proven.'],
    sentence: "Every board is a technology I've used in a shipped or tested project.",
    action: 'See the evidence matrix',
    pause: 'Pause',
    list: 'Technologies by group, with the number of projects that demonstrate each',
    projects: (n) => `${n} ${n === 1 ? 'project' : 'projects'}`,
    tools: 'tools',
    total: 'Total',
    group: (g) => g,
    all: 'All',
    filter: 'Filter by group',
    replay: 'Run again',
    running: (n) => `Running ${n} checks…`,
    passed: (n, p) => `${n} passed · ${p} projects · 0 failed`,
    toolsN: (n) => `${n} ${n === 1 ? 'tool' : 'tools'}`,
  },
  es: {
    title: ['Herramientas,', 'probadas.'],
    sentence: 'Cada tablero es una tecnología que usé en un proyecto entregado o probado.',
    action: 'Ver la matriz de evidencia',
    pause: 'Pausar',
    list: 'Tecnologías por grupo, con el número de proyectos que demuestra cada una',
    projects: (n) => `${n} ${n === 1 ? 'proyecto' : 'proyectos'}`,
    tools: 'herramientas',
    total: 'Total',
    group: (g) => GROUP_ES[g] ?? g,
    all: 'Todas',
    filter: 'Filtrar por grupo',
    replay: 'Ejecutar de nuevo',
    running: (n) => `Ejecutando ${n} pruebas…`,
    passed: (n, p) => `${n} aprobadas · ${p} proyectos · 0 fallidas`,
    toolsN: (n) => `${n} ${n === 1 ? 'herramienta' : 'herramientas'}`,
  },
};
