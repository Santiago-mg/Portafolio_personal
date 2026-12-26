/**
 * The evidence behind the skills: every technology maps to the projects that prove it.
 * Shared by the Skills matrix and the skills wall so both always tell the same story.
 */

/** [id, label] — the projects a technology can be demonstrated in. */
export const PROJECTS: [string, string][] = [
  ['cp', 'CelularPro'], ['oc', 'OpenCart QA'], ['lf', 'LandingForge'], ['ep', 'EstadiaPro'],
  ['mb', 'Mi Boleta'], ['mv', 'Movies (Flutter)'], ['re', 'Real Estate API'], ['dv', 'Dream Vacation'],
  ['pc', 'Spring PetClinic'], ['kn', 'Knote'], ['py', 'Payroll system'], ['bn', 'Battleship'], ['bk', 'Bookings platform'],
  ['mf', 'Mercado Fijo'], ['ps', 'Phone store'], ['vd', 'Video pipeline'],
];
/** Everything with a repository on Git. */
const ALL = PROJECTS.map((p) => p[0]).filter((id) => !['mf', 'ps', 'vd'].includes(id));
const WEB = ['cp', 'oc', 'lf', 'ep', 'mb', 're', 'dv', 'bk'];

/** [name, project ids, optional note] */
export type Tech = [name: string, ids: string[], note?: string];

export const GROUPS: [string, Tech[]][] = [
  ['Languages', [['TypeScript', ['cp', 'lf', 'mb', 'oc']], ['JavaScript', ['ep', 're', 'dv', 'ps']], ['Dart', ['mv']], ['PHP', ['oc']], ['Python', ['py', 'bn', 'bk', 'vd']], ['SQL', ['cp', 'oc', 'lf', 'ep', 're', 'dv', 'py']]]],
  ['Frontend', [['React 18', ['cp', 'mb', 'dv']], ['Next.js', ['lf']], ['Vite', ['cp', 'mb', 'dv']], ['Tailwind CSS', ['lf', 'ep']], ['React Router', ['cp', 'mb']], ['RHF + Zod', ['cp', 'mb']], ['Radix UI', ['lf']], ['Motion · Lenis', ['lf', 'cp']], ['Pug SSR', ['ep']], ['Accessibility', ['cp', 'lf', 'oc']]]],
  ['Backend', [['Node.js + Express', ['cp', 'ep', 're', 'dv']], ['Clean Architecture', ['cp', 're']], ['Prisma', ['cp']], ['Sequelize', ['ep', 're']], ['JWT · bcrypt · Helmet', ['cp', 'ep', 're', 'lf']], ['Zod · Joi', ['cp', 'lf', 're']], ['FastAPI', ['bk']], ['REST APIs', WEB]]],
  ['Databases', [['PostgreSQL', ['cp', 're', 'lf', 'py']], ['MySQL', ['ep', 'dv', 'oc']], ['SQLite · Drift', ['lf', 'mv']], ['Firestore', ['mv']], ['Supabase', ['re', 'bk']]]],
  ['Testing & QA', [['Vitest', ['cp', 'oc']], ['Jest', ['ep']], ['PHPUnit · Hamcrest · PCOV', ['oc']], ['Testing Library', ['cp']], ['Cypress', ['cp', 'oc']], ['Playwright', ['cp', 'oc', 'lf']], ['Serenity/JS · Cucumber', ['cp', 'oc']], ['Katalon Studio', ['cp']], ['Test Agents · Stagehand', ['cp']], ['Argos', ['cp']], ['axe-core', ['cp']], ['Load testing', ['cp', 'oc']], ['unittest', ['py', 'bn']], ['Autify · Momentic · ReportPortal', ['cp'], 'Used by teammates — exposure, not mastery']]],
  ['Security', [['SonarQube', ['cp', 'oc']], ['Semgrep · OWASP ZAP', ['oc']], ['OWASP Top 10', ['oc']], ['npm / composer audit', ['oc']], ['Secrets management', ['oc', 'lf']]]],
  ['DevOps & cloud', [['Docker · Compose', ['cp', 'ep', 'dv', 'oc']], ['Jenkins', ['cp', 'oc', 'pc']], ['GitHub Actions', ['dv']], ['Kubernetes', ['ep', 'kn']], ['Vercel', ['cp']], ['Render', ['mb']], ['nginx', ['cp']], ['Git · GitHub', ALL]]],
  ['Mobile', [['Flutter', ['mv']]]],
  ['AI', [['Gemini API', ['lf']], ['AI in testing', ['cp']]]],
  ['Commerce & ads', [['Shopify · Liquid', ['mf', 'ps']], ['Landing pages', ['mf', 'lf']], ['TikTok Ads', ['mf']], ['Margin · CPA · ROAS', ['mf']], ['Dropi', ['mf']]]],
  ['Automation & video', [['AI agents', ['mf']], ['Browser automation', ['mf', 'cp']], ['FFmpeg', ['vd']], ['Whisper', ['vd']], ['CapCut', ['vd']]]],
  ['Practices', [['Clean Arch · Repository · MVC', ['cp', 're', 'mv', 'lf', 'py', 'bn']], ['TDD · BDD · Screenplay', ['oc', 'cp']], ['Offline-first sync', ['mv']], ['CI/CD · Quality Gates', ['cp', 'oc']]]],
];

export const BY_NAME = new Map<string, Tech>(GROUPS.flatMap((g) => g[1]).map((t) => [t[0], t]));
