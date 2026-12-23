import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import { Dawn } from '../sunrise/dawn';
import { settings } from './controls';
import { Smudge } from './smudge';
import { createWeave } from './weave';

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
// Every wave pace is a multiple of 0.01 turns, so 100 turns close the loop without a jump.
const SPIN_LOOP = 100;

// Tour size and place are measured from the reference image.
const TOUR_RADIUS = 0.314;
const TOUR_RADIUS_NARROW = 0.27;
const TOUR_MIDDLE = 0.504;
const TOUR_OFFSET = 0.79;
const TOUR_REACH = 1.2;
const STEP_ANGLE = 22.5;
const STEP_ANGLE_LIMIT = 34;
const ROOMY_RADIUS = 180;

const UPRIGHT_RADIUS = 0.2;
const UPRIGHT_RADIUS_NARROW = 0.33;
const UPRIGHT_MIDDLE = 0.4;
const UPRIGHT_REACH = 1.42;
const UPRIGHT_STEP_ANGLE = -50;

const SETTLE_SHARE = 0.9;
const STEP_SHARE = 0.8;
const PLACE_PACE = 5;
const SNAP = 12;
const ARRIVED = 0.55;
const REVEAL_SECONDS = 1.8;
const HIDE_SPEED = 3;
const FAN_ANGLE = 90;
const FAN_SPREAD = 1.2;

export class Orb extends Dawn {
  steps = 1;
  override smudge = new Smudge();
  override weave = createWeave();
  private reveal = 0;
  private place = new Momentum(PLACE_PACE);
  private wheel = new Momentum(1, SNAP);

  constructor() {
    super(GLIDE_PACE);
  }

  get focus() {
    return Math.min(Math.max(Math.floor((this.toured - SETTLE_SHARE) / STEP_SHARE), 0), this.steps - 1);
  }

  get step() {
    return this.wheel.hand;
  }

  get settled() {
    return smoothstep(0, 1, this.place.journey);
  }

  get shown() {
    return smoothstep(0, 0.75, this.reveal);
  }

  get landed() {
    return this.reveal > 0.72;
  }

  get middleY() {
    return this.apex + this.radius;
  }

  get reach() {
    return this.radius * (this.upright ? UPRIGHT_REACH : TOUR_REACH);
  }

  private get stepAngle() {
    return this.upright ? UPRIGHT_STEP_ANGLE : Math.min(STEP_ANGLE * Math.max(ROOMY_RADIUS / this.radius, 1), STEP_ANGLE_LIMIT);
  }

  angleOf(index: number) {
    const left = 1 - this.reveal;
    const spacing = this.stepAngle * (1 + FAN_SPREAD * left ** 2);
    return (index - this.step) * spacing + Math.sign(this.stepAngle) * FAN_ANGLE * left ** 3;
  }

  private get upright() {
    return this.width <= this.height;
  }

  private get toured() {
    const { opening, scrolled, steps } = this;
    if (opening >= 1) return 0;
    return (Math.max(scrolled - opening, 0) / (1 - opening)) * (SETTLE_SHARE + steps * STEP_SHARE);
  }

  private get placed() {
    return 1 - Math.max(1 - this.toured / SETTLE_SHARE, 0) ** 2;
  }

  override get spanned() {
    return mix(super.spanned, Math.PI, this.wrap);
  }

  override jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.place.jumpTo(this.placed);
    this.wheel.jumpTo(this.focus);
    this.reveal = this.settled > ARRIVED ? 1 : 0;
    super.jumpTo(scrolled);
  }

  override advance(step: number) {
    this.place.follow(this.placed, step);
    this.wheel.follow(this.focus, step);
    const pace = this.settled > ARRIVED ? 1 : -HIDE_SPEED;
    this.reveal = Math.min(Math.max(this.reveal + (step * pace) / REVEAL_SECONDS, 0), 1);
    this.smudge.advance(step);
    this.spun = (this.spun + step * settings.spin) % SPIN_LOOP;
    this.energy = settings.energy;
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

    const zoom = this.radius / startRadius;
    this.unit = scale * zoom ** GLOW_ZOOM;
    this.grain = zoom ** (-GLOW_ZOOM * PARTICLE_ZOOM);
    this.spread *= mix(1, WRAPPED_SPREAD, this.wrap);
    this.source = mix(this.sourceAt(lean), lean * WRAPPED_LEAN, this.wrap);
    this.hideSun();
  }
}
