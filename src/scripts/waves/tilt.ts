import { mix } from '../scene/math';
import { DESIGN_ANGLE, settings } from './controls';
import { AXIS_SLOPE, DESIGN_HEIGHT, DESIGN_WIDTH } from './data';

const HALF_TURN = Math.PI;

const shortest = (from: number, to: number) => {
  const difference = to - from;
  return difference - 2 * HALF_TURN * Math.round(difference / (2 * HALF_TURN));
};

const requested = () => ((settings.angle - DESIGN_ANGLE) * HALF_TURN) / 180;

export class Tilt {
  private width = DESIGN_WIDTH;
  private height = DESIGN_HEIGHT;
  private turn = requested();
  private level = HALF_TURN * Math.round(this.turn / HALF_TURN);

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  follow(share: number) {
    this.turn += shortest(this.turn, requested()) * share;
    this.level += shortest(this.level, HALF_TURN * Math.round(requested() / HALF_TURN)) * share;
  }

  frame(opened: number) {
    const angle = mix(this.rotation(), this.level, opened);
    return { angle, ...this.cover(angle) };
  }

  // Finds the canvas rotation that turns the lines by exactly the requested angle on screen.
  private rotation() {
    const target = this.turn + this.lean(0);
    let low = this.turn - HALF_TURN / 2;
    let high = this.turn + HALF_TURN / 2;
    for (let i = 0; i < 30; i++) {
      const middle = (low + high) / 2;
      if (middle + this.lean(middle) < target) low = middle;
      else high = middle;
    }
    return high;
  }

  private lean(angle: number) {
    const { scaleX, scaleY } = this.cover(angle);
    return Math.atan((AXIS_SLOPE * scaleY) / scaleX);
  }

  private cover(angle: number) {
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    return {
      scaleX: (this.width * cos + this.height * sin) / DESIGN_WIDTH,
      scaleY: (this.width * sin + this.height * cos) / DESIGN_HEIGHT,
    };
  }
}
