import type { Orb } from './orb';

const ARRIVED = 0.55;
const PRESENCE = [1, 0.3, 0.1];

export const bindCarousel = (section: HTMLElement, orb: Orb) => {
  const steps = [...section.querySelectorAll<HTMLElement>('[data-step]')];
  orb.steps = steps.length;

  return () => {
    const { focus, middle, middleY, reach, settled, step, stepAngle } = orb;
    section.style.setProperty('--orb-x', `${middle.toFixed(1)}px`);
    section.style.setProperty('--orb-y', `${middleY.toFixed(1)}px`);
    section.style.setProperty('--reach', `${reach.toFixed(1)}px`);
    steps.forEach((element, i) => {
      const presence = settled > ARRIVED ? (PRESENCE[Math.abs(i - focus)] ?? 0) : 0;
      element.style.setProperty('--turn', `${((i - step) * stepAngle).toFixed(3)}deg`);
      element.style.setProperty('--presence', `${presence}`);
      element.toggleAttribute('data-active', i === focus);
    });
  };
};
