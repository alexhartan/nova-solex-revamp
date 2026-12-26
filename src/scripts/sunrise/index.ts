import { compile, createTexture, type Program } from '../scene/gl';
import { clearing } from '../scene/clearing';
import { mix } from '../scene/math';
import { mountStage, type Mount, type Renderer } from '../scene/stage';
import { Dawn, DESIGN_WIDTH } from './dawn';
import { settings } from './controls';
import { particleFragmentShader, particleVertexShader, skyShader, vertexShader } from './shaders';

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

export interface Layer {
  below: () => void;
  above?: () => void;
}

const createDust = async (gl: WebGL2RenderingContext, dawn: Dawn) => {
  const program = await compile(gl, particleVertexShader, particleFragmentShader);
  const climbed = program.uniform('uClimbed');
  const spanned = program.uniform('uSpanned');
  const size = program.uniform('uSize');
  const presence = program.uniform('uPresence');
  const pixels = program.uniform('uPixels');
  const headline = program.uniform('uHeadline');
  let crowd = 1;
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);

  return {
    program,
    resize: () => {
      crowd = Math.min(dawn.width / (DESIGN_WIDTH * dawn.scale), 1);
      program.use();
      gl.uniform1f(pixels, gl.drawingBufferWidth / dawn.width);
    },
    draw: (left: number, top: number, right: number, bottom: number) => {
      program.use();
      gl.uniform1f(climbed, dawn.climbed);
      gl.uniform1f(spanned, dawn.spanned);
      gl.uniform1f(size, settings.size);
      gl.uniform1f(presence, dawn.sky);
      gl.uniform4f(headline, left, top, right, bottom);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.POINTS, 0, Math.round(settings.particles * crowd));
      gl.disable(gl.BLEND);
    },
  };
};

const createRenderer = async (
  gl: WebGL2RenderingContext,
  section: HTMLElement,
  dawn: Dawn,
  fragmentShader: string,
  drawText?: () => void,
  addLayer?: (gl: WebGL2RenderingContext, sky: Program) => Promise<Layer>,
): Promise<Renderer> => {
  const [sky, dust] = await Promise.all([compile(gl, vertexShader, fragmentShader), dawn.dusty ? createDust(gl, dawn) : undefined]);
  createTexture(gl, 0, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RAMP_SIZE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rampPixels());
  const layer = await addLayer?.(gl, sky);

  const place = ({ uniform }: Program) => ({
    view: uniform('uView'),
    horizon: uniform('uHorizon'),
    limb: uniform('uLimb'),
    source: uniform('uSource'),
    time: uniform('uTime'),
    drift: uniform('uDrift'),
    wrap: uniform('uWrap'),
    middle: uniform('uMiddle'),
  });
  const scenery = (dust ? [sky, dust.program] : [sky]).map((program) => ({ program, at: place(program) }));
  const resolution = sky.uniform('uResolution');
  const arrival = sky.uniform('uArrival');
  const sun = sky.uniform('uSun');
  const front = sky.uniform('uFront');
  const fill = sky.uniform('uFill');
  const line = section.querySelector<HTMLElement>('[data-horizon]');
  const heading = section.querySelector('h1');
  let textHeight = 0;
  let headingBox: [number, number, number, number] = [0, 0, 0, 0];
  let rise = 0;

  return {
    resize: ({ left, top, width, height }) => {
      const horizonTop = line?.offsetHeight ?? height * 0.55;
      textHeight = line?.parentElement?.clientHeight ?? height;
      const box = heading?.getBoundingClientRect();
      if (box) headingBox = [box.left - left, box.top - top - rise, box.right - left, box.bottom - top - rise];
      dawn.resize(width, height, horizonTop, section.offsetHeight - height);
      for (const { program, at } of scenery) {
        program.use();
        gl.uniform2f(at.view, width, height);
        gl.uniform2f(at.horizon, horizonTop, dawn.scale);
      }
      dust?.resize();
      sky.use();
      gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
    },
    draw: () => {
      rise = -dawn.textRise * textHeight;
      layer?.below();
      const [headingLeft, headingTop, headingRight, headingBottom] = headingBox;
      for (const { program, at } of scenery) {
        program.use();
        gl.uniform3f(at.limb, dawn.apex, dawn.radius, dawn.unit);
        gl.uniform1f(at.source, dawn.source);
        gl.uniform1f(at.time, dawn.time);
        gl.uniform1f(at.drift, dawn.drifted);
        gl.uniform1f(at.wrap, dawn.wrap);
        gl.uniform1f(at.middle, dawn.middle);
      }
      sky.use();
      gl.uniform3f(arrival, dawn.spread, dawn.line, dawn.sky);
      gl.uniform4f(sun, dawn.sunX, dawn.sunY, dawn.sunRadius, dawn.sunGlow);
      gl.uniform1f(front, dawn.front);
      gl.uniform1f(fill, dawn.fill);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      layer?.above?.();
      dust?.draw(headingLeft, headingTop + rise, headingRight, headingBottom + rise);
      section.style.setProperty('--rise', `${rise.toFixed(1)}px`);
      section.style.setProperty('--rise-note', `${(rise * NOTE_RISE).toFixed(1)}px`);
      section.style.setProperty('--clear', `${clearing(headingTop, headingTop + rise)}`);
      section.style.setProperty('--dissolve', `${1 - dawn.dissolve}`);
      section.toggleAttribute('data-dissolved', dawn.dissolve > 0.5);
      section.toggleAttribute('data-gone', dawn.dissolve >= 1);
      document.documentElement.toggleAttribute('data-daylight', dawn.daylight);
      drawText?.();
    },
  };
};

const cueText = (section: HTMLElement) => {
  for (const animation of section.getAnimations({ subtree: true })) {
    if (!(animation instanceof CSSAnimation) || animation.animationName !== 'reveal') continue;
    animation.currentTime = Math.max(Number(animation.currentTime), REVEAL_CUE);
  }
};

export { settings };

export const mountDawn =
  <World extends Dawn>(
    createDawn: () => World,
    fragmentShader: string,
    bindText?: (section: HTMLElement, dawn: World) => () => void,
    createLayer?: (gl: WebGL2RenderingContext, sky: Program, dawn: World) => Promise<Layer>,
  ): Mount =>
  async (canvas, section) => {
    const dawn = createDawn();
    const drawText = bindText?.(section, dawn);
    section.addEventListener('focusin', ({ target }) => {
      if (dawn.journey > 0.01 && (target as Element).matches(':focus-visible:not([data-mission] *)')) section.scrollIntoView();
    });
    window.addEventListener(
      'pointermove',
      ({ clientX, clientY, pointerType }) => {
        if (pointerType === 'mouse') dawn.pointer = { x: clientX, y: clientY };
      },
      { passive: true },
    );
    await mountStage(canvas, section, dawn, (gl) =>
      createRenderer(gl, section, dawn, fragmentShader, drawText, createLayer && ((gl, sky) => createLayer(gl, sky, dawn))),
    );
    cueText(section);
  };

export const mount = mountDawn(() => new Dawn(), skyShader());
