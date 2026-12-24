import { skyShader } from '../sunrise/shaders';

const weaving = `
uniform float uFill;
uniform float uSpin;
uniform sampler2D uWeave;

const float TAU = 6.28318531;

float weave(float turns, float row) {
  vec2 size = vec2(textureSize(uWeave, 0));
  vec2 p = vec2(turns * size.x, row);
  vec2 cell = floor(p);
  vec2 f = p - cell;
  return textureLod(uWeave, (cell + f * f * (3.0 - 2.0 * f) + 0.5) / size, 0.0).r;
}
`;

export const orbShader = skyShader(`${weaving}
uniform highp sampler2D uStar;
uniform vec3 uLamp;
uniform vec2 uStatic;
uniform float uGrain;
uniform float uDusk;

const float GRAIN_SIZE = 0.9;
const float GRAIN_DEPTH = 0.12;

// The middle of the shine is solid white. Only its outer half carries a fine grain that changes like the static of a television.
vec3 speckle(vec3 star, vec2 q) {
  vec2 away = (q - uLamp.xy) / uLamp.z;
  float reach = length(away);
  float edge = smoothstep(0.17, 0.3, reach) * (1.0 - smoothstep(0.3, 0.55, reach));
  float white = min(star.r, min(star.g, star.b));
  vec2 cell = gl_FragCoord.xy / max(round(GRAIN_SIZE * uResolution.x / uView.x), 1.0);
  float noise = hash(floor(cell) + uStatic) + hash(floor(0.5 * cell) + uStatic.yx) - 1.0;
  star = mix(star, vec3(1.0), exp(-reach * reach / 0.045) * smoothstep(0.1, 0.4, white));
  return clamp(star * (1.0 + GRAIN_DEPTH * uGrain * edge * noise), 0.0, 1.0);
}

float corona(vec2 q, float altitude) {
  float turns = atan(-q.y, q.x) / TAU;
  float flame = 0.6 * weave(3.0 * (turns - 0.3 * uSpin) + 1.5 * altitude, 310.0 + 9.0 * altitude);
  flame += 0.4 * weave(5.0 * (turns - 0.5 * uSpin) + 3.0 * altitude, 360.0 + 22.0 * altitude);
  return mix(1.0, mix(0.4, 2.0, smoothstep(0.25, 0.75, flame)), smoothstep(0.0, 0.05, altitude) * exp(-altitude / 0.22));
}

// Diagonal bands of warm and green light that fill the dark behind the statement.
vec3 dusk() {
  const vec3 WARM = vec3(0.15, 0.079, 0.0);
  const vec3 GREEN = vec3(0.032, 0.085, 0.045);
  const vec2 ALONG = vec2(-0.2588, 0.9659);
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) - 0.5 * uResolution;
  float at = dot(p, ALONG) / dot(uResolution, abs(ALONG)) + 0.5;
  float fromDark = at < 0.545 ? (0.545 - at) / 0.197 : (at - 0.545) / 0.187;
  float outward = at < 0.545 ? (0.348 - at) / 0.288 : (at - 0.732) / 0.288;
  return mix(GREEN * min(fromDark, 1.0), WARM, clamp(outward, 0.0, 1.0));
}

vec3 embody(vec3 color, vec2 q) {
  float r = length(q);
  if (r >= 1.0) return color * mix(1.0, corona(q, r - 1.0), uFill);
  float soft = mix(1.0 - smoothstep(0.5, 1.0, r), 1.0, uArrival.y);
  vec3 star = textureLod(uStar, gl_FragCoord.xy / uResolution, 0.0).rgb;
  star = speckle(star, q);
  return 1.0 - (1.0 - color) * (1.0 - soft * star);
}

vec3 inhabit(vec3 color, vec2 q) {
  if (uFill <= 0.0) return color;
  vec3 body = embody(color, q);
  return uDusk > 0.0 ? 1.0 - (1.0 - body) * (1.0 - uDusk * dusk()) : body;
}`);

export const starShader = `#version 300 es
precision highp float;
${weaving}
uniform vec2 uView;
uniform vec2 uResolution;
uniform vec3 uDisc;
uniform float uReach;
uniform float uEnergy;
uniform vec3 uShine;
out vec4 outColor;

const vec3 JADE = vec3(0.01, 0.62, 0.37);
const vec3 EMBER = vec3(1.0, 0.31, 0.07);
const vec3 HEAT = vec3(1.0, 0.98, 0.93);

mat2 turned(float angle) {
  return mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
}

float thread(float n, float sharpness) {
  float sharp = clamp(sharpness, 1.0, 7.0);
  return pow(1.0 - abs(2.0 * n - 1.0), sharp) * sharp / 7.0;
}

vec2 wave(vec3 n, vec2 tilt, float width, float pace, float lane, float detail) {
  n.xy = turned(tilt.x) * n.xy;
  n.yz = turned(tilt.y) * n.yz;
  float lap = atan(n.z, n.x) / TAU - uSpin * pace;
  float y = n.y + 0.16 * sin(TAU * (2.0 * lap + 0.31 * uSpin) + lane);
  y += 0.07 * sin(TAU * (3.0 * lap - 0.23 * uSpin) + 2.0 * lane);
  y += 0.035 * sin(TAU * (5.0 * lap + 0.37 * uSpin) + 3.0 * lane);

  float behind = fract(0.12 * y / width - lap);
  float crest = exp(-4.0 * behind) * (1.0 - behind) * smoothstep(0.0, 0.07, behind);
  float spread = width * mix(1.2, 0.62, crest);
  float body = exp(-y * y / (spread * spread));

  vec3 rows = detail * vec3(6.0, 14.0, 38.0);
  vec3 row = 40.0 * lane + vec3(0.0, 10.0, 20.0) + y * rows;
  vec3 sharpness = 0.4 / (fwidth(y) * rows);
  float clump = smoothstep(0.25, 0.7, weave(lap + 0.11 * uSpin, row.x));
  float broad = weave(lap, row.y);
  float fine = weave(lap - 0.09 * uSpin, row.z);
  float threads = clump * (0.85 * thread(broad, sharpness.y) + 0.45 * thread(fine, sharpness.z) * (0.3 + broad));
  return body * vec2(threads * (0.012 + 3.2 * crest), crest * (0.25 + 0.75 * clump));
}

vec2 jade(vec3 n) {
  return wave(n, vec2(0.45, 0.50), 0.55, 0.51, 2.0, 1.0);
}

vec2 ember(vec3 n) {
  return wave(n, vec2(-0.75, 0.38), 0.42, 0.62, 4.0, 1.0);
}

vec2 mint(vec3 n) {
  return wave(n, vec2(1.75, 0.55), 0.34, 0.73, 6.0, 1.0);
}

// Moves the center of the disc to the light and keeps the rim in place, so the light stays round.
vec2 towardShine(vec2 q) {
  vec2 a = q - uShine.xy;
  vec2 b = vec2(1.0 - dot(uShine.xy, q), uShine.y * q.x - uShine.x * q.y);
  return vec2(dot(a, b), a.y * b.x - a.x * b.y) / (dot(b, b) * uShine.z);
}

vec3 over(vec3 beyond, vec2 band, vec3 tone, float strength) {
  vec3 light = tone * (2.7 * band.x + 0.75 * band.y) + HEAT * 0.8 * band.x * band.x;
  return beyond * exp(-strength * (1.1 * band.x + 0.9 * band.y)) + strength * light;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  vec2 q = (p - uDisc.xy) / uDisc.z;
  float r = length(q);
  outColor = vec4(0.0, 0.0, 0.0, 1.0);
  if (r > uReach) return;
  q *= min(1.0, 0.999 / max(r, 1e-3));
  float deep = dot(q, q);
  vec3 near = vec3(q.x, -q.y, sqrt(1.0 - deep));
  vec3 far = near * vec3(1.0, 1.0, -1.0);
  vec2 s = towardShine(q);
  float close = dot(s, s);
  float blaze = 1.0 + 0.07 / (close + 0.06);

  vec3 star = over(vec3(0.0), mint(far), JADE, 0.4);
  star = over(star, ember(far), EMBER, 0.4);
  star = over(star, jade(far), JADE, 0.4) * blaze;

  float core = 0.03 / (close + 0.01) - 0.024;
  float inner = close / 0.12;
  if (inner < 1.0) {
    vec3 n = vec3(vec2(s.x, -s.y) / sqrt(0.12), sqrt(1.0 - inner));
    vec2 swirl = wave(n, vec2(-0.3, 1.0), 0.9, 0.46, 8.0, 0.35) + wave(n, vec2(1.4, 0.7), 0.9, 0.57, 9.0, 0.35);
    core += (1.4 * swirl.x + 0.7 * swirl.y) * (1.0 - inner);
  }
  star += mix(JADE, HEAT, 0.15) * 1.2 * core + mix(JADE, HEAT, uFill) * core * core;

  star = over(star, blaze * jade(near), JADE, 1.0);
  star = over(star, blaze * ember(near), EMBER, 1.0);
  star = over(star, blaze * mint(near), JADE, 1.0);
  outColor.rgb = 1.0 - exp(-1.6 * uEnergy * uFill * uFill * star);
}`;

export const blurShader = `#version 300 es
precision highp float;

uniform highp sampler2D uImage;
uniform vec2 uStride;
uniform float uSpread;
out vec4 outColor;

void main() {
  vec2 at = gl_FragCoord.xy / vec2(textureSize(uImage, 0));
  vec3 sum = textureLod(uImage, at, 0.0).rgb;
  float total = 1.0;
  for (float i = 1.0; i <= 15.0; i++) {
    float weight = exp(-0.5 * i * i / (uSpread * uSpread));
    sum += weight * (textureLod(uImage, at + i * uStride, 0.0).rgb + textureLod(uImage, at - i * uStride, 0.0).rgb);
    total += 2.0 * weight;
  }
  outColor = vec4(sum / total, 1.0);
}`;
