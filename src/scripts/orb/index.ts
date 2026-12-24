import { mountDawn } from '../sunrise';
import { bindCarousel } from './carousel';
import { Orb } from './orb';
import { orbShader } from './shaders';
import { createStar } from './star';

export { settings } from './controls';

export const mount = mountDawn(() => new Orb(), orbShader, bindCarousel, createStar);
