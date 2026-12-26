import { smoothstep } from '../scene/math';
import type { Orb } from './orb';

// The four lines come in from outside the orb during the first two thirds of the voyage and are fully visible when they lock. The brackets and the letter appear where they meet.
const CONVERGED = 0.667;
const ARMS_EASE = 2;
const MARK_START = 0.64;
const MARK_END = 0.73;
const ARMS_TRAVEL = 1.6;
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

// The statement starts when the orb is in its place and does not wait for the letter.
const LANDED = 0.95;
const LIFTED = 0.93;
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
  const copy = mission?.querySelector<HTMLElement>('[data-copy]');
  const mark = sight?.querySelector('svg');
  if (!mission || !dock || !sight || !mark || !line || !letter || !copy) return () => {};
  const bands = [...mission.querySelectorAll('[data-band]')];
  const glyphs = [...mission.querySelectorAll('[data-glyph]')];
  let time = orb.time;
  let moving = false;
  let present = 0;
  let gap = 0;
  let length = 1;
  let tall = 0;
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
    gap = parseFloat(getComputedStyle(line).marginLeft);
    length = line.offsetWidth || 1;
    tall = copy.offsetHeight;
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

  const aim = (zoom: number, spread: number, travel: number) => {
    sight.style.transform = `translate(${orb.middle.toFixed(2)}px, ${orb.middleY.toFixed(2)}px)`;
    sight.style.opacity = (clamp(orb.voyage / CONVERGED) ** ARMS_EASE).toFixed(3);
    mark.style.opacity = present.toFixed(3);
    sight.style.setProperty('--zoom', zoom.toFixed(4));
    sight.style.setProperty('--spread', `${spread.toFixed(2)}px`);
    sight.style.setProperty('--arms', `${(spread + travel * (1 - smoothstep(0, CONVERGED, orb.voyage))).toFixed(2)}px`);
  };

  const link = (step: number) => {
    linked = orb.voyage > (linked ? LIFTED : LANDED);
    drawn = clamp(drawn + (linked ? step : -RETURN_SPEED * step) / LINE_SECONDS);
    if (!linked) read = Math.max(read - (RETURN_SPEED * step * glyphs.length) / READ_SECONDS, 0);
    else read = Math.min(read + (step * glyphs.length) / READ_SECONDS, glyphs.length);
    mission.toggleAttribute('data-linked', linked);
    mission.toggleAttribute('data-read', linked && read >= glyphs.length && orb.plunge.farewell < 1);
  };

  const highlight = () => {
    const front = Math.round(read);
    for (; lit < front; lit++) glyphs[lit]?.setAttribute('data-lit', '');
    for (; lit > front; lit--) glyphs[lit - 1]?.removeAttribute('data-lit');
  };

  // The line starts outside the brackets at every size of the orb and always ends at the same margin.
  const draw = (x: number, y: number, zoom: number, spread: number) => {
    const shift = x + gap * (zoom - 1) + spread * zoom;
    const reach = smoothstep(0, 1, drawn) * (1 - shift / length);
    line.style.transform = `translate(${shift.toFixed(2)}px, ${y.toFixed(2)}px) scaleX(${reach.toFixed(4)})`;
    line.style.opacity = drawn ? '1' : '0';
  };

  return () => {
    const step = Math.min(Math.max(orb.time - time, 0), 0.1);
    time = orb.time;
    const { dock: berth, middle, middleY, radius, voyage } = orb;
    const before = moving;
    moving = voyage > 0;
    present = smoothstep(MARK_START, MARK_END, voyage);
    if (!berth || !(moving || before || drawn || read)) return;
    if (present) roll(step);
    else reset();
    spell();
    link(step);
    const zoom = radius / berth.radius;
    const spread = SPREAD * (1 - smoothstep(0, 0.7, slowed));
    aim(zoom, spread, ARMS_TRAVEL * berth.radius);
    const { farewell, parting } = orb.plunge;
    const sink = farewell ? 0 : Math.max(middleY - berth.y, 0);
    if (farewell) draw(0, berth.y, 1, 0);
    else draw(middle - berth.x, middleY, zoom, spread);
    // The line stays in its place. The text moves up behind it and is cut off there.
    mission.style.setProperty('--sink', `${sink.toFixed(2)}px`);
    mission.style.setProperty('--lift', `${(sink - tall * parting).toFixed(2)}px`);
    mission.style.opacity = `${1 - smoothstep(0, 1, parting)}`;
    highlight();
  };
};
