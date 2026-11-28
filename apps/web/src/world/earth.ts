// The realistic Earth on the World tab, lit by the real sun for the current moment, with city lights on the night side.
// Plain three.js, kept out of React: the page hands it where to look, and it animates there on its own.
import {
  AmbientLight,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { type Camera, FOV, PANEL_SHIFT, REST_LATITUDE, step, toVector, WHOLE } from "./camera.ts";
import { atmosphere, clouds, ground, loadMaps, type Maps } from "./parts.ts";
import { type DetailLayer, detailLayer } from "./patch.ts";
import type { View } from "./regions.ts";
import { subsolarPoint } from "./sun.ts";

/** A country's outline, as rings of [longitude, latitude] points. */
export type Rings = readonly (readonly (readonly [number, number])[])[];

/** How close the camera goes when the answer is revealed: about 65km of ground top to bottom, enough for a whole city. */
const CITY_SPAN = 0.6;

function outline(rings: Rings, colour: string, opacity: number): Group {
  const group = new Group();
  const material = new LineBasicMaterial({ color: new Color(colour), transparent: true, opacity });
  for (const ring of rings) {
    const points = ring.map(([lon, lat]) => toVector(lat, lon, 1.0004));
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
  /** The answer, once revealed, as [longitude, latitude]; the camera flies down to it. */
  setPin: (pin: readonly [number, number] | null) => void;
  dispose: () => void;
}

interface Parts {
  readonly renderer: WebGLRenderer;
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly sun: DirectionalLight;
  readonly sunDirection: { value: Vector3 };
  readonly clouds: ReturnType<typeof clouds>;
  readonly air: Mesh;
  readonly lines: Group;
  readonly pin: Mesh;
  readonly maps: Maps;
  readonly detail: DetailLayer;
}

function build(canvas: HTMLCanvasElement): Parts {
  // Logarithmic depth keeps the ground, the sharp patch, and the outlines apart even from 20km up.
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    logarithmicDepthBuffer: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.000_1, 100);
  const sun = new DirectionalLight(0xffffff, 2.6);
  const sunDirection = { value: new Vector3(1, 0, 0) };
  const maps = loadMaps(renderer);
  const sky = clouds(maps);
  const air = atmosphere();
  const lines = new Group();
  const pin = new Mesh(
    new SphereGeometry(0.012, 24, 24),
    new MeshBasicMaterial({ color: 0xff4d6d }),
  );
  pin.visible = false;
  scene.add(
    sun,
    new AmbientLight(0xffffff, 0.04),
    ground(maps, sunDirection),
    sky,
    air,
    lines,
    pin,
  );
  const detail = detailLayer(scene, maps, sunDirection);
  return { renderer, scene, camera, sun, sunDirection, clouds: sky, air, lines, pin, maps, detail };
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

/** Puts the sun where it really is right now, so day and night fall where they do outside. */
function placeSun(parts: Parts, now: Date): void {
  const under = subsolarPoint(now);
  parts.sunDirection.value.copy(toVector(under.lat, under.lon, 1));
  parts.sun.position.copy(parts.sunDirection.value).multiplyScalar(10);
}

/** Points the camera, and thins the clouds and air as it nears the ground, since it passes through them. */
function aim(parts: Parts, view: Camera, now: number, still: boolean): void {
  const { camera } = parts;
  camera.position.copy(toVector(view.lat, view.lon, view.distance));
  camera.lookAt(0, 0, 0);
  const height = view.distance - 1;
  parts.clouds.material.opacity = 0.85 * Math.min(1, Math.max(0, (height - 0.04) / 0.4));
  parts.clouds.visible = parts.clouds.material.opacity > 0.01;
  parts.air.visible = view.distance > 1.16;
  const pulse = still ? 1 : 1 + 0.25 * Math.sin(now / 250);
  parts.pin.scale.setScalar(Math.min(1, Math.max(0.005, height / 2.5)) * pulse);
}

function controls(parts: Parts, state: { target: View | null }): Omit<EarthScene, "dispose"> {
  const { lines, pin } = parts;
  const look = (view: View | null): void => {
    state.target = view;
    parts.detail.want(view);
  };
  return {
    setTarget: (target) => {
      if (!pin.visible) {
        look(target);
      }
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
        pin.position.copy(toVector(at[1], at[0], 1.000_2));
        look({ center: [at[0], at[1]], span: CITY_SPAN });
      }
    },
  };
}

/** Builds the scene on `canvas` and animates it until disposed. */
export function createEarth(canvas: HTMLCanvasElement): EarthScene {
  const parts = build(canvas);
  const state = { target: null as View | null, request: 0, last: performance.now() };
  let view: Camera = { lat: REST_LATITUDE, lon: -40, distance: WHOLE };
  const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wide = globalThis.matchMedia("(min-width: 1024px)");
  const tick = (now: number): void => {
    const seconds = Math.min(0.1, (now - state.last) / 1000);
    state.last = now;
    frame(parts, canvas, wide.matches);
    placeSun(parts, new Date());
    view = step(view, state.target, parts.camera.aspect, seconds, still);
    aim(parts, view, now, still);
    parts.detail.update(seconds);
    if (!still) {
      parts.clouds.rotation.y += seconds * 0.004;
    }
    parts.renderer.render(parts.scene, parts.camera);
    state.request = requestAnimationFrame(tick);
  };
  state.request = requestAnimationFrame(tick);
  return {
    ...controls(parts, state),
    dispose: () => {
      cancelAnimationFrame(state.request);
      parts.detail.dispose();
      disposeGroup(parts.lines);
      const { day, night, water, clouds: cloudMap } = parts.maps;
      for (const texture of [day, night, water, cloudMap]) {
        texture.dispose();
      }
      parts.scene.traverse(disposeGeometry);
      parts.renderer.dispose();
    },
  };
}
