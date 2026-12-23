import { smoothstep } from '../scene/math';
import type { Orb } from './orb';

const LOCKED = 0.12;

const presence = (away: number) => Math.max(1 - 0.7 * away, 0.5 - 0.2 * away, 0.3 - 0.1 * away, 0);

export const bindCarousel = (section: HTMLElement, orb: Orb) => {
  const steps = [...section.querySelectorAll<HTMLElement>('[data-step]')];
  orb.steps = steps.length;

  return () => {
    const { middle, middleY, reach, settled, step, stepAngle } = orb;
    const shown = smoothstep(0.3, 1, settled);
    section.style.setProperty('--orb-x', `${middle.toFixed(1)}px`);
    section.style.setProperty('--orb-y', `${middleY.toFixed(1)}px`);
    section.style.setProperty('--reach', `${reach.toFixed(1)}px`);
    steps.forEach((element, i) => {
      const away = i - step;
      element.style.setProperty('--turn', `${(away * stepAngle).toFixed(3)}deg`);
      element.style.setProperty('--presence', `${(presence(Math.abs(away)) * shown).toFixed(3)}`);
      element.toggleAttribute('data-active', Math.abs(away) < LOCKED);
    });
  };
};
