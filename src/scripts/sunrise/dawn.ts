import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import type { World } from '../scene/stage';

const DESIGN_WIDTH = 1440;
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

const TEXT_RISE = 1.15;
const TEXT_EASE = 1.5;
const TEXT_LEAD = 0.08;
const DISSOLVE_START = 0.03;
const DISSOLVE_END = 0.24;

export class Dawn implements World {
  scrolled = 0;
  time = 0;
  scale = 1;
  unit = 1;
  radius = 1;
  apex = 0;
  spread = 0;
  line = 0;
  sky = 0;
  sunHeight = 0;
  sunRadius = 1;
  sunGlow = 0;
  front = FRONT_START;

  private momentum = new Momentum();
  private width = 1;
  private height = 1;
  private horizon = 0;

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

  private get textJourney() {
    return Math.max(this.momentum.hand, this.journey - TEXT_LEAD);
  }

  resize(width: number, height: number, horizon: number) {
    this.width = width;
    this.height = height;
    this.horizon = horizon;
    this.scale = Math.max(width / DESIGN_WIDTH, (height / DESIGN_HEIGHT) * TALL_SCREEN_SHARE);
    this.update();
  }

  jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.momentum.jumpTo(scrolled);
    this.update();
  }

  advance(step: number) {
    this.time += step;
    this.momentum.follow(this.scrolled, step);
    this.update();
  }

  private update() {
    const { height, journey, scale, width } = this;
    const arrival = Math.max(Math.min(this.time / ARRIVAL_SECONDS, 1), Math.min(journey * 3, 1));
    this.spread = mix(0.08, 1, smoothstep(0, 0.85, arrival));
    this.line = smoothstep(0, 0.38, arrival);
    this.sky = smoothstep(0.1, 1, arrival);

    const zoom = Math.exp(APPROACH * journey ** APPROACH_EASE);
    this.unit = scale * zoom;
    this.radius = Math.max(width * RADIUS_TO_WIDTH, scale * DESIGN_HEIGHT) * zoom;
    this.apex = this.horizon + height * HORIZON_FALL * journey ** HORIZON_EASE + ARRIVAL_RISE * scale * (1 - arrival) ** 3;
    this.sunRadius = SUN_RADIUS * this.unit;
    this.sunHeight = this.apex - this.sunRadius * mix(SUN_HIDDEN, SUN_RISEN, smoothstep(0.08, 0.85, journey));
    this.front = mix(FRONT_START, FRONT_END, journey);
    this.sunGlow = smoothstep(GLOW_START, GLOW_END, journey);
  }
}
