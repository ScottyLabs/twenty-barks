// A sharp piece of ground laid over the planet wherever the camera is close, so cities stay crisp instead of blurring.
import {
  CanvasTexture,
  Mesh,
  type Scene,
  type ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Vector3,
} from "three";
import {
  type Bounds,
  boundsAround,
  DETAIL_BELOW_SPAN,
  gridFor,
  stitch,
  stitchLights,
  zoomFor,
} from "./detail.ts";
import type { Maps } from "./parts.ts";
import type { View } from "./regions.ts";
import { surfaceMaterial } from "./surface.ts";

const RAD = Math.PI / 180;
/** Just above the ground, so it draws over the planet without floating visibly. */
const LIFT = 1.000_03;

interface Patch {
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  readonly fade: { value: number };
  readonly textures: readonly CanvasTexture[];
}

function colourTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function makePatch(
  bounds: Bounds,
  pictures: { readonly day: HTMLCanvasElement; readonly lights: HTMLCanvasElement },
  maps: Maps,
  sun: { value: Vector3 },
): Patch {
  const day = colourTexture(pictures.day);
  const lights = colourTexture(pictures.lights);
  const fade = { value: 0 };
  const geometry = new SphereGeometry(
    LIFT,
    96,
    96,
    (bounds.west + 180) * RAD,
    (bounds.east - bounds.west) * RAD,
    (90 - bounds.north) * RAD,
    (bounds.north - bounds.south) * RAD,
  );
  const mesh = new Mesh(geometry, surfaceMaterial({ ...maps, day, lights }, sun, fade));
  return { mesh, fade, textures: [day, lights] };
}

function dropPatch(scene: Scene, patch: Patch | null): void {
  if (patch !== null) {
    scene.remove(patch.mesh);
    patch.mesh.geometry.dispose();
    patch.mesh.material.dispose();
    for (const texture of patch.textures) {
      texture.dispose();
    }
  }
}

export interface DetailLayer {
  /** Where the camera is heading; fetches a sharp patch for it if it is close enough to need one. */
  want: (view: View | null) => void;
  /** Fades patches in and out. */
  update: (seconds: number) => void;
  dispose: () => void;
}

/** Keeps one sharp patch under the camera, swapping it when the camera moves somewhere new. */
export function detailLayer(scene: Scene, maps: Maps, sun: { value: Vector3 }): DetailLayer {
  let shown: Patch | null = null;
  let leaving: Patch | null = null;
  let wanted = "";
  const drop = dropPatch.bind(null, scene);
  const retire = (): void => {
    drop(leaving);
    leaving = shown;
    shown = null;
  };
  return {
    want: (view) => {
      if (view === null || view.span >= DETAIL_BELOW_SPAN) {
        wanted = "";
        retire();
        return;
      }
      const grid = gridFor(boundsAround(view), zoomFor(view.span));
      const key = JSON.stringify(grid);
      if (key === wanted) {
        return;
      }
      wanted = key;
      void Promise.all([stitch(grid), stitchLights(grid)]).then(([day, lights]) => {
        if (wanted === key) {
          retire();
          shown = makePatch(grid.bounds, { day, lights }, maps, sun);
          scene.add(shown.mesh);
        }
      });
    },
    update: (seconds) => {
      const step = Math.min(1, seconds * 1.5);
      if (shown !== null) {
        shown.fade.value = Math.min(1, shown.fade.value + step);
      }
      if (leaving !== null && (leaving.fade.value -= step) <= 0) {
        drop(leaving);
        leaving = null;
      }
    },
    dispose: () => {
      drop(shown);
      drop(leaving);
    },
  };
}
