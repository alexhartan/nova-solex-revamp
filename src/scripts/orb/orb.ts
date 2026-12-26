import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import { Dawn } from '../sunrise/dawn';
import { settings } from './controls';
import { Plunge, PLUNGE_SCREENS } from './plunge';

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
const RULER_ANGLE = 15;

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
const LEAVE_ANGLE = 50;
const LEAVE_END = 0.35;

// Scroll after the steps, in screens: the orb travels to its dock, rests there and then falls.
const VOYAGE_SCREENS = 0.4;
const REST_SCREENS = 0.4;
const CLOSING_SCREENS = VOYAGE_SCREENS + REST_SCREENS + PLUNGE_SCREENS;
const VOYAGE_PACE = 3.5;
const DOCKING = 0.8;
// The shine makes room for the letter in the middle of the orb.
const DOCKED_SHINE = { x: 0.44, y: -0.17, size: 0.75 };
const ASIDE_END = 0.2;
const CLEARANCE = 0.48;
const SHINE_LIMIT = 0.8;

export interface Berth {
  x: number;
  y: number;
  radius: number;
}

export class Orb extends Dawn {
  override readonly dusty = false;
  steps = 1;
  spun = 0;
  readonly shine = { x: 0, y: 0, size: 1 };
  readonly plunge = new Plunge();
  protected readonly arrived: number = ARRIVED;
  private lure = { x: 0, y: 0 };
  private trail = { x: 0, y: 0 };
  findDock: (() => Berth) | undefined;
  dock: Berth | undefined;
  private closing = 0;
  private departure = new Momentum(VOYAGE_PACE);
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
    return smoothstep(0, 0.75, this.reveal) * (1 - this.leaving);
  }

  get landed() {
    return this.reveal > 0.72 && this.leaving < 0.1;
  }

  get voyage() {
    return this.departure.journey;
  }

  // The scroll is at the dock and the orb follows it.
  get docking() {
    return this.departure.hand > DOCKING;
  }

  get shrunk() {
    return Math.min(this.radius / this.berth.radius, 1);
  }

  private get leaving() {
    return smoothstep(0, LEAVE_END, this.voyage);
  }

  // Screens scrolled since the end of the steps.
  private get closed() {
    const { closing, scrolled } = this;
    return closing ? (Math.max(scrolled - 1 + closing, 0) / closing) * CLOSING_SCREENS : 0;
  }

  private get sailed() {
    return Math.min(this.closed / VOYAGE_SCREENS, 1);
  }

  private get plunged() {
    return Math.min(Math.max(this.closed - VOYAGE_SCREENS - REST_SCREENS, 0) / PLUNGE_SCREENS, 1);
  }

  get middleY() {
    return this.apex + this.radius;
  }

  // Depth below the discs in radii: -1 when the orb touches the surface, 1 when it is below.
  get depth() {
    return (this.middleY - this.plunge.surface(this.height, this.radius)) / this.radius;
  }

  get submerged() {
    return this.plunge.fallen >= 1 && this.depth > 1;
  }

  get reach() {
    return this.radius * (this.upright ? UPRIGHT_REACH : TOUR_REACH);
  }

  private get stepAngle() {
    return this.upright ? UPRIGHT_STEP_ANGLE : Math.min(STEP_ANGLE * Math.max(ROOMY_RADIUS / this.radius, 1), STEP_ANGLE_LIMIT);
  }

  angleOf(index: number) {
    const spacing = this.stepAngle * (1 + FAN_SPREAD * (1 - this.reveal) ** 2);
    return (index - this.step) * spacing + Math.sign(this.stepAngle) * this.swing;
  }

  // The ruler turns against the steps with the same motion.
  get rulerAngle() {
    return Math.sign(this.stepAngle) * RULER_ANGLE * (this.step - this.swing / STEP_ANGLE);
  }

  private get swing() {
    return FAN_ANGLE * (1 - this.reveal) ** 3 - LEAVE_ANGLE * this.leaving;
  }

  private get upright() {
    return this.width <= this.height;
  }

  private get toured() {
    const { closing, opening, scrolled, steps } = this;
    const length = 1 - opening - closing;
    return length > 0 ? (Math.min(Math.max(scrolled - opening, 0), length) / length) * (HOLD_SHARE + steps * STEP_SHARE) : 0;
  }

  protected get berth(): Berth {
    const { height, upright, width } = this;
    const radius = upright ? Math.min(height * UPRIGHT_RADIUS, width * UPRIGHT_RADIUS_NARROW) : Math.min(height * TOUR_RADIUS, width * TOUR_RADIUS_NARROW);
    return { radius, x: width / 2 - (upright ? 0 : radius * TOUR_OFFSET), y: height * (upright ? UPRIGHT_MIDDLE : TOUR_MIDDLE) };
  }

  override resize(width: number, height: number, horizon: number, runway: number) {
    this.dock = this.findDock?.();
    this.closing = this.dock && runway > height ? (CLOSING_SCREENS * height) / runway : 0;
    super.resize(width, height, horizon, runway);
  }

  override jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.departure.jumpTo(this.sailed);
    this.plunge.jumpTo(this.plunged);
    this.wheel.jumpTo(this.focus);
    super.jumpTo(scrolled);
    this.reveal = this.journey > this.arrived ? 1 : 0;
  }

  override advance(step: number) {
    this.wheel.follow(this.focus, step);
    this.departure.follow(this.sailed, step);
    this.plunge.follow(this.plunged, step);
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
    const { lure, middle, middleY, pointer, radius, shine, trail } = this;
    const x = pointer ? (pointer.x - middle) / radius : 0;
    const y = pointer ? (pointer.y - middleY) / radius : 0;
    const near = pointer ? settings.shine / (1 + x * x + y * y) : 0;
    const share = 1 - Math.exp(-step * SHINE_RATE);
    const aside = smoothstep(0, ASIDE_END, this.voyage) * (1 - this.plunge.settled);
    const asideX = DOCKED_SHINE.x * aside;
    const asideY = DOCKED_SHINE.y * aside;
    const yielding = 1 - 0.5 * Math.min(near, 1);
    const towardX = near * x + asideX * yielding;
    const towardY = near * y + asideY * yielding;
    const distance = Math.hypot(towardX, towardY);
    const held = Math.min(Math.max(distance, CLEARANCE * aside), SHINE_LIMIT) / Math.max(distance, 1e-3);
    lure.x += (towardX * held - asideX - lure.x) * share;
    lure.y += (towardY * held - asideY - lure.y) * share;
    const stir = Math.hypot(lure.x - trail.x, lure.y - trail.y);
    trail.x += (lure.x - trail.x) * share;
    trail.y += (lure.y - trail.y) * share;
    shine.x = trail.x + asideX;
    shine.y = trail.y + asideY;
    const size = mix(1, DOCKED_SHINE.size, aside) * (1 + SHINE_GROWTH * near + SHINE_STIR * stir);
    shine.size += (size - shine.size) * share;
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
    this.sail();
    this.hideSun();
  }

  protected sail() {
    const { berth, dock, height, plunge, radius, width } = this;
    if (!dock || this.voyage <= 0) return;
    const travelled = smoothstep(0, 1, this.voyage);
    const x = mix(this.middle, dock.x, travelled);
    const y = mix(this.middleY, dock.y, travelled);
    const place = plunge.place(x, y, mix(radius, dock.radius, travelled), berth.radius, width, height);
    this.radius = place.radius;
    this.middle = place.x;
    this.apex = place.y - place.radius;
    this.unit *= (this.radius / radius) ** GLOW_ZOOM;
  }
}
