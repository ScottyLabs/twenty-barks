// Sharp imagery for wherever the camera is close: Sentinel-2 cloudless tiles, stitched into one picture for the area in view.
// The tiles are in plain latitude and longitude (the WGS84 grid), so a stitched picture lays straight onto a patch of the sphere.
import type { View } from "./regions.ts";

/** EOX's cloud-free mosaic of Sentinel-2 imagery, about 10m per pixel. Free for non-commercial use with credit (CC BY-NC-SA 4.0). */
export const DAY_LAYER = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024/default/WGS84";
/** NASA's Black Marble city lights, on the same grid. Its detail runs out around zoom 8, about 500m per pixel. */
export const NIGHT_LAYER = "https://tiles.maps.eox.at/wmts/1.0.0/blackmarble/default/WGS84";
export const NIGHT_MAX_ZOOM = 8;
/** Degrees per block of real detail in the night lights. */
const LIGHTS_DETAIL = 0.04;
/** Tiles fetched at once; more makes busy tile servers drop requests. */
const AT_ONCE = 12;
export const DETAIL_CREDIT =
  "Sentinel-2 cloudless and Black Marble tiles by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2024)";
const TILE = 256;
const MAX_ZOOM = 15;
/** Enough tiles for a sharp picture without stalling the page. */
const MAX_TILES = 120;
/** Wider than this, the whole-planet picture is already sharp enough. */
export const DETAIL_BELOW_SPAN = 50;

export interface Bounds {
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

/** The area to fetch around a view: a little more than is on screen, and wider than tall, since screens are. */
export function boundsAround(view: View): Bounds {
  const [lon, lat] = view.center;
  const halfHeight = view.span * 0.75;
  const halfWidth = Math.min(
    180,
    (halfHeight * 1.8) / Math.max(0.2, Math.cos((lat * Math.PI) / 180)),
  );
  return {
    west: Math.max(-180, lon - halfWidth),
    east: Math.min(180, lon + halfWidth),
    south: Math.max(-90, lat - halfHeight),
    north: Math.min(90, lat + halfHeight),
  };
}

/** Degrees each tile covers at zoom `z`. */
const tileDegrees = (z: number): number => 180 / 2 ** z;

/** The zoom that gives about 1200 pixels across `span` degrees, roughly one screen. */
export function zoomFor(span: number): number {
  const wanted = Math.ceil(Math.log2((1200 * 180) / (TILE * Math.max(span, 0.01))));
  return Math.max(2, Math.min(MAX_ZOOM, wanted));
}

export interface Grid {
  readonly z: number;
  readonly rows: readonly [number, number];
  readonly cols: readonly [number, number];
  /** The area the tiles cover exactly, which is a little larger than asked for. */
  readonly bounds: Bounds;
}

/** The tiles covering `bounds` at zoom `z`, stepping down a zoom while there would be too many. */
export function gridFor(bounds: Bounds, z: number): Grid {
  const size = tileDegrees(z);
  const cols = [
    Math.floor((bounds.west + 180) / size),
    Math.ceil((bounds.east + 180) / size) - 1,
  ] as const;
  const rows = [
    Math.floor((90 - bounds.north) / size),
    Math.ceil((90 - bounds.south) / size) - 1,
  ] as const;
  const count = (cols[1] - cols[0] + 1) * (rows[1] - rows[0] + 1);
  if (count > MAX_TILES && z > 0) {
    return gridFor(bounds, z - 1);
  }
  return {
    z,
    rows,
    cols,
    bounds: {
      west: cols[0] * size - 180,
      east: (cols[1] + 1) * size - 180,
      north: 90 - rows[0] * size,
      south: 90 - (rows[1] + 1) * size,
    },
  };
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.addEventListener("load", () => {
      resolve(image);
    });
    image.addEventListener("error", () => {
      resolve(null);
    });
    image.src = url;
  });
}

/** A tile, trying once more if the first attempt fails, as busy tile servers sometimes drop a request. */
async function loadTile(url: string): Promise<HTMLImageElement | null> {
  return (await loadImage(url)) ?? loadImage(url);
}

/** Runs `jobs` a few at a time. */
async function inTurn(jobs: readonly (() => Promise<void>)[]): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    const job = jobs[next];
    next += 1;
    if (job !== undefined) {
      await job();
      await worker();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}

/**
 * Paints `layer`'s tiles at zoom `z` onto a canvas of `width` by `height` covering exactly `bounds`, north at the top. Tiles that fail to load stay clear.
 */
export async function paintArea(
  layer: string,
  z: number,
  bounds: Bounds,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const grid = gridFor(bounds, z);
  const size = tileDegrees(grid.z);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const across = width / (bounds.east - bounds.west);
  const down = height / (bounds.north - bounds.south);
  const jobs: (() => Promise<void>)[] = [];
  for (let row = grid.rows[0]; row <= grid.rows[1]; row++) {
    for (let col = grid.cols[0]; col <= grid.cols[1]; col++) {
      const x = (col * size - 180 - bounds.west) * across;
      const y = (bounds.north - (90 - row * size)) * down;
      jobs.push(async () => {
        const image = await loadTile(`${layer}/${grid.z}/${row}/${col}.jpg`);
        if (image !== null) {
          context?.drawImage(image, x, y, size * across, size * down);
        }
      });
    }
  }
  await inTurn(jobs);
  return canvas;
}

/** The sharp daytime picture for `grid`, one pixel per tile pixel. */
export function stitch(grid: Grid): Promise<HTMLCanvasElement> {
  const width = (grid.cols[1] - grid.cols[0] + 1) * TILE;
  const height = (grid.rows[1] - grid.rows[0] + 1) * TILE;
  return paintArea(DAY_LAYER, grid.z, grid.bounds, width, height);
}

/** Blurs a canvas, since city lights magnified past their detail look blocky rather than glowing. */
function soften(canvas: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  const soft = document.createElement("canvas");
  soft.width = canvas.width;
  soft.height = canvas.height;
  const context = soft.getContext("2d");
  if (context !== null) {
    context.filter = `blur(${radius}px)`;
    context.drawImage(canvas, 0, 0);
  }
  return soft;
}

/** City lights for the same area as `grid`, as sharp as they come, softened where magnified. */
export async function stitchLights(grid: Grid): Promise<HTMLCanvasElement> {
  const wide = grid.bounds.east - grid.bounds.west;
  const tall = grid.bounds.north - grid.bounds.south;
  const width = 1024;
  const z = Math.min(grid.z, NIGHT_MAX_ZOOM);
  const canvas = await paintArea(
    NIGHT_LAYER,
    z,
    grid.bounds,
    width,
    Math.max(1, Math.round((width * tall) / wide)),
  );
  // The lights' real detail is coarser than their tiles, blocks of about 0.04 degrees (4 to 5km), so blur to that size.
  const radius = Math.min(24, (LIGHTS_DETAIL * width) / wide);
  return radius > 1 ? soften(canvas, radius) : canvas;
}
