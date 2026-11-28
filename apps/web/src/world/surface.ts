// How the ground is drawn: daylight where the sun is up, city lights where it has set, and a soft dusk between.
import { ShaderMaterial, type Texture, Vector3 } from "three";

export interface SurfaceMaps {
  readonly day: Texture;
  readonly night: Texture;
  readonly water: Texture;
  /** Sharper city lights for a patch, in the patch's own frame. */
  readonly lights?: Texture;
}

const VERTEX = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
    #include <logdepthbuf_vertex>
  }`;

const FRAGMENT = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D waterMap;
  uniform sampler2D lightsMap;
  uniform float hasLights;
  uniform vec3 sunDirection;
  uniform float isPatch;
  uniform float opacity;
  varying vec3 vWorld;
  varying vec2 vUv;

  // Where a point sits on the whole-planet pictures, matching how three.js wraps a sphere.
  vec2 planetUv(vec3 p) {
    vec3 n = normalize(p);
    float phi = atan(n.z, -n.x);
    if (phi < 0.0) phi += 2.0 * PI;
    return vec2(phi / (2.0 * PI), 1.0 - acos(clamp(n.y, -1.0, 1.0)) / PI);
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 normal = normalize(vWorld);
    vec2 planet = isPatch > 0.5 ? planetUv(vWorld) : vUv;
    float facing = dot(normal, sunDirection);
    float daylight = smoothstep(-0.1, 0.12, facing);
    vec4 picture = texture2D(dayMap, vUv);
    vec3 ground = picture.rgb * (0.02 + 1.3 * max(facing, 0.0));
    vec3 view = normalize(cameraPosition - vWorld);
    float glint = pow(max(dot(normal, normalize(sunDirection + view)), 0.0), 140.0);
    ground += vec3(0.6, 0.7, 0.85) * texture2D(waterMap, planet).r * glint * 0.35 * smoothstep(0.1, 0.5, facing);
    // Faint moonlight, so the land is still just visible at night.
    ground += picture.rgb * (0.06 + 0.06 * isPatch) * (1.0 - daylight) * vec3(0.75, 0.85, 1.0);
    vec3 glow = hasLights > 0.5 ? texture2D(lightsMap, vUv).rgb : texture2D(nightMap, planet).rgb;
    // Only the bright parts are lights; the dim blue around them is the night picture's own background.
    glow *= smoothstep(0.12, 0.5, dot(glow, vec3(0.3, 0.59, 0.11)));
    // Up close the lights follow the built-up ground in the day picture, so streets glow and parks and fields stay dark.
    // Built-up ground is grey from above; fields, forests, and desert are coloured.
    float brightest = max(picture.r, max(picture.g, picture.b));
    float colourful = (brightest - min(picture.r, min(picture.g, picture.b))) / max(brightest, 0.001);
    float built = (1.0 - smoothstep(0.1, 0.32, colourful)) * smoothstep(0.06, 0.3, brightest);
    glow *= mix(1.0, 0.45 + 1.3 * built, isPatch);
    vec3 lights = glow * (1.0 - daylight) * mix(1.8, 0.7, isPatch);
    float alpha = opacity;
    if (isPatch > 0.5) {
      vec2 edge = min(vUv, 1.0 - vUv);
      // Tiles that failed to load are clear, so the planet shows through.
      alpha *= picture.a * smoothstep(0.0, 0.12, min(edge.x, edge.y));
    }
    gl_FragColor = vec4(ground + lights, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The ground, lit by a sun shared with the rest of the scene. A patch is a sharper piece laid over the planet, fading out at its edges. */
export function surfaceMaterial(
  maps: SurfaceMaps,
  sun: { value: Vector3 },
  /** For a patch, its fade, from 0 (hidden) to 1; omitted for the planet itself. */
  fade: { value: number } | null = null,
): ShaderMaterial {
  const patch = fade !== null;
  return new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      dayMap: { value: maps.day },
      nightMap: { value: maps.night },
      waterMap: { value: maps.water },
      lightsMap: { value: maps.lights ?? maps.night },
      hasLights: { value: maps.lights === undefined ? 0 : 1 },
      sunDirection: sun,
      isPatch: { value: patch ? 1 : 0 },
      opacity: fade ?? { value: 1 },
    },
    transparent: patch,
  });
}
