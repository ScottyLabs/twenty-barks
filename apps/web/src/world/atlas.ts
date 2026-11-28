import { geoArea, geoBounds, geoCentroid } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiLineString } from "geojson";
import { useEffect, useState } from "react";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Region, Shape, View } from "./regions.ts";

type Named = Feature<Geometry, { readonly name: string }>;

export interface Atlas {
  readonly countries: readonly Named[];
  /** The US states, for questions about them. */
  readonly states: readonly Named[];
  readonly borders: MultiLineString;
}

function isTopology<K extends string>(
  value: unknown,
  key: K,
): value is Topology<Record<K, GeometryCollection<{ name: string }>>> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const objects: unknown = Reflect.get(value, "objects");
  return (
    Reflect.get(value, "type") === "Topology" &&
    typeof objects === "object" &&
    objects !== null &&
    key in objects
  );
}

let loading: Promise<Atlas> | null = null;

/** The world's countries and the US states, loaded once and only on the world page. */
export function loadAtlas(): Promise<Atlas> {
  loading ??= Promise.all([import("./countries.ts"), import("./states.ts")]).then(([world, us]) => {
    const topology: unknown = world.default;
    const states: unknown = us.default;
    if (!isTopology(topology, "countries") || !isTopology(states, "states")) {
      throw new Error("The world map did not load");
    }
    const countries: FeatureCollection<Geometry, { name: string }> = feature(
      topology,
      topology.objects.countries,
    );
    const usStates: FeatureCollection<Geometry, { name: string }> = feature(
      states,
      states.objects.states,
    );
    return {
      countries: countries.features,
      states: usStates.features,
      borders: mesh(topology, topology.objects.countries, (a, b) => a !== b),
    };
  });
  return loading;
}

export function useAtlas(): Atlas | null {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  useEffect(() => {
    let live = true;
    void loadAtlas().then((loaded) => {
      if (live) {
        setAtlas(loaded);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  return atlas;
}

/** The map feature for one outline, if the map has it. */
export function featureOf(atlas: Atlas, shape: Shape): Named | undefined {
  const list = shape.kind === "country" ? atlas.countries : atlas.states;
  return list.find((item) => item.properties.name === shape.name);
}

/** Where to look for a region: its own view, or one fitted around its outlines. */
export function viewFor(region: Region, atlas: Atlas): View | null {
  if (region.view !== null) {
    return region.view;
  }
  const features = region.shapes.flatMap((shape) => featureOf(atlas, shape) ?? []);
  if (features.length === 0) {
    return null;
  }
  const all: FeatureCollection = { type: "FeatureCollection", features };
  const [[west, south], [east, north]] = geoBounds(all);
  if (east >= west) {
    // Fit the box: its height, or its width shrunk by how far from the equator it is.
    const lat = (north + south) / 2;
    const wide = (east - west) * Math.cos((lat * Math.PI) / 180);
    const span = Math.max(north - south, wide) * 1.3;
    return { center: [(west + east) / 2, lat], span: Math.min(90, Math.max(3, span)) };
  }
  // The box wraps past 180 degrees (Russia, Fiji), so fall back to the area.
  const [lon, lat] = geoCentroid(all);
  const across = (Math.sqrt(geoArea(all)) * 180) / Math.PI;
  return { center: [lon, lat], span: Math.min(90, Math.max(3, across * 1.8)) };
}
