import { mix, smoothstep } from '../scene/math';

// Lengths are in distances from the eye to the middle of the discs.
export const RINGS = 21;
export const RIM = 0.76;
export const THICKNESS = 0.009;
const VARIETY = 0.45;
const GAP = 0.05;
const WIDE_GAP = 0.14;
const WIDE_EVERY = 0.2;

const FRONT_START = -0.04;
const FRONT_END = 1.3;
const HEIGHT = 0.105;
const ATTACK = 0.1;
const CREST = 0.25;
const TROUGH = 0.42;
const WAVELENGTH = 0.2;
const PERIOD = 3.2;
const SWELL = 0.16;
const LIT = 0.09;

const TAU = Math.PI * 2;

const layRings = () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shares = Array.from({ length: RINGS }, () => mix(1 - VARIETY, 1 + VARIETY, random()));
  const total = shares.reduce((sum, share) => sum + share, 0);
  let edge = 0;
  return shares.map((share) => {
    const width = (share / total) * RIM;
    const inner = edge;
    edge += width;
    return { inner, outer: edge - width * (random() < WIDE_EVERY ? WIDE_GAP : GAP) };
  });
};

const rings = layRings();

export const frontOf = (shock: number) => mix(FRONT_START, FRONT_END, shock);

// The orb opens the hole in the middle. A ring only moves up and down. The wave gets higher with its distance from the middle, so the rings open like a bowl.
export const writeRipple = (target: Float32Array, hole: number, shock: number, time: number) => {
  const front = frontOf(shock);
  const alive = smoothstep(0, 0.06, shock);
  rings.forEach(({ inner, outer }, i) => {
    const radius = (inner + outer) / 2;
    const behind = front - radius;
    const passed = Math.max(behind, 0);
    const crest = smoothstep(0, ATTACK, behind) * Math.exp(-((passed / CREST) ** 2));
    const trough = smoothstep(ATTACK, TROUGH, behind) * Math.exp(-(((passed - TROUGH) / 0.22) ** 2));
    const swell = SWELL * Math.sin(TAU * (radius / WAVELENGTH - time / PERIOD)) * smoothstep(0.12, 0.5, behind);
    const reach = Math.min(0.12 + radius * 1.15, 0.78);
    target[i * 4] = i ? inner : Math.min(hole, outer);
    target[i * 4 + 1] = outer;
    target[i * 4 + 2] = alive * HEIGHT * reach * (crest - 0.35 * trough + swell);
    target[i * 4 + 3] = alive * Math.exp(-((behind - ATTACK * 0.6) ** 2) / (LIT * LIT));
  });
};
