import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import type { World } from '../scene/stage';
import { KNOTS, PROFILES, X_END, X_START } from './data';

export const DESIGN_WIDTH = 1440;
export const DESIGN_HEIGHT = 700;
export const NODES = 160;
export const MAX_RIDGES = 14;

const RIDGE_INTERVAL = 3;
const FLIGHT_SECONDS = 36;
const FLIGHT_SPEED = 1.35;

const AXIS_X = 760;
const AXIS_Y = 390;
const AXIS_SLOPE = 0.32;
const PINCH = 340;
const HORIZON_REACH = -190;
const EXIT_REACH = 360;
const PERSPECTIVE = 0.9;
const SWELL = 5;

const LEVEL_FLOOR = 849;
const LEVEL_DROP = 909;
const LEVEL_RATIO = 0.78;
const LEVEL_BOW = 0.05;
const LEVEL_DIMMEST = 0.55;
const LEVEL_BRIGHTEST = 1.4;
const LEVEL_EVENNESS = 0.78;
const LEVEL_PACE = 0.6;
const TURN_EASE = 1.6;
const TURN_REST = 1.5;
const TURN_LAG = 0.9;
const OVERTURN = 0.2;
const OVERSPREAD = 0.7;
const FADE_EASE = 2.8;

const FIRST_WAVE = 0.5;
const WAVE_INTERVAL_MIN = 9;
const WAVE_INTERVAL_MAX = 12;
const WAVE_CROSSING = 1.6;
const WAVE_START = -160;
const WAVE_STAGGER = 46;
const WAVE_STRENGTH = 0.88;
const PULSE_PAUSE_MIN = 0.4;
const PULSE_PAUSE_MAX = 3;
const PULSE_CROSSING_MIN = 1.8;
const PULSE_CROSSING_MAX = 2.8;
const PULSE_STRENGTH = 0.82;
const PULSE_EARLIEST = 0.14;
const PULSE_LATEST = 0.52;
const LIGHT_HEAD = 90;
const LIGHT_TAIL = 260;

const NODE_STEP = (X_END - X_START) / (NODES - 1);
const MAX_WASH = 0.45;
const CHARACTERS = [11, 7, 9, 5, 4, 3, 1, 6, 9, 4, 3, 11, 7, 5, 10];

interface Ridge {
  age: number;
  look: number;
  phase: number;
  pulses: number;
}

interface Light {
  ridge: Ridge;
  x: number;
  speed: number;
  strength: number;
}

const between = (min: number, max: number) => mix(min, max, Math.random());

const reachAt = (progress: number) => mix(HORIZON_REACH, EXIT_REACH, Math.expm1(PERSPECTIVE * progress) / Math.expm1(PERSPECTIVE));

const brightness = (progress: number) => smoothstep(0, 0.25, progress) * mix(0.5, 1.3, smoothstep(0.1, 0.5, progress)) * (1 - smoothstep(0.92, 1, progress));

const turnAt = (journey: number, ease: number) => 1 - (1 - journey ** ease) ** TURN_REST;

const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

const looks = PROFILES.map((channels) =>
  channels.map((values) => {
    const mean = Math.max(average(values), 0) / 200;
    return { mean, knots: values.map((value) => Math.max(value, 0) / 200) };
  }),
);

export class Flight implements World {
  readonly nodes = new Float32Array(MAX_RIDGES * NODES * 4);
  readonly profiles = new Float32Array(MAX_RIDGES * KNOTS * 4);
  readonly scales = new Float32Array(MAX_RIDGES).fill(1);
  scrolled = 0;
  time = 0;

  private ridges: Ridge[] = [];
  private waves: Light[] = [];
  private pulse: Light | null = null;
  private nextWave = FIRST_WAVE;
  private nextPulse = 3.2;
  private lastWave = 0;
  private launched = 0;
  private momentum = new Momentum();

  constructor() {
    for (let age = FLIGHT_SECONDS - RIDGE_INTERVAL / 2; age > 0; age -= RIDGE_INTERVAL) this.launch(age);
    this.write();
  }

  get count() {
    return this.ridges.length;
  }

  get fade() {
    return this.journey ** FADE_EASE;
  }

  private get opened() {
    return turnAt(this.journey, TURN_EASE);
  }

  private get journey() {
    return this.momentum.journey;
  }

  jumpTo(scrolled: number) {
    this.scrolled = scrolled;
    this.momentum.jumpTo(scrolled);
    this.write();
  }

  advance(step: number) {
    this.time += step;
    this.momentum.follow(this.scrolled, step);
    const travelled = step * FLIGHT_SPEED * mix(1, LEVEL_PACE, this.opened);
    for (const ridge of this.ridges) ridge.age += travelled;
    this.ridges = this.ridges.filter((ridge) => ridge.age < FLIGHT_SECONDS);
    const newest = this.ridges[0]?.age ?? RIDGE_INTERVAL;
    if (newest >= RIDGE_INTERVAL) this.launch(newest - RIDGE_INTERVAL);
    this.advanceLights(step);
    this.write();
  }

  private launch(age: number) {
    const index = this.launched++;
    this.ridges.unshift({ age, look: CHARACTERS[index % CHARACTERS.length] ?? 1, phase: index * -0.32, pulses: 0 });
  }

  private advanceLights(step: number) {
    const end = X_END + LIGHT_TAIL * 2.5;
    for (const wave of this.waves) wave.x += wave.speed * step;
    this.waves = this.waves.filter((wave) => wave.x < end);
    if (this.time >= this.nextWave) {
      const speed = DESIGN_WIDTH / WAVE_CROSSING;
      this.ridges.forEach((ridge, rank) => this.waves.push({ ridge, x: WAVE_START - rank * WAVE_STAGGER, speed, strength: WAVE_STRENGTH }));
      this.lastWave = this.time;
      this.nextWave = this.time + between(WAVE_INTERVAL_MIN, WAVE_INTERVAL_MAX);
    }

    if (this.pulse) {
      this.pulse.x += this.pulse.speed * step;
      if (this.pulse.x < end) return;
      this.pulse = null;
      this.nextPulse = this.time + between(PULSE_PAUSE_MIN, PULSE_PAUSE_MAX);
    }
    if (this.time < this.nextPulse || this.time - this.lastWave < WAVE_CROSSING * 1.5) return;
    const visible = this.ridges.filter(({ age }) => age > FLIGHT_SECONDS * PULSE_EARLIEST && age < FLIGHT_SECONDS * PULSE_LATEST);
    const fewest = Math.min(...visible.map((ridge) => ridge.pulses));
    const waiting = visible.filter((ridge) => ridge.pulses === fewest);
    const ridge = waiting[Math.floor(Math.random() * waiting.length)];
    if (!ridge) return;
    ridge.pulses++;
    this.pulse = { ridge, x: WAVE_START, speed: DESIGN_WIDTH / between(PULSE_CROSSING_MIN, PULSE_CROSSING_MAX), strength: PULSE_STRENGTH };
  }

  private write() {
    this.ridges.forEach((ridge, row) => this.writeRidge(ridge, row));
    for (const light of this.waves) this.writeLight(light);
    if (this.pulse) this.writeLight(this.pulse);
  }

  private writeRidge({ age, look, phase }: Ridge, row: number) {
    const { journey, nodes, opened, time } = this;
    const progress = age / FLIGHT_SECONDS;
    const reach = reachAt(progress);
    const levelHeight = LEVEL_FLOOR - LEVEL_DROP * LEVEL_RATIO ** (age / RIDGE_INTERVAL) * (1 + OVERSPREAD * journey ** TURN_EASE);
    const down = Math.min(Math.max(levelHeight / DESIGN_HEIGHT, 0), 1);
    const gain = mix(brightness(progress), mix(LEVEL_DIMMEST, LEVEL_BRIGHTEST, down), opened);
    const evenness = LEVEL_EVENNESS * opened;
    const axisX = AXIS_X + 36 * Math.sin(time * 0.13);
    const slope = AXIS_SLOPE * (1 + 0.05 * Math.sin(time * 0.17));
    this.scales[row] = mix(mix(0.55, 1.35, progress), mix(0.8, 1.05, down), opened);

    const channels = looks[look]!;
    const wash = channels[4]!;
    for (let n = 0; n < NODES; n++) {
      const along = n / (NODES - 1);
      const across = X_START + n * NODE_STEP - axisX;
      const flare = Math.hypot(1, across / PINCH);
      const swell = SWELL * Math.sin(along * 3.4 - time * 0.35 + phase);
      const slanted = AXIS_Y + slope * across + reach * flare + swell;
      const level = levelHeight + LEVEL_BOW * reach * flare + swell;
      const at = (row * NODES + n) * 4;
      nodes[at] = mix(slanted, level, turnAt(journey, TURN_EASE + TURN_LAG * (1 - along)) + OVERTURN * journey ** 3);
      nodes[at + 2] = 0.14 * Math.sin(along * 8.2 - time * 0.7 + phase * 5.7);
      const knot = along * (KNOTS - 1);
      const left = Math.min(Math.floor(knot), KNOTS - 2);
      const local = Math.min(mix(wash.knots[left]!, wash.knots[left + 1]!, smoothstep(0, 1, knot - left)), MAX_WASH);
      nodes[at + 3] = mix(local, wash.mean, evenness) * gain;
    }
    for (let n = 0; n < NODES; n++) {
      const left = Math.max(n - 1, 0);
      const right = Math.min(n + 1, NODES - 1);
      nodes[(row * NODES + n) * 4 + 1] = (nodes[(row * NODES + right) * 4]! - nodes[(row * NODES + left) * 4]!) / ((right - left) * NODE_STEP);
    }

    for (let channel = 0; channel < 4; channel++) {
      const { mean, knots } = channels[channel]!;
      for (let knot = 0; knot < KNOTS; knot++) {
        this.profiles[(row * KNOTS + knot) * 4 + channel] = mix(knots[knot]!, mean, evenness) * gain;
      }
    }
  }

  private writeLight({ ridge, x, strength }: Light) {
    const row = this.ridges.indexOf(ridge);
    if (row < 0) return;
    const presence = strength * mix(smoothstep(0, 0.25, ridge.age / FLIGHT_SECONDS), 1, this.opened);
    for (let n = 0; n < NODES; n++) {
      const distance = X_START + n * NODE_STEP - x;
      const shape = distance > 0 ? Math.exp(-((distance / LIGHT_HEAD) ** 2)) : Math.exp(distance / LIGHT_TAIL);
      this.nodes[(row * NODES + n) * 4 + 2]! += presence * shape;
    }
  }
}
