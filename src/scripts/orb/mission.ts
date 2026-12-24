import { mix, smoothstep } from '../scene/math';
import type { Orb } from './orb';

const TAU = Math.PI * 2;

const LOCK_FROM = 0.3;
const LOCK_SECONDS = 2;
const RELEASE_SPEED = 3;
const SWING = 0.55;
const SWING_START = -2.4;
const SWING_TURNS = 1.35;
const SWING_END = 0.66;
const SPREAD = 9;

// The letters N, O, V, A and N again. Each starts as mixed bands of the logo and then holds.
const SPELLING = [0, 1, 2, 3, 0];
const SPELL_START = 0.04;
const SPELL_END = 0.78;
const SCRAMBLED = 0.5;
const FLICKER = 0.045;
const CELL = 60;
const JITTER = 7;

const LINK_LOCK = 0.74;
const LINK_VOYAGE = 0.94;
const LINE_SECONDS = 1;
const READ_SPEED = 62;
const READ_GRIP = 7;
const UNREAD_SPEED = 260;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const easeOut = (value: number) => 1 - (1 - clamp(value)) ** 3;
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
  let lock = 0;
  let drawn = 0;
  let read = 0;
  let lit = 0;
  let shown = false;
  let spelled = -1;

  orb.findDock = () => {
    const stage = mission.getBoundingClientRect();
    const { left, top, width } = dock.getBoundingClientRect();
    return { x: left - stage.left, y: top - stage.top, radius: width };
  };

  const spell = () => {
    if (lock === spelled) return;
    spelled = lock;
    const place = clamp((lock - SPELL_START) / (SPELL_END - SPELL_START)) * SPELLING.length;
    const slot = Math.min(Math.floor(place), SPELLING.length - 1);
    const scrambled = place - slot < SCRAMBLED;
    const tick = Math.floor((lock * LOCK_SECONDS) / FLICKER);
    letter.setAttribute('visibility', scrambled ? 'hidden' : 'visible');
    letter.setAttribute('transform', `translate(${-CELL * SPELLING[slot]!})`);
    bands.forEach((band, i) => {
      const seed = tick * 7 + i * 3.7;
      const settled = random(seed + 0.5) < (place - slot) / SCRAMBLED;
      const index = settled ? SPELLING[slot]! : Math.floor(random(seed) * 4);
      const jitter = settled ? 0 : (random(seed + 1.3) - 0.5) * JITTER;
      band.setAttribute('visibility', scrambled ? 'visible' : 'hidden');
      band.setAttribute('transform', `translate(${(jitter - CELL * index).toFixed(2)})`);
    });
  };

  const aim = () => {
    const settling = easeOut(lock / SWING_END);
    const swing = orb.radius * SWING * (1 - settling);
    const angle = SWING_START + TAU * SWING_TURNS * settling;
    const x = orb.middle + swing * Math.cos(angle);
    const y = orb.middleY + swing * Math.sin(angle);
    sight.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    sight.style.opacity = smoothstep(0, 0.1, lock).toFixed(3);
    sight.style.setProperty('--arms', mix(0.22, 1, easeOut((lock - 0.45) / 0.4)).toFixed(4));
    sight.style.setProperty('--spread', `${(SPREAD * (1 - easeOut((lock - 0.5) / 0.28))).toFixed(2)}px`);
  };

  const highlight = () => {
    const front = Math.round(read);
    for (; lit < front; lit++) glyphs[lit]?.setAttribute('data-lit', '');
    for (; lit > front; lit--) glyphs[lit - 1]?.removeAttribute('data-lit');
  };

  return () => {
    const step = Math.min(Math.max(orb.time - time, 0), 0.1);
    time = orb.time;
    const { voyage } = orb;
    lock = clamp(lock + (voyage > LOCK_FROM ? step : -step * RELEASE_SPEED) / LOCK_SECONDS);
    if (!lock && !shown) return;
    shown = lock > 0;
    const linked = lock > LINK_LOCK && voyage > LINK_VOYAGE;
    drawn = clamp(drawn + (linked ? step : -step * RELEASE_SPEED) / LINE_SECONDS);
    const goal = drawn > 0.6 ? orb.reading * glyphs.length : 0;
    read =
      goal > read
        ? read + Math.min((goal - read) * (1 - Math.exp(-step * READ_GRIP)) + step, READ_SPEED * step, goal - read)
        : Math.max(goal, read - UNREAD_SPEED * step);
    spell();
    aim();
    line.style.transform = `translate(${(orb.middle - (orb.dock?.x ?? 0)).toFixed(2)}px, ${orb.middleY.toFixed(2)}px) scaleX(${smoothstep(0, 1, drawn).toFixed(4)})`;
    mission.toggleAttribute('data-linked', drawn > 0.3);
    highlight();
  };
};
