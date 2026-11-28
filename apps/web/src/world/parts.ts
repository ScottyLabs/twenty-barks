// The pieces of the planet: the ground, the clouds, and the thin blue air around it.
import {
  AdditiveBlending,
  BackSide,
  Mesh,
  MeshPhongMaterial,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  type Vector3,
  type WebGLRenderer,
} from "three";
import { surfaceMaterial } from "./surface.ts";

export interface Maps {
  readonly day: Texture;
  readonly night: Texture;
  readonly water: Texture;
  readonly clouds: Texture;
}

/** NASA's Blue Marble by day and Black Marble by night, an ocean mask for the sun's glint, and a cloud layer. */
export function loadMaps(renderer: WebGLRenderer): Maps {
  const loader = new TextureLoader();
  const load = (path: string, colour: boolean): Texture => {
    const texture = loader.load(path);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (colour) {
      texture.colorSpace = SRGBColorSpace;
    }
    return texture;
  };
  return {
    day: load("/world/earth.jpg", true),
    night: load("/world/night.jpg", true),
    water: load("/world/water.jpg", false),
    clouds: load("/world/clouds.jpg", false),
  };
}

export function ground(maps: Maps, sun: { value: Vector3 }): Mesh {
  return new Mesh(new SphereGeometry(1, 160, 160), surfaceMaterial(maps, sun));
}

/** Clouds, lit by the same sun, so they go dark at night. */
export function clouds(maps: Maps): Mesh<SphereGeometry, MeshPhongMaterial> {
  return new Mesh(
    new SphereGeometry(1.006, 128, 128),
    new MeshPhongMaterial({
      color: 0xffffff,
      alphaMap: maps.clouds,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
}

/** A soft blue rim: brightest at the edge of the planet, fading outward. */
export function atmosphere(): Mesh {
  const material = new ShaderMaterial({
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vNormal;
      void main() {
        #include <logdepthbuf_fragment>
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
