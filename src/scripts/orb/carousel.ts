import type { Orb } from './orb';

const PRESENCE = [1, 0.3, 0.1];
// The ruler is drawn for an orb with this radius.
const RULED_RADIUS = 403;

export const bindCarousel = (section: HTMLElement, orb: Orb) => {
  const steps = [...section.querySelectorAll<HTMLElement>('[data-step]')];
  orb.steps = steps.length;

  return () => {
    const { focus, landed, middle, middleY, radius, reach, rulerAngle, shown } = orb;
    section.style.setProperty('--orb-x', `${middle.toFixed(1)}px`);
    section.style.setProperty('--orb-y', `${middleY.toFixed(1)}px`);
    section.style.setProperty('--reach', `${reach.toFixed(1)}px`);
    section.style.setProperty('--shown', shown.toFixed(3));
    section.style.setProperty('--ruler-scale', (radius / RULED_RADIUS).toFixed(4));
    section.style.setProperty('--ruler-turn', `${rulerAngle.toFixed(3)}deg`);
    steps.forEach((element, i) => {
      element.style.setProperty('--turn', `${orb.angleOf(i).toFixed(3)}deg`);
      element.style.setProperty('--presence', `${PRESENCE[Math.abs(i - focus)] ?? 0}`);
      element.toggleAttribute('data-active', landed && i === focus);
    });
  };
};
