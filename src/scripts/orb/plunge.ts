import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';

// Scroll lengths in screens: the text leaves, the orb falls to the discs, then the shockwave crosses them.
const FAREWELL_SCREENS = 0.2;
const FALL_SCREENS = 0.9;
const SHOCK_SCREENS = 0.95;
const END_SCREENS = 0.05;
export const PLUNGE_SCREENS = FAREWELL_SCREENS + FALL_SCREENS + SHOCK_SCREENS + END_SCREENS;

const PACE = 2.6;
const SHRUNK = 0.11;
const SETTLE_REST = 4;
const CENTER = 0.5;

// The surface comes up from this many screen heights below and stops near the bottom of the orb, in orb radii.
const APPROACH = 1.5;
const APPROACH_EASE = 1.2;
const CONTACT = 0.9;

export class Plunge {
  private momentum = new Momentum(PACE);

  private get position() {
    return this.momentum.journey * PLUNGE_SCREENS;
  }

  // The text is gone before the orb moves, so they never touch.
  get farewell() {
    return Math.min(this.position / FAREWELL_SCREENS, 1);
  }

  get fallen() {
    return Math.min(Math.max(this.position - FAREWELL_SCREENS, 0) / FALL_SCREENS, 1);
  }

  get shock() {
    return Math.min(Math.max(this.position - FAREWELL_SCREENS - FALL_SCREENS, 0) / SHOCK_SCREENS, 1);
  }

  // The orb leaves its dock at full speed and comes to rest in the middle.
  get settled() {
    return 1 - (1 - Math.min(this.fallen / 0.75, 1)) ** SETTLE_REST;
  }

  get trail() {
    return smoothstep(0.3, 0.7, this.fallen) * (1 - smoothstep(0, 0.12, this.shock));
  }

  get flash() {
    return smoothstep(0, 0.03, this.shock) * (1 - smoothstep(0.03, 0.3, this.shock));
  }

  get nearing() {
    return smoothstep(0.55, 1, this.fallen);
  }

  jumpTo(scrolled: number) {
    this.momentum.jumpTo(scrolled);
  }

  follow(scrolled: number, step: number) {
    this.momentum.follow(scrolled, step);
  }

  place(x: number, y: number, radius: number, largest: number, width: number, height: number) {
    const { settled } = this;
    return { x: mix(x, width / 2, settled), y: mix(y, height * CENTER, settled), radius: mix(radius, largest * SHRUNK, settled) };
  }

  surface(height: number, radius: number) {
    return height * (CENTER + APPROACH * (1 - this.fallen) ** APPROACH_EASE) + CONTACT * radius;
  }
}
