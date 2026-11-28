import { Vector3 } from "three";
import type { View } from "./regions.ts";

/** A point on a sphere of `radius` at this latitude and longitude, matching how three.js wraps an equirectangular map. */
export function toVector(lat: number, lon: number, radius: number): Vector3 {
  const phi = ((lon + 180) * Math.PI) / 180;
  const theta = ((90 - lat) * Math.PI) / 180;
  return new Vector3(
    -Math.cos(phi) * Math.sin(theta) * radius,
    Math.cos(theta) * radius,
    Math.sin(phi) * Math.sin(theta) * radius,
  );
}

export const FOV = 35;
const HALF_FOV = Math.tan(((FOV / 2) * Math.PI) / 180);
/** Distance that shows the whole planet, filling most of the screen. */
export const WHOLE = 5.8;
const CLOSEST = 1.18;
/** Half the game panel's width on wide screens, in CSS pixels: 16rem. Keep in step with .space__stage in index.css. */
export const PANEL_SHIFT = 256;
const SPIN_DEGREES_PER_SECOND = 5;
/** Where the sun is, in the viewer's frame: left, a little up, and a little behind the planet. */
export const SUN = new Vector3(-1, 0.35, 0.25).normalize().multiplyScalar(10);
export const REST_LATITUDE = 15;

export interface Camera {
  lat: number;
  lon: number;
  distance: number;
}

/** How far from the centre to stand to see about `span` degrees of the surface top to bottom (or across, on a narrow screen). */
export function distanceFor(span: number, aspect: number): number {
  const narrow = Math.min(1, aspect);
  const height = (span * Math.PI) / 180 / (2 * HALF_FOV * narrow);
  return Math.min(WHOLE / Math.min(1, aspect * 1.2), Math.max(CLOSEST, 1 + height));
}

const ease = (seconds: number): number => 1 - Math.exp(-seconds * 2.2);

export function step(
  camera: Camera,
  target: View | null,
  aspect: number,
  seconds: number,
  still: boolean,
): Camera {
  const k = still ? 1 : ease(seconds);
  const whole = distanceFor(360, aspect);
  if (target === null) {
    return {
      lon: still ? camera.lon : camera.lon - SPIN_DEGREES_PER_SECOND * seconds,
      lat: camera.lat + (REST_LATITUDE - camera.lat) * k,
      distance: camera.distance + (whole - camera.distance) * k,
    };
  }
  const turn = ((((target.center[0] - camera.lon) % 360) + 540) % 360) - 180;
  const lat = Math.max(-75, Math.min(75, target.center[1]));
  const distance = distanceFor(target.span, aspect);
  return {
    lon: camera.lon + turn * k,
    lat: camera.lat + (lat - camera.lat) * k,
    distance: Math.exp(
      Math.log(camera.distance) + (Math.log(distance) - Math.log(camera.distance)) * k,
    ),
  };
}
