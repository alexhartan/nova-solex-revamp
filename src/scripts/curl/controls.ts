import { controls as orb } from '../orb/controls';
import type { ControlGroup } from '../scene/controls';
import { controls as waves } from '../waves/controls';

const legends = ['Waves', 'Light', 'Orb'];

export const controls: ControlGroup[] = legends.map((legend) => ({
  legend,
  controls: [...waves, ...orb].filter((group) => group.legend === legend).flatMap((group) => group.controls.filter(({ name }) => name !== 'endAngle')),
}));
