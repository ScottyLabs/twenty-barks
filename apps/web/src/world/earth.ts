// The realistic Earth on the World tab: NASA's Blue Marble with clouds and an atmosphere, lit from one side so the far edge falls into night.
// Plain three.js, kept out of React: the page hands it where to look, and it animates there on its own.
import {
  AdditiveBlending,
  AmbientLight,
  BackSide,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshPhongMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
} from "three";
import {
  type Camera,
  FOV,
  PANEL_SHIFT,
  REST_LATITUDE,
  step,
  SUN,
  toVector,
  WHOLE,
} from "./camera.ts";
import type { View } from "./regions.ts";

/** A country's outline, as rings of [longitude, latitude] points. */
export type Rings = readonly (readonly (readonly [number, number])[])[];

/** A soft blue rim: brightest at the edge of the planet, fading outward. */
function atmosphere(): Mesh {
  const material = new ShaderMaterial({
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vNormal;
      void main() {
        float rim = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 4.0);
        gl_FragColor = vec4(0.32, 0.58, 1.0, 1.0) * rim;
      }`,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  return new Mesh(new SphereGeometry(1.13, 64, 64), material);
}

function outline(rings: Rings, colour: string, opacity: number): Group {
  const group = new Group();
  const material = new LineBasicMaterial({ color: new Color(colour), transparent: true, opacity });
  for (const ring of rings) {
    const points = ring.map(([lon, lat]) => toVector(lat, lon, 1.004));
    group.add(new LineLoop(new BufferGeometry().setFromPoints(points), material));
  }
  return group;
}

/** Frees a geometry, if `object` holds one. */
function disposeGeometry(object: unknown): void {
  const geometry: unknown =
    typeof object === "object" && object !== null ? Reflect.get(object, "geometry") : null;
  if (geometry instanceof BufferGeometry) {
    geometry.dispose();
  }
}

function disposeGroup(group: Group): void {
  group.traverse(disposeGeometry);
  for (const child of group.children) {
    if (child instanceof LineLoop && child.material instanceof LineBasicMaterial) {
      child.material.dispose();
    }
  }
  group.clear();
}

export interface EarthScene {
  /** Where to look, or null to spin slowly. */
  setTarget: (view: View | null) => void;
  /** The country Bark said yes to, and the ones he said no to. */
  setOutlines: (focus: Rings, ruledOut: readonly Rings[]) => void;
  /** The answer, once revealed, as [longitude, latitude]. */
  setPin: (pin: readonly [number, number] | null) => void;
  dispose: () => void;
}

function textures(renderer: WebGLRenderer) {
  const loader = new TextureLoader();
  const load = (path: string) => {
    const texture = loader.load(path);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  };
  const day = load("/world/earth.jpg");
  day.colorSpace = SRGBColorSpace;
  return {
    day,
    bump: load("/world/bump.jpg"),
    water: load("/world/water.jpg"),
    clouds: load("/world/clouds.jpg"),
  };
}

function planet(renderer: WebGLRenderer) {
  const maps = textures(renderer);
  const earth = new Mesh(
    new SphereGeometry(1, 128, 128),
    new MeshPhongMaterial({
      map: maps.day,
      bumpMap: maps.bump,
      bumpScale: 4,
      specularMap: maps.water,
      specular: new Color(0x3a4a66),
      shininess: 18,
    }),
  );
  const clouds = new Mesh(
    new SphereGeometry(1.006, 128, 128),
    new MeshPhongMaterial({
      color: 0xffffff,
      alphaMap: maps.clouds,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  return { earth, clouds, maps };
}

interface Parts {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly sun: DirectionalLight;
  readonly clouds: Mesh;
  readonly lines: Group;
  readonly pin: Mesh;
  readonly maps: ReturnType<typeof textures>;
}

function build(canvas: HTMLCanvasElement): Parts {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 100);
  const sun = new DirectionalLight(0xffffff, 3);
  const { earth, clouds, maps } = planet(renderer);
  const lines = new Group();
  const pin = new Mesh(
    new SphereGeometry(0.014, 16, 16),
    new MeshBasicMaterial({ color: 0xff4d6d }),
  );
  pin.visible = false;
  scene.add(sun, new AmbientLight(0xffffff, 0.06), earth, clouds, atmosphere(), lines, pin);
  return { renderer, scene, camera, sun, clouds, lines, pin, maps };
}

/** Sizes the drawing to the canvas. On wide screens the game panel covers the right, so the planet sits centred in what is left. */
function frame(parts: Parts, canvas: HTMLCanvasElement, wide: boolean): void {
  const { renderer, camera } = parts;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * renderer.getPixelRatio())) {
    renderer.setSize(width, height, false);
  }
  const shift = wide ? PANEL_SHIFT : 0;
  camera.aspect = Math.max(1, width - 2 * shift) / Math.max(1, height);
  camera.setViewOffset(width, height, shift, 0, width, height);
  camera.updateProjectionMatrix();
}

/** Points the camera, and keeps the sun up and to the viewer's left wherever they look, so the right edge is always in night. */
function aim(parts: Parts, view: Camera): void {
  const { camera, sun } = parts;
  camera.position.copy(toVector(view.lat, view.lon, view.distance));
  camera.lookAt(0, 0, 0);
  sun.position.copy(SUN).applyQuaternion(camera.quaternion);
}

function controls(parts: Parts, state: { target: View | null }): Omit<EarthScene, "dispose"> {
  const { lines, pin } = parts;
  return {
    setTarget: (target) => {
      state.target = target;
    },
    setOutlines: (focus, ruledOut) => {
      disposeGroup(lines);
      lines.add(outline(focus, "#7dffb0", 1));
      for (const rings of ruledOut) {
        lines.add(outline(rings, "#ff6b81", 0.55));
      }
    },
    setPin: (at) => {
      pin.visible = at !== null;
      if (at !== null) {
        pin.position.copy(toVector(at[1], at[0], 1.012));
      }
    },
  };
}

/** Builds the scene on `canvas` and animates it until disposed. */
export function createEarth(canvas: HTMLCanvasElement): EarthScene {
  const parts = build(canvas);
  const state = { target: null as View | null, request: 0, last: performance.now() };
  let view: Camera = { lat: REST_LATITUDE, lon: 10, distance: WHOLE };
  const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = globalThis.matchMedia("(min-width: 1024px)");
  const tick = (now: number): void => {
    const seconds = Math.min(0.1, (now - state.last) / 1000);
    state.last = now;
    frame(parts, canvas, wide.matches);
    view = step(view, state.target, parts.camera.aspect, seconds, still);
    aim(parts, view);
    if (!still) {
      parts.clouds.rotation.y += seconds * 0.006;
      parts.pin.scale.setScalar(1 + 0.25 * Math.sin(now / 250));
    }
    parts.renderer.render(parts.scene, parts.camera);
    state.request = requestAnimationFrame(tick);
  };
  state.request = requestAnimationFrame(tick);
  return {
    ...controls(parts, state),
    dispose: () => {
      cancelAnimationFrame(state.request);
      disposeGroup(parts.lines);
      for (const texture of Object.values(parts.maps)) {
        texture.dispose();
      }
      parts.scene.traverse(disposeGeometry);
      parts.renderer.dispose();
    },
  };
}
