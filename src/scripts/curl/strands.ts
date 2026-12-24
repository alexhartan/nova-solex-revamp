import { compile, createTexture } from '../scene/gl';
import { smoothstep } from '../scene/math';
import { vertexShader } from '../sunrise/shaders';
import { settings } from '../waves/controls';
import { DESIGN_HEIGHT, DESIGN_WIDTH, KNOTS, RAMP } from '../waves/data';
import { MAX_RIDGES, NODES } from '../waves/flight';
import type { Curl } from './curl';
import { lightShader, strandFragmentShader, strandVertexShader } from './shaders';

const PLACES_UNIT = 4;
const SIDES_UNIT = 5;
const PROFILES_UNIT = 6;
const RAMP_UNIT = 7;
const ENERGY_UNIT = 8;
const HUE_START = 0.08;
const HUE_END = 0.4;

export const createStrands = async (gl: WebGL2RenderingContext, curl: Curl) => {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('Float targets unavailable');
  const [strand, light] = await Promise.all([compile(gl, strandVertexShader, strandFragmentShader), compile(gl, vertexShader, lightShader)]);
  const { flight } = curl;
  const nodeMaps = [
    [PLACES_UNIT, curl.places],
    [SIDES_UNIT, curl.sides],
  ] as const;
  for (const [unit, data] of nodeMaps) {
    createTexture(gl, unit, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NODES, MAX_RIDGES, 0, gl.RGBA, gl.FLOAT, data);
  }
  createTexture(gl, PROFILES_UNIT, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, KNOTS, MAX_RIDGES, 0, gl.RGBA, gl.FLOAT, flight.profiles);
  createTexture(gl, RAMP_UNIT, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RAMP.length, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(RAMP.flat()));
  const energy = createTexture(gl, ENERGY_UNIT, gl.NEAREST);
  const buffer = gl.createFramebuffer();

  strand.use();
  gl.uniform1i(strand.uniform('uPlaces'), PLACES_UNIT);
  gl.uniform1i(strand.uniform('uSides'), SIDES_UNIT);
  gl.uniform1i(strand.uniform('uProfiles'), PROFILES_UNIT);
  light.use();
  gl.uniform1i(light.uniform('uRamp'), RAMP_UNIT);
  gl.uniform1i(light.uniform('uEnergy'), ENERGY_UNIT);
  const shared = [strand, light].map(({ use, uniform }) => ({
    use,
    resolution: uniform('uResolution'),
    view: uniform('uView'),
    calm: uniform('uCalm'),
    calming: uniform('uCalming'),
  }));
  const reference = strand.uniform('uReference');
  const scales = strand.uniform('uScales');
  const glow = strand.uniform('uGlow');
  const turn = light.uniform('uTurn');
  const disc = light.uniform('uDisc');
  const wrapped = light.uniform('uWrapped');
  const strength = light.uniform('uStrength');
  const drift = light.uniform('uDrift');
  const brightness = light.uniform('uBrightness');
  const gamma = light.uniform('uGamma');
  const calmAreas = [...document.querySelectorAll('[data-calm]'), ...document.querySelectorAll('header svg')].slice(0, 2);
  const calmBoxes = new Float32Array(8).fill(-9999);
  let wide = 0;
  let tall = 0;

  const fit = () => {
    const { drawingBufferWidth, drawingBufferHeight } = gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    if (wide === drawingBufferWidth && tall === drawingBufferHeight) return;
    wide = drawingBufferWidth;
    tall = drawingBufferHeight;
    gl.activeTexture(gl.TEXTURE0 + ENERGY_UNIT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, wide, tall, 0, gl.RED, gl.HALF_FLOAT, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, energy, 0);
  };

  const share = ({ use, resolution, view, calm, calming }: (typeof shared)[number]) => {
    use();
    gl.uniform2f(resolution, wide, tall);
    gl.uniform2f(view, curl.width, curl.height);
    gl.uniform4fv(calm, calmBoxes);
    gl.uniform1f(calming, 1 - curl.dissolve);
  };

  return () => {
    if (curl.strength <= 0) return;
    const { height, width } = curl;
    const bounds = gl.canvas instanceof HTMLCanvasElement ? gl.canvas.getBoundingClientRect() : { left: 0, top: 0 };
    calmAreas.forEach((area, i) => {
      const { left, top, right, bottom } = area.getBoundingClientRect();
      const scaleX = DESIGN_WIDTH / width;
      const scaleY = DESIGN_HEIGHT / height;
      calmBoxes.set([(left - bounds.left) * scaleX, (top - bounds.top) * scaleY, (right - bounds.left) * scaleX, (bottom - bounds.top) * scaleY], i * 4);
    });
    curl.write();
    for (const [unit, data] of nodeMaps) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, flight.count, gl.RGBA, gl.FLOAT, data);
    }
    gl.activeTexture(gl.TEXTURE0 + PROFILES_UNIT);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, KNOTS, flight.count, gl.RGBA, gl.FLOAT, flight.profiles);

    fit();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    share(shared[0]!);
    gl.uniform1f(reference, curl.reference);
    gl.uniform1fv(scales, flight.scales);
    gl.uniform1f(glow, settings.glow * curl.softness);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, NODES * 2, flight.count * 2);
    gl.disable(gl.CULL_FACE);
    gl.frontFace(gl.CCW);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    share(shared[1]!);
    const { angle, scaleX, scaleY } = flight.tilt.frame(0);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    gl.uniformMatrix2fv(turn, false, [(width * cos) / scaleX, (-width * sin) / scaleY, (height * sin) / scaleX, (height * cos) / scaleY]);
    gl.uniform3f(disc, curl.middle, curl.middleY, curl.radius);
    gl.uniform1f(wrapped, smoothstep(HUE_START, HUE_END, curl.journey));
    gl.uniform1f(strength, curl.strength);
    gl.uniform1f(drift, curl.drifted);
    gl.uniform1f(brightness, settings.brightness);
    gl.uniform1f(gamma, settings.gamma);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  };
};
