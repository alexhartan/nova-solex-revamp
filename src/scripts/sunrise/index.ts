import { compile, createTexture } from '../scene/gl';
import { clearing } from '../scene/clearing';
import { mix } from '../scene/math';
import { mountStage, type Mount, type Renderer } from '../scene/stage';
import { Dawn } from './dawn';
import { fragmentShader, vertexShader } from './shaders';

const PINE = [5, 74, 55];
const GREEN = [8, 121, 87];
const ORANGE = [203, 120, 63];
const EMBER = [196, 114, 54];
const RAMP: [number, number[]][] = [
  [0, PINE],
  [0.3402, GREEN],
  [0.6532, ORANGE],
  [0.7096, EMBER],
  [1, PINE],
];
const RAMP_SIZE = 512;
const NOTE_RISE = 0.6;
const REVEAL_CUE = 1500;

const rampPixels = () => {
  const pixels = new Uint8Array(RAMP_SIZE * 4).fill(255);
  for (let i = 0; i < RAMP_SIZE; i++) {
    const at = (i + 0.5) / RAMP_SIZE;
    const next = RAMP.findIndex(([stop]) => stop >= at);
    const [from, a] = RAMP[next - 1]!;
    const [to, b] = RAMP[next]!;
    for (let c = 0; c < 3; c++) pixels[i * 4 + c] = Math.round(mix(a[c]!, b[c]!, (at - from) / (to - from)));
  }
  return pixels;
};

const createRenderer = async (gl: WebGL2RenderingContext, section: HTMLElement, dawn: Dawn): Promise<Renderer> => {
  const uniform = await compile(gl, vertexShader, fragmentShader);
  createTexture(gl, 0, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RAMP_SIZE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels());

  const resolution = uniform('uResolution');
  const view = uniform('uView');
  const horizon = uniform('uHorizon');
  const limb = uniform('uLimb');
  const arrival = uniform('uArrival');
  const sun = uniform('uSun');
  const time = uniform('uTime');
  const line = section.querySelector<HTMLElement>('[data-horizon]');
  const heading = section.querySelector('h1');
  let textHeight = 0;
  let headingTop = 0;

  return {
    resize: ({ width, height }) => {
      const horizonTop = line?.offsetHeight ?? height * 0.55;
      textHeight = line?.parentElement?.clientHeight ?? height;
      headingTop = heading?.offsetTop ?? 0;
      dawn.resize(width, height, horizonTop);
      gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(view, width, height);
      gl.uniform2f(horizon, horizonTop, dawn.scale);
    },
    draw: () => {
      gl.uniform3f(limb, dawn.apex, dawn.radius, dawn.unit);
      gl.uniform3f(arrival, dawn.spread, dawn.line, dawn.sky);
      gl.uniform4f(sun, dawn.sunHeight, dawn.sunRadius, dawn.front, dawn.sunGlow);
      gl.uniform1f(time, dawn.time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const rise = -dawn.textRise * textHeight;
      section.style.setProperty('--rise', `${rise.toFixed(1)}px`);
      section.style.setProperty('--rise-note', `${(rise * NOTE_RISE).toFixed(1)}px`);
      section.style.setProperty('--clear', `${clearing(headingTop, headingTop + rise)}`);
      section.style.setProperty('--dissolve', `${1 - dawn.dissolve}`);
      section.toggleAttribute('data-dissolved', dawn.dissolve > 0.5);
      document.documentElement.toggleAttribute('data-daylight', dawn.daylight);
    },
  };
};

const cueText = (section: HTMLElement) => {
  for (const animation of section.getAnimations({ subtree: true })) {
    if (!(animation instanceof CSSAnimation) || animation.animationName !== 'reveal') continue;
    animation.currentTime = Math.max(Number(animation.currentTime), REVEAL_CUE);
  }
};

export const mount: Mount = async (canvas, section) => {
  const dawn = new Dawn();
  section.addEventListener('focusin', ({ target }) => {
    if (dawn.journey > 0.01 && (target as Element).matches(':focus-visible')) section.scrollIntoView();
  });
  await mountStage(canvas, section, dawn, (gl) => createRenderer(gl, section, dawn));
  cueText(section);
};
