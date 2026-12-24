import { bindCarousel } from './carousel';
import { bindMission } from './mission';
import type { Orb } from './orb';

export const bindText = (section: HTMLElement, orb: Orb) => {
  const drawSteps = bindCarousel(section, orb);
  const drawMission = bindMission(section, orb);
  return () => {
    drawSteps();
    drawMission();
  };
};
