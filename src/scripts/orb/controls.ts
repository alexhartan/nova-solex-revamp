import { defaults, type ControlGroup } from '../scene/controls';
import { controls as shared, settings as sharedSettings } from '../sunrise/controls';

const star: ControlGroup<'spin' | 'energy' | 'smudge'>[] = [
  {
    legend: 'Orb',
    controls: [
      { name: 'spin', label: 'Spin speed', min: 0, max: 1.5, step: 0.1, value: 1, unit: 'x' },
      { name: 'energy', label: 'Energy', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
      { name: 'smudge', label: 'Mouse smudge', min: 0, max: 1, step: 0.1, value: 0.5, unit: 'x', mouseOnly: true },
    ],
  },
];

export const controls = [...shared, ...star];

export const settings = Object.assign(sharedSettings, defaults(star));
