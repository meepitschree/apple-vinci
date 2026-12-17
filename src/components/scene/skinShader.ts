import type { MeshStandardMaterial } from 'three';
import type { Striations as StriationSettings } from '../../state/appleState';

/**
 * Procedural apple skin detail (striations, flecks and yellowing near the stem), added to
 * three's standard material with onBeforeCompile, so lighting, shadows and smooth/flat
 * shading keep working.
 *
 * The pattern is 3D value noise sampled at each point's position on the whole, uncut
 * apple (the `applePosition` attribute), stretched vertically so it forms streaks. That
 * keeps it seamless (no texture, no UVs) and stuck to the fruit when pieces are cut,
 * moved or exploded. It only modulates the base color, so every variety keeps its own
 * color. Every setting (on/off, streaks, flecks, blush) is a uniform, so adjusting it is
 * live and never recompiles the shader.
 */
export interface Striations {
  set: (settings: StriationSettings) => void;
}

const NOISE = /* glsl */ `
uniform float uStriations;
uniform float uStreaks;
uniform float uFleckThreshold;
uniform float uBlush;
varying vec3 vApplePos;

float striationHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

// Smooth 3D value noise in [0, 1].
float striationNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(striationHash(i), striationHash(i + vec3(1, 0, 0)), u.x),
      mix(striationHash(i + vec3(0, 1, 0)), striationHash(i + vec3(1, 1, 0)), u.x),
      u.y),
    mix(
      mix(striationHash(i + vec3(0, 0, 1)), striationHash(i + vec3(1, 0, 1)), u.x),
      mix(striationHash(i + vec3(0, 1, 1)), striationHash(i + vec3(1, 1, 1)), u.x),
      u.y),
    u.z);
}
`;

const APPLY = /* glsl */ `
if (uStriations > 0.0) {
  vec3 p = vApplePos;
  // Fine across, long up and down: vertical streaks.
  vec3 q = vec3(p.x * 7.0, p.y * 0.9, p.z * 7.0);
  float light = striationNoise(q) * 0.65 + striationNoise(q * 2.3 + 4.1) * 0.35;
  float dark = striationNoise(q * 1.6 + 9.7);
  // Lenticels: a sparse scattering of small flecks. Space is split into cells; about one
  // cell in eight gets a fleck at a random spot, stretched along the streaks and given a
  // slightly ragged edge so it reads as a fleck rather than a dot.
  vec3 cell = floor(p * 10.0);
  vec3 inCell = fract(p * 10.0);
  vec3 fleckCentre = vec3(
    striationHash(cell + 1.7),
    striationHash(cell + 5.3),
    striationHash(cell + 8.9)) * 0.5 + 0.25;
  float hasFleck = step(uFleckThreshold, striationHash(cell + 3.1));
  float fleckSize = 0.06 * (0.7 + 0.6 * striationNoise(p * 70.0));
  float fleckDist = length((inCell - fleckCentre) * vec3(1.0, 0.35, 1.0));
  float speckle = hasFleck * (1.0 - smoothstep(fleckSize, fleckSize + 0.03, fleckDist));
  // Streaks fade out towards the stem and the base, like a real apple.
  float fade = smoothstep(0.12, 0.55, length(p.xz)) * uStriations;

  // Yellowing around the stem, fading down the shoulders, as on a real apple. It blends
  // towards yellow from the chosen color, so every variety keeps its own character.
  float shoulder = smoothstep(0.3, 0.8, p.y) * (1.0 - smoothstep(0.3, 0.95, length(p.xz)));
  vec3 yellowed = mix(diffuseColor.rgb, vec3(0.95, 0.76, 0.18), 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, yellowed, min(shoulder * 1.3 * uBlush, 1.0) * uStriations);

  vec3 base = diffuseColor.rgb;
  vec3 lighter = base * vec3(1.3, 1.15, 0.8) + vec3(0.05, 0.04, 0.0);
  diffuseColor.rgb = mix(base, lighter, min(smoothstep(0.5, 0.8, light) * 1.2 * uStreaks, 1.0) * fade);
  diffuseColor.rgb = mix(diffuseColor.rgb, base * 0.7, min(smoothstep(0.6, 0.85, dark) * 0.9 * uStreaks, 1.0) * fade);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.88, 0.7), speckle * 0.5 * fade);
}
`;

export function addStriations(material: MeshStandardMaterial): Striations {
  const uniforms = {
    uStriations: { value: 0 },
    uStreaks: { value: 0.5 },
    uFleckThreshold: { value: 1 },
    uBlush: { value: 0.5 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 applePosition;\nvarying vec3 vApplePos;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvApplePos = applePosition;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${APPLY}`);
  };
  // Distinguish this program from the plain standard material in three's shader cache.
  material.customProgramCacheKey = () => 'apple-striations';
  return {
    set: ({ enabled, streaks, flecks, blush }) => {
      uniforms.uStriations.value = enabled ? 1 : 0;
      uniforms.uStreaks.value = streaks;
      uniforms.uBlush.value = blush;
      uniforms.uFleckThreshold.value = 1 - fleckDensity(flecks);
    },
  };
}

/**
 * Share of grid cells that get a fleck, for a 0..1 "flecks" setting. Eased so the low end
 * of the slider is fine-grained: 0 is none, the default 0.5 is about one cell in eight,
 * 1 is about two in five.
 */
function fleckDensity(flecks: number): number {
  return 0.4 * Math.pow(Math.min(1, Math.max(0, flecks)), 1.6);
}
