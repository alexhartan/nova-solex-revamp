import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';

// Scroll lengths in screens: the text leaves, the orb falls to the discs and goes through, then the discs pass and leave at the top.
const FAREWELL_SCREENS = 0.35;
const FALL_SCREENS = 0.9;
const PASS_SCREENS = 1.65;
const SHOCK_SCREENS = 0.7;
export const PLUNGE_SCREENS = FAREWELL_SCREENS + FALL_SCREENS + PASS_SCREENS;

const PACE = 2.6;
const SHRUNK = 0.11;
const SETTLED = 0.75;
const SETTLE_REST = 4;
const CENTER = 0.5;

// The surface comes up fast, slows down and then keeps its speed, so nothing holds the orb at the impact. In screen heights per scrolled screen.
const RISE = 0.9;
const RUSH = 0.85;

export class Plunge {
  private momentum = new Momentum(PACE);

  private get position() {
    return this.momentum.journey * PLUNGE_SCREENS;
  }

  // The text is gone before the orb moves, so they never touch.
  get farewell() {
    return Math.min(this.position / FAREWELL_SCREENS, 1);
  }

  // The text rests in the first half and leaves in the second.
  get parting() {
    return Math.max(2 * this.farewell - 1, 0);
  }

  get fallen() {
    return Math.min(Math.max(this.position - FAREWELL_SCREENS, 0) / FALL_SCREENS, 1);
  }

  get shock() {
    return Math.min(Math.max(this.position - FAREWELL_SCREENS - FALL_SCREENS, 0) / SHOCK_SCREENS, 1);
  }

  // The orb leaves its dock at full speed and comes to rest in the middle.
  get settled() {
    return 1 - (1 - Math.min(this.fallen / SETTLED, 1)) ** SETTLE_REST;
  }

  // The whirl around the orb is gone when the orb is in the middle.
  get whirl() {
    return 1 - smoothstep(0, 1, this.settled);
  }

  get trail() {
    return smoothstep(0.1, 0.45, this.fallen) * (1 - smoothstep(0.05, 0.35, this.shock));
  }

  get burst() {
    return smoothstep(0, 0.1, this.shock) * (1 - smoothstep(0.12, 0.85, this.shock));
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
    const ahead = FAREWELL_SCREENS + FALL_SCREENS - this.position;
    return height * (CENTER + RISE * ahead + RUSH * Math.max(ahead, 0) ** 2) + radius;
  }
}
