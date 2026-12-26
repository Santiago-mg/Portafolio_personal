import {
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  Vector3,
  type Texture,
} from 'three';
import { getClouds, requestClouds, subscribeClouds } from '@/components/fx/clouds/store';
import { clamp01, ease, glide, lerp, span, type Scene } from '../engine';
import { cloudMaterial, makeKit, makePhone, SCREEN_H, studio } from './kit';
import { Paper, type Hang } from './paper';

/* ---- the material ---- */
/** The featured landing: 6052 css px tall at 390 wide, cut in tiles of 1248 css px. */
const MAIN_PX = 6052;
const TILE_PX = (2048 * 390) / 640;
const MAIN_TILES = 5;
/** The other fourteen landings: visible height in css px (each file is cropped there). */
const OTHERS = [4000, 2400, 3600, 2300, 4400, 3050, 3500, 3100, 3000, 3100, 2400, 3150, 3600, 2350];
/** Where they hang: order from the centre outwards, so the loudest colours do not touch. */
const ORDER = [4, 0, 7, 6, 13, 2, 11, 5, 12, 8, 1, 9, 3, 10];

/* ---- tunables: progress marks ---- */
const OPEN = [0.1, 0.56] as const; // the main page unrolls
const BACK = [0.55, 0.7] as const; // the camera leaves
const FEED = [0.82, 0.95] as const; // the second store comes in

type Pose = { x: number; y: number; z: number; tx: number; ty: number; tz: number };
const mix = (a: Pose, b: Pose, k: number): Pose => ({
  x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k),
  tx: lerp(a.tx, b.tx, k), ty: lerp(a.ty, b.ty, k), tz: lerp(a.tz, b.tz, k),
});

/** The main page: flat on the phone, then loose in the air. */
const mainHang: Hang = {
  lean: (s, t) => {
    const q = s - SCREEN_H;
    if (q <= 0) return 0;
    const k = ease(clamp01(q / 1.6));
    return k * (0.5 * Math.sin(q * 0.58 + 0.2) + 0.12 * Math.sin(q * 1.3 + 1) + 0.035 * Math.sin(t * 0.8 + q * 0.7));
  },
  sway: (s) => {
    const q = s - SCREEN_H;
    return q <= 0 ? 0 : ease(clamp01(q / 3)) * 0.42 * Math.sin(q * 0.36);
  },
  turn: (s, t) => {
    const q = s - SCREEN_H;
    return q <= 0 ? 0 : ease(clamp01(q / 2.4)) * (0.32 * Math.sin(q * 0.5 + 0.5) + 0.03 * Math.sin(t * 0.6 + q * 0.4));
  },
};

/** Fifteen real landing pages: one pours out of a phone, then all of them hang in the dusk. */
export async function createPages(stage: HTMLElement): Promise<Scene> {
  const canvas = stage.querySelector<HTMLCanvasElement>('canvas[data-gl]');
  if (!canvas) throw new Error('canvas');
  const kit = makeKit(canvas);
  const scene = new ThreeScene();
  const cam = new PerspectiveCamera(32, 1, 0.1, 90);
  scene.fog = new Fog(new Color('#1f2624'), 20, 52);
  const env = studio(kit.renderer);
  const fill = new AmbientLight('#fffaf0', 2.05);
  scene.add(fill);
  const key = new DirectionalLight('#fff4e2', 1.15);
  key.position.set(-3, 5, 6);
  scene.add(key);

  /* ---- load: the featured page first, the rest while the reader is still on the phone ---- */
  const [tiles, feed] = await Promise.all([
    Promise.all(Array.from({ length: MAIN_TILES }, (_, i) => kit.load(`/show/land/main-${i}.webp`))),
    kit.load('/show/land/feed.webp'),
  ]);

  const px = (v: number) => v / 390;
  const main = new Paper(
    tiles.map((map, i) => ({ map, from: px(i * TILE_PX), to: px(Math.min(MAIN_PX, (i + 1) * TILE_PX)) })),
    mainHang,
    SCREEN_H / 2,
  );
  const phone = makePhone(env.map);
  const first = new Group();
  first.add(phone, main.group);
  scene.add(first);

  const second = makePhone(env.map);
  const feedPic = new Mesh(new PlaneGeometry(1, SCREEN_H), new MeshBasicMaterial({ map: feed, fog: false }));
  feedPic.position.z = 0.002;
  second.add(feedPic);
  second.visible = false;
  scene.add(second);

  /* ---- the other pages ---- */
  type Hung = { paper: Paper; len: number; delay: number };
  const hung: Hung[] = [];
  let disposed = false;
  const hangOne = (k: number, map: Texture) => {
    const slot = ORDER.indexOf(k);
    const side = slot % 2 ? 1 : -1;
    const rank = Math.floor(slot / 2) + 1;
    const seed = k * 1.7;
    const len = px(OTHERS[k]);
    const paper = new Paper([{ map, from: 0, to: len }], {
      lean: (s, t) => 0.2 * Math.sin(s * 0.55 + seed) + 0.05 * Math.sin(t * 0.7 + s * 0.6 + seed),
      sway: (s) => 0.12 * Math.sin(s * 0.5 + seed),
      turn: (s, t) => -side * 0.16 + 0.16 * Math.sin(s * 0.42 + seed) + 0.04 * Math.sin(t * 0.5 + seed + s * 0.3),
    });
    paper.group.position.set(side * (0.55 + rank * 1.34), 1.6 + 1.5 * Math.sin(seed * 2.1), -1.4 - rank * 0.85 - (k % 3) * 0.7);
    paper.group.visible = false;
    scene.add(paper.group);
    hung.push({ paper, len, delay: rank * 0.012 });
  };
  void (async () => {
    for (const k of ORDER) {
      if (disposed) return;
      try {
        const map = await kit.load(`/show/land/b${String(k).padStart(2, '0')}.webp`);
        if (!disposed) hangOne(k, map);
      } catch {
        /* one page fewer in the sky */
      }
    }
  })();

  /* ---- clouds: the site's own painted textures, at several depths ---- */
  const puffs: { m: Mesh<PlaneGeometry, ReturnType<typeof cloudMaterial>>; x: number; v: number; o: number; near: boolean }[] = [];
  const addClouds = async () => {
    const c = getClouds();
    if (!c || disposed || puffs.length) return;
    const [bank, left, right, haze] = await Promise.all([c.bank.dusk, c.left.dusk, c.right.dusk, c.haze.dusk].map(kit.load));
    if (disposed) return;
    // [texture, aspect, width, x, y, z, opacity]
    const plan: [Texture, number, number, number, number, number, number][] = [
      [bank, 3.2, 7, -0.4, -2.3, -1.6, 0.85],
      [left, 1.6, 3.6, -2.5, -4.6, 0.7, 0.7],
      [right, 1.6, 3.8, 2.6, -6.6, 0.2, 0.75],
      [left, 1.6, 3.2, -2.2, -9.2, 0.9, 0.6],
      [right, 1.6, 4, 2.4, -11.6, -0.8, 0.75],
      [bank, 3.2, 40, 0, 5.2, -13, 0.95],
      [bank, 3.2, 44, 6, -15.4, -9, 1],
      [left, 1.6, 17, -13, -12.4, -6, 0.9],
      [right, 1.6, 18, 14, -12.8, -4.5, 0.9],
      [haze, 3.2, 38, -4, -3.5, -14, 0.7],
      [haze, 3.2, 30, 7, -9, -2.6, 0.38],
      [bank, 3.2, 26, -4, -16.6, 1.2, 0.95],
    ];
    plan.forEach(([map, asp, w, x, y, z, o], i) => {
      const m = new Mesh(new PlaneGeometry(w, w / asp), cloudMaterial(map, o));
      m.position.set(x, y, z);
      m.renderOrder = 10 + i;
      scene.add(m);
      puffs.push({ m, x, o, near: w < 8, v: (i % 2 ? 1 : -1) * (0.1 + (i % 4) * 0.05) * Math.sqrt(w / 6) });
    });
  };
  const stopClouds = subscribeClouds(() => void addClouds());
  requestClouds();
  void addClouds();

  /* ---- camera ---- */
  const look = new Vector3();
  const sky = stage.querySelector<HTMLElement>('[data-sky]');
  let portrait = false;

  const pose = (p: number, t: number, out: number): Pose => {
    const wide = !portrait;
    // 1 · the phone, seen a little from the side
    const a0 = lerp(0.62, 0.3, glide(p, 0, OPEN[0])) + Math.sin(t * 0.35) * 0.03;
    const d0 = wide ? 4.9 : 6.7;
    const hold: Pose = { x: Math.sin(a0) * d0, y: 0.25, z: Math.cos(a0) * d0, tx: 0, ty: 0, tz: 0 };
    // 2 · down the page, a bit above the roll
    const read = Math.max(0, out - (wide ? 0.72 : 1.1));
    const [x, y, z] = main.at(read);
    const q = span(p, OPEN[0], OPEN[1]);
    const a1 = lerp(0.3, 0, ease(clamp01(q * 4))) - 0.46 * Math.sin(q * Math.PI * 2.1);
    const d1 = wide ? 4.5 : 6.6;
    const ride: Pose = { x: x * 0.6 + Math.sin(a1) * d1, y: y + 0.35, z: z + Math.cos(a1) * d1, tx: x * 0.6, ty: y, tz: z };
    let c = mix(hold, ride, glide(p, OPEN[0], OPEN[0] + 0.07));
    // 3 · far enough to see all fifteen
    const drift = Math.sin(t * 0.12) * 0.5 + lerp(-1.2, 1.2, span(p, BACK[0], FEED[1]));
    const all: Pose = { x: drift, y: -5.6, z: wide ? 24.5 : 36, tx: 0, ty: -5.4, tz: -2 };
    c = mix(c, all, glide(p, BACK[0], BACK[1]));
    // 4 · the second phone, in front of them
    const a4 = lerp(-0.7, -0.24, glide(p, FEED[0], 1)) + Math.sin(t * 0.3) * 0.03;
    const d4 = wide ? 5.1 : 6.9;
    const sp = second.position;
    const near: Pose = { x: sp.x + Math.sin(a4) * d4, y: sp.y + 0.2, z: sp.z + Math.cos(a4) * d4, tx: sp.x, ty: sp.y, tz: sp.z };
    return mix(c, near, glide(p, FEED[0], FEED[1]));
  };
  second.position.set(0, -5.6, 14);

  const frame = (p: number, t: number): boolean => {
    const { w, h } = kit.size();
    const opening = span(p, OPEN[0], OPEN[1]);
    const out = lerp(SCREEN_H, main.length, opening * 0.35 + ease(opening) * 0.65);
    const printed = lerp(SCREEN_H, main.length, glide(p, OPEN[0] - 0.015, OPEN[0] + 0.05));
    main.set(Math.min(out, printed), printed, t);
    const far = glide(p, BACK[0], BACK[1]);
    for (const { paper, len, delay } of hung) {
      const k = span(p, BACK[0] - 0.04 + delay, BACK[1] + 0.03 + delay);
      paper.group.visible = k > 0;
      if (k > 0) paper.set(Math.max(0.02, len * ease(k)), len, t);
    }
    second.visible = p > FEED[0] - 0.02;
    for (const { m, x, v, o, near } of puffs) {
      m.position.x = x + Math.sin(t * 0.06 * Math.sign(v) + x) * Math.abs(v) * 2;
      // The clouds you pass on the way down would look like cut-outs from far away.
      m.material.uniforms.k.value = near ? o * (1 - far) : o;
    }

    const c = pose(p, t, out);
    cam.position.set(c.x, c.y, c.z);
    cam.lookAt(look.set(c.tx, c.ty, c.tz));
    // Keep the subject clear of the copy: right of it on wide screens, above it on phones.
    const near = 1 - far * (1 - glide(p, FEED[0], FEED[1]));
    const ox = portrait ? 0 : -w * 0.17 * near;
    const oy = portrait ? h * lerp(0.07, 0.17, near) : 0;
    cam.setViewOffset(w, h, ox, oy, w, h);
    // The pages step back when the second phone arrives.
    const dim = 1 - 0.62 * glide(p, FEED[0], FEED[1]);
    fill.intensity = 2.05 * dim;
    key.intensity = 1.15 * dim;
    if (sky) sky.style.opacity = String(0.25 + 0.75 * glide(p, 0.02, 0.3) * (1 - 0.6 * glide(p, 0.95, 1)));
    kit.renderer.render(scene, cam);
    return true; // wind
  };

  return {
    frame,
    resize: () => {
      kit.resize(cam);
      portrait = kit.size().portrait;
    },
    dispose: () => {
      disposed = true;
      stopClouds();
      env.free();
      kit.dispose(scene);
    },
  };
}
