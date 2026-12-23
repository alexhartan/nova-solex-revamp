import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import type { World } from '../scene/stage';
import { settings } from './controls';

export const DESIGN_WIDTH = 1440;
const DESIGN_HEIGHT = 760;
const RADIUS_TO_WIDTH = 1.0055;
const TALL_SCREEN_SHARE = 0.6;

const ARRIVAL_SECONDS = 4.6;
const ARRIVAL_RISE = 26;

const APPROACH = 1.5;
const APPROACH_EASE = 1.6;
const HORIZON_FALL = 0.55;
const HORIZON_EASE = 2.2;
const SUN_RADIUS = 44;
const SUN_HIDDEN = -1.4;
const SUN_RISEN = 2.2;
const FRONT_START = -1.3;
const FRONT_END = 1.32;
const DAYLIGHT_FRONT = 0.6;
const GLOW_START = 0.1;
const GLOW_END = 0.5;

const SWEEP_START = -0.3;
const SWEEP_END = 0.3;
const LEAN_RATE = 3.4;
const LEAN_HELD = 0.35;
const LEAN_RELEASED = 0.7;
const PARTICLE_PACE = 24;

const TEXT_RISE = 1.15;
const TEXT_EASE = 1.5;
const TEXT_LEAD = 0.08;
const DISSOLVE_START = 0.03;
const DISSOLVE_END = 0.24;

export interface Displacement {
  size: number;
  awake: boolean;
  field: Float32Array;
}

export interface Weave {
  width: number;
  height: number;
  pixels: Uint8Array;
}

export class Dawn implements World {
  scrolled = 0;
  time = 0;
  scale = 1;
  unit = 1;
  radius = 1;
  apex = 0;
  middle = 0;
  spread = 0;
  line = 0;
  sky = 0;
  source = 0;
  sunX = 0;
  sunY = 0;
  sunRadius = 1;
  sunGlow = 0;
  front = FRONT_START;
  drifted = 0;
  climbed = 0;
  wrap = 0;
  grain = 1;
  fill = 0;
  spun = 0;
  energy = 1;
  pointer: number | undefined;
  smudge?: Displacement;
  weave?: Weave;

  protected opening = 1;
  protected width = 1;
  protected height = 1;
  protected lean = SWEEP_START;
  private momentum: Momentum;
  private horizon = 0;
  private pull = SWEEP_START;
  private introduced = false;

  constructor(glidePace = 1) {
    this.momentum = new Momentum(glidePace);
  }

  get journey() {
    return this.momentum.journey;
  }

  get daylight() {
    return this.front > DAYLIGHT_FRONT;
  }

  get textRise() {
    return TEXT_RISE * this.textJourney ** TEXT_EASE;
  }

  get dissolve() {
    return smoothstep(DISSOLVE_START, DISSOLVE_END, this.textJourney);
  }

  get spanned() {
    return Math.asin(Math.min(this.width / 2 / this.radius, 1)) * 1.1;
  }

  protected get restingRadius() {
    return Math.max(this.width * RADIUS_TO_WIDTH, this.scale * DESIGN_HEIGHT);
  }

  protected get restingApex() {
    return this.horizon + ARRIVAL_RISE * this.scale * (1 - this.arrival) ** 3;
  }

  private get opened() {
    return Math.min(this.scrolled / this.opening, 1);
  }

  private get arrival() {
    return Math.max(Math.min(this.time / ARRIVAL_SECONDS, 1), Math.min(this.journey * 3, 1));
  }

  private get textJourney() {
    return Math.max(this.momentum.hand, this.journey - TEXT_LEAD);
  }

  resize(width: number, height: number, horizon: number, runway: number) {
    this.opening = runway > height ? height / runway : 1;
    this.middle = width / 2;
    this.width = width;
    this.height = height;
    this.horizon = horizon;
    this.scale = Math.max(width / DESIGN_WIDTH, (height / DESIGN_HEIGHT) * TALL_SCREEN_SHARE);
    this.update();
  }

  jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.momentum.jumpTo(this.opened);
    this.update();
  }

  advance(step: number) {
    this.time += step;
    this.drifted += step * settings.aurora;
    this.climbed += step * PARTICLE_PACE * settings.rise;
    this.momentum.follow(this.opened, step);
    if (this.introduced) this.followPointer(step);
    else this.sweep();
    this.update();
  }

  private sweep() {
    this.pull = this.lean = mix(SWEEP_START, SWEEP_END, smoothstep(0, 1, this.arrival));
    this.introduced = this.arrival >= 1;
  }

  private followPointer(step: number) {
    const share = 1 - Math.exp(-step * LEAN_RATE);
    const target = this.pointer === undefined || !settings.follow ? SWEEP_END : this.pointer * settings.follow;
    this.pull += (target - this.pull) * share;
    this.lean += (this.pull - this.lean) * share;
  }

  private update() {
    const { arrival } = this;
    this.spread = mix(0.08, 1, smoothstep(0, 0.85, arrival));
    this.line = smoothstep(0, 0.38, arrival);
    this.sky = smoothstep(0.1, 1, arrival);
    this.pose();
  }

  protected pose() {
    const { height, journey, scale } = this;
    const zoom = Math.exp(APPROACH * journey ** APPROACH_EASE);
    this.unit = scale * zoom;
    this.radius = this.restingRadius * zoom;
    this.apex = this.restingApex + height * HORIZON_FALL * journey ** HORIZON_EASE;
    const held = 1 - smoothstep(LEAN_HELD, LEAN_RELEASED, journey);
    this.source = this.sourceAt(this.lean * held);
    this.placeSun(mix(SUN_HIDDEN, SUN_RISEN, smoothstep(0.08, 0.85, journey)));
    this.front = mix(FRONT_START, FRONT_END, journey);
    this.sunGlow = smoothstep(GLOW_START, GLOW_END, journey);
  }

  protected sourceAt(lean: number) {
    return Math.asin(Math.min(Math.max((lean * this.width) / 2 / this.radius, -1), 1));
  }

  protected hideSun() {
    this.placeSun(SUN_HIDDEN);
  }

  private placeSun(rise: number) {
    this.sunRadius = SUN_RADIUS * this.unit;
    const sunAltitude = this.radius + this.sunRadius * rise;
    this.sunX = this.middle + Math.sin(this.source) * sunAltitude;
    this.sunY = this.apex + this.radius - Math.cos(this.source) * sunAltitude;
  }
}
