export const vertexShader = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

export const fragmentShader = `#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform vec2 uView;
uniform vec3 uLimb;
uniform vec3 uArrival;
uniform vec4 uSun;
uniform vec2 uHorizon;
uniform float uTime;
uniform sampler2D uRamp;
out vec4 outColor;

const float RAMP_START = 0.2111;
const float RAMP_LENGTH = 0.56;
const float DRIFT = 0.0105;
const float ARRIVED = 4.6;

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
  float curtain = 0.036 * sin(q.x * 0.0046 + 0.9 * sin(q.y * 0.009 + uTime * 0.21) + uTime * 0.34 - 1.4);
  curtain += 0.016 * sin(q.x * 0.0107 - 1.1 * sin(q.y * 0.013 - uTime * 0.17) + uTime * 0.47 - 1.7);
  curtain += 0.005 * sin(q.x * 0.026 + 1.4 * sin(q.y * 0.021 + uTime * 0.26) + uTime * 0.71 + 4.1);
  float place = 0.5 + ((p.x - 1197.5) * 0.8787 - (p.y - 578.5) * 0.4773) / 4367.5;
  return texture(uRamp, vec2((place + curtain + (uTime - ARRIVED) * DRIFT - RAMP_START) / RAMP_LENGTH, 0.5)).rgb;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) * uView / uResolution;
  float middle = uView.x * 0.5;
  float apex = uLimb.x;
  float radius = uLimb.y;
  float unit = uLimb.z;

  vec2 fromCenter = p - vec2(middle, apex + radius);
  float height = (length(fromCenter) - radius) / unit;
  float angle = degrees(atan(abs(fromCenter.x), -fromCenter.y)) / uArrival.x;
  float reach = exp(-pow(angle / 28.4, 2.0));
  float core = 0.36 * exp(-pow(angle / 42.0, 2.0)) * uArrival.y;
  float outside = max(height, 0.0);
  float stretch = mix(0.4, 1.0, uArrival.z);
  float glow = 0.65 * exp(-outside / 36.0) * uArrival.y + (0.3 * exp(-outside / (210.0 * stretch)) + 0.09 * exp(-outside / (500.0 * stretch))) * uArrival.z;
  float light = (reach * glow + core * exp(-outside / 8.0)) * exp(min(height, 0.0) / 11.0);

  vec2 fromSun = p - vec2(middle, uSun.x);
  float front = uSun.z;
  const vec2 ALONG_HORIZON = vec2(0.55, 1.15);
  float farthest = length(vec2(middle, uSun.x) * ALONG_HORIZON);
  float flood = exp(4.0 * (front - length(fromSun * ALONG_HORIZON) / farthest));
  float beyond = max(length(fromSun) / uSun.y - 1.0, 0.0);
  float halo = 1.3 * exp(-beyond * 1.5) + 0.35 * exp(-beyond * 0.45);
  float disc = 1.6 * smoothstep(0.12, 0.0, beyond) * smoothstep(0.0, 3.0, height);
  float spill = mix(exp(min(height, 0.0) / 14.0), 1.0, smoothstep(0.5, 1.15, front));
  light += (flood + halo) * spill * uSun.w + disc;
  light = light < 0.8 ? light : 1.0 - 0.2 * exp((0.8 - light) / 0.2);

  float scale = uHorizon.y;
  vec2 design = vec2(p.x / uView.x * 1440.0, (p.y - uHorizon.x) / scale + 418.6);
  vec3 color = tint(aurora(design), light);
  float grain = hash(gl_FragCoord.xy + fract(uTime) * 61.0) + hash(gl_FragCoord.xy + 17.0 + fract(uTime) * 43.0) - 1.0;
  outColor = vec4(color + grain * (1.0 - light) / 255.0, 1.0);
}`;
