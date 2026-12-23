import { defaults, type ControlGroup } from '../scene/controls';

type Name = 'particles' | 'size' | 'rise' | 'follow' | 'aurora';

export const controls: ControlGroup<Name>[] = [
  {
    legend: 'Particles',
    controls: [
      { name: 'particles', label: 'Amount', min: 0, max: 600, step: 10, value: 240 },
      { name: 'size', label: 'Size', min: 0.5, max: 3, step: 0.1, value: 1, unit: 'x' },
      { name: 'rise', label: 'Upward speed', min: 0, max: 3, step: 0.1, value: 1, unit: 'x' },
    ],
  },
  {
    legend: 'Light',
    controls: [
      { name: 'follow', label: 'Follow mouse', min: 0, max: 1, step: 0.1, value: 0.8, unit: 'x', mouseOnly: true },
      { name: 'aurora', label: 'Color drift speed', min: 0, max: 4, step: 0.1, value: 1, unit: 'x' },
    ],
  },
];

export const settings = defaults(controls);
