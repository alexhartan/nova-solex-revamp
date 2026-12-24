import { mix, smoothstep } from '../scene/math';
import type { Orb } from './orb';

// The letter fades in while the orb shrinks and is fully visible when the orb is small.
const APPEAR_START = 0.005;
const APPEAR_END = 1;
const ARMS_START = 0.3;
const SPREAD = 9;

// The letters N, O, V, A roll past at a constant pace. The last round slows down and stops on N.
const LETTERS = 4;
const CELL = 60;
const PACE = 10;
const SLOWDOWN = 2.5;
const SLOW_SECONDS = (LETTERS * SLOWDOWN) / PACE;
const SPIN_SECONDS = 0.6;
const SPIN_LIMIT = 4;
const TWITCHES = 3;
const JITTER = 7;

// The statement starts as soon as the orb is clear of its text and does not wait for the letter.
const LANDED = 0.6;
const LIFTED = 0.5;
const LINE_SECONDS = 0.9;
const READ_SECONDS = 1.3;
const RETURN_SPEED = 4;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const random = (seed: number) => {
  const wave = Math.sin(seed * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
};

export const bindMission = (section: HTMLElement, orb: Orb) => {
  const mission = section.querySelector<HTMLElement>('[data-mission]');
  const dock = mission?.querySelector<HTMLElement>('[data-dock]');
  const sight = mission?.querySelector<HTMLElement>('[data-sight]');
  const line = mission?.querySelector<HTMLElement>('[data-line]');
  const letter = mission?.querySelector('[data-letter]');
  if (!mission || !dock || !sight || !line || !letter) return () => {};
  const bands = [...mission.querySelectorAll('[data-band]')];
  const glyphs = [...mission.querySelectorAll('[data-glyph]')];
  let time = orb.time;
  let present = 0;
  let spun = 0;
  let round = 0;
  let turned = 0;
  let slowing = false;
  let slowed = 0;
  let linked = false;
  let drawn = 0;
  let read = 0;
  let lit = 0;

  orb.findDock = () => {
    const stage = mission.getBoundingClientRect();
    const { left, top, width } = dock.getBoundingClientRect();
    return { x: left - stage.left, y: top - stage.top, radius: width };
  };

  const roll = (step: number) => {
    if (slowing) {
      slowed = Math.min(slowed + step / SLOW_SECONDS, 1);
      turned = LETTERS * (1 - (1 - slowed) ** SLOWDOWN);
      return;
    }
    spun += step;
    turned += PACE * step;
    if (turned < LETTERS) return;
    turned -= LETTERS;
    round++;
    slowing = (orb.docking && spun > SPIN_SECONDS) || spun > SPIN_LIMIT;
    if (slowing) slowed = turned / PACE / SLOW_SECONDS;
  };

  const reset = () => {
    spun = round = turned = slowed = 0;
    slowing = false;
  };

  const spell = () => {
    const energy = (1 - slowed) ** (SLOWDOWN - 1);
    const settled = slowing && turned > LETTERS - 0.1;
    const passed = Math.floor(turned);
    letter.setAttribute('visibility', settled ? 'visible' : 'hidden');
    bands.forEach((band, i) => {
      const seed = 5.1 * (round * LETTERS + passed) + 2.3 * i;
      const next = turned - passed > 0.1 + 0.8 * random(seed) ? 1 : 0;
      const twitch = Math.floor(turned * TWITCHES + 0.37 * i) + round * LETTERS * TWITCHES;
      const jitter = (random(3.1 * twitch + 7.7 * i) - 0.5) * JITTER * energy;
      band.setAttribute('visibility', settled ? 'hidden' : 'visible');
      band.setAttribute('transform', `translate(${(jitter - CELL * ((passed + next) % LETTERS)).toFixed(2)})`);
    });
  };

  const aim = (zoom: number) => {
    sight.style.transform = `translate(${orb.middle.toFixed(2)}px, ${orb.middleY.toFixed(2)}px)`;
    sight.style.opacity = present.toFixed(3);
    sight.style.setProperty('--zoom', zoom.toFixed(4));
    sight.style.setProperty('--arms', mix(ARMS_START, 1, smoothstep(0, 1, orb.voyage)).toFixed(4));
    sight.style.setProperty('--spread', `${(SPREAD * (1 - smoothstep(0, 0.7, slowed))).toFixed(2)}px`);
  };

  const link = (step: number) => {
    linked = orb.voyage > (linked ? LIFTED : LANDED);
    drawn = clamp(drawn + (linked ? step : -RETURN_SPEED * step) / LINE_SECONDS);
    if (!linked) read = Math.max(read - (RETURN_SPEED * step * glyphs.length) / READ_SECONDS, 0);
    else read = Math.min(read + (step * glyphs.length) / READ_SECONDS, glyphs.length);
    mission.toggleAttribute('data-linked', linked);
    mission.toggleAttribute('data-read', linked && read >= glyphs.length);
  };

  const highlight = () => {
    const front = Math.round(read);
    for (; lit < front; lit++) glyphs[lit]?.setAttribute('data-lit', '');
    for (; lit > front; lit--) glyphs[lit - 1]?.removeAttribute('data-lit');
  };

  return () => {
    const step = Math.min(Math.max(orb.time - time, 0), 0.1);
    time = orb.time;
    const { dock: berth, middle, middleY, radius, voyage } = orb;
    const before = present;
    present = smoothstep(APPEAR_START, APPEAR_END, voyage);
    if (!berth || !(present || before || drawn || read)) return;
    if (present) roll(step);
    else reset();
    spell();
    link(step);
    aim(radius / berth.radius);
    line.style.transform = `translate(${(middle - berth.x).toFixed(2)}px, ${middleY.toFixed(2)}px) scaleX(${smoothstep(0, 1, drawn).toFixed(4)})`;
    line.style.opacity = drawn ? '1' : '0';
    highlight();
  };
};
