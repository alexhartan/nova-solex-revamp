import { defaults, type ControlGroup } from '../scene/controls';

export const DESIGN_ANGLE = 22;

type Name = 'angle' | 'endAngle' | 'density' | 'curvature' | 'drift' | 'flow' | 'pulseSpeed' | 'pulseFrequency' | 'glow' | 'brightness' | 'gamma';

export const controls: ControlGroup<Name>[] = [
  {
    legend: 'Waves',
    controls: [
      { name: 'angle', label: 'Start angle', min: 0, max: 360, step: 1, value: DESIGN_ANGLE, unit: '°' },
      { name: 'endAngle', label: 'End angle', min: 0, max: 360, step: 1, value: 0, unit: '°' },
      { name: 'density', label: 'Density', min: 6, max: 24, step: 1, value: 12 },
      { name: 'curvature', label: 'Curvature', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
      { name: 'drift', label: 'Drift speed', min: -3, max: 3, step: 0.1, value: 1, unit: 'x' },
      { name: 'flow', label: 'Flow speed', min: -3, max: 3, step: 0.1, value: 1, unit: 'x' },
    ],
  },
  {
    legend: 'Light',
    controls: [
      { name: 'pulseSpeed', label: 'Pulse speed', min: -3, max: 3, step: 0.1, value: 1, unit: 'x' },
      { name: 'pulseFrequency', label: 'Pulse frequency', min: 0, max: 4, step: 0.1, value: 1, unit: 'x' },
      { name: 'glow', label: 'Glow', min: 0, max: 2, step: 0.1, value: 1, unit: 'x' },
      { name: 'brightness', label: 'Brightness', min: 0.5, max: 2, step: 0.1, value: 1.3, unit: 'x' },
      { name: 'gamma', label: 'Gamma', min: 0.5, max: 2, step: 0.1, value: 1.3, unit: 'x' },
    ],
  },
];

export const settings = defaults(controls);
