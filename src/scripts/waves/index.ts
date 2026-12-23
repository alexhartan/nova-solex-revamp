import { clearing } from '../scene/clearing';
import { compile, createTexture } from '../scene/gl';
import { mountStage, type Mount, type Renderer } from '../scene/stage';
import { settings } from './controls';
import { DESIGN_HEIGHT, DESIGN_WIDTH, KNOTS, RAMP } from './data';
import { Flight, MAX_RIDGES, NODES } from './flight';
import { fragmentShader, vertexShader } from './shaders';

const createRenderer = async (gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, section: HTMLElement, flight: Flight): Promise<Renderer> => {
  const { uniform } = await compile(gl, vertexShader, fragmentShader);

  createTexture(gl, 0, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NODES, MAX_RIDGES, 0, gl.RGBA, gl.FLOAT, flight.nodes);

  createTexture(gl, 1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, KNOTS, MAX_RIDGES, 0, gl.RGBA, gl.FLOAT, flight.profiles);

  createTexture(gl, 2, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RAMP.length, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(RAMP.flat()));

  gl.uniform1i(uniform('uNodes'), 0);
  gl.uniform1i(uniform('uProfiles'), 1);
  gl.uniform1i(uniform('uRamp'), 2);
  const resolution = uniform('uResolution');
  const stretch = uniform('uStretch');
  const turn = uniform('uTurn');
  const time = uniform('uTime');
  const count = uniform('uCount');
  const scales = uniform('uScales');
  const calm = uniform('uCalm');
  const fade = uniform('uFade');
  const glow = uniform('uGlow');
  const brightness = uniform('uBrightness');
  const gamma = uniform('uGamma');
  const calmAreas = [...document.querySelectorAll('[data-calm]'), ...document.querySelectorAll('header svg')].slice(0, 2);
  const calmBoxes = new Float32Array(8).fill(-9999);
  const blocks = [...section.querySelectorAll<HTMLElement>('[data-clears]')];
  let restingTops: number[] = [];
  let view = { width: DESIGN_WIDTH, height: DESIGN_HEIGHT };

  const resize = (bounds: DOMRect) => {
    view = bounds;
    flight.tilt.resize(bounds.width, bounds.height);
    gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
    restingTops = blocks.map((block) => block.getBoundingClientRect().top - section.getBoundingClientRect().top);
  };

  const followText = () => {
    const bounds = canvas.getBoundingClientRect();
    const scaleX = DESIGN_WIDTH / bounds.width;
    const scaleY = DESIGN_HEIGHT / bounds.height;
    calmAreas.forEach((area, i) => {
      const { left, top, right, bottom } = area.getBoundingClientRect();
      calmBoxes.set([(left - bounds.left) * scaleX, (top - bounds.top) * scaleY, (right - bounds.left) * scaleX, (bottom - bounds.top) * scaleY], i * 4);
    });
    gl.uniform4fv(calm, calmBoxes);
    const tops = blocks.map((block) => block.getBoundingClientRect().top);
    blocks.forEach((block, i) => block.style.setProperty('--clear', `${clearing(restingTops[i] ?? 0, tops[i] ?? 0)}`));
  };

  const orient = () => {
    const { width, height } = view;
    const { angle, scaleX, scaleY } = flight.tilt.frame(flight.opened);
    const reference = Math.max(width / DESIGN_WIDTH, 0.62);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    gl.uniform2f(stretch, scaleX / reference, scaleY / reference);
    gl.uniformMatrix2fv(turn, false, [(width * cos) / scaleX, (-width * sin) / scaleY, (height * sin) / scaleX, (height * cos) / scaleY]);
  };

  const draw = () => {
    followText();
    orient();
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, flight.count, gl.RGBA, gl.FLOAT, flight.nodes);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, KNOTS, flight.count, gl.RGBA, gl.FLOAT, flight.profiles);
    gl.uniform1f(time, flight.time);
    gl.uniform1i(count, flight.count);
    gl.uniform1fv(scales, flight.scales);
    gl.uniform1f(fade, flight.fade);
    gl.uniform1f(glow, settings.glow);
    gl.uniform1f(brightness, settings.brightness);
    gl.uniform1f(gamma, settings.gamma);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return { resize, draw };
};

export { settings };

export const mount: Mount = (canvas, section) => {
  const flight = new Flight();
  return mountStage(canvas, section, flight, (gl) => createRenderer(gl, canvas, section, flight));
};
