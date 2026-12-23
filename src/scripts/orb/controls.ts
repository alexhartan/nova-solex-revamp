import { defaults, type ControlGroup } from '../scene/controls';
import { controls as shared, settings as sharedSettings } from '../sunrise/controls';

const smoke: ControlGroup<'smudge'>[] = [
  {
    legend: 'Smoke',
    controls: [{ name: 'smudge', label: 'Mouse smudge', min: 0, max: 1, step: 0.1, value: 0.5, unit: 'x', mouseOnly: true }],
  },
];

export const controls = [...shared, ...smoke];

export const settings = Object.assign(sharedSettings, defaults(smoke));
