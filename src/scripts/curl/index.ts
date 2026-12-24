import { settings as orbSettings } from '../orb/controls';
import { orbShader } from '../orb/shaders';
import { createStar } from '../orb/star';
import { bindText } from '../orb/text';
import { mountDawn } from '../sunrise';
import { settings as waveSettings } from '../waves/controls';
import { Curl } from './curl';
import { createStrands } from './strands';

export const settings = [waveSettings, orbSettings];

export const mount = mountDawn(
  () => new Curl(),
  orbShader,
  bindText,
  async (gl, sky, curl) => {
    const [star, above] = await Promise.all([createStar(gl, sky, curl), createStrands(gl, curl)]);
    return { ...star, above };
  },
);
