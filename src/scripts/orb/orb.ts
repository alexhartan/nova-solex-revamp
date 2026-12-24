import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import { Dawn } from '../sunrise/dawn';
import { settings } from './controls';

const ZOOM_EASE = 1.35;
const ZOOM_REST = 1.5;

const GLOW_ZOOM = 0.55;
const WRAPPED_SPREAD = 2.6;
const WRAPPED_LEAN = 1.2;
const GLIDE_PACE = 2;
const FILL_START = 0.3;
const FILL_RATE = 1.6;
// Every wave pace is a multiple of 0.01 turns, so 100 turns close the loop without a jump.
const SPIN_LOOP = 100;

const SHINE_GROWTH = 0.35;
const SHINE_STIR = 1;
const SHINE_RATE = 6;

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

const HOLD_SHARE = 0.25;
const STEP_SHARE = 0.8;
const SNAP = 12;
const ARRIVED = 0.8;
const REVEAL_SECONDS = 1.3;
const HIDE_SPEED = 3;
const FAN_ANGLE = 90;
const FAN_SPREAD = 1.2;

export class Orb extends Dawn {
  override readonly dusty = false;
  steps = 1;
  spun = 0;
  readonly shine = { x: 0, y: 0, size: 1 };
  protected readonly arrived: number = ARRIVED;
  private lure = { x: 0, y: 0 };
  private reveal = 0;
  private wheel = new Momentum(1, SNAP);

  constructor() {
    super(GLIDE_PACE);
  }

  get focus() {
    return Math.min(Math.max(Math.floor((this.toured - HOLD_SHARE) / STEP_SHARE), 0), this.steps - 1);
  }

  get step() {
    return this.wheel.hand;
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
    return (Math.max(scrolled - opening, 0) / (1 - opening)) * (HOLD_SHARE + steps * STEP_SHARE);
  }

  protected get berth() {
    const { height, upright, width } = this;
    const radius = upright ? Math.min(height * UPRIGHT_RADIUS, width * UPRIGHT_RADIUS_NARROW) : Math.min(height * TOUR_RADIUS, width * TOUR_RADIUS_NARROW);
    return { radius, x: width / 2 - (upright ? 0 : radius * TOUR_OFFSET), y: height * (upright ? UPRIGHT_MIDDLE : TOUR_MIDDLE) };
  }

  override jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.wheel.jumpTo(this.focus);
    super.jumpTo(scrolled);
    this.reveal = this.journey > this.arrived ? 1 : 0;
  }

  override advance(step: number) {
    this.wheel.follow(this.focus, step);
    const pace = this.journey > this.arrived ? 1 : -HIDE_SPEED;
    this.reveal = Math.min(Math.max(this.reveal + (step * pace) / REVEAL_SECONDS, 0), 1);
    this.spun = (this.spun + step * settings.spin) % SPIN_LOOP;
    const full = smoothstep(FILL_START, 1, this.journey);
    this.fill = Math.min(this.fill + (full - this.fill) * (1 - Math.exp(-step * FILL_RATE)), full);
    super.advance(step);
    this.moveShine(step);
  }

  // The light reaches furthest when the cursor is on the rim and relaxes when it is far away.
  private moveShine(step: number) {
    const { lure, middle, middleY, pointer, radius, shine } = this;
    const x = pointer ? (pointer.x - middle) / radius : 0;
    const y = pointer ? (pointer.y - middleY) / radius : 0;
    const near = pointer ? settings.shine / (1 + x * x + y * y) : 0;
    const share = 1 - Math.exp(-step * SHINE_RATE);
    lure.x += (near * x - lure.x) * share;
    lure.y += (near * y - lure.y) * share;
    const stir = Math.hypot(lure.x - shine.x, lure.y - shine.y);
    shine.x += (lure.x - shine.x) * share;
    shine.y += (lure.y - shine.y) * share;
    shine.size += (1 + SHINE_GROWTH * near + SHINE_STIR * stir - shine.size) * share;
  }

  protected override pose() {
    const { berth, journey, lean, scale, width } = this;
    const startRadius = this.restingRadius;
    const startY = this.restingApex + startRadius;
    const smallest = berth.radius / startRadius;
    const zoom = smallest ** (1 - (1 - journey ** ZOOM_EASE) ** ZOOM_REST);
    const travelled = (1 - zoom) / (1 - smallest);
    this.wrap = smoothstep(0, 1, journey);
    this.radius = startRadius * zoom;
    this.middle = mix(width / 2, berth.x, travelled);
    this.apex = mix(startY, berth.y, travelled) - this.radius;
    this.unit = scale * zoom ** GLOW_ZOOM;
    this.spread *= mix(1, WRAPPED_SPREAD, this.wrap);
    this.source = mix(this.sourceAt(lean), lean * WRAPPED_LEAN, this.wrap);
    this.hideSun();
  }
}
