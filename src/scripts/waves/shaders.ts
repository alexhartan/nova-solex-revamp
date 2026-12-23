import { DESIGN_HEIGHT, DESIGN_WIDTH, HUE_TILT, KNOTS, RAMP, RAMP_START, RAMP_STEP, X_END, X_START } from './data';
import { MAX_RIDGES, NODES } from './flight';

const float = (value: number) => value.toFixed(4);

export const vertexShader = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export const fragmentShader = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uNodes;
uniform sampler2D uProfiles;
uniform sampler2D uRamp;
uniform vec2 uResolution;
uniform vec2 uStretch;
uniform mat2 uTurn;
uniform float uTime;
uniform int uCount;
uniform float uScales[${MAX_RIDGES}];
uniform vec4 uCalm[2];
uniform float uFade;
uniform float uGlow;
uniform float uBrightness;
uniform float uGamma;

out vec4 outColor;

const float MAX_RIDGES = ${float(MAX_RIDGES)};
const int NODES = ${NODES};
const vec2 DESIGN = vec2(${float(DESIGN_WIDTH)}, ${float(DESIGN_HEIGHT)});
const float X_START = ${float(X_START)};
const float X_SPAN = ${float(X_END - X_START)};
const float NODE_STEP = X_SPAN / float(NODES - 1);
const float KNOTS = ${float(KNOTS)};
const float READABLE_LUMINANCE = 0.16;
const float SWELLING = 0.55;
const vec3 INK = vec3(9.0 / 255.0);
const float RAMP_START = ${float(RAMP_START)};
const float RAMP_STEP = ${float(RAMP_STEP)};
const float RAMP_SIZE = ${float(RAMP.length)};

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution;
  vec2 onScreen = uv * DESIGN;
  vec2 p = uTurn * (uv - 0.5) + 0.5 * DESIGN;

  float along = clamp((p.x - X_START) / X_SPAN, 0.0, 1.0);
  float profileAt = (along * (KNOTS - 1.0) + 0.5) / KNOTS;
  float cell = along * float(NODES - 1);
  int node = min(int(cell), NODES - 2);
  float t = cell - float(node);
  float t2 = t * t;
  float t3 = t2 * t;
  vec4 hermite = vec4(2.0 * t3 - 3.0 * t2 + 1.0, (t3 - 2.0 * t2 + t) * NODE_STEP, 3.0 * t2 - 2.0 * t3, (t3 - t2) * NODE_STEP);
  vec4 slopeWeights = vec4(6.0 * t2 - 6.0 * t, (3.0 * t2 - 4.0 * t + 1.0) * NODE_STEP, 6.0 * t - 6.0 * t2, (3.0 * t2 - 2.0 * t) * NODE_STEP) / NODE_STEP;

  vec2 toText = max(uCalm[0].xy - onScreen, onScreen - uCalm[0].zw);
  vec2 toLogo = max(uCalm[1].xy - onScreen, onScreen - uCalm[1].zw);
  float calm = max(1.0 - smoothstep(0.0, 90.0, max(toText.x, toText.y)), 0.8 - 0.8 * smoothstep(0.0, 60.0, max(toLogo.x, toLogo.y)));
  float liveliness = 1.0 - 0.75 * calm;

  float energy = 0.0;

  for (int i = 0; i < uCount; i++) {
    vec4 a = texelFetch(uNodes, ivec2(node, i), 0);
    vec4 b = texelFetch(uNodes, ivec2(node + 1, i), 0);
    vec4 span = vec4(a.x, a.y, b.x, b.y);
    float slope = dot(span, slopeWeights) * uStretch.y / uStretch.x;
    float tilt = inversesqrt(1.0 + slope * slope);
    float charge = mix(a.z, b.z, t);
    float lift = max(charge, 0.0) * liveliness;
    float offset = (p.y - dot(span, hermite)) * uStretch.y * tilt / (uScales[i] * (1.0 + SWELLING * min(lift, 1.0)));
    float wash = mix(a.w, b.w, t);
    vec4 profile = texture(uProfiles, vec2(profileAt, (float(i) + 0.5) / MAX_RIDGES));

    float soft = sign(offset) * (sqrt(offset * offset + 1.7) - 1.3038);
    float up = min(soft, 0.0);
    float down = max(soft, 0.0);
    float line = exp(-offset * offset / 6.76);
    float core = (offset - 3.5) / 5.5;
    vec3 glow = exp(vec3(up / 2.6 - down / 24.0, (up - down) / 11.0, up / 60.0 - down / 75.0));

    float presence = dot(profile, vec4(1.0));
    float lit = lift * clamp(presence * 2.2 + wash, 0.8, 1.0);
    float gain = 1.0 + min(charge, 0.0) + 0.12 * lit;
    energy += gain * (dot(profile.xy, vec2(line, exp(-core * core))) + uGlow * (dot(profile.zw, glow.xy) + wash * glow.z));
    energy += lit * (0.42 * line + uGlow * dot(glow, vec3(0.2, 0.16, 0.06)) / (1.0 + 2.4 * presence));
  }

  float hueAt = p.x - X_START + ${float(HUE_TILT)} * (p.y - 348.35);
  vec4 ramp = texture(uRamp, vec2(((hueAt - RAMP_START) / RAMP_STEP + 0.5) / RAMP_SIZE, 0.5));
  float body = 1.0 - exp(-2.4 * energy);
  float e2 = energy * energy;
  float white = (1.0 - exp(-0.35 * e2 * e2 * e2)) * (1.0 - 0.85 * calm);
  vec3 color = ramp.rgb * ramp.a * body * (1.0 - white) + white;
  float peak = clamp(max(color.r, max(color.g, color.b)), 1e-4, 1.0);
  color *= (1.0 - pow(1.0 - pow(peak, 1.0 / uGamma), uBrightness)) / peak;
  float luminance = dot(pow(color, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722));
  color *= mix(1.0, min(1.0, pow(READABLE_LUMINANCE / max(luminance, 1e-4), 1.0 / 2.2)), calm);

  float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0) + hash(gl_FragCoord.yx + fract(uTime) * 47.0 + 11.0) - 1.0;
  outColor = vec4(mix(color + grain / 255.0, INK, uFade), 1.0);
}`;
