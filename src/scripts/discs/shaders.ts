import { RIM, RINGS } from './ripple';

export const SEGMENTS = 240;

const view = `#version 300 es
precision highp float;

uniform vec2 uView;
// Middle of the discs on the screen, focal length, height of the eye above the discs.
uniform vec4 uEye;
uniform float uFront;
uniform float uImpact;

const float RIM = ${RIM.toFixed(4)};
const float TAU = 6.2831853;
const float THICKNESS = 0.006;
const vec3 RUST = vec3(0.553, 0.188, 0.153);
const vec3 COPPER = vec3(0.796, 0.471, 0.247);
const vec3 GREEN = vec3(0.031, 0.475, 0.341);
const vec3 DEEP = vec3(0.012, 0.184, 0.141);
const vec3 BRIGHT = vec3(0.06, 0.78, 0.48);
const vec3 PALE = vec3(0.68, 0.89, 0.65);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float random(float seed) {
  return fract(sin(seed * 91.345) * 47453.5453);
}

// Grooves blend into their mean before they get finer than a pixel.
float grooves(float radius, float count, float footprint) {
  float at = radius * count;
  float cell = floor(at);
  float f = fract(at);
  float value = mix(random(cell), random(cell + 1.0), f * f * (3.0 - 2.0 * f));
  return mix(0.5, value, 1.0 - smoothstep(0.3, 0.9, footprint * count));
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

void main() {
  int side = gl_VertexID % 2;
  float turn = float(gl_VertexID / 2) / ${SEGMENTS.toFixed(1)} * TAU;
  vRing = uRings[gl_InstanceID / 2];
  // Only one side of a wall faces the eye: the outer one in front, the inner one behind.
  vFace = gl_InstanceID % 2 == 0 ? 0 : (cos(turn) > vRing.y ? 1 : 2);
  vRadius = vFace == 0 ? (side == 0 ? vRing.x : vRing.y) : (vFace == 1 ? vRing.y : vRing.x);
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
uniform float uStreak;
out vec4 outColor;

void main() {
  vec3 toEye = normalize(vec3(-vAt.x, uEye.w - vAt.y, -1.0 - vAt.z));
  vec2 outward = vAt.xz / max(length(vAt.xz), 1e-4);
  float footprint = fwidth(vRadius);
  float width = vRing.y - vRing.x;
  float fromEdge = max(min(vRadius - vRing.x, vRing.y - vRadius), 0.0);
  float middle = 0.5 * (vRing.x + vRing.y);
  float behind = uFront - middle;
  float heat = uImpact * smoothstep(-0.02, 0.08, behind) * exp(-max(behind, 0.0) / 0.5);

  // Turned metal shines in wedges: one towards the eye, one to each side, dark between them.
  float ahead = exp(-pow(outward.x / 0.34, 2.0));
  float aside = exp(-pow((abs(outward.x) - 1.0) / 0.2, 2.0));
  float grazing = pow(1.0 - toEye.y, 4.0);
  vec3 color;

  if (vFace == 0) {
    float broad = grooves(vRadius, 70.0, footprint);
    float fine = grooves(vRadius + 3.0, 380.0, footprint);
    float finest = grooves(vRadius + 7.0, 1500.0, footprint);
    float hair = grooves(vRadius + 9.0, 5200.0, footprint);
    float kind = grooves(vRadius + 13.0, 230.0, footprint);
    float thread = grooves(vRadius + 17.0, 620.0, footprint);
    float cut = smoothstep(0.15, 0.9, 0.2 * broad + 0.35 * fine + 0.25 * finest + 0.2 * hair);

    // Each groove is either copper or green, so the two never mix into brown.
    float share = clamp(0.24 + 0.3 * ahead * (1.0 - grazing) + 0.9 * heat, 0.0, 1.0);
    float copper = smoothstep(-0.07, 0.07, share - mix(0.06, 0.94, 0.5 * kind + 0.5 * thread));
    vec3 warm = mix(RUST, COPPER, smoothstep(0.2, 0.55, fine));
    warm = mix(warm, vec3(1.0, 0.72, 0.42), smoothstep(0.62, 0.95, cut));
    vec3 cool = mix(GREEN, BRIGHT, smoothstep(0.4, 0.9, cut));
    vec3 metal = mix(cool, warm, copper);

    color = DEEP * (0.1 + 0.35 * cut) * (1.0 - copper);
    color += grazing * metal * (0.1 + 0.8 * cut) * (0.5 + 0.45 * ahead + 0.5 * aside);
    color += ahead * metal * (0.08 + 2.0 * cut * cut) * (1.0 - 0.5 * grazing);
    color += aside * metal * (0.08 + 1.0 * cut);
    color *= mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.35, fromEdge / width), 0.7);

    float line = max(1.1 * footprint, 0.0006);
    float bevel = (1.0 - smoothstep(0.4 * line, 1.4 * line, fromEdge)) * smoothstep(3.0, 9.0, width / footprint);
    color += bevel * (0.12 + 0.9 * aside + 0.5 * ahead) * mix(PALE, vec3(1.0, 0.7, 0.4), heat);
  } else {
    float facing = max(dot(vFace == 1 ? outward : -outward, toEye.xz), 0.0);
    float depth = clamp((vRing.z - vAt.y) / THICKNESS, 0.0, 1.0);
    color = mix(GREEN, mix(COPPER, RUST, depth), smoothstep(0.1, 0.5, heat)) * mix(1.0, 0.05, sqrt(depth)) * (0.2 + 0.8 * ahead + 0.5 * aside) * (0.4 + 0.6 * facing);
  }

  color += exp(-vRadius / 0.07) * (0.25 * PALE + 0.8 * uImpact * vec3(1.0, 0.66, 0.36));
  color += vRing.w * uImpact * (vFace == 0 ? 0.05 + 0.9 * exp(-fromEdge / (0.07 * width)) : 0.45 * (1.0 - clamp((vRing.z - vAt.y) / THICKNESS, 0.0, 1.0))) * vec3(1.0, 0.6, 0.3);
  color += PALE * uStreak * exp(-pow(vAt.x / (1.0 + vAt.z) / 0.012, 2.0)) * step(vAt.z, 0.0) * exp(vAt.z / 0.35) * (vFace == 0 ? 1.0 : 0.4);
  color *= 1.55;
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
uniform float uThin;
out vec4 outColor;

vec3 stops(float e) {
  vec3 c = mix(vec3(0.0), vec3(0.008, 0.110, 0.086), smoothstep(0.95, 0.62, e));
  c = mix(c, vec3(0.012, 0.180, 0.133), smoothstep(0.65, 0.38, e));
  c = mix(c, vec3(0.020, 0.340, 0.230), smoothstep(0.38, 0.23, e));
  c = mix(c, vec3(0.040, 0.600, 0.390), smoothstep(0.26, 0.08, e));
  c = mix(c, vec3(0.062, 0.790, 0.500), smoothstep(0.10, 0.0, e));
  return mix(c, PALE, smoothstep(0.02, -0.07, e));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  float across = (p.x - uEye.x) / uEye.z;
  float spread = 1.0 + across * across;
  float farthest = (1.0 + sqrt(max(1.0 - spread * (1.0 - RIM * RIM), 0.0))) / spread;
  float sky = uEye.y - uEye.z * uEye.w;
  float limb = sky + uEye.z * uEye.w / farthest;
  float e = (limb - p.y) / uView.y;
  vec3 color = stops(e / uThin - 0.07);
  float shell = length((p - uEye.xy) * vec2(1.0, 1.7)) / uEye.z;
  color += PALE * 0.22 * uImpact * exp(-abs(shell - 1.15 * uFront) / (0.01 + 0.05 * step(shell, 1.15 * uFront)));
  float depth = uEye.z * uEye.w / max(p.y - sky, 1e-3);
  float radius = length(vec2(across * depth, depth - 1.0));
  float leak = exp(-abs(uFront - 0.05 - radius) / 0.11) * uImpact;
  float strands = 0.35 + 1.3 * grooves(radius, 160.0, fwidth(radius)) * grooves(radius + 5.0, 900.0, fwidth(radius));
  vec3 beneath = 0.12 * DEEP + 1.3 * leak * strands * mix(BRIGHT, PALE, 0.7 * leak * leak) + PALE * exp(-radius * radius / 0.0018);
  color = mix(color, beneath, smoothstep(0.0, -0.025, e));
  outColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 0.0);
}`;
