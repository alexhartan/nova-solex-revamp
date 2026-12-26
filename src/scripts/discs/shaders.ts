import { RIM, RINGS, THICKNESS } from './ripple';

export const SEGMENTS = 240;

const view = `#version 300 es
precision highp float;

uniform vec2 uView;
// Middle of the discs on the screen, focal length, height of the eye above the discs.
uniform vec4 uEye;
uniform float uFront;
uniform float uImpact;
uniform float uThin;

const float RIM = ${RIM.toFixed(4)};
const float TAU = 6.2831853;
const float THICKNESS = ${THICKNESS.toFixed(4)};
const vec3 RUST = vec3(0.553, 0.188, 0.153);
const vec3 COPPER = vec3(0.796, 0.471, 0.247);
const vec3 GREEN = vec3(0.031, 0.475, 0.341);
const vec3 DEEP = vec3(0.012, 0.184, 0.141);
const vec3 BRIGHT = vec3(0.06, 0.78, 0.48);
const vec3 PALE = vec3(0.68, 0.89, 0.65);
const vec3 HOT = vec3(1.0, 0.99, 0.80);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float random(float seed) {
  return fract(sin(seed * 91.345) * 47453.5453);
}

// Height of the far edge of the discs on the screen.
float limbAt(float x) {
  float across = (x - uEye.x) / uEye.z;
  float spread = 1.0 + across * across;
  float farthest = (1.0 + sqrt(max(1.0 - spread * (1.0 - RIM * RIM), 0.0))) / spread;
  return uEye.y - uEye.z * uEye.w * (1.0 - 1.0 / farthest);
}

// Light above the far edge, by distance in screen heights.
vec3 energy(float e) {
  vec3 c = mix(vec3(0.0), vec3(0.008, 0.110, 0.086), smoothstep(0.95, 0.62, e));
  c = mix(c, vec3(0.012, 0.180, 0.133), smoothstep(0.65, 0.38, e));
  c = mix(c, vec3(0.020, 0.340, 0.230), smoothstep(0.38, 0.23, e));
  c = mix(c, vec3(0.040, 0.600, 0.390), smoothstep(0.26, 0.10, e));
  c = mix(c, vec3(0.062, 0.830, 0.520), smoothstep(0.13, 0.04, e));
  c = mix(c, vec3(0.700, 0.950, 0.520), smoothstep(0.07, 0.01, e));
  return mix(c, HOT, smoothstep(0.03, -0.01, e));
}

// The same light spills over the edge onto the discs.
vec3 spill(float below) {
  return HOT * exp(-below / 0.012) + vec3(0.62, 0.93, 0.42) * 0.55 * exp(-below / 0.035) + BRIGHT * 0.4 * exp(-below / 0.1);
}
`;

export const ringVertexShader = `${view}
uniform vec4 uRings[${RINGS}];
out vec3 vAt;
out float vRadius;
flat out int vFace;
flat out vec4 vRing;

const float NEAR = 0.04;
const float FAR = 2.2;
const int RINGS = ${RINGS};

void main() {
  int side = gl_VertexID % 2;
  float turn = float(gl_VertexID / 2) / ${SEGMENTS.toFixed(1)} * TAU;
  vRing = uRings[gl_InstanceID / 2];
  // Only one side of a wall faces the eye: the outer one in front, the inner one behind.
  vFace = gl_InstanceID % 2 == 0 ? 0 : (cos(turn) > vRing.y ? 1 : 2);
  // A gap closes in the distance, before it gets thinner than a pixel.
  float away = 1.0 - cos(turn) * vRing.y;
  float next = max(uRings[min(gl_InstanceID / 2 + 1, RINGS - 1)].x, vRing.y);
  float seen = (next - vRing.y) * uEye.z / away * length(vec2(sin(turn), cos(turn) * uEye.w / away));
  float outer = mix(next, vRing.y, smoothstep(0.7, 1.8, seen));
  vRadius = vFace == 0 ? (side == 0 ? vRing.x : outer) : (vFace == 1 ? outer : vRing.x);
  float height = vRing.z - (vFace == 0 || side == 0 ? 0.0 : THICKNESS);
  vAt = vec3(sin(turn) * vRadius, height, -cos(turn) * vRadius);
  float depth = 1.0 + vAt.z;
  vec2 p = vec2(uEye.x * depth + uEye.z * vAt.x, (uEye.y - uEye.z * uEye.w) * depth + uEye.z * (uEye.w - height));
  gl_Position = vec4(2.0 * p.x / uView.x - depth, depth - 2.0 * p.y / uView.y, ((FAR + NEAR) * depth - 2.0 * FAR * NEAR) / (FAR - NEAR), depth);
}`;

export const ringFragmentShader = `${view}
in vec3 vAt;
in float vRadius;
flat in int vFace;
flat in vec4 vRing;
// Place and radius of the orb on the screen.
uniform vec3 uOrb;
out vec4 outColor;

vec3 warmed(vec3 light, float copper) {
  return mix(light, dot(light, vec3(0.3, 0.5, 0.2)) * vec3(1.0, 0.57, 0.3), 0.95 * copper);
}

// The orb and its trail, upside down in the polished surface.
vec4 mirrorOrb(vec2 p) {
  float above = (uEye.y - uOrb.y) / uEye.z - vAt.y;
  vec2 q = (p - vec2(uOrb.x, uOrb.y + 2.0 * above * uEye.z)) / uOrb.z;
  float r = length(q);
  float body = 1.0 - smoothstep(0.96, 1.04, r);
  vec3 image = body * (0.5 * BRIGHT + 0.6 * PALE * pow(min(r, 1.0), 9.0) + HOT * 0.09 / (dot(q, q) + 0.09));
  image += 0.3 * PALE * exp(-max(r - 1.0, 0.0) / 0.7) * (1.0 - body);
  float under = max(q.y, 0.0);
  image += 0.5 * PALE * exp(-pow(q.x / (0.12 + 0.5 * exp(-under)), 2.0)) * exp(-under / 5.0) * smoothstep(0.6, 1.4, under);
  return vec4(image, body) * smoothstep(-1.0, 0.0, above * uEye.z / uOrb.z);
}

void main() {
  vec3 toEye = normalize(vec3(-vAt.x, uEye.w - vAt.y, -1.0 - vAt.z));
  vec2 outward = vAt.xz / max(length(vAt.xz), 1e-4);
  vec2 p = uEye.xy + uEye.z * vec2(vAt.x / (1.0 + vAt.z), (uEye.w - vAt.y) / (1.0 + vAt.z) - uEye.w);
  float below = (p.y - limbAt(p.x)) / uView.y;
  float resting = below + uEye.z * vAt.y / (1.0 + vAt.z) / uView.y;
  float footprint = fwidth(vRadius);
  float width = vRing.y - vRing.x;
  float fromEdge = max(min(vRadius - vRing.x, vRing.y - vRadius), 0.0);
  float behind = uFront - 0.5 * (vRing.x + vRing.y);
  float heat = uImpact * smoothstep(-0.02, 0.08, behind) * exp(-max(behind, 0.0) / 0.4);
  float seed = vRing.y * 37.0;
  float kind = random(seed);

  // A disc is either green or copper, in its reflections too. The wave turns green discs into copper one after the other.
  float copper = max(step(0.74, kind), smoothstep(0.2, 0.4, heat));
  vec3 tone = mix(mix(DEEP, GREEN, 0.35 + 0.65 * step(0.3, kind)), kind > 0.88 ? RUST : COPPER, copper);
  vec3 gleam = mix(mix(BRIGHT, PALE, 0.35), vec3(1.0, 0.76, 0.48), copper);

  // Polished metal shines in smooth wedges: one along the view, one to each side, dark between them.
  float turn = 0.2 * (random(seed + 1.0) - 0.5);
  float reach = mix(0.18, 0.36, random(seed + 2.0)) * clamp(1.0 + vAt.z, 0.4, 1.0);
  float ahead = exp(-pow((outward.x - turn) / reach, 2.0));
  float core = exp(-pow((outward.x - turn) / (0.24 * reach), 2.0));
  float aside = exp(-pow((abs(outward.x) - 1.0) / mix(0.06, 0.16, random(seed + 3.0)), 2.0));
  float grazing = pow(1.0 - toEye.y, 5.0);
  float shine = 0.06 + 0.6 * ahead + 0.5 * aside;
  vec3 color;

  if (vFace == 0) {
    vec3 mirrored = energy(1.1 * max(resting, 0.0) / uThin + 0.03);
    color = warmed(mirrored, copper) * mix(1.4 * mix(tone, vec3(1.0), copper), vec3(0.9), grazing);
    color += tone * shine * mix(1.0, 0.5, grazing);
    color += gleam * (0.8 * core + 0.35 * aside * aside) * mix(1.0, 0.4, grazing);
    vec4 orb = mirrorOrb(p);
    color = color * (1.0 - 0.75 * orb.a) + 0.75 * orb.rgb;
    float line = max(1.2 * footprint, 0.0011);
    float bevel = (1.0 - smoothstep(0.5 * line, 1.3 * line, fromEdge)) * smoothstep(5.0, 14.0, width / footprint);
    color += bevel * gleam * (0.14 + 0.6 * ahead + 0.6 * aside);
  } else {
    float facing = max(dot(vFace == 1 ? outward : -outward, toEye.xz), 0.0);
    float depth = clamp((vRing.z - vAt.y) / THICKNESS, 0.0, 1.0);
    color = tone * mix(0.5, 0.12, depth) * (0.2 + 0.9 * ahead + 0.5 * aside) * (0.3 + 0.7 * facing);
  }

  color += warmed(spill(abs(below)), copper) * (below > 0.0 ? 1.0 : 0.5) * (vFace == 0 ? 1.0 : 0.6);
  color += exp(-vRadius / 0.06) * uImpact * vec3(1.0, 0.72, 0.42) * 0.7;
  color += vRing.w * uImpact * (vFace == 0 ? 0.06 + 0.8 * exp(-fromEdge / (0.04 * width)) : 0.15) * vec3(1.0, 0.6, 0.3);
  color *= 1.4;
  color = mix(color, 1.0 - exp(-color), smoothstep(0.2, 1.0, max(color.r, max(color.g, color.b))));
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, step(vAt.z, 0.0));
}`;

// The haze lies behind all rings, so it is only drawn where no ring is.
export const hazeVertexShader = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 1.0, 1.0);
}`;

export const hazeShader = `${view}
uniform vec2 uResolution;
// Height of the near edge of the discs on the screen. The orb is hidden until it has passed.
uniform float uEdge;
out vec4 outColor;

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  float e = (limbAt(p.x) - p.y) / uView.y;
  float covering = 0.0;
  vec3 color = energy(e / uThin);
  float shell = length((p - uEye.xy) * vec2(1.0, 1.7)) / uEye.z;
  color += PALE * 0.22 * uImpact * exp(-abs(shell - 1.15 * uFront) / (0.01 + 0.05 * step(shell, 1.15 * uFront)));
  if (e < 0.0) {
    float sky = uEye.y - uEye.z * uEye.w;
    float depth = uEye.z * uEye.w / max(p.y - sky, 1e-3);
    float radius = length(vec2((p.x - uEye.x) / uEye.z * depth, depth - 1.0));
    float within = 1.0 - smoothstep(RIM - 0.02, RIM + 0.02, radius);
    float leak = exp(-abs(uFront - 0.05 - radius) / 0.11) * uImpact;
    color = within * (0.15 * DEEP + 1.2 * leak * mix(BRIGHT, PALE, 0.7 * leak * leak) + PALE * exp(-radius * radius / 0.0018));
    color += spill(-e);
    covering = step(p.y, uEdge) * step(depth, 1.0);
  }
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, covering);
}`;
