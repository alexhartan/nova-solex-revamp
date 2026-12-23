import { mountDawn } from '../sunrise';
import { Orb } from './orb';
import { orbShader } from './shaders';

export { settings } from '../sunrise/controls';

export const mount = mountDawn(() => new Orb(), orbShader);
