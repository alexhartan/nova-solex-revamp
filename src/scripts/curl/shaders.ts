import { DESIGN_HEIGHT, DESIGN_WIDTH, HUE_TILT, KNOTS, RAMP, RAMP_START, RAMP_STEP, X_START } from '../waves/data';
import { MAX_RIDGES, NODES } from '../waves/flight';

const float = (value: number) => value.toFixed(4);

const calming = `
uniform vec4 uCalm[2];
uniform float uCalming;

float calmAt(vec2 p) {
  vec2 toText = max(uCalm[0].xy - p, p - uCalm[0].zw);
  vec2 toLogo = max(uCalm[1].xy - p, p - uCalm[1].zw);
  return max(uCalming * (1.0 - smoothstep(0.0, 90.0, max(toText.x, toText.y))), 0.8 - 0.8 * smoothstep(0.0, 60.0, max(toLogo.x, toLogo.y)));
}
`;

export const strandVertexShader = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uPlaces;
uniform sampler2D uSides;
uniform vec2 uView;
uniform float uReference;
uniform float uScales[${MAX_RIDGES}];
out float vOffset;
out float vEdge;
out vec4 vNode;
out float vAlong;
flat out float vRow;

const float REACH = 420.0;

void main() {
  int row = gl_InstanceID / 2;
  ivec2 at = ivec2(gl_VertexID / 2, row);
  vec4 place = texelFetch(uPlaces, at, 0);
  vec4 side = texelFetch(uSides, at, 0);
  bool inward = (gl_InstanceID & 1) == 1;
  float unit = uReference * uScales[row];
  float room = (side.z > 0.0) == inward ? 0.9 * abs(side.z) : 1e6;
  float reach = min(REACH * unit, room);
  float edge = float((gl_VertexID ^ gl_InstanceID) & 1);
  float offset = edge * (inward ? reach : -reach);
  vec2 p = place.xy + side.xy * offset;
  vec4 beside = texelFetch(uPlaces, ivec2(min(at.x + 1, ${NODES - 1}), row), 0) - texelFetch(uPlaces, ivec2(max(at.x - 1, 0), row), 0);
  vec2 along = normalize(beside.xy);
  float square = abs(along.x * side.y - along.y * side.x);
  vOffset = offset * square / unit;
  vEdge = edge;
  vNode = vec4(place.zw, side.w, 0.6 * smoothstep(0.5, 1.0, reach / (REACH * unit)));
  vAlong = (float(at.x) / ${float(NODES - 1)} * ${float(KNOTS - 1)} + 0.5) / ${float(KNOTS)};
  vRow = (float(row) + 0.5) / ${float(MAX_RIDGES)};
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;

export const strandFragmentShader = `#version 300 es
precision highp float;

uniform highp sampler2D uProfiles;
uniform vec2 uResolution;
uniform float uGlow;
in float vOffset;
in float vEdge;
in vec4 vNode;
in float vAlong;
flat in float vRow;
out vec4 outColor;
${calming}
const float SWELLING = 0.55;

void main() {
  vec2 onScreen = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution * vec2(${float(DESIGN_WIDTH)}, ${float(DESIGN_HEIGHT)});
  float charge = vNode.x;
  float wash = vNode.y;
  float lift = max(charge, 0.0) * (1.0 - 0.75 * calmAt(onScreen));
  float offset = vOffset / (1.0 + SWELLING * min(lift, 1.0));
  vec4 profile = texture(uProfiles, vec2(vAlong, vRow));

  float soft = sign(offset) * (sqrt(offset * offset + 1.7) - 1.3038);
  float up = min(soft, 0.0);
  float down = max(soft, 0.0);
  float line = exp(-offset * offset / 6.76);
  float core = (offset - 3.5) / 5.5;
  vec3 glow = exp(vec3(up / 2.6 - down / 24.0, (up - down) / 11.0, up / 60.0 - down / 75.0));

  float presence = dot(profile, vec4(1.0));
  float lit = lift * clamp(presence * 2.2 + wash, 0.8, 1.0);
  float gain = 1.0 + min(charge, 0.0) + 0.12 * lit;
  float energy = gain * (dot(profile.xy, vec2(line, exp(-core * core))) + uGlow * (dot(profile.zw, glow.xy) + wash * glow.z));
  energy += lit * (0.42 * line + uGlow * dot(glow, vec3(0.2, 0.16, 0.06)) / (1.0 + 2.4 * presence));
  outColor = vec4(energy * vNode.z * (1.0 - smoothstep(vNode.w, 1.0, vEdge)));
}`;

export const lightShader = `#version 300 es
precision highp float;

uniform highp sampler2D uEnergy;
uniform sampler2D uRamp;
uniform vec2 uResolution;
uniform vec2 uView;
uniform mat2 uTurn;
uniform vec3 uDisc;
uniform float uWrapped;
uniform float uStrength;
uniform float uDrift;
uniform float uBrightness;
uniform float uGamma;
out vec4 outColor;
${calming}
const vec2 DESIGN = vec2(${float(DESIGN_WIDTH)}, ${float(DESIGN_HEIGHT)});
const float READABLE_LUMINANCE = 0.16;
const float PI = 3.14159265;

vec4 rampAt(float x) {
  return texture(uRamp, vec2(((x - ${float(RAMP_START)}) / ${float(RAMP_STEP)} + 0.5) / ${float(RAMP.length)}, 0.5));
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution;
  vec2 p = uTurn * (uv - 0.5) + 0.5 * DESIGN;
  float calm = calmAt(uv * DESIGN);
  float energy = texelFetch(uEnergy, ivec2(gl_FragCoord.xy), 0).r * uStrength;

  vec4 ramp = rampAt(p.x - ${float(X_START)} + ${float(HUE_TILT)} * (p.y - 348.35));
  vec2 q = uv * uView - uDisc.xy;
  float turn = atan(q.x, -q.y) / PI + 0.376 + (uDrift - 4.6) * 0.01875;
  turn += 0.03 * sin(2.0 * PI * turn + uDrift * 0.23);
  float warmth = 0.5 + 0.5 * cos(2.0 * PI * (turn - 0.67));
  vec4 ring = mix(vec4(0.05, 0.9, 0.62, 0.4), vec4(1.0, 0.52, 0.25, 0.6), warmth);
  ramp = mix(ramp, ring, uWrapped * smoothstep(0.0, 1.0, length(q) / uDisc.z));

  float body = 1.0 - exp(-2.4 * energy);
  float e2 = energy * energy;
  float white = (1.0 - exp(-0.35 * e2 * e2 * e2)) * (1.0 - 0.85 * calm);
  vec3 color = ramp.rgb * ramp.a * body * (1.0 - white) + white;
  float peak = clamp(max(color.r, max(color.g, color.b)), 1e-4, 1.0);
  color *= (1.0 - pow(1.0 - pow(peak, 1.0 / uGamma), uBrightness)) / peak;
  float luminance = dot(pow(color, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722));
  color *= mix(1.0, min(1.0, pow(READABLE_LUMINANCE / max(luminance, 1e-4), 1.0 / 2.2)), calm);
  outColor = vec4(color, 1.0);
}`;
