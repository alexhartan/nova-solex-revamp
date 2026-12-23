import { defaults, type ControlGroup } from '../scene/controls';

type Name = 'density' | 'curvature' | 'drift' | 'flow' | 'pulseSpeed' | 'pulseFrequency' | 'glow';

export const controls: ControlGroup<Name>[] = [
  {
    legend: 'Waves',
    controls: [
      { name: 'density', label: 'Density', min: 6, max: 24, step: 1, value: 12 },
      { name: 'curvature', label: 'Curvature', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
      { name: 'drift', label: 'Downward speed', min: 0, max: 3, step: 0.1, value: 1, unit: 'x' },
      { name: 'flow', label: 'Left to right speed', min: 0, max: 3, step: 0.1, value: 1, unit: 'x' },
    ],
  },
  {
    legend: 'Light',
    controls: [
      { name: 'pulseSpeed', label: 'Pulse speed', min: 0.3, max: 3, step: 0.1, value: 1, unit: 'x' },
      { name: 'pulseFrequency', label: 'Pulse frequency', min: 0, max: 4, step: 0.1, value: 1, unit: 'x' },
      { name: 'glow', label: 'Glow', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
    ],
  },
];

export const settings = defaults(controls);
