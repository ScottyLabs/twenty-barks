import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { type Atlas, viewFor } from "./atlas.ts";
import type { Region, View } from "./regions.ts";

/** Zoom that shows about `span` degrees across. */
const zoomFor = (span: number): number => Math.min(20, Math.max(1, 100 / span));

interface Camera {
  lon: number;
  lat: number;
  zoom: number;
}

/** How far to move toward the target this frame: quick at first, then settling. */
const ease = (seconds: number): number => 1 - Math.exp(-seconds * 3);
const SPIN_DEGREES_PER_SECOND = 14;
const REST_LATITUDE = 18;

function step(camera: Camera, target: View | null, seconds: number, still: boolean): Camera {
  if (target === null) {
    const k = still ? 1 : ease(seconds);
    return {
      lon: still ? camera.lon : camera.lon - SPIN_DEGREES_PER_SECOND * seconds,
      lat: camera.lat + (REST_LATITUDE - camera.lat) * k,
      zoom: camera.zoom + (1 - camera.zoom) * k,
    };
  }
  const k = still ? 1 : ease(seconds);
  const turn = ((((target.center[0] - camera.lon) % 360) + 540) % 360) - 180;
  return {
    lon: camera.lon + turn * k,
    lat: camera.lat + (target.center[1] - camera.lat) * k,
    // Zoom in log space, so it feels even whether going from 1 to 2 or 10 to 20.
    zoom: Math.exp(
      Math.log(camera.zoom) + (Math.log(zoomFor(target.span)) - Math.log(camera.zoom)) * k,
    ),
  };
}

interface Colours {
  readonly ocean: string;
  readonly land: string;
  readonly border: string;
  readonly outline: string;
  readonly focus: string;
  readonly focusLine: string;
  readonly out: string;
  readonly pin: string;
}

function colours(): Colours {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string): string => css.getPropertyValue(name).trim();
  return {
    ocean: read("--color-ring"),
    land: read("--color-surface"),
    border: read("--color-faint"),
    outline: read("--color-ink"),
    focus: read("--color-yes-bg"),
    focusLine: read("--color-yes"),
    out: read("--color-no-bg"),
    pin: read("--color-no"),
  };
}

export interface GlobeProps {
  readonly atlas: Atlas;
  /** The region to zoom to, or null to spin. */
  readonly focus: Region | null;
  /** Countries Bark said no to. */
  readonly ruledOut: readonly string[];
  /** The answer, once revealed, as [longitude, latitude]. */
  readonly pin: readonly [number, number] | null;
}

interface Scene extends GlobeProps {
  readonly size: number;
  readonly camera: Camera;
  readonly colours: Colours;
}

function fillAndStroke(
  context: CanvasRenderingContext2D,
  fill: string | null,
  line: string | null,
  width = 1,
): void {
  if (fill !== null) {
    context.fillStyle = fill;
    context.fill();
  }
  if (line !== null) {
    context.strokeStyle = line;
    context.lineWidth = width;
    context.stroke();
  }
}

type Projection = ReturnType<typeof geoOrthographic>;

/** The answer's pin, when it is on the side facing us. */
function paintPin(context: CanvasRenderingContext2D, projection: Projection, scene: Scene): void {
  const { pin, camera, colours: c } = scene;
  if (pin === null || geoDistance([pin[0], pin[1]], [camera.lon, camera.lat]) >= Math.PI / 2) {
    return;
  }
  const at = projection([pin[0], pin[1]]);
  if (at !== null) {
    context.beginPath();
    context.arc(at[0], at[1], 7, 0, Math.PI * 2);
    fillAndStroke(context, c.pin, c.outline, 2);
  }
}

type Path = ReturnType<typeof geoPath>;

/** Fills and outlines whatever `draw` traces. */
function shape(
  context: CanvasRenderingContext2D,
  draw: () => void,
  fill: string | null,
  line: string | null,
  width = 1,
): void {
  context.beginPath();
  draw();
  fillAndStroke(context, fill, line, width);
}

/** Each country: highlighted where Bark said yes, greyed where he said no. */
function paintCountries(context: CanvasRenderingContext2D, path: Path, scene: Scene): void {
  const c = scene.colours;
  for (const country of scene.atlas.countries) {
    const name = country.properties.name;
    const focused = name === scene.focus?.country;
    const fill = focused ? c.focus : scene.ruledOut.includes(name) ? c.out : c.land;
    shape(
      context,
      () => {
        path(country);
      },
      fill,
      focused ? c.focusLine : null,
      1.2,
    );
  }
}

function paint(context: CanvasRenderingContext2D, scene: Scene): void {
  const { size, camera, colours: c, atlas } = scene;
  const projection = geoOrthographic()
    .translate([size / 2, size / 2])
    .scale((size / 2 - 2) * camera.zoom)
    .rotate([-camera.lon, -camera.lat])
    .clipAngle(90)
    .precision(0.4);
  const path = geoPath(projection, context);
  const sphere = (): void => {
    path({ type: "Sphere" });
  };
  context.clearRect(0, 0, size, size);
  shape(context, sphere, c.ocean, null);
  shape(
    context,
    () => {
      path(geoGraticule10());
    },
    null,
    c.border,
    0.35,
  );
  paintCountries(context, path, scene);
  shape(
    context,
    () => {
      path(atlas.borders);
    },
    null,
    c.border,
    0.6,
  );
  shape(context, sphere, null, c.outline, 1.5);
  paintPin(context, projection, scene);
}

function targetOf(props: GlobeProps): View | null {
  if (props.pin !== null) {
    return { center: [props.pin[0], props.pin[1]], span: 16 };
  }
  return props.focus === null ? null : viewFor(props.focus, props.atlas);
}

/** Draws every frame until stopped, easing the camera toward whatever the latest props ask for. */
function spin(
  element: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  camera: RefObject<Camera>,
  latest: RefObject<GlobeProps>,
): () => void {
  const still = globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = { request: 0, last: performance.now() };
  const tick = (now: number): void => {
    const seconds = Math.min(0.1, (now - frame.last) / 1000);
    frame.last = now;
    const size = element.clientWidth;
    const ratio = globalThis.devicePixelRatio || 1;
    if (element.width !== Math.round(size * ratio)) {
      element.width = Math.round(size * ratio);
      element.height = Math.round(size * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    camera.current = step(camera.current, targetOf(latest.current), seconds, still);
    paint(context, { ...latest.current, size, camera: camera.current, colours: colours() });
    frame.request = requestAnimationFrame(tick);
  };
  tick(frame.last);
  return () => {
    cancelAnimationFrame(frame.request);
  };
}

/** The spinning globe, which turns and zooms to wherever Bark has said yes. Decorative: every answer is also given in text. */
export function Globe(props: GlobeProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef<Camera>({ lon: -40, lat: REST_LATITUDE, zoom: 1 });
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d") ?? null;
    return element === null || context === null
      ? undefined
      : spin(element, context, camera, latest);
  }, []);
  return <canvas ref={canvas} className="globe" aria-hidden="true" />;
}
