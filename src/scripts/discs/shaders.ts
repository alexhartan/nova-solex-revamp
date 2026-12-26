import { GAP, PITCH, RIM, RINGS, THICKNESS } from './ripple';

export const SEGMENTS = 240;

const view = `#version 300 es
precision highp float;

uniform vec2 uView;
// Middle of the discs on the screen, focal length, height of the eye above the discs.
uniform vec4 uEye;
uniform float uFront;
// Strength of the wave, of the burst in the middle, and of the light under the orb before it lands.
uniform vec3 uImpact;
uniform float uThin;

const float RIM = ${RIM.toFixed(4)};
const float TAU = 6.2831853;
const float THICKNESS = ${THICKNESS.toFixed(4)};
const float PITCH = ${PITCH.toFixed(6)};
const float GAP = ${GAP.toFixed(4)};
const vec3 LEAF = vec3(0.60, 0.92, 0.66);
const vec3 SHADE = vec3(0.012, 0.020, 0.010);
const vec3 AMBER = vec3(0.90, 0.50, 0.10);
const vec3 GOLD = vec3(1.0, 0.77, 0.30);
const vec3 HOT = vec3(1.0, 0.97, 0.80);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Height of the far edge of the discs on the screen.
float limbAt(float x) {
  float across = (x - uEye.x) / uEye.z;
  float spread = 1.0 + across * across;
  float farthest = (1.0 + sqrt(max(1.0 - spread * (1.0 - RIM * RIM), 0.0))) / spread;
  return uEye.y - uEye.z * uEye.w * (1.0 - 1.0 / farthest);
}

// Golden light above the far edge, by distance in screen heights.
vec3 energy(float e) {
  vec3 c = mix(vec3(0.0), vec3(0.070, 0.042, 0.006), smoothstep(0.95, 0.60, e));
  c = mix(c, vec3(0.175, 0.108, 0.018), smoothstep(0.65, 0.36, e));
  c = mix(c, vec3(0.410, 0.260, 0.050), smoothstep(0.38, 0.21, e));
  c = mix(c, vec3(0.820, 0.560, 0.140), smoothstep(0.24, 0.09, e));
  c = mix(c, GOLD, smoothstep(0.12, 0.03, e));
  return mix(c, HOT, smoothstep(0.045, -0.01, e));
}

// The same light spills over the edge onto the discs.
vec3 spill(float below) {
  return HOT * 0.9 * exp(-below / 0.012) + GOLD * (0.5 * exp(-below / 0.04) + 0.22 * exp(-below / 0.13));
}

// Between and below the discs it is dark until the wave drives golden light through.
vec3 beneath(float radius) {
  float behind = uFront - 0.05 - radius;
  float leak = 1.15 * exp(-abs(behind) / (behind > 0.0 ? 0.7 : 0.08)) * uImpact.x + exp(-radius / 0.12) * uImpact.y;
  leak *= mix(0.08, 1.0, smoothstep(RIM, 0.3, radius));
  return SHADE + min(leak, 1.0) * mix(AMBER, mix(GOLD, HOT, clamp(leak - 1.0, 0.0, 0.6)), min(1.3 * leak, 1.0));
}
`;

export const ringVertexShader = `${view}
uniform vec4 uRings[${RINGS}];
out vec3 vAt;
out float vRadius;
out float vShut;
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
  // A gap that gets thinner than a pixel in the distance closes. The fragment shader draws it instead.
  float away = 1.0 - cos(turn) * vRing.y;
  float next = max(uRings[min(gl_InstanceID / 2 + 1, RINGS - 1)].x, vRing.y);
  float seen = (next - vRing.y) * uEye.z / away * length(vec2(sin(turn), cos(turn) * uEye.w / away));
  vShut = 1.0 - smoothstep(0.7, 1.8, seen);
  float outer = mix(vRing.y, next, vShut);
  vRadius = vFace == 0 ? (side == 0 ? vRing.x : outer) : (vFace == 1 ? outer : vRing.x);
  float height = vRing.z - (vFace == 0 || side == 0 ? 0.0 : THICKNESS);
  vAt = vec3(sin(turn) * vRadius, height, -cos(turn) * vRadius);
  float depth = 1.0 + vAt.z;
  vec2 p = vec2(uEye.x * depth + uEye.z * vAt.x, (uEye.y - uEye.z * uEye.w) * depth + uEye.z * (uEye.w - height));
  gl_Position = vec4(2.0 * p.x / uView.x - depth, depth - 2.0 * p.y / uView.y, ((FAR + NEAR) * depth - 2.0 * FAR * NEAR) / (FAR - NEAR), depth);
  // The top of a disc wins where it meets its wall.
  if (vFace != 0) gl_Position.z += 0.0004 * depth;
}`;

export const ringFragmentShader = `${view}
in vec3 vAt;
in float vRadius;
in float vShut;
flat in int vFace;
flat in vec4 vRing;
// Place and radius of the orb on the screen.
uniform vec3 uOrb;
// Strength of the reflection.
uniform float uImage;
out vec4 outColor;

float gapsUpTo(float rings) {
  return floor(rings) * GAP + max(fract(rings) - 1.0 + GAP, 0.0);
}

// The frosted surface scatters the orb and its trail: the farther away they are, the softer they look.
vec3 mirrorOrb(vec2 p) {
  float above = max((uEye.y - uOrb.y) / uEye.z - vAt.y, 0.0) * uEye.z / uOrb.z;
  vec2 q = (p - uOrb.xy) / uOrb.z - vec2(0.0, 2.0 * above);
  float blur = 1.3 + 0.16 * above;
  vec2 soft = q / (blur * vec2(1.0, 1.7));
  float under = max(q.y, 0.0);
  float scatter = blur + 0.11 * under;
  float streak = q.x / scatter;
  vec3 image = vec3(0.72, 1.0, 0.80) * 0.9 * exp(-dot(soft, soft)) / blur;
  image += GOLD * 0.8 * exp(-streak * streak - under / 8.0) * smoothstep(-1.0, 4.0, q.y) / scatter;
  return image * uImage;
}

void main() {
  vec3 toEye = normalize(vec3(-vAt.x, uEye.w - vAt.y, -1.0 - vAt.z));
  vec2 outward = vAt.xz / max(length(vAt.xz), 1e-4);
  vec2 p = uEye.xy + uEye.z * vec2(vAt.x / (1.0 + vAt.z), (uEye.w - vAt.y) / (1.0 + vAt.z) - uEye.w);
  float below = (p.y - limbAt(p.x)) / uView.y;
  vec2 slope = vec2(dFdx(vRadius), dFdy(vRadius));
  float footprint = max(length(slope), 1e-5);
  float fromEdge = max(min(vRadius - vRing.x, vRing.y - vRadius), 0.0);

  // One light green for all discs. A soft sheen lies along the view and to each side.
  float ahead = exp(-pow(outward.x / 0.42, 2.0));
  float aside = exp(-pow((abs(outward.x) - 1.0) / 0.28, 2.0));
  float grazing = pow(1.0 - toEye.y, 5.0);
  vec3 color;

  if (vFace == 0) {
    float lit = 0.56 + 0.26 * exp(-abs(below) / 0.3);
    color = LEAF * (lit + 0.44 * ahead + 0.26 * aside);
    color += grazing * mix(LEAF, vec3(1.0), 0.4) * 0.55 * energy(1.5 * abs(below) + 0.05);
    color += mirrorOrb(p);
    float line = max(1.2 * footprint, 0.0011);
    color += LEAF * 0.35 * (1.0 - smoothstep(0.5 * line, 1.3 * line, fromEdge)) * (1.0 - vShut);
  } else {
    float facing = max(dot(vFace == 1 ? outward : -outward, toEye.xz), 0.0);
    float depth = clamp((vRing.z - vAt.y) / THICKNESS, 0.0, 1.0);
    color = LEAF * mix(0.34, 0.1, depth) * (0.4 + 0.6 * facing) * (0.7 + 0.5 * ahead);
    color += beneath(vRadius) * (0.25 + 0.45 * depth * depth);
  }

  color += spill(abs(below)) * (below > 0.0 ? 1.0 : 0.5) * (vFace == 0 ? 1.0 : 0.6);
  // The impact lights the discs around it in gold.
  float lamp = uImpact.y * exp(-vRadius / 0.28);
  color *= mix(vec3(1.0), vec3(1.25, 0.98, 0.34), min(1.3 * lamp, 1.0));
  color += LEAF * GOLD * (0.35 * uImpact.z * exp(-vRadius / 0.05) + 0.8 * lamp);
  color += GOLD * vRing.w * uImpact.x * (vFace == 0 ? 0.05 + 0.9 * exp(-fromEdge / (0.08 * PITCH)) : 0.4);
  float gaps = (gapsUpTo((vRadius + 0.6 * footprint) / PITCH) - gapsUpTo((vRadius - 0.6 * footprint) / PITCH)) * PITCH / (1.2 * footprint);
  if (vFace == 0) color = mix(color, beneath(vRadius) + spill(abs(below)), gaps * min(3.0 * vShut, 1.0));
  color = mix(color, 1.0 - exp(-1.3 * color), smoothstep(0.4, 1.0, max(color.r, max(color.g, color.b))));
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, step(vAt.z, 0.0));
}`;

// The haze lies behind all rings, so it is only drawn where no ring is.
export const hazeVertexShader = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 1.0, 1.0);
}`;

export const hazeShader = `${view}
uniform vec2 uResolution;
out vec4 outColor;

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  float e = (limbAt(p.x) - p.y) / uView.y;
  float covering = 0.0;
  vec3 color = energy(e / uThin);
  if (e < 0.0) {
    float sky = uEye.y - uEye.z * uEye.w;
    float depth = uEye.z * uEye.w / max(p.y - sky, 1e-3);
    float radius = length(vec2((p.x - uEye.x) / uEye.z * depth, depth - 1.0));
    color = (1.0 - smoothstep(RIM - 0.02, RIM + 0.02, radius)) * beneath(radius) + spill(-e);
    covering = step(depth, 1.0);
  }
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, covering);
}`;
