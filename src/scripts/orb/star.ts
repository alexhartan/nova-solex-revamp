import { compile, createTexture, type Program } from '../scene/gl';
import { vertexShader } from '../sunrise/shaders';
import { settings } from './controls';
import { smoothstep } from '../scene/math';
import type { Orb } from './orb';
import { blurShader, starShader } from './shaders';
import { createDiscs } from '../discs';
import { createWeave } from './weave';

const WEAVE_UNIT = 1;
const STAR_UNIT = 2;
const SPARE_UNIT = 3;
const BLUR_REACH = 3;
const BLUR_SAMPLES = 5;
const KINDLED = 0.8;

const createLayer = (gl: WebGL2RenderingContext, unit: number) => {
  const texture = createTexture(gl, unit, gl.LINEAR);
  const buffer = gl.createFramebuffer();
  return {
    resize: (width: number, height: number) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, width, height, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    },
    fill: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
};

export const createStar = async (gl: WebGL2RenderingContext, sky: Program, orb: Orb) => {
  const [star, blur, drawDiscs] = await Promise.all([compile(gl, vertexShader, starShader), compile(gl, vertexShader, blurShader), createDiscs(gl, sky, orb)]);
  const weave = createWeave();
  createTexture(gl, WEAVE_UNIT, gl.LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, weave.width, weave.height, 0, gl.RED, gl.UNSIGNED_BYTE, weave.pixels);
  const layer = createLayer(gl, STAR_UNIT);
  const spare = createLayer(gl, SPARE_UNIT);

  sky.use();
  gl.uniform1i(sky.uniform('uWeave'), WEAVE_UNIT);
  gl.uniform1i(sky.uniform('uStar'), STAR_UNIT);
  const skySpin = sky.uniform('uSpin');
  const dusk = sky.uniform('uDusk');
  star.use();
  gl.uniform1i(star.uniform('uWeave'), WEAVE_UNIT);
  const view = star.uniform('uView');
  const resolution = star.uniform('uResolution');
  const disc = star.uniform('uDisc');
  const reach = star.uniform('uReach');
  const fill = star.uniform('uFill');
  const spin = star.uniform('uSpin');
  const energy = star.uniform('uEnergy');
  const shine = star.uniform('uShine');
  const image = blur.uniform('uImage');
  const stride = blur.uniform('uStride');
  const spread = blur.uniform('uSpread');
  let width = 0;
  let height = 0;

  const below = () => {
    if (orb.fill <= 0) return;
    drawDiscs();
    sky.use();
    gl.uniform1f(skySpin, orb.spun);
    gl.uniform1f(dusk, smoothstep(0, 1, orb.voyage) * (1 - smoothstep(0, 0.35, orb.plunge.fallen)));
    if (orb.submerged) return;
    const sharpness = gl.drawingBufferWidth / orb.width;
    const density = Math.min(BLUR_SAMPLES / settings.blur, sharpness);
    const wide = Math.ceil(orb.width * density);
    const tall = Math.ceil(orb.height * density);
    if (wide !== width || tall !== height) {
      width = wide;
      height = tall;
      layer.resize(width, height);
      spare.resize(width, height);
    }

    const reached = 1 + (BLUR_REACH * settings.blur * orb.shrunk) / orb.radius;
    const half = Math.ceil(orb.radius * reached * density) + 2;
    gl.viewport(0, 0, width, height);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(orb.middle * density) - half, Math.floor(height - orb.middleY * density) - half, 2 * half, 2 * half);
    star.use();
    gl.uniform2f(view, orb.width, orb.height);
    gl.uniform2f(resolution, width, height);
    gl.uniform3f(disc, orb.middle, orb.middleY, orb.radius);
    gl.uniform1f(reach, reached);
    gl.uniform1f(fill, orb.fill);
    gl.uniform1f(spin, orb.spun);
    gl.uniform1f(energy, settings.energy * (1 + KINDLED * orb.plunge.settled));
    gl.uniform3f(shine, orb.shine.x, orb.shine.y, orb.shine.size);
    layer.fill();
    if (settings.blur > 0) {
      blur.use();
      gl.uniform1f(spread, settings.blur * orb.shrunk * density);
      gl.uniform1i(image, STAR_UNIT);
      gl.uniform2f(stride, 1 / width, 0);
      spare.fill();
      gl.uniform1i(image, SPARE_UNIT);
      gl.uniform2f(stride, 0, 1 / height);
      layer.fill();
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  };

  return { below };
};
