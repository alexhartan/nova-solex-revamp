import { mountDawn } from '../sunrise';
import { Orb } from './orb';
import { orbShader } from './shaders';
import { createStar } from './star';
import { bindText } from './text';

export { settings } from './controls';

export const mount = mountDawn(() => new Orb(), orbShader, bindText, createStar);
