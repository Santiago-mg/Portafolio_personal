import {
  ACESFilmicToneMapping,
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoToneMapping,
  Object3D,
  Path,
  PerspectiveCamera,
  PMREMGenerator,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  WebGLRenderer,
  type Camera,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Phone screen: 390 × 844 css px, with one world unit = one page width. */
export const SCREEN_H = 844 / 390;

export type Kit = {
  renderer: WebGLRenderer;
  size: () => { w: number; h: number; portrait: boolean };
  load: (src: string) => Promise<Texture>;
  resize: (cam: Camera) => void;
  dispose: (root: Object3D) => void;
};

/** Renderer, texture loading and clean-up shared by the WebGL chapters. Throws when WebGL is missing. */
export function makeKit(canvas: HTMLCanvasElement, film = false): Kit {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = film ? ACESFilmicToneMapping : NoToneMapping;
  const loader = new TextureLoader();
  const textures = new Set<Texture>();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const size = () => {
    const box = canvas.parentElement ?? canvas;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    return { w, h, portrait: w < h };
  };
  return {
    renderer,
    size,
    load: async (src) => {
      const t = await loader.loadAsync(src);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = aniso;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      textures.add(t);
      renderer.initTexture(t); // upload now, not in the middle of a scroll
      return t;
    },
    resize: (cam) => {
      const { w, h } = size();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 2 : 1.75));
      renderer.setSize(w, h, false);
      if (cam instanceof PerspectiveCamera) {
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      }
    },
    dispose: (root) => {
      root.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((x) => x.dispose());
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/** Soft studio reflections for the devices. */
export function studio(renderer: WebGLRenderer): { map: Texture; free: () => void } {
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(new RoomEnvironment(), 0.04);
  pm.dispose();
  return { map: rt.texture, free: () => rt.dispose() };
}

/** Painted clouds, faded at the borders of their picture so no edge ever shows. */
export function cloudMaterial(map: Texture, opacity: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, k: { value: opacity } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 u;
      void main() {
        vec4 c = texture2D(map, u);
        float e = smoothstep(0.0, 0.16, u.x) * smoothstep(1.0, 0.84, u.x) * smoothstep(0.0, 0.12, u.y) * smoothstep(1.0, 0.86, u.y);
        gl_FragColor = vec4(c.rgb, c.a * e * k);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
}

export function roundRect<T extends Shape | Path>(s: T, w: number, h: number, r: number): T {
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * A phone built in code: metal body, dark bezel ring and, optionally, a picture on the screen.
 * The screen plane sits at z = 0, so a page can be laid on it and leave through the bottom edge.
 */
export function makePhone(env: Texture, screen?: Texture): Group {
  const g = new Group();
  const W = 1.09;
  const H = SCREEN_H + 0.09;
  const body = new Mesh(
    new ExtrudeGeometry(roundRect(new Shape(), W, H, 0.17), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 6, curveSegments: 20 }),
    new MeshStandardMaterial({ color: '#34332f', metalness: 1, roughness: 0.32, envMap: env, envMapIntensity: 1.1 }),
  );
  body.position.z = -0.107;
  g.add(body);
  const glass = new Mesh(new ShapeGeometry(roundRect(new Shape(), W - 0.005, H - 0.005, 0.168), 20), new MeshBasicMaterial({ color: '#050505' }));
  glass.position.z = -0.008;
  g.add(glass);
  // Bezel in front of the page: rounds the screen corners.
  const ring = roundRect(new Shape(), W - 0.005, H - 0.005, 0.168);
  ring.holes.push(roundRect(new Path(), 0.985, SCREEN_H - 0.015, 0.125));
  const bezel = new Mesh(new ShapeGeometry(ring, 20), new MeshBasicMaterial({ color: '#070707' }));
  bezel.position.z = 0.006;
  g.add(bezel);
  const island = new Mesh(new ShapeGeometry(roundRect(new Shape(), 0.27, 0.075, 0.037), 12), new MeshBasicMaterial({ color: '#000' }));
  island.position.set(0, SCREEN_H / 2 - 0.085, 0.007);
  g.add(island);
  // side buttons
  const metal = body.material as MeshStandardMaterial;
  for (const [x, y, h] of [[W / 2 + 0.024, 0.32, 0.26], [-W / 2 - 0.024, 0.46, 0.15], [-W / 2 - 0.024, 0.24, 0.15]] as const) {
    const b = new Mesh(new ExtrudeGeometry(roundRect(new Shape(), 0.02, h, 0.008), { depth: 0.03, bevelEnabled: false }), metal);
    b.position.set(x, y, -0.09);
    g.add(b);
  }
  if (screen) {
    const pic = new Mesh(planeUV(1, SCREEN_H, 0, 1), new MeshBasicMaterial({ map: screen, toneMapped: false }));
    g.add(pic);
  }
  return g;
}

/** A plain rectangle that shows the texture between `v0` (bottom) and `v1` (top). */
export function planeUV(w: number, h: number, v0: number, v1: number): BufferGeometry {
  const g = new BufferGeometry();
  const x = w / 2;
  const y = h / 2;
  g.setAttribute('position', new BufferAttribute(new Float32Array([-x, y, 0, x, y, 0, -x, -y, 0, x, -y, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, v1, 1, v1, 0, v0, 1, v0]), 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  return g;
}
