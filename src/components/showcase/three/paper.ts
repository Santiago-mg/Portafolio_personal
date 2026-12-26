import { BackSide, BufferAttribute, BufferGeometry, DynamicDrawUsage, FrontSide, Group, Mesh, MeshLambertMaterial, type Texture } from 'three';

/** Shape of a hanging page: how far it leans, sways and turns at arc length `s`. */
export type Hang = {
  /** lean of the tangent away from straight down (rad) */
  lean: (s: number, t: number) => number;
  /** sideways offset */
  sway: (s: number, t: number) => number;
  /** turn around the vertical (rad) */
  turn: (s: number, t: number) => number;
};

type Tile = { map: Texture; from: number; to: number };

const STEP = 0.032; // arc length between rows, in page widths
const SHEET = 0.016; // paper thickness once rolled up
const CORE = 0.075; // radius of the empty core
const BACK = '#e4dfcc'; // the reverse of the page

/**
 * A web page as one long strip of paper. Everything after `out` is still rolled up, print inside,
 * so the roll travels down as the page opens. Rows are placed on the CPU: a page is a few
 * hundred of them.
 */
export class Paper {
  readonly group = new Group();
  readonly length: number;
  private readonly n: number;
  private readonly strips: { geo: BufferGeometry; pos: Float32Array; nor: Float32Array; a: number; b: number }[] = [];
  /** centre line: x, y, z, lean, turn per row */
  private readonly line: Float32Array;
  private readonly hang: Hang;
  private readonly start: number;

  constructor(tiles: Tile[], hang: Hang, start = 0) {
    this.hang = hang;
    this.start = start;
    this.length = tiles[tiles.length - 1].to;
    this.n = Math.ceil(this.length / STEP);
    this.line = new Float32Array((this.n + 1) * 5);
    const ds = this.length / this.n;
    for (const { map, from, to } of tiles) {
      const a = Math.floor(from / ds);
      const b = Math.min(this.n, Math.ceil(to / ds));
      const rows = b - a + 1;
      const pos = new Float32Array(rows * 6);
      const nor = new Float32Array(rows * 6);
      const uv = new Float32Array(rows * 4);
      const idx: number[] = [];
      for (let i = 0; i < rows; i++) {
        // Rows are shared between tiles, so clamp: the seam lands on the row, not past the image.
        const v = 1 - Math.min(1, Math.max(0, ((a + i) * ds - from) / (to - from)));
        uv.set([0, v, 1, v], i * 4);
        if (i < rows - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage));
      geo.setAttribute('normal', new BufferAttribute(nor, 3).setUsage(DynamicDrawUsage));
      geo.setAttribute('uv', new BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const front = new Mesh(geo, new MeshLambertMaterial({ map, side: FrontSide }));
      const back = new Mesh(geo, new MeshLambertMaterial({ color: BACK, side: BackSide }));
      front.frustumCulled = back.frustumCulled = false;
      this.group.add(front, back);
      this.strips.push({ geo, pos, nor, a, b });
    }
  }

  /** Centre-line height at arc length `s` (after the last `set`). */
  at(s: number): [number, number, number] {
    const i = Math.min(this.n, Math.max(0, Math.round((s / this.length) * this.n))) * 5;
    return [this.line[i], this.line[i + 1], this.line[i + 2]];
  }

  /** Opens the page up to `out`; `shown` limits how much paper exists yet (page being printed). */
  set(out: number, shown: number, t: number): void {
    const { n, line, hang } = this;
    const ds = this.length / n;
    let y = this.start;
    let z = 0;
    const last = Math.min(n, Math.max(1, Math.round(out / ds)));
    for (let i = 0; i <= last; i++) {
      const s = i * ds;
      const lean = hang.lean(s, t);
      if (i) {
        y -= Math.cos(lean) * ds;
        z += Math.sin(lean) * ds;
      }
      line.set([hang.sway(s, t), y, z, lean, hang.turn(s, t)], i * 5);
    }
    if (last < n) {
      // The roll sits on the printed side; its radius shrinks as paper leaves it.
      const k = last * 5;
      const lean0 = line[k + 3];
      const rest = Math.max(0, Math.min(n, Math.round(shown / ds)) - last) * ds;
      const r0 = Math.sqrt(CORE * CORE + (rest * SHEET) / Math.PI);
      let a = 0;
      let r = r0;
      const cy = line[k + 1] + Math.sin(lean0) * r0;
      const cz = line[k + 2] + Math.cos(lean0) * r0;
      for (let i = last + 1; i <= n; i++) {
        const q = (i - last) * ds;
        if (q <= rest) {
          r = Math.sqrt(Math.max(CORE * CORE, r0 * r0 - (q * SHEET) / Math.PI));
          a += ds / r;
        }
        const th = lean0 + a;
        line.set([line[k], cy - Math.sin(th) * r, cz - Math.cos(th) * r, th, line[k + 4]], i * 5);
      }
    }
    for (const { geo, pos, nor, a, b } of this.strips) {
      for (let i = a; i <= b; i++) {
        const k = i * 5;
        const j = (i - a) * 6;
        const cx = Math.cos(line[k + 4]) * 0.5;
        const sz = Math.sin(line[k + 4]) * 0.5;
        pos[j] = line[k] - cx;
        pos[j + 1] = line[k + 1];
        pos[j + 2] = line[k + 2] - sz;
        pos[j + 3] = line[k] + cx;
        pos[j + 4] = line[k + 1];
        pos[j + 5] = line[k + 2] + sz;
        const ny = Math.sin(line[k + 3]);
        const nz = Math.cos(line[k + 3]);
        const nx = -sz * 2 * nz;
        nor[j] = nor[j + 3] = nx;
        nor[j + 1] = nor[j + 4] = ny;
        nor[j + 2] = nor[j + 5] = nz * cx * 2;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.normal.needsUpdate = true;
    }
  }
}
