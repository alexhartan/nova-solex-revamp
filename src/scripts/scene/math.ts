export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(Math.max((value - from) / (to - from), 0), 1);
  return t * t * (3 - 2 * t);
};
