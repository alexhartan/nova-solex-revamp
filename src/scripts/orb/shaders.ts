import { skyShader } from '../sunrise/shaders';

export const orbShader = skyShader(`
uniform float uFill;
uniform highp sampler2D uSmudge;

const vec3 PEARL = vec3(0.74, 1.0, 0.82);
const vec3 MINT = vec3(0.30, 0.78, 0.52);
const vec3 JADE = vec3(0.07, 0.42, 0.27);
const vec3 TEAL = vec3(0.20, 0.42, 0.36);
const vec3 COPPER = vec3(0.86, 0.27, 0.10);
const vec3 PEACH = vec3(1.0, 0.56, 0.32);
const vec3 DEPTH = vec3(0.002, 0.012, 0.008);

mat2 turned(float angle) {
  return mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
}

float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x), mix(hash(cell + vec2(0.0, 1.0)), hash(cell + 1.0), f.x), f.y);
}

float smoke(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise(p);
    p = turned(0.6) * p * 2.03 + 17.3;
    weight *= 0.42;
  }
  return sum * 1.2;
}

vec2 swirl(vec2 p, vec2 center, float strength, float size) {
  vec2 away = p - center;
  return center + turned(strength * exp(-dot(away, away) / (size * size))) * away;
}

float cloud(vec2 p, vec2 center, float angle, vec2 size) {
  vec2 away = turned(-angle) * (p - center) / size;
  return exp(-dot(away, away));
}

vec3 inhabit(vec3 color, vec2 q) {
  float r = length(q);
  if (r >= 1.0 || uFill <= 0.0) return color;
  float t = uDrift * 0.16;
  q -= textureLod(uSmudge, q * 0.5 + 0.5, 0.0).xy * smoothstep(1.0, 0.8, r);
  float reach = min(length(q), 0.999);
  vec2 p = turned(-0.12 * t - uRoll) * q * asin(reach) / max(reach, 1e-3) * 0.82;

  p = swirl(p, vec2(-0.42, 0.50) + 0.05 * vec2(sin(t), cos(t * 0.8)), 2.2 + 0.6 * sin(t * 0.7), 0.27);
  p = swirl(p, vec2(0.14, 0.60) + 0.06 * vec2(cos(t * 0.9), sin(t * 1.1)), -2.6, 0.17);
  p = swirl(p, vec2(0.40, -0.36) + 0.06 * vec2(sin(t * 0.6), cos(t)), -1.1 + 0.5 * sin(t * 0.5), 0.40);
  p = swirl(p, vec2(-0.52, -0.44), 1.6, 0.24);
  vec2 bend = vec2(smoke(p * 1.35 + vec2(0.0, t * 0.5)), smoke(p * 1.35 + vec2(8.3, 2.8 - t * 0.4))) - 0.5;
  vec2 flow = p + 0.62 * bend;
  float haze = smoke(flow * 1.9 + 1.6 * bend + 4.7);
  float wisp = pow(1.0 - abs(2.0 * smoke(flow * 1.9 + 21.0 + 0.2 * t) - 1.0), 7.0);

  float body = smoothstep(0.30, 0.72, haze);
  float bright = cloud(flow, vec2(0.36, -0.38), 0.75, vec2(0.50, 0.26)) * mix(0.8, 1.15, body);
  float halo = cloud(flow, vec2(0.18, -0.48), 0.45, vec2(0.78, 0.36)) * mix(0.3, 1.0, body);
  float warm = cloud(flow, vec2(-0.40, 0.44), -0.3, vec2(0.38, 0.30)) * mix(0.25, 1.3, body);
  float mist = cloud(flow, vec2(-0.42, -0.02), 0.2, vec2(0.36, 0.25)) * mix(0.5, 1.0, body);
  float veil = cloud(flow, vec2(0.25, 0.62), -0.4, vec2(0.7, 0.3)) + cloud(flow, vec2(-0.55, -0.45), 0.8, vec2(0.4, 0.3));

  vec3 inside = DEPTH * (0.4 + body);
  inside += JADE * (0.75 * halo + 0.45 * veil * (0.25 * body + wisp));
  inside += TEAL * 0.62 * mist;
  inside += COPPER * (1.05 * warm + 0.35 * wisp * warm);
  inside += PEACH * 0.9 * pow(warm, 2.6) * (0.35 + wisp);
  inside += mix(MINT, PEARL, smoothstep(0.35, 0.95, bright)) * (1.9 * pow(bright, 1.6) + 0.25 * wisp * halo);

  inside = 1.0 - exp(-1.25 * inside);
  float glass = pow(r, 7.0);
  inside *= mix(1.0, 0.55, glass);
  return 1.0 - (1.0 - color) * (1.0 - inside * uFill);
}`);
