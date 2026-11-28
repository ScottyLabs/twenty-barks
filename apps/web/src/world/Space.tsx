import { type RefObject, useEffect, useRef } from "react";
import { type Atlas, viewFor } from "./atlas.ts";
import { createEarth, type EarthScene, type Rings } from "./earth.ts";
import type { Region } from "./regions.ts";

/** A country's outline rings, as [longitude, latitude] points. */
function ringsOf(atlas: Atlas, name: string | null): Rings {
  const shape = atlas.countries.find((country) => country.properties.name === name);
  if (shape === undefined) {
    return [];
  }
  const { geometry } = shape;
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  return polygons.flatMap((polygon) =>
    polygon.map((ring) => ring.map(([lon = 0, lat = 0]) => [lon, lat] as const)),
  );
}

/** A still field of stars, drawn once per size. */
function Stars() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d") ?? null;
    return element === null || context === null ? undefined : twinkle(element, context);
  }, []);
  return <canvas ref={canvas} className="space__stars" aria-hidden="true" />;
}

/** Draws the stars now and again whenever the canvas changes size, until the returned function stops it. */
function twinkle(element: HTMLCanvasElement, context: CanvasRenderingContext2D): () => void {
  {
    const draw = (): void => {
      const ratio = globalThis.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = element;
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const count = Math.round((width * height) / 1800);
      for (let i = 0; i < count; i++) {
        const bright = Math.random() ** 3;
        context.globalAlpha = 0.25 + 0.75 * bright;
        context.fillStyle = Math.random() < 0.15 ? "#cfe0ff" : "#ffffff";
        context.beginPath();
        context.arc(
          Math.random() * width,
          Math.random() * height,
          0.3 + 1.1 * bright,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }
}

/** Starts the Earth on `element`, keeping hold of it in `earth` until the returned function stops it. */
function launch(element: HTMLCanvasElement, earth: RefObject<EarthScene | null>): () => void {
  const scene = createEarth(element);
  earth.current = scene;
  return () => {
    scene.dispose();
    earth.current = null;
  };
}

export interface SpaceProps {
  readonly atlas: Atlas | null;
  readonly focus: Region | null;
  readonly ruledOut: readonly string[];
  readonly pin: readonly [number, number] | null;
}

/** The backdrop of the World tab: stars, the title, and the Earth in front of it. Decorative: every answer is also given in text. */
export function Space({ atlas, focus, ruledOut, pin }: SpaceProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const earth = useRef<EarthScene | null>(null);
  useEffect(() => {
    const element = canvas.current;
    return element === null ? undefined : launch(element, earth);
  }, []);
  useEffect(() => {
    const scene = earth.current;
    if (scene === null) {
      return;
    }
    const looking = pin === null ? null : { center: [pin[0], pin[1]] as const, span: 14 };
    scene.setTarget(looking ?? (focus === null || atlas === null ? null : viewFor(focus, atlas)));
    scene.setPin(pin);
    if (atlas !== null) {
      scene.setOutlines(
        ringsOf(atlas, focus?.country ?? null),
        ruledOut.map((name) => ringsOf(atlas, name)),
      );
    }
  }, [atlas, focus, ruledOut, pin]);
  return (
    <div className="space" aria-hidden="true">
      <Stars />
      <div className="space__stage">
        <p className="space__title">
          <span>Twenty</span> <span className="gradient-text">Barks</span>
        </p>
      </div>
      <canvas ref={canvas} className="space__earth" />
    </div>
  );
}
