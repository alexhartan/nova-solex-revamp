export interface Control<Name extends string = string> {
  name: Name;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit?: 'x' | '°' | 'px';
  mouseOnly?: boolean;
}

export interface ControlGroup<Name extends string = string> {
  legend: string;
  controls: Control<Name>[];
}

export const defaults = <Name extends string>(groups: ControlGroup<Name>[]) =>
  Object.fromEntries(groups.flatMap(({ controls }) => controls.map(({ name, value }) => [name, value]))) as Record<Name, number>;

export const display = (value: number, unit = '') => `${unit === 'x' ? value.toFixed(1) : value}${unit}`;
