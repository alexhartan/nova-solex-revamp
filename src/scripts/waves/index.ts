import { clearing } from '../scene/clearing';
import { compile, createTexture } from '../scene/gl';
import { mountStage, type Mount, type Renderer } from '../scene/stage';
import { settings } from './controls';
import { KNOTS, RAMP } from './data';
import { DESIGN_HEIGHT, DESIGN_WIDTH, Flight, MAX_RIDGES, NODES } from './flight';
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
  const time = uniform('uTime');
  const count = uniform('uCount');
  const scales = uniform('uScales');
  const calm = uniform('uCalm');
  const fade = uniform('uFade');
  const glow = uniform('uGlow');
  const calmAreas = [...document.querySelectorAll('[data-calm]'), ...document.querySelectorAll('header svg')].slice(0, 2);
  const calmBoxes = new Float32Array(8).fill(-9999);
  const blocks = [...section.querySelectorAll<HTMLElement>('[data-clears]')];
  let restingTops: number[] = [];

  const resize = (bounds: DOMRect) => {
    const scaleX = bounds.width / DESIGN_WIDTH;
    const scaleY = bounds.height / DESIGN_HEIGHT;
    const reference = Math.max(scaleX, 0.62);
    gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(stretch, scaleX / reference, scaleY / reference);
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

  const draw = () => {
    followText();
    gl.activeTexture(gl.TEXTURE0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NODES, flight.count, gl.RGBA, gl.FLOAT, flight.nodes);
    gl.activeTexture(gl.TEXTURE1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, KNOTS, flight.count, gl.RGBA, gl.FLOAT, flight.profiles);
    gl.uniform1f(time, flight.time);
    gl.uniform1i(count, flight.count);
    gl.uniform1fv(scales, flight.scales);
    gl.uniform1f(fade, flight.fade);
    gl.uniform1f(glow, settings.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return { resize, draw };
};

export { settings };

export const mount: Mount = (canvas, section) => {
  const flight = new Flight();
  return mountStage(canvas, section, flight, (gl) => createRenderer(gl, canvas, section, flight));
};
