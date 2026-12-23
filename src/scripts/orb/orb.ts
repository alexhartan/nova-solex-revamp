import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import { Dawn } from '../sunrise/dawn';

// Final size and place, and both curves, are measured from the reference video.
const FINAL_RADIUS = 0.234;
const FINAL_RADIUS_NARROW = 0.36;
const FINAL_APEX = 0.336;
const SHRINK_EASE = 1.3;
const LIFT_EASE = 1.7;

const GLOW_ZOOM = 0.55;
const PARTICLE_ZOOM = 0.5;
const WRAPPED_SPREAD = 2.6;
const WRAPPED_LEAN = 1.2;
const GLIDE_PACE = 2;
const FILL_START = 0.3;
const FILL_RATE = 1.6;

// Tour size and place are measured from the reference image.
const TOUR_RADIUS = 0.314;
const TOUR_RADIUS_NARROW = 0.27;
const TOUR_MIDDLE = 0.504;
const TOUR_OFFSET = 0.79;
const TOUR_REACH = 1.2;
const STEP_ANGLE = 22.5;
const STEP_ANGLE_LIMIT = 34;
const ROOMY_RADIUS = 230;

const UPRIGHT_RADIUS = 0.2;
const UPRIGHT_RADIUS_NARROW = 0.33;
const UPRIGHT_MIDDLE = 0.4;
const UPRIGHT_REACH = 1.42;
const UPRIGHT_STEP_ANGLE = -50;

const ENTRY = 1.6;
const SETTLE_SHARE = 0.9;
const HOLD_SHARE = 0.6;
const TURN_SHARE = 0.5;
const WHEEL_PACE = 5;
const ROLL = 0.2;

export class Orb extends Dawn {
  steps = 1;
  private wheel = new Momentum(WHEEL_PACE);

  constructor() {
    super(GLIDE_PACE);
  }

  get step() {
    return this.wheel.journey;
  }

  get settled() {
    return smoothstep(-ENTRY, 0, this.step);
  }

  get middleY() {
    return this.apex + this.radius;
  }

  get reach() {
    return this.radius * (this.upright ? UPRIGHT_REACH : TOUR_REACH);
  }

  get stepAngle() {
    return this.upright ? UPRIGHT_STEP_ANGLE : Math.min(STEP_ANGLE * Math.max(ROOMY_RADIUS / this.radius, 1), STEP_ANGLE_LIMIT);
  }

  private get upright() {
    return this.width <= this.height;
  }

  private get due() {
    const { opening, scrolled, steps } = this;
    if (opening >= 1) return -ENTRY;
    const toured = Math.max(scrolled - opening, 0) / (1 - opening);
    const at = toured * (SETTLE_SHARE + steps * HOLD_SHARE + (steps - 1) * TURN_SHARE) - SETTLE_SHARE;
    if (at < 0) return -ENTRY * (at / SETTLE_SHARE) ** 2;
    const pace = HOLD_SHARE + TURN_SHARE;
    const passed = Math.floor(at / pace);
    const turn = smoothstep(HOLD_SHARE, pace, at - passed * pace);
    return Math.min(passed + smoothstep(0, 1, turn), steps - 1);
  }

  override get spanned() {
    return mix(super.spanned, Math.PI, this.wrap);
  }

  override jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.wheel.jumpTo(this.due);
    super.jumpTo(scrolled);
  }

  override advance(step: number) {
    this.wheel.follow(this.due, step);
    this.fill += (smoothstep(FILL_START, 1, this.journey) - this.fill) * (1 - Math.exp(-step * FILL_RATE));
    super.advance(step);
  }

  protected override pose() {
    const { height, journey, lean, scale, settled, upright, width } = this;
    const startRadius = this.restingRadius;
    const startApex = this.restingApex;
    const shrunk = journey ** SHRINK_EASE;
    this.wrap = smoothstep(0, 1, journey);
    this.radius = mix(startRadius, Math.min(height * FINAL_RADIUS, width * FINAL_RADIUS_NARROW), shrunk);
    this.apex = mix(startApex, height * FINAL_APEX, 1 - (1 - journey) ** LIFT_EASE);

    const tourRadius = upright ? Math.min(height * UPRIGHT_RADIUS, width * UPRIGHT_RADIUS_NARROW) : Math.min(height * TOUR_RADIUS, width * TOUR_RADIUS_NARROW);
    const middleY = mix(this.middleY, height * (upright ? UPRIGHT_MIDDLE : TOUR_MIDDLE), settled);
    this.radius = mix(this.radius, tourRadius, settled);
    this.apex = middleY - this.radius;
    this.middle = width / 2 - (upright ? 0 : tourRadius * TOUR_OFFSET * settled);
    this.roll = (upright ? ROLL : -ROLL) * (this.step + ENTRY);

    const zoom = this.radius / startRadius;
    this.unit = scale * zoom ** GLOW_ZOOM;
    this.grain = zoom ** (-GLOW_ZOOM * PARTICLE_ZOOM);
    this.spread *= mix(1, WRAPPED_SPREAD, this.wrap);
    this.source = mix(this.sourceAt(lean), lean * WRAPPED_LEAN, this.wrap);
    this.hideSun();
  }
}
