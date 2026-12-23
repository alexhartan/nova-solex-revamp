const palette = `#version 300 es
precision highp float;

uniform vec2 uView;
uniform vec3 uLimb;
uniform vec2 uHorizon;
uniform float uSource;
uniform float uTime;
uniform float uDrift;
uniform float uWrap;
uniform float uMiddle;
uniform sampler2D uRamp;

const float RAMP_START = 0.2111;
const float RAMP_LENGTH = 0.56;
const float DRIFT = 0.0105;
const float ARRIVED = 4.6;
const float PI = 3.14159265;
const vec3 GREEN = vec3(0.03, 0.47, 0.34);
const vec3 ORANGE = vec3(0.80, 0.47, 0.25);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float luma(vec3 c) {
  return dot(c, vec3(0.3, 0.59, 0.11));
}

vec3 tint(vec3 color, float light) {
  color += light - luma(color);
  float low = min(color.r, min(color.g, color.b));
  float high = max(color.r, max(color.g, color.b));
  if (low < 0.0) color = light + (color - light) * light / (light - low);
  if (high > 1.0) color = light + (color - light) * (1.0 - light) / (high - light);
  return color;
}

vec3 aurora(vec2 p) {
  vec2 q = vec2(p.x, p.y * 0.35);
  float curtain = 0.036 * sin(q.x * 0.0046 + 0.9 * sin(q.y * 0.009 + uDrift * 0.21) + uDrift * 0.34 - 1.4);
  curtain += 0.016 * sin(q.x * 0.0107 - 1.1 * sin(q.y * 0.013 - uDrift * 0.17) + uDrift * 0.47 - 1.7);
  curtain += 0.005 * sin(q.x * 0.026 + 1.4 * sin(q.y * 0.021 + uDrift * 0.26) + uDrift * 0.71 + 4.1);
  float place = 0.5 + ((p.x - 1197.5) * 0.8787 - (p.y - 578.5) * 0.4773) / 4367.5;
  return textureLod(uRamp, vec2((place + curtain + (uDrift - ARRIVED) * DRIFT - RAMP_START) / RAMP_LENGTH, 0.5), 0.0).rgb;
}

vec3 ring(vec2 p, float light) {
  vec2 q = p - vec2(uMiddle, uLimb.x + uLimb.y);
  float turn = atan(q.x, -q.y) / PI + 0.376 + (uDrift - ARRIVED) * DRIFT / RAMP_LENGTH;
  turn += 0.03 * sin(2.0 * PI * turn + uDrift * 0.23);
  float warmth = 0.5 + 0.5 * cos(2.0 * PI * (turn - 0.67));
  return mix(tint(GREEN, light), tint(ORANGE, light), warmth);
}

vec3 hue(vec2 p, float light) {
  vec3 straight = tint(aurora(vec2(p.x / uView.x * 1440.0, (p.y - uHorizon.x) / uHorizon.y + 418.6)), light);
  float around = smoothstep(0.0, 0.35, uWrap);
  return around > 0.0 ? mix(straight, ring(p, light), around) : straight;
}
`;

export const vertexShader = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const EMPTY = 'vec3 inhabit(vec3 color, vec2 q) { return color; }';

export const skyShader = (interior = EMPTY) => `${palette}
uniform vec2 uResolution;
uniform vec3 uArrival;
uniform vec4 uSun;
uniform float uFront;
out vec4 outColor;

${interior}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  float apex = uLimb.x;
  float radius = uLimb.y;
  float unit = uLimb.z;

  vec2 fromCenter = p - vec2(uMiddle, apex + radius);
  float height = (length(fromCenter) - radius) / unit;
  float angle = (mod(degrees(atan(fromCenter.x, -fromCenter.y) - uSource) + 180.0, 360.0) - 180.0) / uArrival.x;
  float reach = exp(-pow(angle / 28.4, 2.0));
  float core = 0.36 * exp(-pow(angle / 42.0, 2.0)) * uArrival.y;
  float outside = max(height, 0.0);
  float stretch = mix(0.4, 1.0, uArrival.z);
  float glow = 0.65 * exp(-outside / 36.0) * uArrival.y + (0.3 * exp(-outside / (210.0 * stretch)) + 0.09 * exp(-outside / (500.0 * stretch))) * uArrival.z;
  float lens = 0.75 * exp(-pow(angle / 12.0, 2.0)) * exp(-outside / 11.0) * uArrival.y;
  float light = ((reach * glow + core * exp(-outside / 8.0) + lens) * mix(1.0, 0.42, uWrap) + uWrap * (0.4 * exp(-outside / 9.0) + 0.16 * exp(-outside / 110.0))) * exp(min(height, 0.0) / mix(11.0, 30.0, uWrap));

  vec2 fromSun = p - uSun.xy;
  const vec2 ALONG_HORIZON = vec2(0.55, 1.15);
  float farthest = length(vec2(max(uSun.x, uView.x - uSun.x), uSun.y) * ALONG_HORIZON);
  float flood = exp(4.0 * (uFront - length(fromSun * ALONG_HORIZON) / farthest));
  float beyond = max(length(fromSun) / uSun.z - 1.0, 0.0);
  float halo = 1.3 * exp(-beyond * 1.5) + 0.35 * exp(-beyond * 0.45);
  float disc = 1.6 * smoothstep(0.12, 0.0, beyond) * smoothstep(0.0, 3.0, height);
  float spill = mix(exp(min(height, 0.0) / 14.0), 1.0, smoothstep(0.5, 1.15, uFront));
  light += (flood + halo) * spill * uSun.w + disc;
  light = light < 0.8 ? light : 1.0 - 0.2 * exp((0.8 - light) / 0.2);

  vec3 color = inhabit(hue(p, light), fromCenter / radius);
  float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0) + hash(gl_FragCoord.xy + 17.0 + fract(uTime) * 43.0) - 1.0;
  outColor = vec4(color + grain * (1.0 - light) / 255.0, 1.0);
}`;

export const particleVertexShader = `${palette}
uniform float uClimbed;
uniform float uRoll;
uniform float uSpanned;
uniform float uSize;
uniform float uPresence;
uniform float uPixels;
uniform vec4 uHeadline;
out vec3 vColor;
out float vRadius;

float random(float seed) {
  return hash(vec2(float(gl_VertexID) * 1.37 + 0.5, seed));
}

void main() {
  float id = float(gl_VertexID);
  float reach = mix(30.0, 190.0, pow(random(1.7), 1.8));
  float life = random(9.1) + uClimbed * mix(0.55, 1.3, random(5.3)) / reach;
  float age = fract(life);
  float cycle = floor(life);
  float unit = uLimb.z;
  float altitude = uLimb.y + age * reach * unit;
  float sway = 5.0 * sin(age * 4.0 + id * 2.4) + mix(-14.0, 14.0, random(3.9)) * age;
  float angle = (random(21.0 + cycle * 1.93) * 2.0 - 1.0) * uSpanned + sway * unit / altitude + uRoll;
  vec2 p = vec2(uMiddle + sin(angle) * altitude, uLimb.x + uLimb.y - cos(angle) * altitude);

  float radius = mix(0.7, 2.2, pow(random(6.4), 2.4)) * uSize * unit * uPixels;
  vRadius = max(radius, 0.6);
  float near = mix(0.4, 1.0, exp(-pow((mod(angle - uSource + PI, 2.0 * PI) - PI) / 0.34, 2.0)));
  float shimmer = 0.85 + 0.15 * sin(uTime * 1.3 + id * 1.9);
  float fade = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.4, 1.0, age));
  vec2 toHeadline = max(uHeadline.xy - p, p - uHeadline.zw);
  float clear = mix(0.2, 1.0, smoothstep(0.0, 24.0, max(toHeadline.x, toHeadline.y)));
  float strength = clear * fade * near * shimmer * mix(0.65, 1.0, random(12.7)) * min(radius / vRadius, 1.0) * uPresence;
  vColor = hue(p, 0.86) * strength;
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = 2.0 * vRadius + 2.0;
}`;

export const particleFragmentShader = `#version 300 es
precision highp float;

in vec3 vColor;
in float vRadius;
out vec4 outColor;

void main() {
  float away = length(gl_PointCoord - 0.5) * (2.0 * vRadius + 2.0);
  outColor = vec4(vColor * (1.0 - smoothstep(vRadius * 0.45, vRadius + 0.8, away)), 1.0);
}`;
