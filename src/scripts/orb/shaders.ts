import { skyShader } from '../sunrise/shaders';

export const orbShader = skyShader(`
const int VEILS = 5;
const vec3 MINT = vec3(0.10, 0.62, 0.45);
const vec3 GREEN = vec3(0.03, 0.47, 0.34);
const vec3 AMBER = vec3(0.86, 0.60, 0.28);
const vec3 ORANGE = vec3(0.80, 0.47, 0.25);
const vec3 EMBER = vec3(0.77, 0.38, 0.17);

float turnBetween(float a, float b) {
  return mod(a - b + PI, 2.0 * PI) - PI;
}

vec3 inhabit(vec3 color, vec2 q) {
  float r = length(q);
  float shown = smoothstep(0.55, 1.0, uWrap);
  if (r >= 1.0 || shown <= 0.0) return color;
  vec3 colors[VEILS] = vec3[](MINT, ORANGE, GREEN, EMBER, AMBER);
  float t = uDrift * 0.32;
  float a = atan(q.y, q.x);
  float inside = 1.0 - smoothstep(0.985, 1.0, r);
  float energy = 0.0;
  vec3 blend = vec3(0.0);
  for (int i = 0; i < VEILS; i++) {
    float n = float(i);
    float direction = n * 2.39996 + t * mix(0.5, 0.9, fract(n * 0.618)) + 0.7 * sin(t * 0.8 + n * 2.1);
    float curl = 1.25 * sin(t * 0.7 + n * 1.7) * r + 0.35 * sin(r * 4.2 - t * 1.6 + n * 2.6);
    float away = turnBetween(a, direction + curl);
    float fold = 0.24 + 0.09 * sin(t + n * 3.1);
    float veil = 0.55 + 0.35 * sin(t * 0.6 + n * 1.3) + 0.5 * r * r;
    float across = away > 0.0 ? away / fold : -away / veil;
    float breath = mix(0.12, 1.0, smoothstep(-0.5, 0.8, sin(t * 0.9 + n * 2.7)));
    float ribbon = exp(-across * across * mix(1.6, 1.0, r)) * mix(1.0, 0.62, smoothstep(0.1, 0.6, r)) * (1.0 + 1.6 * smoothstep(0.55, 1.0, r));
    ribbon *= breath * smoothstep(0.0, 0.12, r);
    energy += ribbon;
    blend += colors[i] * ribbon;
  }
  vec2 star = q * mat2(cos(t), sin(t), -sin(t), cos(t));
  float spark = 4.0 * exp(-pow(r / (0.06 + 0.018 * cos(3.0 * atan(star.y, star.x))), 1.5)) + 0.4 * exp(-r / 0.16);
  blend += mix(AMBER, MINT, 0.5 + 0.5 * sin(a + t)) * spark;
  energy += spark;
  float light = (1.0 - exp(-1.15 * energy)) * inside * shown;
  vec3 veils = tint(blend / max(energy, 1e-4), light * 0.97);
  return 1.0 - (1.0 - color) * (1.0 - max(veils, 0.0));
}`);
