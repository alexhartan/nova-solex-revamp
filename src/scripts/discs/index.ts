import type { Orb } from '../orb/orb';
import { compile, createTexture, type Program } from '../scene/gl';
import { mix, smoothstep } from '../scene/math';
import { frontOf, RIM, RINGS, THICKNESS, writeRipple } from './ripple';
import { hazeShader, hazeVertexShader, ringFragmentShader, ringVertexShader, SEGMENTS } from './shaders';

const DISCS_UNIT = 9;
const SAMPLES = 4;
const EYE_HEIGHT = 0.14;
const FOCUS_TALL = 1.5;
const FOCUS_WIDE = 1.3;
const THINNED = 0.42;
const FLARE = 1.1;
const BURST_START = 0.45;
const BURST_END = 1.25;
const DISCS_START = 0.4;

const createTarget = (gl: WebGL2RenderingContext) => {
  const texture = createTexture(gl, DISCS_UNIT, gl.LINEAR);
  const color = gl.createRenderbuffer();
  const depth = gl.createRenderbuffer();
  const drawn = gl.createFramebuffer();
  const resolved = gl.createFramebuffer();
  let width = 0;
  let height = 0;

  const fit = () => {
    if (width === gl.drawingBufferWidth && height === gl.drawingBufferHeight) return;
    width = gl.drawingBufferWidth;
    height = gl.drawingBufferHeight;
    gl.activeTexture(gl.TEXTURE0 + DISCS_UNIT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolved);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawn);
    for (const [buffer, format, attachment] of [
      [color, gl.RGBA8, gl.COLOR_ATTACHMENT0],
      [depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
    ] as const) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, format, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, buffer);
    }
  };

  return {
    begin: () => {
      fit();
      gl.bindFramebuffer(gl.FRAMEBUFFER, drawn);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    },
    end: () => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolved);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
  };
};

export const createDiscs = async (gl: WebGL2RenderingContext, sky: Program, orb: Orb) => {
  const [haze, ring] = await Promise.all([compile(gl, hazeVertexShader, hazeShader), compile(gl, ringVertexShader, ringFragmentShader)]);
  const target = createTarget(gl);
  const rings = new Float32Array(RINGS * 4);
  const share = ({ uniform }: Program) => ({
    view: uniform('uView'),
    eye: uniform('uEye'),
    front: uniform('uFront'),
    impact: uniform('uImpact'),
    thin: uniform('uThin'),
  });
  const scenery = [haze, ring].map((program) => ({ program, at: share(program) }));
  const resolution = haze.uniform('uResolution');
  const places = ring.uniform('uRings');
  const ball = ring.uniform('uOrb');
  const image = ring.uniform('uImage');
  const fall = sky.uniform('uFall');
  const whirl = sky.uniform('uWhirl');
  const impact = sky.uniform('uBurst');
  sky.use();
  gl.uniform1i(sky.uniform('uDiscs'), DISCS_UNIT);

  return () => {
    const { depth, height, middle, middleY, plunge, radius, submerged, time, width } = orb;
    const { burst, fallen, nearing, shock, trail } = plunge;
    sky.use();
    gl.uniform3f(fall, fallen > 0 ? 1 : 0, trail, submerged ? 0 : 1);
    gl.uniform1f(whirl, plunge.whirl);
    if (fallen <= 0) return;

    const surface = plunge.surface(height, radius);
    const focus = Math.min(height * FOCUS_TALL, width * FOCUS_WIDE);
    const hole = (Math.sqrt(1 - Math.min(Math.max(depth, -1), 0) ** 2) * radius) / focus;
    writeRipple(rings, hole, shock, time);
    gl.uniform3f(impact, surface, focus * mix(BURST_START, BURST_END, smoothstep(0, 0.7, shock)), burst);
    const drop = EYE_HEIGHT + THICKNESS - rings[RINGS * 4 - 2]!;
    const nearest = surface + focus * (drop / (1 - RIM) - EYE_HEIGHT);

    target.begin();
    for (const { program, at } of scenery) {
      program.use();
      gl.uniform2f(at.view, width, height);
      gl.uniform4f(at.eye, width / 2, surface, focus, EYE_HEIGHT);
      gl.uniform1f(at.thin, mix(1, THINNED, nearing) + FLARE * burst);
      gl.uniform1f(at.front, frontOf(shock));
      gl.uniform3f(at.impact, smoothstep(0, 0.05, shock) * (1 - 0.5 * smoothstep(0.2, 1, shock)), burst, nearing);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    if (fallen > DISCS_START && nearest > 0) {
      gl.uniform4fv(places, rings);
      gl.uniform3f(ball, middle, middleY, radius);
      gl.uniform1f(image, nearing * trail);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, RINGS * 2);
    }
    haze.use();
    gl.uniform2f(resolution, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.DEPTH_TEST);
    target.end();
  };
};
