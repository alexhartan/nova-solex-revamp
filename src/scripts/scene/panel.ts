import { display } from './controls';

const WIDE = '(min-width: 80rem)';
const SAVED_NOTICE = 1600;

const visit = () => sessionStorage;
const device = () => localStorage;

const recall = (storage: () => Storage, key: string): Record<string, unknown> => {
  try {
    return JSON.parse(storage().getItem(key) ?? '{}');
  } catch {
    return {};
  }
};

const remember = (storage: () => Storage, key: string, value: object) => {
  try {
    storage().setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const bindPanel = (panel: HTMLDetailsElement, settings: Record<string, number>) => {
  const form = panel.querySelector('form');
  if (!form) return;
  const key = `controls:${panel.dataset.controls}`;
  const sliders = [...form.querySelectorAll('input')];
  const preferred = recall(device, key);
  const saved = { ...preferred, ...recall(visit, key) };
  const save = form.querySelector<HTMLButtonElement>('[data-save]');
  let notice = 0;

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

  for (const slider of sliders) if (typeof preferred[slider.name] === 'number') slider.defaultValue = `${preferred[slider.name]}`;
  for (const slider of sliders) if (typeof saved[slider.name] === 'number') slider.value = `${saved[slider.name]}`;
  apply();

  form.addEventListener('input', () => {
    apply();
    remember(visit, key, settings);
  });
  form.addEventListener('reset', () => {
    for (const slider of sliders) slider.value = slider.defaultValue;
    apply();
    remember(visit, key, {});
  });
  save?.addEventListener('click', () => {
    if (!remember(device, key, settings)) return;
    for (const slider of sliders) slider.defaultValue = slider.value;
    save.dataset.saved = '';
    clearTimeout(notice);
    notice = window.setTimeout(() => delete save.dataset.saved, SAVED_NOTICE);
  });
  form.addEventListener('submit', (event) => event.preventDefault());

  const { open } = recall(visit, 'controls');
  panel.open = typeof open === 'boolean' ? open : matchMedia(WIDE).matches;
  panel.querySelector('summary')?.addEventListener('click', () => remember(visit, 'controls', { open: !panel.open }));
};
