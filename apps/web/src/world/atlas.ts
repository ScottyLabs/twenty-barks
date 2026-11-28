import { geoArea, geoCentroid } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiLineString } from "geojson";
import { useEffect, useState } from "react";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Region, View } from "./regions.ts";

export interface Atlas {
  readonly countries: readonly Feature<Geometry, { readonly name: string }>[];
  readonly borders: MultiLineString;
}

function isTopology(
  value: unknown,
): value is Topology<{ countries: GeometryCollection<{ name: string }> }> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const objects: unknown = Reflect.get(value, "objects");
  return (
    Reflect.get(value, "type") === "Topology" &&
    typeof objects === "object" &&
    objects !== null &&
    "countries" in objects
  );
}

let loading: Promise<Atlas> | null = null;

/** The world's countries, loaded once and only on the world page. */
export function loadAtlas(): Promise<Atlas> {
  loading ??= import("./countries.ts").then((module) => {
    const topology: unknown = module.default;
    if (!isTopology(topology)) {
      throw new Error("The world map did not load");
    }
    const countries: FeatureCollection<Geometry, { name: string }> = feature(
      topology,
      topology.objects.countries,
    );
    return {
      countries: countries.features,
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

/** Where to look for a region: its own view, or one fitted to its country's shape. */
export function viewFor(region: Region, atlas: Atlas): View | null {
  if (region.view !== null) {
    return region.view;
  }
  const shape = atlas.countries.find((country) => country.properties.name === region.country);
  if (shape === undefined) {
    return null;
  }
  const [lon, lat] = geoCentroid(shape);
  const across = (Math.sqrt(geoArea(shape)) * 180) / Math.PI;
  return { center: [lon, lat], span: Math.min(90, Math.max(5, across * 1.8)) };
}
