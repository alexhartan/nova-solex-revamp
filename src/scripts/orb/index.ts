import { mountDawn } from '../sunrise';
import { bindCarousel } from './carousel';
import { Orb } from './orb';
import { orbShader } from './shaders';
import { bindSmudge } from './smudge';

export { settings } from '../sunrise/controls';

export const mount = mountDawn(
  () => new Orb(),
  orbShader,
  (section, orb) => {
    bindSmudge(section, orb);
    return bindCarousel(section, orb);
  },
);
