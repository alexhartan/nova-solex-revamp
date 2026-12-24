import { mix, smoothstep } from '../scene/math';
import { Momentum } from '../scene/momentum';
import type { World } from '../scene/stage';
import { settings } from './controls';
import { AXIS_SLOPE, DESIGN_HEIGHT, DESIGN_WIDTH, KNOTS, PROFILES, X_END, X_START } from './data';
import { Tilt } from './tilt';

export const NODES = 160;
export const MAX_RIDGES = 26;

export const FLIGHT_SECONDS = 36;
const USUAL_SPACING = 3;
const SETTLE = 2.6;
const FLIGHT_SPEED = 1.35;

const AXIS_X = 760;
const AXIS_Y = 390;
const PINCH = 340;
const HORIZON_REACH = -190;
const EXIT_REACH = 360;
const PERSPECTIVE = 0.9;
const SLACK = 0.6;
const SWELL = 9;
const RIPPLE = 4;

const STREAKS = 1.15;
const STREAK_PACE = 0.35;
const STREAK_LIGHT = 1.2;
const STREAK_SHADE = 0.34;
const PLANE_FLOW = 0.45;
const PLANE_LIGHT = 0.6;
const PLANE_BRIGHTEST = 0.46;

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
const GLIDE_PACE = 2;

const FIRST_WAVE = 0.5;
const FIRST_PULSE = 3.2;
const WAVE_INTERVAL_MIN = 9;
const WAVE_INTERVAL_MAX = 12;
const WAVE_CROSSING = 1.6;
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
const LIGHT_ENTRY = 220;
const LIGHT_EXIT = LIGHT_TAIL * 5;

// Below the middle of the wave field the lines fade out, slowly first.
const DEPTH_START = 0.55;
const DEPTH_END = 0.94;
const DEPTH_EASE = 1.7;

const EDGE = 0.14;
const EDGE_LEVEL = 0.025;
const SWEEP = 0.6;

const NODE_STEP = (X_END - X_START) / (NODES - 1);
const MAX_WASH = 0.45;
const CHARACTERS = [11, 7, 9, 5, 4, 3, 1, 6, 9, 4, 3, 11, 7, 5, 10];

export interface Ridge {
  index: number;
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

export const noise = (a: number, b: number) => {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
};

const streakShape = (within: number) => smoothstep(0, 0.62, within) * (1 - smoothstep(0.76, 0.98, within));

const streakAt = (place: number, seed: number, heading: number) => {
  const cell = Math.floor(place);
  const within = place - cell;
  return noise(cell, seed) ** 1.25 * mix(streakShape(1 - within), streakShape(within), heading);
};

const raise = (index: number): Ridge => {
  const character = ((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length;
  return { index, age: 0, look: CHARACTERS[character] ?? 1, phase: index * -0.32, pulses: 0 };
};

const reachAt = (progress: number) => mix(HORIZON_REACH, EXIT_REACH, Math.expm1(PERSPECTIVE * progress) / Math.expm1(PERSPECTIVE));

const brightness = (progress: number) => smoothstep(0, 0.25, progress) * mix(0.5, 1.3, smoothstep(0.1, 0.5, progress)) * (1 - smoothstep(0.92, 1, progress));

const lightShape = (ahead: number) => (ahead > 0 ? Math.exp(-((ahead / LIGHT_HEAD) ** 2)) : Math.exp(ahead / LIGHT_TAIL));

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
  readonly tilt = new Tilt();
  ridges: Ridge[] = [];
  scrolled = 0;
  time = 0;
  depth = 1;

  private waves: Light[] = [];
  private pulses: Light[] = [];
  private untilWave = FIRST_WAVE;
  private untilPulse = FIRST_PULSE;
  private lastWave = -FLIGHT_SECONDS;
  private spacing = FLIGHT_SECONDS / settings.density;
  private lead = 0.5;
  private curvature = settings.curvature;
  private flowed = 0;
  private flowHeading = settings.flow < 0 ? 0 : 1;
  private pulseHeading = settings.pulseSpeed < 0 ? 0 : 1;
  private momentum = new Momentum(GLIDE_PACE);

  constructor() {
    this.ridges = Array.from({ length: settings.density }, (_, rank) => raise(settings.density - 1 - rank));
    this.space();
    this.write();
  }

  get count() {
    return this.ridges.length;
  }

  get fade() {
    return this.journey ** FADE_EASE;
  }

  get opened() {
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
    const settled = 1 - Math.exp(-step * SETTLE);
    this.spacing += (FLIGHT_SECONDS / settings.density - this.spacing) * settled;
    this.curvature += (settings.curvature - this.curvature) * settled;
    this.tilt.follow(settled);
    if (settings.flow) this.flowHeading += ((settings.flow > 0 ? 1 : 0) - this.flowHeading) * settled;
    if (settings.pulseSpeed) this.pulseHeading += ((settings.pulseSpeed > 0 ? 1 : 0) - this.pulseHeading) * settled;
    this.flowed += step * settings.flow;
    this.lead += (step * FLIGHT_SPEED * settings.drift * mix(1, LEVEL_PACE, this.opened)) / this.spacing;
    for (; this.lead >= 1; this.lead--) this.ridges.unshift(raise((this.ridges[0]?.index ?? 0) + 1));
    for (; this.lead < 0; this.lead++) this.ridges.shift();
    this.space();
    this.advanceLights(step);
    this.write();
  }

  private space() {
    const fitting = Math.min(Math.ceil(FLIGHT_SECONDS / this.spacing - this.lead), MAX_RIDGES);
    while (this.ridges.length < fitting) this.ridges.push(raise((this.ridges.at(-1)?.index ?? 0) - 1));
    this.ridges.length = fitting;
    this.ridges.forEach((ridge, rank) => (ridge.age = (rank + this.lead) * this.spacing));
  }

  private advanceLights(step: number) {
    const { pulseFrequency, pulseSpeed } = settings;
    const forward = pulseSpeed >= 0;
    const travelling = ({ x }: Light) => (forward ? x < X_END + LIGHT_EXIT : x > X_START - LIGHT_EXIT);
    const entry = (delay = 0) => (forward ? X_START - LIGHT_ENTRY - delay : X_END + LIGHT_ENTRY + delay);
    for (const light of [...this.waves, ...this.pulses]) light.x += light.speed * pulseSpeed * step;
    this.waves = this.waves.filter(travelling);
    this.pulses = this.pulses.filter(travelling);

    if (!pulseSpeed) return;

    this.untilWave -= step * pulseFrequency;
    if (this.untilWave <= 0) {
      const stagger = (WAVE_STAGGER * this.spacing) / USUAL_SPACING;
      this.ridges.forEach((ridge, rank) => this.waves.push({ ridge, x: entry(rank * stagger), speed: DESIGN_WIDTH / WAVE_CROSSING, strength: WAVE_STRENGTH }));
      this.lastWave = this.time;
      this.untilWave = between(WAVE_INTERVAL_MIN, WAVE_INTERVAL_MAX);
    }

    if (this.pulses.length >= Math.ceil(pulseFrequency)) return;
    this.untilPulse -= step * pulseFrequency;
    if (this.untilPulse > 0 || this.time - this.lastWave < (WAVE_CROSSING * 1.5) / Math.abs(pulseSpeed)) return;
    const visible = this.ridges.filter(({ age }) => age > FLIGHT_SECONDS * PULSE_EARLIEST && age < FLIGHT_SECONDS * PULSE_LATEST);
    const fewest = Math.min(...visible.map((ridge) => ridge.pulses));
    const waiting = visible.filter((ridge) => ridge.pulses === fewest);
    const ridge = waiting[Math.floor(Math.random() * waiting.length)];
    if (!ridge) return;
    ridge.pulses++;
    this.pulses.push({ ridge, x: entry(), speed: DESIGN_WIDTH / between(PULSE_CROSSING_MIN, PULSE_CROSSING_MAX), strength: PULSE_STRENGTH });
    this.untilPulse = between(PULSE_PAUSE_MIN, PULSE_PAUSE_MAX);
  }

  private write() {
    this.ridges.forEach((ridge, row) => this.writeRidge(ridge, row));
    for (const light of [...this.waves, ...this.pulses]) this.writeLight(light);
  }

  private arrival(age: number, along: number) {
    const edge = mix(EDGE, EDGE_LEVEL, this.opened);
    const wait = edge * SWEEP * mix(1 - along, along, this.flowHeading);
    const progress = age / FLIGHT_SECONDS;
    const deep = Math.min(Math.max((progress - DEPTH_START) / (DEPTH_END - DEPTH_START), 0), 1) ** DEPTH_EASE;
    const dimming = (1 - deep * this.depth * (1 - this.opened)) ** 2;
    return smoothstep(0, edge, progress - wait) * smoothstep(0, edge, 1 - progress - wait) * dimming;
  }

  private writeRidge({ age, index, look, phase }: Ridge, row: number) {
    const { curvature, flowed, flowHeading, journey, nodes, opened, time } = this;
    const progress = age / FLIGHT_SECONDS;
    const reach = reachAt(progress);
    const levelHeight = LEVEL_FLOOR - LEVEL_DROP * LEVEL_RATIO ** (age / USUAL_SPACING) * (1 + OVERSPREAD * journey ** TURN_EASE);
    const down = Math.min(Math.max(levelHeight / DESIGN_HEIGHT, 0), 1);
    const gain = mix(brightness(progress), mix(LEVEL_DIMMEST, LEVEL_BRIGHTEST, down), opened) * Math.min(Math.sqrt(this.spacing / USUAL_SPACING), 1.15);
    const pace = STREAK_PACE * mix(0.8, 1.25, noise(index, 3));
    const start = 10 * noise(index, 7);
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
      const bend = 1 + curvature * (flare - 1) + (1 - curvature) * SLACK;
      const swell = SWELL * Math.sin(along * 3.4 - flowed * 0.8 + phase) + RIPPLE * Math.sin(along * 7.3 - flowed * 1.3 + phase * 2.1);
      const slanted = AXIS_Y + slope * across + reach * bend + swell;
      const level = levelHeight + LEVEL_BOW * reach * bend + swell;
      const streak = streakAt(along * STREAKS - flowed * pace + start, index, flowHeading);
      const arrival = this.arrival(age, along);
      const tide = Math.sin(along * 4.1 - flowed * 0.95 + phase * 4.7);
      const at = (row * NODES + n) * 4;
      nodes[at] = mix(slanted, level, turnAt(journey, TURN_EASE + TURN_LAG * (1 - along)) + OVERTURN * journey ** 3);
      nodes[at + 2] = mix(-STREAK_SHADE, STREAK_LIGHT * arrival, streak);
      const knot = along * (KNOTS - 1);
      const left = Math.min(Math.floor(knot), KNOTS - 2);
      const local = Math.min(mix(wash.knots[left]!, wash.knots[left + 1]!, smoothstep(0, 1, knot - left)), MAX_WASH);
      nodes[at + 3] = mix(local, wash.mean, evenness) * gain * arrival * (1 + PLANE_FLOW * tide + PLANE_LIGHT * streak);
      nodes[at + 3] = PLANE_BRIGHTEST * Math.tanh(nodes[at + 3]! / PLANE_BRIGHTEST);
    }
    for (let n = 0; n < NODES; n++) {
      const left = Math.max(n - 1, 0);
      const right = Math.min(n + 1, NODES - 1);
      nodes[(row * NODES + n) * 4 + 1] = (nodes[(row * NODES + right) * 4]! - nodes[(row * NODES + left) * 4]!) / ((right - left) * NODE_STEP);
    }

    const arrivals = Array.from({ length: KNOTS }, (_, knot) => this.arrival(age, knot / (KNOTS - 1)));
    for (let channel = 0; channel < 4; channel++) {
      const { mean, knots } = channels[channel]!;
      for (let knot = 0; knot < KNOTS; knot++) {
        this.profiles[(row * KNOTS + knot) * 4 + channel] = mix(knots[knot]!, mean, evenness) * gain * arrivals[knot]!;
      }
    }
  }

  private writeLight({ ridge, x, strength }: Light) {
    const row = this.ridges.indexOf(ridge);
    if (row < 0) return;
    const presence = strength * mix(smoothstep(0, 0.25, ridge.age / FLIGHT_SECONDS), 1, this.opened);
    for (let n = 0; n < NODES; n++) {
      const distance = X_START + n * NODE_STEP - x;
      const shape = mix(lightShape(-distance), lightShape(distance), this.pulseHeading);
      const light = presence * this.arrival(ridge.age, n / (NODES - 1));
      const at = (row * NODES + n) * 4 + 2;
      const charge = this.nodes[at]!;
      this.nodes[at] = mix(charge, Math.max(charge, light), shape);
    }
  }
}
