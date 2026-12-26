import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  DoubleSide,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  Line,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  Vector3,
  type Texture,
} from 'three';
import { FRAME_AT } from '../cutData';
import { clamp01, ease, glide, lerp, span, type Scene } from '../engine';
import { makeKit, makePhone, studio } from './kit';

/* ---- the drawing ---- */
const GAP = 5.4; // distance between stations
const STATIONS = 6;
const END = GAP * (STATIONS - 1) + 4.2;
const START = -5.4;
const BELT_Z = 0.95; // half width of the belt
const FRAMES = [2, 39, 57, 80, 97, 104]; // stills of the edit that leave the last machine
const CARDS = 6;

/* ---- tunables ---- */
/** Progress at which the product is inside each station. */
const AT = [0.13, 0.29, 0.43, 0.53, 0.67, 0.79] as const;
const WIDE = [0.84, 0.94] as const; // the camera steps back

/**
 * The daily product line as a moving isometric drawing: cream hairlines on charcoal, green once a
 * station has passed. What travels on the belt is real: the product, its images, the page, the video.
 */
export async function createLine(stage: HTMLElement): Promise<Scene> {
  const canvas = stage.querySelector<HTMLCanvasElement>('canvas[data-gl]');
  if (!canvas) throw new Error('canvas');
  const marks = Array.from(stage.querySelectorAll<HTMLElement>('[data-mark]'));
  const kit = makeKit(canvas);
  const scene = new ThreeScene();
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
  const css = getComputedStyle(stage);
  const token = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
  const ground = token('--sc-ground', '#181818');
  const INK = token('--ink', '#fffde0');
  const PASS = token('--pass-ink', '#5bd995');
  const env = studio(kit.renderer);

  const [cards, page, stills] = await Promise.all([
    Promise.all(Array.from({ length: CARDS }, (_, i) => kit.load(`/show/line/c${i}.webp`))),
    kit.load('/show/line/page.webp'),
    Promise.all(FRAMES.map((i) => kit.load(`/show/cut/${String(Math.min(i, FRAME_AT.length - 1)).padStart(3, '0')}.webp`))),
  ]);

  /* ---- drawing kit: every solid is a ground-coloured body plus its edges ---- */
  const body = new MeshBasicMaterial({ color: ground, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: DoubleSide });
  const ink = (o: number) => new LineBasicMaterial({ color: INK, transparent: true, opacity: o });
  const box = (g: Group, m: LineBasicMaterial, w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => {
    const geo = new BoxGeometry(w, h, d);
    const solid = new Mesh(geo, body);
    const edge = new LineSegments(new EdgesGeometry(geo), m);
    solid.position.set(x, y, z);
    edge.position.copy(solid.position);
    solid.rotation.z = edge.rotation.z = tilt;
    g.add(solid, edge);
    return [solid, edge] as const;
  };
  const wire = (pts: [number, number, number][], m: LineBasicMaterial, loop = false) => {
    const v = pts.map((p) => new Vector3(...p));
    if (loop) v.push(v[0]);
    return new Line(new BufferGeometry().setFromPoints(v), m);
  };

  /* ---- belt ---- */
  const base = new Group();
  const beltInk = ink(0.34);
  const slatInk = ink(0.16);
  box(base, beltInk, END - START, 0.22, BELT_Z * 2, (START + END) / 2, -0.11, 0);
  for (let x = START + 1.2; x < END; x += 2.7) {
    for (const z of [-0.72, 0.72]) box(base, slatInk, 0.12, 1.5, 0.12, x, -0.97, z);
  }
  const slats = new Group();
  const SLAT = 0.45;
  for (let x = START; x < END; x += SLAT) slats.add(wire([[x, 0.002, -BELT_Z], [x, 0.002, BELT_Z]], slatInk));
  base.add(slats);
  // floor marks
  for (const z of [-3.2, 3.2]) base.add(wire([[START - 2, -1.72, z], [END + 2, -1.72, z]], ink(0.1)));
  scene.add(base);

  /* ---- stations ---- */
  type Station = { g: Group; line: LineBasicMaterial; lamp: MeshBasicMaterial; fx: (k: number, t: number) => void };
  const stations: Station[] = [];
  const station = (i: number, build: (g: Group, line: LineBasicMaterial) => (k: number, t: number) => void) => {
    const g = new Group();
    const line = ink(0.62);
    g.position.x = i * GAP;
    for (const z of [-1.34, 1.34]) for (const x of [-0.86, 0.86]) box(g, line, 0.16, 2.5, 0.16, x, 0.75 - 0.5, z);
    box(g, line, 2.1, 1.05, 3.05, 0, 2.02, 0);
    const lampMat = new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.35 });
    const lamp = new Mesh(new CircleGeometry(0.085, 20), lampMat);
    lamp.position.set(-0.78, 2.3, 1.53);
    g.add(lamp);
    // vents
    for (let k = 0; k < 4; k++) g.add(wire([[0.35 + k * 0.14, 1.72, 1.53], [0.35 + k * 0.14, 2.32, 1.53]], line));
    const fx = build(g, line);
    scene.add(g);
    stations.push({ g, line, lamp: lampMat, fx });
  };

  // 01 · four sources drop candidates; one stays on the belt
  const rejects: { m: readonly [Mesh, LineSegments]; from: [number, number, number]; keep: boolean; at: number }[] = [];
  station(0, (g, line) => {
    [-0.72, -0.24, 0.24, 0.72].forEach((x, k) => {
      box(g, line, 0.36, 1.1 + (k % 2) * 0.3, 0.36, x, 3.1 + (k % 2) * 0.15, k % 2 ? -0.55 : 0.45);
    });
    const loose = ink(0.6);
    for (let k = 0; k < 7; k++) {
      const m = box(g, loose, 0.42, 0.42, 0.42, 0, 0, 0);
      rejects.push({ m, from: [-4.2 + k * 0.42, 0.22, (k % 3) * 0.42 - 0.42], keep: false, at: 0.02 + k * 0.011 });
    }
    return () => {};
  });
  // 02 · a gauge
  const needle = new Group();
  station(1, (g, line) => {
    const dial: [number, number, number][] = [];
    for (let k = 0; k <= 32; k++) dial.push([Math.cos((k / 32) * Math.PI) * 0.72, Math.sin((k / 32) * Math.PI) * 0.72, 0]);
    const d = new Group();
    d.position.set(0, 2.66, 0.9);
    d.add(new Mesh(new CircleGeometry(0.72, 32, 0, Math.PI), body), wire(dial, line, true));
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      d.add(wire([[Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.01], [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.01]], line));
    }
    needle.add(wire([[0, 0, 0.02], [0, 0.6, 0.02]], line));
    d.add(needle);
    g.add(d);
    return (k, t) => {
      needle.rotation.z = lerp(1.35, -0.75, ease(k)) + (k > 0 && k < 1 ? Math.sin(t * 17) * 0.05 : 0);
    };
  });
  // 03 · the images fan out above the machine
  const fan: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  station(2, (g, line) => {
    box(g, line, 1.5, 0.3, 1.5, 0, 2.7, 0);
    return () => {};
  });
  // 04 · the template press
  const press = new Group();
  station(3, (g, line) => {
    box(press, line, 0.5, 1.5, 0.5, 0, 3.3, 0);
    box(press, line, 1.3, 0.16, 1.3, 0, 2.62, 0);
    g.add(press);
    return (k) => {
      press.position.y = 0.55 * Math.abs(Math.sin(k * Math.PI * 3)) * (k < 1 ? 1 : 0);
    };
  });
  // 05 · the check
  const tick = new Group();
  station(4, (g, line) => {
    const plate = box(tick, line, 1.7, 1.7, 0.12, 0, 0, 0);
    plate[0].renderOrder = 1;
    tick.add(wire([[-0.45, 0.02, 0.07], [-0.12, -0.34, 0.07], [0.48, 0.42, 0.07]], line));
    tick.position.set(0, 3.55, 0);
    g.add(tick);
    return (k) => {
      tick.rotation.y = lerp(-Math.PI, Math.PI / 4, ease(k));
    };
  });
  // 06 · a camera with two reels
  const reels: Group[] = [];
  station(5, (g, line) => {
    for (const x of [-0.62, 0.62]) {
      const r = new Group();
      const ring: [number, number, number][] = [];
      for (let k = 0; k < 40; k++) ring.push([Math.cos((k / 20) * Math.PI) * 0.58, Math.sin((k / 20) * Math.PI) * 0.58, 0]);
      r.add(new Mesh(new CircleGeometry(0.58, 40), body), wire(ring, line, true));
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        r.add(wire([[0, 0, 0.01], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.01]], line));
      }
      r.position.set(x, 3.18, 0.6);
      reels.push(r);
      g.add(r);
    }
    return (_, t) => reels.forEach((r) => { r.rotation.z = -t * 0.7; });
  });

  /* ---- what travels ---- */
  const item = new Group();
  scene.add(item);
  const crateInk = ink(0.9);
  const crate = new Group();
  box(crate, crateInk, 1.15, 1.15, 1.15, 0, 0.575, 0);
  item.add(crate);
  const pic = (map: Texture, w: number, h: number, o = 1) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, side: DoubleSide, transparent: true, opacity: o }));
    return m as Mesh<PlaneGeometry, MeshBasicMaterial>;
  };
  // the chosen product, printed on the two faces the drawing shows
  const faces = [pic(cards[0], 0.7, 1.05), pic(cards[4], 0.7, 1.05)];
  faces[0].position.set(0, 0.575, 0.582);
  faces[1].position.set(0.582, 0.575, 0);
  faces[1].rotation.y = Math.PI / 2;
  crate.add(...faces);
  cards.forEach((map) => {
    const m = pic(map, 0.86, 1.29);
    m.visible = false;
    fan.push(m);
    scene.add(m);
  });
  const phone = makePhone(env.map, page);
  phone.scale.setScalar(1.02);
  phone.rotation.y = Math.PI / 4;
  phone.visible = false;
  scene.add(phone);
  const reel = stills.map((map) => {
    const m = pic(map, 0.8, 1.42);
    m.rotation.y = Math.PI / 4;
    m.visible = false;
    scene.add(m);
    return m;
  });

  /* ---- the way back: what the ads teach returns to the first station ---- */
  const loop = new CatmullRomCurve3(
    [[END + 0.4, 0, 0], [END + 2.6, 0, 0.6], [END + 3, 0, 3.6], [END - 1, 0, 5.6], [END / 2, 0, 5.8], [1, 0, 5.8], [START - 2.4, 0, 4.8], [START - 2.8, 0, 1.2], [START - 0.6, 0, 0]].map(([x, y, z]) => new Vector3(x, y, z)),
    false, 'catmullrom', 0.3,
  );
  const back = new Line(new BufferGeometry().setFromPoints(loop.getPoints(220)), new LineDashedMaterial({ color: PASS, dashSize: 0.34, gapSize: 0.26, transparent: true, opacity: 0 }));
  back.computeLineDistances();
  scene.add(back);
  const dots = Array.from({ length: 7 }, () => {
    const d = new Mesh(new CircleGeometry(0.13, 16), new MeshBasicMaterial({ color: PASS, side: DoubleSide, transparent: true, opacity: 0 }));
    scene.add(d);
    return d;
  });

  /* ---- movement ---- */
  /** Belt position: glides between stations and lingers inside each one. */
  const along = (p: number) => {
    let x = lerp(START + 1.4, 0, ease(span(p, 0, AT[0])));
    for (let i = 1; i < STATIONS; i++) x += GAP * ease(span(p, lerp(AT[i - 1], AT[i], 0.22), AT[i]));
    return x + 3.2 * ease(span(p, AT[5] + 0.015, WIDE[1]));
  };
  const inside = (p: number, i: number) => span(p, AT[i] - 0.035, AT[i] + 0.035);
  const dir = new Vector3(1, 0.8, 1).normalize().multiplyScalar(60);
  const look = new Vector3();
  const v = new Vector3();
  let portrait = false;
  let w = 1;
  let h = 1;

  const frame = (p: number, t: number): boolean => {
    const x = along(p);
    slats.position.x = ((x - START) % SLAT + SLAT) % SLAT;
    stations.forEach((s, i) => {
      const k = inside(p, i);
      s.line.color.lerpColors(INK, PASS, ease(k));
      s.line.opacity = lerp(0.5, 0.85, k);
      s.lamp.color.lerpColors(INK, PASS, k);
      s.lamp.opacity = lerp(0.35, 1, k);
      s.fx(k, t);
    });

    // candidates: they queue, and all but one leave the belt sideways at the first station
    rejects.forEach(({ m, from, at }, k) => {
      const go = ease(span(p, at, at + 0.07));
      const off = ease(span(p, AT[0] - 0.045 + k * 0.006, AT[0] + 0.02 + k * 0.006));
      const sign = k % 2 ? 1 : -1;
      for (const o of m) {
        o.position.set(from[0] + go * 2.6, from[1] + (1 - go) * 0 - off * off * 1.9, from[2] + sign * off * 2.4);
        o.rotation.x = sign * off * 1.4;
        o.visible = off < 1;
      }
    });

    // crate → product → phone
    const chosen = ease(inside(p, 0));
    const built = ease(span(p, AT[3] - 0.02, AT[3] + 0.03));
    item.position.x = x;
    crate.visible = built < 1;
    crate.scale.setScalar(lerp(lerp(0.55, 1, chosen), 0.6, built));
    crateInk.opacity = 0.9 * (1 - built);
    faces.forEach((f) => { f.material.opacity = chosen * (1 - built); });
    phone.visible = built > 0;
    phone.position.set(x, 1.16 + 0.02, 0);
    phone.scale.setScalar(1.02 * lerp(0.7, 1, built));

    // images: out of the machine, over the next one, into the page
    const born = span(p, AT[2] - 0.05, AT[2] + 0.03);
    const into = span(p, AT[3] - 0.06, AT[3] + 0.012);
    fan.forEach((m, i) => {
      const k = ease(clamp01(born * 1.9 - i * 0.16));
      const e = ease(clamp01(into * 1.7 - i * 0.13));
      m.visible = k > 0.001 && e < 0.999;
      if (!m.visible) return;
      const u = i - (CARDS - 1) / 2;
      const hx = GAP * 2 + (x - GAP * 2) * 0.75 + u * 0.72;
      const hy = 4.02 + Math.sin(t * 1.1 + i) * 0.05 - Math.abs(u) * 0.08;
      const hz = -u * 0.72;
      v.set(lerp(GAP * 2, hx, k), lerp(2.4, hy, k), lerp(0, hz, k));
      m.position.set(lerp(v.x, x, e), lerp(v.y, 1.5, e), lerp(v.z, 0, e));
      m.rotation.set(0, Math.PI / 4, 0);
      m.scale.setScalar(lerp(0.2, 1, k) * lerp(1, 0.3, e));
      m.material.opacity = Math.min(1, k * 2) * (1 - e * e);
    });

    // stills leave the camera behind the page
    const roll = span(p, AT[5] - 0.01, WIDE[1]);
    reel.forEach((m, i) => {
      const k = ease(clamp01(roll * 2 - i * 0.18));
      m.visible = k > 0.001;
      m.position.set(GAP * 5 + 0.9 + k * (0.4 + i * 0.62), 3.4 + k * (0.7 + 0.1 * Math.sin(t + i)), 0.4 + k * (0.9 - i * 0.62));
      m.scale.setScalar(0.35 + 0.65 * k);
      m.material.opacity = k;
    });

    // the loop
    const far = glide(p, WIDE[0], WIDE[1]);
    (back.material as LineDashedMaterial).opacity = far * 0.75;
    dots.forEach((d, i) => {
      loop.getPointAt((t * 0.055 + i / dots.length) % 1, v);
      d.position.copy(v);
      d.quaternion.copy(cam.quaternion);
      (d.material as MeshBasicMaterial).opacity = far;
    });

    /* camera */
    const vis = lerp(portrait ? 11.5 : 8.9, portrait ? 46 : 23, far);
    look.set(lerp(x + (portrait ? 0 : 0.7), GAP * 2.5 + 0.3, far), lerp(1.75, 0, far), lerp(0, 1.6, far));
    cam.position.copy(look).add(dir);
    cam.lookAt(look);
    const asp = w / h;
    cam.top = vis / 2;
    cam.bottom = -vis / 2;
    cam.left = (-vis * asp) / 2;
    cam.right = (vis * asp) / 2;
    cam.setViewOffset(w, h, portrait ? 0 : -w * lerp(0.16, 0.045, far), portrait ? h * 0.17 : -h * lerp(0.02, 0.075, far), w, h);
    cam.updateMatrixWorld();
    kit.renderer.render(scene, cam);

    /* station names, drawn as page text */
    marks.forEach((m, i) => {
      v.set(i * GAP - 1.05, 2.02 + (far > 0.5 ? 0.6 : 0), 1.53).project(cam);
      const near = 1 - clamp01(Math.abs(i * GAP - x) / (GAP * 1.35) - 0.35);
      m.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
      m.style.opacity = Math.max(near * (1 - far), portrait ? 0 : far).toFixed(3);
      m.toggleAttribute('data-on', inside(p, i) >= 1);
    });
    return true;
  };

  return {
    frame,
    resize: () => {
      ({ w, h, portrait } = kit.size());
      kit.resize(cam);
    },
    dispose: () => {
      env.free();
      kit.dispose(scene);
    },
  };
}
