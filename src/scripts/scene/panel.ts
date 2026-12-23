import { display } from './controls';

const WIDE = '(min-width: 80rem)';

const recall = (key: string): Record<string, unknown> => {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? '{}');
  } catch {
    return {};
  }
};

const remember = (key: string, value: object) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
};

export const bindPanel = (panel: HTMLDetailsElement, settings: Record<string, number>) => {
  const form = panel.querySelector('form');
  if (!form) return;
  const key = `controls:${panel.dataset.controls}`;
  const sliders = [...form.querySelectorAll('input')];
  const saved = recall(key);

  const apply = () => {
    for (const slider of sliders) {
      const value = slider.valueAsNumber;
      const shown = display(value, slider.dataset.unit);
      settings[slider.name] = value;
      slider.style.setProperty('--fill', `${((value - +slider.min) / (+slider.max - +slider.min)) * 100}%`);
      slider.setAttribute('aria-valuetext', shown);
      const readout = slider.parentElement?.querySelector('[data-readout]');
      if (readout) readout.textContent = shown;
    }
  };

  for (const slider of sliders) if (typeof saved[slider.name] === 'number') slider.value = `${saved[slider.name]}`;
  apply();

  form.addEventListener('input', () => {
    apply();
    remember(key, settings);
  });
  form.addEventListener('reset', () => {
    for (const slider of sliders) slider.value = slider.defaultValue;
    apply();
    remember(key, {});
  });
  form.addEventListener('submit', (event) => event.preventDefault());

  const { open } = recall('controls');
  panel.open = typeof open === 'boolean' ? open : matchMedia(WIDE).matches;
  panel.querySelector('summary')?.addEventListener('click', () => remember('controls', { open: !panel.open }));
};
