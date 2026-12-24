import { defaults, type ControlGroup } from '../scene/controls';
import { controls as shared, settings as sharedSettings } from '../sunrise/controls';

const star: ControlGroup<'blur' | 'spin' | 'energy' | 'relief' | 'shine'>[] = [
  {
    legend: 'Orb',
    controls: [
      { name: 'blur', label: 'Blur', min: 0, max: 40, step: 1, value: 40, unit: 'px' },
      { name: 'spin', label: 'Spin speed', min: 0, max: 1.5, step: 0.1, value: 0.4, unit: 'x' },
      { name: 'energy', label: 'Energy', min: 0, max: 2, step: 0.1, value: 1.6, unit: 'x' },
      { name: 'relief', label: 'Surface texture', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
      { name: 'shine', label: 'Adaptive shine', min: 0, max: 1.5, step: 0.1, value: 1, unit: 'x', mouseOnly: true },
    ],
  },
];

export const controls = [...shared.filter(({ legend }) => legend !== 'Particles'), ...star];

export const settings = Object.assign(sharedSettings, defaults(star));
